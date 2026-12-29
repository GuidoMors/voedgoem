import { Person } from "../../avatar/Avatar";
import type { GameLobbyProps } from "../types";
import { Balloon } from "./Balloon";
import { clock } from "./GameStatus";
import { useHighScore } from "./HighScore";
import { RecipeStack } from "./RecipeStack";
import type { CookaloorPlayer, CookaloorSnapshot } from "./types";

const TEAMS = [1, 2] as const;

function title(snapshot: CookaloorSnapshot) {
  if (snapshot.mode === "impasta") return snapshot.impastaWinner === "regular" ? "Good Chefs win!" : "The Impasta wins!";
  if (snapshot.mode === "cooperative") return snapshot.lives[1] > 0 ? "Cooperative success" : "Kitchen closed";
  return snapshot.winner === 1 ? "Red wins!" : snapshot.winner === 2 ? "Blue wins!" : "It's a draw!";
}

function Numbers({ snapshot, team }: { snapshot: CookaloorSnapshot; team: 1 | 2 }) {
  const numbers: [number, string, string][] = [
    [snapshot.completed[team], "dish served", "dishes served"],
    [snapshot.failed[team], "wrong dish", "wrong dishes"],
    [snapshot.expired?.[team] ?? 0, "expired order", "expired orders"]
  ];
  return <div className="ck-numbers">{numbers.map(([value, one, many]) =>
    <div key={many}><strong>{value}</strong> <span>{value === 1 ? one : many}</span></div>)}</div>;
}

function Chefs({ players, userId }: { players: CookaloorPlayer[]; userId: string }) {
  return <div className={`ck-people${players.length > 5 ? " many" : ""}`}>
    {players.map(player => <Person key={player.id} id={player.id} name={player.username} size={26} isYou={player.id === userId} disconnected={!player.connected} />)}
  </div>;
}

export function Results({ snapshot, userId, isHost, send }: GameLobbyProps<CookaloorSnapshot>) {
  const { mode } = snapshot;
  const { state: record } = useHighScore(snapshot.kitchenId, mode === "cooperative" && !snapshot.newHighScore);
  const remaining = snapshot.impastaResultRemainingSeconds;
  const back = isHost
    ? <button type="button" className="ck-main-button" onClick={() => send({ type: "exit" })}>Back to lobby</button>
    : <p className="ck-wait">Waiting for {snapshot.host.name} to return to the lobby</p>;
  return (
    <div className={`ck-ui ck-results mode-${mode}`}>
      <h1><Balloon text={title(snapshot)} /></h1>
      {mode === "cooperative" && <div className="ck-hanging">
        <div className="ck-slot"><div className="ck-ticket-edge"><section className="ck-result-ticket" aria-label="Result">
          <div role="status"><Balloon text={snapshot.newHighScore ? "New high score!" : "Score"} className="ck-tone-orange ck-size-label" /></div>
          <Balloon text={snapshot.scores[1].toLocaleString("en-US")} className="ck-tone-yellow ck-size-number" />
          {!snapshot.newHighScore && record?.score && <p>High score: {record.score.score.toLocaleString("en-US")}</p>}
          <p>{snapshot.kitchenName}</p>
          <Numbers snapshot={snapshot} team={1} />
          <Chefs players={snapshot.players} userId={userId} />
          {back}
        </section></div></div>
      </div>}
      {mode === "versus" && <>
        <div className="ck-hanging">
          {TEAMS.map(team => <div key={team} className={`ck-slot${snapshot.winner === team ? " winner" : ""}`}><div className="ck-ticket-edge">
            <section className={`ck-result-ticket ${team === 1 ? "ck-tone-red" : "ck-tone-blue"}`} aria-label={team === 1 ? "Red" : "Blue"}>
              <Balloon text={team === 1 ? "Red" : "Blue"} className="ck-size-label" />
              {snapshot.winner === team && <span className="ck-tag">Winner</span>}
              <Numbers snapshot={snapshot} team={team} />
              <Chefs players={snapshot.players.filter(player => player.team === team)} userId={userId} />
            </section></div></div>)}
        </div>
        <div className="ck-results-foot">{back}</div>
      </>}
      {mode === "impasta" && <>
        <section className="ck-tickets" role="list" aria-label="Chefs" data-crowded={snapshot.players.length > 10 || undefined}>
          {snapshot.players.map(player => <div className="ck-slot" role="listitem" key={player.id}>
            <div className="ck-ticket-edge"><div className={`ck-ticket role-${player.isImposter ? "imposter" : "regular"}`}>
              <span className="ck-ticket-number">{player.isImposter ? "Impasta" : "Good Chef"}</span>
              <Person id={player.id} name={player.username} size={50} isYou={player.id === userId} disconnected={!player.connected} />
              {player.banned && <span className="ck-banned-by">Banned by {player.bannedBy ?? "unknown chef"}</span>}
            </div></div>
          </div>)}
        </section>
        <section className="ck-slip ck-impasta-slip" aria-label="Round">
          <p>{snapshot.impastaWinner === "regular" ? "Every order matched the serving tray." : "The Good Chefs did not complete and serve every order in time."}</p>
          <p>Time left: {remaining == null ? "Unavailable" : <time dateTime={`PT${remaining}S`}>{clock(remaining)}</time>}</p>
          <div className="ck-result-orders">
            {snapshot.recipes.map(recipe => <div key={recipe.id}>
              <RecipeStack ingredients={recipe.ingredients} size={42} />
              <em className="cookaloor-recipe-name">{recipe.name}</em>
            </div>)}
          </div>
          {back}
        </section>
      </>}
    </div>
  );
}
