import assert from "node:assert/strict";
import test from "node:test";
import { avatarBlockClip, isBlockingTile } from "./depth";

function visible(clip: string, x: number, y: number) {
  const rectangles = [...clip.matchAll(/M([-\d.e]+) ([-\d.e]+)H([-\d.e]+)V([-\d.e]+)H[-\d.e]+Z/g)];
  return rectangles.filter(match => x > Number(match[1]) && x < Number(match[3]) && y > Number(match[2]) && y < Number(match[4])).length % 2 === 1;
}

test("Impasta's physical controls and serving tray render as blocking foreground tiles", () => {
  for (const tile of ["servingtray", "bell", "banbutton"]) assert.equal(isBlockingTile(tile), true);
  assert.equal(isBlockingTile("floor1"), false);
});

test("foreground block masks follow actual sprite bounds, including a block two anchor rows below", () => {
  const grid = Array.from({ length: 5 }, () => ["floor1", "floor1", "floor1"]);
  grid[3][1] = "table1";
  const clip = avatarBlockClip(grid, 1, 1.99, 100, 86.1, 129.15);
  // Avatar top = 184.425; the counter starts at board Y=300.
  assert.equal(visible(clip, 43, 110), true);
  assert.equal(visible(clip, 43, 120), false);
  assert.equal(visible(clip, -20, 120), true, "neighboring floor remains unmasked");
});

test("overlapping images of consecutive counters remain masked throughout their overlap", () => {
  const grid = Array.from({ length: 5 }, () => ["floor1", "table1", "floor1"]);
  const clip = avatarBlockClip(grid, 1, 0.9, 100, 86.1, 129.15);
  // Avatar top = 75.425; block rows 1 and 2 overlap at board Y=200..233.
  assert.equal(visible(clip, 43, 140), false);
  assert.equal(visible(clip, 43, 20), true, "blocks at or above the player's anchor row stay behind it");
});

test("floor tiles and blocks above the player do not hide the avatar", () => {
  const grid = [["table1"], ["floor1"], ["floorblue"], ["floorred"]];
  const clip = avatarBlockClip(grid, 0, 1.2, 100, 86.1, 129.15);
  assert.equal(visible(clip, 43, 0), true);
  assert.equal(visible(clip, 43, 120), true);
});
