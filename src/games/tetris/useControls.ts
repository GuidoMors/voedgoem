import { useCallback, useEffect, useRef, type PointerEvent } from "react";
import type { Action } from "./core";

const KEYS: Record<string, Action> = {
  ArrowLeft: "left", ArrowRight: "right", ArrowDown: "down", ArrowUp: "rotate",
  a: "left", d: "right", s: "down", w: "rotate",
  x: "rotate", z: "rotateBack", " ": "hard"
};

// On the keyboard, moving and soft drop repeat at the player's own keyboard speed. Rotating and
// hard dropping repeat at half the usual speed of 30 per second, the same for everybody.
export const HOLD_DELAY_MS = 500;
export const MOVE_REPEAT_MS = 33;
export const SLOW_REPEAT_MS = 66;
const isSlow = (action: Action) => action === "hard" || action === "rotate" || action === "rotateBack";

// Keys belong to the page, not the game, while typing, in a pop-up such as chat, or in a browser shortcut.
export function isGameKey(event: Pick<KeyboardEvent, "ctrlKey" | "metaKey" | "altKey" | "target">) {
  if (event.ctrlKey || event.metaKey || event.altKey) return false;
  const target = event.target as Partial<Element> | null;
  return !target?.closest?.("input, textarea, select, [contenteditable], [role=dialog]");
}

// Listens to the keyboard and returns the handlers for the touch button of one action.
export function useControls(active: boolean, onAction: (action: Action) => void) {
  const callback = useRef(onAction);
  callback.current = onAction;
  const held = useRef<{ source: string; timer: number } | null>(null);

  const release = useCallback((source?: string) => {
    if (!held.current || (source && held.current.source !== source)) return;
    window.clearTimeout(held.current.timer);
    held.current = null;
  }, []);

  const hold = useCallback((source: string, action: Action) => {
    release();
    const repeat = () => {
      callback.current(action);
      if (held.current) held.current.timer = window.setTimeout(repeat, isSlow(action) ? SLOW_REPEAT_MS : MOVE_REPEAT_MS);
    };
    held.current = { source, timer: window.setTimeout(repeat, HOLD_DELAY_MS) };
  }, [release]);

  useEffect(() => {
    if (!active) return;
    const onDown = (event: KeyboardEvent) => {
      const action = KEYS[event.key.length === 1 ? event.key.toLowerCase() : event.key];
      if (!action || !isGameKey(event)) return;
      event.preventDefault();
      if (event.repeat && isSlow(action)) return;
      callback.current(action);
      if (event.repeat) return;
      if (isSlow(action)) hold(event.code, action);
      else release();
    };
    const onUp = (event: KeyboardEvent) => release(event.code);
    const stop = () => release();
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    window.addEventListener("blur", stop);
    // Opening chat or another field mid-hold must not leave the key running.
    window.addEventListener("focusin", stop);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", stop);
      window.removeEventListener("focusin", stop);
      release();
    };
  }, [active, hold, release]);

  return useCallback((action: Action) => {
    const source = `touch-${action}`;
    const stop = () => release(source);
    return {
      onPointerDown: (event: PointerEvent<HTMLButtonElement>) => {
        if (event.button !== 0) return;
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        callback.current(action);
        hold(source, action);
      },
      onPointerUp: stop,
      onPointerCancel: stop,
      onLostPointerCapture: stop,
      onContextMenu: (event: { preventDefault(): void }) => event.preventDefault(),
      // Screen readers and the Enter key click without a pointer.
      onClick: (event: { detail: number }) => { if (event.detail === 0) callback.current(action); }
    };
  }, [hold, release]);
}
