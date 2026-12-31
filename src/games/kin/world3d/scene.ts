import { BufferAttribute, BufferGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshDepthMaterial, MeshLambertMaterial, OrthographicCamera, PCFShadowMap, RGBADepthPacking, Scene, WebGLRenderer } from "three";
import { BANNER, COLS, TILT } from "../geometry";
import { lifeOn, motionRate, track } from "../motion";
import { bounce, into, mix, out, over, plain, Timeline } from "../timeline";
import { Banner, standing } from "./banner";
import { Builder } from "./builder";
import { drawBlock, drawBuilding, type ArmySpec, type BuildingSpec, type Pen } from "./buildings";
import { Burst, DUST, SPARKS, type BurstLook } from "./burst";
import type { Cue, Mood, Tag } from "./cue";
import type { BoardSpec } from "./describe";
import { Life } from "./life";
import { between, LIGHT, Lights } from "./light";
import { boardChanges, marchAt, NOTHING, RISE_MS, riseAt, rollAt, shiftOf, WAY_MS, type March, type Place, type Way } from "./moves";
import { hanging, moving, sunlit, uniforms } from "./shader";
import { drawRiver, drawTile } from "./tiles";

// The part of the clickable SVG layer that the canvas shows, in its own units, and the size of the canvas in pixels.
export interface BoardView { left: number; top: number; right: number; bottom: number; width: number; height: number }

const DISTANCE = 1500;
const FOOT = BANNER.foot / TILT;

const pen = (): Pen => ({ b: new Builder(), glow: new Builder() });
const lookOf = (army: ArmySpec) => JSON.stringify([army.color, army.tired, army.afloat]);
// The part of an animation after which a banner has landed, and what is left of it to spring back.
const LAND_MS = 130;
// A computer that needs longer than this for a frame while something moves gets no moving shadows.
const SLOW_FRAME = 34;
// The wind does not need every frame. When even this is too much for a while, the background comes to rest.
const LIFE_FRAME = 33, TIRED_FRAME = 60, TIRED_FRAMES = 90;
const FLIP_MS = 420, CHARGE_MS = 650, SMITE_MS = 700, SINK_MS = 820;
// Turned this far, a tile shows its edge and nothing of its two faces.
const EDGE_ON = Math.PI - Math.atan2(TILT, Math.sqrt(1 - TILT * TILT));
// More new tiles than this at once are another map.
const FEW_TILES = 6;
const ARROW_MS = 2000;

// An army on its way.
interface Walker { army: ArmySpec; banner: Banner; from: Place; way: Way; began: number; ms: number; next?: ArmySpec }
// A new building. It keeps its own mesh until the buildings are drawn again for another reason.
interface Riser { building: BuildingSpec; group: Group; chimneys: Place[]; began: number; done: boolean }

