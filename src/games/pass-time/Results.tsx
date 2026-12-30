import { useEffect, useState } from "react";
import { Dial } from "./Dial";
import { Hands, MiniCards, StandardRules } from "./parts";
import type { PassTimeProps } from "./Lobby";

/** The time each segment gets in the reveal. */
const SEGMENT_MS = 1600;

/** `known` holds the cards that were already face up when play ended. Null shows the results without the reveal. */
export function Results({ snapshot, userId, isHost, isDisplay, send, known }: PassTimeProps & { known: ReadonlySet<string> | null }) {
  const { clock, results, outcomeReasons, outcomeSegments } = snapshot;
  const fromHand = [0, 1, 2, 3, 4, 5].map(i => (snapshot.handBoundary + i) % 6);
  const verdicts = snapshot.outcomeBySegment ?? Array.from({ length: 6 }, () => snapshot.outcome === "won" ? [] : null);
  const judged = fromHand.filter(segment => verdicts[segment]);
  const order = fromHand.filter(segment => verdicts[segment] || snapshot.board[segment].length > 0);
  // One step per segment, and one more for the rest of the results.
  const [step, setStep] = useState(known ? 0 : Infinity);
  const done = step > order.length;
  const revealed = order.slice(0, step);
  useEffect(() => {
    if (done) return;
    const timer = setTimeout(() => setStep(current => current + 1), step === 0 ? 900 : SEGMENT_MS);
    return () => clearTimeout(timer);
  }, [step, done]);
  if (!clock) return <p className="error">The finished clock is unavailable.</p>;
  // Without a verdict on any segment or a red one, such as when the host ends the game, there is nothing to wait for.
  const announced = done || (!judged.length && !outcomeSegments.length);
  const later = `pt-later${done ? " is-shown" : ""}`;
  const groups = (results?.dealtHands ?? []).map(hand => ({ key: hand.ownerId, seats: snapshot.seats.filter(seat => hand.playerIds.includes(seat.id)) }));
  return <div className="pt-screen is-results">
    <Dial clock={clock} board={snapshot.board} hand={snapshot.handBoundary} badSegments={outcomeSegments} reveal={known ? { segments: revealed, known } : undefined} />
    <div className="pt-side">
      <header className="pt-head">
        <h1 aria-live="polite">{!announced ? "The reveal" : snapshot.outcome === "won" ? "Time well spent" : "The clock slipped"}</h1>
        {judged.length > 0
          ? <ol className={`pt-verdicts${known ? " is-revealing" : ""}`} aria-live="polite">{judged.map(segment => {
            const broken = verdicts[segment] ?? [];
            if (!revealed.includes(segment)) return <li key={segment} className="is-waiting" aria-hidden="true"><span>…</span></li>;
            return <li key={segment} className={broken.length ? "is-broken" : "is-kept"}>
              <span className="pt-mark" aria-hidden="true">{broken.length ? "✗" : "✓"}</span>
              <div>{broken.length ? broken.map((reason, i) => <p key={i}>{reason}</p>) : <p>Every rule kept.</p>}</div>
            </li>;
          })}</ol>
          : announced && (outcomeReasons.length > 1
            ? <ul className="pt-reasons">{outcomeReasons.map((reason, i) => <li key={i}>{reason}</li>)}</ul>
            : <p>{outcomeReasons[0]}</p>)}
      </header>
      {!done ? !isDisplay && <div className="pt-actions"><button type="button" onClick={() => setStep(Infinity)}>Skip the reveal</button></div> : isHost ? <div className="pt-actions">
        <button type="button" className="pt-gold" onClick={() => send({ type: "retry" })}>Retry this clock</button>
        <button type="button" onClick={() => send({ type: "back_to_lobby" })}>Return to lobby</button>
      </div> : <p className="pt-quiet">Waiting for {snapshot.host.name} to retry or return to the lobby.</p>}
      <section className={later}>
        <h2>Who had what</h2>
        <Hands groups={groups} userId={userId} cards={key => <MiniCards cards={results?.dealtHands.find(hand => hand.ownerId === key)?.cards ?? []} />} />
      </section>
      <section className={`pt-rest ${later}`}>
        <h2>Cards nobody had</h2>
        <MiniCards cards={[...results?.undealtCards ?? []].sort((a, b) => (a.color ?? "").localeCompare(b.color ?? "") || (a.value ?? 0) - (b.value ?? 0))} />
      </section>
    </div>
    <StandardRules />
  </div>;
}
