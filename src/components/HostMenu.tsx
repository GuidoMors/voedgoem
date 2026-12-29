import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/** "Host controls" in the top bar, after Admin, for games without a menu of their own. On phones it opens inside the hamburger menu. */
export function HostMenu({ children }: { children: ReactNode }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  // After every render: the top bar is built anew when a Cookaloor game starts or stops.
  useEffect(() => { setSlot(document.getElementById("host-slot")); });
  useEffect(() => {
    if (!open) return;
    // composedPath, because a clicked button can be gone from the page by the time this runs.
    const onPointer = (event: PointerEvent) => { if (root.current && !event.composedPath().includes(root.current)) setOpen(false); };
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") { setOpen(false); toggle.current?.focus(); } };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return slot && createPortal(
    <div className="host-menu" ref={root}>
      <button ref={toggle} type="button" className="navtab host-menu-toggle" aria-expanded={open} aria-controls="host-menu-panel" onClick={() => setOpen(value => !value)}>Host controls</button>
      {open && <div id="host-menu-panel" className="host-menu-panel" role="group" aria-label="Host controls">{children}</div>}
    </div>,
    slot
  );
}
