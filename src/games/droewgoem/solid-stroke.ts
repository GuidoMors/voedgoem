import type { DrawingPoint, DrawingStroke } from "./types";

type Surface = Pick<CanvasRenderingContext2D, "fillStyle" | "fillRect">;

export function drawSolidStroke(surface: Surface, stroke: DrawingStroke, width: number, height: number) {
  if (!stroke.points.length) return;
  const diameter = Math.max(1, Math.round(stroke.width));
  const radius = diameter / 2;
  const rows: { y: number; left: number; length: number }[] = [];
  for (let y = 0; y < diameter; y++) {
    const dy = y + 0.5 - radius;
    const half = Math.sqrt(radius * radius - dy * dy);
    const left = Math.ceil(radius - half - 0.5);
    const right = Math.floor(radius + half - 0.5);
    if (left <= right) rows.push({ y: y - Math.floor(radius), left: left - Math.floor(radius), length: right - left + 1 });
  }
  surface.fillStyle = stroke.color;
  const pixel = (point: DrawingPoint): DrawingPoint => [
    Math.min(width - 1, Math.floor(point[0] * width / 1000)),
    Math.min(height - 1, Math.floor(point[1] * height / 1000))
  ];
  const stamp = (x: number, y: number) => {
    for (const row of rows) surface.fillRect(x + row.left, y + row.y, row.length, 1);
  };
  let [x, y] = pixel(stroke.points[0]);
  stamp(x, y);
  for (const point of stroke.points.slice(1)) {
    const [targetX, targetY] = pixel(point);
    const dx = Math.abs(targetX - x);
    const dy = Math.abs(targetY - y);
    const sx = x < targetX ? 1 : -1;
    const sy = y < targetY ? 1 : -1;
    let error = dx - dy;
    while (x !== targetX || y !== targetY) {
      const twice = 2 * error;
      if (twice > -dy) { error -= dy; x += sx; }
      if (twice < dx) { error += dx; y += sy; }
      stamp(x, y);
    }
  }
}
