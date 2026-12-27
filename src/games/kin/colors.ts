import type { KinInfo } from "./types";

const COLORS: Record<string, string> = {
  pink: "#e3a9c6", brown: "#8b5a2b", "light blue": "#7ec8e8", yellow: "#e8c547", "dark red": "#8e1b1b",
  grey: "#8a8f98", black: "#2b2b2b", blue: "#2f5fc4", "dark green": "#2e6b3a", purple: "#7a4fb0"
};
const DARK = ["brown", "dark red", "black", "blue", "dark green", "purple"];

export const INK = "#2a1f14";
export const WHITE = "#fffaf0";
export const NEUTRAL_KIN = "#c9c0a6";
// The neutral player of the Empire chapter; no Kin is orange.
export const CITY_STATES = "city-states";
export const CITY_STATES_COLOR = "#e07b2a";

type Colored = Pick<KinInfo, "color"> | null | undefined;
export const kinColor = (kin: Colored) => kin ? COLORS[kin.color.toLowerCase()] ?? "#888" : NEUTRAL_KIN;
// Text that is readable on the Kin's colour.
export const kinInk = (kin: Colored) => kin && DARK.includes(kin.color.toLowerCase()) ? WHITE : INK;

export const PHASES = [
  { id: "event", name: "Event", color: "#8a4fb3", track: "#7f45aa", ink: WHITE },
  { id: "discovery", name: "Discovery", color: "#3b78c4", track: "#2f6fc4", ink: WHITE },
  { id: "expansion", name: "Expansion", color: "#d9b020", track: "#b8920f", ink: INK },
  { id: "control", name: "Control", color: "#c9443a", track: "#c2322a", ink: WHITE }
] as const;

export const ARCHETYPE_COLORS: Record<string, string> = {
  discovery: "#2f7de1", expansion: "#e8c020", control: "#d6342c", event: "#8a4fc0", universal: "#7d7d86"
};

export const TECHNOLOGY_COLORS = {
  Construction: "#b5a15e", Science: "#a3a6ac", Combat: "#b37373", Active: "#bd8fa9", Movement: "#7596b5", Diplomacy: "#7d9d7b", Steampower: "#3c3c42"
};
export const INDIGO = "#1d1a3a";
