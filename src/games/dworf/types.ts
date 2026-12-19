import type { BaseSnapshot } from "../types";

export type Role = "cultist" | "explorer";
export type GoalType = "gold" | "monster";
export type MonsterType = "bull" | "cyclops" | "ghost" | "ogre" | "werewolf";
export type AbilityType = "lookGoal" | "lookDwarf" | "destroyTunnel" | "destroyPickaxe" | "fixPickaxe" | "destroyLantern" | "fixLantern";

export interface DworfPlayer {
  id: string;
  username: string;
  connected: boolean;
  cell: number | null;
  dead: boolean;
  tunnels: number;
  abilities: number;
  pickaxeBroken: boolean;
  lanternBroken: boolean;
  // Only your own role, dwarves you looked at, and everyone's at the end.
  role: Role | null;
}

// The public board right before an event.
export interface DworfFrame {
  tunnels: { cell: number; sides: string }[];
  revealed: number[];
  gems: number[];
  monsters: number[];
  monsterTypes: MonsterType[];
  monsterNext: { from: number; to: number }[];
  players: { id: string; cell: number | null; dead: boolean }[];
}

export interface DworfGoalEvent { id: number; before: DworfFrame; type: "goal"; cell: number; goal: GoalType; monsterType: MonsterType | null }
export interface DworfMoveEvent { id: number; before: DworfFrame; type: "move"; index: number; monsterType: MonsterType; from: number; to: number; killed: string[]; chosen: boolean }
export type DworfEvent = DworfGoalEvent | DworfMoveEvent;

export interface DworfSnapshot extends BaseSnapshot {
  game: "dworf";
  round: number;
  minPlayers: number;
  seats: { id: string; username: string; connected: boolean }[];
  rows: number;
  cols: number;
  ladder: number;
  abilityNames: Record<AbilityType, string>;
  players: DworfPlayer[];
  turnId: string | null;
  step: "turn" | "gift" | "monster";
  tunnels: { cell: number; sides: string }[];
  goals: { index: number; cell: number; type: GoalType | null; monsterType: MonsterType | null; revealed: boolean }[];
  gems: number[];
  monsters: number[];
  monsterTypes: MonsterType[];
  lastTurn: string[];
  monsterNext: { from: number; to: number }[];
  row: AbilityType[];
  deckCount: number;
  log: string[];
  winner: Role | null;
  endReason: "gold" | "monster" | "tunnels" | "elimination" | null;
  me: { role: Role; tunnels: string[]; abilities: AbilityType[] } | null;
  // Hand index -> rotation (0 or 1, a half turn) -> cells where that card fits. Only for the dwarf whose turn it is.
  placeable: Record<number, Record<number, number[]>> | null;
  monsterOptions: number[] | null;
  // Index of the monster waiting for a choice between equally short routes.
  monsterActive: number | null;
  events: DworfEvent[];
}
