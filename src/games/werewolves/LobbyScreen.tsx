import { useState, type ReactNode } from "react";
import { Person } from "../../avatar/Avatar";
import type { GameLobbyProps } from "../types";
import { CRESCENT, DESKTOP_VILLAGE, houseShapes, phoneVillage } from "./art";
import { PLAIN_ROLES, isWolfRole, saveProblem, setupProblem, type LobbySetup } from "./logic";
import { Panel, TestBots } from "./panels";
import { Scene, useLayout } from "./Scene";
import { RoleIcon, Village, type HouseView } from "./Village";
import type { WerewolvesRole, WerewolvesRoleId, WerewolvesSnapshot } from "./types";

function Stepper({ label, value, less, more, onChange, min, max }: { label: string; value: number; less: string; more: string; onChange: (value: number) => void; min: boolean; max: boolean }) {
  return <span className="ww-stepper" role="group" aria-label={label}>
    <button type="button" className="ww-step" aria-label={less} disabled={min} onClick={() => onChange(value - 1)}>−</button>
    <output aria-live="polite">{value}</output>
    <button type="button" className="ww-step" aria-label={more} disabled={max} onClick={() => onChange(value + 1)}>+</button>
  </span>;
}

function Switch({ name, note, on, onChange }: { name: string; note: string; on: boolean; onChange: (on: boolean) => void }) {
  return <button type="button" role="switch" aria-checked={on} className="ww-switch" onClick={() => onChange(!on)}>
    <span><strong>{name}</strong><small>{note}</small></span><span className="ww-knob" aria-hidden="true" />
  </button>;
}

