import { useState, type ReactNode, type SVGProps } from "react";
import { GameCard, RuleText } from "./Cards";
import { cardById } from "./cards.data";
import { useBoard3D } from "./useBoard3D";
import { buildingById, type BuildingDef } from "./buildings.data";
import { BANNER, HALF_W, bannerOffsets, bannerY, blockSpots, corner, sideNeighborOf, tileCenter, TILT } from "./geometry";
import { CITY_STATES, CITY_STATES_COLOR, kinColor } from "./colors";
import { buildingIcon, buildingImage, iconUrl, RESOURCE_ICON } from "./icons";
import { cssVars, Popup } from "./ui";
import type { KinArmy, KinBuilding, KinWorld } from "./types";

const ROAD_COLOR = "#a9815a";
const NEUTRAL_COLOR = "#8b7355";

const points = (list: [number, number][]) => list.map(([x, y]) => `${x},${y}`).join(" ");
const scale = ([x, y]: [number, number], by: number): [number, number] => [x * by, y * by];
const mid = (a: [number, number], b: [number, number]): [number, number] => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

// A place that can be clicked, drawn as a raised slab: its shadow, the sides that face the player, and the see-through top.
const SPOT_HEIGHT = 3.5;
export function SpotShape({ corners, height = SPOT_HEIGHT, children, ...events }: { corners: [number, number][]; height?: number; children?: ReactNode } & SVGProps<SVGPolygonElement>) {
  const middle = corners.reduce((sum, [, y]) => sum + y, 0) / corners.length;
  const top = corners.map(([x, y]): [number, number] => [x, y - height]);
  // Only the sides below the middle are visible; the others would shine through the top.
  const sides = corners.flatMap((a, index) => {
    const b = corners[(index + 1) % corners.length];
    return mid(a, b)[1] > middle + 0.5 && Math.abs(a[0] - b[0]) > 0.5 ? [[a, b, [b[0], b[1] - height], [a[0], a[1] - height]] as [number, number][]] : [];
  });
  return (
    <g className={`kin-spot-slab ${height < SPOT_HEIGHT ? "low" : ""}`}>
      <g className="kin-spot-sides">{sides.map((side, index) => <polygon key={index} points={points(side)} />)}</g>
      <polygon className="kin-spot" points={points(top)} {...events}>{children}</polygon>
    </g>
  );
}

// The slices of one tile lie next to each other: they are low, with a gap in between, and drawn from back to front.
const SLICE_HEIGHT = 1.2;
function sliceCorners(a: [number, number], b: [number, number]) {
  const shape = [a, b, scale(b, 0.52), scale(a, 0.52)];
  const x = shape.reduce((sum, corner) => sum + corner[0], 0) / 4, y = shape.reduce((sum, corner) => sum + corner[1], 0) / 4;
  return shape.map((corner): [number, number] => [x + (corner[0] - x) * 0.84, y + (corner[1] - y) * 0.84]);
}
const sideDepth = (side = 0) => corner(side)[1] + corner(side + 1)[1];

// The worksite shows the resource of the tile it touches.
const WORKSITE_ICON: Record<string, string> = { mountain: "stone", farmland: "food", forest: "lumber", plains: "food" };

// The icon of a building. On the 3D board it sits on a pale disc and only shows while the building is hovered or focused.
function BuildingIcon({ x, y, r, icon }: { x: number; y: number; r: number; icon: string }) {
  return (
    <g className="kin-icon-badge" transform={`translate(${x} ${y})`}>
      <circle r={r} />
      <image href={iconUrl(icon)} x={-r * 0.74} y={-r * 0.74} width={r * 1.48} height={r * 1.48} />
    </g>
  );
}

interface ShapeProps {
  def: BuildingDef;
  side?: number;
  // Cross buildings: vector from this tile center to the other one.
  reach?: [number, number];
  color: string;
  icon?: string;
  title?: string;
}

