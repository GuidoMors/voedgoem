import { useState } from "react";
import { cardDef } from "./Cards";
import { chapterName } from "./labels";
import { Btn, Icon, Popup, ResourceTile } from "./ui";
import type { KinCommonwealth, KinSnapshot, KinWorld } from "./types";

export { chapterName };

const CHAPTERS: Record<string, { color: string; icon: string; text: string }> = {
  "new-dawn": { color: "#f3e6c4", icon: "leader", text: "Lead in most of the six areas." },
  commonwealth: { color: "#a9dab1", icon: "gold", text: "Donate gold, or join the Opposition." },
  kingdom: { color: "#f6e8a8", icon: "law", text: "One King, and Rebels who want the throne." },
  empire: { color: "#e2a9a2", icon: "authority", text: "Win the neutral villages, and gather the most authority." },
  exploration: { color: "#cfe0f5", icon: "ruins", text: "Explore the ruins and collect the relics." }
};

export function ChapterChoice({ snapshot, userId, send }: { snapshot: KinSnapshot; userId: string; send: (action: Record<string, unknown>) => void }) {
  const pending = snapshot.victory?.pending;
  if (!pending) return null;
  const nameOf = (id: string) => snapshot.seats.find(seat => seat.id === id)?.username ?? id;
  const mine = pending.player === userId;
  return <div className="k-screen"><section className="k-panel k-slab kin-chapter-choice" aria-label="Next chapter">
    <h1>Choose the next chapter</h1>
    <p role="status">{mine ? "You won the last chapter. Choose how the game continues." : `Waiting for ${nameOf(pending.player)} to choose the next chapter.`}</p>
    <div className="kin-chapters">{pending.choices.filter(chapter => chapter in CHAPTERS).map(chapter =>
      <button key={chapter} type="button" className="kin-chapter k-slab" style={{ ["--face" as string]: CHAPTERS[chapter].color }} disabled={!mine} onClick={() => send({ type: "chooseChapter", chapter })}>
        <Icon id={CHAPTERS[chapter].icon} size={64} /><h2>{chapterName(chapter)}</h2><span>{CHAPTERS[chapter].text}</span>
      </button>
    )}</div>
    {!!snapshot.victory?.history?.length && <><h2>So far</h2><ol className="k-list">{snapshot.victory.history.map((entry, index) =>
      <li key={index}>{chapterName(entry.chapter)}: {nameOf(entry.winner)} won in round {entry.round}.</li>
    )}</ol></>}
  </section></div>;
}

export function CommonwealthBoard({ commonwealth, names }: { commonwealth: KinCommonwealth; names: Record<string, string> }) {
  const players = Object.keys(names).filter(player => !player.startsWith("kin:"));
  const eligible = (player: string | null) => !!player && player in commonwealth.gold;
  const total = Object.values(commonwealth.gold).reduce((sum, gold) => sum + gold, 0);
  return <>
    <ol className="k-track" aria-label={`Commonwealth track: step ${commonwealth.step} of 10`}>
      {Array.from({ length: 10 }, (_, index) => index + 1).map(step =>
        <li key={step} aria-current={commonwealth.step === step ? "step" : undefined}><span>{step}</span></li>
      )}
    </ol>
    <p className="k-inline">Next donation target: <Icon id="gold" size={24} /><strong>{commonwealth.value}</strong></p>
    <div className="k-two">
      {[{ name: "Commonwealth", leader: commonwealth.leader, members: players.filter(player => commonwealth.members.includes(player)) },
        { name: "Opposition", leader: commonwealth.oppositionLeader, members: players.filter(player => !commonwealth.members.includes(player)) }].map(party =>
        <section key={party.name} className="k-box"><h3>{party.name}</h3>
          <p className="k-inline"><Icon id="leader" size={22} label="Leader" /><strong>{party.leader ? names[party.leader] ?? party.leader : "No leader"}</strong></p>
          <p>{party.members.map(player => names[player] ?? player).join(", ") || "No members"}</p>
        </section>
      )}
    </div>
    <h3>How to win</h3>
    <p className="k-note">Checked in this order at the end of Control. Vassals cannot win; their gold counts for their lord.</p>
    <ol className="k-list">
      <li>Have more gold than all other players combined.</li>
      <li className={commonwealth.step === 10 && eligible(commonwealth.leader) ? "met" : ""}>Commonwealth leader: reach step 10.</li>
      <li className={commonwealth.step === 1 && eligible(commonwealth.oppositionLeader) ? "met" : ""}>Opposition leader: be on step 1.</li>
    </ol>
    <table className="k-table">
      <thead><tr><th scope="col">Player</th><th scope="col">Gold, with vassals</th><th scope="col">All others</th></tr></thead>
      <tbody>{Object.entries(commonwealth.gold).map(([player, gold]) =>
        <tr key={player}><th scope="row">{names[player] ?? player}</th><td>{gold > total - gold ? <span className="k-lead">{gold}</span> : gold}</td><td>{total - gold}</td></tr>
      )}</tbody>
    </table>
  </>;
}

