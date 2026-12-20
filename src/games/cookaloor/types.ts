import type { BaseSnapshot } from "../types";

export type CookaloorMode = "cooperative" | "versus" | "impasta";
export type ImpastaRole = "regular" | "imposter";
export type CookaloorCardinalDirection = "up" | "down" | "left" | "right";
export type CookaloorDirection = CookaloorCardinalDirection | "up-left" | "up-right" | "down-left" | "down-right";

export interface CookaloorPlayer {
  id: string;
  username: string;
  team: 1 | 2;
  banned: boolean;
  bannedBy: string | null;
  isImposter: boolean | null;
  x: number;
  y: number;
  direction: CookaloorDirection;
  slipTicks: number;
  hands: { ingredients: string[]; tool: string | null; progress: number; progressType: string; progressMax: number };
  connected: boolean;
}

export interface CookaloorRecipe {
  id: string;
  name: string;
  ingredients: string[];
  points: number;
  difficulty: number;
  team: 1 | 2;
  timer: number;
  ownerId?: string;
}

export interface CookaloorItem {
  id: string;
  x: number;
  y: number;
  ingredients: string[];
  tool: string | null;
  progress: number;
  progressType: string;
  progressMax: number;
  processingActive: boolean;
  processingPlayerId?: string;
}

export interface CookaloorSubmission {
  id: number;
  x: number;
  y: number;
  success: boolean;
  points: number | null;
  remainingMs: number;
}

export interface CookaloorSnapshot extends BaseSnapshot {
  game: "cookaloor";
  phase: "lobby" | "playing" | "results";
  mode: CookaloorMode;
  kitchenId: string;
  kitchenName: string;
  kitchens: { id: string; name: string; teamsize: number; minPlayers?: number }[];
  grid: string[][];
  width: number;
  height: number;
  players: CookaloorPlayer[];
  seats: string[];
  order: string[];
  items: CookaloorItem[];
  submissions: CookaloorSubmission[];
  dispensers: { x: number; y: number; tile: string; charges: number; pendingReturns: number; returnTicks: number }[];
  recipes: CookaloorRecipe[];
  elapsed: number;
  countdownSeconds: number;
  difficulty: number;
  lives: Record<1 | 2, number>;
  scores: Record<1 | 2, number>;
  completed: Record<1 | 2, number>;
  failed: Record<1 | 2, number>;
  expired?: Record<1 | 2, number>;
  newHighScore?: boolean;
  winner: 1 | 2 | null;
  impastaWinner: ImpastaRole | null;
  impastaDurationSeconds: number;
  impastaRemainingSeconds: number;
  impastaResultRemainingSeconds: number | null;
  yourRole: ImpastaRole | null;
  canBan: boolean;
  yourBanMenuOpen: boolean;
  yourBanUsed: boolean;
  trayMeals: { id: number; x: number; y: number; ingredients: string[]; tool: string | null; completed?: boolean; completedRecipeId?: string | null }[];
  you: string | null;
}
