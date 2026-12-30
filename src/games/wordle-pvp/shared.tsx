import type { CSSProperties, ReactNode } from "react";
import type { WordleFeedback, WordleGuess, WordleLanguage, WordlePvpSnapshot, WordleTeamId } from "./types";

export const TEAM_IDS: WordleTeamId[] = ["red", "blue"];
export const TEAM_NAMES: Record<WordleTeamId, string> = { red: "Red", blue: "Blue" };
export const FEEDBACK_NAMES: Record<WordleFeedback, string> = { correct: "right spot", present: "wrong spot", absent: "not in the word" };

export const LANGUAGE_NAMES: Record<WordleLanguage, string> = { en: "English", de: "German" };

/** Capitals of a word. A plain toUpperCase() turns ß into two letters. */
export function capitals(word: string) {
  return word.replace(/ß/g, "ẞ").toUpperCase();
}

export function guessCount(count: number) {
  return `${count} ${count === 1 ? "guess" : "guesses"}`;
}

export function formatTime(milliseconds: number) {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export function formatDuration(milliseconds: number) {
  const total = Math.max(0, Math.round(milliseconds / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor(total / 60) % 60;
  const seconds = String(total % 60).padStart(2, "0");
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, "0")}:${seconds}` : `${minutes}:${seconds}`;
}

/** The teams shown in this game: only the playing team in a one-team game. */
export function shownTeams(snapshot: WordlePvpSnapshot) {
  return snapshot.singleTeam && snapshot.singleTeamId ? [snapshot.singleTeamId] : TEAM_IDS;
}

/** The colours of all a puzzle's guesses, without letters. The styles use the counts to fit them in a fixed space. */
export function MiniTiles({ history }: { history: WordleGuess[] }) {
  // On phones the guesses fill columns of at least three, and never more than four columns.
  const style = { "--wp-count": Math.max(1, history.length), "--wp-stack": Math.max(3, Math.ceil(history.length / 4)) } as CSSProperties;
  return <div className="wp-mini" style={style} aria-hidden="true">
    {history.map((guess, row) => <div className="wp-mini-row" key={row}>
      {guess.result.map((result, index) => <i className={`wp-tile-${result}`} key={index} />)}
    </div>)}
  </div>;
}

/** A team's score, shown beside the ten Wordles. `children` is the last-minute clock. */
export function TeamScore({ snapshot, team, children }: { snapshot: WordlePvpSnapshot; team: WordleTeamId; children?: ReactNode }) {
  const info = snapshot.teams[team];
  return <div className={`wp-score wp-score-${team}`} role="group" aria-label={`${TEAM_NAMES[team]} score`}>
    <strong className="wp-big">{info.solved}<span className="wp-sr"> of {info.total} solved</span></strong>
    <div className="wp-score-text">
      <span className="wp-team-name">{TEAM_NAMES[team]}</span>
      <span className="wp-score-guesses">{guessCount(info.guesses)}</span>
    </div>
    {children}
  </div>;
}
