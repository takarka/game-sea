import { useSyncExternalStore } from 'react';

/**
 * "Install the app" support. Chrome/Edge/Android fire `beforeinstallprompt` once, early, so it is caught
 * here (imported from main.tsx) and kept until the Parents Corner asks for it.
 */
interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export type InstallState = 'installed' | 'available' | 'ios' | 'browser';

let deferred: InstallPromptEvent | null = null;
let installed = false;
let snapshot: InstallState = 'browser';
const listeners = new Set<() => void>();

const standalone = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: fullscreen)').matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true);
const isIos = () => typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent);

function compute(): InstallState {
  if (installed || standalone()) return 'installed';
  if (deferred) return 'available';
  return isIos() ? 'ios' : 'browser';
}
function update() {
  const next = compute();
  if (next !== snapshot) { snapshot = next; listeners.forEach((l) => l()); }
}

if (typeof window !== 'undefined') {
  snapshot = compute();
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e as InstallPromptEvent; update(); });
  window.addEventListener('appinstalled', () => { installed = true; deferred = null; update(); });
}

export function useInstallState(): InstallState {
  return useSyncExternalStore((cb) => { listeners.add(cb); return () => { listeners.delete(cb); }; }, () => snapshot, () => 'browser');
}

/** Shows the browser's install dialog (only when `available`). */
export async function promptInstall(): Promise<void> {
  if (!deferred) return;
  const ev = deferred;
  await ev.prompt();
  const { outcome } = await ev.userChoice;
  if (outcome === 'accepted') installed = true;
  deferred = null; // the event can be used only once
  update();
}
