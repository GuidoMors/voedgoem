import { useSyncExternalStore } from "react";

// Animations never hold up the game: the screen already is in its new state, and an animation only shows how it got there.
// Any click or key finishes everything that is still moving, and also does what it was meant to do.

export type MotionLevel = "full" | "quick" | "off";
export const MOTION_LEVELS: { id: MotionLevel; label: string }[] = [{ id: "full", label: "Full" }, { id: "quick", label: "Quick" }, { id: "off", label: "Off" }];
const KEY = "kin-animations";

const isLevel = (value: unknown): value is MotionLevel => MOTION_LEVELS.some(level => level.id === value);
function read(): MotionLevel {
  try {
    const saved = localStorage.getItem(KEY);
    if (isLevel(saved)) return saved;
  } catch { /* Without storage the choice lasts until the page is reloaded. */ }
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches ? "off" : "full";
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
