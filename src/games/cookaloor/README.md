# Cookaloor

## Interface

The lobby, orders and results share one idea: paper tickets on a steel rail. All of
it lives inside `.ck-ui`; lettering uses Mystery Quest, with `Balloon.tsx` for the
outlined text. The site's `voedgoem` brand keeps its own font.

- Lobby (`Waiting.tsx`): every chef has a ticket, empty places are open tickets.
  Spectators join on the first open ticket (versus: one for Red, one for Blue) and
  are listed by name and avatar at the top right. The counter below holds the mode,
  the kitchen and the order slip. Guests see the same counter, locked. If the round
  cannot start, `startProblem` puts the reason above the grey start button.
- The kitchen preview slowly moves up and down, unless the device asks for less motion.
- Test bots sit in the shared Host controls menu in the top bar, in the lobby. During a game that menu has Abort game and the bots' Autopilot switch, and the top bar has a **Control bot** list.
- Desktop game: a sidebar with the status and the orders, two to a rail. In versus,
  Red has the left side and Blue the right.
- Phone game: small order tickets over the kitchen, visible from the start. The button
  at the top right hides them; tapping a ticket lists its ingredients. In versus your
  own orders come first. Only the tickets catch taps.
- Versus lobby (`Teams.tsx`): Red's rail on the left, Blue's on the right. The host drags a ticket (mouse, touch or
  the arrow keys) to the other side to switch that chef's team.
- Results (`Results.tsx`): one ticket for co-op, one per team in versus with the
  winner hanging lower, and one per chef with their role in Impasta.

## Rendering

- Every start shows the original `effects/start/3.png`, `2.png`, and `1.png`
  over the kitchen, each for 1.5 seconds (4.5 seconds total). The server's
  fractional `countdownSeconds`
  synchronizes players and spectators; the overlay disappears at zero.
  All three images load together, scale to the kitchen viewport, and expose
  the current number as a live status. Keyboard input is disabled and the
  overlay blocks board input during the countdown; the server also rejects
  premature actions.
- On desktop, game time, cooperative score and lives appear above the orders. Lives use the original full/empty heart images (three
  slots); versus mode shows each team's hearts separately. Difficulty and the
  held-inventory summary are not displayed.
- On mobile, a small bar between the two buttons keeps time, score and lives
  in view (`MobileStatus.tsx`). Tapping it opens or collapses the details.
- Orders turn orange from 30 seconds and red and pulsing from 10 seconds before
  they expire. Results show wrong dishes and expired orders, and mark a new
  cooperative high score.
- Space and Enter act once per press, without a direction: the server knows the
  newest one. Mouse and touch still send theirs. Holding the pointer walks to the
  tile and stops there. Only the first finger controls the chef.
- The site-menu toggle travels with the menu's bottom edge as it expands or
  collapses, including changes to the mobile navigation height. It remains
  accessible while the collapsed menu itself is inert, and directly opens the
  navigation as a hamburger on mobile.
  There are no bottom-left movement/interaction buttons. Arrow keys/WASD,
  Space/Enter, and direct board mouse/touch controls remain available. Board
  controls support all eight movement and interaction directions.
- Cookaloor form controls use black text and light native controls so themed
  forms remain readable.
- Refreshing or reopening a running game reconnects without ending it. The
  host and admins have **Abort game** in Host controls in the top bar; only
  confirming it sends `abort`. Everyone keeps the normal Leave link.
- Plated hand-ins show the original thumbs-up/down submission artwork at the
  submission counter for 1.7 seconds, above the kitchen and characters without
  intercepting input. Successful cooperative rewards show the exact awarded
  points in white, black-outlined Tahoma, matching the original game. Versus
  uses image-only feedback, preserving its existing no-points scoring.
  The server supplies unique submission IDs and remaining lifetimes, so
  simultaneous submissions are separate and repeated snapshots do not restart
  feedback. Artwork preloads when the board mounts; local CSS expiry also hides
  a badge if updates stop. Refreshing shows only still-active feedback.
- Movement is interpolated over the 100 ms snapshot interval without extrapolation.
- Black walkable kitchen tiles render as black floor, including where they
  overlap the floor artwork from the preceding row.
- Display accounts and Impasta spectators see a centered overview fitted to the whole kitchen, including
  every chef. Players, including banned Impasta chefs, retain their following camera.
  The overview resizes with the viewport. The display QR code is hidden during the game.
  Avatar canvases redraw when their pixel dimensions change.
- Impasta's following camera renders the kitchen and characters 25% larger than
  the other modes. Its centered viewport is clipped to at most eight tile widths
  by eight tile heights, including for banned chefs; smaller screens can show less.
  Display-account and spectator overviews remain fitted to the whole kitchen.
- In every mode, floor stacks can make a moving player slip. The server slides
  and locks them for two seconds; the whole character and held stack tilt and
  return upright in sync with the remaining slip time for players and spectators.
  The counter body mask is disabled while slipping so the entire body stays visible.
- Character models and held items are 10% larger than the previous rendering
  (115.5% of the original game scale), including the minimum avatar size.
  Collision sizes and ground-item artwork are unchanged.
- Each character's body, head/hat and skin hands share one stacking group.
  Groups are ordered by current interpolated Y (then player ID to break ties),
  so every visible part of a lower character covers an upper character.
- Floor and counter tiles render behind character groups. Foreground counter
  rectangles below the player's center row are cut out of the body layer only;
  counters in the center row stay behind the body. Heads, hats and skin hands
  always render over blocks without promoting the torso or escaping
  whole-character Y ordering.
  Counter cutouts use the same 4/3 tile height as the displayed images and
  account for canvas overflow. Consecutive counter cutouts are merged to avoid
  even-odd clipping holes in their overlapping image regions.
