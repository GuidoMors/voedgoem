import type { Send } from "../games/types";

// Host/admin button that removes someone from their position (they go back to spectating).
export function KickButton({ id, name, isHost, isAdmin = false, send }: { id: string; name: string; isHost: boolean; isAdmin?: boolean; send: Send }) {
  if (!isHost && !isAdmin) return null;
  return <button className="danger kick" title={`Remove ${name} from their position`} aria-label={`Remove ${name} from their position`} onClick={() => send({ type: "kick", userId: id })}>✕</button>;
}
