import { CARDS } from "./cards.data";
import type { Cue } from "./world3d/cue";
import type { KinBarterOffer, KinBattleReport, KinCouncilResult, KinFound, KinItem, KinMessage, KinPlayedCard, KinPlay, KinSnapshot, KinWorld } from "./types";

// What happened between two snapshots, for the animations. Only what everybody may know: the secrets of a player are never looked at.
// Marching armies and new buildings are not in this list: the 3D board sees those by itself (world3d/moves.ts).

export type Moment =
  | { kind: "phase"; phase: KinPlay["phase"] }
  | { kind: "card"; card: KinPlayedCard; tile: number | null }
  | { kind: "counter"; card: KinPlayedCard; tile: number; from: number }
  | { kind: "barter"; offer: KinBarterOffer }
  | { kind: "sign"; treaties: KinItem[] }
  | { kind: "tear"; treaties: KinItem[] }
  | { kind: "council"; result: KinCouncilResult }
  | { kind: "harvest"; player: string; tile: number; resource: string; count: number; total: number }
  | { kind: "found"; found: KinFound }
  | { kind: "battle"; report: KinBattleReport }
  | { kind: "world" }
  | { kind: "collapse"; player: string; world: KinWorld }
  | { kind: "victory"; player: string; chapter: string; game: boolean; world: KinWorld };

// How long the ones that lie over the page take, and when a card reaches its target on the board.
export const SHOW_MS = { phase: 1150, card: 1790, counter: 2100, barter: 2300, sign: 2200, tear: 2100, council: 4900 };
export const CARD_LANDS = 1740;
export const COUNTER_LANDS = 2000;
// The ones that fill the page with a board of their own.
export const isStage = (moment: Moment): moment is Extract<Moment, { kind: "world" | "collapse" | "victory" }> => ["world", "collapse", "victory"].includes(moment.kind);
export const isShow = (moment: Moment) => moment.kind in SHOW_MS || moment.kind === "harvest" || isStage(moment);

// More actions than this between two snapshots: somebody was away, or another game was loaded.
const MANY_ACTIONS = 5;
const GOODS = ["food", "lumber", "stone", "gold", "gear", "mana"];

const cardDef = (id: string) => CARDS.find(card => card.id === id);
const newestId = (messages: KinMessage[] | undefined) => Math.max(0, ...(messages ?? []).map(message => message.id));
const isTreaty = (item: KinItem) => cardDef(item.def)?.kind === "treaty" && item.zone.startsWith("court:");
const total = (goods: KinBarterOffer["give"]) => Object.values(goods.resources).reduce((sum, amount) => sum + amount, 0) + goods.characters.length + goods.treaties.length;

