# Kin frontend guide

This guide covers Kin-specific UI, data generation and interaction requirements.
The sibling server owns game state, validation and rules. For general setup,
testing and deployment, see the [project README](../../../README.md).

The Kin character draft separates draftable and undraftable characters, followed by one section per player's drafted characters. Cards wrap onto new lines within each section.

Setup does not show Building templates or Card templates galleries. Keep the actual setup board and claimed starting cards.

River setup selectors are blue when starting or continuing a river, and red when that placement ends it. The server predicts endings using the same rules as actual river placement.

Kin setup host controls omit the "Host controls & rules" heading, while retaining their controls. During a started game, hide the Test bots panel when no bots exist; retain it in the waiting lobby so admins can add bots.

Character cards show an ability in three parts: its name, its conditions in italics, and its effect. `abilityText.ts` takes the conditions from the start of the rulebook text and keeps their brackets: a cost in `[ ]`, a requirement in `( )`.

Claim a draftable character by clicking its card or pressing Enter/Space while focused. Draftable cards keep their archetype borders without an extra highlight outline.

Pick an available Kin by clicking its card or pressing Enter/Space while focused; there is no separate Pick button. Eligible cards enlarge and glow on hover/focus. Each card's top-right information button opens that Kin's rulebook page without picking the Kin.
Kin selection cards show the Gameplay description from their Kin document, followed by the core faction effect rendered with the shared card template in a compact, width-fitting layout.
After a Kin game starts, the site navigation defaults to collapsed. Its fixed arrow reveals the menu over the game header with a fast slide animation, without shifting the board. On mobile this control is a hamburger that opens the navigation directly; waiting lobbies retain normal navigation.
Buildings on the world and Ark boards open their blueprint card when clicked or activated with Enter/Space. Inspection is disabled during active board selection so building placement, movement, and other targeting keep priority.

After changing Kin card rules, run `node scripts/gen-cards.mjs` in `voedgoem-server` to regenerate the shared card data. Resource links in blueprint costs must be retained for resource icons; the server parses those links when calculating payments.

## User interface structure

All windows use the same paper, slab and card styles. Reuse these parts instead of adding new ones:

- `ui.tsx`: `Popup`, `Btn`, `Choices`, `PlayerChoices`, `ResourceTile`, `PickedSlots`, `Icon`, `InfoTip` and `PlayerBar`.
- `Cards.tsx`: `CardShell` draws the frame of every card; `GameCard`, `ItemCard` and `CourtCards` build on it. `CharacterCard.tsx` and `KinCard.tsx` draw those cards.
- `Boards.tsx`: the Phase, Building and Technology boards, as strips of cards.
- `Plane.tsx`: pan and zoom. Fitted boards only move up or down when a target needs to come into view.
- `MainGame.tsx`: the top bar, board tabs, players, court and action flow. Popups are placed outside `Plane`.
- `colors.ts`, `icons.ts`, `labels.ts`: shared colors, icon names and names of things.

`styles.css` starts its Kin rules with `&:not(#_)`. This gives them priority over the site-wide button rules. Icons and building pictures are in `public/images/kin`, fonts in `public/fonts/kin`. The hub bar shows `hub-world.webp` (desktop) and `hub-world-phone.webp`: pictures of a made-up board, rendered once with `world3d`. They do not follow later changes to the models.

A popup that a player must answer can be minimized to look at the board, and stays available as a button. The closed court shows only the top of each card; click it to open it. `Undo` in the top bar cancels an unsubmitted action.

## Kin Markdown rule DSL

The rulebook is authoritative for declarative card data. Use the following fields
instead of relying on prose for executable values:

- `Id`: stable kebab-case behavior ID. It must not change when display text changes.
- `Behavior`: registered server/card behavior ID.
- `Parameters`: comma-separated `name=value` values. Integers must be non-negative
  safe integers.
- `Phase`: `Discovery`, `Expansion` or `Control`.
- `Category`: technology category.
- `Target`: registered target type.
- `Effect`: registered effect type.
- `Cost`: resource cost or activation cost.
- `Gear cost`: technology research cost. Publicizing another player's technology costs `extra-gear` of the Publicize action more; your own is free.
- `Resource cost`: building cost.
- `Build Power cost`: building build power.
- `Garrison`, `Population`, `Army limit` and `Production`: building values.
- `Forbidden action(s)`, `Technology`, `Reward action`, `Reward amount` and
  `Reward resource`: law values.
