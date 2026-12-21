import { createRoot } from 'react-dom/client';
import { Capacitor } from '@capacitor/core';
import '@fontsource/lora/latin-400.css';
import '@fontsource/lora/latin-400-italic.css';
import '@fontsource/lora/latin-500.css';
import '@fontsource/lora/latin-600.css';
import '@fontsource/lora/latin-700.css';
import './styles.css';
import App from './App';
import { AppProvider } from './state';

const isNative = Capacitor.isNativePlatform();

if (isNative) {
  document.documentElement.classList.add('is-native');
} else if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const serviceWorkerUrl = new URL('sw.js', document.baseURI).href;
    navigator.serviceWorker.register(serviceWorkerUrl).catch((error) => {
      console.warn('拾词 service worker 注册失败', error);
    });
  });
}

const container = document.getElementById('root');
if (!container) throw new Error('Root element not found');

createRoot(container).render(
  <AppProvider>
    <App />
  </AppProvider>,
);
