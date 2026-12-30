import { useState } from "react";
import { Person } from "../../avatar/Avatar";
import { cardDef, GameCard, ItemCard } from "./Cards";
import { CHARACTERS } from "./characters.data";
import { CharacterCard } from "./CharacterCard";
import { kinColor, kinInk } from "./colors";
import { sourceKey } from "./hotkeys";
import { RESOURCE_ICON } from "./icons";
import { characterName, includeGroups, kinOfPlayer, promiseText } from "./labels";
import { NumberInput } from "./NumberInput";
import { BARTER_CARDS, barterCardOff } from "./subterfuge";
import { Btn, capital, Choices, cssVars, Icon, PlayerChoices, Popup, ResourceTile, resourceOptions } from "./ui";
import type { KinBarterOffer, KinBarterTreaty, KinGoods, KinMoveSource, KinSeat, KinWorld } from "./types";

type Send = (action: Record<string, unknown>) => void;
type Names = Record<string, string>;
// Activation cards with the same name and power are the same choice.
const alike = (a: KinMoveSource, b: KinMoveSource) => a.kind === b.kind && a.name === b.name && a.power === b.power;
const RESOURCES = ["gold", "lumber", "stone", "food", "gear", "mana", "relic", "tradegood"];
const treatyName = (def: string) => cardDef(def)?.name ?? def;
// The longest Peace or Promise Treaty; the server checks it.
const MAX_SEASONS = 10;
const emptyGoods = (): KinGoods => ({ resources: {}, characters: [], treaties: [] });

const Arrows = () => <div className="k-arrows" aria-hidden="true"><svg width="44" height="60" viewBox="0 0 44 60"><path d="M6 18h28l-8-8M38 42H10l8 8" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" /></svg></div>;

function SideHeader({ title, player, names, world }: { title: string; player: string; names: Names; world: KinWorld }) {
  const kin = kinOfPlayer(world, player);
  return <header style={cssVars({ "--face": kinColor(kin), "--ink": kinInk(kin) })}><h3>{title}</h3><Person id={player} name={names[player] ?? "?"} size={24} /><span className="k-side-kin">{kin?.name ?? "No Kin"}</span></header>;
}

const mintDetails = (entry: KinBarterTreaty, giver: string, names: Names) => [
  `Given by ${names[giver] ?? giver}.`,
  ...(entry.duration !== undefined ? [`${entry.duration} season${entry.duration === 1 ? "" : "s"}.`] : []),
  ...(entry.promise ? [`Promise: ${entry.promise}`] : []),
  ...(entry.arbiter ? [`Arbiter: ${names[entry.arbiter] ?? entry.arbiter}.`] : entry.avoid ? ["Using that action breaks this treaty."] : [])
];

// Your own barter subterfuge cards: pick one to play it in secret once the Barter goes through. Nobody else sees this.
function SecretCards({ world, terms, userId, value, onChange }: { world: KinWorld; terms: Pick<KinBarterOffer, "from" | "to" | "give" | "take" | "mint">; userId: string; value: string | null; onChange: (card: string | null) => void }) {
  const cards = [...new Set(world.subterfuge?.mine ?? [])].filter(id => id in BARTER_CARDS);
  if (cards.length === 0) return null;
  return <section className="k-box" aria-label="Secret card">
    <h4 className="k-caps">Secret · only you see this</h4>
    <div className="k-chips">{cards.map(id => {
      const card = world.subterfugeList?.find(entry => entry.id === id);
      const off = barterCardOff(id, terms, userId, world);
      const on = value === id && !off;
      return <button key={id} type="button" className="k-chip" aria-pressed={on} disabled={!!off} title={off ?? card?.text.replace(/\[\[(?:[^\]|]+\|)?|\]\]/g, "")} onClick={() => onChange(on ? null : id)}>
        {on ? "" : "+ "}Play {card?.name ?? id}{on && <span aria-hidden="true">✓</span>}{off && <span className="k-note"> · {off}</span>}</button>;
    })}</div>
  </section>;
}

