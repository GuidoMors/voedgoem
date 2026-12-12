import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Person } from "../../avatar/Avatar";
import { FavoredQuestionPrompt } from "../../components/FavoredQuestionPrompt";
import { HostControlsTab } from "../../components/HostControlsTab";
import { KickButton } from "../../components/KickButton";
import type { GameLobbyProps, Send } from "../types";
import { DrawingCanvas } from "./Canvas";
import type { DroewgoemPlayer, DroewgoemSnapshot } from "./types";

function Timer({ deadline, now }: { deadline: number; now: number }) {
  const [time, setTime] = useState(Date.now());
  const [offset, setOffset] = useState(() => now - Date.now());
  useEffect(() => setOffset(now - Date.now()), [now]);
  useEffect(() => {
    const timer = window.setInterval(() => setTime(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, []);
  const remaining = Math.max(0, Math.ceil((deadline - (time + offset)) / 1000));
  return deadline ? <span className="droew-timer" aria-label={`${remaining} seconds remaining`}>{remaining}s</span> : null;
}

type NumberSetting = "rounds" | "drawSeconds" | "telephoneWords" | "telephoneDrawSeconds" | "telephoneGuessSeconds";

function Settings({ snapshot, isHost, isAdmin, isDisplay, connected, send }: {
  snapshot: DroewgoemSnapshot; isHost: boolean; isAdmin: boolean; isDisplay?: boolean; connected?: boolean; send: Send;
}) {
  const [invalid, setInvalid] = useState<Partial<Record<NumberSetting, { value: number; invalid: boolean }>>>({});
  useEffect(() => setInvalid({}), [snapshot.mode, connected]);
  const editable = isAdmin && !isDisplay && connected !== false;
  const players = snapshot.players.filter(player => player.active).length;
  const seconds = snapshot.mode === "rounds"
    ? players * snapshot.rounds * (snapshot.drawSeconds + 30)
    : 30 + Math.ceil(players / 2) * snapshot.telephoneDrawSeconds + Math.floor(players / 2) * snapshot.telephoneGuessSeconds;
  const visibleFields: NumberSetting[] = snapshot.mode === "rounds"
    ? ["rounds", "drawSeconds"] : ["telephoneWords", "telephoneDrawSeconds", "telephoneGuessSeconds"];
  const isInvalid = (field: NumberSetting) => invalid[field]?.value === snapshot[field] && !!invalid[field]?.invalid;
  const hasInvalid = visibleFields.some(isInvalid);
  function numberSetting(field: NumberSetting, label: string, min: number, max: number) {
    const value = snapshot[field];
    return <label className="droew-setting" key={field}>
      <span>{label}</span>
      <input key={`${field}-${value}-${connected === false ? "offline" : "online"}`} type="number" min={min} max={max} step="1" required
        defaultValue={value} disabled={!editable} aria-label={label} aria-invalid={isInvalid(field)}
        aria-describedby={isInvalid(field) ? `droew-${field}-error` : undefined}
        onChange={event => {
          const invalidValue = !event.currentTarget.validity.valid;
          setInvalid(current => ({ ...current, [field]: { value, invalid: invalidValue } }));
        }}
        onBlur={event => {
          if (editable && event.currentTarget.validity.valid && event.currentTarget.valueAsNumber !== value) {
            const next = event.currentTarget.valueAsNumber;
            event.currentTarget.value = String(value);
            send({ type: "settings", [field]: next });
          }
        }}
        onKeyDown={event => { if (event.key === "Enter") event.currentTarget.blur(); }} />
      {isInvalid(field) && <span id={`droew-${field}-error`} className="error">Enter a whole number from {min} to {max}.</span>}
    </label>;
  }
  return <div className="droew-settings">
    <h2>Admin game settings</h2>
    <div className="droew-settings-content">
      <div className="droew-settings-fields">
        <label className="droew-setting"><span>Mode</span><select value={snapshot.mode} disabled={!editable}
          onChange={event => send({ type: "settings", mode: event.currentTarget.value })}>
          <option value="rounds">Rounds</option><option value="telephone">Telephone</option>
        </select></label>
        <label className="droew-setting"><span>Blind mode</span><input type="checkbox" checked={snapshot.blindMode ?? false}
          disabled={!editable} onChange={event => send({ type: "settings", blindMode: event.currentTarget.checked })} /></label>
        {snapshot.mode === "rounds" ? <>
          {numberSetting("rounds", "Rounds", 1, 10)}
          {numberSetting("drawSeconds", "Drawing seconds", 15, 300)}
        </> : <>
          {numberSetting("telephoneWords", "Words per sentence", 1, 4)}
          {numberSetting("telephoneDrawSeconds", "Drawing seconds", 15, 300)}
          {numberSetting("telephoneGuessSeconds", "Guessing seconds", 15, 300)}
        </>}
        <p className="small muted">Estimated maximum timed play: {Math.ceil(seconds / 60)} minutes, excluding the reveal.</p>
      </div>
      {isHost && !isDisplay && <button className="primary droew-start" disabled={players < 2 || hasInvalid || connected === false}
        onClick={() => send({ type: "start" })}>Start game</button>}
    </div>
  </div>;
}

function Roster({ snapshot, userId, isHost, isAdmin, isDisplay, send }: {
  snapshot: DroewgoemSnapshot; userId: string; isHost: boolean; isAdmin: boolean; isDisplay?: boolean; send: Send;
}) {
  return <section className="card droew-roster">
    <h2>Players <span className="pill">{snapshot.players.filter(player => player.active).length}/20</span></h2>
    <ul className="names">{snapshot.players.map(player => <li key={player.id} className="row between">
      <Person id={player.id} name={player.username} isYou={player.id === userId} disconnected={!player.connected || !player.active} />
      <span className="row">{snapshot.mode === "rounds" && snapshot.phase !== "lobby" && <strong>{player.score}</strong>}
        {snapshot.phase !== "playing" && player.active && <KickButton id={player.id} name={player.username} isHost={isHost} isAdmin={isAdmin} send={send} />}</span>
    </li>)}</ul>
    {snapshot.phase === "lobby" && !isDisplay && (snapshot.players.some(player => player.id === userId && player.active)
      ? <button onClick={() => send({ type: "unseat" })}>Spectate</button>
      : <button className="primary" disabled={snapshot.players.length >= 20} onClick={() => send({ type: "seat" })}>Join game</button>)}
  </section>;
}

export function DroewKickMenu({ players, userId, isHost, isAdmin, isDisplay, send }: {
  players: DroewgoemPlayer[]; userId: string; isHost: boolean; isAdmin: boolean; isDisplay?: boolean; send: Send;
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
  const activePlayers = players.filter(player => player.active);
  return <div className="droew-kick-menu" ref={menu}>
    <button ref={toggle} type="button" aria-expanded={open} aria-controls="droew-kick-players"
      onClick={() => setOpen(value => !value)}>Kick</button>
    {open && <div id="droew-kick-players" className="droew-kick-players" role="group" aria-label="Kick players">
      {activePlayers.length === 0 ? <p>No players to remove.</p> : <ul className="names">
        {activePlayers.map(player => <li key={player.id} className="row between">
          <Person id={player.id} name={player.username} isYou={player.id === userId} disconnected={!player.connected} />
          <KickButton id={player.id} name={player.username} isHost={isHost} isAdmin={isAdmin} send={send} />
        </li>)}
      </ul>}
    </div>}
  </div>;
}

function Spectators({ snapshot, userId, isAdmin, send }: {
  snapshot: DroewgoemSnapshot; userId: string; isAdmin: boolean; send: Send;
}) {
  return <aside className="card droew-spectators">
    <h2>Spectators <span className="pill">{snapshot.spectators.length}</span></h2>
    {snapshot.spectators.length === 0 ? <p className="muted">No spectators.</p> : <ul className="names">
      {snapshot.spectators.map(person => <li className="row between" key={person.id}>
        <Person id={person.id} name={person.username} isYou={person.id === userId} />
        {isAdmin && snapshot.phase === "playing" && snapshot.mode === "rounds" &&
          !snapshot.players.some(player => player.id === person.id) &&
          <button onClick={() => send({ type: "add_player", userId: person.id })}>Add player</button>}
      </li>)}
    </ul>}
  </aside>;
}

function GuessForm({ send, messages, username, victory = false }: {
  send: Send; messages: DroewgoemSnapshot["messages"]; username: string; victory?: boolean;
}) {
  const [text, setText] = useState("");
  const [pending, setPending] = useState<{ after: number; text: string } | null>(null);
  useEffect(() => {
    if (pending && messages.some(message => message.id > pending.after && message.username === username &&
      (message.text === pending.text || message.text === "correctly guessed a word!" || message.text === "correctly guessed the sentence!"))) {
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
    <div className="row"><input id="droew-guess-input" maxLength={120} value={text} onChange={event => setText(event.target.value)} />
      <button className="primary" disabled={!text.trim()}>{victory ? "Send" : "Guess"}</button></div>
  </form>;
}

function GuessHistory({ messages }: { messages: DroewgoemSnapshot["messages"] }) {
  return <div className="droew-messages" aria-live="polite">{messages.map(message =>
    <p key={message.id} className={message.channel === "victory" ? "droew-victory-message" : undefined}>
      {message.channel !== "hint" && <><strong>{message.username}:</strong> </>}{message.text}
    </p>
  )}</div>;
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
      disabled={!options.length} onClick={() => setOpen(value => !value)}>👍</button>
    {open && <div id="droew-emote-picker" className="droew-emote-picker" role="group" aria-label="Choose an emote">
      {options.map(emoji => <button key={emoji} type="button" aria-label={`React ${emoji}`}
        onClick={() => { send({ type: "reaction", emoji }); setOpen(false); toggle.current?.focus(); }}>{emoji}</button>)}
    </div>}
  </div>;
}

function ReactionEffect({ reaction, clockOffset }: {
  reaction: DroewgoemSnapshot["reactions"][number] & { at: number }; clockOffset: number;
}) {
  const [elapsed] = useState(() => Math.max(0, Date.now() - clockOffset - reaction.at));
  const [finished, setFinished] = useState(false);
  if (finished) return null;
  return <span className="droew-roster-reaction" style={{ animationDelay: `-${elapsed}ms` }}
    onAnimationEnd={() => setFinished(true)}
    aria-label={`${reaction.username} reacted ${reaction.emoji}`}>{reaction.emoji}</span>;
}

function GameScreen({ snapshot, userId, isAdmin, isDisplay, send, connected, drawingError }: {
  snapshot: DroewgoemSnapshot; userId: string; isAdmin: boolean; isDisplay?: boolean; send: Send;
  connected?: boolean; drawingError?: { userId: string } | null;
}) {
  const [roster, setRoster] = useState<"players" | "spectators">("players");
  const assignment = snapshot.telephone;
  const [text, setText] = useState(assignment?.draft.text ?? "");
  useEffect(() => setText(assignment?.draft.text ?? ""), [assignment?.stage, userId]);
  const rounds = snapshot.mode === "rounds";
  const player = snapshot.players.find(item => item.id === userId && item.active);
  const drawer = snapshot.players.find(item => item.id === snapshot.drawerId);
  const selectingPlayers = snapshot.players.filter(item => snapshot.selectingPlayerIds?.includes(item.id));
  const drawing = snapshot.step === "draw" &&
    (rounds ? drawer?.id === userId : !!assignment);
  const blind = !!snapshot.blindMode && snapshot.step === "draw" &&
    (rounds ? drawer?.id === userId : !!assignment);
  const visibleSpectators = roster === "spectators" && snapshot.spectators.length > 0;
  const clockOffset = useMemo(() => Date.now() - snapshot.now, [snapshot.now]);
  const reactionsFor = (id: string, username: string) => snapshot.reactions.filter(
    (entry): entry is typeof entry & { at: number } =>
      typeof entry.at === "number" && (entry.userId === id || (!entry.userId && entry.username === username))
  ).map(reaction => <ReactionEffect key={reaction.id} reaction={reaction} clockOffset={clockOffset} />);
  const strokes = snapshot.step === "draw"
    ? rounds ? snapshot.strokes : assignment?.draft.strokes ?? []
    : !rounds && snapshot.step === "guess" && assignment?.source?.kind === "draw" ? assignment.source.strokes : [];
  const drawingBoard = snapshot.step === "draw"
    ? rounds ? snapshot.drawing : assignment?.draft.drawing
    : !rounds && snapshot.step === "guess" && assignment?.source?.kind === "draw" ? assignment.source.drawing : undefined;
  const finished = assignment && <button className="primary" disabled={assignment.draft.done || connected === false || isDisplay}
    onClick={() => send({ type: "finished", done: true })}>
    Finished
  </button>;
  return <div className="droew-screen">
    <DrawingCanvas strokes={strokes} editable={drawing && !isDisplay && connected !== false} send={send} fullscreen blind={blind}
      drawing={drawingBoard} connected={connected !== false}
      drawingKey={`${snapshot.mode}-${snapshot.round}-${snapshot.stage}-${snapshot.step}-${snapshot.drawerId}-${userId}`}
      drawingError={drawingError} userId={userId}
      label={drawing ? "Your drawing canvas" : "Current drawing"}
      extraControls={!rounds && snapshot.step === "draw" ? finished : undefined} />
    <aside className="droew-player-sidebar">
      <div className="droew-roster-scroll">
      {snapshot.spectators.length > 0 ? <div className="droew-roster-toggle" data-draw-control>
        <button aria-pressed={!visibleSpectators} onClick={() => setRoster("players")}>Players ({snapshot.players.filter(item => item.active).length})</button>
        <button aria-pressed={visibleSpectators} onClick={() => setRoster("spectators")}>Spectators ({snapshot.spectators.length})</button>
      </div> : <h2>Players</h2>}
      <ul className={`names${visibleSpectators ? "" : " droew-player-list"}`}>
        {visibleSpectators ? snapshot.spectators.map(person =>
          <li className="row between" key={person.id}>
            {reactionsFor(person.id, person.username)}
            <span className="row droew-roster-identity"><Person id={person.id} name={person.username} isYou={person.id === userId} /></span>
            {isAdmin && rounds && !snapshot.players.some(item => item.id === person.id) &&
              <button onClick={() => send({ type: "add_player", userId: person.id })}>Add player</button>}
          </li>
        ) : snapshot.players.map(item => {
          const currentDrawer = rounds && item.id === snapshot.drawerId;
          return <li className={`row between${currentDrawer ? " droew-current-drawer" : ""}`} key={item.id}
            aria-label={currentDrawer ? `${item.username}, current drawer` : undefined}>
            {reactionsFor(item.id, item.username)}
            <span className="row droew-roster-identity"><Person id={item.id} name={item.username} isYou={item.id === userId} disconnected={!item.connected || !item.active} /></span>
            {rounds && <strong className="droew-roster-score">{item.score}</strong>}
          </li>;
        })}
      </ul>
      </div>
    </aside>
    <div className="droew-screen-heading">
      <div>{rounds ? `Round ${snapshot.round} / ${snapshot.rounds}` : `Telephone ${snapshot.stage + 1} / ${snapshot.players.length}`} <Timer deadline={snapshot.deadline} now={snapshot.now} /></div>
      {blind && <p className="small">Blind mode: your drawing is hidden.</p>}
      {snapshot.step !== "select" && (rounds
        ? <div className="droew-hints">{snapshot.hints.map((hint, index) =>
          <span key={index}>{hint.prefix && <span>{hint.prefix} </span>}<strong>{hint.text}</strong> </span>)}</div>
        : assignment ? snapshot.step === "draw"
          ? <p className="droew-prompt">{snapshot.stage === 0 ? snapshot.prompt : assignment.source?.text}</p>
          : <p>What was this drawing's prompt?{!assignment.source && " No drawing submitted."}</p>
        : <p>Players are working on their private chains.</p>)}
    </div>
    {snapshot.step === "select" && <section className="droew-selection" data-draw-control>
      {snapshot.selection?.choices.length ? <h2>Choose your drawing prompt</h2> : <div aria-live="polite">
        {selectingPlayers.length ? selectingPlayers.map(item => <h2 className="droew-waiting-player" key={item.id}>
          Waiting for <Person id={item.id} name={item.username} isYou={item.id === userId} disconnected={!item.connected || !item.active} /> to choose their words
        </h2>) : <h2>Waiting for word selection</h2>}
      </div>}
      {snapshot.selection && <>
        {snapshot.selection.choices.length > 0 && (snapshot.selection.groups
          ? <div className="droew-selection-groups">{snapshot.selection.groups.map((group, groupIndex) =>
            <div key={groupIndex}>
              {groupIndex > 0 && <p className="droew-selection-prefix">{group.prefix}</p>}
              <div className="droew-choices" role="group" aria-label={`Word ${groupIndex + 1}`}>
                {group.choices.map((choice, index) =>
                  <button key={`${choice.word}-${index}`} className="primary" aria-pressed={group.selected === index}
                    disabled={choice.disabled} onClick={() => send({ type: "choose", group: groupIndex, index })}>{choice.word}</button>)}
              </div>
            </div>)}</div>
          : <>
            <p>Word {snapshot.selection.selected.length + 1} of {snapshot.selection.total}</p>
            <div className="droew-choices">{snapshot.selection.choices.map((word, index) =>
              <button key={`${word}-${index}`} className="primary" onClick={() => send({ type: "choose", index })}>{word}</button>)}</div>
            {snapshot.selection.selected.length > 0 && <p>Selected: {snapshot.selection.selected.join(", ")}</p>}
          </>)}
      </>}
    </section>}
    {rounds && <aside className="droew-game-chat">
      <h2>Guesses</h2><GuessHistory messages={snapshot.messages} />
      {snapshot.step === "draw" && drawing && !isDisplay && player && snapshot.victoryChat &&
        <GuessForm key={`${snapshot.round}-${snapshot.drawerId}`} send={send} messages={snapshot.messages} username={player.username} victory />}
    </aside>}
    {rounds && snapshot.step === "draw" && !drawing && !isDisplay && <div className="droew-bottom-controls droew-guess-controls" data-draw-control>
      <ReactionPicker key={`reaction-${snapshot.round}-${snapshot.drawerId}`} options={snapshot.reactionOptions ?? []} send={send} />
      {player && <GuessForm key={`${snapshot.round}-${snapshot.drawerId}`} send={send} messages={snapshot.messages} username={player.username} victory={snapshot.victoryChat} />}
    </div>}
    {!rounds && snapshot.step === "guess" && assignment && <div className="droew-bottom-controls" data-draw-control>
      <label>Your guess <textarea maxLength={200} disabled={assignment.draft.done} value={text} onChange={event => {
        setText(event.target.value);
        send({ type: "telephone_text", text: event.target.value });
      }} /></label>{finished}
    </div>}
  </div>;
}

function Results({ snapshot, userId, isHost, send, connected }: { snapshot: DroewgoemSnapshot; userId: string; isHost: boolean; send: Send; connected?: boolean }) {
  const sorted = [...snapshot.players].sort((a, b) => b.score - a.score);
  const ranked = sorted.map(player => ({ player, place: 1 + sorted.filter(other => other.score > player.score).length }));
  const seated = snapshot.players.some(player => player.id === userId && player.active);
  const reveal = snapshot.reveal;
  const entry = reveal?.entries.at(-1);
  const authorId = entry?.playerId ?? reveal?.ownerId;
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
              <Person id={player.id} name={player.username} isYou={player.id === userId} disconnected={!player.connected} />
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
            <Person id={authorId} name={author?.username ?? "Player"} size={68} isYou={authorId === userId} disconnected={author ? !author.connected : false} />
          </div>}
          <div className="droew-reveal-content">
            <p className="droew-reveal-kind">{entry ? entry.kind === "draw" ? "Drawing" : "Guess" : "Original prompt"}</p>
            {entry?.kind === "draw" ? entry.strokes.length || entry.drawing?.hasDrawing
              ? <DrawingCanvas key={`${reveal.chain}-${reveal.entries.length}`} strokes={entry.strokes} drawing={entry.drawing} connected={connected !== false} editable={false} send={send} label="Revealed drawing" />
              : <p className="droew-reveal-empty">No drawing submitted. The fallback is the most recent drawing, or a blank canvas if none exists.</p>
              : <p className={entry && !entry.text ? "droew-reveal-empty" : "droew-reveal-text"}>{entry ? entry.text || "No guess submitted. The fallback is the most recent guess or the original prompt." : reveal.prompt}</p>}
          </div>
          {isHost && <button className="primary" onClick={() => send({ type: "reveal_next" })}>Next</button>}
        </> : <p>All chains revealed.</p>}
      </div>
      {votes}
    </>}
    {snapshot.mode === "telephone" && isHost && <button onClick={() => send({ type: "exit" })}>Return to lobby</button>}
  </section>;
}

export function DroewgoemLobby({ snapshot, userId, isHost, isAdmin, isDisplay, send, connected, drawingError }: GameLobbyProps<DroewgoemSnapshot> & { connected?: boolean; drawingError?: { userId: string } | null }) {
  const playing = snapshot.phase === "playing";
  if (snapshot.phase === "lobby") return <div className="droew-lobby">
    <div className="droew-rosters">
      <Roster {...{ snapshot, userId, isHost, isAdmin, isDisplay, send }} />
      <Spectators {...{ snapshot, userId, isAdmin, send }} />
    </div>
    <FavoredQuestionPrompt question={snapshot.myQuestion} send={send} className="droew-question"
      description="Answer optionally; your answer may be offered during this game." />
    {(isHost || isAdmin) && <HostControlsTab>
      <Settings {...{ snapshot, isHost, isAdmin, isDisplay, send, connected }} />
    </HostControlsTab>}
  </div>;

  if (playing && snapshot.step !== "error") return <GameScreen {...{ snapshot, userId, isAdmin, isDisplay, send, connected, drawingError }} />;

  if (snapshot.phase === "results") {
    return <Results snapshot={snapshot} userId={userId} isHost={isHost} send={send} connected={connected} />;
  }

  return <div className="droew-layout">
    <div className="droew-main">
      <Roster {...{ snapshot, userId, isHost, isAdmin, isDisplay, send }} />
      {playing && snapshot.step === "error" && <section className="card"><p className="error">{snapshot.error}</p>
        {isHost && !isAdmin && <button onClick={() => send({ type: "abort" })}>Return to lobby</button>}</section>}
    </div>
    <Spectators {...{ snapshot, userId, isAdmin, send }} />
  </div>;
}
