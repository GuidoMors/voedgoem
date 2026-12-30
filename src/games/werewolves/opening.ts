import { useEffect, useState } from "react";

/** How long the sunset or sunrise plays when someone opens the lobby or a running game. The last delays in the stylesheet end just before this. */
export const OPENING_SECONDS = 4;
/** Controlling a test bot mounts the whole game again; within this time that is not a new visit. */
const REMOUNT_MS = 1000;
let lastSeen = { lobby: "", at: -Infinity };

export const playsOpening = (sameLobby: boolean, sinceSeenMs: number, calm: boolean) =>
  !calm && !(sameLobby && sinceSeenMs < REMOUNT_MS);

/** True while the opening plays: once per visit, on the screen the visit starts with. Any click or key ends it. */
export function useOpening(lobby: string, inLobby: boolean): boolean {
  const [startedInLobby] = useState(inLobby);
  const [opening, setOpening] = useState(() => typeof window !== "undefined" && playsOpening(lastSeen.lobby === lobby, performance.now() - lastSeen.at,
    !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches));
  useEffect(() => {
    // On a remount the new screen is rendered before the old one is cleaned up, so "still open" counts as just seen.
    lastSeen = { lobby, at: Infinity };
    return () => { lastSeen = { lobby, at: performance.now() }; };
  }, [lobby]);
  useEffect(() => {
    if (!opening) return;
    const end = () => setOpening(false);
    const timer = window.setTimeout(end, OPENING_SECONDS * 1000);
    window.addEventListener("pointerdown", end, true);
    window.addEventListener("keydown", end, true);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pointerdown", end, true);
      window.removeEventListener("keydown", end, true);
    };
  }, [opening]);
  return opening && startedInLobby === inLobby;
}
