import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { HeldItems } from "./HeldItems";
import { ProcessingEffect } from "./ProcessingEffect";
import { GroundStack } from "./GroundStack";
import { DispenserStack } from "./DispenserStack";
import { RecipeStack } from "./RecipeStack";
import { StartCountdown } from "./StartCountdown";
import { GameStatus } from "./GameStatus";
import { SubmissionEffect } from "./SubmissionEffect";
import { CooperativeHighScore } from "./HighScore";
import { boardDirection, CookaloorLobby, walkDirection } from "./Lobby";
import { recipeUrgency } from "./Orders";
import { startProblem } from "./Waiting";
import { MobileStatus } from "./MobileStatus";
import { keepUnchangedFields } from "../../snapshot";
import type { CookaloorDirection, CookaloorPlayer, CookaloorSnapshot } from "./types";

// Avatars read the pixel ratio while rendering.
function withWindow(run: () => void) {
  const original = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", { value: { innerWidth: 1440, innerHeight: 800, devicePixelRatio: 1 }, configurable: true });
  try { run(); } finally {
    if (original) Object.defineProperty(globalThis, "window", original);
    else Reflect.deleteProperty(globalThis, "window");
  }
}

function render(direction: CookaloorDirection, hands: Partial<CookaloorPlayer["hands"]> = {}, avatarWidth = 70) {
  return renderToStaticMarkup(createElement(HeldItems, {
    direction,
    avatarWidth,
    hands: { ingredients: [], tool: null, progress: 0, progressType: "", progressMax: 0, ...hands }
  }));
}

test("submission feedback renders the original badge and exact reward at the counter, without inventing versus points", () => {
  for (const cell of [64, 128]) {
    const submission = { id: 1, x: 3, y: 2, success: true, points: 250, remainingMs: 1200 };
    const html = renderToStaticMarkup(createElement(SubmissionEffect, { submission, cell }));
    assert.ok(html.includes('aria-label="Recipe completed: +250 points"'));
    assert.ok(html.includes('src="/cookaloor/effects/submit/submitgood.png"'));
    assert.ok(html.includes(`left:${3 * cell}px;top:${2 * cell}px`));
    assert.ok(html.includes(`font-size:${cell * 30 / 64}px`));
    assert.ok(html.includes(">250</span>"));
    const versus = renderToStaticMarkup(createElement(SubmissionEffect, { submission: { ...submission, points: null }, cell }));
    assert.ok(versus.includes('aria-label="Recipe completed"'));
    assert.ok(!versus.includes("cookaloor-submission-score"));
    const rejected = renderToStaticMarkup(createElement(SubmissionEffect, { submission: { ...submission, success: false, points: null }, cell }));
    assert.ok(rejected.includes('src="/cookaloor/effects/submit/submitbad.png"'));
    assert.ok(rejected.includes('aria-label="Recipe rejected"'));
    assert.ok(!rejected.includes("cookaloor-submission-score"));
  }
});

test("recipe-sidebar status shows game time, cooperative score and filled/empty heart images", () => {
  const snapshot = { mode: "cooperative" as const, elapsed: 125, lives: { 1: 2, 2: 3 }, scores: { 1: 175, 2: 0 }, impastaRemainingSeconds: 0, yourRole: null, players: [] };
  const html = renderToStaticMarkup(createElement(GameStatus, { snapshot }));
  assert.match(html, /dateTime="PT125S"><span[^>]*>2:05<\/span><\/time>/);
  assert.match(html, /aria-label="Score 175"><span[^>]*>175<\/span>/);
  assert.equal((html.match(/src="\/cookaloor\/effects\/lives\.png"/g) ?? []).length, 2);
  assert.equal((html.match(/src="\/cookaloor\/effects\/unlives\.png"/g) ?? []).length, 1);
  assert.ok(html.includes('aria-label="Lives: 2 of 3 lives remaining"'));
  const empty = renderToStaticMarkup(createElement(GameStatus, { snapshot: { ...snapshot, lives: { 1: 0, 2: 3 } } }));
  assert.equal((empty.match(/src="\/cookaloor\/effects\/unlives\.png"/g) ?? []).length, 3);
  assert.ok(!empty.includes("/effects/lives.png"));
});

test("versus sidebar status presents both teams' hearts without introducing versus scoring", () => {
  const html = renderToStaticMarkup(createElement(GameStatus, {
    snapshot: { mode: "versus", elapsed: 60, lives: { 1: 3, 2: 1 }, scores: { 1: 0, 2: 0 }, players: [] }
  }));
  assert.ok(html.includes('aria-label="Red: 3 of 3 lives remaining"'));
  assert.ok(html.includes('aria-label="Blue: 1 of 3 lives remaining"'));
  assert.equal((html.match(/src="\/cookaloor\/effects\/lives\.png"/g) ?? []).length, 4);
  assert.equal((html.match(/src="\/cookaloor\/effects\/unlives\.png"/g) ?? []).length, 2);
  assert.ok(!html.includes("Score"));
});

