import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { CRESCENT } from "./art";
import {
  MAX_GHOST_SYMBOLS, actionFromDraft, draftFromAction, pickLimit, potionTarget, roleName, targetChoices, type ActionDraft
} from "./logic";
import { RoleIcon } from "./Village";
import type { WerewolvesRoleId, WerewolvesSeat, WerewolvesSnapshot, WerewolvesStep } from "./types";

/** One of the possible answers in a step. */
export interface Answer { text: string; on: boolean; pick: () => void; danger?: boolean }

/** Yes/no and similar buttons of which one is pressed. */
function Options({ label, options }: { label: string; options: Answer[] }) {
  return <div role="group" aria-label={label} className="ww-options">
    {options.map(option => <button key={option.text} type="button" className={`ww-option${option.danger ? " danger" : ""}`} aria-pressed={option.on} onClick={option.pick}>{option.text}</button>)}
  </div>;
}

/** A role symbol as a coloured tile, used in a ghost's message. */
export function SymbolTile({ snapshot, role, size }: { snapshot: WerewolvesSnapshot; role: WerewolvesRoleId; size: number }) {
  const info = snapshot.roleCatalog.find(item => item.id === role);
  return <span className={`ww-symbol ${info?.faction ?? ""}`} role="img" aria-label={roleName(snapshot, role)} title={roleName(snapshot, role)}>
    <RoleIcon snapshot={snapshot} role={role} size={size} />
  </span>;
}

/** The ghost composes their message: tap a symbol to add it, tap it in the message to remove it. */
function GhostMessagePicker({ snapshot, symbols, onChange }: { snapshot: WerewolvesSnapshot; symbols: WerewolvesRoleId[]; onChange: (symbols: WerewolvesRoleId[]) => void }) {
  return <div className="ww-ghost-picker">
    <div className="ww-ghost-symbols" role="group" aria-label="Message">
      {symbols.map((role, index) => <button key={index} type="button" className="ww-symbol-button" aria-label={`Remove ${roleName(snapshot, role)}`} onClick={() => onChange(symbols.filter((_, item) => item !== index))}>
        <SymbolTile snapshot={snapshot} role={role} size={34} />
      </button>)}
      {Array.from({ length: MAX_GHOST_SYMBOLS - symbols.length }, (_, index) => <span key={`empty-${index}`} className="ww-symbol empty" aria-hidden="true" />)}
    </div>
    <div className="ww-ghost-palette" role="group" aria-label="Role symbols">
      {snapshot.roleCatalog.map(role => <button key={role.id} type="button" className="ww-symbol-button" disabled={symbols.length >= MAX_GHOST_SYMBOLS} aria-label={`Add ${role.name}`} title={role.name} onClick={() => onChange([...symbols, role.id])}>
        <SymbolTile snapshot={snapshot} role={role.id} size={26} />
      </button>)}
    </div>
  </div>;
}

/** The town name is sent a moment after typing stops, and shows what others type while this field is not in use. */
function TownName({ value, onChange }: { value: string; onChange: (name: string) => void }) {
  const [name, setName] = useState(value);
  const [typing, setTyping] = useState(false);
  const timer = useRef(0);
  const latest = useRef(onChange);
  latest.current = onChange;
  useEffect(() => { if (!typing) setName(value); }, [value, typing]);
  const send = (text: string) => {
    window.clearTimeout(timer.current);
    if (text.trim() && text !== value) latest.current(text);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return <form className="ww-town-name" onSubmit={(event: FormEvent) => { event.preventDefault(); send(name); }}>
    <label>Town name<input value={name} maxLength={60} autoComplete="off" onFocus={() => setTyping(true)}
      onBlur={() => { setTyping(false); send(name); }}
      onChange={event => {
        const text = event.target.value;
        setName(text);
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => send(text), 500);
      }} /></label>
  </form>;
}

