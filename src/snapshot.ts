interface LogEntry { id: number }
type LogChanges = Record<string, { added: LogEntry[]; removed: number[] }>;

// The server sends message lists once and after that only what changed in them, as `logChanges`.
// Returns null when an earlier list is not known here, so that an incomplete snapshot is never shown.
export function applyLogChanges<T extends object>(previous: T | null, incoming: T): T | null {
  const { logChanges, ...result } = incoming as Record<string, unknown>;
  const known = previous as Record<string, unknown> | null;
  for (const [field, { added, removed }] of Object.entries((logChanges ?? {}) as LogChanges)) {
    const entries = known?.[field];
    if (!Array.isArray(entries)) return null;
    const gone = new Set(removed);
    result[field] = !added.length && !removed.length ? entries
      : [...(entries as LogEntry[]).filter(entry => !gone.has(entry.id)), ...added].sort((a, b) => a.id - b.id);
  }
  if (result.botViews && typeof result.botViews === "object") {
    const views: Record<string, unknown> = {};
    for (const [id, view] of Object.entries(result.botViews as Record<string, object>)) {
      const applied = applyLogChanges((known?.botViews as Record<string, object> | undefined)?.[id] ?? null, view);
      if (!applied) return null;
      views[id] = applied;
    }
    result.botViews = views;
  }
  return result as T;
}

// The server leaves out large snapshot fields that this connection already has and names them in `unchanged`.
// Returns null when a left-out field is not known here, so that an incomplete snapshot is never shown.
export function keepUnchangedFields<T extends object>(previous: T | null, incoming: T & { unchanged?: unknown }): T | null {
  const { unchanged, ...snapshot } = incoming;
  if (!Array.isArray(unchanged)) return incoming;
  const known = previous as Record<string, unknown> | null;
  const result = snapshot as Record<string, unknown>;
  for (const field of unchanged) {
    if (!known || !(field in known)) return null;
    result[field] = known[field];
  }
  return result as T;
}
