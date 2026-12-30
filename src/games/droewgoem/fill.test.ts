import assert from "node:assert/strict";
import { test } from "node:test";
import { floodFill } from "./fill";
import { drawSolidStroke } from "./solid-stroke";
import type { DrawingStroke } from "./types";
import * as geometry from "./drawing-geometry";
import { MAX_TILES, drawingSize, DRAWING_COORDINATE_MAX, DRAWING_HEIGHT, DRAWING_WIDTH, DrawingRaster, MAX_BRUSH_WIDTH, TILE_COLUMNS, TILE_ROWS, TILE_SIZE } from "../../../../voedgoem-server/src/games/droewgoem/raster";

test("Client and server drawing geometry match and can address every pixel", () => {
  assert.deepEqual(
    [geometry.DRAWING_WIDTH, geometry.DRAWING_HEIGHT, geometry.DRAWING_COORDINATE_MAX, geometry.MAX_BRUSH_WIDTH, geometry.TILE_SIZE, geometry.TILE_COLUMNS, geometry.TILE_ROWS],
    [DRAWING_WIDTH, DRAWING_HEIGHT, DRAWING_COORDINATE_MAX, MAX_BRUSH_WIDTH, TILE_SIZE, TILE_COLUMNS, TILE_ROWS]
  );
  for (const size of [DRAWING_WIDTH, DRAWING_HEIGHT]) {
    const addressed = new Set(Array.from({ length: DRAWING_COORDINATE_MAX + 1 }, (_, coordinate) => geometry.drawingPixel(coordinate, size)));
    assert.equal(addressed.size, size);
  }
});

test("Every drawing shape is the same on both sides, about as large, and addressable", () => {
  for (let aspect = 0.5; aspect < 3; aspect += 0.001) {
    const { width, height } = drawingSize(aspect);
    assert.deepEqual(geometry.drawingSize(aspect), { width, height });
    assert.ok(Math.abs(width * height / 1_600_000 - 1) < 0.001);
    assert.ok(Math.max(width, height) <= DRAWING_COORDINATE_MAX);
    assert.ok(Math.ceil(width / TILE_SIZE) * Math.ceil(height / TILE_SIZE) <= MAX_TILES);
  }
  assert.deepEqual(drawingSize(1.6), { width: 1600, height: 1000 });
  assert.deepEqual(drawingSize(0.1), drawingSize(3 / 4));
  assert.deepEqual(drawingSize(9), drawingSize(21 / 9));
});

test("Fill changes only the connected region and respects drawing boundaries", () => {
  const pixels = new Uint8ClampedArray(5 * 3 * 4);
  for (let i = 0; i < pixels.length; i += 4) pixels[i + 3] = 255;
  for (let y = 0; y < 3; y++) pixels.set([255, 255, 255, 255], (y * 5 + 2) * 4);
  floodFill(pixels, 5, 3, 0, 0, "#e53935");
  assert.deepEqual([...pixels.slice(0, 4)], [229, 57, 53, 255]);
  assert.deepEqual([...pixels.slice(8, 12)], [255, 255, 255, 255]);
  assert.deepEqual([...pixels.slice(12, 16)], [0, 0, 0, 255]);
  assert.deepEqual([...pixels.slice(40, 44)], [229, 57, 53, 255]);
});

test("Filling with the existing color leaves pixels unchanged", () => {
  const pixels = new Uint8ClampedArray([0, 0, 0, 255, 0, 0, 0, 255]);
  floodFill(pixels, 2, 1, 1, 0, "#000000");
  assert.deepEqual([...pixels], [0, 0, 0, 255, 0, 0, 0, 255]);
});

test("Solid strokes and connected fills never blend edge pixels", () => {
  const width = 20;
  const height = 12;
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let i = 3; i < pixels.length; i += 4) pixels[i] = 255;
  const surface: Pick<CanvasRenderingContext2D, "fillStyle" | "fillRect"> = {
    fillStyle: "",
    fillRect(x, y, w, h) {
      assert.equal(this.fillStyle, "#ffffff");
      for (let row = y; row < y + h; row++) for (let col = x; col < x + w; col++) {
        if (row >= 0 && row < height && col >= 0 && col < width) pixels.set([255, 255, 255, 255], (row * width + col) * 4);
      }
    }
  };
  drawSolidStroke(surface, { id: "line", color: "#ffffff", width: 3, points: [[0, 0], [DRAWING_COORDINATE_MAX, DRAWING_COORDINATE_MAX]] }, width, height);
  floodFill(pixels, width, height, 0, height - 1, "#e53935");
  const colors = new Set<string>();
  for (let i = 0; i < pixels.length; i += 4) colors.add([...pixels.slice(i, i + 4)].join(","));
  assert.deepEqual(colors, new Set(["255,255,255,255", "229,57,53,255", "0,0,0,255"]));
});

