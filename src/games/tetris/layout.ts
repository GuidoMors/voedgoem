import { COLS, ROWS } from "./core";

// Works out where everything goes on the play and watch screens, for any screen size and any mix
// of teams. Everything is in CSS pixels inside the stage; nothing here touches the page.

export interface Box { left: number; top: number; width: number; height: number }
export interface Screen { width: number; height: number; touch: boolean }
export type ButtonName = "left" | "right" | "down" | "hard" | "rotate" | "rotateBack";
// A board to place: its width in columns, and whether it shows a name only or a name and a score.
export interface Item { id: string; columns: number }
// box includes the caption below the board.
export interface MiniPlan { id: string; box: Box; width: number; height: number }

export interface PlayPlan {
  // board is the outside of your board, border included; cell is the size of one block.
  board: Box;
  cell: number;
  // Columns in view. Fewer than the board has means the view follows your piece.
  view: number;
  // Phones show the whole team board as a strip; elsewhere it is one of the minis.
  strip: Box | null;
  minis: MiniPlan[];
  stats: Box & { kind: "row" | "column" | "grid"; large: boolean; right: boolean };
  // On upright touch screens the next piece is part of the stats row.
  next: Box | null;
  status: Box & { compact: boolean };
  buttons: Record<ButtonName, Box> | null;
}

export const WHOLE = "whole";
export const BORDER = 2;
const GAP = 12;
const SIDE_COLUMN = 100;
const CAPTION = { full: 42, short: 21 };
// With more free-for-all boards than this, only names fit below them.
const SCORES_UP_TO = 6;

export const deviceOf = ({ width, height, touch }: Screen) => !touch ? "desktop" : Math.min(width, height) < 600 ? "phone" : "tablet";
export const showsScores = (teamMode: boolean, boards: number) => teamMode || boards <= SCORES_UP_TO;

interface Packed { scale: number; rows: { item: Item; scale: number; slot: number }[][]; heights: number[]; height: number }

// The largest block size at which all boards fit in rows within width × height. With grow, a board
// too wide for that size shrinks on its own instead of making every other board smaller.
function pack(items: Item[], width: number, height: number, caption: number, minSlot: number, max: number, grow = false): Packed | null {
  for (let scale = max; scale >= 1; scale -= 0.1) {
    const sized = items.map(item => {
      const own = grow ? Math.min(scale, width / item.columns) : scale;
      return { item, scale: own, slot: Math.max(own * item.columns, minSlot) };
    });
    if (sized.some(({ slot }) => slot > width + 0.01)) continue;
    let rows: typeof sized[] = [];
    let used = Infinity;
    for (const entry of sized) {
      if (used + GAP + entry.slot > width + 0.01) {
        rows.push([]);
        used = -GAP;
      }
      rows[rows.length - 1].push(entry);
      used += GAP + entry.slot;
    }
    // Equal boards: no nearly empty last row.
    if (rows.length > 1 && sized.every(({ slot }) => slot === sized[0].slot)) {
      const perRow = Math.ceil(sized.length / rows.length);
      rows = rows.map((_, index) => sized.slice(index * perRow, (index + 1) * perRow)).filter(row => row.length > 0);
    }
    const heights = rows.map(row => Math.max(...row.map(entry => entry.scale * ROWS)) + caption);
    const total = heights.reduce((sum, value) => sum + value, 0) + GAP * (rows.length - 1);
    if (total <= height) return { scale, rows, heights, height: total };
  }
  return null;
}

function place(packed: Packed | null, left: number, top: number, width: number, caption: number): MiniPlan[] {
  if (!packed) return [];
  let y = top;
  return packed.rows.flatMap((row, index) => {
    let x = left + (width - row.reduce((sum, entry) => sum + entry.slot, 0) - GAP * (row.length - 1)) / 2;
    const placed = row.map(entry => {
      const board = { width: entry.scale * entry.item.columns, height: entry.scale * ROWS };
      const mini = { id: entry.item.id, box: { left: x, top: y, width: entry.slot, height: board.height + caption }, ...board };
      x += entry.slot + GAP;
      return mini;
    });
    y += packed.heights[index] + GAP;
    return placed;
  });
}

const captionOf = (teamMode: boolean, boards: number) => (showsScores(teamMode, boards) ? CAPTION.full : CAPTION.short);

