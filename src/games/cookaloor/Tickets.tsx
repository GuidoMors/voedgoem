import type { CSSProperties, HTMLAttributes } from "react";
import { Person } from "../../avatar/Avatar";
import { KickButton } from "../../components/KickButton";
import type { Send } from "../types";
import type { CookaloorPlayer, CookaloorSnapshot } from "./types";

// One chef in the lobby, on a ticket that hangs from the rail.
export function ChefTicket({ snapshot, player, number, team, userId, isHost, isAdmin, send, className = "", ticketStyle, handlers }: {
  snapshot: CookaloorSnapshot; player: CookaloorPlayer; number: number; team?: 1 | 2; userId: string; isHost: boolean; isAdmin: boolean; send: Send;
  className?: string; ticketStyle?: CSSProperties; handlers?: HTMLAttributes<HTMLDivElement>;
}) {
  const tag = [player.id === userId && "You", player.id === snapshot.host.id && "host"].filter(Boolean).join(", ");
  return <div className={`ck-slot ${className}`} role="listitem">
    <div className="ck-ticket-edge" role={handlers && "group"} style={ticketStyle} {...handlers}><div className={`ck-ticket${team ? ` team-${team}` : ""}`}>
      <span className="ck-ticket-number">{String(number).padStart(2, "0")}</span>
      <Person id={player.id} name={player.username} size={50} isYou={player.id === userId} disconnected={!player.connected} />
      {tag && <span className="ck-tag">{tag === "host" ? "Host" : tag}</span>}
      <KickButton id={player.id} name={player.username} isHost={isHost} isAdmin={isAdmin} send={send} />
    </div></div>
  </div>;
}

export function OpenTicket({ number, team, spare, onJoin }: { number: string; team?: 1 | 2; /** Only there to fill the row. */ spare?: boolean; onJoin?: () => void }) {
  return <div className={`ck-slot${spare ? " spare" : ""}`} role="listitem">
    {onJoin
      ? <button type="button" className={`ck-open-ticket join${team ? ` team-${team}` : ""}`} onClick={onJoin}>
        <span>{number}</span><span>Join{team ? ` ${team === 1 ? "Red" : "Blue"}` : ""}</span>
      </button>
      : <div className="ck-open-ticket"><span>{number}</span><span>Open</span></div>}
  </div>;
}
