import type { BaseSnapshot } from "../types";

export interface PlayerSnapshot {
  id: string;
  username: string;
  alive: boolean;
  connected: boolean;
  team: number | null;
}

export interface TeamPiece {
  id: string;
  type: number;
  rotation: number;
  x: number;
  y: number;
  serial: number;
  cells: [number, number][];
  // Empty in free-for-all, where the player's own client works it out.
  ghost: [number, number][];
}

export interface TeamMember {
  id: string;
  username: string;
  connected: boolean;
  out: boolean;
  next: number | null;
  // Free-for-all only, for move prediction: the next few pieces and the last confirmed key press.
  queue?: number[];
  ack?: number;
}

// One board in play. In free-for-all every player has a one-member team.
export interface TeamSnapshot {
  index: number;
  width: number;
  rows: number;
  board: string;
  alive: boolean;
  score: number;
  lines: number;
  level: number;
  // Garbage rows on their way.
  incoming: number;
  pieces: TeamPiece[];
  members: TeamMember[];
}

export interface TeamResult {
  index: number;
  score: number;
  lines: number;
  level: number;
  members: { id: string; username: string }[];
}

export interface TetrisSnapshot extends BaseSnapshot {
  game: "tetris";
  round: number;
  // 0 means everyone plays their own board.
  teamCount: number;
  // The host's setting, and whether this round really is a battle (it needs two boards).
  battleEnabled: boolean;
  battle: boolean;
  countdownMs: number;
  players: PlayerSnapshot[];
  teams: TeamSnapshot[];
  teamResults: TeamResult[];
}
