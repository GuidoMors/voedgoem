import { useEffect, useState } from "react";
import type { KinMessage } from "./types";

const newest = (ids: number[]) => Math.max(0, ...ids);

// The closed messages that still matter. The numbers start again in a new game or a loaded save: then nothing has been closed yet.
export function stillClosed(ids: number[], closed: number[]): number[] {
  return newest(ids) < newest(closed) ? [] : closed.filter(id => ids.includes(id));
}

function read(key: string): number[] | null {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
    return Array.isArray(list) ? list.filter(id => typeof id === "number") : null;
  } catch { return null; }
}

// The messages this player has not closed, oldest first. Which ones are closed is kept in the browser, so a new chapter or a reload
// neither hides a message nor shows it again. Someone who opens a running game for the first time does not get the old messages.
export function useMessages(key: string, messages: KinMessage[]) {
  const ids = messages.map(message => message.id);
  const [saved, setSaved] = useState(() => ({ key, closed: read(key) ?? ids }));
  // An admin who plays as a test bot looks at the messages of somebody else.
  const current = stillClosed(ids, saved.key === key ? saved.closed : read(key) ?? ids);
  const stored = JSON.stringify(current);
  useEffect(() => {
    setSaved({ key, closed: JSON.parse(stored) as number[] });
    try { localStorage.setItem(key, stored); } catch { /* Without storage it lasts until the page is reloaded. */ }
  }, [key, stored]);
  return {
    open: messages.filter(message => !current.includes(message.id)),
    close: (...closing: number[]) => setSaved({ key, closed: [...current, ...closing] })
  };
}
