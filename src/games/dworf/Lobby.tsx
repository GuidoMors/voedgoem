import { useContext, useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Avatar, AvatarsContext, Person } from "../../avatar/Avatar";
import { defaultAvatar } from "../../avatar/model";
import { HostControlsTab } from "../../components/HostControlsTab";
import { HistoryPanel } from "../../components/HistoryPanel";
import { KickButton } from "../../components/KickButton";
import type { GameLobbyProps } from "../types";
import { BoardAnimation, monsterImage, type Caption } from "./BoardAnimation";
import { HostMenu } from "./HostMenu";
import { AbilityCardIcon, AbilityIcon, EyeIcon, LanternBrokenIcon, NextIcon, PickaxeBrokenIcon, ShopIcon, SkullIcon, TunnelCardIcon, TurnIcon } from "./icons";
import { CampRocks, ClawMarks, Gem, GoalDoor, GoldPile, Grass, MineArt, TunnelTile } from "./Mine";
import { usePlayback } from "./playback";
import { ScrollStrip, type StripView } from "./ScrollStrip";
import { dwarfSpots, monsterSpots, type Spot } from "./layout";
import type { AbilityType, DworfPlayer, DworfSnapshot, MonsterType, Role } from "./types";

const SIDE_NAMES: Record<string, string> = { N: "up", E: "right", S: "down", W: "left" };
const rotate = (sides: string) => [...sides].map(side => ({ N: "S", E: "W", S: "N", W: "E" }[side])).sort((a, b) => "NESW".indexOf(a!) - "NESW".indexOf(b!)).join("");
const turned = (sides: string, rot: number) => { let out = sides; for (let i = 0; i < rot; i++) out = rotate(out); return out; };

const ladderImage = `${import.meta.env.BASE_URL}dworf/ladder.svg`;
const count = (amount: number, what: string) => `${amount} ${what}${amount === 1 ? "" : "s"}`;

const ROLE_INFO: Record<Role, { name: string; goal: string }> = {
  explorer: { name: "Explorer", goal: "Reach the gold before a monster reaches the ladder." },
  cultist: { name: "Cultist", goal: "Keep the gold hidden and help a monster reach the ladder." }
};

const ABILITY_HELP: Record<AbilityType, string> = {
  lookGoal: "Secretly check one of the three goal cards.",
  lookDwarf: "Secretly check another dwarf's role.",
  destroyTunnel: "Remove a tunnel from the board. Any monster on it will be killed.",
  destroyPickaxe: "A dwarf can't place tunnels until it's fixed.",
  fixPickaxe: "Repair another dwarf's pickaxe.",
  destroyLantern: "A dwarf can't place tunnels until it's fixed.",
  fixLantern: "Repair another dwarf's lantern."
};

const ARROW = "M-17 0H17M2-15L17 0 2 15";

type Mode =
  | { kind: "tunnel"; index: number; rot: 0 | 1 | 2 | 3 }
  | { kind: "ability"; card: AbilityType }
  | { kind: "pass" }
  | { kind: "gift"; card: AbilityType | null }
  | null;

type DworfLobbyProps = GameLobbyProps<DworfSnapshot> & { /** The shared test-bot panel, for admins. */ hostControls?: ReactNode };

export function DworfLobby({ snapshot, userId, isHost, isAdmin, isDisplay, send, hostControls }: DworfLobbyProps) {
  if (snapshot.phase === "lobby") return <Waiting {...{ snapshot, userId, isHost, isAdmin, isDisplay, send, hostControls }} />;
  return <Table {...{ snapshot, userId, isHost, isAdmin, isDisplay, send, hostControls }} />;
}

