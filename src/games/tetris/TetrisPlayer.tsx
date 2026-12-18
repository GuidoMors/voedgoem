import { useEffect, useMemo, useRef, useState } from "react";
import type { Send } from "../types";
import { pieceCells, type Action } from "./core";
import { fillCell, ghostCell, sharp } from "./draw";
import { showsScores, type PlayPlan } from "./layout";
import { MiniBoards, PlayerScreen, useCountdown, type Standing } from "./PlayerParts";
import { apply, ghostCells, replay, unconfirmed, type Board, type Press } from "./predict";
import type { TeamSnapshot } from "./types";
import { useControls } from "./useControls";

// A free-for-all player's own board. Mount it anew for every round.
export function TetrisPlayer({ plan, team, others, standing, battle, countdownMs, connected, send }: {
  plan: PlayPlan; team: TeamSnapshot; others: TeamSnapshot[]; standing: Standing; battle: boolean; countdownMs: number; connected: boolean; send: Send;
}) {
  const countdown = useCountdown(countdownMs);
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

  const active = !countdown.waiting && connected;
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

  const size = sharp(plan.cell);
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!context) return;
    context.clearRect(0, 0, team.width * size, team.rows * size);
    board.cells.forEach((value, index) => { if (value) fillCell(context, index % board.width, Math.floor(index / board.width), size, value); });
    const { piece } = board;
    if (!piece) return;
    for (const [x, y] of ghostCells(board)) if (y >= 0) ghostCell(context, x, y, size, piece.type);
    for (const [x, y] of pieceCells(piece)) if (y >= 0) fillCell(context, x, y, size, piece.type);
  }, [board, team.width, team.rows, size]);

  return (
    <>
      <PlayerScreen {...{ plan, standing, countdown, connected, controls }} next={board.queue[0] ?? null} incoming={battle ? team.incoming : null}>
        <canvas ref={canvas} className="board-canvas" width={team.width * size} height={team.rows * size} />
      </PlayerScreen>
      <MiniBoards minis={plan.minis} teams={others} teamMode={false} scores={showsScores(false, others.length)} />
    </>
  );
}
