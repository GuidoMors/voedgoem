import { BufferAttribute, BufferGeometry, CanvasTexture, Color, Group, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, type Material } from "three";
import { BANNER, TILT } from "../geometry";
import { Builder, shade } from "./builder";
import { drawArmy, type ArmySpec } from "./buildings";
import type { Place } from "./moves";
import { hanging, type Uniforms } from "./shader";

const GOLD = "#e8c85a";
const FOOT = BANNER.foot / TILT;
const ACROSS = 12, DOWN = 12;

export const standing = (army: Pick<ArmySpec, "x" | "z" | "offset">): Place => [army.x + army.offset, 0, army.z];
export const phaseOf = (id: string) => [...id].reduce((sum, letter) => sum + letter.charCodeAt(0) * 1.9, 0) % 6.3;

const withPhase = (geometry: BufferGeometry, phase: number) =>
  geometry.setAttribute("phase", new BufferAttribute(new Float32Array(geometry.getAttribute("position").count).fill(phase), 1));

// A swallow-tailed cloth on a slightly larger golden one, in small squares so that it can bend.
function sheet(color: string, phase: number) {
  const { half, tails, bottom, top } = BANNER, places: number[] = [], tints: number[] = [];
  for (const [w, low, notch, high, z, tint] of [[half, tails, bottom, top, 0.6, GOLD], [half - 0.6, tails + 1.5, bottom + 0.7, top - 0.5, 0.95, color]] as const) {
    const c = new Color(tint);
    const spot = (i: number, j: number) => {
      const u = (i / ACROSS) * 2 - 1, end = notch + (low - notch) * Math.abs(u);
      return [u * w, high + (end - high) * (j / DOWN), z];
    };
    for (let i = 0; i < ACROSS; i++) for (let j = 0; j < DOWN; j++) for (const [x, y] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) {
      places.push(...spot(i + x, j + y));
      tints.push(c.r, c.g, c.b);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(places), 3));
  geometry.setAttribute("color", new BufferAttribute(new Float32Array(tints), 3));
  geometry.computeVertexNormals();
  return withPhase(geometry, phase);
}

// One army: pole, waving cloth and number. `at` is where it belongs or how far its march is; `shift`, `tip`, `squash` and `size` are added by animations.
export class Banner {
  readonly group = new Group();
  private inner = new Group();
  private body: Mesh;
  private cloth: Mesh;
  private number: Mesh<PlaneGeometry, MeshBasicMaterial>;
  private canvas = document.createElement("canvas");
  private texture = new CanvasTexture(this.canvas);
  private look = "";
  private written = "";
  private strength = 0;
  private ink = "";
  at: Place;
  shift: Place = [0, 0, 0];
  tip = 0;
  squash = 1;
  size = 1;

  constructor(public army: ArmySpec, solid: Material, cloth: Material, shared: Uniforms) {
    this.at = standing(army);
    this.body = new Mesh(new BufferGeometry(), solid);
    this.body.castShadow = this.body.receiveShadow = true;
    // The cloth casts a shadow but takes none, or its own shadow would flicker over it.
    this.cloth = new Mesh(new BufferGeometry(), cloth);
    this.cloth.castShadow = true;
    this.canvas.width = this.canvas.height = 256;
    this.texture.colorSpace = SRGBColorSpace;
    this.texture.anisotropy = 4;
    const plane = new PlaneGeometry(9, 14, 10, 14).translate(0, (BANNER.bottom + BANNER.top) / 2 + 0.4, 1.25);
    withPhase(plane, phaseOf(army.id));
    this.number = new Mesh(plane, hanging(new MeshBasicMaterial({ map: this.texture, transparent: true, depthWrite: false }), shared));
    this.inner.add(this.body, this.cloth, this.number);
    this.group.add(this.inner);
    for (const mesh of [this.body, this.cloth, this.number]) mesh.frustumCulled = false;
    this.wear(army);
  }

  // Takes on the colours, the boat and the number of `army`. The number can wait for its own moment.
  wear(army: ArmySpec, withNumber = true) {
    const look = JSON.stringify([army.color, army.tired, army.afloat]);
    if (look !== this.look) {
      this.look = look;
      const b = new Builder();
      drawArmy({ b, glow: b }, { x: 0, z: -FOOT, offset: 0, color: army.color, afloat: army.afloat });
      this.body.geometry.dispose();
      this.body.geometry = b.build();
      this.cloth.geometry.dispose();
      this.cloth.geometry = sheet(army.tired ? shade(army.color, -0.35) : shade(army.color, 0), phaseOf(army.id));
    }
    this.ink = army.ink;
    if (withNumber) this.strength = army.strength;
    this.write();
  }

  setStrength(value: number) { this.strength = value; this.write(); }
  get shown() { return this.strength; }

  // Draws the number again when it changed, or when `again` says that its font has arrived.
  write(again = false) {
    const text = `${this.strength}`, key = text + this.ink;
    if (key === this.written && !again) return;
    this.written = key;
    const c = this.canvas.getContext("2d")!;
    c.clearRect(0, 0, 256, 256);
    c.font = `700 ${text.length > 1 ? 176 : 208}px 'Fira Sans', sans-serif`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = this.ink;
    c.fillText(text, 128, 144);
    this.texture.needsUpdate = true;
  }

  // Puts everything back as it is without animations.
  settle() {
    this.shift = [0, 0, 0];
    this.tip = 0;
    this.squash = this.size = 1;
    this.group.visible = true;
  }

  place() {
    this.group.position.set(this.at[0] + this.shift[0], this.at[1] + this.shift[1], this.at[2] + FOOT + this.shift[2]);
    this.inner.rotation.z = this.tip;
    this.inner.scale.set(this.size, this.size * this.squash, this.size);
  }

  dispose() {
    this.group.removeFromParent();
    for (const mesh of [this.body, this.cloth, this.number]) mesh.geometry.dispose();
    this.number.material.dispose();
    this.texture.dispose();
  }
}
