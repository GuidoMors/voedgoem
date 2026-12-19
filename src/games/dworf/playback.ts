import { useCallback, useEffect, useRef, useState } from "react";
import type { DworfEvent, DworfSnapshot } from "./types";

const newest = (events: DworfEvent[]) => events.at(-1)?.id ?? 0;

// What the table looks like while an event plays: the last finished table, with the board from just before the event.
// Building on the old snapshot keeps the log, the turn and the results from giving away the outcome.
export function duringEvent(latest: DworfSnapshot, settled: DworfSnapshot, event: DworfEvent, viewerId: string): DworfSnapshot {
  const { before } = event;
  const alive = (id: string) => before.players.some(player => player.id === id && !player.dead);
  const diesNow = latest.players.some(player => player.dead && alive(player.id) && player.id === viewerId);
  return {
    ...latest,
    phase: "playing",
    turnId: settled.turnId, step: settled.step, row: settled.row, log: settled.log, lastTurn: settled.lastTurn,
    // An eliminated dwarf has no cards left: don't empty the hand before it happens.
    me: diesNow ? settled.me : latest.me,
    winner: null, endReason: null, monsterOptions: null, monsterActive: null,
    tunnels: before.tunnels, gems: before.gems, monsters: before.monsters, monsterTypes: before.monsterTypes, monsterNext: before.monsterNext,
    goals: latest.goals.map((goal, index) => before.revealed.includes(goal.index) ? goal : { ...settled.goals[index], revealed: false }),
    players: settled.players.map(player => ({ ...player, ...before.players.find(item => item.id === player.id) }))
  };
}

// Plays the events of new snapshots one by one. Events from before the table was opened are not played.
export function usePlayback(latest: DworfSnapshot, viewerId: string) {
  const [doneId, setDoneId] = useState(() => newest(latest.events));
  const settled = useRef(latest);
  const pending = latest.events.filter(event => event.id > doneId);
  const event = pending[0] ?? null;
  useEffect(() => { if (!event) settled.current = latest; }, [event, latest]);

  const lastId = newest(latest.events);
  const finish = useCallback((id: number) => setDoneId(current => Math.max(current, id)), []);
  const skip = useCallback(() => finish(lastId), [finish, lastId]);
  // Nobody is watching a hidden tab, so don't let events pile up there.
  const busy = !!event;
  useEffect(() => {
    if (!busy) return;
    const check = () => { if (document.hidden) skip(); };
    check();
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, [busy, skip]);

  return { event, waiting: pending.length - 1, finish, skip, snapshot: event ? duringEvent(latest, settled.current, event, viewerId) : latest };
}
