import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { WerewolvesLobby } from "./Lobby";
import { HOUSES, fitVillage, houseLabel, houseShapes, seatRing } from "./art";
import { GameSetup } from "./LobbyScreen";
import { villageHouses } from "./houses";
import { playsOpening } from "./opening";
import { PrivateResult } from "./panels";
import { nearestSpot } from "./seating";
import { actionFromDraft, chronicle, confirmationSummary, draftFromAction, listNames, lobbyPlaces, saveProblem, setupProblem, skyWord, timeOfDay, villageCount } from "./logic";
import type { WerewolvesRole, WerewolvesSeat, WerewolvesSnapshot, WerewolvesStep } from "./types";

const role = (id: WerewolvesRole["id"], name: string, faction: WerewolvesRole["faction"]): WerewolvesRole =>
  ({ id, name, faction, icon: `${id}.svg`, iconPath: "M0 0", rule: `Rule of the ${name}.` });
const catalog = [role("werewolf", "Werewolf", "werewolf"), role("big-bad-wolf", "Big Bad Wolf", "werewolf"), role("villager", "Villager", "villager"),
  role("seer", "Seer", "villager"), role("alchemist", "Alchemist", "villager"), role("wolfchild", "Wolfchild", "neutral")];

const seat = (id: string, change: Partial<WerewolvesSeat> = {}): WerewolvesSeat => ({
  id, username: id[0].toUpperCase() + id.slice(1), order: 0, alive: true, connected: true, mayor: false, silenced: false, absent: false, publiclyRevealed: false, ...change
});
const step = (kind: string, change: Partial<WerewolvesStep> = {}): WerewolvesStep => ({ id: kind, phase: "night", day: 1, kind, prompt: `Prompt of ${kind}`, actorMode: "role", ...change });

function snapshotWith(change: Partial<WerewolvesSnapshot> = {}): WerewolvesSnapshot {
  return {
    type: "snapshot", game: "werewolves", name: "Test", host: { id: "gm", name: "GM" },
    maxPlayers: 20, spectators: [], bots: [], phase: "playing", isGM: false, day: 1, firstNight: false, townName: "Krommerijn",
    seats: [seat("anna"), seat("bob"), seat("carl"), seat("dora")],
    settings: { rolePool: ["werewolf", "villager", "villager", "seer"], wolfCount: 1, skipLynch: false, hideRolesOnDeath: false, moonCards: false, moonPool: [] },
    viewer: { id: "anna", role: "seer", alive: true, faction: "villager" }, roleCatalog: catalog, rolePool: [], wolfCount: 1, villageCapacity: 4, villageCount: 4,
    gm: { id: "gm", username: "GM", connected: true }, mayorId: null, mayorCandidates: [], lovers: null, wolfchildTarget: null,
    publicStep: { phase: "night", day: 1, kind: "night", prompt: "Night actions are in progress." }, privatePrompt: null, currentStep: null, stepsRemaining: [], upcomingSteps: [],
    stepHistory: [], sparedPlayerIds: [], canAct: false, action: null, privateResults: {},
    publicActions: { bearGrowl: null, bigBadRevealed: false, moonCard: null, moonCardName: null },
    moonCatalog: [], moonOffers: [], moonDeckRemaining: 0, events: [], deaths: [], buried: false, result: null,
    options: { join: false, leave: false, configure: false, setGM: false, start: false, selectAction: false, gmAction: false, confirmStep: false },
    rules: { general: [], roles: [], moonCards: [] }, ...change
  };
}

function render(snapshot: WerewolvesSnapshot, userId: string, isAdmin = false, width = 1400): string {
  const previousWindow = globalThis.window;
  const matchMedia = (query: string) => ({ matches: query.includes("max") ? width <= Number(query.match(/\d+/)) : query.includes("min") && width >= Number(query.match(/\d+/)) });
  Object.assign(globalThis, { window: { devicePixelRatio: 1, matchMedia } });
  try {
    const html = renderToStaticMarkup(createElement(WerewolvesLobby, { snapshot, userId, isHost: isAdmin, isAdmin, send: () => {} }));
    // Without the drawings, which would bury the text of a failing test.
    return html.replace(/<path[^>]*>(<\/path>)?/g, "");
  } finally {
    if (previousWindow === undefined) delete (globalThis as { window?: unknown }).window;
    else globalThis.window = previousWindow;
  }
}

