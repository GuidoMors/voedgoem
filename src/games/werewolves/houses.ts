import { houseShapes } from "./art";
import type { StepChoice } from "./choice";
import type { Mark } from "./marks";
import { isRecord } from "./logic";
import type { WerewolvesRoleId, WerewolvesSeat, WerewolvesSnapshot } from "./types";
import type { HouseView } from "./Village";

/** Who looked at whom, so that their symbol can hang on that house. */
const CHECKS: [key: string, role: WerewolvesRoleId, fact: string][] = [
  ["little-girl-check", "little-girl", "checked by the Little Girl"],
  ["sniffer-check", "sniffer", "checked by the Sniffer"],
  ["guard-check", "guard", "checked by the Guard"],
  ["seer-check", "seer", "seen by the Seer"]
];

interface HouseOptions {
  snapshot: WerewolvesSnapshot;
  userId: string;
  /** Whether private information may be on the screen: always for the GM, after "Reveal secrets" for a player. */
  secrets: boolean;
  isDisplay?: boolean;
  /** The choice that is made by picking houses, if there is one right now. */
  choice?: StepChoice | null;
  /** Houses that glow although they cannot be chosen, so that the glow does not give away a secret. */
  decoys?: string[];
  onPick?: (id: string) => void;
  verb?: string;
  /** What the chosen house says. */
  pickedText?: string;
}

/**
 * What each house in the village shows. Public facts always show; private ones only with secrets.
 * Everything comes from the viewer's own snapshot, so nothing here can reveal more than the server sent.
 */
