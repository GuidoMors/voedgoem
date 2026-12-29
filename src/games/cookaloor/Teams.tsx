import { useEffect, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { GameLobbyProps } from "../types";
import { Balloon } from "./Balloon";
import { ChefTicket, OpenTicket } from "./Tickets";
import type { CookaloorSnapshot } from "./types";

type Team = 1 | 2;
export const TEAMS = [1, 2] as const;
export const teamName = (team: Team) => team === 1 ? "Red" : "Blue";
const ROW = 5;
const DRAG_START = 6;

interface Drag { id: string; team: Team; startX: number; startY: number; dx: number; dy: number; active: boolean; over: Team | null }

// The versus lobby: Red hangs on the left, Blue on the right. The host drags a ticket across to switch a chef's team.
export function Teams({ snapshot, userId, isHost, isAdmin, isDisplay, send }: GameLobbyProps<CookaloorSnapshot>) {
  const { players, maxPlayers } = snapshot;
  const [drag, setDrag] = useState<Drag | null>(null);
  // A dropped ticket stays on its new side while the server answers.
  const [moved, setMoved] = useState<{ id: string; team: Team } | null>(null);
  const arrived = !!moved && players.find(player => player.id === moved.id)?.team === moved.team;
  useEffect(() => {
    if (!moved) return;
    if (arrived) { setMoved(null); return; }
    const timer = window.setTimeout(() => setMoved(null), 3000);
    return () => window.clearTimeout(timer);
  }, [moved, arrived]);

  const teamOf = (player: { id: string; team: Team }) => moved?.id === player.id ? moved.team : player.team;
  const sides = TEAMS.map(team => players.filter(player => teamOf(player) === team));
  const joined = isDisplay || players.some(player => player.id === userId);
  const free = Math.max(0, maxPlayers - players.length);
  const crowded = sides.some(side => side.length > ROW);
  const move = (id: string, team: Team) => {
    setMoved({ id, team });
    send({ type: "setTeam", userId: id, team });
  };

  const onPointerDown = (event: PointerEvent<HTMLElement>, id: string, team: Team) => {
    if (!event.isPrimary || event.button !== 0 || (event.target as HTMLElement).closest("button")) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setDrag({ id, team, startX: event.clientX, startY: event.clientY, dx: 0, dy: 0, active: false, over: null });
  };
  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    if (!drag) return;
    const box = event.currentTarget.closest(".ck-teams")!.getBoundingClientRect();
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    const inside = event.clientY >= box.top && event.clientY <= box.bottom;
    const over = inside ? event.clientX < box.left + box.width / 2 ? 1 : 2 : null;
    setDrag({ ...drag, dx, dy, over, active: drag.active || Math.hypot(dx, dy) >= DRAG_START });
  };
  const onPointerUp = () => {
    if (drag?.active && drag.over && drag.over !== drag.team) move(drag.id, drag.over);
    setDrag(null);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLElement>, id: string, team: Team) => {
    if (event.target !== event.currentTarget) return;
    const target = event.key === "ArrowLeft" ? 1 : event.key === "ArrowRight" ? 2 : null;
    if (!target) return;
    event.preventDefault();
    if (target !== team) move(id, target);
  };

  return (
    <div className="ck-teams" data-crowded={crowded || undefined}>
      {TEAMS.map((team, side) => {
        const chefs = sides[side];
        // Fill the row on wide screens; there is always one open ticket while the kitchen has room.
        const open = Math.min(free, Math.max(1, Math.ceil((chefs.length + 1) / ROW) * ROW - chefs.length));
        const target = drag?.active && drag.over === team && drag.team !== team && players.some(player => player.id === drag.id);
        return <section key={team} className={`ck-team team-${team}${target ? " drop" : ""}`} aria-label={`${teamName(team)}, ${chefs.length} ${chefs.length === 1 ? "chef" : "chefs"}`}>
          <h2 className={`ck-team-head ${team === 1 ? "ck-tone-red" : "ck-tone-blue"}`}>
            <Balloon text={teamName(team)} className="ck-size-team" /> <Balloon text={chefs.length} className="ck-size-team" />
          </h2>
          <div className="ck-tickets" role="list" data-crowded={crowded || undefined}>
            {chefs.map((player, index) => {
              const dragged = drag?.active && drag.id === player.id ? drag : null;
              return <ChefTicket key={player.id} {...{ snapshot, player, userId, isHost, isAdmin, send }} number={index + 1} team={team}
                className={dragged ? "dragged" : isHost ? "movable" : ""}
                ticketStyle={dragged ? { transform: `translate(${dragged.dx}px, ${dragged.dy}px) rotate(3deg)` } : undefined}
                handlers={isHost ? {
                  tabIndex: 0,
                  "aria-label": `${player.username}. Drag, or press the ${team === 1 ? "right" : "left"} arrow key, to move to ${teamName(team === 1 ? 2 : 1)}`,
                  onPointerDown: event => onPointerDown(event, player.id, team),
                  onPointerMove, onPointerUp,
                  onPointerCancel: () => setDrag(null),
                  onDragStart: event => event.preventDefault(),
                  onKeyDown: event => onKeyDown(event, player.id, team)
                } : undefined} />;
            })}
            {Array.from({ length: open }, (_, index) =>
              <OpenTicket key={`open-${index}`} number={String(chefs.length + index + 1).padStart(2, "0")} spare={index > 0} team={team}
                onJoin={!joined && index === 0 ? () => send({ type: "seat", team }) : undefined} />)}
          </div>
        </section>;
      })}
    </div>
  );
}
