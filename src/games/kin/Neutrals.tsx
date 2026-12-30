import { splitAbility } from "./abilityText";
import { useState, type ReactNode } from "react";
import { RuleText } from "./Cards";
import { CHARACTERS } from "./characters.data";
import { CharacterCard } from "./CharacterCard";
import { armyLabel, buildingLabel, characterName, kinOfPlayer, tileLabel } from "./labels";
import { NumberInput } from "./NumberInput";
import { Btn, capital, Choices, PlayerChoices, Popup, resourceOptions } from "./ui";
import type { KinAbilityOption, KinInfo, KinWorld } from "./types";

export function CharacterChoice({ label, ids = [], value, onChange, kins, powers }: { label: string; ids?: string[]; value: string; onChange: (id: string) => void; kins: KinInfo[]; powers?: Record<string, number> }) {
  return <section className="k-choices" aria-label={label}>
    <h4 className="k-caps">{label}</h4>
    <div className="k-cards small">{ids.map(id => {
      const def = CHARACTERS.find(character => character.id === id);
      return def && <CharacterCard key={id} def={def} kins={kins} power={powers?.[id]} state="claimed" selectable selected={value === id} onPick={() => onChange(id)} />;
    })}</div>
  </section>;
}

// Abilities that need no choice are sent straight away when the ruletext is clicked.
export const DIRECT_ABILITIES = ["torke", "steen", "eyir", "prishna", "jaggengrog", "koroko", "carvano"];

