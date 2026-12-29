# Contributor instructions

- Use one `feature/<kebab-case-name>` branch for all implementation requests
  in a session, in its own git worktree, because several sessions may work at
  once. Before the first edit, create it from `main` without switching the main
  checkout: `git worktree add -b feature/<name> ../worktrees/<name>/voedgoem main`.
  Create the sibling server worktree next to it, with the same branch name; the
  frontend tests need both. Keep subsequent requests in the same session there.
- Do not edit, switch branches or commit in the main checkout or in another
  session's worktree, unless the user asks for it or your session already has
  unfinished work there.
- Read [README.md](./README.md) and the affected game's guide, if present, before changing game UI. Preserve their agreed interaction and styling requirements.
- Keep game-specific technical and interaction documentation in that game's `src/games/<id>/` folder; keep cross-game guidance in the project README.
- Keep each game's CSS in `src/games/<id>/styles.css`, including its hub and statistics themes; reserve `src/styles.css` for shared styles. Import game styles globally in `src/main.tsx`.
- The top Chat link must share the game's Statistics and Admin navigation styling, including hover and focus-visible states. Every game stylesheet must provide `.modal.chat-modal[data-game="<id>"]` chat variables.
- The top-left `voedgoem` brand must always use the shared `'Press Start 2P', 'Courier New', monospace` font, even when the game theme changes its color. Never override `.topbar .brand` with another font.
- Every lobby player identity must use the shared `Person` component. Pass `isYou` to show the self border and `disconnected` to grey out disconnected names. Do not add separate You, Connected, Offline or Waiting player pills in lobby player bars.
- Statistics game selection must be a single `<select>` dropdown. Do not add per-game statistics tab buttons.
- The shared test-bot panel sits in every game's **Host controls** menu in the top bar, after Admin, never on the lobby page. That menu starts collapsed and its button is the panel's one accessible toggle. Keep the panel implementation shared in `LobbyPage.tsx`; do not add game-specific bot-panel layouts. A game without host actions of its own in that menu uses the shared `components/HostMenu.tsx`, which `LobbyPage.tsx` adds by itself.
- Aborting a running game is always in **Host controls**, never on the page or loose in the top bar. `LobbyPage.tsx` adds **Abort game** there, with a confirmation, unless the game has its own button in that menu.
- For every new game, complete the README's [Adding a game](./README.md#adding-a-game) checklist, including favicon discovery, hub bar styling, and statistics integration. Backend registration alone is not completion.
- Coordinate protocol, results, and statistics changes with the sibling [server project](../voedgoem-server/PROJECT_CONTEXT.md). Keep authoritative rules and permissions on the server.
- Validate relevant behavior with the existing tests/build and browser checks; visual changes need more than a successful compilation.
- AI assistants should feel free to start local frontend and backend services for testing changes.
- Preserve unrelated work. Local migrations do not authorize remote migrations, deployment, or commits.

## Fast close-session procedure

Only run this after the user explicitly says to close, commit, push, merge,
or release the session. Do not investigate branch history or re-run broad
validation unless the close operation reports a conflict or failure.

1. Commit only your own session's changes, in your own worktree, with a concise
   message and the co-author trailer your tool requires. Leave changes from other
   sessions alone, even when they are uncommitted.
2. Push your feature branch in each repository you changed.
3. Merge one session at a time, without switching any checkout to `main`. In your
   worktree, run `git fetch origin` and `git merge origin/main`. If that brought
   in new commits, rerun the tests. Then run `git push origin HEAD:main`. If the
   push is rejected, another session merged first: repeat this step. Never force
   the push.
4. Add only a brief Markdown handoff note listing the change, commits and
   validation; commit and push that documentation only if it is new.
5. Do not deploy, run remote migrations, or amend/rebase existing commits.
6. Bring local `main` up to date: if the main checkout is on `main` and clean, run
   `git merge --ff-only origin/main` there; if it is on another branch, run
   `git fetch origin main:main` instead. Then remove your own worktree with
   `git worktree remove`. Do not force it, and leave other worktrees alone.