// A building drawn around the center of its tile (0,0). Tile, center and slice buildings carry an icon; cross and edge buildings do not.
export function BuildingShape({ def, side = 0, reach = [2 * HALF_W, 0], color, icon, title }: ShapeProps) {
  const glyph = icon ?? buildingIcon(def.id);
  const label = <title>{title ?? def.name}</title>;
  switch (def.kind) {
    case "tile": {
      const hex = [0, 1, 2, 3, 4, 5].map(s => scale(corner(s), 0.72));
      return (
        <g className="kin-building tile">
          <polygon className="kin-whole-tile" points={points([0, 1, 2, 3, 4, 5].map(s => corner(s)))}>{label}</polygon>
          <polygon points={points(hex)} fill={def.kin ? "#6b8f4e" : def.id === "city" || def.id === "neutral-city" ? "#8d8f98" : "#9a6b45"} stroke={color} strokeWidth={3}>{label}</polygon>
          <BuildingIcon x={0} y={-3} r={8.5} icon={glyph} />
        </g>
      );
    }
    case "center":
      return (
        <g className="kin-building center">
          <rect x={-10} y={-10} width={20} height={20} fill={color} stroke="#14122a" strokeWidth={1.5}>{label}</rect>
          <BuildingIcon x={0} y={-3} r={8.5} icon={glyph} />
        </g>
      );
    case "slice": {
      const a = corner(side);
      const b = corner(side + 1);
      const shape: [number, number][] = [a, b, scale(b, 0.5), scale(a, 0.5)];
      const [ix, iy] = scale(mid(a, b), 0.72);
      return (
        <g className="kin-building slice">
          <polygon points={points(shape)} fill={color} fillOpacity={0.85} stroke="#14122a" strokeWidth={1.2}>{label}</polygon>
          <BuildingIcon x={ix} y={iy} r={6.5} icon={glyph} />
        </g>
      );
    }
    case "cross":
      return <line className="kin-building cross" x1={0} y1={0} x2={reach[0]} y2={reach[1]} stroke={color} strokeWidth={4} strokeLinecap="round">{label}</line>;
    default: {
      const [ax, ay] = corner(side);
      const [bx, by] = corner(side + 1);
      return <line className="kin-building edge" x1={ax} y1={ay} x2={bx} y2={by} stroke={color} strokeWidth={5} strokeLinecap="round">{label}</line>;
    }
  }
}

// With `banner` the 3D board draws the army itself: only its number and an outline to click or highlight are left.
export function ArmyToken({ army, color, banner }: { army: Pick<KinArmy, "strength"> & Partial<Pick<KinArmy, "status" | "embarked">>; color: string; banner?: boolean }) {
  const note = army.status === "overexhausted" ? ", overexhausted" : army.status === "exhausted" ? ", exhausted" : army.embarked ? ", embarked" : "";
  const label = <title>{`Army of strength ${army.strength}${note}`}</title>;
  const { half, tails, bottom, top } = BANNER;
  const textY = banner ? (bannerY(bottom) + bannerY(top)) / 2 + 0.2 : 9.5;
  return (
    <g className={`kin-army ${banner ? "kin-army-banner" : ""} ${army.status ? "kin-army-exhausted" : ""}`}>
      {banner
        ? <polygon points={points([[-half, bannerY(top)], [half, bannerY(top)], [half, bannerY(tails)], [0, bannerY(bottom)], [-half, bannerY(tails)]])}>{label}</polygon>
        : <circle cx={0} cy={9} r={6.5} fill={color} stroke={army.embarked ? "#7fd4ff" : "#14122a"} strokeWidth={1.5}>{label}</circle>}
      <text x={0} y={textY} textAnchor="middle" dominantBaseline="central">{army.strength}</text>
      {army.status && <text x={banner ? half + 1 : 7} y={banner ? bannerY(top) : 4} className="kin-army-badge">{army.status === "overexhausted" ? "‼" : "!"}</text>}
    </g>
  );
}

export const colorOf = (world: KinWorld, owner: string | null) => {
  if (owner === CITY_STATES) return CITY_STATES_COLOR;
  const kin = owner ? world.kins.find(k => k.id === world.kinPicks[owner]) : undefined;
  return kin ? kinColor(kin) : NEUTRAL_COLOR;
};

function iconOf(def: BuildingDef, world: KinWorld, building: KinBuilding) {
  if (def.id !== "worksite" || building.tile < 0) return undefined;
  // The worksite of the Deep Ones is a Shrine.
  if (building.owner && world.kinPicks[building.owner] === "deepones") return undefined;
  const next = sideNeighborOf(building.tile, building.side ?? 0);
  return next === null ? undefined : WORKSITE_ICON[world.board[next]];
}