// The offer, as both players see it. It opens for the player who answers it.
export function BarterOfferBanner({ world, offer, userId, names, send }: { world: KinWorld; offer: KinBarterOffer; userId: string; names: Names; send: Send }) {
  const mine = offer.to === userId;
  const [secret, setSecret] = useState<string | null>(null);
  const waiting = `Waiting for ${names[offer.to]}`;
  const other = (side: "from" | "to") => offer[side === "from" ? "to" : "from"];
  return (
    <Popup title="Barter offer" sub={mine ? `From ${names[offer.from]}` : waiting} tone="discovery" width={1180} attention={mine} aside={mine ? "Answer" : waiting} footer={mine
      ? <><span className="k-grow" /><Btn onClick={() => send({ type: "barterRespond", accept: false })}>Decline</Btn><Btn primary onClick={() => send({ type: "barterRespond", accept: true, ...(secret ? { subterfuge: secret } : {}) })}>Accept</Btn></>
      : <strong className="k-grow">{waiting} to answer.</strong>}>
      <div className="k-barter">
        {/* The player who looks sees what they give on the left. */}
        {(mine ? ["to", "from"] as const : ["from", "to"] as const).map((side, position) => {
          const goods = side === "from" ? offer.give : offer.take;
          const resources = Object.entries(goods.resources).filter(([, amount]) => amount > 0);
          const minted = offer.mint.filter(entry => entry.giver === side);
          const receiver = kinColor(kinOfPlayer(world, other(side)));
          return <section key={side} className="k-side" style={{ order: position * 2 }}>
            <SideHeader title={offer[side] === userId ? "You give" : `${names[offer[side]]} gives`} player={offer[side]} names={names} world={world} />
            {resources.length > 0 && <div className="k-chips">{resources.map(([name, amount]) => <span className="k-amount" key={name}>
              <Icon id={RESOURCE_ICON[name]} size={34} label={name} /><b>{amount}</b>
              {name === "tradegood" && goods.tradegoodAs && <>becomes <Icon id={RESOURCE_ICON[goods.tradegoodAs]} size={28} label={goods.tradegoodAs} /></>}
            </span>)}</div>}
            <div className="k-cards small">
              {CHARACTERS.filter(def => goods.characters.includes(def.id)).map(def => <CharacterCard key={def.id} def={def} kins={world.kins} state="claimed" borrowedAbility={world.borrowed?.[def.id]} power={world.charPowers?.[def.id]} />)}
              {goods.treaties.map(id => {
                const item = world.items.find(entry => entry.id === id);
                return item && <ItemCard key={id} item={item} kins={world.kins} kinPicks={world.kinPicks} names={names} />;
              })}
              {minted.map((entry, index) => <GameCard key={index} def={cardDef(entry.def)!} kins={world.kins} owner={receiver} details={mintDetails(entry, offer[side], names)}
                powers={entry.def === "faction-treaty" ? world.kins.filter(kin => kin.id === world.kinPicks[offer[side]]) : undefined} />)}
            </div>
            {resources.length + goods.characters.length + goods.treaties.length + minted.length === 0 && <p className="k-note">Nothing.</p>}
          </section>;
        })}
        <Arrows />
      </div>
      {mine && <SecretCards world={world} terms={offer} userId={userId} value={secret} onChange={setSecret} />}
      {offer.subterfuge && <p className="k-box"><strong>Secret:</strong> if they accept, you play {world.subterfugeList?.find(card => card.id === offer.subterfuge)?.name ?? offer.subterfuge}. Only you see this.</p>}
    </Popup>
  );
}

