import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import test from "node:test";

test("game styles are loaded globally and keep each game's themes together", async () => {
  const gamesDir = new URL("./games/", import.meta.url);
  const games = (await readdir(gamesDir, { withFileTypes: true }))
    .filter(entry => entry.isDirectory())
    .map(entry => entry.name);
  const main = await readFile(new URL("./main.tsx", import.meta.url), "utf8");
  const shared = await readFile(new URL("./styles.css", import.meta.url), "utf8");
  const sharedImport = main.indexOf('import "./styles.css";');
  assert.notEqual(sharedImport, -1, "shared stylesheet must be imported");
  const statsPage = await readFile(new URL("./pages/StatsPage.tsx", import.meta.url), "utf8");
  assert.ok(statsPage.includes('className="stats-game-picker"'), "statistics game chooser must be a dropdown");
  assert.ok(statsPage.includes("<select"), "statistics game chooser must use a select element");
  assert.ok(!statsPage.includes('className={`stats-tab'), "statistics must not render per-game tab buttons");
  const avatar = await readFile(new URL("./avatar/Avatar.tsx", import.meta.url), "utf8");
  assert.ok(avatar.includes("isYou"), "Person must support the lobby You border");
  assert.ok(avatar.includes("disconnected"), "Person must support disconnected name styling");
  assert.ok(shared.includes("lobby-person-you"), "shared CSS must style the lobby You border");
  assert.ok(shared.includes("lobby-person-disconnected"), "shared CSS must style disconnected names");
  const lobbyPage = await readFile(new URL("./pages/LobbyPage.tsx", import.meta.url), "utf8");
  assert.ok(lobbyPage.includes('useState(false)'), "test bot panel must start collapsed");
  assert.ok(lobbyPage.includes('aria-expanded={botPanelOpen}'), "test bot panel toggle must expose its state");

  for (const game of games) {
    const css = await readFile(new URL(`./games/${game}/styles.css`, import.meta.url), "utf8");
    const cssImport = `import "./games/${game}/styles.css";`;
    assert.ok(main.indexOf(cssImport) > sharedImport, `${game} styles must follow shared styles`);
    assert.equal(main.split(cssImport).length - 1, 1, `${game} styles must be imported once`);
    assert.ok(css.includes(`.hub-lobby[data-game="${game}"]`), `${game} hub theme is missing`);
    assert.ok(css.includes(`[data-tab-game="${game}"]`), `${game} statistics tab theme is missing`);
    assert.ok(css.includes(`topbar nav a[href="#/chat"]`), `${game} top Chat tab theme is missing`);
    assert.ok(css.includes(`.modal.chat-modal[data-game="${game}"]`), `${game} chat modal theme is missing`);
    const brandFontOverride = [...css.matchAll(/(?:\.topbar\s+)?\.brand\s*\{[^}]*font-family:/g)];
    assert.equal(brandFontOverride.length, 0, `${game} must not override the voedgoem brand font`);
    const wrapperCount = css.match(new RegExp(`body\\[data-game=["']${game}["']\\]`, "g"))?.length ?? 0;
    assert.equal(wrapperCount, 1, `${game} stylesheet must have exactly one body[data-game] wrapper`);
    for (const match of css.matchAll(/\[data-(?:tab-)?game=["']([^"']+)["']\]/g)) {
      assert.equal(match[1], game, `${game} stylesheet contains another game's theme`);
    }
    assert.ok(!shared.includes(`[data-game="${game}"]`), `${game} theme remains in shared CSS`);
    assert.ok(!shared.includes(`[data-tab-game="${game}"]`), `${game} statistics tab remains in shared CSS`);
  }
});

test("Werewolves player prompts render first and remain visually prominent", async () => {
  const lobby = await readFile(new URL("./games/werewolves/Lobby.tsx", import.meta.url), "utf8");
  const css = await readFile(new URL("./games/werewolves/styles.css", import.meta.url), "utf8");
  const promptIndex = lobby.indexOf("<PlayerActions {...{ snapshot, userId, send }} />");
  const headerIndex = lobby.indexOf('<div className="werewolves-game-header">');
  assert.ok(promptIndex >= 0, "Werewolves prompt must render");
  assert.ok(headerIndex > promptIndex, "Werewolves prompt must render above the game header");
  assert.ok(css.includes("position: sticky"), "Werewolves prompt must remain near the top while scrolling");
  assert.ok(css.includes("box-shadow:"), "Werewolves prompt container must have a glow");
});

test("Werewolves mobile history uses readable choice cards and stacked navigation", async () => {
  const lobby = await readFile(new URL("./games/werewolves/Lobby.tsx", import.meta.url), "utf8");
  const css = await readFile(new URL("./games/werewolves/styles.css", import.meta.url), "utf8");
  assert.ok(lobby.includes("werewolves-history-panel"), "history panel needs a dedicated readable wrapper");
  assert.ok(lobby.includes("werewolves-history-choice"), "history choices need structured rows");
  assert.ok(css.includes("grid-template-columns: 1fr"), "mobile history should stack content");
  assert.ok(css.includes("min-height: 44px"), "mobile history navigation needs touch targets");
});

test("Big Bad Wolf action defaults to Pass", async () => {
  const lobby = await readFile(new URL("./games/werewolves/Lobby.tsx", import.meta.url), "utf8");
  assert.ok(lobby.includes('!action && kind === "big-bad-wolf"'), "Big Bad Wolf draft must default to Pass");
});

test("Werewolves lynch result renders a GM outcome forecast", async () => {
  const lobby = await readFile(new URL("./games/werewolves/Lobby.tsx", import.meta.url), "utf8");
  assert.ok(lobby.includes("werewolves-lynch-outcome"), "lynch result must render a dedicated outcome panel");
  assert.ok(lobby.includes("Following steps"), "lynch outcome must list following steps");
  assert.ok(lobby.includes("lynchOutcome"), "frontend must consume the server lynch outcome");
});
