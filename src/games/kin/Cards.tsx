import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { ARCHETYPE_COLORS, kinColor, kinInk, TECHNOLOGY_COLORS, WHITE } from "./colors";
import { CARDS, type CardArchetype, type CardDef } from "./cards.data";
import { BLUEPRINT_FACES, blueprintCost, PLACEMENTS } from "./blueprints";
import { buildingIcon, buildingImage, RESOURCE_ICON, wordIcon } from "./icons";
import { banReason } from "./labels";
import { book } from "./rulebookData";
import { KeyCap, cssVars, Icon, InfoTip, pressable, RiverIcon, Tip } from "./ui";
import type { KinInfo, KinItem, KinWorld } from "./types";

export { TECHNOLOGY_COLORS };
export const cardDef = (id: string) => CARDS.find(card => card.id === id);
export const technologyCategory = (def: CardDef) => def.kind === "technology" ? def.category : undefined;

export const RULEBOOK_EVENT = "kin-rulebook";
export interface RulebookJump { doc: string; id: string; n?: number }

const SPECIAL_WORDS = /\b(influence|authority|virtue|tradegoods?)\b/gi;

// A word of the rules with its icon in front.
export function IconWord({ icon, children }: { icon: string; children: ReactNode }) {
  return <span className="k-word"><Icon id={icon} size={19} />{children}</span>;
}

// Kin-specific resources get their icon without [[ ]] too.
function pushPlain(out: ReactNode[], text: string, next: () => number) {
  let last = 0;
  for (const m of text.matchAll(SPECIAL_WORDS)) {
    if (m.index! > last) out.push(text.slice(last, m.index));
    out.push(<IconWord key={next()} icon={RESOURCE_ICON[m[1].toLowerCase()]}>{m[1]}</IconWord>);
    last = m.index! + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
}

// Ruletext: a [[link]] is bold, or has its icon in front when there is one; clicking it opens its rulebook page.
export function RuleText({ text: raw }: { text: string }) {
  // The Shrine has no drawn icon; its name says enough.
  const text = raw.replace(/\s*🪬/gu, "");
  const out: ReactNode[] = [];
  const re = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]|\*\*(.+?)\*\*/g;
  let last = 0;
  let n = 0;
  const next = () => n++;
  for (const m of text.matchAll(re)) {
    if (m.index! > last) pushPlain(out, text.slice(last, m.index), next);
    last = m.index! + m[0].length;
    if (m[1] === undefined) { out.push(<strong key={n++}>{m[3]}</strong>); continue; }
    const target = book.resolve(m[1].trim());
    const words = (m[2] ?? m[1]).trim();
    const icon = wordIcon(m[1]) ?? wordIcon(words);
    const label = icon ? <IconWord icon={icon}>{words}</IconWord> : <strong>{words}</strong>;
    out.push(target
      ? <a key={n++} className="k-term" href={`#${target.id}`} onClick={event => {
        event.preventDefault();
        event.stopPropagation();
        window.dispatchEvent(new CustomEvent<RulebookJump>(RULEBOOK_EVENT, { detail: { doc: target.doc, id: target.id } }));
      }}>{label}</a>
      : <span key={n++}>{label}</span>);
  }
  if (last < text.length) pushPlain(out, text.slice(last), next);
  return <>{out}</>;
}

// Card text; lines that start with "- " are a list under the paragraph.
export function CardText({ text }: { text: string }) {
  const rows = text.split("\n");
  const first = rows.findIndex(row => row.startsWith("- "));
  if (first < 0) return <p><RuleText text={text} /></p>;
  return <>
    {first > 0 && <p><RuleText text={rows.slice(0, first).join("\n")} /></p>}
    <ul>{rows.slice(first).map((row, i) => <li key={i}><RuleText text={row.replace(/^- /, "")} /></li>)}</ul>
  </>;
}

