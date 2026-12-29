import { useContext, useEffect, useMemo, useState } from "react";
import { Avatar, AvatarsContext, Person } from "../../avatar/Avatar";
import { defaultAvatar } from "../../avatar/model";
import { HistoryPanel } from "../../components/HistoryPanel";
import { Modal } from "../../components/Modal";
import type { Send } from "../types";
import { HostMenu } from "./HostMenu";
import type { ThirtyOneProps } from "./Lobby";
import { TEAMS, teamLabel, type Team, type ThirtyOneHistoryEntry, type ThirtyOneSeat, type ThirtyOneSnapshot } from "./types";

const EASY_WORDS_PER_CARD = 4;

/** ready: card still closed. timer, grace: card open. judging: the opposing captain scores. */
type Stage = "ready" | "timer" | "grace" | "judging";

const wordKey = (word: string) => word.trim().replace(/\s+/g, " ").toLocaleLowerCase("en-US");

// The server sends its own clock with every snapshot, so countdowns are right even if this device's clock is off.
function useServerClock(snapshot: ThirtyOneSnapshot, active: boolean) {
  const offset = useMemo(() => snapshot.now - Date.now(), [snapshot]);
  const [, tick] = useState(0);
  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => tick(value => value + 1), 200);
    return () => window.clearInterval(timer);
  }, [active]);
  return Date.now() + offset;
}

function History({ entries }: { entries: ThirtyOneHistoryEntry[] }) {
  return (
    <HistoryPanel title="Previous cards">
      {entries.length === 0 ? <p className="muted">No cards played yet.</p> : (
      <ul className="ts-history">
        {[...entries].reverse().map((entry, index) => (
          <li key={entries.length - index} className={`team-${entry.team}`}>
            <strong>{teamLabel(entry.team)}</strong> · {entry.describer} · {entry.words.filter(item => item.correct).length}/{entry.words.length}
            <div className="ts-words-inline">{entry.words.map(item => <span key={item.word} className={item.correct ? "yes" : "no"}>{item.correct ? "✓" : "✗"} {item.word}</span>)}</div>
          </li>
        ))}
      </ul>
      )}
    </HistoryPanel>
  );
}

const RING_LENGTH = 2 * Math.PI * 98;

function Clock({ millisLeft, seconds, grace = false }: { millisLeft: number; seconds: number; grace?: boolean }) {
  const shown = Math.max(0, Math.ceil(millisLeft / 1000));
  const left = Math.min(1, Math.max(0, millisLeft / (seconds * 1000)));
  return (
    <div className={`ts-clock ${grace ? "grace" : shown <= 5 ? "low" : ""}`} role="timer">
      <svg viewBox="0 0 220 220" aria-hidden="true">
        <circle className="ts-clock-face" cx="110" cy="110" r="98" />
        <circle className="ts-clock-left" cx="110" cy="110" r="98" strokeDasharray={`${RING_LENGTH * left} ${RING_LENGTH}`} transform="rotate(-90 110 110)" />
      </svg>
      {grace
        ? <span className="ts-dots" role="img" aria-label="Grace period"><i /><i /><i /></span>
        : <span>{shown}</span>}
    </div>
  );
}

function roleInTurn(seat: ThirtyOneSeat, snapshot: ThirtyOneSnapshot, stage: Stage) {
  if (snapshot.phase !== "playing") return "";
  if (seat.id === snapshot.describer?.id) return stage === "ready" ? "Up next" : stage === "judging" ? "Described" : "Describing";
  if (stage === "ready") return "";
  if (seat.id === snapshot.judge?.id) return "Scoring";
  if (seat.team === snapshot.turn) return stage === "judging" ? "Guessed" : "Guessing";
  return "Waiting";
}

