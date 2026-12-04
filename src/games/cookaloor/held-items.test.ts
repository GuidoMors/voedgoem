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
import type { CookaloorDirection, CookaloorPlayer } from "./types";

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
  const snapshot = { mode: "cooperative" as const, elapsed: 125, lives: { 1: 2, 2: 3 }, scores: { 1: 175, 2: 0 } };
  const html = renderToStaticMarkup(createElement(GameStatus, { snapshot }));
  assert.ok(html.includes('dateTime="PT125S">2:05</time>'));
  assert.ok(html.includes("<span>Score</span><strong>175</strong>"));
  assert.equal((html.match(/src="\/cookaloor\/effects\/lives\.png"/g) ?? []).length, 2);
  assert.equal((html.match(/src="\/cookaloor\/effects\/unlives\.png"/g) ?? []).length, 1);
  assert.ok(html.includes('aria-label="Lives: 2 of 3 lives remaining"'));
  const empty = renderToStaticMarkup(createElement(GameStatus, { snapshot: { ...snapshot, lives: { 1: 0, 2: 3 } } }));
  assert.equal((empty.match(/src="\/cookaloor\/effects\/unlives\.png"/g) ?? []).length, 3);
  assert.ok(!empty.includes("/effects/lives.png"));
});

test("versus sidebar status presents both teams' hearts without introducing versus scoring", () => {
  const html = renderToStaticMarkup(createElement(GameStatus, {
    snapshot: { mode: "versus", elapsed: 60, lives: { 1: 3, 2: 1 }, scores: { 1: 0, 2: 0 } }
  }));
  assert.ok(html.includes('aria-label="Red: 3 of 3 lives remaining"'));
  assert.ok(html.includes('aria-label="Blue: 1 of 3 lives remaining"'));
  assert.equal((html.match(/src="\/cookaloor\/effects\/lives\.png"/g) ?? []).length, 4);
  assert.equal((html.match(/src="\/cookaloor\/effects\/unlives\.png"/g) ?? []).length, 2);
  assert.ok(!html.includes("<span>Score</span>"));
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
