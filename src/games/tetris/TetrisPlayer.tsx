import { useEffect, useMemo, useRef, useState } from "react";
import type { Send } from "../types";
import { pieceCells, type Action } from "./core";
import { clearBoard, fillCell, ghostCell } from "./draw";
import { BoardFrame, NextPiece, TouchControls, useCountdown } from "./PlayerParts";
import { apply, ghostCells, replay, unconfirmed, type Board, type Press } from "./predict";
import type { TeamSnapshot } from "./types";
import { useControls } from "./useControls";

const CELL = 26;

// A free-for-all player's own board. Mount it anew for every round.
export function TetrisPlayer({ team, battle, countdownMs, connected, send }: { team: TeamSnapshot; battle: boolean; countdownMs: number; connected: boolean; send: Send }) {
  const { waiting, label } = useCountdown(countdownMs);
  const presses = useRef<Press[]>([]);
  // Continue counting after a refresh, or the server would take new key presses for old ones.
  const seq = useRef(team.members[0]?.ack ?? 0);
  // Counts key presses, only to draw again after each one.
  const [pressed, setPressed] = useState(0);

  const board = useMemo(() => {
    presses.current = unconfirmed(presses.current, team, performance.now());
    return replay(team, presses.current);
  }, [team, pressed]);
  const latest = useRef<Board>(board);
  latest.current = board;

  const active = !waiting && connected;
  const controls = useControls(active, (action: Action) => {
    const { piece } = latest.current;
    if (!active || !piece) return;
    const press = { seq: ++seq.current, action, serial: piece.serial, at: performance.now() };
    presses.current = [...presses.current, press];
    send({ type: "input", action, seq: press.seq, serial: press.serial });
    // Several presses can arrive before the next render.
    latest.current = apply(latest.current, action);
    setPressed(count => count + 1);
  });

  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!context) return;
    clearBoard(context, team.width * CELL, team.rows * CELL);
    board.cells.forEach((value, index) => { if (value) fillCell(context, index % board.width, Math.floor(index / board.width), CELL, value); });
    const { piece } = board;
    if (!piece) return;
    for (const [x, y] of ghostCells(board)) if (y >= 0) ghostCell(context, x, y, CELL, piece.type);
    for (const [x, y] of pieceCells(piece)) if (y >= 0) fillCell(context, x, y, CELL, piece.type);
  }, [board, team.width, team.rows]);

  return (
    <div className="tetris-player">
      <div className="tetris-main">
        <BoardFrame incoming={battle ? team.incoming : null} rows={team.rows} label={label} waiting={waiting} connected={connected}>
          <canvas ref={canvas} className="board-canvas" width={team.width * CELL} height={team.rows * CELL} />
        </BoardFrame>
        <div className="tetris-side">
          <div className="stat"><span>Score</span><strong>{team.score}</strong></div>
          <div className="stat"><span>Level</span><strong>{team.level}</strong></div>
          <NextPiece type={board.queue[0] ?? null} />
        </div>
      </div>
      <TouchControls controls={controls} waiting={waiting} />
      <p className="muted small">← → / A D move · ↑ / W / X rotate · Z rotate back · ↓ / S soft drop · Space hard drop</p>
    </div>
  );
}
