import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Modal } from "../../components/Modal";
import { CARD_FOREST } from "./art";
import { MoonCardContents, SymbolTile } from "./choice";
import { DAY_PARTS, chronicle, dayPart, littleGirlResult, poolCounts, privateResultText, resultObserver, roleName, type DayPart } from "./logic";
import { useHamburgerMenu } from "./Scene";
import { RoleIcon } from "./Village";
import type { WerewolvesFaction, WerewolvesSnapshot, WerewolvesStep } from "./types";

const TABS = [["all", "Everything"], ["werewolf", "Werewolves"], ["villager", "Villagers"], ["neutral", "Neutral"], ["moon", "Moon cards"]] as const;
const GROUPS: [WerewolvesFaction, string, string][] = [
  ["werewolf", "Werewolves", "They win if all villagers are dead."],
  ["villager", "Villagers", "They win if all werewolves are dead."],
  ["neutral", "Neutral", "They win in their own way."]
];

function Rules({ snapshot }: { snapshot: WerewolvesSnapshot }) {
  const [tab, setTab] = useState<typeof TABS[number][0]>("all");
  const pool = poolCounts(snapshot.rolePool);
  const { moonCards, moonPool, hideRolesOnDeath } = snapshot.settings;
  const cards = moonCards ? snapshot.rules.moonCards.filter(card => moonPool.includes(card.id)) : [];
  const groups = GROUPS.map(([faction, title, goal]) => ({
    faction, title, goal,
    roles: snapshot.roleCatalog.filter(role => role.faction === faction).flatMap(role => {
      const count = pool.find(([id]) => id === role.id)?.[1];
      return count ? [{ role, count }] : [];
    })
  })).filter(group => group.roles.length);
  const tabs = TABS.filter(([id]) => id === "all" || (id === "moon" ? cards.length : groups.some(group => group.faction === id)));
  const shown = (id: string) => tab === "all" || tab === id;
  return <div className="ww-rules">
    <h1>Rules and roles</h1>
    <section className="ww-how-to-play">
      <h2>How to play</h2>
      {snapshot.rules.general.map((rule, index) => <p key={index}>{rule}</p>)}
      {hideRolesOnDeath && <p>In this game, a player's role is not revealed when they die.</p>}
      <ul>{groups.map(group => <li key={group.faction} className={`ww-faction ${group.faction}`}>
        <RoleIcon snapshot={snapshot} role={group.faction === "neutral" ? "wolfchild" : group.faction} size={22} />
        {group.roles.reduce((sum, item) => sum + item.count, 0)} {group.faction === "neutral" ? "neutral" : group.title.toLowerCase()} in the pool
      </li>)}</ul>
    </section>
    <div className="ww-tabs" role="group" aria-label="Show">
      {tabs.map(([id, label]) => <button key={id} type="button" className="ww-tab" aria-pressed={tab === id} onClick={() => setTab(id)}>{label}</button>)}
    </div>
    {groups.filter(group => shown(group.faction)).map(group => <section key={group.faction}>
      <h2>{group.title}</h2><p className="ww-goal">{group.goal}</p>
      <div className="ww-rule-columns">{group.roles.map(({ role, count }) => <article key={role.id} className="ww-rule">
        <header className={`ww-faction ${role.faction}`}><RoleIcon snapshot={snapshot} role={role.id} size={40} /><h3>{role.name}</h3>{count > 1 && <span>{count} in the pool</span>}</header>
        <p>{role.rule}</p>
        {!!role.details?.length && <ul>{role.details.map((detail, index) => <li key={index}>{detail}</li>)}</ul>}
      </article>)}</div>
    </section>)}
    {cards.length > 0 && shown("moon") && <section>
      <h2>Moon cards</h2><p className="ww-goal">Each day, the mayor picks one of two random Moon cards, and it changes the rules of the game. Each card can only be played once per game.</p>
      <div className="ww-rule-columns">{cards.map(card => <article key={card.id} className={`ww-rule ww-moon-card${snapshot.publicActions.moonCard === card.id ? " active" : ""}`}>
        <MoonCardContents card={card} />{snapshot.publicActions.moonCard === card.id && <strong className="ww-active-now">Active now</strong>}
      </article>)}</div>
    </section>}
  </div>;
}

/** "Rules" in the top bar, beside the other links. */
export function RulesButton({ snapshot }: { snapshot: WerewolvesSnapshot }) {
  const [open, setOpen] = useState(false);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => { setSlot(document.getElementById("werewolves-rules-slot")); }, []);
  return <>
    {slot && createPortal(<button type="button" className="ww-top-link" onClick={() => setOpen(true)}>Rules</button>, slot)}
    {open && <Modal title="Werewolves rules and roles" onClose={() => setOpen(false)} wide headSlot themeGame="werewolves" className="ww-rules-modal"><Rules snapshot={snapshot} /></Modal>}
  </>;
}

function useSlot(id: string): HTMLElement | null {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => { setSlot(document.getElementById(id)); }, [id]);
  return slot;
}

