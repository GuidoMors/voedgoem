export const SIZE = 22;
// The board is seen from above at an angle: distances up the screen are shortened by this factor. The 3D models under the
// board use the same angle, so the clickable SVG layer and the models always line up.
export const TILT = 0.8;
export const HALF_W = (Math.sqrt(3) / 2) * SIZE;
export const HALF_H = (SIZE / 2) * TILT;
export const ROWS = 14;
export const COLS = 20;

// Offsets of the six tile corners from the tile center in half-widths and half-heights. Side s runs from corner s to corner s+1
// (0 NE, 1 E, 2 SE, 3 SW, 4 W, 5 NW), the same convention as sideCorners on the server.
const CORNER_DX = [0, 1, 1, 0, -1, -1];
const CORNER_DY = [-2, -1, 1, 2, 1, -1];

export const corner = (side: number): [number, number] => [CORNER_DX[side % 6] * HALF_W, CORNER_DY[side % 6] * HALF_H];

export const tileCenter = (index: number): [number, number] => {
  const row = Math.floor(index / COLS);
  return [(2 * (index % COLS) + (row & 1)) * HALF_W, 3 * row * HALF_H];
};

// The six corners of a tile as the vertex ids ("X,Y") shared with the server.
export const cornersOf = (index: number) => {
  const row = Math.floor(index / COLS);
  const x = 2 * (index % COLS) + (row & 1);
  const y = 3 * row;
  return CORNER_DX.map((dx, side) => `${x + dx},${y + CORNER_DY[side]}`);
};

// Mirrors sideNeighbor on the server: the tile across side s, or null at the edge of the board.
export function sideNeighborOf(tile: number, side: number): number | null {
  const row = Math.floor(tile / COLS);
  const col = tile % COLS;
  const odd = row & 1;
  const delta: [number, number][] = [[-1, odd], [0, 1], [1, odd], [1, odd - 1], [0, -1], [-1, odd - 1]];
  const [dr, dc] = delta[side];
  const r = row + dr;
  const c = col + dc;
  return r < 0 || r >= ROWS || c < 0 || c >= COLS ? null : r * COLS + c;
}

// An army is a banner near the front of its tile. Heights are in board units above the ground; the SVG draws the number on the cloth.
export const BANNER = { foot: 12, half: 4.8, tails: 3.5, bottom: 6, top: 19 };
const RISE = Math.sqrt(1 - TILT * TILT);
export const bannerY = (height: number) => BANNER.foot - height * RISE;

// Armies on the same tile stand side by side: the distance of each one from the middle.
export function bannerOffsets(armies: readonly { id: string; tile: number }[]) {
  const onTile = new Map<number, string[]>();
  for (const { id, tile } of armies) onTile.set(tile, [...(onTile.get(tile) ?? []), id]);
  const offsets: Record<string, number> = {};
  for (const ids of onTile.values()) {
    const step = Math.min(10.5, 24 / ids.length);
    ids.forEach((id, index) => { offsets[id] = (index - (ids.length - 1) / 2) * step; });
  }
  return offsets;
}