/** The contents of a Moon card, shared by the rules, the mayor's choice and the card in play. */
export function MoonCardContents({ card }: { card: WerewolvesSnapshot["moonCatalog"][number] }) {
  return <>
    <span className="ww-moon-title"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d={CRESCENT} /></svg><strong>{card.name}</strong></span>
    {card.condition && <em className="ww-moon-condition">{card.condition}</em>}
    <span className="ww-moon-rule">{card.rule}</span>
  </>;
}

export interface StepChoice {
  /** The players that can be picked; empty when this step is not about picking a player. */
  options: WerewolvesSeat[];
  picked: string[];
  limit: number;
  toggle: (id: string) => void;
  /** Takes the picked players back. */
  clear: (() => void) | null;
  /** The answers besides a player, such as yes, no or skip. */
  answers: Answer[];
  /** Separate questions within one step, answered one by one: the Alchemist's potions. */
  questions: { label: string; note?: string; answers: Answer[] }[];
  /** Controls that are more than a few answers, such as the Moon cards. */
  special: ReactNode;
  /** The answers and special controls together: everything that cannot be done by picking a house. */
  controls: ReactNode;
}

/**
 * The choice someone makes in the current step, for the player themselves or recorded by the GM.
 * Every complete change is sent at once; the GM still confirms the step.
 */
