export function floodFill(
  pixels: Uint8ClampedArray, width: number, height: number, x: number, y: number, color: string
) {
  const start = y * width + x;
  const offset = start * 4;
  const target = pixels.slice(offset, offset + 4);
  const replacement = [
    parseInt(color.slice(1, 3), 16), parseInt(color.slice(3, 5), 16),
    parseInt(color.slice(5, 7), 16), 255
  ];
  if (target.every((value, index) => value === replacement[index])) return;

  const queue = new Uint32Array(width * height);
  let head = 0;
  let tail = 0;
  const enqueue = (index: number) => {
    const position = index * 4;
    if (pixels[position] !== target[0] || pixels[position + 1] !== target[1] ||
        pixels[position + 2] !== target[2] || pixels[position + 3] !== target[3]) return;
    pixels.set(replacement, position);
    queue[tail++] = index;
  };
  enqueue(start);
  while (head < tail) {
    const index = queue[head++];
    const column = index % width;
    if (column > 0) enqueue(index - 1);
    if (column + 1 < width) enqueue(index + 1);
    if (index >= width) enqueue(index - width);
    if (index < width * (height - 1)) enqueue(index + width);
  }
}
