import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { applyLogChanges } from "../../snapshot";
import { tileColors } from "./Canvas";
import { droewMessages, DroewChat } from "./Chat";
import { DroewHostMenu } from "./HostMenu";
import { DroewgoemLobby } from "./Lobby";
import { latestMessage, leaders } from "./Players";
import type { DroewgoemSnapshot } from "./types";

const snapshot: DroewgoemSnapshot = {
  type: "snapshot", game: "droewgoem", phase: "lobby", name: "Test",
  host: { id: "host", name: "Host" }, maxPlayers: 20, spectators: [], bots: [],
  mode: "rounds", blindMode: false, step: "select", rounds: 3, drawBaseSeconds: 30, drawWordSeconds: 30, drawSeconds: 60,
  telephoneWords: 2, telephoneGuessSeconds: 40, round: 1, stage: 0,
  deadline: 0, now: 0, error: null, players: [], drawerId: null, myQuestion: null,
  selectingPlayerIds: [], selection: null, prompt: null, hints: [], strokes: [], victoryChat: false, messages: [], reactions: [], reactionOptions: [],
  telephone: null, reveal: null, revealDone: false, recommendations: []
};

function render(isHost: boolean, isAdmin: boolean) {
  return renderToStaticMarkup(createElement(DroewgoemLobby, {
    snapshot, userId: "host", isHost, isAdmin, send: () => {}
  }));
}

test("Admin settings and the start button share one lobby section", () => {
  const html = render(true, true);
  assert.match(html, /<section class="droew-settings" aria-label="Game settings">[\s\S]*aria-label="Mode"[\s\S]*Rounds[\s\S]*Drawing seconds[\s\S]*Extra seconds per word[\s\S]*At least two players must join[\s\S]*Start game[\s\S]*<\/section>/);
  assert.equal((html.match(/class="droew-settings"/g) ?? []).length, 1);
  assert.doesNotMatch(html, /Save settings|Host controls/);
});

test("The host can change the drawing time, but other settings are for admins", () => {
  const host = render(true, false);
  assert.match(host, /aria-label="Game settings"/);
  assert.match(host, /<button type="button" aria-pressed="false" disabled="">Telephone<\/button>/);
  assert.match(host, /aria-label="More: Rounds" disabled=""/);
  assert.match(host, /aria-label="More: Drawing seconds">/);
  assert.match(host, /aria-label="More: Extra seconds per word">/);
  assert.match(host, /Start game/);
  const admin = render(false, true);
  assert.match(admin, /<button type="button" aria-pressed="false">Telephone<\/button>/);
  assert.match(admin, /aria-label="More: Rounds">/);
  assert.doesNotMatch(admin, /Start game/);
  const player = render(false, false);
  assert.doesNotMatch(player, /aria-label="Mode"|Start game/);
  assert.match(player, /Waiting for Host to start[\s\S]*3 rounds, 30 seconds per drawing plus 30 per word/);
});

test("The longest game time counts one, two and then three words per round", () => {
  const players = ["host", "other"].map(id => ({ id, username: id, active: true, connected: true, score: 0, correct: 0 }));
  const time = (settings: Partial<DroewgoemSnapshot>) => renderToStaticMarkup(createElement(DroewgoemLobby, {
    snapshot: { ...snapshot, players, ...settings }, userId: "host", isHost: true, isAdmin: true, send: () => {}
  })).match(/At most (\d+) minutes/)?.[1];
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", { value: { devicePixelRatio: 1 }, configurable: true });
  try {
    // Two players: 2 × (60 + 90 + 120 + 120 drawing, and 4 × 35 for choosing and the answer) = 1060 seconds.
    assert.equal(time({ rounds: 4 }), "18");
    // 30 choosing + 90 drawing + 40 guessing.
    assert.equal(time({ mode: "telephone" }), "3");
  } finally {
    if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
    else Reflect.deleteProperty(globalThis, "window");
  }
});

test("Telephone lobby shows its word count and drawing and guessing timers", () => {
  const html = renderToStaticMarkup(createElement(DroewgoemLobby, {
    snapshot: { ...snapshot, mode: "telephone" }, userId: "host", isHost: true, isAdmin: true, send: () => {}
  }));
  assert.match(html, /Drawing seconds/);
  assert.match(html, /Guessing seconds/);
  assert.match(html, /type="number" min="1" max="4" step="1" required="" aria-label="Words per sentence" aria-invalid="false" value="2"/);
  assert.doesNotMatch(html, /aria-label="Rounds"/);
  assert.doesNotMatch(html, /Save settings|Host controls/);
  assert.doesNotMatch(render(true, true), /Words per sentence/);
  const nonAdmin = renderToStaticMarkup(createElement(DroewgoemLobby, {
    snapshot: { ...snapshot, mode: "telephone" }, userId: "host", isHost: true, isAdmin: false, send: () => {}
  }));
  assert.match(nonAdmin, /<input[^>]*disabled=""[^>]*aria-label="Words per sentence"/);
});

