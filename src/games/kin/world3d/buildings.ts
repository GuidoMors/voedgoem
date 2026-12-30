import type { KinBlock, KinTerrain } from "../types";
import { Builder, shade, type Point } from "./builder";
import { BANNER, TILT } from "../geometry";
import { INNER, SEA, conifer, corner3, hexagon, sideAngle } from "./tiles";

const WALL = "#f0e2c4";
const TIMBER = "#7a5232";
const STONE = "#a9abb0";
const DARK_STONE = "#7e8188";
const WINDOW = "#3c4658";
const GOLD = "#e8c85a";

// Normal shapes, and shapes that shine by themselves (fires, lamps, crystals).
export interface Pen {
  b: Builder;
  glow: Builder;
}

type Model = (pen: Pen, color: string) => void;

const both = (pen: Pen, x: number, y: number, z: number, turn: number, draw: () => void) =>
  pen.b.at(x, y, z, turn, () => pen.glow.at(x, y, z, turn, draw));

function house(b: Builder, x: number, z: number, w: number, d: number, h: number, roof: string, turn = 0, wall = WALL) {
  b.at(x, 0, z, turn, () => {
    b.box(0, 0, 0, w, h, d, wall);
    b.gable(0, h, 0, w + 0.9, d * 0.62, d + 1.1, roof);
    b.box(-w * 0.2, 0, d / 2, w * 0.24, h * 0.62, 0.2, TIMBER);
    b.box(w * 0.22, h * 0.4, d / 2, w * 0.2, h * 0.32, 0.2, WINDOW);
    b.box(w * 0.28, h + d * 0.1, -d * 0.18, 0.7, d * 0.66, 0.7, DARK_STONE);
  });
}

function battlements(b: Builder, x: number, y: number, z: number, w: number, d: number, color: string, size = 1) {
  const nx = Math.max(2, Math.round(w / (2 * size))), nz = Math.max(2, Math.round(d / (2 * size)));
  for (let i = 0; i < nx; i++) for (const s of [-1, 1]) b.box(x + (i / (nx - 1) - 0.5) * (w - size), y, z + s * (d / 2 - size / 2), size, size, size, color);
  for (let i = 1; i < nz - 1; i++) for (const s of [-1, 1]) b.box(x + s * (w / 2 - size / 2), y, z + (i / (nz - 1) - 0.5) * (d - size), size, size, size, color);
}

function flag(b: Builder, x: number, y: number, z: number, h: number, color: string, size = 1) {
  b.tube(x, y, z, 0.2, 0.16, h, 5, "#5b4630");
  b.box(x + 1.35 * size, y + h - 1.9 * size, z, 2.7 * size, 1.7 * size, 0.18, color);
  b.box(x + 1.35 * size, y + h - 1.25 * size, z, 2.72 * size, 0.4 * size, 0.24, "#f6ecd0");
}

function tower(b: Builder, x: number, z: number, r: number, h: number, roof: string, stone = STONE) {
  b.tube(x, 0, z, r * 1.1, r, h, 8, stone);
  b.tube(x, h, z, r * 1.25, r * 1.25, r * 0.5, 8, shade(stone, 0.12));
  b.cone(x, h + r * 0.5, z, r * 1.4, r * 2.2, 8, roof);
  b.box(x, h * 0.6, z + r * 0.98, r * 0.4, r * 0.8, 0.3, WINDOW);
}

function barrel(b: Builder, x: number, y: number, z: number, size = 1) {
  b.tube(x, y, z, 0.85 * size, 0.85 * size, 1.7 * size, 8, "#9a683a");
  b.tube(x, y + 0.35 * size, z, 0.93 * size, 0.93 * size, 0.2 * size, 8, "#4b4b50");
  b.tube(x, y + 1.15 * size, z, 0.93 * size, 0.93 * size, 0.2 * size, 8, "#4b4b50");
}

function crate(b: Builder, x: number, z: number, size: number, color = "#b98a52") {
  b.box(x, 0, z, size, size, size, color, x);
  b.box(x, size, z, size * 0.6, 0.12, size * 0.6, shade(color, -0.25), x);
}

const gem = (b: Builder, x: number, y: number, z: number, r: number, h: number, color: string) => {
  b.tube(x, y, z, 0, r, h * 0.4, 6, shade(color, -0.12));
  b.cone(x, y + h * 0.4, z, r, h * 0.6, 6, color);
};

// ---- Slice buildings: 13 wide, 7.5 deep, front towards +z ----

const farm: Model = ({ b }, color) => {
  b.box(-2.6, 0, -0.6, 5.2, 3, 4.4, "#b8463a");
  b.box(-2.6, 0, 1.65, 2, 2.2, 0.2, "#f6ecd0");
  b.gable(-2.6, 3, -0.6, 6, 2.8, 5.4, color);
  b.tube(2.1, 0, -1.6, 1.4, 1.4, 5.2, 10, "#d8d2c2");
  b.ball(2.1, 5.2, -1.6, 1.45, color, 0.8);
  for (let i = 0; i < 3; i++) b.box(3.9, 0, 0.1 + i * 1.3, 5, 1.2, 0.7, i % 2 ? "#f3d264" : "#e8bf3f");
  b.tube(0.9, 0, 2.4, 0.8, 0.8, 1.3, 8, "#e9c65a");
};

const quarry: Model = ({ b }, color) => {
  b.slab([[-6.4, -3.2], [-1, -3.8], [-0.6, 0.2], [-3, 1.4], [-6, 0.4]], 0, 3.2, "#9b9ea4", "#74777e", 0.8);
  b.slab([[-5.6, -3], [-2.2, -3.2], [-2, -0.8], [-5, -0.4]], 3.2, 5.4, "#b1b4b9", "#868990", 0.75);
  for (const [x, y, z] of [[1.4, 0, 2], [3.4, 0, 2.2], [2.4, 1.5, 2.1], [5.4, 0, 1.6]]) b.box(x, y, z, 1.8, 1.5, 1.6, "#c6c8cc", x * 0.2);
  // A crane with a hanging block.
  b.tube(2.6, 0, -1.8, 0.45, 0.35, 8, 6, TIMBER);
  b.box(3.7, 7.2, -1.1, 7, 0.5, 0.5, TIMBER, -0.5);
  b.tube(6.1, 4.2, 0.2, 0.1, 0.1, 3, 4, "#3a3a3a");
  b.box(6.1, 2.8, 0.2, 1.5, 1.4, 1.4, "#c6c8cc");
  b.hip(0.4, 0, -1.8, 2.8, 2.4, 2.8, color);
};

