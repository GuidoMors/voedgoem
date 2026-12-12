# Droewgoem frontend

The lobby supports Rounds and Telephone, private question and prompt selection,
live drawing, results and Favored Question voting. Rules and verification
details are in the [server game guide](../../../../voedgoem-server/src/games/droewgoem/README.md).
Fresh Favored Question answers from players and spectators are prioritized
across the next game's choice sets. Banned answers can appear when freshly
submitted, but votes do not restore them to the shared Favored Words pool.

The visual theme uses flat black surfaces, white text and single-line
dividers instead of boxed sections, with occasional colored status pills.
The hub bar and shared lobby modals follow the same palette.
In the pregame lobby, players and spectators share the top row (stacking on
small screens). The question, combined admin settings and host controls, and
shared bot panel appear as separate full-width sections below.
The host sees the current settings and Start game together; only admins can
edit settings. Mode changes apply immediately, and valid numeric changes
apply when the field loses focus or Enter is pressed.
Admins can also enable Blind mode for either game mode.
In Telephone, admins choose 1–4 words per starting sentence, defaulting to 2.

During play, the black drawing surface extends under the right player/spectator
bar and the left-hand Rounds guess history. Neither bar has a border; the
player bar fits its contents within the available screen width. Player names
are right-aligned beside avatars, with a small gap after the aligned scores to their left.
The viewer's name is blue rather than outlined, using a darker shade on the
highlighted drawer row, and has no line above it. The turn heading fits between
the bars. The pen starts white; the bucket fills the connected area clicked.
The guess heading and ordinary messages blend with the drawing, appearing
black over white and white over black; contrast varies over colored artwork.
Victory messages remain light blue without blending. The active drawer's prompt choices are
centered, and the current Rounds drawer is highlighted in the player bar.
In Blind mode, drawers cannot see their own drawing, including after marking
Telephone work finished. Rounds guessers and the next Telephone guesser see
the drawing normally; the Telephone results reveal also remains visible.
Blind mode hides the canvas visually, rather than preventing clients from
accessing drawing data.
While waiting for word selection, the names and avatars of players still
choosing are shown; Telephone may have several players choosing at once.
Multi-word prompts show all choice rows at once, with category connectors
between them. Each row has a different category; players may choose in any
order or change a choice until all rows are selected. The prompt then starts
automatically, or missing choices are filled when the selection timer expires.
During each Rounds turn, shared random letter hints appear at equal intervals
until 30% of the prompt's answer letters have been revealed, rounded down, at
ten seconds remaining.
Drawing controls appear in a bottom pill; Rounds guessers instead
have a thumbs-up emote button and a guess field there. The button opens a grid of 30
emotes; choosing one closes it. Reactions appear 30% larger than the row text
outside the sender's player or spectator row, rise 10 pixels and fade over
four seconds; each sender can react once every two seconds. The black palette
color matches the blank canvas.
In Telephone, Finished is irreversible for the current step and becomes
disabled, but drawers can still use every drawing tool until the game advances.
Finished guesses remain locked.
Interactive controls and the top menu take
precedence over drawing. During gameplay, the host and admins can remove
players from the top-menu Kick panel instead of the player bar. Gameplay
end-game and shared test-bot controls are also in the top menu, aligned with
the other navigation controls on desktop. The test-bot panel closes when
gameplay starts and can be reopened manually. Admins see End game in place of
Leave; other players can still leave without ending it.

The drawer and players who finish the sentence can send private victory
messages, shown as light blue text without a background alongside the regular guess
history. A completed guesser automatically switches to victory chat, without
a channel toggle. The drawer's victory input sits below the guess history.
An unfinished guesser privately sees "You are on letter off!" in that history
when a guess differs from an unguessed answer by one missing, extra or substituted letter.

After Rounds, a centered podium shows each top-three player's avatar, name and
numeric score, including ties; remaining players and their scores follow below. Favored
Question voting appears when answers were submitted, in a wider borderless
left sidebar on desktop and below the standings on mobile. The host or an admin can return to the lobby
using the top-menu control in place of Leave.
Telephone's reveal replaces the player and spectator panels with one centered,
large step at a time. The prompt's author, drawer or guesser appears with their
avatar and name above the original prompt, drawing or guess.
Returning to the lobby after a completed or aborted game keeps active players
seated and spectators unseated.

The 1600×1000-pixel canvas supports mouse, touch and pen, with colors, brush sizes, fill,
undo and clear. Pen, fill, undo and clear use labeled icon buttons; the selected
tool is highlighted. Ctrl+Z also undoes a drawing action, including while the
brush slider is focused, without overriding text editing. Drawing returns focus
to the canvas. The tapered brush-size slider previews the selected stroke's displayed
height and scales with the canvas. Drawing itself requires pointer input; the other controls are buttons
and form fields. Strokes and fills appear immediately
locally, then reconcile with the server; rejected or disconnected edits are
removed and reported. Solid-pixel strokes and nearest-neighbour scaling avoid
blended edges. Drawings are limited to 100 strokes and
1,000 points only in games already running on the legacy drawing format.
New games have no per-drawing stroke or point cap and retain ten undo steps.
The UI reports invalid actions and storage or recovery errors.
Close existing Droewgoem lobbies before switching to this canvas format;
stored drawings and in-progress strokes from the previous resolution are incompatible.

The host advances the Telephone reveal one entry at a time; empty submissions
are labeled rather than displayed as though the fallback was their work.
Manual bot control is supported, but bot drawing and guessing autopilot is not.
Recent Telephone text edits can be lost if the server process stops before its
scheduled save. Drawing tiles are stored as edits arrive.