/** Exit game: on the page, or inside the hamburger menu where there is one. */
export function HostArea({ children }: { children: ReactNode }) {
  const inMenu = useHamburgerMenu();
  const slot = useSlot("werewolves-host-slot");
  const area = <div className="ww-host-area">{children}</div>;
  return !inMenu ? area : slot && createPortal(area, slot);
}

/** The shared test-bot panel: next to Rules in the top bar, or inside the hamburger menu where there is one. */
export function TestBots({ children }: { children: ReactNode }) {
  const slot = useSlot(useHamburgerMenu() ? "werewolves-host-slot" : "werewolves-bots-slot");
  return slot && createPortal(<div className="ww-host-area ww-bots">{children}</div>, slot);
}

/** Who spared whom in the lynch vote, ending with whoever is spared now; the complete chain once the result is ready. */
export function SpareChain({ snapshot, userId, next }: { snapshot: WerewolvesSnapshot; userId?: string; /** Picked, but not confirmed yet. */ next?: string }) {
  const chain = snapshot.lynchChain ?? [];
  if (!chain.length) return null;
  const voting = snapshot.publicStep?.kind === "lynch-spare";
  const name = (id: string) => id === userId ? "You" : snapshot.seats.find(seat => seat.id === id)?.username ?? "?";
  const arrow = <svg viewBox="0 0 22 12" aria-hidden="true"><path fill="none" stroke="currentColor" strokeWidth="2" d="M0 6H19M14 1L20 6L14 11" /></svg>;
  return <ol className="ww-chain" aria-label="Who spared whom">
    {chain.map((id, index) => <li key={index} aria-current={voting && index === chain.length - 1 ? "step" : undefined}>{index > 0 && arrow}<span>{name(id)}</span></li>)}
    {voting && <li>{arrow}<span className="next">{next ? name(next) : "?"}</span></li>}
  </ol>;
}

export function Panel({ title, className = "", children }: { title: string; className?: string; children: ReactNode }) {
  return <section className={`ww-panel ${className}`}><h2>{title}</h2>{children}</section>;
}

/** The town's name, with where the village is in the order of the day. */
export function TownHeader({ snapshot }: { snapshot: WerewolvesSnapshot }) {
  const now = dayPart(snapshot.publicStep);
  // Some steps do not say where they belong; then the village is still where it was.
  const [last, setLast] = useState<DayPart | null>(now);
  useEffect(() => { if (now) setLast(now); }, [now]);
  const current = snapshot.phase === "playing" && snapshot.publicStep?.phase !== "before-first-night" ? now ?? last : null;
  return <div className="ww-town">
    <p>{snapshot.townName || "The village"}</p>
    {current && <ol aria-label="Order of the day">{DAY_PARTS.map(part => <li key={part} aria-current={part === current ? "step" : undefined}>{part}</li>)}</ol>}
  </div>;
}

export function Chronicle({ snapshot }: { snapshot: WerewolvesSnapshot }) {
  const names = new Set(snapshot.seats.map(seat => seat.username).filter(Boolean));
  const pattern = names.size ? new RegExp(`(${[...names].sort((a, b) => b.length - a.length).map(name => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`) : null;
  // Only whole words: a player called "An" must not light up inside "Another".
  const highlight = (text: string) => !pattern ? text : text.split(pattern).map((part, index, parts) => {
    const whole = !/[\p{L}\p{N}]$/u.test(parts[index - 1] ?? "") && !/^[\p{L}\p{N}]/u.test(parts[index + 1] ?? "");
    return index % 2 && whole ? <strong key={index}>{part}</strong> : part;
  });
  const groups = chronicle(snapshot.events, snapshot.eventDays);
  return <div className="ww-chronicle">
    {groups.length ? groups.map((group, index) => <section key={index}>
      {group.title && <h3>{group.title}</h3>}
      {group.events.map((event, item) => <p key={item}>{highlight(event)}</p>)}
    </section>) : <p>Nothing has happened yet.</p>}
  </div>;
}

/** The forest on the back of a secret card. */
const CardBack = () => <svg className="ww-card-back" aria-hidden="true" viewBox="0 0 224 268" preserveAspectRatio="xMidYMax slice"><g transform="translate(0 -60)">
  <circle cx="112" cy="148" r="56" fill="#e8ecd6" />
  {[78, 98, 120, 144].map((radius, i) => <circle key={radius} cx="112" cy="148" r={radius} fill="none" stroke="#4a6a93" strokeWidth="3" strokeLinecap="round" strokeDasharray={`${30 + i * 8} 12 ${12 + i * 4} 16`} />)}
  <path fill="#0c1730" d={CARD_FOREST} /><path fill="#34527a" d="M0 328 V286 Q110 268 224 284 V328Z" />
</g></svg>;

