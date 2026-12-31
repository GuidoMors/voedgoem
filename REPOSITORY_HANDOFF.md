# Repository Handoff

## Session close: Droewgoem drawing time per word

- Commit `dc871f7`. The lobby has Drawing seconds and Extra seconds per word, also for a host who is not an admin. Needs the server commit of the same name. The browser no longer suggests earlier guesses in the guess field.
- Validation: 219 tests and the build pass; checked in a browser, except the suggestions.

## Session close: Wordle PvP wait countdown and scramble teams

- Commit `ed43b7e`. A waiting player sees the seconds until the next Wordle, and the host has Scramble teams in the lobby. Both stay hidden with an older server.
- Validation: 218 tests and the build pass; checked in a browser on desktop and phone size.

## Session close: Kin tile card, clouds and building selection

- Commit `f70e28b`. Frontend only. Clicking a tile shows its terrain, blocks, row and column; clouds as in the mock with real shadows; buildings light up in their own shape.
- Validation: 218 tests and the build pass; checked in a browser, except the tile card on a treasure or relic block.

## Session close: Kin animations

- Commit `e711467`. All 21 animations of the mock, waving banners, light per phase and Background life. How it works is in the Kin README under Animations.
- Played cards, council votes, Smite and battle clashes need the server commit `240d220`; without it they are left out.
- Validation: 218 tests and the build pass; the new animations were checked in a browser with made-up game states, not in a full game.

## Session close: Kin card review

- Commit `069a77c`. Card texts and rulebook follow the card review; see the same note in the server repository. The rulebook explains that Publicize with a capital is only the action card.
- Move only offers cards that can move an army, and only the armies that the chosen card can move (`armiesByPower` from the server).
- Validation: 209 tests and the build pass; not checked in the browser during this close.

## Session close: the first Kin animations

- Frontend only: no server deploy, no migrations.
- Your turn, marching and sailing armies, rising buildings and rolling dice, with a setting Full, Quick or Off in the top bar. They never hold up the game and any click or key skips them. See "Animations" in the Kin README.
- Not built yet: waving banners and the other animations of the mock. Not tested in a browser: dice that are rolled again, and slow computers.
- Validation: 209 frontend tests, the typecheck and the build. The animations were played in a browser with two players.

## Session close: faster Kin updates

- Merged from `feature/kin-speed`. The server and the frontend have to be live together: with only one of them new, saving a Kin game fails. No migrations.
- What is the same for all players is worked out once per update, the choices of a turn only go to the player on turn, and the save data is only sent on request. `GET /api/lobbies/:id/save` gives the browser the game when somebody saves.

## Session close: Kin fixes after the review, and secret subterfuge cards

- Deploy the server before the frontend: until then the live game shows no result messages. No migrations.
- Treaties break after an attack has resolved, and the Lord picks the hostage. A collapsed Kin's technologies lock again. A Wall is next to 4 tiles. Tile and center buildings make a tile built.
- Result messages stack until each player closes them.
- Subterfuge cards are never played by themselves: secret buttons in the Barter and Defend windows, and a window for Retaliation.
- To fix later: the pause for Retaliation gives the card away. See "Subterfuge cards" in the Kin server guide.
- Validation: 1,056 server tests, 202 frontend tests, both typechecks and the frontend build. Barter, Counterattack and Retaliation were played in a browser with two players at computer size.

## Session close: Kin rule decisions of 2026-12-30

- Deploy the server before the frontend. No migrations.
- Rules: an Access Treaty passes all buildings (Forts, and Walls where a road crosses), tile buildings are no longer the terrain below them, abilities move exhausted armies, Birchawe does not tap, tactics cards are not bartered, the owner chooses the resources of an Oxylium treasure.
- Also: current power on character cards, space bar for passing, and blocks and ruins in a front corner of their tile.
- Open: whether Shoulders of Giants and Reconnaissance count as Publicize for Technomancers and Open Source.
- Validation: 1,042 server tests, 198 frontend tests, both typechecks and the frontend build. Kin was not played in a browser while closing.

## Session close: Dworf circle around monsters

- Frontend `1aa93e1`. No server changes.
- Dwarves on the tile of a monster stand in a circle around it (`dworf/layout.ts`), and its next-move arrow is drawn on top of them. The move animation lands on the same spot.
- Validation: 198 frontend tests, the typecheck, and the game table in a browser at laptop size with made-up boards. Not checked on a phone.

## Session close: drawing anywhere, folding top bars, German Wordle

