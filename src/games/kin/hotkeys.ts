import { CARDS } from "./cards.data";
import { CHARACTERS } from "./characters.data";
import type { KinItem, KinMoveSource } from "./types";

// The key of each action and event card. Keys are unique within a phase.
export const ACTION_KEYS: Readonly<Record<string, string>> = {
  move: "m", research: "r", publicize: "p", barter: "b", dissolve: "d", nomads: "n", "drifting-citadel": "c", "ruthless-capitalists": "u",
  build: "b", deploy: "d", demolish: "m", reclaim: "l", revoke: "v", craftdwarves: "c",
  battle: "b", recruit: "r", reinforce: "f", harvest: "h", explore: "e", embark: "m", overthrow: "o", oppose: "p", "iron-grip": "i", rebel: "l", unify: "u", surpress: "s",
  attrition: "a", "lapsed-treaties": "l", archeology: "r", council: "c", tactician: "t", calculators: "u", "mass-harvest": "m", "chosen-thrall": "h", "whispered-gifts": "w", "commonwealth-donation": "n", taxation: "x"
};

const ALPHABET = "abcdefghijklmnopqrstuvwxyz";

// Gives every name its own key: its first letter if that is free, else another letter of the name, else any letter or digit that is left.
export function assignKeys(names: readonly string[], reserved = ""): string[] {
  const used = new Set(reserved);
  return names.map(name => {
    const key = [...name.toLowerCase().replace(/^the /, "").replace(/[^a-z]/g, ""), ...ALPHABET, ..."123456789"].find(letter => !used.has(letter)) ?? "";
    used.add(key);
    return key;
  });
}

const keysOf = (kind: "blueprint" | "technology", reserved: string): Record<string, string> => {
  const cards = CARDS.filter(card => card.kind === kind && card.id !== "neutral-village");
  const shared = cards.filter(card => !card.kin);
  const keys = assignKeys(shared.map(card => card.name), reserved);
  // Buildings of different Kin may have the same key, because a player normally has those of one Kin.
  return Object.fromEntries([...shared.map((card, i) => [card.id, keys[i]]), ...cards.filter(card => card.kin).map(card => [card.id, assignKeys([card.name], reserved + keys.join(""))[0]])]);
};

// These stay the same in every game. The key of the action itself is not used: it loops through your characters.
export const BUILDING_KEYS = keysOf("blueprint", ACTION_KEYS.build);
export const TECHNOLOGY_KEYS = keysOf("technology", ACTION_KEYS.research + ACTION_KEYS.publicize);

// Keys for a list on the screen: the fixed ones where possible, and free letters for the rest.
export function listKeys(entries: readonly { name: string; key?: string }[], reserved: string): string[] {
  const used = new Set(reserved);
  const fixed = entries.map(({ key }) => { if (!key || used.has(key)) return ""; used.add(key); return key; });
  const free = assignKeys(entries.filter((_, i) => !fixed[i]).map(entry => entry.name), [...used].join(""));
  return fixed.map(key => key || free.shift()!);
}

export const sourceKey = (source: { kind: string; id: string }) => `${source.kind}:${source.id}`;

// The cards of a court in the order the player dragged them to. Cards that are new since then come last.
export function inOrder<T>(cards: readonly T[], key: (card: T) => string, saved: readonly string[]): T[] {
  const place = (card: T) => { const index = saved.indexOf(key(card)); return index < 0 ? saved.length : index; };
  return [...cards].sort((a, b) => place(a) - place(b));
}

// The cards that can be tapped, in the order in which they lie in the court.
export function courtOrder(sources: readonly KinMoveSource[], items: readonly KinItem[], saved: readonly string[] = []): KinMoveSource[] {
  const place = (source: KinMoveSource) => source.kind === "character" ? CHARACTERS.findIndex(def => def.id === source.id)
    : source.kind === "item" ? CHARACTERS.length + items.findIndex(item => item.id === source.id) : Infinity;
  return inOrder([...sources].sort((a, b) => { const x = place(a), y = place(b); return x === y ? 0 : x - y; }), sourceKey, saved);
}

const MAX_SETS = 20000;

// Every way to reach `need` power without a card that is not needed, leftmost cards first. Without a need it is any single card.
export function sourceSets(sources: readonly KinMoveSource[], need: number): KinMoveSource[][] {
  if (need <= 0) return sources.map(source => [source]);
  const sets: KinMoveSource[][] = [];
  const add = (from: number, chosen: KinMoveSource[], total: number) => {
    for (let i = from; i < sources.length && sets.length < MAX_SETS; i++) {
      const next = [...chosen, sources[i]];
      const sum = total + sources[i].power;
      if (sum < need) add(i + 1, next, sum);
      else if (sum - Math.min(...next.map(source => source.power)) < need) sets.push(next);
    }
  };
  add(0, [], 0);
  return sets;
}

// Which cards the player wants to tap: how often the hotkey was pressed again, and the cards that were clicked on or off.
export interface Draw { index: number; must: string[]; not: string[] }
export const FIRST_DRAW: Draw = { index: 0, must: [], not: [] };

const fits = (set: KinMoveSource[], draw: Draw) => { const keys = set.map(sourceKey); return draw.must.every(key => keys.includes(key)) && !draw.not.some(key => keys.includes(key)); };

// Activation cards with the same name are alike, so looping shows each combination once.
function distinct(sets: KinMoveSource[][]) {
  const seen = new Set<string>();
  return sets.filter(set => {
    const sign = set.map(source => source.kind === "item" ? `${source.name}:${source.power}` : source.id).join("|");
    return !seen.has(sign) && !!seen.add(sign);
  });
}

export function chosenSet(sets: KinMoveSource[][], draw: Draw): KinMoveSource[] {
  const wanted = sets.filter(set => fits(set, draw));
  const options = distinct(wanted.length > 0 ? wanted : sets);
  return options[draw.index % Math.max(1, options.length)] ?? [];
}

// A click on a card in the court: it is used from now on, or left out if it was already chosen.
export function clickSource(sets: KinMoveSource[][], draw: Draw, key: string): Draw {
  const chosen = chosenSet(sets, draw).some(source => sourceKey(source) === key);
  const tries: Draw[] = chosen
    ? sets.every(set => set.length === 1) ? [] : [{ index: 0, must: draw.must.filter(id => id !== key), not: [...draw.not, key] }, { index: 0, must: [], not: [key] }]
    : [{ index: 0, must: [...draw.must, key], not: draw.not.filter(id => id !== key) }, { index: 0, must: [key], not: [] }];
  return tries.find(next => sets.some(set => fits(set, next))) ?? draw;
}
