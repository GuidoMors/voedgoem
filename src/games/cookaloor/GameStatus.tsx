import { useContext } from "react";
import { Avatar, AvatarsContext } from "../../avatar/Avatar";
import { defaultAvatar } from "../../avatar/model";
import type { CookaloorPlayer, CookaloorSnapshot } from "./types";

function Lives({ label, remaining, team, players = [] }: {
  label: string;
  remaining: number;
  team?: 1 | 2;
  players?: CookaloorPlayer[];
}) {
  const avatars = useContext(AvatarsContext);
  return (
    <div className={`cookaloor-status-row${team ? " cookaloor-team-status" : ""}`}>
      {team ? <div className="cookaloor-team-identity">
        <span className={`cookaloor-team-name team-${team}`}>{label}</span>
        <div className="cookaloor-team-avatars">
          {players.map(player => <span key={player.id} title={player.username} role="img" aria-label={player.username}>
            <Avatar avatar={avatars[player.id] ?? defaultAvatar(player.id)} size={22} />
          </span>)}
        </div>
      </div> : <span>{label}</span>}
      <div className="cookaloor-lives" role="img" aria-label={`${label}: ${remaining} of 3 lives remaining`}>
        {[0, 1, 2].map(index => (
          <img key={index} src={`/cookaloor/effects/${index < remaining ? "lives" : "unlives"}.png`} alt="" />
        ))}
      </div>
    </div>
  );
}

export function GameStatus({ snapshot }: {
  snapshot: Pick<CookaloorSnapshot, "mode" | "elapsed" | "lives" | "scores" |
    "impastaRemainingSeconds" | "yourRole" | "bellRemainingSeconds" | "bellRungBy" |
    "players">;
}) {
  const timer = snapshot.mode === "impasta"
    ? snapshot.impastaRemainingSeconds
    : snapshot.elapsed;
  return (
    <section className="cookaloor-status" aria-label="Kitchen status">
      {snapshot.mode === "impasta" && <div className={`cookaloor-role cookaloor-role-${snapshot.yourRole ?? "unknown"}`}>
        <span>{snapshot.yourRole === "imposter" ? "Imposter chef" : snapshot.yourRole === "regular" ? "Good Chef" : "Waiting for role"}</span>
      </div>}
      <div className="cookaloor-status-row">
        <span>{snapshot.mode === "impasta" ? "Time left" : "Time"}</span>
        <time dateTime={`PT${timer}S`}>{Math.floor(timer / 60)}:{String(timer % 60).padStart(2, "0")}</time>
      </div>
      {snapshot.mode === "impasta" ? (
        snapshot.bellRemainingSeconds > 0 && <p className="cookaloor-bell-warning">
          Bell rang by {snapshot.bellRungBy ?? "a chef"} · {snapshot.bellRemainingSeconds}s to check
        </p>
      ) : snapshot.mode === "cooperative" ? (
        <>
          <div className="cookaloor-status-row"><span>Score</span><strong>{snapshot.scores[1]}</strong></div>
          <Lives label="Lives" remaining={snapshot.lives[1]} />
        </>
      ) : (
        <>
          <Lives label="Red" remaining={snapshot.lives[1]} team={1} players={snapshot.players.filter(player => player.team === 1)} />
          <Lives label="Blue" remaining={snapshot.lives[2]} team={2} players={snapshot.players.filter(player => player.team === 2)} />
        </>
      )}
    </section>
  );
}
