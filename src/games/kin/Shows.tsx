import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import { cardDef } from "./Cards";
import { kinColor, kinInk, PHASES } from "./colors";
import { LawCard, lawName } from "./Council";
import { tileCenter } from "./geometry";
import { iconUrl, RESOURCE_ICON } from "./icons";
import { characterName } from "./labels";
import { isShow, isStage, SHOW_MS, type Moment } from "./moments";
import { motionRate, perform } from "./motion";
import { onTags } from "./tags";
import { TacticCard } from "./Tactics";
import { into, mix, out, over, plain, type Timeline } from "./timeline";
import type { KinGoods, KinInfo, KinItem, KinWorld } from "./types";
import { cssVars, Icon } from "./ui";
import type { Moments } from "./useMoments";
import type { Tag } from "./world3d/cue";

// What plays over the page: cards, barters, treaties, councils and phases, one after the other. Nothing here catches clicks, and a click ends all of it.

interface Shared { world: KinWorld; names: Record<string, string>; kinOf: (player: string) => KinInfo | undefined; userId: string }
type Spot = [x: number, y: number];
interface Room { layer: HTMLElement; middle: Spot; width: number; height: number; spotOf: (selector: string) => Spot | null }

const LONG_QUEUE = 6;

// Puts an element with its middle on a spot of the layer.
const put = (element: HTMLElement, [x, y]: Spot, { size = 1, turn = 0, seen = 1, more = "" } = {}) => {
  element.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) rotate(${turn}deg) scale(${Math.max(size, 0.001)}) ${more}`;
  element.style.opacity = `${seen}`;
};
const between = (a: Spot, b: Spot, t: number): Spot => [mix(a[0], b[0], t), mix(a[1], b[1], t)];

function roomOf(layer: HTMLElement): Room {
  const box = layer.getBoundingClientRect();
  return {
    layer, width: box.width, height: box.height, middle: [box.width / 2, box.height / 2 - 8],
    spotOf: selector => {
      const at = document.querySelector(selector)?.getBoundingClientRect();
      return at && at.width > 0 ? [at.left - box.left + at.width / 2, at.top - box.top + at.height / 2] : null;
    }
  };
}
const plateOf = (player: string) => `.kin-main-right li[data-player="${CSS.escape(player)}"]`;

// The place on the layer of something that is `height` above the middle of a tile.
function tileSpot(layer: HTMLElement, tile: number, height = 0): Spot | null {
  const boards = document.querySelectorAll<SVGSVGElement>("svg[data-world]"), svg = boards[boards.length - 1], matrix = svg?.getScreenCTM();
  if (!matrix) return null;
  const [x, y] = tileCenter(tile), box = layer.getBoundingClientRect();
  return [matrix.a * x + matrix.e - box.left, matrix.d * (y - height * 0.6) + matrix.f - box.top];
}

// Runs an animation of an element for as long as it is on the page.
function usePerformance(ref: RefObject<HTMLElement | null>, build: (time: Timeline, element: HTMLElement, room: Room, fit: number) => void, done: () => void) {
  useLayoutEffect(() => {
    const element = ref.current, layer = element?.closest<HTMLElement>(".k-shows");
    if (!element || !layer) return done();
    const room = roomOf(layer);
    const fit = Math.min(1, (room.height - 24) / element.offsetHeight, (room.width - 16) / element.offsetWidth);
    return perform(time => build(time, element, room, fit), done);
  }, []);
}
const appear = (time: Timeline, element: HTMLElement, room: Room, fit: number) => {
  put(element, room.middle, { seen: 0 });
  return time.add(0, 260, t => put(element, room.middle, { size: fit * mix(0.7, 1, t), seen: Math.min(1, t * 1.6) }), over);
};
const vanish = (time: Timeline, at: number, element: HTMLElement, room: Room, fit: number) =>
  time.add(at, 200, t => put(element, room.middle, { size: fit * mix(1, 0.92, t), seen: 1 - t }), into);

const colors = (kin: KinInfo | undefined): CSSProperties => cssVars({ "--kin": kinColor(kin), "--on": kinInk(kin) });

type Of<K extends Moment["kind"]> = Extract<Moment, { kind: K }>;
interface ShowProps<K extends Moment["kind"]> extends Shared { moment: Of<K>; done: () => void }

function PhaseShow({ moment, done }: ShowProps<"phase">) {
  const ref = useRef<HTMLDivElement>(null);
  usePerformance(ref, (time, element, room) => {
    const hex = document.querySelector<HTMLElement>(".k-phase.now");
    const y = (room.spotOf(".k-top")?.[1] ?? 60) + 90;
    put(element, [room.middle[0], y], { seen: 0 });
    time.add(0, SHOW_MS.phase, t => put(element, [room.middle[0], y], { size: over(Math.min(1, t * 5)), seen: t > 0.85 ? (1 - t) / 0.15 : Math.min(1, t * 8) }), plain);
    if (hex) time.add(0, 420, t => { hex.style.rotate = t === 1 ? "" : `${t * 360}deg`; });
  }, done);
  return <div ref={ref} className="k-tag k-slab big">{PHASES.find(phase => phase.id === moment.phase)?.name} phase</div>;
}

function CardShow({ moment, world, userId, done }: ShowProps<"card">) {
  const ref = useRef<HTMLDivElement>(null);
  const { id, by, against } = moment.card;
  const card = world.tacticsList?.find(entry => entry.id === id) ?? world.subterfugeList?.find(entry => entry.id === id);
  usePerformance(ref, (time, element, room, fit) => {
    const from = (by === userId ? room.spotOf('.k-tab[data-tab="tactics"]') : null) ?? room.spotOf(plateOf(by)) ?? [room.width - 60, room.height - 30];
    const target = (moment.tile === null ? null : tileSpot(room.layer, moment.tile, 12)) ?? room.spotOf(plateOf(against ?? by)) ?? room.middle;
    put(element, from, { seen: 0 });
    time.add(0, 480, t => {
      const [x, y] = between(from, room.middle, t);
      put(element, [x, y - Math.sin(t * Math.PI) * 60], { size: fit * mix(0.2, 1, t), turn: mix(30, 0, t), more: `rotateY(${(1 - t) * 180}deg)` });
    }, out);
    time.add(1380, 360, t => put(element, between(room.middle, target, t), { size: fit * mix(1, 0.1, t), turn: t * 25, seen: t > 0.9 ? 0 : 1 }), into);
  }, done);
  return card ? <div ref={ref}><TacticCard card={card} type={world.subterfugeList?.includes(card) ? "subterfuge" : "tactics"} /></div> : null;
}

function CounterShow({ world, done }: ShowProps<"counter">) {
  const ref = useRef<HTMLDivElement>(null);
  const card = world.subterfugeList?.find(entry => entry.id === "counterattack");
  usePerformance(ref, (time, element, room, fit) => {
    const spot: Spot = [Math.max(110, room.middle[0] - room.width * 0.22), room.middle[1]];
    put(element, spot, { seen: 0 });
    time.add(570, 280, t => put(element, spot, { size: fit * mix(2.6, 1, t), turn: mix(24, -6, t), seen: Math.min(1, t * 2) }), into);
    time.add(850, 260, t => { room.layer.style.translate = t === 1 ? "" : `${Math.sin(t * 40) * 8 * (1 - t)}px ${Math.cos(t * 33) * 8 * (1 - t)}px`; }, plain);
    time.add(1670, 260, t => put(element, spot, { size: fit * mix(1, 0.6, t), turn: -6, seen: 1 - t }), into);
  }, done);
  return card ? <div ref={ref}><TacticCard card={card} type="subterfuge" /></div> : null;
}

function Goods({ goods, treaties }: { goods: KinGoods; treaties: string[] }) {
  return <>
    {Object.entries(goods.resources).filter(([, count]) => count > 0).flatMap(([id, count]) => Array.from({ length: Math.min(count, 8) }, (_, i) =>
      <span key={`${id}${i}`} className="lot"><Icon id={RESOURCE_ICON[id] ?? id} size={40} />{i === 7 && count > 8 && <b>{count}</b>}</span>))}
    {goods.characters.map(id => <span key={id} className="lot name"><Icon id="character" size={26} />{characterName(id)}</span>)}
    {treaties.map((id, i) => <span key={`${id}${i}`} className="lot name"><Icon id="treaty" size={26} />{cardDef(id)?.name ?? "Treaty"}</span>)}
  </>;
}

function BarterShow({ moment: { offer }, world, names, kinOf, done }: ShowProps<"barter">) {
  const ref = useRef<HTMLDivElement>(null);
  usePerformance(ref, (time, element, room, fit) => {
    appear(time, element, room, fit);
    const [left, right] = [...element.querySelectorAll<HTMLElement>(".lots")];
    const wide = right.parentElement!.offsetLeft - left.parentElement!.offsetLeft;
    const lots = [...[...left.children].map(lot => [lot, 1] as const), ...[...right.children].map(lot => [lot, -1] as const)] as [HTMLElement, number][];
    const each = Math.min(70, 500 / Math.max(1, lots.length));
    lots.forEach(([lot, way], i) => {
      lot.style.position = "relative";
      const spin = lot.classList.contains("name") ? 0 : 360;
      time.add(560 + i * each, 620, t => { lot.style.transform = `translate(${way * wide * t}px, ${-way * Math.sin(t * Math.PI) * 54}px) rotate(${way * t * spin}deg)`; });
    });
    vanish(time, SHOW_MS.barter - 200, element, room, fit);
  }, done);
  const side = (player: string, goods: KinGoods, giver: "from" | "to") => <section style={colors(kinOf(player))}><b>{names[player]}</b>
    <div className="lots"><Goods goods={goods} treaties={[...goods.treaties.map(id => world.items.find(item => item.id === id)?.def ?? ""), ...offer.mint.filter(entry => entry.giver === giver).map(entry => entry.def)]} /></div></section>;
  return <div ref={ref} className="k-box k-slab"><h2>Barter</h2><div className="pair">{side(offer.from, offer.give, "from")}{side(offer.to, offer.take, "to")}</div></div>;
}

const plural = (treaties: KinItem[]) => treaties.length > 1 ? `, and ${treaties.length - 1} more` : "";
const Deed = ({ treaties, names }: { treaties: KinItem[]; names: Record<string, string> }) => {
  const [first] = treaties, name = cardDef(first.def)?.name ?? "Treaty";
  return <div className="paper"><h3>{name}</h3><p>From {names[first.giver ?? ""] ?? "?"} to {names[first.owner ?? ""] ?? "?"}{plural(treaties)}</p><span className="seal" /></div>;
};

function SignShow({ moment: { treaties }, names, done }: ShowProps<"sign">) {
  const ref = useRef<HTMLDivElement>(null);
  usePerformance(ref, (time, element, room, fit) => {
    const seal = element.querySelector<HTMLElement>(".seal")!, [x, y] = room.middle;
    const holder = room.spotOf(plateOf(treaties[0].owner ?? "")) ?? [room.width - 40, 100];
    put(element, [-240, y], { seen: 0 });
    seal.style.opacity = "0";
    time.add(0, 420, t => put(element, [mix(-240, x, t), y], { turn: mix(-24, -2, t), size: fit }), out);
    time.add(550, 260, t => { seal.style.opacity = `${Math.min(1, t * 3)}`; seal.style.transform = `scale(${mix(3.4, 1, t)}) rotate(${mix(40, -8, t)}deg)`; }, into);
    time.add(811, 240, t => {
      const hit = Math.sin(t * Math.PI);
      put(element, [x, y + hit * 7], { turn: -2, size: fit * (1 - hit * 0.035) });
      seal.style.transform = `scale(${1 + hit * 0.13}) rotate(-8deg)`;
    }, plain);
    time.add(SHOW_MS.sign - 420, 420, t => put(element, between(room.middle, holder, t), { turn: mix(-2, 10, t), size: fit * mix(1, 0.12, t), seen: t > 0.85 ? (1 - t) * 6 : 1 }), into);
  }, done);
  return <div ref={ref} className="k-deed"><Deed treaties={treaties} names={names} /></div>;
}

const ZIGZAG = Array.from({ length: 11 }, (_, i) => `${50 + (i % 2 ? 4 : -4) + Math.sin(i * 2.2) * 2}% ${i * 10}%`).join(",");
function TearShow({ moment: { treaties }, names, done }: ShowProps<"tear">) {
  const ref = useRef<HTMLDivElement>(null);
  usePerformance(ref, (time, element, room, fit) => {
    const [left, right] = [...element.children] as HTMLElement[], [x, y] = room.middle;
    left.style.clipPath = `polygon(-5% -5%, ${ZIGZAG}, -5% 105%)`;
    right.style.clipPath = `polygon(105% -5%, ${ZIGZAG}, 105% 105%)`;
    left.style.transformOrigin = "0% 100%";
    right.style.transformOrigin = "100% 100%";
    appear(time, element, room, fit);
    time.add(520, 260, t => put(element, [x + Math.sin(t * 60) * 5 * (t === 1 ? 0 : 1), y], { size: fit }), plain);
    time.add(781, 300, t => { left.style.transform = `translateX(${-t * 26}px) rotate(${-t * 7}deg)`; right.style.transform = `translateX(${t * 26}px) rotate(${t * 7}deg)`; }, out);
    time.add(SHOW_MS.tear - 620, 620, t => {
      left.style.transform = `translate(${-26 - t * 60}px, ${t * 420}px) rotate(${-7 - t * 40}deg)`;
      right.style.transform = `translate(${26 + t * 60}px, ${t * 470}px) rotate(${7 + t * 46}deg)`;
      element.style.opacity = `${1 - t}`;
    }, into);
  }, done);
  return <div ref={ref} className="k-deed"><Deed treaties={treaties} names={names} /><Deed treaties={treaties} names={names} /></div>;
}

function CouncilShow({ moment: { result }, world, names, kinOf, done }: ShowProps<"council">) {
  const ref = useRef<HTMLDivElement>(null);
  const laws = world.lawList ?? [], votes = result.votes ?? [];
  usePerformance(ref, (time, element, room) => {
    const [box, scroll] = [...element.children] as HTMLElement[];
    const fitOf = (part: HTMLElement) => Math.min(1, (room.height - 24) / part.offsetHeight, (room.width - 16) / part.offsetWidth);
    const wide = fitOf(box), tall = fitOf(scroll);
    put(element, [0, 0]);
    element.style.transform = "none";
    put(scroll, room.middle, { seen: 0 });
    appear(time, box, room, wide);
    const chips = [...box.querySelectorAll<HTMLElement>("[data-votes]")].sort((a, b) => Number(a.dataset.turn) - Number(b.dataset.turn));
    const each = Math.min(200, 1300 / Math.max(1, chips.length)), totals: Record<string, number> = {};
    const lawBox = (law: string) => box.querySelector<HTMLElement>(`[data-law="${CSS.escape(law)}"]`);
    let at = 300;
    for (const chip of chips) {
      const law = chip.dataset.to!, count = Number(chip.dataset.votes);
      chip.style.opacity = "0";
      time.add(at, 300, t => { chip.style.transform = `translateY(${(1 - t) * -50}px) rotateY(${(1 - t) * 270}deg)`; chip.style.opacity = `${Math.min(1, t * 2)}`; }, out);
      time.call(at + 240, () => {
        totals[law] = (totals[law] ?? 0) + count;
        const total = lawBox(law)?.querySelector("strong");
        if (total) total.textContent = `${totals[law]}`;
      });
      at += each;
    }
    const chosen = Math.max(at + 350, 1500), won = result.enacted ? lawBox(result.enacted) : null;
    time.add(chosen, 420, t => {
      for (const law of box.querySelectorAll<HTMLElement>("[data-law]")) if (law !== won) law.style.opacity = `${1 - t * 0.65}`;
      if (won) { won.style.scale = `${1 + Math.sin(t * Math.PI) * 0.08}`; won.style.outlineWidth = `${t * 5}px`; }
    });
    const gone = time.add(chosen + 750, 180, t => put(box, room.middle, { size: wide * mix(1, 0.92, t), seen: 1 - t }), into);
    if (!won) return;
    const paper = scroll.querySelector<HTMLElement>(".paper-roll")!;
    paper.style.height = "";
    const height = paper.offsetHeight;
    paper.style.height = "0px";
    time.add(gone, 200, t => put(scroll, room.middle, { size: tall * mix(0.6, 1, t), seen: t }), over);
    time.add(gone + 200, 520, t => { paper.style.height = `${height * t}px`; }, out);
    time.add(gone + 1700, 260, t => put(scroll, [room.middle[0], mix(room.middle[1], -80, t)], { size: tall * mix(1, 0.4, t), seen: 1 - t }), into);
  }, done);
  return <div ref={ref} className="k-council-show">
    <div className="k-box k-slab"><h2>Council</h2><div className="laws">{result.laws.map(law => <div key={law} className="law" data-law={law}><strong>0</strong><h3>{lawName(laws, law)}</h3>
      <div className="votes">{votes.flatMap((vote, turn) => vote.law === law ? [<i key={turn} data-votes={vote.count} data-to={law} data-turn={turn} style={colors(kinOf(vote.voter))}><span>{names[vote.voter]?.[0]}</span>{vote.count}</i>] : [])}</div></div>)}</div></div>
    <div className="k-scroll"><div className="roll" /><div className="paper-roll">{result.enacted && <LawCard id={result.enacted} laws={laws} />}</div><div className="roll" /></div>
  </div>;
}

// Goods pop out of the tile and fly to the resources of their owner. It does not wait for the others.
function HarvestShow({ moment: { player, tile, resource, count, total }, done }: ShowProps<"harvest">) {
  const ref = useRef<HTMLDivElement>(null);
  usePerformance(ref, (time, element, room) => {
    element.style.transform = "none";
    const purse = document.querySelector<HTMLElement>(`.k-purse[data-player="${CSS.escape(player)}"] li[data-resource="${resource}"]`), counter = purse?.querySelector("b");
    const target = (purse && room.spotOf(`.k-purse li[data-resource="${resource}"]`)) ?? room.spotOf(plateOf(player));
    const from = tileSpot(room.layer, tile, 2);
    if (!from || !target) { element.style.display = "none"; return; }
    if (counter) counter.textContent = `${total - count}`;
    ([...element.children] as HTMLElement[]).forEach((good, i) => {
      const at = i * 130, start: Spot = [from[0] + (i - (count - 1) / 2) * 22, from[1]], high: Spot = [start[0], start[1] - 34];
      put(good, start, { seen: 0 });
      time.add(at, 280, t => put(good, [start[0], start[1] - 34 * t], { size: t }), over);
      time.add(at + 281, 520, t => {
        const [x, y] = between(high, target, t);
        put(good, [x, y - Math.sin(t * Math.PI) * 60], { size: mix(1, 0.8, t), turn: t * 200, seen: t === 1 ? 0 : 1 });
      });
      if (counter && purse) {
        // Something else may have changed the number in the meantime; then it is left alone.
        time.call(at + 801, () => { if (counter.textContent === `${total - count + i}`) counter.textContent = `${total - count + i + 1}`; });
        time.add(at + 802, 220, t => { purse.style.scale = t === 1 ? "" : `${1 + Math.sin(t * Math.PI) * 0.35}`; }, plain);
      }
    });
  }, done);
  return <div ref={ref}>{Array.from({ length: count }, (_, i) => <img key={i} className="k-fly" src={iconUrl(RESOURCE_ICON[resource] ?? resource)} alt="" />)}</div>;
}

function TagShow({ tag, done }: { tag: Tag; done: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  usePerformance(ref, (time, element, room) => {
    put(element, [0, 0], { seen: 0 });
    time.add(0, tag.ms, t => {
      const spot = tileSpot(room.layer, tag.tile, tag.height + out(t) * 9);
      if (spot) put(element, spot, { size: Math.min(1, t * 6), seen: t > 0.8 ? (1 - t) * 5 : 1 });
    }, plain);
  }, done);
  return <div ref={ref} className="k-tag k-slab">{tag.icon && <Icon id={tag.icon} size={28} />}{tag.text}</div>;
}

function Show({ moment, ...rest }: Shared & { moment: Moment; done: () => void }) {
  switch (moment.kind) {
    case "phase": return <PhaseShow moment={moment} {...rest} />;
    case "card": return <CardShow moment={moment} {...rest} />;
    case "counter": return <CounterShow moment={moment} {...rest} />;
    case "barter": return <BarterShow moment={moment} {...rest} />;
    case "sign": return <SignShow moment={moment} {...rest} />;
    case "tear": return <TearShow moment={moment} {...rest} />;
    case "council": return <CouncilShow moment={moment} {...rest} />;
    case "harvest": return <HarvestShow moment={moment} {...rest} />;
    default: return null;
  }
}

interface Entry { key: string; moment: Moment }
// `quiet` leaves out the name of the phase, for who sees it on the banner of their own turn. While `hold` is on, everything waits.
export function Shows({ moments, quiet, hold, onBusy, ...shared }: Shared & { moments: Moments; quiet: boolean; hold: boolean; onBusy: (busy: boolean) => void }) {
  // Moments from before this page was opened are not shown.
  const seen = useRef(moments.id);
  const [queue, setQueue] = useState<Entry[]>([]);
  const [loose, setLoose] = useState<Entry[]>([]);
  const [tags, setTags] = useState<{ key: number; tag: Tag }[]>([]);
  const tagCount = useRef(0);

  useLayoutEffect(() => {
    if (moments.id === seen.current) return;
    seen.current = moments.id;
    if (!motionRate()) return;
    const entries = moments.list.map((moment, i) => ({ key: `${moments.id}-${i}`, moment })).filter(({ moment }) => isShow(moment) && !isStage(moment) && !(quiet && moment.kind === "phase"));
    const waiting = entries.filter(entry => entry.moment.kind !== "harvest"), free = entries.filter(entry => entry.moment.kind === "harvest");
    if (waiting.length) setQueue(current => [...current, ...waiting].slice(-LONG_QUEUE));
    if (free.length) setLoose(current => [...current, ...free]);
  }, [moments]);
  useEffect(() => onTags(tag => setTags(current => [...current, { key: tagCount.current++, tag }])), []);

  const busy = queue.length > 0;
  useLayoutEffect(() => { onBusy(busy); }, [busy]);
  // A click does not only end what is shown now, but also what would have come after it.
  useEffect(() => {
    if (!busy || hold) return;
    const skip = () => { setQueue([]); };
    window.addEventListener("pointerdown", skip, true);
    window.addEventListener("keydown", skip, true);
    return () => { window.removeEventListener("pointerdown", skip, true); window.removeEventListener("keydown", skip, true); };
  }, [busy, hold]);

  const now = hold ? undefined : queue[0];
  return <div className="k-shows" aria-hidden="true">
    {now && <Show key={now.key} moment={now.moment} {...shared} done={() => setQueue(current => current.filter(entry => entry.key !== now.key))} />}
    {loose.map(({ key, moment }) => <Show key={key} moment={moment} {...shared} done={() => setLoose(current => current.filter(entry => entry.key !== key))} />)}
    {tags.map(({ key, tag }) => <TagShow key={key} tag={tag} done={() => setTags(current => current.filter(entry => entry.key !== key))} />)}
  </div>;
}
