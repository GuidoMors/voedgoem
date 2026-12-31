import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Person } from "../../avatar/Avatar";
import type { Send } from "../types";
import { capitals, FEEDBACK_NAMES, formatTime, guessCount, MiniTiles, shownTeams, TEAM_NAMES, TeamScore } from "./shared";
import type { WordleFeedback, WordleLanguage, WordlePuzzleSnapshot, WordlePvpSnapshot, WordleTeamId } from "./types";

const KEY_ROWS: Record<WordleLanguage, string[]> = {
  en: ["qwertyuiop", "asdfghjkl", "zxcvbnm"],
  de: ["qwertzuiopü", "asdfghjklöä", "yxcvbnmß"]
};
const OTHER_CHARACTERS: Record<WordleLanguage, RegExp> = { en: /[^a-z]/g, de: /[^a-zäöüß]/g };
const keyPriority: Record<WordleFeedback, number> = { absent: 1, present: 2, correct: 3 };

function useGameNow(snapshot: WordlePvpSnapshot) {
  const offset = useMemo(() => snapshot.now - Date.now(), [snapshot.now]);
  const [now, setNow] = useState(snapshot.now);
  useEffect(() => {
    setNow(Date.now() + offset);
    const timer = window.setInterval(() => setNow(Date.now() + offset), 200);
    return () => window.clearInterval(timer);
  }, [offset]);
  return now;
}

/** The 60 seconds a team has left after the other team finished. */
function LastMinute({ snapshot, team }: { snapshot: WordlePvpSnapshot; team: WordleTeamId }) {
  const now = useGameNow(snapshot);
  return <strong className="wp-clock" role="timer" aria-label={`Time left for ${TEAM_NAMES[team]}`}>
    {formatTime(snapshot.teams[team].remainingMs - Math.max(0, now - snapshot.now))}
  </strong>;
}

/** What a waiting player sees: the seconds until the server moves them to the next Wordle. */
function WaitStatus({ snapshot }: { snapshot: WordlePvpSnapshot }) {
  const now = useGameNow(snapshot);
  const waitingMs = snapshot.current?.waitingMs ?? null;
  if (waitingMs === null) return <h2 className="wp-waiting-status" role="status">Waiting for this Wordle<WaitDots /></h2>;
  const seconds = Math.max(0, Math.ceil((waitingMs - Math.max(0, now - snapshot.now)) / 1000));
  // The seconds are hidden from screen readers, which would otherwise read out every one of them.
  return <h2 className="wp-waiting-status" role="status">
    Waiting<WaitDots /> <span aria-hidden="true">next Wordle in <span className="wp-wait-seconds">{seconds}</span></span>
  </h2>;
}

/** One team's side of one Wordle: its last guesses and who is on or waiting for the spot. */
function LaneHalf({ puzzle, team }: { puzzle: WordlePuzzleSnapshot; team: WordleTeamId }) {
  const people = (puzzle.player || puzzle.waitingPlayers.length > 0) && <div className="wp-lane-people">
    {puzzle.player && <span className="wp-lane-player" title={puzzle.player.username}>
      <Person id={puzzle.player.id} name={puzzle.player.username} size={23} disconnected={!puzzle.player.connected} />
    </span>}
    {puzzle.waitingPlayers.map(player => <span className="wp-puzzle-waiting" key={player.id} title={`${player.username} is waiting`}>
      <Person id={player.id} name={`${player.username} is waiting`} size={15} disconnected={!player.connected} />
    </span>)}
  </div>;
  const tiles = <MiniTiles history={puzzle.history} />;
  const guesses = puzzle.history.filter(guess => guess.playerId).length;
  return <div
    className={`wp-half wp-half-${team} ${puzzle.solved ? "wp-half-solved" : ""}`}
    role="group"
    aria-label={`${TEAM_NAMES[team]}: ${puzzle.solved ? "solved, " : ""}${guessCount(guesses)}`}
  >
    {team === "red" ? <>{people}{tiles}</> : <>{tiles}{people}</>}
  </div>;
}

