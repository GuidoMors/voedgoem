import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/** "Host controls" in the top bar, after Admin. On phones it opens inside the hamburger menu. */
export function HostMenu({ children }: { children: ReactNode }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => { setSlot(document.getElementById("thirtyone-host-slot")); }, []);
  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return slot && createPortal(
    <div className="ts-host" ref={root}>
      <button type="button" className="navtab ts-host-toggle" aria-expanded={open} aria-controls="ts-host-menu" onClick={() => setOpen(value => !value)}>Host controls</button>
      {open && <div id="ts-host-menu" className="ts-host-menu">{children}</div>}
    </div>,
    slot
  );
}
