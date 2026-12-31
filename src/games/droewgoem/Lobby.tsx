import { Fragment, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Person } from "../../avatar/Avatar";
import { FavoredQuestionPrompt } from "../../components/FavoredQuestionPrompt";
import type { GameLobbyProps, Send } from "../types";
import { DrawingCanvas } from "./Canvas";
import { PeekingPlayers, Reactions, StandingPlayer, Watchers } from "./Players";
import { Bar, TimeBar } from "./TimeBar";
import type { DroewgoemSnapshot } from "./types";

const SELECT_SECONDS = 30;
const ANSWER_SECONDS = 5;

type NumberSetting = "rounds" | "drawBaseSeconds" | "drawWordSeconds" | "telephoneWords" | "telephoneGuessSeconds";

function Settings({ snapshot, isHost, isAdmin, isDisplay, connected, send }: {
  snapshot: DroewgoemSnapshot; isHost: boolean; isAdmin: boolean; isDisplay?: boolean; connected?: boolean; send: Send;
}) {
  const [invalid, setInvalid] = useState<Partial<Record<NumberSetting, { value: number; invalid: boolean }>>>({});
  useEffect(() => setInvalid({}), [snapshot.mode, connected]);
  const editable = isAdmin && !isDisplay && connected !== false;
  // The host may also change the drawing time.
  const timeEditable = (isAdmin || isHost) && !isDisplay && connected !== false;
  const players = snapshot.players.filter(player => player.active).length;
  const drawSeconds = (words: number) => snapshot.drawBaseSeconds + words * snapshot.drawWordSeconds;
  // Round 1 has one word, round 2 has two, and later rounds have three.
  const allRounds = Array.from({ length: snapshot.rounds }, (_, round) => SELECT_SECONDS + drawSeconds(Math.min(round + 1, 3)) + ANSWER_SECONDS)
    .reduce((sum, time) => sum + time, 0);
  const seconds = snapshot.mode === "rounds"
    ? players * allRounds
    : 30 + Math.ceil(players / 2) * drawSeconds(snapshot.telephoneWords) + Math.floor(players / 2) * snapshot.telephoneGuessSeconds;
  const visibleFields: NumberSetting[] = snapshot.mode === "rounds"
    ? ["rounds", "drawBaseSeconds", "drawWordSeconds"] : ["telephoneWords", "drawBaseSeconds", "drawWordSeconds", "telephoneGuessSeconds"];
  const isInvalid = (field: NumberSetting) => invalid[field]?.value === snapshot[field] && !!invalid[field]?.invalid;
  const hasInvalid = visibleFields.some(isInvalid);
  const bump = (field: NumberSetting, by: number, min: number, max: number) =>
    send({ type: "settings", [field]: Math.min(max, Math.max(min, snapshot[field] + by)) });
  function numberSetting(field: NumberSetting, label: string, min: number, max: number, step = 1, canEdit = editable) {
    const value = snapshot[field];
    return <div className="droew-setting" key={field}>
      <span>{label}</span>
      <button type="button" aria-label={`Less: ${label}`} disabled={!canEdit || value <= min} onClick={() => bump(field, -step, min, max)}>−</button>
      <input key={`${field}-${value}-${connected === false ? "offline" : "online"}`} type="number" min={min} max={max} step="1" required
        defaultValue={value} disabled={!canEdit} aria-label={label} aria-invalid={isInvalid(field)}
        aria-describedby={isInvalid(field) ? `droew-${field}-error` : undefined}
        onChange={event => {
          const invalidValue = !event.currentTarget.validity.valid;
          setInvalid(current => ({ ...current, [field]: { value, invalid: invalidValue } }));
        }}
        onBlur={event => {
          if (canEdit && event.currentTarget.validity.valid && event.currentTarget.valueAsNumber !== value) {
            const next = event.currentTarget.valueAsNumber;
            event.currentTarget.value = String(value);
            send({ type: "settings", [field]: next });
          }
        }}
        onKeyDown={event => { if (event.key === "Enter") event.currentTarget.blur(); }} />
      <button type="button" aria-label={`More: ${label}`} disabled={!canEdit || value >= max} onClick={() => bump(field, step, min, max)}>+</button>
      {isInvalid(field) && <span id={`droew-${field}-error`} className="error">Enter a whole number from {min} to {max}.</span>}
    </div>;
  }
  const drawTime = <>
    {numberSetting("drawBaseSeconds", "Drawing seconds", 15, 300, 5, timeEditable)}
    {numberSetting("drawWordSeconds", "Extra seconds per word", 0, 120, 5, timeEditable)}
  </>;
  const mode = (value: DroewgoemSnapshot["mode"], label: string) => <button type="button" aria-pressed={snapshot.mode === value}
    disabled={!editable} onClick={() => snapshot.mode !== value && send({ type: "settings", mode: value })}>{label}</button>;
  return <section className="droew-settings" aria-label="Game settings">
    <div className="droew-modes" role="group" aria-label="Mode">{mode("rounds", "Rounds")}{mode("telephone", "Telephone")}</div>
    {snapshot.mode === "rounds" ? <>
      {numberSetting("rounds", "Rounds", 1, 10)}
      {drawTime}
    </> : <>
      {numberSetting("telephoneWords", "Words per sentence", 1, 4)}
      {drawTime}
      {numberSetting("telephoneGuessSeconds", "Guessing seconds", 15, 300, 5)}
    </>}
    <label className="droew-setting droew-switch"><span>Blind mode</span><input type="checkbox" checked={snapshot.blindMode ?? false}
      disabled={!editable} onChange={event => send({ type: "settings", blindMode: event.currentTarget.checked })} /></label>
    <div className="droew-start-row">
      <span>{players < 2 ? "At least two players must join." : `At most ${Math.ceil(seconds / 60)} minutes${snapshot.mode === "telephone" ? ", excluding the reveal" : ""}`}</span>
      {isHost && !isDisplay && <button className="primary droew-start" disabled={players < 2 || hasInvalid || connected === false}
        onClick={() => send({ type: "start" })}>Start game</button>}
    </div>
  </section>;
}

