const API_BASE = (import.meta.env?.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, "") ?? "";
// The session is an HttpOnly cookie that CommonTime shares. Older versions kept a token here instead.
const OLD_TOKEN_KEY = "voedgoem-token";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function api<T = void>(path: string, init: RequestInit = {}): Promise<T> {

  const response = await fetch(`${API_BASE}${path}`, {
    credentials: "include",
    ...init,
    headers: { "Content-Type": "application/json", ...(init.headers ?? {}) }
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new ApiError(response.status, (body as { error?: string }).error ?? `Request failed (${response.status})`);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

/** Moves the login of an older version into the cookie, so nobody has to sign in again. */
export async function adoptOldSession() {
  const token = localStorage.getItem(OLD_TOKEN_KEY);
  if (!token) return;
  try {
    await api("/api/auth/adopt", { method: "POST", headers: { Authorization: `Bearer ${token}` } });
  } catch (error) {
    if (!(error instanceof ApiError && error.status === 401)) return; // Try again on the next visit.
  }
  localStorage.removeItem(OLD_TOKEN_KEY);
}

export function lobbySocketUrl(lobbyId: string) {
  const base = API_BASE || window.location.origin;
  // stable=1: this client keeps unchanged snapshot fields itself (see keepUnchangedFields).
  // logs=1: it also keeps the entries of fields such as messages (see applyLogChanges).
  return `${base.replace(/^http/, "ws")}/api/lobbies/${encodeURIComponent(lobbyId)}/ws?stable=1&logs=1`;
}

export function hubChatSocketUrl() {
  const base = API_BASE || window.location.origin;
  return `${base.replace(/^http/, "ws")}/api/chat/hub/ws`;
}
