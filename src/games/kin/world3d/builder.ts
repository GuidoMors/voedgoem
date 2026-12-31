import { BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, IcosahedronGeometry, Matrix4 } from "three";

// Collects many small coloured shapes into one geometry, so the whole board is drawn in a few calls.
// Units are board units (a tile is 22 from center to corner): x to the right, y up, z towards the viewer.

const plain = (geometry: BufferGeometry) => {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  return flat.getAttribute("position").array as Float32Array;
};
const shapes = new Map<string, Float32Array>();
const shape = (key: string, make: () => BufferGeometry) => {
  let found = shapes.get(key);
  if (!found) shapes.set(key, found = plain(make()));
  return found;
};

// Unit shapes standing on y = 0.
const BOX = () => shape("box", () => new BoxGeometry(1, 1, 1).translate(0, 0.5, 0));
const BALL = (detail: number) => shape(`ball${detail}`, () => new IcosahedronGeometry(1, detail));
const TUBE = (top: number, bottom: number, sides: number) => {
  // Only the ratio matters; sizes are applied as a scale.
  const ratio = Math.round((bottom ? top / bottom : 99) * 100) / 100;
  return shape(`tube${ratio}/${sides}`, () => new CylinderGeometry(bottom ? ratio : 1, bottom ? 1 : 0, 1, sides).translate(0, 0.5, 0));
};
const GABLE = () => shape("gable", () => {
  const [l, r, f, b] = [-0.5, 0.5, 0.5, -0.5];
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array([
    l, 0, f, r, 0, f, r, 1, 0, l, 0, f, r, 1, 0, l, 1, 0,
    r, 0, b, l, 0, b, l, 1, 0, r, 0, b, l, 1, 0, r, 1, 0,
    l, 0, b, l, 0, f, l, 1, 0, r, 0, f, r, 0, b, r, 1, 0
  ]), 3));
  return geometry;
});

// Kin colours may be written as "rgb(1 2 3)", which three.js does not read.
const parse = (value: string) => new Color(value.replace(/(\d) +(?=\d)/g, "$1, "));

const colors = new Map<string, [number, number, number]>();
const rgb = (value: string) => {
  let found = colors.get(value);
  if (!found) { const c = parse(value); colors.set(value, found = [c.r, c.g, c.b]); }
  return found;
};

export const shade = (value: string, by: number) => {
  const c = parse(value);
  return `#${(by >= 0 ? c.lerp(new Color("#ffffff"), by) : c.lerp(new Color("#000000"), -by)).getHexString()}`;
};

export type Random = () => number;

export type Point = [number, number];

export class Builder {
  // While this is on, nothing is added.
  private muted = false;
  private positions: number[] = [];
  private tints: number[] = [];
  private matrix = new Matrix4();
  private local = new Matrix4();
  private step = new Matrix4();
  // How far each corner of a flag moves in the wind, by the number of the corner; and where smoke comes out.
  private swaying = new Map<number, number>();
  readonly chimneys: [number, number, number][] = [];
  // What the shader has to know about the shapes that follow: their tile, and when and from which height they drop into place.
  mark = { tile: -1, start: 0, height: 0 };
  private marks: number[] = [];

  // Everything drawn inside `draw` is moved, turned (around y) and scaled first.
  at(x: number, y: number, z: number, turn: number, draw: () => void, size = 1) {
    const before = this.matrix.clone();
    this.matrix.multiply(this.step.makeTranslation(x, y, z)).multiply(this.step.makeRotationY(turn)).multiply(this.step.makeScale(size, size, size));
    draw();
    this.matrix.copy(before);
  }

  // Runs `draw` as usual, so its random numbers are used up, but leaves its shapes out when `hidden` is true.
  unless(hidden: boolean, draw: () => void) {
    const before = this.muted;
    this.muted = before || hidden;
    draw();
    this.muted = before;
  }

