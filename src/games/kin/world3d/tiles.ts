import type { KinTerrain } from "../types";
import { SIZE, random, tileRandom } from "../geometry";
import { Builder, shade, type Point, type Random } from "./builder";

export const SEA = -2.4;
const DEEP = -7;
export const INNER = (Math.sqrt(3) / 2) * SIZE;

// World position of the corners and the direction of each side, in the same order as geometry.ts.
export const corner3 = (side: number, by = 1): Point => {
  const angle = -Math.PI / 2 + (side % 6) * (Math.PI / 3);
  return [Math.cos(angle) * SIZE * by, Math.sin(angle) * SIZE * by];
};
export const sideAngle = (side: number) => -Math.PI / 3 + side * (Math.PI / 3);
export const hexagon = (by = 1) => [0, 1, 2, 3, 4, 5].map(side => corner3(side, by));

export interface TileSpec {
  x: number;
  z: number;
  terrain: KinTerrain | "deck";
  seed: number;
  // A center building stands in the middle.
  center: boolean;
  // A village, city or another building replaces the whole tile.
  covered: boolean;
  // Where ruins, treasure and relic blocks stand. The tile is drawn as always; only what would stand in the same place is left out.
  blocks: Point[];
  // Sides with a slice building.
  slices: number[];
  // Directions of the roads that leave the middle.
  roads: number[];
  // For ocean tiles: steps to the nearest land (1 = touching it), and the sides that touch land.
  depth: number;
  shore: number[];
}

type Free = (x: number, z: number, r: number) => boolean;

// The space the ruins and blocks take up.
const BLOCK_ROOM = 4.6;
const underBlock = (tile: TileSpec, x: number, z: number, r: number) => tile.blocks.some(([bx, bz]) => Math.hypot(x - bx, z - bz) < r + BLOCK_ROOM);

// Where scenery may stand: clear of buildings, roads and the rim.
function freeSpots(tile: TileSpec): Free {
  return (x, z, r) => {
    for (let side = 0; side < 6; side++) {
      const along = x * Math.cos(sideAngle(side)) + z * Math.sin(sideAngle(side));
      if (along > INNER - 1.4 - r) return false;
      if (tile.slices.includes(side) && along > INNER / 2 - r) {
        const across = Math.abs(-x * Math.sin(sideAngle(side)) + z * Math.cos(sideAngle(side)));
        if (across < along * 0.577 + r) return false;
      }
    }
    if (tile.center && Math.hypot(x, z) < 12 + r) return false;
    return tile.roads.every(angle => {
      const along = x * Math.cos(angle) + z * Math.sin(angle);
      return along < -r || Math.abs(-x * Math.sin(angle) + z * Math.cos(angle)) > 2.6 + r;
    });
  };
}

// Scenery that would stand in a block is still placed, but not drawn: so all the rest of the tile stays the same.
function scatter(b: Builder, tile: TileSpec, rand: Random, free: Free, count: number, r: number, gap: number, draw: (x: number, z: number) => void, taken: Point[] = []) {
  const found: Point[] = [];
  for (let attempt = 0; attempt < count * 14 && found.length < count; attempt++) {
    const angle = rand() * Math.PI * 2, distance = Math.sqrt(rand()) * SIZE;
    const x = Math.cos(angle) * distance, z = Math.sin(angle) * distance;
    if (!free(x, z, r) || [...taken, ...found].some(([ox, oz]) => Math.hypot(x - ox, z - oz) < gap)) continue;
    found.push([x, z]);
  }
  for (const [x, z] of found) b.unless(underBlock(tile, x, z, Math.min(r, 2)), () => draw(x, z));
  taken.push(...found);
}

