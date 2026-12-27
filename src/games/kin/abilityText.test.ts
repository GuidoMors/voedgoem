import assert from "node:assert/strict";
import test from "node:test";
import { splitAbility } from "./abilityText";
import { CHARACTERS } from "./characters.data";

test("an ability splits into its conditions and its effect", () => {
  assert.deepEqual(splitAbility("[1 [[mana]]]: Gain 1 [[basic resource]]."), { condition: "[1 [[mana]]]", effect: "Gain 1 [[basic resource]]." });
  assert.deepEqual(splitAbility("(3 [[relics]]) - When you use this"), { condition: "(3 [[relics]])", effect: "When you use this" });
  assert.deepEqual(splitAbility("[4 [[mana]]]  - (4 [[virtue]]): Force a player"), { condition: "[4 [[mana]]] - (4 [[virtue]])", effect: "Force a player" });
  assert.deepEqual(splitAbility("(Requires 4 [[technology|technologies]]): Gain 1"), { condition: "(Requires 4 [[technology|technologies]])", effect: "Gain 1" });
  assert.deepEqual(splitAbility("(5 virtue): [[army|armies]] with less"), { condition: "(5 virtue)", effect: "[[army|Armies]] with less" });
  assert.deepEqual(splitAbility("[[Claim]] a [[character]]."), { condition: null, effect: "[[Claim]] a [[character]]." });
});

test("no effect of a character starts with a condition", () => {
  for (const character of CHARACTERS) for (const ability of character.abilities) {
    const { effect } = splitAbility(ability.text);
    assert.doesNotMatch(effect, /^(\(|\[(?!\[)|[-:])/, character.name);
    assert.ok(effect.length > 0, character.name);
  }
});
