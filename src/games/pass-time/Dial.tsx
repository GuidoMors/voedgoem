import { useId, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { badNumberSpot, boundaryAngle, CARD, cardSpots, polar, RIM, symbolSpots } from "./layout";
import { RuleArt, ruleText } from "./rules";
import type { PassTimeCard, PassTimeClock, PassTimeRule } from "./types";

const point = (radius: number, angle: number) => polar(radius, angle).map(value => value.toFixed(1)).join(" ");
const wedges = [0, 1, 2, 3, 4, 5].map(segment => {
  const from = boundaryAngle(segment);
  return `M500 500L${point(RIM, from)}A${RIM} ${RIM} 0 0 1 ${point(RIM, from + 60)}Z`;
});
const ticks = Array.from({ length: 60 }, (_, i) => {
  const [x1, y1] = polar(i % 5 ? 359 : 352, i * 6);
  const [x2, y2] = polar(RIM, i * 6);
  return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} strokeWidth={i % 5 ? 2 : 6} />;
});
const SCROLLS = "M496 374C478 372 470 356 477 345C483 337 493 343 488 351M504 374C522 372 530 356 523 345C517 337 507 343 512 351";

/** Makes an SVG shape work like a button. */
const press = (action: () => void) => ({
  role: "button",
  tabIndex: 0,
  onClick: action,
  onKeyDown: (event: KeyboardEvent) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); action(); } }
});

function Hand({ boundary }: { boundary: number }) {
  // Counts on past a full circle, so the hand always turns the short way round.
  const turn = useRef(boundary);
  turn.current += ((boundary - turn.current) % 6 + 9) % 6 - 3;
  return <g className="pt-hand" style={{ transform: `rotate(${boundaryAngle(turn.current) + 90}deg)` }} aria-hidden="true">
    <path className="pt-hand-scroll-edge" d={SCROLLS} /><path className="pt-hand-scroll" d={SCROLLS} />
    <path d="M500 132L509 200H491Z" />
    <circle cx="500" cy="203" r="10" /><circle cx="484" cy="207" r="6" /><circle cx="516" cy="207" r="6" />
    <path fillRule="evenodd" d="M500 206C506 232 543 240 543 270C543 293 520 300 506 289L508 306H492L494 289C480 300 457 293 457 270C457 240 494 232 500 206ZM493 243C483 251 470 258 470 270C470 281 485 284 493 275ZM507 243C517 251 530 258 530 270C530 281 515 284 507 275Z" />
    <path d="M479 309Q500 299 521 309Q500 319 479 309Z" />
    <path d="M494 306H506L512 425H488Z" />
    <path d="M493 580H507L510 635H490Z" /><path d="M474 606A27 27 0 1 0 526 606A22 22 0 1 1 474 606Z" />
  </g>;
}

