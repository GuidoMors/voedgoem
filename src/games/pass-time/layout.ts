import type { PassTimeRule, PassTimeSnapshot } from "./types";

// The dial is drawn in a 1000 by 1000 box with the pivot at 500, 500. Angles are in degrees, clockwise from the right.
// Segment 0 runs from 210 to 270 degrees; boundary b is the edge before segment b.
export const RIM = 366;
export const boundaryAngle = (boundary: number) => 210 + boundary * 60;
export const segmentAngle = (segment: number) => (240 + segment * 60) % 360;

export function polar(radius: number, angle: number): [number, number] {
  const radians = angle * Math.PI / 180;
  return [500 + radius * Math.cos(radians), 500 + radius * Math.sin(radians)];
}

/** Turns something at this angle towards the pivot. In the two bottom segments its top faces the pivot, so nothing is upside down. */
const isLow = (segment: number) => segmentAngle(segment) > 0 && segmentAngle(segment) < 180;
const facing = (segment: number) => isLow(segment) ? -90 : 90;

export interface Placed { x: number; y: number; rotate: number }

export const CARD = { width: 138, height: 190, radius: 397 };

/**
 * Cards hang over the rim side by side, each pointing at the pivot. From three cards on they overlap, later cards on top;
 * strip is the part of each card that stays visible, where its number goes.
 */
export function cardSpots(segment: number, count: number): (Placed & { strip: number })[] {
  const step = count > 1 ? Math.min(27, 34 / (count - 1)) : 0;
  const visible = 2 * CARD.radius * Math.sin(step * Math.PI / 360) * 0.92;
  return Array.from({ length: count }, (_, i) => {
    const angle = segmentAngle(segment) + (isLow(segment) ? -1 : 1) * (i - (count - 1) / 2) * step;
    const [x, y] = polar(CARD.radius, angle);
    return { x, y, rotate: angle + facing(segment), strip: i < count - 1 ? Math.min(CARD.width, visible) : CARD.width };
  });
}

/** Symbols sit on the centre line of their segment. Several rules share that line, so the hand never covers them. */
export function symbolSpots(segment: number, count: number): (Placed & { size: number })[] {
  const size = count > 1 ? 174 / count : 150;
  return Array.from({ length: count }, (_, i) => {
    const [x, y] = polar(count > 1 ? 211 + ((count - 1) / 2 - i) * size * 1.03 : 218, segmentAngle(segment));
    return { x, y, rotate: segmentAngle(segment) + facing(segment), size };
  });
}

/** The segment the next card must go to, when a turn-number rule says so. */
export function requiredSegment(rules: PassTimeRule[][], card: number): number | null {
  const segment = rules.findIndex(group => group.some(rule => rule.type === "turn-number" && rule.numbers.includes(card)));
  return segment < 0 ? null : segment;
}

/** The number of a red segment sits beside its symbol, on the side away from the hand. */
export const badNumberSpot = (segment: number, hand: number) => polar(272, segmentAngle(segment) + ((segment + 1) % 6 === hand ? -22 : 22));

type Seat = PassTimeSnapshot["seats"][number];

/** Who plays after the current player: the next seat whose hand still has cards once the current card is placed. */
export function nextSeatId({ seats, currentPlayerId, turnNumber }: Pick<PassTimeSnapshot, "seats" | "currentPlayerId" | "turnNumber">): string | null {
  const at = seats.findIndex(seat => seat.id === currentPlayerId);
  if (at < 0) return null;
  const current = seats[at];
  // Two players get a second hand after six cards, so the turn then passes on even when both hands are empty.
  if (seats.length === 2 && turnNumber < 6) return seats[1 - at].id;
  for (let offset = 1; offset <= seats.length; offset++) {
    const seat = seats[(at + offset) % seats.length];
    const sameHand = seat.id === current.id || seat.pairedWith === current.id;
    if (seat.handColors.length > (sameHand ? 1 : 0)) return seat.id;
  }
  return null;
}

/** The players of each hand, in turn order. Before the deal, seats 7 to 12 will join the hands of seats 1 to 6. */
export function handGroups(seats: Seat[], dealt: boolean): Seat[][] {
  if (!dealt) return seats.slice(0, 6).map((seat, i) => seats[i + 6] ? [seat, seats[i + 6]] : [seat]);
  const groups: Seat[][] = [];
  for (const seat of seats) {
    const group = groups.find(members => members.some(member => member.id === seat.pairedWith || member.pairedWith === seat.id));
    if (group) group.push(seat);
    else groups.push([seat]);
  }
  return groups;
}
