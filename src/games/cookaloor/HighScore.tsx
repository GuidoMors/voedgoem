import { useEffect, useState } from "react";
import { api } from "../../api";
import { Person } from "../../avatar/Avatar";
import type { Avatar } from "../../avatar/model";
import { Balloon } from "./Balloon";

export interface KitchenHighScore {
  kitchenId: string;
  score: number;
  players: { id: string; username: string; avatar?: Avatar | null }[];
}

type HighScoreState = { kitchenId: string; status: "loading" | "error" | "ready"; score: KitchenHighScore | null; error: string };

export function useHighScore(kitchenId: string, enabled: boolean) {
  const [state, setState] = useState<HighScoreState | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    let requestId = 0;
    const load = () => {
      const current = ++requestId;
      setState(previous => previous?.kitchenId === kitchenId && previous.status === "ready"
        ? previous : { kitchenId, status: "loading", score: null, error: "" });
      api<{ scores: KitchenHighScore[] }>("/api/cookaloor/highscores")
        .then(({ scores }) => {
          if (active && current === requestId) {
            setState({ kitchenId, status: "ready", score: scores.find(score => score.kitchenId === kitchenId) ?? null, error: "" });
          }
        })
        .catch((error: unknown) => {
          if (active && current === requestId) {
            setState({ kitchenId, status: "error", score: null, error: error instanceof Error ? error.message : String(error) });
          }
        });
    };
    load();
    window.addEventListener("focus", load);
    const timer = window.setInterval(() => { if (!document.hidden) load(); }, 30_000);
    return () => { active = false; window.removeEventListener("focus", load); window.clearInterval(timer); };
  }, [kitchenId, enabled, attempt]);
  return { state: state?.kitchenId === kitchenId ? state : null, retry: () => setAttempt(value => value + 1) };
}

export function CooperativeHighScore({ score }: { score: KitchenHighScore | null }) {
  return (
    <div className="ck-high-score">
      <Balloon text="High score" className="ck-tone-orange ck-size-label" />
      <Balloon text={(score?.score ?? 0).toLocaleString("en-US")} className="ck-tone-yellow ck-size-number" />
      {score
        ? <div className={`ck-people${score.players.length > 4 ? " many" : ""}`}>
          {score.players.map(player => <Person key={player.id} id={player.id} name={player.username} avatar={player.avatar} size={24} />)}
        </div>
        : <p>Be the first to set one</p>}
    </div>
  );
}
