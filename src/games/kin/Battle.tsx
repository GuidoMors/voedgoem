import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { cardDef } from "./Cards";
import { faceIcons, ICON_NAMES, rollingFaces, type DiceIcon } from "./dice";
import { motionRate, play } from "./motion";
import { CITY_STATES, CITY_STATES_COLOR, kinColor, kinInk } from "./colors";
import { characterName, kinOfPlayer, tileLabel } from "./labels";
import { NumberInput } from "./NumberInput";
import { Btn, Choices, cssVars, Icon, PickedSlots, Popup, ResourceTile } from "./ui";
import type { KinBattle, KinBattleReport, KinBattleSide, KinDiceChoice, KinDiceKind, KinMoveSource, KinReaction, KinWorld } from "./types";

const DICE_NAMES: Record<KinDiceKind, string> = { strategic: "Strategic", aggressive: "Aggressive", ambush: "Ambush", defensive: "Defensive" };
type Names = Record<string, string>;

// Divides the strength pool over the dice the player knows. Everything starts on the strategic dice.
function DiceChooser({ pool, kinds, value, onChange }: { pool: number; kinds: KinDiceKind[]; value: KinDiceChoice; onChange: (value: KinDiceChoice) => void }) {
  const total = kinds.reduce((sum, kind) => sum + (value[kind] ?? 0), 0);
  return <section>
    <h4 className="k-caps">Dice to roll</h4>
    <div className="k-res-row">
      {kinds.map(kind => <div key={kind} className="k-res">
        <span className={`k-die big die-${kind}`} aria-hidden="true">{value[kind] ?? 0}</span>
        <span className="k-res-name">{DICE_NAMES[kind]}</span>
        <NumberInput aria-label={`${DICE_NAMES[kind]} dice`} min={0} max={pool} value={value[kind] ?? 0} onValueChange={amount => onChange({ ...value, [kind]: Math.max(0, Math.floor(Number(amount) || 0)) })} />
      </div>)}
    </div>
    <p><strong className={total === pool ? "" : "k-bad"}>{total} of {pool}</strong> dice chosen{kinds.length === 1 && ". Combat technologies unlock other dice"}.</p>
  </section>;
}

const startDice = (pool: number): KinDiceChoice => ({ strategic: pool });
const diceOff = (total: number, pool: number) => total !== pool && `Choose exactly ${pool} dice`;

// The parts that make up a strength pool.
function Pool({ parts, total }: { parts: [string, string, number][]; total: number }) {
  return <p className="k-sum">{parts.filter(([, , amount]) => amount > 0).map(([icon, label, amount]) => <span key={label}><Icon id={icon} size={26} /><b>{amount}</b> {label}</span>)}<span className="total">= <b>{total}</b> strength pool</span></p>;
}