const lumberyard: Model = ({ b }, color) => {
  for (const x of [-5.6, -0.8]) for (const z of [-2.8, 1]) b.box(x, 0, z, 0.5, 3.4, 0.5, TIMBER);
  b.gable(-3.2, 3.4, -0.9, 6.4, 2.2, 5.4, color);
  b.tube(-3.2, 0.6, -0.6, 1.7, 1.7, 0.2, 14, "#d7dbe0", 0, Math.PI / 2);
  b.box(-3.2, 0, -0.9, 4, 1, 1.6, "#a97a45");
  const log = (y: number, z: number) => {
    b.tube(0.9, y, z, 0.8, 0.8, 5.4, 8, "#8a5a33", 0, 0, -Math.PI / 2);
    b.tube(0.75, y, z, 0.6, 0.6, 5.7, 8, "#e2b97c", 0, 0, -Math.PI / 2);
  };
  for (const z of [-2.2, -0.6, 1]) log(0.8, z);
  for (const z of [-1.4, 0.2]) log(2.2, z);
  log(3.5, -0.6);
  // An axe in a stump.
  b.tube(-2.2, 0, 2.9, 0.9, 0.8, 1, 8, "#a97a45");
  b.box(-2.2, 1, 2.9, 0.25, 2.2, 0.25, "#d9a866", 0, 0, 0.5);
  b.box(-2.7, 1.1, 2.9, 1.1, 0.8, 0.3, "#c9cdd2", 0, 0, 0.5);
};

const shrine: Model = ({ b, glow }, color) => {
  b.box(0, 0, 0, 9, 0.9, 7, "#4d4a66");
  b.box(0, 0.9, -0.2, 7, 0.9, 5.4, "#5f5b7d");
  b.tube(0, 1.8, -0.8, 1.7, 1.1, 5, 5, "#3e3b57");
  glow.ball(0, 7.6, -0.8, 1.25, "#7df3d0");
  for (const s of [-1, 1]) {
    b.tube(s * 2.7, 1.8, -0.8, 0.7, 0.35, 4.6, 5, color, 0, 0, s * -0.3);
    b.tube(s * 3.9, 6, -0.8, 0.4, 0, 2.6, 5, color, 0, 0, s * 0.5);
    glow.ball(s * 3.6, 1.6, 2, 0.5, "#7df3d0", 1, 0);
  }
};

const barracks: Model = ({ b }, color) => {
  b.box(-1.2, 0, -1, 9.4, 3.4, 4.2, "#b9a58a");
  b.box(-1.2, 0, 1.15, 1.8, 2.4, 0.25, TIMBER);
  b.gable(-1.2, 3.4, -1, 10.4, 2.6, 5.4, color);
  // Round shields on the front wall and a watchtower at the end.
  for (const x of [-4.6, -3, 0.7, 2.3]) b.tube(x, 2, 1.1, 0.75, 0.75, 0.35, 10, x < -4 || x > 2 ? color : GOLD, 0, Math.PI / 2);
  b.box(4.9, 0, -1.4, 3, 6.4, 3, STONE);
  battlements(b, 4.9, 6.4, -1.4, 3.6, 3.6, shade(STONE, 0.1), 0.9);
  flag(b, 4.9, 6.4, -1.4, 5, color);
  // Weapon rack and training post.
  b.box(-4.4, 1.2, 3, 3.4, 0.25, 0.3, TIMBER);
  for (const x of [-5.6, -4.8, -4, -3.2]) { b.box(x, 0, 3, 0.18, 2.6, 0.18, "#6b4a2e", 0, -0.15); b.cone(x, 2.5, 2.6, 0.3, 0.9, 4, "#dfe4ea"); }
  b.tube(3.4, 0, 2.6, 0.25, 0.25, 2.6, 5, TIMBER);
  b.box(3.4, 1.6, 2.6, 2.2, 0.35, 0.35, TIMBER);
  b.ball(3.4, 2.9, 2.6, 0.55, "#e2c27a");
};

const university: Model = ({ b }, color) => {
  b.box(0, 0, 0, 12, 0.7, 7.2, "#d9d4c7");
  b.box(0, 0.7, -0.8, 10.6, 3.6, 4.4, "#efe9da");
  for (let i = 0; i < 6; i++) b.tube(-4.5 + i * 1.8, 0.7, 2.2, 0.42, 0.36, 3.4, 8, "#ffffff");
  b.box(0, 4.1, 0.2, 11.6, 0.7, 6.4, "#d9d4c7");
  b.hip(0, 4.8, 0.2, 11.4, 1, 6.2, color, 0.5);
  b.tube(0, 4.8, 0.2, 2.5, 2.5, 1.8, 12, "#efe9da");
  b.ball(0, 6.6, 0.2, 2.6, color, 0.95, 2);
  b.tube(0, 9, 0.2, 0.3, 0.1, 1.5, 5, GOLD);
  // An open book in front of the door.
  b.box(-0.55, 0.9, 3.1, 1.2, 0.25, 1.4, "#fffdf2", 0, 0, 0.3);
  b.box(0.55, 0.9, 3.1, 1.2, 0.25, 1.4, "#fffdf2", 0, 0, -0.3);
};

const market: Model = ({ b }, color) => {
  const stall = (x: number, z: number, w: number, tint: string) => b.at(x, 0, z, 0, () => {
    for (const px of [-w / 2 + 0.2, w / 2 - 0.2]) { b.box(px, 0, 1.3, 0.25, 2.7, 0.25, TIMBER); b.box(px, 0, -1.3, 0.25, 3.7, 0.25, TIMBER); }
    b.box(0, 0, 0.7, w - 0.5, 1.3, 1.3, "#b98a52");
    for (let i = 0; i < 6; i++) b.box(-w / 2 + (i + 0.5) * (w / 6), 2.9, 0.15, w / 6, 0.25, 3.8, i % 2 ? "#fff8e6" : tint, 0, 0.3);
    for (let i = 0; i < 4; i++) b.ball(-w / 2 + 1 + i * ((w - 2) / 3), 1.5, 0.8, 0.45, ["#e2573f", "#f0a83a", "#79b648", "#b659a5"][i], 1, 0);
  });
  stall(-3.4, -1.6, 5.4, color);
  stall(3.2, -1.2, 5, "#e0584c");
  crate(b, -1, 2.5, 1.2);
  crate(b, 5.6, 2.2, 1.1, "#a87843");
  barrel(b, -5.4, 0, 2.2, 0.8);
  // Scales: the sign of the market.
  b.tube(1.4, 0, 2.6, 0.5, 0.15, 3.4, 6, "#d8a93a");
  b.box(1.4, 3.3, 2.6, 2.8, 0.2, 0.2, GOLD);
  for (const s of [-1.3, 1.3]) b.tube(1.4 + s, 2.1, 2.6, 0.3, 0.7, 0.4, 8, GOLD);
};

