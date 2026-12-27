import { useEffect, useRef, type PointerEvent, type RefObject } from "react";

const DRAG_THRESHOLD = 6;
// On a touch screen a short swipe scrolls the court; holding a card picks it up.
const HOLD_MS = 320;
const EDGE = 70;

interface Drag {
  element: HTMLElement; id: number; from: number; to: number; startX: number; startY: number; x: number;
  scroll: number; maxScroll: number; touch: boolean; active: boolean; timer: number; frame: number;
  boxes: { left: number; right: number }[]; zoom: number;
}

// Lets the player drag the first `keys.length` children of a row to another place. The cards make room while one is dragged.
export function useReorder(row: RefObject<HTMLElement | null>, keys: readonly string[], onOrder: (keys: string[]) => void) {
  const drag = useRef<Drag | null>(null);
  const swallow = useRef(false);
  const latest = useRef({ keys, onOrder });
  latest.current = { keys, onOrder };

  const cards = () => [...row.current?.children ?? []].slice(0, latest.current.keys.length) as HTMLElement[];
  const moved = (current: Drag) => current.x - current.startX + ((row.current?.scrollLeft ?? 0) - current.scroll) * current.zoom;

  const draw = (current: Drag) => {
    const own = current.boxes[current.from];
    // The card stays between the first and the last one, so that it does not make the row wider.
    const by = Math.max(current.boxes[0].left - own.left, Math.min(current.boxes[current.boxes.length - 1].right - own.right, moved(current)));
    const middle = (own.left + own.right) / 2 + by;
    // A card makes room when the dragged one covers half of it.
    const half = (own.right - own.left) / 2 - 1;
    current.to = current.boxes.filter((box, i) => i !== current.from && (box.left + box.right) / 2 < middle + (i > current.from ? half : -half)).length;
    const gap = current.boxes.length > 1 ? current.boxes[1].left - current.boxes[0].right : 0;
    const room = (own.right - own.left + gap) / current.zoom;
    cards().forEach((card, i) => {
      if (i === current.from) card.style.translate = `${by / current.zoom}px`;
      else card.style.translate = i > current.from && i <= current.to ? `${-room}px` : i < current.from && i >= current.to ? `${room}px` : "";
    });
  };

  const begin = (current: Drag) => {
    current.active = true;
    current.boxes = cards().map(card => { const { left, right } = card.getBoundingClientRect(); return { left, right }; });
    current.zoom = current.element.getBoundingClientRect().height / current.element.offsetHeight || 1;
    current.scroll = row.current!.scrollLeft;
    current.maxScroll = row.current!.scrollWidth - row.current!.clientWidth;
    row.current!.classList.add("reordering");
    current.element.classList.add("dragged");
    row.current!.setPointerCapture(current.id);
    // Near the edge of the row it scrolls, to reach the cards that do not fit.
    const tick = () => {
      if (drag.current !== current || !row.current) return;
      const { left, right } = row.current.getBoundingClientRect();
      const step = current.x < left + EDGE ? -16 : current.x > right - EDGE ? 16 : 0;
      if (step) { const before = row.current.scrollLeft; row.current.scrollLeft = Math.max(0, Math.min(current.maxScroll, before + step)); if (row.current.scrollLeft !== before) draw(current); }
      current.frame = requestAnimationFrame(tick);
    };
    current.frame = requestAnimationFrame(tick);
    draw(current);
  };

  const end = (commit: boolean) => {
    const current = drag.current;
    drag.current = null;
    if (!current) return;
    window.clearTimeout(current.timer);
    cancelAnimationFrame(current.frame);
    if (!current.active) return;
    row.current?.classList.remove("reordering");
    current.element.classList.remove("dragged");
    for (const card of cards()) card.style.translate = "";
    // The click that follows letting go must not pick or open the card.
    swallow.current = true;
    window.setTimeout(() => { swallow.current = false; }, 0);
    if (!commit || current.to === current.from) return;
    const next = [...latest.current.keys];
    next.splice(current.to, 0, ...next.splice(current.from, 1));
    latest.current.onOrder(next);
  };
  const stop = useRef(end);
  stop.current = end;

  useEffect(() => {
    const element = row.current;
    // Stops the browser from scrolling once a card was picked up by holding it.
    const onTouch = (event: TouchEvent) => { if (drag.current?.active) event.preventDefault(); };
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape" && drag.current?.active) { event.stopImmediatePropagation(); stop.current(false); } };
    element?.addEventListener("touchmove", onTouch, { passive: false });
    window.addEventListener("keydown", onKey, true);
    return () => { element?.removeEventListener("touchmove", onTouch); window.removeEventListener("keydown", onKey, true); stop.current(false); };
  }, [row]);

  // The number or kind of cards changed while one was dragged: the measured places are no longer right.
  const sign = keys.join("|");
  useEffect(() => () => stop.current(false), [sign]);

  return {
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      swallow.current = false;
      if (event.button !== 0 || !event.isPrimary || latest.current.keys.length < 2) return;
      const from = cards().findIndex(card => card.contains(event.target as Node));
      if (from < 0) return;
      const touch = event.pointerType === "touch";
      const current: Drag = { element: cards()[from], id: event.pointerId, from, to: from, startX: event.clientX, startY: event.clientY, x: event.clientX, scroll: 0, maxScroll: 0, touch, active: false, timer: 0, frame: 0, boxes: [], zoom: 1 };
      drag.current = current;
      if (touch) current.timer = window.setTimeout(() => { if (drag.current === current) begin(current); }, HOLD_MS);
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      const current = drag.current;
      if (!current || current.id !== event.pointerId) return;
      if (!current.active && event.buttons === 0) { end(false); return; }
      current.x = event.clientX;
      if (current.active) { draw(current); return; }
      if (Math.hypot(event.clientX - current.startX, event.clientY - current.startY) < DRAG_THRESHOLD) return;
      if (current.touch) end(false); else begin(current);
    },
    onPointerUp: (event: PointerEvent<HTMLElement>) => { if (drag.current?.id === event.pointerId) end(true); },
    onPointerCancel: () => end(false),
    // True once, for the click that ends a drag.
    dragged: () => swallow.current
  };
}
