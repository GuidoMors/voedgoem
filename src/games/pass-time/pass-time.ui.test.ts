import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { newRule } from "./ClockEditor";
import { Dial } from "./Dial";
import { ruleText } from "./rules";
import type { PassTimeClock } from "./types";

const clock: PassTimeClock = { id: "test", name: "Test", level: 1, rules: Array.from({ length: 6 }, () => []) };
const count = (html: string, text: string) => html.split(text).length - 1;

test("a total rule never offers more than 24", () => {
  assert.equal(ruleText({ id: "a", type: "sum-near", value: 24 }), "The cards here total 23 or 24.");
  assert.equal(ruleText({ id: "a", type: "sum-near", value: 9 }), "The cards here total 8, 9 or 10.");
  assert.equal(ruleText({ id: "a", type: "sum-near", value: 1 }), "The cards here total 1 or 2.");
});

test("a forbidden number names only cards that exist", () => {
  const text = (value: number) => ruleText({ id: "a", type: "no-number", value });
  assert.equal(text(7), "No card of 6, 7 or 8 here.");
  assert.equal(text(12), "No card of 11 or 12 here.");
  assert.equal(text(13), "No card of 12 here.");
  for (let value = 14; value <= 24; value++) assert.equal(text(value), "Any card may go here, because cards only go up to 12.");
});

test("the editor makes a lowest rule without touching the number", () => {
  const make = (type: "extreme-card" | "no-number") => newRule(type, 7, 1, 1, "white", "lowest", "clockwise", [1]);
  assert.deepEqual({ ...make("extreme-card"), id: "" }, { id: "", type: "extreme-card", color: "white", extreme: "lowest" });
  assert.deepEqual({ ...make("no-number"), id: "" }, { id: "", type: "no-number", value: 7 });
});

test("the dial greys out the segments that do not take the selected card", () => {
  const html = renderToStaticMarkup(createElement(Dial, { clock, hand: 0, onSegment: () => undefined, openSegments: [1, 4] }));
  assert.equal(count(html, "pt-wedge is-open"), 2);
  assert.equal(count(html, "pt-wedge is-closed"), 4);
  const idle = renderToStaticMarkup(createElement(Dial, { clock, hand: 0 }));
  assert.equal(count(idle, "is-open") + count(idle, "is-closed"), 0);
});

test("the reveal shows only the opened segments and the cards that were already known", () => {
  const card = (id: string, value: number) => ({ id, value, color: "black" as const, faceUp: true });
  const board = [[card("a", 3)], [card("b", 4)], [card("c", 5)], [], [], []];
  const html = renderToStaticMarkup(createElement(Dial, { clock, hand: 0, board, badSegments: [0, 2], reveal: { segments: [0], known: new Set(["b"]) } }));
  assert.equal(count(html, "black 3"), 1);
  assert.equal(count(html, "black 4"), 1);
  assert.equal(count(html, "Hidden black card"), 1);
  assert.equal(count(html, "pt-turning"), 1);
  assert.equal(count(html, "is-bad"), 1);
  assert.equal(count(html, "pt-bad-number"), 1);
});

test("the dial numbers the red segments only when there are several", () => {
  const draw = (badSegments: number[]) => renderToStaticMarkup(createElement(Dial, { clock, hand: 0, badSegments }));
  assert.equal(count(draw([2]), "is-bad"), 1);
  assert.equal(count(draw([2]), "pt-bad-number"), 0);
  assert.equal(count(draw([2, 5]), "is-bad"), 2);
  assert.equal(count(draw([2, 5]), "pt-bad-number"), 2);
});
