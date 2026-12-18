import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Person } from "../../avatar/Avatar";
import { BoardCanvas } from "./BoardCanvas";
import { ControlIcon, type ControlName } from "./ControlIcon";
import { previewShape, type Action } from "./core";
import { PIECE_COLORS } from "./draw";
import { WHOLE, type Box, type ButtonName, type MiniPlan, type PlayPlan } from "./layout";
import type { TeamSnapshot } from "./types";
import type { useControls } from "./useControls";

const GO_MS = 600;

const BUTTONS: { action: Action & ButtonName; label: string; icon: ControlName }[] = [
  { action: "left", label: "Move left", icon: "left" },
  { action: "rotateBack", label: "Rotate left", icon: "rotateLeft" },
  { action: "down", label: "Soft drop", icon: "down" },
  { action: "rotate", label: "Rotate right", icon: "rotateRight" },
  { action: "hard", label: "Hard drop", icon: "drop" },
  { action: "right", label: "Move right", icon: "right" }
];

export const boxStyle = ({ left, top, width, height }: Box): CSSProperties => ({ left, top, width, height });

// 3-2-1-GO, from the time left when this client first heard of it. Shows nothing after joining mid-game.
export function useCountdown(countdownMs: number) {
  const [endsAt, setEndsAt] = useState(() => (countdownMs > 0 ? performance.now() + countdownMs : -Infinity));
  const [now, setNow] = useState(() => performance.now());
  // Updates can arrive late but never early, so the earliest end is the right one.
  useEffect(() => {
    if (countdownMs > 0) setEndsAt(current => Math.min(current, performance.now() + countdownMs));
  }, [countdownMs]);
  const left = endsAt - now;
  const running = left > -GO_MS;
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => setNow(performance.now()), 50);
    return () => window.clearInterval(timer);
  }, [running]);
  return { waiting: left > 0, label: left > 0 ? String(Math.min(3, Math.ceil(left / 1000))) : running ? "GO" : null };
}

// What a player needs to see besides the other boards.
export interface Standing { score: number; level: number; place: number; places: number }

// Your board and everything that belongs to it. incoming is null outside battles.
export function PlayerScreen({ plan, standing, next, incoming, message, countdown: { waiting, label }, connected, controls, edges, children }: {
  plan: PlayPlan;
  standing: Standing;
  next: number | null;
  incoming: number | null;
  // Shown when there is no garbage warning.
  message?: string;
  countdown: ReturnType<typeof useCountdown>;
  connected: boolean;
  controls: ReturnType<typeof useControls>;
  // Whether there is more board to the left and right of the view.
  edges?: { left: boolean; right: boolean };
  children: ReactNode;
}) {
  const { stats, status, buttons } = plan;
  return (
    <>
      <div className={`tetris-stats ${stats.kind} ${stats.large ? "large" : ""} ${stats.right ? "right" : ""}`} style={boxStyle(stats)}>
        <div className="stat"><span>Score</span><strong>{standing.score.toLocaleString("en")}</strong></div>
        <div className="stat"><span>Level</span><strong>{standing.level}</strong></div>
        {standing.places > 1 && <div className="stat"><span>Place</span><strong>{standing.place} of {standing.places}</strong></div>}
        {!plan.next && <NextPiece type={next} />}
      </div>
      {plan.next && <div className={`tetris-stats column ${stats.large ? "large" : ""}`} style={boxStyle(plan.next)}><NextPiece type={next} /></div>}
      <div className={`tetris-own ${waiting ? "waiting" : ""} ${incoming ? "incoming" : ""}`} style={boxStyle(plan.board)}>
        {children}
        {edges?.left && <i className="tetris-more left" aria-hidden="true">◀</i>}
        {edges?.right && <i className="tetris-more right" aria-hidden="true">▶</i>}
        {label && <div key={label} className={`tetris-countdown ${label === "GO" ? "go" : ""}`} role="status">{label}</div>}
        {!connected && <div className="tetris-offline" role="status">Reconnecting…</div>}
      </div>
      <div className="tetris-status" style={boxStyle(status)}>
        {incoming ? <span className="tetris-warning" role="status">▲ {incoming} garbage {incoming === 1 ? "row" : "rows"}{status.compact ? "" : " incoming"}</span>
          : message ? <span>{message}</span>
          : !buttons && <span>← → move · ↑ rotate · Z rotate back · ↓ soft drop · Space hard drop</span>}
      </div>
      {buttons && (
        <div className={`touch-controls ${waiting ? "waiting" : ""}`}>
          {BUTTONS.map(({ action, label: name, icon }) => (
            <button key={action} type="button" style={boxStyle(buttons[action])} aria-label={name} {...controls(action)}><ControlIcon name={icon} /></button>
          ))}
        </div>
      )}
    </>
  );
}

function NextPiece({ type }: { type: number | null }) {
  return (
    <div className="stat">
      <span>Next</span>
      <div className="next-piece">
        {type && previewShape(type).map((row, y) => (
          <div key={y} className="next-row">{row.map((filled, x) => <i key={x} style={{ background: filled ? PIECE_COLORS[type] : "transparent" }} />)}</div>
        ))}
      </div>
    </div>
  );
}

// Boards that are only looked at, with a name below each. own is set when one of them is your whole team's board.
export function MiniBoards({ minis, teams, teamMode, scores, own }: { minis: MiniPlan[]; teams: TeamSnapshot[]; teamMode: boolean; scores: boolean; own?: { team: TeamSnapshot; from: number; view: number } }) {
  return minis.map(({ id, box, width, height }) => {
    const whole = id === WHOLE ? own : undefined;
    const team = whole?.team ?? teams.find(item => String(item.index) === id);
    if (!team) return null;
    const score = team.score.toLocaleString("en");
    return (
      <div key={id} className={`mini-board ${team.alive ? "" : "out"}`} style={boxStyle(box)}>
        <div className="mini-canvas" style={{ width, height }}>
          <BoardCanvas team={team} cell={width / team.width} frame={whole && { from: whole.from, view: whole.view }} />
        </div>
        <div className="mini-name">
          {whole ? "Your whole team" : teamMode ? `Team ${team.index + 1}` : <Person id={team.members[0].id} name={team.members[0].username} size={scores ? 11 : 8} disconnected={!team.members[0].connected} />}
        </div>
        {!whole && scores && <div className="mini-score">{team.alive ? "" : "Out · "}{score}{teamMode && ` · ${team.members.map(member => member.username).join(", ")}`}</div>}
      </div>
    );
  });
}