interface LayerProps {
  world: KinWorld;
  inspectionDisabled?: boolean;
  // The 3D board shows the armies as banners.
  banners?: boolean;
  spots?: Spot[];
  onSetupTile?: (index: number) => void;
  onSetupSide?: (side: number) => void;
  // Move: armies the player may pick, the army being moved and the tiles it may step to (cost in halves of speed).
  pickableArmies?: string[];
  onArmy?: (id: string) => void;
  movingArmy?: string;
  moveTargets?: { tile: number; cost: number }[];
  onMoveTile?: (tile: number) => void;
}

const costLabel = (halves: number) => halves === 1 ? "½" : halves % 2 === 0 ? String(halves / 2) : `${Math.floor(halves / 2)}½`;

function InspectableBuilding({ world, building, disabled, children }: { world: KinWorld; building: KinBuilding; disabled: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const blueprint = cardById(building.def);
  const kin = world.kins.find(entry => entry.id === world.kinPicks[building.owner ?? ""]);
  const inspectable = !disabled && blueprint?.kind === "blueprint";
  const name = building.def === "worksite" && building.owner && world.kinPicks[building.owner] === "deepones" ? "Shrine" : blueprint?.name;
  return (
    <g className={inspectable ? "kin-building-inspect" : undefined}
      role={inspectable ? "button" : undefined} tabIndex={inspectable ? 0 : undefined}
      aria-label={inspectable ? `View ${name} blueprint` : undefined}
      onClick={inspectable ? event => {
        event.stopPropagation();
        if (event.target instanceof Node && event.currentTarget.contains(event.target)) setOpen(true);
      } : undefined}
      onKeyDown={inspectable ? event => {
        if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault();
          event.stopPropagation();
          setOpen(true);
        }
      } : undefined}>
      {children}
      {open && inspectable && <Popup title={name ?? blueprint.name} sub={building.owner === CITY_STATES ? "Building of the City States" : building.owner && kin ? `Building of ${kin.name}` : "Building"} width={760} onClose={() => setOpen(false)}>
        <div className="k-pay">
          <div className="k-pay-card"><GameCard def={blueprint} kins={world.kins} /></div>
          <div className="k-pay-main">
            <img className="k-building-art" src={buildingImage(building.def)} alt="" />
            {blueprint.stats && <p><RuleText text={blueprint.stats.effects} /></p>}
            {building.dedication && <p>This village is dedicated to <strong>{building.dedication}</strong>.</p>}
          </div>
        </div>
      </Popup>}
    </g>
  );
}

// A place on the world board where the player can click to Build, Deploy or Demolish: a whole tile, a side of a tile (slice), an edge (wall) or a road between two tiles.
export interface Spot {
  key: string;
  shape: "tile" | "slice" | "edge" | "cross";
  tile: number;
  side?: number;
  to?: number;
  title: string;
  onClick: () => void;
  onEnter?: () => void;
}

