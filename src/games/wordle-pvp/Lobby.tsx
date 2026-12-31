import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Person } from "../../avatar/Avatar";
import { HostMenu } from "../../components/HostMenu";
import { KickButton } from "../../components/KickButton";
import type { GameLobbyProps } from "../types";
import { EndGame } from "./EndGame";
import { Match } from "./Match";
import { Results } from "./Results";
import { LANGUAGE_NAMES, TEAM_IDS, TEAM_NAMES } from "./shared";
import type { WordleLanguage, WordlePvpSnapshot, WordleTeamId } from "./types";

const TEAM_SIZE = 10;

function useTheme() {
  const [theme, setTheme] = useState<"day" | "night">(() => {
    const saved = localStorage.getItem("wordle-pvp-theme");
    if (saved === "day" || saved === "night") return saved;
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "night" : "day";
  });
  useEffect(() => localStorage.setItem("wordle-pvp-theme", theme), [theme]);
  useEffect(() => {
    document.body.dataset.wordleTheme = theme;
    return () => { delete document.body.dataset.wordleTheme; };
  }, [theme]);
  return [theme, () => setTheme(value => value === "day" ? "night" : "day")] as const;
}

type LobbyProps = GameLobbyProps<WordlePvpSnapshot>;

function LobbyTeam({ snapshot, team, userId, isHost, isAdmin, isDisplay, send }: LobbyProps & { team: WordleTeamId }) {
  const players = snapshot.teams[team].players;
  const viewerOnTeam = snapshot.viewer?.team === team;
  return <section className={`wp-team wp-team-${team}`} aria-label={`${TEAM_NAMES[team]} team`}>
    <header className="wp-team-header">
      <strong className="wp-big">{players.length}<span className="wp-sr"> players</span></strong>
      <h2 className="wp-team-name">{TEAM_NAMES[team]}</h2>
      {!isDisplay && snapshot.options.join && !viewerOnTeam && players.length < TEAM_SIZE
        && <button type="button" className="wp-join" onClick={() => send({ type: "join", team })}>Join {TEAM_NAMES[team]}</button>}
      {!isDisplay && snapshot.options.leave && viewerOnTeam
        && <button type="button" className="wp-leave" onClick={() => send({ type: "leave" })}>Spectate</button>}
    </header>
    <ul className="wp-players">
      {players.map(player => <li className={`wp-player ${player.id === userId ? "wp-player-you" : ""}`} key={player.id} title={player.username}>
        <Person id={player.id} name={player.username} size={34} isYou={player.id === userId} disconnected={!player.connected} />
        {player.id !== userId && <KickButton id={player.id} name={player.username} isHost={isHost} isAdmin={isAdmin} send={send} />}
      </li>)}
    </ul>
  </section>;
}

function LobbyView(props: LobbyProps) {
  const { snapshot, userId, isHost, send } = props;
  const filled = TEAM_IDS.filter(team => snapshot.teams[team].players.length > 0);
  const language = snapshot.language ?? "en";
  return <div className="wp-lobby">
    <h1>{snapshot.name}</h1>
    <div className="wp-teams">{TEAM_IDS.map(team => <LobbyTeam key={team} {...props} team={team} />)}</div>
    <div className="wp-go">
      {isHost
        ? <div className="wp-go-row">
            <button type="button" className="wp-primary wp-start" disabled={!snapshot.options.start} onClick={() => send({ type: "start" })}>
              {filled.length === 1 ? `Start with ${TEAM_NAMES[filled[0]]} only` : "Start game"}
            </button>
            {snapshot.options.scramble !== undefined && <button type="button" className="wp-scramble" disabled={!snapshot.options.scramble}
              title="Put everyone, spectators too, in two random teams" onClick={() => send({ type: "scramble_teams" })}>Scramble teams</button>}
            {snapshot.options.setLanguage && <select className="wp-language" aria-label="Language of the words" value={language}
              onChange={event => send({ type: "set_language", language: event.target.value })}>
              {(Object.keys(LANGUAGE_NAMES) as WordleLanguage[]).map(id => <option key={id} value={id}>{LANGUAGE_NAMES[id]}</option>)}
            </select>}
          </div>
        : <p role="status">Waiting for the host to start · {LANGUAGE_NAMES[language]} words</p>}
    </div>
    <section className="wp-spectators" aria-label="Spectators">
      <h2>Spectators {snapshot.spectators.length}</h2>
      {snapshot.spectators.length > 0 && <ul>
        {snapshot.spectators.map(person => <li className={person.id === userId ? "wp-player-you" : ""} key={person.id}>
          <Person id={person.id} name={person.username} size={23} isYou={person.id === userId} />
        </li>)}
      </ul>}
    </section>
  </div>;
}

export function WordlePvpLobby({ hostControls, ...props }: LobbyProps & { /** The shared test-bot panel, for admins. */ hostControls?: ReactNode }) {
  const { snapshot, isHost, send } = props;
  const canEnd = isHost && snapshot.options.endGame;
  const [theme, toggleTheme] = useTheme();
  const [slots, setSlots] = useState<{ theme: HTMLElement | null; name: HTMLElement | null }>({ theme: null, name: null });
  useEffect(() => {
    setSlots({ theme: document.getElementById("wordle-theme-slot"), name: document.getElementById("wordle-name-slot") });
  }, []);
  return <main className={`wordle-pvp wp-${theme}`}>
    {slots.theme && createPortal(
      <button
        className="wordle-theme-toggle"
        type="button"
        onClick={toggleTheme}
        aria-label={`Switch to ${theme === "day" ? "night" : "day"} mode`}
        title={`Switch to ${theme === "day" ? "night" : "day"} mode`}
      >
        {theme === "day"
          ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v2m0 14v2M3 12h2m14 0h2M5.64 5.64l1.42 1.42m9.88 9.88 1.42 1.42m0-12.72-1.42 1.42m-9.88 9.88-1.42 1.42" /><circle cx="12" cy="12" r="4" /></svg>
          : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.2 15.1A8.5 8.5 0 0 1 8.9 3.8 8.5 8.5 0 1 0 20.2 15.1Z" /></svg>}
      </button>,
      slots.theme
    )}
    {slots.name && snapshot.phase !== "lobby" && createPortal(<span className="wp-lobby-name">{snapshot.name}</span>, slots.name)}
    {(canEnd || hostControls) && <HostMenu>
      {canEnd && <EndGame onEndGame={() => send({ type: "end_game" })} />}
      {hostControls}
    </HostMenu>}
    {snapshot.phase === "lobby" ? <LobbyView {...props} />
      : snapshot.phase === "results" ? <Results snapshot={snapshot} isHost={isHost} send={send} />
      : <Match snapshot={snapshot} send={send} />}
  </main>;
}
