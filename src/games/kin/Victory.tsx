import { Person } from "../../avatar/Avatar";
import { kinColor } from "./colors";
import { CommonwealthBoard } from "./Commonwealth";
import { LAW_TRACKS } from "./Council";
import { EmpireBoard } from "./Empire";
import { ExplorationBoard } from "./Exploration";
import { kinOfPlayer } from "./labels";
import { cssVars, Icon } from "./ui";
import type { KinArea, KinVictory, KinWorld } from "./types";

export const AREAS: { id: KinArea; name: string; icon: string }[] = [
  { id: "population", name: "Population", icon: "citypoints" },
  { id: "strength", name: "Army strength", icon: "strength" },
  { id: "treaties", name: "Treaties", icon: "treaty" },
  { id: "mana", name: "Mana", icon: "mana" },
  { id: "technologies", name: "Technologies", icon: "technology" },
  { id: "relics", name: "Relics", icon: "relic" }
];

type VictoryWorld = Pick<KinWorld, "kins" | "kinPicks" | "commonwealth" | "kingdom" | "exploration" | "empire" | "buildings" | "blocks" | "lawList" | "activeLaws" | "lawDeck">;

function KingdomBoard({ world, names }: { world: Pick<KinWorld, "kingdom" | "lawList" | "lawDeck">; names: Record<string, string> }) {
  const kingdom = world.kingdom;
  if (!kingdom) return null;
  const lawName = (id: string) => world.lawList?.find(law => law.id === id)?.name ?? id;
  const kingStrength = kingdom.strength[kingdom.king] ?? 0;
  const rebels = Object.keys(kingdom.strength).filter(player => player !== kingdom.king);
  const deckEmpty = world.lawDeck ? world.lawDeck.deck + world.lawDeck.discard === 0 : false;
  return <>
    <p className="k-inline"><Icon id="leader" size={30} label="The King" /><strong>{names[kingdom.king] ?? kingdom.king}</strong> is the King</p>
    <table className="k-table">
      <thead><tr><th scope="col">Player</th><th scope="col">Own strength</th><th scope="col">With vassals</th></tr></thead>
      <tbody>
        <tr><th scope="row">{names[kingdom.king] ?? kingdom.king} (King)</th><td>{kingdom.personalStrength[kingdom.king] ?? 0}</td><td><strong>{kingStrength}</strong></td></tr>
        {kingdom.directVassals.map(player => <tr key={player}><th scope="row">{names[player] ?? player} (vassal)</th><td>{kingdom.personalStrength[player] ?? 0}</td><td>–</td></tr>)}
        {rebels.map(player => <tr key={player}><th scope="row">{names[player] ?? player} (Rebel)</th><td>{kingdom.personalStrength[player] ?? 0}</td>
          <td>{kingdom.strength[player] > kingStrength ? <span className="k-lead">{kingdom.strength[player]}</span> : kingdom.strength[player] ?? 0}</td></tr>)}
      </tbody>
    </table>
    <div className="k-two">{LAW_TRACKS.map(track => <section key={track.id} className="k-box"><h3>{track.label}</h3>
      {kingdom[track.id].length > 0 ? <ul className="k-list">{kingdom[track.id].map(id => <li key={id}>{lawName(id)}</li>)}</ul> : <p className="k-note">No laws enacted.</p>}
    </section>)}</div>
    <h3>How to win</h3>
    <p className="k-note">Checked in this order at the end of Control.</p>
    <ol className="k-list">
      <li className={deckEmpty ? "met" : ""}>The King wins when the law deck and its discard pile are empty ({world.lawDeck?.deck ?? "?"} in the deck, {world.lawDeck?.discard ?? "?"} discarded).</li>
      <li>A Rebel wins with more strength on the world board than the King and all the King's vassals together, and more than every other Rebel. Ties do not win; vassals cannot win.</li>
    </ol>
  </>;
}

// New Dawn: the strict most in four of the six areas wins. A vassal's pieces count for their lord, so vassals have no column.
function NewDawnBoard({ victory, names, world }: { victory: KinVictory; names: Record<string, string>; world: VictoryWorld }) {
  const players = Object.keys(victory.standings);
  return <table className="k-standings">
    <thead><tr>
      <th scope="col">Lead in {victory.needed} of {AREAS.length} areas</th>
      {players.map(player => <th scope="col" key={player} title={names[player]}><Person id={player} name={names[player] ?? "?"} size={27} /><i style={cssVars({ background: kinColor(kinOfPlayer(world, player)) })} /></th>)}
    </tr></thead>
    <tbody>{AREAS.map(area => {
      const highest = Math.max(...players.map(player => victory.standings[player][area.id]));
      const tied = players.filter(player => victory.standings[player][area.id] === highest);
      return <tr key={area.id}>
        <th scope="row"><Icon id={area.icon} size={28} />{area.name}</th>
        {players.map(player => {
          const amount = victory.standings[player][area.id];
          const shared = highest > 0 && tied.length > 1 && tied.includes(player);
          return <td key={player} title={shared ? "Tied for first place: nobody leads" : undefined}>{victory.leaders[area.id] === player ? <span className="k-lead" title="Leads this area">{amount}</span> : amount}</td>;
        })}
      </tr>;
    })}</tbody>
    <tfoot><tr><th scope="row">Areas led</th>{players.map(player => <td key={player}>{Object.values(victory.leaders).filter(leader => leader === player).length}</td>)}</tr></tfoot>
  </table>;
}

// How far everybody is in the current chapter, and how it is won.
export function VictoryPanel({ victory, names, world }: { victory: KinVictory; names: Record<string, string>; world: VictoryWorld }) {
  return victory.chapter === "exploration" ? <ExplorationBoard world={world} victory={victory} names={names} />
    : victory.chapter === "empire" && world.empire ? <EmpireBoard world={world} victory={victory} names={names} />
    : victory.chapter === "kingdom" && world.kingdom ? <KingdomBoard world={world} names={names} />
    : victory.chapter === "commonwealth" && world.commonwealth ? <CommonwealthBoard commonwealth={world.commonwealth} names={names} />
    : <NewDawnBoard victory={victory} names={names} world={world} />;
}
