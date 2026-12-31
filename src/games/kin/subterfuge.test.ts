import assert from "node:assert/strict";
import { test } from "node:test";
import { barterCardOff } from "./subterfuge";
import type { KinBarterTreaty, KinGoods, KinItem } from "./types";

const goods = (gold = 0): KinGoods => ({ resources: gold ? { gold } : {}, characters: [], treaties: [] });
const fits = (card: string, holder: string, give: KinGoods, take: KinGoods, mint: KinBarterTreaty[] = [], items: Partial<KinItem>[] = []) =>
  barterCardOff(card, { from: "a", to: "b", give, take, mint }, holder, { items: items as KinItem[] }) === null;

test("the barter cards fit on the side of their holder", () => {
  assert.deepEqual(["a", "b"].map(holder => fits("bank-heist", holder, goods(1), goods())), [true, true]);
  assert.equal(fits("bank-heist", "a", goods(), goods()), false);
  assert.deepEqual(["a", "b"].map(holder => fits("trojan-trade", holder, goods(1), goods())), [true, false]);
  assert.equal(fits("trojan-trade", "a", goods(1), goods(1)), false);
  assert.equal(fits("counterattack", "a", goods(1), goods()), false);
});

test("treaties decide Reconnaissance and Feigned Allegiance, and the Veil stops every card", () => {
  const access: KinBarterTreaty[] = [{ def: "access-treaty", giver: "to" }];
  assert.deepEqual(["a", "b"].map(holder => fits("reconnaissance", holder, goods(1), goods(), access)), [true, true]);
  const faction: KinBarterTreaty[] = [{ def: "faction-treaty", giver: "to" }];
  assert.deepEqual(["a", "b"].map(holder => fits("feigned-allegiance", holder, goods(1), goods(), faction)), [false, true]);
  assert.equal(fits("feigned-allegiance", "b", goods(1), goods(), faction, [{ def: "faction-treaty", zone: "court:b", giver: "a" }]), false);
  assert.equal(fits("bank-heist", "a", goods(1), goods(), [], [{ def: "veil-of-the-deep", zone: "court:b" }]), false);
});
