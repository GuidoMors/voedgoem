/** What the Werewolves screens derive from a snapshot: names, choices and the GM's summaries. No markup here. */
import type { WerewolvesRoleId, WerewolvesSeat, WerewolvesSnapshot, WerewolvesStep } from "./types";

export const iconUrl = (icon: string) => `${import.meta.env?.BASE_URL ?? "/"}werewolves/roles/${icon === "wolfdog.svg" ? "wolfchild.svg" : icon}`;

export const roleName = (snapshot: WerewolvesSnapshot, role?: WerewolvesRoleId | null) =>
  snapshot.roleCatalog.find(item => item.id === role)?.name ?? "Unknown role";
/** Roles without abilities; the pool may hold several copies of these. */
export const PLAIN_ROLES: WerewolvesRoleId[] = ["werewolf", "villager"];

/** Each role in the pool once, in pool order, with how many copies it has. */
export const poolCounts = (pool: WerewolvesRoleId[]) => {
  const counts = new Map<WerewolvesRoleId, number>();
  for (const role of pool) counts.set(role, (counts.get(role) ?? 0) + 1);
  return [...counts.entries()];
};

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export const MAX_GHOST_SYMBOLS = 5;

export const symbolsOf = (value: unknown) => Array.isArray(value) ? value.filter((role): role is WerewolvesRoleId => typeof role === "string") : [];

export function targetChoices(snapshot: WerewolvesSnapshot, step: WerewolvesStep, actorId?: string): WerewolvesSeat[] {
  const kind = step.kind;
  if (kind === "ghost-choice" || kind === "spirit-choice") return snapshot.seats.filter(seat => !seat.alive && !seat.inactive);
  let candidates = snapshot.seats.filter(seat => seat.alive && !seat.absent);
  if (kind === "wolf-target") {
    candidates = candidates.filter(seat => seat.faction !== "werewolf" && !seat.packRevealed);
  }
  if (kind === "silence-target" || kind === "sniffer-check") {
    const eligible = Array.isArray(step.data?.eligibleTargetIds) ? step.data.eligibleTargetIds : [];
    candidates = candidates.filter(seat => eligible.includes(seat.id));
  }
  // In the lynch the voter (not the mayor choosing for an interrupter) cannot spare themselves.
  const chooserId = kind === "lynch-spare" && typeof step.data?.voterId === "string" ? step.data.voterId : actorId;
  if (["wolfchild-target", "old-knight-target", "guard-check", "seer-check", "little-girl-check", "big-bad-wolf-kill", "hunter-shot", "lynch-spare", "mistrust-vote", "defiler-mark", "fool-win"].includes(kind)) {
    candidates = candidates.filter(seat => seat.id !== chooserId);
  }
  if (kind === "aid-target") candidates = candidates.filter(seat => seat.id !== snapshot.mayorId);
  if (kind === "lynch-spare") {
    const remaining = Array.isArray(step.data?.remaining) ? step.data.remaining.map(String) : undefined;
    if (remaining) candidates = candidates.filter(seat => remaining.includes(seat.id));
  }
  if (kind === "mayor-election" && snapshot.mayorCandidates.length) {
    candidates = candidates.filter(seat => snapshot.mayorCandidates.includes(seat.id));
  }
  if (["executioner-tie", "court-advocate", "court-vote", "court-tie"].includes(kind)) {
    const tied = Array.isArray(step.data?.candidates) ? step.data.candidates.map(String) : [];
    candidates = candidates.filter(seat => tied.includes(seat.id));
  }
  // A player who is away can only become mayor when nobody else is left.
  if (["new-mayor", "fool-win"].includes(kind) && !candidates.length) {
    return snapshot.seats.filter(seat => seat.alive && (kind === "new-mayor" || seat.id !== chooserId));
  }
  return candidates;
}

export type ActionDraft = {
  symbols: WerewolvesRoleId[];
  /** Several players at once, e.g. everyone who interrupted under Good Manners. */
  selectedIds: string[];
  targetId: string;
  secondTargetId: string;
  name: string;
  candidate: string;
  boolean: string;
  card: string;
  usePotion: boolean;
  usePoison: boolean;
  pass: boolean;
};