const GROUND: Record<TileSpec["terrain"], { top: string; rim: string; side: string }> = {
  ocean: { top: "#2a9d9f", rim: "#2a9d9f", side: "#1b6f76" },
  mountain: { top: "#8a8778", rim: "#a09d8b", side: "#5f574c" },
  forest: { top: "#4c9a48", rim: "#63b05a", side: "#6d5138" },
  farmland: { top: "#c9a24a", rim: "#b7c45a", side: "#7b5a37" },
  snow: { top: "#dbe6f1", rim: "#eef4f9", side: "#9fb3c6" },
  desert: { top: "#ecd09a", rim: "#f6e2b8", side: "#b98d58" },
  plains: { top: "#9fd06a", rim: "#b6df82", side: "#7b5f3c" },
  deck: { top: "#aeb4bd", rim: "#d5d9df", side: "#6c727c" }
};

// From the shallows to the deep.
const OCEAN = ["#4fc0b8", "#33a5a7", "#24908f", "#1c7f84", "#17727a"];

export function conifer(b: Builder, x: number, z: number, size: number, color: string, snow = false) {
  b.tube(x, 0, z, 0.5 * size, 0.4 * size, 1.6 * size, 5, "#6b4a2e");
  b.cone(x, 1.2 * size, z, 2.5 * size, 3.6 * size, 6, shade(color, -0.12), x);
  b.cone(x, 3.1 * size, z, 2 * size, 3.2 * size, 6, color, x + 0.5);
  b.cone(x, 4.9 * size, z, 1.4 * size, 2.9 * size, 6, snow ? "#ffffff" : shade(color, 0.12), x + 1);
}

function roundTree(b: Builder, x: number, z: number, size: number, color: string) {
  b.tube(x, 0, z, 0.5 * size, 0.35 * size, 2.4 * size, 5, "#73502f");
  b.ball(x, 3.9 * size, z, 2.3 * size, color, 0.95, 1, x);
  b.ball(x - 0.7 * size, 5 * size, z - 0.3 * size, 1.5 * size, shade(color, 0.07), 0.9, 1, z);
}

function rock(b: Builder, x: number, z: number, r: number, color: string, rand: Random) {
  b.ellipsoid(x, r * 0.25, z, r, r * (0.6 + rand() * 0.4), r * 0.8, color, rand() * 3);
}

// An irregular peak in bands of rock with a snow cap.
function peak(b: Builder, x: number, z: number, r: number, h: number, rand: Random) {
  const sides = 8;
  const levels = [[1, 0], [0.7, 0.34], [0.4, 0.64], [0.17, 0.87]];
  const turn = rand() * 6;
  const lean: Point = [(rand() - 0.5) * r * 0.3, (rand() - 0.5) * r * 0.2];
  const rings = levels.map(([width, height], level) => Array.from({ length: sides }, (_, i) => {
    const angle = turn + (i / sides) * Math.PI * 2;
    // Alternating ridges and gullies.
    const reach = r * width * ((i % 2 ? 1.12 : 0.84) + (rand() - 0.5) * 0.22);
    return [x + lean[0] * height + Math.cos(angle) * reach, h * (height + (level ? (rand() - 0.5) * 0.09 : 0)), z + lean[1] * height + Math.sin(angle) * reach];
  }));
  const tip = [x + lean[0], h, z + lean[1]];
  const rocks = ["#6f7076", "#7d7e84", "#8c8d92"];
  for (let level = 0; level < levels.length; level++) {
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      const snowy = h > 9 && (level === 3 || (level === 2 && i % 3 !== 0));
      const color = snowy ? (i % 2 ? "#ffffff" : "#eaf1f8") : rocks[(i + level) % 3];
      const a = rings[level][i], c = rings[level][j];
      if (level === 3) b.triangles([...a, ...tip, ...c], color);
      else b.triangles([...a, ...rings[level + 1][i], ...c, ...c, ...rings[level + 1][i], ...rings[level + 1][j]], color);
    }
  }
}

