import { BoxGeometry, Color, IcosahedronGeometry, InstancedMesh, Matrix4, MeshBasicMaterial, MeshLambertMaterial, Quaternion, Vector3 } from "three";

export interface BurstLook { n: number; colors: string[]; out: number; up: number; fall: number; r: number; box?: boolean; shine?: boolean; ring?: number }
const SAND = ["#e9d9b4", "#d8c69c", "#f6ecd0"];
export const DUST: BurstLook = { n: 18, colors: SAND, out: 14, up: 7, fall: 8, r: 2.4, ring: 12 };
export const SPARKS: BurstLook = { n: 16, colors: ["#fff3b0", "#f2c94c", "#ffffff"], out: 20, up: 13, fall: 22, r: 1.3, shine: true };

// Small pieces that fly out and fall; `draw(t)` with t from 0 to 1.
export class Burst {
  readonly mesh: InstancedMesh;
  private bits: { angle: number; far: number; up: number; size: number; turn: number }[];

  constructor(private x: number, private y: number, private z: number, private look: BurstLook) {
    const { n, colors, out, up, r, box, shine } = look;
    this.mesh = new InstancedMesh(box ? new BoxGeometry(1.5, 1, 1.2) : new IcosahedronGeometry(1, 0), shine ? new MeshBasicMaterial() : new MeshLambertMaterial({ flatShading: true }), n);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = !shine;
    this.bits = Array.from({ length: n }, (_, i) => {
      this.mesh.setColorAt(i, new Color(colors[i % colors.length]));
      return { angle: (i / n) * Math.PI * 2 + Math.random() * 0.5, far: out * (0.55 + Math.random() * 0.45), up: up * (0.4 + Math.random() * 0.8), size: r * (0.6 + Math.random() * 0.8), turn: Math.random() * 8 };
    });
    this.draw(0);
  }

  draw(t: number) {
    const matrix = new Matrix4(), spin = new Quaternion(), axis = new Vector3(), place = new Vector3(), size = new Vector3();
    const go = 1 - (1 - t) ** 2, ring = this.look.ring ?? 0;
    this.bits.forEach((bit, i) => {
      const far = ring + bit.far * go;
      place.set(this.x + Math.cos(bit.angle) * far, Math.max(0.3, this.y + bit.up * go * 1.6 - this.look.fall * t * t), this.z + Math.sin(bit.angle) * far);
      spin.setFromAxisAngle(axis.set(1, bit.turn, 0.5).normalize(), t * bit.turn);
      size.setScalar(bit.size * Math.max(0.001, Math.min(1, t * 12) * (1 - t ** 3)));
      this.mesh.setMatrixAt(i, matrix.compose(place, spin, size));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    (this.mesh.material as MeshBasicMaterial).dispose();
    this.mesh.dispose();
  }
}
