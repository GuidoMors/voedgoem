import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DroewgoemLobby, DroewKickMenu } from "./Lobby";
import type { DroewgoemSnapshot } from "./types";

const snapshot: DroewgoemSnapshot = {
  type: "snapshot", game: "droewgoem", phase: "lobby", name: "Test",
  host: { id: "host", name: "Host" }, maxPlayers: 20, spectators: [], bots: [],
  mode: "rounds", blindMode: false, step: "select", rounds: 3, drawSeconds: 60,
  telephoneWords: 2, telephoneDrawSeconds: 120, telephoneGuessSeconds: 40, round: 1, stage: 0,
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
  assert.match(html, /<section class="host-controls-tab">[\s\S]*Admin game settings[\s\S]*Mode[\s\S]*Rounds[\s\S]*Drawing seconds[\s\S]*Start game[\s\S]*<\/section>/);
  assert.equal((html.match(/class="host-controls-tab"/g) ?? []).length, 1);
  assert.doesNotMatch(html, /Save settings|Host controls|At least two players must join/);
});

test("Lobby control permissions remain unchanged", () => {
  const host = render(true, false);
  assert.match(host, /Admin game settings/);
  assert.match(host, /<select[^>]*disabled/);
  assert.match(host, /Start game/);
  const admin = render(false, true);
  assert.match(admin, /Admin game settings/);
  assert.doesNotMatch(admin, /Start game/);
  assert.doesNotMatch(render(false, false), /Admin game settings/);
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
  assert.match(html, /Do you want to add a word to a category\?/);
  assert.match(html, /Name an animal/);
  assert.match(html, />Submit<\/button>/);
});

test("Kick controls move out of the player sidebar during gameplay", () => {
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
    assert.match(view("lobby", "draw"), /Remove Other from their position/);
    assert.doesNotMatch(view("playing", "draw"), /Remove Other from their position/);
    assert.doesNotMatch(view("playing", "draw", "telephone"), /Remove Other from their position/);
    assert.doesNotMatch(view("playing", "error"), /Remove Other from their position/);
    const menu = (isHost: boolean, isAdmin: boolean, isDisplay = false) => renderToStaticMarkup(createElement(DroewKickMenu, {
      players, userId: "host", isHost, isAdmin, isDisplay, send: () => {}
    }));
    assert.match(menu(true, false), />Kick<\/button>/);
    assert.match(menu(false, true), />Kick<\/button>/);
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
    messages: [{ id: 2, username: "Other", text: "pear" }]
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
  assert.match(drawer, /class="droew-roster-reaction"[^>]*>👏<\/span>[\s\S]*class="row droew-roster-identity"/);
  assert.match(drawer, /aria-label="Drawing color #000000"/);
  assert.match(drawer, /Spectators \(1\)/);
  assert.match(drawer, /pear/);
  assert.match(drawer, /class="row between droew-current-drawer" aria-label="Host, current drawer"/);
  assert.doesNotMatch(drawer, /is drawing\./);
  assert.doesNotMatch(drawer, /Your prompt:/);
  assert.equal((drawer.match(/apple/g) ?? []).length, 1);
  assert.equal((drawer.match(/pyramid/g) ?? []).length, 1);
  assert.match(drawer, /on the/);
  const guesser = view("other");
  assert.doesNotMatch(guesser, /aria-label="Current drawing" tabindex=/);
  assert.match(guesser, /aria-label="Emotes" aria-expanded="false"[^>]*>👍<\/button>/);
  assert.doesNotMatch(guesser, /aria-label="React /);
  assert.match(guesser, /Your guess/);
  assert.doesNotMatch(guesser, /Drawing tools|Your prompt:|End game/);
  assert.match(view("watcher"), /aria-label="Emotes" aria-expanded="false"/);
  } finally {
    if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
    else Reflect.deleteProperty(globalThis, "window");
  }
});

test("Victory chat uses its own styling and replaces the guess input for finished players and the drawer", () => {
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
      assert.match(html, /Victory chat/);
      assert.match(html, /<button[^>]*>Send<\/button>/);
      assert.doesNotMatch(html, /Your guess/);
      assert.match(html, /ordinary guess/);
      assert.match(html, /class="droew-victory-message"[^>]*>[\s\S]*private message/);
    }
  } finally {
    if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
    else Reflect.deleteProperty(globalThis, "window");
  }
});

test("Private guess hints appear in the guess history without a sender", () => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", { value: { devicePixelRatio: 1 }, configurable: true });
  try {
    const game: DroewgoemSnapshot = {
      ...snapshot, phase: "playing", step: "draw", drawerId: "host",
      messages: [
        { id: 1, username: "Other", text: "appl" },
        { id: 2, username: "", text: "You are on letter off!", channel: "hint" }
      ]
    };
    const html = renderToStaticMarkup(createElement(DroewgoemLobby, {
      snapshot: game, userId: "other", isHost: false, isAdmin: false, send: () => {}
    }));
    assert.match(html, /<strong>Other:<\/strong> appl/);
    assert.match(html, /<p>You are on letter off!<\/p>/);
  } finally {
    if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
    else Reflect.deleteProperty(globalThis, "window");
  }
});

test("The Rounds turn highlight follows the drawer and is absent in Telephone", () => {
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
    assert.match(view(game), /class="row between droew-current-drawer" aria-label="Other, current drawer"/);
    assert.doesNotMatch(view({ ...game, drawerId: null }), /droew-current-drawer/);
    assert.doesNotMatch(view({ ...game, mode: "telephone" }), /droew-current-drawer/);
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
