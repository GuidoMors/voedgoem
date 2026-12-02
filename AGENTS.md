# Contributor instructions

- When a user starts a session with a new implementation request, create a new
  `feature/<kebab-case-name>` branch before editing files. Start it from `main`
  only when the worktree is clean and `main` is the current branch or can be
  checked out safely. If coordinated server work is needed, use the same branch
  name in both repositories. Do not reuse an existing feature branch unless the
  user explicitly asks to continue that change.
- Read [README.md](./README.md) and the affected game's guide, if present, before changing game UI. Preserve their agreed interaction and styling requirements.
- Keep game-specific technical and interaction documentation in that game's `src/games/<id>/` folder; keep cross-game guidance in the project README.
- Keep each game's CSS in `src/games/<id>/styles.css`, including its hub and statistics themes; reserve `src/styles.css` for shared styles. Import game styles globally in `src/main.tsx`.
- Every game stylesheet must theme the top Chat tab with `body[data-game="<id>"] .topbar nav a[href="#/chat"]` and its normal, hover and focus-visible states, plus `.modal.chat-modal[data-game="<id>"]` chat variables.
- The top-left `voedgoem` brand must always use the shared `'Press Start 2P', 'Courier New', monospace` font, even when the game theme changes its color. Never override `.topbar .brand` with another font.
- Every lobby player identity must use the shared `Person` component. Pass `isYou` to show the self border and `disconnected` to grey out disconnected names. Do not add separate You, Connected, Offline or Waiting player pills in lobby player bars.
- Statistics game selection must be a single `<select>` dropdown. Do not add per-game statistics tab buttons.
- The shared test-bot panel must start collapsed and use one accessible toggle in every lobby. Keep the panel implementation shared in `LobbyPage.tsx`; do not add game-specific bot-panel expansion layouts.
- For every new game, complete the README's [Adding a game](./README.md#adding-a-game) checklist, including favicon discovery, hub bar styling, and statistics integration. Backend registration alone is not completion.
- Coordinate protocol, results, and statistics changes with the sibling [server project](../voedgoem-server/PROJECT_CONTEXT.md). Keep authoritative rules and permissions on the server.
- Validate relevant behavior with the existing tests/build and browser checks; visual changes need more than a successful compilation.
- AI assistants should feel free to start local frontend and backend services for testing changes.
- Preserve unrelated work. Local migrations do not authorize remote migrations, deployment, or commits.

## Fast close-session procedure

Only run this after the user explicitly says to close, commit, push, merge,
or release the session. Do not investigate branch history or re-run broad
validation unless the close operation reports a conflict or failure.

1. Commit every currently dirty feature worktree with a concise message and
   the required Copilot co-author trailer.
2. Push the current feature branch in each repository.
3. Switch to `main`, fast-forward or merge the pushed feature branch once,
   push `main`, and return to a clean worktree.
4. Add only a brief Markdown handoff note listing the change, commits and
   validation; commit and push that documentation only if it is new.
5. Do not deploy, run remote migrations, or amend/rebase existing commits.