const Toggle = ({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) =>
  <button type="button" className="k-chip" aria-pressed={on} onClick={onClick}>{!on && "+ "}{children}{on && <span aria-hidden="true">✓</span>}</button>;

// Liangzhuge: an optional prediction of the hits against you; an exact guess blocks them all (1 influence).
function PredictInput({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return <section>
    <h4 className="k-caps">Liangzhuge: Strategic Influence</h4>
    <p className="k-inline">Pay <Icon id="influence" size={22} label="1 influence" /> 1 and predict the hits against you. If you are right, all of them are blocked.</p>
    <NumberInput aria-label="Predicted hits against you" min={0} value={value} onValueChange={onChange} placeholder="–" />
  </section>;
}

// The attacker chooses the dice after the general, the army and the target have been picked.
export function AttackPanel({ sub, general, army, kinds, smite, predict, onConfirm, onCancel }: { sub?: string; general: number; army: number; kinds: KinDiceKind[]; smite?: boolean; predict?: boolean; onConfirm: (dice: KinDiceChoice, smite: boolean, predict?: number) => void; onCancel: () => void }) {
  const [smiting, setSmiting] = useState(false);
  const [guess, setGuess] = useState("");
  const pool = general + army;
  const full = pool + (smiting ? 2 : 0);
  const [dice, setDice] = useState<KinDiceChoice>(startDice(pool));
  const toggle = (value: boolean) => { setSmiting(value); setDice(startDice(pool + (value ? 2 : 0))); };
  const total = kinds.reduce((sum, kind) => sum + (dice[kind] ?? 0), 0);
  return (
    <Popup title="Battle" sub={sub} tone="control" onClose={onCancel} footer={<>
      <Btn onClick={onCancel}>Cancel</Btn>
      <Btn primary off={diceOff(total, full)} onClick={() => onConfirm(dice, smiting, predict && guess !== "" ? Number(guess) : undefined)}>Attack</Btn>
    </>}>
      <Pool total={full} parts={[["power", "general", general], ["army", "army", army], ["mana", "Smite", smiting ? 2 : 0]]} />
      {smite && <div className="k-chips"><Toggle on={smiting} onClick={() => toggle(!smiting)}>Smite: pay 2 mana for 2 more dice</Toggle></div>}
      <DiceChooser pool={full} kinds={kinds} value={dice} onChange={setDice} />
      {predict && <PredictInput value={guess} onChange={setGuess} />}
    </Popup>
  );
}

type Die = KinBattleSide["dice"][number];
const FaceIcons = ({ kind, face }: Die) => <>{faceIcons(kind, face).map((icon, index) => <Icon key={index} id={icon} size={17} />)}</>;

// The six sides of a rolling die: front, back, right, left, top and bottom.
const SIDES = ["", "rotateY(180deg)", "rotateY(90deg)", "rotateY(-90deg)", "rotateX(90deg)", "rotateX(-90deg)"];

function Dice({ dice, rolling }: { dice: Die[]; rolling: number[] }) {
  return <p className="k-dice">
    {dice.map((die, index) => {
      const icons = faceIcons(die.kind, die.face);
      const text = `${DICE_NAMES[die.kind]} die, face ${die.face}: ${icons.length > 0 ? icons.map(icon => ICON_NAMES[icon]).join(", ") : "blank"}`;
      return <span key={index} className={`k-die face die-${die.kind}`} role="img" aria-label={text} title={text}>
        {rolling.includes(index)
          ? <span className="k-cube" data-die={index}>{rollingFaces(die.face).map((face, side) => <i key={side} style={{ transform: `${SIDES[side]} translateZ(21px)` }}><FaceIcons kind={die.kind} face={face} /></i>)}</span>
          : <><small aria-hidden="true">{die.face}</small><FaceIcons {...die} /></>}
      </span>;
    })}
    {dice.length === 0 && <span className="k-note">No dice</span>}
  </p>;
}

// The way of a die over the table, thrown from `from` pixels to the side. It grows instead of fading in: fading would make the cube flat.
function tumble(from: number): Keyframe[] {
  const spin = [500 + Math.random() * 500, 600 + Math.random() * 400];
  return Array.from({ length: 25 }, (_, step) => {
    const t = step / 24, left = (1 - t) ** 3, size = Math.min(1, t * 6);
    return {
      transform: `translate(${from * left}px, ${-Math.abs(Math.sin(t * Math.PI * 2.5)) * 46 * (1 - t)}px) rotateX(${left * spin[0]}deg) rotateY(${left * spin[1]}deg) rotateZ(${left * 120}deg) scale3d(${size}, ${size}, ${size})`
    };
  });
}

// The dice of the last battle that this page has shown rolling, so that they are thrown only once. Dice that were rolled again are thrown again.
const thrown = { attacker: { battle: "", dice: [] as string[] }, defender: { battle: "", dice: [] as string[] } };
const TUMBLE_MS = 760, THROW_MS = 700;

// Which dice are still rolling, for the side whose element is `host`.
function useRoll(role: keyof typeof thrown, battle: string, dice: Die[]) {
  const host = useRef<HTMLElement>(null);
  const faces = dice.map(die => `${die.kind}-${die.face}`);
  const key = `${battle} ${faces.join()}`;
  const fresh = () => !motionRate() ? [] : faces.flatMap((face, index) => thrown[role].battle === battle && thrown[role].dice[index] === face ? [] : [index]);
  const [roll, setRoll] = useState(() => ({ key, left: fresh() }));
  // Other dice than in the last render: decide at once what rolls, so that the result never shows first.
  if (roll.key !== key) setRoll({ key, left: fresh() });
  useLayoutEffect(() => {
    const shown = () => { thrown[role] = { battle, dice: faces }; };
    const cubes = [...host.current?.querySelectorAll("[data-die]") ?? []];
    const late = role === "defender" ? 420 : 0;
    return play(cubes.map((element, order) => ({
      element, ms: TUMBLE_MS, delay: late + order * Math.min(90, THROW_MS / cubes.length), frames: tumble(role === "attacker" ? -220 : 220),
      then: () => setRoll(current => current.key === key ? { key, left: current.left.filter(index => index !== Number(element.getAttribute("data-die"))) } : current)
    })), shown);
  }, [key]);
  return { host, rolling: roll.left };
}

function Side({ role, battle, side, names, world, done }: { role: "attacker" | "defender"; battle: string; side: KinBattleSide; names: Names; world: KinWorld; done?: boolean }) {
  const kin = kinOfPlayer(world, side.player);
  const { host, rolling } = useRoll(role, battle, side.dice);
  // While dice roll the totals count up; at the end they are those of the game, which also know cards and characters.
  const landed = side.dice.filter((_, index) => !rolling.includes(index)).flatMap(die => faceIcons(die.kind, die.face));
  const total = (icon: DiceIcon, end: number) => rolling.length === 0 ? end : Math.min(end, landed.filter(entry => entry === icon).length);
  return (
    <section className="k-side k-roll" ref={host}>
      <header style={cssVars({ "--face": side.player === CITY_STATES ? CITY_STATES_COLOR : kinColor(kin), "--ink": kinInk(kin) })}><h3>{role === "attacker" ? "Attacker" : "Defender"}</h3><span>{names[side.player] ?? side.player}</span></header>
      <p className="k-note">General: {side.general ? characterName(side.general) : "none"} ({side.pool.general}) · army {side.pool.army}{side.pool.garrison ? ` · garrison ${side.pool.garrison}` : ""}</p>
      <Dice dice={side.dice} rolling={rolling} />
      <p className="k-sum">
        <span title="Hits"><Icon id="hit" size={26} label="Hits" /><b>{total("hit", side.hits)}</b></span>
        <span title="Blocks"><Icon id="block" size={26} label="Blocks" /><b>{total("block", side.blocks)}</b></span>
        <span title="Self hits"><Icon id="self-hit" size={26} label="Self hits" /><b>{total("self-hit", side.selfHits)}</b></span>
        <span title="Ambush"><Icon id="ambush" size={26} label="Ambush" /><b>{total("ambush", side.ambush)}</b></span>
      </p>
      {done && <p className="k-outcome"><strong>{side.unblocked}</strong> unblocked hit{side.unblocked === 1 ? "" : "s"} taken</p>}
    </section>
  );
}

const battleKey = (report: KinBattleReport) => [report.id, report.tile, report.attacker.player, report.defender.player].join();

// One popup for every pending battle decision. Only the owner can answer; the dice rolled so far are shown to all.
export function ReactionPanel({ reaction, round, world, userId, names, onAnswer }: { reaction: KinReaction; round?: KinBattle["round"]; world: KinWorld; userId: string; names: Names; onAnswer: (choices: string[]) => void }) {
  const [picked, setPicked] = useState<string[]>([]);
  const mine = reaction.owner === userId;
  // Oxylium: basic resources, where the same one can be chosen more than once.
  const amounts = reaction.kind === "oxylium";
  const count = (id: string) => picked.filter(entry => entry === id).length;
  const setCount = (id: string, amount: number) => setPicked(current => [...current.filter(entry => entry !== id), ...Array<string>(amount).fill(id)]);
  const toggle = (id: string) => setPicked(current => current.includes(id) ? current.filter(entry => entry !== id) : reaction.max === 1 ? [id] : current.length < reaction.max ? [...current, id] : current);
  // Without an owner, who may respond is a secret.
  const waiting = reaction.owner ? `Waiting for ${names[reaction.owner] ?? reaction.owner}` : reaction.title;
  return (
    <Popup title={reaction.title} sub={mine ? "Your decision" : reaction.owner ? waiting : undefined} tone="control" attention={mine} aside={mine ? "Choose" : reaction.owner ? waiting : "Please wait"} width={round ? 860 : 680}
      footer={mine && <Btn primary off={picked.length < reaction.min && `Choose ${reaction.min} first`} disabled={picked.length > reaction.max} onClick={() => { onAnswer(picked); setPicked([]); }}>{picked.length === 0 && reaction.min === 0 ? "Decline" : "Confirm"}</Btn>}>
      {round && <div className="k-sides"><Side role="attacker" battle={battleKey(round.report)} side={round.report.attacker} names={names} world={world} /><Side role="defender" battle={battleKey(round.report)} side={round.report.defender} names={names} world={world} /></div>}
      <p>{reaction.owner ? reaction.text : "The game goes on in a moment."}</p>
      {mine && amounts && <>
        <PickedSlots picked={Object.fromEntries(reaction.options.map(option => [option.id, count(option.id)]))} needed={reaction.max} />
        <div className="k-res-row">{reaction.options.map(option => <ResourceTile key={option.id} id={option.id} value={count(option.id)} max={reaction.max} label={`Reclaim ${option.id}`} onChange={value => setCount(option.id, value)} />)}</div>
      </>}
      {mine && !amounts && reaction.options.length > 0 && <Choices label={reaction.max > 1 ? `Choose up to ${reaction.max}` : "Choose one"} options={reaction.options} value={picked} onChange={toggle} />}
    </Popup>
  );
}

// The defender may tap a Control character as their general, then chooses the dice. Znort's Cowardly lets them flee instead.
export function DefendPanel({ battle, names, onConfirm, onFlee }: { battle: KinBattle; names: Names; onConfirm: (general: string | null, dice: KinDiceChoice, smite: boolean, predict?: number, plea?: boolean, counterattack?: boolean) => void; onFlee: (tile: number) => void }) {
  const [general, setGeneral] = useState<KinMoveSource | null>(null);
  const [pleading, setPleading] = useState(false);
  const [counter, setCounter] = useState(false);
  const [guess, setGuess] = useState("");
  const [smiting, setSmiting] = useState(false);
  const [fleeTile, setFleeTile] = useState("");
  const poolFor = (source: KinMoveSource | null, smite: boolean) => (source?.power ?? 0) + (smite ? 2 : 0) + battle.base.army + battle.base.garrison;
  const pool = poolFor(general, smiting);
  const [dice, setDice] = useState<KinDiceChoice>(startDice(pool));
  const choose = (next: KinMoveSource | null, smite = false) => { setGeneral(next); setSmiting(smite); setDice(startDice(poolFor(next, smite))); };
  const total = battle.dice.reduce((sum, kind) => sum + (dice[kind] ?? 0), 0);
  const flee = battle.flee?.tiles ?? [];
  return (
    <Popup title={`${names[battle.attacker] ?? battle.attacker} attacks you!`} sub={`Battle on ${tileLabel(battle.tile)}`} tone="control" aside="Defend" footer={<>
      {flee.length > 0 && <Btn off={fleeTile === "" && "Choose a tile to flee to first"} onClick={() => onFlee(Number(fleeTile))}>Flee (taps Znort)</Btn>}
      <Btn primary off={diceOff(total, pool)} onClick={() => onConfirm(general?.id ?? null, dice, smiting, general?.id === "liangzhuge" && guess !== "" ? Number(guess) : undefined, general?.id === "qumono" && pleading, counter)}>Defend</Btn>
    </>}>
      <Choices label="Your general" value={general?.id ?? ""} options={[{ id: "", label: "No general" }, ...battle.generals.map(source => ({ id: source.id, label: `${source.name} · ${source.power}` }))]} onChange={id => choose(battle.generals.find(source => source.id === id) ?? null)} />
      <p className="k-note">Tap a Control character to add its power. A general can be taken hostage.</p>
      <Pool total={pool} parts={[["army", "army", battle.base.army], ["garrison", "garrison", battle.base.garrison], ["power", "general", general?.power ?? 0], ["mana", "Smite", smiting ? 2 : 0]]} />
      {battle.smite && general?.id === "barendam" && <div className="k-chips"><Toggle on={smiting} onClick={() => choose(general, !smiting)}>Smite: pay 2 mana for 2 more dice</Toggle></div>}
      {pool > 0 && <DiceChooser pool={pool} kinds={battle.dice} value={dice} onChange={setDice} />}
      {battle.predict && general?.id === "liangzhuge" && <PredictInput value={guess} onChange={setGuess} />}
      {battle.plea && general?.id === "qumono" && <div className="k-chips"><Toggle on={pleading} onClick={() => setPleading(!pleading)}>Merciful Plea: pay 2 mana; the attacker pays 2 gold or cancels</Toggle></div>}
      {battle.counterattack && <section><h4 className="k-caps">Secret · only you see this</h4><div className="k-chips"><Toggle on={counter} onClick={() => setCounter(!counter)}>Play Counterattack: the attacking army loses 3 strength before the dice are rolled</Toggle></div></section>}
      {flee.length > 0 && <Choices label="Znort can flee to" value={fleeTile} options={flee.map(tile => ({ id: String(tile), label: capitalize(tileLabel(tile)) }))} onChange={setFleeTile} />}
    </Popup>
  );
}
const armies = (count: number) => `${count} ${count === 1 ? "army" : "armies"}`;
const capitalize = (text: string) => text[0].toUpperCase() + text.slice(1);

// The result of the last battle, until it is closed. It opens for the players who fought.
export function BattleReport({ report, world, names, userId, onClose }: { report: KinBattleReport; world: KinWorld; names: Names; userId: string; onClose: () => void }) {
  const lines = [
    ...(report.disbanded.length > 0 ? [`${armies(report.disbanded.length)} disbanded`] : []),
    ...(report.weakened.length > 0 ? [`${armies(report.weakened.length)} lost strength`] : []),
    ...(report.destroyed ? [`Destroyed building: ${cardDef(report.destroyed)?.name ?? report.destroyed}`] : []),
    ...report.hostages.map(id => `Hostage taken: ${characterName(id)}`)
  ];
  return (
    <Popup title="Battle result" sub={`${names[report.attacker.player] ?? "?"} attacked ${names[report.defender.player] ?? "?"}`} tone="control" width={860} onClose={onClose} footer={<Btn primary onClick={onClose}>{[report.attacker.player, report.defender.player].includes(userId) ? "Continue" : "Close"}</Btn>}>
      {report.immediate
        ? <p>{names[report.attacker.player]} destroyed an undefended building: no dice were needed.</p>
        : <div className="k-sides"><Side role="attacker" battle={battleKey(report)} side={report.attacker} names={names} world={world} done /><Side role="defender" battle={battleKey(report)} side={report.defender} names={names} world={world} done /></div>}
      {lines.length > 0 && <ul className="k-list k-outcome">{lines.map(line => <li key={line}>{line}</li>)}</ul>}
    </Popup>
  );
}