test("Blind mode is visible in both lobby modes and only admins can change it", () => {
  for (const mode of ["rounds", "telephone"] as const) {
    const view = (isAdmin: boolean, isDisplay = false, connected = true) => renderToStaticMarkup(createElement(DroewgoemLobby, {
      snapshot: { ...snapshot, mode, blindMode: true }, userId: "host", isHost: true, isAdmin, isDisplay, connected, send: () => {}
    }));
    assert.match(view(true), /Blind mode<\/span><input type="checkbox" checked=""/);
    for (const html of [view(false), view(true, true), view(true, false, false)]) {
      assert.match(html, /Blind mode<\/span><input type="checkbox" disabled="" checked=""/);
    }
  }
});

test("Blind mode hides only the active drawer's canvas in both modes", () => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", { value: { devicePixelRatio: 1 }, configurable: true });
  try {
    const players = [
      { id: "host", username: "Host", active: true, connected: true, score: 0, correct: 0 },
      { id: "other", username: "Other", active: true, connected: true, score: 0, correct: 0 }
    ];
    const game: DroewgoemSnapshot = {
      ...snapshot, phase: "playing", step: "draw", blindMode: true, drawerId: "host", players
    };
    const view = (state: DroewgoemSnapshot, userId: string, connected = true) => renderToStaticMarkup(createElement(DroewgoemLobby, {
      snapshot: state, userId, isHost: userId === "host", isAdmin: false, connected, send: () => {}
    }));
    for (const connected of [true, false]) assert.match(view(game, "host", connected), /class="droew-canvas droew-canvas-blind"/);
    for (const id of ["other", "watcher"]) assert.doesNotMatch(view(game, id), /droew-canvas-blind/);
    assert.doesNotMatch(view({ ...game, blindMode: false }, "host"), /droew-canvas-blind/);
    const telephone: DroewgoemSnapshot = {
      ...game, mode: "telephone", telephone: {
        stage: 0, total: 2, source: null, draft: { strokes: [], text: "", done: false }
      }
    };
    assert.match(view(telephone, "host"), /class="droew-canvas droew-canvas-blind"/);
    assert.match(view({ ...telephone, telephone: { ...telephone.telephone!, draft: { ...telephone.telephone!.draft, done: true } } }, "host"), /droew-canvas-blind/);
    assert.doesNotMatch(view({ ...telephone, telephone: null }, "watcher"), /droew-canvas-blind/);
    assert.doesNotMatch(view({ ...telephone, step: "guess" }, "host"), /droew-canvas-blind/);
    assert.match(view(telephone, "host"), /Blind mode: your drawing is hidden/);
  } finally {
    if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
    else Reflect.deleteProperty(globalThis, "window");
  }
});

test("A spectator sees their favored question in the lobby", () => {
  const html = renderToStaticMarkup(createElement(DroewgoemLobby, {
    snapshot: { ...snapshot, myQuestion: { category: "animals", preSentence: "", question: "Name an animal", answer: "", answered: false } },
    userId: "spectator", isHost: false, isAdmin: false, send: () => {}
  }));
  assert.match(html, /Add a word to the game/);
  assert.match(html, /Name an animal/);
  assert.match(html, />Submit<\/button>/);
});

test("Kick controls are only in Host controls", () => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", { value: { devicePixelRatio: 1 }, configurable: true });
  try {
    const players = [
      { id: "host", username: "Host", active: true, connected: true, score: 0, correct: 0 },
      { id: "other", username: "Other", active: true, connected: true, score: 0, correct: 0 }
    ];
    const view = (phase: "lobby" | "playing", step: "draw" | "error", mode: "rounds" | "telephone" = "rounds") => renderToStaticMarkup(createElement(DroewgoemLobby, {
      snapshot: { ...snapshot, phase, step, mode, players }, userId: "host", isHost: true, isAdmin: true, send: () => {}
    }));
    for (const html of [view("lobby", "draw"), view("playing", "draw"), view("playing", "draw", "telephone"), view("playing", "error")]) {
      assert.doesNotMatch(html, /Kick|Remove Other/);
    }
    const menu = (isHost: boolean, isAdmin: boolean, isDisplay = false) => renderToStaticMarkup(createElement(DroewHostMenu, {
      snapshot: { ...snapshot, players }, userId: "host", isHost, isAdmin, isDisplay, send: () => {}
    }));
    assert.match(menu(true, false), /aria-expanded="false"[^>]*>Host controls<\/button>/);
    assert.match(menu(false, true), />Host controls<\/button>/);
    assert.equal(menu(false, false), "");
    assert.equal(menu(true, true, true), "");
  } finally {
    if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
    else Reflect.deleteProperty(globalThis, "window");
  }
});

