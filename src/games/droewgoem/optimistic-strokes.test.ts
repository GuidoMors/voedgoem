import assert from "node:assert/strict";
import { test } from "node:test";
import { acknowledgeLiveStroke, reconcileStrokes, type PendingStroke } from "./optimistic-strokes";
import type { DrawingStroke } from "./types";

test("Local strokes survive partial snapshots and are released only after acknowledgement", () => {
  const first: DrawingStroke = { id: "first", color: "#ffffff", width: 5, points: [[0, 0], [100, 100], [200, 200]] };
  const second: DrawingStroke = { id: "second", color: "#e53935", width: 5, points: [[300, 300]], tool: "fill" };
  const pending = new Map<string, PendingStroke>([
    [first.id, { stroke: first, complete: false }],
    [second.id, { stroke: second, complete: true }]
  ]);
  assert.deepEqual(reconcileStrokes([{ ...first, points: first.points.slice(0, 1) }], pending), [first, second]);
  assert.equal(pending.size, 2);
  assert.deepEqual(reconcileStrokes([first], pending), [first, second]);
  assert.equal(pending.size, 2);
  pending.get(first.id)!.complete = true;
  assert.deepEqual(reconcileStrokes([first, second], pending), [first, second]);
  assert.equal(pending.size, 0);
});

test("A conflicting authoritative stroke replaces the local preview", () => {
  const local: DrawingStroke = { id: "same", color: "#ffffff", width: 5, points: [[0, 0], [100, 100]] };
  const server: DrawingStroke = { ...local, points: [[0, 0], [200, 200]] };
  const pending = new Map([[local.id, { stroke: local, complete: true }]]);
  assert.deepEqual(reconcileStrokes([server], pending), [server]);
  assert.equal(pending.size, 0);
});

test("Live acknowledgements discard old points while retaining the continuation anchor", () => {
  const local: PendingStroke = {
    stroke: { id: "long", color: "#ffffff", width: 5, points: [[0, 0], [1, 1], [2, 2], [3, 3]] },
    complete: false
  };
  let count = acknowledgeLiveStroke(local, 0, 2)!;
  assert.equal(count, 1);
  assert.deepEqual(local.stroke.points, [[1, 1], [2, 2], [3, 3]]);
  count = acknowledgeLiveStroke(local, count, 2)!;
  assert.equal(count, 1);
  assert.deepEqual(local.stroke.points, [[2, 2], [3, 3]]);
  local.complete = true;
  assert.equal(acknowledgeLiveStroke(local, count, 2), null);
});
