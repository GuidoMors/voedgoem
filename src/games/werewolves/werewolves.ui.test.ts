import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { WerewolvesLobby } from "./Lobby";
import type { WerewolvesSnapshot } from "./types";

test("GM mobile controls start collapsed and retain the current choices", () => {
  const previousWindow = globalThis.window;
  Object.assign(globalThis, { window: { devicePixelRatio: 1 } });
  try {
    const step = {
      id: "nominations", phase: "before-first-night", day: 0,
      kind: "mayor-nominations", prompt: "Ask who wants to run for mayor",
      actorMode: "living", submissions: { player: { candidate: false, userId: "player" } }
    };
    const snapshot: WerewolvesSnapshot = {
      type: "snapshot", game: "werewolves", name: "Test", host: { id: "gm", name: "GM" },
      maxPlayers: 20, spectators: [], bots: [], phase: "playing", isGM: true,
      day: 0, firstNight: true,
      townName: "Village", seats: [{
        id: "player", username: "Bot", order: 0, alive: true,
        connected: true, mayor: false, silenced: false, absent: false,
        publiclyRevealed: false
      }],
      settings: { rolePool: [], wolfCount: 0, skipLynch: false, hideRolesOnDeath: false, moonCards: false, moonPool: [] },
      viewer: null, roleCatalog: [], rolePool: [], wolfCount: 0,
      villageCapacity: 1, villageCount: 1,
      gm: { id: "gm", username: "GM", connected: true }, mayorId: null,
      mayorCandidates: [], lovers: null, wolfchildTarget: null,
      publicStep: { phase: step.phase, day: 0, kind: step.kind, prompt: step.prompt },
      privatePrompt: null,
      currentStep: step, stepsRemaining: [step], upcomingSteps: [
        { phase: "night", steps: ["Close your eyes"] }
      ],
      stepHistory: [], sparedPlayerIds: [], canAct: false, action: null, privateResults: {},
      publicActions: { bearGrowl: null, bigBadRevealed: false, moonCard: null, moonCardName: null },
      moonCatalog: [], moonOffers: [], moonDeckRemaining: 0,
      events: [], deaths: [], buried: false, result: null,
      options: { join: false, leave: false, configure: false, setGM: false, start: false,
        selectAction: false, gmAction: true, confirmStep: true },
      rules: { general: [], roles: [], moonCards: [] }
    };
    const html = renderToStaticMarkup(createElement(WerewolvesLobby, {
      snapshot, userId: "gm", isHost: false, isAdmin: false, send: () => {}
    }));
    assert.match(html, /aria-expanded="false" aria-controls="werewolves-upcoming-content"/);
    assert.match(html, /class="werewolves-upcoming-content"/);
    assert.match(html, /<details class="werewolves-step-list" open="">/);
    assert.match(html, /Players’ current choices/);
    assert.match(html, /<strong>Bot<\/strong>.*aria-label="Run for mayor\?".*>Yes<\/button>.*>No<\/button>/);
    assert.match(html, /aria-pressed="false"[^>]*>Yes<\/button>.*aria-pressed="true"[^>]*>No<\/button>/);
    assert.match(html, /--seat-mobile-x:[^;]+%;--seat-mobile-y:[^"]+%/);
  } finally {
    if (previousWindow === undefined) delete (globalThis as { window?: unknown }).window;
    else globalThis.window = previousWindow;
  }
});