// Arbiters of Promise Treaties say whether the promise was broken.
export function VerdictBanner({ world, verdicts, userId, names, send }: { world: KinWorld; verdicts: { treaty: string; arbiter: string }[]; userId: string; names: Names; send: Send }) {
  const entry = verdicts.find(verdict => verdict.arbiter === userId && world.items.some(item => item.id === verdict.treaty));
  const item = entry && world.items.find(candidate => candidate.id === entry.treaty);
  if (!entry || !item) return null;
  const answer = (broken: boolean) => send({ type: "verdict", treaty: entry.treaty, broken });
  return (
    <Popup key={entry.treaty} title="Was this promise broken?" sub="You are the arbiter of this Promise Treaty" tone="treaty" aside="Judge" footer={<><Btn danger onClick={() => answer(true)}>Broken</Btn><Btn primary onClick={() => answer(false)}>Kept</Btn></>}>
      <p><strong>{names[item.giver ?? ""] ?? item.giver}</strong> promised <strong>{names[item.owner ?? ""] ?? item.owner}</strong>:</p>
      <blockquote>{item.promise}</blockquote>
    </Popup>
  );
}

// The terms of a new Promise Treaty: not to use an action, which the game checks, or a text that an arbiter judges. Both have a duration.
export function PromiseTerms({ entry, giver, mine, players, names, actions, includes, onPatch }: {
  entry: KinBarterTreaty; giver: string; mine: boolean; players: string[]; names: Names; actions: string[]; includes: Record<string, string[]>; onPatch: (patch: Partial<KinBarterTreaty>) => void;
}) {
  const avoid = entry.avoid;
  const groups = avoid?.action ? includeGroups(includes[avoid.action] ?? [], players, giver, names) : [];
  return <div className="k-box k-promise">
    <p className="k-inline"><strong>Promise Treaty</strong> for <NumberInput aria-label="Promise seasons" min={1} max={MAX_SEASONS} value={entry.duration ?? 3} onValueChange={value => onPatch({ duration: Number(value) })} /> seasons</p>
    <Choices label="Kind of promise" options={[{ id: "action", label: "Not to use an action" }, { id: "text", label: "In your own words" }]} value={avoid ? "action" : "text"} onChange={kind => onPatch({ avoid: kind === "action" ? avoid ?? { action: "" } : undefined })} />
    {avoid ? <>
      <label className="k-field"><strong>{mine ? "I will not use" : "They will not use"}</strong><select value={avoid.action} onChange={event => onPatch({ avoid: { action: event.target.value } })}>
        <option value="" disabled>Choose an action</option>
        {actions.map(id => <option key={id} value={id}>{treatyName(id)}</option>)}
      </select></label>
      {groups.length > 0 && <label className="k-field"><strong>in a way that includes</strong><select value={avoid.includes ?? ""} onChange={event => onPatch({ avoid: { action: avoid.action, ...(event.target.value ? { includes: event.target.value } : {}) } })}>
        <option value="">Anything: not at all</option>
        {groups.map(group => <optgroup key={group.label} label={group.label}>{group.options.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}</optgroup>)}
      </select></label>}
      <p className="k-note">{avoid.action && <>“{promiseText(avoid, names)}” </>}The action stays possible, but using it breaks the treaty. The game checks this itself.</p>
    </> : <>
      <label className="k-field"><strong>The promise</strong><input type="text" maxLength={200} placeholder={mine ? "I promise to…" : "They promise to…"} value={entry.promise ?? ""} onChange={event => onPatch({ promise: event.target.value })} /></label>
      <Choices label="Arbiter, who judges the promise" options={players.filter(id => id !== giver).map(id => ({ id, label: names[id] }))} value={entry.arbiter ?? ""} onChange={arbiter => onPatch({ arbiter })} />
    </>}
  </div>;
}