// Long rules get smaller letters, so that nearly every card keeps the same size.
export function fitText(text: string, room = 1) {
  const length = text.replace(/\[\[([^\]|]+\|)?|\]\]|\*\*/g, "").length / room;
  return length < 130 ? 16.5 : length < 175 ? 15 : length < 230 ? 14 : length < 300 ? 13 : 12.5;
}

export type CardType = "event" | "discovery" | "expansion" | "control" | "blueprint" | "technology" | "tactics" | "subterfuge" | "law" | "commonwealth" | "faction" | "chapter" | "treaty" | "ban";

export interface CardState {
  // Turned sideways: it was used this round.
  tapped?: boolean;
  // It can be clicked now.
  selectable?: boolean;
  // It was clicked for the action that is being set up.
  selected?: boolean;
  // It cannot be used now; the reason shows on hover.
  disabledReason?: string;
  // The key that activates it, shown in its corner.
  hotkey?: string;
  onClick?: () => void;
}

// Every card that is not a character: one colour for its type, the type's name on top, and a border in the colour of its owner.
export function CardShell({ type, label, name, badge, owner, face, ink, size, info, state = {}, className = "", id, children }: {
  type: CardType; label: string; name: string; badge?: ReactNode; owner?: string; face?: string; ink?: string; size?: number; info?: ReactNode; state?: CardState; className?: string; id?: string; children: ReactNode;
}) {
  const { tapped, selectable, selected, disabledReason, hotkey, onClick } = state;
  const card = (
    <article id={id} className={`kc kc-${type} ${owner ? "owned" : ""} ${tapped ? "tapped" : ""} ${selectable ? "selectable" : ""} ${selected ? "chosen" : ""} ${disabledReason ? "unavailable" : ""} ${className}`}
      style={cssVars({ "--owner": owner, "--card": face, "--card-ink": ink, "--text": size && `${size}px` })} aria-label={name} title={disabledReason} {...pressable(selectable ? onClick : undefined)}>
      {hotkey && <KeyCap letter={hotkey} />}
      <div className="kc-face">
        <span className="kc-kind">{label}{badge && <span className="kc-badge">{badge}</span>}</span>
        {children}
      </div>
      {info && <InfoTip label={`More about ${name}`}>{info}</InfoTip>}
    </article>
  );
  return tapped ? <div className="kc-slot">{card}</div> : card;
}

function BlueprintFaceView({ def }: { def: CardDef }) {
  const s = def.stats!;
  const face = BLUEPRINT_FACES[def.id] ?? { text: s.effects, where: s.conditions && !/^(-|None\.?)$/.test(s.conditions) ? [{ words: s.conditions.replace(/\[\[|\]\]/g, "") }] : [] };
  const cost = blueprintCost(def);
  const place = PLACEMENTS[s.shape] ?? PLACEMENTS["⬢"];
  const preview = <figure className="k-preview"><img src={buildingImage(def.id)} alt="" /><figcaption><strong>{def.name}</strong> · {place.name}</figcaption></figure>;
  const icon = (id: string) => id === "river" ? <RiverIcon key={id} size={22} /> : <Icon key={id} id={id} size={22} />;
  return <>
    <div className="bp-head">
      <Tip className="bp-icon" label={`Preview of ${def.name}`} content={preview}><span><Icon id={buildingIcon(def.id)} size={27} /></span></Tip>
      <h3>{def.name}</h3>
      <Tip className="bp-place" label={`${place.name}: preview of ${def.name}`} content={preview}><Icon id={place.icon} size={38} /></Tip>
    </div>
    <div className="bp-does">
      {face.gains && <div className="bp-chips">{face.gains.map(([id, amount, words]) => <span key={id} className="bp-chip"><b>{amount}</b><Icon id={id} size={22} />{words}</span>)}</div>}
      {face.text && <p><RuleText text={face.text} /></p>}
    </div>
    <hr />
    <div className="bp-cost">Cost {typeof cost === "string" ? <b>{cost}</b> : cost.map(part => <span key={part.resource}><b>{part.amount}</b><Icon id={RESOURCE_ICON[part.resource]} size={21} label={part.resource === "basic" ? "basic resources" : part.resource} />{part.each && " of each"}</span>)}</div>
    <div className="bp-stats"><Icon id="power" size={16} />Build power <b>{s.buildPower ?? "–"}</b><i>|</i><Icon id="garrison" size={16} />Garrison <b>{s.garrison ?? 0}</b></div>
    <hr />
    <span className="bp-caps">Conditions</span>
    <div className="bp-chips where">{face.where?.length ? face.where.map((entry, i) => <span key={i} className={`bp-chip ${entry.not ? "not" : ""}`}>
      {entry.icons?.map((id, k) => <span key={id} className="bp-any">{k > 0 && <small>or</small>}{icon(id)}</span>)}{entry.words}
    </span>) : "None"}</div>
  </>;
}

