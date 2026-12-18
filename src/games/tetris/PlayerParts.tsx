import { useEffect, useState, type ReactNode } from "react";
import { ControlIcon, type ControlName } from "./ControlIcon";
import { previewShape, type Action } from "./core";
import { PIECE_COLORS } from "./draw";
import type { useControls } from "./useControls";

const GO_MS = 600;

const BUTTONS: { action: Action; className: string; label: string; icon: ControlName }[] = [
  { action: "left", className: "control-left", label: "Move left", icon: "left" },
  { action: "down", className: "control-down", label: "Soft drop", icon: "down" },
  { action: "right", className: "control-right", label: "Move right", icon: "right" },
  { action: "rotateBack", className: "control-rotate-left", label: "Rotate left", icon: "rotateLeft" },
  { action: "hard", className: "control-drop", label: "Hard drop", icon: "drop" },
  { action: "rotate", className: "control-rotate-right", label: "Rotate right", icon: "rotateRight" }
];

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

// The board with everything drawn around and over it. incoming is null outside battles.
export function BoardFrame({ incoming, rows, label, waiting, connected, children }: { incoming: number | null; rows: number; label: string | null; waiting: boolean; connected: boolean; children: ReactNode }) {
  return (
    <div className="tetris-frame">
      {incoming !== null && (
        <div className="garbage-bar" role="img" aria-label={`${incoming} garbage rows incoming`}>
          <i style={{ height: `${Math.min(100, (incoming / rows) * 100)}%` }} />
        </div>
      )}
      <div className={`tetris-board-wrap ${waiting ? "waiting" : ""}`}>
        {children}
        {label && <div key={label} className={`tetris-countdown ${label === "GO" ? "go" : ""}`} role="status">{label}</div>}
        {!connected && <div className="tetris-offline" role="status">Reconnecting…</div>}
      </div>
    </div>
  );
}

export function NextPiece({ type }: { type: number | null }) {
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

export function TouchControls({ controls, waiting }: { controls: ReturnType<typeof useControls>; waiting: boolean }) {
  return (
    <div className={`touch-controls ${waiting ? "waiting" : ""}`}>
      {BUTTONS.map(({ action, className, label, icon }) => (
        <button key={action} type="button" className={className} aria-label={label} {...controls(action)}><ControlIcon name={icon} /></button>
      ))}
    </div>
  );
}
