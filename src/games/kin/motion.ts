import { useSyncExternalStore } from "react";
import { Timeline } from "./timeline";

// Animations never hold up the game: the screen already is in its new state, and an animation only shows how it got there.
// Any click or key finishes everything that is still moving, and also does what it was meant to do.

export type MotionLevel = "full" | "quick" | "off";
export const MOTION_LEVELS: { id: MotionLevel; label: string }[] = [{ id: "full", label: "Full" }, { id: "quick", label: "Quick" }, { id: "off", label: "Off" }];
const KEY = "kin-animations";

const calm = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const isLevel = (value: unknown): value is MotionLevel => MOTION_LEVELS.some(level => level.id === value);
function read(): MotionLevel {
  try {
    const saved = localStorage.getItem(KEY);
    if (isLevel(saved)) return saved;
  } catch { /* Without storage the choice lasts until the page is reloaded. */ }
  return calm() ? "off" : "full";
}
let level: MotionLevel | null = null;
export const motionLevel = () => level ??= read();
// How fast animations go; 0 is not at all.
export const motionRate = () => ({ full: 1, quick: 2, off: 0 })[motionLevel()];

const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
export function setMotionLevel(next: MotionLevel) {
  level = next;
  try { localStorage.setItem(KEY, next); } catch { /* See above. */ }
  if (next === "off") finishMotion();
  for (const listener of [...listeners]) listener();
}
export const useMotionLevel = () => useSyncExternalStore(subscribe, motionLevel);

// Background life: waving banners, smoke, clouds, birds and glittering water. It has a switch of its own, because it never stops.
const LIFE_KEY = "kin-background-life";
let life: boolean | null = null;
export function lifeOn(): boolean {
  if (life !== null) return life;
  try {
    const saved = localStorage.getItem(LIFE_KEY);
    if (saved) return life = saved === "on";
  } catch { /* See above. */ }
  return life = !calm();
}
export function setLife(on: boolean) {
  life = on;
  try { localStorage.setItem(LIFE_KEY, on ? "on" : "off"); } catch { /* See above. */ }
  for (const listener of [...listeners]) listener();
}
export const useLife = () => useSyncExternalStore(subscribe, lifeOn);

// What is moving now, as the functions that finish it.
const moving = new Set<() => void>();
export function finishMotion() { for (const finish of [...moving]) finish(); }

// Registers something that moves. Call the returned function when it has ended.
export function track(finish: () => void): () => void {
  moving.add(finish);
  if (moving.size === 1) {
    window.addEventListener("pointerdown", finishMotion, true);
    window.addEventListener("keydown", finishMotion, true);
  }
  return () => {
    if (!moving.delete(finish) || moving.size > 0) return;
    window.removeEventListener("pointerdown", finishMotion, true);
    window.removeEventListener("keydown", finishMotion, true);
  };
}

// Moves elements of the page. `done` is called once, when all have ended or were skipped; the returned function stops it without `done`.
export function play(steps: { element: Element; frames: Keyframe[]; ms: number; delay?: number; easing?: string; then?: () => void }[], done?: () => void): () => void {
  const rate = motionRate();
  if (!rate || steps.length === 0) {
    for (const step of steps) step.then?.();
    done?.();
    return () => {};
  }
  let left = steps.length;
  const running = steps.map(({ element, frames, ms, delay = 0, easing = "linear", then }) => {
    const animation = element.animate(frames, { duration: ms / rate, delay: delay / rate, easing, fill: "backwards" });
    let over = false;
    const end = () => {
      if (over) return;
      over = true;
      animation.cancel();
      then?.();
      if (--left === 0) { release(); done?.(); }
    };
    animation.onfinish = end;
    return { end, stop: () => { over = true; animation.cancel(); } };
  });
  const release = track(() => { for (const one of running) one.end(); });
  return () => {
    release();
    for (const one of running) one.stop();
  };
}

// Plays a timeline that `build` fills. `done` hears whether it was skipped; the returned function stops it without `done`.
export function perform(build: (time: Timeline) => void, done?: (skipped: boolean) => void): () => void {
  const time = new Timeline();
  build(time);
  if (!motionRate()) { time.finish(); done?.(false); return () => {}; }
  let frame = 0, last = performance.now();
  const end = (skipped: boolean) => { cancelAnimationFrame(frame); release(); done?.(skipped); };
  const release = track(() => { time.finish(); end(true); });
  const tick = (now: number) => {
    try { time.advance(Math.max(0, now - last) * (motionRate() || 1)); }
    catch (error) { console.error("Kin: an animation stopped", error); time.clear(); }
    last = Math.max(last, now);
    if (time.busy) frame = requestAnimationFrame(tick);
    else end(false);
  };
  time.advance(0);
  frame = requestAnimationFrame(tick);
  return () => { cancelAnimationFrame(frame); release(); };
}