test("Incremental solid strokes match full stroke replay", () => {
  const stroke: DrawingStroke = { id: "line", color: "#ffffff", width: 5, points: [[100, 800], [400, 200], [900, 600]] };
  const render = (parts: DrawingStroke[]) => {
    const pixels = new Set<string>();
    const surface: Pick<CanvasRenderingContext2D, "fillStyle" | "fillRect"> = {
      fillStyle: "",
      fillRect(x, y, width) { for (let col = x; col < x + width; col++) pixels.add(`${col},${y}`); }
    };
    for (const part of parts) drawSolidStroke(surface, part, 80, 50);
    return [...pixels].sort();
  };
  assert.deepEqual(render([stroke]), render([
    { ...stroke, points: stroke.points.slice(0, 2) },
    { ...stroke, points: stroke.points.slice(1) }
  ]));
});

test("A one-pixel dot at the canvas edge stays inside the canvas", () => {
  const rectangles: number[][] = [];
  drawSolidStroke({
    fillStyle: "",
    fillRect(x, y, width, height) { rectangles.push([x, y, width, height]); }
  }, { id: "dot", color: "#ffffff", width: 1, points: [[DRAWING_COORDINATE_MAX, DRAWING_COORDINATE_MAX]] }, DRAWING_WIDTH, DRAWING_HEIGHT);
  assert.deepEqual(rectangles, [[DRAWING_WIDTH - 1, DRAWING_HEIGHT - 1, 1, 1]]);
});

test("Server raster exactly matches browser stroke and fill replay", () => {
  const tiles = new Map<number, Uint32Array>();
  const pixels = new Uint8ClampedArray(DRAWING_WIDTH * DRAWING_HEIGHT * 4);
  for (let i = 3; i < pixels.length; i += 4) pixels[i] = 255;
  const surface: Pick<CanvasRenderingContext2D, "fillStyle" | "fillRect"> = {
    fillStyle: "",
    fillRect(x, y, width, height) {
      const color = Number.parseInt(String(this.fillStyle).slice(1), 16);
      for (let row = y; row < y + height; row++) for (let col = x; col < x + width; col++) {
        if (row < 0 || row >= DRAWING_HEIGHT || col < 0 || col >= DRAWING_WIDTH) continue;
        const index = (row * DRAWING_WIDTH + col) * 4;
        pixels.set([color >> 16, (color >> 8) & 255, color & 255, 255], index);
      }
    }
  };
  const strokes = [
    { id: "a", color: "#ffffff", width: 10, points: [[0, 0], [1000, 600], [2000, 2000]] as [number, number][] },
    { id: "b", color: "#e53935", width: 2, points: [[2000, 0], [200, 1600]] as [number, number][] },
    { id: "c", color: "#1e88e5", width: 80, points: [[800, 800]] as [number, number][] },
    { id: "d", color: "#43a047", width: 10, points: [[0, 2000]] as [number, number][], tool: "fill" as const }
  ];
  for (const stroke of strokes) {
    const raster = new DrawingRaster(index => tiles.get(index));
    raster.apply(stroke);
    for (const change of raster.changes()) tiles.set(change.index, change.after);
    if (stroke.tool === "fill") floodFill(pixels, DRAWING_WIDTH, DRAWING_HEIGHT, 0, DRAWING_HEIGHT - 1, stroke.color);
    else drawSolidStroke(surface, stroke, DRAWING_WIDTH, DRAWING_HEIGHT);
  }
  for (let y = 0; y < DRAWING_HEIGHT; y++) for (let x = 0; x < DRAWING_WIDTH; x++) {
    const actual = tiles.get(Math.floor(y / TILE_SIZE) * TILE_COLUMNS + Math.floor(x / TILE_SIZE))?.[(y % TILE_SIZE) * TILE_SIZE + x % TILE_SIZE] ?? 0;
    const index = (y * DRAWING_WIDTH + x) * 4;
    const expected = (pixels[index] << 16) | (pixels[index + 1] << 8) | pixels[index + 2];
    assert.equal(actual, expected, `pixel ${x},${y}`);
  }
});
