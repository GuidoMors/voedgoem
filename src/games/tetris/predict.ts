// Free-for-all boards run on the server. To keep controls instant, the player's own key presses
// are applied here at once and replayed on top of every server update until it confirms them.
import { dropped, hitsBoard, moved, pieceCells, spawnShape, withoutFullRows, type Action, type Shape } from "./core";
import type { TeamSnapshot } from "./types";

export interface Press {
  seq: number;
  action: Action;
  // The piece this key press was meant for.
  serial: number;
  at: number;
}

export interface Board {
  cells: number[];
  width: number;
  piece: (Shape & { serial: number }) | null;
  queue: number[];
}

// Unconfirmed key presses older than this were lost, e.g. while reconnecting.
export const PRESS_TIMEOUT_MS = 2000;

const freeOn = (board: Board) => (shape: Shape) => !hitsBoard(board.cells, board.width, shape);

export function boardOf(team: TeamSnapshot): Board {
  const piece = team.pieces[0];
  return {
    cells: Array.from(team.board, Number),
    width: team.width,
    piece: piece ? { type: piece.type, rotation: piece.rotation, x: piece.x, y: piece.y, serial: piece.serial } : null,
    queue: team.members[0]?.queue ?? []
  };
}

export function apply(board: Board, action: Action): Board {
  const { piece } = board;
  if (!piece) return board;
  if (action !== "hard") {
    const next = moved(piece, action, freeOn(board));
    return next ? { ...board, piece: { ...next, serial: piece.serial } } : board;
  }
  const cells = [...board.cells];
  for (const [x, y] of pieceCells(dropped(piece, freeOn(board)))) if (y >= 0) cells[y * board.width + x] = piece.type;
  const [type, ...queue] = board.queue;
  const landed: Board = { ...board, cells: withoutFullRows(cells, board.width).board, piece: null, queue };
  const next = type ? spawnShape(type) : null;
  return next && freeOn(landed)(next) ? { ...landed, piece: { ...next, serial: piece.serial + 1 } } : landed;
}

export const unconfirmed = (presses: Press[], team: TeamSnapshot, now: number) =>
  presses.filter(press => press.seq > (team.members[0]?.ack ?? 0) && now - press.at < PRESS_TIMEOUT_MS);

export const replay = (team: TeamSnapshot, presses: Press[]) =>
  presses.reduce((board, press) => (press.serial === board.piece?.serial ? apply(board, press.action) : board), boardOf(team));

export const ghostCells = (board: Board) => (board.piece ? pieceCells(dropped(board.piece, freeOn(board))) : []);
