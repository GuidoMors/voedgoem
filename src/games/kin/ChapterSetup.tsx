import type { ReactNode } from "react";
import { Person } from "../../avatar/Avatar";
import { cardDef, GameCard, ItemCard } from "./Cards";
import { kinColor, kinInk } from "./colors";
import { CHAPTERS, COMPONENTS, isShortChapter, leaderTitle } from "./chapters";
import { chapterName, kinOfPlayer } from "./labels";
import { Btn, Choices, cssVars, Icon } from "./ui";
import { VictoryPanel } from "./Victory";
import type { KinSnapshot } from "./types";

// In the lobby: the chapter of a short game, and who leads it. Only the host chooses; the others see what was chosen.
export function ChapterOptions({ snapshot, isHost, send }: { snapshot: KinSnapshot; isHost: boolean; send: (action: Record<string, unknown>) => void }) {
  const { options, seats } = snapshot;
  if (options.mode !== "short" || !options.chapter) return null;
  const custom = isShortChapter(options);
  const leader = seats.find(seat => seat.id === options.leader);
  return <div className="k-box k-chapter-options">
    {isHost
      ? <Choices label="Chapter" value={options.chapter} options={Object.entries(CHAPTERS).map(([id, chapter]) => ({ id, label: chapterName(id), icon: chapter.icon }))} onChange={chapter => send({ type: "setOptions", chapter })} />
      : <p className="k-inline"><Icon id={CHAPTERS[options.chapter].icon} size={26} />Chapter: <strong>{chapterName(options.chapter)}</strong></p>}
    <p className="k-note">{CHAPTERS[options.chapter].text}</p>
    {custom && (isHost
      ? <Choices label={`Who is the ${leaderTitle(options.chapter)}?`} value={leader?.id ?? ""} options={seats.map(seat => ({ id: seat.id, label: <Person id={seat.id} name={seat.username} size={24} /> }))} onChange={id => send({ type: "setOptions", leader: id })} />
      : <p className="k-inline"><Icon id="leader" size={26} />{leaderTitle(options.chapter)}: <strong>{leader?.username ?? "not chosen yet"}</strong></p>)}
  </div>;
}

// The last setup step: who leads the chapter, what is handed out, and the board while pieces are placed on it.
export function ChapterStep({ snapshot, userId, isHost, send, board }: { snapshot: KinSnapshot; userId: string; isHost: boolean; send: (action: Record<string, unknown>) => void; board: ReactNode }) {
  const { world, victory } = snapshot;
  if (!world || !victory?.leader) return null;
  const { chapter, leader } = victory;
  const names = Object.fromEntries(snapshot.seats.map(seat => [seat.id, seat.username]));
  const kin = kinOfPlayer(world, leader);
  const parts = COMPONENTS[chapter];
  const placing = !!(world.empire?.placing || world.exploration?.placing);
  const onBoard = !!(world.empire || world.exploration);
  const held = world.items.filter(item => item.zone === `court:${leader}` && parts.court.includes(item.def));
  return <>
    <section className="k-panel k-slab k-chapter-leader" aria-label="Leader of the chapter" style={cssVars({ "--face": CHAPTERS[chapter].color })}>
      <Icon id={CHAPTERS[chapter].icon} size={64} />
      <div className="k-grow">
        <h2>{chapterName(chapter)}</h2>
        <p>{parts.role}</p>
      </div>
      <div className="k-leader k-slab" style={cssVars({ "--face": kinColor(kin), "--ink": kinInk(kin) })}>
        <Person id={leader} name={names[leader] ?? "?"} size={52} isYou={leader === userId} />
        <span className="k-inline"><Icon id="leader" size={28} />{parts.leader}</span>
      </div>
      {!placing && (leader === userId || isHost) && <Btn primary className="big" onClick={() => send({ type: "beginChapter" })}>Start the first round</Btn>}
    </section>
    {onBoard && board}
    {held.length > 0 && <section className="kin-draft-row"><h3>Handed out to {names[leader] ?? "the leader"}</h3>
      <div className="k-cards">{held.map(item => <ItemCard key={item.id} item={item} kins={world.kins} kinPicks={world.kinPicks} names={names} />)}</div>
    </section>}
    <section className="kin-draft-row"><h3>In play for everybody</h3>
      <div className="k-cards">{parts.cards.map(id => {
        const def = cardDef(id);
        return def && <GameCard key={id} def={def} kins={world.kins} />;
      })}</div>
    </section>
    <section className="k-panel k-slab k-chapter-goal" aria-label="How the chapter starts and is won"><VictoryPanel victory={victory} names={names} world={world} /></section>
  </>;
}
