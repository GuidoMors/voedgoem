import type { Send } from "../types";
import { BoardCanvas, followColumn } from "./BoardCanvas";
import type { PlayPlan } from "./layout";
import { MiniBoards, PlayerScreen, boxStyle, useCountdown, type Standing } from "./PlayerParts";
import type { TeamSnapshot } from "./types";
import { useControls } from "./useControls";

export const TEAM_COLORS = ["#ef4444", "#3b82f6", "#22c55e", "#eab308", "#a855f7", "#f97316", "#14b8a6", "#ec4899"];

// Teammates you cannot count on right now.
function teammates(team: TeamSnapshot, userId: string) {
  const others = team.members.filter(member => member.id !== userId);
  const list = (name: string, members: typeof others) => members.length === 0 ? [] : [`${members.length > 2 ? `${members.length} teammates` : members.map(member => member.username).join(" and ")} ${name}`];
  return [...list("reconnecting", others.filter(member => !member.out && !member.connected)), ...list("out", others.filter(member => member.out))].join(" · ");
}

// The shared board lives on the server; this only sends key presses and draws the result.
export function TeamPlayer({ plan, team, others, standing, userId, battle, countdownMs, connected, send }: {
  plan: PlayPlan; team: TeamSnapshot; others: TeamSnapshot[]; standing: Standing; userId: string; battle: boolean; countdownMs: number; connected: boolean; send: Send;
}) {
  const countdown = useCountdown(countdownMs);
  const active = !countdown.waiting && connected;
  const controls = useControls(active, action => { if (active) send({ type: "input", action }); });
  const { cell, view, strip } = plan;
  const from = followColumn(team, userId, view);

  return (
    <>
      <PlayerScreen
        {...{ plan, standing, countdown, connected, controls }}
        next={team.members.find(member => member.id === userId)?.next ?? null}
        incoming={battle ? team.incoming : null}
        message={teammates(team, userId)}
        edges={{ left: from > 0, right: from + view < team.width }}
      >
        <BoardCanvas {...{ team, cell, from, view }} myId={userId} />
      </PlayerScreen>
      {strip && <div className="mini-board" role="img" aria-label="Your whole team's board" style={boxStyle(strip)}><div className="mini-canvas" style={{ height: strip.height }}><BoardCanvas team={team} cell={strip.width / team.width} frame={{ from, view }} /></div></div>}
      <MiniBoards minis={plan.minis} teams={others} teamMode scores own={{ team, from, view }} />
    </>
  );
}
