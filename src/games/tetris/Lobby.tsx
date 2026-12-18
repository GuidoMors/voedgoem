import type { CSSProperties } from "react";
import { Person } from "../../avatar/Avatar";
import { HostControlsTab } from "../../components/HostControlsTab";
import { KickButton } from "../../components/KickButton";
import type { GameLobbyProps, Send } from "../types";
import { COLS } from "./core";
import { MiniBoard } from "./MiniBoard";
import { TEAM_COLORS, TeamPlayer } from "./TeamPlayer";
import { TetrisPlayer } from "./TetrisPlayer";
import type { TeamSnapshot, TetrisSnapshot } from "./types";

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
          <label className="row tetris-battle-option">
            <input
              type="checkbox"
              checked={snapshot.battleEnabled}
              onChange={event => send({ type: "config", teams: snapshot.teamCount, battle: event.target.checked })}
            />
            Battle mode
          </label>
        )}
        {snapshot.teamCount !== 1 && snapshot.battleEnabled && <p className="muted small">Clearing 2 or more lines at once sends garbage to the next {teamMode ? "team" : "player"} still playing. The last one standing wins once they have the highest score.</p>}
        {teamMode && <button disabled={snapshot.players.length < 2} onClick={() => send({ type: "shuffle" })}>Shuffle teams</button>}
        <button className="primary" disabled={snapshot.players.length === 0} onClick={() => send({ type: "start" })}>Start game</button>
        {snapshot.players.length === 0 && <p className="muted small">At least one player must join first.</p>}
      </div>
    </HostControlsTab>}
    </>
  );
}

function Playing({ snapshot, userId, connected, send }: { snapshot: LobbySnapshot; userId: string; connected: boolean; send: Send }) {
  const { teams, battle, countdownMs } = snapshot;
  const teamMode = snapshot.teamCount > 0;
  const mine = teams.find(team => team.members.some(member => member.id === userId));
  const playing = !!mine?.alive && !mine.members.find(member => member.id === userId)?.out;
  const alive = teams.filter(team => team.alive).length;
  const counted = `${teamMode ? "team" : "player"}${teams.length === 1 ? "" : "s"}`;

  if (!mine || !playing) {
    // Your own finished board is left out; a team that plays on without you is still worth watching.
    const shown = teams.filter(team => team !== mine || team.alive);
    return (
      <div className="tetris-watch">
        <div className="tetris-watch-head">
          <h2>{mine ? "Watching" : "Spectating"}</h2>
          <p className="muted small">{alive} of {teams.length} {counted} still playing</p>
        </div>
        {mine && <p className="tetris-own-result"><span>{teamMode && !mine.alive ? "Your team is out" : "You're out"}</span><span>{mine.score} points</span></p>}
        <Boards teams={shown} teamMode={teamMode} />
      </div>
    );
  }
  return (
    <div className="playing-layout">
      <section className={`card ${teamMode ? "team-card" : "tetris-player-card"}`} style={teamMode ? { borderColor: teamColor(mine.index) } : undefined}>
        {teamMode && <h2 style={{ color: teamColor(mine.index) }}>Team {mine.index + 1}</h2>}
        {teamMode
          ? <TeamPlayer {...{ team: mine, userId, battle, countdownMs, connected, send }} />
          : <TetrisPlayer {...{ team: mine, battle, countdownMs, connected, send }} />}
        <p className="muted small tetris-alive-count">{alive} of {teams.length} {counted} still playing.</p>
      </section>
      <Boards teams={teams.filter(team => team !== mine)} teamMode={teamMode} />
    </div>
  );
}

function Boards({ teams, teamMode }: { teams: TeamSnapshot[]; teamMode: boolean }) {
  // Phones: one large board, two columns for up to four, three for more. Wide team boards get a full row each.
  const columns = teams.length <= 1 || teams.some(team => team.width > COLS) ? 1 : teams.length <= 4 ? 2 : 3;
  return (
    <section className="boards" style={{ "--board-columns": columns } as CSSProperties}>
      {teams.map(team => (
        <div key={team.index} className={`mini-board ${team.alive ? "" : "out"}`} style={{ "--board-width": `${Math.min(team.width * 12, 360)}px`, "--board-ratio": team.width / team.rows } as CSSProperties}>
          <MiniBoard team={team} />
          <div className="mini-name" style={teamMode ? { color: teamColor(team.index) } : undefined}>
            {teamMode ? `Team ${team.index + 1}` : <Person id={team.members[0].id} name={team.members[0].username} size={22} />}{!team.alive && " · out"}
          </div>
          {teamMode && <div className="muted small">{team.members.map(member => member.username).join(", ")}</div>}
          <div className="muted small other-score">Score: {team.score}</div>
        </div>
      ))}
    </section>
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
        ? <div className="row tetris-results-actions">
            <button className="primary" onClick={() => send({ type: "again" })}>{teamMode ? "Play again with same teams" : "Play again"}</button>
            <button onClick={() => send({ type: "exit" })}>Back to lobby</button>
          </div>
        : <p className="muted small">Waiting for {snapshot.host.name} to start another round or return to the lobby.</p>}
    </section>
  );
}
