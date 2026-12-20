import type { ReactNode } from "react";
import type { PassTimeRule } from "./types";

const INK = "#1d1b18";
const PAPER = "#fffef9";
const BRASS = "#dcb866";
const RED = "#a8321f";
const BLUE = "#1f3f8f";
const ENAMEL = "#f4f3ee";

const cards = (count: number, color: string) => `${count} ${color} ${count === 1 ? "card" : "cards"}`;

const either = (values: number[]) => values.length > 1 ? `${values.slice(0, -1).join(", ")} or ${values.at(-1)}` : `${values[0]}`;
const around = (value: number, max: number) => [value - 1, value, value + 1].filter(item => item >= 1 && item <= max);

/** A rule in words. Cards are numbered by when players place them. */
export function ruleText(rule: PassTimeRule): string {
  switch (rule.type) {
    case "clock-two-cards": return "Every segment must hold exactly 2 cards.";
    case "no-hint": return "No card may be shown to everyone on this clock.";
    case "no-number": {
      const values = around(rule.value, 12);
      return values.length ? `No card of ${either(values)} here.` : "Any card may go here, because cards only go up to 12.";
    }
    case "nothing": return "No card may be placed here while this symbol is here.";
    case "most": return "This segment must hold more cards than any other.";
    case "sum-near": return `The cards here total ${either(around(rule.value, 24))}.`;
    case "composition": return `Exactly ${cards(rule.black, "black")} and ${cards(rule.white, "white")}.`;
    case "card-count": return `Exactly ${rule.count} ${rule.count === 1 ? "card" : "cards"}, of any color.`;
    case "turn-number": return `${rule.numbers.length > 1 ? "Cards" : "Card"} ${rule.numbers.join(" and ")} of 12 must go here.`;
    case "extreme-card": return `The ${rule.extreme} ${rule.color} card dealt must go here.`;
    case "draw": return "An undealt card lands here face down when play begins.";
    case "rotate": return `After a card is placed here, all segment rules move one segment ${rule.direction}.`;
  }
}

function Card({ x, y, w, h, fill, rotate }: { x: number; y: number; w: number; h: number; fill: string; rotate?: string }) {
  return <rect x={x} y={y} width={w} height={h} rx="4" fill={fill} stroke={INK} strokeWidth="3" transform={rotate && `rotate(${rotate})`} />;
}

function Label({ x, y, size, fill = INK, halo, children }: { x: number; y: number; size: number; fill?: string; halo?: string; children: ReactNode }) {
  return <text x={x} y={y} fontSize={size} fill={fill} fontWeight="700" textAnchor="middle"
    stroke={halo} strokeWidth={halo && 7} strokeLinejoin="round" paintOrder="stroke">{children}</text>;
}

function Line({ d, color, width }: { d: string; color: string; width: number }) {
  return <path d={d} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />;
}

/** The round frame that marks a rule for the whole clock. */
function Ring() {
  return <>
    <circle cx="48" cy="48" r="45" fill={ENAMEL} stroke={INK} strokeWidth="3" />
    {[0, 1, 2, 3, 4, 5].map(i => {
      const angle = (i * 60 + 30) * Math.PI / 180;
      return <line key={i} x1={48 + 36 * Math.cos(angle)} y1={48 + 36 * Math.sin(angle)} x2={48 + 42 * Math.cos(angle)} y2={48 + 42 * Math.sin(angle)} stroke={INK} strokeWidth="3" strokeLinecap="round" />;
    })}
  </>;
}

function Pin({ number }: { number: number }) {
  return <>
    <path d="M48 93L21 56A32 32 0 1 1 75 56Z" fill={BLUE} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
    <Label x={48} y={48} size={number > 9 ? 25 : 30} fill="#fff">#{number}</Label>
  </>;
}

/**
 * The symbol for a rule, drawn in a 96 by 96 box. A plain number is a card value or total, × a number of cards
 * and # a place in the order of play. Brass cards stand for any color.
 */