export function BuildingLayer({ world, spots, onSetupTile, onSetupSide, pickableArmies, onArmy, movingArmy, moveTargets, onMoveTile, inspectionDisabled, banners }: LayerProps) {
  const offsets = banners ? bannerOffsets(world.armies) : {};
  const ordered = [...world.buildings].filter(b => b.tile >= 0).sort((a, b) => ORDER[a.kind] - ORDER[b.kind]);
  const setup = world.setup;
  const selecting = !!(inspectionDisabled || spots?.length || onSetupTile || onSetupSide || onArmy || movingArmy || onMoveTile);
  return (
    <g className="kin-buildings">
      {ordered.map(building => {
        const def = buildingById(building.def);
        if (!def) return null;
        const [x, y] = tileCenter(building.tile);
        const reach: [number, number] | undefined = building.to === undefined ? undefined : (([tx, ty]) => [tx - x, ty - y] as [number, number])(tileCenter(building.to));
        const color = building.def === "road" ? ROAD_COLOR : colorOf(world, building.owner);
        return (
          <g key={building.id} transform={`translate(${x} ${y})`}>
            <InspectableBuilding world={world} building={building} disabled={selecting}>
            <BuildingShape def={def} side={building.side} reach={reach} color={color} icon={iconOf(def, world, building)}
              title={building.def === "worksite" && building.owner && world.kinPicks[building.owner] === "deepones" ? "Shrine" : undefined} />
            </InspectableBuilding>
          </g>
        );
      })}
      {ordered.filter(building => building.dedication && buildingById(building.def)).map(building => {
        const [x, y] = tileCenter(building.tile);
        return (
          <g key={`dedication-${building.id}`} className="kin-dedication" transform={`translate(${x} ${y})`}>
            <title>{`Dedicated to ${building.dedication}`}</title>
            <circle cx={0} cy={-12} r={5} />
            <image href={iconUrl(RESOURCE_ICON[building.dedication!] ?? "choice")} x={-3.6} y={-15.6} width={7.2} height={7.2} />
          </g>
        );
      })}
      {world.blocks?.map((block, index) => {
        const [x, y] = tileCenter(block.tile);
        const before = world.blocks.slice(0, index).filter(other => other.tile === block.tile).length;
        const covered = world.buildings.some(building => building.tile === block.tile && buildingById(building.def)?.kind === "tile");
        const [dx, dz] = blockSpots(block.tile, world.board[block.tile], covered, before + 1)[before];
        const title = block.kind === "ruins" ? "Ruins: an army can Explore them" : block.kind === "treasure" ? "Treasure block: Reclaim it for 3 basic resources" : "Relic block: Reclaim it for 1 relic";
        return (
          <g key={`block-${index}`} data-tile={block.tile} transform={`translate(${x + dx} ${y + dz * TILT})`} className={`kin-block kin-block-${block.kind}`}>
            <image href={iconUrl(block.kind)} x={-7} y={-8} width={14} height={14}><title>{title}</title></image>
          </g>
        );
      })}
      {world.armies.map(army => {
        const [x, y] = tileCenter(army.tile);
        const pickable = !!onArmy && !!pickableArmies?.includes(army.id);
        return (
          <g key={army.id} data-army={army.id} data-tile={pickable ? undefined : army.tile} transform={`translate(${x + (offsets[army.id] ?? 0)} ${y})`} className={`${pickable ? "kin-army-pickable" : ""} ${movingArmy === army.id ? "kin-army-moving" : ""}`} onClick={pickable ? () => onArmy(army.id) : undefined}>
            <ArmyToken army={army} color={colorOf(world, army.owner)} banner={banners} />
          </g>
        );
      })}
      {onMoveTile && moveTargets?.map(({ tile, cost }) => {
        const [x, y] = tileCenter(tile);
        return (
          <g key={`move-${tile}`} transform={`translate(${x} ${y})`}>
            <SpotShape corners={[0, 1, 2, 3, 4, 5].map(s => scale(corner(s), 0.85))} onClick={() => onMoveTile(tile)}><title>{`Move here for ${costLabel(cost)} speed`}</title></SpotShape>
            <text className="kin-move-cost" x={0} y={-SPOT_HEIGHT} textAnchor="middle" dominantBaseline="middle">{costLabel(cost)}</text>
          </g>
        );
      })}
      {spots?.filter(spot => spot.tile >= 0).sort((a, b) => a.tile - b.tile || sideDepth(a.side) - sideDepth(b.side)).map(spot => {
        const [x, y] = tileCenter(spot.tile);
        const a = corner(spot.side ?? 0);
        const b = corner((spot.side ?? 0) + 1);
        let shape;
        if (spot.shape === "tile") shape = <SpotShape corners={[0, 1, 2, 3, 4, 5].map(s => scale(corner(s), 0.85))} onClick={spot.onClick} />;
        else if (spot.shape === "slice") shape = <SpotShape corners={sliceCorners(a, b)} height={SLICE_HEIGHT} onClick={spot.onClick} />;
        else if (spot.shape === "edge") shape = <line className="kin-spot-line" x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} onClick={spot.onClick} />;
        else {
          const [tx, ty] = tileCenter(spot.to!);
          shape = <line className="kin-spot-line" x1={0} y1={0} x2={tx - x} y2={ty - y} onClick={spot.onClick} />;
        }
        return <g key={spot.key} transform={`translate(${x} ${y})`} onPointerEnter={spot.onEnter}>{shape}<title>{spot.title}</title></g>;
      })}
      {onSetupTile && setup?.tiles.map(tile => {
        const [x, y] = tileCenter(tile);
        return (
          <g key={tile} transform={`translate(${x} ${y})`}>
            <SpotShape corners={[0, 1, 2, 3, 4, 5].map(s => scale(corner(s), 0.85))} onClick={() => onSetupTile(tile)}><title>Build here</title></SpotShape>
          </g>
        );
      })}
      {onSetupSide && setup?.tile !== null && setup?.tile !== undefined && setup.tile >= 0 && [...setup.sides].sort((a, b) => sideDepth(a) - sideDepth(b)).map(side => {
        const [x, y] = tileCenter(setup.tile!);
        const a = corner(side);
        const b = corner(side + 1);
        return (
          <g key={side} transform={`translate(${x} ${y})`}>
            <SpotShape corners={sliceCorners(a, b)} height={SLICE_HEIGHT} onClick={() => onSetupSide(side)}><title>Place the {buildingById(setup.building)?.name} on this slice</title></SpotShape>
          </g>
        );
      })}
    </g>
  );
}

