import type { BaseSnapshot } from "../types";

export type WerewolvesRoleId =
  | "werewolf" | "villager"
  | "big-bad-wolf" | "cloaked-wolf" | "wise-wolf" | "throatcutter" | "defiler" | "sniffer"
  | "wolfchild" | "fool" | "cupido" | "elder" | "hunter" | "alchemist"
  | "old-knight" | "judge" | "little-girl" | "guard" | "bearman" | "seer";

export type WerewolvesFaction = "werewolf" | "villager" | "neutral";

export interface WerewolvesRole {
  id: WerewolvesRoleId;
  name: string;
  faction: WerewolvesFaction;
  icon: string;
  iconPath: string;
  /** One-sentence summary of the role. */
  rule: string;
  /** Extra rules shown below the summary. */
  details?: string[];
}

export interface WerewolvesSeat {
  id: string;
  username: string;
  /** In the lobby this is the place around the village; free places can lie in between. */
  order: number;
  alive: boolean;
  inactive?: boolean;
  connected: boolean;
  mayor: boolean;
  silenced: boolean;
  throatCut?: boolean;
  absent: boolean;
  /** Publicly known to be smelly: the Defiler or one of the players they marked. */
  smelly?: boolean;
  publiclyRevealed: boolean;
  packRevealed?: boolean;
  role?: WerewolvesRoleId | null;
  faction?: WerewolvesFaction;
}

export interface WerewolvesStep {
  id: string;
  phase: string;
  day: number;
  kind: string;
  prompt: string;
  actorMode: string;
  role?: WerewolvesRoleId;
  actorId?: string;
  voterId?: string;
  targetId?: string;
  required?: boolean;
  optional?: boolean;
  data?: Record<string, unknown>;
  submissions?: Record<string, Record<string, unknown>>;
  override?: Record<string, unknown> | null;
  wiseWolfWarning?: boolean;
}

export interface WerewolvesSnapshot extends BaseSnapshot {
  game: "werewolves";
  day: number;
  firstNight: boolean;
  settings: {
    rolePool: WerewolvesRoleId[];
    wolfCount: number;
    skipLynch: boolean;
    hideRolesOnDeath: boolean;
    moonCards: boolean;
    moonPool: string[];
  };
  roleCatalog: WerewolvesRole[];
  rolePool: WerewolvesRoleId[];
  wolfCount: number;
  gm: { id: string; username: string; connected: boolean } | null;
  isGM: boolean;
  viewer: { id: string; role: WerewolvesRoleId | null; alive: boolean; faction: WerewolvesFaction | null } | null;
  seats: WerewolvesSeat[];
  /** How many players can have a seat; the role pool can be larger. */
  villageCapacity: number;
  villageCount: number;
  townName: string;
  mayorId: string | null;
  mayorCandidates: string[];
  lovers: [string, string] | null;
  wolfchildTarget: string | null;
  publicStep: { phase: string; day: number; kind: string; prompt: string; voterId?: string; lynchTargetId?: string } | null;
  privatePrompt: { id: string; kind: string; prompt: string; role: WerewolvesRoleId | null; data?: Record<string, unknown> } | null;
  currentStep: WerewolvesStep | null;
  stepHistory?: {
    step: WerewolvesStep;
    submissions: Record<string, Record<string, unknown>>;
    override: Record<string, unknown> | null;
    chosen: Record<string, unknown> | null;
    names: Record<string, string>;
    /** Whether the GM can still go back to this step. */
    canRewind?: boolean;
  }[];
  sparedPlayerIds: string[];
  /** Who spared whom in the lynch vote: the first voter, then everyone in the order they were spared. */
  lynchChain?: string[];
  stepsRemaining?: WerewolvesStep[];
  upcomingSteps?: { phase: string; current?: boolean; steps: string[] }[];
  canAct: boolean;
  action: Record<string, unknown> | null;
  privateResults: Record<string, unknown>;
  gmPrivateResults?: Record<string, Record<string, unknown>>;
  gmActions?: Record<string, unknown>;
  nightResolution?: Record<string, unknown>;
  nightDeathPreview?: { deaths: { id: string; reason: string }[]; notes: string[] };
  wolfSubmissions?: { userId: string; targetId: string | null }[];
  wolfTarget?: string | null;
  wolfWarning?: boolean;
  publicActions: {
    bearGrowl: { growl: boolean } | null;
    bigBadRevealed: boolean;
    moonCard: string | null;
    moonCardName: string | null;
  };
  moonCatalog: { id: string; name: string; rule: string; condition?: string }[];
  moonOffers: string[];
  moonDeckRemaining: number;
  /** Convening Court: the two suspects and who represents each of them; only while the court is in session. */
  court?: { suspects: string[]; advocates: Record<string, string> } | null;
  /** The dead player who aids the village tonight through the Guardian Spirit Moon card. */
  guardianSpirit?: { id: string; username?: string } | null;
  /** The choice the Guardian Spirit can give a tip for; only for the ghost, the choosing role and the GM. */
  spiritTurn?: { stepId: string; role: WerewolvesRoleId; optionIds: string[]; targetId: string | null } | null;
  /** The message a ghost sent through the Ghost Moon card. */
  ghostMessage?: { ghostId: string; username?: string; symbols: WerewolvesRoleId[] } | null;
  resources?: { potion: boolean; poison: boolean };
  deaths: { userId: string; username?: string; reason?: string; role?: WerewolvesRoleId; order: number }[];
  events: string[];
  /** The day of each event; 0 is before the first night. Missing or null in games from before this was kept. */
  eventDays?: (number | null)[];
  buried: boolean;
  /** Players who interrupted today under Good Manners; the mayor makes their lynch choice. */
  interruptedIds?: string[];
  result: { winner: string; winners: string[] } | null;
  results?: { id: string; username: string; role: WerewolvesRoleId | null; alive: boolean; won: boolean }[];
  options: {
    join: boolean;
    leave: boolean;
    configure: boolean;
    setGM: boolean;
    start: boolean;
    selectAction: boolean;
    gmAction: boolean;
    confirmStep: boolean;
  };
  rules: {
    general: string[];
    roles: WerewolvesRole[];
    moonCards: { id: string; name: string; rule: string; condition?: string }[];
  };
}
