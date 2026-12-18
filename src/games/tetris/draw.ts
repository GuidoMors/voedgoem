// Index = cell value: 1..7 are the pieces, 8 is garbage.
export const PIECE_COLORS = ["", "#22d3ee", "#facc15", "#a855f7", "#4ade80", "#f87171", "#3b82f6", "#fb923c", "#94a3b8"];

// The dark line around every block. Tiny blocks have none, or little colour would be left.
const inset = (size: number) => (size < 6 ? 0 : Math.max(1, Math.round(size / 26)));

// How many canvas pixels to use for a block shown `size` CSS pixels large.
export const sharp = (size: number) => Math.max(2, Math.ceil(size * Math.min(3, window.devicePixelRatio || 1)));

export function fillCell(context: CanvasRenderingContext2D, x: number, y: number, size: number, value: number) {
  const gap = inset(size);
  context.fillStyle = PIECE_COLORS[value];
  context.fillRect(x * size + gap, y * size + gap, size - 2 * gap, size - 2 * gap);
}

export function outlineCell(context: CanvasRenderingContext2D, x: number, y: number, size: number, color: string, alpha = 1) {
  const line = Math.max(1, Math.round(size / 14));
  const edge = inset(size) + line / 2;
  context.lineWidth = line;
  context.strokeStyle = color;
  context.globalAlpha = alpha;
  context.strokeRect(x * size + edge, y * size + edge, size - 2 * edge, size - 2 * edge);
  context.globalAlpha = 1;
}

export const ghostCell = (context: CanvasRenderingContext2D, x: number, y: number, size: number, value: number) =>
  outlineCell(context, x, y, size, PIECE_COLORS[value], 0.6);
