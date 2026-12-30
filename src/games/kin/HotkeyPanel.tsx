import { useEffect, useRef, useState, type ReactNode } from "react";
import { archetypeStyle, GameCard, cardDef } from "./Cards";
import { CHARACTERS } from "./characters.data";
import { kinColor, kinInk } from "./colors";
import { sourceKey } from "./hotkeys";
import { cssVars, Icon, KeyCap } from "./ui";
import type { KinInfo, KinItem, KinMoveSource } from "./types";

export interface HotkeyAction { def: string; name: string; key: string; active: boolean; reason?: string }
export interface HotkeyOption { id: string; name: string; key: string; note?: string; chosen: boolean; reason?: string; card?: () => ReactNode }
export interface HotkeyExtra { id: string; label: string; icon?: string; on: boolean }

function Row({ letter, name, note, icon, active, reason, onClick, onHover }: { letter: string; name: string; note?: string; icon?: string; active?: boolean; reason?: string; onClick: () => void; onHover?: (on: boolean) => void }) {
  return <button type="button" className="k-hotkey" aria-pressed={!!active} aria-disabled={!!reason} aria-keyshortcuts={letter || undefined} title={reason} onClick={() => { if (!reason) onClick(); }} onPointerEnter={() => onHover?.(true)} onPointerLeave={() => onHover?.(false)}>
    {letter && <KeyCap letter={letter} />}{icon && <Icon id={icon} size={22} />}<span>{name}{note && <small>{note}</small>}</span>
  </button>;
}

// The actions of this phase with their keys, drawn on the World board's plane to the right of the tiles. What still has to be chosen for the active action stands next to it.
export function HotkeyPanel({ title, kins, actions, options, extras, extrasLabel, confirm, passLabel, tapped, onAction, onOption, onExtra, onConfirm, onCancel, onPass }: {
  title: string;
  kins: KinInfo[];
  actions: HotkeyAction[];
  options?: { label: string; list: HotkeyOption[] };
  extras: HotkeyExtra[];
  extrasLabel?: string;
  // The name on the button that uses the action, when it is not used by a click on the board. `off` says what is missing.
  confirm?: { label: string; off?: string };
  // What the space bar does now, when it does something.
  passLabel?: string;
  tapped: KinMoveSource[];
  onAction: (def: string) => void;
  onOption: (id: string) => void;
  onExtra: (id: string) => void;
  onConfirm: () => void;
  onCancel: () => void;
  onPass: () => void;
}) {
  const [hover, setHover] = useState<{ kind: "action" | "option"; id: string } | null>(null);
  const active = actions.find(entry => entry.active);
  const over = (kind: "action" | "option", id: string) => (on: boolean) => setHover(current => on ? { kind, id } : current?.id === id ? null : current);
  const shown = options?.list.find(entry => hover?.kind === "option" ? entry.id === hover.id : !!confirm && entry.chosen);
  const def = hover?.kind === "action" ? cardDef(actions.find(entry => entry.def === hover.id)?.def ?? "") : undefined;
  const card = def ? <GameCard def={def} kins={kins} /> : hover?.kind !== "action" && shown?.card?.();
  const names = tapped.map(source => `${source.name} (${source.power})`);
  if (actions.length === 0) return null;
  return <aside className={`k-keys ${active ? "busy" : ""}`} aria-label="Hotkeys">
    <section className="k-keys-list">
      <h3>{title}</h3>
      {actions.map(entry => <Row key={entry.def} letter={entry.key} name={entry.name} active={entry.active} reason={entry.reason} onClick={() => onAction(entry.def)} onHover={over("action", entry.def)} />)}
      {passLabel && <footer><button type="button" className="k-hotkey" aria-keyshortcuts="Space" onClick={onPass}><kbd className="k-key wide">Space</kbd><span>{passLabel}</span></button></footer>}
    </section>
    {active && <section className="k-keys-list k-keys-more" aria-label={`Choices for ${active.name}`}>
      {tapped.length > 0 && <p className="k-keys-tap" aria-live="polite">Taps {[...new Set(names)].map(name => { const count = names.filter(other => other === name).length; return `${count > 1 ? `${count} × ` : ""}${name}`; }).join(", ")}</p>}
      {options && <><h3>{options.label}</h3>{options.list.map(entry => <Row key={entry.id} letter={entry.key} name={entry.name} note={entry.note} active={entry.chosen} reason={entry.reason} onClick={() => onOption(entry.id)} onHover={over("option", entry.id)} />)}
        {options.list.length === 0 && <p>Nothing to choose.</p>}</>}
      {extras.length > 0 && <><h3>{extrasLabel}</h3>{extras.map((entry, i) => <Row key={entry.id} letter={i < 10 ? String((i + 1) % 10) : ""} name={entry.label} icon={entry.icon} active={entry.on} onClick={() => onExtra(entry.id)} />)}</>}
      <footer>{confirm && <button type="button" className="k-hotkey confirm" aria-disabled={!!confirm.off} title={confirm.off} onClick={() => { if (!confirm.off) onConfirm(); }}><kbd className="k-key wide">Enter</kbd><span>{confirm.label}</span></button>}
      <button type="button" className="k-hotkey" onClick={onCancel}><kbd className="k-key wide">Esc</kbd><span>Cancel</span></button></footer>
    </section>}
    {card && <div className="k-keys-card">{card}</div>}
  </aside>;
}

