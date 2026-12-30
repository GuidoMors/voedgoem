import { useEffect, useRef, useState, type ReactNode } from "react";
import { api } from "../../api";
import { Person } from "../../avatar/Avatar";
import { Modal } from "../../components/Modal";
import type { GameLobbyProps } from "../types";
import { ClockEditor } from "./ClockEditor";
import { Dial } from "./Dial";
import { Game } from "./Game";
import { HostMenu } from "./HostMenu";
import { handGroups, requiredSegment } from "./layout";
import { clockTitle, StandardRules, TurnOrder } from "./parts";
import { Results } from "./Results";
import type { PassTimeClock, PassTimeSnapshot } from "./types";

export type PassTimeProps = GameLobbyProps<PassTimeSnapshot> & { hostControls?: ReactNode };

function ClockHead({ clock }: { clock: PassTimeClock }) {
  return <header className="pt-clock-head"><h1>{clockTitle(clock)}</h1><span>Level {clock.level}</span></header>;
}

function Players({ snapshot, userId, isHost, isAdmin, isDisplay, send }: PassTimeProps) {
  const [chosenId, setChosenId] = useState<string | null>(null);
  const seats = snapshot.seats;
  const at = seats.findIndex(seat => seat.id === chosenId);
  const canEdit = !isDisplay && (isHost || isAdmin) && seats.length > 0;
  const shares = seats.length > 6;
  const move = (direction: -1 | 1) => {
    const order = seats.map(seat => seat.id);
    [order[at], order[at + direction]] = [order[at + direction], order[at]];
    send({ type: "set_order", userIds: order });
  };
  const spot = (i: number) => {
    const seat = seats[i];
    const inside = <><span className="pt-seat-number">{i + 1}</span>{seat
      ? <Person id={seat.id} name={seat.username} size={18} isYou={seat.id === userId} disconnected={!seat.connected} />
      : "Open seat"}{seat?.id === snapshot.host.id && <small>Host</small>}</>;
    if (!seat) return <span key={i} className="pt-seat is-open">{inside}</span>;
    return canEdit
      ? <button key={i} type="button" className="pt-seat" aria-pressed={i === at} onClick={() => setChosenId(i === at ? null : seat.id)}>{inside}</button>
      : <span key={i} className="pt-seat">{inside}</span>;
  };
  return <section>
    <div className="pt-row"><h2>{seats.length} of {snapshot.maxPlayers} players</h2>{shares && <span>Each row shares a hand</span>}</div>
    <div className="pt-seats">{[0, 1, 2, 3, 4, 5].flatMap(i => [spot(i), spot(i + 6)])}</div>
    {snapshot.options.join && !isDisplay && <button type="button" className="pt-outline pt-join" onClick={() => send({ type: "join" })}>Take a seat</button>}
    {snapshot.spectators.length > 0 && <p className="pt-quiet">Watching: {snapshot.spectators.map(person => person.username).join(", ")}</p>}
    {canEdit && <div className="pt-seat-tools">
      {at < 0 ? <span>{isAdmin ? "Pick a player to move or remove them." : "Pick a player to remove them."}</span> : <>
        {isAdmin && <><button type="button" disabled={at === 0} onClick={() => move(-1)}>Move up</button>
        <button type="button" disabled={at === seats.length - 1} onClick={() => move(1)}>Move down</button></>}
        <button type="button" disabled={seats[at].id === userId} onClick={() => { send({ type: "kick", userId: seats[at].id }); setChosenId(null); }}>Remove</button>
      </>}
    </div>}
  </section>;
}

function Setup(props: PassTimeProps) {
  const { snapshot, isHost, isAdmin, isDisplay, send } = props;
  const [clocks, setClocks] = useState(snapshot.starterClocks);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const clock = snapshot.lobbyClock ?? clocks[0];
  const select = (next: PassTimeClock, handBoundary = snapshot.handBoundary) => send({ type: "select_clock", clock: next, handBoundary });

  /** Shows the catalog and gives the host's lobby the current version of its clock. */
  const load = (next: PassTimeClock[]) => {
    setClocks(next);
    const current = next.find(item => item.id === snapshot.lobbyClock?.id) ?? next[0];
    if (isHost && current) select(current);
  };
  useEffect(() => {
    let active = true;
    api<{ clocks: PassTimeClock[] }>("/api/pass-time/clocks")
      .then(result => { if (active) load(result.clocks); })
      .catch(reason => { if (active) setCatalogError(reason instanceof Error ? reason.message : "Please try again later."); });
    return () => { active = false; };
  }, []);

  if (!clock) return <p className="error">There are no clocks to play.</p>;
  const levels = [...new Set(clocks.map(item => item.level))].sort((a, b) => a - b);
  const choices = clocks.filter(item => item.level === clock.level).sort((a, b) => a.name.localeCompare(b.name));
  const canChoose = isHost && !isDisplay;
  const few = snapshot.seats.length < 2;

  return <div className="pt-screen is-setup">
    <div className="pt-stage">
      <ClockHead clock={clock} />
      <Dial clock={clock} hand={snapshot.handBoundary} cropped onBoundary={canChoose ? boundary => select(clock, boundary) : undefined} />
    </div>
    <div className="pt-side">
      {(canChoose || isAdmin) && <section>
        <div className="pt-row"><h2>{canChoose ? "Choose a clock" : "Clocks"}</h2>{isAdmin && <button type="button" onClick={() => setEditing(true)}>Edit clocks</button>}</div>
        {canChoose && <>
          <div className="pt-levels" style={{ gridTemplateColumns: `repeat(${levels.length}, minmax(0, 1fr))` }}>{levels.map(level => <button key={level} type="button" aria-label={`Level ${level}`} aria-pressed={level === clock.level} onClick={() => select(clocks.find(item => item.level === level)!)}>{level}</button>)}</div>
          <div className="pt-choices">{choices.map(item => <button key={item.id} type="button" aria-pressed={item.id === clock.id} onClick={() => select(item)}>{clockTitle(item)}</button>)}</div>
        </>}
        {catalogError && <p className="error">Could not load all clocks. {catalogError} You can still play the standard ones.</p>}
      </section>}
      <Players {...props} />
      {canChoose ? <div className="pt-start">
        <button type="button" className="pt-gold" disabled={few} onClick={() => send({ type: "start", clock, handBoundary: snapshot.handBoundary })}>Begin deliberation</button>
        {few && <p className="pt-quiet">You need at least 2 players.</p>}
      </div> : <p className="pt-quiet">Waiting for {snapshot.host.name} to choose a clock and begin.</p>}
    </div>
    <StandardRules />
    {editing && <Modal title="Edit clocks" wide themeGame="pass-time" className="pt-modal" onClose={() => setEditing(false)}><ClockEditor clocks={clocks} onSaved={load} /></Modal>}
  </div>;
}

