import { describe, it, expect } from 'vitest';
import { applyEvent, startMission, currentTarget } from './missions';
import { mission, missionsAt } from '../content';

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

  it('offers the green parcel at level three and delivers it only at Turtle Beach', () => {
    const def = mission('green_turtle_parcel');
    expect(missionsAt('bamboo', 2, {})).not.toContain(def);
    expect(missionsAt('bamboo', 3, {})).toContain(def);
    const loaded = applyEvent(def, startMission(def), { type: 'docked', island: 'bamboo' }).run;
    expect(loaded.cargo).toEqual([{ color: 'green', count: 1 }]);
    expect(currentTarget(def, loaded)).toEqual({ island: 'turtle_beach' });
    expect(applyEvent(def, loaded, { type: 'docked', island: 'home' }).run).toBe(loaded);
    const delivered = applyEvent(def, loaded, { type: 'docked', island: 'turtle_beach' }).run;
    expect(delivered.finished).toBe(true);
    expect(delivered.cargo).toEqual([]);
  });
});

describe('progress', () => {
  it('reports the steps done at one docking', async () => {
    const { progress, startMission } = await import('./missions');
    const { mission } = await import('../content');
    const def = mission('lagoon_granny_visit');
    let r = startMission(def);
    const a = progress(def, r, { type: 'docked', island: 'carrot' });
    expect(a.done.map((s) => s.type)).toEqual(['board_passenger']);
    r = a.run;
    const b = progress(def, r, { type: 'docked', island: 'banana' });
    expect(b.done.map((s) => s.type)).toEqual(['drop_passenger']);
    expect(b.run.finished).toBe(true);
  });
  it('counts pickups', async () => {
    const { progress, startMission } = await import('./missions');
    const { mission } = await import('../content');
    const def = mission('lagoon_clean_sea');
    let r = startMission(def);
    for (let i = 0; i < 4; i++) { const p = progress(def, r, { type: 'collected', item: 'trash' }); expect(p.collectedNow).toBe(true); r = p.run; }
    expect(r.collected).toBe(4);
    const last = progress(def, r, { type: 'collected', item: 'trash' });
    expect(last.run.finished).toBe(true);
  });
});
