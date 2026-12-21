import { Capacitor } from '@capacitor/core';
import { TextToSpeech } from '@capacitor-community/text-to-speech';

export interface SpeakOptions {
  text: string;
  lang: string;
  rate: number;
}

let activeRunId = 0;
let webCancelCurrent: (() => void) | null = null;

function clampRate(rate: number): number {
  if (!Number.isFinite(rate)) return 1;
  return Math.min(2, Math.max(0.4, rate));
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function stopWebSpeech(): void {
  const cancel = webCancelCurrent;
  webCancelCurrent = null;
  cancel?.();
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore browsers where cancel is unavailable.
    }
  }
}

async function stopSpeech(): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    try {
      await TextToSpeech.stop();
    } catch {
      // Nothing has been spoken yet or the engine is unavailable.
    }
  } else {
    stopWebSpeech();
  }
}

/** Start a new playback run and cancel anything that was playing before it. */
export function nextSpeechRun(): number {
  activeRunId += 1;
  void stopSpeech();
  return activeRunId;
}

/** Cancel the active run. Any pending await will be discarded by its run id check. */
export function cancelSpeech(): void {
  activeRunId += 1;
  void stopSpeech();
}

export function isSpeechRunActive(runId: number): boolean {
  return runId === activeRunId;
}

export class SpeechError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SpeechError';
  }
}

function rawErrorMessage(error: unknown): string {
  if (typeof error === 'string') return error;
  if (error instanceof Error) return error.message;
  if (typeof error === 'object' && error !== null) {
    const maybe = error as { message?: string; error?: string };
    return maybe.message ?? maybe.error ?? '';
  }
  return '';
}

function mapNativeError(raw: string): string {
  const lower = raw.toLowerCase();
  if (lower.includes('not yet initialized') || lower.includes('not available')) {
    return '语音引擎尚未就绪，请稍后再点一次播放。若一直失败，请检查系统的“文字转语音”设置。';
  }
  if (lower.includes('language is not supported')) {
    return '当前设备的语音引擎不支持所选口音，请在设置中改用美式发音。';
  }
  if (lower.includes('failed to read')) {
    return '朗读失败，请确认手机已安装英语语音包。';
  }
  return '朗读失败，请检查系统的“文字转语音”设置后重试。';
}

function mapWebError(code: string): string {
  switch (code) {
    case 'not-allowed':
      return '浏览器阻止了朗读，请再点一次播放。';
    case 'synthesis-unavailable':
      return '当前设备没有可用的语音引擎。';
    case 'language-unavailable':
      return '当前设备不支持英语语音。';
    case 'voice-unavailable':
      return '当前设备没有可用的英语语音。';
    case 'network':
      return '语音服务暂时不可用，请检查网络。';
    default:
      return '朗读失败，请稍后重试。';
  }
}

export function friendlySpeechError(error: unknown): string {
  if (error instanceof SpeechError) return error.message;
  const raw = rawErrorMessage(error);
  if (!raw) return '朗读失败，请稍后重试。';
  return mapNativeError(raw);
}

async function speakNative(
  options: SpeakOptions,
  isCancelled: () => boolean,
): Promise<void> {
  const rate = clampRate(options.rate);
  const attempt = (lang: string) =>
    TextToSpeech.speak({
      text: options.text,
      lang,
      rate,
      pitch: 1,
      volume: 1,
      queueStrategy: 0,
    });

  if (isCancelled()) return;
  try {
    await attempt(options.lang);
  } catch (error) {
    if (isCancelled()) return;
    const raw = rawErrorMessage(error);
    if (options.lang === 'en-GB' && /language is not supported/i.test(raw)) {
      if (isCancelled()) return;
      try {
        await attempt('en-US');
        return;
      } catch (fallbackError) {
        if (isCancelled()) return;
        throw new SpeechError(mapNativeError(rawErrorMessage(fallbackError)));
      }
    }
    if (/not yet initialized/i.test(raw)) {
      await delay(320);
      if (isCancelled()) return;
      try {
        await attempt(options.lang);
        return;
      } catch (retryError) {
        if (isCancelled()) return;
        throw new SpeechError(mapNativeError(rawErrorMessage(retryError)));
      }
    }
    throw new SpeechError(mapNativeError(raw));
  }
}

