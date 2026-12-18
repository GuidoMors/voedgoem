import { useMemo } from "react";
import { Person } from "../../avatar/Avatar";
import { HostControlsTab } from "../../components/HostControlsTab";
import { KickButton } from "../../components/KickButton";
import type { GameLobbyProps, Send } from "../types";
import { EndButtons } from "./EndButtons";
import { planPlay, planWatch, showsScores } from "./layout";
import { MiniBoards, boxStyle } from "./PlayerParts";
import { TEAM_COLORS, TeamPlayer } from "./TeamPlayer";
import { TetrisPlayer } from "./TetrisPlayer";
import type { TeamSnapshot, TetrisSnapshot } from "./types";
import { useStage } from "./useStage";

const teamColor = (index: number) => TEAM_COLORS[index % TEAM_COLORS.length];

type LobbySnapshot = TetrisSnapshot;

export function TetrisLobby({ snapshot, userId, isHost, isAdmin, connected = true, send }: GameLobbyProps<TetrisSnapshot> & { connected?: boolean }) {
  const joined = snapshot.players.some(player => player.id === userId);
  return (
    <>
      {snapshot.phase === "lobby" && <Waiting snapshot={snapshot} joined={joined} userId={userId} isHost={isHost} isAdmin={isAdmin} send={send} />}
      {snapshot.phase === "playing" && <Playing key={snapshot.round} snapshot={snapshot} userId={userId} connected={connected} send={send} />}
      {snapshot.phase === "results" && <Results snapshot={snapshot} userId={userId} isHost={isHost} send={send} />}
    </>
  );
}

function Waiting({ snapshot, joined, userId, isHost, isAdmin, send }: { snapshot: LobbySnapshot; joined: boolean; userId: string; isHost: boolean; isAdmin: boolean; send: Send }) {
  const full = snapshot.players.length >= snapshot.maxPlayers;
  const teamMode = snapshot.teamCount > 0;
  return (
    <>
    <div className="grid-2">
      <section className="card">
        <h2>Players <span className="pill">{snapshot.players.length}/{snapshot.maxPlayers}</span></h2>
        {teamMode ? (
          <div className="teams">
            {Array.from({ length: snapshot.teamCount }, (_, index) => {
              const members = snapshot.players.filter(player => player.team === index);
              return (
                <div key={index} className="team-box" style={{ borderColor: TEAM_COLORS[index % TEAM_COLORS.length] }}>
                  <strong style={{ color: TEAM_COLORS[index % TEAM_COLORS.length] }}>Team {index + 1}</strong>
                  <span className="muted small"> · board {members.length * 10 || 10} wide</span>
                  {members.length === 0 ? <p className="muted small">Empty.</p> : <ul className="names">{members.map(player => <li key={player.id} className="row between"><Person id={player.id} name={player.username} isYou={player.id === userId} disconnected={!player.connected} /><KickButton id={player.id} name={player.username} isHost={isHost} isAdmin={isAdmin} send={send} /></li>)}</ul>}
                  <button disabled={!joined && full} onClick={() => send(joined ? { type: "team", team: index } : { type: "join", team: index })}>
                    {joined ? "Switch to this team" : "Join this team"}
                  </button>
                </div>
              );
            })}
          </div>
        ) : snapshot.players.length === 0 ? <p className="muted">Nobody has joined the game yet.</p> : (
          <ul className="names">{snapshot.players.map(player => <li key={player.id} className="row between"><Person id={player.id} name={player.username} isYou={player.id === userId} disconnected={!player.connected} /><KickButton id={player.id} name={player.username} isHost={isHost} isAdmin={isAdmin} send={send} /></li>)}</ul>
        )}
        {!joined && !teamMode && <button className="primary" disabled={full} onClick={() => send({ type: "join" })}>{full ? "Game is full" : "Join the game"}</button>}
        {joined && <button className="tetris-spectate" onClick={() => send({ type: "leave" })}>Spectate</button>}
      </section>
      <section className="card">
        <h2>Spectators <span className="pill">{snapshot.spectators.length}</span></h2>
        {snapshot.spectators.length === 0 ? <p className="muted">No spectators.</p> : <ul className="names">{snapshot.spectators.map(person => <li key={person.id}><Person id={person.id} name={person.username} isYou={person.id === userId} /></li>)}</ul>}
        {!isHost && <p className="muted small">{teamMode ? `Teams game (${snapshot.teamCount} teams). ` : ""}Waiting for {snapshot.host.name} to start the game.</p>}
      </section>
    </div>
    {isHost && <HostControlsTab>
      <div className="host-actions">
        <label className="row">Teams
          <select value={snapshot.teamCount} onChange={event => send({ type: "config", teams: Number(event.target.value), battle: snapshot.battleEnabled })}>
            <option value={0}>Free for all</option>
            <option value={1}>1 team (everyone together)</option>
            {Array.from({ length: 7 }, (_, index) => <option key={index} value={index + 2}>{index + 2} teams</option>)}
          </select>
        </label>
        {teamMode && <p className="muted small">{snapshot.teamCount === 1 ? "Everyone shares one board, 10 columns per player. Each player's pieces drop in at their own lane." : "Teammates share one board, 10 columns per player. Each player's pieces drop in at their own lane."}</p>}
        {snapshot.teamCount !== 1 && (
          <button type="button" role="switch" aria-checked={snapshot.battleEnabled} className="tetris-battle-toggle" onClick={() => send({ type: "config", teams: snapshot.teamCount, battle: !snapshot.battleEnabled })}>
            Battle mode <i aria-hidden="true" />
          </button>
        )}
        {teamMode && <button disabled={snapshot.players.length < 2} onClick={() => send({ type: "shuffle" })}>Shuffle teams</button>}
        <button className="primary" disabled={snapshot.players.length === 0} onClick={() => send({ type: "start" })}>Start game</button>
        {snapshot.players.length === 0 && <p className="muted small">At least one player must join first.</p>}
      </div>
    </HostControlsTab>}
    </>
  );
}

