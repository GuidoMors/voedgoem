import { useMemo, useState } from "react";
import { api } from "../../api";
import { Dial } from "./Dial";
import { RuleSymbol, ruleText } from "./rules";
import type { PassTimeClock, PassTimeRule } from "./types";

type RuleType = PassTimeRule["type"];

const RULE_TYPES: { type: RuleType; label: string; global?: boolean }[] = [
  { type: "clock-two-cards", label: "Two each", global: true },
  { type: "no-hint", label: "No hints", global: true },
  { type: "no-number", label: "Forbidden number" },
  { type: "nothing", label: "Closed" },
  { type: "most", label: "Most cards" },
  { type: "sum-near", label: "Total" },
  { type: "composition", label: "Color mix" },
  { type: "card-count", label: "Card count" },
  { type: "turn-number", label: "Turn number" },
  { type: "extreme-card", label: "Highest or lowest" },
  { type: "draw", label: "Random card" },
  { type: "rotate", label: "Turn the rules" }
];

export function newRule(type: RuleType, value: number, black: number, white: number, color: "black" | "white", extreme: "highest" | "lowest", direction: "clockwise" | "counter-clockwise", numbers: number[]): PassTimeRule {
  const id = `rule-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  switch (type) {
    case "clock-two-cards": case "no-hint": case "nothing": case "most": case "draw": return { id, type };
    case "no-number": case "sum-near": return { id, type, value };
    case "composition": return { id, type, black, white };
    case "card-count": return { id, type, count: value };
    case "turn-number": return { id, type, numbers };
    case "extreme-card": return { id, type, color, extreme };
    case "rotate": return { id, type, direction };
  }
}

/** The total as the admin enters it. A segment never totals 0 or more than 24. */
const totalText = (value: number) => `The cards here total ${value}, or 1 ${value <= 1 ? "more" : value >= 24 ? "less" : "less/more"}.`;

export function ClockEditor({ clocks, onSaved }: { clocks: PassTimeClock[]; onSaved: (clocks: PassTimeClock[]) => void }) {
  const [clockId, setClockId] = useState("");
  const [name, setName] = useState("");
  const [level, setLevel] = useState(1);
  const [globalRules, setGlobalRules] = useState<PassTimeRule[]>([]);
  const [rules, setRules] = useState<PassTimeRule[][]>(Array.from({ length: 6 }, () => []));
  const [ruleType, setRuleType] = useState<RuleType>("no-number");
  const [segment, setSegment] = useState(0);
  const [value, setValue] = useState(7);
  const [middle, setMiddle] = useState(7); // of the three forbidden numbers
  const [black, setBlack] = useState(1);
  const [white, setWhite] = useState(1);
  const [color, setColor] = useState<"black" | "white">("black");
  const [extreme, setExtreme] = useState<"highest" | "lowest">("highest");
  const [direction, setDirection] = useState<"clockwise" | "counter-clockwise">("clockwise");
  const [numbers, setNumbers] = useState("1");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadClock = (id: string) => {
    setClockId(id);
    const selected = clocks.find(clock => clock.id === id);
    setName(selected?.name ?? "");
    setLevel(selected?.level ?? 1);
    setGlobalRules((selected?.globalRules ?? []).map(item => ({ ...item })));
    setRules(selected?.rules.map(group => group.map(item => ({ ...item }))) ?? Array.from({ length: 6 }, () => []));
    setError(null);
  };

  const addRule = () => {
    const item = newRule(ruleType, ruleType === "no-number" ? middle : value, black, white, color, extreme, direction, numbers.split(",").map(entry => Number(entry.trim())));
    if (ruleType === "clock-two-cards" || ruleType === "no-hint") {
      setGlobalRules(current => [...current.filter(rule => rule.type !== ruleType), item]);
    } else {
      setRules(current => current.map((group, index) => index === segment ? [...group, item] : group));
    }
  };

  const removeRule = (ruleId: string) => {
    setGlobalRules(current => current.filter(item => item.id !== ruleId));
    setRules(current => current.map(group => group.filter(item => item.id !== ruleId)));
  };

  const save = async () => {
    setBusy(true);
    setError(null);
    const clock: PassTimeClock = { id: clockId || "new", name, level, rules, globalRules };
    try {
      if (clockId) {
        await api(`/api/admin/pass-time/clocks/${encodeURIComponent(clockId)}`, { method: "PUT", body: JSON.stringify({ clock }) });
      } else {
        await api("/api/admin/pass-time/clocks", { method: "POST", body: JSON.stringify({ clock }) });
      }
      const { clocks: updated } = await api<{ clocks: PassTimeClock[] }>("/api/pass-time/clocks");
      onSaved(updated);
      setClockId("");
      setName("");
      setLevel(1);
      setGlobalRules([]);
      setRules(Array.from({ length: 6 }, () => []));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save this clock.");
    } finally {
      setBusy(false);
    }
  };

  const removeClock = async () => {
    if (!clockId) return;
    setBusy(true);
    setError(null);
    try {
      await api(`/api/admin/pass-time/clocks/${encodeURIComponent(clockId)}`, { method: "DELETE" });
      const { clocks: updated } = await api<{ clocks: PassTimeClock[] }>("/api/pass-time/clocks");
      onSaved(updated);
      loadClock("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not remove this clock.");
    } finally {
      setBusy(false);
    }
  };

  const editOptions = useMemo(() => [...clocks].sort((a, b) => a.level - b.level || a.name.localeCompare(b.name)).map(clock => <option key={clock.id} value={clock.id}>{clock.name}</option>), [clocks]);
  const selectedRuleType = RULE_TYPES.find(item => item.type === ruleType);
  // Half-typed card numbers are left out, so the symbols can always be drawn.
  const placed = [...new Set(numbers.split(",").map(Number))].filter(number => Number.isInteger(number) && number >= 1 && number <= 12);
  const draft = (type: RuleType) => newRule(type, type === "no-number" ? middle : value, black, white, color, extreme, direction, placed.length ? placed : [1]);
  const allRules = [...globalRules, ...rules.flat()];

  return (
    <div className="pt-editor">
      <div className="pt-editor-form">
        <label>Existing clock
          <select value={clockId} onChange={event => loadClock(event.target.value)}>
            <option value="">Create a new clock</option>{editOptions}
          </select>
        </label>
        <div className="pt-editor-fields">
          <label>Clock name<input value={name} onChange={event => setName(event.target.value)} maxLength={80} /></label>
          <label>Level<input type="number" min={0} max={10} value={level} onChange={event => setLevel(Number(event.target.value))} /></label>
        </div>
        <div className="pt-editor-rule" role="group" aria-label="Add a rule">
          <div className="pt-rule-picker" role="group" aria-label="Rule">
            {RULE_TYPES.map(item => <button key={item.type} type="button" aria-pressed={item.type === ruleType} aria-label={item.label} title={item.label} onClick={() => setRuleType(item.type)}><RuleSymbol rule={draft(item.type)} size={44} /></button>)}
          </div>
          <p className="pt-rule-about" aria-live="polite"><strong>{selectedRuleType?.label}.</strong> {ruleType === "sum-near" ? totalText(value) : ruleText(draft(ruleType))}</p>
          {!selectedRuleType?.global && <label>Segment<select value={segment} onChange={event => setSegment(Number(event.target.value))}>{[0, 1, 2, 3, 4, 5].map(index => <option key={index} value={index}>Segment {index + 1}</option>)}</select></label>}
          {ruleType === "no-number" && <div className="pt-number-field"><span>Three numbers in a row</span>
            <div className="pt-number-strip" role="group" aria-label="Three forbidden numbers in a row">
              {Array.from({ length: 12 }, (_, index) => index + 1).map(number => <button key={number} type="button" aria-pressed={Math.abs(number - middle) <= 1} onClick={() => setMiddle(Math.min(11, Math.max(2, number)))}>{number}</button>)}
            </div>
          </div>}
          {["sum-near", "card-count"].includes(ruleType) && <label>Number<input type="number" min={1} max={24} value={value} onChange={event => setValue(Number(event.target.value))} /></label>}
          {ruleType === "turn-number" && <label>Card numbers, comma-separated<input value={numbers} onChange={event => setNumbers(event.target.value)} placeholder="1, 2" /></label>}
          {ruleType === "composition" && <div className="pt-editor-fields"><label>Black cards<input type="number" min={0} max={24} value={black} onChange={event => setBlack(Number(event.target.value))} /></label><label>White cards<input type="number" min={0} max={24} value={white} onChange={event => setWhite(Number(event.target.value))} /></label></div>}
          {ruleType === "extreme-card" && <div className="pt-editor-fields"><label>Color<select value={color} onChange={event => setColor(event.target.value as "black" | "white")}><option value="black">Black</option><option value="white">White</option></select></label><label>Extreme<select value={extreme} onChange={event => setExtreme(event.target.value as "highest" | "lowest")}><option value="highest">Highest</option><option value="lowest">Lowest</option></select></label></div>}
          {ruleType === "rotate" && <label>Direction<select value={direction} onChange={event => setDirection(event.target.value as "clockwise" | "counter-clockwise")}><option value="clockwise">Clockwise</option><option value="counter-clockwise">Counter-clockwise</option></select></label>}
          <button type="button" onClick={addRule}>Add rule</button>
        </div>
        <div className="pt-editor-rule-list">
          {globalRules.length > 0 && <p><strong>Whole clock:</strong> {globalRules.map(item => <button key={item.id} type="button" className="pt-rule-chip" title={`${ruleText(item)} Remove rule`} onClick={() => removeRule(item.id)}><RuleSymbol rule={item} size={40} /> ×</button>)}</p>}
          {rules.map((group, index) => group.length > 0 && <p key={index}><strong>Segment {index + 1}:</strong> {group.map(item => <button key={item.id} type="button" className="pt-rule-chip" title={`${ruleText(item)} Remove rule`} onClick={() => removeRule(item.id)}><RuleSymbol rule={item} size={40} /> ×</button>)}</p>)}
          {allRules.length === 0 && <p className="muted small">No extra rules yet.</p>}
        </div>
        {error && <p className="error">{error}</p>}
        <div className="row">
          <button type="button" className="pt-gold" disabled={busy || !name.trim()} onClick={save}>{busy ? "Saving…" : clockId ? "Save changes" : "Save new clock"}</button>
          {clockId && <button type="button" className="danger" disabled={busy} onClick={removeClock}>Delete clock</button>}
          {clockId && <button type="button" disabled={busy} onClick={() => loadClock("")}>New clock</button>}
        </div>
        <p className="muted small">Saved clocks can be used in every lobby. Segments count clockwise from the one at the top left.</p>
      </div>
      <Dial clock={{ id: "preview", name: name || "New", level, rules, globalRules }} hand={0} cropped />
    </div>
  );
}
