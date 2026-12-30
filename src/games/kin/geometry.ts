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

// Pseudo-random numbers from a seed, so that a tile looks the same every time it is drawn.
export const random = (seed: number): (() => number) => {
  let state = (seed * 2654435761) >>> 0 || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
export const tileRandom = (tile: number) => random(tile + 17);

// A mountain has its second peak on the left (-1) or the right (1). drawTile in world3d/tiles.ts decides this with the random
// number that follows these; the test in models.test.ts fails when they no longer agree.
const DRAWN_BEFORE_SECOND_PEAK = 62;
export function secondPeakSide(tile: number): 1 | -1 {
  const rand = tileRandom(tile);
  for (let i = 0; i < DRAWN_BEFORE_SECOND_PEAK; i++) rand();
  return rand() < 0.5 ? 1 : -1;
}

// Where the ruins, treasure and relic blocks of a tile stand, seen from its middle and not yet flattened by TILT. The first one
// has a front corner, away from the peaks of a mountain, the banners and the roads. A tile building fills its tile, so there they
// stand near the back.
export function blockSpots(tile: number, terrain: string, covered: boolean, count: number): [number, number][] {
  const side = terrain === "mountain" ? -secondPeakSide(tile) : tile % 2 ? 1 : -1;
  const spots: [number, number][] = [[side * 12.4, 7], [side * 6, 14.5], [side * 12.4, -6], [side * -12.4, -9]];
  return Array.from({ length: count }, (_, index) => covered ? [index * 8 - 9, -7 / TILT] : spots[index % spots.length]);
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
