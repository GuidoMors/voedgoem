import { useLayoutEffect, useRef, useState } from "react";
import { Person } from "../../avatar/Avatar";
import { kinColor, kinInk } from "./colors";
import { motionRate, play } from "./motion";
import type { KinInfo } from "./types";
import { cssVars } from "./ui";

// Sweeps across the screen when a player's turn begins, or when a new phase begins with that player. It never catches clicks.
// `turn` names the turn that is going on now and is null while it is somebody else's; `ready` is false while a decision comes first.
export function TurnBanner({ turn, ready, id, name, kin, phase }: { turn: string | null; ready: boolean; id: string; name: string; kin?: KinInfo; phase: string }) {
  const seen = useRef(turn);
  const [showing, setShowing] = useState<string | null>(null);
  const band = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (turn === null) { seen.current = null; setShowing(null); }
    else if (ready && turn !== seen.current) { seen.current = turn; setShowing(motionRate() ? turn : null); }
  }, [turn, ready]);
  useLayoutEffect(() => {
    if (!showing || !band.current) return;
    const plate = document.querySelector(".kin-main-right li.mine");
    return play([
      { element: band.current, ms: 1370, frames: [
        { transform: "translateX(-125%)", easing: "cubic-bezier(.2, .8, .3, 1)" },
        { transform: "none", offset: 0.24 },
        { transform: "none", offset: 0.8, easing: "cubic-bezier(.6, 0, .9, .4)" },
        { transform: "translateX(125%)" }
      ] },
      ...(plate ? [{ element: plate, ms: 420, delay: 330, easing: "ease-in-out", frames: [{ translate: "0" }, { translate: "-26px" }, { translate: "0" }] }] : [])
    ], () => setShowing(null));
  }, [showing]);
  return showing && <div className="k-sweep" aria-hidden="true" style={cssVars({ "--kin": kinColor(kin), "--ink": kinInk(kin) })}>
    <div ref={band}><Person id={id} name="" size={92} /><p><strong>Your turn, {name}</strong><span>{phase}</span></p></div>
  </div>;
}
