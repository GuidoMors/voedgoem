import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import test from "node:test";

test("fullscreen mobile games retain direct site navigation", async () => {
  const [app, tetris, kin, cookaloor, passTime, droewgoem] = await Promise.all([
    readFile(new URL("./App.tsx", import.meta.url), "utf8"),
    readFile(new URL("./games/tetris/styles.css", import.meta.url), "utf8"),
    readFile(new URL("./games/kin/styles.css", import.meta.url), "utf8"),
    readFile(new URL("./games/cookaloor/styles.css", import.meta.url), "utf8"),
    readFile(new URL("./games/pass-time/styles.css", import.meta.url), "utf8"),
    readFile(new URL("./games/droewgoem/styles.css", import.meta.url), "utf8")
  ]);
  assert.match(app, /aria-controls="site-menu"/);
  assert.doesNotMatch(tetris, /&\s+\.topbar\s*,\s*&\s+\.page:has\(\.tetris-player\)\s*>\s*\.row\.between\s*\{\s*display:\s*none/);
  assert.match(tetris, /:has\(\.tetris-player, \.tetris-watch\) \.topbar button\.burger\s*\{\s*display:\s*inline-block/);
  for (const [css, game] of [[kin, "kin"], [cookaloor, "cookaloor"], [passTime, "pass-time"], [droewgoem, "droewgoem"]]) {
    assert.match(css, new RegExp(`\\.topbar\\.${game}-topbar \\.menu \\{ display: flex; \\}`));
    assert.match(css, new RegExp(`\\.${game}-topbar-toggle \\.topbar-toggle-burger \\{ display: inline; \\}`));
  }
});

test("the Impasta countdown role banner is not hidden on desktop", async () => {
  const css = await readFile(new URL("./games/cookaloor/styles.css", import.meta.url), "utf8");
  assert.doesNotMatch(css, /\.cookaloor-start-role\s*\{[^}]*display\s*:\s*none/);
});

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
  const lobbyPage = await readFile(new URL("./pages/LobbyPage.tsx", import.meta.url), "utf8");
  assert.ok(lobbyPage.includes(">Abort game</button>") && !app.includes("End game"), "Abort game must be in Host controls, not loose in the top bar");
  assert.ok(app.includes("cookaloor-topbar"), "Cookaloor should have a dedicated collapsible topbar");
  assert.ok(!cookaloorCss.includes(".topbar .brand"), "Cookaloor must inherit the shared voedgoem brand font and size");
  assert.ok(cookaloorCss.includes(".person-name"), "Cookaloor lobby player names should use a lobby-specific brown text rule");
  assert.ok(!cookaloorCss.includes("& .topbar .profile-link"), "Cookaloor topbar player text should remain unchanged");
  assert.ok(cookaloorCss.includes("& .profile-parts"), "Cookaloor profile editor text must use the brown palette");
  assert.ok(cookaloorCss.includes("color: #402919"), "Cookaloor panels must use brown text");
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
  assert.ok(app.includes('<a className="button" href="#/">Leave</a>'), "Leave must remain a navigation-only link to the hub");
  assert.ok(!app.includes("Leave game</a>"), "The shared lobby navigation must use the shorter Leave label");
  assert.ok(hub.includes("? \"Rejoin\" : \"Join\""), "Existing lobby members must see Rejoin");
  assert.ok(!hub.includes("? \"Reopen\" : \"Join\""), "The obsolete Reopen label must be removed");
  assert.ok(shared.includes("min-height: 64px"), "Every hub lobby bar needs the same height");
  assert.ok(shared.includes("width: 96px"), "Every hub lobby action needs the same width");
  assert.ok(shared.includes("height: 44px"), "Every hub lobby action needs the same height");
});