const smith: Model = ({ b, glow }, color) => {
  b.box(-2, 0, -1, 6.4, 3.2, 4.4, "#8d8279");
  b.gable(-2, 3.2, -1, 7.4, 2.5, 5.6, color);
  b.box(2.6, 0, -1.6, 2.8, 8, 2.8, DARK_STONE);
  b.box(2.6, 8, -1.6, 3.3, 0.7, 3.3, "#5f6269");
  glow.box(2.6, 8.3, -1.6, 1.8, 0.55, 1.8, "#ff8a2b");
  glow.box(2.6, 0.5, -0.15, 1.7, 1.7, 0.2, "#ffab38");
  glow.box(-2.4, 0.4, 1.25, 1.7, 2, 0.15, "#ff9a30");
  // Anvil on a block.
  b.tube(0.6, 0, 2.6, 0.9, 0.8, 1, 8, "#85603c");
  b.box(0.6, 1, 2.6, 1, 0.7, 0.7, "#44474e");
  b.box(0.6, 1.7, 2.6, 2.6, 0.6, 1, "#5a5e67");
  barrel(b, 5.2, 0, 1.6, 0.8);
  b.box(-5.8, 0, 1.8, 1.4, 0.9, 1.8, "#3c3a3a");
};

// The front of the harbor always looks out over the edge of the tile.
const harbor: Model = ({ b, glow }, color) => {
  b.box(-3.6, 0, -1.6, 4.6, 3, 3.4, WALL);
  b.gable(-3.6, 3, -1.6, 5.4, 2.2, 4.4, color);
  b.tube(4.6, 0, -1.8, 1.5, 1, 7, 8, "#f6f1e6");
  b.tube(4.6, 2.2, -1.8, 1.36, 1.22, 1.5, 8, "#e0584c");
  glow.tube(4.6, 7, -1.8, 0.8, 0.8, 1.2, 8, "#ffe27a");
  b.cone(4.6, 8.2, -1.8, 1.4, 1.5, 8, color);
  for (let i = 0; i < 7; i++) b.box(0.8, 0.3, -1 + i * 1.25, 2.6, 0.35, 1, i % 2 ? "#a5774a" : "#956a40");
  for (const z of [2, 6.4]) for (const x of [-0.6, 2.2]) b.tube(x, SEA, z, 0.3, 0.3, 3.6, 5, "#6b4a2e");
  b.at(-2.8, -0.5, 4.6, 0, () => {
    b.slab([[-2.6, -1.1], [1.6, -1.1], [3, 0], [1.6, 1.1], [-2.6, 1.1]], 1.3, 0, "#6b4a2e", "#8a5a33", 0.75);
    b.tube(0, 0.6, 0, 0.18, 0.12, 6, 5, "#5b4630");
    b.triangles([0.3, 6.2, 0, 0.3, 1.6, 0, 3, 1.6, 0.4], "#fffaf0");
    b.triangles([-0.3, 5.8, 0, -2.6, 1.6, 0.4, -0.3, 1.6, 0], color);
  });
  crate(b, 3.6, 2, 1.2);
};

const mageCollege: Model = ({ b, glow }, color) => {
  b.box(-2.8, 0, -0.6, 5.6, 3.4, 4.2, "#8f7fb0");
  b.gable(-2.8, 3.4, -0.6, 6.4, 3.4, 5, color);
  b.tube(-2.8, 1.6, 1.5, 0.9, 0.9, 0.25, 10, "#cfa6ff", 0, Math.PI / 2);
  b.tube(2.4, 0, -0.8, 2.1, 1.5, 8, 8, "#a394c4");
  b.tube(2.4, 8, -0.8, 2.1, 2.1, 0.8, 8, "#c9bde2");
  b.cone(2.4, 8.8, -0.8, 2, 3.6, 8, color);
  glow.ball(2.4, 14, -0.8, 1.25, "#c77dff");
  for (const [x, y, z] of [[-5.2, 1.6, 2.8], [5.6, 4.4, 0.8], [0.6, 2.2, 3]]) gem(glow, x, y, z, 0.6, 2.2, "#b45cff");
  glow.box(2.4, 5, 0.95, 0.8, 1.4, 0.2, "#e6c2ff");
};

const observatory: Model = ({ b, glow }, color) => {
  b.tube(0, 0, -0.4, 4.6, 4.3, 1, 12, "#d6d2e6");
  b.tube(0, 1, -0.4, 3.7, 3.5, 3.6, 12, "#f3effb");
  b.ball(0, 4.6, -0.4, 3.6, "#35437f", 1, 2);
  b.tube(0, 4.4, -0.4, 3.85, 3.85, 0.5, 12, color);
  b.tube(0.6, 6, 0.8, 0.9, 0.7, 5.6, 8, GOLD, 0, 0.85, -0.35);
  // A moon on a stand.
  glow.ball(-4.8, 6, -1, 1.1, "#fff3b0");
  b.tube(-4.8, 0, -1, 0.5, 0.35, 5, 6, color);
  for (const x of [-2, 2]) b.box(x, 2.2, 3, 0.8, 1.4, 0.4, WINDOW);
  b.box(4.8, 0, 0.6, 2.4, 2.4, 2.8, color);
};

const sanctum: Model = ({ b, glow }, color) => {
  b.box(0, 0, 0, 12, 0.8, 7.4, "#efe3c0");
  b.box(0, 0.8, -0.3, 10, 0.8, 6, "#f7edd0");
  for (const x of [-3.8, -1.3, 1.3, 3.8]) b.tube(x, 1.6, 2, 0.5, 0.42, 3.6, 8, "#ffffff");
  b.box(0, 1.6, -1, 8.4, 3.6, 3.6, "#f1e3b5");
  b.gable(0, 5.2, -0.2, 10, 2, 6, color);
  // The rising sun above the roof.
  glow.tube(0, 9, -0.4, 1.9, 1.9, 0.5, 16, "#ffd84a", 0, Math.PI / 2);
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    glow.box(Math.cos(angle) * 2.7, 9 + Math.sin(angle) * 2.7 - 0.3, -0.15, 0.6, 0.6, 0.4, "#ffc21f");
  }
};

const brewery: Model = ({ b, glow }, color) => {
  b.box(-2.4, 0, -0.8, 6, 3.6, 4.6, "#8e5f45");
  b.gable(-2.4, 3.6, -0.8, 7, 2.8, 5.8, color);
  b.box(-4.2, 3.6, -1.8, 1.2, 4.6, 1.2, "#6a4534");
  // The copper kettle.
  b.tube(3, 0, -0.8, 2.3, 2.3, 0.8, 12, "#59473a");
  b.ball(3, 2.4, -0.8, 2.3, "#d07f3e", 0.9, 2);
  b.tube(3, 4, -0.8, 1, 0.35, 2.6, 8, "#e39a55");
  glow.box(3, 0.15, 1.3, 1.6, 0.7, 0.3, "#ff9a30");
  barrel(b, -5, 0, 2.6);
  barrel(b, -3, 0, 2.8);
  barrel(b, -4, 1.7, 2.7, 0.9);
  // A mug with foam.
  b.tube(5.4, 0, 2.4, 0.9, 0.9, 1.9, 8, "#e8a92f");
  b.ball(5.4, 2, 2.4, 1, "#fffaf0", 0.5);
};

