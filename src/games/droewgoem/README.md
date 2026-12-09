# Droewgoem frontend

The lobby supports Rounds and Telephone, private question and prompt selection,
live drawing, results and Favored Question voting. Rules and verification
details are in the [server game guide](../../../../voedgoem-server/src/games/droewgoem/README.md).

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

During play, the black drawing surface extends under the left player/spectator
bar and the right-hand Rounds guess history. Both bars are widened for easier
reading, with the turn heading fitting between them. The pen starts white; the bucket
fills the connected area clicked, and the eraser paints black. Text over the
drawing uses difference blending to invert against black and white areas;
contrast varies over colored artwork. The active drawer's prompt choices are
centered, and the current Rounds drawer is highlighted in the player bar.
In Blind mode, drawers cannot see their own drawing, including after marking
Telephone work finished. Rounds guessers and the next Telephone guesser see
the drawing normally; the Telephone results reveal also remains visible.
Blind mode hides the canvas visually, rather than preventing clients from
accessing drawing data.
While waiting for word selection, the names and avatars of players still
choosing are shown; Telephone may have several players choosing at once.
During each Rounds turn, shared random letter hints appear at equal intervals
until 30% of the prompt's answer letters have been revealed, rounded down, at
ten seconds remaining.
Drawing controls appear in a bottom pill; Rounds guessers instead
have an emote button and a guess field there. The button opens a grid of 30
emotes; choosing one closes it. Reactions appear beside the sender in the
player or spectator bar. Interactive controls and the top menu take
precedence over drawing. During gameplay, the host and admins can remove
players from the top-menu Kick panel instead of the player bar. Gameplay
end-game and shared test-bot controls are also in the top menu. Admins see End game in place of
Leave game; other players can still leave without ending it.

The drawer and players who finish the sentence can send private victory
messages, shown in Woerdgoem's light blue alongside the regular guess
history. A completed guesser automatically switches to victory chat, without
a channel toggle. The drawer's victory input sits below the guess history.

After Rounds, a centered podium shows everyone ranked first, second or third,
including ties; remaining players and their scores follow below. Favored
Question voting appears in the left sidebar, and the host or an admin can
return to the lobby using the top-menu control in place of Leave game.
Telephone's separate reveal is unchanged.

The canvas supports mouse, touch and pen, with colors, brush sizes, fill,
eraser, undo and clear. Ctrl+Z also undoes a drawing action when not editing
text. Drawing itself requires pointer input; the other controls are buttons
and form fields. Strokes and fills appear immediately
locally, then reconcile with the server; rejected or disconnected edits are
removed and reported. Solid-pixel strokes and nearest-neighbour scaling avoid
blended edges. Drawings are limited to 100 strokes and
1,000 points only in games already running on the legacy drawing format.
New games have no per-drawing stroke or point cap and retain ten undo steps.
The UI reports invalid actions and storage or recovery errors.

The host advances the Telephone reveal one entry at a time; empty submissions
are labeled rather than displayed as though the fallback was their work.
Manual bot control is supported, but bot drawing and guessing autopilot is not.
Recent Telephone text edits can be lost if the server process stops before its
scheduled save. Drawing tiles are stored as edits arrive.
