export const DRAWING_WIDTH = 1600;
export const DRAWING_HEIGHT = 1000;
export const DRAWING_COORDINATE_MAX = 2000;
export const MAX_BRUSH_WIDTH = 80;
export const TILE_SIZE = 32;
export const TILE_COLUMNS = Math.ceil(DRAWING_WIDTH / TILE_SIZE);
export const TILE_ROWS = Math.ceil(DRAWING_HEIGHT / TILE_SIZE);

/** The drawer's screen decides the shape of a drawing, between an upright 3:4 and a wide 21:9. */
export const MIN_DRAWING_ASPECT = 3 / 4;
export const MAX_DRAWING_ASPECT = 21 / 9;

/** Every shape has about as many pixels as 1600×1000, so that none costs more to store or send. */
export function drawingSize(aspect: number) {
  const width = Math.round(Math.sqrt(DRAWING_WIDTH * DRAWING_HEIGHT * Math.min(MAX_DRAWING_ASPECT, Math.max(MIN_DRAWING_ASPECT, aspect))));
  return { width, height: Math.round(DRAWING_WIDTH * DRAWING_HEIGHT / width) };
}

export function drawingPixel(coordinate: number, size: number) {
  return Math.min(size - 1, Math.floor(coordinate * size / DRAWING_COORDINATE_MAX));
}