function TeamPanel({ team, snapshot, stage, userId }: { team: Team; snapshot: ThirtyOneSnapshot; stage: Stage; userId: string }) {
  const score = snapshot.scores[team];
  const active = snapshot.phase === "playing" ? snapshot.turn === team : snapshot.winner === team;
  return (
    <section className={`ts-team team-${team} ${active ? "active-turn" : ""}`}>
      <h2>{teamLabel(team)}</h2>
      <div className="ts-score">
        <div style={{ width: `${Math.min(100, score / snapshot.pointsToWin * 100)}%` }} />
        <span>{score} / {snapshot.pointsToWin}</span>
      </div>
      <ul className="ts-members">
        {snapshot.seats.filter(seat => seat.team === team).map(seat => (
          <li key={seat.id}>
            <Person id={seat.id} name={seat.username} size={22} isYou={seat.id === userId} disconnected={!seat.connected} />
            <span className="ts-role">{roleInTurn(seat, snapshot, stage)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ScoreTrack({ snapshot: { scores, pointsToWin, overtime, wordsPerCard } }: { snapshot: ThirtyOneSnapshot }) {
  // Past the target the track goes on below, in overtime with room for the leader's next card.
  const spaces = Math.max(pointsToWin, Math.max(scores.red, scores.blue) + (overtime ? wordsPerCard : 0));
  return (
    <div className="ts-track" role="img" aria-label={`Score track to ${spaces}. Red has ${scores.red}, Blue has ${scores.blue}.`}>
      {Array.from({ length: spaces }, (_, index) => {
        const space = index + 1;
        const here = TEAMS.filter(team => scores[team] === space);
        const passed = TEAMS.filter(team => scores[team] >= space);
        return (
          <span key={space} className={[...passed, ...here.map(team => `at-${team}`), space === pointsToWin ? "goal" : ""].filter(Boolean).join(" ")}>
            {space}{here.length > 0 && <small>{here.length === 2 ? "Both" : teamLabel(here[0])}</small>}
          </span>
        );
      })}
    </div>
  );
}

function Votes({ word, snapshot, canVote, send }: { word: string; snapshot: ThirtyOneSnapshot; canVote: boolean; send: Send }) {
  const avatars = useContext(AvatarsContext);
  const recommendations = snapshot.recommendations.filter(item => wordKey(item.word) === wordKey(word));
  if (recommendations.length === 0) return null;
  return (
    <span className="ts-recommendation-votes">
      {recommendations.map(item => {
        const label = `${item.hasVoted ? "You voted for" : "Thumbs up"} ${item.word} by ${item.username} (${item.category.replace(/_/g, " ")}): ${item.voteCount} votes${item.approved ? ", Favored Word" : ""}`;
        return <span key={item.id} className="ts-recommendation-vote">
          <span title={item.username} aria-label={`Suggested by ${item.username}`} role="img">
            <Avatar avatar={avatars[item.id] ?? defaultAvatar(item.id)} size={18} />
          </span>
          <button type="button" aria-label={label} title={label} aria-pressed={item.hasVoted}
            disabled={!canVote || item.hasVoted} onClick={() => send({ type: "recommendation_vote", recommendationId: item.id })}>👍 {item.voteCount}</button>
        </span>;
      })}
    </span>
  );
}

function Card({ card, marks, judging, isJudge, snapshot, canVote, send }: {
  card: string[]; marks: boolean[]; judging: boolean; isJudge: boolean; snapshot: ThirtyOneSnapshot; canVote: boolean; send: Send;
}) {
  return (
    <ul className="ts-words">
      {card.map((word, index) => {
        const marked = judging && marks[index];
        const classes = `ts-word ${index >= EASY_WORDS_PER_CARD ? "hard-word" : ""} ${marked ? "correct" : ""}`;
        const content = <span>{marked && "✓ "}{word}</span>;
        return (
          <li key={word} className="ts-word-row">
            {judging && isJudge
              ? <button type="button" className={classes} aria-pressed={!!marks[index]} onClick={() => send({ type: "mark", index })}>{content}</button>
              : <div className={classes}>{content}</div>}
            {judging && <Votes word={word} snapshot={snapshot} canVote={canVote} send={send} />}
          </li>
        );
      })}
    </ul>
  );
}

function Overtime({ snapshot }: { snapshot: ThirtyOneSnapshot }) {
  const { red, blue } = snapshot.scores;
  if (!snapshot.overtime) return null;
  const behind = red - blue;
  return snapshot.turn === "blue" && behind > 0
    ? <p className="cn-status team-blue ts-overtime"><strong>Last chance: Blue needs {behind} to tie{behind < snapshot.wordsPerCard && ` or ${behind + 1} to win`}.</strong></p>
    : <p className="cn-status ts-overtime"><strong>Sudden death: whoever leads after a full round wins.</strong></p>;
}

function Turn({ snapshot, stage, now, userId, send }: { snapshot: ThirtyOneSnapshot; stage: Stage; now: number; userId: string; send: Send }) {
  const seat = snapshot.seats.find(item => item.id === userId);
  const isDescriber = snapshot.describer?.id === userId;
  const isJudge = snapshot.judge?.id === userId;
  const team = teamLabel(snapshot.turn);
  const describer = snapshot.describer?.username ?? "the describer";
  const marks = snapshot.marks ?? [];
  const correct = marks.filter(Boolean).length;
  const card = snapshot.card && <Card card={snapshot.card} marks={marks} judging={stage === "judging"} isJudge={isJudge} snapshot={snapshot} canVote={!!seat} send={send} />;

  if (stage === "ready") {
    return (
      <section className="ts-stage">
        <h1>{isDescriber ? `${describer}, you're up!` : `${describer} is up next for ${team}`}</h1>
        <Clock millisLeft={snapshot.turnSeconds * 1000} seconds={snapshot.turnSeconds} />
        {isDescriber ? <>
          <p>Describe the words on your card. Don't say a word on the card, or part of it, or guessing it doesn't count.</p>
          <button type="button" className="ts-gold" onClick={() => send({ type: "open" })}>Open card and start the clock</button>
        </> : <p className="muted">Waiting for {describer} to open the card.</p>}
      </section>
    );
  }

  if (stage === "judging") {
    const score = snapshot.scores[snapshot.turn];
    return (
      <section className={`ts-stage ${isJudge ? "ts-focus-score" : ""}`}>
        <h1>Time's up</h1>
        <p>{isJudge ? `Tap every word that ${team} guessed.` : snapshot.judge ? `${snapshot.judge.username} is scoring this card.` : "Waiting for someone to score this card."}</p>
        {card}
        {isJudge && <div className="ts-confirm">
          <p>{correct === 0 ? `${team} stays at ${score}.` : `${team} goes from ${score} to ${score + correct}.`}</p>
          <button type="button" className="ts-gold" onClick={() => send({ type: "confirm" })}>Confirm {correct} point{correct === 1 ? "" : "s"} for {team}</button>
        </div>}
      </section>
    );
  }

  // On a phone, the two people who see the words get nothing but the clock and the card.
  const seesCard = !!card && (isDescriber || isJudge);
  return (
    <section className={`ts-stage ${seesCard ? "ts-focus-card" : "ts-watching"}`}>
      <h1>{isDescriber ? `${describer}, describe these words`
        : seat?.team === snapshot.turn ? `Guess what ${describer} is describing!`
        : `${describer} is describing for ${team}`}</h1>
      <Clock millisLeft={(snapshot.endsAt ?? 0) - now} seconds={snapshot.turnSeconds} grace={stage === "grace"} />
      {card}
      {isDescriber && <button type="button" className="ts-gold" disabled={stage !== "timer"} onClick={() => send({ type: "stop" })}>All done, stop the clock</button>}
      {isJudge && <p>You score this card when time is up.</p>}
    </section>
  );
}

export function Table({ snapshot, userId, isHost, isAdmin, send, hostControls }: ThirtyOneProps) {
  const [dialog, setDialog] = useState<"pass" | "abort" | null>(null);
  const playing = snapshot.phase === "playing";
  const running = playing && snapshot.turnPhase === "running";
  const now = useServerClock(snapshot, running);
  const stage: Stage = !running ? "ready" : now < (snapshot.endsAt ?? 0) ? "timer" : now < (snapshot.judgeAt ?? 0) ? "grace" : "judging";
  const canPass = playing && snapshot.turnPhase === "ready";
  const manages = playing && (isHost || isAdmin);

  return (
    <div className="ts-table">
      <History entries={snapshot.history} />
      <Overtime snapshot={snapshot} />
      {snapshot.phase === "results" ? (
        <section className="ts-stage">
          <h1 className="ts-winner">{snapshot.winner ? `${teamLabel(snapshot.winner)} team wins!` : "Game over"}</h1>
          <p className="ts-final">{snapshot.scores.red} – {snapshot.scores.blue}</p>
          {isHost ? <button type="button" className="ts-gold" onClick={() => send({ type: "exit" })}>Back to lobby</button> : <p className="muted">Waiting for {snapshot.host.name} to return to the lobby.</p>}
        </section>
      ) : <Turn snapshot={snapshot} stage={stage} now={now} userId={userId} send={send} />}
      {TEAMS.map(team => <TeamPanel key={team} team={team} snapshot={snapshot} stage={stage} userId={userId} />)}
      <ScoreTrack snapshot={snapshot} />
      {playing && snapshot.spectators.length > 0 && (
        <section className="ts-spectators">
          <h2>Spectators</h2>
          <ul className="names">
            {snapshot.spectators.map(person => (
              <li key={person.id}>
                <Person id={person.id} name={person.username} size={22} isYou={person.id === userId} />
                {manages && TEAMS.map(team => <button type="button" key={team} onClick={() => send({ type: "assign", userId: person.id, team })}>Add to {teamLabel(team)}</button>)}
              </li>
            ))}
          </ul>
        </section>
      )}
      {(manages || hostControls) && <HostMenu>
        {manages && <section>
          <h2>This game</h2>
          <div className="row">
            <button type="button" disabled={!canPass} onClick={() => setDialog("pass")}>Pass card</button>
            {isHost && <button type="button" className="danger" onClick={() => setDialog("abort")}>Abort game</button>}
          </div>
          {!canPass && <p className="muted">You can pass a card until it is opened.</p>}
        </section>}
        {hostControls}
      </HostMenu>}
      {dialog === "pass" && canPass && manages && <PassCardModal snapshot={snapshot} send={send} onClose={() => setDialog(null)} />}
      {dialog === "abort" && playing && isHost && (
        <Modal title="Abort game?" onClose={() => setDialog(null)}>
          <p>Are you sure? The game ends for everyone and nobody gets a result.</p>
          <div className="row">
            <button type="button" className="danger" onClick={() => { setDialog(null); send({ type: "abort" }); }}>Yes, abort</button>
            <button type="button" onClick={() => setDialog(null)}>Keep playing</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function PassCardModal({ snapshot, send, onClose }: { snapshot: ThirtyOneSnapshot; send: Send; onClose: () => void }) {
  const [selected, setSelected] = useState("");
  const recipients = snapshot.seats.filter(player => player.team === snapshot.turn && player.id !== snapshot.describer?.id);
  return (
    <Modal title="Pass card" onClose={onClose}>
      <p>Select a player from the {teamLabel(snapshot.turn)} team to receive this card.</p>
      {recipients.length === 0 ? <p className="muted">There are no other players on this team.</p> : (
        <ul className="names pass-card-players">
          {recipients.map(player => (
            <li key={player.id} className="row">
              <label>
                <input type="radio" name="pass-card-player" value={player.id} checked={selected === player.id} onChange={() => setSelected(player.id)} />
                <Person id={player.id} name={player.username} size={20} />
              </label>
            </li>
          ))}
        </ul>
      )}
      <div className="row">
        <button type="button" className="primary" disabled={recipients.every(player => player.id !== selected)} onClick={() => { onClose(); send({ type: "pass_card", userId: selected }); }}>OK</button>
        <button type="button" onClick={onClose}>Cancel</button>
      </div>
    </Modal>
  );
}
