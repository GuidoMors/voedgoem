import { useEffect, useLayoutEffect, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Person } from "../../avatar/Avatar";
import { INK, kinColor, kinInk } from "./colors";
import { iconUrl, RESOURCE_ICON } from "./icons";
import { NumberInput } from "./NumberInput";
import type { KinInfo } from "./types";

export const cssVars = (vars: Record<string, string | number | undefined>) => vars as CSSProperties;
export const BASIC = ["gold", "lumber", "stone", "food"];
export const capital = (word: string) => word[0].toUpperCase() + word.slice(1);

export function Icon({ id, size = 22, label, className = "" }: { id: string; size?: number; label?: string; className?: string }) {
  return <img className={`k-icon ${className}`} src={iconUrl(id)} alt={label ?? ""} title={label} width={size} height={size} draggable={false} />;
}

// A key of the keyboard.
export const KeyCap = ({ letter }: { letter: string }) => <kbd className="k-key" title={`Hotkey ${letter.toUpperCase()}`}>{letter.toUpperCase()}</kbd>;

export function RiverIcon({ size = 22 }: { size?: number }) {
  const path = "M3 9 C9 3 13 15 19 9 S27 9 27 9 M3 19 C9 13 13 25 19 19 S27 19 27 19";
  return <svg className="k-icon" width={size} height={size} viewBox="0 0 30 30" role="img" aria-label="River"><path d={path} fill="none" stroke="#111" strokeWidth="6" strokeLinecap="round" /><path d={path} fill="none" stroke="#5fb4f0" strokeWidth="3" strokeLinecap="round" /></svg>;
}

// Shows a floating note next to its content on hover or focus. It is drawn on top of everything, so no card or board can cut it off.
export function Tip({ content, children, className = "", label, wide }: { content: ReactNode; children: ReactNode; className?: string; label: string; wide?: boolean }) {
  const anchor = useRef<HTMLSpanElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const timer = useRef(0);
  const [open, setOpen] = useState(false);
  const show = () => { window.clearTimeout(timer.current); setOpen(true); };
  // A short wait, so the pointer can move onto the note to click a link in it.
  const hide = () => { window.clearTimeout(timer.current); timer.current = window.setTimeout(() => setOpen(false), 140); };
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useLayoutEffect(() => {
    if (!open || !anchor.current || !tip.current) return;
    const from = anchor.current.getBoundingClientRect();
    const box = tip.current.getBoundingClientRect();
    const left = Math.max(8, Math.min(window.innerWidth - box.width - 8, from.left + from.width / 2 - box.width / 2));
    const above = from.top - box.height - 8;
    const top = above >= 8 ? above : Math.min(window.innerHeight - box.height - 8, from.bottom + 8);
    tip.current.style.left = `${left}px`;
    tip.current.style.top = `${Math.max(8, top)}px`;
  }, [open]);
  return (
    <span ref={anchor} className={className} tabIndex={0} aria-label={label} onPointerEnter={show} onPointerLeave={hide} onFocus={show} onBlur={hide}
      onClick={event => { event.stopPropagation(); show(); }} onKeyDown={event => { if (event.key === "Escape") setOpen(false); event.stopPropagation(); }}>
      {children}
      {open && createPortal(
        <div ref={tip} className={`k-tip ${wide ? "wide" : ""}`} role="tooltip" onPointerDown={event => event.stopPropagation()} onClick={event => event.stopPropagation()}>{content}</div>,
        document.body)}
    </span>
  );
}

export function InfoTip({ label = "More information", children }: { label?: string; children: ReactNode }) {
  return <Tip className="k-info" label={label} content={children} wide>i</Tip>;
}

