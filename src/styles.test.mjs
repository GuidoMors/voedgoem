import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import test from "node:test";

test("leave game preserves the player seat and the hub offers rejoin", async () => {
  const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  const profile = await readFile(new URL("./pages/ProfilePage.tsx", import.meta.url), "utf8");
  const lobbyConnection = await readFile(new URL("./useLobbyConnection.ts", import.meta.url), "utf8");
  assert.ok(app.includes("cookaloorPlaying"), "Cookaloor topbar should only activate during playing");
  assert.ok(app.includes("game === \"cookaloor\" && playing"), "Cookaloor topbar activation must use playing state");
  assert.ok(profile.includes("voedgoem-avatar-updated"), "Profile save must announce the updated avatar");
  assert.ok(lobbyConnection.includes('type: "avatar:update"'), "Lobby connection must send avatar updates");
  const cookaloorCss = await readFile(new URL("./games/cookaloor/styles.css", import.meta.url), "utf8");
  const hub = await readFile(new URL("./pages/HubPage.tsx", import.meta.url), "utf8");
  const shared = await readFile(new URL("./styles.css", import.meta.url), "utf8");
  assert.ok(app.includes("End game"), "Cookaloor admins and hosts should see an end-game control");
  assert.ok(app.includes("cookaloor-topbar"), "Cookaloor should have a dedicated collapsible topbar");
  assert.ok(!cookaloorCss.includes(".topbar .brand"), "Cookaloor must inherit the shared voedgoem brand font and size");
  assert.ok(cookaloorCss.includes(".person-name"), "Cookaloor lobby player names should use a lobby-specific brown text rule");
  assert.ok(!cookaloorCss.includes("& .topbar .profile-link"), "Cookaloor topbar player text should remain unchanged");
  assert.ok(cookaloorCss.includes("& .host-actions label"), "Cookaloor host mode and kitchen labels must be brown");
  assert.ok(cookaloorCss.includes("& .host-actions option"), "Cookaloor host mode and kitchen options must be brown");
  assert.ok(cookaloorCss.includes("background: #fff7df"), "Cookaloor host picker options must use the beige panel");
  assert.ok(cookaloorCss.includes("& .profile-parts"), "Cookaloor profile editor text must use the brown palette");
  assert.ok(cookaloorCss.includes("color: #402919"), "Cookaloor host picker options must use brown text");
  assert.ok(hub.includes('lobby.memberIds.includes(user.id) ? "Rejoin" : "Join"'), "Existing members must see Rejoin");
  assert.ok(hub.includes('<span className="row">'), "Join and administrative actions must share one mobile action row");
  assert.ok(shared.includes("grid-template-columns: 1fr"), "Mobile hub games must use one column");
  assert.ok(shared.includes("gap: 12px"), "Mobile hub games must have a small gap");
  assert.ok(shared.includes("flex-wrap: nowrap"), "Mobile hub actions must stay on one row");
  assert.ok(shared.includes("gap: 16px"), "Mobile hub games must have a visible gap");
  assert.ok(shared.includes("max-width: 100%"), "Mobile hub game bars must not overflow the container");
  assert.ok(shared.includes("text-overflow: ellipsis"), "Mobile hub bar text must be clipped safely");
  assert.ok(shared.includes("flex-direction: column"), "Mobile game bars and actions must form one bounded card");
  assert.ok(shared.includes("z-index: 20"), "Host controls must sit above lobby cards");
  assert.ok(app.includes('href="#/"') && app.includes("Leave game"), "Leave game must return to the hub");
  assert.ok(!app.includes("Leave game</a>") || app.includes('<a className="button" href="#/">Leave game</a>'), "Leave game must be a navigation-only link");
  assert.ok(hub.includes("? \"Rejoin\" : \"Join\""), "Existing lobby members must see Rejoin");
  assert.ok(!hub.includes("? \"Reopen\" : \"Join\""), "The obsolete Reopen label must be removed");
  assert.ok(shared.includes("min-height: 64px"), "Every hub lobby bar needs the same height");
  assert.ok(shared.includes("width: 96px"), "Every hub lobby action needs the same width");
  assert.ok(shared.includes("height: 44px"), "Every hub lobby action needs the same height");
});

