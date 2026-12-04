import type { CSSProperties } from "react";

export function ProcessingProgress({ action, progress, max, style, className = "" }: {
  action: string;
  progress: number;
  max: number;
  style?: CSSProperties;
  className?: string;
}) {
  const value = Math.max(0, Math.min(max, progress));
  const label = action === "chop" ? "Chopping" : action === "clean" ? "Cleaning" : action === "cook" ? "Cooking" : action;
  return (
    <div
      className={`cookaloor-processing-progress ${className}`}
      data-action={action}
      role="progressbar"
      aria-label={`${label} progress`}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      style={style}
    >
      <span style={{ width: `${value / max * 100}%` }} />
    </div>
  );
}