// Draw order: roads and edges under tile buildings, slices and centers on top.
const ORDER: Record<string, number> = { cross: 0, edge: 1, tile: 2, slice: 3, center: 4 };

// The Ark's own board holds the buildings with tile -1.
export function ArkBoard({ world, spots, selecting = false, onSetupSide }: { world: KinWorld; spots?: Spot[]; selecting?: boolean; onSetupSide?: (side: number) => void }) {
  const { host, svg, ready } = useBoard3D("ark", world);
  const mine = world.buildings.filter(b => b.tile < 0);
  const places: Spot[] = spots?.filter(spot => spot.tile < 0) ?? [];
  if (onSetupSide && world.setup?.tile === -1) for (const side of world.setup.sides) places.push({
    key: `setup-${side}`, shape: "slice", tile: -1, side, title: `Place the ${buildingById(world.setup.building)?.name} on this slice`, onClick: () => onSetupSide(side)
  });
  const ark = world.buildings.find(building => building.def === "the-ark" && building.tile >= 0);
  if (!ark && mine.length === 0 && places.length === 0) return null;
  const kin = world.kins.find(entry => entry.id === "ark");
  const color = kin ? kinColor(kin) : colorOf(world, ark?.owner ?? mine[0]?.owner ?? null);
  const hex = points([0, 1, 2, 3, 4, 5].map(side => corner(side)));
  return (
    <div className="kin-ark-board k-slab" style={cssVars({ "--face": `color-mix(in srgb, ${color} 35%, #f1f2f4)`, "--edge": color, "--side": `color-mix(in srgb, ${color} 55%, #000)` })}>
      <div className="kin-board-3d" ref={host}>
      <svg ref={svg} className={ready ? "is-3d" : ""} viewBox="-26 -28 104 52" width={416} height={208} role="img" aria-label="Ark's two building tiles">
        {[0, 1].map(tile => <g key={tile} transform={`translate(${tile * 52} 0)`}>
          <polygon className="kin-ark-tile" points={hex} fill="#b9bdc4" stroke={color} strokeWidth={2} />
          {mine.filter(building => (building.side ?? 0) % 2 === tile).map(building => {
            const def = buildingById(building.def);
            return def && <InspectableBuilding key={building.id} world={world} building={building} disabled={selecting || !!spots?.length || world.step === "setup"}>
              <BuildingShape def={def} side={Math.floor((building.side ?? 0) / 2)} color={colorOf(world, building.owner)} />
            </InspectableBuilding>;
          })}
          {places.filter(spot => (spot.side ?? 0) % 2 === tile).sort((a, b) => sideDepth(Math.floor((a.side ?? 0) / 2)) - sideDepth(Math.floor((b.side ?? 0) / 2))).map(spot => {
            const side = Math.floor((spot.side ?? 0) / 2);
            const a = corner(side), b = corner(side + 1);
            return <SpotShape key={spot.key} corners={sliceCorners(a, b)} height={SLICE_HEIGHT} onClick={spot.onClick} onPointerEnter={spot.onEnter}><title>{spot.title}</title></SpotShape>;
          })}
        </g>)}
      </svg>
      </div>
    </div>
  );
}


