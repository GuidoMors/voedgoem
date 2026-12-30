import assert from "node:assert/strict";
import { test } from "node:test";
import { BUILDINGS } from "../buildings.data";
import { bannerOffsets, blockSpots, corner, secondPeakSide, tileCenter, TILT } from "../geometry";
import type { KinTerrain } from "../types";
import { Builder } from "./builder";
import { CENTERS, drawArmy, drawBlock, drawBuilding, SLICES, TILES } from "./buildings";
import { corner3, drawRiver, drawTile } from "./tiles";

const solid = (builder: Builder) => {
  const positions = builder.build().getAttribute("position").array;
  assert.ok(positions.length > 0);
  assert.ok(positions.every(Number.isFinite));
};

test("Every Kin building has its own 3D model", () => {
  const models: Record<string, object> = { tile: TILES, center: CENTERS, slice: SLICES };
  for (const def of BUILDINGS) {
    // These three are drawn by functions of their own.
    if (def.id === "worksite" || def.id === "road" || def.id === "wall") continue;
    assert.ok(def.kind in models && def.id in models[def.kind], `${def.name} has no model`);
  }
});

test("Kin models and tiles have valid shapes on every side", () => {
  for (const def of BUILDINGS) for (let side = 0; side < 6; side++) {
    const pen = { b: new Builder(), glow: new Builder() };
    drawBuilding(pen, { def: def.id, kind: def.kind, x: 0, z: 0, side, color: "rgb(227 169 198)", to: [38, 0], slices: [side], crossing: side % 2 === 0 });
    solid(pen.b);
  }
  const terrains: (KinTerrain | "deck")[] = ["ocean", "mountain", "forest", "farmland", "snow", "desert", "plains", "deck"];
  for (const terrain of terrains) for (const center of [false, true]) {
    const b = new Builder();
    drawTile(b, { x: 0, z: 0, terrain, seed: 3, center, covered: false, blocks: [], slices: [1], roads: [0], depth: 1, shore: [0] });
    solid(b);
  }
  for (const kind of ["ruins", "treasure", "relic"] as const) {
    const pen = { b: new Builder(), glow: new Builder() };
    drawBlock(pen, { kind, terrain: "snow", x: 0, z: 0, turn: 0.2 });
    solid(pen.b);
  }
  for (const afloat of [false, true]) {
    const pen = { b: new Builder(), glow: new Builder() };
    drawArmy(pen, { x: 0, z: 0, offset: 0, color: "#2f5fc4", tired: afloat, afloat });
    solid(pen.b);
  }
  const river = new Builder();
  drawRiver(river, [0, 0], [0, 22], 1);
  solid(river);
});

// The corner points of all triangles of a tile, as text.
const drawn = (terrain: KinTerrain, seed: number, blocks: [number, number][] = []) => {
  const b = new Builder();
  drawTile(b, { x: 0, z: 0, terrain, seed, center: false, covered: false, blocks, slices: [], roads: [], depth: 1, shore: [] });
  const list = b.build().getAttribute("position").array;
  const points = new Set<string>();
  for (let i = 0; i < list.length; i += 3) points.add(`${list[i]},${list[i + 1]},${list[i + 2]}`);
  return points;
};

test("Ruins and blocks leave the tile as it was: only scenery in the same place disappears", () => {
  for (const terrain of ["mountain", "forest", "farmland", "snow", "desert", "plains"] as const) for (let tile = 0; tile < 40; tile++) {
    const spots = blockSpots(tile, terrain, false, 1);
    const before = drawn(terrain, tile), after = drawn(terrain, tile, spots);
    for (const point of after) assert.ok(before.has(point), `${terrain} ${tile} has something new`);
    for (const point of before) {
      if (after.has(point)) continue;
      const [x, , z] = point.split(",").map(Number);
      assert.ok(Math.hypot(x - spots[0][0], z - spots[0][1]) < 16, `${terrain} ${tile} lost something far from the block`);
    }
  }
});

test("The ruins on a mountain stand on the other side than its second peak", () => {
  for (let tile = 0; tile < 40; tile++) {
    // Only the top of the second peak is this high so far from the middle.
    const high = [...drawn("mountain", tile)].map(point => point.split(",").map(Number)).filter(([x, y, z]) => y > 8.7 && Math.abs(x) > 7 && z > 0);
    assert.ok(high.length > 0 && high.every(([x]) => Math.sign(x) === secondPeakSide(tile)), `tile ${tile}`);
    assert.equal(Math.sign(blockSpots(tile, "mountain", false, 1)[0][0]), -secondPeakSide(tile));
  }
});

test("The clickable Kin tiles cover the 3D tiles", () => {
  for (let side = 0; side < 6; side++) {
    const [x, y] = corner(side), [modelX, modelZ] = corner3(side);
    assert.ok(Math.abs(x - modelX) < 1e-6 && Math.abs(y - modelZ * TILT) < 1e-6);
  }
  assert.ok(Math.abs(tileCenter(20)[1] - 33 * TILT) < 1e-6);
});

test("Kin armies on one tile stand side by side", () => {
  const offsets = bannerOffsets([{ id: "a", tile: 4 }, { id: "b", tile: 4 }, { id: "c", tile: 9 }]);
  assert.equal(offsets.c, 0);
  assert.ok(offsets.a < 0 && offsets.a === -offsets.b);
});
