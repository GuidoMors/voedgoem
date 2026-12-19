import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { FOREST_BACK, FOREST_FRONT, SNOWFIELD } from "./art";
import type { TimeOfDay } from "./logic";

/** How long nightfall and daybreak take. The stylesheet uses the same value as --ww-turn. */
export const TURN_SECONDS = 4;

type Layout = "wide" | "tablet" | "phone";
const WIDE = "(min-width: 1101px)";
const PHONE = "(max-width: 760px)";
/** Where the top bar becomes a hamburger menu, in the shared stylesheet. */
const MENU = "(max-width: 700px)";
const matches = (query: string) => typeof window !== "undefined" && !!window.matchMedia?.(query).matches;
const currentLayout = (): Layout => matches(PHONE) ? "phone" : matches(WIDE) || typeof window === "undefined" || !window.matchMedia ? "wide" : "tablet";

/** wide has columns beside the village; tablet and phone have a bar with buttons at the bottom instead. */
export function useLayout(): Layout {
  const [layout, setLayout] = useState<Layout>(currentLayout);
  useLayoutEffect(() => {
    const queries = [window.matchMedia(WIDE), window.matchMedia(PHONE)];
    const update = () => setLayout(currentLayout());
    queries.forEach(query => query.addEventListener("change", update));
    return () => queries.forEach(query => query.removeEventListener("change", update));
  }, []);
  return layout;
}

/** Whether the site menu is behind the hamburger button. */
export function useHamburgerMenu(): boolean {
  const [on, setOn] = useState(() => matches(MENU));
  useLayoutEffect(() => {
    const query = window.matchMedia(MENU);
    const update = () => setOn(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return on;
}

interface Sky { time: TimeOfDay; word: string; /** The word on the disc that is going down. */ oldWord: string; turn: number; moving: boolean; risen: boolean }

/** Follows the time of day; when it changes, the sun and the moon turn around the village and the colours follow. */
function useSky(time: TimeOfDay, word: string): Sky {
  const [sky, setSky] = useState<Sky>({ time, word, oldWord: word, turn: time === "night" ? 180 : 0, moving: false, risen: true });
  const shown = useRef({ time, word });
  const timers = useRef<number[]>([]);

  useLayoutEffect(() => {
    document.body.dataset.wwTime = time;
    const before = shown.current;
    shown.current = { time, word };
    if (before.time === time) {
      if (before.word !== word) setSky(current => ({ ...current, word }));
      return;
    }
    const calm = matches("(prefers-reduced-motion: reduce)");
    const length = calm ? 0 : TURN_SECONDS * 1000;
    timers.current.forEach(timer => window.clearTimeout(timer));
    document.body.dataset.wwTurning = time === "night" ? "dusk" : "dawn";
    setSky(current => ({ time, word, oldWord: before.word, turn: current.turn + 180, moving: true, risen: false }));
    timers.current = [
      window.setTimeout(() => setSky(current => ({ ...current, risen: true })), calm ? 300 : length * .675),
      window.setTimeout(() => {
        delete document.body.dataset.wwTurning;
        setSky(current => ({ ...current, moving: false }));
      }, calm ? 310 : length * (time === "night" ? 1.275 : 1.02))
    ];
  }, [time, word]);
  useLayoutEffect(() => () => {
    timers.current.forEach(timer => window.clearTimeout(timer));
    timers.current = [];
    delete document.body.dataset.wwTime;
    delete document.body.dataset.wwTurning;
  }, []);
  return sky;
}

const Glow = ({ className }: { className: string }) => <div className={`ww-sky-glow ${className}`}><span /><span /><span /></div>;

/** The snowy landscape that fills the page behind the village, with the sun or the moon. */
export function Scene({ time, word, className = "", sunset = false, children }: {
  time: TimeOfDay;
  word: string;
  className?: string;
  /** Evening in the lobby: the sun still stands above the night colours. */
  sunset?: boolean;
  children: (disc: ReactNode) => ReactNode;
}) {
  const sky = useSky(time, word);
  const sun = sunset || sky.time === "day";
  const wordClass = (text: string) => text.length > 7 || text === "The end" ? "long" : "";
  const disc = <div className={`ww-disc ww-disc-front ${sun ? "sun" : "moon"}${sky.risen ? " risen" : ""}`}><h1 className={wordClass(sky.word)}>{sky.word}</h1></div>;
  const wheel = (kind: "sun" | "moon", turn: number) => {
    const up = (kind === "sun") === (sky.time === "day");
    const text = up ? sky.word : sky.oldWord;
    return <div className={`ww-wheel ${kind}`} style={{ transform: `rotate(${turn}deg)` }}>
      <div className={`ww-disc ${kind}`} style={{ transform: `rotate(${-turn}deg)` }}><span className={wordClass(text)}>{text}</span></div>
    </div>;
  };
  return <div className={`ww-scene ${className}`} style={{ "--ww-turn": `${TURN_SECONDS}s` } as CSSProperties}>
    <div className={`ww-sky${sunset ? " evening" : ""}`} aria-hidden="true">
      {sunset ? <Glow className="sunset" /> : sky.moving && <><Glow className="sunset" /><Glow className="sunrise" /></>}
      {!sunset && <>{wheel("sun", sky.turn)}{wheel("moon", sky.turn + 180)}</>}
      <svg className="ww-land" viewBox="-2400 0 7200 400"><path className="back" d={FOREST_BACK} /><path className="front" d={FOREST_FRONT} /><path className="ground" d={SNOWFIELD} /></svg>
      <div className="ww-ground" />
    </div>
    {children(disc)}
  </div>;
}