export function useStepChoice({ snapshot, step, actorId, action, onChange }: {
  snapshot: WerewolvesSnapshot;
  step: WerewolvesStep | null;
  actorId?: string;
  action?: Record<string, unknown> | null;
  onChange: (value: Record<string, unknown>) => void;
}): StepChoice | null {
  const key = `${step?.id}|${JSON.stringify(action ?? null)}`;
  const [state, setState] = useState(() => ({ key, draft: draftFromAction(action, step?.kind) }));
  // What the server has recorded wins over a local draft, for example when the GM changes it.
  const draft = state.key === key ? state.draft : draftFromAction(action, step?.kind);
  if (!step) return null;

  const { kind } = step;
  const update = (patch: Partial<ActionDraft>, send = true) => {
    const next = { ...draft, ...patch };
    setState({ key, draft: next });
    if (send) onChange(actionFromDraft(kind, next));
  };
  const potion = kind === "alchemist-actions" ? potionTarget(snapshot) : null;
  const candidates = kind === "alchemist-actions" && !snapshot.resources?.poison ? []
    : kind === "good-manners-violation" ? snapshot.seats.filter(seat => seat.alive) : targetChoices(snapshot, step, actorId ?? step.actorId ?? step.voterId);
  const limit = pickLimit(step, candidates.length);
  // The player who is saved cannot be poisoned as well.
  const options = limit ? candidates.filter(seat => !(kind === "alchemist-actions" && draft.usePotion && seat.id === potion)) : [];
  const several = ["lovers", "defiler-mark", "mistrust-vote", "good-manners-violation"].includes(kind);
  const pair = kind === "lovers" || kind === "defiler-mark";

  const poisonTarget = draft.usePotion ? draft.secondTargetId : draft.targetId || draft.secondTargetId;
  const setAlchemist = (potionOn: boolean, poison: string) => update({
    usePotion: potionOn, usePoison: !!poison,
    targetId: potionOn ? potion ?? "" : poison, secondTargetId: potionOn ? poison : ""
  });
  const setSeveral = (ids: string[]) => {
    const patch = { selectedIds: ids, targetId: ids[0] ?? "", secondTargetId: ids[1] ?? "" };
    const recorded = draftFromAction(action, kind).selectedIds.length > 0;
    if (!pair || ids.length === limit) return update(patch);
    // Half a pair is not a choice yet; take back what was recorded before.
    if (!recorded) return update(patch, false);
    // Kept for when the server has taken it back, so that the other pick stays.
    setState({ key: `${step.id}|null`, draft: { ...draft, ...patch } });
    onChange({});
  };

  const picked = kind === "alchemist-actions" ? draft.usePoison && poisonTarget ? [poisonTarget] : []
    : several ? draft.selectedIds : draft.targetId && !draft.pass ? [draft.targetId] : [];
  const toggle = (id: string) => {
    if (!options.some(option => option.id === id)) return;
    const on = picked.includes(id);
    if (kind === "alchemist-actions") setAlchemist(draft.usePotion, on ? "" : id);
    else if (several) setSeveral(on ? picked.filter(item => item !== id) : picked.length < limit ? [...picked, id] : [...picked.slice(0, -1), id]);
    else if (!on) update({ targetId: id, pass: false });
  };
  const passes = draft.pass && ["wolf-target", "silence-target", "hunter-shot"].includes(kind);
  const clear = !picked.length && !passes ? null : () => {
    if (kind === "alchemist-actions") setAlchemist(draft.usePotion, "");
    else if (several) setSeveral([]);
    else if (kind === "mayor-election" && actorId) update({ targetId: "" });
    else { update({ targetId: "", pass: false }, false); onChange({}); }
  };

  const pass = (text: string): Answer[] => [{ text, on: draft.pass, pick: () => update({ pass: true, targetId: "" }) }];
  const yesNo = (value: string, set: (value: string) => void): Answer[] => [
    { text: "Yes", on: value === "yes", pick: () => set("yes") }, { text: "No", on: value === "no", pick: () => set("no") }
  ];
  const answers = ((): Answer[] => {
    switch (kind) {
      case "mayor-nominations": return yesNo(draft.candidate, candidate => update({ candidate }));
      case "skip-vote":
      case "judge-intervention": return yesNo(draft.boolean, boolean => update({ boolean }));
      case "big-bad-wolf": return [
        { text: "Pass", on: draft.boolean !== "kill", pick: () => update({ pass: true, boolean: "" }) },
        { text: "KILL", on: draft.boolean === "kill", pick: () => update({ pass: false, boolean: "kill" }), danger: true }
      ];
      // Without an actor this is the GM's own decision, which has to be a candidate.
      case "mayor-election": return actorId ? [{ text: "Abstain", on: !!action && !draft.targetId, pick: () => update({ targetId: "" }) }] : [];
      case "wolf-target": return pass(snapshot.isGM ? "Skip" : "Skip the attack");
      case "silence-target": return pass("Do not silence anyone");
      case "hunter-shot": return pass("Do not shoot");
      default: return [];
    }
  })();
  const poisonNow = draft.usePoison ? poisonTarget : "";
  // The GM can only continue after an answer, so skipping is an answer as well.
  const questions: StepChoice["questions"] = kind !== "alchemist-actions" ? [] : [
    !snapshot.resources?.potion ? { label: "Potion", note: "Used up", answers: [] } : {
      label: "Potion", note: potion ? undefined : "Nobody to save",
      answers: [
        ...potion ? [{ text: `Save ${snapshot.seats.find(seat => seat.id === potion)?.username}`, on: draft.usePotion, pick: () => setAlchemist(true, poisonNow !== potion ? poisonNow : "") }] : [],
        { text: "Skip", on: !!action && !draft.usePotion, pick: () => setAlchemist(false, poisonNow) }
      ]
    },
    !snapshot.resources?.poison ? { label: "Poison", note: "Used up", answers: [] } : {
      label: "Poison",
      answers: [
        { text: "Skip", on: !!action && !draft.usePoison, pick: () => setAlchemist(draft.usePotion, "") },
        ...options.map(seat => ({ text: seat.username, on: poisonNow === seat.id, pick: () => setAlchemist(draft.usePotion, seat.id) }))
      ]
    }
  ];
  const offers = Array.isArray(step.data?.offers) ? step.data.offers.map(String) : snapshot.moonOffers;
  const special = (() => {
    switch (kind) {
      case "town-name": return <TownName value={draft.name} onChange={name => onChange({ name })} />;
      case "ghost-message": return <GhostMessagePicker snapshot={snapshot} symbols={draft.symbols} onChange={symbols => update({ symbols })} />;
      case "moon-offer": return offers.length
        ? <div role="group" aria-label="Moon card" className="ww-moon-offers">{offers.map(id => <button key={id} type="button" className="ww-moon-card" aria-pressed={draft.card === id} onClick={() => update({ card: id })}>
          <MoonCardContents card={snapshot.moonCatalog.find(item => item.id === id) ?? { id, name: id, rule: "" }} />
        </button>)}</div>
        : <p>There are no Moon cards left to choose. The GM can continue.</p>;
      case "alchemist-actions": return <div className="ww-questions">{questions.map(question => <div key={question.label} className="ww-voter ww-question">
        <span>{question.label}</span>{question.note && <em className="ww-note">{question.note}</em>}
        <Pick label={question.label} answers={question.answers} empty="Choose" />
      </div>)}</div>;
      default: return null;
    }
  })();
  const controls = special ?? (answers.length ? <Options label="Your answer" options={answers} /> : null);
  return { options, picked, limit, toggle, clear, answers, questions, special, controls };
}

