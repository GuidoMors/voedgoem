import type { ReactNode } from "react";
import type { GameLobbyProps } from "../types";
import { ActiveGame } from "./Game";
import { LobbyScreen } from "./LobbyScreen";
import { RulesButton } from "./panels";
import type { WerewolvesSnapshot } from "./types";

export function WerewolvesLobby(props: GameLobbyProps<WerewolvesSnapshot> & { /** The shared test-bot panel, for admins. */ hostControls?: ReactNode }) {
  return <>
    <RulesButton snapshot={props.snapshot} />
    {props.snapshot.phase === "lobby" ? <LobbyScreen {...props} /> : <ActiveGame {...props} />}
  </>;
}
