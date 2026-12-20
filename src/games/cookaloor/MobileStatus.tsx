import { useState } from "react";
import { clock, HeartImages, RoleTicket } from "./GameStatus";
import type { CookaloorSnapshot } from "./types";

const TEAMS = [1, 2] as const;

function Row({ label, value }: { label: string; value: string | number }) {
  return <div className="cookaloor-mobile-row"><span>{label}</span><strong>{value}</strong></div>;
}

// The small bar that keeps time, score and lives in view on mobile; tapping it shows or hides the details.
export function MobileStatus({ snapshot }: {
  snapshot: Pick<CookaloorSnapshot, "mode" | "elapsed" | "lives" | "scores" | "completed" | "failed" | "expired" | "difficulty" |
    "impastaRemainingSeconds" | "recipes" | "trayMeals" | "players" | "yourRole">;
}) {
  const [open, setOpen] = useState(false);
  const { mode } = snapshot;
  const timer = mode === "impasta" ? snapshot.impastaRemainingSeconds : snapshot.elapsed;
  const heart = (team: 1 | 2) => <span className={`cookaloor-mobile-lives team-${team}`}
    aria-label={`${mode === "versus" ? team === 1 ? "Red " : "Blue " : ""}${Math.max(0, snapshot.lives[team])} lives`}>
    <svg viewBox="0 0 24 22" width="17" height="16" fill="currentColor" aria-hidden="true"><path d="M12 21C4 15 1 11 1 6.8A5.8 5.8 0 0 1 12 4a5.8 5.8 0 0 1 11 2.8C23 11 20 15 12 21Z" /></svg>
    <span>{Math.max(0, snapshot.lives[team])}</span>
  </span>;
  const banned = snapshot.players.filter(player => player.banned);
  return (
    <div className={`cookaloor-mobile-status${open ? " open" : ""}`}>
      <button type="button" className="cookaloor-mobile-summary" aria-expanded={open}
        title={open ? "Hide details" : "Show details"} onClick={() => setOpen(value => !value)}>
        <time dateTime={`PT${timer}S`}>{clock(timer)}</time>
        {mode === "impasta" && <span>left</span>}
        {mode === "cooperative" && <><i /><span aria-label={`Score ${snapshot.scores[1]}`}>{snapshot.scores[1].toLocaleString("en-US")}</span></>}
        {mode !== "impasta" && <><i />{heart(1)}{mode === "versus" && heart(2)}</>}
        <svg className="ck-chevron" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
      </button>
      {open && <div className="cookaloor-mobile-details">
        {mode === "impasta" ? <>
          <RoleTicket role={snapshot.yourRole} />
          <Row label="Orders served" value={`${snapshot.trayMeals.filter(meal => meal.completed).length} of ${snapshot.recipes.length}`} />
          <Row label="Banned chefs" value={banned.length ? banned.map(player => player.username).join(", ") : "None"} />
        </> : <>
          {(mode === "versus" ? TEAMS : [1] as const).map(team => <div className="cookaloor-mobile-team" key={team}>
            <div className="cookaloor-mobile-row">
              {mode === "versus"
                ? <strong className={`cookaloor-team-name team-${team}`}>{team === 1 ? "Red" : "Blue"}</strong>
                : <span>Lives</span>}
              <span className="cookaloor-lives"><HeartImages remaining={snapshot.lives[team]} /></span>
            </div>
            <Row label="Dishes served" value={snapshot.completed[team]} />
            {mode === "cooperative" && <>
              <Row label="Wrong dishes" value={snapshot.failed[1]} />
              <Row label="Expired orders" value={snapshot.expired?.[1] ?? 0} />
            </>}
          </div>)}
          <Row label="Recipe level" value={`${snapshot.difficulty} of 6`} />
        </>}
      </div>}
    </div>
  );
}