- `Maximum duration`, `Break on attack`, `Penalty` and `Ban`: treaty values.

Free-text short descriptions and notes remain presentation/documentation text.
They must not contain the only copy of a numeric or executable rule. Every
behavior-bearing Markdown section should declare a stable `Id` and, where
implemented, a registered `Behavior`.

## Editing Kin starting setups

The **Starting setup** section of each `rulebook/12-*-kin-*.md` is the single source of truth for that faction's starting buildings, armies, technologies and special extras. Edit the Markdown, then run `node scripts/gen-cards.mjs` in the sibling `voedgoem-server` project. It validates the tables and generates both projects' shared data; do not edit the generated data or add faction-specific rules to the setup engine. Changes apply to new setups, not already placed pieces. Do not reorder or rename steps while a saved game's setup is in progress.
The in-game rulebook presents these setup tables as readable building and army instructions, not tables. Those instructions are generated from the same setup data, so edits do not need a separate prose update.

The building table runs from top to bottom, with one building per row:

- **Step**: a unique identifier for this placement, such as `village` or `village2`. Other rows refer to this identifier.
- **Building**: an existing blueprint ID, such as `village`, `worksite`, `university`, `the-ark`, or `the-great-tree`.
- **Location**: `world` to choose a tile, an earlier world step's identifier to choose a slice inside that building, or `ark-board` for one of the Ark's twelve internal slices.
- **Terrain**: comma-separated allowed world tile types: `ocean`, `plains`, `snow`, `desert`, `farmland`, `forest`, `mountain`. Use `-` for slice buildings. The normal ocean-conversion fallback still applies when no matching unbuilt tile exists.
- **Adjacent terrain**: allowed terrain facing a world-hosted slice, or `-` for no terrain restriction. Worksites must still face an existing tile without another tile building; Ark-board slices ignore this normal Worksite condition.
- **River**: `yes` requires a river touching the world tile; otherwise `no`.
- **Minimum distance**: minimum tile distance from existing tile buildings, or `0` for no separation requirement.
- **Road to** and **Road length**: an earlier world step and a positive distance. The new building must be exactly that far away and is automatically connected by that many neutral roads over land. Use `-` and `0` when no road connection is needed.
- **Dedication**: `yes` lets the player dedicate a starting village to a resource; otherwise `no`.
- **Placement**: `choose` asks the player to click a highlighted tile/slice; `automatic` takes the first legal option. Starting Universities remain `choose`. Steps with no legal placement are skipped, as in the normal setup rules.

For example, change the Wanderers' village **Terrain** cell from `snow` to `desert` to change their required starting terrain. Change the Ark Worksite's **Placement** from `automatic` to `choose` to let its player choose the internal slice, or its **Location** from `ark-board` to `ark` to place it on a slice of the Ark's world tile instead.

