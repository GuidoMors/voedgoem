import { useEffect, useState, type ReactNode } from "react";

/** A thin bar under the top menu. Its text is black on the white part and white on the black part. */
export function Bar({ fraction, label, children, ...rest }: { fraction: number; label?: string; children: ReactNode; role?: string }) {
  return <div className="droew-bar" aria-label={label} {...rest}>
    <span className="droew-bar-text">{children}</span>
    <div className="droew-bar-fill" style={{ clipPath: `inset(0 ${(1 - Math.min(1, Math.max(0, fraction))) * 100}% 0 0)` }} aria-hidden="true">
      <span className="droew-bar-text">{children}</span>
    </div>
  </div>;
}

/** Shrinks as the time of this turn or step runs out. */
export function TimeBar({ deadline, now, totalSeconds, title }: { deadline: number; now: number; totalSeconds: number; title: string }) {
  const [time, setTime] = useState(Date.now());
  const [offset, setOffset] = useState(() => now - Date.now());
  useEffect(() => setOffset(now - Date.now()), [now]);
  useEffect(() => {
    const timer = window.setInterval(() => setTime(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, []);
  const left = Math.max(0, (deadline - (time + offset)) / 1000);
  const seconds = Math.ceil(left);
  return <Bar role="timer" fraction={deadline ? left / totalSeconds : 1}>
    {title}{deadline ? `, ${seconds} ${seconds === 1 ? "second" : "seconds"} left` : ""}
  </Bar>;
}
