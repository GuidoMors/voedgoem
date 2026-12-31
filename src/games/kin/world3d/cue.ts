import type { KinFound, KinPlay } from "../types";

// This file does not use three.js, so that the page can use it before the 3D models are loaded.
export type Mood = "dawn" | "day" | "noon" | "dusk" | "storm" | "night";
const PHASE_LIGHT: Record<KinPlay["phase"], Mood> = { event: "dawn", discovery: "day", expansion: "noon", control: "dusk" };
export const moodOf = (phase: KinPlay["phase"] | undefined): Mood => phase ? PHASE_LIGHT[phase] : "day";

// What the board cannot see by comparing two boards: why it changed, and what has to be shown first. Every cue is played once.
export interface Cue {
  id: number;
  // Milliseconds before the board starts, for instance until the card that is played has landed.
  delay: number;
  found?: KinFound[];
  // Banners that charge at each other before the result is shown. `smite` strikes first.
  clash?: { army: string; tile: number; smite: number };
  // An arrow from the attacker, that turns around when Counterattack has landed. `loss` is what an army lost that is gone after it.
  counter?: { from: number; to: number; loss?: number };
  // The whole board drops into place, or every change is shown however many there are.
  made?: boolean;
  all?: boolean;
  mood?: Mood;
  fireworks?: { colors: string[]; tiles: number[] };
}

// A short text above a tile.
export interface Tag { tile: number; icon?: string; text: string; height: number; ms: number }
