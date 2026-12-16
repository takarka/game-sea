import { describe, it, expect } from 'vitest';
import { applyEvent, startMission, currentTarget } from './missions';
import { mission, missionsAt } from '../content';
import { LIGHTHOUSE_MISSION_ID } from '../content/missions/greenIslands';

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

  it('requires both lighthouse supplies in order and offers the chapter once', () => {
    const def = mission(LIGHTHOUSE_MISSION_ID);
    expect(missionsAt('bamboo', 3, {})).not.toContain(def);
    expect(missionsAt('bamboo', 4, {})).toContain(def);
    const bulb = applyEvent(def, startMission(def), { type: 'docked', island: 'bamboo' }).run;
    expect(currentTarget(def, bulb)).toEqual({ island: 'turtle_beach' });
    expect(applyEvent(def, bulb, { type: 'docked', island: 'lighthouse' }).run).toBe(bulb);
    const supplies = applyEvent(def, bulb, { type: 'docked', island: 'turtle_beach' }).run;
    expect(supplies.cargo).toEqual([{ color: 'yellow', count: 1 }, { color: 'blue', count: 1 }]);
    expect(currentTarget(def, supplies)).toEqual({ island: 'lighthouse' });
    const delivered = applyEvent(def, supplies, { type: 'docked', island: 'lighthouse' }).run;
    expect(delivered.finished).toBe(true);
    expect(delivered.cargo).toEqual([]);
    expect(missionsAt('bamboo', 4, { [def.id]: 1 })).not.toContain(def);
  });

  it('takes the scarf from the fishing village and unloads it at the lighthouse', () => {
    const def = mission('open_sea_warm_scarf');
    expect(missionsAt('fishing_village', 4, {})).not.toContain(def);
    expect(missionsAt('fishing_village', 5, {})).toContain(def);
    const loaded = applyEvent(def, startMission(def), { type: 'docked', island: 'fishing_village' }).run;
    expect(loaded.cargo).toEqual([{ color: 'blue', count: 1 }]);
    expect(currentTarget(def, loaded)).toEqual({ island: 'lighthouse' });
    expect(applyEvent(def, loaded, { type: 'docked', island: 'bamboo' }).run).toBe(loaded);
    const delivered = applyEvent(def, loaded, { type: 'docked', island: 'lighthouse' }).run;
    expect(delivered.finished).toBe(true);
    expect(delivered.cargo).toEqual([]);
  });

  it('counts only pumice toward the volcanic island goal', () => {
    const def = mission('open_sea_pumice');
    const start = startMission(def);
    expect(applyEvent(def, start, { type: 'collected', item: 'trash' }).run).toBe(start);
    const first = applyEvent(def, start, { type: 'collected', item: 'pumice' }).run;
    expect(first.collected).toBe(1);
    expect(first.finished).toBe(false);
    const second = applyEvent(def, first, { type: 'collected', item: 'pumice' }).run;
    expect(second.collected).toBe(2);
    expect(second.finished).toBe(false);
    expect(applyEvent(def, second, { type: 'collected', item: 'pumice' }).run.finished).toBe(true);
  });

  it('unloads one post parcel per destination and preserves the other parcel', () => {
    const def = mission('open_sea_port_mail');
    const loaded = applyEvent(def, startMission(def), { type: 'docked', island: 'island_city' }).run;
    expect(loaded.cargo).toEqual([{ color: 'blue', count: 1 }, { color: 'yellow', count: 1 }]);
    expect(applyEvent(def, loaded, { type: 'docked', island: 'volcanic_island' }).run).toBe(loaded);

    const firstDelivery = applyEvent(def, loaded, { type: 'docked', island: 'fishing_village' }).run;
    expect(firstDelivery.cargo).toEqual([{ color: 'yellow', count: 1 }]);
    expect(loaded.cargo).toHaveLength(2);
    expect(currentTarget(def, firstDelivery)).toEqual({ island: 'volcanic_island' });
    expect(applyEvent(def, firstDelivery, { type: 'docked', island: 'fishing_village' }).run).toBe(firstDelivery);

    const finished = applyEvent(def, firstDelivery, { type: 'docked', island: 'volcanic_island' }).run;
    expect(finished.finished).toBe(true);
    expect(finished.cargo).toEqual([]);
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
