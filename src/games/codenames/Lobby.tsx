import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Avatar, AvatarsContext, Person } from "../../avatar/Avatar";
import { defaultAvatar } from "../../avatar/model";
import { HostControlsTab } from "../../components/HostControlsTab";
import { FavoredQuestionPrompt } from "../../components/FavoredQuestionPrompt";
import { HistoryPanel } from "../../components/HistoryPanel";
import { KickButton } from "../../components/KickButton";
import type { GameLobbyProps } from "../types";
import type { CodenamesSnapshot, CodenamesSeat, Role, Team } from "./types";

const TEAMS: Team[] = ["red", "blue"];
const label = (team: Team) => (team === "red" ? "Red" : "Blue");
const categoryLabel = (category: string) => category.replace(/_/g, " ").replace(/\b[a-z]/g, letter => letter.toLocaleUpperCase());
const MIN_WORD_FONT_PX = 8;

// Shrink a card word only as far as needed to fit its card on one line.
function fitWord(word: HTMLElement) {
  word.style.fontSize = "";
  const available = word.clientWidth;
  const natural = word.scrollWidth;
  if (available <= 0 || natural <= available) return;
  const base = parseFloat(getComputedStyle(word).fontSize);
  let size = Math.max(MIN_WORD_FONT_PX, Math.floor(base * available / natural * 10) / 10);
  word.style.fontSize = `${size}px`;
  // Sub-pixel rounding can still leave a pixel of overflow; step down until it fits.
  for (let i = 0; i < 8 && size > MIN_WORD_FONT_PX && word.scrollWidth > word.clientWidth; i++) {
    size = Math.max(MIN_WORD_FONT_PX, size - 0.5);
    word.style.fontSize = `${size}px`;
  }
}

type LobbyProps = GameLobbyProps<CodenamesSnapshot> & { hostControls?: ReactNode };
type ViewProps = LobbyProps & { seat?: CodenamesSeat };

export function CodenamesLobby(props: LobbyProps) {
  const { snapshot, userId } = props;
  const seat = snapshot.seats.find(item => item.id === userId);
  if (snapshot.phase === "lobby") return <Waiting {...props} seat={seat} />;
  if (snapshot.phase === "draft") return <Draft {...props} seat={seat} />;
  return <Table {...props} seat={seat} />;
}

// Below this width the team panels sit side by side above the middle column.
const COMPACT_WIDTH = 1000;

// The two teams face each other with everything else between them. A lit panel is filled with its team colour.
function FaceOff({ left, right, title, className = "", compact, children }: { left: ReactNode; right: ReactNode; title?: ReactNode; className?: string; compact: boolean; children: ReactNode }) {
  return <div className={`cn-face ${className}`}>{compact && title}{left}<div className="cn-middle">{!compact && title}{children}</div>{right}</div>;
}

const teamOf = (snapshot: CodenamesSnapshot, team: Team) => {
  const members = snapshot.seats.filter(item => item.team === team);
  return { spymaster: members.find(item => item.role === "spymaster"), operatives: members.filter(item => item.role === "operative") };
};

function Member({ item, size, view, userId, children }: { item: { id: string; username: string; connected?: boolean }; size: number; view?: "front" | "frontright" | "frontleft"; userId: string; children?: ReactNode }) {
  return <li className="cn-member"><Person id={item.id} name={item.username} size={size} view={view} isYou={item.id === userId} disconnected={item.connected === false} />{children}</li>;
}

