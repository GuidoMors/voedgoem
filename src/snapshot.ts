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