export function momentsBetween(before: KinSnapshot, after: KinSnapshot): Moment[] {
  const old = before.world, now = after.world;
  const actions = after.eventCount - before.eventCount;
  if (!old || !now || actions <= 0 || actions > MANY_ACTIONS || before.order.join() !== after.order.join() || after.round < before.round) return [];

  const list: Moment[] = [];
  const retired = now.retiredKins?.length ?? 0;
  if (old.step !== "done" && now.step === "done" && retired === 0 && !after.victory?.history.length && after.round <= 1) return [{ kind: "world" }];

  // Winning comes last, also when the page of this chapter is already gone.
  const ending: Moment[] = [];
  const chapters = after.victory?.history ?? [], won = chapters.length > (before.victory?.history.length ?? 0) ? chapters[chapters.length - 1] : undefined;
  const result = after.victory?.result && !before.victory?.result ? after.victory.result : undefined;
  if (result) ending.push({ kind: "victory", player: result.winner, chapter: result.chapter, game: true, world: now });
  else if (won) ending.push({ kind: "victory", player: won.winner, chapter: won.chapter, game: false, world: now });
  if (retired > (old.retiredKins?.length ?? 0)) {
    const player = after.order.find(id => old.kinPicks[id] && !now.kinPicks[id]);
    return player ? [{ kind: "collapse", player, world: old }] : [];
  }
  if (old.step !== "done" || now.step !== "done" || !old.play) return ending;

  const seen = newestId(before.resultMessages);
  const messages = newestId(after.resultMessages) < seen ? [] : (after.resultMessages ?? []).filter(message => message.id > seen);
  const reports = messages.flatMap(message => message.kind === "report" ? [message.report] : []);
  const armies = new Map(now.armies.map(army => [army.id, army]));
  const amount = (snapshot: KinSnapshot, player: string, resource: string) => snapshot.seats.find(seat => seat.id === player)?.resources[resource] ?? 0;

  const offer = old.play.barter;
  if (offer && !now.play?.barter && accepted(before, after, offer)) list.push({ kind: "barter", offer });

  for (const message of messages) {
    if (message.kind === "notice" && message.card) {
      const card = message.card, battle = old.play.battle;
      if (card.id === "counterattack" && battle) {
        const from = old.armies.find(army => army.id === battle.army)?.tile;
        if (from !== undefined) list.push({ kind: "counter", card, tile: battle.tile, from });
      } else {
        const gone = old.armies.filter(army => !armies.has(army.id));
        list.push({ kind: "card", card, tile: card.id === "blackmail" && gone.length === 1 ? gone[0].tile : null });
      }
    } else if (message.kind === "council" && message.council.votes?.length) list.push({ kind: "council", result: message.council });
    else if (message.kind === "found") list.push({ kind: "found", found: message.found });
    else if (message.kind === "report") list.push({ kind: "battle", report: message.report });
  }

  const had = new Set(old.items.map(item => item.id)), has = new Set(now.items.map(item => item.id));
  const signed = now.items.filter(item => isTreaty(item) && item.giver && !had.has(item.id));
  if (signed.length > 0) list.push({ kind: "sign", treaties: signed });
  // A treaty that is only dissolved goes quietly. It was broken when it cost somebody a ban, or when its two players just fought.
  const banned = now.items.filter(item => !had.has(item.id) && cardDef(item.def)?.kind === "ban").map(item => item.owner);
  const torn = old.items.filter(item => isTreaty(item) && !has.has(item.id) && item.giver && (banned.includes(item.owner) || banned.includes(item.giver)
    || reports.some(({ attacker, defender }) => [attacker.player, defender.player].sort().join() === [item.owner, item.giver].sort().join())));
  if (torn.length > 0) list.push({ kind: "tear", treaties: torn });

  if (old.play.phase === "control" && !reports.length) for (const army of old.armies) {
    const next = armies.get(army.id);
    if (army.status || !next?.status || next.tile !== army.tile || !["farmland", "forest", "mountain"].includes(old.board[army.tile])) continue;
    const resource = GOODS.find(id => amount(after, army.owner, id) > amount(before, army.owner, id));
    if (!resource) continue;
    const total = amount(after, army.owner, resource);
    list.push({ kind: "harvest", player: army.owner, tile: army.tile, resource, count: Math.min(6, total - amount(before, army.owner, resource)), total });
  }
  if (now.play && now.play.phase !== old.play.phase && ending.length === 0) list.push({ kind: "phase", phase: now.play.phase });
  return [...list, ...ending];
}

// An offer that is gone was accepted when something it names changed hands.
function accepted(before: KinSnapshot, after: KinSnapshot, offer: KinBarterOffer): boolean {
  const treaties = new Set(before.world!.items.map(item => item.id));
  if (offer.mint.some(entry => after.world!.items.some(item => !treaties.has(item.id) && item.def === entry.def && [offer.from, offer.to].includes(item.owner ?? "")))) return total(offer.give) + total(offer.take) > 0;
  const seat = (snapshot: KinSnapshot, player: string) => snapshot.seats.find(entry => entry.id === player)?.resources ?? {};
  for (const [giver, goods] of [[offer.from, offer.give], [offer.to, offer.take]] as const) {
    if (goods.characters.some(id => after.world!.charClaims[id] !== giver)) return true;
    if (goods.treaties.some(id => after.world!.items.find(item => item.id === id)?.owner !== giver)) return true;
    if (Object.entries(goods.resources).some(([id, count]) => count > 0 && (seat(after, giver)[id] ?? 0) !== (seat(before, giver)[id] ?? 0))) return true;
  }
  return false;
}

// How long the board waits before it shows the change: until the card that caused it has landed.
export function boardDelay(moments: Moment[]): number {
  let at = 0;
  for (const moment of moments) {
    if (moment.kind === "card") return moment.tile === null ? 0 : at + CARD_LANDS;
    if (moment.kind === "counter") return at + COUNTER_LANDS;
    if (moment.kind in SHOW_MS) at += SHOW_MS[moment.kind as keyof typeof SHOW_MS];
  }
  return 0;
}

const SMITE_DICE = 2, COUNTER_LOSS = 3;
// What the 3D board has to know about these moments. `id` is different for every group of moments.
export function cueOf(moments: Moment[], id: number): Cue | null {
  if (id === 0 || moments.length === 0) return null;
  const battle = moments.flatMap(moment => moment.kind === "battle" && moment.report.army ? [moment.report] : [])[0];
  const counter = moments.find(moment => moment.kind === "counter");
  return {
    id,
    delay: boardDelay(moments),
    found: moments.flatMap(moment => moment.kind === "found" ? [moment.found] : []),
    // Counterattack can end an attack before there is a battle.
    clash: battle && !(counter && battle.disbanded.includes(battle.army!)) ? { army: battle.army!, tile: battle.tile, smite: (battle.smite?.length ?? 0) * SMITE_DICE } : undefined,
    counter: counter && { from: counter.from, to: counter.tile, ...(battle?.disbanded.includes(battle.army!) ? { loss: COUNTER_LOSS } : {}) }
  };
}
