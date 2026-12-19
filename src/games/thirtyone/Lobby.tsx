import type { ReactNode } from "react";
import { Person } from "../../avatar/Avatar";
import { FavoredQuestionPrompt } from "../../components/FavoredQuestionPrompt";
import { KickButton } from "../../components/KickButton";
import type { GameLobbyProps } from "../types";
import { HostMenu } from "./HostMenu";
import { Table } from "./Table";
import { TEAMS, teamLabel, type Role, type Team, type ThirtyOneSnapshot } from "./types";

export type ThirtyOneProps = GameLobbyProps<ThirtyOneSnapshot> & {
  /** The shared test-bot panel, for admins. */
  hostControls?: ReactNode;
};

export function ThirtyOneLobby(props: ThirtyOneProps) {
  if (props.snapshot.phase === "lobby") return <Waiting {...props} />;
  if (props.snapshot.phase === "draft") return <Draft {...props} />;
  return <Table {...props} />;
}

function SetupTeam({ team, snapshot, userId, isHost, isAdmin, send }: ThirtyOneProps & { team: Team }) {
  const choosing = snapshot.phase === "lobby";
  const seat = snapshot.seats.find(item => item.id === userId);
  const members = snapshot.seats.filter(item => item.team === team);
  const captain = members.find(item => item.role === "captain");
  const players = members.filter(item => item.role === "player");
  const full = snapshot.seats.length >= snapshot.maxPlayers;
  const sit = (role: Role) => send({ type: "seat", team, role });
  const isPlayerHere = seat?.team === team && seat.role === "player";
  return (
    <section className={`ts-team ts-setup-team team-${team}`}>
      <h2>{teamLabel(team)}</h2>
      <div>
        <h3>Captain</h3>
        {captain
          ? <ul className="names ts-captain"><li className="row between"><Person id={captain.id} name={captain.username} size={40} isYou={captain.id === userId} disconnected={!captain.connected} />{choosing && <KickButton id={captain.id} name={captain.username} isHost={isHost} isAdmin={isAdmin} send={send} />}</li></ul>
          : <p className="muted">No captain yet</p>}
        {choosing && !captain && <button type="button" disabled={full && !seat} onClick={() => sit("captain")}>Be captain</button>}
      </div>
      <div>
        <h3>Players</h3>
        {players.length === 0
          ? <p className="muted">No players yet</p>
          : <ul className="names">{players.map(item => <li key={item.id} className="row between"><Person id={item.id} name={item.username} isYou={item.id === userId} disconnected={!item.connected} /><KickButton id={item.id} name={item.username} isHost={isHost} isAdmin={isAdmin} send={send} /></li>)}</ul>}
        {choosing && !isPlayerHere && <button type="button" disabled={full && !seat} onClick={() => sit("player")}>{seat?.team === team ? "Switch to player" : "Join as player"}</button>}
      </div>
    </section>
  );
}

function Setup({ children, ...props }: ThirtyOneProps & { children: ReactNode }) {
  const { snapshot, send, hostControls } = props;
  return (
    <div className="ts-setup">
      <div className="ts-setup-centre">
        {children}
        <FavoredQuestionPrompt question={snapshot.myQuestion} send={send} className="ts-question-card" answerLabel="" showSavedNote={false} />
      </div>
      {TEAMS.map(team => <SetupTeam key={team} {...props} team={team} />)}
      {hostControls && <HostMenu>{hostControls}</HostMenu>}
    </div>
  );
}

// "start" still carries pointsToWin for servers from before the fixed target; newer ones ignore it.
function Waiting(props: ThirtyOneProps) {
  const { snapshot, userId, isHost, send } = props;
  return (
    <>
      <Setup {...props}>
        <section className="card ts-start">
          <h2>First to {snapshot.pointsToWin} wins</h2>
          {isHost ? <>
            <div className="row">
              <button type="button" title="Put everyone in balanced teams with one captain each" onClick={() => send({ type: "scramble_teams" })}>Scramble teams</button>
              <button type="button" title="Only pick two new captains" onClick={() => send({ type: "scramble" })}>Scramble captains</button>
            </div>
            <button type="button" className="primary ts-big" onClick={() => send({ type: "start", pointsToWin: snapshot.pointsToWin })}>Start draft</button>
            <p className="muted">The captains then take turns drafting the spectators.</p>
          </> : <p className="muted">Waiting for {snapshot.host.name} to start the draft.</p>}
          <p className="muted">{snapshot.seats.length} of {snapshot.maxPlayers} seats taken</p>
        </section>
      </Setup>
      <section className="ts-spectators">
        <h2>Spectators</h2>
        {snapshot.spectators.length === 0
          ? <p className="muted">No spectators</p>
          : <ul className="names">{snapshot.spectators.map(person => <li key={person.id}><Person id={person.id} name={person.username} isYou={person.id === userId} /></li>)}</ul>}
      </section>
    </>
  );
}

function Draft(props: ThirtyOneProps) {
  const { snapshot, userId, isHost, send } = props;
  const seat = snapshot.seats.find(item => item.id === userId);
  const canPick = seat?.role === "captain" && seat.team === snapshot.draftTurn;
  return (
    <Setup {...props}>
      <section className="card ts-start">
        <h2>{canPick ? "Pick your next player" : `${teamLabel(snapshot.draftTurn)} captain picks next`}</h2>
        {snapshot.spectators.length === 0 ? <p className="muted">Nobody left to draft</p> : (
          <ul className="names">
            {snapshot.spectators.map(person => (
              <li key={person.id} className="row between">
                <Person id={person.id} name={person.username} isYou={person.id === userId} />
                {canPick && <button type="button" className="primary" onClick={() => send({ type: "draft", userId: person.id })}>Draft</button>}
              </li>
            ))}
          </ul>
        )}
        {isHost ? <>
          <button type="button" className="primary ts-big" onClick={() => send({ type: "begin" })}>Start game</button>
          <p className="muted">You can start at any point; each team needs at least two players.</p>
          <button type="button" onClick={() => send({ type: "abort" })}>Back to lobby</button>
        </> : <p className="muted">{snapshot.host.name} starts the game.</p>}
      </section>
    </Setup>
  );
}
