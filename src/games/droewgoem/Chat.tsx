import { useState } from "react";
import { ChatPanel, type ChatMessage } from "../../components/ChatPanel";
import type { Send } from "../types";
import type { DroewgoemSnapshot } from "./types";

/** Lobby chat and guesses in one list, oldest first. `turnOnly` leaves out everything from before this turn. */
export function droewMessages(snapshot: DroewgoemSnapshot, chat: ChatMessage[], turnOnly: boolean): ChatMessage[] {
  const { turn = 0, turnStartedAt = 0 } = snapshot;
  const guesses = snapshot.messages
    .filter(message => !turnOnly || !turn || message.turn === turn)
    .map(message => ({
      id: `guess-${message.id}`, username: message.channel === "hint" ? "Hint, only for you" : message.username, text: message.text,
      createdAt: message.at ?? 0, kind: message.channel ?? (message.correct ? "correct" : "guess")
    }));
  return [...chat.filter(message => !turnOnly || message.createdAt >= turnStartedAt), ...guesses]
    .sort((a, b) => a.createdAt - b.createdAt);
}

/** The Chat window during a Rounds game. */
export function DroewChat({ snapshot, username, chat, status, error, sendChat, send }: {
  snapshot: DroewgoemSnapshot; username: string; chat: ChatMessage[]; status?: string; error?: string | null; sendChat: (text: string) => void; send: Send;
}) {
  const [wholeGame, setWholeGame] = useState(false);
  const victory = snapshot.victoryChat;
  return <>
    <div className="droew-chat-tabs" role="group" aria-label="Messages to show">
      <button type="button" aria-pressed={!wholeGame} onClick={() => setWholeGame(false)}>Current turn</button>
      <button type="button" aria-pressed={wholeGame} onClick={() => setWholeGame(true)}>Whole game</button>
    </div>
    <ChatPanel key={String(wholeGame)} username={username} status={status} error={error} messages={droewMessages(snapshot, chat, !wholeGame)}
      onSend={victory ? text => send({ type: "guess", text }) : sendChat} maxLength={victory ? 120 : undefined}
      note={victory ? "Victory chat: only the drawer and players who guessed the sentence can read what you send now." : undefined}
      empty={wholeGame ? undefined : "No messages this turn."} />
  </>;
}