const EYE = "M1.5 12 Q6 5 12 5 T22.5 12 Q18 19 12 19 T1.5 12Z";
export function RevealButton({ shown, onToggle }: { shown: boolean; onToggle: () => void }) {
  return <button type="button" className="ww-reveal" aria-pressed={shown} onClick={onToggle}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" d={EYE} /><circle cx="12" cy="12" r="3.4" fill="currentColor" />{shown && <path stroke="currentColor" strokeWidth="2.4" d="M4 21 L20 3" />}</svg>
    {shown ? "Hide secrets" : "Reveal secrets"}
  </button>;
}

/** The player's own role with what only they may know. The back of the card shows until they reveal it. */
export function SecretCard({ snapshot, userId, shown }: { snapshot: WerewolvesSnapshot; userId: string; shown: boolean }) {
  const { viewer } = snapshot;
  const role = snapshot.roleCatalog.find(item => item.id === viewer?.role);
  if (!viewer || !role) return null;
  if (!shown) return <div className="ww-secret-card"><CardBack /></div>;
  const name = (id?: string) => snapshot.seats.find(seat => seat.id === id)?.username;
  const pack = snapshot.seats.filter(seat => seat.packRevealed && seat.id !== userId).map(seat => seat.username);
  const partner = snapshot.lovers?.includes(userId) ? name(snapshot.lovers.find(id => id !== userId)) : undefined;
  const results = Object.entries(snapshot.privateResults ?? {}).map(([key, value]) => privateResultText(snapshot, userId, key, value)).filter(text => text !== null);
  const facts = [
    ...(pack.length ? [`Pack: ${pack.join(", ")}.`] : []),
    ...(viewer.role === "wolfchild" ? [`You are with the ${viewer.faction === "werewolf" ? "werewolves" : "villagers"} now.`] : []),
    ...(partner ? [`You love ${partner}.`] : []),
    ...(snapshot.wolfchildTarget === userId ? ["A Wolfchild is imitating you."] : []),
    ...results
  ];
  return <div className={`ww-secret-card shown ww-faction ${viewer.faction ?? role.faction}`}>
    <RoleIcon snapshot={snapshot} role={role.id} size={92} />
    <h2>{role.name}</h2>
    <p>{role.rule}</p>
    {!!role.details?.length && <details><summary>More about this role</summary><ul>{role.details.map((detail, index) => <li key={index}>{detail}</li>)}</ul></details>}
    {facts.map((fact, index) => <p key={index} className="ww-secret-fact">{fact}</p>)}
  </div>;
}

/** The Moon card in play, with what came out of it. */
export function MoonCardInPlay({ snapshot }: { snapshot: WerewolvesSnapshot }) {
  const card = snapshot.moonCatalog.find(item => item.id === snapshot.publicActions.moonCard);
  return <>
    {card && <section className="ww-moon-card ww-moon-in-play" aria-label="Current Moon card">
      <span className="ww-moon-title"><MoonTitle name={card.name} /></span>
      <span className="ww-moon-rule">{card.rule}</span>
      {snapshot.guardianSpirit && <strong>Tonight's Guardian Spirit: {snapshot.guardianSpirit.username ?? "a player"}</strong>}
    </section>}
    {snapshot.ghostMessage && <section className="ww-moon-card ww-moon-in-play" aria-label="Message from a ghost">
      <strong>The ghost of {snapshot.ghostMessage.username ?? "a player"} says</strong>
      <div className="ww-ghost-symbols">{snapshot.ghostMessage.symbols.map((role, index) => <SymbolTile key={index} snapshot={snapshot} role={role} size={28} />)}</div>
    </section>}
  </>;
}
const MoonTitle = ({ name }: { name: string }) => <><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20.5 14.6A9 9 0 0 1 9.4 3.5a9 9 0 1 0 11.1 11.1Z" /></svg><strong>{name}</strong></>;

/** A private result, for the player it belongs to and for the GM. */
export function PrivateResult({ snapshot, step }: { snapshot: WerewolvesSnapshot; step: WerewolvesStep }) {
  const target = snapshot.seats.find(player => player.id === step.data?.targetId)?.username;
  const role = snapshot.roleCatalog.find(item => item.id === step.data?.role);
  // Only the result itself: what a role does is in the rules.
  const title = (() => {
    switch (step.kind) {
      case "throatcutter-result": return snapshot.isGM ? `${target ?? "The target"}'s throat was cut` : "Your throat was cut";
      case "feeling-watched": return snapshot.isGM ? `A Wolfchild imitates ${target ?? "the chosen player"}` : "A Wolfchild imitates you";
      case "little-girl-result": return littleGirlResult(snapshot, step);
      case "guard-result": return `${target}: ${step.data?.result === "thumbs-up" ? "thumbs-up" : "thumbs-down"}`;
      default: return role ? `${target} is the ${role.name}` : `${target}: thumbs-down`;
    }
  })();
  return <div className="ww-result">
    {role && <span className={`ww-result-role ww-faction ${role.faction}`}><RoleIcon snapshot={snapshot} role={role.id} size={40} /></span>}
    <p className={step.kind === "little-girl-result" ? undefined : "ww-title"}>{title}</p>
  </div>;
}
export { resultObserver, roleName };