const itemOf = (team: TeamSnapshot) => ({ id: String(team.index), columns: team.width });
// The server's ranking.
const isAhead = (a: TeamSnapshot, b: TeamSnapshot) => (a.score - b.score || a.lines - b.lines || b.index - a.index) > 0;

function Playing({ snapshot, userId, connected, send }: { snapshot: LobbySnapshot; userId: string; connected: boolean; send: Send }) {
  const { teams, battle, countdownMs } = snapshot;
  const teamMode = snapshot.teamCount > 0;
  const mine = teams.find(team => team.members.some(member => member.id === userId));
  const playing = !!mine?.alive && !mine.members.find(member => member.id === userId)?.out;
  if (!mine || !playing) return <Watching {...{ teams, teamMode, mine }} />;
  return <OwnGame {...{ teams, teamMode, mine, userId, battle, countdownMs, connected, send }} />;
}

// Screens are planned again only when their size or the boards' sizes change, not on every update.
const sizesOf = (teams: TeamSnapshot[]) => teams.map(team => `${team.index}:${team.width}`).join();

function OwnGame({ teams, teamMode, mine, userId, battle, countdownMs, connected, send }: { teams: TeamSnapshot[]; teamMode: boolean; mine: TeamSnapshot; userId: string; battle: boolean; countdownMs: number; connected: boolean; send: Send }) {
  const { ref, screen } = useStage();
  const others = teams.filter(team => team !== mine);
  const plan = useMemo(() => screen && planPlay(screen, mine.width, others.map(itemOf), teamMode), [screen, teamMode, mine.width, sizesOf(others)]);
  const standing = { score: mine.score, level: mine.level, place: 1 + others.filter(team => isAhead(team, mine)).length, places: teams.length };
  return (
    <div ref={ref} className="tetris-stage tetris-player" style={{ height: screen?.height }}>
      {plan && (teamMode
        ? <TeamPlayer {...{ plan, team: mine, others, standing, userId, battle, countdownMs, connected, send }} />
        : <TetrisPlayer {...{ plan, team: mine, others, standing, battle, countdownMs, connected, send }} />)}
    </div>
  );
}

// Spectators, and players who are out.
function Watching({ teams, teamMode, mine }: { teams: TeamSnapshot[]; teamMode: boolean; mine?: TeamSnapshot }) {
  const { ref, screen } = useStage();
  // Your own finished board is left out; a team that plays on without you is still worth watching.
  const shown = teams.filter(team => team !== mine || team.alive);
  const plan = useMemo(() => screen && planWatch(screen, shown.map(itemOf), teamMode, !!mine), [screen, teamMode, !!mine, sizesOf(shown)]);
  const alive = teams.filter(team => team.alive).length;
  return (
    <div ref={ref} className="tetris-stage tetris-watch" style={{ height: screen?.height }}>
      {plan && <>
        <div className="tetris-watch-head" style={boxStyle(plan.head)}>
          <div>
            <h2>{mine ? "Watching" : "Spectating"}</h2>
            <p className="muted small">{alive} of {teams.length} {teamMode ? "team" : "player"}{teams.length === 1 ? "" : "s"} still playing</p>
          </div>
          {mine && <p className="tetris-own-result"><span>{teamMode && !mine.alive ? "Your team is out" : "You're out"}</span><span>{mine.score.toLocaleString("en")} points</span></p>}
        </div>
        <MiniBoards minis={plan.minis} teams={shown} teamMode={teamMode} scores={showsScores(teamMode, shown.length)} />
      </>}
    </div>
  );
}

function Results({ snapshot, userId, isHost, send }: { snapshot: LobbySnapshot; userId: string; isHost: boolean; send: Send }) {
  const teamMode = snapshot.teamCount > 0;
  return (
    <section className="card results">
      <h2>{teamMode ? "Final team scores" : "Final scores"}</h2>
      <div className="table-wrap">
      <table>
        <thead><tr><th>#</th>{teamMode && <th>Team</th>}<th>{teamMode ? "Players" : "Player"}</th><th>Score</th><th>Lines</th><th>Level</th></tr></thead>
        <tbody>
          {snapshot.teamResults.map((row, index) => (
            <tr key={row.index} className={row.members.some(member => member.id === userId) ? "me" : ""}>
              <td>{index + 1}</td>
              {teamMode && <td style={{ color: teamColor(row.index) }}>Team {row.index + 1}</td>}
              <td>{row.members.map(member => <span key={member.id} className="team-result-person"><Person id={member.id} name={member.username} size={teamMode ? 20 : undefined} /></span>)}</td>
              <td>{row.score}</td><td>{row.lines}</td><td>{row.level}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
      {isHost
        ? <EndButtons onChoose={type => send({ type })} />
        : <p className="muted small">Waiting for {snapshot.host.name} to return to the lobby.</p>}
    </section>
  );
}