function mountain(b: Builder, tile: TileSpec, rand: Random, free: Free) {
  const open = !tile.center && !tile.roads.length && !tile.slices.length;
  const taken: Point[] = [];
  if (open) {
    peak(b, -2 + rand() * 4, -3.5, 11.5, 18 + rand() * 4, rand);
    // The same side as secondPeakSide in geometry.ts.
    peak(b, rand() < 0.5 ? 10 : -10, 1.5 + rand() * 3, 6.5, 9 + rand() * 3, rand);
    peak(b, (rand() - 0.5) * 8, 9, 5, 5 + rand() * 2, rand);
    taken.push([0, 0], [10, 3], [-10, 3]);
  } else {
    scatter(b, tile, rand, free, 4, 4.4, 8, (x, z) => peak(b, x, z, 5, 8 + rand() * 4 - z * 0.15, rand), taken);
    scatter(b, tile, rand, free, 5, 2.2, 5, (x, z) => peak(b, x, z, 2.8, 4 + rand() * 2, rand), taken);
  }
  scatter(b, tile, rand, free, 7, 1, 3.5, (x, z) => rock(b, x, z, 0.9 + rand() * 0.9, "#75767b", rand), taken);
  scatter(b, tile, rand, free, 3, 1.3, 3.5, (x, z) => conifer(b, x, z, 0.6 + rand() * 0.15, "#3f7a4a"), taken);
}

function forest(b: Builder, tile: TileSpec, rand: Random, free: Free) {
  const greens = ["#2f7d3c", "#37893f", "#2a6f3d", "#4a9a45"];
  scatter(b, tile, rand, free, 26, 1.7, 4.3, (x, z) => {
    const size = 0.85 + rand() * 0.45;
    const color = greens[Math.floor(rand() * greens.length)];
    if (rand() < 0.68) conifer(b, x, z, size, color);
    else roundTree(b, x, z, size, rand() < 0.1 ? "#d9962f" : rand() < 0.5 ? "#5fb03c" : "#4c9f38");
  });
}

function farmland(b: Builder, tile: TileSpec, rand: Random, free: Free) {
  const turn = (tile.seed % 3) * (Math.PI / 3);
  const cos = Math.cos(turn), sin = Math.sin(turn);
  const crops = [["#e8bf3f", "#f3d264"], ["#7fae3f", "#94c24f"], ["#dca637", "#ecbc4b"]];
  const shift = Math.floor(rand() * 3);
  const hay: Point[] = [];
  for (let row = -8; row <= 8; row++) {
    const field = Math.floor((row + 8) / 6);
    if ((row + 8) % 6 === 5) continue;
    const crop = crops[(field + shift) % 3];
    const green = (field + shift) % 3 === 1;
    for (let column = -9; column <= 9; column++) {
      const u = column * 2.1, v = row * 2.1;
      const x = u * cos - v * sin, z = u * sin + v * cos;
      if (!free(x, z, 0.9)) continue;
      // The harvested corner carries hay bales instead of wheat.
      if (!green && field === 2 && column > 2) {
        if (!underBlock(tile, x, z, 0.9)) b.box(x, 0, z, 2, 0.25, 1.1, "#d8bc6c", -turn);
        if (column % 3 === 0 && row % 2 === 0) hay.push([x, z]);
        continue;
      }
      const height = (green ? 0.9 : 1.5) + rand() * 0.35;
      if (!underBlock(tile, x, z, 0.9)) b.box(x, 0, z, 2.1, height, green ? 1 : 1.35, crop[(row + 8) % 2], -turn);
    }
  }
  for (const [x, z] of hay) if (!underBlock(tile, x, z, 1)) b.tube(x - 0.9, 1.1, z, 1.1, 1.1, 1.9, 8, "#e9c65a", 0, 0, -Math.PI / 2);
}

