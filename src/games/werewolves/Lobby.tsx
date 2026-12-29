import type { GameLobbyProps } from "../types";
import { ActiveGame } from "./Game";
import { LobbyScreen } from "./LobbyScreen";
import { RulesButton } from "./panels";
import type { WerewolvesSnapshot } from "./types";

export function WerewolvesLobby(props: GameLobbyProps<WerewolvesSnapshot>) {
  return <>
    <RulesButton snapshot={props.snapshot} />
    {props.snapshot.phase === "lobby" ? <LobbyScreen {...props} /> : <ActiveGame {...props} />}
  </>;
}
