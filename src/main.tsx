import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {ErrorBoundary} from './components/ErrorBoundary';
import {FirebaseAuthProvider} from './contexts/FirebaseContext';
import './index.css';

// Tier 1 Demo Key quota & auth failure defense (must register before React render)
(window as unknown as {gm_authFailure?: () => void}).gm_authFailure = () => {
  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
};

// Recover once if a lazy-loaded Vite chunk hash went stale after a new deployment
window.addEventListener('vite:preloadError', (event) => {
  try {
    const key = 'vve-preload-reload-ts';
    const last = Number(window.sessionStorage.getItem(key) || '0');
    if (Date.now() - last > 15000) {
      event.preventDefault();
      window.sessionStorage.setItem(key, String(Date.now()));
      window.location.reload();
    }
  } catch {
    // Ignore storage restrictions
  }
});

const origConsoleError = console.error;
console.error = (...args: unknown[]) => {
  origConsoleError.apply(console, args);
  const msg = args.map((a) => String(a)).join(' ');
  if (msg.includes('OverQuotaMapError') || msg.includes('QuotaExceededError')) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
};

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary
    fullScreen
    title="De applicatie kon niet worden geladen"
    description="Er trad een onverwachte fout op. Vernieuw de pagina of probeer opnieuw."
  >
    <FirebaseAuthProvider>
      <App />
    </FirebaseAuthProvider>
  </ErrorBoundary>
);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => undefined);
  });
}
