import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { api } from "../../api";
import { HistoryContext } from "../../components/HistoryPanel";
import { KIN_NAMES, chapterName, kinOfPlayer } from "./labels";
import { downloadSave, historyParts, readSave, type LoadedFile } from "./saveFile";
import type { KinHistoryEntry, KinSaveData, KinSnapshot } from "./types";
import { Btn, Choices, Popup, capital } from "./ui";
import { kinColor } from "./colors";

const PHASES: Record<string, string> = { setup: "Setup", event: "Event", discovery: "Discovery", expansion: "Expansion", control: "Control" };
const place = (round: number, phase: string) => round === 0 ? PHASES[phase] ?? capital(phase) : `Round ${round} · ${PHASES[phase] ?? capital(phase)}`;
const message = (error: unknown) => error instanceof Error ? error.message : "Something went wrong.";

function Line({ entry, names, userId }: { entry: KinHistoryEntry; names: Record<string, string>; userId: string }) {
  const parts = (text: string) => historyParts(text, names).map((part, index) => part.player ? <strong key={index}>{part.text}</strong> : part.text);
  return <li>
    {entry.player && <><strong>{names[entry.player] ?? "A former player"}</strong> </>}{parts(entry.text)}
    {entry.secret && entry.player === userId && <span className="k-history-secret">Only you see this: {parts(entry.secret)}</span>}
  </li>;
}

export function HistoryLog({ entries, names, userId, player }: { entries: KinHistoryEntry[]; names: Record<string, string>; userId: string; player: string }) {
  // Newest first, in one group for each phase of each round.
  const groups = useMemo(() => {
    const result: { title: string; entries: KinHistoryEntry[] }[] = [];
    for (const entry of [...entries].reverse()) {
      if (player && entry.player !== player && !entry.text.includes(`{${player}}`)) continue;
      const title = place(entry.round, entry.phase);
      if (result[result.length - 1]?.title !== title) result.push({ title, entries: [] });
      result[result.length - 1].entries.push(entry);
    }
    return result;
  }, [entries, player]);
  if (!groups.length) return <p className="k-note">Nothing has happened yet.</p>;
  return <div className="k-history">{groups.map(group => <section key={group.entries[0].id}>
    <h3>{group.title}</h3>
    <ul>{group.entries.map(entry => <Line key={entry.id} entry={entry} names={names} userId={userId} />)}</ul>
  </section>)}</div>;
}

function SaveButton({ lobbyId, primary }: { lobbyId: string; primary?: boolean }) {
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try { downloadSave(await api<KinSaveData>(`/api/lobbies/${encodeURIComponent(lobbyId)}/save`)); } catch (error) { window.alert(message(error)); }
    setBusy(false);
  };
  return <Btn primary={primary} off={busy && "Saving…"} title="Downloads the game as a file. The file shows the secrets of all players." onClick={() => void save()}>Save game</Btn>;
}

// Who can take a seat: everybody who is in the lobby now, and the test bots.
function peopleOf(snapshot: KinSnapshot): { id: string; username: string }[] {
  const people = [...snapshot.seats.filter(seat => seat.connected), ...snapshot.spectators, ...snapshot.bots];
  return [...new Map(people.map(({ id, username }) => [id, { id, username }])).values()];
}

export function matchSeats(seats: { name: string }[], people: { id: string; username: string }[]): Record<string, string> {
  return Object.fromEntries(seats.map(seat => [seat.name, people.find(person => person.username.toLowerCase() === seat.name.toLowerCase())?.id ?? ""]));
}

