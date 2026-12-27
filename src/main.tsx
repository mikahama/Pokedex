import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/tokens.css';
import './styles/global.css';
import { App } from './App';

// Register our custom Service Worker in production builds and start background artwork caching
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js', { scope: './' })
      .then((reg) => {
        const triggerWarm = (sw: ServiceWorker | null) => {
          if (!sw) return;
          // Slight delay so initial render stays crisp before background caching starts
          window.setTimeout(() => sw.postMessage({ type: 'WARM_ARTWORK' }), 1500);
        };
        if (reg.active) {
          triggerWarm(reg.active);
        } else if (reg.installing) {
          reg.installing.addEventListener('statechange', (e) => {
            const target = e.target as ServiceWorker;
            if (target.state === 'activated') triggerWarm(target);
          });
        }
      })
      .catch(() => {
        // SW registration skipped/failed (e.g. insecure origin)
      });
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
