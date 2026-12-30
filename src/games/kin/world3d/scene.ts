import { AmbientLight, BufferGeometry, DirectionalLight, DoubleSide, Group, HemisphereLight, Mesh, MeshBasicMaterial, MeshLambertMaterial, OrthographicCamera, PCFShadowMap, Scene, WebGLRenderer } from "three";
import { BANNER, TILT } from "../geometry";
import { motionRate, track } from "../motion";
import { Builder } from "./builder";
import { drawArmy, drawBlock, drawBuilding, type ArmySpec, type BuildingSpec, type Pen } from "./buildings";
import type { BoardSpec } from "./describe";
import { Dust } from "./dust";
import { boardChanges, marchAt, RISE_MS, riseAt, rollAt, shiftOf, WAY_MS, type March, type Place, type Way } from "./moves";
import { drawRiver, drawTile } from "./tiles";

// The part of the clickable SVG layer that the canvas shows, in its own units, and the size of the canvas in pixels.
export interface BoardView { left: number; top: number; right: number; bottom: number; width: number; height: number }

const DISTANCE = 1500;

const pen = (): Pen => ({ b: new Builder(), glow: new Builder() });
const standing = (army: ArmySpec): Place => [army.x + army.offset, 0, army.z];
// The part of an animation after which a banner has landed, and what is left of it to spring back.
const LAND_MS = 130;
// A computer that needs longer than this for a frame while something moves gets no moving shadows.
const SLOW_FRAME = 34;

// An army on its way: it has a mesh of its own until it has arrived.
interface Walker { army: ArmySpec; mesh: Mesh; from: Place; at: Place; way: Way; began: number; ms: number; look: string; next?: string }
// A new building. It keeps its own mesh until the buildings are drawn again for another reason.
interface Riser { building: BuildingSpec; group: Group; began: number; done: boolean }

