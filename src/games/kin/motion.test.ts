import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { faceIcons, rollingFaces } from "./dice";
import { finishMotion, motionRate, play, setMotionLevel, track } from "./motion";
import type { BoardSpec } from "./world3d/describe";
import { boardChanges, marchAt, NOTHING, riseAt, shiftOf } from "./world3d/moves";

const listeners = new Map<string, () => void>();
Object.assign(globalThis, { window: {
  addEventListener: (type: string, listener: () => void) => { listeners.set(type, listener); },
  removeEventListener: (type: string) => { listeners.delete(type); }
} });
beforeEach(() => setMotionLevel("full"));

const element = () => {
  const made: { onfinish: (() => void) | null; cancelled: boolean; options: KeyframeAnimationOptions }[] = [];
  return { made, node: { animate: (_: unknown, options: KeyframeAnimationOptions) => {
    const animation = { onfinish: null as (() => void) | null, cancelled: false, options, cancel() { this.cancelled = true; } };
    made.push(animation);
    return animation;
  } } as unknown as Element };
};

test("a click finishes everything that moves, and nothing listens afterwards", () => {
  const { node, made } = element();
  const log: string[] = [];
  play([{ element: node, frames: [], ms: 100, then: () => log.push("a") }, { element: node, frames: [], ms: 200, then: () => log.push("b") }], () => log.push("done"));
  const release = track(() => { log.push("board"); release(); });
  listeners.get("pointerdown")!();
  assert.deepEqual(log, ["a", "b", "done", "board"]);
  assert.ok(made.every(animation => animation.cancelled));
  assert.equal(listeners.size, 0);
  finishMotion();
  assert.equal(log.length, 4);
});

test("quick is twice as fast, off ends at once, and a stopped animation does not report", () => {
  const { node, made } = element();
  let done = 0;
  setMotionLevel("quick");
  const stop = play([{ element: node, frames: [], ms: 100, delay: 40 }], () => done++);
  assert.deepEqual([made[0].options.duration, made[0].options.delay], [50, 20]);
  stop();
  assert.deepEqual([done, listeners.size], [0, 0]);
  setMotionLevel("off");
  assert.equal(motionRate(), 0);
  play([{ element: node, frames: [], ms: 100 }], () => done++);
  assert.deepEqual([done, made.length], [1, 1]);
});

test("a die shows the icons of its face", () => {
  assert.deepEqual(faceIcons("strategic", 1), []);
  assert.deepEqual(faceIcons("strategic", 6), ["hit", "hit"]);
  assert.deepEqual(faceIcons("aggressive", 3), ["self-hit", "hit", "hit"]);
  assert.deepEqual(faceIcons("ambush", 6), ["ambush"]);
  assert.deepEqual(rollingFaces(4), [4, 1, 2, 3, 5, 6]);
});

const army = (id: string, x: number, offset = 0) => ({ id, owner: "p1", tile: x, strength: 2, ink: "#000", x, z: 0, offset, color: "#fff", tired: false, afloat: false });
const building = (id: string) => ({ id }) as BoardSpec["buildings"][number];
const board = (armies: BoardSpec["armies"], buildings: BoardSpec["buildings"] = []): BoardSpec => ({ tiles: [], rivers: [], blocks: [], armies, buildings });

test("only armies that moved and buildings that are new are shown moving", () => {
  assert.deepEqual(boardChanges(null, board([army("a", 0)], [building("x")])), NOTHING);
  const changes = boardChanges(board([army("a", 0), army("b", 5), army("c", 9)], [building("x")]), board([army("a", 50), army("b", 5, 4), army("c", 9), army("new", 1)], [building("x"), building("y")]));
  assert.deepEqual(changes.marches.map(march => [march.army.id, march.way]), [["a", "hop"], ["b", "shift"]]);
  assert.deepEqual(changes.risen.map(entry => entry.id), ["y"]);
  assert.deepEqual(changes.landed.map(entry => entry.id), ["new"]);
});

test("armies and buildings that are gone, and armies that grew or shrank, are shown too", () => {
  const changes = boardChanges(board([army("a", 0), army("b", 5)], [building("x")]), board([{ ...army("b", 5), strength: 1 }]));
  assert.deepEqual(changes.lost.map(entry => entry.id), ["a"]);
  assert.deepEqual(changes.crumbled.map(entry => entry.id), ["x"]);
  assert.deepEqual(changes.changed.map(({ army: { id }, by }) => [id, by]), [["b", -1]]);
});

test("an army that stays at sea sails, and one that goes on board hops", () => {
  const at = (x: number, afloat: boolean) => board([{ ...army("a", x), afloat }]);
  assert.equal(boardChanges(at(0, true), at(50, true)).marches[0].way, "sail");
  assert.equal(boardChanges(at(0, false), at(50, true)).marches[0].way, "hop");
  assert.deepEqual(marchAt([0, 0, 0], [50, 0, 0], "sail", 1), [50, 0, 0]);
});

test("another game or a loaded save does not animate", () => {
  const many = Array.from({ length: 7 }, (_, index) => `army${index}`);
  assert.deepEqual(boardChanges(board(many.map(id => army(id, 0))), board(many.map(id => army(id, 50)))), NOTHING);
  assert.equal(boardChanges(board(many.map(id => army(id, 0))), board([]), true).lost.length, 7);
});

test("moves end exactly where the board says, with the number on the banner", () => {
  const end = marchAt([0, 0, 0], [50, 0, 20], "hop", 1);
  assert.ok(Math.abs(end[1]) < 1e-9);
  assert.deepEqual([end[0], end[2]], [50, 20]);
  assert.ok(marchAt([0, 0, 0], [50, 0, 20], "hop", 0.5)[1] > 5);
  assert.deepEqual(shiftOf([10, 0, 0], [10, 0, 0]).map(Math.abs), [0, 0]);
  assert.ok(shiftOf([0, 9, 0], [0, 0, 0])[1] < 0);
  assert.equal(riseAt(1), 1);
});
