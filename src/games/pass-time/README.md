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
- `ClockEditor.tsx`: the admin's editor, opened with **Edit clocks**.
- `HostMenu.tsx`: **Host controls** in the top bar (`#pass-time-host-slot` in
  `App.tsx`), with End game for the host and the shared test-bot panel for admins.

## Design rules

- Rules on the dial are symbols only, turned towards the middle. Hover, tap or
  focus shows the text.
- Extra rules for the whole clock go in the middle of the dial. The three
  standard rules are small text at the bottom right.
- The dial shows no segment numbers or totals. The server's end message says
  "the red segment" and `outcomeSegments` tells which ones to color. Only with
  several red segments does each get a number, which the messages then use.
- The results list every broken rule. A game that ended before the last card
  lists only the rule that ended it.
- With a card selected, segments that do not take it are grey. The server sends
  them as `openSegments` on each card in the player's hand.
- Other hands show card backs in their real color, never a value or a count in
  text.
- The order of play is a numbered list with arrows, read down the first column
  and then the second. Players in one row share a hand, so 12 players need six
  rows. The current player is gold and the one after them is marked "Next".
