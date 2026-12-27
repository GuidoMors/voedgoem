import assert from "node:assert/strict";
import { test } from "node:test";
import { CARDS } from "./cards.data";
import { ACTION_KEYS, assignKeys, BUILDING_KEYS, chosenSet, clickSource, courtOrder, FIRST_DRAW, listKeys, sourceKey, sourceSets, TECHNOLOGY_KEYS } from "./hotkeys";
import type { KinItem, KinMoveSource } from "./types";

const card = (id: string, power: number, kind: KinMoveSource["kind"] = "character"): KinMoveSource => ({ kind, id, name: kind === "item" ? "Activation" : id, power });
const ids = (sets: KinMoveSource[][]) => sets.map(set => set.map(source => source.id).join("+"));

test("every action and event card has its own key within its phase", () => {
  const phases = new Map<string, string[]>();
  for (const def of CARDS) {
    const phase = def.kind === "event" || def.form === "event" ? "event" : def.kind === "action" || def.form === "action" ? def.phase : undefined;
    if (!phase || def.id === "seasons-change") continue;
    assert.match(ACTION_KEYS[def.id] ?? "", /^[a-z]$/, `${def.id} has no key`);
    assert.ok(def.name.toLowerCase().includes(ACTION_KEYS[def.id]), `the key of ${def.name} is not in its name`);
    phases.set(phase, [...phases.get(phase) ?? [], ACTION_KEYS[def.id]]);
  }
  for (const [phase, keys] of phases) assert.equal(new Set(keys).size, keys.length, `${phase} has a key twice`);
});

test("buildings and technologies have their own keys, apart from the key of their action", () => {
  for (const [keys, reserved] of [[BUILDING_KEYS, "b"], [TECHNOLOGY_KEYS, "rp"]] as const) {
    const shared = Object.keys(keys).filter(id => !CARDS.find(def => def.id === id)!.kin).map(id => keys[id]);
    const ofKin = Object.keys(keys).filter(id => CARDS.find(def => def.id === id)!.kin).map(id => keys[id]);
    assert.equal(new Set(shared).size, shared.length);
    assert.ok(ofKin.every(key => !shared.includes(key)));
    assert.ok([...shared, ...ofKin].every(key => key.length === 1 && !reserved.includes(key)));
  }
  assert.deepEqual(listKeys([{ name: "Vault", key: "t" }, { name: "Tent", key: "t" }, { name: "Inn" }], "b"), ["t", "e", "i"]);
  assert.equal(BUILDING_KEYS.village, "v");
  assert.deepEqual(assignKeys(["Peace Treaty", "Peace Treaty", "Pact"], "d"), ["p", "e", "a"]);
});

test("the cards are used in the order the player gave the court, and new cards come last", () => {
  const cards = [card("goros", 2), card("eyir", 2), card("i1", 1, "item"), card("daxgrim", 2)];
  const items = [{ id: "i1", def: "activation-control", zone: "court:p1" }] as KinItem[];
  const order = (saved?: string[]) => courtOrder(cards, items, saved).map(source => source.id);
  assert.equal(order().at(-1), "i1");
  const rest = order().filter(id => id !== "i1" && id !== "daxgrim");
  assert.deepEqual(order(["item:i1", "character:daxgrim", "character:gone"]), ["i1", "daxgrim", ...rest]);
});

test("cards for power are pooled from the left, without a card too many", () => {
  const cards = [card("a", 1), card("b", 3), card("c", 2), card("d", 4)];
  assert.deepEqual(ids(sourceSets(cards, 0)), ["a", "b", "c", "d"]);
  assert.deepEqual(ids(sourceSets(cards, 4)), ["a+b", "b+c", "d"]);
  assert.deepEqual(ids(sourceSets(cards, 11)), []);
  assert.deepEqual(ids(sourceSets([card("zero", 0), card("d", 4)], 4)), ["d"]);
});

test("the hotkey loops through the combinations and equal activation cards count once", () => {
  const sets = sourceSets([card("a", 2), card("i1", 1, "item"), card("i2", 1, "item"), card("i3", 1, "item")], 2);
  const at = (index: number) => ids([chosenSet(sets, { ...FIRST_DRAW, index })])[0];
  assert.deepEqual([at(0), at(1), at(2)], ["a", "i1+i2", "a"]);
});

test("clicking a card uses it or leaves it out, and the rest is filled in again", () => {
  const cards = [card("a", 1), card("b", 3), card("c", 2), card("d", 4)];
  const sets = sourceSets(cards, 4);
  const withC = clickSource(sets, FIRST_DRAW, "character:c");
  assert.deepEqual(chosenSet(sets, withC).map(sourceKey), ["character:b", "character:c"]);
  assert.deepEqual(ids([chosenSet(sets, clickSource(sets, withC, "character:b"))]), ["d"]);
  const single = sourceSets(cards, 0);
  assert.deepEqual(ids([chosenSet(single, clickSource(single, FIRST_DRAW, "character:c"))]), ["c"]);
  assert.equal(clickSource(single, FIRST_DRAW, "character:a"), FIRST_DRAW);
});
