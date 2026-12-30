# Pass Time frontend guide

Pass Time is the Clockhouse theme reference: dark green surfaces, a brass and
enamel clock dial, a bronze hand, gold accents and Libre Caslon type. The hub
bar, statistics, Admin and chat use the same colors. Scope its styles to the
game so shared controls and other games retain their own appearance.

## Files

- `Lobby.tsx`: picks the screen, and holds the lobby and deliberation.
- `Game.tsx`, `Results.tsx`: the running game and the results.
- `Dial.tsx`, `layout.ts`: the clock and the positions on it.
- `rules.tsx`: each rule's symbol and its text. A new rule needs both.
- `ClockEditor.tsx`: the admin's editor, opened with **Edit clocks**. Rules are
  picked by symbol, with the selected rule's name and text below.
- `HostMenu.tsx`: **Host controls** in the top bar (`#pass-time-host-slot` in
  `App.tsx`), with Return to lobby (deliberation) and End game (play)
  for the host, and the shared test-bot panel for admins.

## Design rules

- The top bar starts folded away on every screen size. The menu icon at the top
  right slides it over the page without moving the game.
- Rules on the dial are symbols only, turned towards the middle. Hover, tap or
  focus shows the text.
- Extra rules for the whole clock go in the middle of the dial. The three
  standard rules are small text at the bottom right.
- The dial shows no segment numbers or totals. The server's end message says
  "the red segment" and `outcomeSegments` tells which ones to color. Only with
  several red segments does each get a number, which the messages then use.
- The results open one segment at a time, clockwise from the hand: its cards
  turn, then its verdict appears on the dial and in the list. The outcome
  and hands follow after the last one. After a reload everything shows
  at once. The server sends the verdicts as `outcomeBySegment`.
- The results list every broken rule. A game that ended before the last card
  lists only the rule that ended it.
- With a card selected, segments that do not take it are grey. The server sends
  them as `openSegments` on each card in the player's hand.
- Other hands show card backs in their real color, never a value or a count in
  text.
- The order of play is a numbered list with arrows, read down the first column
  and then the second. Players in one row share a hand, so 12 players need six
  rows. The current player is gold and the one after them is marked "Next".
