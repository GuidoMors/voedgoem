import { useState, type CSSProperties, type ReactNode } from "react";
import { Person } from "../../avatar/Avatar";
import type { AvatarView } from "../../avatar/model";
import type { DroewgoemPlayer, DroewgoemSnapshot } from "./types";

type Message = DroewgoemSnapshot["messages"][number];

/** The last thing someone said this turn; the rest is in the Chat tab. */
export function latestMessage(snapshot: DroewgoemSnapshot, player: { id: string; username: string }): Message | undefined {
  return snapshot.messages.filter(message => message.channel !== "hint" &&
    (message.userId ? message.userId === player.id : message.username === player.username) &&
    (!snapshot.turn || message.turn === undefined || message.turn === snapshot.turn)).at(-1);
}

/** Ids of every active player with the highest score; nobody leads before the first points. */
export function leaders(everyone: DroewgoemPlayer[]): Set<string> {
  const players = everyone.filter(player => player.active);
  const best = Math.max(0, ...players.map(player => player.score));
  return new Set(best > 0 ? players.filter(player => player.score === best).map(player => player.id) : []);
}

function ReactionEffect({ reaction, clockOffset }: {
  reaction: DroewgoemSnapshot["reactions"][number] & { at: number }; clockOffset: number;
}) {
  const [elapsed] = useState(() => Math.max(0, Date.now() - clockOffset - reaction.at));
  const [finished, setFinished] = useState(false);
  if (finished) return null;
  return <span className="droew-reaction" style={{ animationDelay: `-${elapsed}ms` }}
    onAnimationEnd={() => setFinished(true)}
    aria-label={`${reaction.username} reacted ${reaction.emoji}`}>{reaction.emoji}</span>;
}

export function Reactions({ snapshot, clockOffset, id, username }: {
  snapshot: DroewgoemSnapshot; clockOffset: number; id: string; username: string;
}) {
  return <>{snapshot.reactions.filter(
    (entry): entry is typeof entry & { at: number } =>
      typeof entry.at === "number" && (entry.userId === id || (!entry.userId && entry.username === username))
  ).map(reaction => <ReactionEffect key={reaction.id} reaction={reaction} clockOffset={clockOffset} />)}</>;
}

function Star() {
  return <svg className="droew-star" viewBox="0 0 24 24" role="img" aria-label="In the lead"><path d="m12 1.5 3.2 6.9 7.5.9-5.5 5.2 1.4 7.5-6.6-3.7L5.4 22l1.4-7.5L1.3 9.3l7.5-.9z" /></svg>;
}

const shortMessage = ({ correct, text }: Message) => correct === "sentence" ? "Got it!" : correct === "word" ? "Got a word!" : text;

interface FigureProps {
  snapshot: DroewgoemSnapshot;
  player: DroewgoemPlayer;
  userId: string;
  clockOffset: number;
  leading: boolean;
  view: AvatarView;
  size: number;
  note?: string;
}

/** An avatar with its name, score and latest message. The parts are laid out by the game's stylesheet. */
function Figure({ snapshot, player, userId, clockOffset, leading, view, size, note }: FigureProps) {
  const message = latestMessage(snapshot, player);
  return <>
    <Reactions snapshot={snapshot} clockOffset={clockOffset} id={player.id} username={player.username} />
    {leading && <Star />}
    <Person id={player.id} name={player.username} size={size} view={view} isYou={player.id === userId} disconnected={!player.connected || !player.active} />
    {snapshot.mode === "rounds" && <strong className="droew-score">{player.score}</strong>}
    {note && <span className="droew-note">{note}</span>}
    {message && <span className={`droew-said${message.channel === "victory" ? " droew-said-victory" : ""}`} title={message.text}>{shortMessage(message)}</span>}
  </>;
}

/** Everyone who is not drawing leans in from the left and right edges of the screen. */
export function PeekingPlayers({ snapshot, players, userId, clockOffset }: {
  snapshot: DroewgoemSnapshot; players: DroewgoemPlayer[]; userId: string; clockOffset: number;
}) {
  const leading = snapshot.mode === "rounds" ? leaders(snapshot.players) : new Set<string>();
  const half = Math.floor(players.length / 2);
  const side = (list: DroewgoemPlayer[], name: "left" | "right") => list.length > 0 &&
    <ul className={`droew-peeks droew-peeks-${name}${list.length > 5 ? " droew-peeks-many" : ""}`} aria-label="Players"
      style={{ "--droew-count": list.length } as CSSProperties}>
      {list.map(player => <li key={player.id}>
        <Figure {...{ snapshot, player, userId, clockOffset }} leading={leading.has(player.id)} view={name === "left" ? "frontright" : "frontleft"} size={110} />
      </li>)}
    </ul>;
  return <>{side(players.slice(0, half), "left")}{side(players.slice(half), "right")}</>;
}

/** The drawer, or you in Telephone, standing next to the controls at the bottom. */
export function StandingPlayer({ snapshot, player, userId, clockOffset, note }: {
  snapshot: DroewgoemSnapshot; player: DroewgoemPlayer; userId: string; clockOffset: number; note?: string;
}) {
  const leading = snapshot.mode === "rounds" && leaders(snapshot.players).has(player.id);
  return <div className="droew-standing"><Figure {...{ snapshot, player, userId, clockOffset, leading, note }} view="frontright" size={130} /></div>;
}

export function Watchers({ people, userId, children }: {
  people: { id: string; username: string }[]; userId: string; children?: (person: { id: string; username: string }) => ReactNode;
}) {
  if (!people.length) return null;
  return <section className={`droew-watchers${people.length > 3 ? " droew-watchers-many" : ""}`} aria-label="Spectators">
    <span>Watching</span>
    <ul>{people.map(person => <li key={person.id} title={person.username}>
      {children?.(person)}
      <Person id={person.id} name={person.username} size={24} isYou={person.id === userId} />
    </li>)}</ul>
  </section>;
}
