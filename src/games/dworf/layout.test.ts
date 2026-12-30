import assert from "node:assert/strict";
import test from "node:test";
import { dwarfSpots, monsterSpots } from "./layout";

test("every dwarf around a monster has a place of their own and leaves the monster's face free", () => {
  for (let count = 1; count <= 14; count++) {
    const spots = dwarfSpots(count);
    assert.equal(spots.length, count);
    spots.forEach((spot, index) => {
      // The face is the upper middle part of the monster.
      assert.ok(Math.abs(spot.x) - spot.width / 2 >= 0.15 || spot.y - spot.width * 0.75 >= 0, `${count} dwarves, dwarf ${index + 1}`);
      for (const other of spots.slice(index + 1)) assert.ok(Math.hypot(spot.x - other.x, spot.y - other.y) > spot.width * 0.6, `${count} dwarves overlap too much`);
    });
  }
});

test("two monsters on one tile stand beside each other", () => {
  const [left, right] = monsterSpots(2);
  assert.ok(right.x - left.x > 0.3);
});