// Draws one board. Nothing moves by itself: a frame is drawn only when the board or the view changes, or while a change is being shown.
// The board always is what the last `update` said; armies and buildings that changed only take a moment to get there.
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
  private spec: BoardSpec | null = null;
  private walkers = new Map<string, Walker>();
  private risers = new Map<string, Riser>();
  private clouds: { dust: Dust; began: number; ms: number }[] = [];
  private release: (() => void) | null = null;
  private lastFrame = 0;
  private slowFrames = 0;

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
    const { marches, risen } = motionRate() ? boardChanges(this.spec, spec) : { marches: [], risen: [] };
    this.spec = spec;
    this.start(spec, marches, risen);
    const landKey = JSON.stringify([spec.tiles, spec.rivers]);
    // A riser that is done joins the other buildings as soon as they are drawn again.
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
      for (const [id, riser] of this.risers) if (riser.done) this.dropRiser(id);
      const town = pen();
      for (const building of spec.buildings) if (!this.risers.has(building.id)) drawBuilding(town, building);
      for (const block of spec.blocks) drawBlock(town, block);
      this.swap(this.town, town.b);
      this.swap(this.lights, town.glow);
    }
    this.drawTroops();
  }

  // The armies that stand still.
  private drawTroops() {
    const armies = (this.spec?.armies ?? []).filter(army => !this.walkers.has(army.id));
    const troopsKey = JSON.stringify(armies);
    if (troopsKey !== this.troopsKey) {
      this.troopsKey = troopsKey;
      const troops = pen();
      for (const army of armies) drawArmy(troops, army);
      this.swap(this.troops, troops.b);
    }
  }

  private start(spec: BoardSpec, marches: March[], risen: BuildingSpec[]) {
    const now = performance.now();
    const armies = new Map(spec.armies.map(army => [army.id, army])), buildings = new Map(spec.buildings.map(building => [building.id, building]));
    // What is gone, or stands somewhere else without a move that can be shown, does not go on moving.
    for (const [id, walker] of this.walkers) {
      const army = armies.get(id);
      if (!army || (!marches.some(march => march.army.id === id) && String(standing(army)) !== String(standing(walker.army)))) this.dropWalker(id);
    }
    for (const [id, riser] of this.risers) if (JSON.stringify(buildings.get(id)) !== JSON.stringify(riser.building)) this.dropRiser(id);

    for (const { army, from, way } of marches) {
      const before = this.walkers.get(army.id);
      const look = (of: ArmySpec) => JSON.stringify([of.color, of.tired, of.afloat]);
      const mesh = before?.mesh ?? this.add(new Mesh(new BufferGeometry(), this.solid));
      const walker: Walker = { army, mesh, from: before?.at ?? standing(from), at: before?.at ?? standing(from), way, began: now, ms: WAY_MS[way] + (way === "hop" ? LAND_MS : 0), look: before?.look ?? "" };
      // An army that goes on board changes halfway through its hop.
      if (walker.look !== look(from)) this.dress(walker, look(from));
      if (look(army) !== look(from)) walker.next = look(army);
      this.walkers.set(army.id, walker);
    }
    for (const building of risen) {
      const shape = pen(), { x, z, to } = building;
      drawBuilding(shape, { ...building, x: 0, z: 0, to: to && [to[0] - x, to[1] - z] });
      const group = new Group();
      const walls = this.add(new Mesh(shape.b.build(), this.solid), group);
      this.add(new Mesh(shape.glow.build(), this.shining), group).castShadow = false;
      walls.receiveShadow = true;
      group.position.set(x, 0, z);
      this.scene.add(group);
      this.risers.set(building.id, { building, group, began: now, done: false });
      if (building.kind === "tile" || building.kind === "center") this.blow(x, z, 12, 14, 18, 2.4, now, 800);
      else if (building.kind === "slice") {
        const angle = -Math.PI / 3 + building.side * (Math.PI / 3);
        this.blow(x + Math.cos(angle) * 13, z + Math.sin(angle) * 13, 3, 8, 10, 1.7, now, 600);
      }
    }
    if ((marches.length || risen.length) && !this.release) {
      this.lastFrame = 0;
      this.release = track(() => this.finish());
    }
    this.pose(now);
  }

  private add<T extends Mesh>(mesh: T, to: Scene | Group = this.scene): T {
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    to.add(mesh);
    return mesh;
  }

  private dress(walker: Walker, look: string) {
    const [color, tired, afloat] = JSON.parse(look) as [string, boolean, boolean];
    const shape = pen();
    drawArmy(shape, { x: 0, z: 0, offset: 0, color, tired, afloat });
    walker.mesh.geometry.dispose();
    walker.mesh.geometry = shape.b.build();
    walker.look = look;
  }

  private blow(x: number, z: number, ring: number, out: number, count: number, size: number, began: number, ms: number) {
    const dust = new Dust(x, z, ring, out, count, size);
    this.scene.add(dust.mesh);
    this.clouds.push({ dust, began, ms });
  }

  private dropWalker(id: string) {
    const walker = this.walkers.get(id);
    if (!walker) return;
    this.scene.remove(walker.mesh);
    walker.mesh.geometry.dispose();
    this.walkers.delete(id);
  }

  private dropRiser(id: string) {
    const riser = this.risers.get(id);
    if (!riser) return;
    this.scene.remove(riser.group);
    for (const part of riser.group.children) (part as Mesh).geometry.dispose();
    this.risers.delete(id);
  }

  // Puts everything that moves in its place for this moment.
  private pose(now: number) {
    const rate = motionRate() || Infinity;
    for (const [id, walker] of [...this.walkers]) {
      const age = (now - walker.began) * rate, there = WAY_MS[walker.way], hop = walker.way === "hop";
      const t = Math.min(1, age / there);
      if (walker.next && t >= 0.5) { this.dress(walker, walker.next); walker.next = undefined; }
      const landed = walker.at[1] > 0 && t === 1;
      walker.at = marchAt(walker.from, standing(walker.army), walker.way, t);
      if (landed && !walker.army.afloat && age < walker.ms) this.blow(walker.at[0], walker.at[2] + BANNER.foot / TILT, 2, 8, 8, 1.4, now, 360);
      walker.mesh.position.set(...walker.at);
      walker.mesh.rotation.z = rollAt(walker.way, t);
      walker.mesh.scale.y = !hop ? 1 : t < 1 ? 1 + Math.sin(t * Math.PI) * 0.1 : 1 - Math.sin(Math.min(1, (age - there) / LAND_MS) * Math.PI) * 0.12;
      if (age >= walker.ms) this.dropWalker(id);
    }
    for (const riser of this.risers.values()) {
      if (riser.done) continue;
      const t = Math.min(1, (now - riser.began) * rate / RISE_MS), size = riseAt(t);
      if (riser.building.kind === "cross") riser.group.scale.setScalar(size);
      else riser.group.scale.set(0.85 + 0.15 * t, size, 0.85 + 0.15 * t);
      riser.done = t === 1;
    }
    this.clouds = this.clouds.filter(({ dust, began, ms }) => {
      const t = Math.min(1, (now - began) * rate / ms);
      dust.draw(t);
      if (t < 1) return true;
      this.scene.remove(dust.mesh);
      dust.dispose();
      return false;
    });
  }

  private get busy() { return this.walkers.size > 0 || this.clouds.length > 0 || [...this.risers.values()].some(riser => !riser.done); }

  // The next moment of what moves. True when there is something new to draw.
  private step(): boolean {
    if (!this.release) return false;
    const now = performance.now();
    if (this.lastFrame && now - this.lastFrame > SLOW_FRAME) this.slowFrames++;
    this.lastFrame = now;
    this.pose(now);
    if (this.slowFrames < 6) this.renderer.shadowMap.needsUpdate = true;
    if (!this.busy) {
      this.release();
      this.release = null;
      this.renderer.shadowMap.needsUpdate = true;
    }
    this.drawTroops();
    return true;
  }

  // Everything arrives at once.
  finish() {
    if (!this.release) return;
    this.pose(Infinity);
    this.release();
    this.release = null;
    this.drawTroops();
    this.renderer.shadowMap.needsUpdate = true;
    this.viewKey = "";
  }

  // How far the numbers of the armies on their way have to move along, in units of the SVG layer.
  shifts(): Map<string, [number, number]> {
    return new Map([...this.walkers.values()].map(walker => [walker.army.id, shiftOf(walker.at, standing(walker.army))]));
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
    const moved = this.step();
    if ((key === this.viewKey && !moved && this.viewKey) || this.lost) return;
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
    this.finish();
    for (const id of [...this.risers.keys()]) this.dropRiser(id);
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
  scene.finish();
  clearTimeout(entry.timer);
  entry.timer = setTimeout(() => { kept.delete(id); scene.dispose(); }, KEEP_MS);
}
