import { CodenamesLobby } from "./codenames/Lobby";
import { BlokusLobby } from "./blokus/Lobby";
import { DworfLobby } from "./dworf/Lobby";
import { KinLobby } from "./kin/Lobby";
import { TetrisLobby } from "./tetris/Lobby";
import { ThirtyOneLobby } from "./thirtyone/Lobby";
import { WerewolvesLobby } from "./werewolves/Lobby";
import { PassTimeLobby } from "./pass-time/Lobby";
import { WordlePvpLobby } from "./wordle-pvp/Lobby";
import { WaarLandLobby } from "./waar-ligt-dat-land/Lobby";
import { CookaloorLobby } from "./cookaloor/Lobby";
import { DroewgoemLobby } from "./droewgoem/Lobby";
import type { LobbySnapshot } from "../types";
import type { Send } from "./types";
import type { ReactNode } from "react";

/** Games whose stylesheet designs the whole statistics window, so the shared look must stay out of it. */
export const OWN_STATS_LOOK: ReadonlySet<string> = new Set(["werewolves"]);

// Keep each game's import and switch case on its own line to reduce merge overlap.
export function GameLobby({ snapshot, userId, isHost, isAdmin, isDisplay, send, hostControls, connected, drawingError, lobbyId }: { snapshot: LobbySnapshot; userId: string; isHost: boolean; isAdmin: boolean; isDisplay?: boolean; send: Send; hostControls?: ReactNode; connected?: boolean; drawingError?: { userId: string } | null; lobbyId: string }) {
  switch (snapshot.game) {
    case "blokus": return <BlokusLobby {...{ snapshot, userId, isHost, isAdmin, isDisplay, send }} />;
    case "codenames": return <CodenamesLobby {...{ snapshot, userId, isHost, isAdmin, isDisplay, send }} />;
    case "cookaloor": return <CookaloorLobby {...{ snapshot, userId, isHost, isAdmin, isDisplay, send }} />;
    case "droewgoem": return <DroewgoemLobby {...{ snapshot, userId, isHost, isAdmin, isDisplay, send, connected, drawingError }} />;
    case "dworf": return <DworfLobby {...{ snapshot, userId, isHost, isAdmin, isDisplay, send, hostControls }} />;
    case "kin": return <KinLobby {...{ snapshot, userId, isHost, isAdmin, isDisplay, send, hostControls, lobbyId }} />;
    case "pass-time": return <PassTimeLobby {...{ snapshot, userId, isHost, isAdmin, isDisplay, send, hostControls }} />;
    case "tetris": return <TetrisLobby {...{ snapshot, userId, isHost, isAdmin, isDisplay, send, connected }} />;
    case "thirtyone": return <ThirtyOneLobby {...{ snapshot, userId, isHost, isAdmin, isDisplay, send, hostControls }} />;
    case "werewolves": return <WerewolvesLobby {...{ snapshot, userId, isHost, isAdmin, isDisplay, send, lobbyId }} />;
    case "wordle-pvp": return <WordlePvpLobby {...{ snapshot, userId, isHost, isAdmin, isDisplay, send, hostControls }} />;
    case "waar-ligt-dat-land": return <WaarLandLobby {...{ snapshot, userId, isHost, isAdmin, isDisplay, send, connected }} />;
  }
}
