import { CITY_STATES } from "./colors";
import { Icon } from "./ui";
import type { KinEmpire, KinVictory, KinWorld } from "./types";

type Names = Record<string, string>;

// What the player who places now has to do, for themselves and for the others.
export const empireTask = (empire: KinEmpire): [string, string] => empire.takeover
  ? ["No tile is free: click a village or city of another player to make it neutral", "is choosing a village or city that becomes neutral"]
  : ["Click a highlighted tile to place a neutral village", "is placing a neutral village"];

export function EmpireBoard({ world, victory, names }: { world: Pick<KinWorld, "empire" | "buildings">; victory: Pick<KinVictory, "leader">; names: Names }) {
  const empire = world.empire;
  if (!empire) return null;
  const nameOf = (player: string) => names[player] ?? player;
  const neutral = world.buildings.filter(building => building.def === "neutral-village" || building.def === "neutral-city");
  const held = (owner: string) => neutral.filter(building => building.owner === owner).length;
  const left = held(CITY_STATES);
  const players = Object.keys(empire.authority).sort((a, b) => empire.authority[b] - empire.authority[a]);
  const most = Math.max(0, ...players.map(player => empire.authority[player]));
  const tied = players.filter(player => empire.authority[player] === most);
  const vassals = Object.keys(names).filter(player => player !== CITY_STATES && !player.startsWith("kin:") && !players.includes(player));
  return <>
    <p className="k-inline"><Icon id="leader" size={30} label="The Emperor" /><strong>{nameOf(empire.emperor)}</strong> is the Emperor</p>
    {empire.placing
      ? <p role="status" className="k-box">Neutral villages placed: <strong>{empire.placed} / {empire.target}</strong>. Waiting for {nameOf(empire.player ?? "")}. Normal play is paused.</p>
      : <p className="k-power-line"><Icon id="bld-neutral-village" size={34} />Still owned by the City States: <strong>{left}</strong> of {neutral.length}</p>}
    <table className="k-table">
      <thead><tr><th scope="col">Player</th><th scope="col">Authority, with vassals</th><th scope="col">Neutral villages and cities</th></tr></thead>
      <tbody>
        {players.map(player => <tr key={player}>
          <th scope="row">{nameOf(player)}{player === empire.emperor && " (Emperor)"}</th>
          <td className={!tied.includes(player) ? "" : tied.length > 1 ? "tied" : "most"} title={tied.length > 1 && tied.includes(player) ? "Tied for first place" : undefined}>{empire.authority[player]}</td>
          <td>{held(player)}</td>
        </tr>)}
        {vassals.map(player => <tr key={player}><th scope="row">{nameOf(player)} (vassal)</th><td>–</td><td>{held(player)}</td></tr>)}
      </tbody>
    </table>
    <h3>How to win</h3>
    <p>When the City States own no village or city any more, the player with the most authority wins at the end of Control. A tie goes to the Emperor, even if they are not one of the tied players.</p>
    <h3>Authority</h3>
    <ul className="k-list">
      <li>Each neutral village you own produces 1 every round, each neutral city 2.</li>
      <li>Take them over with Unify, and Build a neutral city on a neutral village you own.</li>
      <li>Demagogue: you gain 3 when you destroy a neutral village or city in a Battle, whoever owns it.</li>
      <li>Surpress spends 1 to strengthen an army.</li>
    </ul>
    <p className="k-note">Authority cannot be bartered. Authority of vassals counts for their ultimate lord, and vassals cannot win{victory.leader ? `; if the Emperor is a vassal, their ultimate lord wins the tie` : ""}. At the end of the chapter all neutral villages and cities and all authority are removed; armies that were taken over stay.</p>
  </>;
}
