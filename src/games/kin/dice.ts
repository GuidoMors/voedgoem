import { KIN_RULES } from "./cards.data";
import type { KinDiceKind } from "./types";

export type DiceIcon = "self-hit" | "block" | "hit" | "ambush";
const ICONS: Record<string, DiceIcon> = { self: "self-hit", block: "block", hit: "hit", ambush: "ambush" };
export const ICON_NAMES: Record<DiceIcon, string> = { "self-hit": "self hit", block: "block", hit: "hit", ambush: "ambush" };

// The icons on a face (1 to 6) of a die, from rules such as "1-self-2-hit". A blank face has none.
export function faceIcons(kind: KinDiceKind, face: number): DiceIcon[] {
  const rule: string = KIN_RULES.combat.faces[kind][face - 1] ?? "none";
  return [...rule.matchAll(/(\d+)-([a-z]+)/g)].flatMap(([, count, name]) => ICONS[name] ? Array<DiceIcon>(Number(count)).fill(ICONS[name]) : []);
}

// The six sides of a rolling die, with the face that was rolled at the front.
export const rollingFaces = (face: number) => [face, ...[1, 2, 3, 4, 5, 6].filter(other => other !== face)];
