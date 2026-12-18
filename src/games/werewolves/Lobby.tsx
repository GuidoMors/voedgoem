import { useEffect, useMemo, useState, type CSSProperties, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { Person } from "../../avatar/Avatar";
import { Modal } from "../../components/Modal";
import { HostControlsTab } from "../../components/HostControlsTab";
import { KickButton } from "../../components/KickButton";
import type { GameLobbyProps } from "../types";
import type { WerewolvesRoleId, WerewolvesSeat, WerewolvesSnapshot, WerewolvesStep } from "./types";

const iconUrl = (icon: string) => `${import.meta.env.BASE_URL}werewolves/roles/${icon === "wolfdog.svg" ? "wolfchild.svg" : icon}`;
const roleName = (snapshot: WerewolvesSnapshot, role?: WerewolvesRoleId | null) =>
  snapshot.roleCatalog.find(item => item.id === role)?.name ?? "Unknown role";
/** Roles without abilities; the pool may hold several copies of these. */
const PLAIN_ROLES: WerewolvesRoleId[] = ["werewolf", "villager"];
/** Each role in the pool once, in pool order, with how many copies it has. */
const poolCounts = (pool: WerewolvesRoleId[]) => {
  const counts = new Map<WerewolvesRoleId, number>();
  for (const role of pool) counts.set(role, (counts.get(role) ?? 0) + 1);
  return [...counts.entries()];
};
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function RoleIcon({ snapshot, role, size = 38 }: { snapshot: WerewolvesSnapshot; role?: WerewolvesRoleId | null; size?: number }) {
  const info = snapshot.roleCatalog.find(item => item.id === role);
  if (!info) return null;
  return <img className="werewolves-role-icon" src={iconUrl(info.icon)} alt="" aria-hidden="true" width={size} height={size} />;
}

const MAX_GHOST_SYMBOLS = 5;
const symbolsOf = (value: unknown) => Array.isArray(value) ? value.filter((role): role is WerewolvesRoleId => typeof role === "string") : [];

/** A role symbol as a coloured tile, used in a ghost's message. */
function SymbolTile({ snapshot, role, size }: { snapshot: WerewolvesSnapshot; role: WerewolvesRoleId; size: number }) {
  const info = snapshot.roleCatalog.find(item => item.id === role);
  return <span className={`werewolves-symbol ${info?.faction ?? ""}`} role="img" aria-label={roleName(snapshot, role)} title={roleName(snapshot, role)}>
    <RoleIcon snapshot={snapshot} role={role} size={size} />
  </span>;
}

/** The ghost composes their message: tap a symbol to add it, tap it in the message to remove it. */
function GhostMessagePicker({ snapshot, symbols, onChange }: { snapshot: WerewolvesSnapshot; symbols: WerewolvesRoleId[]; onChange: (symbols: WerewolvesRoleId[]) => void }) {
  return <div className="werewolves-ghost-picker">
    <div className="werewolves-ghost-symbols" role="group" aria-label="Message">
      {symbols.map((role, index) => <button key={index} type="button" aria-label={`Remove ${roleName(snapshot, role)}`} onClick={() => onChange(symbols.filter((_, item) => item !== index))}>
        <SymbolTile snapshot={snapshot} role={role} size={44} />
      </button>)}
      {Array.from({ length: MAX_GHOST_SYMBOLS - symbols.length }, (_, index) => <span key={`empty-${index}`} className="werewolves-symbol empty" aria-hidden="true" />)}
    </div>
    <p className="muted small">{symbols.length} of {MAX_GHOST_SYMBOLS} symbols. Tap a symbol below to add it, or tap it in the message to remove it.</p>
    <div className="werewolves-ghost-palette" role="group" aria-label="Role symbols">
      {snapshot.roleCatalog.map(role => <button key={role.id} type="button" disabled={symbols.length >= MAX_GHOST_SYMBOLS} aria-label={`Add ${role.name}`} onClick={() => onChange([...symbols, role.id])}>
        <SymbolTile snapshot={snapshot} role={role.id} size={34} />
        <small>{role.name}</small>
      </button>)}
    </div>
  </div>;
}

function RoleCard({ snapshot, role, selected, onClick, disabled, count }: {
  snapshot: WerewolvesSnapshot;
  role: WerewolvesRoleId;
  selected?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  count?: number;
}) {
  const info = snapshot.roleCatalog.find(item => item.id === role);
  if (!info) return null;
  const contents = (
    <>
      <RoleIcon snapshot={snapshot} role={role} size={44} />
      <span><strong>{info.name}</strong><small>{info.faction}</small></span>
      {count !== undefined && (count > 1 || PLAIN_ROLES.includes(role)) && <span className="werewolves-role-count" aria-label={`${count} in the pool`}>×{count}</span>}
    </>
  );
  return onClick
    ? <button type="button" className={`werewolves-role-card ${info.faction} ${selected ? "selected" : ""}`} aria-pressed={selected} disabled={disabled} onClick={onClick}>{contents}</button>
    : <div className="werewolves-role-card">{contents}</div>;
}

/** The contents of a Moon card, shared by the rules tab and the mayor's choice. */
function MoonCardContents({ card }: { card: WerewolvesSnapshot["moonCatalog"][number] }) {
  return <>
    <span className="werewolves-moon-title">
      <strong>{card.name}</strong>
      <svg className="werewolves-moon-icon" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M20.5 14.6A9 9 0 0 1 9.4 3.5a9 9 0 1 0 11.1 11.1Z" /></svg>
    </span>
    {card.condition && <em className="werewolves-moon-condition">{card.condition}</em>}
    <span className="werewolves-moon-rule">{card.rule}</span>
  </>;
}

function Rules({ snapshot }: { snapshot: WerewolvesSnapshot }) {
  return (
    <div className="werewolves-rules">
      <h2>How to play</h2>
      <div className="werewolves-how-to-play">{snapshot.rules.general.map((rule, index) => <p key={index}>{rule}</p>)}
        {snapshot.settings.hideRolesOnDeath && <p>In this game, a player's role is not revealed when they die.</p>}</div>
      <h2>Roles in the pool</h2>
      <div className="werewolves-role-grid">
        {poolCounts(snapshot.rolePool)
          .sort(([a], [b]) => snapshot.roleCatalog.findIndex(info => info.id === a) - snapshot.roleCatalog.findIndex(info => info.id === b))
          .map(([role, count]) => {
          const item = snapshot.roleCatalog.find(info => info.id === role);
          return item ? <article className={`werewolves-rule-role ${item.faction}`} key={role}>
            <RoleCard snapshot={snapshot} role={role} count={count} />
            <p className="werewolves-rule-summary">{item.rule}</p>
            {item.details && item.details.length > 0 && <ul className="werewolves-rule-details">
              {item.details.map((detail, index) => <li key={index}>{detail}</li>)}
            </ul>}
          </article> : null;
        })}
      </div>
      {snapshot.settings.moonCards && <>
        <h2>Moon cards</h2>
        <div className="werewolves-how-to-play"><p>Each day, the mayor picks one of two random Moon cards, and it changes the rules of the game. Each card can only be played once per game.</p></div>
        <div className="werewolves-role-grid">{snapshot.rules.moonCards.filter(card => snapshot.settings.moonPool.includes(card.id)).map(card => <article className="werewolves-rule-role werewolves-moon-card" key={card.id}><MoonCardContents card={card} /></article>)}</div>
      </>}
    </div>
  );
}

function RulesButton({ snapshot, inLobbyHeader = false }: { snapshot: WerewolvesSnapshot; inLobbyHeader?: boolean }) {
  const [open, setOpen] = useState(false);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [headerSlot, setHeaderSlot] = useState<HTMLElement | null>(null);
  useEffect(() => {
    setSlot(document.getElementById("werewolves-rules-slot"));
    if (inLobbyHeader) setHeaderSlot(document.getElementById("lobby-head-actions"));
  }, [inLobbyHeader]);
  const desktopButton = <button className="werewolves-rules-desktop" type="button" onClick={() => setOpen(true)}>Rules &amp; roles</button>;
  return <>
    {inLobbyHeader ? headerSlot && createPortal(desktopButton, headerSlot) : desktopButton}
    {slot && createPortal(<button className="werewolves-rules-mobile" type="button" aria-label="Rules and roles" title="Rules and roles" onClick={() => setOpen(true)}>
      <span aria-hidden="true">ⓘ</span>
    </button>, slot)}
    {open && <Modal title="Werewolves rules and roles" onClose={() => setOpen(false)} wide headSlot><Rules snapshot={snapshot} /></Modal>}
  </>;
}

function Lobby({ snapshot, userId, isAdmin, isDisplay, send }: GameLobbyProps<WerewolvesSnapshot>) {
  const [rolePool, setRolePool] = useState(snapshot.settings.rolePool);
  const [wolfCount, setWolfCount] = useState(snapshot.settings.wolfCount);
  const [skipLynch, setSkipLynch] = useState(snapshot.settings.skipLynch);
  const [moonCards, setMoonCards] = useState(snapshot.settings.moonCards);
  const [hideRolesOnDeath, setHideRolesOnDeath] = useState(snapshot.settings.hideRolesOnDeath);
  const [moonPool, setMoonPool] = useState(snapshot.settings.moonPool);
  const [gmId, setGmId] = useState(snapshot.gm?.id ?? "");

  const settingsKey = JSON.stringify(snapshot.settings);
  useEffect(() => {
    setRolePool(snapshot.settings.rolePool);
    setWolfCount(snapshot.settings.wolfCount);
    setSkipLynch(snapshot.settings.skipLynch);
    setMoonCards(snapshot.settings.moonCards);
    setMoonPool(snapshot.settings.moonPool);
    setHideRolesOnDeath(snapshot.settings.hideRolesOnDeath);
    setGmId(snapshot.gm?.id ?? "");
  }, [settingsKey, snapshot.gm?.id]);

  const roleOptions = snapshot.roleCatalog;
  const wolfRoles = roleOptions.filter(role => role.faction === "werewolf");
  const wolfPoolCount = rolePool.filter(role => wolfRoles.some(wolf => wolf.id === role)).length;
  const candidatePeople = useMemo(() => {
    const all = [
      ...snapshot.seats.filter(seat => seat.connected).map(seat => ({ id: seat.id, username: seat.username })),
      ...snapshot.spectators.map(person => ({ id: person.id, username: person.username }))
    ];
    if (!all.some(person => person.id === userId)) all.push({ id: userId, username: "You" });
    return [...new Map(all.map(person => [person.id, person])).values()];
  }, [snapshot.seats, snapshot.spectators, userId]);
  const seat = snapshot.seats.find(item => item.id === userId);
  const inVillage = !!seat;

  const setRoleCount = (role: WerewolvesRoleId, count: number) => {
    const next = [...rolePool.filter(item => item !== role), ...Array.from({ length: Math.max(0, count) }, () => role)];
    const nextWolfCount = next.filter(item => wolfRoles.some(wolf => wolf.id === item)).length;
    setRolePool(next);
    setWolfCount(current => Math.min(current, nextWolfCount));
  };
  const toggleRole = (role: WerewolvesRoleId) => {
    const next = rolePool.includes(role) ? rolePool.filter(item => item !== role) : [...rolePool, role];
    const nextWolfCount = next.filter(item => wolfRoles.some(wolf => wolf.id === item)).length;
    setRolePool(next);
    setWolfCount(count => Math.min(count, nextWolfCount));
  };
  const toggleMoonCard = (id: string) => setMoonPool(pool => pool.includes(id) ? pool.filter(item => item !== id) : [...pool, id]);
  // Buried has the same effect as hiding roles, so it leaves the pool while that is on.
  const toggleHideRoles = (hide: boolean) => {
    setHideRolesOnDeath(hide);
    setMoonPool(pool => hide ? pool.filter(card => card !== "buried") : [...new Set([...pool, "buried"])]);
  };
  const moonPoolEmpty = moonCards && moonPool.length === 0;
  const saveSettings = () => send({ type: "configure", rolePool, wolfCount, skipLynch, hideRolesOnDeath, moonCards, moonPool });
  const moveSeat = (index: number, direction: -1 | 1) => {
    const userIds = snapshot.seats.map(player => player.id);
    const destination = index + direction;
    if (destination < 0 || destination >= userIds.length) return;
    [userIds[index], userIds[destination]] = [userIds[destination], userIds[index]];
    send({ type: "set_order", userIds });
  };

  return (
    <>
      <RulesButton snapshot={snapshot} inLobbyHeader />
      <div className="werewolves-lobby-grid">
        <section className="card">
          <div className="row between"><h2>Village seats</h2><span className="pill">{snapshot.villageCount}/{snapshot.villageCapacity} roles · {snapshot.maxPlayers} participants max</span></div>
          {snapshot.gm && <div className="werewolves-gm-seat"><strong>Game Master</strong><Person id={snapshot.gm.id} name={snapshot.gm.username} size={22} isYou={snapshot.gm.id === userId} /></div>}
          {snapshot.seats.length > 0 ? <ol className="werewolves-lobby-seats">
            {snapshot.seats.map((player, index) => <li key={player.id}>
              <span className="werewolves-seat-number">{index + 1}</span>
              <span className="werewolves-lobby-person">
                <Person id={player.id} name={player.username} size={22} isYou={player.id === userId} disconnected={!player.connected} />
              </span>
              {snapshot.gm?.id === userId && !isDisplay && <span className="row">
                <button type="button" disabled={index === 0} aria-label={`Move ${player.username} up`} onClick={() => moveSeat(index, -1)}>↑</button>
                <button type="button" disabled={index === snapshot.seats.length - 1} aria-label={`Move ${player.username} down`} onClick={() => moveSeat(index, 1)}>↓</button>
              </span>}
              {!isDisplay && <KickButton id={player.id} name={player.username} isHost={snapshot.gm?.id === userId} isAdmin={isAdmin} send={send} />}
            </li>)}
          </ol> : <p className="muted">No village players have joined yet.</p>}
          {snapshot.options.join && !isDisplay && <button className="primary" onClick={() => send({ type: "join" })}>Join the village</button>}
          {!inVillage && !snapshot.options.join && <p className="muted small">You are spectating. The village role pool is full or the game has started.</p>}
        </section>

        <section className="card">
          <h2>Lobby participants</h2>
          {snapshot.spectators.length
            ? <ul className="names">{snapshot.spectators.map(person => <li key={person.id}><Person id={person.id} name={person.username} size={22} isYou={person.id === userId} /></li>)}</ul>
            : <p className="muted">No spectators.</p>}
          {snapshot.phase === "lobby" && isAdmin && !isDisplay && <div className="werewolves-admin-gm">
            <label>Assign Game Master
              <select value={gmId} onChange={event => setGmId(event.target.value)}>
                <option value="">Choose a connected participant</option>
                {candidatePeople.map(person => <option key={person.id} value={person.id}>{person.username}{person.id === userId ? " (you)" : ""}</option>)}
              </select>
            </label>
            <button disabled={!gmId} onClick={() => send({ type: "set_gm", userId: gmId })}>Assign GM</button>
          </div>}
        </section>
      </div>

      {isAdmin && !isDisplay && snapshot.phase === "lobby" && <HostControlsTab>
        <h3>Game setup</h3>
        <p className="muted small">Each selected role can be dealt once; Villagers and Werewolves can be added several times. The role pool also determines the village's maximum capacity.</p>
        <div className="werewolves-role-grid">{roleOptions.map(role => {
          if (!PLAIN_ROLES.includes(role.id)) return <RoleCard key={role.id} snapshot={snapshot} role={role.id} selected={rolePool.includes(role.id)} onClick={() => toggleRole(role.id)} />;
          const count = rolePool.filter(item => item === role.id).length;
          return <div key={role.id} className={`werewolves-role-card plain ${role.faction}${count > 0 ? " selected" : ""}`}>
            <RoleIcon snapshot={snapshot} role={role.id} size={44} />
            <span><strong>{role.name}</strong><small>{role.faction}</small>
            <span className="werewolves-role-stepper" role="group" aria-label={`Number of ${role.name}s`}>
              <button type="button" aria-label={`Remove a ${role.name}`} disabled={count === 0} onClick={() => setRoleCount(role.id, count - 1)}>−</button>
              <output aria-live="polite">{count}</output>
              <button type="button" aria-label={`Add a ${role.name}`} disabled={rolePool.length + (snapshot.gm ? 1 : 0) >= 20} onClick={() => setRoleCount(role.id, count + 1)}>+</button>
            </span>
            </span>
          </div>;
        })}</div>
        <div className="werewolves-settings">
          <div className="werewolves-setting">
            <span className="werewolves-setting-text">
              <strong>Werewolves to deal</strong>
              <small>{wolfPoolCount} Werewolf role{wolfPoolCount === 1 ? "" : "s"} in the pool</small>
            </span>
            <span className="werewolves-role-stepper" role="group" aria-label="Werewolves to deal">
              <button type="button" aria-label="Deal one Werewolf fewer" disabled={wolfCount <= 0} onClick={() => setWolfCount(count => Math.max(0, count - 1))}>−</button>
              <output aria-live="polite">{wolfCount}</output>
              <button type="button" aria-label="Deal one Werewolf more" disabled={wolfCount >= wolfPoolCount} onClick={() => setWolfCount(count => Math.min(wolfPoolCount, count + 1))}>+</button>
            </span>
          </div>
          <label className="werewolves-setting">
            <span className="werewolves-setting-text">
              <strong>Skip-lynch vote</strong>
              <small>The village may vote unanimously to skip the day's lynch.</small>
            </span>
            <input className="werewolves-switch" type="checkbox" role="switch" checked={skipLynch} onChange={event => setSkipLynch(event.target.checked)} />
          </label>
          <label className="werewolves-setting">
            <span className="werewolves-setting-text">
              <strong>Roles not shown on death</strong>
              <small>The village does not learn the role of a player who dies.</small>
            </span>
            <input className="werewolves-switch" type="checkbox" role="switch" checked={hideRolesOnDeath} onChange={event => toggleHideRoles(event.target.checked)} />
          </label>
          <label className="werewolves-setting">
            <span className="werewolves-setting-text">
              <strong>Moon cards</strong>
              <small>Each day the mayor picks one of two Moon cards.</small>
            </span>
            <input className="werewolves-switch" type="checkbox" role="switch" checked={moonCards} onChange={event => setMoonCards(event.target.checked)} />
          </label>
          {moonCards && <div className="werewolves-moon-pool">
            <span className="werewolves-setting-text">
              <strong>Moon card pool</strong>
              <small>{moonPool.length} of {snapshot.moonCatalog.length} cards can be offered. Click a card to turn it on or off.{hideRolesOnDeath && " Buried is not available, because roles are already not shown on death."}</small>
            </span>
            <div className="werewolves-role-grid" role="group" aria-label="Moon card pool">
              {snapshot.moonCatalog.map(card => <button key={card.id} type="button" className="werewolves-rule-role werewolves-moon-card" aria-pressed={moonPool.includes(card.id)} disabled={hideRolesOnDeath && card.id === "buried"} onClick={() => toggleMoonCard(card.id)}>
                <MoonCardContents card={card} />
              </button>)}
            </div>
            {moonPoolEmpty && <p className="error">Select at least one Moon card, or turn Moon cards off.</p>}
          </div>}
          <div className="werewolves-settings-footer">
            <p className="muted small">The GM starts the game after assigning village seats and setting their order.</p>
            <button className="primary" disabled={moonPoolEmpty} onClick={saveSettings}>Save game settings</button>
          </div>
        </div>
      </HostControlsTab>}
      {snapshot.gm?.id === userId && !isDisplay && <HostControlsTab>
        <button className="primary" disabled={!snapshot.options.start} onClick={() => send({ type: "start" })}>Start Werewolves</button>
        {!snapshot.gm && <p className="muted small">An admin must assign a GM before the game can start.</p>}
        {snapshot.settings.rolePool.length < snapshot.villageCount && <p className="error">Add roles to the pool before starting.</p>}
        {snapshot.settings.wolfCount > snapshot.villageCount && <p className="error">The Werewolf count exceeds village seats.</p>}
      </HostControlsTab>}
    </>
  );
}

function targetChoices(snapshot: WerewolvesSnapshot, step: WerewolvesStep, actorId?: string): WerewolvesSeat[] {
  const kind = step.kind;
  if (kind === "ghost-choice" || kind === "spirit-choice") return snapshot.seats.filter(seat => !seat.alive && !seat.inactive);
  let candidates = snapshot.seats.filter(seat => seat.alive && !seat.absent);
  if (kind === "wolf-target") {
    candidates = candidates.filter(seat => seat.faction !== "werewolf" && !seat.packRevealed);
  }
  if (kind === "silence-target" || kind === "sniffer-check") {
    const eligible = Array.isArray(step.data?.eligibleTargetIds) ? step.data.eligibleTargetIds : [];
    candidates = candidates.filter(seat => eligible.includes(seat.id));
  }
  // In the lynch the voter (not the mayor choosing for an interrupter) cannot spare themselves.
  const chooserId = kind === "lynch-spare" && typeof step.data?.voterId === "string" ? step.data.voterId : actorId;
  if (["wolfchild-target", "old-knight-target", "guard-check", "seer-check", "little-girl-check", "big-bad-wolf-kill", "hunter-shot", "lynch-spare", "mistrust-vote", "defiler-mark", "fool-win"].includes(kind)) {
    candidates = candidates.filter(seat => seat.id !== chooserId);
  }
  if (kind === "aid-target") candidates = candidates.filter(seat => seat.id !== snapshot.mayorId);
  if (kind === "lynch-spare") {
    const remaining = Array.isArray(step.data?.remaining) ? step.data.remaining.map(String) : undefined;
    if (remaining) candidates = candidates.filter(seat => remaining.includes(seat.id));
  }
  if (kind === "mayor-election" && snapshot.mayorCandidates.length) {
    candidates = candidates.filter(seat => snapshot.mayorCandidates.includes(seat.id));
  }
  if (["executioner-tie", "court-advocate", "court-vote", "court-tie"].includes(kind)) {
    const tied = Array.isArray(step.data?.candidates) ? step.data.candidates.map(String) : [];
    candidates = candidates.filter(seat => tied.includes(seat.id));
  }
  // A player who is away can only become mayor when nobody else is left.
  if (["new-mayor", "fool-win"].includes(kind) && !candidates.length) {
    return snapshot.seats.filter(seat => seat.alive && (kind === "new-mayor" || seat.id !== chooserId));
  }
  return candidates;
}

type ActionDraft = {
  symbols: WerewolvesRoleId[];
  /** Several players at once, e.g. everyone who interrupted under Good Manners. */
  selectedIds: string[];
  targetId: string;
  secondTargetId: string;
  name: string;
  candidate: string;
  boolean: string;
  card: string;
  usePotion: boolean;
  usePoison: boolean;
  pass: boolean;
};

function draftFromAction(action?: Record<string, unknown> | null, kind?: string): ActionDraft {
  const targetIds = Array.isArray(action?.targetIds) ? action.targetIds : [];
  return {
    symbols: symbolsOf(action?.symbols),
    selectedIds: targetIds.filter((id): id is string => typeof id === "string"),
    targetId: typeof action?.targetId === "string" ? action.targetId
      : typeof action?.saveTarget === "string" ? action.saveTarget
        : typeof targetIds[0] === "string" ? targetIds[0] : "",
    secondTargetId: typeof action?.poisonTarget === "string" ? action.poisonTarget
      : typeof targetIds[1] === "string" ? targetIds[1] : "",
    name: typeof action?.name === "string" ? action.name : "",
    candidate: typeof action?.candidate === "boolean" ? (action.candidate ? "yes" : "no") : "",
    boolean: action?.kill === true ? "kill"
      : typeof action?.skip === "boolean" ? (action.skip ? "yes" : "no")
      : typeof action?.reveal === "boolean" ? (action.reveal ? "yes" : "no") : "",
    card: typeof action?.card === "string" ? action.card : action?.pass === true ? "pass" : "",
    usePotion: action?.usePotion === true,
    usePoison: action?.usePoison === true,
    pass: action?.pass === true || (kind === "big-bad-wolf" && action?.kill !== true)
  };
}

function actionFromDraft(kind: string, draft: ActionDraft): Record<string, unknown> {
  const target = draft.targetId ? { targetId: draft.targetId } : {};
  switch (kind) {
    case "mayor-nominations":
      return draft.candidate ? { candidate: draft.candidate === "yes" } : {};
    case "mayor-election":
      return draft.targetId ? { targetId: draft.targetId } : { abstain: true };
    case "town-name":
      return { name: draft.name };
    case "lovers":
      return { targetIds: [draft.targetId, draft.secondTargetId].filter(Boolean) };
    case "alchemist-actions":
      return {
        usePotion: draft.usePotion,
        usePoison: draft.usePoison,
        ...(draft.usePotion && draft.targetId ? { saveTarget: draft.targetId } : {}),
        ...(draft.usePoison && (draft.usePotion ? draft.secondTargetId : draft.targetId)
          ? { poisonTarget: draft.usePotion ? draft.secondTargetId : draft.targetId }
          : {})
      };
    case "big-bad-wolf":
      return draft.boolean === "kill" ? { kill: true } : { pass: true };
    case "silence-target":
    case "hunter-shot":
    case "wolf-target":
      return draft.pass ? { pass: true } : target;
    case "skip-vote":
      return draft.boolean ? { skip: draft.boolean === "yes" } : {};
    case "moon-offer":
      return draft.card === "pass" ? { pass: true } : draft.card ? { card: draft.card } : {};
    case "mistrust-vote":
    case "defiler-mark":
      return { targetIds: draft.selectedIds };
    case "ghost-message":
      return { symbols: draft.symbols };
    case "judge-intervention":
      return draft.boolean ? { reveal: draft.boolean === "yes" } : {};
    case "good-manners-violation":
      return { targetIds: draft.selectedIds };
    default:
      return target;
  }
}

function ActionForm({ snapshot, step, actorId, title, initialAction, onChange, inline = false }: {
  snapshot: WerewolvesSnapshot;
  step: WerewolvesStep;
  actorId?: string;
  title?: string;
  initialAction?: Record<string, unknown> | null;
  onChange?: (value: Record<string, unknown>) => void;
  inline?: boolean;
}) {
  const [draft, setDraft] = useState(() => draftFromAction(initialAction, step.kind));
  const [touched, setTouched] = useState(false);
  const recordedName = typeof initialAction?.name === "string" ? initialAction.name : "";
  useEffect(() => {
    if (step.kind !== "town-name") return;
    setDraft(current => current.name === recordedName ? current : { ...current, name: recordedName });
    setTouched(false);
  }, [step.kind, recordedName]);
  const options = targetChoices(snapshot, step, actorId ?? step.actorId ?? step.voterId);
  const { targetId, secondTargetId, name, candidate, boolean, card, usePotion, usePoison, pass, selectedIds, symbols } = draft;
  const update = (patch: Partial<ActionDraft>) => {
    setDraft(current => ({ ...current, ...patch }));
    setTouched(true);
  };
  useEffect(() => {
    if (!touched || !onChange) return;
    const action = actionFromDraft(step.kind, draft);
    if (inline) {
      if (step.kind === "town-name" && !name.trim()) return;
      if (step.kind === "lovers") {
        const targets = action.targetIds as string[];
        if (targets.length !== 2 || new Set(targets).size !== targets.length) return;
      }
      if (step.kind === "alchemist-actions" && ((usePotion && !action.saveTarget) || (usePoison && !action.poisonTarget))) return;
      if (Object.keys(action).length === 0) return;
    }
    onChange(action);
  }, [draft, touched]);
  const submit = (event: FormEvent) => {
    event.preventDefault();
  };
  const targetStep = [
    "mayor-election", "new-mayor", "fool-win", "wolfchild-target", "old-knight-target", "guard-check", "seer-check",
    "sniffer-check", "little-girl-check", "silence-target", "ghost-choice", "spirit-choice", "aid-target", "hunter-shot",
    "executioner-lynch", "executioner-vote", "executioner-tie", "lynch-spare", "lynch-result", "big-bad-wolf-kill",
    "court-advocate", "court-vote", "court-tie"
  ].includes(step.kind);
  const selectTarget = (value: string, setValue: (value: string) => void, label: string, choices = options) => inline ? (
    <div role="group" aria-label={label} className="werewolves-inline-options">
      {["lovers", "mistrust-vote", "alchemist-actions"].includes(step.kind) && <span>{label}</span>}
      {step.kind === "mayor-election" && <button type="button" aria-pressed={!value} onClick={() => setValue("")}>Abstain</button>}
      {choices.map(player => <button key={player.id} type="button" aria-pressed={!pass && value === player.id}
        className={snapshot.spiritTurn?.stepId === step.id && snapshot.spiritTurn.targetId === player.id ? "werewolves-ghost-glow" : undefined}
        onClick={() => { if (pass) update({ pass: false }); setValue(player.id); }}>
        {snapshot.isGM && <RoleIcon snapshot={snapshot} role={player.role} size={24} />}
        {player.username}
      </button>)}
    </div>
  ) : (
    <label>{label}<select value={value} onChange={event => setValue(event.target.value)}>
      <option value="">Choose a player</option>
      {choices.map(player => <option key={player.id} value={player.id}>{player.username}</option>)}
    </select></label>
  );
  const moonOffers = Array.isArray(step.data?.offers) ? step.data.offers.map(String) : snapshot.moonOffers;
  const passControl = (label: string) => inline
    ? <button type="button" aria-pressed={pass} onClick={() => update({ pass: true })}>{label}</button>
    : <label className="werewolves-check"><input type="checkbox" checked={pass} onChange={event => update({ pass: event.target.checked })} /> {label}</label>;

  return <form className={`werewolves-action-form${inline ? " werewolves-action-inline" : ""}`} onSubmit={submit}>
    {title && <h4>{title}</h4>}
    {step.kind === "mayor-nominations" && <div role="group" aria-label="Run for mayor?">
      {!inline && <span>Run for mayor?</span>}
      <div className="row">
        <button type="button" aria-pressed={candidate === "yes"} onClick={() => update({ candidate: "yes" })}>Yes</button>
        <button type="button" aria-pressed={candidate === "no"} onClick={() => update({ candidate: "no" })}>No</button>
      </div>
    </div>}
    {step.kind === "town-name" && <label>Town name<input value={name} onChange={event => update({ name: event.target.value })} maxLength={60} /></label>}
    {step.kind === "lovers" && <>
      {selectTarget(targetId, value => update({ targetId: value }), "First lover")}
      {selectTarget(secondTargetId, value => update({ secondTargetId: value }), "Second lover", options.filter(player => player.id !== targetId))}
    </>}
    {step.kind === "alchemist-actions" && <>
      <div className="row werewolves-potion-controls">
      {snapshot.resources?.potion && (inline
        ? <button type="button" aria-pressed={usePotion} onClick={() => update({ usePotion: !usePotion })}>Use potion</button>
        : <label className="werewolves-check"><input type="checkbox" checked={usePotion} onChange={event => update({ usePotion: event.target.checked })} /> Use potion</label>)}
      {snapshot.resources?.poison && (inline
        ? <button type="button" aria-pressed={usePoison} onClick={() => update({ usePoison: !usePoison })}>Use poison</button>
        : <label className="werewolves-check"><input type="checkbox" checked={usePoison} onChange={event => update({ usePoison: event.target.checked })} /> Use poison</label>)}
      {inline && <button type="button" aria-pressed={!!initialAction && !usePotion && !usePoison} onClick={() => update({ usePotion: false, usePoison: false })}>Use neither</button>}
      </div>
      {usePotion && <div className="werewolves-potion-targets">
        {selectTarget(targetId, value => update({ targetId: value }), "Save", snapshot.seats.filter(player => player.alive && !player.absent && (player.id === snapshot.nightResolution?.wolfTarget || player.id === snapshot.nightResolution?.oldKnightSaveTarget)))}
      </div>}
      {usePoison && <div className="werewolves-potion-targets">
        {selectTarget(inline && !usePotion ? targetId : secondTargetId, value => update(inline && !usePotion ? { targetId: value } : { secondTargetId: value }), "Poison", usePotion ? options.filter(player => player.id !== targetId) : options)}
      </div>}
    </>}
    {targetStep && step.kind !== "lovers" && step.kind !== "alchemist-actions" && step.kind !== "good-manners-violation" && !["big-bad-wolf", "silence-target", "hunter-shot"].includes(step.kind)
      && selectTarget(targetId, value => update({ targetId: value }), step.kind === "lynch-spare" ? "Player to spare" : step.kind === "executioner-vote" ? "Executioner vote" : step.kind === "court-advocate" ? "Advocate" : step.kind === "court-vote" || step.kind === "court-tie" ? "Suspect to lynch" : step.kind === "big-bad-wolf-kill" ? "Kill" : "Choose a player")}
    {step.kind === "good-manners-violation" && <div role="group" aria-label="Players who interrupted" className="werewolves-inline-options">
      {snapshot.seats.filter(seat => seat.alive).map(seat => <button key={seat.id} type="button" aria-pressed={selectedIds.includes(seat.id)}
        onClick={() => update({ selectedIds: selectedIds.includes(seat.id) ? selectedIds.filter(id => id !== seat.id) : [...selectedIds, seat.id] })}>{seat.username}</button>)}
    </div>}
    {step.kind === "big-bad-wolf" && <div role="group" aria-label="Big Bad Wolf" className="row">
      <button type="button" aria-pressed={boolean !== "kill"} onClick={() => update({ pass: true, boolean: "" })}>Pass</button>
      <button type="button" className="danger" aria-pressed={boolean === "kill"} onClick={() => update({ pass: false, boolean: "kill" })}>KILL</button>
    </div>}
    {step.kind === "silence-target" && passControl("Do not silence anyone")}
    {step.kind === "hunter-shot" && passControl("Do not shoot")}
    {step.kind === "wolf-target" && <>
      {(inline || !pass) && selectTarget(targetId, value => update({ targetId: value }), "Werewolf target")}
      {passControl("Skip the attack")}
      {snapshot.wolfWarning && <p className="error">Wise Wolf warning: thumbs-down on this target. You may still keep it.</p>}
    </>}
    {["silence-target", "hunter-shot"].includes(step.kind) && (inline || !pass)
      && selectTarget(targetId, value => update({ targetId: value }), step.kind === "silence-target" ? "Silence" : "Shoot")}
    {step.kind === "executioner-tie" && !inline && selectTarget(targetId, value => update({ targetId: value }), "Break the tie")}
    {(step.kind === "skip-vote" || step.kind === "judge-intervention") && (inline
      ? <div role="group" aria-label={step.kind === "skip-vote" ? "Skip the lynch?" : "Reveal as the Judge?"} className="row">
        <button type="button" aria-pressed={boolean === "yes"} onClick={() => update({ boolean: "yes" })}>Yes</button>
        <button type="button" aria-pressed={boolean === "no"} onClick={() => update({ boolean: "no" })}>No</button>
      </div>
      : <label>{step.kind === "skip-vote" ? "Skip the lynch?" : "Reveal as the Judge?"}
      <select value={boolean} onChange={event => update({ boolean: event.target.value })}><option value="">Choose</option><option value="yes">Yes</option><option value="no">No</option></select>
    </label>)}
    {step.kind === "moon-offer" && (moonOffers.length
      ? <div role="group" aria-label="Moon card" className="werewolves-moon-cards">
        {moonOffers.map(id => {
          const info = snapshot.moonCatalog.find(item => item.id === id);
          return <button key={id} type="button" className="werewolves-rule-role werewolves-moon-card" aria-pressed={card === id} onClick={() => update({ card: id })}>
            <MoonCardContents card={info ?? { id, name: id, rule: "" }} />
          </button>;
        })}
      </div>
      : <p className="muted small">There are no Moon cards left to choose. The GM can continue.</p>)}
    {step.kind === "ghost-message" && <GhostMessagePicker snapshot={snapshot} symbols={symbols} onChange={symbols => update({ symbols })} />}
    {["mistrust-vote", "defiler-mark"].includes(step.kind) && <div role="group" aria-label={step.kind === "defiler-mark" ? "Two players to make smelly" : "Closest friends, at most two"} className="werewolves-inline-options">
      {options.map(player => {
        const chosen = selectedIds.includes(player.id);
        return <button key={player.id} type="button" aria-pressed={chosen} disabled={!chosen && selectedIds.length >= 2}
          onClick={() => update({ selectedIds: chosen ? selectedIds.filter(id => id !== player.id) : [...selectedIds, player.id] })}>{player.username}</button>;
      })}
    </div>}
    {step.kind === "alchemist-actions" && !usePotion && !usePoison && <p className="muted small">{onChange ? "Leave both unused or select an item; the GM confirms your choice." : "Leave both unused or select an item."}</p>}
  </form>;
}

function Circle({ snapshot, userId, showLovers, showImitation, showThroatCut, showSecret }: { snapshot: WerewolvesSnapshot; userId: string; showLovers: boolean; showImitation: boolean; showThroatCut: boolean; showSecret: boolean }) {
  const seats = snapshot.seats;
  const sparedIds = new Set(snapshot.sparedPlayerIds);
  const currentVoterId = snapshot.publicStep?.voterId;
  const lynchTargetId = snapshot.publicStep?.lynchTargetId;
  const imitationTargetId = showImitation ? snapshot.wolfchildTarget : null;
  if (!seats.length) return <p className="muted">No village seats.</p>;
  const rightCount = Math.ceil(seats.length / 2);
  return <div className="werewolves-circle-wrap" role="region" aria-label="Village seating"><div className="werewolves-circle" style={{ "--werewolves-seat-rows": rightCount } as CSSProperties}>
    <div className="werewolves-circle-table"><strong>{snapshot.townName || "The village"}</strong><span>Day {snapshot.day || 0}</span></div>
    {seats.map((player, index) => {
      const angle = (2 * Math.PI * index / seats.length) - Math.PI / 2;
      const x = 50 + Math.cos(angle) * 42;
      const y = 50 + Math.sin(angle) * 42;
      const onRight = index < rightCount;
      const sideCount = onRight ? rightCount : seats.length - rightCount;
      const sideIndex = onRight ? index : index - rightCount;
      const vertical = sideCount === 1 ? 0 : (onRight ? -0.8 : 0.8) * (1 - 2 * sideIndex / (sideCount - 1));
      const mobileX = 50 + (onRight ? 1 : -1) * 32 * Math.sqrt(1 - vertical * vertical);
      const mobileY = 50 + vertical * 35;
      const isViewer = player.id === userId;
      const isSpared = sparedIds.has(player.id);
      const isCurrentVoter = player.id === currentVoterId;
      const isLynchTarget = player.id === lynchTargetId;
      const showRole = snapshot.isGM || player.publiclyRevealed || player.packRevealed || (snapshot.phase === "results" && player.role);
      const faction = player.faction ?? (player.role === "wolfchild" ? "villager" : snapshot.roleCatalog.find(role => role.id === player.role)?.faction);
      return <div key={player.id} className={`werewolves-circle-seat ${player.alive ? "" : "dead"} ${player.mayor ? "mayor" : ""} ${isViewer ? "self" : ""} ${isSpared ? "spared" : ""} ${isCurrentVoter ? "current-voter" : ""} ${isLynchTarget ? "lynch-target" : ""} ${player.id === imitationTargetId ? "imitated" : ""} ${showLovers && snapshot.lovers?.includes(player.id) ? "lover" : ""} ${showThroatCut && player.throatCut ? "throat-cut" : ""}`} style={{ left: `${x}%`, top: `${y}%`, "--seat-mobile-x": `${mobileX}%`, "--seat-mobile-y": `${mobileY}%` } as CSSProperties}>
        <span className="werewolves-circle-seat-number" aria-label={`Seat ${index + 1}`}>{index + 1}</span>
        <Person id={player.id} name={player.username} size={23} />
        {player.mayor && <span className="pill">Mayor</span>}
        {player.smelly && <span className="pill werewolves-smelly-mark">
          <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><path fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" d="M5 21q-4-4.5 0-9t0-9M12 21q-4-4.5 0-9t0-9M19 21q-4-4.5 0-9t0-9" /></svg>
          Smelly
        </span>}
        {showThroatCut && player.throatCut && <span className="pill">Throat cut · Cannot speak</span>}
        {isCurrentVoter && <span className="werewolves-voting-mark">Voting now</span>}
        {snapshot.court?.suspects.includes(player.id) && <span className="pill werewolves-suspect-mark">Suspect</span>}
        {snapshot.court?.suspects.filter(id => snapshot.court?.advocates[id] === player.id).map(id =>
          <span key={id} className="pill">Advocate of {seats.find(seat => seat.id === id)?.username}</span>)}
        {isSpared && <span className="werewolves-spared-mark">Spared</span>}
        {isLynchTarget && <span className="werewolves-lynch-target-mark">About to be lynched</span>}
        {player.inactive && <span className="pill">Won · Out of play</span>}
        {!player.alive && !player.inactive && <span className="werewolves-dead-mark" title="Dead">†</span>}
        {showRole && player.role && <span className={`werewolves-seat-role ${faction ?? ""}`}><RoleIcon snapshot={snapshot} role={player.role} size={25} />{roleName(snapshot, player.role)}</span>}
        {!showRole && isViewer && showSecret && player.role && <span className={`werewolves-seat-role werewolves-own-role-mobile ${faction ?? ""}`}><RoleIcon snapshot={snapshot} role={player.role} size={25} />{roleName(snapshot, player.role)}</span>}
      </div>;
    })}
  </div></div>;
}

const PRIVATE_RESULT_STEPS = new Set(["seer-result", "sniffer-result", "guard-result", "little-girl-result", "feeling-watched", "throatcutter-result"]);
const resultObserver = (step: WerewolvesStep) => ({
  "seer-result": "Seer", "sniffer-result": "Sniffer", "guard-result": "Guard", "little-girl-result": "Little Girl",
  "feeling-watched": "imitated player", "throatcutter-result": "throatcut target"
}[step.kind] ?? "Player");

/** The Little Girl's result: where the checked player went tonight, and who came to them. */
function littleGirlResult(snapshot: WerewolvesSnapshot, step: Pick<WerewolvesStep, "data">): string {
  const name = (id: unknown) => snapshot.seats.find(player => player.id === id)?.username ?? "The checked player";
  // "Lisa", "Lisa and Hank", "Lisa, Thomas and Hank", or "nobody".
  const names = (value: unknown) => {
    const list = Array.isArray(value) ? value.map(name) : [];
    if (!list.length) return "nobody";
    return list.length === 1 ? list[0] : `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`;
  };
  const target = name(step.data?.targetId);
  return `${target} visited ${names(step.data?.wentToIds)}. ${target} was visited by ${names(step.data?.visitedByIds)}.`;
}

/** A private result or earlier choice as a sentence, or null when it adds nothing to the other results. */
function privateResultText(snapshot: WerewolvesSnapshot, userId: string, key: string, value: unknown): string | null {
  if (!isRecord(value)) return null;
  const name = (id: unknown) => snapshot.seats.find(player => player.id === id)?.username ?? "a player";
  const target = name(value.targetId);
  const pair = Array.isArray(value.targetIds) ? value.targetIds.map(name).join(" and ") : "nobody";
  switch (key) {
    case "seer-check":
    case "sniffer-check":
      return value.result === "role" ? `${target} is the ${roleName(snapshot, value.role as WerewolvesRoleId)}.` : `Thumbs-down for ${target}: you do not learn their role.`;
    case "guard-check":
      return value.result === "thumbs-up"
        ? `Thumbs-up: ${target} or one of their neighbours is a Werewolf.`
        : `Thumbs-down: the dog did not detect a Werewolf at ${target} or their neighbours.`;
    case "little-girl-check":
      return littleGirlResult(snapshot, { data: value });
    case "throatcutter-result":
      return value.targetId === userId ? "Your throat was cut." : `You cut the throat of ${target}.`;
    case "wolf-warning":
      return `The Wise Wolf gave a thumbs-down on ${target}.`;
    case "action:wolf-target":
      return `The Werewolves attacked ${target}.`;
    case "action:old-knight-target":
      return `You protected ${target}.`;
    case "action:wolfchild-target":
      return `You imitate ${target}.`;
    case "action:lovers":
      return `You made ${pair} fall in love.`;
    case "action:defiler-mark":
      return `You made yourself, ${pair} smelly.`;
    case "action:alchemist-actions": {
      const used = [value.usePotion === true && `used the potion on ${name(value.saveTarget)}`, value.usePoison === true && `poisoned ${name(value.poisonTarget)}`].filter(Boolean);
      return used.length ? `You ${used.join(" and ")}.` : null;
    }
    case "action:big-bad-wolf-kill":
      return `You killed ${target}.`;
    case "action:hunter-shot":
      return value.pass === true ? "You chose not to shoot." : `You shot ${target}.`;
    default:
      return null;
  }
}

function RoleCheckResult({ snapshot, step }: { snapshot: WerewolvesSnapshot; step: WerewolvesStep }) {
  if (step.kind === "throatcutter-result") return <div className="werewolves-sniffer-result">
    <h3>Throatcut result</h3>
    <p>{snapshot.isGM
      ? `${snapshot.seats.find(player => player.id === step.data?.targetId)?.username ?? "The target"} has privately been told that their throat was cut. Wait for their acknowledgement.`
      : "You have been privately told that your throat was cut. It is not public information."}</p>
  </div>;
  if (step.kind === "feeling-watched") return <div className="werewolves-sniffer-result">
    <h3>Feeling watched</h3>
    <p>{snapshot.isGM
      ? `${snapshot.seats.find(player => player.id === step.data?.targetId)?.username ?? "The chosen player"} is being imitated by a Wolfchild. Wait for their acknowledgement.`
      : "A Wolfchild has chosen to imitate you. Confirm when you have seen this message."}</p>
  </div>;
  const revealedRole = snapshot.roleCatalog.find(role => role.id === step.data?.role);
  const target = snapshot.seats.find(player => player.id === step.data?.targetId);
  return <div className="werewolves-sniffer-result">
    <h3>{resultObserver(step)} result</h3>
    <p>{step.kind !== "little-girl-result" && `${target?.username ?? "The checked player"}: `}{step.kind === "little-girl-result"
      ? <strong>{littleGirlResult(snapshot, step)}</strong>
      : step.kind === "guard-result"
      ? <strong>{step.data?.result === "thumbs-up" ? "Thumbs-up — the dog detected a Werewolf." : "Thumbs-down — the dog did not detect a Werewolf."}</strong>
      : revealedRole
      ? <span className={`werewolves-revealed-role ${revealedRole.faction}`}><RoleIcon snapshot={snapshot} role={revealedRole.id} size={44} /> <strong>{revealedRole.name}</strong></span>
      : <strong>{step.kind === "seer-result" ? "Thumbs-down — this player's role is hidden from the Seer." : "Thumbs-down — a Werewolf on the first night. Check another player after this step."}</strong>}</p>
  </div>;
}

/** The GM's view of a death to announce: the player and their role, shown large like a Seer result. */
function DeathReveal({ snapshot, step }: { snapshot: WerewolvesSnapshot; step: WerewolvesStep }) {
  const player = snapshot.seats.find(seat => seat.id === step.targetId);
  const role = snapshot.roleCatalog.find(item => item.id === player?.role);
  const reason = typeof step.data?.reason === "string" ? step.data.reason : null;
  return <div className="werewolves-sniffer-result werewolves-death-reveal">
    <h3>Death to reveal</h3>
    <p>
      <strong className="werewolves-death-reveal-name">{player?.username ?? "Unknown player"}</strong>
      {role && <span className={`werewolves-revealed-role ${player?.faction ?? role.faction}`}>
        <RoleIcon snapshot={snapshot} role={role.id} size={44} /> <strong>{role.name}</strong>
      </span>}
    </p>
    {reason && <p className="muted small">{reason === "heartbreak" ? "Died of heartbreak" : `Killed by: ${reason}`}</p>}
    {snapshot.buried && <p className="error small">Roles are not shown on death: announce who died, but keep the role secret.</p>}
  </div>;
}

function ResultConfirmation({ value, onChange }: { value?: Record<string, unknown> | null; onChange: (value: Record<string, unknown>) => void }) {
  return <div className="werewolves-action-inline" role="group" aria-label="Seen the private result?">
    <button type="button" aria-pressed={value?.acknowledged === true} onClick={() => onChange({ acknowledged: true })}>Seen it</button>
    <button type="button" aria-pressed={value?.acknowledged === false} onClick={() => onChange({ acknowledged: false })}>Not yet</button>
  </div>;
}

/** The Guardian Spirit (or the GM for them) taps a player to give them a ghostly glow for the choosing role. */
function SpiritTipPicker({ snapshot, send }: Pick<GameLobbyProps<WerewolvesSnapshot>, "snapshot" | "send">) {
  const turn = snapshot.spiritTurn;
  if (!turn) return null;
  return <div className="werewolves-inline-options werewolves-spirit-options" role="group" aria-label="Guardian Spirit's tip">
    {snapshot.seats.filter(player => turn.optionIds.includes(player.id)).map(player => {
      const glowing = turn.targetId === player.id;
      return <button key={player.id} type="button" aria-pressed={glowing} className={glowing ? "werewolves-ghost-glow" : undefined}
        onClick={() => send({ type: "spirit_tip", targetId: glowing ? null : player.id })}>{player.username}</button>;
    })}
  </div>;
}

/** Shown to the Guardian Spirit from the moment the mayor picks them until morning. */
function SpiritCard({ snapshot, userId, send }: Pick<GameLobbyProps<WerewolvesSnapshot>, "snapshot" | "userId" | "send">) {
  if (snapshot.guardianSpirit?.id !== userId || snapshot.isGM) return null;
  const turn = snapshot.spiritTurn;
  return <section className="card werewolves-player-action">
    <p><strong>You are the Guardian Spirit.</strong> {turn
      ? `The ${roleName(snapshot, turn.role)} is choosing a player. Tap a player to give them a ghostly glow, as a tip to choose them.`
      : "Tonight you can give a tip each time the Seer, Little Girl, Old Knight or Guard chooses a player. Keep an eye on this screen."}</p>
    <SpiritTipPicker snapshot={snapshot} send={send} />
  </section>;
}

function PlayerActions({ snapshot, userId, send }: Pick<GameLobbyProps<WerewolvesSnapshot>, "snapshot" | "userId" | "send">) {
  const step = snapshot.currentStep ?? (snapshot.privatePrompt ? {
    id: snapshot.privatePrompt.id,
    phase: snapshot.publicStep?.phase ?? "night",
    day: snapshot.day,
    kind: snapshot.privatePrompt.kind,
    prompt: snapshot.privatePrompt.prompt,
    actorMode: "role",
    actorId: userId,
    role: snapshot.privatePrompt.role ?? undefined,
    data: snapshot.privatePrompt.data
  } : null);
  const interrupted = snapshot.phase === "playing" && !!snapshot.interruptedIds?.includes(userId);
  if (!snapshot.canAct || !step) return interrupted
    ? <section className="card werewolves-player-action"><p className="muted">You interrupted today (Good Manners): you cannot vote, and the mayor makes your lynch choice.</p></section>
    : null;
  const value = isRecord(snapshot.action) ? snapshot.action : null;
  const proxyFor = step.kind === "lynch-spare" && typeof step.data?.voterId === "string" && step.data.voterId !== userId
    ? snapshot.seats.find(seat => seat.id === step.data?.voterId) : undefined;
  if (PRIVATE_RESULT_STEPS.has(step.kind)) return <section className="card werewolves-player-action">
    <RoleCheckResult snapshot={snapshot} step={step} />
    <ResultConfirmation value={value} onChange={value => send({ type: "select_action", value })} />
    <p className="muted small">The GM can continue after the result is marked as seen.</p>
  </section>;
  if (step.kind === "lovers-meet") {
    const partner = snapshot.seats.find(seat => seat.id === snapshot.lovers?.find(id => id !== userId));
    return <section className="card werewolves-player-action">
      <p>You are in love with <strong>{partner?.username ?? "your partner"}</strong>. Confirm once you have seen who your partner is.</p>
      <ResultConfirmation value={value} onChange={value => send({ type: "select_action", value })} />
      <p className="muted small">The GM can continue after both lovers have marked this as seen.</p>
    </section>;
  }
  return <section className="card werewolves-player-action">
    <p className={step.kind === "moon-offer" ? "werewolves-moon-prompt" : undefined}>{step.kind === "moon-offer" && snapshot.moonOffers.length
      ? "As mayor you must pick one of these moon cards:"
      : snapshot.privatePrompt?.prompt}</p>
    {snapshot.spiritTurn?.stepId === step.id && <p className="werewolves-spirit-note">{snapshot.spiritTurn.targetId
      ? <>The Guardian Spirit makes <strong>{snapshot.seats.find(seat => seat.id === snapshot.spiritTurn?.targetId)?.username}</strong> glow: a tip to choose them.</>
      : "The Guardian Spirit is with you and may make a player glow as a tip."}</p>}
    {proxyFor && <p className="werewolves-proxy-note"><strong>{proxyFor.username}</strong> interrupted (Good Manners), so you make this choice for them.</p>}
    <ActionForm key={`${step.id}-${userId}-${step.kind === "town-name" ? "" : JSON.stringify(value)}`} snapshot={snapshot} step={step} actorId={userId} inline initialAction={value} onChange={action => send({ type: "select_action", value: action })} />
  </section>;
}

function gmInitialAction(snapshot: WerewolvesSnapshot, step: WerewolvesStep): Record<string, unknown> | null {
  if (step.kind === "lynch-result" && step.targetId) return { targetId: step.targetId };
  if (step.override) return step.override;
  const actorId = step.actorId ?? step.voterId ?? snapshot.mayorId ?? undefined;
  if (actorId && step.submissions?.[actorId]) return step.submissions[actorId] ?? null;
  return null;
}

const GM_CHOICE_STEPS = new Set([
  "mayor-election", "new-mayor", "fool-win", "town-name", "lovers", "wolfchild-target", "old-knight-target",
  "guard-check", "seer-check", "sniffer-check", "little-girl-check", "wolf-target", "silence-target", "defiler-mark",
  "alchemist-actions", "big-bad-wolf", "big-bad-wolf-kill", "moon-offer", "ghost-choice", "ghost-message", "spirit-choice", "executioner-lynch",
  "executioner-tie", "aid-target", "hunter-shot", "judge-intervention", "lynch-spare",
  "lynch-result", "mayor-nominations", "skip-vote", "mistrust-vote", "executioner-vote", "good-manners-violation",
  "court-advocate", "court-vote", "court-tie"
]);

/**
 * Why the GM cannot confirm the Werewolves' attack yet, or null when they can. The server only
 * accepts the attack once every participating Werewolf has chosen the same target (or skip).
 */
function wolfTargetBlocker(snapshot: WerewolvesSnapshot, step: WerewolvesStep): string | null {
  if (step.kind !== "wolf-target" || step.override) return null;
  const submissions = step.submissions ?? {};
  const wolves = snapshot.seats.filter(player => player.alive && !player.absent && player.faction === "werewolf");
  if (!wolves.length) return null;
  const chosen = wolves.filter(player => submissions[player.id]).length;
  if (chosen < wolves.length) {
    return `Cannot confirm yet: waiting for every Werewolf to choose (${chosen} of ${wolves.length} chosen)`;
  }
  const choices = wolves.map(player => submissions[player.id].pass === true ? null : submissions[player.id].targetId);
  if (choices.some(choice => choice !== choices[0])) {
    return "Cannot confirm: the Werewolves must all choose the same target (or all skip)";
  }
  return null;
}

function confirmationSummary(snapshot: WerewolvesSnapshot, step: WerewolvesStep): string {
  const playerName = (id: unknown) => snapshot.seats.find(player => player.id === id)?.username ?? String(id);
  if (step.kind === "lynch-result") {
    const outcome = isRecord(snapshot.gmActions?.lynchOutcome) ? snapshot.gmActions?.lynchOutcome as Record<string, unknown> : null;
    if (outcome) {
      const targetName = String(outcome.targetName ?? playerName(step.targetId));
      if (outcome.isFool) return `${targetName} will reveal as the Fool, remain alive, and win individually`;
      if (outcome.judgeMayIntervene) return `${targetName} is lynched; the Judge may intervene before the death`;
      if (outcome.roleRevealed) return `${targetName} dies; role ${roleName(snapshot, outcome.role as WerewolvesRoleId)} is revealed`;
      return `${targetName} dies; role remains hidden`;
    }
    if (step.targetId) return `Lynch: ${playerName(step.targetId)}`;
  }
  const formatValue = (value: unknown): string => {
    if (typeof value === "boolean") return value ? "Yes" : "No";
    if (Array.isArray(value)) return value.map(playerName).join(" + ");
    return playerName(value);
  };
  if (step.kind === "good-manners-violation" && !step.override) return "Nobody interrupted";
  const describe = (action: Record<string, unknown>): string => {
    if (action.pass === true) return step.kind === "wolf-target" ? "Skip the attack" : "Pass";
    if (action.abstain === true) return "Abstains";
    if (action.kill === true) return "KILL: reveals as the Big Bad Wolf";
    if (step.kind === "ghost-message") return `Message: ${symbolsOf(action.symbols).map(role => roleName(snapshot, role)).join(" · ")}`;
    if (step.kind === "spirit-choice") return `${playerName(action.targetId)} will be the Guardian Spirit tonight`;
    if (step.kind === "ghost-choice") return `The ghost of ${playerName(action.targetId)} will send a message`;
    if (step.kind === "good-manners-violation") {
      const ids = Array.isArray(action.targetIds) ? action.targetIds : [];
      return ids.length ? `Interrupted: ${ids.map(playerName).join(", ")}` : "Nobody interrupted";
    }
    const labels: Record<string, string> = {
      targetId: "Target", targetIds: "Targets", candidate: "Run for mayor", skip: "Skip lynch",
      reveal: "Reveal Judge", acknowledged: "Seen it", name: "Town name",
      usePotion: "Use potion", usePoison: "Use poison", saveTarget: "Save", poisonTarget: "Poison", card: "Moon card"
    };
    return Object.entries(action).filter(([key]) => key !== "userId" && key !== "pass")
      .map(([key, value]) => `${labels[key] ?? key}: ${key === "card"
        ? snapshot.moonCatalog.find(card => card.id === value)?.name ?? String(value)
        : key === "name" ? String(value) : formatValue(value)}`).join("; ") || "No choice recorded";
  };
  const submissions = step.submissions ?? {};
  const participants = snapshot.seats.filter(player => player.alive && !player.absent
    && (step.kind !== "wolf-target" || player.faction === "werewolf"));
  if (step.kind === "wolf-target") {
    if (step.override) return describe(step.override);
    if (!participants.length) return "No participating Werewolves — no attack";
    const blocked = wolfTargetBlocker(snapshot, step);
    if (blocked) return blocked;
    const choice = submissions[participants[0].id];
    return choice.pass === true ? "Skip the attack" : `Werewolf target: ${playerName(choice.targetId)}`;
  }
  if (step.kind === "mayor-nominations") {
    const names = Object.entries(submissions).filter(([, value]) => value.candidate === true).map(([id]) => playerName(id));
    const waiting = participants.filter(player => !submissions[player.id]).length;
    return `Running for mayor: ${names.join(", ") || "Nobody"}${waiting ? ` — waiting for ${waiting} choice(s)` : ""}`;
  }
  if (step.kind === "mayor-election") {
    if (typeof step.override?.targetId === "string") return `Mayor (GM choice): ${playerName(step.override.targetId)}`;
    const counts = new Map<string, number>();
    participants.forEach(player => {
      const vote = submissions[player.id]?.targetId;
      if (typeof vote === "string") counts.set(vote, (counts.get(vote) ?? 0) + 1);
    });
    const top = Math.max(0, ...counts.values());
    if (top === 0) return "No votes yet — the GM must choose the mayor";
    const leaders = [...counts].filter(([, count]) => count === top).map(([id]) => playerName(id));
    const votes = `${top} vote${top === 1 ? "" : "s"}`;
    return leaders.length === 1
      ? `Predicted mayor: ${leaders[0]} (${votes})`
      : `Tied at ${votes}: ${leaders.join(", ")} — the GM must choose`;
  }
  if (step.kind === "mistrust-vote" && !step.override) {
    // Everyone whom nobody chose as a friend is lynched.
    const voters = participants.filter(player => !player.inactive);
    const waiting = voters.filter(player => !submissions[player.id]).length;
    const left = waiting ? ` — waiting for ${waiting} vote${waiting === 1 ? "" : "s"}` : "";
    if (waiting === voters.length) return `No votes yet${left}`;
    const befriended = new Set(voters.flatMap(player => {
      const friends = submissions[player.id]?.targetIds;
      return Array.isArray(friends) ? friends : [];
    }));
    const victims = voters.filter(player => !befriended.has(player.id)).map(player => player.username);
    return `Predicted lynching deaths: ${victims.join(", ") || "Nobody"}${left}`;
  }
  if (step.kind === "mistrust-resolve" && isRecord(snapshot.gmActions?.mistrustPending)) {
    const victims = snapshot.gmActions.mistrustPending.victims;
    return `Lynching deaths: ${Array.isArray(victims) && victims.length ? victims.map(playerName).join(", ") : "Nobody"}`;
  }
  if (step.kind === "defiler-mark") {
    const action = gmInitialAction(snapshot, step);
    const ids = Array.isArray(action?.targetIds) ? action.targetIds : [];
    const needed = Math.min(2, targetChoices(snapshot, step, step.actorId).length);
    if (ids.length < needed) return `The Defiler must point at ${needed} players (${ids.length} of ${needed} chosen)`;
    return `Smelly: ${[step.actorId, ...ids].map(playerName).join(", ")}`;
  }
  if (step.kind === "smelly-reveal") {
    return "Everyone will see who is smelly";
  }
  if (step.kind === "final-sentence") return `The mayor, ${playerName(step.targetId)}, dies`;
  if (step.kind === "court-vote" && !step.override) {
    const suspects = (snapshot.court?.suspects ?? []).map(id => ({ name: playerName(id), votes: Object.values(submissions).filter(vote => vote.targetId === id).length }));
    if (suspects.length !== 2) return "No suspects";
    const waiting = participants.filter(player => !snapshot.court?.suspects.includes(player.id) && !submissions[player.id]).length;
    const [first, second] = suspects;
    const verdict = first.votes === second.votes ? "tied, the mayor decides" : `${(first.votes > second.votes ? first : second).name} is lynched`;
    return `${first.name} ${first.votes}, ${second.name} ${second.votes}: ${waiting ? `waiting for ${waiting} vote${waiting === 1 ? "" : "s"}` : verdict}`;
  }
  if (step.kind === "skip-vote") {
    const waiting = participants.filter(player => !submissions[player.id]).length;
    if (waiting) return `Skip lynch vote — waiting for ${waiting} choice(s)`;
    return participants.length && participants.every(player => submissions[player.id]?.skip === true)
      ? "Unanimous yes — skip the lynch" : "Not unanimous — proceed to lynch";
  }
  if (PRIVATE_RESULT_STEPS.has(step.kind)) {
    const role = snapshot.roleCatalog.find(role => role.id === step.data?.role);
    const observer = resultObserver(step);
    const result = step.kind === "throatcutter-result" ? "Their throat was cut"
      : step.kind === "feeling-watched" ? "A Wolfchild is imitating this player"
      : step.kind === "little-girl-result"
      ? littleGirlResult(snapshot, step)
      : step.kind === "guard-result" ? String(step.data?.result) : role?.name ?? "Thumbs-down";
    return `${step.kind === "little-girl-result" ? "" : `${playerName(step.data?.targetId)}: `}${result} — ${
      gmInitialAction(snapshot, step)?.acknowledged === true ? `Seen by the ${observer}` : `Waiting for the ${observer}'s acknowledgement`}`;
  }
  if (step.kind === "lovers-meet") {
    const lovers = snapshot.lovers ?? [];
    return lovers.map(id => `${playerName(id)}: ${submissions[id]?.acknowledged === true ? "Seen it" : "Waiting"}`).join(" · ") || "No lovers to wake";
  }
  if (step.override) return describe(step.override);
  if (step.actorMode === "living") {
    const choices = participants.map(player => `${player.username}: ${submissions[player.id] ? describe(submissions[player.id]) : "Waiting"}`);
    return choices.join(" · ") || "No eligible players";
  }
  const actorId = step.actorId ?? step.voterId ?? (step.actorMode === "mayor" ? snapshot.mayorId : null);
  if (actorId && submissions[actorId]) return describe(submissions[actorId]);
  if (step.targetId) return `${step.kind === "death-reveal" ? "Reveal death" : "Target"}: ${playerName(step.targetId)}`;
  if (step.kind === "night-deaths") {
    return "Resolve the night deaths listed above";
  }
  if (step.kind === "bearman-growl" && isRecord(snapshot.gmActions?.bearman)) {
    return snapshot.gmActions.bearman.growl ? "The Bearman's bear growls" : "The Bearman's bear does not growl";
  }
  if ((step.kind === "day-check" || step.kind.startsWith("day-check-after")) && isRecord(snapshot.gmActions?.lastWinCheck)) {
    const check = snapshot.gmActions.lastWinCheck;
    return check.winner === null ? "The game continues" : check.winner === "draw" ? "The game is a draw" : `The ${String(check.winner)} win`;
  }
  if (GM_CHOICE_STEPS.has(step.kind)) return step.optional ? "Pass — no action selected" : "No choice recorded yet";
  return step.prompt;
}

function GMControls({ snapshot, userId, send }: Pick<GameLobbyProps<WerewolvesSnapshot>, "snapshot" | "userId" | "send">) {
  const step = snapshot.currentStep;
  const [notice, setNotice] = useState("");
  const [historyIndex, setHistoryIndex] = useState<number | null>(null);
  const [confirmRewind, setConfirmRewind] = useState(false);
  useEffect(() => { setConfirmRewind(false); }, [historyIndex]);
  useEffect(() => { setNotice(""); }, [step?.id]);
  if (!snapshot.isGM || !step || snapshot.phase !== "playing") return null;
  const history = snapshot.stepHistory ?? [];
  const viewedIndex = historyIndex === null ? history.length : Math.min(historyIndex, history.length);
  const previous = history[viewedIndex];
  const historyNavigation = <div className="row werewolves-gm-navigation" aria-label="GM step navigation">
    <button type="button" disabled={viewedIndex === 0} onClick={() => setHistoryIndex(viewedIndex - 1)}>Previous step</button>
    {previous && <>
      <button type="button" onClick={() => setHistoryIndex(viewedIndex + 1 < history.length ? viewedIndex + 1 : null)}>Next step</button>
      <button type="button" onClick={() => setHistoryIndex(null)}>Return to current step</button>
    </>}
  </div>;
  if (previous) {
    const formatValue = (value: unknown): string => {
      if (typeof value === "boolean") return value ? "Yes" : "No";
      if (typeof value === "string") return previous.names[value] ?? snapshot.moonCatalog.find(card => card.id === value)?.name
        ?? snapshot.roleCatalog.find(role => role.id === value)?.name ?? value;
      if (Array.isArray(value)) return value.map(formatValue).join(", ");
      return String(value);
    };
    const choice = (value: Record<string, unknown>) => Object.entries(value)
      .filter(([key]) => key !== "userId")
      .map(([key, value]) => `${key.replace(/([A-Z])/g, " $1")}: ${formatValue(value)}`).join(" · ");
    return <HostControlsTab>
      <div className="werewolves-gm-panel werewolves-history-panel">
        <p className="werewolves-history-status">Previous step — {previous.canRewind ? "go back to it to change what was chosen." : "you can only go back to steps of the current and previous day."}</p>
        <div className="werewolves-step-head">
          <span className="pill">{previous.step.phase} · Day {previous.step.day}</span>
          <span className="pill">{previous.step.kind}</span>
        </div>
        <p className="werewolves-step-prompt">{previous.step.prompt}</p>
        <div className="werewolves-history-choices">
          {Object.entries(previous.submissions).map(([id, value]) => <p className="werewolves-history-choice" key={id}><strong>{previous.names[id] ?? id}</strong><span>{choice(value)}</span></p>)}
          {previous.override && <p className="werewolves-history-choice"><strong>GM choice</strong><span>{choice(previous.override)}</span></p>}
          {!previous.override && Object.keys(previous.submissions).length === 0 && previous.chosen && <p className="werewolves-history-choice"><strong>Recorded choice</strong><span>{choice(previous.chosen)}</span></p>}
          {!previous.override && !previous.chosen && Object.keys(previous.submissions).length === 0 && <p className="werewolves-history-empty">No player choice was recorded for this step.</p>}
        </div>
        {previous.canRewind && <div className="werewolves-history-edit">
          {confirmRewind ? <>
            <p>Everything that happened after this step will be undone and has to be played again. Go back?</p>
            <div className="row">
              <button type="button" className="danger" onClick={() => {
                send({ type: "rewind", historyStepId: previous.step.id });
                setHistoryIndex(null);
              }}>Yes, go back</button>
              <button type="button" onClick={() => setConfirmRewind(false)}>Cancel</button>
            </div>
          </> : <button type="button" onClick={() => setConfirmRewind(true)}>Go back to this step</button>}
        </div>}
        {historyNavigation}
      </div>
    </HostControlsTab>;
  }

  const groupAction = step.actorMode === "living" || step.actorMode === "voter" || step.kind === "wolf-target";
  const submitGM = (value: Record<string, unknown>) => {
    send({ type: "gm_action", value });
  };
  const membersForStep = groupAction
    ? step.kind === "wolf-target"
      ? snapshot.seats.filter(seat => seat.alive && !seat.absent && seat.faction === "werewolf")
      : step.actorMode === "voter"
      ? snapshot.seats.filter(seat => seat.id === step.voterId && seat.alive)
      : snapshot.seats.filter(seat => seat.alive && !seat.absent && !(step.kind === "court-vote" && snapshot.court?.suspects.includes(seat.id)))
    : [];
  const showDirect = GM_CHOICE_STEPS.has(step.kind)
    && !(step.kind === "fool-win" && step.actorMode !== "role")
    && !(step.kind === "lynch-result" && step.targetId)
    && !groupAction;
  const initialGMAction = gmInitialAction(snapshot, step);
  const gmActionStep = { ...step, actorId: step.actorId ?? step.voterId
    ?? (step.actorMode === "mayor" ? snapshot.mayorId ?? undefined : undefined)
    ?? userId };
  const nightResolutionSummary = snapshot.gmActions?.nightResolutionSummary;

  return <HostControlsTab>
    <div className="werewolves-gm-panel">
      <div className="werewolves-step-head">
        <span className="pill">{step.phase} · Day {step.day}</span>
        <span className="pill">{step.kind}</span>
      </div>
      <p className="werewolves-step-prompt">{step.prompt}</p>
      {step.kind === "bearman-growl" && isRecord(snapshot.gmActions?.bearman) && <div>
        <p><strong>{snapshot.gmActions.bearman.growl ? "The bear growls." : "The bear does not growl."}</strong></p>
        {Array.isArray(snapshot.gmActions.bearman.reasons) && <ul>{snapshot.gmActions.bearman.reasons.map((reason, index) =>
          <li key={index}>{String(reason)}</li>
        )}</ul>}
      </div>}
      {step.kind === "night-deaths" && (snapshot.nightDeathPreview ? <>
        {snapshot.nightDeathPreview.deaths.length > 0 ? <>
          <p>For your information, here are the deaths we will reveal in the coming steps:</p>
          <ul className="werewolves-death-preview" aria-label="Night deaths">{snapshot.nightDeathPreview.deaths.map(death => {
            const player = snapshot.seats.find(player => player.id === death.id);
            return <li key={death.id}><RoleIcon snapshot={snapshot} role={player?.role} size={20} /> <strong>{player?.username ?? death.id}</strong> — killed by: {death.reason}</li>;
          })}</ul>
        </> : <p>No one died tonight, so there are no deaths to reveal.</p>}
        {snapshot.nightDeathPreview.notes.map((note, index) => <p className="muted small" key={index}>{note}</p>)}
      </> : <p className="muted small">Waiting for the night-death summary from the server.</p>)}
      {PRIVATE_RESULT_STEPS.has(step.kind) && <>
        <RoleCheckResult snapshot={snapshot} step={step} />
        <ResultConfirmation value={initialGMAction} onChange={submitGM} />
        <p className="muted">{initialGMAction?.acknowledged === true
          ? `The ${resultObserver(step)} has seen the result.`
          : `Waiting for the ${resultObserver(step)} to confirm seeing the result.`}</p>
      </>}
      {step.kind === "death-reveal" && step.targetId && <DeathReveal snapshot={snapshot} step={step} />}
      {step.kind === "lovers-meet" && <div className="werewolves-submissions">
        <strong>Lovers’ confirmations</strong>
        {snapshot.seats.filter(player => snapshot.lovers?.includes(player.id)).map(player => <div key={player.id} className="werewolves-gm-choice-row">
          <strong>{player.username}</strong>
          <ResultConfirmation value={step.submissions?.[player.id]} onChange={vote => submitGM({ forUserId: player.id, vote })} />
        </div>)}
      </div>}
      {step.kind === "mayor-speeches" && <div className="werewolves-mayor-candidates">
        <h3>Running for mayor</h3>
        {snapshot.mayorCandidates.length > 0
          ? <ul className="names">{snapshot.seats.filter(player => snapshot.mayorCandidates.includes(player.id)).map(player =>
            <li key={player.id}><Person id={player.id} name={player.username} size={24} /></li>
          )}</ul>
          : <p className="muted">No players are running for mayor.</p>}
      </div>}
      {snapshot.publicStep?.lynchTargetId && <p className="werewolves-lynch-announcement">
        {snapshot.seats.find(player => player.id === snapshot.publicStep?.lynchTargetId)?.username ?? "The selected player"} is about to be lynched.
      </p>}
      {step.kind === "lynch-result" && isRecord(snapshot.gmActions?.lynchOutcome) && <div className="werewolves-lynch-outcome">
        <h3>Lynch outcome</h3>
        {(() => {
          const outcome = snapshot.gmActions!.lynchOutcome as {
            targetName: string;
            role: WerewolvesRoleId | null;
            isFool: boolean;
            judgeMayIntervene: boolean;
            willDie: boolean;
            roleRevealed: boolean;
            following: string[];
          };
          return <>
            <p><strong>{outcome.targetName} is lynched.</strong></p>
            {outcome.isFool
              ? <>
                  <p>{outcome.targetName} will reveal themselves as the <strong>Fool</strong>, remain alive, and win individually.</p>
                  <p>{outcome.targetName} will be out of play; no death-triggered ability occurs.</p>
                </>
              : outcome.willDie
                ? <>
                    <p>{outcome.targetName} will die.</p>
                    <p>{outcome.roleRevealed
                      ? <>Their role, <strong>{roleName(snapshot, outcome.role)}</strong>, will be revealed.</>
                      : "Their role will remain hidden."}</p>
                    {outcome.judgeMayIntervene && <p>The Judge may reveal themselves, become mayor, and restart the lynch. Otherwise, the selected player dies.</p>}
                  </>
                : null}
            {outcome.following.length > 0 && <><strong>Following steps</strong><ul>{outcome.following.map(item => <li key={item}>{item}</li>)}</ul></>}
          </>;
        })()}
      </div>}
      {step.phase !== "day" && isRecord(nightResolutionSummary) && Array.isArray(nightResolutionSummary.events) && <div className="werewolves-submissions">
        <h3>Night events for the GM</h3>
        <p className="muted small">GM-only resolution notes. Keep hidden roles and actions private unless the rules call for revealing them.</p>
        <ol>{nightResolutionSummary.events.map((event, index) => <li key={index}>{String(event)}</li>)}</ol>
      </div>}
      {(step.kind === "day-check" || step.kind.startsWith("day-check-after")) && isRecord(snapshot.gmActions?.lastWinCheck) && <div className="werewolves-submissions werewolves-win-check">
        <h3 className="werewolves-win-check-title">{snapshot.gmActions.lastWinCheck.winner === null ? "The game continues" : "The game ends"}</h3>
        {snapshot.gmActions.lastWinCheck.winner !== null && <p><strong>{snapshot.gmActions.lastWinCheck.winner === "draw"
          ? "The game is a draw."
          : `The ${snapshot.gmActions.lastWinCheck.winner} win.`}</strong></p>}
        <p>{String(snapshot.gmActions.lastWinCheck.reason)}</p>
        <p className="muted small">
          Remaining for the check: {String(snapshot.gmActions.lastWinCheck.werewolves)} Werewolf-aligned,
          {" "}{String(snapshot.gmActions.lastWinCheck.villagers)} Villager-aligned,
          {" "}{String(snapshot.gmActions.lastWinCheck.living)} alive. The Fool is excluded from faction counts.
        </p>
      </div>}
      {step.kind === "wolf-target" && step.wiseWolfWarning && <p className="error">Wise Wolf warning: a current target choice gets a thumbs-down. The wolves may still keep it unanimously.</p>}
      {groupAction && <div className="werewolves-submissions">
        <strong>Players’ current choices</strong>
        {membersForStep.map(player => {
          const submission = step.submissions?.[player.id];
          return <div key={player.id} className="werewolves-gm-choice-row">
            <strong>{step.kind === "wolf-target" && <RoleIcon snapshot={snapshot} role={player.role} size={25} />}{player.username}</strong>
            <ActionForm
              key={`${step.id}-${player.id}-${JSON.stringify(submission ?? null)}`}
              snapshot={snapshot} step={step} actorId={player.id} inline
              initialAction={submission}
              onChange={value => submitGM({ forUserId: player.id, vote: value })}
            />
          </div>;
        })}
        {membersForStep.length === 0 && <p className="muted">No eligible players for this step.</p>}
      </div>}
      {showDirect && <div className="werewolves-gm-entry">
        <div className="werewolves-gm-choice-row">
          <strong>{snapshot.seats.find(player => player.id === gmActionStep.actorId)?.username ?? "GM choice"}</strong>
          <ActionForm key={`${step.id}-gm-${step.kind === "town-name" ? "" : JSON.stringify(initialGMAction)}`} snapshot={snapshot} step={gmActionStep} actorId={gmActionStep.actorId} inline initialAction={initialGMAction} onChange={submitGM} />
        </div>
      </div>}
      {snapshot.spiritTurn && <div className="werewolves-gm-entry">
        <p className="muted small">The Guardian Spirit can give the {roleName(snapshot, snapshot.spiritTurn.role)} a tip. You can also set it for them.</p>
        <div className="werewolves-gm-choice-row">
          <strong>{snapshot.guardianSpirit?.username ?? "Guardian Spirit"}</strong>
          <SpiritTipPicker snapshot={snapshot} send={send} />
        </div>
      </div>}
      {step.optional && <p className="muted small">Optional step: confirm to pass, or select a GM choice before confirming.</p>}
      {notice && <p className="muted small">{notice}</p>}
      <div className="werewolves-gm-footer">
        <button className="primary" disabled={(PRIVATE_RESULT_STEPS.has(step.kind) && initialGMAction?.acknowledged !== true)
          || wolfTargetBlocker(snapshot, step) !== null
          || (step.kind === "lovers-meet" && !(snapshot.lovers ?? []).every(id => !snapshot.seats.find(seat => seat.id === id)?.alive || step.submissions?.[id]?.acknowledged === true))} onClick={() => send({ type: "confirm_step" })}>Confirm step and continue</button>
        <span className="werewolves-confirm-summary" aria-live="polite"><strong>Confirming:</strong> {confirmationSummary(snapshot, step)}</span>
        {historyNavigation}
      </div>
    </div>
  </HostControlsTab>;
}

function ActiveGame({ snapshot, userId, isHost, isAdmin, isDisplay, send }: Pick<GameLobbyProps<WerewolvesSnapshot>, "snapshot" | "userId" | "isHost" | "isAdmin" | "isDisplay" | "send">) {
  const [showSecret, setShowSecret] = useState(false);
  const [upcomingOpen, setUpcomingOpen] = useState(false);
  const viewer = snapshot.viewer;
  const role = viewer?.role ? snapshot.roleCatalog.find(item => item.id === viewer.role) : undefined;
  const gm = snapshot.isGM;
  const privateDataVisible = gm || showSecret;
  const currentStep = snapshot.currentStep;
  const currentKind = currentStep?.kind;
  const privateResults = Object.entries(snapshot.privateResults ?? {})
    .map(([key, value]) => [key, privateResultText(snapshot, userId, key, value)] as const)
    .filter(([, text]) => text !== null);

  return <>
    <PlayerActions {...{ snapshot, userId, send }} />
    {!isDisplay && <SpiritCard {...{ snapshot, userId, send }} />}
    <div className="werewolves-game-header">
      <div><p className="eyebrow">{snapshot.publicStep?.phase ?? snapshot.phase} · Day {snapshot.day || 0}</p><h2>{snapshot.townName || "The village"}</h2></div>
      <div className="row">
        {!isDisplay && !gm && <button className="werewolves-secret-button" aria-pressed={showSecret} onClick={() => setShowSecret(value => !value)}>{showSecret ? "Hide secret role" : "Show secret role"}</button>}
        <RulesButton snapshot={snapshot} />
      </div>
    </div>
    {role && privateDataVisible && <div className={`werewolves-private-role ${role.faction}`}>
      <RoleIcon snapshot={snapshot} role={role.id} size={56} /><div><strong>{role.name}</strong><p>{role.rule}</p>{role.details && role.details.length > 0 && <ul className="werewolves-rule-details">{role.details.map((detail, index) => <li key={index}>{detail}</li>)}</ul>}{viewer?.role === "wolfchild" && <small>Your current faction: {viewer.faction}</small>}</div>
    </div>}
    {gm && <p className="werewolves-gm-banner"><strong>You are the Game Master.</strong> Private roles and game actions are shown only on your GM view.</p>}
    <div className="werewolves-public-step"><span className="pill">{snapshot.publicStep?.phase ?? "game"}</span><strong>{snapshot.publicStep?.prompt ?? "The game is in progress."}</strong></div>
    {snapshot.ghostMessage && <section className="card werewolves-ghost-message" aria-label="Message from a ghost">
      <p>A message from the ghost of <strong>{snapshot.ghostMessage.username ?? "a player"}</strong></p>
      <div className="werewolves-ghost-symbols">{snapshot.ghostMessage.symbols.map((role, index) => <SymbolTile key={index} snapshot={snapshot} role={role} size={44} />)}</div>
    </section>}
    <div className="werewolves-game-content">
    <div className="werewolves-village-layout">
      {gm && !isDisplay && <aside className="card werewolves-upcoming" aria-label="GM upcoming steps">
        <h2 className="werewolves-upcoming-heading">Upcoming steps</h2>
        <button type="button" className="werewolves-upcoming-toggle" aria-expanded={upcomingOpen} aria-controls="werewolves-upcoming-content" onClick={() => setUpcomingOpen(open => !open)}>
          Upcoming steps <span aria-hidden="true">{upcomingOpen ? "▲" : "▼"}</span>
        </button>
        <div id="werewolves-upcoming-content" className={upcomingOpen ? "werewolves-upcoming-content open" : "werewolves-upcoming-content"}>
        {snapshot.stepsRemaining?.some((item, index) => index > 0 && item.phase === snapshot.currentStep?.phase) && <details className="werewolves-step-list" open>
          <summary>Upcoming steps this phase</summary>
          <ol>{snapshot.stepsRemaining.slice(1).filter(item => item.phase === snapshot.currentStep?.phase).map(item => <li key={item.id}>{item.prompt}</li>)}</ol>
        </details>}
        {snapshot.upcomingSteps?.map((group, index) => <details className="werewolves-step-list" key={index} open>
          <summary>{group.current ? "Upcoming steps this" : "Next"} {group.phase}</summary><ol>{group.steps.map(item => <li key={`${index}-${item}`}>{item}</li>)}</ol>
        </details>)}
        </div>
      </aside>}
      <Circle snapshot={snapshot} userId={userId}
        showLovers={!isDisplay && (privateDataVisible || snapshot.privatePrompt?.kind === "lovers-meet" || snapshot.currentStep?.kind === "lovers-meet")}
        showImitation={!isDisplay && (privateDataVisible || snapshot.privatePrompt?.kind === "feeling-watched")}
        showThroatCut={privateDataVisible} showSecret={!isDisplay && showSecret} />
      <section className="card werewolves-events">
        <h2>Village events</h2>
        {snapshot.events.length ? <ol>{[...snapshot.events].reverse().map((event, index) => <li key={`${event}-${index}`}>{event}</li>)}</ol> : <p className="muted">No public events yet.</p>}
        {snapshot.deaths.length > 0 && <><h3>Deaths</h3><ul>{[...snapshot.deaths].sort((a, b) => a.order - b.order).map(death => <li key={`${death.userId}-${death.order}`}>{death.username}{death.role && !snapshot.buried ? ` — ${roleName(snapshot, death.role)}` : ""}{death.reason ? ` (${death.reason})` : ""}</li>)}</ul></>}
      </section>
    </div>
    {snapshot.publicActions.moonCardName && <p className="werewolves-status">Today's Moon card: <strong>{snapshot.publicActions.moonCardName}</strong></p>}
    {snapshot.guardianSpirit && <p className="werewolves-status">Guardian Spirit tonight: <strong>{snapshot.guardianSpirit.username ?? "a player"}</strong></p>}
    {!isDisplay && !gm && showSecret && snapshot.wolfchildTarget === userId && <p className="werewolves-status">A Wolfchild is imitating you.</p>}
    {!isDisplay && privateDataVisible && snapshot.privatePrompt?.kind !== "lovers-meet" && snapshot.lovers?.includes(userId) && <p className="werewolves-status">You are in love with {snapshot.seats.find(seat => seat.id === snapshot.lovers?.find(id => id !== userId))?.username ?? "your partner"}.</p>}
    {privateDataVisible && privateResults.length > 0 && <section className="card werewolves-private-results">
      <h3>Private results</h3>
      {privateResults.map(([key, text]) => <p key={key}>{text}</p>)}
    </section>}
    <GMControls {...{ snapshot, userId, send }} />
    </div>

    {snapshot.isGM && <section className="card werewolves-gm-seats">
      <h2>Private role list</h2>
      <ul className="werewolves-player-list">{snapshot.seats.map(player => <li key={player.id} className={`${player.alive ? "" : "dead"} ${player.silenced ? "silenced" : ""}`}>
        <Person id={player.id} name={player.username} size={24} />
        <span>{roleName(snapshot, player.role)}{player.faction ? ` · ${player.faction}` : ""}</span>
        <span>{player.inactive ? "Won · Out of play" : player.alive ? "Alive" : "Dead"}{player.silenced ? " · Silenced" : ""}{player.absent ? " · Away" : ""}</span>
      </li>)}</ul>
      {currentKind === "death-reveal" && currentStep && <p className="muted">Reveal: {snapshot.seats.find(seat => seat.id === currentStep.targetId)?.username ?? "selected player"}. Confirm the current step when ready.</p>}
    </section>}

    {snapshot.result && <section className="card werewolves-results">
      <h2>{snapshot.result.winner === "draw" ? "The game is a draw" : snapshot.result.winner === "lovers" ? "The lovers win!" : `The ${snapshot.result.winner} win!`}</h2>
      <ul>{snapshot.results?.map(player => <li key={player.id} className={player.won ? "winner" : ""}>
        <Person id={player.id} name={player.username} size={22} />
        <RoleIcon snapshot={snapshot} role={player.role} size={28} />{roleName(snapshot, player.role)}
        {player.won ? " · Winner" : ""}
      </li>)}</ul>
      {isAdmin && !isDisplay && <button className="primary" onClick={() => send({ type: "close_results" })}>Return to lobby</button>}
    </section>}
    {isHost && !isDisplay && snapshot.phase === "playing" && <HostControlsTab>
      <button className="danger" onClick={() => window.confirm("Exit this game and return everyone to the lobby? The current game will be discarded.") && send({ type: "abort" })}>Exit game</button>
    </HostControlsTab>}
  </>;
}

export function WerewolvesLobby(props: GameLobbyProps<WerewolvesSnapshot>) {
  const { snapshot } = props;
  return <div className="werewolves-game">
    {snapshot.phase === "lobby"
      ? <Lobby {...props} />
      : <ActiveGame {...props} />}
  </div>;
}