function Waiting({ snapshot, userId, isHost, isAdmin, isDisplay, send, hostControls }: DworfLobbyProps) {
  const { seats, maxPlayers, minPlayers, host } = snapshot;
  const seated = seats.some(item => item.id === userId);
  const full = seats.length >= maxPlayers;
  const enough = seats.length >= minPlayers;
  return (
    <div className="dworf-camp">
      {hostControls && <HostMenu>{hostControls}</HostMenu>}
      <header className="dworf-surface">
        <h1>{snapshot.name}</h1>
        <p>{seats.length === 0 ? "Nobody is ready to go down yet"
          : full ? `All ${maxPlayers} dwarves are ready to go down`
            : `${seats.length} of ${maxPlayers} dwarves ${seats.length === 1 ? "is" : "are"} ready to go down`}</p>
        <ul className="dworf-dwarves" aria-label="Dwarves">
          {seats.map(item => (
            <li key={item.id}>
              <Person id={item.id} name={item.username} size={65} isYou={item.id === userId} disconnected={!item.connected} />
              {item.id === host.id && <span className="dworf-host-label">Host</span>}
              <KickButton id={item.id} name={item.username} isHost={isHost} isAdmin={isAdmin} send={send} />
            </li>
          ))}
        </ul>
      </header>
      <Grass />
      <div className="dworf-shaft">
        <CampRocks />
        <div className="dworf-ladder-room"><img src={ladderImage} alt="" /></div>
        {!seated && !isDisplay && <button type="button" className={`dworf-big ${isHost && enough ? "quiet" : ""}`} disabled={full} onClick={() => send({ type: "seat" })}>{full ? "The mine is full" : "Join the expedition"}</button>}
        {isHost ? <HostControlsTab>
          <button type="button" className={`dworf-big ${enough ? "" : "quiet"}`} disabled={!enough} onClick={() => send({ type: "start" })}>Start game</button>
        </HostControlsTab> : <p className="dworf-waiting">Waiting for {host.name} to start the game</p>}
        {!enough && <p className="dworf-needs">At least {minPlayers} dwarves are needed.</p>}
        <div className="dworf-camp-info">
          <section className="explorer"><h2>Explorers</h2><p>{ROLE_INFO.explorer.goal}</p></section>
          <section className="cultist"><h2>Cultists</h2><p>{ROLE_INFO.cultist.goal} They are chosen in secret when the game starts.</p></section>
          <section>
            <h2>Spectators</h2>
            {snapshot.spectators.length === 0 ? <p>Nobody is watching.</p>
              : <ul>{snapshot.spectators.map(person => <li key={person.id}><Person id={person.id} name={person.username} size={25} isYou={person.id === userId} /></li>)}</ul>}
          </section>
        </div>
      </div>
    </div>
  );
}

