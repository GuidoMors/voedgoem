import { buildingById } from "./buildings.data";
import { CHARACTERS } from "./characters.data";
import { COLS } from "./geometry";
import { CARDS } from "./cards.data";
import type { KinItem, KinPromisedAction, KinWorld } from "./types";

type Names = Record<string, string>;

// For places without a snapshot of a started game; there the server sends the Kin with their names.
export const KIN_NAMES: Record<string, string> = { "ethereal": "The Ethereal", "hanshu": "Dynasty of Hanshu", "wanderers": "Wanderers", "lumon": "Pride of Lumon", "beastmen": "Beastmen Tribes", "ark": "Archive Ark", "hammers": "Hammers of the Ash", "syndicate": "Seven Streams Syndicate", "tree": "Children of the Great Tree", "deepones": "Deep Ones" };
export const chapterName = (chapter: string) => chapter.split("-").map(word => word[0].toUpperCase() + word.slice(1)).join(" ");
// Why a player has a ban, addressed to that player like the other card texts.
export function banReason({ reason }: Pick<KinItem, "reason">, names: Names = {}): string | undefined {
  if (!reason) return undefined;
  const player = names[reason.player] ?? "another player";
  return reason.kind === "promise" ? `You broke the promise: “${reason.promise ?? ""}”`
    : reason.kind === "toll" ? `You refused to pay the River Toll of ${player}.`
    : `You attacked ${player}.`;
}

const cardName = (id: string) => CARDS.find(card => card.id === id)?.name ?? id;
// What a promise about an action includes: "player:<id>", "card:<id>" or "resource:<name>".
export function includedName(includes: string, names: Names) {
  const at = includes.indexOf(":");
  const kind = includes.slice(0, at), id = includes.slice(at + 1);
  return kind === "player" ? names[id] ?? id : kind === "card" ? cardName(id) : id[0].toUpperCase() + id.slice(1);
}
// The choices for what the action includes, in groups. "player" stands for every player other than the giver.
export function includeGroups(options: string[], players: string[], giver: string, names: Names): { label: string; options: { id: string; label: string }[] }[] {
  const ids = options.flatMap(option => option === "player" ? players.filter(id => id !== giver).map(id => `player:${id}`) : [option]);
  const kindOf = (id: string) => id.startsWith("player:") ? "Player" : id.startsWith("resource:") ? "Resource"
    : ({ blueprint: "Building", technology: "Technology", treaty: "Treaty" } as Record<string, string>)[CARDS.find(card => `card:${card.id}` === id)?.kind ?? ""] ?? "Card";
  return [...new Set(ids.map(kindOf))].map(label => ({ label, options: ids.filter(id => kindOf(id) === label).map(id => ({ id, label: includedName(id, names) })) }));
}
export const promiseText = ({ action, includes }: KinPromisedAction, names: Names) => includes
  ? `I will not use ${cardName(action)} in a way that includes ${includedName(includes, names)}.` : `I will not use ${cardName(action)}.`;
// The open promises of a player about an action they are about to use, as a warning.
export function promiseWarning(items: KinItem[], player: string, action: string | null | undefined, names: Names): string | undefined {
  const promises = items.filter(item => item.def === "promise-treaty" && item.giver === player && !!action && item.avoid?.action === action);
  return promises.length === 0 ? undefined : `You promised ${promises.map(item => `${names[item.owner ?? ""] ?? "another player"}: “${item.promise}”`).join(" You promised ")} Breaking a promise gives you a Promise Ban.`;
}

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