function Lobby({ snapshot, userId, isHost, isAdmin, isDisplay, send, connected }: GameLobbyProps<DroewgoemSnapshot> & { connected?: boolean }) {
  const players = snapshot.players.filter(player => player.active);
  const seated = players.some(player => player.id === userId);
  const max = snapshot.maxPlayers;
  return <div className="droew-lobby">
    <Bar fraction={players.length / max}>{players.length} of {max} players</Bar>
    <header className="droew-title"><h1>{snapshot.name}</h1><p>Hosted by {snapshot.host.name}</p></header>
    <section aria-label="Players">
      <ul className={`droew-crowd${players.length > 7 ? " droew-crowd-many" : ""}`}>
        {players.map(player => <li key={player.id}>
          <Person id={player.id} name={player.username} size={player.id === userId ? 135 : 115} isYou={player.id === userId} disconnected={!player.connected} />
        </li>)}
      </ul>
    </section>
    <div className="droew-lobby-columns">
      <div className="droew-lobby-you">
        <FavoredQuestionPrompt question={snapshot.myQuestion} send={send} className="droew-question" title="Add a word to the game" answerLabel=""
          description="This is optional. Your word may be offered during this game." />
        {!isDisplay && (seated
          ? <button onClick={() => send({ type: "unseat" })}>Spectate instead</button>
          : <button className="primary" disabled={snapshot.players.length >= max} onClick={() => send({ type: "seat" })}>Join game</button>)}
      </div>
      {isHost || isAdmin ? <Settings {...{ snapshot, isHost, isAdmin, isDisplay, send, connected }} />
        : <section className="droew-settings droew-waiting" aria-label="Game settings">
          <h2>Waiting for {snapshot.host.name} to start</h2>
          <p>{snapshot.mode === "rounds"
            ? `Rounds: ${snapshot.rounds} ${snapshot.rounds === 1 ? "round" : "rounds"}, ${snapshot.drawBaseSeconds} seconds per drawing plus ${snapshot.drawWordSeconds} per word`
            : `Telephone: ${snapshot.telephoneWords} ${snapshot.telephoneWords === 1 ? "word" : "words"} per sentence, ${snapshot.drawBaseSeconds + snapshot.telephoneWords * snapshot.drawWordSeconds} seconds to draw and ${snapshot.telephoneGuessSeconds} to guess`}
            {snapshot.blindMode && ". Blind mode is on"}.</p>
        </section>}
    </div>
    {snapshot.spectators.length > 0 && <section className={`droew-lobby-watchers${snapshot.spectators.length > 2 ? " droew-lobby-watchers-many" : ""}`} aria-label="Spectators">
      <h2>Watching</h2>
      <ul>{snapshot.spectators.map(person => <li key={person.id}>
        <Person id={person.id} name={person.username} size={105} view="frontleft" isYou={person.id === userId} />
      </li>)}</ul>
    </section>}
  </div>;
}

