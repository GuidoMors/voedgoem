import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import type { Send } from "../types";
import { floodFill } from "./fill";
import { acknowledgeLiveStroke, reconcileStrokes, type PendingStroke } from "./optimistic-strokes";
import { drawSolidStroke } from "./solid-stroke";
import { DRAWING_COORDINATE_MAX, DRAWING_HEIGHT, DRAWING_WIDTH, MAX_BRUSH_WIDTH, TILE_SIZE, drawingPixel, drawingSize } from "./drawing-geometry";
import type { DrawingMeta, DrawingPoint, DrawingStroke } from "./types";

const COLORS = ["#ffffff", "#000000", "#e53935", "#fb8c00", "#fdd835", "#43a047", "#1e88e5", "#8e24aa"];

function Crayon({ color }: { color: string }) {
  const outline = color === "#000000" ? "#ffffff" : "#000000";
  return <svg viewBox="0 0 48 160" aria-hidden="true" focusable="false">
    <path d="M18 5Q24 0 30 5L37 36H11zM4 36H44V170H4z" fill={color} stroke={outline} strokeWidth="2" />
    <path d="M4 50H44M4 58H44" stroke={outline} strokeWidth="3" />
  </svg>;
}

const TOOL_ICONS = {
  pen: "M4 20l4-1L19 8l-3-3L5 16l-1 4Zm10-13 3 3",
  fill: "M4 11l7-7 7 7-7 7-7-7Zm3-7 2-2m-3 11h10m4 0c0 2-2 2-2 4a2 2 0 0 0 4 0c0-2-2-2-2-4Z",
  undo: "M9 7 4 12l5 5m-5-5h10a5 5 0 0 1 5 5",
  clear: "M5 6h14M9 6V4h6v2m-8 0 1 14h8l1-14m-6 4v6m3-6v6"
};

function ToolIcon({ name }: { name: keyof typeof TOOL_ICONS }) {
  return <svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true" focusable="false"
    fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d={TOOL_ICONS[name]} />
  </svg>;
}

function renderStroke(context: CanvasRenderingContext2D, stroke: DrawingStroke) {
  const points = stroke.points;
  if (!points.length) return;
  const { width, height } = context.canvas;
  if (stroke.tool === "fill") {
    const image = context.getImageData(0, 0, width, height);
    const x = drawingPixel(points[0][0], width);
    const y = drawingPixel(points[0][1], height);
    floodFill(image.data, width, height, x, y, stroke.color);
    context.putImageData(image, 0, 0);
    return;
  }
  drawSolidStroke(context, stroke, width, height);
}

type LiveEvent = {
  type: string; boardId: string; requestId?: string; revision?: number; undoCount?: number;
  hasDrawing?: boolean; stroke?: DrawingStroke; done?: boolean;
  tiles?: LiveTile[]; cleared?: boolean; message?: string;
};

/** Colors as [color, count, ...] runs, or base64 pixels. */
interface LiveTile { index: number; runs?: number[]; pixels?: string }

/** The RGBA bytes of a tile, or null when it is not valid. */
export function tileColors(tile: LiveTile, width = DRAWING_WIDTH, height = DRAWING_HEIGHT): Uint8ClampedArray | null {
  const size = TILE_SIZE * TILE_SIZE;
  if (!Number.isInteger(tile.index) || tile.index < 0 || tile.index >= Math.ceil(width / TILE_SIZE) * Math.ceil(height / TILE_SIZE)) return null;
  const data = new Uint8ClampedArray(size * 4);
  if (Array.isArray(tile.runs)) {
    let pixel = 0;
    for (let run = 0; run < tile.runs.length; run += 2) {
      const color = tile.runs[run];
      const count = tile.runs[run + 1];
      if (!Number.isInteger(color) || !Number.isInteger(count) || count < 1 || pixel + count > size) return null;
      for (const end = pixel + count; pixel < end; pixel++) data.set([color >> 16 & 255, color >> 8 & 255, color & 255, 255], pixel * 4);
    }
    return pixel === size ? data : null;
  }
  if (typeof tile.pixels !== "string") return null;
  let bytes: string;
  try { bytes = atob(tile.pixels); } catch { return null; }
  if (bytes.length !== size * 4) return null;
  for (let offset = 0; offset < bytes.length; offset += 4) {
    data.set([bytes.charCodeAt(offset + 2), bytes.charCodeAt(offset + 1), bytes.charCodeAt(offset), 255], offset);
  }
  return data;
}