test("versus shows team avatars, with Red's orders left and Blue's right on desktop and your own orders first on a phone", () => {
  const player = (id: string, username: string, team: 1 | 2): CookaloorPlayer => ({
    id, username, team, banned: false, bannedBy: null, isImposter: null, x: 0, y: 0, direction: "down", slipTicks: 0,
    hands: { ingredients: [], tool: null, progress: 0, progressType: "", progressMax: 0 }, connected: true
  });
  const snapshot: CookaloorSnapshot = {
    type: "snapshot", game: "cookaloor", name: "Test", host: { id: "red", name: "Red Chef" },
    maxPlayers: 8, spectators: [], bots: [], phase: "playing", mode: "versus",
    kitchenId: "classico", kitchenName: "Kitchen", kitchens: [],
    grid: [["floor1"]], width: 1, height: 1,
    players: [player("red", "Red Chef", 1), player("blue", "Blue Chef", 2), player("bot", "Blue Bot", 2)],
    seats: ["red", "blue", "bot"], order: ["red", "blue", "bot"],
    items: [], submissions: [], dispensers: [],
    recipes: ([
      ["blue-a", "Blue A", 2], ["red-a", "Red A", 1], ["blue-b", "Blue B", 2], ["red-b", "Red B", 1]
    ] as const).map(([id, name, team]) => ({ id, name, team, ingredients: ["bun"], points: 10, difficulty: 1, timer: 90 })),
    elapsed: 0, countdownSeconds: 0, difficulty: 1, lives: { 1: 3, 2: 2 },
    scores: { 1: 0, 2: 0 }, completed: { 1: 0, 2: 0 }, failed: { 1: 0, 2: 0 },
    winner: null, impastaWinner: null, impastaDurationSeconds: 360, impastaRemainingSeconds: 0, impastaResultRemainingSeconds: null,
    yourRole: null, canBan: false,
    yourBanMenuOpen: false, yourBanUsed: false, trayMeals: [], you: null
  };
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  try {
    const pairs = ["Red A", "Blue A", "Red B", "Blue B"];
    for (const [width, viewer, expected] of [
      [1440, "red", pairs], [1440, "blue", pairs], [1440, "spectator", pairs],
      [390, "red", ["Red A", "Red B", "Blue A", "Blue B"]],
      [390, "bot", ["Blue A", "Blue B", "Red A", "Red B"]],
      [390, "spectator", ["Blue A", "Red A", "Blue B", "Red B"]]
    ] as const) {
      Object.defineProperty(globalThis, "window", { value: { innerWidth: width, innerHeight: 800, devicePixelRatio: 1 }, configurable: true });
      const html = renderToStaticMarkup(createElement(CookaloorLobby, {
        snapshot, userId: viewer, isHost: false, isAdmin: false, send: () => {}
      }));
      const positions = expected.map(name => html.indexOf(`<em class="cookaloor-recipe-name">${name}</em>`));
      assert.ok(positions.every(position => position >= 0));
      assert.deepEqual(positions, [...positions].sort((a, b) => a - b));
      assert.ok(html.includes('class="cookaloor-recipe team-1"'));
      assert.ok(html.includes('class="cookaloor-recipe team-2"'));
      if (width < 900) continue;
      const redLabel = html.indexOf('data-text="Red"');
      const redAvatar = html.indexOf('aria-label="Red Chef"');
      const redLives = html.indexOf('aria-label="Red: 3 of 3 lives remaining"');
      const blueLabel = html.indexOf('data-text="Blue"');
      const blueAvatar = html.indexOf('aria-label="Blue Chef"');
      const blueBotAvatar = html.indexOf('aria-label="Blue Bot"');
      const blueLives = html.indexOf('aria-label="Blue: 2 of 3 lives remaining"');
      assert.ok(redLabel >= 0 && redLabel < redAvatar && redAvatar < redLives);
      assert.ok(redLives < blueLabel && blueLabel < blueAvatar && blueAvatar < blueBotAvatar && blueBotAvatar < blueLives);
    }
    assert.deepEqual(snapshot.recipes.map(recipe => recipe.name), ["Blue A", "Red A", "Blue B", "Red B"]);
  } finally {
    if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
    else Reflect.deleteProperty(globalThis, "window");
  }
});

test("Impasta status shows the round timer and keeps the private role hidden until it is tapped", () => {
  const player: CookaloorPlayer = {
    id: "u1",
    username: "Ada",
    team: 1,
    banned: false,
    bannedBy: null,
    isImposter: true,
    x: 0,
    y: 0,
    direction: "down",
    slipTicks: 0,
    hands: { ingredients: [], tool: null, progress: 0, progressType: "", progressMax: 0 },
    connected: true
  };
  const html = renderToStaticMarkup(createElement(GameStatus, {
    snapshot: {
      mode: "impasta",
      elapsed: 0,
      lives: { 1: 3, 2: 3 },
      scores: { 1: 0, 2: 0 },
      impastaRemainingSeconds: 367,
      yourRole: "imposter",
      players: [player]
    }
  }));
  assert.match(html, /Time left<\/span><time dateTime="PT367S"><span[^>]*>6:07<\/span>/);
  assert.match(html, /class="cookaloor-role" aria-pressed="false"><span>Show my role</);
  assert.ok(!html.includes("Ada"));
  assert.ok(!html.includes("Impasta") && !html.includes("cookaloor-role-imposter"));
  assert.ok(!html.includes("/effects/lives.png"));
  const spectator = renderToStaticMarkup(createElement(GameStatus, {
    snapshot: {
      mode: "impasta", elapsed: 0, lives: { 1: 3, 2: 3 }, scores: { 1: 0, 2: 0 },
      impastaRemainingSeconds: 100, yourRole: null, players: [player]
    }
  }));
  assert.ok(!spectator.includes("cookaloor-role"));
});

