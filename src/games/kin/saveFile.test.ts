import assert from "node:assert/strict";
import { test } from "node:test";
import { kin } from "../../../../voedgoem-server/src/games/kin/index";
import { kinBotMove } from "../../../../voedgoem-server/src/games/kin/bots";
import { KINS } from "../../../../voedgoem-server/src/games/kin/kins";
import { KIN_NAMES } from "./labels";
import { createState, dispatch } from "../../../../voedgoem-server/src/games/kin/engine";
import type { KinState } from "../../../../voedgoem-server/src/games/kin/types";
import { matchSeats } from "./History";
import { createSave, historyParts, readSave, stringify } from "./saveFile";
import type { KinSnapshot } from "./types";

// "Bot 1" and "Bot 10" check that a name inside another name is not mixed up; "gold" is also the name of a resource.
const NAMES: Record<string, string> = { "bot-1": "Bot 1", "bot-10": "Bot 10", u7: "gold" };
const people = new Map(Object.entries(NAMES));
const actor = (id: string) => ({ id, username: NAMES[id], isHost: id === "bot-1" });
const act = (state: KinState, id: string, type: string, extra: Record<string, unknown> = {}) => dispatch(state, { ...extra, type, actor: actor(id) });

function started(seed: number, options: Record<string, unknown> = {}): KinState {
  const state = createState(seed);
  for (const id of Object.keys(NAMES)) assert.equal(act(state, id, "join"), null);
  assert.equal(act(state, "bot-1", "setOptions", options), null);
  assert.equal(act(state, "bot-1", "start"), null);
  state.gameId = "11111111-2222-3333-4444-555555555555";
  return state;
}
function step(state: KinState): boolean {
  for (const id of state.order) {
    const move = state.world?.step === "chapter" && state.chapter?.leader === id && !kinBotMove(state, id) ? { type: "beginChapter" } : kinBotMove(state, id);
    if (move && act(state, id, String(move.type), move) === null) return true;
  }
  return false;
}
// As it arrives in the browser.
const snapshotOf = (state: KinState, viewer = "u7") => JSON.parse(JSON.stringify(kin.snapshot(state, viewer, new Set(state.order)))) as KinSnapshot;
const toText = (state: KinState) => stringify(createSave(snapshotOf(state)) as never);
const same = Object.fromEntries(Object.entries(NAMES).map(([id, name]) => [name, id]));
const load = (text: string, playerOf = same, users = people) => kin.load!(JSON.parse(JSON.stringify(readSave(text).toGame(playerOf))), users, { userId: "u7", username: "gold" });
function loaded(text: string, playerOf = same, users = people): KinState {
  const result = load(text, playerOf, users);
  assert.ok("state" in result, "error" in result ? result.error : "");
  return result.state;
}
// Everything except what a save leaves out or adds on purpose.
const comparable = (state: KinState) => {
  const { eventCount: _eventCount, history, seats: _seats, resultMessages: _messages, ...rest } = JSON.parse(JSON.stringify(state)) as KinState;
  return { ...rest, history: history.filter(entry => !entry.text.includes("loaded this game")) };
};

test("a Kin game comes back the same from its save file, in every stage and chapter", () => {
  let checked = 0;
  for (const options of [{ mode: "simplified" }, { mode: "short" }, { mode: "campaign" }, ...["commonwealth", "kingdom", "empire", "exploration"].map(chapter => ({ mode: "short", chapter, leader: "bot-10" }))]) {
    const state = started(5, options);
    for (let count = 0; count < 330 && step(state); count++) {
      if (count % 23 !== 0) continue;
      assert.deepEqual(comparable(loaded(toText(state))), comparable(state), `${JSON.stringify(options)} at step ${count}`);
      checked++;
    }
    assert.ok(state.play || state.result, JSON.stringify(options));
  }
  assert.ok(checked > 60);
});

function playing(options: Record<string, unknown> = { mode: "short" }): KinState {
  const state = started(9, options);
  while (!state.play && step(state));
  assert.ok(state.play);
  return state;
}

test("a loaded game goes on exactly like the original", () => {
  const state = playing();
  const copy = loaded(toText(state));
  for (let count = 0; count < 60; count++) {
    const id = state.play!.turn;
    assert.equal(act(state, id, "pass"), act(copy, id, "pass"));
  }
  assert.ok(state.round > 1);
  assert.deepEqual({ ...comparable(copy), history: [] }, { ...comparable(state), history: [] });
});

