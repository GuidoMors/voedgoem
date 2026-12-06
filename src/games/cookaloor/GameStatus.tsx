import { useContext, useEffect, useState } from "react";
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
    "impastaRemainingSeconds" | "yourRole" | "players">;
}) {
  const [roleVisible, setRoleVisible] = useState(false);
  useEffect(() => setRoleVisible(false), [snapshot.mode, snapshot.yourRole]);
  const timer = snapshot.mode === "impasta"
    ? snapshot.impastaRemainingSeconds
    : snapshot.elapsed;
  const roleLabel = snapshot.yourRole === "imposter" ? "Imposter chef" : snapshot.yourRole === "regular" ? "Good Chef" : "Waiting for role";
  return (
    <section className="cookaloor-status" aria-label="Kitchen status">
      {snapshot.mode === "impasta" && <>
        <div className={`cookaloor-role cookaloor-role-mobile cookaloor-role-${snapshot.yourRole ?? "unknown"}`}>
          <span>{roleLabel}</span>
        </div>
        <div className={`cookaloor-role cookaloor-role-desktop${roleVisible ? ` cookaloor-role-${snapshot.yourRole}` : ""}`}>
          <span>{roleVisible || !snapshot.yourRole ? roleLabel : "Role hidden"}</span>
          {snapshot.yourRole && <button type="button" className="cookaloor-role-toggle"
            aria-label={roleVisible ? "Hide role" : "Show role"}
            aria-pressed={roleVisible} onClick={() => setRoleVisible(visible => !visible)}>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z" />
              <circle cx="12" cy="12" r="3" />
              {!roleVisible && <path d="M3 3l18 18" />}
            </svg>
          </button>}
        </div>
      </>}
      <div className="cookaloor-status-row">
        <span>{snapshot.mode === "impasta" ? "Time left" : "Time"}</span>
        <time dateTime={`PT${timer}S`}>{Math.floor(timer / 60)}:{String(timer % 60).padStart(2, "0")}</time>
      </div>
      {snapshot.mode === "cooperative" ? (
        <>
          <div className="cookaloor-status-row"><span>Score</span><strong>{snapshot.scores[1]}</strong></div>
          <Lives label="Lives" remaining={snapshot.lives[1]} />
        </>
      ) : snapshot.mode === "versus" ? (
        <>
          <Lives label="Red" remaining={snapshot.lives[1]} team={1} players={snapshot.players.filter(player => player.team === 1)} />
          <Lives label="Blue" remaining={snapshot.lives[2]} team={2} players={snapshot.players.filter(player => player.team === 2)} />
        </>
      ) : null}
    </section>
  );
}
