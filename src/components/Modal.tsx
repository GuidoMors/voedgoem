import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/** The element in the modal's header row that content can render into, outside the scrolling body. */
const ModalHeadSlotContext = createContext<HTMLElement | null>(null);

/** Renders children into the enclosing modal's header row, or in place when there is none. */
export function ModalHeadContent({ children }: { children: ReactNode }) {
  const slot = useContext(ModalHeadSlotContext);
  return slot ? createPortal(children, slot) : <>{children}</>;
}

export function Modal({ title, onClose, children, wide, gameTheme, themeGame, className = "", headSlot = false }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean; gameTheme?: string | null; themeGame?: string | null; className?: string; headSlot?: boolean }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return createPortal(
    <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && onClose()}>
      <div className={`modal card ${wide ? "wide" : ""} ${gameTheme ? "stats-modal" : ""} ${className}`} data-game={themeGame ?? gameTheme ?? undefined} role="dialog" aria-modal="true" aria-label={title}>
        <div className="row between modal-head">
          {headSlot ? <div className="modal-head-slot" ref={setSlot} /> : <h2>{title}</h2>}
          <button onClick={onClose} aria-label="Close">✕</button>
        </div>
        <ModalHeadSlotContext.Provider value={headSlot ? slot : null}>
          <div className="modal-body">{children}</div>
        </ModalHeadSlotContext.Provider>
      </div>
    </div>,
    document.body
  );
}
