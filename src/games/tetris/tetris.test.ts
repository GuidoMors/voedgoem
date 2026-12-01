import assert from "node:assert/strict";
import test from "node:test";
import { COLS, GHOST_OFFSET, PIECE_COLORS, ROWS, TetrisGame, previewShape } from "./engine";

test("solo Tetris creates a 10 by 20 board and spawns a valid piece", () => {
  const game = new TetrisGame(12345);

  assert.equal(game.board.length, ROWS);
  assert.ok(game.board.every(row => row.length === COLS));
  assert.ok(game.piece);
  assert.ok(game.piece.type >= 1 && game.piece.type <= 7);
  assert.equal(game.score, 0);
  assert.equal(game.lines, 0);
  assert.equal(game.level, 1);
});

test("solo Tetris movement, rotation and gravity preserve board bounds", () => {
  const game = new TetrisGame(12345);
  game.piece = { type: 3, rotation: 0, x: 3, y: 5 };

  assert.equal(game.moveLeft(), true);
  assert.equal(game.moveRight(), true);
  assert.equal(game.rotate(1), true);
  assert.equal(game.softDrop(), true);
  assert.equal(game.score, 1);

  game.piece = { type: 1, rotation: 0, x: 0, y: 5 };
  assert.equal(game.moveLeft(), false);
  assert.equal(game.moveRight(), true);

  game.tick();
  assert.ok(game.piece.y >= 5);
});

test("solo Tetris hard drop locks pieces and awards drop distance", () => {
  const game = new TetrisGame(12345);
  game.piece = { type: 2, rotation: 0, x: 4, y: 0 };

  game.hardDrop();

  assert.ok(game.score >= 36);
  assert.ok(game.board.flat().some(Boolean));
  assert.ok(game.piece);
  assert.ok(game.next >= 1 && game.next <= 7);
});

test("solo Tetris clears a complete line and updates score and level", () => {
  const game = new TetrisGame(12345);
  for (let x = 0; x < 6; x++) game.board[ROWS - 1][x] = 1;
  game.piece = { type: 1, rotation: 0, x: 6, y: ROWS - 2 };

  game.hardDrop();

  assert.equal(game.lines, 1);
  assert.equal(game.score, 100);
  assert.ok(game.board[ROWS - 1].every(cell => cell === 0));
});

test("solo Tetris exposes ghost cells and next-piece previews", () => {
  const game = new TetrisGame(12345);
  const view = game.viewCells();
  const nonGhostCount = view.filter(value => value > 0 && value <= 7).length;
  const ghostCount = view.filter(value => value > GHOST_OFFSET).length;

  assert.equal(view.length, COLS * ROWS);
  assert.ok(nonGhostCount >= 4);
  assert.ok(ghostCount >= 4);
  assert.equal(PIECE_COLORS.length, 9);
  assert.equal(previewShape(game.next).flat().some(Boolean), true);
});

