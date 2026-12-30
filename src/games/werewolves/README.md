# Werewolves frontend guide

The game takes place in a snowy village: every player is a house around a fire
(night) or a bell (day). A GM guides the game through setup, night and day steps.
The sibling server owns the step queue, validation, role visibility and outcomes.
Never infer hidden roles or eligibility in public UI: everything on the screen
comes from the viewer's own snapshot.

## Files

| File | Contents |
| --- | --- |
| `Lobby.tsx` | Entry point: the rules button with the lobby or the game |
| `LobbyScreen.tsx` | The lobby: seats, people, game setup |
| `Game.tsx` | The running game and the results, for players, GM, spectators and displays |
| `GameMaster.tsx` | The GM's script, controls per step, history and confirmation |
| `choice.tsx` | `useStepChoice`: what a player or the GM can choose in a step |
| `houses.ts` | What each house shows; decides what is public and what is secret |
| `Village.tsx`, `marks.ts`, `art.ts` | Drawing the houses, their marks and the landscape |
| `opening.ts` | When the sunset or sunrise plays that opens the page |
| `Scene.tsx` | Sky, sun and moon, nightfall and daybreak, layout widths |
| `panels.tsx` | Rules, Chronicle, role card, Moon card, private results |
| `logic.ts` | Texts and rules of the screen, without React |

## Village

There are six house drawings. `houseShapes` gives each player one that stays the
same when seats move. Up to 18 houses fit on a desktop; on phones the oval grows
down the page. Public marks always show: mayor's banner, smell, death, out of town,
ghosts, lynch votes. Private marks (lovers, imitation, cut throat, results of a
check) show only to the GM, or to a player who revealed their secrets. The role bar
has the colour of the role's faction: yellow for villagers, red for werewolves,
moon white for neutral. It stays, muted, when the player is dead.

Glow of a house: yellow can be chosen, orange can be chosen and someone else in the
pack chose it, red is your own choice (green by day). During the lynch vote, spared
houses are smaller and a faded green, and the others bigger, and the bar shows
who spared whom (`SpareChain`).

## Choices and secrets

The bar at the bottom says what happens now. It turns red with a question when the
player has to act. Players choose by picking a glowing house, and can clear their
choice until the GM confirms.

**Reveal secrets** shows the role card and everything private. While secrets are
hidden, a secret turn only says "Choose a player" and every other living player's
house glows, so that a bystander cannot read the role from the screen. Private
results and the lovers' meeting say "There is a message for you" until the player
reveals their secrets. A new private step must be added to `SECRET_STEPS` or
`PRIVATE_RESULT_STEPS` in `logic.ts`. Display accounts never show private facts.

A new step kind needs its texts in `STEP_TEXTS`, and a place in `pickLimit` if a
player is chosen by picking a house.

## Game Master

The script lists the current step and what comes next. Completed steps and the steps
of the next day or night are in lists that open with a click; the completed ones also
open when the GM looks back at one of them. Picking a
completed step shows its choices and a way to go back to it: everything after it is
undone and played again. The GM sees who voted for what, can record a choice for
each player, or decide for the step.
Up to three possible answers are buttons beside each other; more become a dropdown
(`StepAnswers` in `choice.tsx`). The GM cannot continue while a required private
result has not been acknowledged.

The Big Bad Wolf passes unless an attack is chosen. The lynch result shows exactly
what confirming does: the target and role reveal, a Fool's victory, a possible Judge
intervention and the following steps. Undrafted roles in the pool produce a GM-only
pretend step.

## Lobby

Admins and the GM pick a house or a name to select that person; the bar then offers
the actions: move a seat, make Game Master, remove. Changes to the game setup count
only after **Save setup**. After **Return to lobby** the seats and their order remain.

Opening the lobby or a running game plays a sunset of `OPENING_SECONDS`, or a sunrise
when it is day: `useOpening` puts `opening` on the scene and the stylesheet does the
rest, on the real elements. It plays once per visit, not when a game starts or ends or
when controlling a test bot. Any click or key ends it, and the page works while it
plays. With reduced motion it does not play.

## Day and night

Nightfall and daybreak take `TURN_SECONDS`. The colours are registered custom
properties in `styles.css`, so that they change gradually. The page's
`data-ww-time` and `data-ww-turning` attributes drive them. With reduced motion the
change is immediate. The results are at night when the werewolves win.

## Layouts

Above 1100px there are columns beside the village. Below that, the bar sits above
buttons that open the cards, the Chronicle and the GM's script. The GM's bar
(`GMBar`) holds all controls of the current step; it scrolls inside when there are
many votes, and can be folded by its title to see the village. The explanation of a
step is closed there until the GM opens it, and then stays open for the next steps. The test bots and
**Abort game** are in the shared **Host controls** menu in the top bar, which is inside
the hamburger menu where there is one (700px and below). At 760px
and below the village is an upright oval. There is no horizontal scrolling, buttons
are at least 44px high and text inputs use 16px type or larger.

The statistics window is the shared `StatsPage`, styled near the top of `styles.css`.
Its tiles and columns are found by the `data-stat` key of the server's statistics; on
phones the role columns show only their symbol. The chat window is the shared
`ChatPanel`, styled there too; `data-own` marks the reader's own messages.

The bar in the hub is at the top of `styles.css`, with its drawings in
`public/werewolves/`.

When changing these flows, test the GM, affected player, unrelated player, spectator
and display views at 320px, 390px, 760px and desktop widths, with long names and a
full village. Use isolated fixtures rather than taking actions in a live game.
