import { useCallback, useEffect, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { AvatarsContext, Person } from "../avatar/Avatar";
import { ChatPanel } from "../components/ChatPanel";
import { GameLobby } from "../games/registry";
import { DroewChat } from "../games/droewgoem/Chat";
import { DroewHostMenu } from "../games/droewgoem/HostMenu";
import type { AfterGame } from "../games/tetris/EndButtons";
import type { Send } from "../games/types";
import { useLobbyConnection } from "../useLobbyConnection";
import { Modal } from "../components/Modal";
import type { LobbySnapshot, User } from "../types";

function getTurnBotId(snapshot: LobbySnapshot): string | null {
  const botIds = new Set(snapshot.bots.map(bot => bot.id));

  // Keep each game's bot-turn handling in its own case.
  switch (snapshot.game) {
    case "blokus":
      return snapshot.phase === "playing" && snapshot.turn && botIds.has(snapshot.turn) ? snapshot.turn : null;
    case "dworf":
      return snapshot.phase === "playing" && snapshot.turnId && botIds.has(snapshot.turnId) ? snapshot.turnId : null;
    case "thirtyone": {
      if (snapshot.phase !== "playing") return null;
      const judging = snapshot.turnPhase === "running" && snapshot.judgeAt !== null && snapshot.now >= snapshot.judgeAt;
      const turnPlayerId = judging ? snapshot.judge?.id : snapshot.describer?.id;
      return turnPlayerId && botIds.has(turnPlayerId) ? turnPlayerId : null;
    }
    case "codenames": {
      if (snapshot.phase !== "playing") return null;
      const role = snapshot.clue ? "operative" : "spymaster";
      return snapshot.seats.find(seat => botIds.has(seat.id) && seat.team === snapshot.turn && seat.role === role)?.id ?? null;
    }
    case "cookaloor":
      return null;
    case "droewgoem": {
      if (snapshot.mode === "rounds") return snapshot.drawerId && botIds.has(snapshot.drawerId) ? snapshot.drawerId : null;
      if (snapshot.phase !== "playing") return null;
      return snapshot.bots.find(bot => {
        const view = snapshot.botViews?.[bot.id];
        if (snapshot.step === "select") {
          const selection = view?.selection;
          return !!selection && typeof selection === "object" && "choices" in selection &&
            Array.isArray(selection.choices) && selection.choices.length > 0;
        }
        const telephone = view?.telephone;
        if (!telephone || typeof telephone !== "object" || !("draft" in telephone)) return false;
        const draft = telephone.draft;
        return !!draft && typeof draft === "object" && "done" in draft && draft.done === false;
      })?.id ?? null;
    }
    case "tetris":
      return null;
    case "werewolves":
      return null;
    case "wordle-pvp":
      return null;
    case "waar-ligt-dat-land": {
      if (snapshot.phase !== "playing") return null;
      const actingPlayerId = snapshot.step === "answer" ? snapshot.reviewerId : snapshot.activePlayerId;
      return actingPlayerId && botIds.has(actingPlayerId) ? actingPlayerId : null;
    }
    case "pass-time":
      return snapshot.phase === "playing" && snapshot.gameStep === "cards" && botIds.has(snapshot.currentPlayerId ?? "")
        ? snapshot.currentPlayerId
        : null;
    case "kin": {
      const turn = snapshot.world?.play?.turn ?? snapshot.world?.turn;
      return turn && botIds.has(turn) ? turn : null;
    }
  }
}

export function LobbyPage({ lobbyId, user, onGameChange, chatOpen, onChatClose, controlledBotId, onControlledBotChange, onBotControlOptionsChange }: {
  lobbyId: string;
  user: User;
  onGameChange: (game: string | null, started?: boolean, endGame?: ((next?: AfterGame) => void) | null, returnToLobby?: (() => void) | null, isHost?: boolean) => void;
  chatOpen: boolean;
  onChatClose: () => void;
  controlledBotId: string | null;
  onControlledBotChange: (botId: string | null) => void;
  onBotControlOptionsChange: (bots: { id: string; username: string }[]) => void;
}) {
  const { snapshot, status, send, notice, drawingError, avatars, chatMessages, passwordRequired, submitPassword } = useLobbyConnection(lobbyId);
  const [password, setPassword] = useState("");
  const [botPanelOpen, setBotPanelOpen] = useState(false);

  const joinWithPassword = (event: FormEvent) => {
    event.preventDefault();
    submitPassword(password);
    setPassword("");
  };

  const gameId = snapshot?.game;
  const playing = !!snapshot && snapshot.phase === "playing";
  useEffect(() => {
    if (!snapshot) return;
    const bots = user.isAdmin && snapshot.game === "cookaloor" && snapshot.phase === "playing"
      ? snapshot.bots.filter(bot => snapshot.players.some(player => player.id === bot.id))
      : [];
    onBotControlOptionsChange(bots.map(({ id, username }) => ({ id, username })));
  }, [snapshot, user.isAdmin, onBotControlOptionsChange]);
  // Dworf: only the host can quit the game for everyone, also when someone else is an admin.
  const dworfHost = snapshot?.game === "dworf" && snapshot.host.id === user.id && !user.isDisplay;
  const endGame = useCallback((next?: AfterGame) => {
    if (dworfHost && snapshot?.phase === "playing") { send({ type: "abort" }); return; }
    if ((snapshot?.game === "cookaloor" || (snapshot?.game === "tetris" && !user.isDisplay) || (snapshot?.game === "droewgoem" && !user.isDisplay)) &&
        snapshot.phase === "playing" && (snapshot.host.id === user.id || user.isAdmin)) {
      send({ type: snapshot.game === "tetris" ? next ?? "exit" : "abort" });
    }
  }, [snapshot?.game, snapshot?.phase, snapshot?.host.id, user.id, user.isAdmin, user.isDisplay, dworfHost, send]);
  const hasEndGame = (dworfHost && playing) || (snapshot?.game === "cookaloor" || (snapshot?.game === "tetris" && !user.isDisplay) || (snapshot?.game === "droewgoem" && (snapshot.step !== "error" || user.isAdmin) && !user.isDisplay)) &&
    snapshot.phase === "playing" && (snapshot.host.id === user.id || user.isAdmin);
  const isHost = snapshot?.host.id === user.id;
  const canReturnToLobby = snapshot?.game === "droewgoem" && snapshot.phase === "results" && snapshot.mode === "rounds" &&
    (snapshot.host.id === user.id || user.isAdmin) && !user.isDisplay;
  const returnToLobby = useCallback(() => {
    if (canReturnToLobby) send({ type: "exit" });
  }, [canReturnToLobby, send]);
  useEffect(() => {
    onGameChange(gameId ?? null, playing, hasEndGame ? endGame : null, canReturnToLobby ? returnToLobby : null, isHost);
    if (!gameId) return;
    document.body.dataset.game = gameId;
    return () => { delete document.body.dataset.game; onGameChange(null, false, null); };
  }, [gameId, playing, hasEndGame, endGame, canReturnToLobby, returnToLobby, isHost, onGameChange]);
  const droewPlaying = snapshot?.game === "droewgoem" && snapshot.phase === "playing" && snapshot.step !== "error";
  const droewRoundsResults = snapshot?.game === "droewgoem" && snapshot.phase === "results" && snapshot.mode === "rounds";
  useEffect(() => {
    if (!droewPlaying) return;
    document.body.dataset.droewPlaying = "true";
    const header = document.getElementById("site-topbar");
    const update = () => document.body.style.setProperty("--droew-top", `${header?.getBoundingClientRect().bottom ?? 0}px`);
    update();
    const observer = new ResizeObserver(update);
    if (header) observer.observe(header);
    window.addEventListener("resize", update);
    return () => {
      delete document.body.dataset.droewPlaying;
      document.body.style.removeProperty("--droew-top");
      observer.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [droewPlaying]);

  const sendAsBot = useCallback<Send>(message => {
    if (controlledBotId && !user.isDisplay) {
      if (message.type === "bot:forcePass") send({ ...message, botId: controlledBotId });
      else send({ type: "bot:act", botId: controlledBotId, message });
    }
  }, [controlledBotId, send, user.isDisplay]);
  const sendReadOnly = useCallback<Send>(message => {
    if (message.type === "drawing:load" || message.type === "drawing:chunk" || message.type === "drawing:cancel") send(message);
  }, [send]);

  if (status === "closed") {
    return <div className="page"><p className="error">{notice ?? "This lobby no longer exists or could not be joined."}</p><a className="button" href="#/">Back to hub</a></div>;
  }
  if (passwordRequired) {
    return (
      <div className="page lobby-password-screen">
        <section className="card auth-card lobby-password-card">
          <h1>Lobby password</h1>
          <p className="muted">Enter the password to join {snapshot?.name ?? "this lobby"}.</p>
          {notice && <p className="error">{notice}</p>}
          <form onSubmit={joinWithPassword}>
            <label>Password<input type="password" value={password} onChange={event => setPassword(event.target.value)} maxLength={128} autoComplete="current-password" autoFocus required /></label>
            <div className="lobby-password-actions">
              <button className="primary" type="submit">Join lobby</button>
              <a className="button" href="#/">Back to hub</a>
            </div>
          </form>
        </section>
      </div>
    );
  }
  if (!snapshot) return <div className="page"><p className="muted">{status === "reconnecting" ? "Reconnecting to lobby…" : "Connecting to lobby…"}</p>{notice && <p className="error">{notice}</p>}<a className="button" href="#/">Back to hub</a></div>;

  const bot = snapshot.bots.find(item => item.id === controlledBotId);
  const botView = bot && snapshot.botViews?.[bot.id];
  const acting = !!bot && !!botView;
  const view = acting ? ({ ...snapshot, ...botView } as LobbySnapshot) : snapshot;
  const chatStatus = status === "open" ? undefined : status === "connecting" ? "Connecting…" : "Reconnecting…";
  const turnBotId = getTurnBotId(snapshot);
  const supportsAutopilot = snapshot.game !== "waar-ligt-dat-land" && snapshot.game !== "droewgoem";
  // 31 Seconds, Dworf, Pass Time and Droewgoem keep the test bots in their Host controls menu, which is already the collapsed toggle.
  const botsInHostMenu = snapshot.game === "thirtyone" || snapshot.game === "dworf" || snapshot.game === "pass-time" || snapshot.game === "droewgoem";
  const thirtyoneStarted = snapshot.game === "thirtyone" && (snapshot.phase === "playing" || snapshot.phase === "results");
  // Cookaloor opens the test bots from the top bar, next to the other site links.
  const cookaloorLobby = snapshot.game === "cookaloor" && !playing;
  const botSlot = cookaloorLobby ? document.getElementById("cookaloor-bot-slot") : null;
  const droewHostSlot = snapshot.game === "droewgoem" ? document.getElementById("droewgoem-host-slot") : null;

  const botControls = user.isAdmin && (snapshot.phase === "lobby" || droewPlaying || snapshot.bots.length > 0) && (
        <section className="card bot-panel">
          <div className="row between bot-panel-header">
            {botsInHostMenu ? <h2>Test bots</h2> : <button type="button" className="bot-panel-toggle" aria-expanded={botPanelOpen} aria-controls="test-bots-content" onClick={() => setBotPanelOpen(open => !open)}>
              <span>Test bots</span>
              <span aria-hidden="true">{botPanelOpen ? "▲" : "▼"}</span>
            </button>}
          </div>
          {(botPanelOpen || botsInHostMenu) && <div id="test-bots-content" className="bot-panel-content">
            <div className="row bot-panel-actions">
              <button disabled={!turnBotId || controlledBotId === turnBotId} onClick={() => turnBotId && onControlledBotChange(turnBotId)}>Control bot whose turn it is</button>
              <button className={snapshot.autoBots ? "primary" : ""} disabled={snapshot.bots.length === 0 || !supportsAutopilot} title={!supportsAutopilot ? "Autopilot is not supported for this game." : undefined} onClick={() => send({ type: "bot:auto", enabled: !snapshot.autoBots })}>{supportsAutopilot ? snapshot.autoBots ? "Autopilot on" : "Autopilot off" : "Autopilot unavailable"}</button>
              <button disabled={snapshot.bots.length === 0 || snapshot.phase !== "lobby"} onClick={() => send({ type: "bot:join" })}>Bots join game</button>
              <button onClick={() => send({ type: "bot:add" })}>Add bot</button>
            </div>
            {snapshot.bots.length === 0 ? <p className="muted small">Add bots to test this game alone. You can play as any bot.</p> : (
              <ul className="names">
                <li className="row between">
                  <Person id={user.id} name={`You (${user.username})`} />
                  <button className={!acting ? "primary" : ""} disabled={!acting} onClick={() => onControlledBotChange(null)}>{acting ? "Play as me" : "Playing"}</button>
                </li>
                {snapshot.bots.map(item => (
                  <li key={item.id} className="row between">
                    <Person id={item.id} name={item.username} />
                    <span className="row">
                      {snapshot.game === "kin" && <>
                        <span className="small">{item.forcePass !== false ? "Force pass enabled" : "Normal play"}</span>
                        <button aria-pressed={item.forcePass !== false} title="Enabling passes this bot's current turn; Autopilot handles its later turns." onClick={() => send({ type: "bot:forcePass", botId: item.id, enabled: item.forcePass === false })}>{item.forcePass !== false ? "Disable force pass" : "Enable force pass"}</button>
                      </>}
                      <button className={controlledBotId === item.id ? "primary" : ""} disabled={controlledBotId === item.id} onClick={() => onControlledBotChange(item.id)}>{controlledBotId === item.id ? "Playing" : "Control"}</button>
                      <button className="danger" onClick={() => { if (controlledBotId === item.id) onControlledBotChange(null); send({ type: "bot:remove", botId: item.id }); }}>Remove</button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {!supportsAutopilot && snapshot.bots.length > 0 && <p className="muted small">{snapshot.game === "droewgoem" ? "Autopilot drawing and guessing are unavailable; control bots manually." : "Autopilot is unavailable because trivia answers require a player to judge them."}</p>}
          </div>}
        </section>
      );

  return (
    <AvatarsContext.Provider value={avatars}>
    <div className="page">
          {snapshot.game !== "droewgoem" && snapshot.game !== "codenames" && snapshot.game !== "werewolves" && snapshot.game !== "dworf" && snapshot.game !== "pass-time" && snapshot.game !== "wordle-pvp" && snapshot.game !== "cookaloor" && !thirtyoneStarted && <div className="row between">
            <h1>{snapshot.name}</h1>
            <div className="row lobby-head-right">
              <span className="host-tag">Hosted by {snapshot.host.name}{status === "reconnecting" && " · reconnecting…"}</span>
              <div id="lobby-head-actions" className="lobby-head-actions" />
            </div>
          </div>}
          {(snapshot.game === "droewgoem" || snapshot.game === "codenames" || snapshot.game === "werewolves" || snapshot.game === "dworf" || snapshot.game === "pass-time" || snapshot.game === "wordle-pvp" || cookaloorLobby || thirtyoneStarted) && status !== "open" && <p className="lobby-notice" role="status">Reconnecting…</p>}
          {notice && <p className="error lobby-notice" role="alert">{notice}</p>}
          {acting && !droewRoundsResults && <p className="cn-status">Controlling <strong>{bot.username}</strong>. Everything you do is done as this bot.</p>}
          <GameLobby
            key={acting ? bot.id : "me"}
            lobbyId={lobbyId}
            snapshot={view}
            userId={acting ? bot.id : user.id}
            isHost={acting ? false : snapshot.host.id === user.id}
            isAdmin={!acting && user.isAdmin}
            isDisplay={user.isDisplay}
            connected={status === "open"}
            drawingError={drawingError}
            send={user.isDisplay ? sendReadOnly : acting ? sendAsBot : send}
            hostControls={snapshot.game === "kin" && !user.isDisplay && (snapshot.host.id === user.id || user.isAdmin) ? <>
              <section className="card host-controls-panel">
                <h2>Host controls &amp; rules</h2>
                <button disabled={snapshot.host.id !== user.id} onClick={() => window.confirm("Return to the lobby and discard this game?") && send({ type: "abort" })}>Back to lobby</button>
                {snapshot.host.id !== user.id && <p className="muted small">Only the host can return the game to the lobby.</p>}
              </section>
              {botControls}
            </> : snapshot.game === "codenames" || snapshot.game === "werewolves" || botsInHostMenu ? botControls || undefined : undefined}
          />
          {chatOpen && !user.isDisplay && <Modal title="Chat" onClose={onChatClose} wide themeGame={gameId} className="chat-modal">{view.game === "droewgoem" && view.phase !== "lobby" && view.mode === "rounds"
            ? <DroewChat snapshot={view} username={acting ? bot.username : user.username} chat={chatMessages} status={chatStatus} error={notice} sendChat={text => send({ type: "chat:send", text })} send={acting ? sendAsBot : send} />
            : <ChatPanel username={user.username} messages={chatMessages} status={chatStatus} error={notice} onSend={text => send({ type: "chat:send", text })} />}</Modal>}
          {cookaloorLobby && botSlot
            ? createPortal(botControls, botSlot)
            : !(snapshot.game === "kin" && snapshot.world?.step === "done") && snapshot.game !== "codenames" && snapshot.game !== "werewolves" && snapshot.game !== "cookaloor" && !botsInHostMenu && botControls}
          {droewHostSlot && snapshot.game === "droewgoem" && createPortal(<DroewHostMenu snapshot={snapshot}
            userId={user.id} isHost={snapshot.host.id === user.id} isAdmin={user.isAdmin} isDisplay={user.isDisplay} send={send}>{botControls}</DroewHostMenu>, droewHostSlot)}
    </div>
    </AvatarsContext.Provider>
  );
}
