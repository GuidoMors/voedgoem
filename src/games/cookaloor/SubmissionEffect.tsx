import { useState } from "react";
import type { CookaloorSubmission } from "./types";

export function SubmissionEffect({ submission, cell }: { submission: CookaloorSubmission; cell: number }) {
  // Later snapshots must not restart or shorten the animation's original lifetime.
  const [duration] = useState(submission.remainingMs);
  const label = submission.success
    ? `Recipe completed${submission.points === null ? "" : `: +${submission.points} points`}`
    : "Recipe rejected";
  return (
    <div
      className="cookaloor-submission"
      role="status"
      aria-label={label}
      style={{
        left: submission.x * cell,
        top: submission.y * cell,
        width: cell * 80 / 64,
        height: cell * 73.5 / 64,
        animationDuration: `${duration}ms`
      }}
    >
      <img src={`/cookaloor/effects/submit/submit${submission.success ? "good" : "bad"}.png`} alt="" />
      {submission.success && submission.points !== null && (
        <span
          className="cookaloor-submission-score"
          aria-hidden="true"
          style={{ fontSize: cell * 30 / 64, WebkitTextStroke: `${cell * 3 / 64}px #000` }}
        >{submission.points}</span>
      )}
    </div>
  );
}
