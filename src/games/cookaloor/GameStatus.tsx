import type { CookaloorSnapshot } from "./types";

function Lives({ label, remaining }: { label: string; remaining: number }) {
  return (
    <div className="cookaloor-status-row">
      <span>{label}</span>
      <div className="cookaloor-lives" role="img" aria-label={`${label}: ${remaining} of 3 lives remaining`}>
        {[0, 1, 2].map(index => (
          <img key={index} src={`/cookaloor/effects/${index < remaining ? "lives" : "unlives"}.png`} alt="" />
        ))}
      </div>
    </div>
  );
}

export function GameStatus({ snapshot }: {
  snapshot: Pick<CookaloorSnapshot, "mode" | "elapsed" | "lives" | "scores">;
}) {
  return (
    <section className="cookaloor-status" aria-label="Kitchen status">
      <div className="cookaloor-status-row">
        <span>Time</span>
        <time dateTime={`PT${snapshot.elapsed}S`}>{Math.floor(snapshot.elapsed / 60)}:{String(snapshot.elapsed % 60).padStart(2, "0")}</time>
      </div>
      {snapshot.mode === "cooperative" ? (
        <>
          <div className="cookaloor-status-row"><span>Score</span><strong>{snapshot.scores[1]}</strong></div>
          <Lives label="Lives" remaining={snapshot.lives[1]} />
        </>
      ) : (
        <>
          <Lives label="Red" remaining={snapshot.lives[1]} />
          <Lives label="Blue" remaining={snapshot.lives[2]} />
        </>
      )}
    </section>
  );
}
