import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ExplorationBoard } from "./Exploration";
import type { KinVictory, KinWorld } from "./types";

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