export function draftFromAction(action?: Record<string, unknown> | null, kind?: string): ActionDraft {
  const targetIds = Array.isArray(action?.targetIds) ? action.targetIds : [];
  return {
    symbols: symbolsOf(action?.symbols),
    selectedIds: targetIds.filter((id): id is string => typeof id === "string"),
    targetId: typeof action?.targetId === "string" ? action.targetId
      : typeof action?.saveTarget === "string" ? action.saveTarget
        : typeof targetIds[0] === "string" ? targetIds[0] : "",
    secondTargetId: typeof action?.poisonTarget === "string" ? action.poisonTarget
      : typeof targetIds[1] === "string" ? targetIds[1] : "",
    name: typeof action?.name === "string" ? action.name : "",
    candidate: typeof action?.candidate === "boolean" ? (action.candidate ? "yes" : "no") : "",
    boolean: action?.kill === true ? "kill"
      : typeof action?.skip === "boolean" ? (action.skip ? "yes" : "no")
      : typeof action?.reveal === "boolean" ? (action.reveal ? "yes" : "no") : "",
    card: typeof action?.card === "string" ? action.card : action?.pass === true ? "pass" : "",
    usePotion: action?.usePotion === true,
    usePoison: action?.usePoison === true,
    pass: action?.pass === true || (kind === "big-bad-wolf" && action?.kill !== true)
  };
}

export function actionFromDraft(kind: string, draft: ActionDraft): Record<string, unknown> {
  const target = draft.targetId ? { targetId: draft.targetId } : {};
  switch (kind) {
    case "mayor-nominations":
      return draft.candidate ? { candidate: draft.candidate === "yes" } : {};
    case "mayor-election":
      return draft.targetId ? { targetId: draft.targetId } : { abstain: true };
    case "town-name":
      return { name: draft.name };
    case "lovers":
      return { targetIds: [draft.targetId, draft.secondTargetId].filter(Boolean) };
    case "alchemist-actions":
      return {
        usePotion: draft.usePotion,
        usePoison: draft.usePoison,
        ...(draft.usePotion && draft.targetId ? { saveTarget: draft.targetId } : {}),
        ...(draft.usePoison && (draft.usePotion ? draft.secondTargetId : draft.targetId)
          ? { poisonTarget: draft.usePotion ? draft.secondTargetId : draft.targetId }
          : {})
      };
    case "big-bad-wolf":
      return draft.boolean === "kill" ? { kill: true } : { pass: true };
    case "silence-target":
    case "hunter-shot":
    case "wolf-target":
      return draft.pass ? { pass: true } : target;
    case "skip-vote":
      return draft.boolean ? { skip: draft.boolean === "yes" } : {};
    case "moon-offer":
      return draft.card === "pass" ? { pass: true } : draft.card ? { card: draft.card } : {};
    case "mistrust-vote":
    case "defiler-mark":
      return { targetIds: draft.selectedIds };
    case "ghost-message":
      return { symbols: draft.symbols };
    case "judge-intervention":
      return draft.boolean ? { reveal: draft.boolean === "yes" } : {};
    case "good-manners-violation":
      return { targetIds: draft.selectedIds };
    default:
      return target;
  }
}

export const PRIVATE_RESULT_STEPS = new Set(["seer-result", "sniffer-result", "guard-result", "little-girl-result", "feeling-watched", "throatcutter-result"]);

export const resultObserver = (step: WerewolvesStep) => ({
  "seer-result": "Seer", "sniffer-result": "Sniffer", "guard-result": "Guard", "little-girl-result": "Little Girl",
  "feeling-watched": "imitated player", "throatcutter-result": "throatcut target"
}[step.kind] ?? "Player");

/** The Little Girl's result: where the checked player went tonight, and who came to them. */
export function littleGirlResult(snapshot: WerewolvesSnapshot, step: Pick<WerewolvesStep, "data">): string {
  const name = (id: unknown) => snapshot.seats.find(player => player.id === id)?.username ?? "The checked player";
  const names = (value: unknown) => listNames(Array.isArray(value) ? value.map(name) : []);
  const target = name(step.data?.targetId);
  return `${target} visited ${names(step.data?.wentToIds)}. ${target} was visited by ${names(step.data?.visitedByIds)}.`;
}