const guildHall: Model = ({ b }, color) => {
  for (const [x, h, tint] of [[-3.9, 5.2, "#c9775a"], [0, 7, "#efe2c2"], [3.9, 5.2, "#8fa9c9"]] as const) {
    b.box(x, 0, -0.6, 3.7, h, 5, tint);
    b.gable(x, h, -0.6, 5.4, 3, 4, color, Math.PI / 2);
    // Stepped gable front.
    for (const [w, y] of [[3.7, 0], [2.6, 0.9], [1.5, 1.8]]) b.box(x, h + y, 2, w, 0.95, 0.5, shade(tint, 0.2));
    for (let y = 1.9; y < h - 1; y += 1.8) for (const s of [-0.9, 0.9]) b.box(x + s, y, 1.95, 0.7, 1.1, 0.2, WINDOW);
    b.box(x, 0, 1.95, 0.9, 1.6, 0.25, TIMBER);
  }
  b.tube(0, 9.6, 1.6, 0.5, 0.5, 0.7, 8, GOLD);
  flag(b, 0, 9, -1.5, 4.4, color);
};

// ---- Center buildings: about 10 from the middle to the rim ----

const fort: Model = ({ b }, color) => {
  b.box(0, 0, 0, 15, 4.6, 13, "#9a9da3");
  b.box(0, 4.6, 0, 11.6, 0.06, 9.6, "#6f727a");
  battlements(b, 0, 4.6, 0, 15, 13, "#b4b7bd", 1.2);
  b.box(0, 0, 6.5, 3.2, 3.4, 0.4, TIMBER);
  b.box(0, 3.4, 6.5, 4, 0.6, 0.6, "#c9ccd1");
  for (const x of [-7, 7]) for (const z of [-6, 6]) tower(b, x, z, 2, 7.2, color, "#a5a8ae");
  b.box(0, 4.6, -1, 6, 6, 5.4, "#b0b3b9");
  battlements(b, 0, 10.6, -1, 6.6, 6, "#c6c9ce", 1);
  b.box(0, 7, 1.75, 1, 1.8, 0.2, WINDOW);
  flag(b, 0, 10.6, -1, 6.4, color, 1.4);
};

const daimyo: Model = ({ b }, color) => {
  b.hip(0, 0, 0, 18, 3, 16, "#9b9c97", 0.84);
  const level = (y: number, w: number, d: number, h: number) => {
    b.box(0, y, 0, w, h, d, "#fbf5e6");
    b.box(0, y + h * 0.45, 0, w + 0.15, 0.35, d + 0.15, "#7c2f24");
    for (let i = 0; i < 3; i++) b.box((i - 1) * w * 0.28, y + h * 0.3, d / 2 + 0.05, w * 0.11, h * 0.5, 0.2, WINDOW);
    b.hip(0, y + h - 0.3, 0, w + 2.4, 1.5, d + 2.4, color, 0.68);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.ball(sx * (w / 2 + 1.1), y + h, sz * (d / 2 + 1.1), 0.45, GOLD, 1, 0);
  };
  level(3, 12.5, 10.5, 4.6);
  level(8.4, 8.6, 7, 4.6);
  level(13.8, 5, 4, 4);
  b.gable(0, 18.9, 0, 5, 1.8, 3.4, color);
  for (const s of [-1, 1]) b.cone(s * 2.4, 19.9, 0, 0.4, 1.7, 5, GOLD);
  b.box(0, 0, 7.6, 3, 2.4, 1, "#7c2f24");
};

const vault: Model = ({ b }, color) => {
  b.tube(0, 0, 0, 10, 9.4, 1.2, 8, "#b9c6cf", Math.PI / 8);
  b.tube(0, 1.2, 0, 8, 7.4, 5, 8, "#dde6ec", Math.PI / 8);
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2 + Math.PI / 8;
    b.box(Math.cos(angle) * 7.7, 1.2, Math.sin(angle) * 7.7, 1.4, 5.6, 1.4, "#9fb0bc", -angle);
  }
  b.tube(0, 6.2, 0, 8.4, 8, 0.8, 8, "#9fb0bc", Math.PI / 8);
  b.ball(0, 6.8, 0, 6.4, color, 0.7, 2);
  b.tube(0, 10.8, 0, 1.2, 0.8, 1.2, 8, GOLD);
  // The round vault door.
  b.tube(0, 3.9, 6.8, 2.7, 2.7, 0.8, 16, "#7f8d98", 0, Math.PI / 2);
  b.tube(0, 3.9, 7.2, 2.1, 2.1, 0.7, 16, GOLD, 0, Math.PI / 2);
  b.box(0, 3.6, 8, 3, 0.5, 0.3, "#6a7680");
  b.box(0, 2.4, 8, 0.5, 3, 0.3, "#6a7680");
  for (const [x, z] of [[-4.4, 8], [-3.4, 8.6], [4.2, 8.2]]) b.tube(x, 0.9, z, 0.9, 0.8, 0.8, 8, "#f2c94c");
};

const warcamp: Model = ({ b, glow }, color) => {
  b.tube(0, 0, 0, 10.4, 10, 0.35, 10, "#a07a4e");
  const tent = (x: number, z: number, r: number, h: number, hide: string) => {
    b.cone(x, 0.3, z, r, h, 7, hide, x);
    b.tube(x, 0.3 + h * 0.34, z, r * 0.7, r * 0.58, h * 0.1, 7, color, x);
    for (const lean of [-0.28, 0.05, 0.3]) b.tube(x, h * 0.86, z, 0.16, 0.12, h * 0.4, 4, "#5b4630", 0, 0, lean);
    b.box(x, 0.3, z + r * 0.72, r * 0.5, h * 0.4, 0.3, "#3b2a1c", 0, -0.35);
  };
  tent(0, -3.4, 5.6, 9.6, "#d2ab78");
  tent(-6, 2.2, 3.6, 6, "#c0935d");
  tent(6, 2.4, 3.6, 6, "#c89d68");
  // The camp fire.
  for (let i = 0; i < 4; i++) b.tube(0, 0.5, 5, 0.3, 0.3, 2.6, 5, "#5b3d25", i * 0.8, 1.25);
  glow.cone(0, 0.7, 5, 1.1, 3, 5, "#ff8a2b");
  glow.cone(0, 0.7, 5.1, 0.6, 2, 5, "#ffd84a");
  // Spiked stakes and a horned totem.
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2;
    if (Math.abs(angle - Math.PI / 2) < 0.6) continue;
    b.tube(Math.cos(angle) * 9.7, 0, Math.sin(angle) * 9.7, 0.4, 0.05, 2.8, 4, TIMBER, angle);
  }
  b.tube(7.6, 0, -4, 0.5, 0.4, 8, 6, "#5b3d25");
  b.ball(7.6, 8.4, -4, 1.1, "#f1e7cf");
  for (const s of [-1, 1]) b.tube(7.6 + s * 0.8, 8.6, -4, 0.35, 0, 2.2, 5, "#f1e7cf", 0, 0, s * -0.9);
};

