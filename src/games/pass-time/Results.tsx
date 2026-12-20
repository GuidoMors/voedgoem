import { Dial } from "./Dial";
import { Hands, MiniCards, StandardRules } from "./parts";
import type { PassTimeProps } from "./Lobby";

export function Results({ snapshot, userId, isHost, send }: PassTimeProps) {
  const { clock, results, outcomeReasons, outcomeSegments } = snapshot;
  if (!clock) return <p className="error">The finished clock is unavailable.</p>;
  const fromHand = [0, 1, 2, 3, 4, 5].map(i => (snapshot.handBoundary + i) % 6);
  const groups = (results?.dealtHands ?? []).map(hand => ({ key: hand.ownerId, seats: snapshot.seats.filter(seat => hand.playerIds.includes(seat.id)) }));
  return <div className="pt-screen is-results">
    <Dial clock={clock} board={snapshot.board} hand={snapshot.handBoundary} badSegments={outcomeSegments} />
    <div className="pt-side">
      <header className="pt-head"><h1>{snapshot.outcome === "won" ? "Time well spent" : "The clock slipped"}</h1>{outcomeReasons.length > 1
        ? <ul className="pt-reasons">{outcomeReasons.map((reason, i) => <li key={i}>{reason}</li>)}</ul>
        : <p>{outcomeReasons[0]}</p>}</header>
      {isHost ? <div className="pt-actions">
        <button type="button" className="pt-gold" onClick={() => send({ type: "retry" })}>Retry this clock</button>
        <button type="button" onClick={() => send({ type: "back_to_lobby" })}>Return to lobby</button>
      </div> : <p className="pt-quiet">Waiting for {snapshot.host.name} to retry or return to the lobby.</p>}
      <section>
        <h2>Totals from the hand</h2>
        <ol className="pt-totals">{fromHand.map(segment => <li key={segment} className={outcomeSegments.includes(segment) ? "is-bad" : undefined}>{snapshot.board[segment].reduce((sum, card) => sum + (card.value ?? 0), 0)}</li>)}</ol>
      </section>
      <section>
        <h2>Who had what</h2>
        <Hands groups={groups} userId={userId} cards={key => <MiniCards cards={results?.dealtHands.find(hand => hand.ownerId === key)?.cards ?? []} />} />
      </section>
      <section className="pt-rest">
        <h2>Cards nobody had</h2>
        <MiniCards cards={[...results?.undealtCards ?? []].sort((a, b) => (a.color ?? "").localeCompare(b.color ?? "") || (a.value ?? 0) - (b.value ?? 0))} />
      </section>
    </div>
    <StandardRules />
  </div>;
}
