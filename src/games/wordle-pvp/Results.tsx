import { Person } from "../../avatar/Avatar";
import type { Send } from "../types";
import { capitals, formatDuration, guessCount, MiniTiles, shownTeams, TEAM_NAMES, TeamScore } from "./shared";
import type { WordlePuzzleSnapshot, WordlePvpSnapshot, WordleTeamId } from "./types";

function ResultHalf({ puzzle, team }: { puzzle: WordlePuzzleSnapshot; team: WordleTeamId }) {
  const solver = puzzle.solver && <span className="wp-result-solver" title={`${puzzle.solver.username} solved it`}>
    <Person id={puzzle.solver.id} name={puzzle.solver.username} size={23} />
  </span>;
  const tiles = <MiniTiles history={puzzle.history} />;
  return <div
    className={`wp-half wp-half-${team} ${puzzle.solved ? "wp-half-solved" : ""}`}
    role="group"
    aria-label={`${TEAM_NAMES[team]}: ${puzzle.solved ? "solved" : "not solved"}`}
  >
    {team === "red" ? <>{solver}{tiles}</> : <>{tiles}{solver}</>}
  </div>;
}

function PlayerStats({ snapshot, team }: { snapshot: WordlePvpSnapshot; team: WordleTeamId }) {
  return <table className={`wp-stats wp-stats-${team}`}>
    <thead><tr>
      <th scope="col">{TEAM_NAMES[team]}</th>
      <th scope="col">Guesses</th>
      <th scope="col">Solved</th>
      <th scope="col"><i className="wp-swatch wp-tile-present" aria-hidden="true" />New<br />yellow</th>
      <th scope="col"><i className="wp-swatch wp-tile-correct" aria-hidden="true" />New<br />green</th>
    </tr></thead>
    <tbody>{snapshot.teams[team].players.map(player => <tr key={player.id}>
      <th scope="row"><Person id={player.id} name={player.username} size={23} /></th>
      <td>{player.stats.guesses}</td>
      <td>{player.stats.solved}</td>
      <td>{player.stats.yellow}</td>
      <td>{player.stats.green}</td>
    </tr>)}</tbody>
  </table>;
}

function Headline({ snapshot }: { snapshot: WordlePvpSnapshot }) {
  if (snapshot.singleTeam && snapshot.singleTeamId) {
    const played = snapshot.teams[snapshot.singleTeamId];
    return <>
      <h1>{played.solved} of {played.total} solved</h1>
      <p>{snapshot.durationMs !== null && `${formatDuration(snapshot.durationMs)} · `}{guessCount(played.guesses)}</p>
    </>;
  }
  const winner = snapshot.winner;
  if (!winner || winner === "draw") return <h1>It’s a tie</h1>;
  // Equal scores are decided on guesses, which the two big numbers alone would not explain.
  const onGuesses = snapshot.teams.red.solved === snapshot.teams.blue.solved;
  return <>
    <h1 className={`wp-winner-${winner}`}>{TEAM_NAMES[winner]} wins</h1>
    {onGuesses && <p>{TEAM_NAMES[winner]} used fewer guesses</p>}
  </>;
}

export function Results({ snapshot, isHost, send }: { snapshot: WordlePvpSnapshot; isHost: boolean; send: Send }) {
  const teams = shownTeams(snapshot);
  return <>
    <header className="wp-headline" aria-live="polite"><Headline snapshot={snapshot} /></header>
    <div className={`wp-match wp-match-results ${snapshot.singleTeam ? "wp-solo" : ""}`}>
      {!snapshot.singleTeam && <TeamScore snapshot={snapshot} team="red" />}
      <ol className="wp-lanes" aria-label="The ten answers and who solved them">
        {snapshot.teams[teams[0]].puzzles.map((puzzle, index) => <li className="wp-lane" key={puzzle.id}>
          {teams.includes("red") && <ResultHalf puzzle={snapshot.teams.red.puzzles[index]} team="red" />}
          <div className="wp-answer"><span>{puzzle.id + 1}</span><strong>{puzzle.answer && capitals(puzzle.answer)}</strong></div>
          {teams.includes("blue") && <ResultHalf puzzle={snapshot.teams.blue.puzzles[index]} team="blue" />}
        </li>)}
      </ol>
      {!snapshot.singleTeam && <TeamScore snapshot={snapshot} team="blue" />}
    </div>
    <div className={`wp-tables ${snapshot.singleTeam ? "wp-tables-solo" : ""}`}>
      {teams.map(team => <PlayerStats key={team} snapshot={snapshot} team={team} />)}
    </div>
    <div className="wp-go">
      {isHost
        ? <button type="button" className="wp-primary wp-start" onClick={() => send({ type: "close_results" })}>Return to lobby</button>
        : <p role="status">Waiting for the host</p>}
    </div>
  </>;
}
