import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";

export interface Spot { x: number; y: number }

/** The spot nearest to a point, or null when it is further away than `reach`. */
export function nearestSpot(spots: Spot[], x: number, y: number, reach: number): number | null {
  let nearest: number | null = null;
  let distance = reach;
  spots.forEach((spot, index) => {
    const away = Math.hypot(spot.x - x, spot.y - y);
    if (away <= distance) { nearest = index; distance = away; }
  });
  return nearest;
}

/** A mouse drags after moving this far; until then it is a click. */
const DRAG_START = 6;
/** A finger drags after resting this long on a house, so that swiping still scrolls the page. */
const HOLD_MS = 280;
/** How long a dropped house waits at its new place for the server. */
const DROP_WAIT_MS = 1500;

export interface SeatDrag {
  id: string;
  /** The place under the pointer. */
  place: number | null;
  dx: number;
  dy: number;
  /** Let go, but not yet confirmed by the server. */
  dropped: boolean;
}

/** Dragging houses to another place. `spots` are percentages of the village; `seating` changes whenever anyone moves. */
export function useSeatDrag(spots: Spot[], seating: string, onDrop?: (id: string, place: number) => void) {
  const [drag, setDrag] = useState<SeatDrag | null>(null);
  const latest = useRef({ spots, onDrop });
  latest.current = { spots, onDrop };
  const stop = useRef<(() => void) | null>(null);
  const justDragged = useRef(false);

  useEffect(() => () => stop.current?.(), []);
  // The server has answered: the house is where it belongs.
  useEffect(() => setDrag(current => current?.dropped ? null : current), [seating]);
  useEffect(() => {
    if (!drag?.dropped) return;
    const timer = window.setTimeout(() => setDrag(null), DROP_WAIT_MS);
    return () => window.clearTimeout(timer);
  }, [drag?.dropped]);

  const start = (event: ReactPointerEvent<HTMLElement>, id: string, from: number) => {
    justDragged.current = false;
    if (!onDrop || !event.isPrimary || event.button !== 0 || stop.current) return;
    const house = event.currentTarget;
    const village = house.parentElement!;
    const { pointerId, clientX, clientY } = event;
    const touch = event.pointerType !== "mouse";
    const page = { x: window.scrollX, y: window.scrollY };
    let dragging = false;
    let place: number | null = null;

    const show = (x: number, y: number) => {
      const box = village.getBoundingClientRect();
      const points = latest.current.spots.map(spot => ({ x: box.left + spot.x / 100 * box.width, y: box.top + spot.y / 100 * box.height }));
      place = nearestSpot(points, x, y, house.offsetWidth);
      setDrag({ id, place, dx: x - clientX + window.scrollX - page.x, dy: y - clientY + window.scrollY - page.y, dropped: false });
    };
    const begin = (x: number, y: number) => { dragging = true; justDragged.current = true; show(x, y); };
    const hold = touch ? window.setTimeout(() => begin(clientX, clientY), HOLD_MS) : 0;
    const end = () => {
      window.clearTimeout(hold);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("keydown", key, true);
      window.removeEventListener("touchmove", keepStill);
      window.removeEventListener("contextmenu", keepStill);
      stop.current = null;
    };
    const cancel = () => { end(); setDrag(null); };
    const move = (event: PointerEvent) => {
      if (event.pointerId !== pointerId) return;
      if (dragging) show(event.clientX, event.clientY);
      else if (Math.hypot(event.clientX - clientX, event.clientY - clientY) > DRAG_START) {
        if (touch) end(); else begin(event.clientX, event.clientY);
      }
    };
    const up = (event: PointerEvent) => {
      if (event.pointerId !== pointerId) return;
      end();
      if (!dragging) return;
      // The click follows at once, if there is one.
      window.setTimeout(() => { justDragged.current = false; }, 0);
      if (place === null || place === from) return setDrag(null);
      setDrag({ id, place, dx: 0, dy: 0, dropped: true });
      latest.current.onDrop?.(id, place);
    };
    const key = (event: KeyboardEvent) => { if (dragging && event.key === "Escape") { event.stopPropagation(); cancel(); } };
    // While a finger drags a house, the page must not scroll and no menu may open.
    const keepStill = (event: Event) => { if (dragging) event.preventDefault(); };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("keydown", key, true);
    window.addEventListener("touchmove", keepStill, { passive: false });
    window.addEventListener("contextmenu", keepStill);
    stop.current = end;
  };
  /** The click that ends a drag is not a choice. */
  const swallowClick = (event: { preventDefault(): void; stopPropagation(): void }) => {
    if (!justDragged.current) return;
    justDragged.current = false;
    event.preventDefault();
    event.stopPropagation();
  };
  return { drag, start, swallowClick };
}