function Deliberation({ snapshot, userId, isHost, isDisplay, send }: PassTimeProps) {
  const clock = snapshot.clock;
  if (!clock) return <p className="error">No clock has been selected.</p>;
  const canMove = isHost && !isDisplay;
  return <div className="pt-screen is-setup">
    <div className="pt-stage">
      <ClockHead clock={clock} />
      <Dial clock={clock} hand={snapshot.handBoundary} cropped onBoundary={canMove ? boundary => send({ type: "set_hand", boundary }) : undefined} />
      {canMove && <p className="pt-quiet">Pick a blue dot to move the hand.</p>}
    </div>
    <div className="pt-side">
      <header className="pt-head"><h1>Make a plan</h1><p>Talk it over now. The cards are dealt when play starts.</p></header>
      <section>
        <h2>Order of play</h2>
        <TurnOrder seats={snapshot.seats} rows={handGroups(snapshot.seats, false)} userId={userId} />
      </section>
      {canMove ? <button type="button" className="pt-gold" onClick={() => send({ type: "begin" })}>Start play</button>
        : <p className="pt-quiet">Waiting for {snapshot.host.name} to start play.</p>}
    </div>
    <StandardRules />
  </div>;
}

/** Fills in what an older server does not send: card colors, the open segments of a card and every broken rule. */
const complete = (snapshot: PassTimeSnapshot): PassTimeSnapshot => {
  const only = requiredSegment(snapshot.clock?.rules ?? [], snapshot.turnNumber + 1);
  return {
    ...snapshot,
    seats: snapshot.seats.map(seat => ({ ...seat, handColors: seat.handColors ?? Array(seat.cardCount).fill("unknown") })),
    hand: snapshot.hand.map(card => ({ ...card, openSegments: card.openSegments ?? (only === null ? [0, 1, 2, 3, 4, 5] : [only]) })),
    outcomeReasons: snapshot.outcomeReasons ?? (snapshot.outcomeReason ? [snapshot.outcomeReason] : []),
    outcomeSegments: snapshot.outcomeSegments ?? (snapshot.outcomeSegment === null ? [] : [snapshot.outcomeSegment])
  };
};

export function PassTimeLobby(input: PassTimeProps) {
  const props = { ...input, snapshot: complete(input.snapshot) };
  const { snapshot, isHost, isDisplay, hostControls, send } = props;
  // The cards everyone could see at the end of play. Only someone who saw the play gets the animated reveal, not after a reload.
  const known = useRef<ReadonlySet<string> | null>(null);
  if (snapshot.phase === "playing") known.current = new Set(snapshot.board.flat().filter(card => card.faceUp).map(card => card.id));
  else if (snapshot.phase !== "results") known.current = null;
  const canEnd = isHost && !isDisplay && snapshot.phase === "playing";
  const canGoBack = isHost && !isDisplay && snapshot.phase === "draft" && snapshot.options.backToLobby;
  return <div className="pass-time-page">
    {(canEnd || canGoBack || hostControls) && <HostMenu key={snapshot.phase}>
      {canEnd && <section><h2>End this game</h2><p>All cards are revealed and the game counts as a loss.</p><button type="button" className="danger" onClick={() => send({ type: "end_game" })}>End game</button></section>}
      {canGoBack && <section><h2>Change the setup</h2><p>Everyone goes back to the lobby and keeps their seat.</p><button type="button" onClick={() => send({ type: "back_to_lobby" })}>Return to lobby</button></section>}
      {hostControls}
    </HostMenu>}
    {snapshot.phase === "lobby" && <Setup {...props} />}
    {snapshot.phase === "draft" && <Deliberation {...props} />}
    {snapshot.phase === "playing" && <Game {...props} />}
    {snapshot.phase === "results" && <Results {...props} known={known.current} />}
  </div>;
}