// A chunky button. `off` greys it out and says why on hover.
export function Btn({ primary, danger, off, className = "", children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { primary?: boolean; danger?: boolean; off?: string | false | null }) {
  return <button type="button" {...props} disabled={props.disabled || !!off} title={off || props.title} className={`k-btn k-slab ${primary ? "gold" : ""} ${danger ? "red" : ""} ${className}`}>{children}</button>;
}

export interface Option { id: string; label: ReactNode; icon?: string; color?: string; disabled?: string }

// Choices as chips: one of them, or several when `multi`.
export function Choices({ label, options, value, onChange, hideLabel }: { label: string; options: Option[]; value: string | string[]; onChange: (id: string) => void; hideLabel?: boolean }) {
  const chosen = (id: string) => Array.isArray(value) ? value.includes(id) : value === id;
  return <div className="k-choices" role="group" aria-label={label}>
    {!hideLabel && <h4 className="k-caps">{label}</h4>}
    <div className="k-chips">
      {options.map(option => <button key={option.id} type="button" className="k-chip" aria-pressed={chosen(option.id)} disabled={!!option.disabled} title={option.disabled} onClick={() => onChange(option.id)}>
        {option.icon && <Icon id={option.icon} size={22} />}
        {option.color && <i className="k-dot" style={{ background: option.color }} />}
        {option.label}{chosen(option.id) && <span aria-hidden="true">✓</span>}
      </button>)}
      {options.length === 0 && <span className="k-note">Nothing to choose.</span>}
    </div>
  </div>;
}

export const resourceOptions = (list = BASIC): Option[] => list.map(id => ({ id, label: capital(id), icon: RESOURCE_ICON[id] }));

// Pick a player: a plate in the colour of their Kin, with their avatar.
export function PlayerChoices({ label, players, value, onChange, names, kinOf }: { label: string; players: string[]; value: string; onChange: (id: string) => void; names: Record<string, string>; kinOf: (id: string) => KinInfo | undefined }) {
  return <div className="k-choices k-partners" role="group" aria-label={label}>
    <h4 className="k-caps">{label}</h4>
    <div className="k-chips">{players.map(id => {
      const kin = kinOf(id);
      return <button key={id} type="button" className="k-partner" aria-pressed={value === id} style={cssVars({ "--face": kinColor(kin), "--ink": kinInk(kin) })} onClick={() => onChange(id)}>
        <Person id={id} name={names[id] ?? "?"} size={20} />
        <span className="k-partner-kin">{kin?.name ?? "No Kin"}</span>
      </button>;
    })}</div>
  </div>;
}

// A resource with its icon, how much there is, and an amount to choose.
export function ResourceTile({ id, have, value, max, onChange, label }: { id: string; have?: ReactNode; value: number; max?: number; onChange: (value: number) => void; label: string }) {
  const name = id === "tradegood" ? "Tradegoods" : capital(id);
  return <div className="k-res">
    <Icon id={RESOURCE_ICON[id]} size={40} />
    <span className="k-res-name">{name}{have !== undefined && <> · have {have}</>}</span>
    <NumberInput aria-label={label} min={0} max={max} value={value} onValueChange={next => onChange(Math.min(max ?? Infinity, Math.max(0, Math.floor(Number(next) || 0))))} />
  </div>;
}

// The basic resources that were picked, as filled hexagons, and an open one for each that is still missing.
export function PickedSlots({ picked, needed }: { picked: Record<string, number>; needed: number }) {
  const list = BASIC.flatMap(id => Array<string>(picked[id] ?? 0).fill(id));
  if (needed > 12) return <strong>{list.length} of {needed} picked</strong>;
  return <div className="k-slots">
    {list.map((id, index) => <span key={index} className="k-slot filled"><span><Icon id={RESOURCE_ICON[id]} size={34} label={id} /></span></span>)}
    {Array.from({ length: Math.max(0, needed - list.length) }, (_, index) => <span key={`open${index}`} className="k-slot"><span>?</span></span>)}
    <strong className={list.length > needed ? "k-bad" : ""}>{list.length} of {needed} picked</strong>
  </div>;
}

export type Tone = "event" | "discovery" | "expansion" | "control" | "law" | "tactics" | "treaty" | "technology" | "neutral";

/** A popup over the dimmed game. Without `onClose` it is a decision that has to be made: it can then be put aside to look at the board, and `attention` false keeps it aside while others decide. */
export function Popup({ title, sub, tone = "neutral", children, footer, onClose, attention = true, aside, width = 760, sticky }: {
  title: string; sub?: ReactNode; tone?: Tone; children: ReactNode; footer?: ReactNode; onClose?: () => void; attention?: boolean; aside?: string; width?: number; sticky?: boolean;
}) {
  const [open, setOpen] = useState(attention);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const box = useRef<HTMLElement>(null);
  const leave = onClose ?? (() => setOpen(false));
  const latest = useRef(leave);
  latest.current = leave;
  useEffect(() => { setOpen(attention); setSlot(document.getElementById("kin-minis")); }, [attention]);
  useEffect(() => {
    if (!open) return;
    box.current?.focus({ preventScroll: true });
    const onKey = (event: globalThis.KeyboardEvent) => { if (event.key === "Escape" && !document.querySelector(".modal-backdrop")) latest.current(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  const stop = (event: { stopPropagation: () => void }) => event.stopPropagation();
  return <>
    {!open && slot && createPortal(<button type="button" className="k-mini k-slab" onClick={() => setOpen(true)}><strong>{title}</strong> {aside ?? "Open"}</button>, slot)}
    {createPortal(
      <div className="k-dim" hidden={!open} onPointerDown={stop} onClick={stop} onMouseDown={event => { if (event.target === event.currentTarget && !sticky) leave(); }}>
        <section ref={box} tabIndex={-1} className={`k-popup k-slab tone-${tone}`} role="dialog" aria-modal="true" aria-label={title} style={{ width: `min(${width}px, 100%)` }}>
          <header>
            <h2>{title}</h2>
            <span className="k-popup-sub">{sub}</span>
            <button type="button" className="k-x" aria-label={onClose ? "Close" : "Put aside to look at the board"} title={onClose ? "Close" : "Look at the board"} onClick={leave}>
              <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d={onClose ? "M2 2l14 14M16 2L2 16" : "M2 13h14"} stroke="currentColor" strokeWidth="3.5" /></svg>
            </button>
          </header>
          <div className="k-popup-body">{children}</div>
          {footer && <footer>{footer}</footer>}
        </section>
      </div>, document.body)}
  </>;
}

// A bar in the colour of a player's Kin with their avatar, used for the player list of the game and of the setup.
export function PlayerBar({ id, name, kin, isYou, connected, onTurn, selected, onClick, note }: { id: string; name: string; kin?: KinInfo; isYou?: boolean; connected: boolean; onTurn?: boolean; selected?: boolean; onClick?: () => void; note?: string }) {
  const props = {
    className: `k-player k-slab ${onTurn ? "on-turn" : ""} ${selected ? "selected" : ""}`,
    style: cssVars({ "--kin": kinColor(kin), "--ink": kin ? kinInk(kin) : INK }),
    "aria-current": onTurn ? "true" as const : undefined
  };
  const inner = <><Person id={id} name={name} size={46} isYou={isYou} disconnected={!connected} /><span className="k-player-kin">{note ?? kin?.name ?? "No Kin yet"}</span></>;
  return onClick ? <button type="button" {...props} aria-pressed={selected} onClick={onClick}>{inner}</button> : <div {...props}>{inner}</div>;
}

export const pressable = (onClick?: () => void) => onClick ? {
  onClick: (event: MouseEvent<HTMLElement>) => { event.stopPropagation(); onClick(); },
  role: "button",
  tabIndex: 0,
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
    if (event.target !== event.currentTarget || (event.key !== "Enter" && event.key !== " ")) return;
    event.preventDefault();
    onClick();
  }
} : {};