export function RuleArt({ rule }: { rule: PassTimeRule }) {
  switch (rule.type) {
    case "clock-two-cards":
      return <><Ring /><Card x={30} y={22} w={36} h={52} fill={BRASS} /><Label x={48} y={56} size={23}>×2</Label></>;
    case "no-hint":
      return <>
        <Ring />
        <path d="M18 48Q48 18 78 48Q48 78 18 48Z" fill={PAPER} stroke={INK} strokeWidth="4" strokeLinejoin="round" />
        <circle cx="48" cy="48" r="10" fill={INK} />
        <Line d="M22 74L74 22" color={ENAMEL} width={11} /><Line d="M22 74L74 22" color={RED} width={6} />
      </>;
    case "no-number": {
      const { value } = rule;
      return <>
        {value > 1 && <><Card x={5} y={27} w={32} h={46} fill={PAPER} rotate="-8 21 50" /><Label x={16} y={55} size={15}>{value - 1}</Label></>}
        {value < 12 && <><Card x={59} y={27} w={32} h={46} fill={PAPER} rotate="8 75 50" /><Label x={80} y={55} size={15}>{value + 1}</Label></>}
        <Card x={27} y={14} w={42} h={66} fill={PAPER} />
        <Line d="M10 86L86 10" color={ENAMEL} width={11} /><Line d="M10 86L86 10" color={RED} width={6} />
        <Label x={48} y={60} size={34} halo={PAPER}>{value}</Label>
      </>;
    }
    case "nothing":
      return <>
        <rect x="25" y="13" width="46" height="70" rx="5" fill="none" stroke={INK} strokeWidth="3.5" strokeDasharray="7 6" />
        <Line d="M35 34L61 62M61 34L35 62" color={RED} width={7} />
      </>;
    case "most":
      return <>
        <path d="M24 36L18 10L35 23L48 5L61 23L78 10L72 36Z" fill={BRASS} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
        {[14, 26, 38, 50].map(x => <Card key={x} x={x} y={46} w={32} h={44} fill={PAPER} />)}
      </>;
    case "sum-near":
      return <>
        <circle cx="48" cy="13" r="8" fill="none" stroke={INK} strokeWidth="4" />
        <path d="M30 22H66L80 73H16Z" fill={BRASS} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
        <Label x={48} y={62} size={34}>{rule.value}</Label><Label x={48} y={92} size={18} fill={BLUE}>±1</Label>
      </>;
    case "composition":
      return <>
        <Card x={4} y={18} w={42} h={60} fill={INK} /><Label x={25} y={56} size={rule.black > 9 ? 19 : 24} fill={ENAMEL}>×{rule.black}</Label>
        <Card x={50} y={18} w={42} h={60} fill={PAPER} /><Label x={71} y={56} size={rule.white > 9 ? 19 : 24}>×{rule.white}</Label>
      </>;
    case "card-count":
      return <>
        <Card x={34} y={8} w={44} h={64} fill={BRASS} /><Card x={26} y={15} w={44} h={64} fill={BRASS} /><Card x={18} y={22} w={44} h={64} fill={BRASS} />
        <Label x={40} y={63} size={rule.count > 9 ? 20 : 25}>×{rule.count}</Label>
      </>;
    case "turn-number": {
      const { numbers } = rule;
      if (numbers.length === 1) return <Pin number={numbers[0]} />;
      const scale = 1.48 / numbers.length;
      const width = 96 / numbers.length;
      return <>{numbers.map((number, i) => <g key={number} transform={`translate(${width * (i + 0.5) - 48 * scale} ${48 - 48 * scale}) scale(${scale})`}><Pin number={number} /></g>)}</>;
    }
    case "extreme-card": {
      const line = rule.color === "black" ? ENAMEL : INK;
      return <>
        <Card x={23} y={10} w={50} h={76} fill={rule.color === "black" ? INK : PAPER} />
        <Line d={rule.extreme === "highest" ? "M34 25H62M48 70V38M36 50L48 37L60 50" : "M34 71H62M48 26V58M36 46L48 59L60 46"} color={line} width={6} />
      </>;
    }
    case "draw":
      return <>
        <Card x={32} y={4} w={42} h={56} fill={BRASS} /><Card x={23} y={10} w={42} h={56} fill={BRASS} />
        <Label x={44} y={50} size={34}>?</Label><Line d="M48 72V90M37 81L48 92L59 81" color={BLUE} width={6} />
      </>;
    case "rotate":
      return <g transform={rule.direction === "clockwise" ? undefined : "translate(96 0) scale(-1 1)"}>
        <circle cx="48" cy="48" r="18" fill="none" stroke={INK} strokeWidth="9" strokeDasharray="7.07 7.07" />
        <circle cx="48" cy="48" r="15" fill={BRASS} stroke={INK} strokeWidth="3" /><circle cx="48" cy="48" r="4" fill={INK} />
        <Line d="M21.1 74.9A38 38 0 1 1 76 73.7" color={BLUE} width={6} />
        <path d="M64 85L67 65L84 82Z" fill={BLUE} stroke={BLUE} strokeWidth="2" strokeLinejoin="round" />
      </g>;
  }
}

export function RuleSymbol({ rule, size }: { rule: PassTimeRule; size: number }) {
  return <svg className="pt-symbol" viewBox="0 0 96 96" width={size} height={size} aria-hidden="true" focusable="false"><RuleArt rule={rule} /></svg>;
}
