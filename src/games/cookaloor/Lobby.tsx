import { useContext, useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { api } from "../../api";
import { Avatar, AvatarsContext, Person } from "../../avatar/Avatar";
import { defaultAvatar, type AvatarView } from "../../avatar/model";
import { HostControlsTab } from "../../components/HostControlsTab";
import { KickButton } from "../../components/KickButton";
import type { GameLobbyProps } from "../types";
import type { CookaloorCardinalDirection, CookaloorDirection, CookaloorSnapshot } from "./types";
import { avatarBlockClip, isBlockingTile, itemLayerDepth, playerLayerDepth } from "./depth";
import { HeldItems } from "./HeldItems";
import { GroundStack } from "./GroundStack";
import { DispenserStack } from "./DispenserStack";
import { RecipeStack } from "./RecipeStack";
import { StartCountdown } from "./StartCountdown";
import { GameStatus } from "./GameStatus";
import { SubmissionEffect } from "./SubmissionEffect";

const TILE_IMAGES: Record<string, string> = {
  floor1: "floor_1.jpg", floorred: "floor_red_1.jpg", floorblue: "floor_blue_1.jpg", flooryellow: "floor_yellow_1.jpg",
  table1: "table_1.jpg", cuttingboard1: "cuttingboard_1.jpg", submitcounter1: "submitcounter_1.jpg",
  servingtray: "serving_tray.png", banbutton: "button.png",
  trash1: "trash_1.jpg", furnace1: "furnace_1.jpg", sink_bottom_1: "sink_bottom_1.jpg",
  sink_left_1: "sink_left_1.jpg", sink_right_1: "sink_right_1.jpg", sink_top_1: "sink_top_1.jpg"
};

const AVATAR_BODY_LAYERS = ["body"] as const;
const AVATAR_TOP_LAYERS = ["face-top", "hat"] as const;
const AVATAR_HAND_LAYERS = ["face-hands"] as const;

type CookaloorMovement = Record<CookaloorCardinalDirection, boolean>;
const SNAPSHOT_INTERVAL_MS = 100;
const SLIP_DURATION_TICKS = 56;
const IMPASTA_VISION_TILES = 8;

export function boardDirection(dx: number, dy: number): CookaloorDirection | null {
  if (dx === 0 && dy === 0) return null;
  const horizontal = Math.abs(dx) > Math.abs(dy) * (Math.SQRT2 - 1)
    ? dx < 0 ? "left" : "right" : null;
  const vertical = Math.abs(dy) > Math.abs(dx) * (Math.SQRT2 - 1)
    ? dy < 0 ? "up" : "down" : null;
  if (vertical && horizontal) return `${vertical}-${horizontal}`;
  return vertical ?? horizontal;
}

function boardMovement(direction: CookaloorDirection): CookaloorMovement {
  return {
    up: direction.startsWith("up"), down: direction.startsWith("down"),
    left: direction.endsWith("left"), right: direction.endsWith("right")
  };
}

function tileImage(tile: string) {
  if (tile.includes("dispenser")) {
    if (tile === "platedispenser1") return "/cookaloor/tiles/dispenser_plate_1.jpg";
    const names = ["tomato", "potato", "cheese", "cabbage", "bun", "meat", "cucumber", "sausage"];
    const name = names.find(candidate => tile.startsWith(candidate));
    if (name) return `/cookaloor/tiles/dispenser_${name}_1.jpg`;
  }
  return TILE_IMAGES[tile] ? `/cookaloor/tiles/${TILE_IMAGES[tile]}` : null;
}

interface KitchenHighScore {
  kitchenId: string;
  score: number;
  players: { id: string; username: string }[];
}

export function CooperativeHighScore({ score }: { score: KitchenHighScore | null }) {
  return score
    ? <p>High score: <strong>{score.score.toLocaleString()}</strong><br />By {score.players.map(player => player.username).join(", ")}</p>
    : <p className="muted">No cooperative high score yet.</p>;
}

function Waiting({ snapshot, userId, isHost, isAdmin, send }: GameLobbyProps<CookaloorSnapshot>) {
  const me = snapshot.players.find(player => player.id === userId);
  const full = snapshot.players.length >= snapshot.maxPlayers;
  const [tab, setTab] = useState<"game" | "spectators">("game");
  const [highScore, setHighScore] = useState<{ kitchenId: string; status: "loading" | "error" | "ready"; score: KitchenHighScore | null; error: string } | null>(null);
  const [highScoreRetry, setHighScoreRetry] = useState(0);
  useEffect(() => {
    if (snapshot.mode !== "cooperative" || tab !== "game") return;
    let active = true;
    let requestId = 0;
    const load = () => {
      const current = ++requestId;
      setHighScore(previous => previous?.kitchenId === snapshot.kitchenId && previous.status === "ready"
        ? previous : { kitchenId: snapshot.kitchenId, status: "loading", score: null, error: "" });
      api<{ scores: KitchenHighScore[] }>("/api/cookaloor/highscores")
        .then(({ scores }) => {
          if (active && current === requestId) {
            setHighScore({ kitchenId: snapshot.kitchenId, status: "ready", score: scores.find(score => score.kitchenId === snapshot.kitchenId) ?? null, error: "" });
          }
        })
        .catch((error: unknown) => {
          if (active && current === requestId) {
            setHighScore({ kitchenId: snapshot.kitchenId, status: "error", score: null, error: error instanceof Error ? error.message : String(error) });
          }
        });
    };
    load();
    window.addEventListener("focus", load);
    const timer = window.setInterval(() => { if (!document.hidden) load(); }, 30_000);
    return () => { active = false; window.removeEventListener("focus", load); window.clearInterval(timer); };
  }, [snapshot.mode, snapshot.kitchenId, tab, highScoreRetry]);
  const [timerMinutes, setTimerMinutes] = useState(String(snapshot.impastaDurationSeconds / 60));
  const [timerTouched, setTimerTouched] = useState(false);
  const timerDirty = useRef(false);
  const pendingTimerSeconds = useRef<number | null>(null);
  const minutes = Number(timerMinutes);
  const timerValid = /^\d+$/.test(timerMinutes) && Number.isInteger(minutes) && minutes >= 1 && minutes <= 30;
  useEffect(() => {
    if (pendingTimerSeconds.current !== null && pendingTimerSeconds.current !== snapshot.impastaDurationSeconds) return;
    pendingTimerSeconds.current = null;
    if (!timerDirty.current) {
      setTimerMinutes(String(snapshot.impastaDurationSeconds / 60));
      setTimerTouched(false);
    }
  }, [snapshot.impastaDurationSeconds]);
  const saveTimer = () => {
    setTimerTouched(true);
    if (!timerValid) return false;
    timerDirty.current = false;
    const seconds = minutes * 60;
    if (seconds !== (pendingTimerSeconds.current ?? snapshot.impastaDurationSeconds)) {
      pendingTimerSeconds.current = seconds;
      send({ type: "setImpastaDuration", seconds });
    }
    return true;
  };
  return (
    <>
      <div className="grid-2">
        <section className="card">
          <h2>Players <span className="pill">{snapshot.players.length}/{snapshot.maxPlayers}</span></h2>
          {snapshot.mode === "versus" ? (
            <div className="cookaloor-teams">
              {[1, 2].map(team => (
                <div key={team} className={`cookaloor-team team-${team}`}>
                  <strong>Team {team === 1 ? "Red" : "Blue"}</strong>
                  {snapshot.players.filter(player => player.team === team).map(player =>
                    <div className="row between" key={player.id}><Person id={player.id} name={player.username} isYou={player.id === userId} disconnected={!player.connected} /><KickButton id={player.id} name={player.username} isHost={isHost} isAdmin={isAdmin} send={send} /></div>
                  )}
                  {me?.team !== team && <button disabled={full && !me} onClick={() => send(me ? { type: "setTeam", team } : { type: "seat", team })}>{me ? "Switch team" : "Join team"}</button>}
                </div>
              ))}
            </div>
          ) : snapshot.players.length === 0 ? <p className="muted">Nobody has joined yet.</p> : (
            <ul className="names">{snapshot.players.map(player => <li className="row between" key={player.id}><Person id={player.id} name={player.username} isYou={player.id === userId} disconnected={!player.connected} /><KickButton id={player.id} name={player.username} isHost={isHost} isAdmin={isAdmin} send={send} /></li>)}</ul>
          )}
          {!me && snapshot.mode !== "versus" && <button className="primary" disabled={full} onClick={() => send({ type: "seat" })}>{full ? "Game is full" : "Join the kitchen"}</button>}
        </section>
        <section className="card">
          <div className="cookaloor-tabs" role="tablist" aria-label="Lobby information">
            <button type="button" role="tab" aria-selected={tab === "game"} className={tab === "game" ? "active" : ""} onClick={() => setTab("game")}>Game</button>
            <button type="button" role="tab" aria-selected={tab === "spectators"} className={tab === "spectators" ? "active" : ""} onClick={() => setTab("spectators")}>Spectators <span className="pill">{snapshot.spectators.length}</span></button>
          </div>
          {tab === "game" ? (
            <>
              <h2>Kitchen</h2>
              <img className="cookaloor-logo" src="/cookaloor/gameLogo_resized9.png" alt="Cookaloor" />
              <p><strong>{snapshot.kitchenName}</strong></p>
              {snapshot.mode === "cooperative" && (highScore?.kitchenId !== snapshot.kitchenId || highScore.status === "loading"
                ? <p className="muted">Loading high score...</p>
                : highScore.status === "error"
                  ? <p role="alert">Could not load high score: {highScore.error} <button type="button" onClick={() => setHighScoreRetry(value => value + 1)}>Retry</button></p>
                  : <CooperativeHighScore score={highScore.score} />)}
              <p className="muted">{snapshot.mode === "cooperative"
                ? "Cooperative: work together to cook as many recipes as you can!"
                : snapshot.mode === "versus"
                  ? "Versus: See which team of chefs can complete recipes the fastest!"
                  : "Impasta: Any one of the chefs can be an impasta."}</p>
              {!isHost && <p className="muted small">Waiting for {snapshot.host.name} to start the game.</p>}
            </>
          ) : (
            <>
              <h2>Spectators <span className="pill">{snapshot.spectators.length}</span></h2>
              {snapshot.spectators.length === 0
                ? <p className="muted">No spectators.</p>
                : <ul className="names">{snapshot.spectators.map(person => <li key={person.id}><Person id={person.id} name={person.username} isYou={person.id === userId} /></li>)}</ul>}
            </>
          )}
        </section>
      </div>
      {isHost && <HostControlsTab>
        <div className="host-actions">
          <label>Mode <select value={snapshot.mode} onChange={event => send({ type: "setMode", mode: event.target.value })}>
            <option value="cooperative">Cooperative</option><option value="versus">Versus</option><option value="impasta">Impasta</option>
          </select></label>
          <label>Kitchen <select value={snapshot.kitchenId} onChange={event => send({ type: "setKitchen", kitchenId: event.target.value })}>
            {snapshot.kitchens.map(kitchen => <option key={kitchen.id} value={kitchen.id}>{kitchen.name}</option>)}
          </select></label>
          {snapshot.mode === "impasta" && <label>Round timer (minutes) <input
            className="cookaloor-timer-input" type="number" min={1} max={30} step={1} inputMode="numeric"
            value={timerMinutes}
            aria-invalid={timerTouched && !timerValid ? true : undefined}
            aria-describedby={timerTouched && !timerValid ? "cookaloor-timer-error" : undefined}
            onChange={event => { timerDirty.current = true; setTimerMinutes(event.target.value); setTimerTouched(true); }}
            onBlur={saveTimer}
            onKeyDown={event => {
              if (event.key === "Enter") {
                event.preventDefault();
                event.currentTarget.blur();
              }
            }}
          /></label>}
          {snapshot.mode === "impasta" && timerTouched && !timerValid &&
            <p id="cookaloor-timer-error" className="error small" role="alert">Enter a whole number of minutes from 1 to 30.</p>}
          <button className="primary" disabled={snapshot.players.length < (snapshot.mode === "impasta" ? 3 : 1) || (snapshot.mode === "impasta" && !timerValid)} onClick={() => {
            if (snapshot.mode === "impasta" && !saveTimer()) return;
            send({ type: "start" });
          }}>
            {snapshot.mode === "impasta" ? "Start Impasta" : "Start Cookaloor"}
          </button>
          {snapshot.mode === "impasta" && snapshot.players.length < 3 && <p className="muted small">Impasta needs at least 3 chefs.</p>}
        </div>
      </HostControlsTab>}
    </>
  );
}

function Board({ snapshot, userId, isDisplay, send }: GameLobbyProps<CookaloorSnapshot>) {
  const starting = snapshot.countdownSeconds > 0;
  const me = snapshot.players.find(player => player.id === userId);
  const overview = !!isDisplay || (snapshot.mode === "impasta" && !me);
  const banMenuOpen = snapshot.yourBanMenuOpen && !me?.banned;
  const recipes = snapshot.mode === "versus" && me
    ? [...snapshot.recipes.filter(recipe => recipe.team === me.team), ...snapshot.recipes.filter(recipe => recipe.team !== me.team)]
    : snapshot.recipes;
  const completedRecipeIds = new Set(snapshot.trayMeals.flatMap(meal => meal.completedRecipeId ? [meal.completedRecipeId] : []));
  const renderedPlayers = useRef(new Map(snapshot.players.map(player => [player.id, { x: player.x, y: player.y }])));
  const playerTargets = useRef(new Map(snapshot.players.map(player => [player.id, {
    x: player.x, y: player.y, fromX: player.x, fromY: player.y, startedAt: performance.now()
  }])));
  const boardElement = useRef<HTMLDivElement>(null);
  const playerElements = useRef(new Map<string, { group?: HTMLDivElement; body?: HTMLDivElement }>());
  const meRef = useRef(me);
  meRef.current = me;
  const avatars = useContext(AvatarsContext);
  const movementTimer = useRef<number | null>(null);
  const boardHoldTimer = useRef<number | null>(null);
  const boardHeld = useRef(false);
  const boardPointerActive = useRef(false);
  const boardTarget = useRef<{ x: number; y: number } | null>(null);
  const lastBoardTap = useRef<{ time: number; direction: CookaloorDirection } | null>(null);
  const lastBoardAction = useRef(0);
  const heldKeyboardKeys = useRef(new Set<string>());
  const [viewportWidth, setViewportWidth] = useState(() => window.innerWidth);
  const [viewportHeight, setViewportHeight] = useState(() => window.innerHeight);
  const [displayQrHeight, setDisplayQrHeight] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [banTarget, setBanTarget] = useState("");
  const eligibleBanTargets = snapshot.players.filter(player => player.id !== userId && !player.banned);
  useEffect(() => {
    if (!snapshot.yourBanMenuOpen) {
      setBanTarget("");
      return;
    }
    if (!eligibleBanTargets.some(player => player.id === banTarget)) setBanTarget(eligibleBanTargets[0]?.id ?? "");
  }, [snapshot.yourBanMenuOpen, snapshot.players, userId, banTarget]);
  useEffect(() => {
    document.body.classList.add("cookaloor-playing");
    return () => document.body.classList.remove("cookaloor-playing");
  }, []);
  useEffect(() => {
    const update = () => {
      setViewportWidth(window.innerWidth);
      setViewportHeight(window.innerHeight);
    };
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  useEffect(() => {
    if (!isDisplay || viewportWidth > 900) {
      setDisplayQrHeight(0);
      return;
    }
    const qr = document.querySelector<HTMLElement>(".display-qr");
    if (!qr) return;
    const update = () => setDisplayQrHeight(Math.max(0, window.innerHeight - qr.getBoundingClientRect().top));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(qr);
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [isDisplay, viewportWidth]);
  useEffect(() => () => {
    if (movementTimer.current !== null) window.clearInterval(movementTimer.current);
    if (boardHoldTimer.current !== null) window.clearTimeout(boardHoldTimer.current);
  }, []);
  useEffect(() => {
    const now = performance.now();
    const activeIds = new Set(snapshot.players.map(player => player.id));
    for (const player of snapshot.players) {
      const rendered = renderedPlayers.current.get(player.id) ?? { x: player.x, y: player.y };
      playerTargets.current.set(player.id, {
        x: player.x,
        y: player.y,
        fromX: rendered.x,
        fromY: rendered.y,
        startedAt: now
      });
      if (!renderedPlayers.current.has(player.id)) renderedPlayers.current.set(player.id, { x: player.x, y: player.y });
    }
    for (const id of playerTargets.current.keys()) {
      if (!activeIds.has(id)) {
        playerTargets.current.delete(id);
        renderedPlayers.current.delete(id);
        playerElements.current.delete(id);
      }
    }
  }, [snapshot.players]);
  useEffect(() => {
    if (starting) {
      heldKeyboardKeys.current.clear();
      return;
    }
    const directions: Record<string, CookaloorCardinalDirection> = { ArrowUp: "up", w: "up", ArrowDown: "down", s: "down", ArrowLeft: "left", a: "left", ArrowRight: "right", d: "right" };
    const keyName = (event: KeyboardEvent) => event.key.length === 1 ? event.key.toLowerCase() : event.key;
    const movementState = (): CookaloorMovement => {
      const state = { up: false, down: false, left: false, right: false };
      for (const key of heldKeyboardKeys.current) state[directions[key]] = true;
      return state;
    };
    const sendMovementState = (direction?: CookaloorCardinalDirection) => {
      send({ type: "move", movement: movementState(), direction });
    };
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.matches("input, textarea, [contenteditable='true']")) return;
      if (!me || overview || banMenuOpen) return;
      const direction = directions[keyName(event)];
      if (direction) {
        event.preventDefault();
        if (event.repeat) return;
        heldKeyboardKeys.current.add(keyName(event));
        sendMovementState(direction);
      }
      if (event.key === " " || event.key === "Enter") {
        event.preventDefault();
        if (!me.banned) send({ type: "act", direction: me.direction });
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      const key = keyName(event);
      if (!directions[key]) return;
      heldKeyboardKeys.current.delete(key);
      if (!me || overview || banMenuOpen) return;
      const remainingValues = [...heldKeyboardKeys.current].map(heldKey => directions[heldKey]);
      sendMovementState(remainingValues[remainingValues.length - 1]);
    };
    const onBlur = () => {
      heldKeyboardKeys.current.clear();
      if (me && !overview) send({ type: "stop" });
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [send, me?.id, me?.direction, me?.banned, overview, banMenuOpen, starting]);
  const stopMovement = () => {
    if (movementTimer.current !== null) {
      window.clearInterval(movementTimer.current);
      movementTimer.current = null;
    }
    if (me && !overview) send({ type: "stop" });
  };
  useEffect(() => {
    if (!banMenuOpen || overview) return;
    heldKeyboardKeys.current.clear();
    boardPointerActive.current = false;
    boardHeld.current = false;
    if (movementTimer.current !== null) {
      window.clearInterval(movementTimer.current);
      movementTimer.current = null;
    }
    send({ type: "stop" });
  }, [banMenuOpen, overview, send]);
  useEffect(() => {
    if (!overview) return;
    heldKeyboardKeys.current.clear();
    boardPointerActive.current = false;
    boardHeld.current = false;
    if (movementTimer.current !== null) {
      window.clearInterval(movementTimer.current);
      movementTimer.current = null;
    }
    if (boardHoldTimer.current !== null) {
      window.clearTimeout(boardHoldTimer.current);
      boardHoldTimer.current = null;
    }
  }, [overview]);
  const isMobile = viewportWidth <= 900;
  const boardViewportWidth = isMobile ? viewportWidth : overview
    ? Math.min(viewportWidth * 0.8, viewportWidth - 220)
    : viewportWidth * 0.8;
  const boardViewportHeight = overview ? Math.max(1, viewportHeight - displayQrHeight) : viewportHeight;
  const cell = overview
    ? Math.max(0.1, Math.min((boardViewportWidth - 32) / snapshot.width, (boardViewportHeight - 40) / (snapshot.height + 1 / 3)))
    : Math.ceil((viewportHeight / snapshot.height) * 1.2) * (snapshot.mode === "impasta" ? 1.25 : 1);
  const limitedVision = snapshot.mode === "impasta" && !overview && !!me;
  const visionWidth = limitedVision ? Math.min(boardViewportWidth, IMPASTA_VISION_TILES * cell) : boardViewportWidth;
  const visionHeight = limitedVision ? Math.min(boardViewportHeight, IMPASTA_VISION_TILES * cell) : boardViewportHeight;
  const avatarMinWidth = 18 * (!overview && snapshot.mode === "impasta" ? 1.25 : 1);
  const boardWidth = snapshot.width * cell;
  const boardHeight = snapshot.height * cell;
  const renderedMe = me ? renderedPlayers.current.get(me.id) : undefined;
  const offsetX = overview ? (boardViewportWidth - boardWidth) / 2 : renderedMe
    ? (visionWidth / 2) - (renderedMe.x + 0.5) * cell
    : 0;
  const offsetY = overview ? (boardViewportHeight - boardHeight - cell / 3) / 2 : renderedMe
    ? (visionHeight / 2) - (renderedMe.y + 0.5) * cell
    : 0;
  const playerDepths = new Map([...renderedPlayers.current]
    .sort((a, b) => a[1].y - b[1].y || a[0].localeCompare(b[0]))
    .map(([id, position], rank) => [id, playerLayerDepth(position.y, snapshot.height, rank)]));
  useEffect(() => {
    let frame = 0;
    const animate = (now: number) => {
      for (const [id, target] of playerTargets.current) {
        const rendered = renderedPlayers.current.get(id);
        if (!rendered) continue;
        const progress = Math.min(1, Math.max(0, (now - target.startedAt) / SNAPSHOT_INTERVAL_MS));
        rendered.x = target.fromX + (target.x - target.fromX) * progress;
        rendered.y = target.fromY + (target.y - target.fromY) * progress;
      }
      const depthOrder = [...renderedPlayers.current].sort((a, b) => a[1].y - b[1].y || a[0].localeCompare(b[0]));
      for (const [rank, [id, rendered]] of depthOrder.entries()) {
        const elements = playerElements.current.get(id);
        if (!elements?.group || !Number.isFinite(rendered.y)) continue;
        const avatarWidth = Math.max(avatarMinWidth, cell * 0.82 * 1.05) * 1.1;
        const avatarHeight = avatarWidth * 1.5;
        elements.group.style.transform = `translate3d(${(rendered.x + 0.5) * cell - avatarWidth / 2}px, ${(rendered.y + 0.5) * cell - avatarHeight * 0.5}px, 0)`;
        elements.group.style.zIndex = String(playerLayerDepth(rendered.y, snapshot.height, rank));
        if (elements.body) {
          elements.body.style.clipPath = elements.body.dataset.slipping === "true"
            ? "none"
            : avatarBlockClip(snapshot.grid, rendered.x, rendered.y, cell, avatarWidth, avatarHeight);
        }
      }
      const local = !overview && me ? renderedPlayers.current.get(me.id) : undefined;
      if (local && boardElement.current) {
        const x = (visionWidth / 2) - (local.x + 0.5) * cell;
        const y = (visionHeight / 2) - (local.y + 0.5) * cell;
        boardElement.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      }
      frame = window.requestAnimationFrame(animate);
    };
    frame = window.requestAnimationFrame(animate);
    return () => window.cancelAnimationFrame(frame);
  }, [cell, avatarMinWidth, visionWidth, visionHeight, me?.id, overview, snapshot.grid, snapshot.height]);
  const directionFromBoardPoint = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!me) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.floor((event.clientX - rect.left) / cell);
    const y = Math.floor((event.clientY - rect.top) / cell);
    boardTarget.current = { x, y };
    return boardDirection(x - me.x, y - me.y);
  };
  const sendBoardMovement = (direction: CookaloorDirection) => {
    send({ type: "move", direction, movement: boardMovement(direction) });
  };
  const moveTowardsBoardTarget = () => {
    if (!boardPointerActive.current || !boardTarget.current || !meRef.current) return;
    const direction = boardDirection(boardTarget.current.x - meRef.current.x, boardTarget.current.y - meRef.current.y);
    if (direction) sendBoardMovement(direction);
    else stopMovement();
  };
  const startBoardWalk = () => {
    if (!me || overview) return;
    boardHeld.current = true;
    movementTimer.current = window.setInterval(moveTowardsBoardTarget, 140);
    moveTowardsBoardTarget();
  };
  const boardPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!me || overview || event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    boardPointerActive.current = true;
    boardHeld.current = false;
    const direction = directionFromBoardPoint(event);
    if (!direction) return;
    sendBoardMovement(direction);
    boardHoldTimer.current = window.setTimeout(() => {
      if (boardPointerActive.current) startBoardWalk();
      boardHoldTimer.current = null;
    }, 100);
  };
  const boardPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!boardPointerActive.current) return;
    event.preventDefault();
    directionFromBoardPoint(event);
  };
  const boardPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!boardPointerActive.current) return;
    event.preventDefault();
    if (boardHoldTimer.current !== null) {
      window.clearTimeout(boardHoldTimer.current);
      boardHoldTimer.current = null;
    }
    boardPointerActive.current = false;
    stopMovement();
    const held = boardHeld.current;
    boardHeld.current = false;
    if (held || me?.banned) return;
    const direction = directionFromBoardPoint(event);
    if (!direction) return;
    const now = Date.now();
    const previous = lastBoardTap.current;
    if (previous && now - previous.time < 350 && previous.direction === direction) {
      send({ type: "act", direction });
      lastBoardAction.current = now;
      lastBoardTap.current = null;
    } else {
      lastBoardTap.current = { time: now, direction };
    }
  };
  const boardPointerCancel = () => {
    boardPointerActive.current = false;
    boardHeld.current = false;
    if (boardHoldTimer.current !== null) {
      window.clearTimeout(boardHoldTimer.current);
      boardHoldTimer.current = null;
    }
    stopMovement();
  };
  const avatarView = (direction: CookaloorDirection): AvatarView => ({
    up: "top",
    down: "front",
    left: "left",
    right: "right",
    "up-left": "topleft",
    "up-right": "topright",
    "down-left": "frontleft",
    "down-right": "frontright"
  } satisfies Record<CookaloorDirection, AvatarView>)[direction];
  return (
    <div className="cookaloor-game">
      <link rel="preload" as="image" href="/cookaloor/effects/submit/submitgood.png" />
      <link rel="preload" as="image" href="/cookaloor/effects/submit/submitbad.png" />
      <section className={`cookaloor-board-card${overview ? " cookaloor-board-overview" : ""}`}>
        <div className="cookaloor-board-viewport" style={limitedVision ? { width: visionWidth, height: visionHeight } : undefined}>
        <div
          ref={boardElement}
          className="cookaloor-board"
          onPointerDown={boardPointerDown}
          onPointerMove={boardPointerMove}
          onPointerUp={boardPointerUp}
          onPointerCancel={boardPointerCancel}
          onDoubleClick={event => {
            if (Date.now() - lastBoardAction.current < 350) return;
            const rect = event.currentTarget.getBoundingClientRect();
            const x = Math.floor((event.clientX - rect.left) / cell);
            const y = Math.floor((event.clientY - rect.top) / cell);
            if (!me || overview || me.banned) return;
            const direction = boardDirection(x - me.x, y - me.y);
            if (direction) send({ type: "act", direction });
          }}
          style={{
          gridTemplateColumns: `repeat(${snapshot.width}, ${cell}px)`,
          gridTemplateRows: `repeat(${snapshot.height}, ${cell}px)`,
          width: boardWidth,
          height: boardHeight,
          transform: `translate3d(${offsetX}px, ${offsetY}px, 0)`
        } as CSSProperties}>
          {snapshot.grid.map((row, y) => row.map((tile, x) => {
            const image = tileImage(tile);
            const dispenser = snapshot.dispensers.find(candidate => candidate.x === x && candidate.y === y);
            const blocking = isBlockingTile(tile);
            return <div className={`cookaloor-cell${blocking ? " blocking" : " floor"}`} key={`${x}-${y}`} style={{ width: cell, height: cell, zIndex: blocking ? y * 1000 : 0 }}>
              {tile === "floorblack" && <div className="cookaloor-black-floor" />}
              {image && <img className={blocking ? "cookaloor-blocking-tile" : "cookaloor-floor-tile"} src={image} alt="" />}
              {dispenser && dispenser.charges >= 0 && (tile === "platedispenser1"
                ? <DispenserStack charges={dispenser.charges} cell={cell} />
                : <span className="cookaloor-dispenser-charge" aria-label={`${dispenser.charges} dishes available`}>{dispenser.charges}</span>)}
            </div>;
          }))}
          {snapshot.grid.map((row, y) => row.map((tile, x) => {
            const item = snapshot.items.find(candidate => candidate.x === x && candidate.y === y);
            const trayMeal = tile === "servingtray"
              ? snapshot.trayMeals.find(meal => meal.x === x && meal.y === y)
              : null;
            if (!item && !trayMeal) return null;
            const blocking = isBlockingTile(tile);
            return <div className="cookaloor-tile-items" key={`${x}-${y}`}
              style={{ left: x * cell, top: y * cell, width: cell, height: cell, zIndex: itemLayerDepth(y, snapshot.height) }}>
              {trayMeal && <GroundStack item={trayMeal} cell={cell} blocking={blocking} />}
              {item && <GroundStack item={item} cell={cell} blocking={blocking} />}
              {trayMeal?.completed && <img className="cookaloor-tray-completed" src="/cookaloor/effects/submit/submitgood.png" alt="Recipe completed" />}
            </div>;
          }))}
          {snapshot.players.map(player => {
            const rendered = renderedPlayers.current.get(player.id) ?? player;
            const avatarWidth = Math.max(avatarMinWidth, cell * 0.82 * 1.05) * 1.1;
            const avatarHeight = avatarWidth * 1.5;
            const clipPath = player.slipTicks > 0
              ? "none"
              : avatarBlockClip(snapshot.grid, rendered.x, rendered.y, cell, avatarWidth, avatarHeight);
            const slipProgress = 1 - (player.slipTicks ?? 0) / SLIP_DURATION_TICKS;
            const slipTilt = player.slipTicks > 0
              ? Math.min(1, slipProgress / 0.2, (1 - slipProgress) / 0.35) * (player.direction.includes("left") ? -55 : 55)
              : 0;
            const style = {
              transform: `translate3d(${(rendered.x + 0.5) * cell - avatarWidth / 2}px, ${(rendered.y + 0.5) * cell - avatarHeight * 0.5}px, 0)`,
              width: `${avatarWidth}px`,
              height: `${avatarHeight}px`
            };
            return (
              <div
                key={player.id}
                ref={element => {
                  const refs = playerElements.current.get(player.id) ?? {};
                  refs.group = element ?? undefined;
                  playerElements.current.set(player.id, refs);
                }}
                className="cookaloor-player-group"
                style={{ ...style, zIndex: playerDepths.get(player.id) ?? playerLayerDepth(rendered.y, snapshot.height, 0) }}
              >
                <div className="cookaloor-player-art" style={{ transform: `rotate(${slipTilt}deg)` }}>
                <div
                  ref={element => {
                    const refs = playerElements.current.get(player.id) ?? {};
                    refs.body = element ?? undefined;
                    playerElements.current.set(player.id, refs);
                  }}
                  data-slipping={player.slipTicks > 0}
                  className={`cookaloor-player cookaloor-player-body team-${player.team}${player.id === userId ? " me" : ""}`}
                  style={{ clipPath, zIndex: 0 }}
                >
                  <Avatar
                    avatar={avatars[player.id] ?? defaultAvatar(player.id)}
                    view={avatarView(player.direction)}
                    size={avatarWidth}
                    layers={AVATAR_BODY_LAYERS}
                  />
                </div>
                <div
                  className={`cookaloor-player cookaloor-player-top team-${player.team}${player.id === userId ? " me" : ""}`}
                  style={{ zIndex: 1 }}
                >
                  <Avatar
                    avatar={avatars[player.id] ?? defaultAvatar(player.id)}
                    view={avatarView(player.direction)}
                    size={avatarWidth}
                    layers={AVATAR_TOP_LAYERS}
                  />
                </div>
                <div
                  className={`cookaloor-player cookaloor-player-hands team-${player.team}${player.id === userId ? " me" : ""}`}
                  style={{ zIndex: 2 }}
                >
                  <Avatar
                    avatar={avatars[player.id] ?? defaultAvatar(player.id)}
                    view={avatarView(player.direction)}
                    size={avatarWidth}
                    layers={AVATAR_HAND_LAYERS}
                  />
                </div>
                <HeldItems hands={player.hands} direction={player.direction} avatarWidth={avatarWidth} />
                </div>
              </div>
            );
          })}
          <div className="cookaloor-submissions" style={{ zIndex: (snapshot.height * 2 + 3) * 1000 }}>
            {snapshot.submissions.map(submission => <SubmissionEffect key={submission.id} submission={submission} cell={cell} />)}
          </div>
        </div>
        </div>
        {starting && <StartCountdown seconds={snapshot.countdownSeconds} />}
        {starting && snapshot.mode === "impasta" && snapshot.yourRole && <div
          className={`cookaloor-start-role cookaloor-start-role-${snapshot.yourRole}`}
          role="status" aria-live="polite"
        >Your role: <strong>{snapshot.yourRole === "imposter" ? "IMPASTA" : "GOOD CHEF"}</strong></div>}
      </section>
      <button
        className={`cookaloor-drawer-toggle${drawerOpen ? " open" : ""}`}
        onClick={() => setDrawerOpen(open => !open)}
        onPointerDown={event => event.stopPropagation()}
        aria-label={drawerOpen ? "Hide recipes" : "Show recipes"}
        aria-expanded={drawerOpen}
      >
        {drawerOpen ? "▶" : "◀"}
      </button>
      <aside className={`cookaloor-side${drawerOpen ? " open" : ""}`}>
        <GameStatus snapshot={snapshot} />
        <h2>Recipes</h2>
        {recipes.length === 0 ? <p className="muted">No recipes.</p> : recipes.map(recipe =>
          <div className={`cookaloor-recipe${snapshot.mode === "versus" ? ` team-${recipe.team}` : ""}`} key={recipe.id}>
            <em className="cookaloor-recipe-name">{recipe.name}</em>{snapshot.mode !== "impasta" && <span>{recipe.timer}s</span>}
            {snapshot.mode === "impasta" && completedRecipeIds.has(recipe.id) &&
              <img className="cookaloor-recipe-completed" src="/cookaloor/effects/submit/submitgood.png" alt="Recipe completed" />}
            <RecipeStack ingredients={recipe.ingredients} />
          </div>
        )}
        {snapshot.mode === "impasta" && snapshot.players.some(player => player.banned) &&
          <section className="cookaloor-banned">
            <h2>Banned chefs</h2>
            {snapshot.players.filter(player => player.banned).map(player =>
              <p key={player.id}>{player.username}</p>
            )}
          </section>}
      </aside>
      {banMenuOpen && !overview && <div className="cookaloor-ban-backdrop" onPointerDown={event => event.stopPropagation()}>
        <section className="cookaloor-ban-dialog" role="dialog" aria-modal="true" aria-labelledby="cookaloor-ban-title">
          <h2 id="cookaloor-ban-title">Ban a chef?</h2>
          <p>They can walk, but cannot interact. Their role will be revealed.</p>
          <p className="muted small">Your ban is used only when you confirm. You can cancel without using it.</p>
          {eligibleBanTargets.length === 0
            ? <p className="muted">There are no other chefs left to ban.</p>
            : <label>Chef
              <select value={banTarget} onChange={event => setBanTarget(event.target.value)}>
                {eligibleBanTargets.map(player => <option key={player.id} value={player.id}>{player.username}</option>)}
              </select>
            </label>}
          <div className="cookaloor-ban-actions">
            <button type="button" onClick={() => send({ type: "cancelBan" })}>Cancel</button>
            <button className="primary" type="button" disabled={!banTarget || eligibleBanTargets.length === 0} onClick={() => send({ type: "ban", targetId: banTarget })}>Ban chef</button>
          </div>
        </section>
      </div>}
    </div>
  );
}

