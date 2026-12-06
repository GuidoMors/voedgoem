const BLOCKING_TILES = new Set([
  "table1", "cuttingboard1", "submitcounter1", "servingtray", "banbutton", "trash1", "furnace1",
  "sink_bottom_1", "sink_left_1", "sink_right_1", "sink_top_1",
  "tomatodispenser", "potatodispenser", "cheesedispenser", "cabbagedispenser",
  "bundispenser", "meatdispenser", "cucumberdispenser", "sausagedispenser",
  "platedispenser1"
]);

export const isBlockingTile = (tile: string | undefined) => tile !== undefined && BLOCKING_TILES.has(tile);

// Leave space between rows for all chefs, above the tile backgrounds.
export const itemLayerDepth = (row: number, height: number) => (height + row + 2) * 1000;
export const playerLayerDepth = (y: number, height: number, rank: number) =>
  itemLayerDepth(Math.floor(y + 0.5), height) + rank + 1;

// Cut foreground counters out of the body, not the head, hat or skin hands. Entire
// characters can then stack in exact Y order without interleaving their layers.
export function avatarBlockClip(grid: string[][], x: number, y: number, cell: number, width: number, height: number): string {
  const left = (x + 0.5) * cell - width / 2;
  const top = (y + 0.5) * cell - height * 0.5;
  const rectangle = (x1: number, y1: number, x2: number, y2: number) => `M${x1} ${y1}H${x2}V${y2}H${x1}Z`;
  // Include canvas overflow (150% height), held items and the team shadow.
  const bounds = { left: -width, top: -height, right: width * 2, bottom: height * 2 };
  const paths = [rectangle(bounds.left, bounds.top, bounds.right, bounds.bottom)];
  const firstRow = Math.max(0, Math.floor(y + 0.5) + 1);
  const lastRow = Math.min(grid.length - 1, Math.floor((top + bounds.bottom) / cell));
  for (let column = Math.max(0, Math.floor((left + bounds.left) / cell)); column <= Math.floor((left + bounds.right) / cell); column++) {
    for (let row = firstRow; row <= lastRow; row++) {
      if (!isBlockingTile(grid[row][column])) continue;
      const startRow = row;
      // Neighboring block images overlap vertically; make one hole per run.
      while (row < lastRow && isBlockingTile(grid[row + 1][column])) row++;
      const x1 = Math.max(bounds.left, column * cell - left);
      const y1 = Math.max(bounds.top, startRow * cell - top);
      const x2 = Math.min(bounds.right, (column + 1) * cell - left);
      const y2 = Math.min(bounds.bottom, (row + 4 / 3) * cell - top);
      if (x1 < x2 && y1 < y2) paths.push(rectangle(x1, y1, x2, y2));
    }
  }
  return `path(evenodd, "${paths.join(" ")}")`;
}
