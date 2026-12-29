import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/** "Host controls" in the top bar, after Admin: Force pass for the host and the shared test-bot panel for admins. On phones it opens inside the hamburger menu. */
export function HostMenu({ children }: { children: ReactNode }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => { setSlot(document.getElementById("dworf-host-slot")); }, []);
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
    <div className="dworf-host" ref={root}>
      <button type="button" className="dworf-host-toggle" aria-expanded={open} aria-controls="dworf-host-menu" onClick={() => setOpen(value => !value)}>Host controls</button>
      {open && <div id="dworf-host-menu" className="dworf-host-menu">{children}</div>}
    </div>,
    slot
  );
}