test("Rounds gameplay presents role-specific controls and reactions beside players", () => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", { value: { devicePixelRatio: 1 }, configurable: true });
  try {
  const game: DroewgoemSnapshot = {
    ...snapshot, phase: "playing", step: "draw", drawerId: "host", prompt: "apple on the pyramid",
    hints: [{ prefix: "", text: "apple" }, { prefix: "on the", text: "pyramid" }],
    players: [
      { id: "host", username: "Host", active: true, connected: true, score: 0, correct: 0 },
      { id: "other", username: "Other", active: true, connected: true, score: 0, correct: 0 }
    ],
    spectators: [{ id: "watcher", username: "Watcher" }],
    reactions: [{ id: 1, userId: "other", username: "Other", emoji: "👏", at: 0 }],
    reactionOptions: ["👍", "👏"],
    messages: [{ id: 1, username: "Other", text: "plum" }, { id: 2, username: "Other", text: "pear" }]
  };
  const view = (userId: string) => renderToStaticMarkup(createElement(DroewgoemLobby, {
    snapshot: game, userId, isHost: userId === "host", isAdmin: false, send: () => {}
  }));
  const drawer = view("host");
  assert.match(drawer, /aria-label="Your drawing canvas" tabindex="-1"/);
  for (const label of ["Pen", "Fill", "Undo", "Clear"]) {
    assert.match(drawer, new RegExp(`aria-label="${label}"[^>]*><svg[^>]*aria-hidden="true"`));
  }
  assert.match(drawer, /aria-label="Brush size"/);
  assert.doesNotMatch(drawer, />Brush size|Eraser/);
  assert.doesNotMatch(drawer, /aria-label="Emotes"|Your guess/);
  assert.match(drawer, /Other reacted 👏/);
  assert.match(drawer, /<li><span class="droew-reaction"[^>]*>👏<\/span>[\s\S]*Other/);
  assert.match(drawer, /aria-label="Drawing color #000000"/);
  assert.match(drawer, /aria-label="Spectators">[\s\S]*Watcher/);
  assert.match(drawer, /class="droew-said" title="pear">pear/);
  assert.doesNotMatch(drawer, /plum/);
  assert.match(drawer, /class="droew-standing">[\s\S]*Host/);
  assert.doesNotMatch(drawer, /is drawing/);
  assert.doesNotMatch(drawer, /Your prompt:/);
  assert.equal((drawer.match(/apple/g) ?? []).length, 1);
  assert.equal((drawer.match(/pyramid/g) ?? []).length, 1);
  assert.match(drawer, /on the/);
  const guesser = view("other");
  assert.doesNotMatch(guesser, /aria-label="Current drawing" tabindex=/);
  assert.match(guesser, /aria-label="Emotes" aria-expanded="false"[^>]*><svg/);
  assert.match(guesser, /class="droew-standing">[\s\S]*Host[\s\S]*is drawing/);
  assert.doesNotMatch(guesser, /aria-label="React /);
  assert.match(guesser, /Your guess/);
  assert.doesNotMatch(guesser, /Drawing tools|Your prompt:|End game/);
  assert.match(view("watcher"), /aria-label="Emotes" aria-expanded="false"/);
  } finally {
    if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
    else Reflect.deleteProperty(globalThis, "window");
  }
});

test("Victory chat replaces the guess input for finished players, and the drawer uses the Chat tab", () => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", { value: { devicePixelRatio: 1 }, configurable: true });
  try {
    const game: DroewgoemSnapshot = {
      ...snapshot, phase: "playing", step: "draw", drawerId: "host", victoryChat: true,
      players: [
        { id: "host", username: "Host", active: true, connected: true, score: 0, correct: 0 },
        { id: "other", username: "Other", active: true, connected: true, score: 0, correct: 0 }
      ],
      messages: [
        { id: 1, username: "Other", text: "ordinary guess" },
        { id: 2, username: "Host", text: "private message", channel: "victory" }
      ]
    };
    for (const userId of ["host", "other"]) {
      const html = renderToStaticMarkup(createElement(DroewgoemLobby, {
        snapshot: game, userId, isHost: userId === "host", isAdmin: false, send: () => {}
      }));
      assert.equal(/Victory chat/.test(html), userId === "other");
      if (html.includes("droew-guess-input")) assert.match(html, /id="droew-guess-input" autoComplete="off"/, "the browser must not suggest earlier guesses");
      assert.equal(/<button[^>]*>Send<\/button>/.test(html), userId === "other");
      assert.doesNotMatch(html, /Your guess/);
      assert.match(html, /ordinary guess/);
      assert.match(html, /class="droew-said droew-said-victory"[^>]*>private message/);
    }
    const chat = (victoryChat: boolean) => renderToStaticMarkup(createElement(DroewChat, {
      snapshot: { ...game, victoryChat }, username: "Host", chat: [], sendChat: () => {}, send: () => {}
    }));
    assert.match(chat(true), /Victory chat: only the drawer and players who guessed the sentence can read/);
    assert.match(chat(true), /data-kind="victory"[\s\S]*private message/);
    assert.doesNotMatch(chat(false), /Victory chat:/);
  } finally {
    if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
    else Reflect.deleteProperty(globalThis, "window");
  }
});