function getSynth(): SpeechSynthesis | null {
  if (
    typeof window === 'undefined' ||
    !('speechSynthesis' in window) ||
    typeof SpeechSynthesisUtterance === 'undefined'
  ) {
    return null;
  }
  return window.speechSynthesis;
}

async function waitForVoices(synth: SpeechSynthesis): Promise<void> {
  if (synth.getVoices().length > 0) return;
  await new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        synth.removeEventListener('voiceschanged', finish);
      } catch {
        // Ignore event listener cleanup issues.
      }
      resolve();
    };
    const timer = setTimeout(finish, 350);
    try {
      synth.addEventListener('voiceschanged', finish);
    } catch {
      finish();
    }
  });
}

function pickVoice(voices: SpeechSynthesisVoice[], lang: string): SpeechSynthesisVoice | null {
  const target = lang.toLowerCase();
  const normalize = (value: string) => value.replace('_', '-').toLowerCase();
  const prefer = (list: SpeechSynthesisVoice[]) =>
    list.find((voice) => /google|natural|premium|enhanced|aria|samantha|serena|daniel|moira/i.test(voice.name)) ??
    list[0] ??
    null;

  const exact = voices.filter((voice) => normalize(voice.lang) === target);
  if (exact.length) return prefer(exact);
  const prefix = target.slice(0, 2);
  return prefer(voices.filter((voice) => normalize(voice.lang).startsWith(prefix)));
}

async function speakWeb(
  options: SpeakOptions,
  isCancelled: () => boolean,
): Promise<void> {
  const synth = getSynth();
  if (!synth) {
    throw new SpeechError('当前环境不支持语音朗读，请使用 Chrome 浏览器或安装 Android 版。');
  }

  await waitForVoices(synth);
  if (isCancelled()) return;

  const attempt = (lang: string) =>
    new Promise<void>((resolve, reject) => {
      if (isCancelled()) {
        resolve();
        return;
      }
      const utterance = new SpeechSynthesisUtterance(options.text);
      utterance.lang = lang;
      const voice = pickVoice(synth.getVoices(), lang);
      if (voice) utterance.voice = voice;
      utterance.rate = clampRate(options.rate);
      utterance.pitch = 1;
      utterance.volume = 1;

      let settled = false;
      const finish = (error?: SpeechError) => {
        if (settled) return;
        settled = true;
        if (webCancelCurrent === cancelCurrent) webCancelCurrent = null;
        if (error) reject(error);
        else resolve();
      };
      const cancelCurrent = () => finish();
      webCancelCurrent = cancelCurrent;

      utterance.onend = () => finish();
      utterance.onerror = (event) => {
        if (event.error === 'canceled' || event.error === 'interrupted') {
          finish();
        } else {
          finish(new SpeechError(mapWebError(event.error)));
        }
      };

      try {
        synth.cancel();
      } catch {
        // Ignore.
      }
      // A short gap avoids Chrome dropping an utterance right after cancel().
      setTimeout(() => {
        if (settled) return;
        if (isCancelled()) {
          finish();
          return;
        }
        try {
          synth.speak(utterance);
        } catch {
          finish(new SpeechError('朗读启动失败，请稍后重试。'));
        }
      }, 35);
    });

  try {
    await attempt(options.lang);
  } catch (error) {
    if (isCancelled()) return;
    if (
      options.lang === 'en-GB' &&
      error instanceof SpeechError &&
      /英语语音|不支持/.test(error.message)
    ) {
      await attempt('en-US');
      return;
    }
    throw error;
  }
}

export async function speakOnce(
  options: SpeakOptions,
  isCancelled: () => boolean = () => false,
): Promise<void> {
  if (isCancelled()) return;
  if (Capacitor.isNativePlatform()) {
    await speakNative(options, isCancelled);
  } else {
    await speakWeb(options, isCancelled);
  }
}
