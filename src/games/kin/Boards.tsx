import type { ReactNode } from "react";
import { cardDef, GameCard, ItemCard, technologyCategory, unlockedBy, type CardPick } from "./Cards";
import { CARDS } from "./cards.data";
import { INK, PHASES, TECHNOLOGY_COLORS, WHITE } from "./colors";
import { LAW_TRACKS, LawCard } from "./Council";
import { ACTION_KEYS } from "./hotkeys";
import { cssVars } from "./ui";
import type { KinItem, KinWorld } from "./types";

type Names = Record<string, string>;
interface BoardProps { world: KinWorld; names: Names; pick?: CardPick }

// A strip on a board: its name on the left, its cards next to it. A muted strip is not in play now.
function Track({ title, sub, color, ink = WHITE, muted, children }: { title: string; sub?: string; color: string; ink?: string; muted?: boolean; children: ReactNode }) {
  return <section className={`k-strip ${muted ? "muted" : ""}`} style={cssVars({ "--track": color, "--ink": ink })} aria-label={title}>
    <header><h3>{title}</h3>{sub && <p>{sub}</p>}</header>
    <div className="k-strip-cards">{children}</div>
  </section>;
}

const inCourt = (item: KinItem) => item.zone.startsWith("court:");

export function PhaseBoard({ world, names, pick, current }: BoardProps & { current?: string }) {
  const card = (item: KinItem) => <ItemCard key={item.id} item={item} kins={world.kins} kinPicks={world.kinPicks} names={names} pick={pick} hotkey={ACTION_KEYS[item.def]} />;
  const isEvent = (item: KinItem) => { const def = cardDef(item.def); return def?.kind === "event" || def?.form === "event"; };
  const isAction = (item: KinItem) => { const def = cardDef(item.def); return def?.kind === "action" || def?.form === "action"; };
  const onBoard = world.items.filter(item => item.zone === "board:phase");
  const lockedEvents = CARDS.filter(def => def.kind === "event" && !world.items.some(item => item.def === def.id)
    && world.items.some(item => item.zone === "board:research" && cardDef(item.def)?.grants?.includes(def.id)));
  const laws = world.lawList ?? (world.law ? [world.law] : []);
  return <div className="k-board">
    {PHASES.map(phase => <Track key={phase.id} title={phase.name} color={phase.track} ink={phase.ink} muted={!!current && phase.id !== current}>
      {phase.id === "event"
        ? <>{onBoard.filter(isEvent).map(card)}{lockedEvents.map(def => <GameCard key={def.id} def={def} kins={world.kins} disabledReason={`Requires ${unlockedBy(def.id)}`} />)}</>
        : <>{onBoard.filter(item => !isEvent(item) && cardDef(item.def)?.phase === phase.id).map(card)}
          {/* Chapter effects that hold for everybody, such as Demagogue. */}
          {phase.id === "control" && onBoard.filter(item => cardDef(item.def)?.kind === "chapter" && !cardDef(item.def)?.phase).map(card)}
          {world.items.filter(item => inCourt(item) && isAction(item) && cardDef(item.def)?.phase === phase.id).map(card)}</>}
    </Track>)}
    {world.kingdom
      ? LAW_TRACKS.map(track => <Track key={track.id} title={track.label} sub={world.kingdom![track.id].length === 0 ? "No laws enacted." : "Enacted laws"} color="#357f45">{world.kingdom![track.id].map(id => <LawCard key={id} id={id} laws={laws} />)}</Track>)
      : world.law && <Track title="Law" sub="This law is enacted." color="#357f45"><LawCard id={world.law.id} laws={laws} /></Track>}
  </div>;
}

export function BuildingBoard({ world, names, pick }: BoardProps) {
  const card = (item: KinItem) => <ItemCard key={item.id} item={item} kins={world.kins} kinPicks={world.kinPicks} names={names} pick={pick} />;
  const blueprints = world.items.filter(item => cardDef(item.def)?.kind === "blueprint" && (item.zone === "board:building" || inCourt(item)));
  const byTechnology = new Set(CARDS.flatMap(entry => entry.kind === "technology" ? entry.grants ?? [] : []));
  const inGame = new Set(world.items.filter(item => item.zone === "board:research").flatMap(item => cardDef(item.def)?.grants ?? []));
  const ofKin = (item: KinItem) => !!cardDef(item.def)?.kin;
  const technology = CARDS.filter(def => def.kind === "blueprint" && !def.kin && byTechnology.has(def.id));
  return <div className="k-board">
    <Track title="Public" sub="Every player can build these." color="#1d3f8f">{blueprints.filter(item => !ofKin(item) && !byTechnology.has(item.def)).map(card)}</Track>
    <Track title="Locked" sub="Grey until someone researches it." color="#3c5a92">{technology.map(def => {
      const known = blueprints.filter(item => item.def === def.id);
      return known.length > 0 ? known.map(card) : inGame.has(def.id) && <GameCard key={def.id} def={def} kins={world.kins} disabledReason={`Requires ${unlockedBy(def.id)}`} />;
    })}</Track>
    {blueprints.some(ofKin) && <Track title="Kin" sub="Only that Kin can build these." color="#2b3c68">{blueprints.filter(ofKin).map(card)}</Track>}
  </div>;
}

export function TechnologyBoard({ world, names, pick }: BoardProps) {
  const technologies = world.items.filter(item => cardDef(item.def)?.kind === "technology" && (item.zone === "board:public" || item.zone === "board:research" || inCourt(item)));
  return <div className="k-board">
    <p className="k-legend"><span><i className="grey" />Nobody knows it yet</span><span><i className="owned" />In the court of the Kin with this colour</span><span><i />Public: everybody knows it</span></p>
    {Object.entries(TECHNOLOGY_COLORS).map(([category, color]) => {
      const cards = technologies.filter(item => technologyCategory(cardDef(item.def)!) === category);
      return cards.length > 0 && <Track key={category} title={category} color={color} ink={category === "Steampower" ? WHITE : INK}>
        {cards.map(item => <ItemCard key={item.id} item={item} kins={world.kins} kinPicks={world.kinPicks} names={names} pick={pick}
          disabledReason={item.zone === "board:research" && !pick?.ids.has(item.id) ? "Nobody has researched this technology yet" : undefined} />)}
      </Track>;
    })}
  </div>;
}