function plains(b: Builder, tile: TileSpec, rand: Random, free: Free) {
  const taken: Point[] = [];
  scatter(b, tile, rand, free, 3, 4, 10, (x, z) => b.ellipsoid(x, -0.6, z, 4.6 + rand() * 2, 1.5, 3.4 + rand(), "#a9d974", rand() * 3));
  if (rand() < 0.6) scatter(b, tile, rand, free, 1 + Math.floor(rand() * 2), 1.8, 5, (x, z) => roundTree(b, x, z, 0.8 + rand() * 0.3, "#6fae47"), taken);
  scatter(b, tile, rand, free, 2, 1.1, 4, (x, z) => rock(b, x, z, 0.8 + rand() * 0.5, "#a3a596", rand), taken);
  scatter(b, tile, rand, free, 14, 0.6, 2.6, (x, z) => {
    for (const [dx, lean] of [[-0.4, 0.3], [0, 0], [0.4, -0.3]]) b.tube(x + dx, 0, z, 0.28, 0, 1.5 + rand() * 0.6, 3, "#75b048", rand() * 3, 0, lean);
  }, taken);
  const petals = ["#ffffff", "#f7d24a", "#f08bb0", "#e7685a"][Math.floor(rand() * 4)];
  scatter(b, tile, rand, free, 7, 0.5, 1.6, (x, z) => b.ball(x, 0.7, z, 0.42, petals, 0.7, 0), taken);
}

function snow(b: Builder, tile: TileSpec, rand: Random, free: Free) {
  const taken: Point[] = [];
  scatter(b, tile, rand, free, 5, 3.4, 7, (x, z) => b.ellipsoid(x, -0.5, z, 4 + rand() * 2.4, 1.8 + rand(), 3 + rand(), rand() < 0.5 ? "#f7fbff" : "#d3e0ee", rand() * 3));
  scatter(b, tile, rand, free, 3, 1.8, 5, (x, z) => conifer(b, x, z, 0.75 + rand() * 0.3, "#a9c9c6", true), taken);
  if (rand() < 0.55) scatter(b, tile, rand, free, 1, 2, 6, (x, z) => {
    for (const [dx, dz, h, lean] of [[0, 0, 5.6, 0.1], [1.3, 0.4, 3.6, -0.35], [-1.2, 0.5, 3, 0.4]]) b.tube(x + dx, -0.3, z + dz, 0.9, 0, h, 5, dx ? "#a8dcf3" : "#c5ecfb", dx, 0, lean);
  }, taken);
  scatter(b, tile, rand, free, 3, 1, 4, (x, z) => { rock(b, x, z, 1, "#93a3b1", rand); b.ellipsoid(x, 0.75, z, 0.9, 0.35, 0.7, "#ffffff"); }, taken);
}

function desert(b: Builder, tile: TileSpec, rand: Random, free: Free) {
  const taken: Point[] = [];
  const wind = 0.35 + rand() * 0.3;
  scatter(b, tile, rand, free, 5, 3.6, 7, (x, z) => b.ellipsoid(x, -0.7, z, 5.2 + rand() * 2.5, 2 + rand(), 2.2, rand() < 0.5 ? "#f3dba8" : "#e5c283", wind));
  scatter(b, tile, rand, free, 3, 1.2, 5, (x, z) => {
    const h = 3.6 + rand() * 1.8;
    b.tube(x, 0, z, 0.6, 0.55, h, 6, "#4f9150");
    b.ball(x, h, z, 0.56, "#4f9150", 1, 0);
    for (const way of rand() < 0.4 ? [1] : [1, -1]) {
      const y = h * (way > 0 ? 0.45 : 0.6);
      b.box(x + way * 0.9, y, z, 1.3, 0.6, 0.6, "#5aa05a");
      b.tube(x + way * 1.4, y, z, 0.38, 0.34, 1.6, 5, "#5aa05a");
    }
  }, taken);
  scatter(b, tile, rand, free, 4, 1, 4, (x, z) => rock(b, x, z, 0.9 + rand() * 0.9, "#c58f5c", rand), taken);
}