test("display accounts and spectators see the whole kitchen while all Impasta chefs keep their camera", () => {
  const player = (id: string, banned: boolean, x: number, y: number): CookaloorPlayer => ({
    id, username: id, team: 1, banned, bannedBy: null, isImposter: null, x, y, direction: "down", slipTicks: 0,
    hands: { ingredients: [], tool: null, progress: 0, progressType: "", progressMax: 0 }, connected: true
  });
  const snapshot: CookaloorSnapshot = {
    type: "snapshot", game: "cookaloor", name: "Test", host: { id: "host", name: "Host" },
    maxPlayers: 12, spectators: [], bots: [], phase: "playing", mode: "impasta",
    kitchenId: "impasta-small-kitchen", kitchenName: "Kitchen", kitchens: [],
    grid: Array.from({ length: 13 }, (_, y) => Array.from({ length: 25 }, (_, x) => x === 12 && y === 6 ? "floorblack" : "floor1")),
    width: 25, height: 13, players: [player("chef", false, 1, 1), player("banned", true, 12, 6), player("other", false, 23, 11)],
    seats: ["chef", "banned", "other"], order: ["chef", "banned", "other"],
    items: [], submissions: [], dispensers: [], recipes: [],
    elapsed: 0, countdownSeconds: 0, difficulty: 1, lives: { 1: 3, 2: 3 },
    scores: { 1: 0, 2: 0 }, completed: { 1: 0, 2: 0 }, failed: { 1: 0, 2: 0 },
    winner: null, impastaWinner: null, impastaDurationSeconds: 360, impastaRemainingSeconds: 300, impastaResultRemainingSeconds: null,
    yourRole: null, canBan: false, yourBanMenuOpen: false, yourBanUsed: false, trayMeals: [], you: null
  };
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  try {
    Object.defineProperty(globalThis, "window", { value: { innerWidth: 1440, innerHeight: 800 }, configurable: true });
    const sidebarSnapshot: CookaloorSnapshot = {
      ...snapshot,
      grid: snapshot.grid.map((row, y) => row.map((tile, x) => x === 0 && y === 0 ? "servingtray" : tile)),
      recipes: [{ id: "recipe", name: "Test recipe", team: 1, ingredients: ["bun"], points: 10, difficulty: 1, timer: 90 }],
      trayMeals: [{ id: 1, x: 0, y: 0, ingredients: ["bun"], tool: "plate", completed: true }],
      yourRole: "regular"
    };
    const sidebar = renderToStaticMarkup(createElement(CookaloorLobby, {
      snapshot: sidebarSnapshot, userId: "chef", isHost: false, isAdmin: false, send: () => {}
    }));
    assert.ok(sidebar.includes("Test recipe"));
    assert.ok(sidebar.includes("Time left"));
    assert.ok(sidebar.includes("Show my role") && !sidebar.includes("Good Chef"));
    assert.ok(sidebar.includes("Banned chefs"));
    assert.ok(sidebar.includes('class="cookaloor-ground-stack"'));
    assert.ok(sidebar.includes('class="cookaloor-tray-completed"'));
    assert.ok(sidebar.includes('alt="Recipe completed"'));
    const unfinished = renderToStaticMarkup(createElement(CookaloorLobby, {
      snapshot: { ...sidebarSnapshot, trayMeals: [{ ...sidebarSnapshot.trayMeals[0], completed: false }] },
      userId: "chef", isHost: false, isAdmin: false, send: () => {}
    }));
    assert.ok(!unfinished.includes('class="cookaloor-tray-completed"'));
    assert.ok(!sidebar.includes("cookaloor-tray-board-stack"));
    assert.ok(!sidebar.includes("<h2>Serving tray"));
    assert.ok(!sidebar.includes("<h2>How to play"));
    const counterGrid = snapshot.grid.map((row, y) => row.map((tile, x) => x === 1 && y === 2 ? "table1" : tile));
    for (const mode of ["cooperative", "versus", "impasta"] as const) {
      for (const slipTicks of [0, 1, 28]) {
        const html = renderToStaticMarkup(createElement(CookaloorLobby, {
          snapshot: { ...snapshot, mode, grid: counterGrid,
            players: [{ ...snapshot.players[0], slipTicks }] },
          userId: "chef", isHost: false, isAdmin: false, send: () => {}
        }));
        const body = html.match(/data-slipping="(true|false)" class="cookaloor-player cookaloor-player-body team-1 me" style="([^"]+)"/);
        assert.ok(body);
        assert.equal(body[1], String(slipTicks > 0));
        if (slipTicks > 0) assert.ok(body[2].includes("clip-path:none"));
        else assert.ok((body[2].match(/M[-\d.]+ /g) ?? []).length > 1, "standing body still has a counter cutout");
      }
    }
    for (const [width, height] of [[1440, 800], [1000, 700], [390, 844], [844, 390], [320, 180]]) {
      Object.defineProperty(globalThis, "window", { value: { innerWidth: width, innerHeight: height }, configurable: true });
      for (const [userId, isDisplay] of [["display", true], ["spectator", false]] as const) {
        const html = renderToStaticMarkup(createElement(CookaloorLobby, {
          snapshot, userId, isDisplay, isHost: false, isAdmin: false, send: () => {}
        }));
        assert.ok(html.includes('class="cookaloor-board-card cookaloor-board-overview"'));
        assert.ok(html.includes('class="cookaloor-board-viewport">'));
        assert.equal((html.match(/class="cookaloor-cell floor"/g) ?? []).length, 325);
        assert.ok(html.includes('class="cookaloor-black-floor"'));
        assert.equal((html.match(/class="cookaloor-player-group"/g) ?? []).length, 3);
        const style = html.match(/class="cookaloor-board" style="([^"]+)"/)?.[1];
        assert.ok(style);
        const boardWidth = Number(style.match(/(?:^|;)width:([\d.]+)px/)?.[1]);
        const boardHeight = Number(style.match(/(?:^|;)height:([\d.]+)px/)?.[1]);
        const transform = style.match(/translate3d\(([-\d.]+)px, ([-\d.]+)px, 0\)/);
        assert.ok(transform);
        const x = Number(transform[1]);
        const y = Number(transform[2]);
        const availableWidth = width <= 900 ? width : Math.min(width * 0.8, width - 220);
        assert.ok(x >= 0 && x + boardWidth <= availableWidth);
        assert.ok(y >= 0 && y + boardHeight + boardHeight / 13 / 3 <= height);
      }
      const active = renderToStaticMarkup(createElement(CookaloorLobby, {
        snapshot, userId: "chef", isHost: false, isAdmin: false, send: () => {}
      }));
      assert.ok(!active.includes("cookaloor-board-overview"));
      for (const [html, chef] of [[active, snapshot.players[0]], [
        renderToStaticMarkup(createElement(CookaloorLobby, {
          snapshot, userId: "banned", isHost: false, isAdmin: false, send: () => {}
        })), snapshot.players[1]
      ]] as const) {
        const viewport = html.match(/class="cookaloor-board-viewport" style="width:([\d.]+)px;height:([\d.]+)px"/);
        const board = html.match(/class="cookaloor-board" style="([^"]+)"/)?.[1];
        assert.ok(viewport && board);
        const cell = Number(board.match(/(?:^|;)width:([\d.]+)px/)?.[1]) / snapshot.width;
        const viewWidth = Number(viewport[1]);
        const viewHeight = Number(viewport[2]);
        assert.equal(viewWidth, Math.min(width <= 900 ? width : width * 0.8, 8 * cell));
        assert.equal(viewHeight, Math.min(height, 8 * cell));
        const transform = board.match(/translate3d\(([-\d.]+)px, ([-\d.]+)px, 0\)/);
        assert.ok(transform);
        assert.ok(Math.abs(Number(transform[1]) + (chef.x + 0.5) * cell - viewWidth / 2) < 0.000001);
        assert.ok(Math.abs(Number(transform[2]) + (chef.y + 0.5) * cell - viewHeight / 2) < 0.000001);
      }
      assert.equal((active.match(/class="cookaloor-player-group"/g) ?? []).length, 3);
      const boardWidth = (html: string) => {
        const style = html.match(/class="cookaloor-board" style="([^"]+)"/)?.[1];
        assert.ok(style);
        const widthMatch = style.match(/(?:^|;)width:([\d.]+)px/);
        assert.ok(widthMatch);
        return Number(widthMatch[1]);
      };
      const unzoomedWidth = snapshot.width * Math.ceil(height / snapshot.height * 1.2);
      assert.equal(boardWidth(active), unzoomedWidth * 1.25);
      const avatarWidth = Number(active.match(/class="cookaloor-player-group" style="[^"]*width:([\d.]+)px/)?.[1]);
      const unzoomedAvatarWidth = Math.max(18, unzoomedWidth / snapshot.width * 0.82 * 1.05) * 1.1;
      assert.ok(Math.abs(avatarWidth - unzoomedAvatarWidth * 1.25) < 0.000001);
      for (const mode of ["cooperative", "versus"] as const) {
        const html = renderToStaticMarkup(createElement(CookaloorLobby, {
          snapshot: { ...snapshot, mode }, userId: "chef", isHost: false, isAdmin: false, send: () => {}
        }));
        assert.ok(html.includes('class="cookaloor-board-viewport">'));
        assert.equal(boardWidth(html), unzoomedWidth);
      }
      const bannedWithMenu = renderToStaticMarkup(createElement(CookaloorLobby, {
        snapshot: { ...snapshot, yourBanMenuOpen: true }, userId: "banned",
        isHost: false, isAdmin: false, send: () => {}
      }));
      assert.ok(!bannedWithMenu.includes('role="dialog"'));
      assert.ok(!bannedWithMenu.includes("cookaloor-board-overview"));
      assert.equal(boardWidth(bannedWithMenu), unzoomedWidth * 1.25);
      assert.ok(bannedWithMenu.includes('cookaloor-player-body team-1 me'));
      assert.equal((bannedWithMenu.match(/class="cookaloor-player-group"/g) ?? []).length, 3);
      assert.equal((bannedWithMenu.match(/class="cookaloor-ban-sign"/g) ?? []).length, 1);
      assert.ok(bannedWithMenu.includes('aria-label="banned is banned"'));
    }
    for (const [ticks, minimum, maximum] of [[56, 0, 0], [45, 50, 55], [28, 55, 55], [5, 1, 20], [0, 0, 0]]) {
      const html = renderToStaticMarkup(createElement(CookaloorLobby, {
        snapshot: { ...snapshot, players: [{ ...snapshot.players[0], slipTicks: ticks }, ...snapshot.players.slice(1)] },
        userId: "chef", isHost: false, isAdmin: false, send: () => {}
      }));
      const tilt = Number(html.match(/cookaloor-player-art" style="transform:rotate\(([-\d.]+)deg\)/)?.[1]);
      assert.ok(tilt >= minimum && tilt <= maximum, `unexpected tilt ${tilt} at ${ticks} ticks`);
    }
  } finally {
    if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
    else Reflect.deleteProperty(globalThis, "window");
  }
});