// The popup with the choices for a tap ability of a character in the player's own court. Using it taps the character (not Birchawe) and ends the turn.
export function AbilityForm({ option: raw, world, names, send, onClose }: { option: KinAbilityOption; world: KinWorld; names: Record<string, string>; send: (action: Record<string, unknown>) => void; onClose: () => void }) {
  // Birchawe: the form of the borrowed ability is shown instead of his own.
  const option = { ...raw, character: raw.ability ?? raw.character };
  const [resource, setResource] = useState("gold");
  const [target, setTarget] = useState("");
  const [take, setTake] = useState("");
  const [give, setGive] = useState("");
  const [amount, setAmount] = useState(option.character === "lumon" ? 3 : 1);
  const [grow, setGrow] = useState("");
  const [march, setMarch] = useState("");
  const [untap, setUntap] = useState("");
  const [first, second, third] = target.split(":");
  const [marchArmy, marchTile] = march.split(":");
  const { kins } = world;

  const armies = (label: string, ids: string[] | undefined, value = target, onChange = setTarget) => <Choices label={label} value={value} onChange={onChange} options={(ids ?? []).map(id => ({ id, label: armyLabel(world, names, id), icon: "army" }))} />;
  const buildings = (label: string, ids: string[] | undefined) => <Choices label={label} value={target} onChange={setTarget} options={(ids ?? []).map(id => ({ id, label: buildingLabel(world, names, id) }))} />;
  const players = (label: string, ids: string[] | undefined, onChange = setTarget) => <PlayerChoices label={label} players={ids ?? []} value={target} names={names} kinOf={id => kinOfPlayer(world, id)} onChange={onChange} />;
  const number = (label: string, max: number) => <section><h4 className="k-caps">{label}</h4><NumberInput min={1} max={max} value={amount} onValueChange={value => setAmount(Math.max(1, Math.min(max, Math.floor(Number(value) || 1))))} aria-label={label} /></section>;
  const resources = (label: string, list?: string[]) => <Choices label={label} value={resource} onChange={setResource} options={resourceOptions(list)} />;
  const NEXT: Record<string, string> = { food: "stone", stone: "gold", gold: "food" };

  // Per ability: the choices, the text of the button, whether everything is chosen, and what is sent.
  const forms: Record<string, () => [ReactNode, string, boolean, Record<string, unknown>]> = {
    anvatsio: () => [players("Player who receives 2 gold", option.targets), "Give 2 gold", !!target, { target }],
    sunumo: () => [buildings("Building to wash away", option.targets), "Tsunami (3 mana)", !!target, { building: target }],
    wimblewhisker: () => [resources("Resource"), "Use", true, { resource }],
    arachonos: () => [armies("Army to exhaust", option.targets), "Exhaust it", !!target, { army: target }],
    ethereal: () => [<><CharacterChoice label="Claim from the character deck" ids={option.take} value={take} onChange={setTake} kins={kins} /><CharacterChoice label="Put into the character deck" ids={option.give} value={give} onChange={setGive} kins={kins} powers={world.charPowers} /></>, "Swap them", !!take && !!give, { take, give }],
    beiliu: () => [<CharacterChoice label="Hostage to convert" ids={option.hostages} value={target} onChange={setTarget} kins={kins} powers={world.charPowers} />, "Convert (4 influence)", !!target, { hostage: target }],
    lumon: () => [<>
      {players("Player", option.players?.map(entry => entry.player), id => { setTarget(id); setTake(""); })}
      {target && <Choices label="Treaty" value={take} onChange={setTake} options={(option.players?.find(entry => entry.player === target)?.types ?? []).map(type => ({ id: type, label: capital(type), icon: "treaty" }))} />}
      {take === "peace" && number("Rounds", 10)}
    </>, "The White Wave (4 mana)", !!target && !!take, { player: target, treaty: take, ...(take === "peace" ? { duration: amount } : {}) }],
    wololay: () => [armies("Army to convert", option.converts), "Turn it (2 mana)", !!target, { army: target }],
    "horned-hoof": () => [armies("Army to trample", option.trample), "Trample (1 mana)", !!target, { army: target }],
    dinker: () => [<Choices label="Trade" value={take} onChange={setTake} options={(option.trades ?? []).map(id => ({ id, label: `${capital(id)} for ${NEXT[id]}`, icon: id }))} />, "Trade", !!take, { pay: take }],
    "grog-og-n-zog": () => [<>
      <p>A three-sided die decides what happens. Choose what each result does; a result without a choice does nothing.</p>
      {armies("On a 1: this army gains 1 strength", option.grog?.grow, grow, id => setGrow(grow === id ? "" : id))}
      <Choices label="On a 2: move an army" value={march} onChange={id => setMarch(march === id ? "" : id)} options={(option.grog?.march ?? []).flatMap(entry => entry.tiles.map(tile => ({ id: `${entry.army}:${tile}`, label: `${armyLabel(world, names, entry.army)} to ${tileLabel(tile)}`, icon: "army" })))} />
      <Choices label="On a 3: untap a character" value={untap} onChange={id => setUntap(untap === id ? "" : id)} options={(option.grog?.untap ?? []).map(id => ({ id, label: characterName(id), icon: "untap" }))} />
    </>, "Roll the die", true, { ...(grow ? { grow } : {}), ...(march ? { marchArmy, marchTile: Number(marchTile) } : {}), ...(untap ? { untap } : {}) }],
    coppygen: () => [buildings("Building next to the Ark", option.targets), "Ask permission", !!target, { building: target }],
    nitrosium: () => [buildings("Building to sabotage", option.targets), "Sabotage (1 mana)", !!target, { building: target }],
    aurosphoros: () => [armies("Army to fire on", option.targets), "Fire (2 mana)", !!target, { army: target }],
    daxgrim: () => [<>
      {armies("Take strength from", option.transfers?.map(entry => entry.from), target, id => { setTarget(id); setTake(""); })}
      {target && armies("Your army that receives it", option.transfers?.find(entry => entry.from === target)?.to, take, setTake)}
    </>, "Arkenax (2 gold)", !!target && !!take, { from: target, to: take }],
    leavavel: () => [<>{resources("Resource to gain", ["gold", "stone", "food"])}{number("Lumber to convert", option.lumber ?? 1)}</>, "Overgrowth (2 mana)", true, { to: resource, amount }],
    maprassil: () => [armies("Army on a forest", option.rejuvenate), "Rejuvenation (2 mana)", !!target, { army: target }],
    birchawe: () => [<CharacterChoice label="Character to borrow from" ids={option.borrow} value={target} onChange={setTarget} kins={kins} powers={world.charPowers} />, "Borrow it (2 mana)", !!target, { target }],
    yewanna: () => [<Choices label="Forest and the tile it swaps with" value={target} onChange={setTarget} options={(option.forests ?? []).flatMap(entry => entry.tiles.map(tile => ({ id: `${entry.forest}:${tile}`, label: `${tileLabel(entry.forest)} with ${tileLabel(tile)}`, icon: "tile-forest" })))} />, "Swap them (2 mana)", !!target, { forest: Number(first), tile: Number(second) }],
    uhzrun: () => [number("Stone to turn into gold", option.refine ?? 1), "Refine", true, { amount }],
    "sha-shi-oq": () => [<><Choices label="Village or city" value={target} onChange={setTarget} options={(option.dedicate ?? []).map(entry => ({ id: entry.building, label: `${buildingLabel(world, names, entry.building)}, now ${entry.current}`, icon: entry.current }))} />{resources("New dedication")}</>, "Change it (1 mana)", !!target, { building: target, resource }],
    ogilgalog: () => [<Choices label="Army and where it goes" value={target} onChange={setTarget} options={(option.shadow ?? []).flatMap(entry => entry.tiles.map(tile => ({ id: `${entry.army}:${tile}`, label: `${armyLabel(world, names, entry.army)} to ${tileLabel(tile)}`, icon: "army" })))} />, "Shadowmeld", !!target, { army: first, tile: Number(second) }],
    sneachy: () => [<Choices label="Army and its leap" value={target} onChange={setTarget} options={(option.leaps ?? []).flatMap(entry => entry.tiles.map(tile => ({ id: `${entry.army}:${entry.over}:${tile}`, label: `${armyLabel(world, names, entry.army)} over ${tileLabel(entry.over)} to ${tileLabel(tile)}`, icon: "army" })))} />, "Leap", !!target, { army: first, over: Number(second), tile: Number(third) }]
  };
  const form = forms[option.character]?.();
  if (!form) return null;
  const [body, label, ready, payload] = form;
  const ability = CHARACTERS.find(def => def.id === option.character)?.abilities.find(entry => entry.kind === "tap");
  const rule = ability && splitAbility(ability.text);
  return (
    <Popup title={ability?.name ?? characterName(option.character)} sub={`Tap ability of ${characterName(raw.character)}`} tone="neutral" width={option.take || option.borrow ? 1080 : 860} onClose={onClose} footer={<>
      <Btn onClick={onClose}>Cancel</Btn>
      <Btn primary off={!ready && "Make your choice first"} onClick={() => send({ type: "ability", character: raw.character, ...payload })}>{label}</Btn>
    </>}>
      {rule && <p className="k-rule">{rule.condition && <em className="cc-condition"><RuleText text={rule.condition} /></em>}<RuleText text={rule.effect} /></p>}
      {body}
    </Popup>
  );
}
