import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './i18n';
import './style.css';
import './ui/port.css';
import App from './App';
import './state/pwaInstall';

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);

// PWA: installable and playable offline. Only in the production build (the dev server must never cache).
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => { navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {}); });
}
