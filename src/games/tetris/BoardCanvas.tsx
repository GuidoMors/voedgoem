import { useEffect, useRef } from "react";
import { COLS } from "./core";
import { fillCell, ghostCell, outlineCell, sharp } from "./draw";
import type { TeamSnapshot } from "./types";

interface Props {
  team: TeamSnapshot;
  // Size of one block in CSS pixels.
  cell: number;
  // The columns to show; all of them by default.
  from?: number;
  view?: number;
  // This player's piece gets a ghost and a white outline.
  myId?: string;
  // Marks the columns that the main view shows.
  frame?: { from: number; view: number };
}

// Any board exactly as the server sent it, or part of one.
export function BoardCanvas({ team, cell, from = 0, view = team.width, myId, frame }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const size = sharp(cell);
  const frameFrom = frame?.from;
  const frameView = frame?.view;
  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!context) return;
    context.clearRect(0, 0, view * size, team.rows * size);
    context.save();
    context.translate(-from * size, 0);
    // Lane dividers show where each member's pieces enter.
    context.fillStyle = "rgba(255,255,255,0.25)";
    for (let x = COLS; x < team.width; x += COLS) context.fillRect(x * size, 0, Math.max(1, size / 26), team.rows * size);
    for (let index = 0; index < team.board.length; index++) {
      const value = Number(team.board[index]);
      const x = index % team.width;
      if (value && x >= from && x < from + view) fillCell(context, x, Math.floor(index / team.width), size, value);
    }
    for (const piece of team.pieces) {
      const mine = piece.id === myId;
      if (mine) for (const [x, y] of piece.ghost) ghostCell(context, x, y, size, piece.type);
      for (const [x, y] of piece.cells) {
        fillCell(context, x, y, size, piece.type);
        if (mine) outlineCell(context, x, y, size, "#fff");
      }
    }
    if (frameFrom !== undefined && frameView !== undefined) {
      const line = Math.max(2, 2 * (size / cell));
      context.lineWidth = line;
      context.strokeStyle = "#fff";
      context.strokeRect(frameFrom * size + line / 2, line / 2, frameView * size - line, team.rows * size - line);
    }
    context.restore();
  }, [team, cell, size, from, view, myId, frameFrom, frameView]);
  return <canvas ref={canvas} className="board-canvas" width={Math.round(view * size)} height={team.rows * size} />;
}

// The first column in view, so that the player's piece stays in the middle where possible.
export function followColumn(team: TeamSnapshot, myId: string, view: number) {
  const cells = team.pieces.find(piece => piece.id === myId)?.cells ?? [];
  const lane = Math.max(0, team.members.findIndex(member => member.id === myId));
  const focus = cells.length ? cells.reduce((sum, [x]) => sum + x, 0) / cells.length : lane * COLS + COLS / 2;
  return Math.max(0, Math.min(team.width - view, Math.floor(focus - view / 2)));
}
