import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const componentUrls = ["Lobby", "Match", "Results", "EndGame", "shared"].map(name => new URL(`./${name}.tsx`, import.meta.url));
const cssUrl = new URL("./styles.css", import.meta.url);

test("Wordle lobby wires theme, guess, feedback, waiting, and results states", async () => {
  const source = (await Promise.all(componentUrls.map(url => readFile(url, "utf8")))).join("\n");

  assert.ok(source.includes('localStorage.getItem("wordle-pvp-theme")'), "theme preference must be persisted");
  assert.ok(source.includes('matchMedia("(prefers-color-scheme: dark)")'), "system theme preference must be used");
  assert.ok(source.includes("useRef<HTMLInputElement>(null)"), "guess input must have a React ref");
  assert.ok(source.includes("inputRef.current?.focus("), "guess input must focus when a new puzzle becomes available");
  assert.ok(source.includes('setGuess(""); }, [current?.puzzleId'), "the guess must be empty when a new puzzle becomes available");
  assert.ok(source.includes('aria-label="Enter a five-letter guess"'), "guess input must be accessible");
  assert.ok(source.includes('send({ type: "guess", word: guess })'), "Guess submissions must use the server protocol");
  assert.ok(source.includes("Word solved!"), "solved feedback must be visible");
  assert.ok(source.includes("Moving to the next Wordle spot..."), "movement feedback must be visible");
  assert.ok(source.includes("wp-wait-dots"), "waiting state must have an animated indicator");
  assert.ok(source.includes("snapshot.current?.waitingMs"), "a waiting player must see the time until the next Wordle");
  assert.ok(source.includes("wp-puzzle-waiting"), "occupied spots must show waiting players");
  assert.ok(source.includes("player.stats.solved"), "results must show each player's solved Wordles");
  assert.ok(source.includes('puzzle.solved ? "wp-half-solved"'), "a solved Wordle must stand out in the strip");
  assert.ok(source.includes("wp-entry"), "the typed guess must appear in the bottom row of the board");
  assert.ok(source.includes("Wordling is over"), "match-over state must be visible");
  assert.ok(source.includes('snapshot.phase === "results" ? <Results'), "results must replace the match screen");
  assert.ok(source.includes('send({ type: "close_results" })'), "host must be able to return to lobby");
  assert.ok(source.includes("keyPriority[state]"), "keyboard feedback must merge absent, present, and correct states");
  assert.ok(source.includes("previous && keyPriority[state] <= keyPriority[previous]"), "stronger keyboard feedback must not be downgraded");
  assert.ok(source.includes('send({ type: "set_language", language: event.target.value })'), "the host must be able to choose the language in the lobby");
  assert.ok(!source.includes(".toUpperCase()}"), "capitals() must be used, because toUpperCase() makes two letters of ß");
  assert.ok(source.includes('send({ type: "scramble_teams" })'), "the host must be able to scramble the teams in the lobby");
  assert.ok(!source.includes("set_single_team"), "one-team mode is automatic, not a host option");
  assert.ok(source.includes("`Start with ${TEAM_NAMES[filled[0]]} only`"), "the host must see when the game will be one-team");
  assert.ok(source.includes("shownTeams(snapshot)") && source.includes("snapshot.singleTeamId"), "a one-team game must show only the playing team");
});

test("Wordle styles cover day/night, chat, mobile, and reduced motion", async () => {
  const css = await readFile(cssUrl, "utf8");

  assert.ok(css.includes('.wp-night'), "night mode styles must exist");
  assert.ok(css.includes('&[data-wordle-theme="day"]'), "day body theme must exist");
  assert.ok(css.includes('&[data-wordle-theme="night"]'), "night body theme must exist");
  assert.ok(css.includes('body[data-game="wordle-pvp"]'), "game theme scope must exist");
  assert.ok(css.includes('.modal.chat-modal[data-game="wordle-pvp"]'), "chat modal must use the game theme");
  assert.ok(css.includes('@media (max-width: 760px)'), "mobile layout must exist");
  assert.ok(css.includes('.wp-tables { grid-template-columns: minmax(0, 1fr);'), "mobile results must use a one-column layout");
  assert.ok(css.includes('@media (prefers-reduced-motion: reduce)'), "reduced motion must be supported");
  assert.ok(css.includes('.wp-key-absent'), "absent keyboard keys must use a dark-grey state");
  assert.ok(!css.includes("gradient"), "Wordle should remain flat and uncluttered");
  const shadowDeclarations = css.split("\n").filter(line => line.includes("box-shadow:")
    && !line.includes("box-shadow: none")
    && !line.includes("box-shadow: 0 0 0 2px"));
  assert.deepEqual(shadowDeclarations, [], "Wordle should not use prominent shadows");
});

test("the strip shows every guess and runs from top to bottom on phones", async () => {
  const shared = await readFile(new URL("./shared.tsx", import.meta.url), "utf8");
  const css = await readFile(cssUrl, "utf8");

  assert.ok(!shared.includes("history.slice("), "no guess may be left out of the strip");
  assert.ok(shared.includes('"--wp-count"') && css.includes("var(--wp-count)"), "guesses must shrink to fit on desktop");
  assert.ok(shared.includes('"--wp-stack"') && css.includes("repeat(var(--wp-stack), auto)"), "guesses must stack in columns on phones");
  assert.ok(css.includes("overflow: hidden auto"), "the board must scroll instead of shrinking its letters");
  assert.ok(css.includes(".wp-lane { display: flex; height: var(--wp-row); }"), "each Wordle must be a row on phones");
});