export function CommonwealthDecision({ world, seats, names, userId, send }: { world: KinWorld; seats: KinSnapshot["seats"]; names: Record<string, string>; userId: string; send: (action: Record<string, unknown>) => void }) {
  const [amount, setAmount] = useState(0);
  const play = world.play;
  if (!play) return null;
  const { schemer, oppose, donation } = play;
  const nameOf = (id: string) => names[id] ?? id;
  if (schemer) {
    const mine = userId === schemer.player;
    return <Popup title="Cautious Schemer" sub={mine ? "Your chapter effect" : `Waiting for ${nameOf(schemer.player)}`} tone="event" attention={mine} aside={mine ? "Choose" : `Waiting for ${nameOf(schemer.player)}`} footer={mine && <>
      <Btn onClick={() => send({ type: "schemerRespond", last: false })}>Keep natural order</Btn>
      <Btn primary onClick={() => send({ type: "schemerRespond", last: true })}>Go last</Btn>
    </>}><p>{mine ? "Do you want" : `${nameOf(schemer.player)} may choose`} to take the last turn in {cardDef(schemer.event)?.name ?? schemer.event}, instead of following natural order{mine ? "?" : "."}</p></Popup>;
  }
  if (oppose) {
    const mine = userId === oppose.leader;
    return <Popup title="Oppose" sub="Control action · permission of the party leader" tone="control" attention={mine} aside={mine ? "Answer" : `Waiting for ${nameOf(oppose.leader)}`} footer={mine && <>
      <Btn onClick={() => send({ type: "opposeRespond", accept: false })}>Decline</Btn>
      <Btn primary onClick={() => send({ type: "opposeRespond", accept: true })}>Approve</Btn>
    </>}>
      <p><strong>{nameOf(oppose.player)}</strong> wants to join the other party. {mine ? "Do you allow it?" : `Waiting for ${nameOf(oppose.leader)} to approve.`}</p>
      <p className="k-note">Their card is already tapped. If you decline, their turn still ends.</p>
    </Popup>;
  }
  if (!donation) return null;
  const mine = play.turn === userId;
  const gold = seats.find(seat => seat.id === userId)?.resources.gold ?? 0;
  const total = Object.values(donation.donations).reduce((sum, value) => sum + value, 0);
  return <Popup title="Commonwealth Donation" sub={mine ? "Event · choose how much you donate" : `Waiting for ${nameOf(play.turn)}`} tone="event" attention={mine} aside={mine ? "Donate" : `Waiting for ${nameOf(play.turn)}`} footer={mine && <>
    <Btn onClick={() => send({ type: "donate", gold: 0 })}>Donate nothing</Btn>
    <Btn primary off={amount < 1 && "Choose an amount first"} disabled={amount > gold} onClick={() => send({ type: "donate", gold: amount })}>Donate {amount > 0 ? amount : ""} gold</Btn>
  </>}>
    <div className="k-pay">
      {mine && <ResourceTile id="gold" have={gold} max={gold} value={amount} onChange={setAmount} label="Gold to donate" />}
      <div className="k-pay-main">
        <p className="k-power-line"><Icon id="gold" size={34} /><strong>{total}</strong> of {world.commonwealth?.value ?? "?"} donated</p>
        <ol className="k-list">{donation.order.map(player => <li key={player}>{nameOf(player)}: {player in donation.donations ? `${donation.donations[player]} gold` : "to do"}</li>)}</ol>
        <p className="k-note">Donations leave your court. Half the total, rounded down, goes to the Commonwealth leader.</p>
      </div>
    </div>
  </Popup>;
}