export function planPlay(screen: Screen, columns: number, others: Item[], teamMode: boolean): PlayPlan {
  const { width: W, height: H } = screen;
  const device = deviceOf(screen);
  const phone = device === "phone";
  const touch = device !== "desktop";
  const sideways = !touch || W > H;
  const caption = captionOf(teamMode, others.length);
  const minSlot = teamMode ? 92 : 0;

  // Touch buttons: two rows of three on an upright phone, otherwise a cluster in each bottom corner.
  const pad = !touch ? 24 : phone ? (sideways ? 8 : 12) : 16;
  const rowHeight = phone ? (sideways ? 56 : 52) : 64;
  const clusterHeight = 2 * rowHeight + 10;
  const clusterWidth = phone ? 158 : sideways ? 178 : 202;
  const clusterTop = H - pad - clusterHeight;
  const buttons = touch ? placeButtons(W, pad, clusterTop, clusterWidth, rowHeight, phone && !sideways) : null;

  // The area for your board, between whatever stands beside, above and below it.
  const beside = !sideways ? pad : phone ? pad + clusterWidth + 10 : pad + SIDE_COLUMN + GAP;
  const areaWidth = W - 2 * beside - 2 * BORDER;
  const top = !touch ? 20 : sideways ? (phone ? 8 : 16) : phone ? 62 : 90;
  const statusHeight = !touch ? 44 : phone && sideways ? 0 : 34;
  const bottom = touch && !sideways ? clusterTop - GAP : H - (phone ? 8 : 16);
  const room = bottom - top - statusHeight - 2 * BORDER;

  // Show every column if that keeps the blocks large enough, otherwise let the view follow your piece.
  const fit = (cell: number, ratio: number, smallest: number, following: number) => {
    const whole = Math.min(cell, Math.floor(areaWidth / columns));
    if (whole >= smallest && whole >= cell * ratio) return { cell: whole, view: columns };
    const size = Math.max(6, Math.min(cell, following));
    return { cell: size, view: Math.min(columns, Math.max(COLS, Math.floor(areaWidth / size))) };
  };
  const byHeight = (height: number) => Math.max(6, Math.min(48, Math.floor(height / ROWS)));

  let size: { cell: number; view: number };
  let strip: { width: number; height: number } | null = null;
  let minis: MiniPlan[] = [];
  let below: Item[] | null = null;

  if (phone) {
    size = fit(byHeight(room), 0.75, Math.min(16, byHeight(room)), Infinity);
    if (size.view < columns) {
      const width = Math.min(areaWidth, ((sideways ? 46 : 72) / ROWS) * columns);
      strip = { width, height: (width / columns) * ROWS };
      size = fit(byHeight(room - strip.height - 8), Infinity, Infinity, Infinity);
      // The blocks are now small enough to show everything after all, so the strip is not needed.
      if (size.view === columns) {
        strip = null;
        size = { cell: Math.min(byHeight(room), Math.floor(areaWidth / columns)), view: columns };
      }
    }
  } else {
    const beside = sideways && columns <= 2 * COLS ? placeBeside() : null;
    if (beside) {
      size = { cell: beside.cell, view: columns };
      minis = beside.minis;
    } else {
      const reserve = Math.max(120, Math.round(H * (touch ? 0.25 : 0.26)));
            const sized = (height: number) => {
        const cell = byHeight(height);
        // Following: 24px blocks on tablets; on desktop about 50 columns.
        return fit(cell, 0.6, 18, touch ? 24 : Math.max(16, Math.floor(areaWidth / 50)));
      };
      size = sized(others.length ? room - reserve - 10 : room);
      if (size.view < columns && !others.length) size = sized(room - reserve - 10);
      below = size.view < columns ? [{ id: WHOLE, columns }, ...others] : others;
    }
  }

  // Other boards at both sides of yours, if they stay readable there.
  function placeBeside() {
    const largest = Math.min(byHeight(room), Math.floor(areaWidth / columns));
    if (!others.length) return { cell: largest, minis: [] as MiniPlan[] };
    // Rather a slightly smaller board of your own than the others below it.
    for (let cell = largest; cell >= largest * 0.85; cell--) {
      const placed = placeBesideAt(cell);
      if (placed) return { cell, minis: placed };
    }
    return null;
  }
  function placeBesideAt(cell: number) {
    const width = (W - columns * cell) / 2 - BORDER - pad - SIDE_COLUMN - 14 - GAP;
    if (width < 60) return null;
    const half = Math.ceil(others.length / 2);
    const sides = [others.slice(0, half), others.slice(half)].filter(side => side.length > 0);
    // Tablets: the menu button takes the top right corner.
    const tops = [touch ? 16 : top, touch ? 76 : top];
    const floor = touch ? clusterTop - 14 : H - pad;
    const max = touch ? 11 : cell * (half === 1 ? 0.6 : 0.33);
    const scale = Math.min(...sides.map((side, index) => pack(side, width, floor - tops[index], caption, minSlot, max)?.scale ?? 0));
    if (scale < 5) return null;
    return sides.flatMap((side, index) => place(pack(side, width, floor - tops[index], caption, minSlot, scale), index ? W - pad - width : pad, tops[index], width, caption));
  }

  const boardWidth = size.view * size.cell + 2 * BORDER;
  const boardHeight = ROWS * size.cell + 2 * BORDER;
  const left = Math.round((W - boardWidth) / 2);
  // On phones the space left over is shared between the top and the bottom.
  const spare = room + 2 * BORDER - boardHeight - (strip ? strip.height + 8 : 0);
  const board = { left, top: top + (phone ? Math.max(0, Math.floor(spare / 2)) : 0), width: boardWidth, height: boardHeight };
  const under = board.top + boardHeight;

  if (below) {
    const start = under + statusHeight + 6;
    const edge = touch && sideways ? pad + clusterWidth + 14 : pad;
    minis = place(pack(below, W - 2 * edge, bottom - start, caption, minSlot, touch ? (sideways ? 10 : 13) : size.cell * 0.45), edge, start, W - 2 * edge, caption);
  }

  const large = !phone;
  const right = left + boardWidth + 14;
  const low = H < 340;
  return {
    board, ...size, minis, buttons,
    strip: strip && { left: (W - strip.width) / 2, top: under + (sideways ? 6 : statusHeight), ...strip },
    stats: !sideways ? { left: pad, top: phone ? 9 : 14, width: W - pad - (phone ? 62 : 80), height: phone ? 46 : 66, kind: "row", large, right: false }
      : phone ? { left: pad + 4, top: 10, width: clusterWidth - 8, height: low ? 84 : 126, kind: low ? "grid" : "column", large, right: false }
      : { left: left - 14 - SIDE_COLUMN, top, width: SIDE_COLUMN, height: 200, kind: "column", large, right: true },
    next: !sideways ? null
      : phone ? { left: W - pad - clusterWidth + 4, top: 10, width: 60, height: 50 }
      : { left: right, top: touch && W - right < 190 ? 76 : top, width: SIDE_COLUMN, height: 66 },
    status: phone && sideways ? { left: pad, top: clusterTop - 36, width: clusterWidth, height: 26, compact: true }
      : { left: Math.max(pad, W / 2 - 260), top: under + (touch ? 5 : 8), width: Math.min(W - 2 * pad, 520), height: 26, compact: false }
  };
}

