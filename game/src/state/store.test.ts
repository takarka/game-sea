import { beforeEach, describe, expect, it } from 'vitest';
import { migrateSave, SAVE_VERSION, useGame } from './store';
import { WISH_SECONDS, wishFor } from '../engine/missions';
import { BOTTLE_SHELLS, SEA_STICKERS } from '../content/stickers';

const s = () => useGame.getState();

beforeEach(() => {
  s().resetProgress();
  useGame.setState({ dockedAt: null, celebration: null, toast: null, wishTime: 0 });
});

describe('hand loading in the store', () => {
  it('waits on the pier until the child loads the red box, then delivers it', () => {
    s().setDocked('home');
    s().accept('lagoon_red_parcel');
    expect(s().active?.step).toBe(0);
    expect(s().active?.cargo).toEqual([]);
    s().loadParcels([{ color: 'red', count: 1 }]);
    expect(s().active?.step).toBe(1);
    expect(s().active?.cargo).toEqual([{ color: 'red', count: 1 }]);
    expect(s().note?.step.type).toBe('load_parcels');
    s().setDocked(null);
    s().setDocked('banana');
    expect(s().active).toBeNull();
    expect(s().celebration?.missionId).toBe('lagoon_red_parcel');
    expect(s().stickers).toContain('resident:maimyl');
    expect(s().stickers).toContain('island:banana');
  });
});

describe('passenger wish', () => {
  it('gives one bonus star when the wish came true, never takes anything', () => {
    const id = 'lagoon_granny_visit';
    const times = [0, 1, 2].find((n) => wishFor(id, n) === 'slow')!;
    useGame.setState({ completed: { [id]: times } });
    s().setDocked('carrot');
    s().accept(id);
    expect(s().active?.aboard).toEqual(['akzhan']);
    expect(s().active?.wish).toBe('slow');
    s().setDocked(null);
    s().wishTick(1, 1, true); // too fast: nothing happens
    expect(s().wishTime).toBe(0);
    for (let k = 0; k < WISH_SECONDS; k++) s().wishTick(0.4, 1, true);
    expect(s().active?.wishMet).toBe(true);
    const starsBefore = s().stars;
    s().setDocked('banana');
    expect(s().celebration?.bonus).toBe('slow');
    expect(s().celebration?.stars).toBe(3);
    expect(s().stars).toBe(starsBefore + 3);
  });

  it('without the wish the reward is the usual one', () => {
    const id = 'lagoon_granny_visit';
    const times = [0, 1, 2].find((n) => wishFor(id, n) === 'fast')!;
    useGame.setState({ completed: { [id]: times } });
    s().setDocked('carrot');
    s().accept(id);
    s().setDocked(null);
    s().setDocked('banana');
    expect(s().celebration?.bonus).toBeUndefined();
    expect(s().celebration?.stars).toBe(2);
  });
});

describe('sea pickups and stickers', () => {
  it('shells add one, bottles give sea stickers then shells', () => {
    s().pickup('shell');
    expect(s().shells).toBe(1);
    for (const id of SEA_STICKERS) {
      const t = s().pickup('bottle');
      expect(t?.sticker).toBe(id);
    }
    const t = s().pickup('bottle');
    expect(t?.shells).toBe(BOTTLE_SHELLS);
    expect(s().shells).toBe(1 + BOTTLE_SHELLS);
  });

  it('first docking at an island gives its sticker once', () => {
    s().setDocked('carrot');
    expect(s().toast?.sticker).toBe('island:carrot');
    const key = s().toast?.key;
    s().setDocked(null);
    s().setDocked('carrot');
    expect(s().toast?.key).toBe(key);
  });
});

describe('save migration', () => {
  it('is at version 7', () => expect(SAVE_VERSION).toBe(7));

  it('keeps a v6 save with an active mission and fills the album from finished tasks', () => {
    const v6 = {
      lang: 'ru', muted: false, onboarded: true, sessionLimitMin: 0, boat: 'rowboat', boats: ['rowboat'],
      boatColor: null, speedLevel: 0, shells: 12, stars: 5, completed: { lagoon_granny_visit: 2 },
      active: { id: 'lagoon_red_parcel', step: 0, collected: 0, aboard: [], cargo: [], finished: false },
      fishAboard: false, motorFuel: 10,
    };
    const out = migrateSave(v6, 6);
    expect(out.active).toEqual(v6.active);
    expect(out.shells).toBe(12);
    expect(out.stickers).toContain('island:home');
    expect(out.stickers).toContain('resident:akzhan');
    expect(out.stickers).toContain('island:banana');
    expect(out.stickers).not.toContain('resident:maimyl');
  });

  it('migrates very old saves too', () => {
    const v1 = { lang: 'kk', boat: 'rowboat', boats: ['rowboat'], shells: 0, stars: 0, completed: {}, active: null };
    const out = migrateSave(v1, 1);
    expect(out.stickers).toEqual(['island:home']);
    expect(out.motorFuel).toBeGreaterThan(0);
  });
});

describe('save migration with missing fields', () => {
  it('fills a partial v6 save with safe defaults', () => {
    const out = migrateSave({ version: 6, lang: 'ru', stars: 2, shells: 14, onboarded: true }, 6);
    expect(out.speedLevel).toBe(0);
    expect(out.boats).toEqual(['rowboat']);
    expect(out.completed).toEqual({});
    expect(out.active).toBeNull();
  });
});
