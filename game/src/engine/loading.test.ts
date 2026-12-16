import { describe, it, expect } from 'vitest';
import { canLoad, dockBoxes, expandParcels, stillNeeded } from './loading';

describe('pier boxes', () => {
  it('puts the needed boxes and 3–5 boxes in all on the pier', () => {
    const one = dockBoxes([{ color: 'red', count: 1 }], 'a');
    expect(one).toHaveLength(3);
    expect(one.filter((c) => c === 'red')).toHaveLength(1);
    const two = dockBoxes([{ color: 'blue', count: 2 }], 'b');
    expect(two).toHaveLength(4);
    expect(two.filter((c) => c === 'blue')).toHaveLength(2);
    const mail = dockBoxes([{ color: 'blue', count: 1 }, { color: 'yellow', count: 1 }], 'c');
    expect(mail).toHaveLength(4);
    expect(new Set(mail).size).toBe(4);
    expect(dockBoxes([{ color: 'blue', count: 2 }], 'b')).toEqual(two); // stable
  });

  it('loads only what is still needed', () => {
    const need = [{ color: 'blue' as const, count: 2 }];
    expect(expandParcels(need)).toEqual(['blue', 'blue']);
    expect(canLoad(need, [], 'red')).toBe(false);
    expect(canLoad(need, [], 'blue')).toBe(true);
    expect(canLoad(need, ['blue'], 'blue')).toBe(true);
    expect(canLoad(need, ['blue', 'blue'], 'blue')).toBe(false);
    expect(stillNeeded(need, ['blue'])).toEqual(['blue']);
    expect(stillNeeded(need, ['blue', 'blue'])).toEqual([]);
  });
});
