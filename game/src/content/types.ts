/**
 * Content model of the game.
 *
 * Everything a designer adds — islands, animals, missions, boats, phrases — is plain data
 * described by these types. Adding content means adding an object to one of the lists in
 * this folder; the engine never needs to change for a new animal or a new mission.
 * `validate.ts` checks every reference (run `npm run check-content`).
 */

export type Lang = 'kk' | 'ru';
export const LANGS: Lang[] = ['kk', 'ru'];

/** Text in every game language. */
export type Text = Record<Lang, string>;

/** A spoken line. `id` is also the audio file name: public/voice/<lang>/<id>.mp3 */
export interface Phrase extends Text {
  id: string;
  /** Who says it (for the voice generator). Default: alem. */
  speaker?: 'alem' | 'daulet' | 'sheber' | string;
}

export type BoatId = 'rowboat' | 'sailboat' | 'motorboat' | 'steamer' | 'ship';
export type PortPiece =
  | 'house_yellow' | 'house_blue' | 'house_white' | 'shop' | 'task_board' | 'workshop'
  | 'lamp_post' | 'barrel' | 'crate' | 'rope_coil' | 'bollard';

/** Colours a 4-year-old knows; used for parcels and paint. */
export type KidColor = 'red' | 'blue' | 'yellow' | 'green' | 'orange' | 'purple' | 'pink' | 'white';

export interface BoatDef {
  id: BoatId;
  name: Text;
  /** GLB in public/models/, built by art/blender/*.py (bow along +X, waterline at 0). */
  model: string;
  scale: number;
  /** Rough hull length in metres (after scale): buoyancy sampling, wake, camera distance. */
  length: number;
  beam: number;
  maxSpeed: number;   // m/s
  accel: number;      // m/s²
  turnRate: number;   // rad/s at full speed
  passengers: number;
  cargo: number;
  /** Captain level that unlocks the boat. */
  level: number;
  price: number;      // shells
  /** Where passengers sit, model space [x, y, z, yaw]; one per passenger place. */
  passengerSeats?: [number, number, number, number][];
  /** Where parcels stand, model space [x, y, z]. */
  cargoSpots?: [number, number, number][];
  /** How much the boat rocks on waves: 1 = fully, big ships less (default 1). */
  sway?: number;
  /** Crew stands (at a wheel) instead of sitting. */
  crewStands?: boolean;
  /** Seats in model space (metres, before scale): [x, y, z, yaw]. yaw 0 = facing the bow (+X). */
  captainSeat: [number, number, number, number];
  helperSeat: [number, number, number, number];
}

export interface ZoneDef {
  id: string;
  name: Text;
  /** Circle the boat can sail in; a soft current turns the boat back at the edge. */
  center: [number, number];
  radius: number;
  minBoat: BoatId;
  minLevel: number;
  /** Wave strength multiplier for this zone (1 = lagoon). */
  waves: number;
  current?: SeaCurrent;
}

export interface SeaCurrent {
  center: [number, number];
  radius: number;
  /** Flow in metres per second along X and Z. */
  velocity: [number, number];
}

export type Species =
  | 'rabbit' | 'monkey' | 'panda' | 'turtle' | 'penguin' | 'polar_bear' | 'raccoon' | 'otter' | 'human';

export interface ResidentDef {
  id: string;
  name: Text;
  species: Species;
  /** GLB in public/models/characters/ when ready; until then a coloured placeholder is drawn. */
  model?: string;
  /** Optional portrait asset when the resident has no GLB portrait. */
  portrait?: string;
  color: string;
  /** Home island. */
  home: string;
  greeting: Phrase;
}

export interface BuildingSlot {
  piece: PortPiece;
  /** Metres along the shore (right of the pier, looking at the island from the sea). */
  along: number;
  /** Metres inland from the shoreline. */
  back: number;
  /** Extra yaw in degrees (0 = front faces the sea). */
  rot?: number;
}

export interface PortDef {
  name: Text;
  /** Direction from the island centre to the pier, degrees (0 = +X, 90 = −Z / "north"). */
  facing: number;
  pierLength: number; // number of 4 m pier sections
  buildings: BuildingSlot[];
  hasWorkshop: boolean;
  hasShop: boolean;
}

export interface IslandDef {
  id: string;
  name: Text;
  zone: string;
  x: number;
  z: number;
  radius: number;
  height: number;
  seed: number;
  trees: number;
  /** Tree look: leafy, pine, palm. */
  flora?: 'leafy' | 'pine' | 'palm' | 'mixed';
  terrain?: 'volcanic';
  port?: PortDef;
  /**
   * Island outline as overlapping ellipses, metres relative to the island centre (x east, z south).
   * `rot` turns the ellipse (radians), `h` scales its height (1 = `height`), `cut: true` carves
   * water out (a bay). Without lobes the island is one circle of `radius`, which stays the
   * bounding size used by zones, the map and tapping.
   */
  lobes?: IslandLobe[];
  /** Painted vegetable beds on flat grass (carrot island). */
  beds?: boolean;
  /** One big landmark visible from across the zone; `x`/`z` relative to the island centre. */
  landmark?: { kind: LandmarkKind; x: number; z: number; rot?: number };
  /**
   * Camera while moored here: it looks from the sea (the pier direction, turned by `yaw` degrees
   * towards the mooring side), `dist`/`height` metres away, aiming `pull` of the way from the boat
   * to the landmark. Every port has a sensible default.
   */
  dockCamera?: { yaw?: number; dist?: number; height?: number; pull?: number; lookUp?: number };
}

export interface IslandLobe { x: number; z: number; rx: number; rz: number; rot?: number; h?: number; cut?: boolean }

export type LandmarkKind =
  | 'flag' | 'carrot_mill' | 'banana_palms' | 'bamboo_grove' | 'turtle_rock'
  | 'lighthouse' | 'smokehouse' | 'volcano' | 'clock_tower' | 'igloo' | 'iceberg';

/* ---------------------------------------------------------------- missions */

export interface ParcelSpec { color: KidColor; count: number }

/**
 * A mission is a list of steps done in order. Each step is a small building block:
 * "take → bring → give", "find → collect", "do in the workshop".
 * New step types are added in `missions/engine.ts` (one `case` each).
 */
export type MissionStep =
  | { type: 'board_passenger'; resident: string; at: string }
  | { type: 'drop_passenger'; resident: string; at: string }
  | { type: 'load_parcels'; parcels: ParcelSpec[]; at: string; hint?: Text }
  | { type: 'unload_parcels'; at: string; parcels?: ParcelSpec[]; hint?: Text }
  | { type: 'collect'; item: 'trash' | 'ball' | 'bottle' | 'pumice'; count: number; area: { x: number; z: number; r: number } }
  | { type: 'visit'; at: string };

export interface MissionDef {
  id: string;
  title: Text;
  /** Resident who asks for help (shown on the task card). */
  giver: string;
  /** Island where the mission is offered on the task board. */
  board: string;
  zone: string;
  minLevel: number;
  repeatable: boolean;
  reward: { shells: number; stars: 1 | 2 | 3 };
  /** Picture on the task card, e.g. ['rabbit', 'arrow', 'island:banana']. */
  card: string[];
  intro: Phrase;
  done: Phrase;
  steps: MissionStep[];
}

export interface LevelDef {
  level: number;
  stars: number; // total stars needed
  unlocks: Text;
}
