import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { BOARD_ASPECT, boardSpot, WorldBoard } from "./Board";
import { kinColor, kinInk } from "./colors";
import { chapterName } from "./labels";
import type { Moment } from "./moments";
import { finishMotion, perform, track } from "./motion";
import { mix, over, smooth } from "./timeline";
import type { KinSnapshot, KinWorld } from "./types";
import { cssVars } from "./ui";
import type { Cue } from "./world3d/cue";

export type StageMoment = Extract<Moment, { kind: "world" | "collapse" | "victory" }>;
// The board is not waited for longer than this.
const PATIENCE = 2500;
const FADE_MS = 300;

const landsOf = (world: KinWorld, player: string) => [...new Set([...world.buildings.filter(building => building.owner === player), ...world.armies.filter(army => army.owner === player)].map(({ tile }) => tile).filter(tile => tile >= 0))];
// The tile in the middle of a player's lands.
function heart(tiles: number[]): number {
  if (tiles.length === 0) return 150;
  const spots = tiles.map(boardSpot), x = spots.reduce((sum, spot) => sum + spot[0], 0) / tiles.length, y = spots.reduce((sum, spot) => sum + spot[1], 0) / tiles.length;
  const far = (tile: number) => { const [a, b] = boardSpot(tile); return Math.hypot((a - x) * BOARD_ASPECT, b - y); };
  return tiles.reduce((best, tile) => far(tile) < far(best) ? tile : best);
}

// The three big moments of a game, on a board of their own that covers the page for a few seconds: the world is made, a Kin collapses
// and somebody wins. A click or key ends it at once.
export function Stage({ moment, id, snapshot, onDone }: { moment: StageMoment; id: number; snapshot: KinSnapshot; onDone: () => void }) {
  const page = useRef<HTMLDivElement>(null), camera = useRef<HTMLDivElement>(null), title = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [fallen, setFallen] = useState(false);
  const world = moment.kind === "world" ? snapshot.world! : moment.world;
  const player = moment.kind === "world" ? "" : moment.player;
  const kin = world.kins.find(entry => entry.id === world.kinPicks[player]), name = snapshot.seats.find(seat => seat.id === player)?.username ?? "?";
  const lands = useMemo(() => landsOf(world, player), [world, player]);
  const ruined = useMemo((): KinWorld => ({ ...world, buildings: world.buildings.filter(building => building.owner !== player), armies: world.armies.filter(army => army.owner !== player) }), [world, player]);
  // Cues of the stage have numbers of their own, so that they never look like one the board has had.
  const cue = useMemo((): Cue | null => moment.kind === "world" ? { id: -id, delay: 0, made: true }
    : moment.kind === "victory" ? { id: -id, delay: 0, mood: "night", fireworks: { colors: [kinColor(kin)], tiles: lands } }
    : fallen ? { id: -id, delay: 0, all: true } : null, [moment, id, fallen]);

  // A key only skips the stage: its action would happen on a page that nobody can see.
  useEffect(() => {
    const skip = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || /^F\d/.test(event.key)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      finishMotion();
    };
    window.addEventListener("keydown", skip, true);
    return () => window.removeEventListener("keydown", skip, true);
  }, []);

  // Until the board is there, a click already skips it.
  useLayoutEffect(() => {
    if (ready) return;
    const timer = setTimeout(() => setReady(true), PATIENCE), release = track(() => { release(); onDone(); });
    return () => { clearTimeout(timer); release(); };
  }, [ready]);

  useLayoutEffect(() => {
    if (!ready) return;
    const frame = camera.current!, sign = title.current, full = page.current!.getBoundingClientRect();
    const wide = frame.offsetWidth, high = frame.offsetHeight;
    // The camera stands on a tile, `by` times closer than when it shows the whole board.
    let from = { x: 0, y: 0, k: 1 };
    const close = (tile: number, by: number) => {
      const [x, y] = boardSpot(tile), limit = (size: number, room: number) => Math.max(0, (size * by - room) / 2);
      const [lx, ly] = [limit(wide, full.width), limit(high, full.height)], held = (value: number, most: number) => Math.min(most, Math.max(-most, value));
      return { x: held((0.5 - x) * wide * by, lx), y: held((0.5 - y) * high * by, ly), k: by };
    };
    const look = (time: Parameters<Parameters<typeof perform>[0]>[0], at: number, ms: number, to: typeof from) => {
      const start = from;
      from = to;
      return time.add(at, ms, t => { frame.style.transform = `translate(${mix(start.x, to.x, t)}px, ${mix(start.y, to.y, t)}px) scale(${mix(start.k, to.k, t)})`; });
    };
    return perform(time => {
      let end = 0;
      if (moment.kind === "world") end = 3300 + Math.min(world.armies.length, 12) * 90;
      else {
        if (sign) sign.style.opacity = "0";
        const middle = heart(lands);
        if (moment.kind === "collapse") {
          look(time, 0, 450, close(middle, 1.5));
          time.call(450, () => setFallen(true));
          time.add(500, 1150, t => { frame.style.filter = `grayscale(${t * 0.7})`; });
          end = 3300;
        } else {
          const stops = [lands[0] ?? middle, middle, lands[lands.length - 1] ?? middle];
          stops.forEach((tile, i) => look(time, i * 1050, 1050, close(tile, [1.5, 1.75, 1.5][i])));
          end = 4300;
        }
        time.add(moment.kind === "collapse" ? 700 : 650, 420, t => { if (sign) { sign.style.scale = `${mix(0.3, 1, t)}`; sign.style.opacity = `${Math.min(1, t * 3)}`; } }, over);
      }
      time.add(end, FADE_MS, t => { page.current!.style.opacity = `${1 - t}`; }, smooth);
    }, onDone);
  }, [ready]);

  return <div ref={page} className="k-stage" data-moment={moment.kind} aria-hidden="true">
    <div ref={camera} className="k-stage-camera" style={cssVars({ "--aspect": BOARD_ASPECT })}>
      <WorldBoard stage world={fallen ? ruined : world} cue={cue} onReady={() => setReady(true)} />
    </div>
    {moment.kind !== "world" && <div ref={title} className="k-stage-title k-slab" style={cssVars({ "--face": moment.kind === "victory" ? kinColor(kin) : "#8f8a80", "--ink": moment.kind === "victory" ? kinInk(kin) : "#fffaf0" })}>
      <h2>{moment.kind === "victory" ? `${name} wins ${moment.game ? "the game" : chapterName(moment.chapter)}` : `${kin?.name ?? name} collapses`}</h2>
      <p>{moment.kind === "victory" ? kin?.name : name}</p>
    </div>}
  </div>;
}