/** A private result or earlier choice as a sentence, or null when it adds nothing to the other results. */
export function privateResultText(snapshot: WerewolvesSnapshot, userId: string, key: string, value: unknown): string | null {
  if (!isRecord(value)) return null;
  const name = (id: unknown) => snapshot.seats.find(player => player.id === id)?.username ?? "a player";
  const target = name(value.targetId);
  const pair = Array.isArray(value.targetIds) ? value.targetIds.map(name).join(" and ") : "nobody";
  switch (key) {
    case "seer-check":
    case "sniffer-check":
      return value.result === "role" ? `${target} is the ${roleName(snapshot, value.role as WerewolvesRoleId)}.` : `Thumbs-down for ${target}: you do not learn their role.`;
    case "guard-check":
      return value.result === "thumbs-up"
        ? `Thumbs-up: ${target} or one of their neighbours is a Werewolf.`
        : `Thumbs-down: the dog did not detect a Werewolf at ${target} or their neighbours.`;
    case "little-girl-check":
      return littleGirlResult(snapshot, { data: value });
    case "throatcutter-result":
      return value.targetId === userId ? "Your throat was cut." : `You cut the throat of ${target}.`;
    case "wolf-warning":
      return `The Wise Wolf gave a thumbs-down on ${target}.`;
    case "action:wolf-target":
      return `The Werewolves attacked ${target}.`;
    case "action:old-knight-target":
      return `You protected ${target}.`;
    case "action:wolfchild-target":
      return `You imitate ${target}.`;
    case "action:lovers":
      return `You made ${pair} fall in love.`;
    case "action:defiler-mark":
      return `You made yourself, ${pair} smelly.`;
    case "action:alchemist-actions": {
      const used = [value.usePotion === true && `used the potion on ${name(value.saveTarget)}`, value.usePoison === true && `poisoned ${name(value.poisonTarget)}`].filter(Boolean);
      return used.length ? `You ${used.join(" and ")}.` : null;
    }
    case "action:big-bad-wolf-kill":
      return `You killed ${target}.`;
    case "action:hunter-shot":
      return value.pass === true ? "You chose not to shoot." : `You shot ${target}.`;
    default:
      return null;
  }
}

export function gmInitialAction(snapshot: WerewolvesSnapshot, step: WerewolvesStep): Record<string, unknown> | null {
  if (step.kind === "lynch-result" && step.targetId) return { targetId: step.targetId };
  if (step.override) return step.override;
  const actorId = step.actorId ?? step.voterId ?? snapshot.mayorId ?? undefined;
  if (actorId && step.submissions?.[actorId]) return step.submissions[actorId] ?? null;
  return null;
}

export const GM_CHOICE_STEPS = new Set([
  "mayor-election", "new-mayor", "fool-win", "town-name", "lovers", "wolfchild-target", "old-knight-target",
  "guard-check", "seer-check", "sniffer-check", "little-girl-check", "wolf-target", "silence-target", "defiler-mark",
  "alchemist-actions", "big-bad-wolf", "big-bad-wolf-kill", "moon-offer", "ghost-choice", "ghost-message", "spirit-choice", "executioner-lynch",
  "executioner-tie", "aid-target", "hunter-shot", "judge-intervention", "lynch-spare",
  "lynch-result", "mayor-nominations", "skip-vote", "mistrust-vote", "executioner-vote", "good-manners-violation",
  "court-advocate", "court-vote", "court-tie"
]);

/**
 * Why the GM cannot confirm the Werewolves' attack yet, or null when they can. The server only
 * accepts the attack once every participating Werewolf has chosen the same target (or skip).
 */
export function wolfTargetBlocker(snapshot: WerewolvesSnapshot, step: WerewolvesStep): string | null {
  if (step.kind !== "wolf-target" || step.override) return null;
  const submissions = step.submissions ?? {};
  const wolves = snapshot.seats.filter(player => player.alive && !player.absent && player.faction === "werewolf");
  if (!wolves.length) return null;
  const chosen = wolves.filter(player => submissions[player.id]).length;
  if (chosen < wolves.length) {
    return `Cannot confirm yet: waiting for every Werewolf to choose (${chosen} of ${wolves.length} chosen)`;
  }
  const choices = wolves.map(player => submissions[player.id].pass === true ? null : submissions[player.id].targetId);
  if (choices.some(choice => choice !== choices[0])) {
    return "Cannot confirm: the Werewolves must all choose the same target (or all skip)";
  }
  return null;
}

/** Why the GM cannot confirm Cupido's step yet, or null when they can: only a complete pair is ever recorded. */
export function loversBlocker(snapshot: WerewolvesSnapshot, step: WerewolvesStep): string | null {
  if (step.kind !== "lovers") return null;
  const ids = gmInitialAction(snapshot, step)?.targetIds;
  return Array.isArray(ids) && new Set(ids).size === 2 ? null : "Cannot confirm yet: two players must be chosen as lovers";
}