test("A private guess hint appears by the guess field and not as something a player said", () => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", { value: { devicePixelRatio: 1 }, configurable: true });
  try {
    const game: DroewgoemSnapshot = {
      ...snapshot, phase: "playing", step: "draw", drawerId: "host",
      players: [{ id: "other", username: "Other", active: true, connected: true, score: 0, correct: 0 }],
      messages: [
        { id: 1, username: "Other", text: "appl" },
        { id: 2, username: "", text: "You are one letter off!", channel: "hint" }
      ]
    };
    const html = renderToStaticMarkup(createElement(DroewgoemLobby, {
      snapshot: game, userId: "other", isHost: false, isAdmin: false, send: () => {}
    }));
    assert.match(html, /class="droew-said" title="appl">appl/);
    assert.match(html, /<p class="droew-guess-hint" role="status">You are one letter off!<\/p>/);
    assert.equal((html.match(/letter off/g) ?? []).length, 1);
  } finally {
    if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
    else Reflect.deleteProperty(globalThis, "window");
  }
});

test("The drawer stands at the bottom in Rounds; in Telephone you do", () => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", { value: { devicePixelRatio: 1 }, configurable: true });
  try {
    const game: DroewgoemSnapshot = {
      ...snapshot, phase: "playing", step: "select", drawerId: "other",
      players: [
        { id: "host", username: "Host", active: true, connected: true, score: 0, correct: 0 },
        { id: "other", username: "Other", active: true, connected: true, score: 0, correct: 0 }
      ]
    };
    const view = (state: DroewgoemSnapshot) => renderToStaticMarkup(createElement(DroewgoemLobby, {
      snapshot: state, userId: "host", isHost: true, isAdmin: false, send: () => {}
    }));
    const standing = (state: DroewgoemSnapshot) => view(state).match(/class="droew-standing">[\s\S]*?class="person-name">([^<]*)/)?.[1];
    assert.equal(standing(game), "Other");
    assert.match(view(game), /is choosing/);
    assert.equal(standing({ ...game, drawerId: null }), undefined);
    assert.equal(standing({ ...game, mode: "telephone" }), "Host");
    assert.doesNotMatch(view({ ...game, mode: "telephone" }), /is choosing/);
  } finally {
    if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
    else Reflect.deleteProperty(globalThis, "window");
  }
});

test("Telephone stages retain private source and completion controls", () => {
  const game: DroewgoemSnapshot = {
    ...snapshot, phase: "playing", mode: "telephone", step: "guess", stage: 1,
    telephone: {
      stage: 1, total: 2, source: { playerId: "other", kind: "draw", strokes: [], text: "" },
      draft: { strokes: [], text: "my guess", done: true }
    }
  };
  const html = renderToStaticMarkup(createElement(DroewgoemLobby, {
    snapshot: game, userId: "host", isHost: true, isAdmin: false, send: () => {}
  }));
  assert.match(html, /Current drawing/);
  assert.match(html, /my guess/);
  assert.match(html, /<button class="primary" disabled="">Finished<\/button>/);
  assert.match(html, /<textarea[^>]*disabled=""/);
  assert.doesNotMatch(html, /React 👍|End game/);
  const spectator = renderToStaticMarkup(createElement(DroewgoemLobby, {
    snapshot: { ...game, telephone: null }, userId: "watcher", isHost: false, isAdmin: false, send: () => {}
  }));
  assert.doesNotMatch(spectator, /my guess|>Finished<\/button>/);
});

test("A finished Telephone drawer keeps the drawing tools but cannot finish again", () => {
  const game: DroewgoemSnapshot = {
    ...snapshot, phase: "playing", mode: "telephone", step: "draw",
    telephone: { stage: 0, total: 2, source: null, draft: { strokes: [], text: "", done: true } }
  };
  const view = (connected = true) => renderToStaticMarkup(createElement(DroewgoemLobby, {
    snapshot: game, userId: "host", isHost: true, isAdmin: false, connected, send: () => {}
  }));
  const html = view();
  assert.match(html, /aria-label="Your drawing canvas"/);
  assert.match(html, /aria-label="Pen"/);
  assert.match(html, /aria-label="Fill"/);
  assert.match(html, /aria-label="Brush size"/);
  assert.match(html, /<button class="primary" disabled="">Finished<\/button>/);
  assert.doesNotMatch(html, /Continue editing/);
  assert.doesNotMatch(view(false), /aria-label="Pen"/);
});