test("board movement and interaction target all eight directions", () => {
  for (const [dx, dy, expected] of [
    [0, -2, "up"], [2, -2, "up-right"], [2, 0, "right"], [2, 2, "down-right"],
    [0, 2, "down"], [-2, 2, "down-left"], [-2, 0, "left"], [-2, -2, "up-left"],
    [5, 1, "right"], [1, -5, "up"], [5, 3, "down-right"], [0, 0, null]
  ] as const) {
    assert.equal(boardDirection(dx, dy), expected);
  }
});

test("Impasta lobby lets only the host change the minutes, mode and kitchen", () => withWindow(() => {
  const snapshot: CookaloorSnapshot = {
    type: "snapshot", game: "cookaloor", name: "Test", host: { id: "host", name: "Host" },
    maxPlayers: 12, spectators: [], bots: [], phase: "lobby", mode: "impasta",
    kitchenId: "impasta-cubicles", kitchenName: "Cubicles", kitchens: [
      { id: "impasta-small-kitchen", name: "Hell's Kitchen", teamsize: 12 },
      { id: "impasta-cubicles", name: "Cubicles", teamsize: 12 }
    ],
    grid: [], width: 0, height: 0, players: [], seats: [], order: [],
    items: [], submissions: [], dispensers: [], recipes: [],
    elapsed: 0, countdownSeconds: 0, difficulty: 1, lives: { 1: 3, 2: 3 },
    scores: { 1: 0, 2: 0 }, completed: { 1: 0, 2: 0 }, failed: { 1: 0, 2: 0 },
    winner: null, impastaWinner: null, impastaDurationSeconds: 420, impastaRemainingSeconds: 0, impastaResultRemainingSeconds: null,
    yourRole: null, canBan: false,
    yourBanMenuOpen: false, yourBanUsed: false, trayMeals: [], you: null
  };
  const html = renderToStaticMarkup(createElement(CookaloorLobby, {
    snapshot, userId: "host", isHost: true, isAdmin: false, send: () => {}
  }));
  assert.match(html, /One minute less"[^>]*>.*data-text="7".*One minute more"/);
  assert.match(html, /aria-pressed="false">Hell&#x27;s Kitchen<\/button>/);
  assert.match(html, /aria-pressed="true">Cubicles<\/button>/);
  assert.match(html, /Impasta needs 3 chefs<\/p><button[^>]*disabled=""[^>]*>Order up!/);
  const guest = renderToStaticMarkup(createElement(CookaloorLobby, {
    snapshot, userId: "guest", isHost: false, isAdmin: false, send: () => {}
  }));
  assert.ok(guest.includes('data-text="7"') && !guest.includes("One minute"));
  assert.ok(guest.includes("Waiting for Host to start") && !guest.includes("Order up!"));
  assert.match(guest, /<div class="ck-choice ck-kitchen chosen locked" aria-current="true">Cubicles<\/div>/);
  assert.equal((guest.match(/<button/g) ?? []).length, 1, "a guest can only join");

  const chefs = (teams: (1 | 2)[]) => teams.map((team, index): CookaloorPlayer => ({
    id: `p${index}`, username: `Chef ${index}`, team, banned: false, bannedBy: null, isImposter: null, x: 0, y: 0, direction: "down", slipTicks: 0,
    hands: { ingredients: [], tool: null, progress: 0, progressType: "", progressMax: 0 }, connected: true
  }));
  const lobbyFor = (overrides: Partial<CookaloorSnapshot>, userId = "guest", isDisplay = false) => renderToStaticMarkup(createElement(CookaloorLobby, {
    snapshot: { ...snapshot, ...overrides }, userId, isDisplay, isHost: false, isAdmin: false, send: () => {}
  }));
  const versus = { mode: "versus" as const, maxPlayers: 20 };
  assert.match(lobbyFor({ ...versus, players: chefs([1]) }), /aria-label="Red, 1 chef".*<span>02<\/span><span>Join Red<\/span>.*aria-label="Blue, 0 chefs".*<span>01<\/span><span>Join Blue<\/span>/);
  assert.ok(!lobbyFor({ ...versus, players: chefs(Array.from({ length: 20 }, () => 1)) }).includes("Join"), "a full kitchen has no join ticket");
  const tickets = (html: string) => (html.match(/role="listitem"/g) ?? []).length;
  const coop = { mode: "cooperative" as const, maxPlayers: 20 };
  const small = lobbyFor({ ...coop, players: chefs(Array.from({ length: 7 }, () => 1)) });
  assert.equal(tickets(small), 10, "a small group sees one row");
  assert.match(small, /<span>10–20<\/span><span>Open<\/span>/);
  const large = lobbyFor({ ...coop, players: chefs(Array.from({ length: 10 }, () => 1)) });
  assert.equal(tickets(large), 20);
  assert.match(large, /<span>20<\/span><span>Open<\/span>/);
  assert.ok(!lobbyFor({}, "guest", true).includes("Join"), "display accounts cannot join");
  const seated = lobbyFor({ ...versus, players: chefs([1, 2]) }, "p0");
  assert.ok(seated.includes("Switch my team") && !seated.includes("Join"));
  assert.ok(!seated.includes("movable") && !seated.includes("Drag"), "only the host can drag chefs");
  const hosted = renderToStaticMarkup(createElement(CookaloorLobby, {
    snapshot: { ...snapshot, ...versus, players: chefs([1, 2]) }, userId: "host", isHost: true, isAdmin: false, send: () => {}
  }));
  assert.equal((hosted.match(/ck-slot movable/g) ?? []).length, 2);

  assert.equal(startProblem({ ...snapshot, players: chefs([1, 1, 1]) }), null);
  assert.equal(startProblem({ ...snapshot, ...versus, players: chefs([1, 1]) }), "Both teams need at least one chef");
  assert.equal(startProblem({ ...snapshot, mode: "cooperative", kitchenName: "Twowork", kitchens: [{ id: snapshot.kitchenId, name: "Twowork", teamsize: 8, minPlayers: 3 }], players: chefs([1]) }), "Twowork needs 3 chefs");
}));

test("Impasta marks only the specific completed recipe in the sidebar", () => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  const snapshot: CookaloorSnapshot = {
    type: "snapshot", game: "cookaloor", name: "Test", host: { id: "host", name: "Host" },
    maxPlayers: 12, spectators: [], bots: [], phase: "playing", mode: "impasta",
    kitchenId: "impasta-small-kitchen", kitchenName: "Kitchen", kitchens: [],
    grid: [["floor1"]], width: 1, height: 1, players: [], seats: [], order: [],
    items: [], submissions: [], dispensers: [],
    recipes: ["First", "Second", "Third"].map((name, index) => ({
      id: `r${index}`, name, ingredients: ["bun"], points: 0, difficulty: 1, team: 1, timer: 0
    })),
    elapsed: 0, countdownSeconds: 0, difficulty: 1, lives: { 1: 3, 2: 3 },
    scores: { 1: 0, 2: 0 }, completed: { 1: 0, 2: 0 }, failed: { 1: 0, 2: 0 },
    winner: null, impastaWinner: null, impastaDurationSeconds: 360, impastaRemainingSeconds: 300,
    impastaResultRemainingSeconds: null, yourRole: null, canBan: false,
    yourBanMenuOpen: false, yourBanUsed: false,
    trayMeals: [
      { id: 1, x: 0, y: 0, ingredients: ["bun"], tool: "plate", completedRecipeId: "r1" },
      { id: 2, x: 0, y: 0, ingredients: ["bun"], tool: "pan", completedRecipeId: null }
    ],
    you: null
  };
  try {
    for (const width of [1440, 390]) {
      Object.defineProperty(globalThis, "window", { value: { innerWidth: width, innerHeight: 800 }, configurable: true });
      const render = (overrides: Partial<CookaloorSnapshot>) => renderToStaticMarkup(createElement(CookaloorLobby, {
        snapshot: { ...snapshot, ...overrides }, userId: "spectator", isHost: false, isAdmin: false, send: () => {}
      }));
      const html = render({});
      assert.match(html, /First<\/em><\/span>/);
      assert.match(html, /Second<\/em><img class="cookaloor-recipe-completed"[^>]*alt="Recipe completed"/);
      assert.match(html, /Third<\/em><\/span>/);
      assert.equal((html.match(/class="cookaloor-recipe-completed"/g) ?? []).length, 1);
      assert.ok(!render({ trayMeals: [] }).includes("cookaloor-recipe-completed"));
      assert.ok(!render({ mode: "cooperative" }).includes("cookaloor-recipe-completed"));
    }
  } finally {
    if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
    else Reflect.deleteProperty(globalThis, "window");
  }
});

