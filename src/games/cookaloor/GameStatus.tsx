import { useContext, useEffect, useState } from "react";
import { Avatar, AvatarsContext } from "../../avatar/Avatar";
import { defaultAvatar } from "../../avatar/model";
import { Balloon } from "./Balloon";
import type { CookaloorPlayer, CookaloorSnapshot, ImpastaRole } from "./types";

export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

export function HeartImages({ remaining }: { remaining: number }) {
  return [0, 1, 2].map(index => (
    <img key={index} src={`/cookaloor/effects/${index < remaining ? "lives" : "unlives"}.png`} alt="" />
  ));
}

function Lives({ label, remaining }: { label: string; remaining: number }) {
  return <div className="cookaloor-lives" role="img" aria-label={`${label}: ${remaining} of 3 lives remaining`}>
    <HeartImages remaining={remaining} />
  </div>;
}

function Team({ team, remaining, players }: { team: 1 | 2; remaining: number; players: CookaloorPlayer[] }) {
  const avatars = useContext(AvatarsContext);
  const name = team === 1 ? "Red" : "Blue";
  return (
    <div className={`cookaloor-team-status ${team === 1 ? "ck-tone-red" : "ck-tone-blue"}`}>
      <Balloon text={name} className="ck-size-team" />
      <div className="cookaloor-team-avatars">
        {players.map(player => <span key={player.id} title={player.username} role="img" aria-label={player.username}>
          <Avatar avatar={avatars[player.id] ?? defaultAvatar(player.id)} size={26} />
        </span>)}
      </div>
      <Lives label={name} remaining={remaining} />
    </div>
  );
}

// Your secret role, closed until you tap it.
export function RoleTicket({ role }: { role: ImpastaRole | null }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => setVisible(false), [role]);
  if (!role) return null;
  return (
    <button type="button" className={`cookaloor-role${visible ? ` cookaloor-role-${role}` : ""}`} aria-pressed={visible}
      onClick={() => setVisible(current => !current)}>
      <span>{visible ? role === "imposter" ? "Impasta" : "Good Chef" : "Show my role"}</span>
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
        <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z" />
        <circle cx="12" cy="12" r="3" />
        {!visible && <path d="M3 3l18 18" />}
      </svg>
    </button>
  );
}

export function GameStatus({ snapshot }: {
  snapshot: Pick<CookaloorSnapshot, "mode" | "elapsed" | "lives" | "scores" |
    "impastaRemainingSeconds" | "yourRole" | "players">;
}) {
  const { mode, lives, players } = snapshot;
  const seconds = mode === "impasta" ? snapshot.impastaRemainingSeconds : snapshot.elapsed;
  const time = <time dateTime={`PT${seconds}S`}>
    <Balloon text={clock(seconds)} className={mode === "impasta" ? "ck-tone-yellow ck-size-score" : "ck-size-time"} />
  </time>;
  return (
    <section className="cookaloor-status" aria-label="Kitchen status">
      {mode === "cooperative" && <>
        <div role="img" aria-label={`Score ${snapshot.scores[1]}`}><Balloon text={snapshot.scores[1].toLocaleString("en-US")} className="ck-tone-yellow ck-size-score" /></div>
        <div className="cookaloor-status-row">{time}<Lives label="Lives" remaining={lives[1]} /></div>
      </>}
      {mode === "versus" && <>
        {time}
        <div className="cookaloor-teams">
          <Team team={1} remaining={lives[1]} players={players.filter(player => player.team === 1)} />
          <Team team={2} remaining={lives[2]} players={players.filter(player => player.team === 2)} />
        </div>
      </>}
      {mode === "impasta" && <><span>Time left</span>{time}<RoleTicket role={snapshot.yourRole} /></>}
    </section>
  );
}
