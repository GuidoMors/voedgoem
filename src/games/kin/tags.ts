import type { Tag } from "./world3d/cue";

// Short texts above a tile, from the board to the layer that shows them (Shows.tsx).
let listener: ((tag: Tag) => void) | null = null;
export const showTag = (tag: Tag) => listener?.(tag);
export function onTags(next: (tag: Tag) => void) {
  listener = next;
  return () => { if (listener === next) listener = null; };
}
