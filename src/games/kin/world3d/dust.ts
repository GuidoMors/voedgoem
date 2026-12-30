import { Color, IcosahedronGeometry, InstancedMesh, Matrix4, MeshLambertMaterial, Quaternion, Vector3 } from "three";

const COLORS = ["#e9d9b4", "#d8c69c", "#f6ecd0"].map(color => new Color(color));

// A ring of dust that blows outwards from a place on the board.
export class Dust {
  readonly mesh: InstancedMesh<IcosahedronGeometry, MeshLambertMaterial>;
  private bits: { angle: number; far: number; up: number; size: number }[];

  constructor(private x: number, private z: number, private ring: number, private out: number, count: number, size: number) {
    this.mesh = new InstancedMesh(new IcosahedronGeometry(1, 0), new MeshLambertMaterial({ flatShading: true }), count);
    this.mesh.frustumCulled = false;
    this.bits = Array.from({ length: count }, (_, i) => {
      this.mesh.setColorAt(i, COLORS[i % COLORS.length]);
      return { angle: ((i + Math.random() * 0.5) / count) * Math.PI * 2, far: 0.55 + Math.random() * 0.45, up: 2 + Math.random() * 6, size: size * (0.6 + Math.random() * 0.8) };
    });
    this.draw(0);
  }

  draw(t: number) {
    const matrix = new Matrix4(), still = new Quaternion(), place = new Vector3(), size = new Vector3();
    const go = 1 - (1 - t) ** 2;
    this.bits.forEach((bit, i) => {
      const r = this.ring + this.out * bit.far * go;
      place.set(this.x + Math.cos(bit.angle) * r, Math.max(0.3, 1 + bit.up * go * 1.6 - 8 * t * t), this.z + Math.sin(bit.angle) * r);
      size.setScalar(Math.max(0.001, bit.size * Math.min(1, t * 12) * (1 - t ** 3)));
      this.mesh.setMatrixAt(i, matrix.compose(place, still, size));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.dispose();
  }
}
