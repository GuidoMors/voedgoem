# Werewolves frontend guide

The game is guided by a GM through setup, night and day steps. The GM sees
upcoming steps and can record or adjust eligible player choices before
confirming the current step. The Previous and Next controls show completed
steps from history. The GM can replace a replayable confirmed choice and
apply it retroactively; later steps are replayed and old date-specific effects
do not leak into a later day. Private acknowledgement, pretend and determined
lynch steps remain non-editable.

Mayor nominations start with No selected for every eligible player. Players
and the GM can change those selections before the GM confirms the step.

Private results and prompts are visible only to the intended player and GM.
Where a step requires acknowledgement, the player or GM can record the
response and the GM cannot continue until it is confirmed. Undrafted roles
that are in the role pool can produce a GM-only pretend step, with no player
action or effect; roles outside the pool are skipped.

When a seated player has an active prompt, the prompt card is rendered above
the game header and remains sticky near the top of the screen. It has a
gold-toned glow so action-required prompts are immediately visible on desktop
and mobile.

The Big Bad Wolf control starts in the Pass state. Selecting a player activates
the ability; confirming an untouched step does not reveal or activate it.

GM step history is presented as labeled choice cards. On mobile the history
prompt, choice name/value pairs and navigation stack vertically, with 44px
navigation targets and no horizontal overflow.

The lynch-result GM panel shows the exact outcome: the target and role reveal
status, death or Fool individual victory, possible Judge intervention,
death-triggered abilities and the following steps. Normal players and display
accounts do not receive this GM-only forecast.

After **Return to lobby**, the existing village seats and their seating order
remain. Match roles and match state are cleared, so the previous players can
configure and start the next match together.

The village shows public death and reveal information. Lovers and Wolfchild
imitation relationships are always visible to the GM, but players see their
own relationship indicators only during the relevant meeting or acknowledgement
step, or while viewing their secret role. A private Throatcutter victim may see
a red broken border only with secret information enabled; the GM always sees it.
Display accounts and unrelated players receive no Throatcutter reveal. A victorious Fool is publicly revealed and
out of play without being recorded as dead.

`Lobby.tsx` renders the village, player actions and GM controls; `types.ts`
describes the frontend snapshot. The sibling server owns the step queue,
validation, role visibility and outcomes. Never infer hidden roles or eligibility
in public UI: use the appropriate viewer-specific server snapshot.

When changing these flows, test GM, affected player, unrelated player and
display views, including required confirmations and historical navigation.
Use isolated fixtures rather than taking actions in a live game.

## Mobile layout

Game styles live in `styles.css`. At widths up to 760px, the village seats
form an oval that fits the screen and grows down the page as seats are added.
There is no horizontal or nested village scrolling. Role visibility
and the lover, imitation and throat-cut indicators use the same server snapshot
and conditions in both layouts; a player can also see their own role on the
mobile table while their secret role is shown. At hamburger-menu widths, the
rules button is an accessible info icon beside the menu.

Mobile setup uses a compact two-column role picker, with single-column
settings and rules descriptions. Connected/offline pills appear below player
names in the mobile lobby. Buttons and text inputs have at least 44px
touch targets; text inputs use 16px type to avoid focus zoom. GM choices wrap
within the screen, and the confirmation summary appears before its button.
The GM's current-step controls appear below the village, followed by upcoming
steps and public events. Upcoming steps start collapsed and expand without a
height limit. Check 320px, 390px and 760px layouts with long names and a full
village, including GM, player and display views.