function Results({ snapshot, isHost, send }: GameLobbyProps<CookaloorSnapshot>) {
  const isImpastaWin = snapshot.mode === "impasta";
  return <section className="card results"><h2>{isImpastaWin
    ? snapshot.impastaWinner === "regular" ? "Good Chefs win!" : "Imposter chefs win!"
    : snapshot.mode === "cooperative" ? (snapshot.lives[1] > 0 ? "Cooperative success" : "Kitchen closed") : snapshot.winner === 1 ? "Red team wins" : "Blue team wins"}</h2>
    {isImpastaWin ? <>
      <p>{snapshot.impastaWinner === "regular"
        ? "Every order matched the serving tray."
        : "The Good Chefs did not complete and serve every order in time."}</p>
      <p>Good Chefs' time remaining: {snapshot.impastaResultRemainingSeconds == null
        ? "Unavailable"
        : <time dateTime={`PT${snapshot.impastaResultRemainingSeconds}S`}>{Math.floor(snapshot.impastaResultRemainingSeconds / 60)}:{String(snapshot.impastaResultRemainingSeconds % 60).padStart(2, "0")}</time>}</p>
      <h3>Chefs</h3>
      <ul className="names">{snapshot.players.map(player =>
        <li key={player.id}>{player.username} · {player.isImposter ? "Imposter" : "Good Chef"}{player.banned ? ` · Banned by ${player.bannedBy ?? "unknown chef"}` : ""}</li>
      )}</ul>
      <h3>Orders</h3>
      {snapshot.recipes.map(recipe =>
        <div className="cookaloor-recipe" key={recipe.id}>
          <em className="cookaloor-recipe-name">{recipe.name}</em>
          <RecipeStack ingredients={recipe.ingredients} />
        </div>
      )}
    </> : snapshot.mode === "cooperative" ? <p>Score <strong>{snapshot.scores[1]}</strong> · {snapshot.completed[1]} recipes completed.</p> :
      <p>Red: {snapshot.completed[1]} recipes · Blue: {snapshot.completed[2]} recipes</p>}
    {isHost ? <button className="primary" onClick={() => send({ type: "exit" })}>Back to lobby</button> : <p className="muted small">Waiting for {snapshot.host.name} to return to the lobby.</p>}
  </section>;
}

export function CookaloorLobby(props: GameLobbyProps<CookaloorSnapshot>) {
  return props.snapshot.phase === "lobby" ? <Waiting {...props} /> : props.snapshot.phase === "playing" ? <Board {...props} /> : <Results {...props} />;
}
