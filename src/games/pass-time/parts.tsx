import type { ReactNode } from "react";
import type { PassTimeCard, PassTimeClock, PassTimeSnapshot } from "./types";

type Seat = PassTimeSnapshot["seats"][number];

/** Catalog names repeat the level, which has its own place on the screen. */
export const clockTitle = (clock: PassTimeClock) => clock.name.replace(/^Level \d+\s*[·:-]\s*/i, "");

/** The three rules of every clock. */
export function StandardRules() {
  return <div className="pt-standard">
    <span>Clockwise from the hand, no total may drop.</span>
    <span>No segment may go over 24.</span>
    <span>No segment may stay empty.</span>
  </div>;
}

const seatName = (seat: Seat, userId: string) => seat.id === userId ? "You" : seat.username;

/** One tile per hand, for the results. */
export function Hands({ groups, userId, cards }: { groups: { key: string; seats: Seat[] }[]; userId: string; cards: (key: string) => ReactNode }) {
  return <ul className="pt-hands">{groups.map(({ key, seats }) => <li key={key}>
    <span className="pt-names">{seats.map(seat => seatName(seat, userId)).join(" & ")}</span>
    {cards(key)}
  </li>)}</ul>;
}

/** The players numbered in turn order, read down the first column and then the second. Each row shares a hand. */
export function TurnOrder({ seats, rows, userId, currentId = null, nextId = null, showCards = false }: {
  seats: Seat[];
  rows: Seat[][];
  userId: string;
  currentId?: string | null;
  nextId?: string | null;
  showCards?: boolean;
}) {
  const number = (seat?: Seat) => seat ? seats.indexOf(seat) + 1 : 0;
  const columns = Math.max(...rows.map(row => row.length));
  const most = Math.max(...rows.map(row => row[0].handColors.length));
  return <ul className="pt-order" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))${showCards ? " auto" : ""}` }}>{rows.map((row, r) => <li key={row[0].id}>
    {Array.from({ length: columns }, (_, c) => {
      const seat = row[c];
      if (!seat) return <span key={c} />;
      const current = seat.id === currentId;
      const next = !current && seat.id === nextId;
      const state = `${current ? " is-current" : ""}${next ? " is-next" : ""}${showCards && !current && seat.handColors.length === 0 ? " is-out" : ""}${seat.connected ? "" : " is-offline"}`;
      return <span key={c} className={`pt-turn${state}`} aria-current={current || undefined} title={seat.connected ? seat.username : `${seat.username} (offline)`}>
        <span className="pt-turn-number">{number(seat)}</span>
        <span className="pt-turn-name">{seatName(seat, userId)}</span>
        {next && <small>Next</small>}
        {number(rows[r + 1]?.[c]) === number(seat) + 1 && <svg className="pt-turn-arrow" viewBox="0 0 10 20" aria-hidden="true"><path d="M5 0V19M1 15L5 19L9 15" /></svg>}
      </span>;
    })}
    {showCards && <CardBacks colors={row[0].handColors} most={most} />}
  </li>)}</ul>;
}

export function CardBacks({ colors, most }: { colors: Seat["handColors"]; most: number }) {
  const black = colors.filter(color => color === "black").length;
  return <span className="pt-backs" role="img" aria-label={colors.includes("unknown") ? `${colors.length} cards left` : `${black} black and ${colors.length - black} white cards left`}>
    {Array.from({ length: most - colors.length }, (_, i) => <i key={i} />)}
    {colors.map((color, i) => <span key={i} className={`is-${color}`} />)}
  </span>;
}

export const turnable = (value: number | null) => value === 6 || value === 9 ? " is-turnable" : "";

export function MiniCards({ cards }: { cards: PassTimeCard[] }) {
  return <span className="pt-minis">{cards.map(card => <span key={card.id} role="img" aria-label={`${card.color} ${card.value}`} className={`is-${card.color}${turnable(card.value)}`}>{card.value}</span>)}</span>;
}