function LoadPopup({ file, snapshot, lobbyId, onClose, onLoaded }: { file: LoadedFile; snapshot: KinSnapshot; lobbyId: string; onClose: () => void; onLoaded: () => void }) {
  const people = peopleOf(snapshot);
  const [chosen, setChosen] = useState(() => matchSeats(file.seats, people));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const running = snapshot.phase !== "lobby";
  // Someone may have left the lobby since they were chosen.
  const seated = (name: string) => people.some(person => person.id === chosen[name]) ? chosen[name] : "";
  const open = file.seats.filter(seat => !seated(seat.name)).length;
  // Choosing someone who already has a seat swaps the two seats.
  const choose = (name: string, id: string) => setChosen(current => {
    const other = Object.keys(current).find(seat => seat !== name && id && current[seat] === id);
    return { ...current, ...(other ? { [other]: current[name] } : {}), [name]: id };
  });
  const load = async () => {
    setBusy(true);
    setError(null);
    try {
      await api(`/api/lobbies/${encodeURIComponent(lobbyId)}/load`, { method: "POST", body: JSON.stringify(file.toGame(chosen)) });
      onLoaded();
    } catch (cause) {
      setError(message(cause));
      setBusy(false);
    }
  };
  return <Popup title="Load game" sub={`${chapterName(file.chapter)} · ${place(file.round, file.phase)}${file.savedAt && !Number.isNaN(Date.parse(file.savedAt)) ? ` · saved ${new Date(file.savedAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}` : ""}`} onClose={onClose} footer={<>
    {running && <SaveButton lobbyId={lobbyId} />}
    <Btn onClick={onClose}>Cancel</Btn>
    <Btn primary off={busy ? "Loading…" : open > 0 && "Choose a player for every seat"} onClick={() => void load()}>{running ? "Replace this game" : "Load game"}</Btn>
  </>}>
    {running && <p><strong>This replaces the game that is being played now, for everyone.</strong> Save it first if you want to keep it.</p>}
    <section>
      <h4 className="k-caps">Who plays each seat</h4>
      <ul className="k-load-seats">{file.seats.map(seat => <li key={seat.name}>
        <label><span><strong>{seat.name}</strong>{seat.kin && ` · ${KIN_NAMES[seat.kin] ?? seat.kin}`}</span>
          <select value={seated(seat.name)} onChange={event => choose(seat.name, event.target.value)}>
            <option value="">Choose a player</option>
            {people.map(person => <option key={person.id} value={person.id}>{person.username}</option>)}
          </select></label>
      </li>)}</ul>
    </section>
    <p className="k-note">Players have to be in this lobby before you can choose them.</p>
    {error && <p className="k-load-error" role="alert">{error}</p>}
  </Popup>;
}

export function LoadGame({ snapshot, lobbyId, onLoaded }: { snapshot: KinSnapshot; lobbyId: string; onLoaded?: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<LoadedFile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const open = async (chosen: File | undefined) => {
    if (!chosen) return;
    setError(null);
    try { setFile(readSave(await chosen.text())); } catch (cause) { setError(message(cause)); }
  };
  return <>
    <input ref={input} type="file" accept=".json,application/json" hidden aria-label="Save file" onChange={event => { void open(event.target.files?.[0]); event.target.value = ""; }} />
    <Btn onClick={() => input.current?.click()}>Load game</Btn>
    {error && <p className="k-load-error" role="alert">{error}</p>}
    {file && <LoadPopup file={file} snapshot={snapshot} lobbyId={lobbyId} onClose={() => setFile(null)} onLoaded={() => { setFile(null); onLoaded?.(); }} />}
  </>;
}

/** The History tab of the top menu: what happened in this game, and saving and loading it. */
export function KinHistory({ snapshot, userId, isDisplay, lobbyId }: { snapshot: KinSnapshot; userId: string; isDisplay?: boolean; lobbyId: string }) {
  const { open, setAvailable, close } = useContext(HistoryContext);
  const [player, setPlayer] = useState("");
  const started = snapshot.phase !== "lobby";
  useEffect(() => {
    setAvailable(started);
    return () => setAvailable(false);
  }, [setAvailable, started]);
  if (!open || !started) return null;
  const names = Object.fromEntries(snapshot.seats.map(seat => [seat.id, seat.username]));
  // Escape reaches every open popup; it should only close the one on top.
  const leave = () => { if (!document.querySelector(".k-load-seats")) close(); };
  return <Popup title="History" sub="What happened in this game" onClose={leave} width={820} footer={isDisplay ? undefined : <>
    <LoadGame snapshot={snapshot} lobbyId={lobbyId} onLoaded={close} />
    <SaveButton lobbyId={lobbyId} primary />
  </>}>
    <Choices label="Player" hideLabel value={player} onChange={setPlayer} options={[{ id: "", label: "Everyone" }, ...snapshot.seats.map(seat => ({
      id: seat.id, label: seat.username, color: snapshot.world ? kinColor(kinOfPlayer(snapshot.world, seat.id)) : undefined
    }))]} />
    <HistoryLog entries={snapshot.history ?? []} names={names} userId={userId} player={snapshot.seats.some(seat => seat.id === player) ? player : ""} />
  </Popup>;
}