test("Impasta displays every shared recipe", () => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  const snapshot: CookaloorSnapshot = {
    type: "snapshot", game: "cookaloor", name: "Test", host: { id: "host", name: "Host" },
    maxPlayers: 12, spectators: [], bots: [], phase: "playing", mode: "impasta",
    kitchenId: "impasta-small-kitchen", kitchenName: "Kitchen", kitchens: [],
    grid: [["floor1"]], width: 1, height: 1, players: [], seats: [], order: [],
    items: [], submissions: [], dispensers: [],
    recipes: Array.from({ length: 7 }, (_, index) => ({
      id: `r${index}`, name: `Meal ${index + 1}`, ingredients: ["bun"], points: 0, difficulty: 6, team: 1, timer: 0
    })),
    elapsed: 0, countdownSeconds: 0, difficulty: 1, lives: { 1: 3, 2: 3 },
    scores: { 1: 0, 2: 0 }, completed: { 1: 0, 2: 0 }, failed: { 1: 0, 2: 0 },
    winner: null, impastaWinner: null, impastaDurationSeconds: 360, impastaRemainingSeconds: 300, impastaResultRemainingSeconds: null,
    yourRole: null, canBan: false,
    yourBanMenuOpen: false, yourBanUsed: false, trayMeals: [], you: null
  };
  try {
    for (const width of [1440, 390]) {
      Object.defineProperty(globalThis, "window", { value: { innerWidth: width, innerHeight: 800 }, configurable: true });
      const html = renderToStaticMarkup(createElement(CookaloorLobby, {
        snapshot, userId: "spectator", isHost: false, isAdmin: false, send: () => {}
      }));
      assert.ok(html.includes('aria-label="Orders"'));
      for (let index = 1; index <= 7; index++) assert.ok(html.includes(`<em class="cookaloor-recipe-name">Meal ${index}</em>`));
      assert.ok(!html.toLowerCase().includes("bell"));
      assert.ok(!html.includes("<h2>Serving tray"));
      assert.ok(!html.includes("<h2>How to play"));
      assert.ok(!html.includes("Your order"));
    }
    const banned: CookaloorPlayer = {
      id: "u1", username: "Ada", team: 1, banned: true, bannedBy: "Morgan", isImposter: false,
      x: 0, y: 0, direction: "down", slipTicks: 0,
      hands: { ingredients: [], tool: null, progress: 0, progressType: "", progressMax: 0 }, connected: true
    };
    const renderRole = (overrides: Partial<CookaloorSnapshot>) => renderToStaticMarkup(createElement(CookaloorLobby, {
      snapshot: { ...snapshot, players: [banned], ...overrides },
      userId: "spectator", isHost: false, isAdmin: false, send: () => {}
    }));
    Object.defineProperty(globalThis, "window", { value: { innerWidth: 1440, innerHeight: 800 }, configurable: true });
    for (const isImposter of [false, true, null]) {
      const sidebar = renderRole({ players: [{ ...banned, isImposter }] });
      assert.ok(sidebar.includes("<p>Ada</p>"));
      assert.ok(!sidebar.includes("Ada ·"));
    }
    assert.ok(!renderRole({ yourBanMenuOpen: true }).includes('role="dialog"'));
    const banMenu = renderToStaticMarkup(createElement(CookaloorLobby, {
      snapshot: { ...snapshot, players: [{ ...banned, banned: false }], yourBanMenuOpen: true },
      userId: "u1", isHost: false, isAdmin: false, send: () => {}
    }));
    assert.ok(banMenu.includes('role="dialog"') && banMenu.includes("Your ban is only used when you confirm."));
    const goodWin = renderRole({ phase: "results", impastaWinner: "regular", impastaResultRemainingSeconds: 126 });
    assert.ok(goodWin.includes("Good Chefs win!"));
    assert.match(goodWin, /role-regular"><span class="ck-ticket-number">Good Chef<\/span>.*Ada.*Banned by Morgan/);
    assert.ok(goodWin.includes('Time left: <time dateTime="PT126S">2:06</time>'));
    const legacyWin = renderRole({ phase: "results", impastaWinner: "regular", players: [{ ...banned, bannedBy: null }] });
    assert.ok(legacyWin.includes("Banned by unknown chef"));
    assert.ok(legacyWin.includes("Time left: Unavailable"));
    assert.ok(goodWin.includes('<em class="cookaloor-recipe-name">Meal 1</em>'));
    assert.ok(renderRole({ phase: "results", impastaWinner: "imposter" }).includes("The Good Chefs did not complete"));
    assert.ok(renderRole({ phase: "results", impastaWinner: "imposter", impastaResultRemainingSeconds: 0 }).includes('dateTime="PT0S">0:00</time>'));
    for (const width of [1440, 390]) {
      Object.defineProperty(globalThis, "window", { value: { innerWidth: width, innerHeight: 800 }, configurable: true });
      for (const [mode, seconds, role, expected] of [
        ["impasta", 4.5, "regular", "Good Chef"],
        ["impasta", 0.1, "imposter", "Impasta"],
        ["impasta", 0, "regular", null],
        ["impasta", 4.5, null, null],
        ["cooperative", 4.5, "regular", null]
      ] as const) {
        const html = renderToStaticMarkup(createElement(CookaloorLobby, {
          snapshot: { ...snapshot, mode, countdownSeconds: seconds, yourRole: role },
          userId: "viewer", isHost: false, isAdmin: false, send: () => {}
        }));
        if (expected) {
          assert.match(html, new RegExp(`Your role: <span[^>]*>${expected}</span>`));
          assert.ok(html.includes(`cookaloor-start-role-${role}`));
          assert.equal(html.includes("Show my role"), width > 900, "on phones the role is inside the closed bar");
        } else {
          assert.ok(!html.includes("cookaloor-start-role"));
        }
      }
    }
  } finally {
    if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
    else Reflect.deleteProperty(globalThis, "window");
  }
});

