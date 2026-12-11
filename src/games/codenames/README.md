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

The board uses a maximum width of 1120px and cards use an 82px minimum height.
The lobby layout reserves 200px for the player panel.

Card words receive a length-specific CSS class in `Lobby.tsx`:

- 9–11 characters: `cn-word-lg`
- 12–14 characters: `cn-word-xl`
- 15 or more characters: `cn-word-xxl`

Keep these classes in `styles.css` and preserve the word-on-one-line behavior
with overflow prevention. Add further breakpoint classes if a future mobile
layout or word source needs smaller text.

## Tag interaction

- Desktop: right-click toggles an operative's tag.
- Touch: press and hold for 500ms toggles an operative's tag.
- Tags are enabled for the active operative team and are coordination markers,
  not guesses.

## Theming

Keep Codenames-specific styling under `body[data-game="codenames"]` and the
existing hub/statistics selectors. Do not restyle shared cards or controls
outside the Codenames scope.
