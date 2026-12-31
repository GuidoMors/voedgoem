import assert from "node:assert/strict";
import { test } from "node:test";
import { boardDelay, CARD_LANDS, COUNTER_LANDS, cueOf, momentsBetween, SHOW_MS, type Moment } from "./moments";
import { Timeline } from "./timeline";
import type { KinBattleReport, KinItem, KinMessage, KinSnapshot, KinWorld } from "./types";

const treaty = (id: string, owner: string, giver: string, def = "access-treaty") => ({ id, def, zone: `court:${owner}`, owner, giver, tapped: false }) as KinItem;
const base = (): KinSnapshot => ({
  phase: "active", round: 2, eventCount: 10, order: ["p1", "p2"], resultMessages: [{ id: 4, kind: "notice", text: "old" }], victory: null,
  seats: ["p1", "p2"].map(id => ({ id, username: id, resources: { food: 1, gold: 4, lumber: 2 } })),
  world: {
    step: "done", board: ["farmland", "forest", "plains"], items: [], buildings: [], kinPicks: { p1: "river", p2: "bards" }, charClaims: {},
    armies: [{ id: "a1", owner: "p1", tile: 0, strength: 2 }, { id: "a2", owner: "p2", tile: 2, strength: 1 }],
    play: { phase: "control", barter: null, battle: null }
  }
}) as unknown as KinSnapshot;
const after = (change: (next: KinSnapshot & { world: KinWorld }) => void, from = base()) => {
  const next = structuredClone(from) as KinSnapshot & { world: KinWorld };
  next.eventCount++;
  change(next);
  return momentsBetween(from, next);
};
const kinds = (moments: Moment[]) => moments.map(moment => moment.kind);
const message = (id: number, rest: object) => ({ id, ...rest }) as KinMessage;
const report = (more = {}): KinBattleReport => ({ id: 1, attacker: { player: "p1" }, defender: { player: "p2" }, tile: 2, immediate: false, disbanded: [], weakened: [], destroyed: null, hostages: [], army: "a1", ...more }) as unknown as KinBattleReport;

test("nothing is shown for the first page, a loaded save or a long absence", () => {
  const card = (next: KinSnapshot) => { next.resultMessages!.push(message(5, { kind: "notice", text: "", card: { id: "blackmail", by: "p1" } })); };
  assert.deepEqual(kinds(after(card)), ["card"]);
  assert.deepEqual(after(next => { card(next); next.eventCount = 10; }), []);
  assert.deepEqual(after(next => { card(next); next.eventCount = 30; }), []);
  assert.deepEqual(after(next => { card(next); next.round = 1; }), []);
  assert.deepEqual(after(next => { next.resultMessages = [message(1, { kind: "notice", text: "", card: { id: "blackmail", by: "p1" } })]; }), []);
});

test("a card goes to the army it disbands, and the board waits for it", () => {
  const moments = after(next => {
    next.world.armies.pop();
    next.resultMessages!.push(message(5, { kind: "notice", text: "", card: { id: "blackmail", by: "p1", against: "p2" } }));
  });
  assert.deepEqual(moments, [{ kind: "card", card: { id: "blackmail", by: "p1", against: "p2" }, tile: 2 }]);
  assert.equal(boardDelay(moments), CARD_LANDS);
});

test("a barter is only shown when it was accepted, and never tells about a secret card", () => {
  const offered = base();
  offered.world!.play!.barter = { from: "p1", to: "p2", source: { kind: "item", id: "x" }, give: { resources: { gold: 2 }, characters: [], treaties: [] }, take: { resources: { lumber: 1 }, characters: [], treaties: [] }, mint: [], subterfuge: "bank-heist" };
  assert.deepEqual(kinds(after(next => { next.world.play!.barter = null; }, offered)), []);
  const moments = after(next => { next.world.play!.barter = null; next.seats[0].resources.gold = 2; next.seats[1].resources.gold = 6; }, offered);
  assert.deepEqual(kinds(moments), ["barter"]);
});

test("treaties are signed, broken with a ban, and dissolved without a word", () => {
  assert.deepEqual(kinds(after(next => { next.world.items.push(treaty("t1", "p1", "p2")); })), ["sign"]);
  const signed = base();
  signed.world!.items.push(treaty("t1", "p1", "p2"));
  assert.deepEqual(kinds(after(next => { next.world.items = []; }, signed)), []);
  assert.deepEqual(kinds(after(next => { next.world.items = [{ id: "b1", def: "peace-ban", zone: "court:p2", owner: "p2", tapped: false } as KinItem]; }, signed)), ["tear"]);
  assert.deepEqual(kinds(after(next => { next.world.items = []; next.resultMessages!.push(message(5, { kind: "report", report: report() })); }, signed)), ["battle", "tear"]);
});

test("a harvest shows what the owner of the army gained", () => {
  const moments = after(next => { next.world.armies[0].status = "overexhausted"; next.seats[0].resources.food = 4; });
  assert.deepEqual(moments, [{ kind: "harvest", player: "p1", tile: 0, resource: "food", count: 3, total: 4 }]);
});

test("phases, a new world, a collapse and a victory", () => {
  assert.deepEqual(kinds(after(next => { next.world.play!.phase = "event"; })), ["phase"]);
  const setup = base();
  setup.world!.step = "setup";
  setup.round = 1;
  assert.deepEqual(kinds(after(() => {}, setup)), []);
  assert.deepEqual(kinds(after(next => { next.world.step = "done"; }, setup)), ["world"]);
  const collapse = after(next => { next.world.retiredKins = ["bards"]; delete next.world.kinPicks.p2; next.world.step = "kin"; next.world.play = null; next.world.armies.pop(); });
  assert.deepEqual([collapse[0].kind, collapse[0].kind === "collapse" && collapse[0].player, collapse[0].kind === "collapse" && collapse[0].world.armies.length], ["collapse", "p2", 2]);
  const won = after(next => { next.victory = { result: { winner: "p1", chapter: "new-dawn" }, history: [] } as unknown as KinSnapshot["victory"]; next.world.play!.phase = "event"; });
  assert.deepEqual(kinds(won), ["victory"]);
});

test("the board hears who charges, how often Smite strikes and when Counterattack lands", () => {
  const smitten: Moment[] = [{ kind: "battle", report: report({ smite: ["p1", "p2"] }) }];
  assert.deepEqual(cueOf(smitten, 3)?.clash, { army: "a1", tile: 2, smite: 4 });
  assert.equal(cueOf([{ kind: "battle", report: report({ army: undefined }) }], 3)?.clash, undefined);
  const counter: Moment[] = [{ kind: "tear", treaties: [] }, { kind: "counter", card: { id: "counterattack", by: "p2" }, tile: 2, from: 0 }, { kind: "battle", report: report({ disbanded: ["a1"] }) }];
  const cue = cueOf(counter, 4)!;
  assert.deepEqual([cue.delay, cue.counter, cue.clash], [SHOW_MS.tear + COUNTER_LANDS, { from: 0, to: 2, loss: 3 }, undefined]);
});

test("a timeline runs its steps in order, and finishing gives every step its end", () => {
  const time = new Timeline(), log: string[] = [];
  const end = time.add(0, 100, t => log.push(`a${t}`), t => t);
  time.call(end, () => { log.push("then"); time.add(0, 50, t => { if (t === 1) log.push("last"); }); });
  time.advance(50);
  assert.deepEqual(log, ["a0.5"]);
  time.finish();
  assert.deepEqual(log, ["a0.5", "a1", "then", "last"]);
  assert.equal(time.busy, false);
});