export function confirmationSummary(snapshot: WerewolvesSnapshot, step: WerewolvesStep): string {
  const playerName = (id: unknown) => snapshot.seats.find(player => player.id === id)?.username ?? String(id);
  if (step.kind === "lynch-result") {
    const outcome = isRecord(snapshot.gmActions?.lynchOutcome) ? snapshot.gmActions?.lynchOutcome as Record<string, unknown> : null;
    if (outcome) {
      const targetName = String(outcome.targetName ?? playerName(step.targetId));
      if (outcome.isFool) return `${targetName} will reveal as the Fool, remain alive, and win individually`;
      if (outcome.judgeMayIntervene) return `${targetName} is lynched; the Judge may intervene before the death`;
      if (outcome.roleRevealed) return `${targetName} dies; role ${roleName(snapshot, outcome.role as WerewolvesRoleId)} is revealed`;
      return `${targetName} dies; role remains hidden`;
    }
    if (step.targetId) return `Lynch: ${playerName(step.targetId)}`;
  }
  const formatValue = (value: unknown): string => {
    if (typeof value === "boolean") return value ? "Yes" : "No";
    if (Array.isArray(value)) return value.map(playerName).join(" + ");
    return playerName(value);
  };
  if (step.kind === "good-manners-violation" && !step.override) return "Nobody interrupted";
  const describe = (action: Record<string, unknown>): string => {
    if (action.pass === true) return step.kind === "wolf-target" ? "Skip the attack" : "Pass";
    if (action.abstain === true) return "Abstains";
    if (action.kill === true) return "KILL: reveals as the Big Bad Wolf";
    if (step.kind === "alchemist-actions") {
      return `${action.usePotion === true ? `Saves ${playerName(action.saveTarget)}` : "Saves nobody"}, ${action.usePoison === true ? `poisons ${playerName(action.poisonTarget)}` : "poisons nobody"}`;
    }
    if (step.kind === "ghost-message") return `Message: ${symbolsOf(action.symbols).map(role => roleName(snapshot, role)).join(" · ")}`;
    if (step.kind === "spirit-choice") return `${playerName(action.targetId)} will be the Guardian Spirit tonight`;
    if (step.kind === "ghost-choice") return `The ghost of ${playerName(action.targetId)} will send a message`;
    if (step.kind === "good-manners-violation") {
      const ids = Array.isArray(action.targetIds) ? action.targetIds : [];
      return ids.length ? `Interrupted: ${ids.map(playerName).join(", ")}` : "Nobody interrupted";
    }
    const labels: Record<string, string> = {
      targetId: "Target", targetIds: "Targets", candidate: "Run for mayor", skip: "Skip lynch",
      reveal: "Reveal Judge", acknowledged: "Seen it", name: "Town name",
      card: "Moon card"
    };
    return Object.entries(action).filter(([key]) => key !== "userId" && key !== "pass")
      .map(([key, value]) => `${labels[key] ?? key}: ${key === "card"
        ? snapshot.moonCatalog.find(card => card.id === value)?.name ?? String(value)
        : key === "name" ? String(value) : formatValue(value)}`).join("; ") || "No choice recorded";
  };
  const waitingForLovers = loversBlocker(snapshot, step);
  if (waitingForLovers) return waitingForLovers;
  const submissions = step.submissions ?? {};
  const participants = snapshot.seats.filter(player => player.alive && !player.absent
    && (step.kind !== "wolf-target" || player.faction === "werewolf"));
  if (step.kind === "wolf-target") {
    if (step.override) return describe(step.override);
    if (!participants.length) return "No participating Werewolves — no attack";
    const blocked = wolfTargetBlocker(snapshot, step);
    if (blocked) return blocked;
    const choice = submissions[participants[0].id];
    return choice.pass === true ? "Skip the attack" : `Werewolf target: ${playerName(choice.targetId)}`;
  }
  if (step.kind === "mayor-nominations") {
    const names = Object.entries(submissions).filter(([, value]) => value.candidate === true).map(([id]) => playerName(id));
    const waiting = participants.filter(player => !submissions[player.id]).length;
    return `Running for mayor: ${names.join(", ") || "Nobody"}${waiting ? ` — waiting for ${waiting} choice(s)` : ""}`;
  }
  if (step.kind === "mayor-election") {
    if (typeof step.override?.targetId === "string") return `Mayor (GM choice): ${playerName(step.override.targetId)}`;
    const counts = new Map<string, number>();
    participants.forEach(player => {
      const vote = submissions[player.id]?.targetId;
      if (typeof vote === "string") counts.set(vote, (counts.get(vote) ?? 0) + 1);
    });
    const top = Math.max(0, ...counts.values());
    if (top === 0) return "No votes yet — the GM must choose the mayor";
    const leaders = [...counts].filter(([, count]) => count === top).map(([id]) => playerName(id));
    const votes = `${top} vote${top === 1 ? "" : "s"}`;
    return leaders.length === 1
      ? `Predicted mayor: ${leaders[0]} (${votes})`
      : `Tied at ${votes}: ${leaders.join(", ")} — the GM must choose`;
  }
  if (step.kind === "mistrust-vote" && !step.override) {
    // Everyone whom nobody chose as a friend is lynched.
    const voters = participants.filter(player => !player.inactive);
    const waiting = voters.filter(player => !submissions[player.id]).length;
    const left = waiting ? ` — waiting for ${waiting} vote${waiting === 1 ? "" : "s"}` : "";
    if (waiting === voters.length) return `No votes yet${left}`;
    const befriended = new Set(voters.flatMap(player => {
      const friends = submissions[player.id]?.targetIds;
      return Array.isArray(friends) ? friends : [];
    }));
    const victims = voters.filter(player => !befriended.has(player.id)).map(player => player.username);
    return `Predicted lynching deaths: ${victims.join(", ") || "Nobody"}${left}`;
  }
  if (step.kind === "mistrust-resolve" && isRecord(snapshot.gmActions?.mistrustPending)) {
    const victims = snapshot.gmActions.mistrustPending.victims;
    return `Lynching deaths: ${Array.isArray(victims) && victims.length ? victims.map(playerName).join(", ") : "Nobody"}`;
  }
  if (step.kind === "defiler-mark") {
    const action = gmInitialAction(snapshot, step);
    const ids = Array.isArray(action?.targetIds) ? action.targetIds : [];
    const needed = Math.min(2, targetChoices(snapshot, step, step.actorId).length);
    if (ids.length < needed) return `The Defiler must point at ${needed} players (${ids.length} of ${needed} chosen)`;
    return `Smelly: ${[step.actorId, ...ids].map(playerName).join(", ")}`;
  }
  if (step.kind === "smelly-reveal") {
    return "Everyone will see who is smelly";
  }
  if (step.kind === "final-sentence") return `The mayor, ${playerName(step.targetId)}, dies`;
  if (step.kind === "court-vote" && !step.override) {
    const suspects = (snapshot.court?.suspects ?? []).map(id => ({ name: playerName(id), votes: Object.values(submissions).filter(vote => vote.targetId === id).length }));
    if (suspects.length !== 2) return "No suspects";
    const waiting = participants.filter(player => !snapshot.court?.suspects.includes(player.id) && !submissions[player.id]).length;
    const [first, second] = suspects;
    const verdict = first.votes === second.votes ? "tied, the mayor decides" : `${(first.votes > second.votes ? first : second).name} is lynched`;
    return `${first.name} ${first.votes}, ${second.name} ${second.votes}: ${waiting ? `waiting for ${waiting} vote${waiting === 1 ? "" : "s"}` : verdict}`;
  }
  if (step.kind === "skip-vote") {
    const waiting = participants.filter(player => !submissions[player.id]).length;
    if (waiting) return `Skip lynch vote — waiting for ${waiting} choice(s)`;
    return participants.length && participants.every(player => submissions[player.id]?.skip === true)
      ? "Unanimous yes — skip the lynch" : "Not unanimous — proceed to lynch";
  }
  if (PRIVATE_RESULT_STEPS.has(step.kind)) {
    // The result itself is already on the screen.
    const observer = resultObserver(step);
    return gmInitialAction(snapshot, step)?.acknowledged === true ? `Seen by the ${observer}` : `Waiting for the ${observer}'s acknowledgement`;
  }
  if (step.kind === "lovers-meet") {
    const lovers = snapshot.lovers ?? [];
    return lovers.map(id => `${playerName(id)}: ${submissions[id]?.acknowledged === true ? "Seen it" : "Waiting"}`).join(" · ") || "No lovers to wake";
  }
  if (step.override) return describe(step.override);
  if (step.actorMode === "living") {
    // The GM's list of votes shows who chose what.
    const answered = participants.filter(player => submissions[player.id]).length;
    return participants.length ? `${answered} of ${participants.length} answered` : "No eligible players";
  }
  const actorId = step.actorId ?? step.voterId ?? (step.actorMode === "mayor" ? snapshot.mayorId : null);
  if (actorId && submissions[actorId]) return describe(submissions[actorId]);
  if (step.targetId) return `${step.kind === "death-reveal" ? "Reveal death" : "Target"}: ${playerName(step.targetId)}`;
  if (step.kind === "night-deaths") {
    return "Resolve the night deaths listed above";
  }
  if (step.kind === "bearman-growl" && isRecord(snapshot.gmActions?.bearman)) {
    return snapshot.gmActions.bearman.growl ? "The Bearman's bear growls" : "The Bearman's bear does not growl";
  }
  if (GM_CHOICE_STEPS.has(step.kind)) return step.optional ? "Pass — no action selected" : "No choice recorded yet";
  return step.prompt;
}

