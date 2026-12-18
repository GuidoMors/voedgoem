import { Person } from "../../avatar/Avatar";
import type { Send } from "../types";
import { BoardFrame, NextPiece, TouchControls, useCountdown } from "./PlayerParts";
import { TeamBoardView } from "./TeamBoardView";
import type { TeamSnapshot } from "./types";
import { useControls } from "./useControls";

export const TEAM_COLORS = ["#ef4444", "#3b82f6", "#22c55e", "#eab308", "#a855f7", "#f97316", "#14b8a6", "#ec4899"];

// The shared board lives on the server; this only sends key presses and draws the result.
export function TeamPlayer({ team, userId, battle, countdownMs, connected, send }: { team: TeamSnapshot; userId: string; battle: boolean; countdownMs: number; connected: boolean; send: Send }) {
  const { waiting, label } = useCountdown(countdownMs);
  const me = team.members.find(member => member.id === userId);
  const lane = team.members.findIndex(member => member.id === userId) + 1;
  const active = !waiting && connected;
  const controls = useControls(active, action => { if (active) send({ type: "input", action }); });

  return (
    <div className="tetris-player">
      <div className="tetris-main">
        <TeamBoardView
          team={team}
          cellSize={Math.max(10, Math.min(26, Math.floor(780 / team.width)))}
          myId={userId}
          frame={canvases => <BoardFrame incoming={battle ? team.incoming : null} rows={team.rows} label={label} waiting={waiting} connected={connected}>{canvases}</BoardFrame>}
        />
        <div className="tetris-side">
          <div className="stat"><span>Team score</span><strong>{team.score}</strong></div>
          <div className="stat"><span>Level</span><strong>{team.level}</strong></div>
          <div className="stat phone-hide"><span>Your lane</span><strong>{lane || "–"}</strong></div>
          <NextPiece type={me?.next ?? null} />
        </div>
        <TouchControls controls={controls} waiting={waiting} />
      </div>
      <p className="muted small">Your piece has a white outline. ← → / A D move · ↑ / W / X rotate · Z rotate back · ↓ / S soft drop · Space hard drop</p>
      <ul className="names team-members">
        {team.members.map((member, index) => (
          <li key={member.id} className={member.out ? "offline" : ""}>
            <Person id={member.id} name={member.username} size={22} /> <span className="muted small">lane {index + 1}{member.out ? " · out" : !member.connected ? " · reconnecting" : ""}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