/** The roles, Moon cards and rules of the next game. Nothing counts before it is saved. */
function GameSetup({ snapshot, setup, onChange }: { snapshot: WerewolvesSnapshot; setup: LobbySetup; onChange: (change: Partial<LobbySetup>) => void }) {
  const { rolePool, wolfCount, moonPool, hideRolesOnDeath } = setup;
  const wolvesIn = (pool: WerewolvesRoleId[]) => pool.filter(role => isWolfRole(snapshot, role)).length;
  const wolves = wolvesIn(rolePool);
  // The GM takes one of the places in the lobby, so the pool cannot use them all.
  const full = rolePool.length + (snapshot.gm ? 1 : 0) >= snapshot.maxPlayers;
  const setCount = (role: WerewolvesRoleId, count: number) => {
    const pool = [...rolePool.filter(item => item !== role), ...Array.from({ length: Math.max(0, count) }, () => role)];
    onChange({ rolePool: pool, wolfCount: Math.min(wolfCount, wolvesIn(pool)) });
  };
  const tile = (role: WerewolvesRole) => {
    const count = rolePool.filter(item => item === role.id).length;
    const icon = <RoleIcon snapshot={snapshot} role={role.id} size={32} />;
    return PLAIN_ROLES.includes(role.id)
      ? <div key={role.id} className={`ww-tile plain ${role.faction}${count ? " on" : ""}`}>{icon}<span>{role.name}</span>
        <Stepper label={`Number of ${role.name}s`} value={count} less={`Remove a ${role.name}`} more={`Add a ${role.name}`} min={!count} max={full} onChange={value => setCount(role.id, value)} /></div>
      : <button key={role.id} type="button" className={`ww-tile ${role.faction}${count ? " on" : ""}`} aria-pressed={count > 0} title={role.rule} disabled={!count && full} onClick={() => setCount(role.id, count ? 0 : 1)}>{icon}<span>{role.name}</span></button>;
  };
  return <section className="ww-setup" aria-label="Game setup">
    <h2>Game setup</h2>
    <p>Every role in the pool is one seat in the village. Villagers and Werewolves can be added more than once.</p>
    <div className="ww-setup-columns">
      <div className="ww-settings">
        <div className="ww-setting"><span><strong>Werewolves to deal</strong><small>Drawn from the {wolves} in the pool</small></span>
          <Stepper label="Werewolves to deal" value={wolfCount} less="Deal one werewolf fewer" more="Deal one werewolf more" min={wolfCount <= 0} max={wolfCount >= wolves} onChange={value => onChange({ wolfCount: value })} /></div>
        <Switch name="Skip-lynch vote" note="The village may skip a lynch if everyone agrees." on={setup.skipLynch} onChange={skipLynch => onChange({ skipLynch })} />
        {/* The Buried card has the same effect as hiding roles, so it leaves the pool while that is on. */}
        <Switch name="Hide roles on death" note="Nobody learns the role of a player who dies." on={hideRolesOnDeath}
          onChange={hide => onChange({ hideRolesOnDeath: hide, moonPool: hide ? moonPool.filter(card => card !== "buried") : [...new Set([...moonPool, "buried"])] })} />
        <Switch name="Moon cards" note="Each day the mayor picks one of two cards." on={setup.moonCards} onChange={moonCards => onChange({ moonCards })} />
      </div>
      <div className="ww-pool">
        {([["werewolf", "Werewolves"], ["villager", "Villagers"], ["neutral", "Neutral"]] as const).map(([faction, title]) => {
          const roles = snapshot.roleCatalog.filter(role => role.faction === faction).sort((a, b) => Number(PLAIN_ROLES.includes(b.id)) - Number(PLAIN_ROLES.includes(a.id)));
          return roles.length > 0 && <section key={faction}>
            <h3>{title} <span>{rolePool.filter(role => roles.some(item => item.id === role)).length} in the pool</span></h3>
            <div className="ww-tiles">{roles.map(tile)}</div>
          </section>;
        })}
        {setup.moonCards && <section>
          <h3>Moon cards <span>{moonPool.length} of {snapshot.moonCatalog.length} can be offered</span></h3>
          <div className="ww-tiles" role="group" aria-label="Moon card pool">{snapshot.moonCatalog.map(card => {
            const on = moonPool.includes(card.id);
            return <button key={card.id} type="button" className={`ww-tile neutral${on ? " on" : ""}`} aria-pressed={on} title={card.rule} disabled={hideRolesOnDeath && card.id === "buried"}
              onClick={() => onChange({ moonPool: on ? moonPool.filter(id => id !== card.id) : [...moonPool, card.id] })}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d={CRESCENT} /></svg><span>{card.name}</span>
            </button>;
          })}</div>
        </section>}
      </div>
    </div>
  </section>;
}

const TurnArrow = ({ back = false }: { back?: boolean }) => <svg viewBox="0 0 24 24" aria-hidden="true" style={back ? { transform: "scaleX(-1)" } : undefined}>
  <path fill="none" stroke="currentColor" strokeWidth="2.6" d="M5 17 A8.5 8.5 0 1 1 19 17 M19.5 10.5 L19 17.5 L12.5 16" />
</svg>;