test("admin sections use an accessible dropdown instead of tab buttons", async () => {
  const admin = await readFile(new URL("./pages/AdminPage.tsx", import.meta.url), "utf8");
  const shared = await readFile(new URL("./styles.css", import.meta.url), "utf8");
  assert.ok(admin.includes('className="admin-tab-picker"'), "Admin sections need a dedicated dropdown label");
  assert.ok(admin.includes('<select'), "Admin sections must use a select element");
  assert.ok(admin.includes('aria-controls={`admin-panel-${activeTab}`}'), "The dropdown must identify the active panel");
  assert.ok(!admin.includes('role="tablist"'), "Admin sections must not render tab buttons");
  assert.ok(shared.includes(".admin-tab-picker select"), "The admin dropdown needs shared styling");
});

test("admin modal follows the current lobby rather than a statistics selection", async () => {
  const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  assert.match(app, /<Modal title="Admin"[^>]*themeGame=\{inGame \? lobbyGame : null\}/);
  const wordle = await readFile(new URL("./games/wordle-pvp/styles.css", import.meta.url), "utf8");
  assert.ok(wordle.includes("--admin-surface: var(--wp-app-bg)"), "Wordle Admin must follow the day/night palette");
  assert.ok(wordle.includes("--admin-scheme: var(--wp-admin-scheme)"), "Wordle controls must follow the day/night color scheme");
});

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
  assert.ok(shared.includes(".row:has(.lobby-person-you)"), "The your-player border must surround the row");
  assert.ok(shared.includes(".row:has(.lobby-person-disconnected)"), "The disconnected-player border must surround the row");
  assert.ok(!shared.includes("background: rgba(var(--neon-rgb), .08)"), "Player row borders must not tint the background");
  assert.ok(shared.includes("color-mix(in srgb, var(--neon) 72%, #000)"), "Your-player borders must use a darker version of the game player accent");
  const lobbyPage = await readFile(new URL("./pages/LobbyPage.tsx", import.meta.url), "utf8");
  assert.ok(lobbyPage.includes('useState(false)'), "test bot panel must start collapsed");
  assert.ok(lobbyPage.includes('aria-expanded={botPanelOpen}'), "test bot panel toggle must expose its state");

  for (const game of games) {
    const css = await readFile(new URL(`./games/${game}/styles.css`, import.meta.url), "utf8");
    assert.ok(css.includes("--neon:"), `${game} must set its resolved accent so lobby player borders do not inherit arcade green`);
    const cssImport = `import "./games/${game}/styles.css";`;
    assert.ok(main.indexOf(cssImport) > sharedImport, `${game} styles must follow shared styles`);
    assert.equal(main.split(cssImport).length - 1, 1, `${game} styles must be imported once`);
    assert.ok(css.includes(`.hub-lobby[data-game="${game}"]`), `${game} hub theme is missing`);
    assert.ok(css.includes(`.modal.admin-modal[data-game="${game}"]`), `${game} Admin theme is missing`);
    assert.ok(css.includes(`[data-tab-game="${game}"]`), `${game} statistics tab theme is missing`);
    assert.ok(!css.includes(`a[href="#/chat"]`), `${game} Chat must share the standard top-menu link style`);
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

test("Cookaloor preserves board input and keeps game status in the recipe drawer", async () => {
  const lobby = await readFile(new URL("./games/cookaloor/Lobby.tsx", import.meta.url), "utf8");
  const css = await readFile(new URL("./games/cookaloor/styles.css", import.meta.url), "utf8");
  assert.ok(lobby.includes("heldKeyboardKeys"), "WASD and arrow keys must track simultaneous held movement keys");
  assert.ok(lobby.includes("if (event.repeat) return"), "Only the first movement keydown should start movement");
  assert.ok(lobby.includes("movement: movementState()"), "Cookaloor must send the complete movement state for diagonal movement");
  assert.ok(lobby.includes('"down-right": "frontright"'), "Cookaloor must render the diagonal avatar view");
  assert.ok(lobby.includes('layers={AVATAR_BODY_LAYERS}') && lobby.includes('layers={AVATAR_TOP_LAYERS}'), "Cookaloor must retain separate body and upper avatar artwork");
  assert.ok(lobby.includes('className="cookaloor-player-group"'), "All parts of an avatar must share one depth group");
  assert.ok(lobby.includes("a[1].y - b[1].y"), "Cookaloor must depth-sort whole players by exact Y, including within a row");
  assert.ok(lobby.includes('layers={AVATAR_HAND_LAYERS}'), "Avatar hands must render in a separate depth layer");
  assert.ok(lobby.includes("elements.body.style.clipPath = clip"), "The body must remain masked behind foreground blocks during movement");
  assert.ok(!lobby.includes("elements.top.style.clipPath"), "Movement must not clip heads or hats behind blocks");
  assert.match(lobby, /className=\{`cookaloor-player cookaloor-player-top[^\n]*\n\s*style=\{\{ zIndex: 1 \}\}/, "Heads and hats must render unclipped above blocks from the first frame");
  assert.ok(!lobby.includes("cookaloor-player-front"), "Character ordering must not depend on duplicate foreground avatars");
  assert.ok(lobby.includes("cell * 0.82 * 1.05"), "Cookaloor character models must be 5% larger");
  assert.ok(lobby.includes("zIndex: blocking ? y * 1000 : 0"), "Cookaloor blocking tiles must participate in the avatar row depth groups");
  assert.ok(lobby.includes("(viewportHeight / snapshot.height) * 1.2"), "Cookaloor board tiles must be zoomed in 20%");
  assert.ok(!css.includes("cookaloor-player.me"), "Cookaloor must not draw a square outline around the local player");
  assert.ok(!css.includes('a[href="#/chat"]'), "Cookaloor Chat must use the shared top-menu link style");
  assert.ok(lobby.includes('aria-selected={tab === "spectators"}'), "Cookaloor lobby must have a spectators tab");
  assert.ok(lobby.includes("snapshot.spectators.map"), "The Cookaloor spectators tab must list spectators");
  assert.ok(css.includes("grid-template-columns: 1fr;"), "Cookaloor versus team boxes must stack vertically");
  assert.ok(lobby.includes("setInterval"), "holding the board must sustain movement");
  assert.ok(lobby.includes("onPointerDown"), "the board needs touch press handling");
  assert.ok(lobby.includes("onPointerUp"), "board movement must stop on release");
  assert.ok(!lobby.includes("cookaloor-controls"), "The bottom-left controls must not be rendered");
  assert.ok(!lobby.includes("snapshot.difficulty"), "The current difficulty must not be displayed");
  assert.ok(!lobby.includes('className="cookaloor-held"'), "The sidebar must not duplicate held items");
  assert.ok(lobby.includes("<GameStatus snapshot={snapshot} />"), "The recipe sidebar must render the game status");
  assert.ok(lobby.includes("lastBoardTap"), "board needs quick double-tap interaction");
  assert.ok(lobby.includes("target?.matches"), "chat input must suppress gameplay keyboard controls");
  assert.ok(css.includes("position: fixed"), "mobile recipe and menu toggles should remain reachable");
  assert.ok(css.includes("touch-action: none"), "the board must prevent accidental page gestures");
  assert.ok(css.includes("@media (max-width: 480px)"), "Cookaloor needs narrow-phone layout");
  assert.ok(lobby.includes("cookaloor-playing"), "play should hide the generic Voedgoem shell");
  assert.ok(css.includes("width: 80%"), "desktop play must reserve 20% for the recipe panel");
  assert.ok(css.includes("transform: translateX(100%)"), "mobile recipes must use the original right-side drawer");
  assert.ok(css.includes("133.333"), "blocking tiles must match the original 4/3 tile height");
  assert.ok(css.includes("33.333"), "floor tiles must retain the original one-third vertical offset");
  assert.ok(css.includes("left: 12px"), "The round Cookaloor topbar toggle must sit fully inside the left edge");
  assert.ok(css.includes(".cookaloor-drawer-toggle.open"), "The open recipe drawer must keep a close toggle visible");
  assert.ok(css.includes("right: 300px"), "The open recipe close toggle must attach to the right drawer edge");
  assert.ok(css.includes("linear-gradient"), "Cookaloor should have a playful kitchen surface style");
  assert.ok(css.includes("--chat-surface"), "Cookaloor chat must use its own visual palette");
  assert.ok(css.includes("--stats-surface"), "Cookaloor statistics must use its own visual palette");
  assert.ok(css.includes("--neon-rgb: 201, 78, 50"), "Cookaloor must replace the shared green neon palette");
  assert.ok(!css.includes("--cookaloor-green"), "Cookaloor must not introduce green theme accents");
  assert.ok(!css.includes(".hub-join"), "Cookaloor hub styling must not restyle the join button");
  assert.ok(css.includes(".hub-lobby-bar"), "Cookaloor hub styling must theme the lobby bar border");
  assert.ok(lobby.includes("<Avatar"), "Cookaloor players must render their Voedgoem avatars");
  assert.ok(lobby.includes('view={avatarView(player.direction)}'), "Cookaloor avatars must turn with movement direction");
  assert.ok(lobby.includes("<RecipeStack ingredients={recipe.ingredients} />"), "Cookaloor recipe cards must use the tested vertical ingredient stack");
  assert.ok(lobby.includes('aria-expanded={drawerOpen}'), "The mobile recipe drawer toggle must expose open state");
  assert.ok(lobby.includes("Hide recipes"), "The open mobile recipe drawer must have a close label");
  assert.ok(lobby.includes("onPointerMove={boardPointerMove}"), "Holding or dragging on the board must update movement");
  assert.ok(lobby.includes("onDoubleClick"), "Mouse double-click on the board must request interaction");
  assert.ok(lobby.includes("now - previous.time < 350"), "Quick double-taps must request interaction");
  assert.ok(lobby.includes("boardViewportWidth / 2"), "Cookaloor camera must center on the local player");
  assert.ok(lobby.includes("boardViewportHeight / 2"), "Cookaloor camera must center vertically on the local player");
  assert.ok(css.includes("--font-small: system-ui"), "Cookaloor must set the standard small font");
  assert.ok(css.includes("& .host-actions"), "Cookaloor host controls must use the standard font");
  assert.ok(css.includes("font-weight: 800"), "Cookaloor headers must remain bold");
  assert.ok(css.includes("font-size: 26px"), "Cookaloor h1 headers must remain larger");
  assert.ok(lobby.includes("(rendered.x + 0.5) * cell"), "Cookaloor avatars must use continuous fractional board coordinates");
  assert.ok(lobby.includes("(rendered.y + 0.5) * cell"), "Cookaloor avatars must use continuous fractional vertical coordinates");
  assert.ok(lobby.includes("avatarHeight * 0.5"), "Cookaloor avatars must be vertically centered on their board coordinate");
  assert.ok(lobby.includes("requestAnimationFrame"), "Cookaloor movement must render at a smooth animation frame rate");
  assert.ok(lobby.includes("playerElements.current.get"), "Cookaloor avatar transforms must update without React board rerenders");
  assert.ok(!lobby.includes("predictionTime"), "Cookaloor rendering must not extrapolate past the authoritative server position");
  assert.ok(lobby.includes("(target.x - target.fromX) * progress"), "Cookaloor must linearly distribute each server movement across render frames");
  assert.ok(lobby.includes("/ SNAPSHOT_INTERVAL_MS"), "Cookaloor interpolation must span the full snapshot interval");
  assert.ok(lobby.includes("elements.group.style.transform"), "Cookaloor avatar layers must move together with a composited group transform");
  assert.ok(lobby.includes("Number.isFinite(rendered.y)"), "Cookaloor player stacking must reject invalid coordinates");
  assert.ok(css.includes("display: grid; background: #000;"), "Cookaloor board must not use jump-producing transform transitions");
  assert.ok(css.includes("topbar.cookaloor-topbar.collapsed"), "Cookaloor topbar must collapse while playing");
  assert.ok(css.includes(".cookaloor-end-game"), "Cookaloor topbar needs an end-game button theme");
  assert.ok(lobby.includes('type: "stop"'), "Released movement controls must stop continuous server movement");
  assert.ok(css.includes('text-shadow: none'), "Cookaloor must not use text glow");
  assert.ok(!css.includes("Arial Rounded MT Bold"), "Cookaloor must not use the rounded logo-style font");
  assert.ok(!css.includes("Trebuchet MS"), "Cookaloor must not use a Voedgoem-like display font");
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
