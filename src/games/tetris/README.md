# Tetris frontend guide

Players start as spectators and join a free-for-all game or a team in the
waiting lobby. The host chooses free-for-all or up to eight teams, can shuffle
teams and starts the game when at least one player has joined. Results remain
visible until the host returns the lobby to the waiting room.

In free-for-all each player has a separate board with the same piece sequence.
Team members instead share one board, ten columns wide per member, with a
separate entry lane for each player. Team score, lines and level are shared.
The server simulates team play; the solo game runs on the client.

`Lobby.tsx` selects the waiting, playing and results views. `TetrisPlayer.tsx`
and `BoardView.tsx` render solo play, while `TeamPlayer.tsx` and
`TeamBoardView.tsx` render team play. Coordinate protocol or rules changes with
the sibling server's Tetris implementation and preserve spectator views.

On narrow screens Tetris uses an edge-to-edge fullscreen playing layout. The
page heading is hidden during play; a floating hamburger keeps site navigation
accessible without resizing the board. Score, level and next-piece are shown as
small adjacent blocks. Lines are not shown while a
match is running on desktop or mobile; they remain in the results table.

Mobile controls are below the board in a 3-column, 2-row grid:

- Row 1: left, down one tile, right
- Row 2: rotate left, hard drop, rotate right

Controls use 46px-high touch targets and remain available for both solo and
team play. The team viewport follows the player's piece while the dedicated
test suite covers the engine rules.

Team lobbies can enable battle mode from the host controls before starting.
In battle mode, teams attack the next alive team in team order and garbage
is sent for double, triple and Tetris clears.

Run the dedicated frontend engine suite with:

`npm test -- --test-name-pattern="solo Tetris"`
