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
import { OWN_STATS_LOOK } from "./games/registry";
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
  const [lobbyPlaying, setLobbyPlaying] = useState(false);
  const [returnToLobbyAction, setReturnToLobbyAction] = useState<(() => void) | null>(null);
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
  const updateLobbyGame = useCallback((game: string | null, playing = false, returnToLobby: (() => void) | null = null) => {
    setLobbyGame(game);
    setLobbyPlaying(playing);
    setKinStarted(game === "kin" && playing);
    setCookaloorPlaying(game === "cookaloor" && playing);
    setReturnToLobbyAction(() => returnToLobby);
    if (game !== "cookaloor" || !playing) {
      setBotControlOptions([]);
      if (game === null || game === "cookaloor") setControlledBotId(null);
    }
  }, []);
  useEffect(() => {
    setTopbarCollapsed(true);
    setMenuOpen(false);
  }, [lobbyGame, lobbyPlaying]);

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
  // In these games the top bar folds away behind a button; each game styles its own.
  const foldingGame = kinStarted ? "kin" : cookaloorPlaying ? "cookaloor" : inGame && (lobbyGame === "werewolves" || lobbyGame === "pass-time" || lobbyGame === "droewgoem") ? lobbyGame : null;
  const openModal = (event: React.MouseEvent, name: "stats" | "history" | "chat" | "admin" | "profile" | "rulebook") => {
    event.preventDefault();
    if (name === "stats") setStatsGame(inGame ? lobbyGame : null);
    setModal(name);
    setMenuOpen(false);
    if (foldingGame && window.matchMedia("(max-width: 700px), (pointer: coarse) and (hover: none)").matches) setTopbarCollapsed(true);
  };

  const showBotControl = inGame && lobbyGame === "cookaloor" && cookaloorPlaying && user.isAdmin && botControlOptions.length > 0;
  const topbarToggle = foldingGame && <button type="button" className={`${foldingGame}-topbar-toggle`} aria-label={`${topbarCollapsed ? "Show" : "Hide"} site menu`} aria-expanded={!topbarCollapsed} aria-controls="site-topbar" onClick={() => setTopbarCollapsed(value => !value)}><span className="topbar-toggle-arrow" aria-hidden="true">{topbarCollapsed ? "▼" : "▲"}</span><span className="topbar-toggle-burger" aria-hidden="true">{topbarCollapsed ? "☰" : "✕"}</span></button>;
  const topbar = (
    <header id="site-topbar" className={`topbar${foldingGame ? ` ${foldingGame}-topbar${topbarCollapsed ? " collapsed" : ""}` : ""}`} inert={!!foldingGame && topbarCollapsed}>
      <a className="brand" href="#/" onClick={event => inGame && event.preventDefault()}>voedgoem</a>
      <div id="wordle-theme-slot" />
      <div id="werewolves-rules-slot" />
      <button type="button" className="burger" aria-label="Menu" aria-expanded={menuOpen} aria-controls="site-menu" onClick={() => setMenuOpen(open => !open)}>{menuOpen ? "✕" : "☰"}</button>
      <div id="site-menu" className={`menu ${menuOpen ? "open" : ""}`}>
      <nav>
        {!user.isDisplay && <a href="#/stats" onClick={event => openModal(event, "stats")}>Statistics</a>}
        {hasHistory && <a href="#/history" onClick={event => openModal(event, "history")}>History</a>}
        {!user.isDisplay && <a href="#/chat" onClick={event => openModal(event, "chat")}>Chat</a>}
        {inGame && lobbyGame === "kin" && <a href="#/rulebook" onClick={event => openModal(event, "rulebook")}>Rulebook</a>}
        {user.isAdmin && <a href="#/admin" onClick={event => openModal(event, "admin")}>Admin</a>}
        <div id="host-slot" />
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
        <div id="droewgoem-host-slot" />
        <div id="plenet-language-slot" />
        <div id="wordle-name-slot" />
      </nav>
      <div className="who">
        {user.isDisplay
          ? <span className="pill">display</span>
          : <a className={`profile-link ${onProfile ? "active" : ""}`} href="#/profile" title="Edit profile" onClick={event => openModal(event, "profile")}><Avatar avatar={user.avatar ?? defaultAvatar(user.id)} size={34} />{user.username}</a>}
        {returnToLobbyAction ? <button type="button" onClick={returnToLobbyAction}>Return to lobby</button>
          : inGame ? <a className="button" href="#/">Leave</a> : <button onClick={() => void logout()}>Sign out</button>}
      </div>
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
      {modal === "stats" && !user.isDisplay && <Modal title="Statistics" headSlot onClose={closeModal} gameTheme={statsGame} className={statsGame && OWN_STATS_LOOK.has(statsGame) ? "stats-own-look" : ""}><StatsPage userId={user.id} defaultGame={inGame ? lobbyGame : null} onGameChange={setStatsGame} /></Modal>}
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
