import type { KidColor, ParcelSpec } from './types';

/** Unload everything, or return the remaining cargo after an exact partial delivery. */
export function unloadParcels(cargo: ParcelSpec[], delivery?: ParcelSpec[]): ParcelSpec[] | null {
  if (!delivery) return [];
  const requested = new Map<KidColor, number>();
  for (const { color, count } of delivery) requested.set(color, (requested.get(color) ?? 0) + count);

  const remaining: ParcelSpec[] = [];
  for (const parcel of cargo) {
    const need = requested.get(parcel.color) ?? 0;
    const unloaded = Math.min(need, parcel.count);
    if (unloaded > 0) requested.set(parcel.color, need - unloaded);
    if (unloaded < parcel.count) remaining.push({ ...parcel, count: parcel.count - unloaded });
  }
  return [...requested.values()].some((count) => count > 0) ? null : remaining;
}
