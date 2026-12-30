import type { GameLobbyProps } from "../types";
import { ActiveGame } from "./Game";
import { LobbyScreen } from "./LobbyScreen";
import { useOpening } from "./opening";
import { RulesButton } from "./panels";
import type { WerewolvesSnapshot } from "./types";

export function WerewolvesLobby({ lobbyId = "", ...props }: GameLobbyProps<WerewolvesSnapshot> & { lobbyId?: string }) {
  const opening = useOpening(lobbyId, props.snapshot.phase === "lobby");
  return <>
    <RulesButton snapshot={props.snapshot} />
    {props.snapshot.phase === "lobby" ? <LobbyScreen {...props} opening={opening} /> : <ActiveGame {...props} opening={opening} />}
  </>;
}
