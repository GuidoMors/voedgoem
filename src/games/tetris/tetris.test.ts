import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { pieceCells, previewShape, spawnShape, type Action } from "./core";
import { PIECE_COLORS } from "./draw";
import { PRESS_TIMEOUT_MS, apply, boardOf, ghostCells, replay, unconfirmed, type Press } from "./predict";
import type { TeamSnapshot } from "./types";
import { isGameKey } from "./useControls";

function snapshot(change: Partial<TeamSnapshot> = {}, ack = 0, queue = [3, 4, 5, 6]): TeamSnapshot {
  return {
    index: 0, width: 10, rows: 20, board: "0".repeat(200), alive: true, score: 0, lines: 0, level: 1, incoming: 0,
    pieces: [{ id: "me", ...spawnShape(2), serial: 1, cells: [], ghost: [] }],
    members: [{ id: "me", username: "me", connected: true, out: false, next: queue[0], queue, ack }],
    ...change
  };
}
const press = (seq: number, action: Action, serial = 1, at = 0): Press => ({ seq, action, serial, at });

test("solo Tetris shares its piece rules with the server", async t => {
  const own = await readFile(new URL("./core.ts", import.meta.url), "utf8");
  let server: string;
  try {
    server = await readFile(new URL("../../../../voedgoem-server/src/games/tetris/core.ts", import.meta.url), "utf8");
  } catch {
    return t.skip("the server repository is not next to this one");
  }
  assert.equal(own.replaceAll("\r\n", "\n"), server.replaceAll("\r\n", "\n"), "copy core.ts to both repositories");
});

test("solo Tetris shows key presses before the server confirms them", () => {
  const board = replay(snapshot(), [press(1, "left"), press(2, "down")]);
  assert.equal(board.piece!.x, 3);
  assert.equal(board.piece!.y, 1);
});

test("solo Tetris replays only unconfirmed key presses", () => {
  const presses = [press(1, "left"), press(2, "left"), press(3, "left", 1, 5000)];
  assert.deepEqual(unconfirmed(presses, snapshot({}, 1), 100).map(item => item.seq), [2, 3]);
  assert.deepEqual(unconfirmed(presses, snapshot(), PRESS_TIMEOUT_MS).map(item => item.seq), [3], "lost ones expire");
});

test("solo Tetris ignores key presses meant for a piece that already locked", () => {
  assert.equal(replay(snapshot(), [press(1, "left", 0)]).piece!.x, 4);
});

test("solo Tetris predicts hard drops, cleared lines and the next piece", () => {
  const cells = Array<number>(200).fill(0);
  for (let x = 0; x < 10; x++) if (x !== 4 && x !== 5) cells[190 + x] = 1;
  const board = replay(snapshot({ board: cells.join("") }), [press(1, "hard"), press(2, "left", 2)]);
  assert.deepEqual(board.cells.slice(190), [0, 0, 0, 0, 2, 2, 0, 0, 0, 0]);
  assert.equal(board.piece!.type, 3);
  assert.equal(board.piece!.serial, 2);
  assert.equal(board.piece!.x, 2);
  assert.deepEqual(board.queue, [4, 5, 6]);
});

test("solo Tetris prediction stays valid when it runs out of known pieces", () => {
  let board = boardOf(snapshot({}, 0, [3]));
  for (let i = 0; i < 5; i++) board = apply(board, "hard");
  assert.equal(board.piece, null);
  assert.deepEqual(ghostCells(board), []);
});

test("solo Tetris draws a ghost on the stack and previews every piece", () => {
  assert.ok(ghostCells(boardOf(snapshot())).every(([, y]) => y >= 18));
  for (let type = 1; type <= 7; type++) {
    assert.equal(previewShape(type).flat().filter(Boolean).length, 4);
    assert.ok(pieceCells(spawnShape(type)).every(([, y]) => y >= 0));
  }
  assert.equal(PIECE_COLORS.length, 9);
});

test("solo Tetris leaves keys alone while typing, in pop-ups and in browser shortcuts", () => {
  const event = (inside: string | null, keys = {}) => ({
    ctrlKey: false, metaKey: false, altKey: false, ...keys,
    target: { closest: (selector: string) => (inside && selector.includes(inside) ? {} : null) } as unknown as EventTarget
  });
  assert.equal(isGameKey(event(null)), true);
  assert.equal(isGameKey(event("input")), false);
  assert.equal(isGameKey(event("[role=dialog]")), false);
  assert.equal(isGameKey(event(null, { ctrlKey: true })), false);
});