/** The player's own turn, as the server sends it. */
const turn = (kind: string, data?: Record<string, unknown>): Partial<WerewolvesSnapshot> =>
  ({ canAct: true, privatePrompt: { id: kind, kind, prompt: `Prompt of ${kind}`, role: "seer", data } });

test("the GM sees every vote, the script and the confirm button", () => {
  const current = step("mayor-nominations", { phase: "before-first-night", actorMode: "living", submissions: { anna: { candidate: false }, bob: { candidate: true } } });
  const html = render(snapshotWith({ isGM: true, viewer: null, publicStep: current, currentStep: current, stepsRemaining: [current, step("mayor-election", { phase: "before-first-night" })], upcomingSteps: [{ phase: "night", steps: ["Close your eyes"] }] }), "gm");
  const buttons = (name: string) => [...html.matchAll(/<span>(\w+)<\/span><div role="group"[^>]*>(.*?)<\/div>/g)].find(row => row[1] === name)![2].match(/aria-pressed="\w+"/g);
  assert.deepEqual(buttons("Anna"), ['aria-pressed="false"', 'aria-pressed="true"'], "Anna said no");
  assert.deepEqual(buttons("Bob"), ['aria-pressed="true"', 'aria-pressed="false"'], "Bob said yes");
  assert.deepEqual(buttons("Carl"), ['aria-pressed="false"', 'aria-pressed="false"'], "Carl has not answered");
  assert.match(html, /Close your eyes/);
  assert.match(html, /Mayor election/);
  assert.match(html, />Confirm and continue<\/button>/);
});

test("the opening plays once per visit, in the lobby and in a game, and not after a remount or with reduced motion", () => {
  assert.equal(playsOpening(false, Infinity, false), true);
  assert.equal(playsOpening(true, 60_000, false), true, "a later visit to the same lobby");
  assert.equal(playsOpening(false, 10, false), true, "straight into another lobby");
  assert.equal(playsOpening(true, 10, false), false, "just closed");
  assert.equal(playsOpening(true, -Infinity, false), false, "switching to a test bot, while the old screen is still open");
  assert.equal(playsOpening(false, Infinity, true), false, "reduced motion");
  assert.match(render(snapshotWith({ phase: "lobby" }), "anna"), /ww-lobby wide opening/);
  assert.match(render(snapshotWith(), "anna"), /ww-game wide opening/);
});

test("the GM gets buttons for a few answers and a dropdown for many", () => {
  const vote = (kind: string, submissions: WerewolvesStep["submissions"], change: Partial<WerewolvesSnapshot> = {}) => {
    const current = step(kind, { phase: "day", actorMode: "living", submissions });
    return render(snapshotWith({ isGM: true, viewer: null, publicStep: current, currentStep: current, ...change }), "gm");
  };
  const few = vote("mayor-election", {}, { mayorCandidates: ["anna", "bob"] });
  assert.doesNotMatch(few, /<select/);
  assert.match(few, />Abstain<\/button>.*>Anna<\/button>.*>Bob<\/button>/);
  const many = vote("mayor-election", { anna: { targetId: "carl" } }, { mayorCandidates: ["anna", "bob", "carl"] });
  assert.equal(many.match(/<select/g)?.length, 4, "one dropdown per voter");
  assert.match(many, /aria-label="Choice of Anna".*?<option value="3" selected="">Carl<\/option>/);
  assert.match(many, /aria-label="Choice of Bob".*?<option value="-1" selected="">Waiting<\/option>/);
});

test("on a phone the GM does everything in the bar at the bottom", () => {
  const current = step("old-knight-target", { actorId: "anna", role: "seer" });
  const html = render(snapshotWith({ isGM: true, viewer: null, publicStep: current, currentStep: current }), "gm", true, 390);
  const bar = html.slice(html.indexOf('class="ww-bottom"'));
  assert.match(bar, /Old Knight.*Anna chooses.*>Bob<.*>Carl<.*>Confirm and continue<\/button>/);
  assert.match(bar, /<details class="ww-explanation"><summary>Explanation<\/summary><p>/, "the explanation starts closed");
  assert.equal(html.match(/Game Master controls/g)?.length, 1, "the controls are not also on the page");
  assert.doesNotMatch(html, /Abort game/, "Abort game is in Host controls in the top bar");
});

