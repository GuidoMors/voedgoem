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
- `TeamPlayer.tsx`: the shared team board. Team play is not predicted.
- `layout.ts`: decides where everything goes while playing and watching, for any
  screen size and mix of teams. `layout.test.ts` checks many combinations for
  overlaps; add new screens and mixes there.
- `useStage.ts`: measures the space `layout.ts` may use.
- `BoardCanvas.tsx`: draws a whole board, or the part in view.
- `PlayerParts.tsx`: your board with its scores, warnings, countdown and touch
  buttons, and the smaller boards of others.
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
- While a game runs, the host has "Stop game" in the top bar instead of "Leave".
  Other admins have it in the menu and keep "Leave". It asks for confirmation with
  the same two buttons as the results screen (`EndButtons.tsx`), plus "Cancel".
  Nothing is recorded for a stopped game.
- "Go again" returns to the lobby with everyone in the same place and team.
  "Back to lobby" returns there with everyone as a spectator. Neither starts a
  new round by itself.

## Screen layout

Your own board is always in the centre. `layout.ts` holds the exact sizes; the
agreed rules are:

- **Sizes.** Boards are sized from the window, so nothing scrolls while playing.
  Blocks on all other boards have the same size, so stacks can be compared.
- **Other boards** go on both sides of yours when your board is at most 20
  columns wide and they stay readable there, otherwise below it. Phones hide
  them while you play.
- **Wide team boards** show every column if the blocks stay large enough.
  Otherwise the view follows your piece: about 50 columns on desktop, 24px
  blocks on tablets, about 13 columns on an upright phone. Your whole team's
  board is then shown small, with a white frame around the part in view.
- **Garbage** on its way lights up the bottom edge of your board, with the number
  of rows in a label below it. There is no bar beside the board, by choice.
  Without garbage that line names teammates who are out or reconnecting, or
  the keys on desktop.
- **Touch buttons.** Upright phones have two rows of three at the bottom: left,
  soft drop, right, then rotate left, hard drop, rotate right. Sideways phones
  and all tablets have a tall left button in the far left corner with rotate
  left above soft drop beside it, and a tall right button in the far right
  corner with rotate right above hard drop beside it.
- **Menu.** On touch screens the site menu floats in the top right corner.
- **Watching.** Spectators and players who are out see every board at once, as
  large as fits on one screen.

Touch layouts are used for `(pointer: coarse), (max-width: 700px)`; a touch
screen whose short side is under 600px counts as a phone. Keep that condition
the same in `useStage.ts` and `styles.css`.

## Tests

`npm test -- --test-name-pattern="solo Tetris"`
