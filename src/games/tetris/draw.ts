// Index = cell value: 1..7 are the pieces, 8 is garbage.
export const PIECE_COLORS = ["", "#22d3ee", "#facc15", "#a855f7", "#4ade80", "#f87171", "#3b82f6", "#fb923c", "#94a3b8"];

export function clearBoard(context: CanvasRenderingContext2D, width: number, height: number) {
  context.clearRect(0, 0, width, height);
  context.fillStyle = "rgba(255,255,255,0.04)";
  context.fillRect(0, 0, width, height);
}

export function fillCell(context: CanvasRenderingContext2D, x: number, y: number, size: number, value: number) {
  context.fillStyle = PIECE_COLORS[value];
  context.fillRect(x * size + 1, y * size + 1, size - 2, size - 2);
}

export function ghostCell(context: CanvasRenderingContext2D, x: number, y: number, size: number, value: number) {
  context.strokeStyle = PIECE_COLORS[value];
  context.globalAlpha = 0.5;
  context.strokeRect(x * size + 1.5, y * size + 1.5, size - 3, size - 3);
  context.globalAlpha = 1;
}