/** Night choices that would tell bystanders a player's role; their texts stay neutral until secrets are revealed. */
const SECRET_STEPS = new Set(["lovers", "wolfchild-target", "old-knight-target", "guard-check", "seer-check", "sniffer-check", "little-girl-check",
  "wolf-target", "silence-target", "defiler-mark", "alchemist-actions", "big-bad-wolf", "judge-intervention"]);
export const isSecretStep = (kind: string) => SECRET_STEPS.has(kind);

/** Per step: the short name in the GM's script, and what the player who acts reads. */
const STEP_TEXTS: Record<string, { label: string; title?: string; note?: string }> = {
  "mayor-nominations": { label: "Who runs for mayor", title: "Do you want to be mayor?", note: "The village elects a mayor before the first night." },
  "mayor-speeches": { label: "Speeches" },
  "mayor-election": { label: "Mayor election", title: "Vote for a mayor", note: "Pick a glowing house, or abstain." },
  "town-name": { label: "The mayor names the town", title: "Name the town", note: "You are the mayor. Everyone will see this name." },
  "new-mayor": { label: "New mayor", title: "Choose the next mayor" },
  "go-to-sleep": { label: "Everyone goes to sleep" },
  lovers: { label: "Cupido", title: "Choose two lovers", note: "If one of them dies, so does the other." },
  "lovers-meet": { label: "The lovers meet" },
  "wolfchild-target": { label: "Wolfchild", title: "Choose who to imitate", note: "You become a werewolf when this player dies." },
  "feeling-watched": { label: "The Wolfchild's example" },
  "old-knight-target": { label: "Old Knight", title: "Choose who to protect", note: "Pick a glowing house." },
  "guard-check": { label: "Guard", title: "Choose who your dog checks", note: "The dog also smells both neighbours." },
  "guard-result": { label: "Guard's result" },
  "seer-check": { label: "Seer", title: "Choose whose role you see", note: "Pick a glowing house." },
  "seer-result": { label: "Seer's result" },
  "sniffer-check": { label: "Sniffer", title: "Choose whose role you sniff out", note: "Pick a glowing house." },
  "sniffer-result": { label: "Sniffer's result" },
  "little-girl-check": { label: "Little Girl", title: "Choose who you spy on", note: "You learn who they visited, and who came to them." },
  "little-girl-result": { label: "Little Girl's result" },
  "wolf-target": { label: "Werewolves", title: "Choose tonight's victim", note: "The pack has to agree, or the GM decides." },
  "silence-target": { label: "Throatcutter", title: "Choose whose throat you cut", note: "They cannot speak tomorrow. You can do this once per game." },
  "throatcutter-result": { label: "The cut throat" },
  "defiler-mark": { label: "Defiler", title: "Choose two players to make smelly", note: "You become smelly too." },
  "alchemist-actions": { label: "Alchemist", title: "Do you use a potion?", note: "Pick a glowing house to poison that player." },
  dawn: { label: "Dawn" },
  "night-deaths": { label: "Night deaths" },
  "death-reveal": { label: "Reveal a death" },
  "bearman-growl": { label: "The Bearman's bear" },
  "smelly-reveal": { label: "Something smells" },
  "day-check": { label: "Win check" },
  "moon-offer": { label: "Moon card", title: "Pick today's Moon card", note: "You are the mayor: your card counts for everyone." },
  "moon-applied": { label: "The Moon card takes effect" },
  "ghost-choice": { label: "Whose ghost speaks", title: "Choose whose ghost speaks", note: "Pick the house of a dead player." },
  "ghost-message": { label: "The ghost's message", title: "Send the village a message" },
  "spirit-choice": { label: "Guardian Spirit", title: "Choose the Guardian Spirit", note: "Pick the house of a dead player." },
  "aid-target": { label: "Who leaves town", title: "Choose who leaves town", note: "They are away for today and the coming night." },
  discussion: { label: "Discussion" },
  "big-bad-wolf": { label: "Big Bad Wolf", title: "Do you attack now?", note: "Everyone learns that you are the Big Bad Wolf. You can do this once." },
  "big-bad-wolf-kill": { label: "Big Bad Wolf's victim", title: "Choose who you kill", note: "Pick a glowing house." },
  "good-manners-violation": { label: "Who interrupted" },
  "skip-vote": { label: "Skip the lynch?", title: "Skip today's lynch?", note: "The lynch is only skipped if everyone agrees." },
  "lynch-start": { label: "Lynch vote" },
  "lynch-spare": { label: "Lynch vote", title: "Your turn: spare someone", note: "Pick a glowing house. The last one left is lynched." },
  "lynch-result": { label: "Lynch result" },
  "lynch-kill": { label: "The lynching" },
  "executioner-vote": { label: "Vote for an executioner", title: "Vote for an executioner", note: "The executioner decides who is lynched." },
  "executioner-tie": { label: "Executioner tie", title: "Break the tie", note: "Choose who becomes the executioner." },
  "executioner-lynch": { label: "The executioner", title: "Choose who is lynched", note: "You are the executioner." },
  "mistrust-vote": { label: "Mistrust vote", title: "Choose your closest friends", note: "One or two players. Anyone nobody chooses is lynched." },
  "mistrust-resolve": { label: "Mistrust lynchings" },
  "court-advocate": { label: "Choose an advocate", title: "Choose your advocate", note: "You are a suspect. They plead your case." },
  "court-plea": { label: "Pleas in court" },
  "court-vote": { label: "Court vote", title: "Vote in court", note: "Choose which suspect is lynched." },
  "court-tie": { label: "Court tie", title: "Decide the verdict", note: "The court is tied. Choose who is lynched." },
  "final-sentence": { label: "Final Sentence" },
  "judge-intervention": { label: "Judge", title: "Reveal yourself as the Judge?", note: "You become mayor and the lynch vote starts again." },
  "fool-reveal": { label: "The Fool" },
  "fool-win": { label: "The Fool wins", title: "Choose the next mayor", note: "You won and leave the game." },
  "hunter-shot": { label: "Hunter", title: "Do you take someone with you?", note: "Pick a glowing house to shoot that player." },
  "strict-sentence-check": { label: "Strict Sentence" },
  "day-end": { label: "End of the day" },
  "pretend-role": { label: "Pretend" }
};
export function stepTexts(step: Pick<WerewolvesStep, "kind" | "prompt">, roleLabel?: string) {
  const known = STEP_TEXTS[step.kind] ?? (step.kind.startsWith("day-check") ? { label: "Win check" } : undefined);
  const label = known?.label ?? step.kind.replace(/-/g, " ");
  return { label: step.kind === "pretend-role" && roleLabel ? `${label}: ${roleLabel}` : label, title: known?.title ?? step.prompt, note: known?.note ?? "" };
}