// Draws one board. The board always is what the last `update` said; what changed only takes a moment to get there. A frame is drawn only
// when the board or the view changes, while a change is being shown, and now and then for the wind.
export class BoardScene {
  readonly canvas = document.createElement("canvas");
  lost = false;
  // Hears about the short texts that belong to what the board shows.
  onTag: ((tag: Tag) => void) | null = null;
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new OrthographicCamera(-1, 1, 1, -1, 1, DISTANCE * 2);
  private lights = new Lights(this.scene);
  private shared = uniforms();
  private solid = sunlit(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }), this.shared);
  private shining = moving(new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }), this.shared);
  private depth = moving(new MeshDepthMaterial({ depthPacking: RGBADepthPacking }), this.shared);
  private cloth = hanging(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }), this.shared);
  private land = new Mesh(new BufferGeometry(), this.solid);
  private town = new Mesh(new BufferGeometry(), this.solid);
  private glow = new Mesh(new BufferGeometry(), this.shining);
  private landKey = "";
  private townKey = "";
  private viewKey = "";
  private spec: BoardSpec | null = null;
  // The newest board, which `spec` is not yet while something has to be shown first.
  private wanted: BoardSpec | null = null;
  private waiting: (() => void) | null = null;
  private cueId = 0;
  private time = new Timeline();
  private banners = new Map<string, Banner>();
  private walkers = new Map<string, Walker>();
  private risers = new Map<string, Riser>();
  private extras = new Set<{ dispose(): void }>();
  private jolt: [number, number] = [0, 0];
  private mood: Mood = "day";
  private release: (() => void) | null = null;
  private skipping = false;
  private lastFrame = 0;
  private slowFrames = 0;
  private life: Life | null = null;
  private pipes: Place[] = [];
  private blown = 0;
  private born = performance.now();
  private lastRender = 0;
  private weary = 0;
  private resting = false;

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
    for (const mesh of [this.land, this.town]) {
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.customDepthMaterial = this.depth;
    }
    for (const mesh of [this.land, this.town, this.glow]) mesh.frustumCulled = false;
    this.scene.add(this.land, this.town, this.glow);
    // The numbers on the banners are pictures, so they are drawn again when their font has arrived.
    void document.fonts?.load("700 100px 'Fira Sans'").then(() => { for (const banner of this.banners.values()) banner.write(true); this.viewKey = ""; }).catch(() => {});
  }

  update(spec: BoardSpec, cue?: Cue | null) {
    const news = cue && cue.id !== this.cueId ? cue : null;
    if (news) this.cueId = news.id;
    // Something else happens while the board still waits: it catches up first.
    if (this.waiting) {
      if (!news && JSON.stringify(spec) === JSON.stringify(this.wanted)) return;
      this.skipping = true;
      this.time.finish();
      this.skipping = false;
      this.waiting = null;
    }
    this.wanted = spec;
    if (!news || !motionRate() || !this.spec) this.show(spec, news);
    else {
      const wait = this.before(news);
      if (!wait) this.show(spec, news);
      else {
        const show = () => { this.waiting = null; this.show(spec, news); };
        this.waiting = show;
        this.time.call(wait, show);
      }
    }
    this.wake();
  }

  get started() { return this.spec !== null; }

  setMood(mood: Mood, ms = 620) {
    if (mood === this.mood) return;
    this.mood = mood;
    if (!motionRate() || !this.spec) {
      this.lights.set(LIGHT[mood]);
      this.renderer.shadowMap.needsUpdate = true;
      this.viewKey = "";
      return;
    }
    this.lightTo(mood, 0, ms);
    this.wake();
  }

  private lightTo(mood: Mood, at: number, ms: number) {
    let from = this.lights.now, begun = false;
    this.time.add(at, ms, t => {
      if (!begun) { from = this.lights.now; begun = true; }
      this.lights.set(t === 1 ? LIGHT[mood] : between(from, LIGHT[mood], t));
    });
  }

  // What has to be shown on the old board. Returns after how many milliseconds the new one may come.
  private before(cue: Cue): number {
    let at = cue.delay;
    if (cue.counter) {
      const { from, to, loss } = cue.counter;
      this.arrow(from, to, Math.max(0, at - ARROW_MS), at);
      if (loss) this.tag(at, { tile: from, icon: "strength", text: `−${loss}`, height: 36, ms: 800 });
    }
    if (cue.clash) at = this.clash(cue.clash, at);
    for (const found of cue.found ?? []) {
      const tile = this.spec!.tiles[found.tile];
      if (!tile) continue;
      const guests = [...this.banners.values()].filter(banner => banner.army.tile === found.tile);
      const flip = (angle: number, lift: number) => {
        this.shared.uFlip.value = [found.tile, angle, lift, tile.z];
        for (const guest of guests) guest.shift[1] = lift * 1.5;
      };
      this.time.add(at, FLIP_MS, t => flip(EDGE_ON * t, 30 * out(t)), into);
      at += FLIP_MS;
      this.time.add(at + 1, FLIP_MS, t => flip((EDGE_ON - Math.PI) * (1 - t), 30 * (1 - t)), out);
      this.time.call(at + FLIP_MS + 2, () => {
        flip(0, 0);
        this.shared.uFlip.value = [-9, 0, 0, 0];
      });
      this.shake(at + FLIP_MS, 1.2, 220);
      this.burst(at + FLIP_MS, 600, tile.x, 2, tile.z, DUST);
      const shine = found.result === "treasure" ? ["#ffe58a", "#f2c94c", "#ffffff"] : ["#d39bff", "#a64df0", "#ffffff"];
      this.burst(at + FLIP_MS, 900, tile.x, 6, tile.z, { n: 20, colors: shine, out: 18, up: 18, fall: 12, r: 1.1, shine: true });
      this.tag(at + FLIP_MS, found.result === "warp" ? { tile: found.tile, icon: "mana", text: "A warp: +2 mana", height: 40, ms: 1200 }
        : { tile: found.tile, icon: found.result, text: `${found.result === "relic" ? "Relic" : "Treasure"} block found`, height: 40, ms: 1200 });
    }
    return at;
  }

  private show(spec: BoardSpec, cue: Cue | null) {
    const before = this.spec;
    const made = !!cue?.made && motionRate() > 0;
    const changes = motionRate() && !made ? boardChanges(before, spec, cue?.all) : NOTHING;
    this.spec = spec;
    this.leave(spec, changes.marches);

    const landKey = JSON.stringify([spec.tiles, spec.rivers]);
    if (landKey !== this.landKey) {
      this.landKey = landKey;
      this.drawLand(before, spec, made);
      this.lights.aim(spec);
      this.life?.aim(spec);
    }
    this.raise(changes.risen);
    // A riser that is done joins the other buildings as soon as they are drawn again.
    const townKey = JSON.stringify([spec.buildings, spec.blocks]);
    if (townKey !== this.townKey) {
      this.townKey = townKey;
      for (const [id, riser] of this.risers) if (riser.done) this.dropRiser(id);
      const town = pen();
      const place = (tile: number, index: number, draw: () => void) => {
        town.b.mark = town.glow.mark = { tile, start: 1900 + index * 25, height: made ? -16 : 0 };
        draw();
      };
      spec.buildings.forEach((building, i) => { if (!this.risers.has(building.id)) place(building.tile, i, () => drawBuilding(town, building)); });
      spec.blocks.forEach((block, i) => place(block.tile, i, () => drawBlock(town, block)));
      this.swap(this.town, town.b);
      this.swap(this.glow, town.glow);
      // No smoke before the houses are there.
      this.pipes = made ? [] : town.b.chimneys;
      if (made) this.time.call(2700, () => { this.pipes = town.b.chimneys; this.smokeFrom(); });
      this.smokeFrom();
    }

    this.muster(spec, changes, made);
    changes.crumbled.forEach((building, i) => this.crumble(building, cue?.all ? 120 * i : 0));
    if (cue?.fireworks) this.fireworks(cue.fireworks.tiles, cue.fireworks.colors);
    if (cue?.mood) this.setMood(cue.mood, 500);
    this.pose(performance.now());
  }

  private drawLand(before: BoardSpec | null, spec: BoardSpec, made: boolean) {
    const fresh = new Set<number>(), old = new Set(before?.rivers.map(river => river.seed));
    if (before && motionRate()) spec.tiles.forEach((tile, i) => { if (tile.terrain !== before.tiles[i]?.terrain) fresh.add(i); });
    const few = fresh.size > 0 && fresh.size <= FEW_TILES;
    const streams = spec.rivers.filter(river => !old.has(river.seed)), flows = made || (!!before && motionRate() > 0 && streams.length <= FEW_TILES && fresh.size <= FEW_TILES);
    const b = new Builder();
    spec.tiles.forEach((tile, i) => {
      const height = made ? 80 : few && fresh.has(i) ? 60 : 0;
      b.mark = { tile: i, start: made ? ((i % COLS) + Math.floor(i / COLS) * 0.7) * 42 : 0, height };
      drawTile(b, tile);
    });
    let last = 0;
    for (const river of spec.rivers) {
      const index = streams.indexOf(river);
      last = 1500 + Math.max(0, index) * Math.min(60, 700 / streams.length);
      b.mark = { tile: -1, start: made ? last : 120, height: index >= 0 && flows ? -3 : 0 };
      drawRiver(b, river.from, river.to, river.seed);
    }
    this.swap(this.land, b);
    const ms = made ? 2900 + spec.buildings.length * 25 : few || (flows && streams.length > 0) ? 560 : 0;
    if (!ms) return;
    this.shared.uAge.value = 0;
    this.time.add(0, ms, t => { this.shared.uAge.value = t === 1 ? 1e9 : t * ms; }, plain);
    if (few) for (const i of fresh) this.burst(200, 560, spec.tiles[i].x, 2, spec.tiles[i].z, DUST);
  }

  // What is gone, or stands somewhere else without a move that can be shown, does not go on moving.
  private leave(spec: BoardSpec, marches: March[]) {
    const armies = new Map(spec.armies.map(army => [army.id, army])), buildings = new Map(spec.buildings.map(building => [building.id, building]));
    for (const [id, walker] of this.walkers) {
      const army = armies.get(id);
      if (!army || (!marches.some(march => march.army.id === id) && String(standing(army)) !== String(standing(walker.army)))) this.walkers.delete(id);
    }
    for (const [id, riser] of this.risers) if (JSON.stringify(buildings.get(id)) !== JSON.stringify(riser.building)) this.dropRiser(id);
  }

  // All armies of the new board, and what happened to them.
  private muster(spec: BoardSpec, { marches, landed, lost, changed }: typeof NOTHING, made: boolean) {
    const now = performance.now(), here = new Set(spec.armies.map(army => army.id));
    for (const [id, banner] of [...this.banners]) {
      if (here.has(id)) continue;
      this.banners.delete(id);
      if (lost.some(army => army.id === id)) this.fall(banner);
      else banner.dispose();
    }
    for (const army of spec.armies) {
      let banner = this.banners.get(army.id);
      if (!banner) {
        banner = new Banner(army, this.solid, this.cloth, this.shared);
        this.scene.add(banner.group);
        this.banners.set(army.id, banner);
      }
      const march = marches.find(entry => entry.army.id === army.id), change = changed.find(entry => entry.army.id === army.id);
      if (march) {
        const { from, way } = march;
        const walker: Walker = { army, banner, from: this.walkers.get(army.id) || way !== "shift" ? banner.at : standing(from), way, began: now, ms: WAY_MS[way] + (way === "hop" ? LAND_MS : 0) };
        // An army that goes on board changes halfway through its hop.
        if (lookOf(army) !== lookOf(from)) walker.next = army;
        else banner.wear(army, false);
        this.walkers.set(army.id, walker);
      } else if (!this.walkers.has(army.id)) {
        banner.at = standing(army);
        banner.wear(army, false);
      }
      banner.army = army;
      if (change) this.count(banner, change.by);
      else banner.setStrength(army.strength);
      const late = landed.indexOf(army);
      if (made) this.drop(banner, 2500 + Math.min(spec.armies.indexOf(army), 12) * 90, 300);
      else if (late >= 0) this.drop(banner, late * 90, 480);
    }
  }

  // A new banner drops from above and plants itself.
  private drop(banner: Banner, at: number, ms: number) {
    banner.group.visible = false;
    const landed = this.time.add(at, ms, t => { banner.group.visible = true; banner.shift[1] = mix(90, 0, t); }, into);
    this.burst(landed, 450, banner.at[0], 2, banner.at[2] + FOOT, { ...DUST, n: 12, ring: 3, out: 9 });
    this.time.add(landed, 300, t => { banner.squash = 1 - Math.sin(t * Math.PI) * 0.22; }, plain);
  }

  // The loser falls over and sinks into the ground.
  private fall(banner: Banner) {
    const [x, , z] = banner.at;
    this.extras.add(banner);
    this.burst(0, 550, x, 10, z + FOOT, { n: 16, colors: ["#dc7a2c", "#f2c94c"], out: 15, up: 12, fall: 22, r: 1.3, shine: true });
    this.time.add(0, 520, t => { banner.tip = -t * Math.PI / 2; }, bounce);
    const gone = this.time.add(520, 260, t => { banner.size = Math.max(0.001, 1 - t); banner.shift[1] = -t * 2; }, into);
    this.time.call(gone, () => { banner.dispose(); this.extras.delete(banner); });
  }

  // Stronger armies jump, weaker ones stagger.
  private count(banner: Banner, by: number) {
    const [x, , z] = banner.at, value = banner.army.strength;
    if (banner.shown === value) return;
    this.time.call(by > 0 ? 200 : 0, () => banner.setStrength(value));
    if (by > 0) {
      this.time.add(0, 420, t => { banner.shift[1] = Math.sin(t * Math.PI) * 7; }, plain);
      this.burst(200, 600, x, 14, z + FOOT, { n: 12, colors: ["#f2c94c", "#fff3b0"], out: 12, up: 13, fall: 12, r: 1, shine: true });
    } else {
      this.time.add(0, 420, t => { banner.tip = Math.sin(t * 22) * 0.3 * (1 - t); }, plain);
      this.burst(0, 500, x, 12, z + FOOT, { n: 14, colors: ["#e0584c", "#f2c94c"], out: 13, up: 12, fall: 22, r: 1.2, shine: true });
      this.tag(0, { tile: banner.army.tile, icon: "strength", text: `−${-by}`, height: 34, ms: 1000 });
    }
  }

  private raise(risen: BuildingSpec[]) {
    const now = performance.now();
    for (const building of risen) {
      const { group, chimneys } = this.model(building);
      this.risers.set(building.id, { building, group, chimneys, began: now, done: false });
      this.puff(building, 0);
      if (building.kind === "tile" || building.kind === "center") this.shake(0, 0.9, 260);
    }
  }

  private puff({ kind, x, z, side }: BuildingSpec, at: number) {
    if (kind === "tile" || kind === "center") this.burst(at, 800, x, 1, z, DUST);
    else if (kind === "slice") {
      const angle = -Math.PI / 3 + side * (Math.PI / 3);
      this.burst(at, 600, x + Math.cos(angle) * 13, 1, z + Math.sin(angle) * 13, { ...DUST, n: 10, ring: 3, out: 8, r: 1.7 });
    }
  }

  // One building apart from the others.
  private model(building: BuildingSpec): { group: Group; chimneys: Place[] } {
    const shape = pen(), { x, z, to } = building, group = new Group();
    drawBuilding(shape, { ...building, x: 0, z: 0, to: to && [to[0] - x, to[1] - z] });
    const walls = new Mesh(shape.b.build(), this.solid), lamps = new Mesh(shape.glow.build(), this.shining);
    walls.castShadow = walls.receiveShadow = true;
    walls.frustumCulled = lamps.frustumCulled = false;
    group.add(walls, lamps);
    group.position.set(x, 0, z);
    this.scene.add(group);
    return { group, chimneys: shape.b.chimneys.map(([px, py, pz]): Place => [x + px, py, z + pz]) };
  }

  // A demolished building shakes, sinks into the ground and leaves some rubble. The land grows back.
  private crumble(building: BuildingSpec, at: number) {
    const { group } = this.model(building), { x, z, tile } = building;
    const gone = { dispose: () => { group.removeFromParent(); for (const part of group.children) (part as Mesh).geometry.dispose(); } };
    this.extras.add(gone);
    const large = building.kind === "tile" || building.kind === "center";
    this.time.add(at, 300, t => { group.rotation.z = Math.sin(t * 40) * 0.035; }, plain);
    if (building.kind !== "edge" && building.kind !== "cross") {
      const angle = -Math.PI / 3 + building.side * (Math.PI / 3), [px, pz] = large ? [x, z] : [x + Math.cos(angle) * 13, z + Math.sin(angle) * 13];
      this.burst(at + 300, 950, px, 5, pz, { n: large ? 26 : 12, colors: ["#a9abb0", building.color, "#f0e2c4", "#7a5232"], out: large ? 20 : 11, up: 17, fall: 30, r: large ? 1.7 : 1.2, box: true, ring: large ? 4 : 1 });
    }
    this.puff(building, at + 300);
    this.time.add(at + 300, SINK_MS - 300, t => { group.position.y = -t * 11; group.scale.y = 1 - t * 0.6; group.rotation.z = t * 0.12; }, into);
    this.time.call(at + SINK_MS, () => { gone.dispose(); this.extras.delete(gone); });
    if (building.kind !== "tile") return;
    this.time.add(at + SINK_MS, 480, t => { this.shared.uFlip.value = t === 1 ? [-9, 0, 0, 0] : [tile, 0, mix(-4, 0, t), z]; }, over);
  }

  // The banners charge at each other, twice.
  private clash({ army, tile, smite }: NonNullable<Cue["clash"]>, start: number): number {
    const attacker = this.banners.get(army), target = this.spec!.tiles[tile];
    if (!target) return start;
    let at = start;
    if (smite) at = this.lightning(tile, smite, at);
    if (!attacker) return at;
    const defenders = [...this.banners.values()].filter(banner => banner.army.tile === tile && banner !== attacker);
    const dx = target.x - attacker.army.x, dz = target.z - attacker.army.z, far = Math.hypot(dx, dz) || 1, [ux, uz] = [dx / far, dz / far];
    const lean = ux >= 0 ? 1 : -1;
    const move = (own: number, other: number, tip: number) => {
      attacker.shift = [ux * own, 0, uz * own];
      attacker.tip = tip * lean;
      for (const banner of defenders) { banner.shift = [-ux * other, 0, -uz * other]; banner.tip = -tip * 0.9 * lean; }
    };
    for (let round = 0; round < 2; round++) {
      this.time.add(at, 260, t => move(-7 * t, -4 * t, 0.2 * t), out);
      this.time.add(at + 261, 130, t => move(mix(-7, 13, t), mix(-4, 12, t), mix(0.2, -0.3, t)), into);
      const hit = at + 391;
      this.burst(hit, 420, (attacker.army.x + target.x) / 2, 13, (attacker.army.z + target.z) / 2 + FOOT, SPARKS);
      this.shake(hit, 3, 260);
      this.time.add(hit + 1, 258, t => move(13 * (1 - t), 12 * (1 - t), -0.3 * (1 - t)), over);
      at += CHARGE_MS;
    }
    return at + 1;
  }

  // The sky darkens, a bolt strikes and the board shakes.
  private lightning(tile: number, dice: number, at: number): number {
    const { x, z } = this.spec!.tiles[tile], strike = at + 260;
    this.lightTo("storm", at, 260);
    const list: number[] = [];
    const points = Array.from({ length: 9 }, (_, i) => [i === 8 ? 0 : (i % 2 ? 9 : -7) + Math.sin(i * 2.3) * 4, 150 - i * 18.4]);
    for (let i = 1; i < 9; i++) {
      const [ax, ay] = points[i - 1], [bx, by] = points[i], w = 2.6;
      list.push(ax - w, ay, 0, ax + w, ay, 0, bx + w, by, 0, ax - w, ay, 0, bx + w, by, 0, bx - w, by, 0);
    }
    const bolt = this.flat(list, "#fffbe0");
    bolt.mesh.position.set(x, 2, z + FOOT);
    bolt.mesh.visible = false;
    this.time.add(strike, 420, t => {
      bolt.mesh.visible = t < 0.15 || (t > 0.3 && t < 0.8);
      this.lights.glare(t === 1 ? 0 : 5 * (1 - t));
      if (t === 1) bolt.dispose();
    }, plain);
    this.shake(strike, 5, 450);
    this.burst(strike, 650, x, 4, z + FOOT, { n: 22, colors: ["#fff3b0", "#f2c94c", "#9fb4ff"], out: 22, up: 16, fall: 22, r: 1.3, shine: true });
    this.tag(strike + 200, { tile, text: `Smite: +${dice} dice`, height: 40, ms: 1000 });
    this.lightTo(this.mood, strike + 460, 500);
    return at + SMITE_MS;
  }

  // The attack that Counterattack turns around at `turn`.
  private arrow(from: number, to: number, at: number, turn: number) {
    const a = this.spec!.tiles[from], b = this.spec!.tiles[to];
    if (!a || !b) return;
    const dx = b.x - a.x, dz = b.z - a.z, long = Math.hypot(dx, dz) * 0.36;
    const sign = this.flat([-long, 0, -2.6, -long, 0, 2.6, long - 6, 0, 2.6, -long, 0, -2.6, long - 6, 0, 2.6, long - 6, 0, -2.6, long - 6, 0, -6.4, long - 6, 0, 6.4, long + 4, 0, 0], "#e0584c");
    const angle = -Math.atan2(dz, dx);
    sign.mesh.position.set((a.x + b.x) / 2, 3, (a.z + b.z) / 2);
    sign.mesh.rotation.y = angle;
    sign.mesh.scale.setScalar(0.01);
    this.time.add(at, 320, t => sign.mesh.scale.setScalar(Math.max(0.01, t)), over);
    this.time.add(turn - 420, 420, t => {
      sign.mesh.rotation.y = angle + Math.PI * t;
      if (t > 0.5) sign.mesh.material.color.set("#f2c94c");
    }, over);
    this.time.add(turn, 300, t => { sign.mesh.material.opacity = 1 - t; if (t === 1) sign.dispose(); });
  }

  private fireworks(tiles: number[], colors: string[]) {
    const lands = tiles.flatMap(tile => this.spec!.tiles[tile] ?? []);
    if (lands.length === 0) return;
    for (let i = 0; i < 8; i++) {
      const { x, z } = lands[(i * 3) % lands.length], high = 42 + Math.random() * 18, at = 450 + i * 340;
      this.time.call(at, () => {
        const spark = this.flat([-0.7, -4, 0, 0.7, -4, 0, 0, 4, 0], "#fff3b0");
        this.time.add(0, 330, t => { spark.mesh.position.set(x, mix(4, high, t), z); if (t === 1) spark.dispose(); }, out);
      });
      this.burst(at + 330, 1050, x, high, z, { n: 44, colors: [...colors, "#f2c94c", "#ffffff"], out: 38, up: 20, fall: 34, r: 1.5, shine: true });
    }
  }

  // Triangles in one bright colour that lie over everything.
  private flat(list: number[], color: string) {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(new Float32Array(list), 3));
    const mesh = new Mesh(geometry, new MeshBasicMaterial({ color, side: DoubleSide, transparent: true, depthTest: false }));
    mesh.renderOrder = 5;
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    const item = { mesh, dispose: () => { mesh.removeFromParent(); geometry.dispose(); mesh.material.dispose(); this.extras.delete(item); } };
    this.extras.add(item);
    return item;
  }

  private burst(at: number, ms: number, x: number, y: number, z: number, look: BurstLook) {
    this.time.call(at, () => {
      if (this.skipping) return;
      const burst = new Burst(x, y, z, look);
      this.scene.add(burst.mesh);
      this.extras.add(burst);
      this.time.add(0, ms, t => { burst.draw(t); if (t === 1) { burst.dispose(); this.extras.delete(burst); } }, plain);
    });
  }

  private shake(at: number, power: number, ms: number) {
    this.time.add(at, ms, t => { this.jolt = [Math.sin(t * 40) * power * (1 - t), Math.cos(t * 33) * power * (1 - t)]; }, plain);
  }

  private tag(at: number, tag: Tag) { this.time.call(at, () => { if (!this.skipping) this.onTag?.(tag); }); }

  private dropRiser(id: string) {
    const riser = this.risers.get(id);
    if (!riser) return;
    riser.group.removeFromParent();
    for (const part of riser.group.children) (part as Mesh).geometry.dispose();
    this.risers.delete(id);
  }

  // Puts everything that moves in its place for this moment.
  private pose(now: number) {
    const rate = motionRate() || Infinity;
    for (const [id, walker] of [...this.walkers]) {
      const { banner, way } = walker, age = (now - walker.began) * rate, there = WAY_MS[way], hop = way === "hop";
      const t = Math.min(1, age / there);
      if (walker.next && t >= 0.5) { banner.wear(walker.next, false); walker.next = undefined; }
      const landed = banner.at[1] > 0 && t === 1;
      banner.at = marchAt(walker.from, standing(walker.army), way, t);
      if (landed && !walker.army.afloat && age < walker.ms) this.burst(0, 360, banner.at[0], 1, banner.at[2] + FOOT, { ...DUST, n: 8, ring: 2, out: 8, r: 1.4 });
      banner.tip = rollAt(way, t);
      banner.squash = !hop ? 1 : t < 1 ? 1 + Math.sin(t * Math.PI) * 0.1 : 1 - Math.sin(Math.min(1, (age - there) / LAND_MS) * Math.PI) * 0.12;
      if (age >= walker.ms) this.walkers.delete(id);
    }
    for (const riser of this.risers.values()) {
      if (riser.done) continue;
      const t = Math.min(1, (now - riser.began) * rate / RISE_MS), size = riseAt(t);
      if (riser.building.kind === "cross") riser.group.scale.setScalar(size);
      else riser.group.scale.set(0.85 + 0.15 * t, size, 0.85 + 0.15 * t);
      riser.done = t === 1;
      if (riser.done) this.smokeFrom();
    }
    for (const banner of this.banners.values()) banner.place();
    for (const extra of this.extras) if (extra instanceof Banner) extra.place();
  }

  private get busy() { return this.time.busy || this.walkers.size > 0 || [...this.risers.values()].some(riser => !riser.done); }

  private wake() {
    if (this.release || !this.busy) return;
    this.lastFrame = 0;
    this.release = track(() => this.finish());
  }

  private rest() {
    this.release?.();
    this.release = null;
    this.jolt = [0, 0];
    for (const banner of this.banners.values()) { banner.settle(); banner.place(); }
    this.renderer.shadowMap.needsUpdate = true;
    this.viewKey = "";
  }

  // The next moment of what moves. True when there is something new to draw.
  private step(now: number): boolean {
    if (!this.release) return false;
    const passed = this.lastFrame ? now - this.lastFrame : 0;
    if (passed > SLOW_FRAME) this.slowFrames++;
    this.lastFrame = now;
    // A hiccup, such as building the board again, does not make the animation jump.
    this.time.advance(Math.min(passed, 80) * (motionRate() || 1));
    this.pose(now);
    if (this.slowFrames < 6) this.renderer.shadowMap.needsUpdate = true;
    if (!this.busy) this.rest();
    return true;
  }

  // Everything arrives at once.
  finish() {
    if (!this.release) return;
    this.skipping = true;
    for (let turns = 0; this.busy && turns < 5; turns++) {
      this.time.finish();
      this.pose(Infinity);
    }
    this.skipping = false;
    this.rest();
  }

  // How far the clickable outlines of the armies have to move along with the banners, in units of the SVG layer.
  shifts(): Map<string, [number, number]> {
    if (!this.release) return new Map();
    return new Map((this.wanted?.armies ?? []).flatMap((army): [string, [number, number]][] => {
      const banner = this.banners.get(army.id);
      if (!banner) return [];
      const [x, y, z] = banner.at, [dx, dy, dz] = banner.shift;
      const shift = shiftOf([x + dx, y + dy, z + dz], standing(army));
      return Math.abs(shift[0]) + Math.abs(shift[1]) > 0.01 ? [[army.id, shift]] : [];
    }));
  }

  private smokeFrom() {
    this.life?.chimneys([...this.pipes, ...[...this.risers.values()].flatMap(riser => riser.done ? riser.chimneys : [])]);
  }

  // The wind and everything else that never stops. True when it is time for another picture of it.
  private breathe(now: number, moved: boolean): boolean {
    const gap = now - this.lastRender;
    this.lastRender = now;
    const alive = lifeOn() && !this.resting;
    if (alive && !this.life && this.spec) {
      this.life = new Life();
      this.life.aim(this.spec);
      this.scene.add(this.life.group);
      this.smokeFrom();
    }
    if (!this.life) return false;
    if (this.life.group.visible !== alive) {
      this.life.group.visible = alive;
      this.shared.uWave.value = alive ? 1 : 0;
      return true;
    }
    if (!alive) return false;
    // A long gap is a tab that was hidden or a board that was built again; many short ones are a computer that cannot keep up.
    if (gap > TIRED_FRAME && gap < 250) this.weary++;
    else if (this.weary > 0 && gap <= TIRED_FRAME) this.weary -= 0.5;
    if (this.weary > TIRED_FRAMES) this.resting = true;
    if (!moved && now - this.blown < LIFE_FRAME) return false;
    this.blown = now;
    this.shared.uWave.value = 1;
    this.shared.uTime.value = (now - this.born) / 1000;
    this.life.draw(this.shared.uTime.value);
    return true;
  }

  private swap(mesh: Mesh, builder: Builder) {
    mesh.geometry.dispose();
    mesh.geometry = builder.build();
    this.renderer.shadowMap.needsUpdate = true;
    this.viewKey = "";
  }

  render(view: BoardView) {
    if (this.lost) return;
    const now = performance.now();
    const key = [view.left, view.top, view.right, view.bottom, view.width, view.height].map(value => value.toFixed(2)).join();
    const moved = this.step(now), alive = this.breathe(now, moved);
    if (key === this.viewKey && !moved && !alive) return;
    this.viewKey = key;
    if (this.canvas.width !== view.width || this.canvas.height !== view.height) this.renderer.setSize(view.width, view.height, false);
    const [x, y] = this.jolt;
    this.camera.left = view.left + x;
    this.camera.right = view.right + x;
    this.camera.top = -view.top + y;
    this.camera.bottom = -view.bottom + y;
    this.camera.updateProjectionMatrix();
    this.life?.shade(this.shared.uPuffs.value);
    this.shared.uSun.value.subVectors(this.lights.sun.position, this.lights.sun.target.position);
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.finish();
    this.life?.dispose();
    for (const id of [...this.risers.keys()]) this.dropRiser(id);
    for (const banner of this.banners.values()) banner.dispose();
    for (const extra of [...this.extras]) extra.dispose();
    for (const mesh of [this.land, this.town, this.glow]) mesh.geometry.dispose();
    for (const material of [this.solid, this.shining, this.depth, this.cloth]) material.dispose();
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

export function leaveScene(id: string, scene: BoardScene, keep = KEEP_MS) {
  const entry = kept.get(id);
  if (entry?.scene !== scene) return;
  scene.finish();
  clearTimeout(entry.timer);
  entry.timer = setTimeout(() => { kept.delete(id); scene.dispose(); }, keep);
}
