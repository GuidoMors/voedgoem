import type { CardDef } from "./cards.data";

type Icon = string;
export interface BlueprintFace {
  // What you get while it stands: icon, amount, and a few words.
  gains?: [Icon, string, string?][];
  text?: string;
  // Where it may be built: icons (any of them), words, and whether it is forbidden there.
  where?: { icons?: Icon[]; words?: string; not?: boolean }[];
}

const RECRUIT = "Armies can **Deploy** and **Recruit** here.";
const NEXT_ROUND = "each round";

// The short, drawn version of each blueprint. The full rules text is behind the i button of the card.
export const BLUEPRINT_FACES: Record<string, BlueprintFace> = {
  village: { gains: [["citypoints", "+1"]], where: [{ icons: ["tile-plains", "tile-snow"] }, { words: "3+ tiles apart" }] },
  city: { gains: [["citypoints", "+2"]], where: [{ words: "Upgrade a village" }] },
  worksite: { gains: [["choice", "+1", NEXT_ROUND]], where: [{ icons: ["tile-farmland", "tile-forest", "tile-mountain"], words: "next to it" }] },
  barracks: { gains: [["garrison", "+2", "to the tile"], ["army-limit", "+1"]], text: RECRUIT },
  road: { gains: [["speed", "½", "to cross"]], where: [{ icons: ["tile-ocean"], words: "not into the ocean", not: true }] },
  university: { gains: [["gear", "+1", NEXT_ROUND]], where: [{ words: "1 per tile building" }] },
  market: { gains: [["gold", "+1", NEXT_ROUND]], where: [{ icons: ["river"], words: "next to a river" }, { words: "1 per tile building" }] },
  smith: { text: "**Build** and **Demolish** on this tile need 1 less power." },
  harbor: { text: "Armies can **Embark** here. Connects players for the Trade Treaty.", where: [{ icons: ["tile-ocean", "river"], words: "next to it" }, { words: "1 per tile building" }] },
  "mage-college": { gains: [["mana", "+1", NEXT_ROUND]], where: [{ words: "in a city" }, { words: "1 per city" }] },
  wall: { text: "Nobody may **Move** or **Battle** across it, except its owner over a Road.", where: [{ icons: ["tile-ocean"], words: "not next to the ocean", not: true }] },
  fort: { text: "Provides a large garrison.", where: [{ icons: ["tile-ocean"], words: "not on the ocean", not: true }] },
  "grand-observatory": { text: "When built, gain up to 3 Faction Treaties of Kin not in the game.", where: [{ words: "in a city" }, { words: "1 per game" }] },
  "daimyo-castle": { gains: [["army-limit", "+1"], ["citypoints", "+1"]], text: RECRUIT, where: [{ words: "3+ tiles from other castles" }] },
  vault: { text: `${RECRUIT} Reclaim relics here. Attrition deals 1 more damage to enemies.`, where: [{ icons: ["tile-snow"], words: "only" }, { icons: ["army-limit"], words: "costs 1" }] },
  "divine-sanctum": { gains: [["mana", "+4", NEXT_ROUND]], where: [{ words: "1 per game" }] },
  "warband-camp": { text: RECRUIT, where: [{ icons: ["tile-desert"], words: "only" }] },
  "the-ark": { text: `${RECRUIT} Once destroyed, it is gone.`, where: [{ words: "Cannot be built" }] },
  brewery: { gains: [["tactics", "+1", "when built"]], where: [{ icons: ["river"], words: "next to a river" }, { words: "1 per tile building" }] },
  "guild-hall": { text: "When built, turn all your tradegoods into one basic resource. It cannot be demolished.", where: [{ words: "in a city" }, { words: "1 per city" }] },
  "the-great-tree": { gains: [["mana", "+1", NEXT_ROUND]], text: "Holds Mage Colleges and one University. Never changes owner.", where: [{ icons: ["tile-forest"], words: "at setup only" }] },
  "neutral-village": { gains: [["citypoints", "+1"], ["authority", "+1", NEXT_ROUND]], text: "Nothing can be built inside it.", where: [{ words: "Cannot be built" }] },
  "neutral-city": { gains: [["citypoints", "+2"], ["authority", "+2", NEXT_ROUND]], text: "Nothing can be built inside it.", where: [{ words: "Upgrade your neutral village" }] },
  "sleeping-city": { gains: [["citypoints", "+4"], ["gold", "+4", NEXT_ROUND], ["army-limit", "+1"]], where: [{ icons: ["tile-ocean"], words: "only" }] }
};

export const PLACEMENTS: Record<string, { icon: string; name: string }> = {
  "⬢": { icon: "place-tile", name: "Whole tile" },
  "◼": { icon: "place-center", name: "Center of a tile" },
  "⨺": { icon: "place-slice", name: "Slice of a tile building" },
  "+": { icon: "place-road", name: "Road between two tiles" },
  "/": { icon: "place-edge", name: "Edge between two tiles" }
};

// "2 [[lumber]], 1 [[stone]]" as amounts; a cost without amounts ("Free at setup") stays text.
export function blueprintCost(def: CardDef): { amount: string; resource: string; each?: boolean }[] | string {
  const cost = def.stats!.cost.replace(/\[\[|\]\]/g, "");
  const parts = cost.split(",").map(part => /^\s*(\d+)\s+(of every\s+)?(basic resource|\w+?)s?\s*$/.exec(part));
  if (parts.some(part => !part)) return cost === "-" ? "Nothing" : cost;
  return parts.map(part => ({ amount: part![1], resource: part![3] === "basic resource" ? "basic" : part![3], each: !!part![2] }));
}