function drawTile(context: CanvasRenderingContext2D, tile: LiveTile): boolean {
  const { width, height } = context.canvas;
  const columns = Math.ceil(width / TILE_SIZE);
  const colors = tileColors(tile, width, height);
  if (!colors) return false;
  const image = context.createImageData(TILE_SIZE, TILE_SIZE);
  image.data.set(colors);
  context.putImageData(image, (tile.index % columns) * TILE_SIZE, Math.floor(tile.index / columns) * TILE_SIZE);
  return true;
}

interface LiveState {
  id: string;
  buffer: HTMLCanvasElement;
  token: string;
  loading: boolean;
  revision: number;
  backlog: LiveEvent[];
  acknowledged: Map<string, number>;
  restart: () => void;
}

export function DrawingCanvas({ strokes, editable, send, label, fullscreen = false, lead, controls, drawingKey, drawingError, userId, drawing: board, connected = true, blind = false }: {
  strokes: DrawingStroke[];
  editable: boolean;
  send: Send;
  label: string;
  fullscreen?: boolean;
  /** Fullscreen only: who stands left of the controls at the bottom, and controls after the drawing tools. */
  lead?: ReactNode;
  controls?: ReactNode;
  drawingKey?: string;
  drawingError?: { userId: string } | null;
  userId?: string;
  drawing?: DrawingMeta;
  connected?: boolean;
  blind?: boolean;
}) {
  const WIDTH = board?.width ?? DRAWING_WIDTH;
  const HEIGHT = board?.height ?? DRAWING_HEIGHT;
  const canvas = useRef<HTMLCanvasElement>(null);
  const room = useRef<HTMLDivElement>(null);
  /** The shape asked for last, and until when drawing waits for the server to confirm it. */
  const shape = useRef({ key: "", waitUntil: 0 });
  const undoButton = useRef<HTMLButtonElement>(null);
  const drawing = useRef<{ id: string; pointerId: number; color: string; width: number; last: DrawingPoint; pending: DrawingPoint[]; lastSent: number } | null>(null);
  const checkpoint = useRef<{ canvas: HTMLCanvasElement; signatures: string[] } | null>(null);
  const pending = useRef(new Map<string, PendingStroke>());
  const lastError = useRef(drawingError);
  const lastKey = useRef(drawingKey);
  const live = useRef<LiveState | null>(null);
  const shownBoard = useRef<string | undefined>(undefined);
  const [hasPending, setHasPending] = useState(false);
  const [liveReady, setLiveReady] = useState(false);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [undoCount, setUndoCount] = useState(0);
  const [liveHasDrawing, setLiveHasDrawing] = useState(false);
  const [color, setColor] = useState(COLORS[0]);
  const [width, setWidth] = useState(10);
  const [canvasScaleY, setCanvasScaleY] = useState(1);
  const [tool, setTool] = useState<"pen" | "fill">("pen");

  useEffect(() => {
    const element = canvas.current;
    if (!editable || !element) return;
    const update = () => setCanvasScaleY(element.getBoundingClientRect().height / HEIGHT);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [editable, HEIGHT]);

  // The drawing gets the shape of the drawer's screen, until the first stroke. Older servers send no size.
  const shapeable = fullscreen && editable && connected && !!board?.width;
  useEffect(() => {
    if (!connected) shape.current = { key: "", waitUntil: 0 };
    const element = room.current;
    if (!shapeable || !element || !board) return;
    let timer: number | undefined;
    const request = () => {
      const bounds = element.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      if (board.revision > 0 || live.current?.revision || pending.current.size) return;
      const aspect = bounds.width / bounds.height;
      const size = drawingSize(aspect);
      const key = `${board.id} ${size.width}x${size.height}`;
      // Asking only once keeps two windows of the same player from undoing each other's shape forever.
      if (shape.current.key === key) return;
      shape.current = { key, waitUntil: 0 };
      if (size.width === WIDTH && size.height === HEIGHT) return;
      shape.current.waitUntil = Date.now() + 1500;
      send({ type: "drawing_shape", boardId: board.id, aspect });
    };
    if (shape.current.key === `${board.id} ${WIDTH}x${HEIGHT}`) shape.current.waitUntil = 0;
    request();
    const observer = new ResizeObserver(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(request, 100);
    });
    observer.observe(element);
    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
    };
  }, [shapeable, connected, board?.id, WIDTH, HEIGHT, send]);

  useEffect(() => {
    if (board) return;
    const context = canvas.current?.getContext("2d");
    if (!context) return;
    if (!checkpoint.current) {
      const buffer = document.createElement("canvas");
      buffer.width = WIDTH;
      buffer.height = HEIGHT;
      checkpoint.current = { canvas: buffer, signatures: [] };
    }
    const cache = checkpoint.current;
    const buffer = cache.canvas.getContext("2d");
    if (!buffer) return;
    if (!editable || lastKey.current !== drawingKey || (drawingError !== lastError.current && drawingError?.userId === userId)) {
      drawing.current = null;
      pending.current.clear();
    }
    lastKey.current = drawingKey;
    lastError.current = drawingError;
    const visible = reconcileStrokes(strokes, pending.current);
    setHasPending(pending.current.size > 0);
    const prefix = visible.slice(0, -1);
    const signatures = prefix.map(stroke => JSON.stringify(stroke));
    if (cache.signatures.some((signature, index) => signatures[index] !== signature)) {
      cache.signatures = [];
    }
    if (!cache.signatures.length) {
      buffer.fillStyle = "#000000";
      buffer.fillRect(0, 0, WIDTH, HEIGHT);
    }
    for (let index = cache.signatures.length; index < prefix.length; index++) {
      renderStroke(buffer, prefix[index]);
    }
    cache.signatures = signatures;
    context.imageSmoothingEnabled = false;
    context.drawImage(cache.canvas, 0, 0);
    if (visible.length) renderStroke(context, visible[visible.length - 1]);
  }, [strokes, editable, drawingKey, drawingError, userId, board]);

  function renderLive() {
    const state = live.current;
    const context = canvas.current?.getContext("2d");
    if (!state || !context || state.loading) return;
    context.imageSmoothingEnabled = false;
    context.drawImage(state.buffer, 0, 0);
    for (const [id, local] of pending.current) {
      const count = state.acknowledged.get(id) ?? 0;
      if (count >= local.stroke.points.length) continue;
      const points = local.stroke.tool === "fill" ? local.stroke.points : local.stroke.points.slice(Math.max(0, count - 1));
      renderStroke(context, { ...local.stroke, points });
    }
    setHasPending(pending.current.size > 0);
  }

  useEffect(() => {
    if (!board || !connected) {
      live.current = null;
      drawing.current = null;
      pending.current.clear();
      setLiveReady(false);
      setHasPending(false);
      return;
    }
    const buffer = document.createElement("canvas");
    buffer.width = WIDTH;
    buffer.height = HEIGHT;
    const context = buffer.getContext("2d");
    if (!context) {
      setLiveError("Could not initialize the drawing canvas.");
      return;
    }
    let timer: number | undefined;
    let disposed = false;
    const state: LiveState = {
      id: board.id, buffer, token: "", loading: true, revision: 0,
      backlog: [], acknowledged: new Map(), restart: () => undefined
    };
    live.current = state;
    if (shownBoard.current !== board.id) {
      // Do not show the previous drawing while this one loads.
      shownBoard.current = board.id;
      const visible = canvas.current?.getContext("2d");
      if (visible) {
        visible.fillStyle = "#000000";
        visible.fillRect(0, 0, WIDTH, HEIGHT);
      }
    }
    setUndoCount(board.undoCount);
    setLiveHasDrawing(board.hasDrawing);
    const request = () => {
      if (!disposed) send({ type: "drawing:load", boardId: state.id, requestId: state.token });
    };
    state.restart = () => {
      if (disposed) return;
      if (state.token) send({ type: "drawing:cancel", boardId: state.id, requestId: state.token });
      window.clearTimeout(timer);
      state.token = crypto.randomUUID();
      state.loading = true;
      state.backlog = [];
      state.acknowledged.clear();
      drawing.current = null;
      pending.current.clear();
      setHasPending(false);
      setLiveReady(false);
      setLiveError(null);
      context.fillStyle = "#000000";
      context.fillRect(0, 0, WIDTH, HEIGHT);
      request();
    };
    const apply = (event: LiveEvent): boolean => {
      if (typeof event.revision !== "number") return false;
      if (event.revision <= state.revision) {
        if (event.revision === state.revision) {
          if (typeof event.undoCount === "number") setUndoCount(event.undoCount);
          if (typeof event.hasDrawing === "boolean") setLiveHasDrawing(event.hasDrawing);
        }
        return true;
      }
      if (event.revision !== state.revision + 1) return false;
      if (event.stroke) renderStroke(context, event.stroke);
      else if (event.cleared) {
        context.fillStyle = "#000000";
        context.fillRect(0, 0, WIDTH, HEIGHT);
      } else if (!Array.isArray(event.tiles) || !event.tiles.every(tile => drawTile(context, tile))) return false;
      state.revision = event.revision;
      if (typeof event.undoCount === "number") setUndoCount(event.undoCount);
      if (typeof event.hasDrawing === "boolean") setLiveHasDrawing(event.hasDrawing);
      const local = event.stroke && pending.current.get(event.stroke.id);
      if (event.stroke && local) {
        const old = state.acknowledged.get(event.stroke.id) ?? 0;
        const count = acknowledgeLiveStroke(local, old, event.stroke.points.length);
        if (count === null) {
          pending.current.delete(event.stroke.id);
          state.acknowledged.delete(event.stroke.id);
        } else state.acknowledged.set(event.stroke.id, count);
      }
      return true;
    };
    const receive = (raw: Event) => {
      const event = (raw as CustomEvent<LiveEvent>).detail;
      if (!event || event.boardId !== state.id) return;
      if (event.type === "drawing:event") {
        if (state.loading) {
          state.backlog.push(event);
          if (state.backlog.length > 512) state.restart();
        } else if (!apply(event)) state.restart();
        else renderLive();
        return;
      }
      if (event.requestId !== state.token) return;
      if (event.type === "drawing:busy") {
        timer = window.setTimeout(request, 300 + Math.floor(Math.random() * 200));
      } else if (event.type === "drawing:expired") {
        state.restart();
      } else if (event.type === "drawing:failure") {
        setLiveError(event.message ?? "Could not load the drawing. Please reconnect.");
      } else if (event.type === "drawing:begin") {
        if (typeof event.revision !== "number") { setLiveError("Invalid drawing snapshot."); return; }
        state.revision = event.revision;
        send({ type: "drawing:chunk", boardId: state.id, requestId: state.token, after: -1 });
      } else if (event.type === "drawing:chunk") {
        if (!Array.isArray(event.tiles) || event.revision !== state.revision) { setLiveError("Invalid drawing snapshot."); return; }
        for (const tile of event.tiles) {
          if (!drawTile(context, tile)) { setLiveError("Invalid drawing tile."); return; }
        }
        if (!event.done) {
          const after = event.tiles.at(-1)?.index;
          if (after === undefined) { setLiveError("Invalid drawing snapshot."); return; }
          send({ type: "drawing:chunk", boardId: state.id, requestId: state.token, after });
        } else {
          state.loading = false;
          for (const update of state.backlog) {
            if (!apply(update)) { state.restart(); return; }
          }
          state.backlog = [];
          setLiveReady(true);
          renderLive();
        }
      }
    };
    window.addEventListener("droewgoem-drawing", receive);
    state.restart();
    return () => {
      disposed = true;
      window.clearTimeout(timer);
      send({ type: "drawing:cancel", boardId: state.id, requestId: state.token });
      window.removeEventListener("droewgoem-drawing", receive);
      if (live.current === state) live.current = null;
    };
  }, [board?.id, WIDTH, HEIGHT, connected, send]);

  useEffect(() => {
    if (board && drawingError !== lastError.current && drawingError?.userId === userId) live.current?.restart();
    lastError.current = drawingError;
  }, [board?.id, drawingError, userId]);

  useEffect(() => {
    if (board && live.current && board.revision >= live.current.revision) {
      setUndoCount(board.undoCount);
      setLiveHasDrawing(board.hasDrawing);
    }
  }, [board?.id, board?.revision, board?.undoCount, board?.hasDrawing]);

  function point(event: { clientX: number; clientY: number }): DrawingPoint {
    const bounds = canvas.current!.getBoundingClientRect();
    return [
      Math.round(Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width)) * DRAWING_COORDINATE_MAX),
      Math.round(Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height)) * DRAWING_COORDINATE_MAX)
    ];
  }

  function begin(event: { button: number; pointerId: number; clientX: number; clientY: number; preventDefault(): void }) {
    if (!editable || (board && !liveReady) || event.button !== 0 || drawing.current || Date.now() < shape.current.waitUntil) return;
    event.preventDefault();
    canvas.current?.focus({ preventScroll: true });
    const position = point(event);
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    if (tool === "fill") {
      const stroke: DrawingStroke = { id, color, width, points: [position], tool: "fill" };
      pending.current.set(id, { stroke, complete: true });
      setHasPending(true);
      const context = canvas.current?.getContext("2d");
      if (context) renderStroke(context, stroke);
      send({ type: "stroke", stroke });
      return;
    }
    canvas.current?.setPointerCapture(event.pointerId);
    const stroke: DrawingStroke = { id, color, width, points: [position] };
    pending.current.set(id, { stroke, complete: false });
    setHasPending(true);
    const context = canvas.current?.getContext("2d");
    if (context) renderStroke(context, stroke);
    drawing.current = { id, pointerId: event.pointerId, color, width, last: position, pending: [], lastSent: Date.now() };
    send({ type: "stroke", stroke: { id, color, width, points: [position] } });
  }

  function move(event: { pointerId: number; clientX: number; clientY: number; preventDefault(): void }, final = false) {
    const current = drawing.current;
    if (!current || !editable || event.pointerId !== current.pointerId) return;
    event.preventDefault();
    const position = point(event);
    const previous = current.pending[current.pending.length - 1] ?? current.last;
    if (position[0] !== previous[0] || position[1] !== previous[1]) {
      current.pending.push(position);
      const local = pending.current.get(current.id);
      if (local) {
        local.stroke.points.push(position);
        const context = canvas.current?.getContext("2d");
        if (context) renderStroke(context, { ...local.stroke, points: [previous, position] });
      }
    }
    if (!final && current.pending.length < 23 && Date.now() - current.lastSent < 100) return;
    if (current.pending.length) {
      send({ type: "stroke", stroke: { id: current.id, color: current.color, width: current.width, points: [current.last, ...current.pending] } });
      current.last = current.pending[current.pending.length - 1];
      current.pending = [];
      current.lastSent = Date.now();
    }
    if (final) {
      drawing.current = null;
      const local = pending.current.get(current.id);
      if (local) local.complete = true;
      if (board) {
        const count = live.current?.acknowledged.get(current.id) ?? 0;
        if (local && count >= local.stroke.points.length) {
          pending.current.delete(current.id);
          live.current?.acknowledged.delete(current.id);
        }
      } else reconcileStrokes(strokes, pending.current);
      setHasPending(pending.current.size > 0);
    }
  }

  useEffect(() => {
    if (!fullscreen || !editable) return;
    const down = (event: globalThis.PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Element) || target.closest("#site-topbar, .modal-backdrop, button, input, select, textarea, a, [data-draw-control]")) return;
      const bounds = canvas.current?.getBoundingClientRect();
      if (!bounds || event.clientY < bounds.top || event.clientY > bounds.bottom ||
          event.clientX < bounds.left || event.clientX > bounds.right) return;
      begin(event);
    };
    const moving = (event: globalThis.PointerEvent) => move(event);
    const up = (event: globalThis.PointerEvent) => move(event, true);
    window.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", moving);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", moving);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, [fullscreen, editable, color, tool, width, send, strokes, board?.id, WIDTH, HEIGHT, liveReady]);

  useEffect(() => {
    if (!editable) drawing.current = null;
  }, [editable]);

  useEffect(() => {
    if (!editable || !connected) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey === event.metaKey || event.shiftKey || event.altKey ||
          event.key.toLowerCase() !== "z") return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable ||
          target.closest("input:not(.droew-brush-slider), textarea, select, [contenteditable], [role='textbox'], [role='dialog']"))) return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      const button = undoButton.current;
      if (!button || button.disabled || pending.current.size || drawing.current) return;
      event.preventDefault();
      button.click();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editable, connected]);

  const brushTrackHeight = Math.max(32, MAX_BRUSH_WIDTH * canvasScaleY);
  const brushStyle: CSSProperties & { "--droew-brush-size": string; "--droew-brush-track-height": string } = {
    "--droew-brush-size": `${width * canvasScaleY}px`,
    "--droew-brush-track-height": `${brushTrackHeight}px`
  };
  const wrapStyle: CSSProperties & { "--droew-aspect": number } = { "--droew-aspect": WIDTH / HEIGHT };
  const tools = editable && <div className="droew-tools" aria-label="Drawing tools" data-draw-control>
      <div className="droew-crayons" role="group" aria-label="Colors">
        {COLORS.map(item => <button key={item} type="button" className={`droew-color${color === item ? " selected" : ""}`}
          aria-label={`Drawing color ${item}`} aria-pressed={color === item} onClick={() => setColor(item)}><Crayon color={item} /></button>)}
      </div>
      <div className="droew-tool-group">
        <div className="droew-tool-row">
          <button className="droew-tool" type="button" aria-label="Pen" title="Pen" aria-pressed={tool === "pen"} onClick={() => setTool("pen")}><ToolIcon name="pen" /></button>
          <button className="droew-tool" type="button" aria-label="Fill" title="Fill" aria-pressed={tool === "fill"} onClick={() => setTool("fill")}><ToolIcon name="fill" /></button>
          <button ref={undoButton} className="droew-tool" type="button" aria-label="Undo" title="Undo" onClick={() => send({ type: "undo" })} disabled={(board ? !liveReady || !undoCount : !strokes.length) || hasPending}><ToolIcon name="undo" /></button>
          <button className="droew-tool" type="button" aria-label="Clear" title="Clear" onClick={() => send({ type: "clear" })} disabled={(board ? !liveReady || !liveHasDrawing : !strokes.length) || hasPending}><ToolIcon name="clear" /></button>
        </div>
        <span className="droew-brush-range" style={{ height: brushTrackHeight }}>
          <svg className="droew-brush-preview" style={{ height: MAX_BRUSH_WIDTH * canvasScaleY }}
            viewBox={`0 0 100 ${MAX_BRUSH_WIDTH}`} preserveAspectRatio="none" aria-hidden="true">
            <polygon points={`0,${(MAX_BRUSH_WIDTH - 1) / 2} 100,0 100,${MAX_BRUSH_WIDTH} 0,${(MAX_BRUSH_WIDTH + 1) / 2}`} />
          </svg>
          <input className="droew-brush-slider" type="range" aria-label="Brush size" min="1" max={MAX_BRUSH_WIDTH} value={width}
            style={brushStyle} onChange={event => setWidth(Number(event.target.value))} />
        </span>
      </div>
    </div>;
  return <div className={`droew-canvas-wrap${fullscreen ? " droew-canvas-fullscreen" : ""}`} style={wrapStyle}>
    {fullscreen && <div ref={room} className="droew-canvas-room" />}
    {!fullscreen && tools}
    <canvas ref={canvas} width={WIDTH} height={HEIGHT} className={`droew-canvas${blind ? " droew-canvas-blind" : ""}`} aria-label={label} tabIndex={editable ? -1 : undefined}
      onPointerDown={fullscreen ? undefined : (event: PointerEvent<HTMLCanvasElement>) => begin(event)}
      onPointerMove={fullscreen ? undefined : event => move(event)} onPointerUp={fullscreen ? undefined : event => move(event, true)}
      onPointerCancel={fullscreen ? undefined : event => move(event, true)} />
    {board && !liveReady && <p className="droew-canvas-status" role={liveError ? "alert" : "status"} data-draw-control>{liveError ?? "Loading drawing…"}</p>}
    {fullscreen && (lead || tools || controls) && <div className="droew-bottom">{lead}{tools}{controls}</div>}
    {editable && !fullscreen && <p className="small muted">Draw with a mouse, touch or pen. The canvas requires pointer input.</p>}
  </div>;
}
