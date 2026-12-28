import { useState } from "react";
import { BASIC, Btn, Icon, PickedSlots, Popup, ResourceTile } from "./ui";
import type { KinFound } from "./types";

// Reclaim: every treasure block gives 3 basic resources of your choice.
export function ReclaimPanel({ sub, treasure, relic, onConfirm, onCancel }: { sub?: string; treasure: number; relic: number; onConfirm: (basic: Record<string, number>) => void; onCancel: () => void }) {
  const [basic, setBasic] = useState<Record<string, number>>({});
  const needed = treasure * 3;
  const total = BASIC.reduce((sum, resource) => sum + (basic[resource] ?? 0), 0);
  return (
    <Popup title="Reclaim" sub={sub} tone="expansion" onClose={onCancel} footer={<>
      <Btn onClick={onCancel}>Cancel</Btn>
      <Btn primary off={total !== needed && `Pick ${needed} resources first`} onClick={() => onConfirm(basic)}>Reclaim</Btn>
    </>}>
      <p className="k-inline"><Icon id="treasure" size={34} /> You gain <strong>{needed} basic resources</strong> of your choice{relic > 0 && <> and <strong>{relic} relic{relic === 1 ? "" : "s"}</strong> <Icon id="relic" size={28} /></>}.</p>
      <PickedSlots picked={basic} needed={needed} />
      <div className="k-res-row">{BASIC.map(resource => <ResourceTile key={resource} id={resource} value={basic[resource] ?? 0} max={needed} label={`Reclaim ${resource}`} onChange={value => setBasic({ ...basic, [resource]: value })} />)}</div>
    </Popup>
  );
}

// Salvage: a demolished building that was paid with basic resources of your choice gives back as many, again of your choice.
export function SalvagePanel({ sub, name, needed, onConfirm, onCancel }: { sub?: string; name: string; needed: number; onConfirm: (basic: Record<string, number>) => void; onCancel: () => void }) {
  const [basic, setBasic] = useState<Record<string, number>>({});
  const total = BASIC.reduce((sum, resource) => sum + (basic[resource] ?? 0), 0);
  return (
    <Popup title={`Demolish the ${name}`} sub={sub} tone="expansion" onClose={onCancel} footer={<>
      <Btn onClick={onCancel}>Cancel</Btn>
      <Btn primary off={total !== needed && `Pick ${needed} resources first`} onClick={() => onConfirm(basic)}>Demolish</Btn>
    </>}>
      <p>Salvage: you gain back <strong>{needed} basic resource{needed === 1 ? "" : "s"}</strong> of your choice.</p>
      <PickedSlots picked={basic} needed={needed} />
      <div className="k-res-row">{BASIC.map(resource => <ResourceTile key={resource} id={resource} value={basic[resource] ?? 0} max={needed} label={`Gain ${resource}`} onChange={value => setBasic({ ...basic, [resource]: value })} />)}</div>
    </Popup>
  );
}

export const foundText = (found: KinFound, name: string) =>
  `${name} explored the ruins and ${found.roll === 0 ? "chose" : `rolled a ${found.roll}:`} it was ${found.result === "warp" ? "a warp: 2 mana" : found.result === "treasure" ? "a treasure block" : "a relic block"}.`;