// Where the mouse was last, so that the cards appear next to it as soon as a key is pressed.
let mouse: [number, number] | null = null;
if (typeof window !== "undefined") window.addEventListener("pointermove", event => { if (event.pointerType !== "touch") mouse = [event.clientX, event.clientY]; }, { capture: true, passive: true });

// Small cards that follow the mouse: what will be tapped for the action.
export function MouseCards({ sources, kins, items }: { sources: KinMoveSource[]; kins: KinInfo[]; items: KinItem[] }) {
  const box = useRef<HTMLDivElement>(null);
  const place = () => {
    const element = box.current;
    if (!element || !mouse) return;
    const [x, y] = mouse;
    const { width, height } = element.getBoundingClientRect();
    element.style.left = `${x + 22 + width > window.innerWidth ? x - width - 14 : x + 22}px`;
    element.style.top = `${Math.min(y + 20, window.innerHeight - height - 8)}px`;
    element.style.visibility = "visible";
  };
  useEffect(() => {
    window.addEventListener("pointermove", place);
    return () => window.removeEventListener("pointermove", place);
  }, []);
  useEffect(place);
  if (sources.length === 0) return null;
  return <div ref={box} className="k-mouse-cards" aria-hidden="true">{sources.map(source => {
    const character = source.kind === "character" ? CHARACTERS.find(def => def.id === source.id) : undefined;
    const kin = kins.find(entry => entry.id === character?.kin);
    const archetype = cardDef(items.find(item => item.id === source.id)?.def ?? "")?.archetype ?? "universal";
    return <div key={sourceKey(source)} className="k-mouse-card" style={{ ...archetypeStyle(character?.archetypes ?? [archetype]), ...cssVars({ "--card": character ? kinColor(kin) : "#de7a2c", "--card-ink": kinInk(character ? kin : undefined) }) }}>
      <span>{source.name}</span><span className="cc-power"><span>{source.power}</span></span>
    </div>;
  })}</div>;
}

const TYPING = "input, textarea, select, [contenteditable='true']";

// Calls `onKey` for a single key press, unless the player is typing or a window is open, such as the chat. Return true when the key did something.
export function useHotkeys(onKey: (key: string) => boolean) {
  const latest = useRef(onKey);
  latest.current = onKey;
  useEffect(() => {
    // The key that did something last. While it is held down, its repeats must not press a button that has the focus.
    let used = "";
    // Whether the focus was moved with the Tab key: Enter and the space bar then keep their normal meaning. A button that was only clicked does not count.
    let tabbed = false;
    const onPointer = () => { tabbed = false; };
    const listen = (event: KeyboardEvent) => {
      if (event.key === "Tab") tabbed = true;
      if (event.repeat) { if (event.key === used) { event.preventDefault(); event.stopPropagation(); } return; }
      used = "";
      if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest(TYPING) || document.querySelector(".k-dim:not([hidden]), .modal-backdrop")) return;
      if ((event.key === "Enter" || event.key === " ") && tabbed && target?.matches("button, a, summary, [role='button']")) return;
      if (!latest.current(event.key.length === 1 ? event.key.toLowerCase() : event.key)) return;
      used = event.key;
      event.preventDefault();
      event.stopPropagation();
    };
    window.addEventListener("keydown", listen, true);
    window.addEventListener("pointerdown", onPointer, true);
    return () => { window.removeEventListener("keydown", listen, true); window.removeEventListener("pointerdown", onPointer, true); };
  }, []);
}
