import { buildingById } from "../buildings.data";
import { CITY_STATES, INK, kinInk } from "../colors";
import { colorOf } from "../Buildings";
import { bannerOffsets, blockSpots, cornersOf, sideNeighborOf, tileCenter, TILT } from "../geometry";
import type { KinBuilding, KinTerrain, KinWorld } from "../types";
import type { Point } from "./builder";
import type { ArmySpec, BlockSpec, BuildingSpec, Worksite } from "./buildings";
import { INNER, sideAngle, type TileSpec } from "./tiles";

export interface BoardSpec {
  tiles: TileSpec[];
  rivers: { from: Point; to: Point; seed: number }[];
  buildings: BuildingSpec[];
  blocks: BlockSpec[];
  armies: ArmySpec[];
}

const SIDES = [0, 1, 2, 3, 4, 5];
const inkOf = (world: KinWorld, owner: string) => owner === CITY_STATES ? INK : kinInk(world.kins.find(kin => kin.id === world.kinPicks[owner]));
// The clickable layer is flattened by TILT; the models stand on the real, regular board.
const ground = (tile: number): Point => {
  const [x, y] = tileCenter(tile);
  return [x, y / TILT];
};
const vertex = (id: string): Point => {
  const [x, y] = id.split(",").map(Number);
  return [x * INNER, y * (INNER / Math.sqrt(3))];
};
const edgeOf = (tile: number, side: number) => {
  const corners = cornersOf(tile);
  const [a, b] = [corners[side], corners[(side + 1) % 6]];
  return a < b ? `${a}|${b}` : `${b}|${a}`;
};
const sideTowards = (tile: number, other: number) => SIDES.find(side => sideNeighborOf(tile, side) === other);

// Steps from every ocean tile to the nearest land.
function depths(board: KinTerrain[]) {
  const depth = board.map(terrain => terrain === "ocean" ? Infinity : 0);
  let edge = depth.flatMap((value, tile) => value === 0 ? [tile] : []);
  for (let step = 1; edge.length; step++) {
    edge = edge.flatMap(tile => SIDES.flatMap(side => {
      const next = sideNeighborOf(tile, side);
      if (next === null || depth[next] <= step) return [];
      depth[next] = step;
      return [next];
    }));
  }
  return depth.map(value => Math.min(value, 9));
}

function worksiteOf(world: KinWorld, building: KinBuilding): Worksite {
  if (building.owner && world.kinPicks[building.owner] === "deepones") return "shrine";
  const next = building.tile < 0 ? null : sideNeighborOf(building.tile, building.side ?? 0);
  const terrain = next === null ? null : world.board[next];
  return terrain === "mountain" ? "quarry" : terrain === "farmland" || terrain === "plains" ? "farm" : "lumberyard";
}