test("the file is readable: names, tiles and one line per building instead of ids", () => {
  const state = playing();
  const text = toText(state);
  assert.match(text, /"name": "@Bot 10"/);
  assert.match(text, /^ {4}\{ "id": "b\d+", "def": "[a-z-]+", "owner": "@.+", "kind": "tile", "tile": "row \d+, column \d+" \},?$/m);
  assert.match(text, /^ {6}"~ /m);
  assert.doesNotMatch(text, /bot-1|"u7"|:u7/);
  assert.deepEqual(JSON.parse(text), JSON.parse(JSON.stringify(createSave(snapshotOf(state), new Date(JSON.parse(text).savedAt as string)))));
});

test("other people can take over the seats", () => {
  const state = playing();
  const users = new Map([["n1", "Anna"], ["bot-10", "Bot 10"], ["bot-1", "Bot 1"]]);
  const result = loaded(toText(state), { "Bot 1": "bot-10", "Bot 10": "bot-1", gold: "n1" }, users);
  assert.deepEqual(result.order.map(id => result.players[id].username).sort(), ["Anna", "Bot 1", "Bot 10"]);
  assert.equal(result.world!.kinPicks.n1, state.world!.kinPicks.u7);
  assert.equal(result.world!.kinPicks["bot-1"], state.world!.kinPicks["bot-10"]);
  assert.ok(result.items.some(item => item.zone === "court:n1" && item.owner === "n1"));
  assert.doesNotMatch(JSON.stringify(result), /"u7"|:u7|\{u7\}/);
  assert.ok(result.history.some(entry => entry.player === "n1"));
  assert.equal(result.history.at(-1)!.text, "gold loaded this game from a save file.");
});

test("edits are used, and mistakes are explained without a game", () => {
  const state = playing();
  const text = toText(state);
  const edited = (change: (file: any) => void) => { const file = JSON.parse(text); change(file); return stringify(file); };
  const richer = loaded(edited(file => { file.players[0].resources.gold = 77; file.buildings[0].tile = "row 1, column 2"; }));
  assert.equal(richer.players[state.order[0]].resources.gold, 77);
  assert.equal(richer.buildings[0].tile, 1);

  const error = (change: (file: any) => void) => {
    try { const result = load(edited(change)); return "error" in result ? result.error : "loaded"; } catch (cause) { return (cause as Error).message; }
  };
  assert.match(error(file => { file.buildings[0].tile = "row 15, column 2"; }), /"row 15, column 2" is not on the board/);
  assert.match(error(file => { file.buildings[0].def = "casino"; }), /unknown building: "casino"/);
  assert.match(error(file => { file.buildings[0].owner = "@Nobody"; }), /@Nobody is not in the list of players/);
  assert.match(error(file => { file.players[0].resources.gold = -1; }), /whole number of gold, not -1/);
  assert.match(error(file => { file.players[0].resources.bitcoin = 1; }), /unknown resource: bitcoin/);
  assert.match(error(file => { file.board.map[2] = "~ ~"; }), /Row 3 of the map has 2 tiles/);
  assert.match(error(file => { file.cards.find((card: any) => card.zone === "court:@gold").zone = "court:@Bot 1"; }), /must be its owner too/);
  assert.match(error(file => { file.turn.turn = "nobody"; }), /turn of an unknown player/);
  assert.match(error(file => { delete file.buildings; }), /"buildings" must be a list/);
  assert.match(error(file => { delete file.setup.pile; delete file.turn.verdicts; }), /missing/);
  assert.throws(() => readSave("{ nope"), /not valid JSON/);
  assert.throws(() => readSave("{}"), /not a Kin save file/);
  const absent = load(text, same, new Map([["u7", "gold"]]));
  assert.match("error" in absent ? absent.error : "", /in the lobby/);
  const twice = load(text, { ...same, gold: "bot-1" });
  assert.match("error" in twice ? twice.error : "", /different player/);
});

test("the client knows the names of all Kin", () => {
  assert.deepEqual(KIN_NAMES, Object.fromEntries(KINS.map(kin => [kin.id, kin.name])));
});

test("seats are matched with people by name, and the history shows current names", () => {
  assert.deepEqual(matchSeats([{ name: "Anna" }, { name: "Bob" }], [{ id: "x", username: "anna" }]), { Anna: "x", Bob: "" });
  assert.deepEqual(historyParts("attacked {u7} on row 1.", { u7: "Cas" }), [{ text: "attacked " }, { text: "Cas", player: "u7" }, { text: " on row 1." }]);
});
