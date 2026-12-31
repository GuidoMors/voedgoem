import { BoxGeometry, BufferAttribute, BufferGeometry, DoubleSide, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, Quaternion, Vector3, type Vector4 } from "three";
import type { BoardSpec } from "./describe";
import type { Place } from "./moves";
import { PUFF_HEIGHT } from "./shader";

// Quiet life in the background: smoke from the chimneys, glittering water, clouds and birds. The wind is in shader.ts.
const SMOKE = 30, SPARKS = 70, CLOUD_HEIGHT = 62;
// The balls of one cloud: place and size.
const PUFFS = [[-11, 0, 6], [-3, -2, 9], [7, 0, 7.5], [14, 1, 4.5]];
const still = new Quaternion();

const many = (geometry: BufferGeometry, color: string, opacity: number, count: number) => {
  const mesh = new InstancedMesh(geometry, new MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }), count);
  mesh.frustumCulled = false;
  return mesh;
};

export class Life {
  readonly group = new Group();
  private smoke = many(new IcosahedronGeometry(1, 1), "#fffaf0", 0.42, SMOKE);
  private glint = many(new BoxGeometry(4.4, 0.1, 0.6), "#e9fffb", 0.75, SPARKS);
  private clouds: { from: number; by: number; group: Group }[];
  private birds: { group: Group; spot: [number, number] }[];
  private sparks: [number, number, number][] = [];
  private pipes: Place[] = [];
  private wide = 1;
  private deep = 1;

  constructor() {
    // The shadow of the clouds is in shader.ts.
    this.clouds = [[0, 30, 1], [270, 150, 1.25], [520, 90, 0.85]].map(([from, z, by]) => {
      const group = new Group(), fluff = new MeshLambertMaterial({ color: "#ffffff", transparent: true, opacity: 0.8, emissive: "#8f9aa5", emissiveIntensity: 0.35 });
      for (const [x, dz, r] of PUFFS) {
        const puff = new Mesh(new IcosahedronGeometry(r * by, 1), fluff);
        puff.scale.y = PUFF_HEIGHT;
        puff.position.set(x * by, 0, dz * by);
        group.add(puff);
      }
      group.position.set(0, CLOUD_HEIGHT, z);
      return { from, by, group };
    });
    this.birds = ([[0, 0], [-8, -7], [-8, 7], [-16, -14], [-16, 14]] as [number, number][]).map(spot => {
      const group = new Group(), feathers = new MeshBasicMaterial({ color: "#fffaf0", side: DoubleSide });
      for (const side of [-1, 1]) {
        const wing = new BufferGeometry();
        wing.setAttribute("position", new BufferAttribute(new Float32Array([0, 0, -1.4, 0, 0, 1.4, side * 5, 0, 1.2]), 3));
        group.add(new Mesh(wing, feathers));
      }
      return { group, spot };
    });
    this.group.add(this.smoke, this.glint, ...this.clouds.map(cloud => cloud.group), ...this.birds.map(bird => bird.group));
    this.group.traverse(part => { part.frustumCulled = false; });
  }

  aim(spec: BoardSpec) {
    const sea = spec.tiles.filter(tile => tile.terrain === "ocean");
    this.sparks = sea.length ? Array.from({ length: SPARKS }, (_, i) => {
      const tile = sea[(i * 7) % sea.length];
      return [tile.x + Math.sin(i * 9.1) * 14, tile.z + Math.cos(i * 5.3) * 13, i * 1.7];
    }) : [];
    this.wide = Math.max(...spec.tiles.map(tile => tile.x));
    this.deep = Math.max(...spec.tiles.map(tile => tile.z));
    const sky = spec.tiles.length > 2;
    for (const { group } of [...this.clouds, ...this.birds]) group.visible = sky;
  }

  // Where smoke comes out.
  chimneys(list: Place[]) { this.pipes = list; }

  draw(now: number) {
    const matrix = new Matrix4(), at = new Vector3(), size = new Vector3();
    for (let i = 0; i < SMOKE; i++) {
      const age = (now * 0.32 + i * 0.618) % 1, pipe = this.pipes[i % Math.max(1, this.pipes.length)];
      const r = pipe ? Math.sin(Math.PI * Math.min(1, age * 1.05)) * 1.7 + 0.01 : 0.001;
      at.set((pipe?.[0] ?? 0) + age * age * 7, (pipe?.[1] ?? 0) + age * 15, pipe?.[2] ?? 0);
      this.smoke.setMatrixAt(i, matrix.compose(at, still, size.setScalar(r)));
    }
    this.smoke.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < SPARKS; i++) {
      const [x, z, phase] = this.sparks[i] ?? [0, 0, 0];
      const on = this.sparks[i] ? Math.max(0.001, Math.sin(now * 1.5 + phase)) ** 3 : 0;
      this.glint.setMatrixAt(i, matrix.compose(at.set(x + Math.sin(now * 0.4 + phase) * 2, -2, z), still, size.set(on, 1, on)));
    }
    this.glint.instanceMatrix.needsUpdate = true;
    const round = this.wide + 160;
    for (const { from, group } of this.clouds) group.position.x = ((from + now * 5) % round) - 80;
    // One flight over the board, and then a while without birds.
    const way = ((now * 34 + 260) % (this.wide * 2.4)) - 120;
    this.birds.forEach(({ group, spot }, i) => {
      group.position.set(way + spot[0], 75, this.deep * 0.7 - way * 0.28 + spot[1]);
      group.rotation.y = 0.28;
      const flap = Math.sin(now * 9 + i) * 0.6;
      group.children[0].rotation.z = -flap;
      group.children[1].rotation.z = flap;
    });
  }

  // Tells the board where the balls of the clouds are, for their shadow.
  shade(puffs: Vector4[]) {
    this.clouds.forEach(({ by, group }, i) => PUFFS.forEach(([x, z, r], j) =>
      puffs[i * PUFFS.length + j].set(group.position.x + x * by, group.position.y, group.position.z + z * by, group.visible && this.group.visible ? r * by : 0)));
  }

  dispose() {
    this.group.traverse(part => {
      if (!(part instanceof Mesh)) return;
      part.geometry.dispose();
      (part.material as MeshBasicMaterial).dispose();
    });
  }
}
