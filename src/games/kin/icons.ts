import { normalize } from "./rulebookParser";

export const RESOURCE_ICON: Record<string, string> = {
  gold: "gold", lumber: "lumber", stone: "stone", food: "food", gear: "gear", mana: "mana", relic: "relic",
  tradegood: "tradegoods", tradegoods: "tradegoods", influence: "influence", authority: "authority", virtue: "virtue", basic: "choice"
};

// Words of the rules that have their own icon.
const WORD_ICON: Record<string, string> = {
  ...RESOURCE_ICON,
  "basic resource": "choice", army: "army", armies: "army", strength: "strength", population: "citypoints", power: "power",
  snow: "tile-snow", plains: "tile-plains", desert: "tile-desert", farmland: "tile-farmland", forest: "tile-forest", mountain: "tile-mountain", ocean: "tile-ocean",
  ruins: "ruins", "treasure block": "treasure", "relic block": "relic", warp: "warp", tap: "tap", untap: "untap",
  hit: "hit", block: "block", "self hit": "self-hit", ambush: "ambush", garrison: "garrison", "army limit": "army-limit",
  exhausted: "exhausted", overexhausted: "overexhausted", embarked: "embarked",
  technology: "technology", technologies: "technology", treaty: "treaty", treaties: "treaty", "law card": "law", "tactics card": "tactics", "tactic card": "tactics",
  "tile building": "place-tile", "center building": "place-center", "slice building": "place-slice", "cross building": "place-road", "edge building": "place-edge",
  leader: "leader"
};
const BUILDINGS = ["village", "city", "worksite", "barracks", "road", "university", "market", "smith", "harbor", "mage college", "wall", "fort", "grand observatory", "daimyo castle",
  "vault", "divine sanctum", "warband camp", "ark", "brewery", "guild hall", "great tree", "sleeping city", "neutral village", "neutral city"];

export const buildingIcon = (id: string) => `bld-${id === "the-great-tree" ? "great-tree" : id}`;

// The icon of a word in the rules, also when it is plural. `normalize` drops a leading "the".
export function wordIcon(word: string): string | undefined {
  const key = normalize(word).replace(/-/g, " ");
  for (const entry of [key, key.replace(/s$/, ""), key.replace(/ies$/, "y")]) {
    if (WORD_ICON[entry]) return WORD_ICON[entry];
    if (BUILDINGS.includes(entry)) return buildingIcon(entry === "ark" ? "the-ark" : entry.replace(/ /g, "-"));
  }
  return undefined;
}

export const iconUrl = (id: string) => `/images/kin/icons/${id}.webp`;
export const buildingImage = (id: string) => `/images/kin/buildings/${id}.webp`;