const ark: Model = ({ b, glow }, color) => {
  // A mechanical sphere floats above a small landing pad, held up by a beam of light.
  b.tube(0, 0, 0, 7.4, 8, 1, 8, "#6c727c");
  b.tube(0, 1, 0, 5.6, 6.6, 0.6, 8, "#8d949e");
  glow.tube(0, 1.6, 0, 3.2, 4.6, 2.6, 10, "#8fecff");
  const y = 11.2;
  b.ball(0, y, 0, 6.6, "#a3aab4", 1, 2);
  b.tube(0, y - 0.7, 0, 6.85, 6.85, 1.4, 16, "#6c727c");
  b.tube(0, y - 3.2, 0, 6, 5.2, 0.9, 16, color);
  b.tube(0, y - 4.6, 0, 4.9, 3.4, 1.1, 12, "#7d848e");
  // Rivets on the band.
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    b.box(Math.cos(angle) * 6.9, y - 0.5, Math.sin(angle) * 6.9, 0.7, 1, 0.7, "#c5cad1", -angle);
  }
  // The eye looks up at the viewer.
  const up = 0.55, tip = Math.PI / 2 - up, at = (r: number) => [0, y + Math.sin(up) * r, Math.cos(up) * r] as const;
  b.tube(...at(5.6), 3.5, 3.2, 1.6, 14, "#4a525e", 0, tip);
  b.tube(...at(6.9), 2.7, 2.7, 0.5, 14, "#2a3039", 0, tip);
  glow.tube(...at(7.2), 2.2, 1.9, 0.4, 14, "#6fe3ff", 0, tip);
  b.tube(...at(7.5), 0.8, 0.7, 0.3, 10, "#14202c", 0, tip);
  // Metal beams poke out of the top.
  const beams = [[0, 0, 7.5], [0.4, 2, 6], [1.6, 2.2, 5.2], [2.8, 2.1, 6.4], [4, 2.2, 5], [5.2, 2, 6.2], [0.9, 3.8, 4.2], [2.2, 3.9, 4.8], [3.5, 3.8, 4], [4.8, 3.9, 4.6], [6, 3.7, 4.4]];
  for (const [angle, reach, h] of beams) {
    const x = Math.cos(angle) * reach, z = Math.sin(angle) * reach, lean = reach * 0.09;
    const top = y + Math.sqrt(Math.max(0, 6.4 * 6.4 - reach * reach)) - 0.6;
    const dx = reach ? x / reach : 0, dz = reach ? z / reach : 0;
    b.box(x, top, z, 0.7, h, 0.7, reach ? "#8d949e" : "#c5cad1", 0, dz * lean, -dx * lean);
    glow.ball(x + dx * Math.sin(lean) * h, top + Math.cos(lean) * h, z + dz * Math.sin(lean) * h, 0.45, "#8fecff", 1, 0);
  }
};

const sleepingCity: Model = ({ b, glow }, color) => {
  b.tube(0, SEA, 0, 11, 9.4, 2.9, 9, "#56757d");
  const spire = (x: number, z: number, r: number, h: number, leanX: number, leanZ: number, tint = "#5f9a96") => {
    b.tube(x, 0.4, z, r, r * 0.45, h, 5, tint, 0, leanX, leanZ);
    glow.box(x - leanZ * h * 0.45, h * 0.45, z + leanX * h * 0.45 + r * 0.72, r * 0.3, r * 0.9, 0.3, "#7df3d0");
  };
  spire(0, -2, 3, 15, 0.05, -0.12);
  spire(-5, 0, 2.2, 10, 0.05, 0.22, "#4f8487");
  spire(5, 0.6, 2.3, 9, 0, -0.26, "#70ada4");
  spire(-2.4, 4.6, 1.6, 6, 0.18, 0.12, "#70ada4");
  // Tentacles in the owner's colour curl out of the water.
  for (const [angle, size] of [[0.5, 1], [2.5, 1.1], [4, 0.9], [5.5, 1]]) {
    for (let i = 0; i < 12; i++) {
      const t = i / 11;
      const reach = 10.6 - Math.sin(t * 3) * 2.2;
      b.ball(Math.cos(angle + t * 0.35) * reach, SEA + t * 8 * size, Math.sin(angle + t * 0.35) * reach, (1.4 - t) * size, i % 2 ? color : shade(color, 0.15));
    }
  }
  // The trident on the highest spire.
  b.tube(1.8, 14.6, -1.2, 0.25, 0.25, 4, 5, GOLD);
  b.box(1.8, 16.8, -1.2, 3, 0.4, 0.4, GOLD);
  for (const x of [-1.3, 0, 1.3]) b.cone(1.8 + x, 17, -1.2, 0.35, 2.6, 4, "#f6d978");
};

// ---- Tile buildings replace the whole tile. The slices that are still empty get houses and gardens. ----

type TileModel = (pen: Pen, color: string, slices: number[]) => void;

const plinth = (b: Builder, color: string, ground: string) => {
  b.slab(hexagon(0.985), SEA - 1, 0.7, color, shade(color, -0.22), 0.965);
  b.slab(hexagon(0.86), 0.7, 0.95, ground, ground, 0.99);
};

const inSlice = (pen: Pen, side: number, draw: () => void, outward = false) => {
  const angle = sideAngle(side);
  const distance = INNER * 0.72;
  // The front looks at the viewer on the far sides and outwards on the near ones.
  const flip = !outward && Math.sin(angle) < -0.1;
  both(pen, Math.cos(angle) * distance, 0, Math.sin(angle) * distance, Math.PI / 2 - angle + (flip ? Math.PI : 0), draw);
};

const village: TileModel = (pen, color, slices) => {
  const { b } = pen;
  plinth(b, color, "#b9b672");
  both(pen, 0, 0.9, 0, 0, () => {
    house(b, -4.2, -4.4, 5, 4.2, 3.2, color, 0.25);
    house(b, 3.8, -4.8, 5.4, 4.4, 3.8, color, -0.2);
    house(b, -6, 2.4, 4.4, 3.8, 3, color, 0.9);
    house(b, 6, 1.8, 4.6, 3.8, 3, color, -0.8);
    // The well on the square.
    b.tube(0, 0, 1.4, 1.5, 1.5, 1.1, 10, STONE);
    b.tube(0, 1.1, 1.4, 1.1, 1.1, 0.05, 10, "#2f7fd6");
    for (const s of [-1.3, 1.3]) b.box(s, 0, 1.4, 0.25, 3, 0.25, TIMBER);
    b.gable(0, 3, 1.4, 3.6, 1.2, 2.4, TIMBER);
    for (let side = 0; side < 6; side++) if (!slices.includes(side)) inSlice(pen, side, () => {
      if (side % 2) { house(b, 0, 0, 5, 3.8, 2.8, color); conifer(b, 4.6, -0.5, 0.6, "#4a9a45"); }
      else {
        for (let i = 0; i < 4; i++) b.box(0, 0, -1.8 + i * 1.2, 7, 0.7 + (i % 2) * 0.3, 0.6, i % 2 ? "#7fae3f" : "#d9b23e");
        for (const x of [-4.2, 4.2]) b.box(x, 0, 0, 0.25, 1.1, 5, TIMBER);
      }
    });
  });
};

