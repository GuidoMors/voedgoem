import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

/** "Host controls" in the top bar during a match. On phones it sits inside the hamburger menu. */
export function HostMenu({ onEndGame }: { onEndGame: () => void }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [open, setOpen] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => { setSlot(document.getElementById("wordle-host-slot")); }, []);
  useEffect(() => {
    if (!open) { setConfirmEnd(false); return; }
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
    <div className="wp-host" ref={root}>
      <button type="button" aria-expanded={open} aria-controls="wp-host-menu" onClick={() => setOpen(value => !value)}>Host controls</button>
      {open && <div id="wp-host-menu" className="wp-host-menu">
        {confirmEnd
          ? <>
              <p>End the game for everyone?</p>
              <button type="button" className="wp-primary" onClick={() => { setOpen(false); onEndGame(); }}>Yes, end game</button>
              <button type="button" onClick={() => setConfirmEnd(false)}>Cancel</button>
            </>
          : <button type="button" onClick={() => setConfirmEnd(true)}>End game</button>}
      </div>}
    </div>,
    slot
  );
}