export function describeWorld(world: KinWorld): BoardSpec {
  const placed = world.buildings.filter(building => building.tile >= 0 && buildingById(building.def));
  const kindOf = (building: KinBuilding) => buildingById(building.def)!.kind;
  const roads = placed.flatMap(building => {
    const side = kindOf(building) === "cross" && building.to !== undefined ? sideTowards(building.tile, building.to) : undefined;
    return side === undefined ? [] : [{ tile: building.tile, to: building.to!, side, edge: edgeOf(building.tile, side) }];
  });
  const roadEdges = new Set(roads.map(road => road.edge));
  const slicesOn = (tile: number) => placed.filter(building => building.tile === tile && kindOf(building) === "slice").map(building => building.side ?? 0).sort();
  const has = (tile: number, kind: string) => placed.some(building => building.tile === tile && kindOf(building) === kind);
  const spotsOn = (tile: number) => blockSpots(tile, world.board[tile], has(tile, "tile"), (world.blocks ?? []).filter(block => block.tile === tile).length);
  const depth = depths(world.board);
  const offsets = bannerOffsets(world.armies);

  return {
    tiles: world.board.map((terrain, tile): TileSpec => {
      const [x, z] = ground(tile);
      return {
        x, z, terrain, seed: tile,
        center: has(tile, "center"),
        covered: has(tile, "tile"),
        blocks: spotsOn(tile),
        slices: slicesOn(tile),
        roads: roads.flatMap(road => road.tile === tile ? [sideAngle(road.side)] : road.to === tile ? [sideAngle((road.side + 3) % 6)] : []),
        depth: depth[tile],
        shore: terrain === "ocean" ? SIDES.filter(side => {
          const next = sideNeighborOf(tile, side);
          return next !== null && world.board[next] !== "ocean";
        }) : []
      };
    }),
    rivers: Object.keys(world.rivers).map(edge => {
      const [from, to] = edge.split("|").map(vertex);
      return { from, to, seed: Math.round(from[0] * 7 + from[1] * 13 + to[0] * 3 + to[1]) + 10000 };
    }),
    buildings: placed.map((building): BuildingSpec => {
      const [x, z] = ground(building.tile);
      const kind = kindOf(building);
      const side = building.side ?? 0;
      const road = kind === "cross" ? sideTowards(building.tile, building.to ?? -1) : undefined;
      return {
        id: building.id, tile: building.tile, def: building.def, kind, x, z, side,
        color: colorOf(world, building.owner),
        to: kind === "cross" ? ground(building.to ?? building.tile) : undefined,
        worksite: building.def === "worksite" ? worksiteOf(world, building) : undefined,
        slices: kind === "tile" ? slicesOn(building.tile) : undefined,
        raised: kind !== "tile" && has(building.tile, "tile"),
        crossing: kind === "cross" ? road !== undefined && edgeOf(building.tile, road) in world.rivers : kind === "edge" && roadEdges.has(edgeOf(building.tile, side))
      };
    }),
    blocks: (world.blocks ?? []).map((block, index): BlockSpec => {
      const [x, z] = ground(block.tile);
      const before = world.blocks.slice(0, index).filter(other => other.tile === block.tile).length;
      const [dx, dz] = spotsOn(block.tile)[before];
      return { tile: block.tile, kind: block.kind, terrain: world.board[block.tile], x: x + dx, z: z + dz, turn: dx > 0 ? -0.18 : 0.18 };
    }),
    armies: world.armies.map((army): ArmySpec => {
      const [x, z] = ground(army.tile);
      return { id: army.id, owner: army.owner, tile: army.tile, strength: army.strength, ink: inkOf(world, army.owner), x, z, offset: offsets[army.id], color: colorOf(world, army.owner), tired: !!army.status, afloat: !!army.embarked };
    })
  };
}

// The two tiles on the Ark's own board, 52 apart as in ArkBoard. Their slices have even sides on the first and odd sides on the second tile.
export function describeArk(world: KinWorld): BoardSpec {
  const mine = world.buildings.filter(building => building.tile < 0 && buildingById(building.def));
  const spotOf = (building: KinBuilding) => ({ tile: (building.side ?? 0) % 2, side: Math.floor((building.side ?? 0) / 2) });
  return {
    tiles: [0, 1].map((tile): TileSpec => ({
      x: tile * 52, z: 0, terrain: "deck", seed: 900 + tile, center: false, covered: false, blocks: [], roads: [], depth: 0, shore: [],
      slices: mine.filter(building => spotOf(building).tile === tile).map(building => spotOf(building).side).sort()
    })),
    rivers: [],
    blocks: [],
    armies: [],
    buildings: mine.map((building): BuildingSpec => ({
      id: building.id, tile: building.tile, def: building.def, kind: buildingById(building.def)!.kind, x: spotOf(building).tile * 52, z: 0, side: spotOf(building).side,
      color: colorOf(world, building.owner), worksite: building.def === "worksite" ? worksiteOf(world, building) : undefined
    }))
  };
}
