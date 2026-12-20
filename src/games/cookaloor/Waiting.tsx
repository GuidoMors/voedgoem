import { useEffect, useState, type ReactNode } from "react";
import { Person } from "../../avatar/Avatar";
import { KickButton } from "../../components/KickButton";
import type { GameLobbyProps } from "../types";
import { Balloon } from "./Balloon";
import { CooperativeHighScore, useHighScore } from "./HighScore";
import { KitchenPreview } from "./KitchenPreview";
import type { CookaloorMode, CookaloorSnapshot } from "./types";

const MODES: { id: CookaloorMode; name: string; line: string }[] = [
  { id: "cooperative", name: "Co-op", line: "One team, three lives. Serve as many orders as you can." },
  { id: "versus", name: "Versus", line: "Red against Blue. Every dish you serve sends the other team a new order." },
  { id: "impasta", name: "Impasta", line: "Serve every order in time, but somebody in the kitchen is a fake." }
];
const TEAMS = [1, 2] as const;
const teamName = (team: 1 | 2) => team === 1 ? "Red" : "Blue";

// Why the round cannot start yet, or null when everything is ready.
export function startProblem(snapshot: Pick<CookaloorSnapshot, "mode" | "kitchenId" | "kitchenName" | "kitchens" | "players">) {
  if (snapshot.mode === "versus" && TEAMS.some(team => !snapshot.players.some(player => player.team === team))) {
    return "Both teams need at least one chef";
  }
  const minPlayers = snapshot.kitchens.find(kitchen => kitchen.id === snapshot.kitchenId)?.minPlayers ?? (snapshot.mode === "impasta" ? 3 : 1);
  if (snapshot.players.length >= minPlayers) return null;
  return minPlayers === 1 ? "The kitchen needs a chef first" : `${snapshot.mode === "impasta" ? "Impasta" : snapshot.kitchenName} needs ${minPlayers} chefs`;
}

// A choice only the host can make; everybody else sees the same card without a button.
function Choice({ chosen, locked, onChoose, className, children }: {
  chosen: boolean; locked: boolean; onChoose: () => void; className: string; children: ReactNode;
}) {
  const classes = `ck-choice ${className}${chosen ? " chosen" : ""}${locked ? " locked" : ""}`;
  return locked
    ? <div className={classes} aria-current={chosen || undefined}>{children}</div>
    : <button type="button" className={classes} aria-pressed={chosen} onClick={() => { if (!chosen) onChoose(); }}>{children}</button>;
}

