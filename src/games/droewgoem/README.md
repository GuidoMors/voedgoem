# Droewgoem frontend

The lobby supports Rounds and Telephone, private question and prompt selection,
live drawing, results and Favored Question voting. Rules and verification
details are in the [server game guide](../../../../voedgoem-server/src/games/droewgoem/README.md).
Fresh Favored Question answers from players and spectators are prioritized
across the next game's choice sets. Banned answers can appear when freshly
submitted, but votes do not restore them to the shared Favored Words pool.

The visual theme is flat black with white text and lines. Titles, sentences,
guesses and large buttons use the hand-drawn Caveat Brush font; everything else
uses Arial. The hub bar and shared lobby modals follow the same palette.
The top menu is closed at first, in the lobby, during play and on the results.
The button in the top right corner opens and closes it (`foldingGame` in
`App.tsx`), and it closes again when a game starts or ends. The open menu pushes
the page down; on phones it lies over the page.
In the pregame lobby a bar under the top menu fills as players join. Players
stand in a row on a white line, you slightly larger; spectators are shown
separately and lean in from the right on wide screens. The question and the
button to spectate or join are on the left and the settings on the right.
People who are neither host nor admin see a summary of the settings instead.
The host sees the settings and Start game together; besides the drawing time, only admins can
edit settings. Mode changes apply immediately, and valid numeric changes
apply when the field loses focus or Enter is pressed.
The drawing time is a flat number of seconds plus extra seconds per word; the
host can change both without being an admin.
Admins can also enable Blind mode for either game mode.
In Telephone, admins choose 1–4 words per starting sentence, defaulting to 2.

During play, the black drawing surface is as large as fits under the top menu,
with a thin line around it. Each drawing gets the shape of the drawer's screen, so
that they can draw everywhere, also behind the avatars. The shape is fixed from
the first stroke and limited to 3:4–21:9. Everyone else sees the whole drawing in
that shape, never stretched or cut off, with empty edges if their screen differs.
A thin bar shows the round and the time left and shrinks as time runs out; its
text is black on the white part and white on the black part. The other players
lean in from the left and right edges and get smaller in large groups. In Rounds
the drawer stands at the bottom next to the controls; in Telephone everyone
works at once, so that is you. Spectators are a small group at the bottom right.
A small white star marks everyone with the highest score, once there are points.
Your own name is blue. Only each player's latest guess of this turn is shown, by
their avatar. Names, guesses and the sentence blend with the drawing: black over
white and white over black; contrast varies over colored artwork. Victory
messages stay light blue without blending. Everything on top of the canvas,
except the controls, lets the pen through.
All guesses are in the Chat window, together with the lobby chat. It has two
tabs, Current turn (the default) and Whole game. The server keeps at most the
last 400 guesses of a game; private victory messages disappear after their turn.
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
Guessers see the sentence as blanks, with revealed letters filled in and the
connecting words in smaller gray text.
The drawer gets crayons, of which the selected one sticks out, and the tools.
Rounds guessers instead have an emote button and a guess field there. The button
opens a grid of 30 emotes; choosing one closes it. Reactions appear by the
sender's avatar, rise and fade over four seconds; each sender can react once
every two seconds. The black crayon matches the blank canvas.
In Telephone, Finished is irreversible for the current step and becomes
disabled, but drawers can still use every drawing tool until the game advances.
Finished guesses remain locked.
Interactive controls and the top menu take
precedence over drawing. Host controls in the top menu, for the host and admins,
contains Skip turn (Rounds), the kick list and, for admins, adding spectators
or kicked players to a running Rounds game and the shared test-bot panel. During a game it starts with Abort game.

The drawer and players who finish the sentence can send private victory
messages. A completed guesser's guess field switches to victory chat. The
drawer types victory messages in the Chat window, which then says who can read
them; while that note is shown, nothing typed there goes to the lobby chat.
When a turn ends, the answer and the drawing stay on screen for five seconds.
After that, everyone except the next drawer keeps seeing them until the next
drawing starts. With a mouse, the guess field is focused when a drawing starts.
An unfinished guesser privately sees "You are one letter off!" above the guess
field when a guess differs from an unguessed answer by one missing, extra or substituted letter.
It stays until their next guess.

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

The canvas has about 1.6 million pixels in every shape (`drawingSize`, the same on the
server) and supports mouse, touch and pen, with colors, brush sizes, fill,
undo and clear. Undo events carry the changed tiles and clear events blank the
canvas, so neither reloads the drawing. Pen, fill, undo and clear use labeled icon buttons; the selected
tool is highlighted. Ctrl+Z or Cmd+Z also undoes a drawing action, including while the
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

The host moves through the Telephone reveal one entry at a time with Next and
Back, and a double-click counts as one step; empty submissions
are labeled rather than displayed as though the fallback was their work.
Manual bot control is supported, but bot drawing and guessing autopilot is not.
Recent Telephone text edits can be lost if the server process stops before its
scheduled save. Drawing tiles are stored as edits arrive.