const TYPE_LABEL: Record<string, string> = {
  event: "Event", discovery: "Discovery action", expansion: "Expansion action", control: "Control action", technology: "Technology", blueprint: "Blueprint",
  faction: "Faction effect", chapter: "Chapter effect", treaty: "Treaty", ban: "Ban"
};

export interface CardPick {
  // Items that may be clicked, the one currently chosen and the click handler.
  ids: ReadonlySet<string>;
  chosen?: string | ReadonlySet<string> | null;
  onPick: (id: string) => void;
  // Technologies whose cost in gears is not their research cost for this action.
  costs?: Readonly<Record<string, number>>;
  // Cards that cannot be clicked, with the reason shown on hover.
  disabled?: Readonly<Record<string, string>>;
}

// The technology that has to be researched before a blueprint, event or action can be used.
export const unlockedBy = (id: string) => CARDS.filter(card => card.kind === "technology" && card.grants?.includes(id)).map(card => card.name).join(" or ");

export const coreEffect = (kin: string) => CARDS.find(card => card.kind === "faction" && card.core && card.kin === kin);

const POWER_SECONDS = 5;

// The bar of a Faction Treaty: the core faction effect it gives, in the colour of the Kin that gives it. With several Kin it shows them in turn,
// and waits while it is pointed at. They all lie on top of each other, so the card keeps the height of the longest one.
function PowerBar({ kins }: { kins: KinInfo[] }) {
  const [shown, setShown] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = kins.length;
  useEffect(() => {
    if (count < 2 || paused) return;
    const timer = window.setInterval(() => setShown(current => (current + 1) % count), POWER_SECONDS * 1000);
    return () => window.clearInterval(timer);
  }, [count, paused]);
  const active = shown % count;
  return <div className={`kc-powers ${kinInk(kins[active]) === WHITE ? "light" : ""}`} onPointerEnter={() => setPaused(true)} onPointerLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
    {kins.map((kin, index) => {
      const effect = coreEffect(kin.id);
      return <div key={kin.id} className={`kc-power ${index === active ? "shown" : ""}`} aria-hidden={index !== active} style={{ background: kinColor(kin), color: kinInk(kin) }}>
        <small>{kin.name}</small>
        <strong>{effect?.name}</strong>
        <p><RuleText text={effect?.text ?? ""} /></p>
      </div>;
    })}
  </div>;
}