/** Steps where a player is chosen by picking a house, with how many players can be picked. */
export function pickLimit(step: Pick<WerewolvesStep, "kind" | "actorMode">, options: number): number {
  if (step.kind === "lovers") return 2;
  if (step.kind === "defiler-mark" || step.kind === "mistrust-vote") return Math.min(2, options);
  if (step.kind === "good-manners-violation") return options;
  if (step.kind === "fool-win") return step.actorMode === "role" ? 1 : 0;
  return ["mayor-election", "new-mayor", "wolfchild-target", "old-knight-target", "guard-check", "seer-check", "sniffer-check", "little-girl-check",
    "wolf-target", "silence-target", "alchemist-actions", "ghost-choice", "spirit-choice", "aid-target", "hunter-shot", "executioner-lynch",
    "executioner-vote", "executioner-tie", "lynch-spare", "lynch-result", "big-bad-wolf-kill", "court-advocate", "court-vote", "court-tie"].includes(step.kind) ? 1 : 0;
}

/** The player the Alchemist's potion can save tonight: an Old Knight who would die, otherwise the Werewolves' target. */
export function potionTarget(snapshot: WerewolvesSnapshot): string | null {
  const night = snapshot.nightResolution;
  const id = night?.oldKnightSaveTarget ?? night?.oldKnightVictim ?? night?.wolfTarget;
  return typeof id === "string" && snapshot.seats.some(seat => seat.id === id && seat.alive) ? id : null;
}

