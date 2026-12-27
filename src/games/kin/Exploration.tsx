import type { KinVictory, KinWorld } from "./types";

export function ExplorationBoard({ world, victory, names }: {
  world: Pick<KinWorld, "exploration" | "blocks">;
  victory: KinVictory;
  names: Record<string, string>;
}) {
  const exploration = world.exploration;
  const ruins = exploration?.ruins ?? world.blocks.filter(block => block.kind === "ruins").length;
  const players = Object.keys(victory.standings);
  const most = Math.max(0, ...players.map(player => victory.standings[player].relics));
  const tied = players.filter(player => victory.standings[player].relics === most);
  return <>
    <p className="k-power-line">Ruins remaining on the world board: <strong>{ruins}</strong></p>
    {exploration && <p>Additional ruins placed: <strong>{exploration.placed} / {exploration.target}</strong> (up to 9, as space permits).</p>}
    {exploration?.placing && <p role="status" className="k-box">Waiting for {names[exploration.player ?? ""] ?? exploration.player ?? "the next Kin"} to place a ruins block on a highlighted tile. Normal play is paused.</p>}
    <h3>How to win</h3>
    <p>When all ruins are gone, the player with the most relics in their court wins at the end of Control. Treasure and relic blocks left on the world board do not matter.</p>
    <table className="k-table">
      <thead><tr><th scope="col">Player</th><th scope="col">Relics, with vassals</th></tr></thead>
      <tbody>{players.map(player => <tr key={player}>
        <th scope="row">{names[player] ?? player}</th>
        <td className={!tied.includes(player) ? "" : tied.length > 1 ? "tied" : "most"} title={tied.length > 1 && tied.includes(player) ? "Tied for first place" : undefined}>{victory.standings[player].relics}</td>
      </tr>)}</tbody>
    </table>
    <p className="k-note">Tapped relics count too, and relics of vassals count for their ultimate lord. Vassals cannot win. If the most relics are tied (including zero), the chapter leader{victory.leader ? ` (${names[victory.leader] ?? victory.leader})` : ""} wins even if not tied for most, or their ultimate lord if they are a vassal. A vassal cycle has no eligible winner.</p>
    <p className="k-note">Archeology Science is public permanently. At the end of the chapter all court relics and tapped relic counts are cleared; blocks on the world board stay.</p>
  </>;
}
