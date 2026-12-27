import assert from "node:assert/strict";
import { test } from "node:test";
import { BUILDINGS } from "../buildings.data";
import { bannerOffsets, corner, tileCenter, TILT } from "../geometry";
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
    drawTile(b, { x: 0, z: 0, terrain, seed: 3, center, covered: false, slices: [1], roads: [0], depth: 1, shore: [0] });
    solid(b);
  }
  for (const kind of ["ruins", "treasure", "relic"] as const) {
    const pen = { b: new Builder(), glow: new Builder() };
    drawBlock(pen, kind, 0, 0);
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