function TeamPanel({ snapshot, team, lit, userId, compact, count, countLabel, spymasterSize = 100, kick, kickSpymaster = false, emptySpymaster, hideOperatives = false, children }: {
  snapshot: CodenamesSnapshot;
  team: Team;
  lit: boolean;
  userId: string;
  compact: boolean;
  count: number | null;
  countLabel: string;
  spymasterSize?: number;
  kick?: (item: CodenamesSeat) => ReactNode;
  kickSpymaster?: boolean;
  emptySpymaster?: ReactNode;
  hideOperatives?: boolean;
  children?: ReactNode;
}) {
  const { spymaster, operatives } = teamOf(snapshot, team);
  const view = team === "red" ? "frontright" : "frontleft";
  const crowded = operatives.length > 4;
  return (
    <section className={`cn-team cn-team-${team} ${lit ? "lit" : ""} ${crowded ? "crowded" : ""}`} aria-label={`${label(team)} team`}>
      <div className="cn-spy">
        {spymaster
          ? <Person id={spymaster.id} name={spymaster.username} size={spymasterSize} view={view} isYou={spymaster.id === userId} disconnected={!spymaster.connected} />
          : <svg className="cn-empty-seat" viewBox="0 0 100 150" aria-hidden="true"><path d="M50 22a30 30 0 0 1 18 54c16 7 24 25 24 45 0 14-84 14-84 0 0-20 8-38 24-45a30 30 0 0 1 18-54z" /></svg>}
        {count !== null && <div className="cn-count"><strong>{count}</strong> <span>{countLabel}</span></div>}
      </div>
      <div className="cn-role">
        {spymaster ? <><span>{label(team)} spymaster</span>{kickSpymaster && kick?.(spymaster)}</> : emptySpymaster ?? <span>No spymaster</span>}
      </div>
      {!hideOperatives && <ul className="cn-operatives">
        {operatives.map(item => <Member key={item.id} item={item} size={compact ? 28 : crowded ? 46 : 62} view={view} userId={userId}>{kick?.(item)}</Member>)}
      </ul>}
      {children}
    </section>
  );
}

function LobbyTitle({ snapshot }: { snapshot: CodenamesSnapshot }) {
  return <header className="cn-title"><h1>{snapshot.name}</h1><p>Hosted by {snapshot.host.name}</p></header>;
}

// Everyone without a team, standing between the two sides.
function Bystanders({ snapshot, title, userId, compact, action }: { snapshot: CodenamesSnapshot; title: string; userId: string; compact: boolean; action?: (person: { id: string; username: string }) => ReactNode }) {
  return (
    <section className="cn-bystanders">
      <h2>{title}</h2>
      {snapshot.spectators.length > 0 && <ul>{snapshot.spectators.map(person => <Member key={person.id} item={person} size={compact ? 38 : snapshot.spectators.length > 8 ? 46 : 66} userId={userId}>{action?.(person)}</Member>)}</ul>}
    </section>
  );
}

function Draft({ snapshot, seat, userId, isHost, isAdmin, send, hostControls }: ViewProps) {
  const compact = useViewportWidth() <= COMPACT_WIDTH;
  const canPick = seat?.role === "spymaster" && seat.team === snapshot.draftTurn;
  const picker = teamOf(snapshot, snapshot.draftTurn).spymaster;
  const missing = TEAMS.find(team => teamOf(snapshot, team).operatives.length === 0);
  const done = snapshot.spectators.length === 0;
  const panel = (team: Team) => {
    const { spymaster, operatives } = teamOf(snapshot, team);
    const count = operatives.length + (spymaster ? 1 : 0);
    return <TeamPanel {...{ snapshot, team, userId, compact, count }} lit={snapshot.draftTurn === team} countLabel={count === 1 ? "player" : "players"} spymasterSize={compact ? 50 : 100}
      kick={item => <KickButton id={item.id} name={item.username} isHost={isHost} isAdmin={isAdmin} send={send} />} />;
  };
  return (
    <FaceOff left={panel("red")} right={panel("blue")} title={<LobbyTitle snapshot={snapshot} />} compact={compact}>
      <div className={`cn-bubble ${done ? "" : `from-${snapshot.draftTurn}`}`} role="status">
        <strong className="cn-message">{done ? "The teams are complete" : canPick ? "You pick next" : `${picker?.username ?? `${label(snapshot.draftTurn)} spymaster`} picks next`}</strong>
      </div>
      <Bystanders {...{ snapshot, userId, compact }} title={done ? "Nobody left to draft" : "Available players"}
        action={canPick ? person => <button className="primary" aria-label={`Draft ${person.username}`} onClick={() => send({ type: "draft", userId: person.id })}>Draft</button> : undefined} />
      <FavoredQuestionPrompt question={snapshot.myQuestion} send={send} className="cn-question-card" answerLabel="" />
      {isHost ? <HostControlsTab>
        <div className="cn-host-row">
          <button onClick={() => send({ type: "abort" })}>Back to lobby</button>
          <button className="primary cn-go" disabled={!!missing} onClick={() => send({ type: "begin" })}>{missing ? `${label(missing)} still needs an operative` : "Start game"}</button>
        </div>
      </HostControlsTab> : <p className="cn-note">Spymasters take turns drafting. {snapshot.host.name} starts the game.</p>}
      {hostControls}
    </FaceOff>
  );
}

