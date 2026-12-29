import { createRoot } from 'react-dom/client';
import { purgeDemoStorageIfDisallowed } from '@/utils/demoStorageGuard';
import { detectInitialUiLocale, loadLocaleAsync, UI_LOCALE_META } from '@/locales/loader';
import App from './App.tsx';
import './index.css';

// Run BEFORE React mounts and Zustand stores hydrate persisted state
purgeDemoStorageIfDisallowed();

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Service worker registration skipped when unsupported or blocked in iframe
    });
  });
}

async function bootstrap() {
  const initialLocale = detectInitialUiLocale();
  document.documentElement.lang = UI_LOCALE_META[initialLocale].htmlLang;
  await loadLocaleAsync(initialLocale);
  createRoot(document.getElementById('root')!).render(<App />);
}

void bootstrap();
