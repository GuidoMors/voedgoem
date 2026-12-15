import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FavoredQuestionPrompt } from "./FavoredQuestionPrompt";
import type { FavoredQuestion } from "../games/types";

const question: FavoredQuestion = {
  category: "famous_building", preSentence: "", question: "Name a famous building",
  answer: "", answered: false
};

function render(value: FavoredQuestion | null) {
  return renderToStaticMarkup(createElement(FavoredQuestionPrompt, {
    question: value, send: () => {}, className: "question", description: "Answering is optional."
  }));
}

test("The optional word question has a submit button but no skip button", () => {
  const html = render(question);
  assert.match(html, /Do you want to add a word to a category\?/);
  assert.match(html, /Name a famous building/);
  assert.match(html, />Submit<\/button>/);
  assert.match(html, /Answering is optional/);
  assert.doesNotMatch(html, /Skip question|Your word question/);
});

test("The answer label and description can be hidden", () => {
  const html = renderToStaticMarkup(createElement(FavoredQuestionPrompt, {
    question, send: () => {}, className: "question", answerLabel: ""
  }));
  assert.doesNotMatch(html, /<label>Your answer/);
  assert.match(html, /aria-label="Your answer"/);
  assert.doesNotMatch(html, /class="muted small"/);
  assert.match(render(question), /<label>Your answer<input(?![^>]*aria-label)/);
});

test("Saved answers and previously skipped questions remain usable", () => {
  const saved = render({ ...question, answer: "Pyramids", answered: true });
  assert.match(saved, /value="Pyramids"/);
  assert.match(saved, /Your answer is saved and can be changed/);
  const skipped = render({ ...question, answered: true });
  assert.match(skipped, /Answering is optional/);
  assert.doesNotMatch(skipped, /You skipped this question|Skip question/);
});
