import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ExplorationBoard } from "./Exploration";
import { banReason, includeGroups, promiseText, promiseWarning } from "./labels";
import { hasChapterStep, missingLeader } from "./chapters";
import type { KinSnapshot, KinVictory, KinWorld } from "./types";

const victory = (relics: Record<string, number>): KinVictory => ({
  chapter: "exploration",
  history: [],
  leader: "p1",
  needed: 0,
  standings: Object.fromEntries(Object.entries(relics).map(([player, relicCount]) => [
    player,
    { population: 0, strength: 0, treaties: 0, mana: 0, technologies: 0, relics: relicCount }
  ])),
  leaders: { population: null, strength: null, treaties: null, mana: null, technologies: null, relics: null },
  points: {},
  result: null
});

test("Kin Exploration victory UI renders placement and zero-relic ties", () => {
  const world = {
    exploration: { placed: 2, target: 9, placing: true, player: "p1", tiles: [4, 5], ruins: 3 },
    blocks: [{ tile: 1, kind: "ruins" }]
  } as Pick<KinWorld, "exploration" | "blocks">;
  const html = renderToStaticMarkup(createElement(ExplorationBoard, {
    world,
    victory: victory({ p1: 0, p2: 0 }),
    names: { p1: "One", p2: "Two" }
  }));
  assert.match(html, /Additional ruins placed/);
  assert.match(html, /Normal play is paused/);
  assert.match(html, /including zero/);
});


const lobby = (options: Partial<KinSnapshot["options"]>) => ({
  options: { mode: "short", chapter: "new-dawn", leader: null, testing: false, ...options },
  seats: [{ id: "p1", username: "One" }, { id: "p2", username: "Two" }]
}) as KinSnapshot;

test("Kin short games ask for a leader only outside New Dawn", () => {
  assert.equal(missingLeader(lobby({})), null);
  assert.equal(hasChapterStep(lobby({})), false);
  assert.match(missingLeader(lobby({ chapter: "empire" })) ?? "", /leader/);
  assert.match(missingLeader(lobby({ chapter: "empire", leader: "gone" })) ?? "", /leader/);
  assert.equal(missingLeader(lobby({ chapter: "empire", leader: "p2" })), null);
  assert.equal(missingLeader(lobby({ chapter: "empire", mode: "long" })), null);
});

test("Kin bans say why the player has them", () => {
  const names = { p2: "Two" };
  assert.equal(banReason({ reason: { kind: "attack", player: "p2" } }, names), "You attacked Two.");
  assert.equal(banReason({ reason: { kind: "toll", player: "p2" } }, names), "You refused to pay the River Toll of Two.");
  assert.equal(banReason({ reason: { kind: "promise", player: "p2", promise: "Be kind." } }, names), "You broke the promise: “Be kind.”");
  assert.equal(banReason({}, names), undefined);
});

test("a promise about an action can name the players of the game, never the giver or a Kin that nobody plays", () => {
  const names = { p1: "One", p2: "Two", "kin:lumon": "Pride of Lumon" };
  assert.deepEqual(includeGroups(["player", "resource:gold", "card:peace-treaty"], ["p1", "p2"], "p1", names), [
    { label: "Player", options: [{ id: "player:p2", label: "Two" }] },
    { label: "Resource", options: [{ id: "resource:gold", label: "Gold" }] },
    { label: "Treaty", options: [{ id: "card:peace-treaty", label: "Peace Treaty" }] }
  ]);
  assert.equal(promiseText({ action: "battle" }, names), "I will not use Battle.");
  assert.equal(promiseText({ action: "battle", includes: "player:p2" }, names), "I will not use Battle in a way that includes Two.");
  const item = { id: "i1", def: "promise-treaty", zone: "court:p2", owner: "p2", tapped: false, giver: "p1", promise: "I will not use Battle.", avoid: { action: "battle" } };
  assert.match(promiseWarning([item], "p1", "battle", names) ?? "", /You promised Two: “I will not use Battle.” Breaking a promise/);
  assert.equal(promiseWarning([item], "p1", "move", names), undefined);
  assert.equal(promiseWarning([item], "p2", "battle", names), undefined);
});