function GuessForm({ send, messages, username, victory = false }: {
  send: Send; messages: DroewgoemSnapshot["messages"]; username: string; victory?: boolean;
}) {
  const [text, setText] = useState("");
  const [pending, setPending] = useState<{ after: number; text: string } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    // On touch screens this would open the keyboard over the drawing.
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    if (document.querySelector('[role="dialog"][aria-modal="true"]') ||
        document.activeElement?.matches("input, select, textarea")) return;
    input.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    if (pending && messages.some(message => message.id > pending.after && message.username === username &&
      (message.correct || message.text === pending.text))) {
      setText(current => current === pending.text ? "" : current);
      setPending(null);
    }
  }, [messages, pending, username]);
  function submit(event: FormEvent) {
    event.preventDefault();
    const guess = text.trim().replace(/\s+/g, " ");
    if (guess) {
      setPending({ after: messages[messages.length - 1]?.id ?? 0, text: guess });
      send({ type: "guess", text: guess });
    }
  }
  return <form className={`droew-guess${victory ? " droew-victory-form" : ""}`} onSubmit={submit} data-draw-control>
    <label htmlFor="droew-guess-input">{victory ? "Victory chat" : "Your guess"}</label>
    <div className="row"><input ref={input} id="droew-guess-input" autoComplete="off" maxLength={120} value={text} onChange={event => setText(event.target.value)} />
      <button className="primary" disabled={!text.trim()}>{victory ? "Send" : "Guess"}</button></div>
  </form>;
}

function ReactionPicker({ options, send }: { options: string[]; send: Send }) {
  const [open, setOpen] = useState(false);
  const picker = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !picker.current?.contains(event.target)) setOpen(false);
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
  return <div ref={picker}>
    <button ref={toggle} type="button" aria-label="Emotes" aria-expanded={open} aria-controls="droew-emote-picker"
      disabled={!options.length} onClick={() => setOpen(value => !value)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11h4v10H3zM7 11l4-8c2 0 3 1 3 3l-1 4h6c1.5 0 2.2 1 2 2.4l-1.2 6.8c-.2 1-1 1.8-2 1.8H7" /></svg></button>
    {open && <div id="droew-emote-picker" className="droew-emote-picker" role="group" aria-label="Choose an emote">
      {options.map(emoji => <button key={emoji} type="button" aria-label={`React ${emoji}`}
        onClick={() => { send({ type: "reaction", emoji }); setOpen(false); toggle.current?.focus(); }}>{emoji}</button>)}
    </div>}
  </div>;
}