  private add(source: ArrayLike<number>, matrix: Matrix4, color: string) {
    if (this.muted) return;
    const m = matrix.elements;
    const [r, g, b] = rgb(color);
    for (let i = 0; i < source.length; i += 3) {
      const x = source[i], y = source[i + 1], z = source[i + 2];
      this.positions.push(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]);
      this.tints.push(r, g, b);
      this.marks.push(this.mark.tile, this.mark.start, this.mark.height);
    }
  }

  private place(source: Float32Array, x: number, y: number, z: number, w: number, h: number, d: number, color: string, turn = 0, tipX = 0, tipZ = 0) {
    this.local.copy(this.matrix).multiply(this.step.makeTranslation(x, y, z));
    if (turn) this.local.multiply(this.step.makeRotationY(turn));
    if (tipX) this.local.multiply(this.step.makeRotationX(tipX));
    if (tipZ) this.local.multiply(this.step.makeRotationZ(tipZ));
    this.local.multiply(this.step.makeScale(w, h, d));
    this.add(source, this.local, color);
  }

  box(x: number, y: number, z: number, w: number, h: number, d: number, color: string, turn = 0, tipX = 0, tipZ = 0) {
    this.place(BOX(), x, y, z, w, h, d, color, turn, tipX, tipZ);
  }

  // A box of cloth that is fixed on its left and waves on its right.
  cloth(x: number, y: number, z: number, w: number, h: number, d: number, color: string) {
    const first = this.positions.length / 3;
    this.box(x, y, z, w, h, d, color);
    const corners = BOX();
    for (let i = first; i < this.positions.length / 3; i++) this.swaying.set(i, corners[(i - first) * 3] > 0 ? 1 : 0.01);
  }

  chimney(x: number, y: number, z: number, h: number, color: string) {
    this.box(x, y, z, 0.7, h, 0.7, color);
    if (this.muted) return;
    const m = this.matrix.elements, top = y + h;
    this.chimneys.push([m[0] * x + m[4] * top + m[8] * z + m[12], m[1] * x + m[5] * top + m[9] * z + m[13], m[2] * x + m[6] * top + m[10] * z + m[14]]);
  }

  tube(x: number, y: number, z: number, bottom: number, top: number, h: number, sides: number, color: string, turn = 0, tipX = 0, tipZ = 0) {
    const r = bottom || top;
    this.place(TUBE(top, bottom, sides), x, y, z, r, h, r, color, turn, tipX, tipZ);
  }

  cone(x: number, y: number, z: number, r: number, h: number, sides: number, color: string, turn = 0) {
    this.tube(x, y, z, r, 0, h, sides, color, turn);
  }

  ball(x: number, y: number, z: number, r: number, color: string, flat = 1, detail = 1, turn = 0) {
    this.place(BALL(detail), x, y, z, r, r * flat, r, color, turn);
  }

  ellipsoid(x: number, y: number, z: number, w: number, h: number, d: number, color: string, turn = 0) {
    this.place(BALL(1), x, y, z, w, h, d, color, turn);
  }

  // A roof with its ridge along x.
  gable(x: number, y: number, z: number, w: number, h: number, d: number, color: string, turn = 0) {
    this.place(GABLE(), x, y, z, w, h, d, color, turn);
  }

  // A four-sided roof, w by d at the eaves.
  hip(x: number, y: number, z: number, w: number, h: number, d: number, color: string, top = 0) {
    this.at(x, y, z, 0, () => {
      const t = top;
      const a: number[][] = [[-w / 2, 0, d / 2], [w / 2, 0, d / 2], [w / 2, 0, -d / 2], [-w / 2, 0, -d / 2]];
      const b = a.map(([px, , pz]) => [px * t, h, pz * t]);
      const list: number[] = [];
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        list.push(...a[i], ...a[j], ...b[j], ...a[i], ...b[j], ...b[i]);
      }
      list.push(...b[0], ...b[1], ...b[2], ...b[0], ...b[2], ...b[3]);
      this.add(list, this.matrix, color);
    });
  }

  // Flat triangles given as x, y, z; counterclockwise seen from the outside.
  triangles(list: number[], color: string) { this.add(list, this.matrix, color); }

  // A slab whose outline is given clockwise on the board (as tile corners are), from y0 up to y1. `inset` narrows the top for a bevelled edge.
  slab(outline: Point[], y0: number, y1: number, top: string, side: string, inset = 1) {
    const cx = outline.reduce((sum, p) => sum + p[0], 0) / outline.length;
    const cz = outline.reduce((sum, p) => sum + p[1], 0) / outline.length;
    const upper = outline.map(([x, z]): Point => [cx + (x - cx) * inset, cz + (z - cz) * inset]);
    const walls: number[] = [];
    const lid: number[] = [];
    outline.forEach((a, i) => {
      const j = (i + 1) % outline.length;
      const b = outline[j];
      walls.push(b[0], y0, b[1], a[0], y0, a[1], upper[i][0], y1, upper[i][1], b[0], y0, b[1], upper[i][0], y1, upper[i][1], upper[j][0], y1, upper[j][1]);
      lid.push(cx, y1, cz, upper[j][0], y1, upper[j][1], upper[i][0], y1, upper[i][1]);
    });
    this.add(walls, this.matrix, side);
    this.add(lid, this.matrix, top);
  }

  // A flat strip along a line, with round ends.
  ribbon(path: Point[], width: number, y: number, color: string) {
    const list: number[] = [];
    path.forEach(([x, z], i) => {
      for (let s = 0; s < 8; s++) {
        const a = (s / 8) * Math.PI * 2, b = ((s + 1) / 8) * Math.PI * 2;
        list.push(x, y, z, x + Math.cos(b) * width / 2, y, z + Math.sin(b) * width / 2, x + Math.cos(a) * width / 2, y, z + Math.sin(a) * width / 2);
      }
      if (i === 0) return;
      const [px, pz] = path[i - 1];
      const length = Math.hypot(x - px, z - pz) || 1;
      const nx = (-(z - pz) / length) * width / 2, nz = ((x - px) / length) * width / 2;
      list.push(px - nx, y, pz - nz, px + nx, y, pz + nz, x + nx, y, z + nz, px - nx, y, pz - nz, x + nx, y, z + nz, x - nx, y, z - nz);
    });
    this.add(list, this.matrix, color);
  }

  build() {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(new Float32Array(this.positions), 3));
    geometry.setAttribute("color", new BufferAttribute(new Float32Array(this.tints), 3));
    const sway = new Float32Array(this.positions.length / 3);
    for (const [corner, weight] of this.swaying) sway[corner] = weight;
    geometry.setAttribute("sway", new BufferAttribute(sway, 1));
    geometry.setAttribute("mark", new BufferAttribute(new Float32Array(this.marks), 3));
    geometry.computeVertexNormals();
    return geometry;
  }
}
