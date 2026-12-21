import { useCallback, useEffect, useRef, useState } from 'react';
import {
  cancelSpeech,
  friendlySpeechError,
  isSpeechRunActive,
  nextSpeechRun,
  speakOnce,
} from '../lib/speech';
import type { PlayerState, RepeatMode } from '../types';

export interface PlaySpeechOptions {
  text: string;
  lang: string;
  rate: number;
  repeat: RepeatMode;
  speed: 'normal' | 'slow';
  uid?: string;
}

const INITIAL_STATE: PlayerState = { playing: false, completed: 0 };

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function useSpeechPlayer() {
  const [state, setState] = useState<PlayerState>(INITIAL_STATE);
  const [error, setError] = useState<string | null>(null);
  const activeRunRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (activeRunRef.current !== null && isSpeechRunActive(activeRunRef.current)) {
        cancelSpeech();
      }
    },
    [],
  );

  const stop = useCallback(() => {
    activeRunRef.current = null;
    cancelSpeech();
    setState((current) => ({ ...current, playing: false }));
  }, []);

  const clearError = useCallback(() => setError(null), []);

  const play = useCallback(async (options: PlaySpeechOptions) => {
    const text = options.text.trim();
    if (!text) {
      setError('没有可朗读的内容。');
      return;
    }
    setError(null);
    const runId = nextSpeechRun();
    activeRunRef.current = runId;
    setState({
      playing: true,
      uid: options.uid,
      speed: options.speed,
      completed: 0,
      repeat: options.repeat,
    });

    try {
      let completed = 0;
      while (options.repeat === 'inf' || completed < options.repeat) {
        if (!isSpeechRunActive(runId)) return;
        await speakOnce(
          { text, lang: options.lang, rate: options.rate },
          () => !isSpeechRunActive(runId),
        );
        if (!isSpeechRunActive(runId)) return;
        completed += 1;
        setState({
          playing: true,
          uid: options.uid,
          speed: options.speed,
          completed,
          repeat: options.repeat,
        });
        if (options.repeat !== 'inf' && completed >= options.repeat) break;
        await wait(420);
      }

      if (isSpeechRunActive(runId)) {
        setState({
          playing: false,
          uid: options.uid,
          speed: options.speed,
          completed,
          repeat: options.repeat,
        });
      }
    } catch (speechError) {
      if (!isSpeechRunActive(runId)) return;
      setState({
        playing: false,
        uid: options.uid,
        speed: options.speed,
        completed: 0,
        repeat: options.repeat,
      });
      setError(friendlySpeechError(speechError));
    }
  }, []);

  return { state, error, play, stop, clearError };
}