export function LobbyScreen({ snapshot, userId, isAdmin, isDisplay = false, send, hostControls }: GameLobbyProps<WerewolvesSnapshot> & { hostControls?: ReactNode }) {
  const layout = useLayout();
  const { seats, settings, gm, spectators } = snapshot;
  const admin = isAdmin && !isDisplay;
  const isGM = gm?.id === userId && !isDisplay;
  const canPick = admin || isGM;
  const [pickedId, setPickedId] = useState<string | null>(null);
  // Changes are kept until they are saved, or until someone else saves another setup.
  const savedKey = JSON.stringify(settings);
  const [draft, setDraft] = useState<{ saved: string; setup: LobbySetup } | null>(null);
  const setup = draft?.saved === savedKey ? draft.setup : settings;
  const changed = admin && JSON.stringify(setup) !== savedKey;

  const count = seats.length;
  const capacity = settings.rolePool.length;
  const free = Math.max(0, capacity - count);
  const watching = spectators.filter(person => person.id !== gm?.id);
  const people = [...seats.map(seat => ({ id: seat.id, username: seat.username, connected: seat.connected })), ...spectators.map(person => ({ ...person, connected: true })),
    ...gm ? [gm] : []];
  const picked = canPick ? people.find(person => person.id === pickedId) : undefined;
  const at = seats.findIndex(seat => seat.id === picked?.id);
  const pick = (id: string) => setPickedId(current => current === id ? null : id);
  const move = (by: number) => {
    const userIds = seats.map(seat => seat.id);
    const to = (at + by + count) % count;
    [userIds[at], userIds[to]] = [userIds[to], userIds[at]];
    send({ type: "set_order", userIds });
  };
  const act = (message: Record<string, unknown>) => { send(message); setPickedId(null); };

  const shapes = houseShapes(seats.map(seat => seat.id));
  const houses: HouseView[] = seats.map((seat, index) => ({
    id: seat.id, name: seat.username, shape: shapes[seat.id], alive: true, marks: [], isYou: seat.id === userId, disconnected: !seat.connected,
    windows: seat.connected ? undefined : "dark", status: seat.connected ? undefined : { text: "Offline", tone: "plain" },
    facts: [`seat ${index + 1}`], verb: "Select", glow: seat.id === picked?.id ? "can" : undefined, pressed: seat.id === picked?.id, onPick: canPick ? () => pick(seat.id) : undefined
  }));
  const person = (who: { id: string; username: string; connected?: boolean }) => {
    const content = <Person id={who.id} name={who.username} size={22} isYou={who.id === userId} disconnected={who.connected === false} />;
    return canPick ? <button type="button" className="ww-person" aria-pressed={picked?.id === who.id} onClick={() => pick(who.id)}>{content}</button> : <div className="ww-person">{content}</div>;
  };

  const problem = setupProblem(snapshot, setup);
  const unsaveable = changed ? saveProblem(snapshot, setup) : "";
  const band: { act?: boolean; title: string; note: string; buttons?: ReactNode } = (() => {
    const join = snapshot.options.join && !isDisplay && <button type="button" className="ww-solid" onClick={() => send({ type: "join" })}>Join the village</button>;
    if (picked) {
      const isTheGM = picked.id === gm?.id;
      const neighbours = count > 2 ? `Between ${seats[(at - 1 + count) % count]?.username} and ${seats[(at + 1) % count]?.username}. ` : "";
      return {
        title: isTheGM ? `${picked.username} is the Game Master` : at >= 0 ? `${picked.username} has seat ${at + 1}` : `${picked.username} is watching`,
        note: isTheGM ? admin ? "Pick someone else to hand it over." : "" : at >= 0 ? `${neighbours}Neighbours matter for the Guard and the Bearman.`
          : free ? "They can take a free seat themselves." : "The village is full. Add roles to make more seats.",
        buttons: <>
          {isGM && at >= 0 && count > 1 && <>
            <button type="button" className="ww-ghost-button" onClick={() => move(-1)}><TurnArrow back />One seat back</button>
            <button type="button" className="ww-ghost-button" onClick={() => move(1)}><TurnArrow />One seat on</button>
          </>}
          {admin && !isTheGM && picked.connected && <button type="button" className="ww-ghost-button" onClick={() => act({ type: "set_gm", userId: picked.id })}>Make Game Master</button>}
          {at >= 0 && <button type="button" className="ww-ghost-button" onClick={() => act({ type: "kick", userId: picked.id })}>Remove</button>}
          <button type="button" className="ww-solid" onClick={() => setPickedId(null)}>Done</button>
        </>
      };
    }
    if (changed) return {
      title: unsaveable ? "This setup does not work yet" : "Setup changed", note: unsaveable || problem || "Players see the new setup after you save it.",
      buttons: <>
        <button type="button" className="ww-ghost-button" onClick={() => setDraft(null)}>Undo</button>
        <button type="button" className="ww-solid" disabled={!!unsaveable} onClick={() => send({ type: "configure", ...setup })}>Save setup</button>
      </>
    };
    if (isGM) {
      const ready = snapshot.options.start && !problem;
      return {
        act: true, title: ready ? "Ready when you are" : "Not ready yet", note: ready ? `${count} players have a seat. Starting deals the roles.` : problem || "The village is not complete yet.",
        buttons: <button type="button" className="ww-solid" disabled={!ready} onClick={() => send({ type: "start" })}>Start the game</button>
      };
    }
    if (!gm) return { title: admin ? "Choose a Game Master" : "Waiting for a Game Master", note: admin ? "Pick someone on this page, then make them Game Master." : "An admin chooses who leads the game.", buttons: join };
    if (seats.some(seat => seat.id === userId)) return { title: "You have a seat", note: `${gm.username} starts the game.` };
    if (isDisplay || admin && !join) return { title: `${gm.username} is the Game Master`, note: "They set the seat order and start the game." };
    return join ? { act: true, title: "There is room for you", note: `${free} free ${free === 1 ? "seat" : "seats"}.`, buttons: join } : { title: "The village is full", note: "You can watch this game." };
  })();

  const title = <div className="ww-lobby-name"><p>{snapshot.name}</p><span>Hosted by {snapshot.host.name}</span></div>;
  const master = <Panel title="Game Master">{gm ? person(gm) : <p>Nobody yet.</p>}
    {admin && !people.some(one => one.id === userId) && <button type="button" className="ww-outline" onClick={() => send({ type: "set_gm", userId })}>Be the Game Master</button>}</Panel>;
  const facts = <Panel title="This game"><ul className="ww-facts">
    <li>{capacity} roles in the pool</li>
    <li>{settings.wolfCount} {settings.wolfCount === 1 ? "werewolf is" : "werewolves are"} dealt</li>
    <li>{settings.moonCards ? `Moon cards: ${settings.moonPool.length}` : "No Moon cards"}</li>
    <li>{settings.hideRolesOnDeath ? "Roles stay hidden on death" : "Roles are shown on death"}</li>
    <li>{settings.skipLynch ? "The village can skip a lynch" : "No skipping the lynch"}</li>
  </ul></Panel>;
  const watchers = <Panel title="Watching">{watching.length ? <ul className="ww-people">{watching.map(one => <li key={one.id}>{person(one)}</li>)}</ul> : <p>Nobody is watching.</p>}</Panel>;
  const bots = hostControls && <TestBots>{hostControls}</TestBots>;
  const phone = layout === "phone";
  const village = <Village snapshot={snapshot} houses={houses} freePlots={free} size={phone ? phoneVillage(Math.max(capacity, count)) : DESKTOP_VILLAGE}>
    {layout !== "wide" && title}
    <p className="ww-count">{count} of {Math.max(capacity, count)} seats taken</p>
  </Village>;

  return <Scene time="night" word="Lobby" sunset className={`ww-lobby ${layout}`}>
    {disc => <>
      <div className="ww-columns">
        {layout === "wide" && <div className="ww-side">{title}{master}{facts}</div>}
        <div className="ww-middle">{disc}{village}</div>
        {layout === "wide" && <aside className="ww-side">{watchers}{bots}</aside>}
      </div>
      {layout !== "wide" && <div className="ww-below">{master}{watchers}{facts}{bots}</div>}
      {admin && <GameSetup snapshot={snapshot} setup={setup} onChange={change => { setPickedId(null); setDraft({ saved: savedKey, setup: { ...setup, ...change } }); }} />}
      <section className={`ww-band${band.act ? " act" : ""}`} aria-live="polite" aria-label="What to do">
        <div className="ww-band-text"><p className="ww-title">{band.title}</p>{band.note && <p className="ww-note">{band.note}</p>}</div>
        {band.buttons && <div className="ww-band-extra">{band.buttons}</div>}
      </section>
    </>}
  </Scene>;
}
