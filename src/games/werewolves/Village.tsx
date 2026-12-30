import { memo, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { Person } from "../../avatar/Avatar";
import { HOUSES, SNOWFIELD_DEEP, fitVillage, houseLabel, seatRing, type VillageSize } from "./art";
import { iconUrl, roleName } from "./logic";
import { FLAT_COLORS, MARK_COLORS, markPaths, signSpot, type Mark, type MarkColor } from "./marks";
import { useSeatDrag, type SeatDrag } from "./seating";
import type { WerewolvesFaction, WerewolvesRoleId, WerewolvesSnapshot } from "./types";

/** A role's symbol in the colour of the text around it. */
export function RoleIcon({ snapshot, role, size = 24 }: { snapshot: WerewolvesSnapshot; role?: WerewolvesRoleId | null; size?: number }) {
  const info = snapshot.roleCatalog.find(item => item.id === role);
  if (!info) return null;
  const mask = `url("${iconUrl(info.icon)}")`;
  return <span className="ww-icon" aria-hidden="true" style={{ width: size, height: size, maskImage: mask, WebkitMaskImage: mask }} />;
}

export interface HouseView {
  id: string;
  name: string;
  shape: number;
  alive: boolean;
  marks: Mark[];
  isYou?: boolean;
  disconnected?: boolean;
  /** The light behind the windows; normal when left out. */
  windows?: "wolf" | "ghost" | "dark";
  /** A role whose symbol hangs on the house, because it looked at this player. */
  sign?: WerewolvesRoleId;
  role?: WerewolvesRoleId | null;
  faction?: WerewolvesFaction;
  status?: { text: string; tone: "red" | "orange" | "green" | "gold" | "plain" };
  /**
   * From soft yellow to a strong glow that runs from yellow to orange.
   * can: you can choose this; suspect: on trial; other-1 to other-3: the more of the pack chose it, the stronger;
   * turn: this player acts now; on: chosen by you, which also pops out.
   * Apart from that scale: lynch is red, won is gold, tip is blue and spared is a faint green.
   */
  glow?: "can" | "suspect" | "other-1" | "other-2" | "other-3" | "turn" | "on" | "lynch" | "won" | "tip" | "spared";
  size?: "big" | "small";
  victim?: boolean;
  /** Whether it counts as pressed; by default when chosen by you. */
  pressed?: boolean;
  /** What a screen reader says besides the name. */
  facts: string[];
  onPick?: () => void;
  /** Started by a verb when the house can be chosen, e.g. "Spare". */
  verb?: string;
  /** The place around the village, when some places are free; by default the houses follow each other. */
  place?: number;
  /** Makes the name a button of its own, beside what the house does. */
  onName?: () => void;
}

const HouseArt = memo(function HouseArt({ shape, marks, signUrl, lightDelay }: { shape: number; marks: string; signUrl?: string; lightDelay: number }) {
  const house = HOUSES[shape];
  const paths = markPaths(marks ? marks.split(" ") as Mark[] : [], shape);
  const sign = signSpot(shape);
  return <svg className="ww-house-art" aria-hidden="true" viewBox="0 0 120 104">
    <ellipse className="ww-shade" cx="62" cy="100" rx="56" ry="6" />
    <path className="ww-wall" d={house.wall} />
    <path className="ww-roof" d={house.roof} />
    <path className="ww-door" d={house.door} />
    <path className="ww-windows" d={house.win} style={{ "--light": lightDelay } as CSSProperties} />
    <path className="ww-snow" d={house.snow} />
    {(Object.keys(MARK_COLORS) as MarkColor[]).filter(color => paths[color]).map(color =>
      <path key={color} d={paths[color]} fill={MARK_COLORS[color]} {...FLAT_COLORS.includes(color) ? {} : { stroke: "#0b1427", strokeWidth: 1 }} />)}
    {signUrl && <>
      <circle cx={sign.x} cy={sign.y} r="13" fill="#ffffff" stroke="#0b1427" strokeWidth="1.5" />
      <image href={signUrl} x={sign.x - 8.5} y={sign.y - 8.5} width="17" height="17" />
    </>}
  </svg>;
});

function House({ snapshot, house, index, seat, x, y, drag, target, onPointerDown }: { snapshot: WerewolvesSnapshot; house: HouseView; index: number; /** Place along the ring, from 0 to 1. */ seat: number; x: number; y: number;
  /** While this house is being dragged. */
  drag?: SeatDrag;
  /** Another house is held over this one. */
  target?: boolean;
  onPointerDown?: (event: PointerEvent<HTMLElement>) => void;
}) {
  const { alive, glow, role, faction, status } = house;
  const className = ["ww-house", alive ? "" : "dead", glow ? `glow-${glow}` : "", house.size ?? "", house.windows ? `windows-${house.windows}` : "",
    house.isYou ? "you" : "", house.victim ? "victim" : "", onPointerDown ? "draggable" : "", drag && !drag.dropped ? "dragging" : "", target ? "target" : ""].filter(Boolean).join(" ");
  const signInfo = house.sign && snapshot.roleCatalog.find(item => item.id === house.sign);
  const style = { left: `${x}%`, top: `${y}%`, "--seat": seat, ...drag && !drag.dropped ? { translate: `${drag.dx}px ${drag.dy}px` } : {} } as CSSProperties;
  const facts = [...house.facts, role ? roleName(snapshot, role) : "", status?.text ?? ""].filter(Boolean);
  const label = `${house.onPick && house.verb ? `${house.verb} ` : ""}${house.isYou ? `${house.name} (you)` : house.name}${facts.length ? `, ${facts.join(", ")}` : ""}`;
  const content = <>
    <HouseArt shape={house.shape} marks={house.marks.join(" ")} signUrl={signInfo ? iconUrl(signInfo.icon) : undefined} lightDelay={(index * 7) % 18} />
    <Person id={house.id} name={house.name} size={26} isYou={house.isYou} disconnected={house.disconnected} />
    {role && <span className={`ww-role-bar ${faction ?? ""}`}><RoleIcon snapshot={snapshot} role={role} size={15} /><span>{roleName(snapshot, role)}</span></span>}
    {status && (!role || status.tone !== "plain") && <span className={`ww-status ${status.tone}`}>{status.text}</span>}
  </>;
  if (house.onPick && house.onName) return <div role="group" className={`${className} split`} style={style} aria-label={house.name} onPointerDown={onPointerDown}>
    {content}
    <button type="button" className="ww-house-hit" aria-label={label} onClick={house.onPick} />
    <button type="button" className="ww-name-hit" aria-label={`Select ${house.name}`} title={`Select ${house.name}`} aria-pressed={!!house.pressed} onClick={house.onName} />
  </div>;
  return house.onPick
    ? <button type="button" className={className} style={style} aria-label={label} aria-pressed={house.pressed ?? glow === "on"} onClick={house.onPick} onPointerDown={onPointerDown}>{content}</button>
    : <div role="group" className={className} style={style} aria-label={label} onPointerDown={onPointerDown}>{content}</div>;
}

const RINGS = 9;
const FIRELIT_RINGS = 5;

/** The rings in the snow; at night the fire lights the inner ones. They lie on the ground, so they pass behind the trees. */
const Rings = memo(function Rings({ size }: { size: VillageSize }) {
  const id = useId();
  const { width, height } = size;
  const phone = width < 500;
  const innerY = phone ? 112 : 78;
  const fireY = height / 2 + (phone ? -6 : 14);
  const rings = Array.from({ length: RINGS }, (_, i) => ({
    cx: width / 2, cy: height / 2,
    rx: Math.round(98 + (width * .496 - 98) * i / (RINGS - 1)), ry: Math.round(innerY + (height * .496 - innerY) * i / (RINGS - 1)),
    strokeWidth: i % 2 ? 2.4 : 3, strokeDasharray: [26 + i * 5, 14, 60 - i * 3, 18, 9, 22].join(" "), strokeDashoffset: i * 37
  }));
  return <svg className="ww-rings" aria-hidden="true" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
    <defs>
      <clipPath id={`${id}snow`}><path transform={`translate(${width / 2 - 1200} -152)`} d={SNOWFIELD_DEEP} /></clipPath>
      <radialGradient id={`${id}glow`}>
        <stop offset="0" stopColor="#ffb04a" stopOpacity=".95" /><stop offset=".28" stopColor="#ff8534" stopOpacity=".62" />
        <stop offset=".62" stopColor="#f2682c" stopOpacity=".22" /><stop offset="1" stopColor="#f2682c" stopOpacity="0" />
      </radialGradient>
    </defs>
    <g className="ww-fire-only ww-grows" style={{ transformOrigin: `${width / 2}px ${fireY}px` }}>
      <ellipse className="ww-glow" cx={width / 2} cy={fireY} rx={phone ? 125 : 170} ry={phone ? 92 : 100} fill={`url(#${id}glow)`} />
    </g>
    <g clipPath={`url(#${id}snow)`}>
      {rings.map((ring, i) => <ellipse key={i} className="ww-ring" style={{ "--ring": i } as CSSProperties} {...ring} />)}
      {rings.slice(0, FIRELIT_RINGS).map((ring, i) => <ellipse key={`lit-${i}`} className="ww-ring lit" style={{ "--ring": i } as CSSProperties} {...ring} />)}
    </g>
  </svg>;
});

const Fire = () => <svg className="ww-fire" aria-hidden="true" viewBox="0 0 80 92">
  <path fill="#0b1427" d="M8 78 L70 88 L71 82 L10 72Z" /><path fill="#0b1427" d="M72 78 L10 88 L9 82 L70 72Z" />
  <path fill="#f26a2a" d="M40 2 Q46 22 60 34 Q72 46 66 64 Q60 80 40 80 Q18 80 14 62 Q11 46 24 36 Q24 46 31 48 Q28 24 40 2Z" />
  <path fill="#ffd35a" d="M42 34 Q44 46 52 54 Q57 66 50 73 Q44 78 37 77 Q27 75 27 64 Q27 56 34 52 Q35 58 39 59 Q37 46 42 34Z" />
</svg>;

const Bell = () => <svg className="ww-bell" aria-hidden="true" viewBox="0 0 80 92">
  <path className="ww-bell-frame" d="M10 88 V14 H4 V8 H76 V14 H70 V88 H64 V14 H16 V88Z M36 14 H44 V24 H36Z" />
  <path className="ww-bell-bronze" d="M40 22 Q56 24 57 46 Q58 56 63 60 H17 Q22 56 23 46 Q24 24 40 22Z M35 62 H45 Q45 69 40 69 Q35 69 35 62Z" />
</svg>;

/** The houses around the campfire (at night) or the town bell (by day, and in the lobby). */
export function Village({ snapshot, houses, tags = false, freePlots = 0, onPlot, plotVerb, onMove, children }: {
  snapshot: WerewolvesSnapshot;
  houses: HouseView[];
  /** Whether roles and statuses can stand below the names. */
  tags?: boolean;
  /** Seats nobody has taken yet. */
  freePlots?: number;
  onPlot?: (place: number) => void;
  /** What picking a free place does, e.g. "Move to". */
  plotVerb?: string;
  /** Lets the viewer drag houses to another place. */
  onMove?: (id: string, place: number) => void;
  children?: ReactNode;
}) {
  const count = houses.length + freePlots;
  const yard = useRef<HTMLDivElement>(null);
  const [space, setSpace] = useState({ width: 852, height: 700 });
  useLayoutEffect(() => {
    const element = yard.current!;
    const measure = () => {
      const next = { width: element.clientWidth, height: element.clientHeight };
      if (next.width && next.height) setSpace(now => now.width === next.width && now.height === next.height ? now : next);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const size = useMemo(() => fitVillage(count, space, tags), [count, space, tags]);
  const { width, height, house: houseSize } = size;
  const spots = useMemo(() => seatRing(count, size).map(({ x, y }) => ({ x: (x + width / 2) / width * 100, y: (y + height / 2) / height * 100 })), [count, size, width, height]);
  const places = houses.map((house, index) => house.place ?? index);
  const free = Array.from({ length: count }, (_, place) => place).filter(place => !places.includes(place));
  const { drag, start, swallowClick } = useSeatDrag(spots, houses.map((house, index) => `${places[index]}:${house.id}`).join(" "), onMove);
  const over = drag && !drag.dropped ? drag.place : null;
  return <div className="ww-yard" ref={yard}><section className={`ww-village${drag && !drag.dropped ? " moving" : ""}${houseSize < 48 ? " tight" : ""}`} aria-label="Village" style={{ maxWidth: width, height, "--house": `${houseSize}px`, "--name": `${houseLabel(houseSize, tags).name}px` } as CSSProperties} onClickCapture={swallowClick}>
    <Rings size={size} />
    <div className="ww-center" style={{ zoom: Math.min(1, Math.max(.6, Math.min(height / 460, width / 340))) }}>
      <div className="ww-hearth">
        <div className="ww-bell-only ww-grows"><Bell /></div>
        <div className="ww-fire-only ww-grows"><Fire /></div>
      </div>
      {children}
    </div>
    {houses.map((house, index) => {
      const held = drag?.id === house.id ? drag : undefined;
      // A dropped house already stands at its new place while the server moves the others.
      const place = held?.dropped && held.place !== null ? held.place : places[index];
      return <House key={house.id} snapshot={snapshot} house={house} index={index} seat={place / count} x={spots[place].x} y={spots[place].y}
        drag={held} target={!held && over === places[index]} onPointerDown={onMove && (event => start(event, house.id, places[index]))} />;
    })}
    {free.map(place => {
      const style = { left: `${spots[place].x}%`, top: `${spots[place].y}%`, "--seat": place / count } as CSSProperties;
      const className = `ww-house ww-plot${over === place ? " target" : ""}`;
      const content = <>
        <svg className="ww-house-art" aria-hidden="true" viewBox="0 0 120 104"><path d="M26 100 V58 L12 60 L60 14 L108 60 L94 58 V100Z" /></svg>
        <span>Free</span>
      </>;
      return onPlot
        ? <button key={`free-${place}`} type="button" className={className} style={style} aria-label={`${plotVerb ?? "Choose"} free seat ${place + 1}`} onClick={() => onPlot(place)}>{content}</button>
        : <div key={`free-${place}`} className={className} style={style}>{content}</div>;
    })}
  </section></div>;
}