The army table controls **Army count**, **Strength**, and **Location** (a world building's Step). Armies are placed when that building is placed. Set count to `0` for no army, or add rows for armies at other starting buildings.

The existing **Claim the following technologies:** list controls starting technologies. The optional **Extra / Enabled** table supports `other-faction-treaties` (`yes`/`no`), which claims treaties from the other selected factions. Every faction also claims its own effect cards and faction blueprints, as noted in each setup comment.

Validate edits in the server with `node --import tsx --test scripts/kin-setup.test.mjs src/games/kin/kin.setup.test.ts`.

During a Kin game, hosts and admins have a **Host controls** option in the site menu, behind the hexagon menu button. Its popup contains the host controls, the testing tools and, for admins, the test-bot tools. The game fits the viewport without page scrolling.

Chapter transitions show the server's pending choices to the designated player and pause normal gameplay. Commonwealth displays party membership and leaders, the ten-step marker and donation target, and its ordered victory conditions with lord-attributed gold. Donation, Cautious Schemer ordering, and Oppose approval use dedicated responder panels; normal actions and passing remain blocked until the decision resolves. Oppose taps the selected Control source immediately, even when permission is later declined. Overthrow compares personal gold rather than lord-attributed victory gold. Commonwealth laws reward matching actions only for Commonwealth members.
Kingdom displays the Rebel and Kingdom law tracks, royal faction strength, direct vassals, and ordered victory conditions. During Council the King chooses the enacted law and its track; Revoke and Iron Grip let the player choose the specific law, with Iron Grip also requiring a destination track and normal Control-source payment.
A simplified game (`mode: "simplified"`) is a short game in New Dawn without characters: the setup skips the character step, and the server hands everybody the activation cards listed under `Simplified cards` in `02-setup.md`. There activation cards are the generals of a Battle; in the other game types only characters are. Cards that are only about characters are not handed out.

A short game is played in New Dawn, unless the host chooses another chapter in the lobby (`setOptions` with `chapter` and `leader`). The host then has to pick a leader among the seated players before the game can start. Such a game has a seventh setup step, `chapter` (`ChapterSetup.tsx`): it shows everybody the leader and the components that are handed out, and players place the neutral villages (Empire) or ruins (Exploration) there. The leader or the host then starts the first round with `beginChapter`.
Replacement Kin drafts retain the normal setup flow and mark collapsed Kin as unavailable.

Exploration makes Archeology Science public permanently and pauses ordinary actions, passing, and relic tapping while nine additional ruins are placed one at a time, starting with the first natural-order Kin and cycling (fewer if legal tiles run out). Existing ruins remain. Only the designated placer can click highlighted legal tiles on the world board. The victory panel shows placement progress, all remaining ruins, and server-authoritative court relic totals including tapped/preexisting relics and ultimate-lord vassal aggregation; vassals cannot win. At the end of Control, no ruins means the most relics wins, regardless of leftover treasure/relic blocks. A tie (including zero) awards the chapter leader even if not tied for most, or their ultimate lord if a vassal; cycles have no eligible winner. Normal Archeology continues and later ruins count. Cleanup clears all court relics and tapped counts, leaving world blocks and public Science. The authoritative rules are in `rulebook/11-5-exploration.md`.

Empire pauses normal play while the players place neutral villages one at a time on highlighted tiles; when no tile is free, the Emperor picks another player's village or city instead. `Empire.tsx` shows the placement progress and the authority standings, with vassals counted for their ultimate lord. The City States (`CITY_STATES` in `colors.ts`) own the neutral villages and their armies, but are not a player: they have no seat, court or turn. Unify and Surpress are Control cards with a target on the world board. The Neutral City blueprint is Public during this chapter and upgrades a neutral village you own. The authoritative rules are in `rulebook/11-4-empire.md`.

The top bar shows the round with the short victory goal (click it for the standings), the four phases as hexagons, what to click next, and Pass or Undo. Center the guidance for everyone, not only the active player; describe what to click rather than enumerating action cards. Local action selections share only a generic step (card, army, tile, building, technology, treaty, or form), never form contents or secret card choices; gameplay clears the shared step.

Court tabs are disabled when the selected player's corresponding section is empty. Characters includes activation cards, and Tactics & subterfuge includes hidden subterfuge cards when viewing another player. If the selected tab becomes empty, the court displays an available tab instead.

Court resources and player summaries show faction resources only for their Kin: Virtue for the Pride of Lumon, Influence for the Dynasty of Hanshu, and Tradegoods for the Seven Streams Syndicate. Authority is a different resource from Influence: every player has it during the Empire chapter.

Barter uses paper panels with separate give/receive sections, colored resource icons and accessible quantity inputs. Tradegoods conversion uses icon choices, and incoming offers summarize exchanged goods as chips.

Kin number fields use minus and plus buttons instead of browser-native spinners. They retain direct typing and keyboard arrows, and disable the buttons at their minimum/maximum bounds.

Only the Syndicate's side can contribute Tradegoods. The offer composer chooses which basic resource those become, including when requesting Tradegoods from the Syndicate. Switching trade partners clears the requested goods.

A Faction Treaty has a bar at the bottom with the core faction effect of its giver's Kin, in the color of that Kin (`PowerBar` in `Cards.tsx`). In the rulebook the bar shows the effect of another Kin every 5 seconds, and waits while it is pointed at.

A ban has a bar in the same place that says why its holder has it: whom they attacked, whose River Toll they refused, or which promise they broke. The server keeps this in the `reason` of the ban; bans from older saves have none, and then there is no bar.

A Promise Treaty always has a duration, like a Peace Treaty, and comes in two kinds. In the first the giver promises not to use an action card, or only not in a way that includes a player, card or resource (`avoid`: `{ action, includes? }`). The server (`promises.ts`) breaks the treaty when the giver uses that action, so there is no arbiter; the game warns the giver when they start it. The second is a text judged by an arbiter, who must be one of the players of the game. When its duration runs out the arbiter gives one last verdict; without an answer before the next Seasons Change it counts as kept.

Held treaties cannot be offered or requested in Barter. Create a new treaty through the directional treaty selectors, subject to the existing diplomacy requirements.

Click a character on either side of the Barter window to add it to the trade, and click it again to remove it.
Incoming Barter offers open in a modal with character and treaty cards grouped under their giver, including treaty terms. Closing the preview does not accept or decline; use View Barter offer to reopen it. Only the recipient can accept or decline.

The composer remains open until the server confirms the pending offer. A rejected
offer retains its draft and displays the server error; closing the composer
explicitly cancels the draft.

Lumon and the Ethereal cannot be offered or requested in Barter.

The barter partner buttons show each player with their Kin. The window says whether there is a Trade Treaty between you.

New treaties have separate **I give treaty to you** and **I receive treaty from you** selectors, each using the giver's diplomacy knowledge and the pair's treaty eligibility. Changing partners clears selected new treaties. Each resource shows the corresponding side's available quantity in parentheses; relics instead show tapped/total.

Relics show (tapped/total) in the court Resources tab and both barter sides. Only untapped relics can be bartered. During your turn in any phase, click your relic icon to choose an amount and one basic resource; confirming taps that many relics and grants that many resources without ending your turn. Relics untap at Seasons Change.

Temporary action forms (including Barter, the basic resources of a building, Reclaim, attack dice, Reinforce, and event configuration) open as large modal popups covering most of the viewport, outside the board's pan/zoom layer. Click the backdrop, press Escape, or close the popup to cancel the unsubmitted action. Optional action settings offer Continue to return to board selection. Existing court/board card choices and mandatory responses retain their existing locations.

Kin test bots default to **Force pass**. Host controls show the current mode separately from explicit **Enable force pass** / **Disable force pass** buttons. Disable force pass for **Normal play** to leave gameplay turns for manual control. Both modes automate setup when global Autopilot is on; with Autopilot off neither mode acts automatically. **Control bot whose turn it is** supports Kin setup and gameplay. Bots can only join before a game starts.

The Force pass button while controlling a bot uses that same persistent mode: enabling it passes the bot's current turn when it is on turn, even with Autopilot off. The mode stays enabled across phases until turned off from the bot's view or host controls. Further automatic turns still require Autopilot.

### Messages

Results and announcements come from `snapshot.resultMessages`; `useMessages` in `messages.ts` keeps the ones a player closed in the browser. A new message never replaces one that is still open. A Battle you fought opens as a window, one at a time; all others are stacked at the top, with a button to close them all from three on.

### Hotkeys

Every action and event card has a hotkey (`ACTION_KEYS` in `hotkeys.ts`), unique within its phase and shown on the card. A new action card needs a key there; `hotkeys.test.ts` fails without one. The list to the right of the tiles (`HotkeyPanel.tsx`) lies on the plane of the World board: it moves and zooms with it, and is only visible when it is dragged into view. While it is in view the board does not move to a target by itself. It shows the actions of the current phase, greyed out with a reason when they cannot be used. Clicking an action card starts the same flow as its key. Hotkeys work on every board, but not while typing or while a window is open.

Players drag the characters and activation cards of their own court into another order (`useReorder.ts`; on a touch screen by holding a card first). The order is kept in the browser per game, and is not sent to the server or shown to others.

An action taps the leftmost suitable card in your court by default. Pressing its key again loops to the next card, or to the next combination when power is pooled (Build, Demolish, Revoke, Iron Grip); a combination never holds a card that is not needed. Clicking a card in the court uses it, or leaves it out if it was chosen. The chosen cards are shown next to the mouse, and match the power of the building or tile under it.

A second list holds what else the action needs: buildings (greyed out when they cannot be built), or a technology, treaty, law or player. While it is open, its keys go before those of other actions. Buildings are then placed with a click on the map; the other choices are marked first, and used with Enter or a second click. Actions and events without a target also wait for Enter. Extra choices with a normal value, such as how Recruit is paid, have the number keys. Escape does the same as the button at the top: Undo while an action is set up, and Stop during a Move.

The space bar presses that same button while it is about passing: Pass on your own turn, and Force pass or Stop passing on somebody else's. While an action is set up it does nothing, so that a choice is never lost by accident. Just like a click, it is ignored for a moment after the label of the button changes.

Eligible characters and activation cards glow while an action is set up. Character-targeting ability forms also show clickable character cards.

Board buttons glow while a choice is needed on that board. Court tabs get the same glow when the choice is a card in your court.

The card boards start at the full width between the board tabs and the players; the world board runs under them. Reset returns to this view. Each board remembers its view while switching boards. When a choice is needed and none of its targets is visible, the board moves a target into view: the world board in both directions, a card board only up or down.

Each phase is one strip with its cards. The active phase has its full color; the others are faded and smaller. Action cards in courts lie in the strip of their phase, with a border in the color of their Kin. An enacted law gets its own strip.

The World and Ark boards are 3D: `useBoard3D.ts` puts a three.js canvas behind the board's SVG. The SVG stays the only thing that is clicked, focused or read out; with 3D on (`.is-3d`) its tiles, rivers, buildings and blocks are invisible but still clickable, while the numbers on the army banners, dedications and selection highlights are drawn by it on top. Hovering or focusing a building shows its blueprint icon on it. Armies are 3D banners (`BANNER` in `geometry.ts` places both the cloth and its number); several on one tile stand side by side, tired ones are darker, and embarked ones stand in a boat. Without WebGL the SVG draws the flat board. `TILT` in `geometry.ts` flattens the SVG by the same factor as the camera angle, so both always line up; change the angle only there.

Ruins, treasure and relic blocks stand in a front corner of their tile (`blockSpots` in `geometry.ts`, used by the SVG and the models). They never change how the tile is drawn: scenery in the same place is left out, all the rest stays. The models live in `world3d/`: `tiles.ts` (terrain, rivers), `buildings.ts` (one function per building, with roofs and rims in the owner's Kin color), `describe.ts` (turns the snapshot into what to draw), `scene.ts` (camera, light, shadows). There are no model files: everything is built from simple shapes. A new building in the rulebook needs a model in `buildings.ts`; `models.test.ts` fails until it has one, and players see a plain house. three.js is loaded on demand, and a frame is drawn only when the board or the view changes, or while something moves.

Each card board has its own backdrop color with a hexagon pattern; the area around the world board is a slightly darker ocean color.

### Animations

Animations never hold up the game: the screen already is in its new state, and an animation only shows how it got there. Any click or key finishes everything that is moving and also does what it was meant to do. `motion.ts` keeps the list of what moves (`track`), moves elements of the page (`play`) and holds the setting of the player: Full, Quick (twice as fast) or Off, changed with "Animations" in the top bar and saved in the browser. Without a choice it is Off for who asks their system for less motion.

There are three layers, and all of them use `Timeline` (`timeline.ts`) for their steps:

- The board sees most changes itself. `BoardScene.update` compares the new board with the previous one (`world3d/moves.ts`): armies hop, sail, land, fall, jump when they grow and stagger when they shrink; buildings rise and crumble; new tiles and rivers drop into place. Every army is a `Banner` with waving cloth and its own number; the outline to click belongs to the SVG layer and follows through `shifts()`. The first board, another map and more than six changes at once are shown without animation. The flat board without WebGL does not animate.
- `moments.ts` compares two snapshots and lists what the board cannot know: cards that were played, accepted barters, signed and broken treaties, council votes, harvests, explored ruins, battles, phases, a new world, a collapse and a victory. It only uses what every player may see. `cueOf` turns that list into a `Cue` for the board: who charges, which tile turns over, where lightning strikes, and how long to wait until a card has landed. The server helps with `card` on notices, `votes` on council results and `army` and `smite` on battle reports; without them those animations are left out.
- `Shows.tsx` plays what lies over the page, one after the other, and the short texts above tiles. `Stage.tsx` covers the page for a few seconds with a board of its own for the three big moments: the world is made, a Kin collapses, somebody wins.

Who fought a battle first sees the report with the dice (`Battle.tsx`). The board waits (`hold`) and shows the clash when the report is closed. `TurnBanner.tsx` waits for the shows.

The light follows the phase (`world3d/light.ts`): dawn, day, noon and dusk. The colour of the sea around the board is in `styles.css`. Movement of the whole board, waving flags and turning tiles are worked out on the graphics card (`world3d/shader.ts`), with the attributes `mark` and `sway` that `Builder` adds to every shape.

Background life (`world3d/life.ts`: smoke, glittering water, clouds and birds, and the wind in flags and banners) never stops, so it has its own switch in the top bar. It starts switched off for who asks for less motion, draws at most 30 pictures per second, and comes to rest by itself on a computer that cannot keep up.

A new animation has to use `perform`, `play` or `track`, so that a click can skip it.

Clicking a tile, or a block or army that cannot be picked, shows its terrain, the blocks on it (Ruins, Treasure block, Relic block), row and column (`TileNote.tsx`) until the mouse moves. Tiles have no hover text.

Board navigation order is World, Phase, Building, Technology. Each tab has its own color; the open board has a white border and sticks out.

Player entries use their Kin color. The active player glows; the inspected player has a white border. The bottom bar takes the Kin color of the court that is shown, and always contains its resources.

Tapped cards rotate upright and return to normal size on hover. Board text is not selectable while panning, but input and textarea text remains selectable.

Victory standings appear only on World, in an always-open paper panel to the left of the board. Gold cells identify sole leaders; the footer shows areas led against the victory requirement.

The Ark's two building tiles sit below the World board, with a muted Archive-grey background, Kin-colored border and no visible title. Each tile supports six slice buildings, one per edge, regardless of build conditions. Smith discounts apply only within the same Ark tile.

The Event track also previews events granted by unresearched technologies as disabled cards, with the required technology in their tooltip. Research replaces the preview with the actual event card.

The shared technology board keeps Public and Research as continuous panels with Construction, Science, Combat (including Greater Army Strength), Active, Movement, Diplomacy, and Steampower rows inside. Each category fits six technologies per row. Player technology boards sit below the shared tracks, two side by side, with six technologies per row and no categories.

Building links throughout the game and rulebook show their blueprint icons (or their shape symbol when no separate icon exists), with a pale backing and shadow for contrast. These icons come from the building headings in the rulebook, including faction buildings.

Rulebook chapter tabs use the chapter markdown's case-insensitive `Color:` metadata, with contrasting text and the existing selected-tab outline.

Kin draft cards and individual Kin rulebook pages share the supplied artwork from `../../../../voedgoem-server/content/kin/kin-image/`. Copy the current top-level WebP files (not the archived `old/` variants) into the frontend repository's `public/images/kin/`; the shared mapping in `KinCard.tsx` handles differences between Kin IDs and artwork filenames. Keep the full image visible without cropping.

The building, technology, and phase boards include a section for every player's privately known blueprints, technologies, and actions respectively. These cards are no longer displayed in the court menu; passive faction effects remain there. All claimed events stay on the shared Event track. This is a display organization only: ownership, knowledge, and activation permissions are unchanged.

The shared building board has Public and Locked tracks. Each track keeps all its buildings on one unwrapped line without an internal scrollbar; use board pan/zoom to navigate. Locked blueprints display their required technology and cannot be selected for building. Researching that technology removes them from Locked and places them on the researching player's building board; publicizing moves them to Public.

Player building boards use two columns with thin light-brown dividers instead of outer borders.

Worksites adjacent to plains use the Rice Field icon 🌾 rather than the default worksite icon.

## History, saving and loading

`History.tsx` fills the top menu's History tab once a game has started. It shows `snapshot.history`, newest first, with a player filter. Lines come from the server (`history.ts` there). `{id}` in a line stands for a player; `secret` is only shown to the player of the line.

Everybody except display accounts can save and load. The Save button asks `GET /api/lobbies/:id/save` for the whole game (`saveData` in the server's `saves.ts`); `saveFile.ts` turns that into readable JSON and downloads it. The game is not in the snapshots, because it made every update larger for everybody. Nothing is stored on the server and there is no autosave. This was the user's choice, and so was a fully editable file that shows the secrets of all players.

In the file players are `@name`, tiles are `row 5, column 6` and the board is a letter map. New state fields end up in the file by themselves; a new field that holds a tile number needs its key in `TILE_KEYS` to be readable. `saveFile.test.ts` saves and loads games in every mode and chapter and compares them with the original.

Loading reads the file in the browser, asks who takes each seat, and sends the game to `POST /api/lobbies/:id/load`. The server checks it and replaces the game for everyone.

## Subterfuge cards

Nobody else may notice that a player could play a subterfuge card, so the choice is always part of an answer that they give anyway:
a secret button in the Barter form, in the received offer (`SecretCards` in `Treaties.tsx`) and in the Defend window.
`subterfuge.ts` repeats the barter conditions of the server; change both together.

**To fix later:** Retaliation does not follow this rule yet. When somebody holds it, the others see "Waiting for a possible response",
which gives the card away. See "Subterfuge cards" in the [server guide](../../../../voedgoem-server/src/games/kin/README.md).
