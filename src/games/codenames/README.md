# Codenames / Woerdgoem frontend guide

The frontend lobby has lobby, draft and playing/results views in
`Lobby.tsx`. Keep team and role seating in the lobby, drafting in the draft
view and host setup actions in `HostControlsTab`.

## Face-off layout

Every view uses `FaceOff`: Red on the left, Blue on the right, and the board or
lobby between them, from edge to edge of the window.

- A `TeamPanel` is `lit` (filled with its team colour) when it is that team's
  turn. In the lobby both are lit, in the draft the picking team, in the game the
  team on turn, and in the results the winner.
- The speech bubble points at the spymaster it belongs to. It shows the clue, and
  the spymaster on turn types the clue in it.
- Avatars in the panels face the middle (`frontright` and `frontleft`). Your own
  name has a frame. Teams of more than four operatives use two smaller columns.
- At 1000px and narrower (`COMPACT_WIDTH` and the matching media query) the panels
  sit side by side at the top; in the game the operatives move below the board,
  in two halves filled with the team colours that meet in the middle (`.cn-strip`).
- The lobby name and host are drawn here instead of by `LobbyPage`.
- A start button that cannot be used yet says what is missing.

Each player or spectator receives one private Favored Question for the lifetime
of the lobby, visible while the lobby or draft is open. The answer input's
placeholder shows the word category. New question gives another random one, any
number of times until they answer. Their
answer is optional and editable until the game starts;
leaving it unanswered does not block the host. Answers are added
to the board without their authors' names. On the results screen, show each
recommender's avatar on the left border of the matching card and a thumbs-up
button on its right border, without changing the word's font size. The avatar
identifies the player by name on hover; the button exposes its vote count and
category in its accessible label and tooltip.
Multiple recommendations for the same word retain their own avatars and
voting buttons. Only seated players can vote.

Returning to the lobby after a completed or aborted game returns all players
to spectators.

## Clue drafts

Preserve a spymaster's clue text and number after a server rejection. Clear the
clue draft only after the snapshot confirms that the clue was accepted.

The clue number selector supports 1–9 and unlimited. Do not offer or send 0.

## Board and word sizing

In-game the middle column uses a maximum width of 1560px and cards use an 82px minimum height.
The board fills the height that is left, up to about 120px per card. Large boards get
fewer columns when the window is too narrow to keep their words readable.

Every card word sits in a `.cn-word` span and stays on one line. All words
start at the card's base font size; `fitWord` in `Lobby.tsx` shrinks a word
only when it would overflow its card, measuring the real text width and
re-fitting whenever the board resizes (minimum 8px). Do not size words by letter
count, and do not let card words wrap.

On phones (700px and narrower) `Lobby.tsx` picks 2–5 cards per row from the
longest word on the board. Do not force a fixed column count in CSS; only the
results board keeps a fixed 2 columns on phones for its avatars and votes.

## Tag interaction

- Desktop: right-click toggles an operative's tag.
- Touch: press and hold for 500ms toggles an operative's tag.
- Tags are enabled for the active operative team and are coordination markers,
  not guesses.

## Theming

Keep Codenames-specific styling under `body[data-game="codenames"]` and the
existing hub/statistics selectors. Do not restyle shared cards or controls
outside the Codenames scope.
