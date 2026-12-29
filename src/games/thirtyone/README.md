# 31 Seconds frontend guide

Rules, permissions and hidden information live in the server's
`src/games/thirtyone/README.md`. This file covers the interface.

- `Lobby.tsx`: lobby and draft. `Table.tsx`: running game and results. `HostMenu.tsx`: the Host controls menu.
- The target is always 31 points and is not a setting.
- Teams stay in the same place from lobby to results: Red left, Blue right, with the card between them and the score track below. Red fills the top half of a track space and Blue the bottom half. When a team reaches 31 the game is in overtime and the track goes on below, up to what the leader's next card can add.
- Hard words differ from easy words only by a thicker border: no label and no other background.
- **Host controls** is a top-bar item after Admin (`#thirtyone-host-slot` in `App.tsx`). It holds Pass card and Abort game for the host or an admin, and the shared test-bot panel for admins. It is hidden when it would be empty. On phones it opens inside the hamburger menu.
- On phones (up to 700px wide):
  - While the clock runs, the describer sees only the clock, the words and the stop button. The scorer sees the same clock and words, with a line saying they score the card when time is up. The top bar is hidden too. Keep this to one screen without scrolling.
  - While scoring, the scorer sees only the words and the confirm button below the top bar.
  - Everyone else sees the clock first, or the words once they are revealed, then the teams and a thin score track without numbers.
