import { createRoot } from 'react-dom/client';
import { purgeDemoStorageIfDisallowed } from '@/utils/demoStorageGuard';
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

createRoot(document.getElementById('root')!).render(<App />);
