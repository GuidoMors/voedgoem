import { useCallback, useEffect, useState } from "react";
import { adoptOldSession, api, ApiError } from "./api";
import { DisplayQr } from "./components/DisplayQr";
import { HistoryContext } from "./components/HistoryPanel";
import { ChatPanel } from "./components/ChatPanel";
import { Modal } from "./components/Modal";
import { useHubChat } from "./useHubChat";
import { Avatar } from "./avatar/Avatar";
import { defaultAvatar } from "./avatar/model";
import { AdminPage } from "./pages/AdminPage";
import { AuthPage } from "./pages/AuthPage";
import { HubPage } from "./pages/HubPage";
import { LobbyPage } from "./pages/LobbyPage";
import { ProfilePage } from "./pages/ProfilePage";
import { StatsPage } from "./pages/StatsPage";
import { gameFaviconUrl } from "./gameFavicon";
import { EndButtons, type AfterGame } from "./games/tetris/EndButtons";
import { NavIcon } from "./games/dworf/icons";
import { RulebookView } from "./games/kin/Rulebook";
import { RULEBOOK_EVENT, type RulebookJump } from "./games/kin/Cards";
import { useWakeLock } from "./useWakeLock";
import type { User } from "./types";

const readHash = () => window.location.hash.replace(/^#/, "") || "/";
type BotControlOption = { id: string; username: string };

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [route, setRoute] = useState(readHash());
  const [menuOpen, setMenuOpen] = useState(false);
  const [modal, setModal] = useState<"stats" | "history" | "chat" | "admin" | "profile" | "rulebook" | null>(null);
  const [hasHistory, setHasHistory] = useState(false);
  const [lobbyGame, setLobbyGame] = useState<string | null>(null);
  const [kinStarted, setKinStarted] = useState(false);
  const [cookaloorPlaying, setCookaloorPlaying] = useState(false);
  const [botControlOptions, setBotControlOptions] = useState<BotControlOption[]>([]);
  const [controlledBotId, setControlledBotId] = useState<string | null>(null);
  const [endGameAction, setEndGameAction] = useState<((next?: AfterGame) => void) | null>(null);
  const [returnToLobbyAction, setReturnToLobbyAction] = useState<(() => void) | null>(null);
  const [isHost, setIsHost] = useState(false);
  const [confirmStop, setConfirmStop] = useState(false);
  const closeConfirmStop = useCallback(() => setConfirmStop(false), []);
  const [topbarCollapsed, setTopbarCollapsed] = useState(true);
  const [statsGame, setStatsGame] = useState<string | null>(null);
  const closeModal = useCallback(() => setModal(null), []);
  const [rulebookJump, setRulebookJump] = useState<RulebookJump | undefined>();
  const lobbyMatch = route.match(/^\/lobby\/([A-Za-z0-9_-]+)$/);
  useWakeLock(!!lobbyMatch);
  const updateBotControlOptions = useCallback((bots: BotControlOption[]) => {
    setBotControlOptions(previous => previous.length === bots.length &&
      previous.every((bot, index) => bot.id === bots[index].id && bot.username === bots[index].username)
      ? previous
      : bots);
  }, []);
  useEffect(() => {
    if (lobbyGame === "cookaloor" && controlledBotId && !botControlOptions.some(bot => bot.id === controlledBotId)) setControlledBotId(null);
  }, [botControlOptions, controlledBotId, lobbyGame]);
  useEffect(() => {
    const onJump = (event: Event) => {
      setRulebookJump({ ...(event as CustomEvent<RulebookJump>).detail, n: Date.now() });
      setModal("rulebook");
    };
    window.addEventListener(RULEBOOK_EVENT, onJump);
    return () => window.removeEventListener(RULEBOOK_EVENT, onJump);
  }, []);
  const updateLobbyGame = useCallback((game: string | null, playing = false, endGame: ((next?: AfterGame) => void) | null = null, returnToLobby: (() => void) | null = null, isHost = false) => {
    setLobbyGame(game);
    setIsHost(isHost);
    setKinStarted(game === "kin" && playing);
    setCookaloorPlaying(game === "cookaloor" && playing);
    setEndGameAction(() => endGame);
    if (!endGame) setConfirmStop(false);
    setReturnToLobbyAction(() => returnToLobby);
    if (game !== "cookaloor" || !playing) {
      setBotControlOptions([]);
      if (game === null || game === "cookaloor") setControlledBotId(null);
    }
  }, []);
  useEffect(() => {
    setTopbarCollapsed(true);
    setMenuOpen(false);
  }, [kinStarted, cookaloorPlaying]);

  useEffect(() => {
    const onHash = () => { setRoute(readHash()); setMenuOpen(false); setModal(null); };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!icon) return;
    const inLobby = /^\/lobby\/[A-Za-z0-9_-]+$/.test(route);
    icon.href = (inLobby && lobbyGame ? gameFaviconUrl(lobbyGame) : undefined) ?? "/favicons/voedgoem.ico";
  }, [lobbyGame, route]);

  useEffect(() => {
    document.title = lobbyGame === "waar-ligt-dat-land" ? "Plenet" : "voedgoem";
  }, [lobbyGame]);

  useEffect(() => {
    adoptOldSession().then(() => api<{ user: User }>("/api/auth/me")).then(result => setUser(result.user)).catch(() => undefined).finally(() => setLoading(false));
  }, []);

  // CommonTime shares this login, so signing in or out there should show here when the player returns.
  const userId = user?.id ?? null;
  useEffect(() => {
    if (loading) return;
    const recheck = async () => {
      if (document.visibilityState !== "visible") return;
      let current: User | null = null;
      try {
        current = (await api<{ user: User }>("/api/auth/me")).user;
      } catch (error) {
        if (!(error instanceof ApiError && error.status === 401)) return;
      }
      if ((current?.id ?? null) === userId) return;
      if (userId) window.location.reload();
      else setUser(current);
    };
    document.addEventListener("visibilitychange", recheck);
    return () => document.removeEventListener("visibilitychange", recheck);
  }, [loading, userId]);

  const logout = useCallback(async () => {
    await api("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    setUser(null);
    window.location.hash = "#/";
  }, []);

  if (loading) return <div className="auth-screen"><p className="muted">Loading…</p></div>;
  if (!user) return <AuthPage onAuthenticated={setUser} />;

  const inGame = !!lobbyMatch;
  const onProfile = route === "/profile";
  const openModal = (event: React.MouseEvent, name: "stats" | "history" | "chat" | "admin" | "profile" | "rulebook") => {
    event.preventDefault();
    if (name === "stats") setStatsGame(inGame ? lobbyGame : null);
    setModal(name);
    setMenuOpen(false);
    if ((kinStarted || cookaloorPlaying) && window.matchMedia("(max-width: 700px), (pointer: coarse) and (hover: none)").matches) setTopbarCollapsed(true);
  };

  const inDworf = inGame && lobbyGame === "dworf";
  const endGameButton = endGameAction && (inDworf
    ? <button type="button" className="dworf-quit" onClick={() => setConfirmStop(true)}>Quit</button>
    : lobbyGame === "tetris"
    ? <button type="button" onClick={() => { setConfirmStop(true); setMenuOpen(false); }}>Stop game</button>
    : <button type="button" className={lobbyGame === "cookaloor" ? "cookaloor-end-game" : "droew-end-game"} onClick={() => { if (window.confirm("End this game early?")) endGameAction(); }}>End game</button>);
  const replaceLeaveGame = inGame && endGameAction !== null &&
    (lobbyGame === "tetris" || inDworf ? isHost : user.isAdmin && (cookaloorPlaying || lobbyGame === "droewgoem"));
  const showBotControl = inGame && lobbyGame === "cookaloor" && cookaloorPlaying && user.isAdmin && botControlOptions.length > 0;
  const topbarToggle = (kinStarted || cookaloorPlaying) && <button type="button" className={kinStarted ? "kin-topbar-toggle" : "cookaloor-topbar-toggle"} aria-label={`${topbarCollapsed ? "Show" : "Hide"} site menu`} aria-expanded={!topbarCollapsed} aria-controls="site-topbar" onClick={() => setTopbarCollapsed(value => !value)}><span className="topbar-toggle-arrow" aria-hidden="true">{topbarCollapsed ? "▼" : "▲"}</span><span className="topbar-toggle-burger" aria-hidden="true">{topbarCollapsed ? "☰" : "✕"}</span></button>;
  const topbar = (
    <header id="site-topbar" className={`topbar${kinStarted ? ` kin-topbar${topbarCollapsed ? " collapsed" : ""}` : ""}${cookaloorPlaying ? ` cookaloor-topbar${topbarCollapsed ? " collapsed" : ""}` : ""}`} inert={(kinStarted || cookaloorPlaying) && topbarCollapsed}>
      <a className="brand" href="#/" onClick={event => inGame && event.preventDefault()}>voedgoem</a>
      <div id="wordle-theme-slot" />
      <div id="werewolves-rules-slot" />
      <div id="werewolves-bots-slot" />
      <button type="button" className="burger" aria-label="Menu" aria-expanded={menuOpen} aria-controls="site-menu" onClick={() => setMenuOpen(open => !open)}>{menuOpen ? "✕" : "☰"}</button>
      <div id="site-menu" className={`menu ${menuOpen ? "open" : ""}`}>
      <nav>
        {!user.isDisplay && <a href="#/stats" onClick={event => openModal(event, "stats")}>{inDworf && <NavIcon name="stats" />}Statistics</a>}
        {hasHistory && <a href="#/history" onClick={event => openModal(event, "history")}>{inDworf && <NavIcon name="history" />}History</a>}
        {!user.isDisplay && <a href="#/chat" onClick={event => openModal(event, "chat")}>{inDworf && <NavIcon name="chat" />}Chat</a>}
        {inGame && lobbyGame === "kin" && <a href="#/rulebook" onClick={event => openModal(event, "rulebook")}>Rulebook</a>}
        {!replaceLeaveGame && lobbyGame !== "droewgoem" && endGameButton}
        {user.isAdmin && <a href="#/admin" onClick={event => openModal(event, "admin")}>{inDworf && <NavIcon name="admin" />}Admin</a>}
        {showBotControl && <label className="topbar-bot-control">
          <span>Control bot</span>
          <select aria-label="Control bot" value={controlledBotId ?? ""} onChange={event => setControlledBotId(event.target.value || null)}>
            <option value="">You</option>
            {botControlOptions.map(bot => <option key={bot.id} value={bot.id}>{bot.username}</option>)}
          </select>
        </label>}
        <div id="thirtyone-host-slot" />
        <div id="dworf-host-slot" />
        <div id="kin-host-slot" />
        <div id="pass-time-host-slot" />
        <div id="cookaloor-bot-slot" />
        <div id="droewgoem-host-slot" />
        <div id="plenet-language-slot" />
        <div id="wordle-name-slot" />
      </nav>
      <div id="wordle-host-slot" />
      <div className="who">
        {user.isDisplay
          ? <span className="pill">display</span>
          : <a className={`profile-link ${onProfile ? "active" : ""}`} href="#/profile" title="Edit profile" onClick={event => openModal(event, "profile")}><Avatar avatar={user.avatar ?? defaultAvatar(user.id)} size={34} />{user.username}</a>}
        {lobbyGame === "droewgoem" && !replaceLeaveGame && endGameButton}
        {returnToLobbyAction ? <button type="button" onClick={returnToLobbyAction}>Return to lobby</button>
          : replaceLeaveGame ? endGameButton : inGame ? <a className="button" href="#/">Leave</a> : <button onClick={() => void logout()}>Sign out</button>}
      </div>
      <div id="werewolves-host-slot" />
      </div>
    </header>
  );

  return (
    <div className="shell">
      {user.isDisplay && <DisplayQr url={window.location.href} />}
      {cookaloorPlaying ? (
        <div className={`cookaloor-topbar-panel${topbarCollapsed ? " collapsed" : ""}`}>
          {topbar}
          {topbarToggle}
        </div>
      ) : <>{topbarToggle}{topbar}</>}
      <main>
        <HistoryContext.Provider value={{ open: modal === "history", setAvailable: setHasHistory, close: closeModal }}>
        {onProfile && !user.isDisplay ? <ProfilePage user={user} onSaved={setUser} /> : lobbyMatch ? <LobbyPage
          key={lobbyMatch[1]}
          lobbyId={lobbyMatch[1]}
          user={user}
          onGameChange={updateLobbyGame}
          chatOpen={modal === "chat"}
          onChatClose={closeModal}
          controlledBotId={controlledBotId}
          onControlledBotChange={setControlledBotId}
          onBotControlOptionsChange={updateBotControlOptions}
        /> : <HubPage user={user} />}
        </HistoryContext.Provider>
      </main>
      {modal === "chat" && !inGame && !user.isDisplay && <HubChatModal onClose={closeModal} />}
      {modal === "stats" && !user.isDisplay && <Modal title="Statistics" headSlot onClose={closeModal} gameTheme={statsGame}><StatsPage userId={user.id} defaultGame={inGame ? lobbyGame : null} onGameChange={setStatsGame} /></Modal>}
      {confirmStop && endGameAction && inDworf && <Modal title="Quit this game?" onClose={closeConfirmStop} themeGame={lobbyGame} className="confirm-modal dworf-quit-modal">
        <p>The game stops for everyone and all players go back to the lobby. This round won't be finished.</p>
        <div className="dworf-quit-actions">
          <button type="button" className="dworf-big" autoFocus onClick={closeConfirmStop}>Keep playing</button>
          <button type="button" className="dworf-big quit" onClick={() => { endGameAction(); closeConfirmStop(); }}>Quit to lobby</button>
        </div>
      </Modal>}
      {confirmStop && endGameAction && !inDworf && <Modal title="Are you sure?" onClose={closeConfirmStop} themeGame={lobbyGame} className="confirm-modal">
        <p>This stops the game for everyone. It won't be saved.</p>
        <EndButtons onChoose={next => { endGameAction(next); closeConfirmStop(); }} onCancel={closeConfirmStop} />
      </Modal>}
      {modal === "admin" && user.isAdmin && <Modal title="Admin" onClose={closeModal} themeGame={inGame ? lobbyGame : null} className="admin-modal"><AdminPage /></Modal>}
      {modal === "rulebook" && inGame && lobbyGame === "kin" && <Modal title="❖ Kin Rulebook" onClose={closeModal} wide themeGame="kin" className="rulebook-modal"><RulebookView jump={rulebookJump} /></Modal>}
      {modal === "profile" && !user.isDisplay && <Modal title="Your profile" onClose={closeModal}><ProfilePage user={user} onSaved={setUser} /></Modal>}
    </div>
  );
}

function HubChatModal({ onClose }: { onClose: () => void }) {
  const { messages, status, error, send } = useHubChat();
  return <Modal title="Hub chat" onClose={onClose} wide className="chat-modal"><ChatPanel messages={messages} status={status} error={error} onSend={send} /></Modal>;
}
