import { useContext, useLayoutEffect, useRef } from "react";
import { Avatar, AvatarsContext } from "../../avatar/Avatar";
import { defaultAvatar } from "../../avatar/model";
import { MONSTER_ALONE, monsterSpots } from "./layout";
import { GoldPile } from "./Mine";
import type { DworfEvent, DworfGoalEvent, DworfMoveEvent, MonsterType } from "./types";

export interface Caption { text: string; tone: "plain" | "danger" | "win"; monster: MonsterType | null }
type Point = [number, number];

export const monsterImage = (type: MonsterType) => `${import.meta.env.BASE_URL}dworf/monsters/${type}.svg`;

// Plain moves happen after almost every turn, so they go faster than the special moments.
const MOVE_RATE = 1.5;
const BACKLOG_RATE = 1.5;
// The monster is drawn 1.54 tiles wide and gets smaller again when it stands on the board.
const MONSTER_TILES = 1.54;
const DWARF_TILES = 0.48;
const REVEAL_TILES = 3.34;

const place = ([x, y]: Point, scale = 1, turn = 0) => `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${scale}) rotate(${turn}deg)`;

class Stopped extends Error {}

// Runs timed steps that all end at once when the animation is replaced or skipped.
class Run {
  private stopped = false;
  private animations = new Set<Animation>();
  private timers = new Map<number, () => void>();
  private rate: number;
  constructor(rate: number) { this.rate = rate; }

  stop() {
    this.stopped = true;
    for (const animation of this.animations) animation.cancel();
    for (const [timer, resolve] of this.timers) { clearTimeout(timer); resolve(); }
  }

  private check() { if (this.stopped) throw new Stopped(); }

  async play(element: Element | null, frames: Keyframe[], duration: number, options: KeyframeAnimationOptions = {}) {
    if (!element) return;
    const animation = element.animate(frames, { duration: duration / this.rate, fill: "forwards", easing: "ease-in-out", ...options });
    this.animations.add(animation);
    await animation.finished.catch(() => undefined);
    this.check();
  }

  // Starts something that the sequence does not wait for.
  start(element: Element | null, frames: Keyframe[], duration: number, options?: KeyframeAnimationOptions) {
    this.play(element, frames, duration, options).catch(() => undefined);
  }

  async wait(duration: number) {
    await new Promise<void>(resolve => {
      const timer = window.setTimeout(() => { this.timers.delete(timer); resolve(); }, duration / this.rate);
      this.timers.set(timer, resolve);
    });
    this.check();
  }
}

