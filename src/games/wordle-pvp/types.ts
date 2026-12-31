import type { BaseSnapshot } from "../types";

export type WordleTeamId = "red" | "blue";
export type WordleLanguage = "en" | "de";
export type WordleFeedback = "correct" | "present" | "absent";

export interface WordleGuess {
  guess: string;
  result: WordleFeedback[];
  playerId?: string;
  username?: string;
  connected?: boolean;
}

export interface WordlePuzzleSnapshot {
  id: number;
  solved: boolean;
  history: WordleGuess[];
  answer: string | null;
  solver: { id: string; username: string; connected: boolean } | null;
  player: { id: string; username: string; connected: boolean } | null;
  waitingPlayers: { id: string; username: string; connected: boolean }[];
}

export interface WordleTeamSnapshot {
  solved: number;
  total: number;
  guesses: number;
  remainingMs: number;
  graceActive: boolean;
  locked: boolean;
  puzzles: WordlePuzzleSnapshot[];
  players: {
    id: string;
    username: string;
    connected: boolean;
    position: number | null;
    waitingFor: number | null;
    stats: { guesses: number; yellow: number; green: number; solved: number };
    isYou: boolean;
  }[];
}

export interface WordlePvpSnapshot extends BaseSnapshot {
  game: "wordle-pvp";
  phase: "lobby" | "playing" | "results";
  /** Missing when the server is older than this page: then the words are English. */
  language?: WordleLanguage;
  matchOver: boolean;
  seats: {
    id: string;
    username: string;
    team: WordleTeamId;
    order: number;
    connected: boolean;
  }[];
  viewer: { id: string; team: WordleTeamId } | null;
  teams: Record<WordleTeamId, WordleTeamSnapshot>;
  current: {
    puzzleId: number;
    waiting: boolean;
    /** Time until a waiting player moves on. Null without another Wordle to go to; missing on an older server. */
    waitingMs?: number | null;
    history: WordleGuess[];
    feedback: {
      guess: string;
      result: WordleFeedback[];
      solved: boolean;
      remainingMs: number;
    } | null;
  } | null;
  now: number;
  singleTeam: boolean;
  singleTeamId: WordleTeamId | null;
  /** How long the game took, from start until it ended; only sent once it is over. */
  durationMs: number | null;
  winner: WordleTeamId | "draw" | null;
  resultsAt: number | null;
  options: {
    join: boolean;
    leave: boolean;
    setLanguage?: boolean;
    /** Missing when the server is older than this page: then there is no scramble button. */
    scramble?: boolean;
    start: boolean;
    guess: boolean;
    endGame: boolean;
    closeResults: boolean;
  };
}