const city: TileModel = (pen, color, slices) => {
  const { b } = pen;
  plinth(b, color, "#c4c0b4");
  both(pen, 0, 0.9, 0, 0, () => {
    for (let side = 0; side < 6; side++) {
      const [x, z] = corner3(side, 0.86);
      tower(b, x, z, 1.7, 5.6, color);
      if (slices.includes(side)) continue;
      const a = sideAngle(side);
      b.box(Math.cos(a) * INNER * 0.84, 0, Math.sin(a) * INNER * 0.84, 17, 3.6, 1.3, STONE, Math.PI / 2 - a);
      for (let i = -3; i <= 3; i++) b.box(Math.cos(a) * INNER * 0.84 - Math.sin(a) * i * 2.2, 3.6, Math.sin(a) * INNER * 0.84 + Math.cos(a) * i * 2.2, 1.1, 0.9, 1.3, shade(STONE, 0.12), Math.PI / 2 - a);
      inSlice(pen, side, () => {
        const back = Math.sin(a) < -0.1 ? 1 : -1;
        house(b, -2.8, back * 1.4, 4, 3.2, 4.2, shade(color, -0.1));
        house(b, 2.6, back * 1.4, 4.4, 3.2, 3.4, shade(color, 0.12));
      });
    }
    // The keep in the middle.
    b.box(0, 0, -1.4, 8.4, 8, 7, "#d9d3c4");
    battlements(b, 0, 8, -1.4, 9, 7.6, "#efe9da", 1.1);
    b.hip(0, 8, -1.4, 6, 4.4, 5, color);
    for (const x of [-4.4, 4.4]) tower(b, x, 1.6, 1.5, 9.6, color, "#e3ddce");
    b.box(0, 0, 2.2, 2.4, 3.4, 0.3, TIMBER);
    for (const x of [-2.4, 0, 2.4]) b.box(x, 5, 2.15, 0.9, 1.7, 0.2, WINDOW);
    flag(b, 0, 12, -1.4, 5, color, 1.3);
    house(b, -5.2, 6, 3.8, 3, 2.8, color, 0.3);
    house(b, 5.2, 6, 3.8, 3, 2.8, color, -0.3);
  });
};

const greatTree: TileModel = (pen, color, slices) => {
  const { b, glow } = pen;
  plinth(b, color, "#5f9a4c");
  both(pen, 0, 0.9, 0, 0, () => {
    for (let i = 0; i < 7; i++) {
      const angle = (i / 7) * Math.PI * 2 + 0.3;
      b.tube(Math.cos(angle) * 6.6, -0.4, Math.sin(angle) * 6.6, 1.1, 1.9, 6.6, 6, "#6d4a2d", 0, Math.sin(angle) * -0.95, Math.cos(angle) * 0.95);
    }
    b.tube(0, 0, 0, 4.4, 2.7, 13, 9, "#7c5534");
    b.tube(0, 7, 0, 5, 5.4, 0.6, 10, "#b98a52");
    b.tube(0, 7.6, 0, 5.5, 5.5, 0.35, 10, color);
    b.box(0, 0, 4, 2, 3, 1, "#3b2a1c");
    glow.box(0, 0.4, 4.55, 1.2, 2, 0.1, "#ffd84a");
    const leaves: [number, number, number, number, string][] = [
      [0, 17, -1, 8.2, "#3c8c45"], [-7, 14.4, 1.4, 5.4, "#34803f"], [7, 14.8, 0.6, 5.6, "#45994a"], [-3, 14.6, 5.4, 4.6, "#4ca651"], [4, 14, 5.2, 4.2, "#3c8c45"],
      [0, 15, -7, 5, "#2d7238"], [-3.6, 21.4, -0.6, 4.8, "#58b35a"], [3.6, 21, 0, 4.6, "#4ca651"], [0, 24, -1, 3.4, "#6cc267"]
    ];
    for (const [x, y, z, r, tint] of leaves) b.ball(x, y, z, r, tint, 0.8, 2, x);
    for (const [x, y, z] of [[-6.6, 10.4, 5], [6.4, 10.6, 5.2], [0.6, 10.2, 8.4], [-9.6, 11.6, 1], [10, 11.8, 1.4]]) glow.ball(x, y, z, 0.6, "#ffe27a", 1.2);
    for (let side = 0; side < 6; side++) if (!slices.includes(side)) inSlice(pen, side, () => {
      for (const [x, z, r] of [[-4.6, 0.5, 0.8], [3.6, 1.2, 1], [0.6, 2, 0.7]]) { b.tube(x, 0, z, 0.3 * r, 0.3 * r, 1.2 * r, 5, "#fff3dc"); b.ball(x, 1.2 * r, z, 1.1 * r, side % 2 ? "#e0584c" : "#e9a23b", 0.6); }
      b.ball(-1.6, 0.4, -0.6, 1.6, "#6cb457", 0.7);
    });
  });
};

// The neutral buildings of the Empire chapter hold no slices. A round common with a tall flag and a fence around it tells them apart.
const commons = (b: Builder, color: string, radius: number, height: number) => {
  b.tube(0, 0, 0, radius, radius, 0.35, 14, "#d8cba4");
  b.tube(0, 0.35, 0, 1.9, 1.5, 1.6, 8, STONE);
  flag(b, 0, 1.9, 0, height, color, 2);
};

const neutralVillage: TileModel = (pen, color) => {
  const { b } = pen;
  plinth(b, color, "#c9b98a");
  both(pen, 0, 0.9, 0, 0, () => {
    commons(b, color, 5, 11);
    for (let side = 0; side < 6; side++) {
      inSlice(pen, side, () => house(b, 0, 0, side % 2 ? 6 : 5, 4, side % 2 ? 3.4 : 2.8, shade(color, side % 2 ? 0 : 0.14)));
      // A fence of stakes along the edge, with an opening in the middle.
      const a = sideAngle(side);
      for (const i of [-4, -3, -2, 2, 3, 4]) b.cone(Math.cos(a) * INNER * 0.86 - Math.sin(a) * i * 2.1, 0, Math.sin(a) * INNER * 0.86 + Math.cos(a) * i * 2.1, 0.6, 2.8, 5, TIMBER);
    }
  });
};

const neutralCity: TileModel = (pen, color) => {
  const { b } = pen;
  plinth(b, color, "#cfc7b0");
  both(pen, 0, 0.9, 0, 0, () => {
    commons(b, color, 4.4, 15);
    for (let side = 0; side < 6; side++) {
      const [x, z] = corner3(side, 0.84);
      b.tube(x, 0, z, 2.2, 2, 6.4, 8, "#d9d3c4");
      b.cone(x, 6.4, z, 2.8, 3.6, 8, color);
      const a = sideAngle(side);
      b.box(Math.cos(a) * INNER * 0.84, 0, Math.sin(a) * INNER * 0.84, 16, 2.6, 1.1, DARK_STONE, Math.PI / 2 - a);
      // Tall halls instead of the small houses of a city.
      inSlice(pen, side, () => {
        house(b, 0, 0.3, 6.4, 4, side % 2 ? 6.4 : 5, shade(color, side % 2 ? 0 : 0.14), 0, "#e3ddce");
        for (const s of [-2, 0, 2]) b.box(s, 3, 2.35, 0.8, 1.3, 0.15, WINDOW);
      });
    }
  });
};