// What one side of the barter gives: resources, characters and new treaties.
function GoodsSide({ title, player, goods, onChange, characters, world, names, seat, mint, treaties, treatyNote, onMint, onUnmint, onPatch, players, promises, promiseIncludes, simplified }: {
  title: string; player: string; goods: KinGoods; onChange: (goods: KinGoods) => void; characters: string[]; world: KinWorld; names: Names; seat?: KinSeat;
  mint: [KinBarterTreaty, number][]; treaties: string[]; treatyNote?: string; onMint: (type: string) => void; onUnmint: (index: number) => void; onPatch: (index: number, patch: Partial<KinBarterTreaty>) => void; players: string[]; promises: string[]; promiseIncludes: Record<string, string[]>; simplified?: boolean;
}) {
  const tradegoods = world.kinPicks[player] === "syndicate";
  const tapped = seat?.relicsTapped ?? 0;
  const stock = (name: string) => seat?.resources[name] ?? 0;
  const toggle = (id: string) => onChange({ ...goods, characters: goods.characters.includes(id) ? goods.characters.filter(entry => entry !== id) : [...goods.characters, id] });
  return (
    <section className="k-side" aria-label={title}>
      <SideHeader title={title} player={player} names={names} world={world} />
      <h4 className="k-caps">Resources</h4>
      <div className="k-res-grid">
        {RESOURCES.filter(name => name !== "tradegood" || tradegoods).map(name => {
          const free = name === "relic" ? Math.max(0, stock(name) - tapped) : stock(name);
          return <ResourceTile key={name} id={name} have={name === "relic" && tapped > 0 ? `${free} untapped` : free} max={free} value={goods.resources[name] ?? 0} label={`${title}: ${name}`} onChange={value => onChange({ ...goods, resources: { ...goods.resources, [name]: value } })} />;
        })}
      </div>
      {(goods.resources.tradegood ?? 0) > 0 && <Choices label="Tradegoods become" options={resourceOptions()} value={goods.tradegoodAs ?? ""} onChange={id => onChange({ ...goods, tradegoodAs: id })} />}
      {!simplified && <><h4 className="k-caps">Characters</h4>
      <div className="k-chips">
        {characters.map(id => {
          const on = goods.characters.includes(id);
          const def = CHARACTERS.find(character => character.id === id);
          const text = def?.abilities.map(ability => `${ability.name}: ${ability.text.replace(/\[\[(?:[^\]|]+\|)?|\]\]|\*\*/g, "")}`).join("\n");
          return <button key={id} type="button" className="k-chip" aria-pressed={on} title={text} onClick={() => toggle(id)}><i className="k-dot" style={{ background: kinColor(world.kins.find(kin => kin.id === def?.kin)) }} />{on ? "" : "+ "}{characterName(id)} · {def?.power}{on && <span aria-hidden="true">✓</span>}</button>;
        })}
        {characters.length === 0 && <span className="k-note">No characters to trade.</span>}
      </div></>}
      <h4 className="k-caps">New treaties {title === "You give" ? "you give" : "they give"}</h4>
      <div className="k-chips">
        {treaties.map(type => {
          const chosen = mint.find(([entry]) => entry.def === `${type}-treaty`);
          return <button key={type} type="button" className="k-chip" aria-pressed={!!chosen} title={cardDef(`${type}-treaty`)?.text.replace(/\[\[(?:[^\]|]+\|)?|\]\]/g, "")} onClick={() => chosen ? onUnmint(chosen[1]) : onMint(type)}><Icon id="treaty" size={20} />{chosen ? "" : "+ "}{capital(type)}{chosen && <span aria-hidden="true">✓</span>}</button>;
        })}
        {treaties.length === 0 && <span className="k-note">No treaties to give. Diplomacy technologies unlock them.</span>}
      </div>
      {treatyNote && <p className="k-note">{treatyNote}</p>}
      {mint.map(([entry, index]) => entry.def === "peace-treaty"
        ? <p key={index} className="k-box k-inline"><strong>Peace Treaty</strong> for <NumberInput aria-label="Treaty seasons" min={1} max={MAX_SEASONS} value={entry.duration ?? 3} onValueChange={value => onPatch(index, { duration: Number(value) })} /> seasons</p>
        : entry.def === "promise-treaty" && <PromiseTerms key={index} entry={entry} giver={player} mine={title === "You give"} players={players} names={names} actions={promises} includes={promiseIncludes} onPatch={patch => onPatch(index, patch)} />)}
    </section>
  );
}

