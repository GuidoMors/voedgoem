import { useEffect, useRef } from "react";
import { COLS } from "./core";
import { clearBoard, fillCell } from "./draw";
import type { TeamSnapshot } from "./types";

// Somebody else's whole board. CSS decides how large it is shown.
export function MiniBoard({ team }: { team: TeamSnapshot }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const cell = Math.max(6, Math.min(24, Math.floor(720 / team.width)));
  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!context) return;
    clearBoard(context, team.width * cell, team.rows * cell);
    context.strokeStyle = "rgba(255,255,255,0.25)";
    for (let x = COLS; x < team.width; x += COLS) {
      context.beginPath();
      context.moveTo(x * cell, 0);
      context.lineTo(x * cell, team.rows * cell);
      context.stroke();
    }
    for (let index = 0; index < team.board.length; index++) {
      const value = Number(team.board[index]);
      if (value) fillCell(context, index % team.width, Math.floor(index / team.width), cell, value);
    }
    for (const piece of team.pieces) for (const [x, y] of piece.cells) fillCell(context, x, y, cell, piece.type);
  }, [team, cell]);
  return <canvas ref={canvas} className={`board-canvas ${team.alive ? "" : "dim"}`} width={team.width * cell} height={team.rows * cell} />;
}