function Waiting({ snapshot, seat, userId, isHost, isAdmin, send, hostControls }: ViewProps) {
  const compact = useViewportWidth() <= COMPACT_WIDTH;
  const [wordCount, setWordCount] = useState(snapshot.wordCount);
  const [hintLimit, setHintLimit] = useState(snapshot.hintLimit);
  const full = snapshot.seats.length >= snapshot.maxPlayers;
  const maxWords = Math.min(60, snapshot.wordPoolSize);
  const missing = TEAMS.find(team => !teamOf(snapshot, team).spymaster);
  const problem = missing ? `${label(missing)} still needs a spymaster`
    : !Number.isInteger(wordCount) || wordCount < 9 || wordCount > maxWords ? `Choose 9 to ${maxWords} words`
    : !Number.isInteger(hintLimit) || hintLimit < 0 || hintLimit > 10 ? "Choose 0 to 10 hints per spymaster"
    : null;
  const panel = (team: Team) => {
    const { spymaster, operatives } = teamOf(snapshot, team);
    const count = operatives.length + (spymaster ? 1 : 0);
    const sit = (role: Role) => send({ type: "seat", team, role });
    return <TeamPanel {...{ snapshot, team, userId, compact, count }} lit countLabel={count === 1 ? "player" : "players"} spymasterSize={compact ? 50 : 100} kickSpymaster
      kick={item => <KickButton id={item.id} name={item.username} isHost={isHost} isAdmin={isAdmin} send={send} />}
      emptySpymaster={<button disabled={full && !seat} onClick={() => sit("spymaster")}>Be spymaster</button>}>
      {!(seat?.team === team && seat.role === "operative") && <button disabled={full && !seat} onClick={() => sit("operative")}>Be operative</button>}
    </TeamPanel>;
  };

  return (
    <FaceOff left={panel("red")} right={panel("blue")} title={<LobbyTitle snapshot={snapshot} />} compact={compact}>
      <Bystanders {...{ snapshot, userId, compact }} title={snapshot.spectators.length === 0 ? "No spectators" : "Spectators"} />
      <FavoredQuestionPrompt question={snapshot.myQuestion} send={send} className="cn-question-card" answerLabel="" />
      {isHost ? <HostControlsTab>
        <div className="cn-settings">
          <label>Number of words
            <input type="number" min={9} max={maxWords} value={wordCount} onChange={event => setWordCount(Number(event.target.value))} />
          </label>
          <label>Hints per spymaster
            <input type="number" min={0} max={10} value={hintLimit} onChange={event => setHintLimit(Number(event.target.value))} />
          </label>
        </div>
        <div className="cn-host-row">
          <button onClick={() => send({ type: "scramble_teams" })}>Scramble teams</button>
          <button onClick={() => send({ type: "scramble" })}>Scramble spymasters</button>
        </div>
        <button className="primary cn-go" disabled={!!problem} onClick={() => send({ type: "start", wordCount, hintLimit })}>{problem ?? "Start draft"}</button>
      </HostControlsTab> : <p className="cn-note">Waiting for {snapshot.host.name} to start the draft.</p>}
      {hostControls}
    </FaceOff>
  );
}