test("A completed Telephone selection waits without requesting another word", () => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", { value: { devicePixelRatio: 1 }, configurable: true });
  try {
  const game: DroewgoemSnapshot = {
    ...snapshot, phase: "playing", mode: "telephone", step: "select",
    players: [
      { id: "host", username: "Host", active: true, connected: true, score: 0, correct: 0 },
      { id: "other", username: "Other", active: true, connected: true, score: 0, correct: 0 },
      { id: "third", username: "Third", active: true, connected: false, score: 0, correct: 0 }
    ],
    selectingPlayerIds: ["other", "third"],
    selection: { choices: [], selected: ["one", "two", "three"], total: 3 }
  };
  const html = renderToStaticMarkup(createElement(DroewgoemLobby, {
    snapshot: game, userId: "host", isHost: true, isAdmin: false, send: () => {}
  }));
  assert.match(html, /Waiting for <span class="person"><canvas[^>]*><\/canvas><span class="person-name">Other<\/span><\/span> to choose their words/);
  assert.match(html, /Waiting for <span class="person lobby-person-disconnected"><canvas[^>]*><\/canvas><span class="person-name">Third<\/span><\/span> to choose their words/);
  assert.doesNotMatch(html, /Word 4 of 3/);
  const selecting = renderToStaticMarkup(createElement(DroewgoemLobby, {
    snapshot: { ...game, mode: "rounds", drawerId: "other", selectingPlayerIds: ["other"], selection: null },
    userId: "host", isHost: true, isAdmin: false, send: () => {}
  }));
  assert.match(selecting, /Waiting for <span class="person"><canvas[^>]*><\/canvas><span class="person-name">Other<\/span><\/span> to choose their words/);
  assert.doesNotMatch(selecting, /Waiting for players to choose their words/);
  const chooser = renderToStaticMarkup(createElement(DroewgoemLobby, {
    snapshot: { ...game, selection: { choices: ["apple"], selected: [], total: 3 } },
    userId: "host", isHost: true, isAdmin: false, send: () => {}
  }));
  assert.match(chooser, /Choose your drawing prompt/);
  assert.doesNotMatch(chooser, /Waiting for <span/);
  } finally {
    if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
    else Reflect.deleteProperty(globalThis, "window");
  }
});

test("Multi-word prompt choices and connectors are shown together in sentence order", () => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", { value: { devicePixelRatio: 1 }, configurable: true });
  try {
    const game: DroewgoemSnapshot = {
      ...snapshot, phase: "playing", step: "select", mode: "telephone",
      players: [{ id: "host", username: "Host", active: true, connected: true, score: 0, correct: 0 }],
      selectingPlayerIds: ["host"],
      selection: {
        choices: ["cat"], selected: ["castle"], total: 3,
        groups: [
          { prefix: "", selected: null, choices: [{ word: "cat", disabled: false }] },
          { prefix: "on top of", selected: 0, choices: [{ word: "castle", disabled: false }] },
          { prefix: "with", selected: null, choices: [{ word: "hat", disabled: true }] }
        ]
      }
    };
    const html = renderToStaticMarkup(createElement(DroewgoemLobby, {
      snapshot: game, userId: "host", isHost: true, isAdmin: false, send: () => {}
    }));
    assert.match(html, /aria-label="Word 1"[\s\S]*>cat<\/button>[\s\S]*>on top of<\/p>[\s\S]*aria-label="Word 2"[\s\S]*aria-pressed="true"[^>]*>castle<\/button>[\s\S]*>with<\/p>[\s\S]*aria-label="Word 3"[\s\S]*disabled=""[^>]*>hat<\/button>/);
    assert.doesNotMatch(html, /Word 2 of 3|Selected:/);
  } finally {
    if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
    else Reflect.deleteProperty(globalThis, "window");
  }
});

test("Only a non-admin host sees the in-page return control on a game error", () => {
  const game: DroewgoemSnapshot = { ...snapshot, phase: "playing", step: "error", error: "Not enough words" };
  const view = (isHost: boolean, isAdmin: boolean) => renderToStaticMarkup(createElement(DroewgoemLobby, {
    snapshot: game, userId: "host", isHost, isAdmin, send: () => {}
  }));
  assert.match(view(true, false), /Return to lobby/);
  assert.doesNotMatch(view(true, true), /Return to lobby/);
  assert.doesNotMatch(view(false, true), /Return to lobby/);
  assert.doesNotMatch(view(false, false), /Return to lobby/);
});