- The shared avatar renderer splits face artwork at source Y=330 only when a
  single face region is requested; normal full avatars retain both regions.
- Held objects use the original eight directional holding offsets. Every
  ingredient is drawn in stack order, including duplicates, with larger tools
  underneath and direction-dependent pan rotation. Sizes and stack spacing
  scale with the character. The holding anchor accounts for the contained
  avatar canvas and its shared vertical offset.
- Held stacks are separate, unclipped children of the character's stacking
  group: behind its artwork when facing upward, in front otherwise. They stay
  visible over counters without escaping whole-character Y ordering.
- Held and ground processing bars have rounded outlines and fills and sit close
  above their stacks, scaling their positions with the artwork. They use the
  server-provided duration. Carried stacks retain progress but never advance.
- Held and ground stacks share `ItemStack.tsx`, preserving all ingredients,
  duplicates and larger tools. Ground placement uses the original floor/counter
  height difference and scales artwork/stack spacing with the board cell. Items
  on rows below a chef render in front of the whole chef; same-row items stay behind.
- An empty held plate collects ingredients from a tool on a tile, leaving that
  tool behind. Using a clean plate on trash turns it into a dirty plate.
- Placing ingredients on a chopping board starts server-owned manual processing.
  The original eight knife frames loop only while `processingActive` is
  true. Movement interrupts chopping, retains partial progress and hides the
  knife animation. Ground progress uses the server's `progressMax`; completion
  replaces the ingredient using the generated transition rules and removes the
  effect. Picking the item up and replacing it resumes an interrupted chop.
- Sinks wash a placed dish while its owner stays stationary (currently four
  seconds). Washing has the original eight-frame effect and shared progress UI.
  Furnaces cook unattended, repeatedly applying JSON transitions every eleven
  seconds until failed/burned contents become `poop`. The three original fire
  images animate behind cooking stacks. Pickup pauses every type of processing.
- The co-op lobby shows the selected kitchen's global high score and the chefs who set it. It refreshes while visible; bot-assisted games are excluded.
- Plate dispensers start with one dirty dish. Plated submissions consume their
  stack and queue a dirty dish at rotating dispensers; each queued return adds
  one dispenser charge after ten seconds. Each available charge draws a dirty
  plate on the dispenser, not a numeric badge or a separate ground item. Plates
  use the original 54px tool size at 64px tiles, centered horizontally at
  `tileHeight / 3 - toolHeight / 3`, with each extra plate raised by 6px.
  An empty dispenser has no plate artwork; an accessible label retains the count.
- Recipe-log ingredients stack vertically at the same X coordinate, first
  ingredient at the bottom and later ingredients drawn above it, including
  duplicates. The overlap follows the original `drawRecipesLog` proportions;
  ticket height grows with the stack on desktop and mobile.

## Impasta mode

- Hosts can select Impasta in the lobby and set a whole-minute timer from 1
  to 30 (6 minutes by default). Impasta needs 3 chefs; every mode seats 20.
- The host can choose Hell's Kitchen (default) or Cubicles. Each has one serving
  tray per order, starting with a clean plate; unused tray spots are tables.
  Both have a ban button; Cubicles has no trash.
- All chefs see the same six shared recipes, one of each difficulty from 1 to 6,
  regardless of player count. The sidebar shows the remaining time, the viewer's
  role, the orders and the banned chefs' names without their roles. The role
  starts hidden; tapping its ticket reveals or hides it. On phones it is in the
  opened status bar. Meals on serving trays use the
  usual full-sized counter stack artwork.
- During the start countdown, a ticket shows each player's own role;
  spectators do not get one.
- Take a clean plate from a serving tray, complete and plate each order, then
  return each meal to its own serving tray.
- A correctly plated, still-needed order shows a small, slightly transparent
  persistent thumbs-up and locks its tray against pickup or additional items.
  The matching recipe in the sidebar also shows a thumbs-up; duplicate orders
  are marked individually. Incorrect meals remain editable.
- Good Chefs win automatically when the trays contain exactly the required
  plated meals. Incorrect or incomplete meals can be corrected; imposters win
  if time expires first.
- Double-clicking or double-tapping the ban button sends `banButton: true`, so it
  works from any position within reach. Someone who cannot ban sees a message.
- Every viewer sees a red ban sign above the head of each banned chef.
- During a game, error messages float over the kitchen for 5 seconds and never
  move the board or catch clicks.
- Good Chefs can ban one chef each using the physical kitchen-ban button;
  imposters cannot ban. Opening or canceling the selection does not consume
  the ban; only a successful ban does. Banned chefs remain visible and walk 15% slower,
  but cannot pick up, hold or use items or interact with stations; their roles are
  revealed. Admins can still select banned bots to control their movement.
  Their held items drop on the nearest
  empty floor or ordinary counter not occupied by another chef; a ban is
  rejected if no such tile is available. Every order stays required, even if
  its chef is banned; removing all imposters does not end the round.
- Results show the Good Chefs' remaining time, reveal all roles and orders, and
  name the chef who banned each banned player. Older rounds without recorded
  remaining time show it as unavailable; missing ban attribution is unknown.

Validate with `npm test`, `npm run build`, and the focused depth tests:

```powershell
node ..\voedgoem-server\node_modules\tsx\dist\cli.mjs --test src\games\cookaloor\depth.test.ts
node ..\voedgoem-server\node_modules\tsx\dist\cli.mjs --test src\games\cookaloor\held-items.test.ts
```

Visual regression checks must cover heads, hats and hands over a counter, body behind that
counter, overlapping characters both within one tile row and across rows, and
held tools/stacks in all eight directions (including above a counter).