// Compose a Barter offer for another player: goods from both sides and new treaties.
export function BarterComposer({ world, sub, players: seats, userId, names, targets, mintable, promises = {}, promiseIncludes = {}, warning, simplified, source, sources, onSource, send, onClose }: {
  world: KinWorld;
  sub?: string;
  players: KinSeat[];
  userId: string;
  names: Names;
  targets: { player: string; connected: boolean; mintable: string[]; giveMintable: string[] }[];
  mintable: string[];
  promises?: Record<string, string[]>;
  promiseIncludes?: Record<string, string[]>;
  warning?: string;
  simplified?: boolean;
  // The card that is tapped for the Barter, and the cards it can be changed for.
  source: KinMoveSource;
  sources: KinMoveSource[];
  onSource: (key: string) => void;
  send: Send;
  onClose: () => void;
}) {
  const [to, setTo] = useState(targets[0]?.player ?? "");
  const [give, setGive] = useState<KinGoods>(emptyGoods);
  const [take, setTake] = useState<KinGoods>(emptyGoods);
  const [mint, setMint] = useState<KinBarterTreaty[]>([]);
  const [chosen, setChosen] = useState<string | null>(null);
  const terms = { from: userId, to, give, take, mint };
  // A card that no longer fits after the offer changed is not played.
  const secret = chosen && !barterCardOff(chosen, terms, userId, world) ? chosen : null;
  const target = targets.find(entry => entry.player === to);
  const seatOf = (player: string) => seats.find(seat => seat.id === player);
  const charactersOf = (player: string) => CHARACTERS.filter(def => world.charClaims[def.id] === player && def.id !== "lumon" && def.id !== "ethereal" && !(source.kind === "character" && source.id === def.id)).map(def => def.id);
  const clean = (entry: KinBarterTreaty): KinBarterTreaty => ({
    def: entry.def,
    giver: entry.giver,
    ...(entry.def === "peace-treaty" ? { duration: entry.duration ?? 3 } : {}),
    ...(entry.def === "promise-treaty" ? { duration: entry.duration ?? 3, ...(entry.avoid ? { avoid: entry.avoid } : { promise: entry.promise ?? "", arbiter: entry.arbiter ?? "" }) } : {})
  });
  // Only what is really offered is sent, which keeps the message small.
  const pack = (goods: KinGoods) => {
    const resources = Object.entries(goods.resources).filter(([, amount]) => amount > 0);
    return {
      ...(resources.length > 0 ? { resources: Object.fromEntries(resources) } : {}),
      ...(goods.characters.length > 0 ? { characters: goods.characters } : {}),
      ...((goods.resources.tradegood ?? 0) > 0 ? { tradegoodAs: goods.tradegoodAs } : {})
    };
  };
  const holdsTrade = (holder: string, giver: string) => world.items.some(item => item.def === "trade-treaty" && item.zone === `court:${holder}` && item.giver === giver);
  const list = (side: "from" | "to") => {
    const goods = side === "from" ? give : take;
    return [
      ...Object.entries(goods.resources).filter(([, amount]) => amount > 0).map(([name, amount]) => `${amount} ${name}${name === "tradegood" && amount > 1 ? "s" : ""}`),
      ...goods.characters.map(characterName),
      ...mint.filter(entry => entry.giver === side).map(entry => treatyName(entry.def))
    ].join(", ") || "nothing";
  };
  const empty = list("from") === "nothing" && list("to") === "nothing";
  const unfinished = mint.some(entry => entry.avoid && !entry.avoid.action) ? "Choose the action of the promise first"
    : mint.some(entry => entry.def === "promise-treaty" && !entry.avoid && (!entry.promise?.trim() || !entry.arbiter)) ? "Write the promise and choose its arbiter first"
    : [give, take].some(goods => (goods.resources.tradegood ?? 0) > 0 && !goods.tradegoodAs) ? "Choose what the tradegoods become first" : false;
  const side = (giver: "from" | "to") => {
    const player = giver === "from" ? userId : to;
    const receiver = giver === "from" ? to : userId;
    const available = giver === "from" ? target?.giveMintable ?? mintable : target?.mintable ?? [];
    const treaties = available.filter(type => type !== "trade" || !holdsTrade(receiver, player));
    const knowsTrade = world.items.some(item => item.def === "trade-diplomacy" && (item.zone === `court:${player}` || item.zone === "board:public"));
    return <GoodsSide title={giver === "from" ? "You give" : "You get"} player={player} names={names} world={world} seat={seatOf(player)} characters={charactersOf(player)}
      goods={giver === "from" ? give : take} onChange={giver === "from" ? setGive : setTake}
      mint={mint.map((entry, index) => [entry, index] as [KinBarterTreaty, number]).filter(([entry]) => entry.giver === giver)} treaties={treaties}
      treatyNote={knowsTrade && target?.connected === false && !treaties.includes("trade") ? `${giver === "from" ? "You cannot give a Trade Treaty" : `${names[to]} cannot give you a Trade Treaty`}, because you are not connected. Connect your buildings, or reach the other's tile building from a Harbor over rivers and ocean.` : undefined}
      onMint={type => setMint(entries => [...entries, { def: `${type}-treaty`, giver }])} onUnmint={index => setMint(entries => entries.filter((_, position) => position !== index))}
      onPatch={(index, patch) => setMint(entries => entries.map((entry, position) => position === index ? { ...entry, ...patch } : entry))}
      players={seats.map(seat => seat.id)} promises={promises[player] ?? []} promiseIncludes={promiseIncludes} simplified={simplified} />;
  };
  return (
    <Popup title="Barter" sub={sub} tone="discovery" width={1300} sticky onClose={onClose} footer={<>
      <p className="k-grow"><strong>You give {list("from")}. You get {list("to")}.</strong><br /><span className="k-note">{names[to]} may accept or decline. If they decline, {source.name} stays tapped and your turn ends.</span>{warning && <><br /><strong className="k-warning">{warning}</strong></>}</p>
      <Btn onClick={onClose}>Cancel</Btn>
      <Btn primary off={!to ? "Choose a player first" : empty ? "Add something to the offer first" : unfinished} onClick={() => send({ type: "barter", kind: source.kind, card: source.id, to, give: pack(give), take: pack(take), ...(mint.length > 0 ? { mint: mint.map(clean) } : {}), ...(secret ? { subterfuge: secret } : {}) })}>Offer to {names[to]}</Btn>
    </>}>
      <div className="k-partner-row">
        <PlayerChoices label="Trade with" players={targets.map(entry => entry.player)} value={to} names={names} kinOf={id => kinOfPlayer(world, id)} onChange={player => { setTo(player); setTake(emptyGoods()); setMint([]); }} />
        <span className="k-inline k-hold"><Icon id="treaty" size={22} />{holdsTrade(userId, to) ? `You hold a Trade Treaty from ${names[to]}` : holdsTrade(to, userId) ? `${names[to]} holds your Trade Treaty` : "No Trade Treaty between you"}</span>
      </div>
      {sources.length > 1 && <Choices label="Card to tap" value={sourceKey(source)} options={sources.filter((entry, i, all) => sourceKey(entry) === sourceKey(source) || (entry.kind !== "item" || (all.findIndex(other => alike(other, entry)) === i && !alike(entry, source)))).map(entry => ({ id: sourceKey(entry), label: `${entry.name} · ${entry.power}` }))}
        onChange={key => { onSource(key); setGive(goods => ({ ...goods, characters: goods.characters.filter(id => `character:${id}` !== key) })); }} />}
      <div className="k-barter">{side("from")}<Arrows />{side("to")}</div>
      <SecretCards world={world} terms={terms} userId={userId} value={secret} onChange={setChosen} />
    </Popup>
  );
}
