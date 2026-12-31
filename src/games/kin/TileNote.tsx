import { useEffect, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { COLS } from "./geometry";
import { Icon } from "./ui";
import type { KinWorld } from "./types";

export interface TileNoteAt { tile: number; x: number; y: number }
type Block = KinWorld["blocks"][number]["kind"];
const BLOCKS: Record<Block, string> = { ruins: "Ruins", treasure: "Treasure block", relic: "Relic block" };
// A mouse that is only clicked can still shiver a little.
const STILL = 2;

// What a clicked tile is. It lies above the mouse and goes away as soon as the mouse moves, or something else is done.
export function TileNote({ at: { tile, x, y }, name, blocks, onClose }: { at: TileNoteAt; name: string; blocks: Block[]; onClose: () => void }) {
  const note = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useLayoutEffect(() => {
    const box = note.current!.getBoundingClientRect(), above = y - box.height - 20;
    note.current!.style.left = `${Math.max(8, Math.min(window.innerWidth - box.width - 8, x - box.width / 2))}px`;
    note.current!.style.top = `${above >= 8 ? above : y + 24}px`;
  }, [tile, x, y]);
  useEffect(() => {
    const move = (event: PointerEvent) => { if (Math.hypot(event.clientX - x, event.clientY - y) > STILL) close.current(); };
    const end = () => close.current();
    window.addEventListener("pointermove", move, true);
    for (const type of ["pointerdown", "wheel", "keydown", "blur"]) window.addEventListener(type, end, true);
    return () => {
      window.removeEventListener("pointermove", move, true);
      for (const type of ["pointerdown", "wheel", "keydown", "blur"]) window.removeEventListener(type, end, true);
    };
  }, [x, y]);
  return createPortal(<div ref={note} className="k-tile-note k-slab" role="status">
    <strong>{name}</strong>
    {blocks.map((kind, index) => <span className="k-tile-block" key={index}><Icon id={kind} size={24} /> {BLOCKS[kind]}</span>)}
    <span>Row: {Math.floor(tile / COLS) + 1}</span>
    <span>Column: {(tile % COLS) + 1}</span>
  </div>, document.body);
}