- Deploy the server before the frontend. No migrations.
- Droewgoem: a drawing takes the shape of the drawer's screen (`drawing_shape`, `drawingSize`), 3:4 to 21:9 with a constant number of pixels. The brush size selector has a black outline.
- Droewgoem, Werewolves and Pass Time: the top bar starts closed (`foldingGame` in `App.tsx`).
- Werewolves: players click or drag houses to change places, and the role pool can be larger than the village. Pass Time: results open per segment. Wordle: German words.
- Validation: 1,021 server tests, 194 frontend tests, both typechecks and the frontend build. Droewgoem was also played in a browser at desktop and phone size; the other games were not, in this session.

## Session close: Host controls, statistics and 20 chefs

- Server `a671063` and frontend `9872501`, from `feature/bots-top-bar`. Deploy the server before the frontend. No migrations.
- Test bots and Abort game live in Host controls (`components/HostMenu.tsx`, or a game's own menu). `getTurnPlayerId` in `LobbyPage.tsx` can also return the admin.
- Statistics share one look; games set colours with `--stats-…` variables.
- Also: the Cookaloor versus lobby (`Teams.tsx`), Dworf's hamburger menu, the 31 Seconds score track past 31 and counts in Favored Words.
- Validation: 1,006 server tests, 183 frontend tests, both typechecks, the frontend build, and each change in a browser at computer and phone sizes. Cookaloor was not tested with 20 real people.

## Session close: Kin hub bar

- Frontend `399b785`, from `feature/kin-hub-bar`. No server changes.
- The Kin hub bar shows the world board: two pictures rendered once with `world3d`, a wide one and one for phones. They do not follow later changes to the models.
- Validation: 183 frontend tests, the build, and the hub in a browser at five widths from 1200 to 390 px.

## Session close: Kin playtest fixes

- Server `7420dc6` and frontend `75d0172`, from `feature/kin-fixes`. Deploy the server before the frontend.
- Fixes: Tactician auction, wrongly skipped turns (relics, Force pass), Merciful Plea with fleeing, River Toll, campaign winner, abort during a reaction, no kicking during a game.
- Rules: armies pass through but never share a tile, Barracks on any terrain, Retaliation chooses its target, Birchawe borrows without taking the ability away.
- The Kin action log is gone (`eventCount` remains; `migrate` converts older games). The lobby message limit is 4,000 characters for all games.
- Open: Influential has no button to revoke for 1 influence; building on a tile with an enemy army is still possible.
- Validation: 1,002 server tests, 183 frontend tests, both typechecks, the Kin data check, random games, and the auction, barter, Retaliation and Pass button in a browser.

## Session close: Kin rule fixes, Salvage choice and tests

- Server `f4c4aea` and frontend `1c314f6`, from `feature/kin-test-gaps`. Deploy the server before the frontend.
- Rules: Ethereal and Lumon never lead a battle, Izz'Ether ignores Lapsed Treaties, Anant also stops hostages, the Chosen Thrall and Bulu leaving, Salvage asks which basic resources a worksite gives back.
- Fixes: Vassal Treaty hostages, the cost of the Grand Observatory, and the "The turn has changed." error after an action.
- Adds tests for character abilities, faction and campaign effects and loading saves.
- Validation: 991 server tests, 183 frontend tests, both typechecks, the Kin data check, and the Salvage window in a browser.

## Session close: Kin simplified game, chapters in a short game and promises

- New game mode "Simplified game": New Dawn without characters; everybody starts with four activation cards of power 3.
- A short game can be played in any chapter, with a leader picked by the host and an extra setup step.
- Promise Treaties have a duration, and can be about an action; the server then breaks them by itself (`promises.ts`).
- Rules: Deploy costs 2 food; playing a tactics card uses the turn; publicizing costs 1 gear more than research and never Steampower; no Harvest on a tile building; outside the simplified game only a character can lead a Battle; Imperial Roads also untaps activation cards.
- Faction Treaties and bans have a bar with their power or reason.
- Validated with server tests (908 pass), frontend tests (176 pass), type-checks and the frontend build. In Chromium: lobby, setup, Barter and promises; battles in a simplified game only by automatic tests.
- The server was deployed on 2026-12-27 (version `3201fcfb`). No remote migration was needed.
- Dworf and Wordle each have a test that sometimes fails at random; not investigated.

## Session close: Kin redesign, Empire chapter and hotkeys

- Merged server `35534c7` and frontend `13e3038` to `main` from `feature/kin-ui`.
- New design for every Kin screen, with a 3D world board (three.js, loaded on demand), hotkeys for all actions and a court that can be reordered; see the frontend guide in `src/games/kin/README.md`.
- Adds the Empire chapter. Every new chapter now starts without treaties and bans. Machine Age is the only chapter that is not implemented.
- Validated with server tests (885 pass), frontend tests (173 pass), type-checks, both builds and Chromium at desktop and phone sizes. Not tested in Safari.
- The server was deployed on 2026-12-27 (version `8cc42fb4`). No remote migration was needed.

## Session close: accounts shared with CommonTime

- Merged server `8e86d1a` and frontend `da521c2` to `main` from `feature/shared-login`, with matching changes in `availability-planner` and `commontime`.
- One account and one login cookie for both sites; see DECISIONS.md in the server repository.
- Validated with server tests (864 pass), frontend tests (158 pass), type-checks, builds, and headless Chromium on both sites locally and live. Not tested in Safari.
- The API was deployed first; the site then published itself from `main`.

## Session close: Droewgoem redesign and fixes

- Merged server `65e5ba4` and frontend `059e768` to `main` from `feature/droewgoem-redesign`.
- New lobby, game, chat and result screens; see the frontend guide in `src/games/droewgoem/README.md`.
- Fixed kick, scoring, word choice, hint and reconnect bugs. Undo and clear no longer reload the drawing, and messages are sent once per connection.
- Validated with server tests (862 pass), frontend tests (158 pass), type-checks, the frontend build and headless Chromium at desktop and phone sizes, also with the new frontend on the previous server.
- The server was deployed on 2026-12-20 (version `77168eab`). No remote migration was needed.

## Session close: Woerdgoem face-off redesign

- Merged frontend `482e1e1` to `main` from `feature/woerdgoem-face-off`. No server changes.
- New lobby, draft, game and result screens for desktop and phone; see the Face-off layout section in the frontend guide in `src/games/codenames/README.md`.
- Validated with frontend tests (151 pass), the type-check and build, and a full bot game in headless Chromium at desktop, laptop and phone sizes.

## Session close: Cookaloor fixes and ticket rail redesign

- Merged server `c4a5495` and frontend `9ee925e` to `main` from `feature/cookaloor-fixes`.
- New lobby, order, status and result screens for desktop and phone; see the Interface section in the frontend's Cookaloor README.
- Fixed kitchen, team, scoring and control bugs. Co-op rounds no longer count for the win rate. Maps are sent once per connection.
- Validated with server tests (849 pass), frontend tests (150 pass), type-checks, the frontend build and headless Chromium at desktop, tablet and phone sizes.
- The server was deployed on 2026-12-20 (version `6f3aadf3`), which also released the Pass Time fixes. No remote migration was needed.

## Session close: Pass Time fixes

- Merged server `673be1a` and frontend `6e8b604` to `main` from `feature/pass-time-fixes`.
- Nobody can play for one second after a card. Results list every broken rule. Segments that do not take the selected card are grey. Two rule texts and the editor's "Lowest" choice are fixed.
- The clock list takes starter clocks from the code, no longer writes when loading and skips invalid custom clocks.
- Validated with server tests (836 pass), frontend tests (146 pass), type-checks, the frontend build and headless Chromium bot games.
- The server still needs a deploy; no remote migration is needed. Until then the frontend shows only the first broken rule, and greys segments only for `#N` rules.

## Session close: Pass Time Clockhouse redesign

- Merged server `dc156a2` and frontend `28ee060` to `main` from `feature/pass-time-clockhouse`.
- Redesigns every Pass Time screen: rules are symbols on the dial, cards hang over its rim, and the order of play is a numbered list. Host controls and test bots are in the top bar.
- The server now sends the card colors of each hand and the segment that lost the game.
- Validated with server tests (820 pass), frontend tests (141 pass), type-checks, the frontend build and headless Chromium checks with bot games on desktop, tablet and phone sizes. Not tested in Safari.
- The server was deployed on 2026-12-20 (version `324a93d8`). No remote migration was needed.

## Session close: Wordle PvP redesign

- Merged frontend `ed7a454` to `main` from `feature/wordle-pvp-redesign`. No server changes.
- Redesigns the Wordle PvP lobby, match and results screens for desktop and mobile, day and night. End game sits in the top bar under Host controls.
- Validated with frontend tests (141 pass), the frontend build and headless Chromium checks with bot matches on desktop, tablet and phone sizes. Not tested in Safari. A kick click failed once in an early run and did not recur; cause unknown.
- No manual deployment or remote migration was performed.

## Session close: Dworf Lamplight redesign

- Merged frontend `21607a1` to `main` from `feature/dworf-lamplight`. No server changes.
- Redesigns the Dworf lobby, mine, hand, shop, results, hub bar and phone screens. Only the host gets Quit; force pass and the test bots sit in the top bar's Host controls menu.
- Validated with frontend tests (141 pass), the type-check, the frontend build and headless Chromium checks with full bot games on desktop and phone sizes. Not tested in Safari.
- No deployment or remote migration was performed.

## Session close: 31 Seconds redesign

- Merged server `f4cc554` and frontend `65aac46` to `main` from `feature/thirtyone-redesign`.
- Redesigns the 31 Seconds lobby, draft, game, scoring, results and phone screens, and moves host controls and test bots into a top-bar menu. The target is always 31 points.
- Validated with server tests (818 pass), frontend tests (141 pass), type-checks, the frontend build and headless browser checks.
- No deployment or remote migration was performed. The server still needs a deploy to enforce the fixed target; the frontend works with either version.

## Session close: Werewolves redesign

- Merged server `f4db624` and frontend `71b7cf6` to `main` from `feature/werewolves-redesign`.
- Redesigns the Werewolves lobby, game screen, Game Master controls, hub bar, rules, statistics and chat; the server publishes the smelly players and the spare chain.
- Validated with server tests (817 pass), frontend tests (140 pass), type-checks, the frontend build and headless browser checks.
- No deployment or remote migration was performed.

## Session close: Dworf fixes and animations

- Merged server `e11daff` and frontend `7e55e95` to `main` from `feature/dworf-fixes`.
- Fixes leaving mid-game, targeting and dealing; adds working bots, monster and goal animations, and the restored side layout.
- Validated with server tests (815 pass), frontend tests (113 pass), type-checks, the frontend build and headless browser checks.
- No deployment or remote migration was performed.

## Session close: Werewolves lobby, rules and role fixes

- Merged server `6e29a87` and frontend `9e10d29` to `main` from `feature/werewolves-lobby-cleanup`.
- Fixes step-history growth that crashed long Werewolves lobbies with `SQLITE_TOOBIG`; older games shrink on load.
- Validated with server tests (737 pass), frontend tests (107 pass), type-checks, the frontend build and headless browser checks.
- No deployment or remote migration was performed.

## Session close: Droewgoem telephone controls

- Merged frontend `ad446c8` and server `f007c8e` to `main`, updating telephone word counts and finished controls.
- No new validation, deployment or remote migration was performed during this close.

## Session close: Droewgoem and shared lobby updates

- Merged frontend `91d579b` and server `7188178` to `main`.
- Focused Droewgoem frontend and server tests, favored-word voting tests,
  frontend build, server typecheck and Worker dry-run passed during development.
- No deployment or remote migration was performed.

## Branch integration: Droewgoem and mobile menu

- Integrated Droewgoem, its drawing interface and game assets, and updated
  mobile game navigation and shared Favored Question interactions.
- No new validation, deployment or remote migration was performed during
  this branch integration.

## Session close: Werewolves and Cookaloor

- Updated the Werewolves mobile layout and mayor nomination defaults.
- Improved Cookaloor Impasta kitchens, recipes, player rendering and tray
  indicators, and added cooperative map high scores to the lobby.
- Focused game tests, the frontend build and desktop/mobile browser checks
  passed during development. The server requires migration 0017 before deploy.
- No deployment or remote migration was performed during this close.

## 2026-12-06 Impasta refinement session close

- Merged frontend `4727569` and server `a753eaf` to `main`: automatic wins,
  ban attribution and item drops, tray stacking, black floor, overview and role UI.
- All 68 frontend and 646 server tests passed; both production builds passed.
- Both Workers were deployed and live endpoints verified before this close.
  No additional deployment or remote migration was performed during close.

## 2026-12-06 Impasta and favored words release

- Merged frontend `29f8383` and server `f65eddc` to `main`, removed merged
  branches, applied D1 migrations 0014–0016, and deployed both Workers.
- Focused game tests, frontend build, server typecheck and Worker dry-run passed.
  An older full frontend stylesheet test expects the previous Impasta UI.
- Production API health returned OK; both frontend hosts served the new build.

## 2026-12-04 Plenet merge

- Merged shared globe views, wrong/correct colors, and reviewer-controlled
  true/false questions (frontend `86f22aa`, server `8d0b8bd`).
- Validated the frontend build, focused server tests/typecheck, and browser
  interaction checks. No deployment or remote migration was performed.

This document records the frontend baseline for future implementation prompts.
It complements `README.md`; game-specific behavior belongs in
`src/games/<id>/README.md`.

## Baseline

- Branch: `feature/repository-handoff-2026-12-02`
- Base: `main`
- Latest local base commit: `1fc21fc`
- Sibling server branch: `feature/repository-handoff-2026-12-02`
- Worktree state is clean before future feature edits.

## Technology and entry points

- React 19, TypeScript and Vite 6.
- `src/main.tsx` mounts the application and loads shared and game styles.
- `src/App.tsx` owns authentication, hash routing, top navigation, modals and
  lobby/favicon state.
- `src/pages/` contains the hub, lobby, authentication, profile, statistics and
  administration screens.
- `src/games/registry.tsx` maps canonical game IDs to lobby components.
- `src/types.ts` contains lobby and API-facing frontend types.
- `src/styles.css` contains shared styles. Game styles belong in
  `src/games/<id>/styles.css` and are imported globally from `src/main.tsx`.

## Registered games

Blokus, Codenames, Dworf, Kin, Pass Time, Tetris, 31 Seconds, Werewolves,
Wordle PvP and Waar ligt dat land / Plenet are registered in the frontend.
Treat canonical IDs as protocol identifiers and preserve them across registry,
favicons, snapshots, results and statistics routes.

## Development commands

```powershell
npm install
npm test
npm run build
npm run dev
```

`npm test` uses the sibling server's installed `tsx` package. Install server
dependencies before running it.

## Development rules

- Work directly on `main`, without feature branches or worktrees; see `AGENTS.md`.
- Read `AGENTS.md`, `README.md` and the affected game guide before editing.
- Keep authoritative rules, permissions, snapshots and results on the server.
- Use the shared lobby structure, spectator panel, host controls and test-bot
  panel.
- Use `Person` for lobby identities with `isYou` and `disconnected`.
- Keep the top-left brand font as `Press Start 2P, Courier New, monospace`.
- Statistics use one shared `<select>`; do not introduce per-game buttons.
- Clear stale statistics errors and ignore superseded requests.
- Preserve display-account read-only behavior and hidden viewer state.

## Cross-repository feature checklist

For a new game or protocol change:

1. Update server rules and snapshots first conceptually, then both typed
   contracts.
2. Register and render the frontend lobby.
3. Add and verify favicon, hub styling, lobby styling, Chat tab/modal styling
   and statistics styling.
4. Add bot join spots, bot snapshots, manual turn selection and meaningful
   Autopilot behavior, or document why automation is not meaningful.
5. Wire per-player results and server aggregate definitions.
6. Run focused tests, the frontend build and browser checks for desktop and
   narrow layouts.

## Browser and service checks

Vite normally runs on port 5173 and proxies API/WebSocket traffic to the sibling
server on port 8787. Local migration and lobby state are separate from
production. Protected lobbies and temporary local state should be expected.

## 2026-12-02 Plenet UI handoff

- Plenet's hub lobby bar uses its purple-to-coral gradient, gold edge, translucent
  game badge and globe-inspired orbit decoration.
- The bar preserves the shared Join/Show and Close controls and stacks safely on
  narrow screens.
- The admin modal includes a scoped Plenet theme for the question editor.
  Country and language selectors and question cards use matching navy, coral,
  gold and cyan surfaces.
- The question editor uses a two-column card layout on desktop and one-column
  layout on narrow screens, with no horizontal modal overflow.
- Frontend validation passed: 29 tests and the Vite/TypeScript production build.

## 2026-12-02 Admin kick controls

- All game lobbies use host/admin-aware kick controls for seated players.
- The lobby Durable Object authorizes kicks for lobby hosts and administrators.
- Wordle PvP gained lobby player kick controls; its missing roster controls are now consistent with the shared UI.
- Blokus, Codenames, Dworf, Kin, Pass Time, 31 Seconds, Tetris, Werewolves and Plenet retain game-specific player presentation while using the shared kick action.
- Final validation: 29 frontend tests and the TypeScript/Vite production build passed.

## Release policy

Do not commit, push, merge or deploy on an implementation turn unless the user
explicitly asks. At the close-session signal:

1. Commit the work on `main` in each changed repository, after required validation.
2. Push `main` and document the final commit/status.

Follow the close-session procedure in `AGENTS.md`. Do not re-audit repository
history or rerun broad validation unless a close operation fails. Never deploy or
run a remote migration unless separately and explicitly requested.

## 2026-12-02 Finalization

- Admin kick controls and Blokus statistics changes were validated and merged
  into `main`.
- Feature and `main` branches were pushed to the frontend and server remotes.
- No remote migration or deployment was performed.