export type TimeOfDay = "night" | "day";

/** Whether it is night in the village. The time before the first night is still day. */
export function timeOfDay(snapshot: Pick<WerewolvesSnapshot, "phase" | "publicStep" | "result">): TimeOfDay {
  if (snapshot.phase === "lobby") return "night";
  if (snapshot.phase === "results") return snapshot.result?.winner === "werewolves" ? "night" : "day";
  return snapshot.publicStep?.phase === "night" ? "night" : "day";
}

/** The word on the sun or the moon. */
export function skyWord(snapshot: Pick<WerewolvesSnapshot, "phase" | "publicStep" | "day" | "result">): string {
  if (snapshot.phase === "lobby") return "Lobby";
  if (snapshot.phase === "results") return "The end";
  if (snapshot.publicStep?.phase === "before-first-night") return "Election";
  return `${timeOfDay(snapshot) === "night" ? "Night" : "Day"} ${snapshot.day || 1}`;
}

export const DAY_PARTS = ["Night", "Dawn", "Talk", "Lynch"] as const;
export type DayPart = typeof DAY_PARTS[number];

/** Which part of the day it is, or null when the public step does not say. */
export function dayPart(publicStep: WerewolvesSnapshot["publicStep"]): DayPart | null {
  if (!publicStep || publicStep.phase === "before-first-night") return null;
  if (publicStep.phase === "night") return "Night";
  const { kind } = publicStep;
  if (["dawn", "night-deaths", "bearman-growl", "smelly-reveal", "day-check", "moon-offer"].includes(kind)) return "Dawn";
  if (["discussion", "ghost-choice", "ghost-message", "spirit-choice", "good-manners-violation"].includes(kind)) return "Talk";
  if (["skip-vote", "day-end", "final-sentence"].includes(kind) || /^(lynch|court|day-check-after|fool)/.test(kind)) return "Lynch";
  return null;
}

