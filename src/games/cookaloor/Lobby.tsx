import { useContext, useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { Avatar, AvatarsContext, Person } from "../../avatar/Avatar";
import { defaultAvatar, type AvatarView } from "../../avatar/model";
import { HostControlsTab } from "../../components/HostControlsTab";
import { KickButton } from "../../components/KickButton";
import type { GameLobbyProps } from "../types";
import type { CookaloorCardinalDirection, CookaloorDirection, CookaloorSnapshot } from "./types";
import { avatarBlockClip, isBlockingTile } from "./depth";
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
  trash1: "trash_1.jpg", furnace1: "furnace_1.jpg", sink_bottom_1: "sink_bottom_1.jpg",
  sink_left_1: "sink_left_1.jpg", sink_right_1: "sink_right_1.jpg", sink_top_1: "sink_top_1.jpg"
};

const AVATAR_BODY_LAYERS = ["body"] as const;
const AVATAR_TOP_LAYERS = ["face-top", "hat"] as const;
const AVATAR_HAND_LAYERS = ["face-hands"] as const;

type CookaloorMovement = Record<CookaloorCardinalDirection, boolean>;
const SNAPSHOT_INTERVAL_MS = 100;

function tileImage(tile: string) {
  if (tile.includes("dispenser")) {
    if (tile === "platedispenser1") return "/cookaloor/tiles/dispenser_plate_1.jpg";
    const names = ["tomato", "potato", "cheese", "cabbage", "bun", "meat", "cucumber", "sausage"];
    const name = names.find(candidate => tile.startsWith(candidate));
    if (name) return `/cookaloor/tiles/dispenser_${name}_1.jpg`;
  }
  return TILE_IMAGES[tile] ? `/cookaloor/tiles/${TILE_IMAGES[tile]}` : null;
}

function Waiting({ snapshot, userId, isHost, isAdmin, send }: GameLobbyProps<CookaloorSnapshot>) {
  const me = snapshot.players.find(player => player.id === userId);
  const full = snapshot.players.length >= snapshot.maxPlayers;
  const [tab, setTab] = useState<"game" | "spectators">("game");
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
              <p className="muted">{snapshot.mode === "cooperative" ? "Cooperate to complete recipes and protect 3 lives." : "Two teams compete to protect their 3 lives."}</p>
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
            <option value="cooperative">Cooperative</option><option value="versus">Versus</option>
          </select></label>
          <label>Kitchen <select value={snapshot.kitchenId} onChange={event => send({ type: "setKitchen", kitchenId: event.target.value })}>
            {snapshot.kitchens.map(kitchen => <option key={kitchen.id} value={kitchen.id}>{kitchen.name}</option>)}
          </select></label>
          <button className="primary" disabled={snapshot.players.length === 0} onClick={() => send({ type: "start" })}>Start Cookaloor</button>
        </div>
      </HostControlsTab>}
    </>
  );
}