export function Waiting({ snapshot, userId, isHost, isAdmin, isDisplay, send }: GameLobbyProps<CookaloorSnapshot>) {
  const { mode, players, maxPlayers } = snapshot;
  const me = players.find(player => player.id === userId);
  const versus = mode === "versus";
  const { state: highScore, retry } = useHighScore(snapshot.kitchenId, mode === "cooperative");
  const problem = startProblem(snapshot);

  // Quick presses on + and - count on from the last press instead of waiting for the server.
  const savedMinutes = Math.round(snapshot.impastaDurationSeconds / 60);
  const [pendingMinutes, setPendingMinutes] = useState<number | null>(null);
  useEffect(() => {
    if (pendingMinutes === null) return;
    if (pendingMinutes === savedMinutes) { setPendingMinutes(null); return; }
    const timer = window.setTimeout(() => setPendingMinutes(null), 3000);
    return () => window.clearTimeout(timer);
  }, [pendingMinutes, savedMinutes]);
  const minutes = pendingMinutes ?? savedMinutes;
  const setMinutes = (value: number) => {
    setPendingMinutes(value);
    send({ type: "setImpastaDuration", seconds: value * 60 });
  };

  const joinTeams: (1 | 2 | null)[] = me || isDisplay ? [] : versus ? [...TEAMS] : [null];
  const openSpots = Math.max(0, maxPlayers - players.length);
  return (
    <div className="ck-ui ck-lobby">
      <header className="ck-lobby-head">
        <img className="cookaloor-logo" src="/cookaloor/gameLogo_resized9.png" alt="Cookaloor" />
        <h1><Balloon text={snapshot.name} /></h1>
        <section className="ck-watching" aria-label="Spectators">
          <span>{snapshot.spectators.length ? "Watching" : "Nobody is watching"}</span>
          {snapshot.spectators.map(person =>
            <span className="ck-spectator" key={person.id}>
              <Person id={person.id} name={person.username} size={25} isYou={person.id === userId} />
              {person.id === snapshot.host.id && <small>host</small>}
            </span>)}
        </section>
      </header>
      <section className="ck-tickets" role="list" aria-label={`Chefs, ${players.length} of ${maxPlayers}`} data-seats={maxPlayers}>
        {players.map((player, index) => {
          const tag = [player.id === userId && "You", player.id === snapshot.host.id && "host"].filter(Boolean).join(", ");
          return <div className="ck-slot" role="listitem" key={player.id}>
            <div className="ck-ticket-edge"><div className={`ck-ticket${versus ? ` team-${player.team}` : ""}`}>
              <span className="ck-ticket-number">{String(index + 1).padStart(2, "0")}</span>
              <Person id={player.id} name={player.username} size={50} isYou={player.id === userId} disconnected={!player.connected} />
              {versus && <span className={`cookaloor-team-name team-${player.team}`}>{teamName(player.team)}</span>}
              {tag && <span className="ck-tag">{tag === "host" ? "Host" : tag}</span>}
              <KickButton id={player.id} name={player.username} isHost={isHost} isAdmin={isAdmin} send={send} />
            </div></div>
          </div>;
        })}
        {Array.from({ length: openSpots }, (_, index) => {
          const number = String(players.length + index + 1).padStart(2, "0");
          const team = joinTeams[index];
          return <div className="ck-slot" role="listitem" key={number}>
            {team === undefined
              ? <div className="ck-open-ticket"><span>{number}</span><span>Open</span></div>
              : <button type="button" className={`ck-open-ticket join${team ? ` team-${team}` : ""}`}
                onClick={() => send(team ? { type: "seat", team } : { type: "seat" })}>
                <span>{number}</span><span>Join{team ? ` ${teamName(team)}` : ""}</span>
              </button>}
          </div>;
        })}
      </section>
      <div className="ck-counter">
        <section className="ck-modes" aria-label="Mode">
          {MODES.map(({ id, name, line }) =>
            <Choice key={id} className="ck-mode" chosen={mode === id} locked={!isHost} onChoose={() => send({ type: "setMode", mode: id })}>
              <strong>{name}</strong><span>{line}</span>
            </Choice>)}
          <p className="ck-mode-line">{MODES.find(candidate => candidate.id === mode)?.line}</p>
        </section>
        <section className="ck-kitchens" aria-label="Kitchen">
          <KitchenPreview grid={snapshot.grid} name={snapshot.kitchenName} />
          <div className="ck-kitchen-choices">
            {snapshot.kitchens.map(kitchen =>
              <Choice key={kitchen.id} className="ck-kitchen" chosen={snapshot.kitchenId === kitchen.id} locked={!isHost}
                onChoose={() => send({ type: "setKitchen", kitchenId: kitchen.id })}>{kitchen.name}</Choice>)}
          </div>
        </section>
        <section className="ck-slip" aria-label="Order slip">
          <div className="ck-slip-body">
            {mode === "cooperative" && (!highScore || highScore.status === "loading"
              ? <p>Loading high score...</p>
              : highScore.status === "error"
                ? <p role="alert">Could not load the high score: {highScore.error} <button type="button" className="ck-plain-button" onClick={retry}>Retry</button></p>
                : <CooperativeHighScore score={highScore.score} />)}
            {versus && <>
              <div className="ck-team-counts">
                {TEAMS.map(team => <div key={team} className={team === 1 ? "ck-tone-red" : "ck-tone-blue"}>
                  <Balloon text={teamName(team)} className="ck-size-team" />
                  <Balloon text={players.filter(player => player.team === team).length} className="ck-size-count" />
                </div>)}
              </div>
              {me && <button type="button" className="ck-plain-button" onClick={() => send({ type: "setTeam", team: me.team === 1 ? 2 : 1 })}>Switch my team</button>}
            </>}
            {mode === "impasta" && <div className="ck-minutes">
              <Balloon text="Minutes" className="ck-tone-orange ck-size-label" />
              <div role="group" aria-label="Round length in minutes">
                {isHost && <button type="button" className="ck-plain-button" aria-label="One minute less" disabled={minutes <= 1} onClick={() => setMinutes(minutes - 1)}>−</button>}
                <span aria-live="polite"><Balloon text={minutes} className="ck-tone-yellow ck-size-number" /></span>
                {isHost && <button type="button" className="ck-plain-button" aria-label="One minute more" disabled={minutes >= 30} onClick={() => setMinutes(minutes + 1)}>+</button>}
              </div>
            </div>}
          </div>
          <div className="ck-start">
            {isHost ? <>
              {problem && <p role="status">{problem}</p>}
              <button type="button" className="ck-main-button" disabled={!!problem} onClick={() => send({ type: "start" })}>Order up!</button>
            </> : <p role="status">Waiting for {snapshot.host.name} to start</p>}
          </div>
        </section>
      </div>
    </div>
  );
}