/** The sentence for guessers: letters that are still hidden are blanks. */
function Hint({ text }: { text: string }) {
  if (!text.includes("_")) return <strong className="droew-word">{text}</strong>;
  return <strong className="droew-word" role="img" aria-label={text.split("").join(" ").replace(/_/g, "blank")}>
    {text.split(" ").map((word, index) => <span className="droew-blanks" key={index}>
      {Array.from(word).map((letter, position) => <span className={letter === "_" || /[\p{L}\p{N}]/u.test(letter) ? "droew-blank" : undefined} key={position}>{letter === "_" ? "" : letter}</span>)}
    </span>)}
  </strong>;
}

function GameScreen({ snapshot, userId, isDisplay, send, connected, drawingError }: {
  snapshot: DroewgoemSnapshot; userId: string; isDisplay?: boolean; send: Send;
  connected?: boolean; drawingError?: { userId: string } | null;
}) {
  const assignment = snapshot.telephone;
  const [text, setText] = useState(assignment?.draft.text ?? "");
  useEffect(() => setText(assignment?.draft.text ?? ""), [assignment?.stage, userId]);
  const sendText = (value: string) => send({ type: "telephone_text", text: value, stage: assignment?.stage });
  useEffect(() => {
    // What was typed while offline never reached the server.
    if (connected && !isDisplay && snapshot.step === "guess" && assignment && !assignment.draft.done && text !== assignment.draft.text) sendText(text);
  }, [connected]);
  const rounds = snapshot.mode === "rounds";
  const player = snapshot.players.find(item => item.id === userId && item.active);
  const drawer = snapshot.players.find(item => item.id === snapshot.drawerId);
  const answer = snapshot.answer;
  const selectingPlayers = snapshot.players.filter(item => snapshot.selectingPlayerIds?.includes(item.id));
  const drawing = snapshot.step === "draw" &&
    (rounds ? drawer?.id === userId : !!assignment);
  const blind = !!snapshot.blindMode && snapshot.step === "draw" &&
    (rounds ? drawer?.id === userId : !!assignment);
  const clockOffset = useMemo(() => Date.now() - snapshot.now, [snapshot.now]);
  // Your last message this turn: the hint stays until your own next guess.
  const turnHint = !drawing && !snapshot.victoryChat ? snapshot.messages.filter(message =>
    (!snapshot.turn || message.turn === snapshot.turn) && (message.channel === "hint" || message.userId === userId)).at(-1) : undefined;
  // In Rounds the drawer stands at the bottom; in Telephone everyone works at once, so that is you.
  const standing = rounds ? drawer?.active ? drawer : undefined : player;
  const choosing = snapshot.step === "select" && !!snapshot.selection?.choices.length;
  const total = snapshot.step === "select" ? SELECT_SECONDS : snapshot.step === "answer" ? ANSWER_SECONDS
    : snapshot.step === "draw" ? snapshot.drawSeconds : snapshot.telephoneGuessSeconds;
  const strokes = answer ? snapshot.strokes : snapshot.step === "draw"
    ? rounds ? snapshot.strokes : assignment?.draft.strokes ?? []
    : !rounds && snapshot.step === "guess" && assignment?.source?.kind === "draw" ? assignment.source.strokes : [];
  const drawingBoard = answer ? snapshot.drawing : snapshot.step === "draw"
    ? rounds ? snapshot.drawing : assignment?.draft.drawing
    : !rounds && snapshot.step === "guess" && assignment?.source?.kind === "draw" ? assignment.source.drawing : undefined;
  const finished = assignment && <button className="primary" disabled={assignment.draft.done || connected === false || isDisplay}
    onClick={() => {
      if (snapshot.step === "guess") sendText(text);
      send({ type: "finished", done: true, stage: assignment.stage });
    }}>
    Finished
  </button>;
  const note = standing && standing.id !== userId ? snapshot.step === "select" ? "is choosing" : snapshot.step === "draw" ? "is drawing" : undefined : undefined;
  const waiting = selectingPlayers.map(item => <h2 className="droew-waiting-player" key={item.id}>
    Waiting for <Person id={item.id} name={item.username} isYou={item.id === userId} disconnected={!item.connected || !item.active} /> to choose their words
  </h2>);
  const controls = <>
    {rounds && snapshot.step === "draw" && !drawing && !isDisplay && <div className="droew-guess-controls" data-draw-control>
      <ReactionPicker key={`reaction-${snapshot.round}-${snapshot.drawerId}`} options={snapshot.reactionOptions ?? []} send={send} />
      {player && <div className="droew-guess-field">
        {turnHint?.channel === "hint" && <p className="droew-guess-hint" role="status">{turnHint.text}</p>}
        <GuessForm key={`${snapshot.round}-${snapshot.drawerId}`} send={send} messages={snapshot.messages} username={player.username} victory={snapshot.victoryChat} />
      </div>}
    </div>}
    {!rounds && snapshot.step === "guess" && assignment && <div className="droew-guess-controls" data-draw-control>
      <label className="droew-guess">Your guess<textarea maxLength={200} rows={2} disabled={assignment.draft.done} value={text} onChange={event => {
        setText(event.target.value);
        sendText(event.target.value);
      }} /></label>{finished}
    </div>}
    {!rounds && snapshot.step === "draw" && finished}
    {choosing && <p className="droew-choose-note">{snapshot.selection?.groups && snapshot.selection.groups.length > 1
      ? "Pick one word in every row. It starts as soon as the sentence is complete." : "Pick the word you want to draw."}</p>}
  </>;
  return <div className="droew-screen">
    <TimeBar deadline={snapshot.deadline} now={snapshot.now} totalSeconds={total}
      title={rounds ? `Round ${snapshot.round} of ${snapshot.rounds}` : snapshot.step === "select" ? "Telephone" : `Telephone, step ${snapshot.stage + 1} of ${snapshot.players.length}`} />
    <DrawingCanvas strokes={strokes} editable={drawing && !isDisplay && connected !== false} send={send} fullscreen blind={blind}
      drawing={drawingBoard} connected={connected !== false}
      drawingKey={`${snapshot.mode}-${snapshot.round}-${snapshot.stage}-${snapshot.step}-${snapshot.drawerId}-${userId}`}
      drawingError={drawingError} userId={userId}
      label={drawing ? "Your drawing canvas" : answer ? "Last drawing" : "Current drawing"}
      lead={standing && <StandingPlayer {...{ snapshot, userId, clockOffset, note }} player={standing} />}
      controls={controls} />
    <PeekingPlayers {...{ snapshot, userId, clockOffset }} players={snapshot.players.filter(item => item.active && item.id !== standing?.id)} />
    <Watchers people={snapshot.spectators} userId={userId}>
      {person => <Reactions snapshot={snapshot} clockOffset={clockOffset} id={person.id} username={person.username} />}
    </Watchers>
    {answer && <div className="droew-screen-heading droew-answer" aria-live="polite">
      <p>{snapshot.players.find(item => item.id === answer.drawerId)?.username ?? "The drawer"} drew</p>
      <h1 className="droew-hints">{answer.words.map((word, index) => <Fragment key={index}>
        {word.prefix && <span className="droew-connector">{word.prefix}</span>}<strong className="droew-word">{word.text}</strong>
      </Fragment>)}</h1>
      {waiting}
    </div>}
    {!answer && (snapshot.step !== "select" || blind) && <div className="droew-screen-heading">
      {rounds
        ? <h1 className="droew-hints">{snapshot.hints.map((hint, index) => <Fragment key={index}>
          {hint.prefix && <span className="droew-connector">{hint.prefix}</span>}<Hint text={hint.text} />
        </Fragment>)}</h1>
        : assignment ? snapshot.step === "draw"
          ? <h1 className="droew-prompt">{snapshot.stage === 0 ? snapshot.prompt : assignment.source?.text}</h1>
          : <h1 className="droew-prompt droew-question-line">What was this drawing's prompt?{!assignment.source && " No drawing submitted."}</h1>
        : <h1 className="droew-prompt droew-question-line">Players are working on their private chains.</h1>}
      {blind && <p>Blind mode: your drawing is hidden.</p>}
    </div>}
    {snapshot.step === "select" && !answer && <section className="droew-selection" data-draw-control>
      {snapshot.selection?.choices.length ? <h1>Choose your drawing prompt</h1> : <div aria-live="polite">
        {waiting.length ? waiting : <h2>Waiting for word selection</h2>}
      </div>}
      {snapshot.selection && <>
        {snapshot.selection.choices.length > 0 && (snapshot.selection.groups
          ? <div className="droew-selection-groups">{snapshot.selection.groups.map((group, groupIndex) =>
            <div key={groupIndex}>
              {groupIndex > 0 && <p className="droew-selection-prefix">{group.prefix}</p>}
              <div className="droew-choices" role="group" aria-label={`Word ${groupIndex + 1}`}>
                {group.choices.map((choice, index) =>
                  <button key={`${choice.word}-${index}`} aria-pressed={group.selected === index}
                    disabled={choice.disabled} onClick={() => send({ type: "choose", group: groupIndex, index })}>{choice.word}</button>)}
              </div>
            </div>)}</div>
          : <>
            <p>Word {snapshot.selection.selected.length + 1} of {snapshot.selection.total}</p>
            <div className="droew-choices">{snapshot.selection.choices.map((word, index) =>
              <button key={`${word}-${index}`} onClick={() => send({ type: "choose", index })}>{word}</button>)}</div>
            {snapshot.selection.selected.length > 0 && <p>Selected: {snapshot.selection.selected.join(", ")}</p>}
          </>)}
      </>}
    </section>}
  </div>;
}

