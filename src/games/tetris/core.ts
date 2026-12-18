// Board and piece rules shared by the server engine and the client's move prediction.
// This file exists in both repositories (voedgoem and voedgoem-server): keep the copies identical.

export const COLS = 10;
export const ROWS = 20;

// Piece ids 1..7 are I, O, T, S, Z, J, L.
const BASE_SHAPES: Record<number, number[][]> = {
  1: [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]],
  2: [[1, 1], [1, 1]],
  3: [[0, 1, 0], [1, 1, 1], [0, 0, 0]],
  4: [[0, 1, 1], [1, 1, 0], [0, 0, 0]],
  5: [[1, 1, 0], [0, 1, 1], [0, 0, 0]],
  6: [[1, 0, 0], [1, 1, 1], [0, 0, 0]],
  7: [[0, 0, 1], [1, 1, 1], [0, 0, 0]]
};

const rotateMatrix = (matrix: number[][]) => matrix[0].map((_, x) => matrix.map(row => row[x]).reverse());

const SHAPES: Record<number, number[][][]> = {};
for (const [type, base] of Object.entries(BASE_SHAPES)) {
  const rotations = [base];
  for (let i = 1; i < 4; i++) rotations.push(rotateMatrix(rotations[i - 1]));
  SHAPES[Number(type)] = rotations;
}

export const previewShape = (type: number) => SHAPES[type][0].filter(row => row.some(Boolean));

export type Action = "left" | "right" | "down" | "rotate" | "rotateBack" | "hard";
export const ACTIONS: Action[] = ["left", "right", "down", "rotate", "rotateBack", "hard"];

export interface Shape {
  type: number;
  rotation: number;
  x: number;
  y: number;
}

type Offsets = [number, number][];

// Standard (SRS) kick tables, keyed by "from rotation" + "to rotation". Here y points down.
const KICKS: Record<string, Offsets> = {
  "01": [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
  "10": [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
  "12": [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
  "21": [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
  "23": [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
  "32": [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
  "30": [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
  "03": [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]]
};
const I_KICKS: Record<string, Offsets> = {
  "01": [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
  "10": [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
  "12": [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]],
  "21": [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],
  "23": [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
  "32": [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
  "30": [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],
  "03": [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]]
};

export function pieceCells(piece: Shape): [number, number][] {
  const result: [number, number][] = [];
  SHAPES[piece.type][piece.rotation].forEach((row, dy) => row.forEach((filled, dx) => {
    if (filled) result.push([piece.x + dx, piece.y + dy]);
  }));
  return result;
}

// Cells above the top edge (y < 0) are free.
export const hitsBoard = (board: ArrayLike<number>, width: number, piece: Shape) =>
  pieceCells(piece).some(([x, y]) => x < 0 || x >= width || y >= ROWS || (y >= 0 && board[y * width + x] !== 0));

export function spawnShape(type: number, lane = 0): Shape {
  return { type, rotation: 0, x: lane * COLS + Math.floor((COLS - SHAPES[type][0].length) / 2), y: type === 1 ? -1 : 0 };
}

// Where a one-step action puts the piece, or null when there is no room.
export function moved(piece: Shape, action: Exclude<Action, "hard">, free: (candidate: Shape) => boolean): Shape | null {
  if (action === "rotate" || action === "rotateBack") {
    const rotation = (piece.rotation + (action === "rotate" ? 1 : 3)) % 4;
    const kicks = piece.type === 2 ? [[0, 0]] : (piece.type === 1 ? I_KICKS : KICKS)[`${piece.rotation}${rotation}`];
    for (const [dx, dy] of kicks) {
      const candidate = { type: piece.type, rotation, x: piece.x + dx, y: piece.y + dy };
      if (free(candidate)) return candidate;
    }
    return null;
  }
  const candidate = {
    type: piece.type, rotation: piece.rotation,
    x: piece.x + (action === "left" ? -1 : action === "right" ? 1 : 0),
    y: piece.y + (action === "down" ? 1 : 0)
  };
  return free(candidate) ? candidate : null;
}

export function dropped(piece: Shape, free: (candidate: Shape) => boolean): Shape {
  let current: Shape = { type: piece.type, rotation: piece.rotation, x: piece.x, y: piece.y };
  while (free({ ...current, y: current.y + 1 })) current = { ...current, y: current.y + 1 };
  return current;
}

// Removes full rows and reports which ones they were.
export function withoutFullRows(board: number[], width: number): { board: number[]; full: number[] } {
  const full: number[] = [];
  const rest: number[] = [];
  for (let y = 0; y < ROWS; y++) {
    const row = board.slice(y * width, (y + 1) * width);
    if (row.every(cell => cell !== 0)) full.push(y);
    else rest.push(...row);
  }
  return { board: full.length ? [...Array<number>(full.length * width).fill(0), ...rest] : board, full };
}
