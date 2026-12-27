import { buildingById } from "./buildings.data";
import { CHARACTERS } from "./characters.data";
import { COLS } from "./geometry";
import type { KinWorld } from "./types";

type Names = Record<string, string>;

export const chapterName = (chapter: string) => chapter.split("-").map(word => word[0].toUpperCase() + word.slice(1)).join(" ");
export const characterName = (id: string) => CHARACTERS.find(def => def.id === id)?.name ?? id;
export const tileLabel = (tile: number) => tile < 0 ? "the Ark" : `row ${Math.floor(tile / COLS) + 1}, column ${(tile % COLS) + 1}`;

export function armyLabel(world: KinWorld, names: Names, id: string) {
  const army = world.armies.find(entry => entry.id === id);
  return army ? `${names[army.owner] ?? "?"}: strength ${army.strength} (${tileLabel(army.tile)})` : id;
}

export function buildingLabel(world: KinWorld, names: Names, id: string) {
  const building = world.buildings.find(entry => entry.id === id);
  if (!building) return id;
  const name = buildingById(building.def)?.name ?? building.def;
  return `${building.owner ? `${names[building.owner] ?? "?"}: ` : ""}${name} (${tileLabel(building.tile)})`;
}

export const kinOfPlayer = (world: Pick<KinWorld, "kins" | "kinPicks">, id: string | null | undefined) => world.kins.find(kin => kin.id === world.kinPicks[id ?? ""]);