export function villageHouses({ snapshot, userId, secrets, isDisplay = false, choice, decoys = [], onPick, verb = "Choose", pickedText = "Your choice" }: HouseOptions): HouseView[] {
  const { publicStep, court } = snapshot;
  const shapes = houseShapes(snapshot.seats.map(seat => seat.id));
  const results = snapshot.phase === "results";
  const winners = new Set(results ? snapshot.result?.winners ?? [] : []);
  const spared = new Set(snapshot.sparedPlayerIds);
  const sparing = publicStep?.kind === "lynch-spare";
  const isPrivate = secrets && !isDisplay;
  const step = snapshot.currentStep?.kind ?? snapshot.privatePrompt?.kind;
  const night = publicStep?.phase === "night";

  // Private facts about other players, from the GM's overview or from the viewer's own results.
  const known = new Map<string, { role?: WerewolvesRoleId; sign: WerewolvesRoleId; facts: string[] }>();
  if (isPrivate && !results) {
    const everyone = snapshot.isGM ? Object.values(snapshot.gmPrivateResults ?? {}) : [snapshot.privateResults];
    for (const results of everyone) for (const [key, sign, fact] of CHECKS) {
      const result = results?.[key];
      if (!isRecord(result) || typeof result.targetId !== "string") continue;
      const role = result.result === "role" ? result.role as WerewolvesRoleId : undefined;
      known.set(result.targetId, { sign, role: role ?? known.get(result.targetId)?.role, facts: [...known.get(result.targetId)?.facts ?? [], fact] });
    }
  }
  const ownAction = (key: string) => {
    const value = isPrivate && !snapshot.isGM ? snapshot.privateResults[`action:${key}`] : undefined;
    return isRecord(value) ? value : undefined;
  };
  const tonight = isPrivate && (night || publicStep?.kind === "dawn" || publicStep?.kind === "night-deaths");
  const protectedId = !tonight ? undefined : snapshot.isGM ? snapshot.nightResolution?.oldKnightTarget : ownAction("old-knight-target")?.targetId;
  const potions = ownAction("alchemist-actions");
  const savedId = !tonight ? undefined : snapshot.isGM ? snapshot.nightResolution?.alchemistSaveTarget : potions?.saveTarget;
  const poisonedId = !tonight ? undefined : snapshot.isGM ? snapshot.nightResolution?.poisonTarget : potions?.poisonTarget;

  const pack = isPrivate && step === "wolf-target" ? snapshot.isGM
    ? Object.entries(snapshot.currentStep?.submissions ?? {}).map(([id, value]) => ({ userId: id, targetId: typeof value.targetId === "string" ? value.targetId : null }))
    : snapshot.wolfSubmissions ?? [] : [];
  const packSize = snapshot.seats.filter(seat => seat.alive && !seat.absent && seat.faction === "werewolf").length;

  return snapshot.seats.map(seat => {
    const you = seat.id === userId;
    const marks: Mark[] = [];
    const facts: string[] = [];
    const add = (mark: Mark, fact: string) => { marks.push(mark); facts.push(fact); };
    const view: HouseView = {
      id: seat.id, name: seat.username, shape: shapes[seat.id], alive: seat.alive || !!seat.inactive,
      marks, facts, isYou: you, disconnected: !seat.connected
    };

    if (!seat.alive && !seat.inactive) add("dead", "dead");
    if (seat.inactive || winners.has(seat.id)) { add("won", "won"); view.status = { text: results ? "Winner" : "Won, out of play", tone: "gold" }; }
    if (seat.mayor) add("mayor", "mayor");
    if (publicStep?.phase === "before-first-night" && !snapshot.mayorId && snapshot.mayorCandidates.includes(seat.id)) add("candidate", "runs for mayor");
    if (seat.smelly) add("smelly", "smelly");
    if (seat.absent) { add("away", "out of town"); view.windows = "dark"; }
    if (snapshot.interruptedIds?.includes(seat.id)) add("interrupted", "interrupted today and cannot vote");
    if (snapshot.ghostMessage?.ghostId === seat.id) { add("ghost", "sent a ghost's message"); view.windows = "ghost"; }
    if (snapshot.guardianSpirit?.id === seat.id) { add("spirit", "Guardian Spirit"); view.windows = "ghost"; }

    if (sparing && seat.alive) {
      if (publicStep.voterId === seat.id) { add("voting", "votes now"); view.size = "big"; view.status = { text: "Voting now", tone: "gold" }; }
      else if (spared.has(seat.id)) { add("spared", ""); view.size = "small"; view.status = { text: "Spared", tone: "green" }; }
      else if (!seat.absent) { add("risk", ""); view.size = "big"; view.status = { text: "Not spared", tone: "plain" }; }
    }
    if (court?.suspects.includes(seat.id)) { add("suspect", ""); view.size = "big"; view.status = { text: "Suspect", tone: "gold" }; }
    const clients = court?.suspects.filter(id => court.advocates[id] === seat.id) ?? [];
    if (clients.length) { add("advocate", ""); view.status = { text: `Advocate of ${snapshot.seats.find(item => item.id === clients[0])?.username}`, tone: "plain" }; }
    if (publicStep?.lynchTargetId === seat.id) { add("lynch", ""); view.size = "big"; view.status = { text: "About to be lynched", tone: "red" }; }

    if (isPrivate && snapshot.lovers?.includes(seat.id)) add("love", "in love");
    if (isPrivate && snapshot.wolfchildTarget === seat.id) add("imitated", "imitated by a Wolfchild");
    if (isPrivate && (seat.throatCut || seat.silenced)) { add("cut", ""); view.status ??= { text: "Throat cut", tone: "red" }; }
    if (protectedId === seat.id) add("protected", "protected");
    if (savedId === seat.id) add("saved", "saved by a potion");
    if (poisonedId === seat.id) add("poisoned", "poisoned");
    const check = known.get(seat.id);
    if (check) { view.sign = check.sign; facts.push(...check.facts); }

    const isPublicRole = seat.publiclyRevealed || results;
    if (seat.role && (isPublicRole || isPrivate)) { view.role = seat.role; view.faction = roleFaction(snapshot, seat.role); }
    else if (check?.role) { view.role = check.role; view.faction = roleFaction(snapshot, check.role); }
    // The windows follow the side a player is on now, which changes for a Wolfchild.
    if (view.role && (seat.faction ?? view.faction) === "werewolf" && seat.alive) view.windows ??= "wolf";

    applyPack(view, seat);
    applyChoice(view, seat);
    return { ...view, facts: facts.filter(Boolean) };
  });

  function applyPack(view: HouseView, seat: WerewolvesSeat) {
    const votes = pack.filter(item => item.targetId === seat.id).length;
    if (!votes) return;
    view.glow = "other";
    view.status = { text: `${votes} of ${packSize} chose`, tone: "orange" };
    if (snapshot.wolfWarning || snapshot.currentStep?.wiseWolfWarning) { view.marks.push("warned"); view.facts.push("risky target, warns the Wise Wolf"); }
  }

  function applyChoice(view: HouseView, seat: WerewolvesSeat) {
    const tipped = !isDisplay && snapshot.spiritTurn?.targetId === seat.id;
    if (tipped) { view.marks.push("tip"); view.facts.push("glows: a tip from the Guardian Spirit"); view.glow ??= "tip"; }
    if (!choice?.options.length) return;
    const on = choice.picked.includes(seat.id);
    const can = choice.options.some(option => option.id === seat.id);
    if (!on && !can && !decoys.includes(seat.id)) return;
    view.glow = on ? "on" : view.glow === "other" ? "other" : "can";
    view.verb = verb;
    view.onPick = () => onPick?.(seat.id);
    if (!on) return;
    if (view.status?.tone === "orange") view.status = { ...view.status, tone: "red" };
    else view.status = { text: pickedText, tone: publicStep?.phase === "night" ? "red" : "green" };
    if (isPrivate && step === "wolf-target") { view.marks.push("victim"); view.victim = true; }
  }
}

const roleFaction = (snapshot: WerewolvesSnapshot, role: WerewolvesRoleId) => snapshot.roleCatalog.find(item => item.id === role)?.faction;