function Board({ snapshot, userId, send }: GameLobbyProps<CookaloorSnapshot>) {
  const starting = snapshot.countdownSeconds > 0;
  const me = snapshot.players.find(player => player.id === userId);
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
  const heldKeyboardKeys = useRef(new Set<string>());
  const [viewportWidth, setViewportWidth] = useState(() => window.innerWidth);
  const [viewportHeight, setViewportHeight] = useState(() => window.innerHeight);
  const [drawerOpen, setDrawerOpen] = useState(false);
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
      const direction = directions[keyName(event)];
      if (direction) {
        event.preventDefault();
        if (event.repeat) return;
        heldKeyboardKeys.current.add(keyName(event));
        sendMovementState(direction);
      }
      if (event.key === " " || event.key === "Enter") { event.preventDefault(); send({ type: "act", direction: me?.direction }); }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      const key = keyName(event);
      if (!directions[key]) return;
      heldKeyboardKeys.current.delete(key);
      const remainingValues = [...heldKeyboardKeys.current].map(heldKey => directions[heldKey]);
      sendMovementState(remainingValues[remainingValues.length - 1]);
    };
    const onBlur = () => {
      heldKeyboardKeys.current.clear();
      send({ type: "stop" });
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [send, me?.direction, starting]);
  const stopMovement = () => {
    if (movementTimer.current !== null) {
      window.clearInterval(movementTimer.current);
      movementTimer.current = null;
    }
    send({ type: "stop" });
  };
  const isMobile = viewportWidth <= 900;
  const cell = Math.ceil((viewportHeight / snapshot.height) * 1.2);
  const boardWidth = snapshot.width * cell;
  const boardHeight = snapshot.height * cell;
  const renderedMe = me ? renderedPlayers.current.get(me.id) : undefined;
  const boardViewportWidth = isMobile ? viewportWidth : viewportWidth * 0.8;
  const boardViewportHeight = viewportHeight;
  const offsetX = renderedMe
    ? (boardViewportWidth / 2) - (renderedMe.x + 0.5) * cell
    : 0;
  const offsetY = renderedMe
    ? (boardViewportHeight / 2) - (renderedMe.y + 0.5) * cell
    : 0;
  const playerDepths = new Map([...renderedPlayers.current]
    .sort((a, b) => a[1].y - b[1].y || a[0].localeCompare(b[0]))
    .map(([id], rank) => [id, snapshot.height * 1000 + rank]));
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
        const avatarWidth = Math.max(18, cell * 0.82 * 1.05) * 1.1;
        const avatarHeight = avatarWidth * 1.5;
        elements.group.style.transform = `translate3d(${(rendered.x + 0.5) * cell - avatarWidth / 2}px, ${(rendered.y + 0.5) * cell - avatarHeight * 0.5}px, 0)`;
        elements.group.style.zIndex = String(snapshot.height * 1000 + rank);
        const clip = avatarBlockClip(snapshot.grid, rendered.x, rendered.y, cell, avatarWidth, avatarHeight);
        if (elements.body) elements.body.style.clipPath = clip;
      }
      const local = me ? renderedPlayers.current.get(me.id) : undefined;
      if (local && boardElement.current) {
        const x = (boardViewportWidth / 2) - (local.x + 0.5) * cell;
        const y = (boardViewportHeight / 2) - (local.y + 0.5) * cell;
        boardElement.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      }
      frame = window.requestAnimationFrame(animate);
    };
    frame = window.requestAnimationFrame(animate);
    return () => window.cancelAnimationFrame(frame);
  }, [cell, boardViewportWidth, boardViewportHeight, me?.id, snapshot.grid, snapshot.height]);
  const directionFromBoardPoint = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!me) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.floor((event.clientX - rect.left) / cell);
    const y = Math.floor((event.clientY - rect.top) / cell);
    boardTarget.current = { x, y };
    const dx = x - me.x;
    const dy = y - me.y;
    if (dx === 0 && dy === 0) return null;
    return (Math.abs(dx) >= Math.abs(dy)
      ? (dx < 0 ? "left" : "right")
      : (dy < 0 ? "up" : "down")) as CookaloorDirection;
  };
  const startBoardWalk = (direction: CookaloorDirection) => {
    boardHeld.current = true;
    send({ type: "move", direction, movement: { up: direction === "up", down: direction === "down", left: direction === "left", right: direction === "right" } });
    movementTimer.current = window.setInterval(() => {
      if (!boardPointerActive.current || !boardTarget.current || !meRef.current) return;
      const dx = boardTarget.current.x - meRef.current.x;
      const dy = boardTarget.current.y - meRef.current.y;
      if (dx === 0 && dy === 0) {
        stopMovement();
        return;
      }
      const next = (Math.abs(dx) >= Math.abs(dy)
        ? (dx < 0 ? "left" : "right")
        : (dy < 0 ? "up" : "down")) as CookaloorDirection;
      send({ type: "move", direction: next, movement: { up: next === "up", down: next === "down", left: next === "left", right: next === "right" } });
    }, 140);
  };
  const boardPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!me || event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    boardPointerActive.current = true;
    boardHeld.current = false;
    const direction = directionFromBoardPoint(event);
    if (!direction) return;
    send({ type: "move", direction, movement: { up: direction === "up", down: direction === "down", left: direction === "left", right: direction === "right" } });
    boardHoldTimer.current = window.setTimeout(() => {
      if (boardPointerActive.current) startBoardWalk(direction);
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
    if (held) return;
    const direction = directionFromBoardPoint(event);
    if (!direction) return;
    const now = Date.now();
    const previous = lastBoardTap.current;
    if (previous && now - previous.time < 350 && previous.direction === direction) {
      send({ type: "act", direction });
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
      <section className="cookaloor-board-card">
        <div
          ref={boardElement}
          className="cookaloor-board"
          onPointerDown={boardPointerDown}
          onPointerMove={boardPointerMove}
          onPointerUp={boardPointerUp}
          onPointerCancel={boardPointerCancel}
          onDoubleClick={event => {
            const rect = event.currentTarget.getBoundingClientRect();
            const x = Math.floor((event.clientX - rect.left) / cell);
            const y = Math.floor((event.clientY - rect.top) / cell);
            if (!me) return;
            const dx = x - me.x;
            const dy = y - me.y;
            if (dx === 0 && dy === 0) return;
            const direction = (Math.abs(dx) >= Math.abs(dy)
              ? (dx < 0 ? "left" : "right")
              : (dy < 0 ? "up" : "down")) as CookaloorDirection;
            send({ type: "act", direction });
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
            const item = snapshot.items.find(candidate => candidate.x === x && candidate.y === y);
            const dispenser = snapshot.dispensers.find(candidate => candidate.x === x && candidate.y === y);
            const blocking = isBlockingTile(tile);
            return <div className={`cookaloor-cell${blocking ? " blocking" : " floor"}`} key={`${x}-${y}`} style={{ width: cell, height: cell, zIndex: blocking ? y * 1000 : 0 }}>
              {image && <img className={blocking ? "cookaloor-blocking-tile" : "cookaloor-floor-tile"} src={image} alt="" />}
              {item && <GroundStack item={item} cell={cell} blocking={blocking} />}
              {dispenser && dispenser.charges >= 0 && (tile === "platedispenser1"
                ? <DispenserStack charges={dispenser.charges} cell={cell} />
                : <span className="cookaloor-dispenser-charge" aria-label={`${dispenser.charges} dishes available`}>{dispenser.charges}</span>)}
            </div>;
          }))}
          {snapshot.players.map(player => {
            const rendered = renderedPlayers.current.get(player.id) ?? player;
            const avatarWidth = Math.max(18, cell * 0.82 * 1.05) * 1.1;
            const avatarHeight = avatarWidth * 1.5;
            const clipPath = avatarBlockClip(snapshot.grid, rendered.x, rendered.y, cell, avatarWidth, avatarHeight);
            const slipProgress = 1 - (player.slipTicks ?? 0) / 28;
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
                style={{ ...style, zIndex: playerDepths.get(player.id) ?? snapshot.height * 1000 }}
              >
                <div className="cookaloor-player-art" style={{ transform: `rotate(${slipTilt}deg)` }}>
                <div
                  ref={element => {
                    const refs = playerElements.current.get(player.id) ?? {};
                    refs.body = element ?? undefined;
                    playerElements.current.set(player.id, refs);
                  }}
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
          <div className="cookaloor-submissions" style={{ zIndex: (snapshot.height + 1) * 1000 }}>
            {snapshot.submissions.map(submission => <SubmissionEffect key={submission.id} submission={submission} cell={cell} />)}
          </div>
        </div>
        {starting && <StartCountdown seconds={snapshot.countdownSeconds} />}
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
        {snapshot.recipes.length === 0 ? <p className="muted">No recipes.</p> : snapshot.recipes.map(recipe =>
          <div className={`cookaloor-recipe${snapshot.mode === "versus" ? ` team-${recipe.team}` : ""}`} key={recipe.id}>
            <strong>{recipe.name}</strong><span>{recipe.timer}s</span>
            <RecipeStack ingredients={recipe.ingredients} />
          </div>
        )}
      </aside>
    </div>
  );
}

function Results({ snapshot, isHost, send }: GameLobbyProps<CookaloorSnapshot>) {
  return <section className="card results"><h2>{snapshot.mode === "cooperative" ? (snapshot.lives[1] > 0 ? "Cooperative success" : "Kitchen closed") : snapshot.winner === 1 ? "Red team wins" : "Blue team wins"}</h2>
    {snapshot.mode === "cooperative" ? <p>Score <strong>{snapshot.scores[1]}</strong> · {snapshot.completed[1]} recipes completed.</p> :
      <p>Red: {snapshot.completed[1]} recipes · Blue: {snapshot.completed[2]} recipes</p>}
    {isHost ? <button className="primary" onClick={() => send({ type: "exit" })}>Back to lobby</button> : <p className="muted small">Waiting for {snapshot.host.name} to return to the lobby.</p>}
  </section>;
}

export function CookaloorLobby(props: GameLobbyProps<CookaloorSnapshot>) {
  return props.snapshot.phase === "lobby" ? <Waiting {...props} /> : props.snapshot.phase === "playing" ? <Board {...props} /> : <Results {...props} />;
}