test("Cookaloor admins can switch between seated bots from the topbar", async () => {
  const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  const lobbyPage = await readFile(new URL("./pages/LobbyPage.tsx", import.meta.url), "utf8");
  const shared = await readFile(new URL("./styles.css", import.meta.url), "utf8");
  const adminIndex = app.indexOf('href="#/admin"');
  const selectorIndex = app.indexOf('aria-label="Control bot"');
  assert.ok(adminIndex >= 0 && selectorIndex > adminIndex, "the bot selector belongs beside Admin in the top navigation");
  assert.ok(app.includes('lobbyGame === "cookaloor" && cookaloorPlaying && user.isAdmin'), "only Cookaloor admins see the in-game selector");
  assert.ok(app.includes("controlledBotId={controlledBotId}"), "the topbar choice reaches LobbyPage");
  assert.ok(lobbyPage.includes("snapshot.players.some(player => player.id === bot.id)"), "seated bots, including banned chefs, can be selected");
  assert.ok(lobbyPage.includes('type: "bot:act", botId: controlledBotId'), "game actions are sent as the selected bot");
  assert.ok(shared.includes(".topbar-bot-control"), "the selector has shared topbar styling");
  assert.ok(shared.includes(".topbar-bot-control select"), "the selector remains usable in the collapsed mobile menu");
});

