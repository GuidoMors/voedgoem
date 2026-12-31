import { useMemo, useState, type MouseEvent } from "react";
import { BuildingLayer, SpotShape, type Spot } from "./Buildings";
import { COLS, HALF_H, HALF_W, ROWS, cornersOf, tileCenter } from "./geometry";
import { TileNote, type TileNoteAt } from "./TileNote";
import type { KinTerrain, KinWorld } from "./types";
import { useBoard3D } from "./useBoard3D";
import type { Cue, Mood } from "./world3d/cue";

export const TERRAIN_COLORS: Record<KinTerrain, string> = {
  ocean: "#2a9d9f",
  mountain: "#5a5a5e",
  forest: "#3f9d4b",
  farmland: "#e3c540",
  snow: "#f7f9fb",
  desert: "#ead9b0",
  plains: "#a9d67c"
};

export const TERRAIN_NAMES: Record<KinTerrain, string> = {
  ocean: "Ocean", mountain: "Mountain", forest: "Forest", farmland: "Farmland", snow: "Snow", desert: "Desert", plains: "Plains"
};

// Vertices are "X,Y" ids shared with the server: the tile at (row, col) is centered at X = 2*col + (row & 1), Y = 3*row.
const point = (vertex: string): [number, number] => {
  const [x, y] = vertex.split(",").map(Number);
  return [x * HALF_W, y * HALF_H];
};

interface BoardProps {
  world: KinWorld;
  // Called with a tile index when a tile is clicked; only set while tiles can be placed.
  onTile?: (index: number) => void;
  // Ocean tiles this returns false for are shown as blocked and cannot be clicked.
  tileAllowed?: (index: number) => boolean;
  onVertex?: (vertex: string) => void;
  // Starting setup: tile and worksite side choices.
  onSetupTile?: (index: number) => void;
  onSetupSide?: (side: number) => void;
  pickableArmies?: string[];
  onArmy?: (id: string) => void;
  movingArmy?: string;
  moveTargets?: { tile: number; cost: number }[];
  onMoveTile?: (tile: number) => void;
  onExplorationTile?: (tile: number) => void;
  // Empire: where a neutral village can be placed, or which village or city becomes one.
  onNeutralVillage?: (tile: number) => void;
  spots?: Spot[];
  // What the 3D board shows besides the change itself, and what makes it wait with the change.
  cue?: Cue | null;
  hold?: boolean;
  mood?: Mood;
  // A board of its own for a big moment, instead of the one of the game.
  stage?: boolean;
  onReady?: () => void;
}

const LEFT = -HALF_W - 4;
// Room for the mountains of the first row and the thickness of the last row.
const TOP = -2 * HALF_H - 6;
const WIDTH = 41 * HALF_W + 8;
const HEIGHT = 43 * HALF_H + 14;
export const BOARD_ASPECT = WIDTH / HEIGHT;
// Where the middle of a tile is on the board, as a part of its width and height.
export const boardSpot = (tile: number): [number, number] => {
  const [x, y] = tileCenter(tile);
  return [(x - LEFT) / WIDTH, (y - TOP) / HEIGHT];
};

export function WorldBoard({ world, onTile, tileAllowed, onVertex, onSetupTile, onSetupSide, pickableArmies, onArmy, movingArmy, moveTargets, onMoveTile, onExplorationTile, onNeutralVillage, spots, cue, hold, mood, stage, onReady }: BoardProps) {
  const placing = world.exploration?.placing && onExplorationTile ? { tiles: world.exploration.tiles, label: "Place Exploration ruins", place: onExplorationTile }
    : world.empire?.placing && onNeutralVillage ? { tiles: world.empire.tiles, label: world.empire.takeover ? "Make this village or city neutral" : "Place a neutral village", place: onNeutralVillage } : null;
  const { host, svg, ready } = useBoard3D(stage ? "stage" : "world", world, { cue, hold, mood, onReady });
  const polygons = useMemo(() => Array.from({ length: ROWS * COLS }, (_, index) => cornersOf(index).map(point)), []);
  const [note, setNote] = useState<TileNoteAt | null>(null);
  // Only what does nothing else when it is clicked carries a `data-tile`.
  const showNote = (event: MouseEvent) => {
    const tile = (event.target as Element).closest<SVGElement>("[data-tile]")?.dataset.tile;
    if (tile !== undefined) setNote({ tile: Number(tile), x: event.clientX, y: event.clientY });
  };
  return (
    <div className="kin-board-3d" ref={host}>
    <svg ref={svg} className={`kin-board ${ready ? "is-3d" : ""}`} viewBox={`${LEFT} ${TOP} ${WIDTH} ${HEIGHT}`} data-world onClick={showNote} role="img" aria-label="World board">
      <g>
        {polygons.map((corners, index) => {
          const terrain = world.board[index];
          const placeable = !!onTile && terrain === "ocean";
          const blocked = placeable && !!tileAllowed && !tileAllowed(index);
          const clickable = placeable && !blocked;
          return (
            <polygon
              key={index}
              className={`kin-tile ${clickable ? "clickable" : ""} ${blocked ? "blocked" : ""}`}
              points={corners.map(([x, y]) => `${x},${y}`).join(" ")}
              fill={TERRAIN_COLORS[terrain]}
              data-tile={clickable ? undefined : index}
              onClick={clickable ? () => onTile(index) : undefined}
            />
          );
        })}
      </g>
      <g className="kin-rivers">
        {Object.keys(world.rivers).map(edge => {
          const [a, b] = edge.split("|").map(point);
          return <line key={edge} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]}><title>River</title></line>;
        })}
      </g>
      <BuildingLayer world={world} banners={ready} spots={spots} onSetupTile={onSetupTile} onSetupSide={onSetupSide} pickableArmies={pickableArmies} onArmy={onArmy} movingArmy={movingArmy} moveTargets={moveTargets} onMoveTile={onMoveTile}
        inspectionDisabled={!!(onTile || onVertex || world.exploration?.placing || world.empire?.placing)} />
      {placing?.tiles.map(tile => (
        <SpotShape key={`placing-${tile}`} corners={polygons[tile] as [number, number][]}
          role="button" tabIndex={0} aria-label={`${placing.label}: tile ${tile}`}
          onClick={() => placing.place(tile)}
          onKeyDown={event => {
            if (event.key === "Enter" || event.key === " ") { event.preventDefault(); placing.place(tile); }
          }}>
          <title>{placing.label}</title>
        </SpotShape>
      ))}
      {world.freeEnd && (() => {
        const [x, y] = point(world.freeEnd);
        return <circle className="kin-free-end" cx={x} cy={y} r={5}><title>Free end of the river</title></circle>;
      })()}
      {onVertex && world.riverChoices.map(vertex => {
        const [x, y] = point(vertex);
        const endsRiver = world.riverEndChoices?.includes(vertex);
        return (
          <circle key={vertex} className={`kin-vertex-choice${endsRiver ? " ends-river" : ""}`} cx={x} cy={y} r={5.5} onClick={() => onVertex(vertex)}>
            <title>{endsRiver ? "End the river here" : world.freeEnd ? "Extend the river here" : "Start the river here"}</title>
          </circle>
        );
      })}
    </svg>
    {note && <TileNote at={note} name={TERRAIN_NAMES[world.board[note.tile]]} blocks={(world.blocks ?? []).filter(block => block.tile === note.tile).map(block => block.kind)} onClose={() => setNote(null)} />}
    </div>
  );
}
