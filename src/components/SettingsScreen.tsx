import { useState, type CSSProperties } from 'react';
import {
  Check,
  Download,
  Eye,
  EyeOff,
  Info,
  Languages,
  LoaderCircle,
  Minus,
  Plus,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Type,
  Volume2,
} from 'lucide-react';
import { TopBrand } from './TopBrand';
import { isAiConfigured, testAiConnection } from '../lib/translate';
import { repeatLabel } from '../lib/format';
import { useApp } from '../state';
import type { Accent, RepeatMode } from '../types';

const REPEAT_OPTIONS: RepeatMode[] = [1, 3, 5, 'inf'];
const ACCENTS: Array<{ value: Accent; label: string; note: string }> = [
  { value: 'en-US', label: '美式', note: 'en-US' },
  { value: 'en-GB', label: '英式', note: 'en-GB' },
];

function formatRate(rate: number): string {
  return rate.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
}

export function SettingsScreen() {
  const {
    settings,
    updateSettings,
    isNative,
    canInstall,
    installApp,
    showToast,
  } = useApp();
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  const aiReady = isAiConfigured(settings);
  const selectedAccent = ACCENTS.find((item) => item.value === settings.accent) ?? ACCENTS[0];

  const changeAi = (patch: Parameters<typeof updateSettings>[0]) => {
    updateSettings(patch);
    setTestResult(null);
  };

  const changeFontSize = (delta: number) => {
    updateSettings({
      fontSize: Math.min(26, Math.max(16, settings.fontSize + delta)),
    });
  };

  const handleTestAi = async () => {
    if (testing) return;
    setTesting(true);
    setTestResult(null);
    try {
      const translation = await testAiConnection(settings);
      setTestResult({
        ok: true,
        message: `连接成功 · “Small steps, every day.” → ${translation}`,
      });
    } catch (error) {
      setTestResult({
        ok: false,
        message: error instanceof Error ? error.message : '连接失败，请检查接口信息。',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleInstall = async () => {
    if (canInstall) {
      await installApp();
    } else if (!isNative) {
      showToast('请在浏览器菜单中选择“添加到主屏幕”');
    }
  };

  return (
    <div className="screen-content settings">
      <TopBrand />

      <header className="page-header">
        <div className="eyebrow">PREFERENCES</div>
        <h1 className="page-title">设置</h1>
        <p className="page-subtitle">调成适合你的声音和节奏，然后专心读下去。</p>
      </header>

      <section className="settings-card" aria-labelledby="settings-voice">
        <header className="settings-card__header">
          <span className="settings-icon">
            <Volume2 size={18} />
          </span>
          <div>
            <h2 id="settings-voice">发音</h2>
            <p>口音、语速与自动朗读</p>
          </div>
        </header>

        <div className="setting-block">
          <div className="setting-label">
            <span>口音</span>
            <small>{selectedAccent.value === 'en-GB' ? '英式发音' : '美式发音'} · {selectedAccent.note}</small>
          </div>
          <div className="segmented segmented--full" role="group" aria-label="选择发音口音">
            {ACCENTS.map((accent) => (
              <button
                key={accent.value}
                className={settings.accent === accent.value ? 'is-active' : ''}
                aria-pressed={settings.accent === accent.value}
                onClick={() => updateSettings({ accent: accent.value })}
              >
                {accent.label}
                <span className="segmented__note">{accent.note}</span>
              </button>
            ))}
          </div>
          <p className="helper-text">如果设备没有安装英式语音，会自动改用美式语音朗读。</p>
        </div>

        <div className="setting-block">
          <div className="setting-row">
            <div className="setting-label">
              <span>语速</span>
              <small>自动朗读和“常速”播放使用这个速度</small>
            </div>
            <strong className="setting-value">{formatRate(settings.rate)}×</strong>
          </div>
          <input
            className="range-input"
            type="range"
            min={0.6}
            max={1.2}
            step={0.05}
            value={settings.rate}
            onChange={(event) => updateSettings({ rate: Number(event.target.value) })}
            aria-label="朗读语速"
            style={
              {
                '--range-fill': `${((settings.rate - 0.6) / 0.6) * 100}%`,
              } as CSSProperties
            }
          />
          <div className="range-scale">
            <span>慢一点</span>
            <span>快一点</span>
          </div>
          <p className="helper-text">
            在查词面板里切到“慢速”时，会再放慢到约 {formatRate(Math.max(0.5, settings.rate * 0.72))}×。
          </p>
        </div>

        <div className="setting-row setting-row--divided">
          <div className="setting-label">
            <span>点词、点句后自动朗读</span>
            <small>轻点即读一遍；手动播放时按下方设置的次数重复</small>
          </div>
          <button
            role="switch"
            aria-checked={settings.autoSpeak}
            aria-label="点词或点句后自动朗读"
            className={`switch${settings.autoSpeak ? ' is-on' : ''}`}
            onClick={() => updateSettings({ autoSpeak: !settings.autoSpeak })}
          >
            <span />
          </button>
        </div>

        <div className="setting-block">
          <div className="setting-label">
            <span>手动播放时的重复次数</span>
            <small>也可以在查词面板里随时切换</small>
          </div>
          <div className="segmented segmented--full segmented--compact" role="group" aria-label="默认重复次数">
            {REPEAT_OPTIONS.map((option) => (
              <button
                key={String(option)}
                className={settings.defaultRepeat === option ? 'is-active' : ''}
                aria-pressed={settings.defaultRepeat === option}
                onClick={() => updateSettings({ defaultRepeat: option })}
              >
                {option === 'inf' ? '∞ 循环' : `${repeatLabel(option)}`}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="settings-card" aria-labelledby="settings-translate">
        <header className="settings-card__header">
          <span className="settings-icon">
            <Languages size={18} />
          </span>
          <div>
            <h2 id="settings-translate">翻译</h2>
            <p>在线免费翻译，或接入你自己的 AI 接口</p>
          </div>
        </header>

        <div className="segmented segmented--full" role="group" aria-label="选择翻译服务">
          <button
            className={settings.translationMode === 'free' ? 'is-active' : ''}
            aria-pressed={settings.translationMode === 'free'}
            onClick={() => changeAi({ translationMode: 'free' })}
          >
            <Info size={15} />
            免费在线
          </button>
          <button
            className={settings.translationMode === 'ai' ? 'is-active' : ''}
            aria-pressed={settings.translationMode === 'ai'}
            onClick={() => changeAi({ translationMode: 'ai' })}
          >
            <Sparkles size={15} />
            AI 翻译
          </button>
        </div>

        {settings.translationMode === 'free' ? (
          <p className="helper-text settings-note">
            免费方案使用 MyMemory 在线翻译，英文释义来自 Free Dictionary API。无需配置，但每日有免费额度，
            网络不稳定时可能较慢。常见词会优先使用内置的离线词典。
          </p>
        ) : (
          <div className="ai-panel">
            {!aiReady && (
              <div className="inline-warning">
                <Info size={15} />
                还差一点：填好接口地址、模型和 API Key 后 AI 才会生效。未填完整时会自动回退到免费翻译。
              </div>
            )}

            <label className="field">
              <span className="field__label">接口地址</span>
              <input
                className="text-input"
                type="url"
                inputMode="url"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={settings.aiBaseUrl}
                onChange={(event) => changeAi({ aiBaseUrl: event.target.value })}
                placeholder="https://api.deepseek.com"
                disabled={testing}
              />
              <span className="field__hint">兼容 OpenAI Chat Completions 的地址即可。</span>
            </label>

            <label className="field">
              <span className="field__label">模型</span>
              <input
                className="text-input"
                type="text"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={settings.aiModel}
                onChange={(event) => changeAi({ aiModel: event.target.value })}
                placeholder="deepseek-chat"
                disabled={testing}
              />
            </label>

            <label className="field">
              <span className="field__label">API Key</span>
              <span className="input-with-action">
                <input
                  className="text-input"
                  type={showKey ? 'text' : 'password'}
                  autoComplete="off"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  value={settings.aiApiKey}
                  onChange={(event) => changeAi({ aiApiKey: event.target.value })}
                  placeholder="sk-..."
                  disabled={testing}
                />
                <button
                  type="button"
                  className="input-action"
                  onClick={() => setShowKey((value) => !value)}
                  aria-label={showKey ? '隐藏 API Key' : '显示 API Key'}
                >
                  {showKey ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </span>
            </label>

            <div className="ai-actions">
              <button
                className="btn btn--ghost btn--small"
                onClick={() => void handleTestAi()}
                disabled={!aiReady || testing}
                data-testid="test-ai"
              >
                {testing ? (
                  <LoaderCircle size={15} className="spin" />
                ) : (
                  <Check size={15} />
                )}
                {testing ? '正在测试…' : '测试 AI 连接'}
              </button>
            </div>

            {testResult && (
              <div
                className={`test-result${testResult.ok ? ' is-success' : ' is-error'}`}
                role="status"
              >
                {testResult.message}
              </div>
            )}

            <ul className="settings-list">
              <li>常见词会优先用内置离线词典直接查到；AI 主要用于整句翻译和离线词典里没有的词。</li>
              <li>如果 AI 暂时不可用，会自动回退到免费翻译，并在结果里说明。</li>
              <li>
                <ShieldCheck size={14} />
                密钥只保存在本机，并只会在请求你填写的接口地址时使用。请勿在公共设备上填写。
              </li>
            </ul>
          </div>
        )}
      </section>

      <section className="settings-card" aria-labelledby="settings-reading">
        <header className="settings-card__header">
          <span className="settings-icon">
            <Type size={18} />
          </span>
          <div>
            <h2 id="settings-reading">阅读</h2>
            <p>正文字号也可以随时在阅读页右上角调整</p>
          </div>
        </header>

        <div className="setting-row">
          <div className="setting-label">
            <span>正文字号</span>
            <small>目前 {settings.fontSize} px</small>
          </div>
          <div className="font-stepper">
            <button
              onClick={() => changeFontSize(-1)}
              disabled={settings.fontSize <= 16}
              aria-label="减小字号"
            >
              <Minus size={15} />
            </button>
            <strong>{settings.fontSize}</strong>
            <button
              onClick={() => changeFontSize(1)}
              disabled={settings.fontSize >= 26}
              aria-label="增大字号"
            >
              <Plus size={15} />
            </button>
          </div>
        </div>
        <div
          className="font-preview"
          style={{ '--reading-size': `${settings.fontSize}px` } as CSSProperties}
          aria-hidden="true"
        >
          The quiet power of reading.
        </div>
      </section>

      <section className="settings-card" aria-labelledby="settings-app">
        <header className="settings-card__header">
          <span className="settings-icon">
            <Smartphone size={18} />
          </span>
          <div>
            <h2 id="settings-app">应用与数据</h2>
            <p>安装方式、本地数据和词典来源</p>
          </div>
        </header>

        <div className="install-row">
          <div className="setting-label">
            <span>{isNative ? 'Android 版已安装' : '添加到手机桌面'}</span>
            <small>
              {isNative
                ? '你正在使用打包好的 Android 应用'
                : '支持 PWA 的浏览器可以把拾词安装成独立应用'}
            </small>
          </div>
          {!isNative && (
            <button
              className="btn btn--primary btn--small"
              onClick={() => void handleInstall()}
              title={canInstall ? '安装到手机桌面' : '请使用浏览器菜单中的“添加到主屏幕”'}
            >
              <Download size={15} />
              {canInstall ? '安装' : '添加方法'}
            </button>
          )}
        </div>

        <p className="helper-text settings-note">
          文章、生词、句子和设置都保存在本机。卸载应用或清除应用数据会一并删除它们，请留意保留重要的内容。
        </p>

        <div className="about-box">
          <div className="about-box__brand">
            <strong>拾词</strong>
            <span>v1.1.0</span>
          </div>
          <p>把文章读进耳朵里。</p>
          <dl className="credits">
            <div>
              <dt>离线词典</dt>
              <dd>ECDICT · MIT License</dd>
            </div>
            <div>
              <dt>在线翻译</dt>
              <dd>MyMemory</dd>
            </div>
            <div>
              <dt>英文释义</dt>
              <dd>Free Dictionary API</dd>
            </div>
            <div>
              <dt>文档解析</dt>
              <dd>PDF.js（Apache-2.0）· JSZip（MIT）</dd>
            </div>
            <div>
              <dt>语音朗读</dt>
              <dd>系统文字转语音（TTS）</dd>
            </div>
          </dl>
        </div>
      </section>
    </div>
  );
}
