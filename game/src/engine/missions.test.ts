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
    const docked = applyEvent(def, startMission(def), { type: 'docked', island: 'home' }).run;
    expect(docked.step).toBe(0); // docking alone does not load: the child loads by hand
    expect(applyEvent(def, docked, { type: 'loaded', island: 'home', parcels: [{ color: 'blue', count: 1 }] }).run).toBe(docked);
    let run = applyEvent(def, docked, { type: 'loaded', island: 'home', parcels: [{ color: 'red', count: 1 }] }).run;
    expect(run.cargo).toEqual([{ color: 'red', count: 1 }]);
    run = applyEvent(def, run, { type: 'docked', island: 'banana' }).run;
    expect(run.finished).toBe(true);
  });

  it('offers the green parcel at level three and delivers it only at Turtle Beach', () => {
    const def = mission('green_turtle_parcel');
    expect(missionsAt('bamboo', 2, {})).not.toContain(def);
    expect(missionsAt('bamboo', 3, {})).toContain(def);
    const loaded = applyEvent(def, startMission(def), { type: 'loaded', island: 'bamboo', parcels: [{ color: 'green', count: 1 }] }).run;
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
    const bulb = applyEvent(def, startMission(def), { type: 'loaded', island: 'bamboo', parcels: [{ color: 'yellow', count: 1 }] }).run;
    expect(currentTarget(def, bulb)).toEqual({ island: 'turtle_beach' });
    expect(applyEvent(def, bulb, { type: 'docked', island: 'lighthouse' }).run).toBe(bulb);
    expect(applyEvent(def, bulb, { type: 'docked', island: 'turtle_beach' }).run).toBe(bulb);
    const supplies = applyEvent(def, bulb, { type: 'loaded', island: 'turtle_beach', parcels: [{ color: 'blue', count: 1 }] }).run;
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
    const loaded = applyEvent(def, startMission(def), { type: 'loaded', island: 'fishing_village', parcels: [{ color: 'blue', count: 1 }] }).run;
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
    // order of colours does not matter, the amounts do
    const loaded = applyEvent(def, startMission(def), { type: 'loaded', island: 'island_city', parcels: [{ color: 'yellow', count: 1 }, { color: 'blue', count: 1 }] }).run;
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

describe('hand loading (stage 7)', () => {
  it('needs the right count of the right colour', async () => {
    const { applyEvent, pendingLoad, startMission } = await import('./missions');
    const { mission } = await import('../content');
    const def = mission('lagoon_blue_parcels');
    const start = startMission(def);
    expect(pendingLoad(def, start, 'banana')).toEqual([{ color: 'blue', count: 2 }]);
    expect(pendingLoad(def, start, 'home')).toBeNull();
    expect(applyEvent(def, start, { type: 'loaded', island: 'banana', parcels: [{ color: 'blue', count: 1 }] }).run).toBe(start);
    expect(applyEvent(def, start, { type: 'loaded', island: 'home', parcels: [{ color: 'blue', count: 2 }] }).run).toBe(start);
    const ok = applyEvent(def, start, { type: 'loaded', island: 'banana', parcels: [{ color: 'blue', count: 2 }] }).run;
    expect(ok.step).toBe(1);
    expect(pendingLoad(def, ok, 'banana')).toBeNull();
  });

  it('keeps an old save that waits on a load step working', async () => {
    const { applyEvent, pendingLoad } = await import('./missions');
    const { mission } = await import('../content');
    const def = mission('lagoon_red_parcel');
    // a v6 save: the mission was accepted somewhere else and the boat has not loaded yet
    const old = { id: def.id, step: 0, collected: 0, aboard: [], cargo: [], finished: false };
    const docked = applyEvent(def, old, { type: 'docked', island: 'home' }).run;
    expect(pendingLoad(def, docked, 'home')).toEqual([{ color: 'red', count: 1 }]);
    // a v6 save that already loaded the parcel goes on as before
    const loadedOld = { ...old, step: 1, cargo: [{ color: 'red' as const, count: 1 }] };
    expect(applyEvent(def, loadedOld, { type: 'docked', island: 'banana' }).run.finished).toBe(true);
  });
});

describe('passenger wishes', () => {
  it('picks a wish for some trips and checks the speed', async () => {
    const { wishFor, wishHolds } = await import('./missions');
    const wishes = [0, 1, 2].map((n) => wishFor('lagoon_granny_visit', n));
    expect(wishes).toContain(undefined);
    expect(wishes).toContain('slow');
    expect(wishes).toContain('fast');
    expect(wishHolds('slow', 0.4)).toBe(true);
    expect(wishHolds('slow', 1)).toBe(false);
    expect(wishHolds('slow', 0)).toBe(false);
    expect(wishHolds('fast', 0.9)).toBe(true);
    expect(wishHolds('fast', 0.4)).toBe(false);
  });
});