function Table({ snapshot: latest, userId, isHost, isDisplay, send, hostControls }: DworfLobbyProps) {
  // While an animation plays, the table shows the moment before it and the controls wait.
  const playback = usePlayback(latest, userId);
  const event = playback.event;
  const [caption, setCaption] = useState<Caption | null>(null);
  let snapshot = playback.snapshot;
  const avatars = useContext(AvatarsContext);
  const [showSecretInfo, setShowSecretInfo] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [mode, setMode] = useState<Mode>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [rots, setRots] = useState<Record<number, 0 | 1 | 2 | 3>>({});
  // Everything is revealed to everyone once the game is over.
  const revealed = showSecretInfo || snapshot.phase === "results";
  const handHidden = !revealed && snapshot.phase === "playing" && !!snapshot.me && !snapshot.players.some(player => player.id === userId && player.dead);
  const visibleSnapshot: DworfSnapshot = revealed ? snapshot : {
    ...snapshot,
    players: snapshot.players.map(player => ({ ...player, role: null })),
    goals: snapshot.goals.map(goal => ({
      ...goal,
      type: goal.revealed ? goal.type : null,
      monsterType: goal.revealed ? goal.monsterType : null
    })),
    me: null
  };
  snapshot = visibleSnapshot;
  const handKey = snapshot.me?.tunnels.join(",") ?? "";
  useEffect(() => setRots({}), [handKey]);
  // A selection never carries over to another turn or step, even when the host ended the turn.
  const turnKey = [snapshot.phase, snapshot.turnId, snapshot.step, handKey, ...snapshot.lastTurn].join("|");
  useEffect(() => { setMode(null); setNotice(null); }, [turnKey]);
  // Finding a gem opens The Shop; afterwards your hand comes back.
  const giving = snapshot.phase === "playing" && !event && snapshot.turnId === userId && snapshot.step === "gift";
  useEffect(() => {
    if (!giving) return;
    setShopOpen(true);
    return () => setShopOpen(false);
  }, [giving]);
  const { cols, rows } = snapshot;
  const me = snapshot.me;
  const playing = snapshot.phase === "playing";
  const myTurn = playing && !event && snapshot.turnId === userId;
  const turnPlayer = snapshot.players.find(player => player.id === snapshot.turnId);
  const broken = !!snapshot.players.find(player => player.id === userId && (player.pickaxeBroken || player.lanternBroken));
  const tunnelAt = new Map(snapshot.tunnels.map(item => [item.cell, item.sides]));
  const goalAt = new Map(snapshot.goals.map(goal => [goal.cell, goal]));

  const choose = (next: Mode) => { setMode(current => (JSON.stringify(current) === JSON.stringify(next) ? null : next)); setNotice(null); };
  const done = () => setMode(null);
  const toggleSecretInfo = () => {
    setShowSecretInfo(value => !value);
    setMode(null);
    if (!myTurn || snapshot.step !== "gift") setShopOpen(false);
  };

  const valid = new Set<number>();
  if (mode?.kind === "tunnel") for (const cell of snapshot.placeable?.[mode.index]?.[mode.rot] ?? []) valid.add(cell);
  if (mode?.kind === "ability" && mode.card === "destroyTunnel") for (const item of snapshot.tunnels) valid.add(item.cell);
  if (mode?.kind === "ability" && mode.card === "lookGoal") for (const goal of snapshot.goals) if (!goal.revealed) valid.add(goal.cell);
  if (snapshot.monsterOptions) for (const cell of snapshot.monsterOptions) valid.add(cell);

  const onCell = (cell: number) => {
    if (!myTurn) return;
    if (snapshot.step === "monster" && snapshot.monsterOptions?.includes(cell)) { send({ type: "monster", cell }); return; }
    if (mode?.kind === "tunnel" && valid.has(cell)) { send({ type: "place", index: mode.index, rot: mode.rot, cell }); done(); return; }
    if (mode?.kind === "ability" && mode.card === "destroyTunnel" && valid.has(cell)) { send({ type: "ability", card: mode.card, cell }); done(); return; }
    if (mode?.kind === "ability" && mode.card === "lookGoal") {
      const goal = goalAt.get(cell);
      if (goal && !goal.revealed) { send({ type: "ability", card: mode.card, goal: goal.index }); done(); }
    }
  };

  const needsPlayer = (mode?.kind === "ability" && ["lookDwarf", "destroyPickaxe", "fixPickaxe", "destroyLantern", "fixLantern"].includes(mode.card)) || (mode?.kind === "gift" && mode.card !== null);
  // Why the selected card cannot be used on this dwarf, or null when it can.
  const blockedReason = (player: DworfPlayer) => {
    const card = mode?.kind === "ability" ? mode.card : null;
    if (player.dead) return "Eliminated";
    if (player.id === userId && card !== "destroyPickaxe" && card !== "destroyLantern") return "Can't choose yourself";
    if ((card === "destroyPickaxe" && player.pickaxeBroken) || (card === "destroyLantern" && player.lanternBroken)) return "Already broken";
    if ((card === "fixPickaxe" && !player.pickaxeBroken) || (card === "fixLantern" && !player.lanternBroken)) return "Nothing to fix";
    return null;
  };
  const onPlayer = (player: DworfPlayer) => {
    if (mode?.kind === "ability") send({ type: "ability", card: mode.card, target: player.id });
    else if (mode?.kind === "gift" && mode.card) send({ type: "gift", card: mode.card, target: player.id });
    done();
  };

  let prompt: string;
  // The lamplight in the turn order already shows whose turn it is.
  if (!myTurn) prompt = "";
  else if (snapshot.step === "monster") prompt = "Two routes are equally short. Choose where the monster crawls.";
  else if (mode?.kind === "gift") prompt = "Pick the dwarf who gets it.";
  else if (snapshot.step === "gift") prompt = "You found a gem! Pick a card from The Shop.";
  else if (mode?.kind === "tunnel") prompt = valid.size ? "Place your tunnel on a marked spot." : "This tunnel doesn't fit anywhere this way around.";
  else if (mode?.kind === "pass") prompt = "Pick a tunnel to discard.";
  else if (mode?.kind === "ability") prompt = mode.card === "destroyTunnel" ? "Pick a tunnel to destroy." : mode.card === "lookGoal" ? "Pick a goal to peek at." : "Pick a dwarf.";
  else if (handHidden) prompt = "Your turn: show your hand to play.";
  else prompt = "Your turn: place a tunnel, play a card or pass.";

  const handClick = (kind: "tunnel" | "ability", index: number, card?: AbilityType) => {
    if (!myTurn || snapshot.step !== "turn") return;
    if (mode?.kind === "pass") {
      if (kind === "tunnel") { send({ type: "pass", kind, index }); done(); }
      return;
    }
    if (kind === "tunnel") {
      if (broken) { setNotice("Your pickaxe or lantern is broken, so you can't place tunnels. Another dwarf has to fix it. You can still play an ability card or pass."); return; }
      choose({ kind: "tunnel", index, rot: rots[index] ?? 0 });
    } else choose({ kind: "ability", card: card! });
  };

  const rotateCard = (index: number) => {
    const rot = rots[index] === 1 ? 0 : 1;
    setRots(current => ({ ...current, [index]: rot }));
    setMode(current => (current?.kind === "tunnel" && current.index === index ? { ...current, rot } : current));
  };

  const cells = [];
  for (let cell = 0; cell < rows * cols; cell++) {
    const sides = tunnelAt.get(cell);
    const goal = goalAt.get(cell);
    const goalCard = goal && !(goal.revealed && goal.type === "monster") ? goal : null;
    const door = !goal ? null : goal.type === "gold" ? "gold" : goal.type === "monster" ? "lair" : "closed";
    const isGem = snapshot.gems.includes(cell);
    const monsters = snapshot.monsters.flatMap((item, index) => item === cell ? [index] : []);
    const occupants = snapshot.players.filter(player => player.cell === cell);
    // Dwarves on the tile of a monster stand in a circle around it.
    const ring = monsters.length > 0 && occupants.length > 0;
    const monsterPlaces = ring ? monsterSpots(monsters.length) : [];
    const dwarfPlaces = ring ? dwarfSpots(occupants.length) : [];
    const highlight = valid.has(cell);
    // The animation draws the arrow of the monster that is moving.
    const moving = event?.type === "move" ? event : null;
    const arrows = snapshot.monsterNext.filter((item, index, all) => item.from === cell && item.from !== moving?.from && all.findIndex(other => other.from === item.from && other.to === item.to) === index);
    const targeted = snapshot.monsterNext.some(item => item.to === cell && (item.from !== moving?.from || item.to === moving.to));
    const choosing = snapshot.monsterActive !== null && snapshot.monsters[snapshot.monsterActive] === cell;
    const opening = event?.type === "goal" && event.cell === cell;
    const label = [
      `Row ${Math.floor(cell / cols) + 1}, column ${cell % cols + 1}`,
      cell === snapshot.ladder && "ladder",
      sides && `tunnel open ${[...sides].map(side => SIDE_NAMES[side]).join(", ")}`,
      goalCard && (goalCard.type ? `${goalCard.type} goal` : "unknown goal"),
      isGem && !sides && "gem",
      ...monsters.map(() => "monster"),
      ...occupants.map(player => player.dead ? `${player.username}, eliminated` : player.username),
      targeted && "a monster can move here next",
      highlight && "can be chosen"
    ].filter(Boolean).join(", ");
    cells.push(
      <button key={cell} type="button" aria-label={label} className={`dworf-cell ${highlight ? "valid" : ""} ${targeted ? "monster-target" : ""} ${opening ? "opening" : ""}`} disabled={!highlight} onClick={() => onCell(cell)}>
        {cell === snapshot.ladder && <img className="dworf-ladder" src={ladderImage} alt="" />}
        {goal && door && <GoalDoor kind={door}>
          {door === "closed" ? <text x="50" y="76" textAnchor="middle" fontWeight="700" fontSize="50" fill="#ffd98a">?</text>
            : door === "gold" ? <GoldPile />
              : goal.monsterType && !goal.revealed ? <image href={monsterImage(goal.monsterType)} x="24" y="26" width="52" height="58" />
                : <ClawMarks />}
        </GoalDoor>}
        {goal && !goal.revealed && goal.type && playing && <span className="dworf-peeked" title="Only you know this"><EyeIcon off={false} /></span>}
        {isGem && !sides && <Gem />}
        {arrows.map(item => {
          const delta = item.to - cell;
          const [angle, shift] = delta === 1 ? [0, "50%, 0"] : delta === -1 ? [180, "-50%, 0"] : delta > 0 ? [90, "0, 50%"] : [270, "0, -50%"];
          return <svg key={item.to} className={`dworf-arrow ${choosing ? "choosing" : ""} ${ring ? "above" : ""}`} viewBox="-50 -50 100 100" aria-hidden style={{ transform: `translate(${shift}) rotate(${angle}deg)${ring ? " scale(.65)" : ""}` }}><path d={ARROW} stroke="#0a1216" strokeWidth="15" /><path d={ARROW} stroke="#ff6a4a" strokeWidth="7" /></svg>;
        })}
        {(occupants.length > 0 || monsters.length > 0) && (
          <span className={`dworf-occupants ${ring ? "ring" : ""}`} style={{ "--share": Math.min(1, 2 / occupants.length) } as CSSProperties}>
            {monsters.map((index, order) => (
              <span className={`dworf-occupant-monster ${moving?.index === index ? "animating" : ""} ${snapshot.monsterActive === index ? "choosing" : ""}`} key={index} style={spotStyle(monsterPlaces[order])} data-piece={`monster-${index}`} title="Monster">
                {snapshot.monsterTypes[index] && <img src={monsterImage(snapshot.monsterTypes[index])} alt="" />}
              </span>
            ))}
            {occupants.map((player, order) => (
              <span className={`dworf-occupant-avatar ${player.dead ? "dead" : ""} ${moving?.killed.includes(player.id) ? "animating" : ""}`} key={player.id} style={spotStyle(dwarfPlaces[order], player.dead)} data-piece={`player-${player.id}`} title={player.username}>
                <Avatar avatar={avatars[player.id] ?? defaultAvatar(player.id)} size={48} />
                {player.dead && <span className="dworf-avatar-skull" role="img" aria-label="Eliminated"><SkullIcon /></span>}
              </span>
            ))}
          </span>
        )}
        {mode?.kind === "tunnel" && highlight && <span className="dworf-ghost"><TunnelTile sides={turned(me!.tunnels[mode.index], mode.rot)} /></span>}
      </button>
    );
  }

  const results = snapshot.phase === "results";
  const reason = snapshot.endReason === "gold" ? "The tunnel reached the gold." : snapshot.endReason === "monster" ? "A monster reached the ladder." : snapshot.endReason === "elimination" ? "No explorers are left." : "The tunnel cards ran out.";
  const mine = latest.me;
  const dead = snapshot.players.some(player => player.id === userId && player.dead);
  const picking = needsPlayer && myTurn;
  const pickedCard = mode?.kind === "ability" || mode?.kind === "gift" ? mode.card : null;
  const tab = results ? "results" : picking ? "pick" : shopOpen ? "shop" : !mine || isDisplay ? "watch" : dead ? "dead" : handHidden ? "hidden" : "hand";
  const shop = [...new Set(snapshot.row)].map(card => ({ card, amount: snapshot.row.filter(item => item === card).length }));
  const canPlay = myTurn && snapshot.step === "turn";

  const info = (title: string, text: ReactNode, tone = "") => <div className={`dworf-tab-info ${tone}`}><h2>{title}</h2><p>{text}</p></div>;
  const headline = event ? caption?.text : results ? (snapshot.winner === "explorer" ? "The explorers win!" : "The cultists win!") : prompt;
  const deckLabel = `${count(snapshot.deckCount, "tunnel card")} left`;
  const deck = <span className="dworf-deck" role="img" aria-label={deckLabel} title={deckLabel}><TunnelCardIcon />{snapshot.deckCount}</span>;
  const abilityFace = (card: AbilityType) => <><AbilityIcon card={card} /><span>{snapshot.abilityNames[card]}</span></>;

  return (
    <div className="dworf-table">
      <header className="dworf-surface">
        <ScrollStrip label="Scroll the dwarves" className="dworf-crew-view" focus={playing ? snapshot.turnId : null}>
          <ol className="dworf-crew" aria-label="Turn order">
            {snapshot.players.map(player => <CrewMember key={player.id} player={player} isYou={player.id === userId} turn={playing && player.id === snapshot.turnId} showRole={results || player.id !== userId} />)}
          </ol>
        </ScrollStrip>
      </header>
      <Grass />
      {/* Lies over the mine, so it takes no room of its own */}
      <div className={`dworf-status ${(event ? caption?.tone === "danger" : results && snapshot.winner !== "explorer") ? "grim" : ""} ${headline || event ? "" : "empty"}`}><div className="dworf-note">
        <div className="dworf-prompt">
          {event && caption?.monster && <img src={monsterImage(caption.monster)} alt="" />}
          <div role="status">{headline && <h1>{headline}</h1>}</div>
          {event ? <button type="button" className="dworf-small" onClick={playback.skip}>Skip</button>
            : myTurn && mode ? !picking && <button type="button" className="dworf-small" onClick={done}>Cancel</button>
              : giving && <button type="button" className="dworf-small" onClick={() => { send({ type: "skipgift" }); done(); }}>Don't give a card</button>}
        </div>
        {results && <p>{reason}</p>}
        {notice && <p className="dworf-notice" role="alert">{notice}</p>}
      </div></div>

      <ScrollStrip label="Scroll the mine" className="dworf-board-wrap" extra={(view, scrollTo) => playing && !event && <MonsterButton snapshot={snapshot} view={view} scrollTo={scrollTo} />}>
        <div className="dworf-board" style={{ "--cols": cols, "--rows": rows } as CSSProperties}>
          <MineArt rows={rows} cols={cols} ladder={snapshot.ladder} tunnels={snapshot.tunnels} lights={[...new Set(snapshot.players.flatMap(player => player.dead || player.cell === null ? [] : [player.cell]))]} monsters={[...new Set(snapshot.monsters)]} />
          {cells}
        </div>
      </ScrollStrip>
      {event && <BoardAnimation key={event.id} event={event} waiting={playback.waiting} names={Object.fromEntries(snapshot.players.map(player => [player.id, player.username]))} onCaption={setCaption} onDone={playback.finish} onSkip={playback.skip} />}

      {/* A shared screen has no hand, so it keeps the room for the mine */}
      {(!isDisplay || results) && <section className={`dworf-tab ${tab}`} aria-label={tab === "shop" ? "The Shop" : results ? "Result" : "Your hand"}>
        {!results && (mine && !isDisplay
          ? <button type="button" className="dworf-side-button eye" aria-label={showSecretInfo ? "Hide your role and hand" : "Show your role and hand"} title={showSecretInfo ? "Hide your role and hand" : "Show your role and hand"} aria-pressed={!showSecretInfo} onClick={toggleSecretInfo}><EyeIcon off={!showSecretInfo} /></button>
          : <span className="dworf-side-button empty" />)}

        {tab === "results" && (isHost
          ? <button type="button" className="dworf-big" onClick={() => send({ type: "exit" })}>Back to lobby</button>
          : <p className="dworf-waiting">Waiting for {snapshot.host.name} to return to the lobby</p>)}
        {tab === "watch" && info("The dig", "You are watching this game.")}
        {(tab === "watch" || tab === "dead") && deck}
        {tab === "dead" && info("Eliminated", me ? `You were ${me.role === "cultist" ? "a cultist" : "an explorer"}. Watch how the dig ends.` : "Watch how the dig ends.")}
        {tab === "hidden" && <>
          <div className="dworf-tab-info ghost"><p>Press the eye to see your role and hand.</p></div>
          <div className="dworf-cards">{deck}{Array.from({ length: mine!.tunnels.length + mine!.abilities.length + 1 }, (_, index) => <span key={index} className="dworf-ghost-card" aria-hidden="true" />)}</div>
        </>}
        {tab === "hand" && me && <>
          {mode?.kind === "ability" ? info(snapshot.abilityNames[mode.card], ABILITY_HELP[mode.card], "ability") : info(ROLE_INFO[me.role].name, ROLE_INFO[me.role].goal, me.role)}
          <div className="dworf-cards">
            {deck}
            {me.tunnels.map((sides, index) => {
              const selected = mode?.kind === "tunnel" && mode.index === index;
              const shown = turned(sides, rots[index] ?? 0);
              const cantTurn = rotate(sides) === sides;
              return (
                <div key={`t${index}`} className={`dworf-card-wrap ${selected ? "selected" : ""}`}>
                  <button type="button" className={`dworf-card tunnel ${selected ? "selected" : ""} ${mode?.kind === "pass" ? "discardable" : ""}`} aria-pressed={selected} aria-label={`Tunnel open ${[...shown].map(side => SIDE_NAMES[side]).join(", ")}`} disabled={!canPlay} onClick={() => handClick("tunnel", index)}><TunnelTile sides={shown} /></button>
                  {!cantTurn && <button type="button" className="dworf-rotate" aria-label="Turn this tunnel 180 degrees" title="Turn this tunnel 180 degrees" onClick={() => rotateCard(index)}><TurnIcon /></button>}
                </div>
              );
            })}
            {me.abilities.map((card, index) => {
              const selected = mode?.kind === "ability" && mode.card === card;
              return <button type="button" key={`a${index}`} className={`dworf-card ability ${selected ? "selected" : ""}`} aria-pressed={selected} disabled={!canPlay || mode?.kind === "pass"} title={ABILITY_HELP[card]} onClick={() => handClick("ability", index, card)}>{abilityFace(card)}</button>;
            })}
            <button type="button" className={`dworf-card pass ${mode?.kind === "pass" ? "selected" : ""}`} aria-pressed={mode?.kind === "pass"} disabled={!canPlay} title={me.tunnels.length === 0 ? "End your turn" : "Discard a tunnel and end your turn"}
              onClick={() => mode?.kind === "pass" ? done() : me.tunnels.length === 0 ? send({ type: "pass" }) : choose({ kind: "pass" })}>Pass</button>
          </div>
        </>}
        {tab === "shop" && <>
          {info("The Shop", giving ? "Pick a card to give to another dwarf." : "Find a gem and you can give one of these to another dwarf.", "shop")}
          {shop.length === 0 ? <p className="dworf-empty">Sold out.</p> : <div className="dworf-cards">
            {shop.map(({ card, amount }) => (
              <button type="button" key={card} className={`dworf-card shop ${giving ? "selectable" : ""}`} disabled={!giving} title={ABILITY_HELP[card]} onClick={() => choose({ kind: "gift", card })}>
                {abilityFace(card)}
                {amount > 1 && <span className="dworf-amount" role="img" aria-label={`${amount} available`}>{amount}</span>}
              </button>
            ))}
          </div>}
        </>}
        {tab === "pick" && pickedCard && <>
          {info(snapshot.abilityNames[pickedCard], ABILITY_HELP[pickedCard], mode?.kind === "gift" ? "shop" : "ability")}
          <ul className="dworf-cards dworf-pick">
            {snapshot.players.filter(player => !player.dead && (player.id !== userId || !blockedReason(player))).map(player => {
              const blocked = blockedReason(player);
              return <li key={player.id}><button type="button" className="dworf-card dwarf" disabled={!!blocked} onClick={() => onPlayer(player)}><Person id={player.id} name={player.username} size={34} />{blocked && <small>{blocked}</small>}</button></li>;
            })}
            <li className="dworf-pick-cancel"><button type="button" className="dworf-card pass" onClick={done}>{mode?.kind === "gift" ? "Other card" : "Cancel"}</button></li>
          </ul>
        </>}

        {!results && <button type="button" className="dworf-side-button shop" aria-label={shopOpen ? "Back to your hand" : "Open The Shop"} title={shopOpen ? "Back to your hand" : "Open The Shop"} aria-pressed={shopOpen} disabled={giving} onClick={() => { setShopOpen(open => !open); setMode(null); }}><ShopIcon /></button>}
      </section>}

      {((isHost && playing) || hostControls) && <HostMenu>
        {isHost && playing && <div className="dworf-host-row">
          <button type="button" className="dworf-small" disabled={!!event} onClick={() => send({ type: "forcepass" })}>Force pass {turnPlayer?.username ?? "current player"}</button>
          {turnPlayer && !turnPlayer.connected && <button type="button" className="dworf-small" disabled={!!event} onClick={() => send({ type: "forceskip" })}>Skip {turnPlayer.username} (offline)</button>}
        </div>}
        {hostControls}
      </HostMenu>}

      <HistoryPanel title="Log">
        <ul className="dworf-log">{[...snapshot.log].reverse().map((line, index) => <li key={index}>{line}</li>)}</ul>
      </HistoryPanel>
    </div>
  );
}

// One dwarf in the turn order: broken tools above, the cards they hold below.
function CrewMember({ player, isYou, turn, showRole }: { player: DworfPlayer; isYou: boolean; turn: boolean; showRole: boolean }) {
  const badge = (label: string, icon: ReactNode, className = "") => <span className={`dworf-badge ${className}`} role="img" aria-label={label} title={label}>{icon}</span>;
  return (
    <li data-strip={player.id} className={`${turn ? "turn" : ""} ${player.dead ? "dead" : ""}`} aria-current={turn || undefined}>
      <div className="dworf-badges">
        {player.lanternBroken && badge("Lantern broken", <LanternBrokenIcon />, "left")}
        {player.pickaxeBroken && badge("Pickaxe broken", <PickaxeBrokenIcon />)}
        {player.dead && badge("Eliminated", <SkullIcon />, "skull")}
      </div>
      <Person id={player.id} name={player.username} size={49} isYou={isYou} disconnected={!player.connected} />
      {showRole && player.role && <span className={`dworf-role-tag ${player.role}`}>{ROLE_INFO[player.role].name}</span>}
      <div className="dworf-counts">
        <span role="img" aria-label={count(player.tunnels, "tunnel card")} title={count(player.tunnels, "tunnel card")}><TunnelCardIcon />{player.tunnels}</span>
        <span role="img" aria-label={count(player.abilities, "ability card")} title={count(player.abilities, "ability card")}><AbilityCardIcon />{player.abilities}</span>
      </div>
    </li>
  );
}

// Pieces lower on the tile stand in front, and eliminated dwarves behind the living ones.
const spotStyle = (spot: Spot | undefined, dead = false) => spot && {
  left: `${50 + spot.x * 100}%`, top: `${50 + spot.y * 100}%`, "--width": spot.width, "--depth": dead ? 1 : 12 + Math.round(spot.y * 20)
} as CSSProperties;

// When the mine is wider than the screen, this points to a monster that is out of view.
function MonsterButton({ snapshot, view, scrollTo }: { snapshot: DworfSnapshot; view: StripView; scrollTo: (left: number) => void }) {
  const tile = view.total / snapshot.cols;
  const away = snapshot.monsters.map((cell, index) => ({ type: snapshot.monsterTypes[index] as MonsterType | undefined, row: Math.floor(cell / snapshot.cols), x: (cell % snapshot.cols + 0.5) * tile }))
    .find(monster => monster.x < view.left || monster.x > view.left + view.width);
  if (!away?.type) return null;
  const right = away.x > view.left;
  return (
    <button type="button" className={`dworf-monster-button ${right ? "right" : "left"}`} style={{ "--row": away.row, "--rows": snapshot.rows } as CSSProperties} aria-label={`Show the ${away.type}, further to the ${right ? "right" : "left"}`} onClick={() => scrollTo(away.x - view.width / 2)}>
      <img src={monsterImage(away.type)} alt="" /><NextIcon />
    </button>
  );
}