/** With more answers than this, the buttons become a dropdown. */
const MAX_BUTTONS = 3;

/** Whether a choice is a dropdown with its own way to clear it. */
export const isDropdown = (choice: StepChoice) => choice.limit < 2 && choice.answers.length + choice.options.length > MAX_BUTTONS;

/** A few answers as buttons next to each other; many as a dropdown that shows the current one. */
export function Pick({ label, answers, empty, onClear }: { label: string; answers: Answer[]; /** What the dropdown says without an answer. */ empty: string; onClear?: (() => void) | null }) {
  if (!answers.length) return null;
  if (answers.length <= MAX_BUTTONS) return <Options label={label} options={answers} />;
  const current = answers.findIndex(answer => answer.on);
  return <select className={`ww-select${current < 0 ? " empty" : ""}`} aria-label={label} value={current} onChange={event => {
    const index = Number(event.target.value);
    if (index < 0) onClear?.();
    else answers[index].pick();
  }}>
    {(current < 0 || onClear) && <option value={-1}>{empty}</option>}
    {answers.map((answer, index) => <option key={index} value={index}>{answer.text}</option>)}
  </select>;
}

/** Every possible answer of a step in one place, for the GM. */
export function StepAnswers({ choice, label, empty, snapshot }: { choice: StepChoice; label: string; empty: string; snapshot: WerewolvesSnapshot }) {
  const players: Answer[] = choice.options.map(player => ({
    text: player.username, on: choice.picked.includes(player.id), pick: () => { if (!choice.picked.includes(player.id)) choice.toggle(player.id); }
  }));
  if (choice.questions.length) return <>{choice.special}</>;
  if (choice.limit < 2) return <>{choice.special}<Pick label={label} answers={[...choice.answers, ...players]} empty={empty} onClear={choice.clear} /></>;
  // Several players can be chosen at once, so this list stays open until the GM closes it.
  const buttons = <div role="group" aria-label={label} className="ww-options">
    {choice.options.map(player => <button key={player.id} type="button" className="ww-option" aria-pressed={choice.picked.includes(player.id)} onClick={() => choice.toggle(player.id)}>
      <RoleIcon snapshot={snapshot} role={player.role} size={18} />{player.username}
    </button>)}
  </div>;
  return choice.options.length <= MAX_BUTTONS ? buttons : <details className={`ww-pick-list ww-multi${choice.picked.length ? "" : " empty"}`}>
    <summary>{players.filter(player => player.on).map(player => player.text).join(", ") || empty}</summary>{buttons}
  </details>;
}

/** "Seen it" / "Not yet" below a private result. */
export function SeenIt({ value, onChange }: { value?: Record<string, unknown> | null; onChange: (value: Record<string, unknown>) => void }) {
  return <Options label="Seen the private result?" options={[
    { text: "Seen it", on: value?.acknowledged === true, pick: () => onChange({ acknowledged: true }) },
    { text: "Not yet", on: value?.acknowledged === false, pick: () => onChange({ acknowledged: false }) }
  ]} />;
}