// One card, drawn in the template of its type. `owner` is the Kin colour of the player who holds it.
// `powers`: for a Faction Treaty, the Kin that gives it, or every Kin that could. `reason`: why its holder has a ban.
export function GameCard({ def, kins, owner, details, powers, reason, gearCost = def.gearCost, ...state }: { def: CardDef; kins: KinInfo[]; owner?: string; details?: string[]; powers?: KinInfo[]; reason?: string; gearCost?: number } & CardState) {
  const kin = kins.find(entry => entry.id === def.kin);
  if (def.kind === "activation") return <ActivationCard def={def} {...state} />;
  // Faction action and event cards look like the ordinary ones, with the border of their Kin.
  const playForm = (def.kind === "faction" || def.kind === "chapter") && (def.form === "action" || def.form === "event");
  const type = (playForm || def.kind === "action" || def.kind === "event" ? (def.form === "event" || def.kind === "event" ? "event" : def.phase ?? "discovery") : def.kind) as CardType;
  const stats = def.stats;
  const effectOf = def.kind === "faction" && kin ? `${def.core ? "Core effect" : "Effect"} of ${kin.name}.` : undefined;
  const grants = def.grants?.map(id => `${cardDef(id)?.name ?? id}${def.category !== "Construction" ? "" : cardDef(id)?.kind === "action" ? " action" : " blueprint"}`);
  const text = def.text || (grants?.length ? `Unlocks ${def.kind === "technology" && def.category === "Construction" ? `the ${grants.join(" and the ")}` : grants.join(", ")}.` : "");
  const info = <>
    {effectOf && <p><strong>{effectOf}</strong></p>}
    {stats && <p><RuleText text={stats.effects} /></p>}
    {stats && !/^(-|None\.?)$/.test(stats.conditions) && <p><strong>Conditions: </strong><RuleText text={stats.conditions} /></p>}
    {details?.map(line => <p key={line}>{line}</p>)}
    {def.notes?.map((note, i) => <p key={i}><RuleText text={note} /></p>)}
  </>;
  const hasInfo = !!(effectOf || stats || details?.length || def.notes?.length);
  return (
    <CardShell type={type} label={TYPE_LABEL[type]} name={def.name} state={state} info={hasInfo && info}
      badge={def.kind === "technology" && <>{gearCost}<Icon id="gear" size={21} label="gears" /></>}
      owner={owner ?? (def.kin && (playForm || def.kind === "blueprint") && kin ? kinColor(kin) : undefined)}
      face={type === "faction" && kin ? kinColor(kin) : undefined} ink={type === "faction" && kin ? kinInk(kin) : undefined}
      size={fitText(text + (def.kind === "treaty" ? details?.join(" ") ?? "" : ""))}>
      {def.kind === "blueprint" ? <BlueprintFaceView def={def} /> : <>
        <h3>{def.name}</h3>
        <hr />
        <div className="kc-text">
          {def.lines ? <dl>{def.lines.map(([term, value]) => <div key={term}><dt>{term}</dt><dd><RuleText text={value} /></dd></div>)}</dl> : <CardText text={text} />}
          {def.kind === "treaty" && details?.map(line => <p key={line} className="kc-detail">{line}</p>)}
        </div>
        {!!powers?.length && <PowerBar kins={powers} />}
        {reason && <div className="kc-powers light"><div className="kc-power kc-reason shown"><small>Why you have this ban</small><p>{reason}</p></div></div>}
      </>}
    </CardShell>
  );
}

const GEM: Record<string, string> = { event: "#8a5ccf", discovery: "#2f7fd6", expansion: "#e0a91f", control: "#d0473c" };

// The colours of a character or activation card: a border with a side per archetype, and the hexagon with its power.
export function archetypeStyle(archetypes: readonly CardArchetype[]): CSSProperties {
  const universal = archetypes.includes("universal");
  const c = ARCHETYPE_COLORS;
  const [first, second = first] = archetypes;
  // Universal: event on top, control right, expansion below, discovery left. Two archetypes: the first on top and left.
  const [top, right, bottom, left] = universal ? [c.event, c.control, c.expansion, c.discovery] : [c[first], c[second], c[second], c[first]];
  const gems = universal ? ["event", "discovery", "expansion", "control"] : archetypes;
  return cssVars({
    "--frame": `conic-gradient(${top} 0 37.5deg, ${right} 0 142.5deg, ${bottom} 0 217.5deg, ${left} 0 322.5deg, ${top} 0)`,
    "--frame-top": top, "--frame-left": left, "--frame-right": right,
    "--gem": `linear-gradient(120deg, ${gems.map((type, i) => `${GEM[type]} ${(i / gems.length) * 100}% ${((i + 1) / gems.length) * 100}%`).join(", ")})`
  });
}