test("generic bot controls retain the selected bot outside Cookaloor", async () => {
  const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  assert.ok(app.includes('lobbyGame === "cookaloor" && controlledBotId && !botControlOptions.some'), "only Cookaloor validates the topbar bot selection");
  assert.ok(app.includes("if (game === null || game === \"cookaloor\") setControlledBotId(null)"), "other games keep bot-panel selection during phase updates");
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

test("admin exposes an editable Favored Questions category menu", async () => {
  const admin = await readFile(new URL("./pages/AdminPage.tsx", import.meta.url), "utf8");
  const editor = await readFile(new URL("./pages/FavoredQuestionsEditor.tsx", import.meta.url), "utf8");
  const shared = await readFile(new URL("./styles.css", import.meta.url), "utf8");
  assert.ok(admin.includes('label: "Favored Questions"'), "The editor needs an admin menu entry");
  assert.ok(admin.includes("<FavoredQuestionsEditor"), "The admin panel must render the editor");
  assert.ok(editor.includes('"/api/admin/favored-questions"'), "The editor must load and save through the admin API");
  assert.ok(editor.includes("Pre-sentence") && editor.includes("Question"), "Both category prompts must be editable");
  assert.ok(shared.includes(".modal.admin-modal .favored-question-editor"), "The editor needs admin-modal styling");
});

test("admin exposes a category-based Favored Words and banned list editor", async () => {
  const admin = await readFile(new URL("./pages/AdminPage.tsx", import.meta.url), "utf8");
  const editor = await readFile(new URL("./pages/FavoredWordsEditor.tsx", import.meta.url), "utf8");
  assert.ok(admin.includes('label: "Favored Words"'));
  assert.ok(admin.includes('<FavoredWordsEditor key={editorKey}'));
  assert.match(editor, /Word category/);
  assert.match(editor, /Banned words/);
  assert.match(editor, /Removed words stay banned until an admin restores them/);
});

test("31 Seconds no longer exposes the old word feedback UI", async () => {
  const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  const admin = await readFile(new URL("./pages/AdminPage.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(app, /wordFeedback|word-feedback|WordFeedbackModal/);
  assert.doesNotMatch(admin, /wordFeedback|word-feedback|31 Seconds words/);
  assert.ok(admin.includes('label: "Favored Words"'));
});

test("Woerdgoem collects private word answers and reveals their authors with voting after the match", async () => {
  const lobby = await readFile(new URL("./games/codenames/Lobby.tsx", import.meta.url), "utf8");
  const prompt = await readFile(new URL("./components/FavoredQuestionPrompt.tsx", import.meta.url), "utf8");
  const types = await readFile(new URL("./games/codenames/types.ts", import.meta.url), "utf8");
  const styles = await readFile(new URL("./games/codenames/styles.css", import.meta.url), "utf8");
  assert.ok(lobby.includes("<FavoredQuestionPrompt question={snapshot.myQuestion}"), "Players need a pre-game prompt");
  assert.ok(lobby.includes('answerLabel="" />') && !lobby.includes("description="), "Woerdgoem's prompt shows no answer label or explanatory text");
  assert.ok(prompt.includes('send({ type: "question_new" })') && prompt.includes("!(question.answered && question.answer)"), "Players can ask for another question until they answer");
  assert.ok(!prompt.includes("Skip question"), "The optional question does not need a skip button");
  assert.ok(lobby.includes("snapshot.recommendations.filter"), "The results need to match recommendations to cards");
  assert.ok(lobby.includes("avatars[recommendation.userId]"), "The recommendation needs the author's avatar");
  assert.ok(lobby.includes('type: "recommendation_vote"'), "Players need a thumbs-up action");
  assert.ok(types.includes("myQuestion: CodenamesQuestion | null"));
  assert.ok(types.includes("recommendations: CodenamesRecommendation[]"));
  assert.ok(styles.includes(".cn-question-card") && styles.includes(".cn-recommendation-vote"), "The prompt and voting controls need game-scoped styling");
  assert.match(styles, /\.cn-question-card input::placeholder\s*\{[^}]*color:\s*#7d6e58;/, "The category placeholder must be readable on the light input");
});

test("Woerdgoem question input shows its category in the lobby and draft", async () => {
  const { createElement } = await import("react");
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { CodenamesLobby } = await import("./games/codenames/Lobby.tsx");
  const snapshot = {
    phase: "lobby",
    seats: [],
    spectators: [],
    host: { id: "host", name: "Host" },
    maxPlayers: 20,
    wordCount: 25,
    wordPoolSize: 100,
    hintLimit: 3,
    draftTurn: "red",
    myQuestion: { category: "buildings_and_structures", question: "Name a building.", preSentence: "", answer: "", answered: false }
  };
  for (const [phase, category, expected] of [
    ["lobby", "buildings_and_structures", "Buildings And Structures"],
    ["draft", "animals", "Animals"]
  ]) {
    const html = renderToStaticMarkup(createElement(CodenamesLobby, {
      snapshot: { ...snapshot, phase, myQuestion: { ...snapshot.myQuestion, category } },
      userId: "player", isHost: false, isAdmin: false, send: () => {}
    }));
    assert.ok(html.includes(`placeholder="${expected}"`));
  }
});

test("31 Seconds shows private questions and scoring-only recommendation votes", async t => {
  const { createElement } = await import("react");
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { ThirtyOneLobby } = await import("./games/thirtyone/Lobby.tsx");
  const originalWindow = globalThis.window;
  globalThis.window = { innerWidth: 1024, devicePixelRatio: 1 };
  t.after(() => {
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
  });
  const now = Date.now();
  const snapshot = {
    phase: "lobby", seats: [{ id: "p1", username: "Alice", team: "red", role: "player", connected: true }],
    spectators: [], host: { id: "host", name: "Host" }, maxPlayers: 20,
    pointsToWin: 31, draftTurn: "red", turnSeconds: 31, wordsPerCard: 6,
    myQuestion: { category: "buildings", question: "Name a building.", preSentence: "", answer: "", answered: false },
    recommendations: [
      { id: "p1", username: "Alice", category: "buildings", word: "Red House", voteCount: 2, hasVoted: false, approved: false },
      { id: "p2", username: "Bob", category: "places", word: "red  house", voteCount: 3, hasVoted: true, approved: true }
    ],
    history: [], scores: { red: 0, blue: 0 }, turn: "red", turnPhase: "running",
    describer: { id: "p1", username: "Alice" }, judge: { id: "p2", username: "Bob" },
    card: ["Red House", "Dog", "Cat", "Tree", "Mountain", "Ship"], marks: [false, false, false, false, false, false],
    now, endsAt: now - 1000, judgeAt: now - 1
  };
  const render = (overrides = {}, userId = "p1") => renderToStaticMarkup(createElement(ThirtyOneLobby, {
    snapshot: { ...snapshot, ...overrides }, userId, isHost: false, isAdmin: false, send: () => {}
  }));
  for (const phase of ["lobby", "draft"]) {
    const html = render({ phase });
    assert.match(html, /placeholder="Buildings"/);
    assert.doesNotMatch(html, /increased chance|Unanswered questions/);
    assert.doesNotMatch(html, /<label>Your answer/);
    assert.doesNotMatch(html, /Skip question/);
    const saved = render({ phase, myQuestion: { ...snapshot.myQuestion, answer: "Tower", answered: true } });
    assert.doesNotMatch(saved, /answer is saved/);
    const captains = render({ phase, seats: [
      { id: "p1", username: "Alice", team: "red", role: "captain", connected: true },
      { id: "p2", username: "Bob", team: "blue", role: "captain", connected: false }
    ] });
    assert.match(captains, /class="person lobby-person-you"><canvas[^>]*><\/canvas><span class="person-name">Alice/);
    assert.match(captains, /class="person[^"]*disconnected[^"]*"><canvas[^>]*><\/canvas><span class="person-name">Bob/);
  }
  const scoring = render({ phase: "playing" });
  assert.match(scoring, /aria-label="Suggested by Alice" role="img"><canvas[^>]*><\/canvas><\/span><button[^>]*aria-label="Thumbs up Red House by Alice/);
  assert.match(scoring, /aria-label="Suggested by Bob" role="img"><canvas[^>]*><\/canvas><\/span><button[^>]*aria-label="You voted for red  house by Bob/);
  assert.match(scoring, /Thumbs up Red House by Alice \(buildings\): 2 votes/);
  assert.match(scoring, /You voted for red  house by Bob \(places\): 3 votes, Favored Word/);
  assert.match(scoring, /aria-pressed="true" disabled="">👍 3<\/button>/);
  assert.doesNotMatch(scoring, /Guess what/);
  assert.match(render({ phase: "playing" }, "spectator"), /aria-pressed="false" disabled="">👍 2<\/button>/);
  assert.doesNotMatch(render({ phase: "playing", endsAt: now + 30_000, judgeAt: now + 33_000 }), /ts-recommendation-votes|Suggested by/);
  assert.doesNotMatch(render({ phase: "playing", turnPhase: "ready" }), /ts-recommendation-votes/);
});

test("31 Seconds always plays to 31 and gives each player the screen for their part in the turn", async t => {
  const { createElement } = await import("react");
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { ThirtyOneLobby } = await import("./games/thirtyone/Lobby.tsx");
  const originalWindow = globalThis.window;
  globalThis.window = { innerWidth: 1024, devicePixelRatio: 1 };
  t.after(() => {
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
  });
  const now = Date.now();
  const card = ["Dog", "Cat", "Tree", "Ship", "Abacus", "Kombucha"];
  const seat = (id, team, role) => ({ id, username: id, team, role, connected: true });
  const snapshot = {
    phase: "playing", seats: [seat("Ann", "red", "captain"), seat("Ben", "red", "player"), seat("Cas", "blue", "captain"), seat("Dee", "blue", "player")],
    spectators: [], host: { id: "Ann", name: "Ann" }, maxPlayers: 20, pointsToWin: 31, draftTurn: "red", turnSeconds: 31, wordsPerCard: 6,
    myQuestion: null, recommendations: [], history: [], scores: { red: 17, blue: 14 }, turn: "red", turnPhase: "running", overtime: false,
    describer: { id: "Ann", username: "Ann" }, judge: { id: "Cas", username: "Cas" }, card, marks: [true, true, false, false, true, false],
    now, endsAt: now + 14_000, judgeAt: now + 17_000
  };
  const render = (userId, overrides = {}) => renderToStaticMarkup(createElement(ThirtyOneLobby, {
    snapshot: { ...snapshot, ...overrides }, userId, isHost: userId === "Ann", isAdmin: false, send: () => {}
  }));

  const lobby = render("Ann", { phase: "lobby" });
  assert.match(lobby, /First to 31 wins/);
  assert.doesNotMatch(lobby, /type="number"/);

  const describer = render("Ann");
  assert.match(describer, /ts-focus-card/);
  assert.match(describer, /All done, stop the clock/);
  assert.doesNotMatch(describer, /ts-word[^"]*correct/, "marks stay hidden until scoring");
  assert.equal(describer.match(/hard-word/g).length, 2);
  assert.match(describer, /Red has 17, Blue has 14/);

  const follower = render("Cas");
  assert.match(follower, /ts-focus-card/);
  assert.match(follower, /You score this card when time is up/);
  assert.doesNotMatch(follower, /All done/);

  const hidden = { card: null, marks: null };
  assert.match(render("Ben", hidden), /Guess what Ann is describing!/);
  assert.match(render("Dee", hidden), /Ann is describing for Red/);
  assert.doesNotMatch(render("Dee", hidden), /ts-focus-card|Guess what/);

  const scoring = { endsAt: now - 4000, judgeAt: now - 1000 };
  const scorer = render("Cas", scoring);
  assert.match(scorer, /Red goes from 17 to 20\./);
  assert.match(scorer, /Confirm 3 points for Red/);
  assert.equal(scorer.match(/<button[^>]*ts-word/g).length, 6);
  const watcher = render("Dee", scoring);
  assert.match(watcher, /Cas is scoring this card/);
  assert.doesNotMatch(watcher, /<button[^>]*ts-word|Confirm/);

  const chase = (red, blue) => render("Ben", { ...hidden, scores: { red, blue }, turn: "blue", overtime: true });
  assert.match(chase(36, 31), /team-blue ts-overtime"><strong>Last chance: Blue needs 5 to tie or 6 to win\./);
  assert.match(chase(36, 30), /Last chance: Blue needs 6 to tie\./, "a card has six words, so seven is out of reach");
  assert.match(describer, /Score track to 31\./);
  assert.match(chase(36, 30), /Score track to 42\. Red has 36, Blue has 30\./);
  assert.match(chase(36, 30), /at-red">36<small>Red/);
  assert.match(render("Ben", { ...hidden, phase: "results", winner: "red", scores: { red: 40, blue: 36 }, overtime: false }), /Score track to 40\./);
});

test("Woerdgoem's face-off lobby lights the right team and says what the start still needs", async t => {
  const { createElement } = await import("react");
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { CodenamesLobby } = await import("./games/codenames/Lobby.tsx");
  const originalWindow = globalThis.window;
  globalThis.window = { innerWidth: 1440, devicePixelRatio: 1 };
  t.after(() => {
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
  });
  const seats = [
    { id: "a", username: "Alice", team: "red", role: "spymaster", connected: true },
    { id: "b", username: "Bob", team: "red", role: "operative", connected: true },
    { id: "c", username: "Cleo", team: "blue", role: "spymaster", connected: true }
  ];
  const snapshot = {
    name: "Friday night", phase: "lobby", seats, spectators: [{ id: "d", username: "Dirk" }], host: { id: "a", name: "Alice" },
    maxPlayers: 20, wordCount: 25, wordPoolSize: 100, hintLimit: 3, draftTurn: "blue", myQuestion: null
  };
  const render = (overrides, userId = "a", isHost = true) => renderToStaticMarkup(createElement(CodenamesLobby, {
    snapshot: { ...snapshot, ...overrides }, userId, isHost, isAdmin: false, send: () => {}
  }));
  const lit = html => [...html.matchAll(/cn-team-(red|blue) lit/g)].map(match => match[1]);

  const lobby = render({});
  assert.deepEqual(lit(lobby), ["red", "blue"]);
  assert.match(lobby, />Start draft<\/button>/);
  assert.match(render({ seats: seats.slice(0, 2) }), /disabled="">Blue still needs a spymaster<\/button>/);
  assert.doesNotMatch(render({}, "d", false), /Start draft<|Scramble|Remove Bob/);

  const draft = render({ phase: "draft" });
  assert.deepEqual(lit(draft), ["blue"]);
  assert.match(draft, /Cleo picks next/);
  assert.doesNotMatch(draft, /aria-label="Draft Dirk"/);
  assert.match(draft, /disabled="">Blue still needs an operative<\/button>/);
  assert.match(render({ phase: "draft" }, "c", false), /aria-label="Draft Dirk"/);

  const playing = {
    phase: "playing", board: [{ word: "Moon", color: null, revealed: false, hint: null, tags: [] }], history: [], recommendations: [],
    turn: "red", winner: null, clue: null, remaining: { red: 9, blue: 8 }, turnEndsAt: null, timeBank: null, now: 0, hintsLeft: 3
  };
  assert.deepEqual(lit(render(playing)), ["red"]);
  assert.match(render(playing), /aria-label="Clue, one word"/);
  assert.match(render(playing, "b", false), /Alice is thinking of a clue…/);
  assert.deepEqual(lit(render({ ...playing, phase: "results", winner: "blue", endReason: "assassin" })), ["blue"]);
});

test("Woerdgoem results put authors and individual votes on their matching card", async () => {
  const { createElement } = await import("react");
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { CodenamesLobby } = await import("./games/codenames/Lobby.tsx");
  const originalWindow = globalThis.window;
  globalThis.window = { innerWidth: 1024, devicePixelRatio: 1 };
  try {
    const snapshot = {
      phase: "results",
      board: [
        { word: "Red Fox", color: "red", revealed: true, hint: null, tags: [] },
        { word: "Dog", color: "blue", revealed: false, hint: null, tags: [] }
      ],
      recommendations: [
        { id: "p1", userId: "p1", username: "Alice", category: "animals", word: "red   fox", voteCount: 2, hasVoted: false, approved: false },
        { id: "p2", userId: "p2", username: "Bob", category: "fiction", word: "RED FOX", voteCount: 3, hasVoted: true, approved: true }
      ],
      seats: [{ id: "p1", username: "Alice", team: "red", role: "operative", connected: true }],
      spectators: [],
      history: [],
      host: { id: "host", name: "Host" },
      winner: "red",
      endReason: "agents",
      turn: "red"
    };
    const render = (overrides = {}, userId = "p1") => renderToStaticMarkup(createElement(CodenamesLobby, {
      snapshot: { ...snapshot, ...overrides }, userId, isHost: false, isAdmin: false, send: () => {}
    }));
    const html = render();
    assert.match(html, /aria-label="Suggested by Alice"/);
    assert.match(html, /aria-label="Suggested by Bob"/);
    assert.match(html, /Thumbs up red   fox by Alice \(Animals\): 2 votes/);
    assert.match(html, /You voted for RED FOX by Bob \(Fiction\): 3 votes, Favored Word/);
    assert.match(html, /aria-pressed="true" disabled="">👍<\/button>/);
    assert.doesNotMatch(html, /Player word recommendations/);
    assert.match(html, /<span class="cn-word cn-result-word" title="Dog">Dog<\/span>/);
    const third = { ...snapshot.recommendations[0], id: "p3", userId: "p3" };
    assert.match(render({ recommendations: [...snapshot.recommendations, third] }), /has-recommendations" style="min-height:105px"/);
    assert.match(render({}, "spectator"), /aria-pressed="false" disabled="">👍<\/button>/);
    const playing = render({ phase: "playing", recommendations: snapshot.recommendations, clue: null });
    assert.doesNotMatch(playing, /Suggested by|cn-recommendation-vote/);
    const styles = await readFile(new URL("./games/codenames/styles.css", import.meta.url), "utf8");
    const wordRule = styles.match(/\.cn-result-card\.has-recommendations \.cn-result-word\s*\{([^}]*)\}/);
    assert.ok(wordRule);
    assert.doesNotMatch(wordRule[1], /font-size/);
  } finally {
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
  }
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
  const hostMenu = await readFile(new URL("./components/HostMenu.tsx", import.meta.url), "utf8");
  const appShell = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  assert.ok(hostMenu.includes("[open, setOpen] = useState(false)"), "Host controls, with the test bots, must start collapsed");
  assert.ok(hostMenu.includes("aria-expanded={open}"), "the Host controls toggle must expose its state");
  assert.ok(/openModal\(event, "admin"\)[\s\S]*id="host-slot"/.test(appShell) && hostMenu.includes('"host-slot"'), "Host controls must open from the top bar, after Admin");
  assert.equal(lobbyPage.split("{botControls}").length - 1, 1, "the test bots must only appear inside Host controls, never on the lobby page");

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
    const wrapperCount = css.match(new RegExp(`body\\[data-game=["']${game}["']\\]\\s*\\{`, "g"))?.length ?? 0;
    assert.equal(wrapperCount, 1, `${game} stylesheet must have exactly one body[data-game] wrapper`);
    for (const match of css.matchAll(/\[data-(?:tab-)?game=["']([^"']+)["']\]/g)) {
      assert.equal(match[1], game, `${game} stylesheet contains another game's theme`);
    }
    assert.ok(!shared.includes(`[data-game="${game}"]`), `${game} theme remains in shared CSS`);
    assert.ok(!shared.includes(`[data-tab-game="${game}"]`), `${game} statistics tab remains in shared CSS`);
  }
});

test("Cookaloor preserves board input and keeps status and orders in view", async () => {
  const lobby = await readFile(new URL("./games/cookaloor/Lobby.tsx", import.meta.url), "utf8");
  const waiting = await readFile(new URL("./games/cookaloor/Waiting.tsx", import.meta.url), "utf8");
  const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  const page = await readFile(new URL("./pages/LobbyPage.tsx", import.meta.url), "utf8");
  const css = (await readFile(new URL("./games/cookaloor/styles.css", import.meta.url), "utf8")).replace(/\r\n/g, "\n");
  assert.ok(lobby.includes("heldKeyboardKeys"), "WASD and arrow keys must track simultaneous held movement keys");
  assert.ok(lobby.includes("if (event.repeat) return"), "Only the first movement keydown should start movement");
  assert.ok(lobby.includes("movement: movementState()"), "Cookaloor must send the complete movement state for diagonal movement");
  assert.ok(lobby.includes('"down-right": "frontright"'), "Cookaloor must render the diagonal avatar view");
  assert.ok(lobby.includes('layers={AVATAR_BODY_LAYERS}') && lobby.includes('layers={AVATAR_TOP_LAYERS}'), "Cookaloor must retain separate body and upper avatar artwork");
  assert.ok(lobby.includes('className="cookaloor-player-group"'), "All parts of an avatar must share one depth group");
  assert.ok(lobby.includes("a[1].y - b[1].y"), "Cookaloor must depth-sort whole players by exact Y, including within a row");
  assert.ok(lobby.includes('layers={AVATAR_HAND_LAYERS}'), "Avatar hands must render in a separate depth layer");
  assert.match(lobby, /elements\.body\.style\.clipPath = elements\.body\.dataset\.slipping === "true"\s*\? "none"\s*: avatarBlockClip\(/, "Movement must mask the body behind foreground blocks except while slipping");
  assert.match(lobby, /const clipPath = player\.slipTicks > 0\s*\? "none"\s*: avatarBlockClip\(/, "The initial body mask must also be disabled while slipping");
  assert.ok(!lobby.includes("elements.top.style.clipPath"), "Movement must not clip heads or hats behind blocks");
  assert.match(lobby, /className=\{`cookaloor-player cookaloor-player-top[^\n]*\n\s*style=\{\{ zIndex: 1 \}\}/, "Heads and hats must render unclipped above blocks from the first frame");
  assert.ok(!lobby.includes("cookaloor-player-front"), "Character ordering must not depend on duplicate foreground avatars");
  assert.ok(lobby.includes("cell * 0.82 * 1.05"), "Cookaloor character models must be 5% larger");
  assert.ok(lobby.includes("zIndex: blocking ? y * 1000 : 0"), "Cookaloor blocking tiles must participate in the avatar row depth groups");
  assert.ok(lobby.includes("(viewportHeight / snapshot.height) * 1.2"), "Cookaloor board tiles must be zoomed in 20%");
  assert.ok(!css.includes("cookaloor-player.me"), "Cookaloor must not draw a square outline around the local player");
  assert.ok(!css.includes('a[href="#/chat"]'), "Cookaloor Chat must use the shared top-menu link style");
  assert.ok(waiting.includes("snapshot.spectators.map"), "The Cookaloor lobby must list spectators");
  assert.ok(page.includes('snapshot.game !== "cookaloor" || cookaloorLobby ? botControls : user.isAdmin') && page.split("{autopilotButton}").length === 3, "Cookaloor has all test bot controls in the lobby and only Autopilot during a round");
  assert.ok(css.includes("body.cookaloor-playing .display-qr { display: none; }"), "The QR code must not cover the kitchen during the game");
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
  assert.match(css, /\.ck-order-strip \{[^}]*pointer-events: none/, "the kitchen between the phone orders must stay playable");
  assert.ok(css.includes("133.333"), "blocking tiles must match the original 4/3 tile height");
  assert.ok(css.includes("33.333"), "floor tiles must retain the original one-third vertical offset");
  assert.ok(css.includes("left: 8px"), "The Cookaloor topbar toggle must sit fully inside the left edge");
  assert.ok(css.includes("linear-gradient"), "Cookaloor should have a playful kitchen surface style");
  assert.ok(css.includes("--chat-surface"), "Cookaloor chat must use its own visual palette");
  assert.ok(css.includes("--stats-surface"), "Cookaloor statistics must use its own visual palette");
  assert.ok(css.includes("--neon-rgb: 201, 78, 50"), "Cookaloor must replace the shared green neon palette");
  assert.ok(!css.includes("--cookaloor-green"), "Cookaloor must not introduce green theme accents");
  assert.ok(!css.includes(".hub-join"), "Cookaloor hub styling must not restyle the join button");
  assert.ok(css.includes(".hub-lobby-bar"), "Cookaloor hub styling must theme the lobby bar border");
  assert.ok(lobby.includes("<Avatar"), "Cookaloor players must render their Voedgoem avatars");
  assert.ok(lobby.includes('view={avatarView(player.direction)}'), "Cookaloor avatars must turn with movement direction");
  assert.match(lobby, /className="cookaloor-orders-toggle"[^>]*aria-expanded=/, "The phone orders toggle must expose open state");
  assert.ok(lobby.includes("Hide orders"), "The phone orders toggle must have a close label");
  assert.ok(lobby.includes("onPointerMove={boardPointerMove}"), "Holding or dragging on the board must update movement");
  assert.ok(lobby.includes("onDoubleClick"), "Mouse double-click on the board must request interaction");
  assert.ok(lobby.includes("now - previous.time < 350"), "Quick double-taps must request interaction");
  assert.match(lobby, /visionWidth = limitedVision \? Math\.min\(boardViewportWidth, IMPASTA_VISION_TILES \* cell\) : boardViewportWidth/, "Impasta vision must be limited to the configured width");
  assert.match(lobby, /visionHeight = limitedVision \? Math\.min\(viewportHeight, IMPASTA_VISION_TILES \* cell\) : viewportHeight/, "Impasta vision must be limited to the configured height");
  assert.match(lobby, /\(visionWidth \/ 2\) - \(renderedMe\.x \+ 0\.5\) \* cell/, "Cookaloor camera must center on the local player within the visible width");
  assert.match(lobby, /\(visionHeight \/ 2\) - \(renderedMe\.y \+ 0\.5\) \* cell/, "Cookaloor camera must center vertically on the local player within the visible height");
  assert.ok(css.includes("--font-small: system-ui"), "Cookaloor must set the standard small font");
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
  assert.ok(lobby.includes('type: "stop"'), "Released movement controls must stop continuous server movement");
  assert.ok(css.includes('text-shadow: none'), "Cookaloor must not use text glow");
  assert.ok(!css.includes("Arial Rounded MT Bold"), "Cookaloor must not use the rounded logo-style font");
  assert.ok(!css.includes("Trebuchet MS"), "Cookaloor must not use a Voedgoem-like display font");
});

test("Werewolves keeps the player's turn in view and its buttons large enough to tap", async () => {
  const css = (await readFile(new URL("./games/werewolves/styles.css", import.meta.url), "utf8")).replace(/\r\n/g, "\n");
  assert.match(css, /& \.shell \{[^}]*height: 100dvh;[^}]*overflow: hidden;/, "the page must not scroll");
  assert.match(css, /\.ww-band \{[^}]*flex: none;/, "the bar with the player's turn must keep its place below the village");
  assert.match(css, /\.ww-bottom \{\n\s+position: absolute;[^}]*bottom: 0;/, "the phone's bar and buttons must stay at the bottom of the screen");
  assert.match(css, /\.ww-confirm \{[^}]*min-height: 46px/, "buttons need touch targets");
  assert.match(css, /prefers-reduced-motion: reduce/, "nightfall and the fire must respect reduced motion");
});