test("a private result shows only the result, without explanations", () => {
  const current = step("sniffer-result", { actorId: "anna", role: "seer", prompt: "Reveal the result to the Sniffer.", data: { targetId: "bob", role: "werewolf" } });
  const gm = render(snapshotWith({ isGM: true, viewer: null, publicStep: current, currentStep: current }), "gm", true);
  const rule = snapshotWith().roleCatalog.find(role => role.id === "werewolf")!.rule;
  const panel = gm.slice(gm.indexOf("Game Master controls"));
  assert.match(panel, /Bob is the .*Seen it.*Not yet/);
  assert.equal(panel.match(/Waiting for the/g)?.length, 1);
  assert.match(panel, /Waiting for the Sniffer(&#x27;|')s acknowledgement/);
  assert.doesNotMatch(panel, /Reveal the result/);
  assert.ok(!rule || !panel.includes(rule));
});

test("the script keeps earlier steps and the next day in closed lists", () => {
  const current = step("old-knight-target", { actorId: "anna", role: "seer" });
  const entry = { step: step("seer-target", { id: "done-1", day: current.day, phase: current.phase }), names: {}, submissions: {}, override: null, chosen: null };
  const html = render(snapshotWith({
    isGM: true, viewer: null, publicStep: current, currentStep: current, stepHistory: [entry] as unknown as WerewolvesSnapshot["stepHistory"],
    upcomingSteps: [{ phase: "day", day: 2, current: false, steps: ["Discussion"] }] as unknown as WerewolvesSnapshot["upcomingSteps"]
  }), "gm", true);
  assert.match(html, /<details><summary>1 earlier step<\/summary><ol><li>.*?Done.*?<\/ol><\/details>/);
  assert.match(html, /<details class="next"><summary>Next day<\/summary><ol><li>Discussion<\/li>/);
});

test("the GM answers the Alchemist's potion and poison separately", () => {
  const current = step("alchemist-actions", { actorId: "anna", role: "alchemist", phase: "night" });
  const base = { isGM: true, viewer: null, publicStep: current, currentStep: current, nightResolution: { wolfTarget: "bob" } } as unknown as Partial<WerewolvesSnapshot>;
  const both = render(snapshotWith({ ...base, resources: { potion: true, poison: true } }), "gm", true);
  assert.match(both, /Anna chooses.*<span>Potion<\/span>.*>Save Bob<.*>Skip<.*<span>Poison<\/span>.*Skip/);
  assert.doesNotMatch(both, /Use neither/);
  assert.equal(confirmationSummary(snapshotWith(), { ...current, override: { usePotion: true, saveTarget: "bob", usePoison: false } }), "Saves Bob, poisons nobody");
  assert.match(render(snapshotWith({ ...base, resources: { potion: true, poison: false } }), "gm", true), /<span>Poison<\/span><em class="ww-note">Used up/);
});

test("the Alchemist's own questions stay behind Reveal secrets", () => {
  const html = render(snapshotWith({ ...turn("alchemist-actions"), nightResolution: { wolfTarget: "bob" }, resources: { potion: true, poison: true } } as unknown as Partial<WerewolvesSnapshot>), "anna");
  assert.match(html, /It is your turn|Choose a player/);
  assert.match(html, />More choices</);
  assert.doesNotMatch(html, /Potion|Poison|Save Bob/);
});

test("the GM reads the smelly players from a list, also on a phone", () => {
  const current = step("smelly-reveal", { phase: "day", actorMode: "gm", data: { targetIds: ["anna", "carl"] } });
  for (const width of [1400, 390]) {
    const html = render(snapshotWith({ isGM: true, viewer: null, publicStep: current, currentStep: current }), "gm", true, width);
    assert.match(html, /Announce the smelly players:<\/p><ul[^>]*><li>Anna<\/li><li>Carl<\/li><\/ul><p[^>]*>\(Do not say who the Defiler is\)/);
    assert.doesNotMatch(html, /Explanation/);
  }
});

test("a death shows who, which role and why, without the same in a sentence", () => {
  const current = step("death-reveal", { phase: "day", actorMode: "gm", targetId: "bob", prompt: "Bob is to be revealed as killed (Werewolves).", data: { reason: "Werewolves" } });
  const html = render(snapshotWith({ isGM: true, viewer: null, publicStep: current, currentStep: current }), "gm", true);
  assert.match(html, /<strong>Bob<\/strong>.*Killed by: Werewolves/);
  assert.doesNotMatch(html, /is to be revealed/);
});

test("the win check says what happens and explains why in one closed sentence", () => {
  const current = step("day-check", { phase: "day", actorMode: "gm", prompt: "Check whether either faction has won." });
  const check = (winner: string | null) => render(snapshotWith({
    isGM: true, viewer: null, publicStep: current, currentStep: current, gmActions: { lastWinCheck: { winner, reason: "3 remain", werewolves: 3, villagers: 3, living: 6 } }
  }), "gm", true).replace(/<p [^>]*hidden="">.*?<\/p>/g, "");
  const html = check(null);
  assert.match(html, /The game continues<\/p><details class="ww-explanation"><summary>Explanation<\/summary><p>The game continues because there are still both villagers and werewolves alive\./);
  assert.doesNotMatch(html, /Counted|3 remain|either faction/);
  assert.match(check("villagers"), /The villagers win because there are no werewolves left/);
});

test("the GM sees what a lynch leads to", () => {
  const current = step("lynch-result", { phase: "day", actorMode: "gm", targetId: "bob" });
  const html = render(snapshotWith({
    isGM: true, viewer: null, publicStep: current, currentStep: current,
    gmActions: { lynchOutcome: { targetName: "Bob", role: "villager", isFool: false, judgeMayIntervene: false, willDie: true, roleRevealed: true, following: ["Check faction win conditions"] } }
  }), "gm");
  assert.match(html, /Bob is lynched/);
  assert.match(html, /Following steps.*Check faction win conditions/);
});

test("a player's screen hides their role and what their turn is about until they reveal it", () => {
  const html = render(snapshotWith({ ...turn("seer-check"), seats: [seat("anna", { role: "seer", faction: "villager" }), seat("bob"), seat("carl"), seat("dora")], lovers: ["anna", "bob"] }), "anna");
  assert.match(html, /Choose a player/);
  assert.match(html, /Reveal secrets/);
  assert.doesNotMatch(html, /Seer|whose role|in love/);
});

test("a private result waits behind Reveal secrets", () => {
  const html = render(snapshotWith(turn("seer-result", { targetId: "bob", role: "werewolf" })), "anna");
  assert.match(html, /There is a message for you/);
  assert.doesNotMatch(html, /Bob is the|Seen it/);
  assert.doesNotMatch(render(snapshotWith({ ...turn("lovers-meet"), lovers: ["anna", "bob"] }), "anna"), /in love/);
});

test("the Judge and the Big Bad Wolf are not given away by their question", () => {
  for (const kind of ["judge-intervention", "big-bad-wolf"]) {
    const html = render(snapshotWith({ ...turn(kind), publicStep: { phase: "day", day: 1, kind: "lynch", prompt: "" } }), "anna");
    assert.match(html, /It is your turn/);
    assert.doesNotMatch(html, /Judge|Big Bad|attack/);
  }
});

test("a display only shows the village", () => {
  const snapshot = snapshotWith({ viewer: null });
  const previousWindow = globalThis.window;
  Object.assign(globalThis, { window: { devicePixelRatio: 1 } });
  const html = renderToStaticMarkup(createElement(WerewolvesLobby, { snapshot, userId: "tv", isHost: false, isAdmin: false, isDisplay: true, send: () => {} }));
  Object.assign(globalThis, { window: previousWindow });
  assert.match(html, /Night actions are in progress/);
  assert.doesNotMatch(html, /Reveal secrets|Confirm and continue/);
});

test("public choices are asked directly", () => {
  const html = render(snapshotWith({ ...turn("mayor-nominations"), publicStep: { phase: "before-first-night", day: 0, kind: "mayor-nominations", prompt: "" } }), "anna");
  assert.match(html, /Do you want to be mayor\?/);
  assert.match(html, />Yes<\/button>.*>No<\/button>/);
});

test("the results show every role and only an admin can return to the lobby", () => {
  const snapshot = snapshotWith({
    phase: "results", publicStep: null, result: { winner: "villagers", winners: ["anna"] }, seats: [seat("anna", { role: "seer" }), seat("bob", { role: "werewolf", alive: false })],
    results: [{ id: "anna", username: "Anna", role: "seer", alive: true, won: true }, { id: "bob", username: "Bob", role: "werewolf", alive: false, won: false }]
  });
  const html = render(snapshot, "anna");
  assert.match(html, /The villagers win!/);
  assert.match(html, /Winners: Anna\./);
  assert.match(html, /Werewolf/);
  assert.doesNotMatch(html, /Return to lobby/);
  assert.match(render(snapshot, "gm", true), /Return to lobby/);
});

const setupHtml = (snapshot: WerewolvesSnapshot) => renderToStaticMarkup(createElement(GameSetup, { snapshot, setup: snapshot.settings, onChange: () => {} }));

test("the lobby offers a seat to a visitor, and the setup only to an admin", () => {
  const snapshot = snapshotWith({ phase: "lobby", publicStep: null, viewer: null, seats: [seat("anna"), seat("bob")], options: { ...snapshotWith().options, join: true } });
  const visitor = render(snapshot, "visitor");
  assert.match(visitor, /There is room for you.*2 free seats/);
  assert.match(visitor, /Join the village/);
  assert.doesNotMatch(visitor, /Game setup/);
  assert.doesNotMatch(visitor, /Change setup/);
  assert.match(render(snapshot, "admin", true), /Change setup/);
  assert.match(setupHtml(snapshot), /Game setup.*Werewolves to deal/);
});

test("players click any house in the lobby to move, and only the host and the GM can drag", () => {
  const seats = [seat("anna", { order: 0 }), seat("bob", { order: 2 })];
  const snapshot = snapshotWith({ phase: "lobby", publicStep: null, viewer: null, seats });
  const player = render(snapshot, "anna");
  assert.match(player, /<button[^>]*aria-label="Take the place of Bob, seat 3"/);
  assert.match(player, /<button[^>]*aria-label="Move to free seat 2"/, "the free place between them");
  assert.match(player, /<button[^>]*aria-label="Move to free seat 4"/);
  assert.doesNotMatch(player, /draggable|Select Bob/);
  const admin = render(snapshot, "anna", true);
  assert.match(admin, /Take the place of Bob/);
  assert.match(admin, /<button[^>]*aria-label="Select Bob"/, "the name still selects the player");
  assert.match(admin, /draggable/);
  const gm = render(snapshot, "gm");
  assert.match(gm, /<button[^>]*draggable[^>]*aria-label="Select Bob, seat 3"/);
  assert.doesNotMatch(gm, /aria-label="(Move to|Join at)/);
  const visitor = render({ ...snapshot, options: { ...snapshot.options, join: true } }, "visitor");
  assert.match(visitor, /<button[^>]*aria-label="Join at free seat 2"/);
  assert.match(visitor, /<button[^>]*aria-label="Join at the place of Bob, seat 3"/);
  assert.doesNotMatch(render(snapshot, "visitor"), /aria-label="(Move to|Join at|Take)/, "no seat to be had");
});

test("lobby places keep the free ones, and a drop needs a house nearby", () => {
  assert.deepEqual(lobbyPlaces([{ order: 1 }, { order: 3 }], 4), [1, 3]);
  assert.deepEqual(lobbyPlaces([{ order: 1 }, { order: 7 }], 4), [0, 1], "an older server");
  assert.deepEqual(lobbyPlaces([{ order: 0 }, { order: 0 }], 4), [0, 1]);
  const spots = [{ x: 0, y: 0 }, { x: 100, y: 0 }];
  assert.equal(nearestSpot(spots, 70, 10, 80), 1);
  assert.equal(nearestSpot(spots, 50, 300, 80), null);
});

test("the GM can only confirm Cupido's step once two lovers are chosen", () => {
  const gmSees = (change: Partial<WerewolvesStep>, width?: number) => {
    const current = step("lovers", { actorId: "anna", role: "cupido", required: true, data: { targets: 2 }, ...change });
    return render(snapshotWith({ isGM: true, viewer: null, publicStep: current, currentStep: current }), "gm", false, width);
  };
  const blocked = /class="ww-confirm" disabled=""/;
  for (const width of [1400, 390]) {
    assert.match(gmSees({}, width), blocked, "nobody chosen");
    assert.match(gmSees({ submissions: { anna: { targetIds: ["bob"] } } }, width), blocked, "one chosen");
    assert.doesNotMatch(gmSees({ submissions: { anna: { targetIds: ["bob", "carl"] } } }, width), blocked, "chosen by Cupido");
    assert.doesNotMatch(gmSees({ override: { targetIds: ["bob", "carl"] } }, width), blocked, "recorded by the GM");
  }
  assert.match(gmSees({}), /two players must be chosen as lovers/);
});

test("the role pool can grow past the number of seats", () => {
  const big = { ...snapshotWith().settings, rolePool: ["werewolf", ...Array(39).fill("villager")] as WerewolvesRole["id"][] };
  const snapshot = snapshotWith({ phase: "lobby", publicStep: null, viewer: null, settings: big, villageCapacity: 19 });
  const html = render(snapshot, "admin", true);
  assert.match(html, /4 of 19 seats taken/);
  assert.match(html, /40 roles in the pool/);
  const setup = setupHtml(snapshot);
  assert.match(setup, /up to 19 players/);
  assert.doesNotMatch(setup, /aria-label="Add a (Villager|Werewolf)" disabled/);
  assert.equal(saveProblem(snapshot, big), "");
  const full = { ...big, rolePool: Array(100).fill("villager") as WerewolvesRole["id"][] };
  assert.match(setupHtml({ ...snapshot, settings: full }), /aria-label="Add a Villager" disabled/);
  assert.match(saveProblem(snapshot, { ...full, rolePool: [...full.rolePool, "villager"] }), /at most 100/);
});

test("houses show private facts only with secrets", () => {
  const snapshot = snapshotWith({
    seats: [seat("anna", { role: "seer", faction: "villager", throatCut: true }), seat("bob"), seat("carl", { alive: false, publiclyRevealed: true, role: "villager" }), seat("dora", { mayor: true })],
    lovers: ["anna", "bob"], privateResults: { "seer-check": { targetId: "bob", result: "role", role: "werewolf" } }
  });
  const hidden = villageHouses({ snapshot, userId: "anna", secrets: false });
  assert.equal(hidden[0].role, undefined);
  assert.deepEqual(hidden[0].facts, []);
  assert.deepEqual(hidden[1].marks, []);
  assert.equal(hidden[1].sign, undefined);
  assert.equal(hidden[2].role, "villager", "a role revealed at death is public");
  assert.deepEqual(hidden[3].marks, ["mayor"]);
  const shown = villageHouses({ snapshot, userId: "anna", secrets: true });
  assert.equal(shown[0].role, "seer");
  assert.ok(shown[0].marks.includes("love") && shown[0].marks.includes("cut"));
  assert.equal(shown[1].role, "werewolf");
  assert.equal(shown[1].sign, "seer");
  const display = villageHouses({ snapshot, userId: "anna", secrets: true, isDisplay: true });
  assert.equal(display[0].role, undefined, "a display never shows private facts");
});

test("houses glow yellow when they can be chosen, orange when the pack chose them and brighter when you did", () => {
  const current = step("wolf-target", { actorMode: "wolves" });
  const snapshot = snapshotWith({
    ...turn("wolf-target"), currentStep: current, seats: [seat("anna", { faction: "werewolf" }), seat("bob", { faction: "werewolf" }), seat("carl"), seat("dora")],
    wolfSubmissions: [{ userId: "bob", targetId: "carl" }]
  });
  const choice = (picked: string[]) => ({ options: snapshot.seats.slice(2), picked, limit: 1, clear: null, controls: null, toggle: () => {} });
  const glows = (picked: string[]) => villageHouses({ snapshot, userId: "anna", secrets: true, choice: choice(picked) }).map(house => house.glow);
  assert.deepEqual(glows([]), [undefined, undefined, "other-1", "can"]);
  assert.deepEqual(glows(["carl"]), [undefined, undefined, "on", "can"]);
  const agreed = { ...snapshot, wolfSubmissions: ["anna", "bob"].map(userId => ({ userId, targetId: "carl" })) };
  assert.equal(villageHouses({ snapshot: agreed, userId: "anna", secrets: true })[2].glow, "other-3", "the whole pack agrees");
  const hidden = villageHouses({ snapshot, userId: "anna", secrets: false, choice: choice([]), decoys: ["bob", "carl", "dora"] });
  assert.deepEqual(hidden.map(house => house.glow), [undefined, "can", "can", "can"], "a hidden screen must not show who cannot be chosen");
});

test("the brighter glow says who is chosen, without a text below the house", () => {
  const current = step("seer-check", { actorId: "anna", role: "seer", submissions: { anna: { targetId: "bob" } } });
  const html = render(snapshotWith({ isGM: true, viewer: null, publicStep: current, currentStep: current }), "gm");
  assert.match(html, /<button[^>]*class="ww-house glow-on[^>]*aria-label="Choose Bob[^>]*aria-pressed="true"/);
  assert.match(html, /<button[^>]*class="ww-house glow-can[^>]*aria-label="Choose Carl/);
  assert.doesNotMatch(html, /class="ww-status[^>]*>(Chosen|Your choice)</);
});

test("during the lynch vote spared houses are smaller and the others bigger", () => {
  const snapshot = snapshotWith({ publicStep: { phase: "day", day: 1, kind: "lynch-spare", prompt: "", voterId: "bob" }, sparedPlayerIds: ["anna", "bob"] });
  assert.deepEqual(villageHouses({ snapshot, userId: "anna", secrets: false }).map(house => [house.size, house.glow, house.status?.text]),
    [["small", "spared", "Spared"], ["big", "turn", "Voting now"], ["big", undefined, undefined], ["big", undefined, undefined]]);
  assert.equal(villageCount(snapshot), "2 not spared");
});

test("the imitated player reads that they do not know the Wolfchild", () => {
  const current = step("feeling-watched", { actorId: "anna", data: { targetId: "anna" } });
  const html = (isGM: boolean) => renderToStaticMarkup(createElement(PrivateResult, { snapshot: snapshotWith({ isGM }), step: current }));
  assert.match(html(false), /A Wolfchild imitates you<\/p><p class="ww-note">You feel like the Wolfchild is watching you, but you do not know who it is\.<\/p>/);
  assert.doesNotMatch(html(true), /You feel/);
});

test("houses glow for the lynch, the court and the winners", () => {
  const glows = (change: Partial<WerewolvesSnapshot>) => villageHouses({ snapshot: snapshotWith(change), userId: "anna", secrets: false }).map(house => [house.glow, house.status?.text]);
  assert.deepEqual(glows({ publicStep: { phase: "day", day: 1, kind: "lynch-result", prompt: "", lynchTargetId: "bob" } })[1], ["lynch", "About to be lynched"]);
  assert.deepEqual(glows({ court: { suspects: ["bob", "carl"], advocates: {} } })[1], ["suspect", "Suspect"]);
  assert.deepEqual(glows({ phase: "results", result: { winner: "villagers", winners: ["bob"] } })[1], ["won", undefined]);
});

test("the lynch vote shows who spared whom", () => {
  const html = render(snapshotWith({ publicStep: { phase: "day", day: 1, kind: "lynch-spare", prompt: "The village is voting.", voterId: "bob" }, sparedPlayerIds: ["anna", "bob"], lynchChain: ["carl", "anna", "bob"] }), "anna");
  const chain = html.match(/aria-label="Who spared whom">(.*?)<\/ol>/)![1];
  assert.deepEqual([...chain.matchAll(/<span[^>]*>(.*?)<\/span>/g)].map(item => item[1]), ["Carl", "You", "Bob", "?"]);
  assert.match(chain, /aria-current="step">.*?<span>Bob/);
  const result = render(snapshotWith({ publicStep: { phase: "day", day: 1, kind: "lynch-result", prompt: "The lynch result is ready.", lynchTargetId: "carl" }, lynchChain: ["carl", "anna", "bob"] }), "anna");
  assert.match(result, /The village has decided to lynch: Carl<.*Who spared whom.*Carl.*You.*Bob/);
  assert.doesNotMatch(result, /The lynch result is ready/);
  assert.doesNotMatch(result.match(/aria-label="Who spared whom">(.*?)<\/ol>/)![1], /class="next"|aria-current="step"/);
});

test("the Guardian Spirit's tip stands out in the bar", () => {
  const html = render(snapshotWith({ ...turn("seer-check"), spiritTurn: { stepId: "seer-check", role: "seer", targetId: "bob", optionIds: ["bob", "carl"] } } as unknown as Partial<WerewolvesSnapshot>), "anna");
  assert.match(html, /<strong class="ww-tip">The Guardian Spirit makes Bob glow\.<\/strong>/);
});

test("every player gets one of the six houses and keeps it, up to a full village", () => {
  assert.equal(HOUSES.length, 6);
  const ids = Array.from({ length: 18 }, (_, index) => `player-${index}`);
  const shapes = houseShapes(ids);
  assert.ok(ids.every(id => shapes[id] >= 0 && shapes[id] < 6));
  assert.deepEqual(houseShapes([...ids].reverse()), shapes, "moving seats must not change anyone's house");
});

test("houses stay inside the village and apart from each other", () => {
  // From a large screen to a small laptop, a tablet and a phone.
  for (const [width, height] of [[912, 760], [852, 700], [800, 480], [720, 620], [390, 560], [390, 450]]) for (const count of [1, 2, 5, 14, 18, 20]) for (const tags of [false, true]) {
    const size = fitVillage(count, { width, height }, tags);
    const { house } = size;
    const tall = house * .87 + houseLabel(house, tags).height;
    const spots = seatRing(count, size);
    const what = `${count} houses of ${house} in ${width} x ${height}`;
    assert.equal(spots.length, count);
    for (const spot of spots) assert.ok(Math.abs(spot.x) + house / 2 <= width / 2 && Math.abs(spot.y) + tall / 2 <= height / 2, `${what} fit`);
    for (const [index, a] of spots.entries()) for (const b of spots.slice(index + 1)) assert.ok(Math.abs(a.x - b.x) >= house || Math.abs(a.y - b.y) >= tall, `${what} do not overlap`);
  }
});

test("the sky follows the game", () => {
  assert.equal(timeOfDay(snapshotWith()), "night");
  assert.equal(skyWord(snapshotWith({ day: 3 })), "Night 3");
  const day = snapshotWith({ day: 2, publicStep: { phase: "day", day: 2, kind: "discussion", prompt: "" } });
  assert.equal(timeOfDay(day), "day");
  assert.equal(skyWord(day), "Day 2");
  assert.equal(timeOfDay(snapshotWith({ phase: "results", result: { winner: "werewolves", winners: [] } })), "night");
  assert.equal(timeOfDay(snapshotWith({ phase: "results", result: { winner: "villagers", winners: [] } })), "day");
});

test("the chronicle groups events by day, newest day first", () => {
  assert.deepEqual(chronicle(["Elected", "Died", "Lynched"], [0, 1, 1]).map(group => group.title), ["Day 1", "Before the first night"]);
  assert.ok(chronicle(["Elected", "Died"]).flatMap(group => group.events).length === 2, "games from before the days were kept still list everything");
});

test("the setup says what is missing before the game can start", () => {
  const snapshot = snapshotWith({ phase: "lobby" });
  assert.equal(setupProblem(snapshot, snapshot.settings), "");
  assert.match(setupProblem(snapshot, { ...snapshot.settings, moonCards: true }), /Moon card/);
  assert.match(setupProblem(snapshot, { ...snapshot.settings, wolfCount: 0 }), /Add 1 more villager or neutral role,/);
});

test("the GM reads how many players voted", () => {
  const vote = step("executioner-vote", { phase: "day", actorMode: "living", submissions: { anna: { targetId: "bob" } } });
  assert.equal(confirmationSummary(snapshotWith(), vote), "1 of 4 answered");
});

test("the Big Bad Wolf passes unless they choose to attack", () => {
  assert.deepEqual(actionFromDraft("big-bad-wolf", draftFromAction(null, "big-bad-wolf")), { pass: true });
  assert.deepEqual(actionFromDraft("big-bad-wolf", draftFromAction({ kill: true }, "big-bad-wolf")), { kill: true });
  assert.match(confirmationSummary(snapshotWith(), step("big-bad-wolf", { actorId: "bob", optional: true })), /pass/i);
});

test("names read as a sentence", () => {
  assert.equal(listNames([]), "nobody");
  assert.equal(listNames(["Lisa", "Hank"]), "Lisa and Hank");
  assert.equal(listNames(["Lisa", "Thomas", "Hank"]), "Lisa, Thomas and Hank");
});