function Results({ snapshot, userId, isHost, send, connected }: { snapshot: DroewgoemSnapshot; userId: string; isHost: boolean; send: Send; connected?: boolean }) {
  const sorted = [...snapshot.players].sort((a, b) => b.score - a.score);
  const ranked = sorted.map(player => ({ player, place: 1 + sorted.filter(other => other.score > player.score).length }));
  const seated = snapshot.players.some(player => player.id === userId && player.active);
  const reveal = snapshot.reveal;
  const entry = reveal?.entries.at(-1);
  const authorId = entry?.playerId ?? reveal?.ownerId;
  // A double-click is one step: `clicks` counts quick clicks in a row, and is 0 for the keyboard.
  const revealStep = (type: "reveal_next" | "reveal_back", clicks: number) => {
    if (clicks < 2) send({ type, ...(reveal ? { chain: reveal.chain - 1, entry: reveal.entries.length } : {}) });
  };
  const author = snapshot.players.find(player => player.id === authorId);
  const votes = snapshot.revealDone && snapshot.recommendations.length > 0 && <div className="droew-votes"><h3>Favored Question answers</h3>
    {snapshot.recommendations.map(item => <div className="droew-vote" key={item.id}>
      <p><strong>{item.username}</strong>: {item.question} <strong>{item.word}</strong></p>
      <span>{item.voteCount} 👍 {item.approved ? "· Favored" : ""}</span>
      <button disabled={!seated || item.hasVoted || userId.startsWith("bot-")} onClick={() => send({ type: "recommendation_vote", id: item.id })}>
        {item.hasVoted ? "Voted" : "👍"}
      </button>
    </div>)}
  </div>;
  return <section className={`card droew-results${snapshot.mode === "rounds" ? " droew-rounds-results" : " droew-telephone-results"}`}>
    {snapshot.mode === "rounds" ? <>
    <div className="droew-standings">
      <div className="droew-podium" aria-label="Podium">
        {[1, 2, 3].map(place => <section className={`droew-podium-place droew-podium-place-${place}`} key={place} aria-label={`Place ${place}`}>
          <ul className="droew-podium-players">
            {ranked.filter(item => item.place === place).map(({ player }) => <li key={player.id}>
              <Person id={player.id} name={player.username} size={110} isYou={player.id === userId} disconnected={!player.connected} />
              <strong aria-label={`${player.score} points`}>{player.score}</strong>
            </li>)}
          </ul>
          <div className="droew-podium-step" aria-hidden="true">{place}</div>
        </section>)}
      </div>
      {ranked.some(item => item.place > 3) && <div className="droew-remaining">
        <h3>Remaining players</h3>
        <ol>{ranked.filter(item => item.place > 3).map(({ player, place }) => <li key={player.id}>
          <span>#{place}</span>
          <Person id={player.id} name={player.username} isYou={player.id === userId} disconnected={!player.connected} />
          <strong>{player.score} points</strong>
        </li>)}</ol>
      </div>}
    </div>
    {votes && <aside className="droew-results-sidebar" aria-label="Favored Question answers">{votes}</aside>}
    </> : <>
      <div className="droew-telephone-reveal">
        <h2>Telephone reveal</h2>
        {connected === false && <p role="status">Reconnecting…</p>}
        {reveal ? <>
          <p className="droew-reveal-chain">Chain {reveal.chain} / {reveal.total}</p>
          {authorId && <div className="droew-reveal-author">
            <Person id={authorId} name={author?.username ?? "Player"} size={100} isYou={authorId === userId} disconnected={author ? !author.connected : false} />
          </div>}
          <div className="droew-reveal-content">
            <p className="droew-reveal-kind">{entry ? entry.kind === "draw" ? "Drawing" : "Guess" : "Original prompt"}</p>
            {entry?.kind === "draw" ? entry.strokes.length || entry.drawing?.hasDrawing
              ? <DrawingCanvas key={`${reveal.chain}-${reveal.entries.length}`} strokes={entry.strokes} drawing={entry.drawing} connected={connected !== false} editable={false} send={send} label="Revealed drawing" />
              : <p className="droew-reveal-empty">No drawing submitted. The fallback is the most recent drawing, or a blank canvas if none exists.</p>
              : <p className={entry && !entry.text ? "droew-reveal-empty" : "droew-reveal-text"}>{entry ? entry.text || "No guess submitted. The fallback is the most recent guess or the original prompt." : reveal.prompt}</p>}
          </div>
        </> : <p>All chains revealed.</p>}
        {isHost && <div className="droew-reveal-steps">
          <button disabled={reveal?.chain === 1 && !reveal.entries.length} onClick={event => revealStep("reveal_back", event.detail)}>Back</button>
          {reveal && <button className="primary" onClick={event => revealStep("reveal_next", event.detail)}>Next</button>}
        </div>}
      </div>
      {votes}
    </>}
    {snapshot.mode === "telephone" && isHost && <button onClick={() => send({ type: "exit" })}>Return to lobby</button>}
  </section>;
}

export function DroewgoemLobby({ snapshot, userId, isHost, isAdmin, isDisplay, send, connected, drawingError }: GameLobbyProps<DroewgoemSnapshot> & { connected?: boolean; drawingError?: { userId: string } | null }) {
  const playing = snapshot.phase === "playing";
  if (snapshot.phase === "lobby") return <Lobby {...{ snapshot, userId, isHost, isAdmin, isDisplay, send, connected }} />;

  if (playing && snapshot.step !== "error") return <GameScreen {...{ snapshot, userId, isDisplay, send, connected, drawingError }} />;

  if (snapshot.phase === "results") {
    return <Results snapshot={snapshot} userId={userId} isHost={isHost} send={send} connected={connected} />;
  }

  return <div className="droew-error">
    {playing && snapshot.step === "error" && <section><h1>The game stopped</h1><p className="error">{snapshot.error}</p>
      {isHost && !isAdmin && <button onClick={() => send({ type: "abort" })}>Return to lobby</button>}</section>}
  </div>;
}
