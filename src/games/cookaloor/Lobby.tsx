import { useContext, useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { Avatar, AvatarsContext } from "../../avatar/Avatar";
import { defaultAvatar, type AvatarView } from "../../avatar/model";
import type { GameLobbyProps } from "../types";
import type { CookaloorCardinalDirection, CookaloorDirection, CookaloorSnapshot } from "./types";
import { avatarBlockClip, isBlockingTile, itemLayerDepth, playerLayerDepth } from "./depth";
import { HeldItems } from "./HeldItems";
import { GroundStack } from "./GroundStack";
import { DispenserStack } from "./DispenserStack";
import { Balloon } from "./Balloon";
import { OrderRails, OrderStrip } from "./Orders";
import { Results } from "./Results";
import { tileImage } from "./tiles";
import { Waiting } from "./Waiting";
import { StartCountdown } from "./StartCountdown";
import { GameStatus } from "./GameStatus";
import { MobileStatus } from "./MobileStatus";
import { SubmissionEffect } from "./SubmissionEffect";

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

// Where to walk to reach a tile while the pointer is held; null once the chef is close enough.
// The margin is wider than one snapshot of movement, so the chef cannot keep stepping over the target.
const ARRIVAL_MARGIN = 0.3;
export function walkDirection(dx: number, dy: number): CookaloorDirection | null {
  return boardDirection(Math.abs(dx) < ARRIVAL_MARGIN ? 0 : dx, Math.abs(dy) < ARRIVAL_MARGIN ? 0 : dy);
}

function boardMovement(direction: CookaloorDirection): CookaloorMovement {
  return {
    up: direction.startsWith("up"), down: direction.startsWith("down"),
    left: direction.endsWith("left"), right: direction.endsWith("right")
  };
}

function Board({ snapshot, userId, isDisplay, send }: GameLobbyProps<CookaloorSnapshot>) {
  const starting = snapshot.countdownSeconds > 0;
  const me = snapshot.players.find(player => player.id === userId);
  const overview = !!isDisplay || (snapshot.mode === "impasta" && !me);
  const banMenuOpen = snapshot.yourBanMenuOpen && !me?.banned;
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
  const boardPointerId = useRef<number | null>(null);
  const boardWalk = useRef<{ target: string; direction: CookaloorDirection | null } | null>(null);
  const boardTarget = useRef<{ x: number; y: number } | null>(null);
  const lastBoardTap = useRef<{ time: number; direction: CookaloorDirection } | null>(null);
  const lastBoardAction = useRef(0);
  const heldKeyboardKeys = useRef(new Set<string>());
  const [viewportWidth, setViewportWidth] = useState(() => window.innerWidth);
  const [viewportHeight, setViewportHeight] = useState(() => window.innerHeight);
  const [ordersOpen, setOrdersOpen] = useState(true);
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
        // One action per press. The server knows the newest direction; the one in this snapshot can be outdated.
        if (!me.banned && !event.repeat) send({ type: "act" });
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
  const cell = overview
    ? Math.max(0.1, Math.min((boardViewportWidth - 32) / snapshot.width, (viewportHeight - 40) / (snapshot.height + 1 / 3)))
    : Math.ceil((viewportHeight / snapshot.height) * 1.2) * (snapshot.mode === "impasta" ? 1.25 : 1);
  const limitedVision = snapshot.mode === "impasta" && !overview && !!me;
  const visionWidth = limitedVision ? Math.min(boardViewportWidth, IMPASTA_VISION_TILES * cell) : boardViewportWidth;
  const visionHeight = limitedVision ? Math.min(viewportHeight, IMPASTA_VISION_TILES * cell) : viewportHeight;
  const avatarMinWidth = 18 * (!overview && snapshot.mode === "impasta" ? 1.25 : 1);
  const boardWidth = snapshot.width * cell;
  const boardHeight = snapshot.height * cell;
  const renderedMe = me ? renderedPlayers.current.get(me.id) : undefined;
  const offsetX = overview ? (boardViewportWidth - boardWidth) / 2 : renderedMe
    ? (visionWidth / 2) - (renderedMe.x + 0.5) * cell
    : 0;
  const offsetY = overview ? (viewportHeight - boardHeight - cell / 3) / 2 : renderedMe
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
  // The server checks whether the chef can reach a tapped ban button, however they stand against it.
  const sendBoardAction = (direction: CookaloorDirection, x: number, y: number) => {
    send(snapshot.grid[y]?.[x] === "banbutton" ? { type: "act", direction, banButton: true } : { type: "act", direction });
  };
  const sendBoardMovement = (direction: CookaloorDirection) => {
    send({ type: "move", direction, movement: boardMovement(direction) });
  };
  const moveTowardsBoardTarget = () => {
    if (!boardPointerActive.current || !boardTarget.current || !meRef.current) return;
    const target = `${boardTarget.current.x},${boardTarget.current.y}`;
    const previous = boardWalk.current?.target === target ? boardWalk.current : null;
    // Having arrived, stand still until the pointer moves to another tile.
    if (previous && !previous.direction) return;
    const direction = walkDirection(boardTarget.current.x - meRef.current.x, boardTarget.current.y - meRef.current.y);
    if (previous?.direction === direction) return;
    boardWalk.current = { target, direction };
    if (direction) sendBoardMovement(direction);
    else send({ type: "stop" });
  };
  const moveTowardsBoardTargetRef = useRef(moveTowardsBoardTarget);
  moveTowardsBoardTargetRef.current = moveTowardsBoardTarget;
  const startBoardWalk = () => {
    if (!me || overview) return;
    boardHeld.current = true;
    boardWalk.current = null;
    if (movementTimer.current !== null) window.clearInterval(movementTimer.current);
    movementTimer.current = window.setInterval(() => moveTowardsBoardTargetRef.current(), 50);
    moveTowardsBoardTarget();
  };
  const boardPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!me || overview || event.button !== 0) return;
    event.preventDefault();
    // Only the first finger controls the chef.
    if (boardPointerActive.current) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    boardPointerActive.current = true;
    boardPointerId.current = event.pointerId;
    boardHeld.current = false;
    const direction = directionFromBoardPoint(event);
    if (direction) sendBoardMovement(direction);
    boardHoldTimer.current = window.setTimeout(() => {
      if (boardPointerActive.current) startBoardWalk();
      boardHoldTimer.current = null;
    }, 100);
  };
  const boardPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!boardPointerActive.current || event.pointerId !== boardPointerId.current) return;
    event.preventDefault();
    directionFromBoardPoint(event);
  };
  const boardPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!boardPointerActive.current || event.pointerId !== boardPointerId.current) return;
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
    const { x, y } = boardTarget.current!;
    const onBanButton = snapshot.grid[y]?.[x] === "banbutton";
    if (previous && now - previous.time < 350 && (previous.direction === direction || onBanButton)) {
      sendBoardAction(direction, x, y);
      lastBoardAction.current = now;
      lastBoardTap.current = null;
    } else {
      lastBoardTap.current = { time: now, direction };
    }
  };
  const boardPointerCancel = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!boardPointerActive.current || event.pointerId !== boardPointerId.current) return;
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
    <div className="cookaloor-game ck-ui">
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
          onLostPointerCapture={boardPointerCancel}
          onDoubleClick={event => {
            if (Date.now() - lastBoardAction.current < 350) return;
            const rect = event.currentTarget.getBoundingClientRect();
            const x = Math.floor((event.clientX - rect.left) / cell);
            const y = Math.floor((event.clientY - rect.top) / cell);
            if (!me || overview || me.banned) return;
            const direction = boardDirection(x - me.x, y - me.y);
            if (direction) sendBoardAction(direction, x, y);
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
                {player.banned && <svg className="cookaloor-ban-sign" viewBox="0 0 40 40" role="img" aria-label={`${player.username} is banned`}>
                  <circle cx="20" cy="20" r="14" /><path d="M10.1 10.1 29.9 29.9" />
                  <circle className="ck-ban-sign-red" cx="20" cy="20" r="14" /><path className="ck-ban-sign-red" d="M10.1 10.1 29.9 29.9" />
                </svg>}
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
        ><div>Your role: <Balloon text={snapshot.yourRole === "imposter" ? "Impasta" : "Good Chef"} /></div></div>}
      </section>
      {isMobile ? <>
        {ordersOpen && <OrderStrip snapshot={snapshot} team={me?.team} />}
        <MobileStatus snapshot={snapshot} />
        <button type="button" className="cookaloor-orders-toggle" aria-label={ordersOpen ? "Hide orders" : "Show orders"}
          aria-expanded={ordersOpen} onClick={() => setOrdersOpen(open => !open)}>
          <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 4h18M6 4v15l3-2 3 2 3-2 3 2V4M9.5 9h5M9.5 13h5" />
          </svg>
        </button>
      </> : <aside className="cookaloor-side">
        <GameStatus snapshot={snapshot} />
        <OrderRails snapshot={snapshot} size={viewportWidth >= 1700 ? 66 : 50} />
        {snapshot.mode === "impasta" && snapshot.players.some(player => player.banned) &&
          <section className="cookaloor-banned">
            <h2>Banned chefs</h2>
            {snapshot.players.filter(player => player.banned).map(player => <p key={player.id}>{player.username}</p>)}
          </section>}
      </aside>}
      {banMenuOpen && !overview && <div className="cookaloor-ban-backdrop" onPointerDown={event => event.stopPropagation()}>
        <section className="cookaloor-ban-dialog" role="dialog" aria-modal="true" aria-labelledby="cookaloor-ban-title">
          <h2 id="cookaloor-ban-title"><Balloon text="Ban a chef?" className="ck-tone-orange" /></h2>
          <p>They can still walk, but can't touch anything. Your ban is only used when you confirm.</p>
          {eligibleBanTargets.length === 0
            ? <p>There are no other chefs left to ban.</p>
            : <div className="cookaloor-ban-targets" role="group" aria-label="Chef">
              {eligibleBanTargets.map(player => <button type="button" key={player.id} aria-pressed={banTarget === player.id} onClick={() => setBanTarget(player.id)}>
                <Avatar avatar={avatars[player.id] ?? defaultAvatar(player.id)} size={56} /><span>{player.username}</span>
              </button>)}
            </div>}
          <div className="cookaloor-ban-actions">
            <button type="button" className="ck-plain-button" onClick={() => send({ type: "cancelBan" })}>Cancel</button>
            <button className="ck-main-button" type="button" disabled={!banTarget || eligibleBanTargets.length === 0} onClick={() => send({ type: "ban", targetId: banTarget })}>Ban {eligibleBanTargets.find(player => player.id === banTarget)?.username ?? "chef"}</button>
          </div>
        </section>
      </div>}
    </div>
  );
}

export function CookaloorLobby(props: GameLobbyProps<CookaloorSnapshot>) {
  return props.snapshot.phase === "lobby" ? <Waiting {...props} /> : props.snapshot.phase === "playing" ? <Board {...props} /> : <Results {...props} />;
}
