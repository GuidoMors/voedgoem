import { AmbientLight, Color, DirectionalLight, HemisphereLight, type Scene } from "three";
import type { Mood } from "./cue";
import type { BoardSpec } from "./describe";

// Light of the day: one for each phase, and moods for special moments. The colour of the sea around the board is in styles.css.
interface Light { sun: string; power: number; sky: string; earth: string; fill: number; angle: number }
export const LIGHT = {
  dawn: { sun: "#ffb08a", power: 1.9, sky: "#d9c9ff", earth: "#c08a8a", fill: 1.05, angle: -1.25 },
  day: { sun: "#fff1d6", power: 2.3, sky: "#e4f1ff", earth: "#b9a488", fill: 1.25, angle: -0.95 },
  noon: { sun: "#fff6cf", power: 2.75, sky: "#f3f7ff", earth: "#cdb98c", fill: 1.35, angle: 0.1 },
  dusk: { sun: "#ff8f52", power: 2.1, sky: "#c9a9d8", earth: "#a36a5c", fill: 0.9, angle: 1.2 },
  storm: { sun: "#8fa0c8", power: 0.8, sky: "#9fb0d0", earth: "#55606e", fill: 0.7, angle: -0.95 },
  night: { sun: "#9fb0ff", power: 0.75, sky: "#8c9be0", earth: "#39406a", fill: 0.8, angle: -0.6 }
} satisfies Record<Mood, Light>;

const mixed = (a: string, b: string, t: number) => `#${new Color(a).lerp(new Color(b), t).getHexString()}`;
export function between(a: Light, b: Light, t: number): Light {
  const number = (key: "power" | "fill" | "angle") => a[key] + (b[key] - a[key]) * t;
  return { sun: mixed(a.sun, b.sun, t), sky: mixed(a.sky, b.sky, t), earth: mixed(a.earth, b.earth, t), power: number("power"), fill: number("fill"), angle: number("angle") };
}

export class Lights {
  readonly sun = new DirectionalLight();
  private sky = new HemisphereLight();
  private soft = new AmbientLight("#ffffff");
  private middle: [number, number] = [0, 0];
  private reach = 1;
  now: Light = LIGHT.day;

  constructor(scene: Scene) {
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(4096, 4096);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.3;
    scene.add(this.soft, this.sky, this.sun, this.sun.target);
    this.set(this.now);
  }

  set(light: Light) {
    this.now = light;
    this.sun.color.set(light.sun);
    this.sun.intensity = light.power;
    this.sky.color.set(light.sky);
    this.sky.groundColor.set(light.earth);
    this.sky.intensity = light.fill;
    this.soft.intensity = 0.36 * light.fill;
    const [x, z] = this.middle;
    this.sun.position.set(x + light.angle * this.reach, this.reach * 1.5, z + this.reach * 0.5);
  }

  // Extra light for the moment that lightning strikes.
  glare(by: number) { this.soft.intensity = 0.36 * this.now.fill + by; }

  aim(spec: BoardSpec) {
    const xs = spec.tiles.map(tile => tile.x), zs = spec.tiles.map(tile => tile.z);
    const x = (Math.min(...xs) + Math.max(...xs)) / 2, z = (Math.min(...zs) + Math.max(...zs)) / 2;
    const reach = Math.hypot(Math.max(...xs) - x, Math.max(...zs) - z) + 30;
    this.middle = [x, z];
    this.reach = reach;
    this.sun.target.position.set(x, 0, z);
    const shadow = this.sun.shadow.camera;
    shadow.left = shadow.bottom = -reach;
    shadow.right = shadow.top = reach;
    shadow.near = 1;
    shadow.far = reach * 4;
    shadow.updateProjectionMatrix();
    this.set(this.now);
  }
}