// Every building of the rulebook has a model here, by its building id.
export const TILES: Record<string, TileModel> = { village, city, "the-great-tree": greatTree, "neutral-village": neutralVillage, "neutral-city": neutralCity };
export const CENTERS: Record<string, Model> = { fort, "daimyo-castle": daimyo, vault, "warband-camp": warcamp, "the-ark": ark, "sleeping-city": sleepingCity };
export const SLICES: Record<string, Model> = {
  barracks, university, market, smith, harbor, "mage-college": mageCollege, "grand-observatory": observatory, "divine-sanctum": sanctum, brewery, "guild-hall": guildHall
};
const WORKSITES = { farm, quarry, lumberyard, shrine };
export type Worksite = keyof typeof WORKSITES;

// Buildings added to the rulebook later are a plain house until they get their own model.
const fallback: Model = ({ b }, color) => house(b, 0, 0, 7, 5, 4, color);

export interface BuildingSpec {
  id: string;
  def: string;
  kind: "tile" | "center" | "slice" | "cross" | "edge";
  x: number;
  z: number;
  color: string;
  side: number;
  // Cross buildings: the center of the other tile.
  to?: Point;
  worksite?: Worksite;
  // Tile buildings: the slices that are built on.
  slices?: number[];
  // Slice and center buildings on top of a tile building.
  raised?: boolean;
  // Roads: there is a river to bridge halfway. Walls: a road passes through.
  crossing?: boolean;
}

const road = ({ b }: Pen, { x, z, to, crossing }: Omit<BuildingSpec, "id">) => {
  const [tx, tz] = to!;
  const length = Math.hypot(tx - x, tz - z);
  const path = Array.from({ length: 9 }, (_, i): Point => [x + (tx - x) * (i / 8), z + (tz - z) * (i / 8)]);
  b.ribbon(path, 4.4, 0.34, "#8d6f4c");
  b.ribbon(path, 3.4, 0.4, "#d3b98d");
  b.at(x, 0.4, z, -Math.atan2(tz - z, tx - x), () => {
    for (let i = 1; i * 1.9 < length - 1; i++) b.box(i * 1.9, 0, ((i * 7) % 5 - 2) * 0.42, 1.1, 0.14, 0.9, i % 2 ? "#b59a70" : "#e2cda5", i);
    if (!crossing) return;
    // A wooden arch over the river.
    for (let i = -4; i <= 4; i++) {
      const rise = Math.cos((i / 4.6) * (Math.PI / 2)) * 2;
      b.box(length / 2 + i * 0.95, rise - 0.3, 0, 0.9, 0.45, 4.8, i % 2 ? "#a5774a" : "#8d6239");
      if (i % 2 === 0) for (const s of [-2.2, 2.2]) b.box(length / 2 + i * 0.95, rise, s, 0.3, 1.4, 0.3, "#6b4a2e");
      for (const s of [-2.2, 2.2]) b.box(length / 2 + i * 0.95, rise + 1.2, s, 1, 0.25, 0.25, "#c08d55");
    }
  });
};

const wall = ({ b }: Pen, { side, color, crossing }: Omit<BuildingSpec, "id">) => {
  const angle = sideAngle(side);
  b.at(Math.cos(angle) * INNER, -0.6, Math.sin(angle) * INNER, Math.PI / 2 - angle, () => {
    const part = (x: number, w: number) => {
      b.box(x, 0, 0, w, 5, 2, STONE);
      b.box(x, 0, 0, w, 1.1, 2.6, DARK_STONE);
      const teeth = Math.max(2, Math.round(w / 2.2));
      for (let i = 0; i < teeth; i++) b.box(x + ((i + 0.5) / teeth - 0.5) * w, 5, 0, 1.1, 1.1, 2, shade(STONE, 0.15));
    };
    if (crossing) {
      part(-6.6, 6.4);
      part(6.6, 6.4);
      for (const s of [-3.5, 3.5]) b.box(s, 0, 0, 1.6, 7, 3, shade(STONE, 0.1));
      b.box(0, 5, 0, 7, 1.6, 2.6, STONE);
      b.gable(0, 6.8, 0, 9.4, 2, 4, color);
    } else part(0, 19);
    for (const s of [-10, 10]) {
      b.tube(s, 0, 0, 1.9, 1.7, 6, 8, shade(STONE, -0.08));
      b.cone(s, 6, 0, 2.3, 2.8, 8, color);
    }
  });
};

export function drawBuilding(pen: Pen, spec: Omit<BuildingSpec, "id">) {
  const { b } = pen;
  if (spec.kind === "cross") return road(pen, spec);
  both(pen, spec.x, 0, spec.z, 0, () => {
    if (spec.kind === "edge") return wall(pen, spec);
    if (spec.kind === "tile") return (TILES[spec.def] ?? village)(pen, spec.color, spec.slices ?? []);
    const ground = spec.raised ? 0.95 : 0.12;
    if (spec.kind === "center") {
      const ring = Array.from({ length: 12 }, (_, i): Point => [Math.cos((i / 12) * Math.PI * 2) * 11.4, Math.sin((i / 12) * Math.PI * 2) * 11.4]);
      b.slab(ring, SEA - 0.5, ground + 0.5, spec.color, shade(spec.color, -0.2), 0.97);
      b.slab(ring.map(([x, z]): Point => [x * 0.9, z * 0.9]), ground + 0.5, ground + 0.6, "#b7ad97", "#b7ad97");
      return both(pen, 0, ground + 0.6, 0, 0, () => (CENTERS[spec.def] ?? fallback)(pen, spec.color));
    }
    // The slice itself is a paved yard with a rim in the owner's colour.
    const outline = [corner3(spec.side, 0.96), corner3(spec.side + 1, 0.96), corner3(spec.side + 1, 0.5), corner3(spec.side, 0.5)];
    const cx = outline.reduce((sum, p) => sum + p[0], 0) / 4, cz = outline.reduce((sum, p) => sum + p[1], 0) / 4;
    b.slab(outline, SEA - 0.5, ground + 0.35, spec.color, shade(spec.color, -0.22), 0.98);
    b.slab(outline.map(([x, z]): Point => [cx + (x - cx) * 0.88, cz + (z - cz) * 0.86]), ground + 0.35, ground + 0.45, "#cdbf9f", "#cdbf9f");
    const model = spec.def === "worksite" ? WORKSITES[spec.worksite ?? "farm"] : SLICES[spec.def] ?? fallback;
    both(pen, 0, ground + 0.45, 0, 0, () => inSlice(pen, spec.side, () => model(pen, spec.color), spec.def === "harbor"));
  });
}

export interface BlockSpec {
  kind: KinBlock["kind"];
  // The land around it, which covers part of the ruins.
  terrain: KinTerrain;
  x: number;
  z: number;
  turn: number;
}

