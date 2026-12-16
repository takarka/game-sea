/**
 * The free part of the screen (CSS px) where the workshop camera must show the boat:
 * everything not covered by the workshop panel, Шебер-ата's bubble and the top counters.
 * The workshop UI measures its DOM and publishes the rect; WorkshopView frames the camera into it.
 */
export interface FrameRect { left: number; top: number; right: number; bottom: number }

let current: FrameRect | null = null;
const listeners = new Set<() => void>();

export const getWorkshopFrame = () => current;

export function setWorkshopFrame(rect: FrameRect | null) {
  const same = rect && current
    && Math.abs(rect.left - current.left) < 1 && Math.abs(rect.top - current.top) < 1
    && Math.abs(rect.right - current.right) < 1 && Math.abs(rect.bottom - current.bottom) < 1;
  if (same || (!rect && !current)) return;
  current = rect;
  listeners.forEach((fn) => fn());
}

export function onWorkshopFrame(fn: () => void) {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

/** Fallback when the UI has not measured yet: panel right (landscape) or bottom sheet (portrait). */
export function guessWorkshopFrame(width: number, height: number): FrameRect {
  if (width >= height) {
    const panel = Math.min(380, width * 0.46);
    return { left: 12, top: 72, right: width - panel - 24, bottom: height - 96 };
  }
  return { left: 12, top: 76, right: width - 12, bottom: height * 0.5 - 90 };
}