function sea(b: Builder, tile: TileSpec, rand: Random) {
  const color = OCEAN[Math.min(OCEAN.length, tile.depth) - 1];
  b.slab(hexagon(1), DEEP, SEA, shade(color, (rand() - 0.5) * 0.025), shade(color, -0.2), 0.988);
  for (const side of tile.shore) {
    // Two strips of surf that follow the coast.
    for (const [from, to, tint, y] of [[0.8, 1, "#7fd6cb", 0.08], [0.9, 1, "#c9f1e9", 0.14]] as const) {
      const a = corner3(side, to), c = corner3(side + 1, to), d = corner3(side + 1, from), e = corner3(side, from);
      b.triangles([a[0], SEA + y, a[1], e[0], SEA + y, e[1], d[0], SEA + y, d[1], a[0], SEA + y, a[1], d[0], SEA + y, d[1], c[0], SEA + y, c[1]], tint);
    }
  }
  if (tile.covered || tile.center) return;
  const waves = rand() < 0.65 ? 1 + Math.floor(rand() * 2) : 0;
  for (let i = 0; i < waves; i++) {
    const x = (rand() - 0.5) * 18, z = (rand() - 0.5) * 18;
    const path = Array.from({ length: 13 }, (_, k): Point => [x + (k - 6) * 0.6, z - Math.abs(Math.sin((k / 6) * Math.PI))]);
    b.ribbon(path, 0.5, SEA + 0.2, shade(color, 0.3));
  }
  if (tile.depth <= 2 && rand() < 0.1) {
    const x = (rand() - 0.5) * 12, z = (rand() - 0.5) * 12;
    b.tube(x, SEA, z, 3.6, 3.6, 0.12, 9, "#8adccf");
    b.at(0, SEA, 0, 0, () => { rock(b, x, z, 2, "#7d7c78", rand); rock(b, x + 2, z + 0.8, 1.2, "#6b6a67", rand); });
  }
}

export function drawTile(b: Builder, tile: TileSpec) {
  const rand = tileRandom(tile.seed);
  b.at(tile.x, 0, tile.z, 0, () => {
    if (tile.terrain === "ocean") return sea(b, tile, rand);
    const ground = GROUND[tile.terrain];
    const tint = (rand() - 0.5) * 0.08;
    b.slab(hexagon(1), DEEP, -0.7, ground.rim, ground.side);
    b.slab(hexagon(1), -0.7, 0, ground.rim, shade(ground.rim, -0.1), 0.95);
    b.slab(hexagon(0.9), 0.04, 0.04, shade(ground.top, tint), shade(ground.top, tint));
    if (tile.covered) return;
    const free = freeSpots(tile);
    switch (tile.terrain) {
      case "mountain": return mountain(b, tile, rand, free);
      case "forest": return forest(b, tile, rand, free);
      case "farmland": return farmland(b, tile, rand, free);
      case "plains": return plains(b, tile, rand, free);
      case "snow": return snow(b, tile, rand, free);
      case "desert": return desert(b, tile, rand, free);
      case "deck":
        for (let side = 0; side < 6; side++) {
          const [x, z] = corner3(side, 0.82);
          b.tube(x, 0, z, 0.9, 0.9, 0.5, 8, "#8a919b");
        }
        b.tube(0, 0, 0, 8, 8, 0.4, 18, "#8a919b");
        b.tube(0, 0.3, 0, 6.8, 6.8, 0.3, 18, "#c5cad1");
    }
  });
}

// A river edge as a gently winding bed. Both ends stay on the tile corners, so edges join up.
export function drawRiver(b: Builder, from: Point, to: Point, seed: number) {
  const rand = random(seed);
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const nx = -(to[1] - from[1]) / length, nz = (to[0] - from[0]) / length;
  const swing = (rand() < 0.5 ? -1 : 1) * (0.9 + rand() * 0.7);
  const path = Array.from({ length: 11 }, (_, i): Point => {
    const t = i / 10;
    const off = Math.sin(t * Math.PI * 2) * swing;
    return [from[0] + (to[0] - from[0]) * t + nx * off, from[1] + (to[1] - from[1]) * t + nz * off];
  });
  b.ribbon(path, 5.4, 0.16, "#d9c48e");
  b.ribbon(path, 4.2, 0.24, "#2f7fd6");
  b.ribbon(path.slice(2, 9), 1.3, 0.3, "#63abef");
}