// The bare ground around the ruins, and what has grown or blown over the stones.
const OVERGROWN: Record<KinTerrain, { earth: string; cover: string }> = {
  mountain: { earth: "#77746a", cover: "#8d9a6a" },
  forest: { earth: "#6f8a4c", cover: "#5c9a43" },
  farmland: { earth: "#b08d4a", cover: "#8fae4a" },
  snow: { earth: "#c3d2df", cover: "#ffffff" },
  desert: { earth: "#dcb97c", cover: "#efd49c" },
  plains: { earth: "#93b463", cover: "#7fb850" },
  ocean: { earth: "#8b8f86", cover: "#6f9a86" }
};

// A broken temple: two columns with a piece of the roof, a stump, a fallen column and loose paving.
function ruins(b: Builder, terrain: KinTerrain) {
  const { earth, cover } = OVERGROWN[terrain];
  const light = "#efe4c8", mid = "#d8caa6", dark = "#b5a684";
  b.tube(0, -0.2, 0, 5.4, 5, 0.4, 11, earth, 0.3);
  for (const [x, z, w, d, turn] of [[-1.6, 1.2, 2.6, 2.2, 0.1], [1.2, 1.5, 2.4, 2, -0.15], [-0.2, 3.4, 2.3, 1.5, 0.05], [-3.2, 0, 1.4, 1.5, 0.4], [3.3, 0.6, 1.3, 1.8, -0.3]]) b.box(x, 0.1, z, w, 0.35, d, x > 0 ? mid : dark, turn);
  b.box(0, 0.1, -1.9, 8.2, 0.8, 2.6, dark);
  b.box(0, 0.9, -2, 7.4, 0.6, 2, mid);
  for (const [x, h] of [[-2.7, 5.4], [0, 5.4], [2.8, 2.9]]) {
    b.box(x, 1.5, -2, 1.9, 0.45, 1.9, mid);
    b.tube(x, 1.95, -2, 0.78, 0.66, h, 8, light);
    if (h > 5) b.box(x, 1.95 + h, -2, 1.8, 0.55, 1.8, mid);
  }
  b.box(-1.6, 7.9, -2, 4.9, 1.1, 1.9, light);
  b.gable(-1.9, 9, -2, 3.6, 1.3, 1.9, mid);
  b.tube(1.2, 1, 2.6, 0.72, 0.68, 3.4, 8, light, 0.35, 0, -Math.PI / 2);
  b.box(3.9, 0.2, -0.2, 1.4, 1.1, 1.3, mid, 0.5);
  b.box(-3.7, 0.2, 2.2, 1.2, 0.9, 1.2, light, 0.9);
  b.ellipsoid(-4.2, 0, -1.6, 1.7, 1.3, 1.5, cover, -4.2);
  b.ellipsoid(3.6, 0, -2.8, 1.9, 1.6, 1.3, cover, 3.6);
  b.box(-1.6, 8.98, -1.2, 4.4, 0.25, 0.5, cover);
  b.box(2.8, 4.75, -2, 1.1, 0.3, 1.1, cover);
}

export function drawBlock(pen: Pen, { kind, terrain, x, z, turn }: BlockSpec) {
  const { b, glow } = pen;
  // An army can carry a block over sea.
  both(pen, x, terrain === "ocean" ? SEA + 0.1 : 0.12, z, kind === "ruins" ? turn : 0, () => {
    if (kind === "ruins") b.at(0, 0, 0, 0, () => ruins(b, terrain), 0.95);
    else if (kind === "treasure") {
      b.box(0, 0, 0, 5, 2.2, 3.2, "#8a5a33");
      b.tube(-2.5, 2.2, 0, 1.6, 1.6, 5, 10, "#a36d3f", 0, 0, -Math.PI / 2);
      for (const px of [-1.8, 1.8]) { b.box(px, 0, 0, 0.6, 2.3, 3.4, GOLD); b.tube(px - 0.3, 2.2, 0, 1.7, 1.7, 0.6, 10, GOLD, 0, 0, -Math.PI / 2); }
      b.box(0, 1.4, 1.7, 1, 1.3, 0.3, "#f6d978");
      for (const [px, pz] of [[-2.6, 2.4], [-1.4, 2.8], [2.4, 2.6]]) glow.tube(px, 0, pz, 0.7, 0.7, 0.4, 8, "#ffd84a");
    } else {
      b.tube(0, 0, 0, 2.8, 2.2, 1, 6, "#6e6486");
      b.tube(0, 1, 0, 1.8, 1.5, 0.6, 6, "#8d82a8");
      glow.tube(0, 2, 0, 0, 1.6, 1.8, 6, "#a64df0");
      glow.cone(0, 3.8, 0, 1.6, 3, 6, "#d39bff");
    }
  });
}

export interface ArmySpec {
  id: string;
  // The middle of the tile, and how far to the side the banner stands.
  x: number;
  z: number;
  offset: number;
  color: string;
  tired: boolean;
  afloat: boolean;
}

// The banner of an army. Its number is drawn by the SVG layer, so it stays sharp and upright.
export function drawArmy({ b }: Pen, { x, z, offset, color, tired, afloat }: Omit<ArmySpec, "id">) {
  const { foot, half, tails, bottom, top } = BANNER;
  const cloth = tired ? shade(color, -0.35) : color;
  b.at(x + offset, 0, z + foot / TILT, 0, () => {
    if (afloat) {
      b.slab([[-4.6, -1.7], [3, -1.7], [5.4, 0], [3, 1.7], [-4.6, 1.7]], SEA + 0.1, 0.4, "#6b4a2e", "#8a5a33", 1.1);
      b.box(0, 0.4, 0, 1.2, 0.5, 3.2, "#b98a52");
    } else {
      b.tube(0, 0, 0, 2.6, 2.3, 0.9, 10, shade(color, -0.25));
      b.tube(0, 0.9, 0, 1.5, 1.1, 0.8, 8, "#f6ecd0");
    }
    b.tube(0, 0, 0, 0.45, 0.35, top + 1.6, 6, "#6b4a2e");
    b.tube(-half - 0.7, top, 0, 0.35, 0.35, half * 2 + 1.4, 6, "#6b4a2e", 0, 0, -Math.PI / 2);
    for (const s of [-1, 1]) b.ball(s * (half + 0.8), top, 0, 0.7, GOLD, 1, 0);
    b.cone(0, top + 1.4, 0, 0.9, 2.4, 6, GOLD);
    // A swallow-tailed cloth on a slightly larger golden one.
    const sheet = (w: number, low: number, notch: number, high: number, depth: number, tint: string) => b.triangles([
      -w, high, depth, -w, notch, depth, w, notch, depth, -w, high, depth, w, notch, depth, w, high, depth,
      -w, notch, depth, -w, low, depth, 0, notch, depth, w, notch, depth, 0, notch, depth, w, low, depth
    ], tint);
    sheet(half, tails, bottom, top, 0.5, GOLD);
    sheet(half - 0.6, tails + 1.5, bottom + 0.7, top - 0.5, 0.75, cloth);
  });
}
