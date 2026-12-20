import { useEffect, useRef, useState, type ReactNode } from "react";
import { Person } from "../../avatar/Avatar";
import type { Send } from "../types";
import type { DroewgoemSnapshot } from "./types";

/** "Host controls" in the top menu: removing players, adding spectators and the shared test bots. */
export function DroewHostMenu({ snapshot, userId, isHost, isAdmin, isDisplay, send, children }: {
  snapshot: DroewgoemSnapshot; userId: string; isHost: boolean; isAdmin: boolean; isDisplay?: boolean; send: Send;
  /** The shared test-bot panel, for admins. */
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !menu.current?.contains(event.target)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        toggle.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);
  if ((!isHost && !isAdmin) || isDisplay) return null;
  const canKick = snapshot.phase !== "results";
  const players = snapshot.players.filter(player => player.active);
  const addable = isAdmin && snapshot.phase === "playing" && snapshot.mode === "rounds"
    ? snapshot.spectators.filter(person => !players.some(player => player.id === person.id)) : [];
  const rounds = snapshot.phase === "playing" && snapshot.mode === "rounds" && snapshot.step !== "error";
  const drawer = snapshot.players.find(player => player.id === snapshot.drawerId);
  if (!canKick && !children) return null;
  return <div className="droew-host" ref={menu}>
    <button ref={toggle} type="button" className="navtab droew-host-toggle" aria-expanded={open} aria-controls="droew-host-menu"
      onClick={() => setOpen(value => !value)}>Host controls</button>
    {open && <div id="droew-host-menu" className="droew-host-menu" role="group" aria-label="Host controls">
      {canKick && <section>
        {rounds && <div className="droew-skip">
          <h2>Current turn</h2>
          <button type="button" disabled={snapshot.step !== "select" && snapshot.step !== "draw"}
            onClick={() => { send({ type: "skip_turn", turn: snapshot.turn }); setOpen(false); }}>Skip turn{drawer ? ` of ${drawer.username}` : ""}</button>
        </div>}
        <h2>Kick a player</h2>
        {players.length === 0 ? <p>No players to remove.</p> : <ul>
          {players.map(player => <li key={player.id}>
            <Person id={player.id} name={player.username} size={24} isYou={player.id === userId} disconnected={!player.connected} />
            <button type="button" aria-label={`Kick ${player.username}`} onClick={() => send({ type: "kick", userId: player.id })}>Kick</button>
          </li>)}
        </ul>}
        {addable.length > 0 && <>
          <h2>Add a spectator</h2>
          <ul>{addable.map(person => <li key={person.id}>
            <Person id={person.id} name={person.username} size={24} isYou={person.id === userId} />
            <button type="button" aria-label={`Add ${person.username} to the game`} onClick={() => send({ type: "add_player", userId: person.id })}>Add</button>
          </li>)}</ul>
        </>}
      </section>}
      {children}
    </div>}
  </div>;
}
