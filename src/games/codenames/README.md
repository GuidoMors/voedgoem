# Codenames / Woerdgoem frontend guide

The frontend lobby has lobby, draft and playing/results views in
`Lobby.tsx`. Keep team and role seating in the lobby, drafting in the draft
panel and host game actions in `HostControlsTab`.

Each player or spectator receives one private Favored Question for the lifetime
of the lobby, visible while the lobby or draft is open. The answer input's
placeholder shows the word category. Their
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

In-game the page widens to a maximum of 1800px (the shared page is 1100px), the board uses a maximum width of 1560px and cards use an 82px minimum height.
The lobby layout reserves 200px for the player panel.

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