function placeButtons(W: number, pad: number, top: number, cluster: number, height: number, rows: boolean): Record<ButtonName, Box> {
  const lower = top + height + 10;
  if (rows) {
    const width = (W - 2 * pad - 16) / 3;
    const at = (column: number, y: number) => ({ left: pad + column * (width + 8), top: y, width, height });
    return { left: at(0, top), down: at(1, top), right: at(2, top), rotateBack: at(0, lower), hard: at(1, lower), rotate: at(2, lower) };
  }
  // Tall left and right on the outside; rotate above drop next to them.
  const tall = Math.round(cluster * 0.53);
  const small = cluster - tall - 10;
  const right = W - pad - cluster;
  return {
    left: { left: pad, top, width: tall, height: 2 * height + 10 },
    rotateBack: { left: pad + tall + 10, top, width: small, height },
    down: { left: pad + tall + 10, top: lower, width: small, height },
    rotate: { left: right, top, width: small, height },
    hard: { left: right, top: lower, width: small, height },
    right: { left: W - pad - tall, top, width: tall, height: 2 * height + 10 }
  };
}

// Everyone's boards, as large as fits on one screen. ownResult leaves room for your own result line.
export function planWatch(screen: Screen, boards: Item[], teamMode: boolean, ownResult: boolean): { head: Box; minis: MiniPlan[] } {
  const { width, height } = screen;
  const device = deviceOf(screen);
  const phone = device === "phone";
  const pad = phone ? 12 : 20;
  // Beside the heading where there is room, otherwise below it.
  const stacked = ownResult && width < 600;
  const head = { left: pad, top: phone ? 8 : 14, width: width - 2 * pad - (device === "desktop" ? 0 : 62), height: 46 };
  const top = head.top + head.height + (stacked ? 46 : 0) + (phone ? 6 : 14);
  const caption = captionOf(teamMode, boards.length);
  const packed = pack(boards, width - 2 * pad, height - top - pad, caption, teamMode ? 76 : 0, phone ? 16 : device === "tablet" ? 24 : 32, true);
  return { head, minis: place(packed, pad, top, width - 2 * pad, caption) };
}
