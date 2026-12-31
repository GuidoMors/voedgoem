import type { BaseSnapshot, FavoredQuestion } from "../types";

export type DrawingPoint = [number, number];
export interface DrawingStroke { id: string; color: string; width: number; points: DrawingPoint[]; tool?: "fill" }
export interface DrawingMeta {
  id: string; revision: number; undoCount: number; hasDrawing: boolean;
  /** In pixels. Missing from older drawings, which are 1600×1000. */
  width?: number; height?: number;
}
export interface TelephoneEntry { playerId: string; kind: "draw" | "guess"; strokes: DrawingStroke[]; text: string; drawing?: DrawingMeta }
export interface DroewgoemPlayer {
  id: string; username: string; active: boolean; connected: boolean; score: number; correct: number;
}
export interface DroewgoemSnapshot extends BaseSnapshot {
  game: "droewgoem";
  mode: "rounds" | "telephone";
  blindMode: boolean;
  step: "select" | "draw" | "answer" | "guess" | "reveal" | "error";
  rounds: number;
  /** The drawing time in both modes is the base plus the seconds for every word. */
  drawBaseSeconds: number;
  drawWordSeconds: number;
  /** The whole time for the current drawing. */
  drawSeconds: number;
  telephoneWords: number;
  telephoneGuessSeconds: number;
  round: number;
  stage: number;
  /** Counts the Rounds turns of this game. Missing from servers that do not send it yet. */
  turn?: number;
  turnStartedAt?: number;
  deadline: number;
  now: number;
  error: string | null;
  players: DroewgoemPlayer[];
  drawerId: string | null;
  myQuestion: FavoredQuestion | null;
  selectingPlayerIds: string[];
  selection: {
    choices: string[]; selected: string[]; total: number;
    groups?: { prefix: string; selected: number | null; choices: { word: string; disabled: boolean }[] }[];
  } | null;
  prompt: string | null;
  hints: { prefix: string; text: string }[];
  /** The last Rounds prompt, shown with its drawing after a turn and while the next drawer chooses. */
  answer?: { drawerId: string; words: { prefix: string; text: string }[] } | null;
  strokes: DrawingStroke[];
  drawing?: DrawingMeta;
  victoryChat: boolean;
  messages: { id: number; username: string; text: string; channel?: "victory" | "hint"; userId?: string; at?: number; turn?: number; correct?: "word" | "sentence" }[];
  reactions: { id: number; userId?: string; username: string; emoji: string; at?: number }[];
  reactionOptions: string[];
  telephone: {
    source: TelephoneEntry | null;
    draft: { strokes: DrawingStroke[]; text: string; done: boolean; drawing?: DrawingMeta };
    stage: number;
    total: number;
  } | null;
  reveal: { chain: number; total: number; ownerId?: string; prompt: string; entries: TelephoneEntry[] } | null;
  revealDone: boolean;
  recommendations: {
    id: string; username: string; category: string; question: string; word: string;
    voteCount: number; approved: boolean; hasVoted: boolean;
  }[];
}
