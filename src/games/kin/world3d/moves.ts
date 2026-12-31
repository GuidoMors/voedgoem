import { TILT } from "../geometry";
import type { ArmySpec, BuildingSpec } from "./buildings";
import type { BoardSpec } from "./describe";

const RISE = Math.sqrt(1 - TILT * TILT);
// More changes than this at once are not somebody's turn, but another game, a loaded save or a long absence.
const MANY = 6;

const sameLand = (a: BoardSpec, b: BoardSpec) => a.tiles.length === b.tiles.length && a.rivers.length === b.rivers.length
  && a.tiles.every((tile, index) => tile.terrain === b.tiles[index].terrain);

// On land an army hops to another tile, at sea it sails, and it shifts when it only makes room on its own tile.
export type Way = "hop" | "sail" | "shift";
export interface March { army: ArmySpec; from: ArmySpec; way: Way }

export interface Changes {
  // Armies that stand somewhere else now, that are new, that are gone and whose strength changed.
  marches: March[];
  landed: ArmySpec[];
  lost: ArmySpec[];
  changed: { army: ArmySpec; by: number }[];
  risen: BuildingSpec[];
  crumbled: BuildingSpec[];
}
export const NOTHING: Changes = { marches: [], landed: [], lost: [], changed: [], risen: [], crumbled: [] };

// What there is to show when one board follows another. With `all` it does not matter how much it is.
export function boardChanges(before: BoardSpec | null, after: BoardSpec, all = false): Changes {
  if (!before || !sameLand(before, after)) return NOTHING;
  const armies = new Map(before.armies.map(army => [army.id, army]));
  const marches = after.armies.flatMap((army): March[] => {
    const from = armies.get(army.id);
    if (!from) return [];
    if (from.x !== army.x || from.z !== army.z) return [{ army, from, way: from.afloat && army.afloat ? "sail" : "hop" }];
    return from.offset !== army.offset ? [{ army, from, way: "shift" }] : [];
  });
  const landed = after.armies.filter(army => !armies.has(army.id));
  const still = new Set(after.armies.map(army => army.id));
  const lost = before.armies.filter(army => !still.has(army.id));
  const changed = after.armies.flatMap(army => {
    const by = army.strength - (armies.get(army.id)?.strength ?? army.strength);
    return by ? [{ army, by }] : [];
  });
  const known = new Set(before.buildings.map(building => building.id)), kept = new Set(after.buildings.map(building => building.id));
  const risen = after.buildings.filter(building => !known.has(building.id));
  const crumbled = before.buildings.filter(building => !kept.has(building.id));
  const count = marches.filter(march => march.way !== "shift").length + landed.length + lost.length + changed.length + risen.length + crumbled.length;
  return !all && count > MANY ? NOTHING : { marches, landed, lost, changed, risen, crumbled };
}

export type Place = [x: number, y: number, z: number];
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export const WAY_MS: Record<Way, number> = { hop: 340, sail: 800, shift: 200 };
export const RISE_MS = 620;
const HOP = 9;

// Where a banner is at moment t (0 to 1) of its way.
export function marchAt(from: Place, to: Place, way: Way, t: number): Place {
  const go = way === "hop" ? t : way === "sail" ? t * t * (3 - 2 * t) : 1 - (1 - t) ** 3;
  return [mix(from[0], to[0], go), mix(from[1], to[1], go) + (way === "hop" ? Math.sin(t * Math.PI) * HOP : 0), mix(from[2], to[2], go)];
}

// How far a boat rolls to its side on the waves.
export const rollAt = (way: Way, t: number) => way === "sail" ? Math.sin(t * Math.PI * 4) * 0.09 * Math.sin(t * Math.PI) : 0;

// How far the SVG layer has to move something that stands at `at` instead of `home`.
export const shiftOf = (at: Place, home: Place): [number, number] => [at[0] - home[0], (at[2] - home[2]) * TILT - (at[1] - home[1]) * RISE];

// The height of a new building: it shoots up a little too far and settles.
export const riseAt = (t: number) => Math.max(0.001, 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2);
