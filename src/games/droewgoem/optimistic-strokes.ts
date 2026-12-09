import type { DrawingStroke } from "./types";

export interface PendingStroke {
  stroke: DrawingStroke;
  complete: boolean;
}

export function acknowledgeLiveStroke(local: PendingStroke, acknowledged: number, points: number): number | null {
  const count = acknowledged + points - (acknowledged ? 1 : 0);
  if (local.complete && count >= local.stroke.points.length) return null;
  if (count > 1) {
    local.stroke.points.splice(0, count - 1);
    return 1;
  }
  return count;
}

export function reconcileStrokes(strokes: DrawingStroke[], pending: Map<string, PendingStroke>): DrawingStroke[] {
  const seen = new Set<string>();
  const result = strokes.map(stroke => {
    const local = pending.get(stroke.id);
    if (!local) return stroke;
    seen.add(stroke.id);
    const samePrefix = stroke.color === local.stroke.color && stroke.width === local.stroke.width &&
      stroke.tool === local.stroke.tool && stroke.points.length <= local.stroke.points.length &&
      stroke.points.every((point, index) => point[0] === local.stroke.points[index][0] && point[1] === local.stroke.points[index][1]);
    if (!samePrefix) {
      pending.delete(stroke.id);
      return stroke;
    }
    if (local.complete && stroke.points.length === local.stroke.points.length) {
      pending.delete(stroke.id);
      return stroke;
    }
    return local.stroke;
  });
  for (const [id, local] of pending) if (!seen.has(id)) result.push(local.stroke);
  return result;
}