function Lanes({ snapshot }: { snapshot: WordlePvpSnapshot }) {
  const teams = shownTeams(snapshot);
  const own = snapshot.viewer?.team;
  return <ol className="wp-lanes" aria-label="All ten Wordles">
    {snapshot.teams[teams[0]].puzzles.map((puzzle, index) => {
      const here = snapshot.current?.puzzleId === puzzle.id && !snapshot.matchOver;
      return <li className={`wp-lane ${here ? `wp-lane-here wp-lane-here-${own}` : ""} ${here && snapshot.current?.waiting ? "wp-lane-wait" : ""}`} key={puzzle.id}>
        {teams.includes("red") && <LaneHalf puzzle={snapshot.teams.red.puzzles[index]} team="red" />}
        <div className="wp-lane-number" aria-current={here ? "true" : undefined}>{puzzle.id + 1}</div>
        {teams.includes("blue") && <LaneHalf puzzle={snapshot.teams.blue.puzzles[index]} team="blue" />}
      </li>;
    })}
  </ol>;
}

function WaitDots() {
  return <span className="wp-wait-dots" aria-hidden="true"><i>.</i><i>.</i><i>.</i></span>;
}

function GuessBoard({ snapshot, send }: { snapshot: WordlePvpSnapshot; send: Send }) {
  const [guess, setGuess] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const current = snapshot.current;
  const language = snapshot.language ?? "en";
  const clean = (value: string) => value.toLowerCase().normalize("NFC").replace(OTHER_CHARACTERS[language], "").slice(0, 5);
  const team = snapshot.viewer ? snapshot.teams[snapshot.viewer.team] : null;
  const feedback = current?.feedback;
  const waiting = current?.waiting ?? false;
  const canGuess = snapshot.options.guess && !!current && !feedback && !waiting;
  // Layout effects, so that a fast player cannot type before the new board is ready for it.
  useLayoutEffect(() => { setGuess(""); }, [current?.puzzleId, feedback?.guess]);
  useLayoutEffect(() => {
    if (canGuess) inputRef.current?.focus({ preventScroll: true });
  }, [canGuess, current?.puzzleId]);
  // With many guesses the board scrolls: a new guess, another Wordle or typing brings the last row back in view.
  useLayoutEffect(() => {
    if (boardRef.current) boardRef.current.scrollTop = boardRef.current.scrollHeight;
  }, [current?.puzzleId, current?.history.length, canGuess, waiting, guess]);
  // The same when the board changes size, for example when a phone is turned.
  useEffect(() => {
    const board = boardRef.current;
    if (!board) return;
    const observer = new ResizeObserver(() => { board.scrollTop = board.scrollHeight; });
    observer.observe(board);
    return () => observer.disconnect();
  }, [current?.puzzleId, canGuess, waiting]);
  // The input is invisible, so a player cannot see that it lost focus: typing anywhere goes to the guess.
  useLayoutEffect(() => {
    if (!canGuess) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || !/^([a-zäöüß]|Backspace)$/i.test(event.key)) return;
      const target = event.target as HTMLElement;
      if (target.closest("input, textarea, select, [contenteditable], .modal")) return;
      inputRef.current?.focus({ preventScroll: true });
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [canGuess]);

  if (snapshot.matchOver && !feedback) return <section className="wp-message" role="status"><h2>Wordling is over</h2><p>Final scores appear shortly.</p></section>;
  if (!snapshot.viewer || !team) return null;
  if (team.locked && !feedback) return <section className="wp-message"><h2>Your team is done</h2>{!snapshot.singleTeam && <p>The other team can still finish.</p>}</section>;
  if (!current) return <section className="wp-message"><h2>Waiting for a free Wordle<WaitDots /></h2></section>;

  const keyboard = new Map<string, WordleFeedback>();
  for (const item of current.history) {
    item.guess.split("").forEach((letter, index) => {
      const state = item.result[index];
      if (!state) return;
      const previous = keyboard.get(letter);
      if (previous && keyPriority[state] <= keyPriority[previous]) return;
      keyboard.set(letter, state);
    });
  }
  const addLetter = (letter: string) => {
    if (!canGuess || guess.length >= 5) return;
    setGuess(value => `${value}${letter}`);
    inputRef.current?.focus({ preventScroll: true });
  };
  const sendGuess = () => {
    if (canGuess && guess.length === 5) send({ type: "guess", word: guess });
  };
  const submitGuess = (event: FormEvent) => {
    event.preventDefault();
    sendGuess();
  };
  const rows = current.history.length + (canGuess ? 1 : 0);

  return <section className="wp-play" aria-label={`Wordle ${current.puzzleId + 1}`}>
    <p className="wp-sr" role="status">
      {feedback ? feedback.solved ? "Word solved!" : "Moving to the next Wordle spot..." : ""}
    </p>
    <div className="wp-current">
      {snapshot.matchOver && <h2 className="wp-waiting-status" role="status">Wordling is over</h2>}
      {waiting && <WaitStatus snapshot={snapshot} />}
      <div className={`wp-board ${rows > 5 ? "wp-board-many" : ""}`} ref={boardRef} aria-label="Wordle guesses">
        {current.history.map((item, row) => <div className="wp-board-row" key={`${row}-${item.guess}`} title={item.username ? `Guessed by ${item.username}` : undefined}>
          {item.guess.split("").map((letter, index) => <span className={`wp-tile wp-tile-${item.result[index]}`} key={index} role="img" aria-label={`${letter}, ${FEEDBACK_NAMES[item.result[index]]}`}>
            {capitals(letter)}
          </span>)}
        </div>)}
        {canGuess && <form className="wp-board-row wp-entry" onSubmit={submitGuess} onClick={() => inputRef.current?.focus({ preventScroll: true })}>
          {Array.from({ length: 5 }, (_, index) => <span className={`wp-tile ${guess[index] ? "wp-tile-filled" : ""}`} key={index} aria-hidden="true">{capitals(guess[index] ?? "")}</span>)}
          <input ref={inputRef} inputMode="none" aria-label="Enter a five-letter guess" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={5} value={guess}
            onChange={event => {
              // While an accent key waits for its letter, the browser needs the half-typed text back unchanged.
              setGuess((event.nativeEvent as InputEvent).isComposing ? event.target.value : clean(event.target.value));
            }}
            onCompositionEnd={event => setGuess(clean(event.currentTarget.value))} />
        </form>}
      </div>
    </div>
    <div className={`wp-keyboard ${waiting ? "wp-keyboard-off" : ""}`} role="group" aria-label="On-screen keyboard">
      {KEY_ROWS[language].map((row, index) => <div className="wp-key-row" key={row}>
        {index === 2 && <button className={`wp-key wp-key-wide ${canGuess && guess.length === 5 ? "wp-key-ready" : ""}`} type="button" aria-disabled={!canGuess || guess.length !== 5} onClick={sendGuess}>Enter</button>}
        {[...row].map(letter => {
          const state = keyboard.get(letter);
          return <button className={`wp-key ${state ? `wp-key-${state}` : ""}`} key={letter} type="button" aria-disabled={!canGuess} aria-label={state ? `${capitals(letter)}, ${FEEDBACK_NAMES[state]}` : capitals(letter)} onClick={() => addLetter(letter)}>{capitals(letter)}</button>;
        })}
        {index === 2 && <button className="wp-key wp-key-wide" type="button" aria-disabled={!canGuess} onClick={() => { setGuess(value => value.slice(0, -1)); inputRef.current?.focus({ preventScroll: true }); }} aria-label="Delete letter">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5h12v14H9l-6-7zM13 9l5 6m0-6-5 6" /></svg>
        </button>}
      </div>)}
    </div>
  </section>;
}

export function Match({ snapshot, send }: { snapshot: WordlePvpSnapshot; send: Send }) {
  const teams = shownTeams(snapshot);
  const score = (team: WordleTeamId) => teams.includes(team) && <TeamScore snapshot={snapshot} team={team}>
    {snapshot.teams[team].graceActive && <LastMinute snapshot={snapshot} team={team} />}
  </TeamScore>;
  return <>
    <h1 className="wp-sr">{snapshot.name}</h1>
    <div className={`wp-match ${snapshot.singleTeam ? "wp-solo" : ""}`}>
      {score("red")}
      <Lanes snapshot={snapshot} />
      {score("blue")}
    </div>
    <GuessBoard snapshot={snapshot} send={send} />
  </>;
}
