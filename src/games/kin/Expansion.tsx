import { useState, type ReactNode } from "react";
import { BASIC, Btn, capital, Icon, PickedSlots, Popup, ResourceTile, type Tone } from "./ui";
import { RESOURCE_ICON } from "./icons";
import type { KinMoveSource } from "./types";

interface PanelProps {
  title: string;
  sub?: ReactNode;
  tone?: Tone;
  confirm?: string;
  // The card that is built or used, shown on the left.
  card?: ReactNode;
  // Required activation power.
  power: number;
  powerLabel?: string;
  // The activation source already committed to the action and the other sources that can add power.
  picked: KinMoveSource;
  sources: KinMoveSource[];
  // The other cards that were already chosen on the board.
  pooled?: string[];
  // Building cost: basic resources to choose, the fixed resources, and what the player has.
  basic?: number;
  fixed?: Record<string, number>;
  stock?: Record<string, number>;
  // Why the action cannot be confirmed yet, apart from the payment.
  missing?: string | false;
  width?: number;
  children?: ReactNode;
  onConfirm: (extra: { kind: string; id: string }[], basic: Record<string, number>) => void;
  onBack?: () => void;
  onCancel: () => void;
}

export function Steps({ list, at }: { list: string[]; at: number }) {
  return <ol className="k-steps">{list.map((name, i) => <li key={name} className={i < at ? "done" : i === at ? "now" : ""} aria-current={i === at ? "step" : undefined}>{i < at ? "✓ " : `${i + 1}. `}{name}</li>)}</ol>;
}

// Pays an action's remaining activation power, plus any required basic resources.
export function PaymentPanel({ title, sub, tone = "expansion", confirm = "Confirm", card, power, powerLabel = "Build power", picked, sources, pooled = [], basic = 0, fixed = {}, stock = {}, missing, width, children, onConfirm, onBack, onCancel }: PanelProps) {
  const [extra, setExtra] = useState<string[]>(pooled);
  const [paid, setPaid] = useState<Record<string, number>>({});
  const key = (source: KinMoveSource) => `${source.kind}:${source.id}`;
  const others = sources.filter(source => key(source) !== key(picked));
  const chosen = [picked, ...others.filter(source => extra.includes(key(source)))];
  const total = chosen.reduce((sum, source) => sum + source.power, 0);
  const overpaid = chosen.slice(1).some(source => total - source.power >= power);
  const basicTotal = BASIC.reduce((sum, resource) => sum + (paid[resource] ?? 0), 0);
  const spare = (resource: string) => Math.max(0, (stock[resource] ?? 0) - (fixed[resource] ?? 0));
  const basicOk = basic === basicTotal && BASIC.every(resource => (paid[resource] ?? 0) <= spare(resource));
  const fixedCost = Object.entries(fixed).filter(([, amount]) => amount > 0);
  const off = missing || (total < power ? `Tap cards until you have ${power} power` : overpaid ? "You are tapping more cards than you need" : !basicOk ? `Pick ${basic} resources first` : false);
  return (
    <Popup title={title} sub={sub} tone={tone} width={width ?? (card ? 900 : 720)} onClose={onCancel} footer={<>
      <Btn onClick={onBack ?? onCancel}>{onBack ? "Back" : "Cancel"}</Btn>
      <Btn primary off={off} onClick={() => onConfirm(others.filter(source => extra.includes(key(source))).map(source => ({ kind: source.kind, id: source.id })), Object.fromEntries(Object.entries(paid).filter(([, amount]) => amount > 0)))}>{confirm}</Btn>
    </>}>
      <div className="k-pay">
        {card && <div className="k-pay-card">{card}</div>}
        <div className="k-pay-main">
          {children}
          <section>
            <h4 className="k-caps">{powerLabel}</h4>
            <p className="k-power-line"><Icon id="power" size={26} /><strong className={total < power || overpaid ? "k-bad" : ""}>{total}</strong> of {power}{overpaid && <span className="k-bad">You are tapping more cards than you need.</span>}</p>
            <div className="k-chips">
              <button type="button" className="k-chip" aria-pressed="true" disabled title="This card is already chosen for the action">{picked.name} · {picked.power} <span aria-hidden="true">✓</span></button>
              {others.map(source => {
                const on = extra.includes(key(source));
                return <button key={key(source)} type="button" className="k-chip" aria-pressed={on} onClick={() => setExtra(list => on ? list.filter(entry => entry !== key(source)) : [...list, key(source)])}>{on ? "" : "+ "}{source.name} · {source.power}{on && <span aria-hidden="true">✓</span>}</button>;
              })}
            </div>
          </section>
          {basic > 0 && <section>
            <p>It costs <strong>{basic} basic resource{basic === 1 ? "" : "s"}</strong> of your choice. Pick which ones you pay.</p>
            <PickedSlots picked={paid} needed={basic} />
            <div className="k-res-row">{BASIC.map(resource => <ResourceTile key={resource} id={resource} have={spare(resource)} max={spare(resource)} value={paid[resource] ?? 0} label={`Pay ${resource}`} onChange={value => setPaid(current => ({ ...current, [resource]: value }))} />)}</div>
          </section>}
          {fixedCost.length > 0 && <p className="k-note k-inline">{basic > 0 ? "It also costs" : "It costs"} {fixedCost.map(([id, amount]) => <span key={id} className="k-word"><b>{amount}</b> <Icon id={RESOURCE_ICON[id] ?? "choice"} size={22} label={capital(id)} /></span>)}</p>}
        </div>
      </div>
    </Popup>
  );
}