/** The public events per day, newest day first; the events within a day keep their order, newest first. */
export function chronicle(events: string[], days?: (number | null)[]): { title: string; events: string[] }[] {
  const groups: { title: string; events: string[] }[] = [];
  events.map((event, index) => ({ event, day: days?.length === events.length ? days[index] : null })).reverse().forEach(({ event, day }) => {
    const title = day === null ? "" : day === 0 ? "Before the first night" : `Day ${day}`;
    if (groups.at(-1)?.title !== title) groups.push({ title, events: [] });
    groups.at(-1)!.events.push(event);
  });
  return groups;
}

export type LobbySetup = WerewolvesSnapshot["settings"];
export const isWolfRole = (snapshot: Pick<WerewolvesSnapshot, "roleCatalog">, role: WerewolvesRoleId) =>
  snapshot.roleCatalog.find(item => item.id === role)?.faction === "werewolf";

/** A safety limit that the server has too; the pool may hold more roles than there are players. */
export const MAX_ROLE_POOL = 100;

/** Why a game cannot start with this setup, or "" when it can. The server checks the same rules. */
export function setupProblem(snapshot: WerewolvesSnapshot, setup: LobbySetup): string {
  const players = snapshot.seats.length;
  const pool = setup.rolePool.length;
  const wolves = setup.rolePool.filter(role => isWolfRole(snapshot, role)).length;
  const others = players - setup.wolfCount - (pool - wolves);
  if (pool < players) return `The village has ${players} players. Add ${players - pool} more to the role pool.`;
  if (setup.wolfCount > wolves) return "There are more werewolves to deal than werewolf roles in the pool.";
  if (setup.moonCards && !setup.moonPool.length) return "Pick at least one Moon card, or turn Moon cards off.";
  if (!players) return "At least one player needs a seat.";
  if (setup.wolfCount > players) return "There are more werewolves to deal than players.";
  if (others > 0) return `Add ${others} more villager or neutral role${others === 1 ? "" : "s"}, or deal more werewolves.`;
  return "";
}

/** Problems that also stop the setup from being saved; a village can still fill up after saving. */
export function saveProblem(snapshot: WerewolvesSnapshot, setup: LobbySetup): string {
  const problem = setupProblem(snapshot, setup);
  if (setup.rolePool.length > MAX_ROLE_POOL) return `The role pool can hold at most ${MAX_ROLE_POOL} roles.`;
  return setup.rolePool.length < snapshot.seats.length || setup.moonCards && !setup.moonPool.length ? problem : "";
}

/** "Lisa", "Lisa and Hank", "Lisa, Thomas and Hank", or "nobody". */
export const listNames = (names: string[]) =>
  names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0] ?? "nobody";

/** The heading of the results, e.g. "The villagers win!". */
export const winnerTitle = (winner?: string) =>
  winner === "draw" ? "The game is a draw" : winner === "lovers" ? "The lovers win!" : `The ${winner ?? "village"} win!`;

/** How many players are left, or during the lynch vote how many can still be lynched. */
export function villageCount(snapshot: Pick<WerewolvesSnapshot, "seats" | "phase" | "publicStep" | "sparedPlayerIds">): string {
  const alive = snapshot.seats.filter(seat => seat.alive && !seat.inactive);
  if (snapshot.phase === "playing" && snapshot.publicStep?.kind === "lynch-spare") {
    return `${alive.filter(seat => !seat.absent && !snapshot.sparedPlayerIds.includes(seat.id)).length} not spared`;
  }
  return `${alive.length} of ${snapshot.seats.length} alive`;
}

/** Where each lobby seat stands around the village. An older server numbers seats without looking at places; then they follow each other. */
export function lobbyPlaces(seats: { order: number }[], total: number): number[] {
  const places = seats.map(seat => seat.order);
  return new Set(places).size === places.length && places.every(place => Number.isInteger(place) && place >= 0 && place < total) ? places : seats.map((_, index) => index);
}