test("Rounds results group tied podium places and list only lower-ranked players below", () => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", { value: { devicePixelRatio: 1 }, configurable: true });
  try {
    const players = [
      ["Winner", 100], ["Second", 80], ["Tied", 80], ["Fourth", 20]
    ].map(([name, score]) => ({
      id: String(name), username: String(name), score: Number(score), active: true, connected: true, correct: 0
    }));
    const game: DroewgoemSnapshot = {
      ...snapshot, phase: "results", step: "reveal", players, revealDone: true,
      spectators: [{ id: "watcher", username: "Spectator" }],
      messages: [{ id: 1, username: "Winner", text: "Old guess" }],
      recommendations: [{ id: "answer", username: "Winner", category: "test", question: "Question?", word: "Answer", voteCount: 0, approved: false, hasVoted: false }]
    };
    const html = renderToStaticMarkup(createElement(DroewgoemLobby, {
      snapshot: game, userId: "Winner", isHost: true, isAdmin: false, send: () => {}
    }));
    const first = html.match(/aria-label="Place 1">([\s\S]*?)<\/section>/)?.[1] ?? "";
    const second = html.match(/aria-label="Place 2">([\s\S]*?)<\/section>/)?.[1] ?? "";
    const third = html.match(/aria-label="Place 3">([\s\S]*?)<\/section>/)?.[1] ?? "";
    const remaining = html.match(/class="droew-remaining">([\s\S]*?)<\/ol>/)?.[1] ?? "";
    assert.match(first, /Winner/);
    assert.match(second, /Second[\s\S]*Tied/);
    assert.match(first, /<strong aria-label="100 points">100<\/strong>/);
    assert.equal((second.match(/<strong aria-label="80 points">80<\/strong>/g) ?? []).length, 2);
    assert.doesNotMatch(third, /Winner|Second|Tied|Fourth/);
    assert.match(remaining, /#4[\s\S]*Fourth[\s\S]*20 points/);
    assert.doesNotMatch(remaining, /Winner|Second|Tied/);
    assert.match(html, /<aside class="droew-results-sidebar" aria-label="Favored Question answers">[\s\S]*Question\?[\s\S]*Answer[\s\S]*<\/aside>/);
    assert.ok(html.indexOf('class="droew-standings"') < html.indexOf('class="droew-results-sidebar"'));
    assert.doesNotMatch(html, /class="droew-podium-players" tabindex/);
    assert.doesNotMatch(html, /Final podium|Old guess|Spectator|Return to lobby|droew-roster/);
    const tie = renderToStaticMarkup(createElement(DroewgoemLobby, {
      snapshot: { ...game, players: players.map(player => ({ ...player, score: 100 })) },
      userId: "Winner", isHost: true, isAdmin: false, send: () => {}
    }));
    assert.match(tie, /aria-label="Place 1">[\s\S]*Winner[\s\S]*Second[\s\S]*Tied[\s\S]*Fourth/);
    assert.doesNotMatch(tie, /Remaining players/);
  } finally {
    if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
    else Reflect.deleteProperty(globalThis, "window");
  }
});

test("Telephone results keep their reveal and voting outside the podium sidebar", () => {
  const game: DroewgoemSnapshot = {
    ...snapshot, phase: "results", mode: "telephone", step: "reveal", revealDone: true,
    recommendations: [{ id: "answer", username: "Host", category: "test", question: "Question?", word: "Answer", voteCount: 0, approved: false, hasVoted: false }]
  };
  const html = renderToStaticMarkup(createElement(DroewgoemLobby, {
    snapshot: game, userId: "host", isHost: true, isAdmin: false, send: () => {}
  }));
  assert.match(html, /Telephone reveal/);
  assert.match(html, /Favored Question answers/);
  assert.match(html, /Return to lobby/);
  assert.doesNotMatch(html, /droew-results-sidebar/);
});