// Plays one event on top of the board, while the whole page around it goes dark. The board below shows the moment before it and hides the pieces drawn here.
export function BoardAnimation({ event, names, waiting, onCaption, onDone, onSkip }: {
  event: DworfEvent;
  names: Record<string, string>;
  waiting: number;
  onCaption: (caption: Caption) => void;
  onDone: (id: number) => void;
  onSkip: () => void;
}) {
  const avatars = useContext(AvatarsContext);
  const layer = useRef<HTMLDivElement>(null);

  // The sequence runs once: the parent gives every event its own key.
  useLayoutEffect(() => {
    const root = layer.current!;
    const stage = root.parentElement!;
    const board = stage.parentElement!.querySelector<HTMLElement>(".dworf-board")!;
    const view = board.parentElement!;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const plain = event.type === "move" && event.killed.length === 0;
    const run = new Run((plain ? MOVE_RATE : 1) * (waiting > 2 ? BACKLOG_RATE : 1));
    const find = (name: string) => root.querySelector<HTMLElement>(`.dworf-fx-${name}`)!;
    const bits = find("bits");
    const shade = stage.querySelector<HTMLElement>(".dworf-fx-shade")!;

    const cells = board.querySelectorAll<HTMLElement>(".dworf-cell");
    const tile = cells[1].offsetLeft - cells[0].offsetLeft;
    // The layer covers the window, so it follows the board when the page or the mine scrolls.
    const follow = () => {
      const base = view.getBoundingClientRect();
      root.style.left = `${base.x + board.offsetLeft - view.offsetLeft - view.scrollLeft}px`;
      root.style.top = `${base.y + board.offsetTop - view.offsetTop}px`;
      root.style.width = `${board.offsetWidth}px`;
      root.style.height = `${board.offsetHeight}px`;
      root.style.setProperty("--tile", `${board.offsetWidth / columns}px`);
    };
    const columns = Number(board.style.getPropertyValue("--cols"));
    follow();
    const resized = new ResizeObserver(follow);
    resized.observe(board);
    window.addEventListener("scroll", follow, true);
    window.addEventListener("resize", follow);
    const center = (cell: number): Point => [cells[cell].offsetLeft + cells[cell].offsetWidth / 2, cells[cell].offsetTop + cells[cell].offsetHeight / 2];
    const pieceOf = (piece: string) => [...board.querySelectorAll<HTMLElement>("[data-piece]")].find(item => item.dataset.piece === piece);
    const widthOf = (piece: string, fallback: number) => (pieceOf(piece)?.getBoundingClientRect().width ?? 0) / tile || fallback;
    // Where a piece stands on the board below.
    const pieceAt = (piece: string, cell: number): Point => {
      const element = pieceOf(piece);
      if (!element) return center(cell);
      const rect = element.getBoundingClientRect();
      const base = root.getBoundingClientRect();
      return [rect.x - base.x + rect.width / 2, rect.y - base.y + rect.height / 2];
    };
    const caption = (text: string, tone: Caption["tone"], monster: MonsterType | null = null) => onCaption({ text, tone, monster });

    const shake = async (distance: number, duration: number) => {
      if (calm) return;
      await Promise.all([board, root].map(element => run.play(element, [0, 1, -1, 0.7, -0.5, 0].map((step, index) => ({
        transform: `translate(${step * distance}px, ${(index % 2 ? step : -step) * distance * 0.6}px)`
      })), duration, { fill: "none" })));
    };

    const burst = (from: Point, count: number, className: string, distance: number, duration: number) => {
      if (calm) return;
      for (let index = 0; index < count; index++) {
        const bit = document.createElement("i");
        bit.className = `dworf-fx-bit ${className}`;
        bits.append(bit);
        const angle = Math.random() * 2 * Math.PI;
        const reach = distance * tile * (0.45 + Math.random() * 0.55);
        const to: Point = [from[0] + Math.cos(angle) * reach, from[1] + Math.sin(angle) * reach];
        run.play(bit, [
          { transform: place(from, 0.4), opacity: 1 },
          { transform: place(to, 1, Math.random() * 300), opacity: 1, offset: 0.6 },
          { transform: place([to[0], to[1] + tile * 0.9], 0.7), opacity: 0 }
        ], duration, { easing: "cubic-bezier(.1,.7,.4,1)" }).then(() => bit.remove(), () => undefined);
      }
    };

    async function playMove(move: DworfMoveEvent) {
      const monster = find("monster");
      const arrow = find("arrow");
      const from = pieceAt(`monster-${move.index}`, move.from);
      const start = center(move.from);
      const end = center(move.to);
      const dwarves = [...root.querySelectorAll<HTMLElement>(".dworf-fx-dwarf")];
      const victims = move.killed.map((id, index) => {
        const at = pieceAt(`player-${id}`, move.to);
        dwarves[index].style.transform = place(at);
        dwarves[index].style.setProperty("--share", String(widthOf(`player-${id}`, DWARF_TILES) / DWARF_TILES));
        return { name: names[id] ?? "A dwarf", element: dwarves[index], at };
      });
      const direction = Math.atan2(end[1] - start[1], end[0] - start[0]) * 180 / Math.PI;
      const arrowAt = (scale: number) => place([(start[0] + end[0]) / 2, (start[1] + end[1]) / 2], scale, direction);
      arrow.style.transform = arrowAt(1);
      // A monster that was waiting for a choice is already shown larger on the board.
      const before = widthOf(`monster-${move.index}`, MONSTER_ALONE) / MONSTER_TILES;
      // Where the monster comes to rest: in the middle of the dwarves on that tile, if there are any.
      const company = move.before.monsters.flatMap((cell, index) => index === move.index || cell === move.to ? [index] : []);
      const crowded = move.before.players.some(player => player.cell === move.to);
      const spot = crowded ? monsterSpots(company.length)[company.indexOf(move.index)] : { x: 0, y: 0, width: MONSTER_ALONE };
      const rest: Point = [end[0] + spot.x * tile, end[1] + spot.y * tile];
      monster.style.transform = place(from, before);
      // On narrow screens the board scrolls sideways: bring the monster into view.
      view.scrollTo({ left: board.offsetLeft - view.offsetLeft + end[0] - view.clientWidth / 2, behavior: calm ? "auto" : "smooth" });

      caption(`The ${move.monsterType}'s turn`, "danger", move.monsterType);
      if (!move.chosen) await run.wait(250);
      await run.play(shade, [{ opacity: 0 }, { opacity: 0.5 }], 350);
      await run.play(monster, [{ transform: place(from, before) }, { transform: place(start, 1.12) }, { transform: place(start) }], move.chosen ? 250 : 500, { easing: "cubic-bezier(.3,1.3,.5,1)" });
      if (!calm && !move.chosen) {
        await run.play(monster, [0, -7, 7, -5, 5, 0].map(turn => ({ transform: place(start, turn ? 1.08 : 1, turn) })), 420);
        await run.play(arrow, [{ transform: arrowAt(1) }, { transform: arrowAt(1.5) }, { transform: arrowAt(1) }], 300);
      }

      run.start(arrow, [{ opacity: 1 }, { opacity: 0 }], 250);
      if (!calm) for (const { element, at } of victims) {
        run.start(element, [0, 2, -2, 2, -2, 0].map(x => ({ transform: place([at[0] + x, at[1]]) })), 600, { fill: "none" });
      }
      const lean = end[0] > start[0] ? 1 : -1;
      const middle: Point = [(start[0] + end[0]) / 2, (start[1] + end[1]) / 2 - tile * 0.55];
      await run.play(monster, calm ? [{ transform: place(start) }, { transform: place(end) }] : [
        { transform: place(start) },
        { transform: place(start, 0.92, -6 * lean), offset: 0.2 },
        { transform: place(middle, 1.15, 8 * lean), offset: 0.65 },
        { transform: place(end) }
      ], 650, { easing: "ease-in" });
      burst([end[0], end[1] + tile * 0.4], 10, "dust", 1.1, 500);
      await shake(7, 260);

      for (const { name, element, at } of victims) {
        burst(end, 12, "blood", 1.5, 650);
        caption(`${name} is devoured!`, "danger", move.monsterType);
        await Promise.all([
          run.play(monster, [1, 1.3, 0.95, 1.22, 1].map(scale => ({ transform: place(end, scale) })), 560),
          run.play(element, calm ? [{ opacity: 1 }, { opacity: 0 }] : [
            { transform: place(at), opacity: 1 },
            { transform: place(end, 1.3, 160), opacity: 1, offset: 0.4 },
            { transform: place(end, 0.1, 540), opacity: 0 }
          ], 480)
        ]);
        await run.wait(900);
      }
      await Promise.all([
        run.play(monster, [{ transform: place(end) }, { transform: place(rest, spot.width / MONSTER_TILES) }], 350),
        run.play(shade, [{ opacity: 0.5 }, { opacity: 0 }], 350)
      ]);
    }

    async function playGoal(goal: DworfGoalEvent) {
      const card = find("card");
      const prize = find("prize");
      const glow = find("glow");
      const rays = find("rays");
      const title = find("title");
      const gold = goal.goal === "gold";
      const home = center(goal.cell);
      const tiny = 1 / REVEAL_TILES;
      // On narrow screens only part of the board is visible, so use the middle of that part.
      const width = Math.min(root.clientWidth, view.clientWidth);
      const left = Math.min(Math.max(0, view.scrollLeft), root.clientWidth - width);
      const middle: Point = [left + width / 2, root.clientHeight * 0.45];
      title.style.left = `${left}px`;
      title.style.width = `${width}px`;
      title.style.fontSize = `${Math.min(tile * 0.65, width / 17)}px`;
      card.style.transform = place(home, tiny);
      rays.style.transform = place(middle);
      board.scrollIntoView({ block: "nearest", inline: "nearest", behavior: calm ? "auto" : "smooth" });

      caption("The tunnel reaches a goal…", "plain");
      await run.wait(350);
      await run.play(shade, [{ opacity: 0 }, { opacity: 0.9 }], 550);
      run.start(glow, [{ opacity: 0 }, { opacity: 0.7 }], 800);
      await run.play(card, calm ? [{ transform: place(middle), opacity: 0 }, { transform: place(middle), opacity: 1 }] : [
        { transform: place(home, tiny) },
        { transform: place(home, tiny * 1.5), offset: 0.3 },
        { transform: place(middle, 1.06), offset: 0.85 },
        { transform: place(middle) }
      ], 900);
      if (calm) await run.wait(600);
      else {
        run.start(glow, [0.5, 1, 0.5, 1, 0.7, 1].map(opacity => ({ opacity })), 1200);
        const wobble = Array.from({ length: 17 }, (_, step) => ({ transform: place(middle, 1 + step * 0.006, step < 16 ? (step % 2 ? 1 : -1) * step * 0.45 : 0) }));
        await run.play(card, wobble, 1200, { easing: "linear" });
      }

      const turned = (x: number, scale: number) => `${place(middle, scale)} scaleX(${x})`;
      await run.play(card, calm ? [{ opacity: 1 }, { opacity: 0 }] : [{ transform: turned(1, 1.1) }, { transform: turned(0.02, 1.2) }], 200, { easing: "ease-in" });
      card.classList.add("open", goal.goal);
      caption(gold ? "The explorers found the gold!" : "The tunnel opens a monster's lair!", gold ? "win" : "danger", goal.monsterType);
      run.start(rays, [{ opacity: 0 }, { opacity: 1 }], 400);
      if (!calm) run.start(rays, [{ transform: place(middle) }, { transform: place(middle, 1, 60) }], 4500, { easing: "linear" });
      burst(middle, gold ? 34 : 26, gold ? "coin" : "rubble", gold ? 5.2 : 4.4, gold ? 1500 : 1000);
      await run.play(card, calm ? [{ opacity: 0 }, { opacity: 1 }] : [
        { transform: turned(0.02, 1.2) },
        { transform: turned(1, 1.25), offset: 0.6 },
        { transform: turned(1, 1.05) }
      ], 360, { easing: "ease-out" });
      if (!gold) shake(9, 420).catch(() => undefined);
      await run.play(title, [{ opacity: 0, transform: "scale(.6)" }, { opacity: 1, transform: "scale(1.08)", offset: 0.7 }, { opacity: 1, transform: "none" }], 320);
      if (!gold && !calm) await run.play(prize, [0, -8, 8, -6, 6, 0].map(turn => ({ transform: `scale(${turn ? 1.22 : 1}) rotate(${turn}deg)` })), 600);
      await run.wait(gold ? 1700 : 700);

      run.start(title, [{ opacity: 1 }, { opacity: 0 }], 250);
      run.start(rays, [{ opacity: 1 }, { opacity: 0 }], 400);
      run.start(glow, [{ opacity: 1 }, { opacity: 0 }], 500);
      await Promise.all([
        run.play(card, calm ? [{ opacity: 1 }, { opacity: 0 }] : [{ transform: place(middle, 1.05) }, { transform: place(home, tiny) }], 600),
        run.play(shade, [{ opacity: 0.9 }, { opacity: 0 }], 600)
      ]);
    }

    (event.type === "move" ? playMove(event) : playGoal(event)).then(() => onDone(event.id), error => {
      if (error instanceof Stopped) return;
      // A broken animation must never block the game.
      console.error("Dworf animation failed.", error);
      onDone(event.id);
    });
    return () => {
      run.stop();
      resized.disconnect();
      window.removeEventListener("scroll", follow, true);
      window.removeEventListener("resize", follow);
      bits.replaceChildren();
    };
  }, []);

  return (
    <div className="dworf-fx-stage" aria-hidden="true">
    <div className="dworf-fx-shade" />
    <div ref={layer} className="dworf-fx" onClick={onSkip} title="Click to skip">
      {event.type === "move" ? (
        <>
          <svg className="dworf-fx-arrow" viewBox="-50 -50 100 100"><path d="M-17 0H17M2-15L17 0 2 15" stroke="#0a1216" strokeWidth="15" /><path d="M-17 0H17M2-15L17 0 2 15" stroke="#ff6a4a" strokeWidth="7" /></svg>
          {event.killed.map(id => <span key={id} className="dworf-fx-dwarf"><Avatar avatar={avatars[id] ?? defaultAvatar(id)} size={48} /></span>)}
          <img className="dworf-fx-monster" src={monsterImage(event.monsterType)} alt="" />
        </>
      ) : (
        <>
          <div className={`dworf-fx-rays ${event.goal}`} />
          <div className="dworf-fx-card">
            <div className="dworf-fx-glow" />
            <div className="dworf-fx-face">
              <span className="dworf-fx-hidden">?</span>
              <span className="dworf-fx-prize">{event.monsterType ? <img src={monsterImage(event.monsterType)} alt="" /> : <svg viewBox="22 46 56 42"><GoldPile /></svg>}</span>
            </div>
          </div>
          <div className={`dworf-fx-title ${event.goal}`}>{event.monsterType ? `The ${event.monsterType} awakens!` : "Gold!"}</div>
        </>
      )}
      <div className="dworf-fx-bits" />
    </div>
    </div>
  );
}
