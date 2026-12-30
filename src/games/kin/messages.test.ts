import assert from "node:assert/strict";
import { test } from "node:test";
import { stillClosed } from "./messages";

test("only messages the player closed stay closed, also when more arrive at once", () => {
  assert.deepEqual(stillClosed([1, 2, 3], [1]), [1]);
  assert.deepEqual(stillClosed([3, 4, 5], [2, 3]), [3]);
});

test("in a new game or a loaded save the numbers start again, and nothing is closed", () => {
  assert.deepEqual(stillClosed([1, 2], [1, 9]), []);
  assert.deepEqual(stillClosed([], [9]), []);
});