test("the start countdown shows each original number for 1.5 seconds and disappears at zero", () => {
  for (const [seconds, expected] of [[6, 3], [4.5, 3], [3.001, 3], [3, 2], [1.501, 2], [1.5, 1], [0.001, 1]]) {
    const html = renderToStaticMarkup(createElement(StartCountdown, { seconds }));
    const images = html.match(/<img\b[^>]+>/g) ?? [];
    assert.equal(images.length, 3, "all countdown images load before they are needed");
    const visible = images.filter(image => !image.includes("hidden="));
    assert.equal(visible.length, 1);
    assert.ok(visible[0].includes(`/effects/start/${expected}.png`));
    assert.ok(visible[0].includes(`alt="${expected}"`));
    assert.ok(html.includes('role="status"'));
  }
  assert.equal(renderToStaticMarkup(createElement(StartCountdown, { seconds: 0 })), "");
});

test("recipe-log stacks preserve bottom-to-top order and duplicates with enough height for every ingredient", () => {
  for (const ingredients of [["tomato"], ["bun", "sausage_cooked", "bun"], ["bun", "cheese_chopped", "meat_cooked", "bun"]]) {
    const html = renderToStaticMarkup(createElement(RecipeStack, { ingredients }));
    const images = html.match(/<img\b[^>]+>/g) ?? [];
    assert.equal(images.length, ingredients.length);
    const height = Number(html.match(/style="height:([\d.]+)px/)![1]);
    let previousBottom = -1;
    for (const [index, ingredient] of ingredients.entries()) {
      assert.ok(images[index].includes(`/ingredients/${ingredient}.png`));
      const bottom = Number(images[index].match(/bottom:([\d.]+)/)![1]);
      assert.ok(bottom > previousBottom);
      assert.ok(bottom + 34 <= height);
      assert.ok(images[index].includes(`z-index:${index + 1}`));
      assert.ok(!images[index].includes("left:"));
      previousBottom = bottom;
    }
    assert.equal(previousBottom + 34, height);
  }
});

test("held ingredients retain their complete order, duplicates and vertical stack above the tool", () => {
  const html = render("down", { ingredients: ["bun", "sausage_cooked", "bun"], tool: "plate" });
  const images = html.match(/<img\b[^>]+>/g) ?? [];
  assert.equal(images.length, 4);
  assert.match(images[0], /tools\/plate\.png/);
  assert.match(images[0], /width:54px;height:54px;z-index:0/);
  for (const [index, ingredient] of ["bun", "sausage_cooked", "bun"].entries()) {
    assert.ok(images[index + 1].includes(`ingredients/${ingredient}.png`));
    assert.equal(Number(images[index + 1].match(/top:([-\d.]+)/)![1]), index === 0 ? 0 : -index * 6);
    assert.ok(images[index + 1].includes(`width:40px;height:42px;z-index:${index + 1}`));
  }
});

test("all eight holding poses move around the avatar, rotate pans and select front/back depth", () => {
  const expected: [CookaloorDirection, number, number, number][] = [
    ["down", 15, 0, 3], ["down-right", 25.5, -45, 3],
    ["right", 50, -90, 3], ["up-right", 44.4, -135, -1],
    ["up", 15, 180, -1], ["up-left", -14.4, 135, -1],
    ["left", -20, 90, 3], ["down-left", 4.5, 45, 3]
  ];
  const tops = new Map<CookaloorDirection, number>();
  for (const [direction, left, angle, depth] of expected) {
    const html = render(direction, { tool: "pan" });
    const stackStyle = html.match(/class="cookaloor-held-stack" style="([^"]+)"/)![1];
    assert.ok(Math.abs(Number(stackStyle.match(/left:([-\d.]+)px/)![1]) - left) < 0.00001);
    assert.ok(stackStyle.includes(`z-index:${depth}`));
    assert.ok(html.includes(`rotate(${angle}deg)`));
    assert.ok(!render(direction, { tool: "plate" }).includes("rotate("));
    tops.set(direction, Number(stackStyle.match(/top:calc\(([-\d.]+)px/)![1]));
  }
  assert.ok(tops.get("up")! < tops.get("up-right")!);
  assert.ok(tops.get("up-right")! < tops.get("right")!);
  assert.ok(tops.get("right")! < tops.get("down-right")!);
  assert.ok(tops.get("down-right")! < tops.get("down")!);
});

test("held-item dimensions and ingredient spacing scale with the enlarged avatar", () => {
  const html = render("right", { tool: "pan", ingredients: ["tomato", "tomato"] }, 105);
  assert.match(html, /width:81px;height:81px/);
  assert.match(html, /top:-9px;width:60px;height:63px/);
});

test("held processing progress uses the server action durations and clamps its displayed range", () => {
  for (const [action, label, duration] of [["chop", "Chopping", 6], ["clean", "Cleaning", 4], ["cook", "Cooking", 11]] as const) {
    const html = render("up", { tool: "pan", progressType: action, progress: duration / 2, progressMax: duration });
    assert.ok(html.includes(`aria-label="${label} progress"`));
    assert.ok(html.includes(`aria-valuemax="${duration}"`));
    assert.match(html, /<span style="width:50%"/);
    assert.ok(render("down", { progressType: action, progress: duration + 1, progressMax: duration }).includes(`aria-valuenow="${duration}"`));
  }
  assert.ok(render("down", { progressType: "clean", progress: -1, progressMax: 4 }).includes('aria-valuenow="0"'));
  assert.ok(render("down", { progressType: "cook", progress: 7, progressMax: 14 }).includes('width:50%'));
  assert.ok(!render("down").includes('role="progressbar"'));
  assert.equal((render("down").match(/<img\b/g) ?? []).length, 0);
});

test("processing bars sit close above held and ground stacks at different scales", () => {
  for (const scale of [0.5, 1, 2]) {
    const ingredients = ["tomato", "tomato", "tomato"];
    const item = { id: "stack", x: 0, y: 0, ingredients, tool: "pan", progress: 1, progressType: "cook", progressMax: 11, processingActive: true };
    const ground = renderToStaticMarkup(createElement(GroundStack, { item, cell: 64 * scale, blocking: true }));
    const groundTop = Number(ground.match(/class="cookaloor-ground-stack" style="[^"]*top:([-\d.]+)px/)![1]);
    const groundBarTop = Number(ground.match(/class="cookaloor-processing-progress [^"]*"[^>]+style="[^"]*top:([-\d.]+)px/)![1]);
    assert.ok(Math.abs((groundBarTop - groundTop) - (-7.5 - 12) * scale) < 0.0001);

    const held = render("down", { ingredients, tool: "pan", progressType: "cook", progress: 1, progressMax: 11 }, 70 * scale);
    const heldTop = Number(held.match(/class="cookaloor-held-stack" style="[^"]*top:calc\(([-\d.]+)px/)![1]);
    const heldBarTop = Number(held.match(/class="cookaloor-processing-progress [^"]*"[^>]+style="[^"]*top:calc\(([-\d.]+)px/)![1]);
    assert.ok(Math.abs((heldBarTop - heldTop) - (-7.5 - 12) * scale) < 0.0001);
  }
});

test("processing animations follow server activity, while paused progress uses the server duration", () => {
  const item = { id: "chop", x: 1, y: 1, ingredients: ["tomato"], tool: null, progress: 2, progressType: "chop", progressMax: 10, processingActive: false };
  const active = renderToStaticMarkup(createElement(ProcessingEffect, { item: { ...item, processingPlayerId: "u1", processingActive: true } }));
  const frames = active.match(/<img\b[^>]+>/g) ?? [];
  assert.equal(frames.length, 8);
  for (let frame = 0; frame < 8; frame++) assert.ok(frames[frame].includes(`/effects/chop/${frame}.png`));
  assert.ok(active.includes('aria-valuemax="10"'));
  assert.ok(active.includes('width:20%'));
  const paused = renderToStaticMarkup(createElement(ProcessingEffect, { item }));
  assert.ok(!paused.includes("<img"));
  assert.ok(paused.includes('aria-valuenow="2"'));
  assert.equal(renderToStaticMarkup(createElement(ProcessingEffect, { item: { ...item, progressType: "", progress: 0 } })), "");
  for (const [action, count] of [["cook", 3], ["clean", 8]] as const) {
    const html = renderToStaticMarkup(createElement(ProcessingEffect, { item: { ...item, progressType: action, processingActive: true } }));
    const effectFrames = html.match(/<img\b[^>]+>/g) ?? [];
    assert.equal(effectFrames.length, count);
    for (let frame = 0; frame < count; frame++) assert.ok(effectFrames[frame].includes(`/effects/${action}/${frame}.png`));
  }
});

test("ground stacks show the tool and every ingredient, with separate floor and counter placement", () => {
  const item = { id: "stack", x: 1, y: 1, ingredients: ["bun", "sausage_cooked", "bun"], tool: "plate", progress: 0, progressType: "", progressMax: 0, processingActive: false };
  const counter = renderToStaticMarkup(createElement(GroundStack, { item, cell: 64, blocking: true }));
  const floor = renderToStaticMarkup(createElement(GroundStack, { item, cell: 64, blocking: false }));
  const images = counter.match(/<img\b[^>]+>/g) ?? [];
  assert.equal(images.length, 4);
  assert.ok(images[0].includes("tools/plate.png"));
  for (const [index, ingredient] of item.ingredients.entries()) {
    assert.ok(images[index + 1].includes(`ingredients/${ingredient}.png`));
    assert.ok(images[index + 1].includes(`z-index:${index + 1}`));
  }
  const top = (html: string) => Number(html.match(/class="cookaloor-ground-stack" style="[^"]*top:([-\d.]+)px/)![1]);
  assert.equal(top(floor) - top(counter), 21);
  const scaled = renderToStaticMarkup(createElement(GroundStack, { item, cell: 32, blocking: true }));
  assert.ok(scaled.includes("width:27px;height:27px"));
  assert.ok(scaled.includes("top:-6px;width:20px;height:21px"));
});

test("plate dispensers draw one dirty plate per available charge at the original size, height and stack spacing", () => {
  for (const cell of [32, 64, 128]) {
    const scale = cell / 64;
    for (const charges of [0, 1, 3]) {
      const html = renderToStaticMarkup(createElement(DispenserStack, { charges, cell }));
      const images = html.match(/<img\b[^>]+>/g) ?? [];
      assert.equal(images.length, charges);
      assert.ok(html.includes(`aria-label="${charges} dirty ${charges === 1 ? "plate" : "plates"} available"`));
      assert.ok(!html.includes(`>${charges}</`), "stock must not be shown as a numeric badge");
      const containerStyle = html.match(/class="cookaloor-dispenser-stack"[^>]+style="([^"]+)"/)![1];
      assert.equal(Number(containerStyle.match(/left:([-\d.]+)px/)![1]), (cell - 54 * scale) / 2);
      assert.ok(Math.abs(Number(containerStyle.match(/top:([-\d.]+)px/)![1]) - (cell / 3 - 18 * scale)) < 0.00001);
      for (const [index, image] of images.entries()) {
        assert.ok(image.includes('src="/cookaloor/tools/dirty_plate.png"'));
        assert.equal(Number(image.match(/top:([-\d.]+)/)![1]), index === 0 ? 0 : -index * 6 * scale);
        assert.ok(image.includes(`width:${54 * scale}px;height:${54 * scale}px`));
      }
    }
  }
});
test("cooperative high scores display the score and its team, or the empty state", () => withWindow(() => {
  const score = renderToStaticMarkup(createElement(CooperativeHighScore, {
    score: { kitchenId: "map-1", score: 1234, players: [{ id: "u1", username: "Ada" }, { id: "u2", username: "Bea" }] }
  }));
  assert.ok(score.includes('data-text="1,234"'));
  assert.ok(score.indexOf("Ada") > 0 && score.indexOf("Ada") < score.indexOf("Bea"));
  assert.ok(renderToStaticMarkup(createElement(CooperativeHighScore, { score: null })).includes("Be the first to set one"));
}));

const statusSnapshot = {
  mode: "cooperative" as const, elapsed: 222, lives: { 1: 2, 2: 3 }, scores: { 1: 415, 2: 0 }, completed: { 1: 5, 2: 0 },
  failed: { 1: 1, 2: 0 }, expired: { 1: 1, 2: 0 }, difficulty: 1, impastaRemainingSeconds: 90, recipes: [], trayMeals: [], players: [], yourRole: null
};

test("the mobile bar starts collapsed and shows time, score and lives per mode", () => {
  const coop = renderToStaticMarkup(createElement(MobileStatus, { snapshot: statusSnapshot }));
  assert.ok(coop.includes('aria-expanded="false"') && coop.includes(">3:42</time>") && coop.includes('aria-label="Score 415"'));
  assert.ok(!coop.includes("Dishes served"));
  const versus = renderToStaticMarkup(createElement(MobileStatus, { snapshot: { ...statusSnapshot, mode: "versus" } }));
  assert.ok(versus.includes('aria-label="Red 2 lives"') && versus.includes('aria-label="Blue 3 lives"') && !versus.includes("Score"));
  const impasta = renderToStaticMarkup(createElement(MobileStatus, { snapshot: { ...statusSnapshot, mode: "impasta" } }));
  assert.ok(impasta.includes(">1:30</time>") && !impasta.includes("lives"));
});

test("holding a tile walks there and stops, despite steps and delayed snapshots", () => {
  for (const delay of [0, 1, 3, 6]) {
    for (let start = 0; start < 4; start += 0.13) {
      const history = [start];
      let direction: string | null = "right";
      for (let tick = 0; tick < 200 && direction; tick++) {
        history.push(history[history.length - 1] + 0.1406);
        // Snapshots arrive about every three simulation ticks.
        if (tick % 3 === 0) direction = walkDirection(6 - history[Math.max(0, history.length - 1 - delay)], 0.1);
      }
      assert.equal(direction, null, "the chef must not walk past the tile forever");
      assert.ok(Math.abs(history[history.length - 1] - 6) < 1.2);
    }
  }
  assert.equal(walkDirection(0.1, 1), "down");
});

test("orders stand out from 30 and 10 seconds before they expire", () => {
  assert.deepEqual([31, 30, 11, 10, 1].map(recipeUrgency), ["", " urgent", " urgent", " critical", " critical"]);
});

test("snapshots keep the fields the server left out, but never show incomplete data", () => {
  const previous = { grid: [["floor1"]], timer: 1 };
  assert.deepEqual(keepUnchangedFields(previous, { timer: 2, unchanged: ["grid"] } as never), { grid: [["floor1"]], timer: 2 });
  assert.equal(keepUnchangedFields(null, { timer: 2, unchanged: ["grid"] } as never), null);
  const full = { grid: [], timer: 3 };
  assert.equal(keepUnchangedFields(previous, full as never), full);
});
