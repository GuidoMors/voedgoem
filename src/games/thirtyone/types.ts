import type { BaseSnapshot, FavoredQuestion } from "../types";

export type Team = "red" | "blue";
export const TEAMS: Team[] = ["red", "blue"];
export const teamLabel = (team: Team) => (team === "red" ? "Red" : "Blue");
export type Role = "captain" | "player";

export interface ThirtyOneSeat {
  id: string;
  username: string;
  team: Team;
  role: Role;
  connected: boolean;
}

export interface ThirtyOneHistoryEntry {
  team: Team;
  describer: string;
  words: { word: string; correct: boolean }[];
}

export interface ThirtyOneRecommendation {
  id: string;
  username: string;
  category: string;
  word: string;
  voteCount: number;
  approved: boolean;
  hasVoted: boolean;
}

export interface ThirtyOneSnapshot extends BaseSnapshot {
  game: "thirtyone";
  round: number;
  pointsToWin: number;
  turnSeconds: number;
  wordsPerCard: number;
  draftTurn: Team;
  myQuestion: FavoredQuestion | null;
  recommendations: ThirtyOneRecommendation[];
  wordPoolSize: number;
  seats: ThirtyOneSeat[];
  scores: Record<Team, number>;
  overtime: boolean;
  turn: Team;
  turnPhase: "ready" | "running";
  describer: { id: string; username: string } | null;
  judge: { id: string; username: string } | null;
  // The describer and judge see the open card; everyone sees it during scoring.
  card: string[] | null;
  marks: boolean[] | null;
  endsAt: number | null;
  judgeAt: number | null;
  now: number;
  history: ThirtyOneHistoryEntry[];
  winner: Team | null;
}