function ActivationCard({ def, tapped, selectable, selected, disabledReason, onClick }: { def: CardDef } & CardState) {
  const archetype = def.archetype ?? "universal";
  const card = (
    <article className={`cc cc-activation ${tapped ? "tapped" : ""} ${selectable ? "selectable" : ""} ${selected ? "chosen" : ""} ${disabledReason ? "unavailable" : ""}`} style={archetypeStyle([archetype])} title={disabledReason} aria-label={def.name} {...pressable(selectable ? onClick : undefined)}>
      <div className="cc-face">
        <h3>Activation Card</h3>
        <hr />
        <span className="cc-big"><span>{def.power}</span></span>
        <span className="kc-kind">Power {def.power}</span>
        <hr />
        <p>Tap it for {archetype === "universal" ? <>an action of <b>any phase</b></> : <>{archetype === "expansion" ? "an" : "a"} <b>{archetype}</b> action</>}</p>
      </div>
      <InfoTip label={`More about ${def.name}`}><p><RuleText text={def.text} /></p>{def.notes?.map((note, i) => <p key={i}><RuleText text={note} /></p>)}</InfoTip>
    </article>
  );
  return tapped ? <div className="kc-slot">{card}</div> : card;
}

export function ItemCard({ item, kins, kinPicks, names, pick, bordered = true, disabledReason, hotkey }: { item: KinItem; kins: KinInfo[]; kinPicks: Record<string, string>; names?: Record<string, string>; pick?: CardPick; bordered?: boolean; disabledReason?: string; hotkey?: string }) {
  const def = cardDef(item.def);
  if (!def) return null;
  const kinOf = (id?: string | null) => kins.find(kin => kin.id === (id?.startsWith("kin:") ? id.slice(4) : kinPicks[id ?? ""]));
  const describe = (id: string) => [names?.[id], kinOf(id)?.name].filter((word, i, all) => word && all.indexOf(word) === i).join(", ") || "?";
  const holder = item.zone.startsWith("court:") ? item.zone.slice(6) : undefined;
  const treaty = def.kind === "treaty" || def.kind === "ban";
  const details = [
    ...(item.giver ? [`Given by ${describe(item.giver)}.`] : []),
    ...(item.duration === 0 ? ["Ended: waiting for the last verdict of the arbiter."] : item.duration !== undefined ? [`${item.duration} season${item.duration === 1 ? "" : "s"} left.`] : []),
    ...(item.promise ? [`Promise: ${item.promise}`] : []),
    ...(item.arbiter ? [`Arbiter: ${describe(item.arbiter)}.`] : item.avoid ? ["Using that action breaks this treaty."] : []),
    ...(holder && !treaty ? [`Held by ${describe(holder)}.`] : [])
  ];
  const giverKin = def.id === "faction-treaty" ? kinOf(item.giver) : undefined;
  const bySelf = def.kind === "faction" && def.form === "passive";
  return <GameCard def={def} kins={kins} owner={holder && bordered && def.kind !== "ban" && !bySelf ? kinColor(kinOf(holder)) : undefined} details={details} powers={giverKin && [giverKin]} reason={def.kind === "ban" ? banReason(item, names) : undefined} gearCost={pick?.costs?.[item.id]}
    tapped={item.tapped} hotkey={hotkey} selectable={!!pick?.ids.has(item.id)} selected={typeof pick?.chosen === "object" ? !!pick?.chosen?.has(item.id) : pick?.chosen === item.id} disabledReason={pick?.disabled?.[item.id] ?? disabledReason} onClick={() => pick?.onPick(item.id)} />;
}

// The cards of a player's court, without the characters.
export function CourtCards({ world, player, names, kinds, pick }: { world: KinWorld; player: string; names?: Record<string, string>; kinds?: CardDef["kind"][]; pick?: CardPick }) {
  const items = world.items.filter(item => item.zone === `court:${player}` && (!kinds || kinds.includes(cardDef(item.def)?.kind as CardDef["kind"])));
  return <>{items.map(item => <ItemCard key={item.id} item={item} kins={world.kins} kinPicks={world.kinPicks} names={names} pick={pick} />)}</>;
}
