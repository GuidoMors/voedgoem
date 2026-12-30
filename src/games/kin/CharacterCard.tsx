import { Fragment } from "react";
import { splitAbility } from "./abilityText";
import { archetypeStyle, fitText, RuleText } from "./Cards";
import { CHARACTERS, type CharacterDef } from "./characters.data";
import { kinColor, kinInk } from "./colors";
import { cssVars, Icon, InfoTip, pressable } from "./ui";
import type { KinInfo } from "./types";

export function CharacterCard({ def, kins, owner, state, onPick, tapped, selectable, selected, ability, borrowedAbility, power = def.power }: {
  def: CharacterDef;
  kins: KinInfo[];
  owner?: string;
  // "eligible" can be claimed, "ineligible" is greyed out, "claimed" belongs to a player.
  state: "eligible" | "ineligible" | "claimed";
  onPick?: () => void;
  tapped?: boolean;
  // Can be tapped for the action being activated; `onPick` is then called on click.
  selectable?: boolean;
  selected?: boolean;
  // The tap ability can be clicked when `reason` is null; otherwise hovering it explains why not.
  ability?: { reason: string | null; open: boolean; onUse: () => void };
  borrowedAbility?: string;
  // The power the character has now, when that can differ from the printed one.
  power?: number;
}) {
  const kin = kins.find(k => k.id === def.kin);
  const borrowed = borrowedAbility ? CHARACTERS.find(character => character.id === borrowedAbility) : undefined;
  const abilities = borrowed?.abilities ?? def.abilities;
  const clickable = selectable || (state === "eligible" && !!onPick);
  const text = abilities.map(item => item.text).join(" ");
  const card = (
    <article className={`cc ${state} ${tapped ? "tapped" : ""} ${clickable ? "selectable" : ""} ${selected ? "chosen" : ""}`} data-kin={def.kin ?? undefined} aria-label={def.name}
      title={state === "ineligible" ? "You cannot claim this character now" : undefined}
      style={{ ...archetypeStyle(def.archetypes), ...cssVars({ "--card": kinColor(kin), "--card-ink": kinInk(kin), "--text": `${fitText(text, 1.1)}px` }) }} {...pressable(clickable ? onPick : undefined)}>
      <div className="cc-face">
        <header>
          <div><h3>{def.name}</h3><p>{def.title}</p></div>
          <span className="cc-power" title={`Power ${power}${power === def.power ? "" : ` now (${def.power} printed)`}: ${def.archetypes.join(" and ")}`}><span>{power}</span></span>
        </header>
        <div className="cc-text">
          {abilities.length === 0 && <p>No ability.</p>}
          {abilities.map(item => {
            const [intro, ...listed] = item.text.split("\n- ");
            const { condition, effect } = splitAbility(intro);
            const list = listed.length > 0 && <ul>{listed.map((row, i) => <li key={i}><RuleText text={row} /></li>)}</ul>;
            const heading = <>{item.kind === "tap" && <Icon id="tap" size={19} label="Tap ability" />}<strong>{item.name}</strong>{borrowed && ` (from ${borrowed.name})`}</>;
            const body = <>
              <span className="cc-ability">{heading}</span>
              {condition && <em className="cc-condition"><RuleText text={condition} /></em>}
              <span className="cc-effect"><RuleText text={effect} /></span>
            </>;
            return <Fragment key={item.name}>
              {item.kind === "tap" && ability && !ability.reason
                ? <div className={`cc-use ${ability.open ? "chosen" : ""}`} {...pressable(ability.onUse)}>{body}</div>
                : <p title={item.kind === "tap" ? ability?.reason ?? undefined : undefined}>{body}</p>}
              {list}
            </Fragment>;
          })}
        </div>
        {owner && <p className="cc-owner">{owner}</p>}
      </div>
      {tapped && <Icon id="tap" size={26} label="Tapped" className="cc-tapped" />}
      {def.notes && def.notes.length > 0 && <InfoTip label={`More about ${def.name}`}>{def.notes.map((note, i) => <p key={i}><RuleText text={note} /></p>)}</InfoTip>}
    </article>
  );
  return tapped ? <div className="kc-slot">{card}</div> : card;
}
