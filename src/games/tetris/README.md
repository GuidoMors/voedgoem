# Tetris frontend guide

Players start as spectators and join free-for-all or a team in the waiting
lobby. The host picks free-for-all or up to eight teams, can shuffle teams and
can turn on battle mode (not with one shared team). Joined players can press
Spectate to give up their seat, only before the game starts.

The server simulates every board; see the sibling server's Tetris guide for the
rules. In free-for-all each player has their own board with the same piece
order. Team members share one board, ten columns wide per member, with an entry
lane each.

## Files

- `Lobby.tsx`: waiting, playing, watching and results views.
- `TetrisPlayer.tsx`: a free-for-all player's board. `predict.ts` applies the
  player's own key presses at once and replays the unconfirmed ones on top of
  every snapshot, so controls do not wait for the server.
- `TeamPlayer.tsx`, `TeamBoardView.tsx`: the shared team board. Team play is
  not predicted.
- `MiniBoard.tsx`: other boards, for opponents and spectators.
- `PlayerParts.tsx`: countdown, garbage warning bar, next piece, touch buttons.
- `useControls.ts`: keyboard and touch input.
- `core.ts`: piece rules. **Identical copy in the server repository**; a test
  fails when the two differ.

## Agreed behavior

- A 3-2-1-GO countdown covers the board; the first piece is already visible.
- Holding a key repeats it. Moving and soft drop use the player's keyboard
  speed; rotate and hard drop repeat at a fixed, slower rate. Touch buttons
  repeat too.
- Keys are ignored while typing, in pop-ups such as chat, and in browser
  shortcuts. The game keeps running while chat is open.
- Only one next piece is shown and there is no hold piece, by choice.
- Lines are not shown during a match, only in the results.
- The host or an admin can end a game from the top bar. After a round the host
  chooses "Play again" (same teams) or "Back to lobby".

## Phones

Playing is edge-to-edge with a floating menu button. Controls sit below the
board in a 3-column, 2-row grid of 46px-high buttons: left, down, right, then
rotate left, hard drop, rotate right. Opponents are hidden while playing.

Spectators and players who are out see one status line and the boards across the
full width: one large board, two columns for up to four, three for more, and a
full row for each wide team board.

## Tests

`npm test -- --test-name-pattern="solo Tetris"`