function useViewportWidth() {
  const [width, setWidth] = useState(() => typeof window === "undefined" ? 1440 : window.innerWidth);
  useEffect(() => {
    const onResize = () => setWidth(window.innerWidth);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  return width;
}

function Table({ snapshot, seat, userId, isHost, send, hostControls }: ViewProps) {
  const avatars = useContext(AvatarsContext);
  const [clueWord, setClueWord] = useState("");
  const [clueNumber, setClueNumber] = useState("1");
  const [sentClue, setSentClue] = useState<string | null>(null);
  const playing = snapshot.phase === "playing";
  const viewport = useViewportWidth();
  const compact = viewport <= COMPACT_WIDTH;
  const longest = snapshot.board.reduce((max, card) => Math.max(max, card.word.length), 0);
  const wide = Math.ceil(Math.sqrt(snapshot.board.length));
  // Beside the team panels a large board gets fewer columns, so its words stay readable.
  // On phones, use as many columns as fit the longest word on one line.
  const columns = viewport > 700 ? Math.min(wide, Math.max(4, Math.floor((viewport - (compact ? 20 : 560)) / Math.max(108, longest * 7.5 + 22)))) : Math.max(2, Math.min(wide, Math.floor((viewport - 40) / (longest * 8 + 22))));
  const boardRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const board = boardRef.current;
    if (!board) return;
    const fit = () => board.querySelectorAll<HTMLElement>(".cn-word").forEach(fitWord);
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(board);
    void document.fonts?.ready.then(fit);
    return () => observer.disconnect();
  }, [snapshot.board, snapshot.recommendations, columns, playing]);
  const myTurn = playing && seat?.team === snapshot.turn;
  const canClue = myTurn && seat?.role === "spymaster" && !snapshot.clue;
  const canGuess = myTurn && seat?.role === "operative" && !!snapshot.clue;
  const canTag = myTurn && seat?.role === "operative";
  const pressTimer = useRef<number | undefined>(undefined);
  const longPressed = useRef(false);
  const lastPointer = useRef("mouse");
  const canHint = myTurn && seat?.role === "spymaster";
  const [hintMode, setHintMode] = useState(false);
  const clue = snapshot.clue;

  useEffect(() => {
    if (sentClue && snapshot.clue?.word.toLowerCase() === sentClue.toLowerCase()) {
      setClueWord("");
      setSentClue(null);
    }
  }, [sentClue, snapshot.clue]);

  const submitClue = () => {
    const word = clueWord.trim();
    if (!word) return;
    setSentClue(word);
    send({ type: "clue", word, number: clueNumber === "unlimited" ? null : Number(clueNumber) });
  };

  const speaking = snapshot.winner ?? snapshot.turn;
  const thinker = teamOf(snapshot, snapshot.turn).spymaster;
  const guessesLeft = clue && clue.max !== null ? clue.max - clue.guesses : null;
  const panel = (team: Team) => (
    <TeamPanel {...{ snapshot, team, userId, compact }} lit={speaking === team} count={snapshot.remaining?.[team] ?? null} countLabel="left to find" spymasterSize={compact ? 40 : 88} hideOperatives={compact}>
      {playing && snapshot.turnEndsAt !== null && <TeamTime snapshot={snapshot} team={team} />}
    </TeamPanel>
  );

  return (
    <FaceOff className="cn-game" compact={compact} left={panel("red")} right={panel("blue")}>
      <HistoryPanel title="History">
        {snapshot.history.length === 0 ? <p className="muted">No clues yet.</p> : (
          <ul className="names">
            {[...snapshot.history].reverse().map((entry, index) => (
              <li key={index}>
                <strong className={`text-${entry.team}`}>{label(entry.team)}</strong> “{entry.clue}” {entry.number ?? "∞"}:{" "}
                {entry.guesses.length === 0 ? <span className="muted">no guesses</span> : entry.guesses.map((guess, i) => <span key={i} className={`guess g-${guess.color}`}>{guess.word}</span>)}
              </li>
            ))}
          </ul>
        )}
      </HistoryPanel>
      <div className={`cn-bubble from-${speaking}`}>
        {!playing ? (
          <strong className="cn-message" role="status">{label(speaking)} team wins: {snapshot.endReason === "assassin" ? "the other team found the assassin!" : "all agents found!"}</strong>
        ) : canClue ? (
          <form className="cn-clue-row" aria-label="Give a clue" onSubmit={event => { event.preventDefault(); submitClue(); }}>
            <input aria-label="Clue, one word" placeholder="One word" value={clueWord} maxLength={30} onChange={event => setClueWord(event.target.value)} />
            <select aria-label="Number of words" value={clueNumber} onChange={event => setClueNumber(event.target.value)}>
              {Array.from({ length: 9 }, (_, n) => <option key={n + 1} value={n + 1}>{n + 1}</option>)}
              <option value="unlimited" aria-label="Unlimited">∞</option>
            </select>
            <button type="submit" className="primary" disabled={!clueWord.trim()}>Send clue</button>
          </form>
        ) : clue ? (
          <div className="cn-clue" role="status">
            <strong>{clue.word} <span className={`text-${snapshot.turn}`}>{clue.number ?? "∞"}</span></strong>
            <span>{guessesLeft === null ? "Unlimited guesses" : `${guessesLeft} ${guessesLeft === 1 ? "guess" : "guesses"} left`}</span>
          </div>
        ) : <strong className="cn-message" role="status">{thinker?.username ?? `${label(snapshot.turn)} spymaster`} is thinking of a clue…</strong>}
      </div>

      <div ref={boardRef} className={`cn-board${!playing && snapshot.recommendations.length > 0 ? " cn-results-board" : ""}`} style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, maxHeight: viewport > 700 ? Math.ceil(snapshot.board.length / columns) * 128 : undefined }}>
        {snapshot.board.map((card, index) => {
          const hintable = canHint && hintMode && !card.revealed && seat && card.color === (seat.team === "red" ? "blue" : "red") && !card.hint;
          const cardClass = `cn-card ${card.color ? `c-${card.color}` : ""} ${card.revealed ? "revealed" : card.color ? "hinted" : ""} ${card.hint ? `hint-${card.hint} hint-${card.hintTeam}` : ""} ${hintable ? "hintable" : ""}`;
          if (!playing) {
            const wordKey = card.word.trim().replace(/\s+/g, " ").toLocaleLowerCase("en-US");
            const recommendations = snapshot.recommendations.filter(item =>
              item.word.trim().replace(/\s+/g, " ").toLocaleLowerCase("en-US") === wordKey
            );
            return (
              <div key={index} className={`${cardClass} cn-result-card${recommendations.length ? " has-recommendations" : ""}`}
                style={recommendations.length > 0 ? { minHeight: Math.max(82, recommendations.length * 31 + 12) } : undefined}>
                {recommendations.length > 0 && <span className="cn-recommendation-avatars">
                  {recommendations.map(recommendation => (
                    <span key={recommendation.id} title={recommendation.username} aria-label={`Suggested by ${recommendation.username}`} role="img">
                      <Avatar avatar={avatars[recommendation.userId] ?? defaultAvatar(recommendation.userId)} size={18} />
                    </span>
                  ))}
                </span>}
                <span className="cn-word cn-result-word" title={card.word}>{card.word}</span>
                {recommendations.length > 0 && <span className="cn-recommendation-votes">
                  {recommendations.map(recommendation => {
                    const voteLabel = `${recommendation.hasVoted ? "You voted for" : "Thumbs up"} ${recommendation.word} by ${recommendation.username} (${categoryLabel(recommendation.category)}): ${recommendation.voteCount} votes${recommendation.approved ? ", Favored Word" : ""}`;
                    return <button key={recommendation.id} type="button" className="cn-recommendation-vote" aria-label={voteLabel} title={voteLabel} aria-pressed={recommendation.hasVoted} disabled={!seat || recommendation.hasVoted} onClick={() => send({
                      type: "recommendation_vote",
                      recommendationId: recommendation.id
                    })}>👍</button>;
                  })}
                </span>}
              </div>
            );
          }
          return (
            <button
              key={index}
              className={cardClass}
              disabled={card.revealed || !(canGuess || hintable || canTag)}
              onClick={() => {
                if (longPressed.current) { longPressed.current = false; return; }
                if (hintable) { send({ type: "hint", index }); setHintMode(false); }
                else if (canGuess) send({ type: "guess", index });
              }}
              onContextMenu={event => {
                event.preventDefault();
                if (canTag && !card.revealed && lastPointer.current !== "touch") send({ type: "tag", index });
              }}
              onPointerDown={event => {
                lastPointer.current = event.pointerType;
                if (event.pointerType !== "touch" || !canTag || card.revealed) return;
                clearTimeout(pressTimer.current);
                pressTimer.current = window.setTimeout(() => { longPressed.current = true; send({ type: "tag", index }); }, 500);
              }}
              onPointerUp={() => clearTimeout(pressTimer.current)}
              onPointerLeave={() => clearTimeout(pressTimer.current)}
              onPointerCancel={() => clearTimeout(pressTimer.current)}
            >
              {card.tags.length > 0 && <span className="tag-stack">{card.tags.map(name => <span key={name} className={`tag-label tag-${snapshot.turn}`}>{name}</span>)}</span>}
              {card.hint === "received" && <span className="hint-tag">Hint</span>}
              {card.hint === "given" && <span className="hint-tag">{card.hintTo ?? "Hinted"}</span>}
              <span className="cn-word">{card.word}</span>
            </button>
          );
        })}
      </div>

      {hintMode && canHint && <p className="cn-note">A hint secretly marks one of the other team's agents (a word to avoid) for one random operative.</p>}
      {seat?.role === "operative" && snapshot.board.some(card => card.hint === "received") && <p className="cn-note">The tinted card marked “Hint” belongs to the other team, so avoid it. Only you can see it.</p>}

      {compact && <div className="cn-strip">{TEAMS.map(team => <ul key={team} className={`cn-strip-${team}`} aria-label={`${label(team)} operatives`}>
        {teamOf(snapshot, team).operatives.map(item => <Member key={item.id} item={item} size={26} userId={userId} />)}
      </ul>)}</div>}

      <div className="cn-actions">
        {snapshot.spectators.length > 0 && <section className="cn-watching" aria-label="Spectators">
          <span>Watching</span>
          <ul>{snapshot.spectators.map(person => <Member key={person.id} item={person} size={23} userId={userId}>
            {isHost && playing && TEAMS.map(team => <button key={team} className={`text-${team}`} aria-label={`Add ${person.username} to ${label(team)}`} onClick={() => send({ type: "assign", userId: person.id, team })}>Add {label(team)}</button>)}
          </Member>)}</ul>
        </section>}
        <div className="cn-buttons">
          {isHost && playing && <button onClick={() => send({ type: "abort" })}>Abort game</button>}
          {canHint && <button className={hintMode ? "primary" : ""} disabled={!snapshot.hintsLeft} onClick={() => setHintMode(mode => !mode)}>
            {hintMode ? `Pick a ${seat?.team === "red" ? "blue" : "red"} word…` : `Hint a word (${snapshot.hintsLeft} left)`}
          </button>}
          {canGuess && <button onClick={() => send({ type: "endturn" })}>End turn early</button>}
          {!playing && (isHost
            ? <button className="primary" onClick={() => send({ type: "exit" })}>Back to lobby</button>
            : <span>Waiting for {snapshot.host.name} to return to the lobby.</span>)}
        </div>
      </div>
      {hostControls}
    </FaceOff>
  );
}

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

// Seconds left in the running turn, re-rendered several times a second.
function useSecondsLeft(snapshot: CodenamesSnapshot) {
  const [, tick] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => tick(value => value + 1), 250);
    return () => window.clearInterval(timer);
  }, []);
  // The offset is fixed when the snapshot arrives; recomputing it every render would cancel the elapsed time out.
  const offset = useMemo(() => snapshot.now - Date.now(), [snapshot.now]);
  return Math.max(0, Math.ceil(((snapshot.turnEndsAt ?? 0) - (Date.now() + offset)) / 1000));
}

// The team on turn shows its live countdown; the other team shows the time it has banked for its next turn.
function TeamTime({ snapshot, team }: { snapshot: CodenamesSnapshot; team: Team }) {
  const seconds = useSecondsLeft(snapshot);
  if (snapshot.turn === team) return <p className={`cn-team-time ${seconds <= 15 ? "low" : ""}`}>{clock(seconds)} <span>left this turn</span></p>;
  const banked = Math.round((snapshot.timeBank?.[team] ?? 0) / 1000);
  return <p className="cn-team-time" title="Time left over from the previous turn, added to the next one">{banked > 0 ? `+${clock(banked)} banked` : "No time banked"}</p>;
}