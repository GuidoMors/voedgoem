import { AmbientLight, BufferGeometry, DirectionalLight, DoubleSide, HemisphereLight, Mesh, MeshBasicMaterial, MeshLambertMaterial, OrthographicCamera, PCFShadowMap, Scene, WebGLRenderer } from "three";
import { TILT } from "../geometry";
import { Builder } from "./builder";
import { drawArmy, drawBlock, drawBuilding } from "./buildings";
import type { BoardSpec } from "./describe";
import { drawRiver, drawTile } from "./tiles";

// The part of the clickable SVG layer that the canvas shows, in its own units, and the size of the canvas in pixels.
export interface BoardView { left: number; top: number; right: number; bottom: number; width: number; height: number }

const DISTANCE = 1500;

// Draws one board. Nothing moves by itself, so a frame is drawn only when the board or the view changes.
export class BoardScene {
  readonly canvas = document.createElement("canvas");
  lost = false;
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new OrthographicCamera(-1, 1, 1, -1, 1, DISTANCE * 2);
  private sun = new DirectionalLight("#fff1d6", 2.3);
  private solid = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
  private shining = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide });
  private land = new Mesh(new BufferGeometry(), this.solid);
  private town = new Mesh(new BufferGeometry(), this.solid);
  // Armies move often, so they are apart from the buildings.
  private troops = new Mesh(new BufferGeometry(), this.solid);
  private lights = new Mesh(new BufferGeometry(), this.shining);
  private landKey = "";
  private townKey = "";
  private troopsKey = "";
  private viewKey = "";

  constructor() {
    this.renderer = new WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.canvas.addEventListener("webglcontextlost", () => { this.lost = true; });
    // Looking down at the angle at which depth shrinks by TILT.
    this.camera.position.set(0, TILT * DISTANCE, Math.sqrt(1 - TILT * TILT) * DISTANCE);
    this.camera.lookAt(0, 0, 0);
    for (const mesh of [this.land, this.town, this.troops]) { mesh.castShadow = true; mesh.receiveShadow = true; }
    for (const mesh of [this.land, this.town, this.troops, this.lights]) mesh.frustumCulled = false;
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(4096, 4096);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.3;
    this.scene.add(new AmbientLight("#ffffff", 0.45), new HemisphereLight("#e4f1ff", "#b9a488", 1.25), this.sun, this.sun.target, this.land, this.town, this.troops, this.lights);
  }

  update(spec: BoardSpec) {
    const landKey = JSON.stringify([spec.tiles, spec.rivers]);
    const townKey = JSON.stringify([spec.buildings, spec.blocks]);
    if (landKey !== this.landKey) {
      this.landKey = landKey;
      const b = new Builder();
      for (const tile of spec.tiles) drawTile(b, tile);
      for (const { from, to, seed } of spec.rivers) drawRiver(b, from, to, seed);
      this.swap(this.land, b);
      this.aimSun(spec);
    }
    if (townKey !== this.townKey) {
      this.townKey = townKey;
      const pen = { b: new Builder(), glow: new Builder() };
      for (const building of spec.buildings) drawBuilding(pen, building);
      for (const { kind, x, z } of spec.blocks) drawBlock(pen, kind, x, z);
      this.swap(this.town, pen.b);
      this.swap(this.lights, pen.glow);
    }
    const troopsKey = JSON.stringify(spec.armies);
    if (troopsKey !== this.troopsKey) {
      this.troopsKey = troopsKey;
      const pen = { b: new Builder(), glow: new Builder() };
      for (const army of spec.armies) drawArmy(pen, army);
      this.swap(this.troops, pen.b);
    }
  }

  private swap(mesh: Mesh, builder: Builder) {
    mesh.geometry.dispose();
    mesh.geometry = builder.build();
    this.renderer.shadowMap.needsUpdate = true;
    this.viewKey = "";
  }

  private aimSun(spec: BoardSpec) {
    const xs = spec.tiles.map(tile => tile.x), zs = spec.tiles.map(tile => tile.z);
    const x = (Math.min(...xs) + Math.max(...xs)) / 2, z = (Math.min(...zs) + Math.max(...zs)) / 2;
    const reach = Math.hypot(Math.max(...xs) - x, Math.max(...zs) - z) + 30;
    this.sun.target.position.set(x, 0, z);
    this.sun.position.set(x - reach * 0.95, reach * 1.5, z + reach * 0.5);
    const shadow = this.sun.shadow.camera;
    shadow.left = shadow.bottom = -reach;
    shadow.right = shadow.top = reach;
    shadow.near = 1;
    shadow.far = reach * 4;
    shadow.updateProjectionMatrix();
  }

  render(view: BoardView) {
    const key = [view.left, view.top, view.right, view.bottom, view.width, view.height].map(value => value.toFixed(2)).join();
    if (key === this.viewKey || this.lost) return;
    this.viewKey = key;
    if (this.canvas.width !== view.width || this.canvas.height !== view.height) this.renderer.setSize(view.width, view.height, false);
    this.camera.left = view.left;
    this.camera.right = view.right;
    this.camera.top = -view.top;
    this.camera.bottom = -view.bottom;
    this.camera.updateProjectionMatrix();
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    for (const mesh of [this.land, this.town, this.troops, this.lights]) mesh.geometry.dispose();
    this.solid.dispose();
    this.shining.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}

// A scene outlives its component for a moment, so switching between the game's boards does not rebuild it.
const KEEP_MS = 60_000;
const kept = new Map<string, { scene: BoardScene; timer?: ReturnType<typeof setTimeout> }>();

export function takeScene(id: string): BoardScene {
  const found = kept.get(id);
  if (found) {
    clearTimeout(found.timer);
    if (!found.scene.lost) return found.scene;
    found.scene.dispose();
  }
  const scene = new BoardScene();
  kept.set(id, { scene });
  return scene;
}

export function leaveScene(id: string, scene: BoardScene) {
  const entry = kept.get(id);
  if (entry?.scene !== scene) return;
  clearTimeout(entry.timer);
  entry.timer = setTimeout(() => { kept.delete(id); scene.dispose(); }, KEEP_MS);
}
