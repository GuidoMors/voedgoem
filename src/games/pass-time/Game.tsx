import { useEffect, useRef, useState } from "react";
import { Modal } from "../../components/Modal";
import { Dial } from "./Dial";
import { handGroups, nextSeatId, requiredSegment } from "./layout";
import { StandardRules, TurnOrder, turnable } from "./parts";
import type { PassTimeProps } from "./Lobby";
import type { PassTimeSnapshot } from "./types";

function Huddle({ snapshot, userId, partner, send }: { snapshot: PassTimeSnapshot; userId: string; partner: string; send: PassTimeProps["send"] }) {
  const [text, setText] = useState("");
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => { if (list.current) list.current.scrollTop = list.current.scrollHeight; }, [snapshot.huddleMessages.length]);
  return <>
    <div className="pt-huddle-messages" ref={list} aria-live="polite">
      {snapshot.huddleMessages.map(message => <p key={message.id}><strong>{message.userId === userId ? "You" : message.username}:</strong> {message.text}</p>)}
    </div>
    <form onSubmit={event => {
      event.preventDefault();
      if (!text.trim()) return;
      send({ type: "huddle_send", text });
      setText("");
    }}>
      <input aria-label={`Message to ${partner}`} placeholder={`Message ${partner}`} value={text} onChange={event => setText(event.target.value)} maxLength={300} />
      <button type="submit" className="pt-outline">Send</button>
    </form>
  </>;
}

export function Game({ snapshot, userId, isDisplay, send }: PassTimeProps) {
  const [selected, setSelected] = useState<string | null>(null);
  const [hint, setHint] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [seen, setSeen] = useState(snapshot.huddleMessages.at(-1)?.createdAt ?? 0);
  const [now, setNow] = useState(Date.now());
  const moving = snapshot.gameStep === "hand-move";

  useEffect(() => { setSelected(null); setHint(false); }, [snapshot.currentPlayerId, snapshot.totalPlaced]);
  useEffect(() => {
    if (!moving) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [moving]);
  const newest = snapshot.huddleMessages.at(-1)?.createdAt ?? 0;
  useEffect(() => { if (chatOpen) setSeen(newest); }, [chatOpen, newest]);

  const clock = snapshot.clock;
  if (!clock) return <p className="error">No clock is active.</p>;

  const me = snapshot.seats.find(seat => seat.id === userId);
  const partner = snapshot.seats.find(seat => seat.id === me?.pairedWith);
  const current = snapshot.seats.find(seat => seat.id === snapshot.currentPlayerId);
  const canPlay = !isDisplay && snapshot.options.play;
  const canMove = !isDisplay && moving && snapshot.options.handMove;
  const card = canPlay ? snapshot.hand.find(item => item.id === selected) : undefined;
  const number = snapshot.turnNumber + 1;
  const only = requiredSegment(clock.rules, number);
  const noHints = clock.globalRules?.some(rule => rule.type === "no-hint");
  const seconds = snapshot.handMoveEndsAt ? Math.min(20, Math.max(0, Math.ceil((snapshot.handMoveEndsAt - now) / 1000))) : 0;
  const unread = snapshot.huddleMessages.filter(message => message.createdAt > seen && message.userId !== userId).length;

  const title = moving ? "Move the hand?" : current ? current.id === userId ? "Your turn" : `${current.username}'s turn` : "Who goes first?";
  const passed = snapshot.passedHandMove.length;
  let sub: string;
  if (moving) sub = canMove ? "One player may move it once. Pick a blue dot, or leave it." : me ? `You left it. ${passed} of ${snapshot.seats.length} players did.` : "One player may move it once.";
  else if (card) sub = only === null ? `Now pick a segment for your ${card.color} ${card.value}.` : `Your ${card.color} ${card.value} must go in the segment marked #${number}.`;
  else if (canPlay || current?.id === userId) sub = current ? `Pick a card. It is card ${number} of 12.` : "Any player may place the first card.";
  else sub = current ? `Choosing where to put card ${number} of 12.` : "Any player may place the first card.";

  return <div className="pt-screen">
    <Dial
      clock={clock}
      board={snapshot.board}
      hand={snapshot.handBoundary}
      openSegments={card?.openSegments}
      onSegment={card ? segment => { send({ type: "play", cardId: card.id, segment, hint }); setSelected(null); setHint(false); } : undefined}
      onBoundary={canMove ? boundary => send({ type: "hand_move", boundary }) : undefined}
    />
    <div className="pt-side">
      <header className="pt-head" aria-live="polite"><h1>{title}</h1><p>{sub}</p></header>
      {moving ? <div className="pt-mine">
        <span className="pt-timer" role="timer" aria-label={`${seconds} seconds left`}>{seconds}</span>
        {canMove && <button type="button" className="pt-gold" onClick={() => send({ type: "pass_hand_move" })}>Leave it here</button>}
      </div> : me && !isDisplay && <div className="pt-mine">
        {snapshot.hand.map(item => <button
          key={item.id}
          type="button"
          className={`pt-card is-${item.color}${turnable(item.value)}`}
          aria-label={`${item.color} ${item.value}`}
          aria-pressed={selected === item.id}
          disabled={!canPlay}
          onClick={() => { setSelected(selected === item.id ? null : item.id); setHint(false); }}
        >{item.value}</button>)}
        {snapshot.hand.length === 0 && <p className="pt-quiet">Your hand is empty.</p>}
        {!noHints && snapshot.hand.length > 0 && <div className="pt-hint">
          <button type="button" className="pt-outline" aria-pressed={hint} disabled={!card || !snapshot.hintAllowed} onClick={() => setHint(!hint)}>{hint ? "Everyone will see this card" : "Show this card to everyone"}</button>
          <span>{snapshot.hintsRemaining} of 4 hints left</span>
        </div>}
      </div>}
      <TurnOrder seats={snapshot.seats} rows={handGroups(snapshot.seats, true)} userId={userId} {...(moving ? {} : { currentId: snapshot.currentPlayerId, nextId: nextSeatId(snapshot), showCards: true })} />
      {partner && !isDisplay && <section className="pt-huddle"><h2>Only you and {partner.username}</h2><Huddle {...{ snapshot, userId, send }} partner={partner.username} /></section>}
      <div className="pt-foot">
        {partner && !isDisplay && <button type="button" className="pt-chat-open" onClick={() => setChatOpen(true)}>Chat with {partner.username}{unread > 0 && <span className="pt-unread" aria-label={`${unread} new`}>{unread}</span>}</button>}
        <StandardRules />
      </div>
    </div>
    {chatOpen && partner && <Modal title={`Only you and ${partner.username}`} themeGame="pass-time" className="pt-modal" onClose={() => setChatOpen(false)}>
      <div className="pt-huddle is-open"><Huddle {...{ snapshot, userId, send }} partner={partner.username} /></div>
    </Modal>}
  </div>;
}