export function Dial({ clock, board, hand, cropped = false, badSegments = [], reveal, onSegment, openSegments = [], onBoundary }: {
  clock: PassTimeClock;
  board?: PassTimeCard[][];
  hand: number;
  /** Leaves out the space for cards around the rim. */
  cropped?: boolean;
  /** Colored red. With several, each gets its number in this list. */
  badSegments?: number[];
  /** Shows only these segments' cards and red color, plus the cards everyone already knew. Leave out to show all. */
  reveal?: { segments: number[]; known: ReadonlySet<string> };
  onSegment?: (segment: number) => void;
  /** The segments that take the selected card. The others turn grey. */
  openSegments?: number[];
  onBoundary?: (boundary: number) => void;
}) {
  const pattern = useId();
  const [tip, setTip] = useState<{ text: string; x: number; y: number } | null>(null);
  const global = clock.globalRules ?? [];
  const from = cropped ? 90 : 0;
  const box = 1000 - 2 * from;
  const revealed = (segment: number) => !reveal || reveal.segments.includes(segment);
  const open = (segment: number) => !!onSegment && openSegments.includes(segment);

  const symbol = (rule: PassTimeRule, spot: { x: number; y: number; rotate: number; size: number }, tipY: number, segment?: number): ReactNode => {
    const text = ruleText(rule);
    const show = () => setTip({ text, x: spot.x, y: tipY });
    const place = segment !== undefined && open(segment);
    return <g
      key={rule.id}
      className={`pt-dial-symbol${place ? " is-placing" : segment !== undefined && onSegment ? " is-closed" : ""}`}
      transform={`translate(${spot.x} ${spot.y}) rotate(${spot.rotate}) scale(${spot.size / 96}) translate(-48 -48)`}
      aria-label={text}
      {...press(() => { if (place) { setTip(null); onSegment!(segment); } else show(); })}
      onMouseEnter={show} onMouseLeave={() => setTip(null)} onFocus={show} onBlur={() => setTip(null)}
    ><rect width="96" height="96" fill="transparent" /><RuleArt rule={rule} /></g>;
  };

  const hub = global.length > 1 ? 128 : 93;
  return <div className={`pt-dial${cropped ? " is-cropped" : ""}${reveal ? " is-revealing" : ""}`}>
    <svg viewBox={`${from} ${from} ${box} ${box}`} role="group" aria-label={`${clock.name} clock`}>
      <defs>
        <pattern id={`${pattern}black`} width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="9" height="9" fill="#1d1b18" /><rect width="3" height="9" fill="#4a443a" /></pattern>
        <pattern id={`${pattern}white`} width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="9" height="9" fill="#fffef9" /><rect width="3" height="9" fill="#cfc9b6" /></pattern>
      </defs>
      <circle cx="500" cy="500" r="402" fill="#3b2113" /><circle cx="500" cy="500" r="393" fill="#7d5c22" />
      <circle cx="500" cy="500" r="389" fill="#c99f4e" /><circle cx="500" cy="500" r="370" fill="#7d5c22" />
      {wedges.map((d, segment) => <path
        key={segment}
        d={d}
        className={`pt-wedge${badSegments.includes(segment) && revealed(segment) ? " is-bad" : ""}${open(segment) ? " is-open" : onSegment ? " is-closed" : ""}`}
        {...(open(segment) ? { ...press(() => onSegment!(segment)), "aria-label": `Place the card in segment ${segment + 1}, which has ${board?.[segment].length ?? 0} cards` } : {})}
      />)}
      <g stroke="#1d1b18" aria-hidden="true">{ticks}</g>
      {board?.map((cards, segment) => cardSpots(segment, cards.length).map((spot, i) => {
        const card = cards[i];
        const color = card.color ?? "white";
        const left = -CARD.width / 2;
        const known = !reveal || reveal.known.has(card.id);
        const shown = card.faceUp && card.value !== null && (known || revealed(segment));
        const turning = shown && !known;
        const back = <rect className="pt-card-back" x={left + 9} y={-CARD.height / 2 + 9} width={CARD.width - 18} height={CARD.height - 18} rx="5" fill={`url(#${pattern}${color})`} stroke="none" />;
        const size = Math.min(75, spot.strip * 0.7);
        return <g key={card.id} className={`pt-dial-card is-${color}`} transform={`translate(${spot.x} ${spot.y}) rotate(${spot.rotate})`} role="img" aria-label={shown ? `${color} ${card.value}` : `Hidden ${color} card`}>
          <g className={turning ? "pt-turning" : undefined} style={turning ? { "--pt-turn-delay": `${i * 120}ms` } as CSSProperties : undefined}>
          <rect className="pt-card-edge" x={left} y={-CARD.height / 2} width={CARD.width} height={CARD.height} rx="11" />
          {shown
            ? <>
              <g className="pt-card-face"><text x={left + spot.strip / 2} y={size * 0.33} fontSize={size} textAnchor="middle">{card.value}</text>
              {(card.value === 6 || card.value === 9) && <line x1={left + spot.strip / 2 - size * 0.28} x2={left + spot.strip / 2 + size * 0.28} y1={size * 0.5} y2={size * 0.5} />}</g>
              {turning && back}
            </>
            : back}
          </g>
        </g>;
      }))}
      {clock.rules.map((rules, segment) => symbolSpots(segment, rules.length).map((spot, i) => symbol(rules[i], spot, spot.y + spot.size * 0.6, segment)))}
      <Hand boundary={hand} />
      {badSegments.length > 1 && badSegments.map((segment, i) => {
        if (!revealed(segment)) return null;
        const [x, y] = badNumberSpot(segment, hand);
        return <g key={segment} className="pt-bad-number" aria-hidden="true"><circle cx={x} cy={y} r="26" /><text x={x} y={y + 12} fontSize="34" textAnchor="middle">{i + 1}</text></g>;
      })}
      <circle cx="500" cy="500" r={hub} fill="#7d5c22" /><circle cx="500" cy="500" r={hub - 3} fill="#c99f4e" />
      {global.length === 0 && <g aria-hidden="true"><circle cx="500" cy="500" r="62" fill="none" stroke="#7d5c22" strokeWidth="4" /><circle cx="500" cy="500" r="16" fill="#7d5c22" /></g>}
      {global.map((rule, i) => symbol(rule, { x: 500 + (i - (global.length - 1) / 2) * 120, y: 500, rotate: 0, size: global.length > 1 ? 116 : 176 }, 610))}
      {onBoundary && [0, 1, 2, 3, 4, 5].filter(boundary => boundary !== hand).map(boundary => {
        const [x, y] = polar(380, boundaryAngle(boundary));
        return <circle key={boundary} className="pt-boundary" cx={x} cy={y} r="27" aria-label={`Move the hand to the edge before segment ${boundary + 1}`} {...press(() => onBoundary(boundary))} />;
      })}
    </svg>
    {tip && <div className="pt-tip" role="status" style={{ left: `${Math.min(82, Math.max(18, (tip.x - from) / box * 100))}%`, top: `${(tip.y - from) / box * 100}%` }}>{tip.text}</div>}
  </div>;
}
