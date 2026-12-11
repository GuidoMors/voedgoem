export const DRAWING_WIDTH = 1600;
export const DRAWING_HEIGHT = 1000;
export const DRAWING_COORDINATE_MAX = 2000;
export const MAX_BRUSH_WIDTH = 80;
export const TILE_SIZE = 32;
export const TILE_COLUMNS = Math.ceil(DRAWING_WIDTH / TILE_SIZE);
export const TILE_ROWS = Math.ceil(DRAWING_HEIGHT / TILE_SIZE);

export function drawingPixel(coordinate: number, size: number) {
  return Math.min(size - 1, Math.floor(coordinate * size / DRAWING_COORDINATE_MAX));
}