test("Telephone reveal shows only the current step and its author, without rosters", () => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", { value: { devicePixelRatio: 1 }, configurable: true });
  try {
    const players = ["Alice", "Bob"].map(name => ({
      id: name, username: name, score: 0, active: true, connected: true, correct: 0
    }));
    const game: DroewgoemSnapshot = {
      ...snapshot, phase: "results", mode: "telephone", step: "reveal", players,
      spectators: [{ id: "watcher", username: "Watcher" }],
      reveal: { chain: 1, total: 2, ownerId: "Alice", prompt: "Original words", entries: [] }
    };
    const view = (state: DroewgoemSnapshot, isHost = true) => renderToStaticMarkup(createElement(DroewgoemLobby, {
      snapshot: state, userId: "Alice", isHost, isAdmin: false, send: () => {}
    }));
    const original = view(game);
    assert.match(original, /droew-reveal-author[\s\S]*<canvas[^>]*class="avatar [^"]*"[\s\S]*Alice/);
    assert.match(original, /Original prompt[\s\S]*Original words/);
    assert.doesNotMatch(original, /droew-roster|droew-spectators|Watcher/);
    assert.match(original, />Next<\/button>/);

    const drawing = { playerId: "Alice", kind: "draw" as const, strokes: [{ id: "line", color: "#fff", width: 1, points: [[0, 0] as [number, number]] }], text: "" };
    const drawn = view({ ...game, reveal: { ...game.reveal!, entries: [drawing] } });
    assert.match(drawn, /Alice[\s\S]*Drawing[\s\S]*aria-label="Revealed drawing"/);
    assert.doesNotMatch(drawn, /Original words/);
    const guess = { playerId: "Bob", kind: "guess" as const, strokes: [], text: "A new guess" };
    const guessed = view({ ...game, reveal: { ...game.reveal!, entries: [drawing, guess] } }, false);
    assert.match(guessed, /Bob[\s\S]*Guess[\s\S]*A new guess/);
    assert.doesNotMatch(guessed, /Alice|Original words|Revealed drawing|>Next<\/button>/);

    const empty = view({ ...game, reveal: { ...game.reveal!, entries: [{ ...guess, text: "" }] } });
    assert.match(empty, /No guess submitted/);
    const noDrawing = view({ ...game, reveal: { ...game.reveal!, entries: [{ ...drawing, strokes: [] }] } });
    assert.match(noDrawing, /No drawing submitted/);
    const disconnected = renderToStaticMarkup(createElement(DroewgoemLobby, {
      snapshot: game, userId: "Alice", isHost: true, isAdmin: false, connected: false, send: () => {}
    }));
    assert.match(disconnected, /role="status">Reconnecting/);
  } finally {
    if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
    else Reflect.deleteProperty(globalThis, "window");
  }
});

test("Results omit Favored Question answers when none were submitted", () => {
  for (const mode of ["rounds", "telephone"] as const) {
    const game: DroewgoemSnapshot = { ...snapshot, phase: "results", mode, step: "reveal", revealDone: true };
    const html = renderToStaticMarkup(createElement(DroewgoemLobby, {
      snapshot: game, userId: "host", isHost: true, isAdmin: false, send: () => {}
    }));
    assert.doesNotMatch(html, /Favored Question answers|No answers were submitted|droew-results-sidebar/);
    assert.match(html, mode === "rounds" ? /aria-label="Podium"/ : /Telephone reveal/);
  }
});

test("The Chat tab shows the current turn or the whole game, in order", () => {
  const game: DroewgoemSnapshot = {
    ...snapshot, phase: "playing", step: "draw", turn: 2, turnStartedAt: 100,
    messages: [
      { id: 1, userId: "other", username: "Other", text: "old guess", at: 50, turn: 1 },
      { id: 2, userId: "other", username: "Other", text: "new guess", at: 150, turn: 2 },
      { id: 3, username: "", text: "close!", channel: "hint", at: 160, turn: 2 }
    ]
  };
  const chat = [
    { id: "a", username: "Host", text: "before", createdAt: 60 },
    { id: "b", username: "Host", text: "during", createdAt: 155 }
  ];
  assert.deepEqual(droewMessages(game, chat, true).map(message => message.text), ["new guess", "during", "close!"]);
  assert.deepEqual(droewMessages(game, chat, false).map(message => message.text), ["old guess", "before", "new guess", "during", "close!"]);
  const html = renderToStaticMarkup(createElement(DroewChat, { snapshot: game, username: "Host", chat, sendChat: () => {}, send: () => {} }));
  assert.match(html, /aria-pressed="true">Current turn<\/button><button type="button" aria-pressed="false">Whole game/);
  assert.doesNotMatch(html, /old guess|before/);
});

test("Only this turn's latest guess is shown by a player", () => {
  const game: DroewgoemSnapshot = {
    ...snapshot, turn: 2,
    messages: [
      { id: 1, userId: "other", username: "Other", text: "first", at: 1, turn: 2 },
      { id: 2, userId: "other", username: "Other", text: "second", at: 2, turn: 2 },
      { id: 3, userId: "third", username: "Third", text: "last turn", at: 0, turn: 1 }
    ]
  };
  assert.equal(latestMessage(game, { id: "other", username: "Other" })?.text, "second");
  assert.equal(latestMessage(game, { id: "third", username: "Third" }), undefined);
});

test("Everyone with the highest score leads, and nobody does before the first points", () => {
  const player = (id: string, score: number) => ({ id, username: id, active: true, connected: true, score, correct: 0 });
  assert.deepEqual([...leaders([player("a", 0), player("b", 0)])], []);
  assert.deepEqual([...leaders([player("a", 5), player("b", 9), player("c", 9)])], ["b", "c"]);
});

