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
- For every new game, complete the README's [Adding a game](./README.md#adding-a-game) checklist, including favicon discovery, hub bar styling, and statistics integration. Backend registration alone is not completion.
- Coordinate protocol, results, and statistics changes with the sibling [server project](../voedgoem-server/PROJECT_CONTEXT.md). Keep authoritative rules and permissions on the server.
- Validate relevant behavior with the existing tests/build and browser checks; visual changes need more than a successful compilation.
- AI assistants should feel free to start local frontend and backend services for testing changes.
- Preserve unrelated work. Local migrations do not authorize remote migrations, deployment, or commits.
