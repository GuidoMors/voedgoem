import type { KinBarterOffer, KinGoods, KinWorld } from "./types";

type Terms = Pick<KinBarterOffer, "from" | "to" | "give" | "take" | "mint">;
const some = (goods: KinGoods) => Object.values(goods.resources).some(amount => amount > 0) || goods.characters.length > 0;

// The subterfuge cards that are played with a Barter, and when they fit. The server has the same conditions in `barterCards` and decides;
// here they show what is possible while an offer is still being made.
export const BARTER_CARDS: Record<string, string> = {
  reconnaissance: "The Barter must include an Access Treaty or a Promise Treaty",
  "bank-heist": "The Barter must include gold",
  "feigned-allegiance": "You must give a Faction Treaty, and have none of theirs",
  "trojan-trade": "You must give something and get nothing"
};

// Why your card does not fit this Barter; null when you can play it.
export function barterCardOff(card: string, terms: Terms, holder: string, world: Pick<KinWorld, "items">): string | null {
  const side = holder === terms.from ? "from" : "to";
  const other = side === "from" ? terms.to : terms.from;
  if (world.items.some(item => item.def === "veil-of-the-deep" && item.zone === `court:${other}`)) return "Veil of the Deep: no subterfuge card can be played against them";
  const gives = side === "from" ? terms.give : terms.take;
  const gets = side === "from" ? terms.take : terms.give;
  const minted = (mine: boolean) => terms.mint.filter(entry => (entry.giver === side) === mine).map(entry => entry.def);
  const fits: Record<string, boolean> = {
    reconnaissance: terms.mint.some(entry => entry.def === "access-treaty" || entry.def === "promise-treaty"),
    "bank-heist": [gives, gets].some(goods => (goods.resources.gold ?? 0) > 0),
    "feigned-allegiance": minted(true).includes("faction-treaty") && !minted(false).includes("faction-treaty")
      && !world.items.some(item => item.def === "faction-treaty" && item.zone === `court:${holder}` && item.giver === other),
    "trojan-trade": (some(gives) || minted(true).length > 0) && !some(gets) && minted(false).length === 0
  };
  return fits[card] ? null : BARTER_CARDS[card] ?? "This card cannot be played with a Barter";
}