test("Message changes from the server are merged into the known lists, also for bot views", () => {
  const entry = (id: number) => ({ id });
  const previous = { messages: [1, 2, 4].map(entry), botViews: { b: { messages: [entry(1)] } } };
  const next = applyLogChanges(previous, {
    logChanges: { messages: { added: [entry(3), entry(5)], removed: [1] } },
    botViews: { b: { logChanges: { messages: { added: [], removed: [] } } } }
  } as never) as typeof previous;
  assert.deepEqual(next, { messages: [2, 3, 4, 5].map(entry), botViews: { b: { messages: [entry(1)] } } });
  assert.equal(next.botViews.b.messages, previous.botViews.b.messages);
  assert.equal(applyLogChanges(null, { logChanges: { messages: { added: [], removed: [] } } } as never), null);
  assert.deepEqual(applyLogChanges(previous, { messages: [] } as never), { messages: [] });
});

test("Undo tiles are read from runs or pixels and rejected when invalid", () => {
  const runs = tileColors({ index: 3, runs: [0x1e88e5, 1000, 0, 24] });
  assert.deepEqual([...runs!.slice(0, 4)], [0x1e, 0x88, 0xe5, 255]);
  assert.deepEqual([...runs!.slice(-4)], [0, 0, 0, 255]);
  const bytes = Buffer.alloc(4096);
  bytes.writeUInt32LE(0x1e88e5, 0);
  assert.deepEqual([...tileColors({ index: 0, pixels: bytes.toString("base64") })!.slice(0, 4)], [0x1e, 0x88, 0xe5, 255]);
  for (const tile of [{ index: 0 }, { index: 1600, runs: [0, 1024] }, { index: 0, runs: [0, 1023] }, { index: 0, runs: [0, 1025] }, { index: 0, pixels: "AAAA" }]) {
    assert.equal(tileColors(tile), null);
  }
});

test("After a turn the answer and drawing are shown, and kicked players are not among the players", () => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", { value: { devicePixelRatio: 1 }, configurable: true });
  try {
    const person = (id: string, active = true) => ({ id, username: id, active, connected: true, score: 5, correct: 0 });
    const game: DroewgoemSnapshot = {
      ...snapshot, phase: "playing", step: "answer", drawerId: "ann", players: [person("ann"), person("ben"), person("kim", false)],
      spectators: [{ id: "kim", username: "kim" }], answer: { drawerId: "ann", words: [{ prefix: "", text: "Cat" }, { prefix: "on top of", text: "Tower" }] }
    };
    const view = (state: DroewgoemSnapshot) => renderToStaticMarkup(createElement(DroewgoemLobby, {
      snapshot: state, userId: "ben", isHost: false, isAdmin: false, connected: true, send: () => {}
    }));
    const html = view(game);
    assert.match(html, /ann drew[\s\S]*Cat[\s\S]*on top of[\s\S]*Tower/);
    assert.doesNotMatch(html, /droew-guess-input|Waiting for/);
    assert.equal((html.match(/>kim</g) ?? []).length, 1);
    assert.match(view({ ...game, step: "select", drawerId: "ann", selectingPlayerIds: ["ann"] }), /Tower[\s\S]*Waiting for[\s\S]*ann[\s\S]*to choose/);
  } finally {
    if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
    else Reflect.deleteProperty(globalThis, "window");
  }
});

test("The guess hint stays when someone else guesses, until your own next guess", () => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", { value: { devicePixelRatio: 1 }, configurable: true });
  try {
    const players = ["ann", "ben", "cas"].map(id => ({ id, username: id, active: true, connected: true, score: 0, correct: 0 }));
    const messages: DroewgoemSnapshot["messages"] = [
      { id: 1, username: "ben", userId: "ben", text: "zebr", turn: 1 },
      { id: 2, username: "", text: "You are one letter off!", channel: "hint", turn: 1 },
      { id: 3, username: "cas", userId: "cas", text: "lion", turn: 1 }
    ];
    const view = (list: DroewgoemSnapshot["messages"]) => renderToStaticMarkup(createElement(DroewgoemLobby, {
      snapshot: { ...snapshot, phase: "playing", step: "draw", turn: 1, drawerId: "ann", players, messages: list },
      userId: "ben", isHost: false, isAdmin: false, connected: true, send: () => {}
    }));
    assert.match(view(messages), /one letter off/);
    assert.doesNotMatch(view([...messages, { id: 4, username: "ben", userId: "ben", text: "horse", turn: 1 }]), /one letter off/);
  } finally {
    if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
    else Reflect.deleteProperty(globalThis, "window");
  }
});
