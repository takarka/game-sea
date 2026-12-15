import { describe, it, expect } from 'vitest';
import { applyEvent, startMission, currentTarget } from './missions';
import { mission } from '../content';

describe('mission engine', () => {
  it('carries a passenger from one port to another', () => {
    const def = mission('lagoon_granny_visit');
    let run = startMission(def);
    expect(currentTarget(def, run)).toEqual({ island: 'carrot' });
    run = applyEvent(def, run, { type: 'docked', island: 'banana' }).run; // wrong port: nothing happens
    expect(run.step).toBe(0);
    run = applyEvent(def, run, { type: 'docked', island: 'carrot' }).run;
    expect(run.aboard).toEqual(['akzhan']);
    run = applyEvent(def, run, { type: 'docked', island: 'banana' }).run;
    expect(run.finished).toBe(true);
    expect(run.aboard).toEqual([]);
  });

  it('counts collected items until the target', () => {
    const def = mission('lagoon_clean_sea');
    let run = startMission(def);
    for (let i = 0; i < 4; i++) run = applyEvent(def, run, { type: 'collected', item: 'trash' }).run;
    expect(run.collected).toBe(4);
    expect(run.finished).toBe(false);
    run = applyEvent(def, run, { type: 'collected', item: 'trash' }).run;
    expect(run.finished).toBe(true);
  });

  it('loads and unloads parcels', () => {
    const def = mission('lagoon_red_parcel');
    let run = applyEvent(def, startMission(def), { type: 'docked', island: 'home' }).run;
    expect(run.cargo).toEqual([{ color: 'red', count: 1 }]);
    run = applyEvent(def, run, { type: 'docked', island: 'banana' }).run;
    expect(run.finished).toBe(true);
  });
});
