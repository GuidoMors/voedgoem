// Where the pieces stand on a tile that a monster shares with dwarves. Everything is in tiles, measured from the middle of the tile.
export interface Spot { x: number; y: number; width: number }

// A monster alone on its tile.
export const MONSTER_ALONE = 0.88;

const FEW: Spot[][] = [
  [{ x: 0.38, y: 0.16, width: 0.34 }],
  [{ x: -0.4, y: 0.12, width: 0.32 }, { x: 0.4, y: 0.12, width: 0.32 }],
  [{ x: -0.4, y: 0.12, width: 0.32 }, { x: 0, y: 0.36, width: 0.32 }, { x: 0.4, y: 0.12, width: 0.32 }]
];

/** The dwarves stand in a circle around the monster, open at the top so that nobody hides behind its head. */
export function dwarfSpots(count: number): Spot[] {
  if (count <= FEW.length) return FEW[count - 1] ?? [];
  const width = 0.27 * Math.min(1, Math.sqrt(6 / count));
  return Array.from({ length: count }, (_, index) => {
    const angle = (215 - 250 * index / (count - 1)) * Math.PI / 180;
    return { x: 0.46 * Math.cos(angle), y: 0.38 * Math.sin(angle), width };
  });
}

/** The monsters in the middle of that circle, side by side. */
export function monsterSpots(count: number): Spot[] {
  if (count <= 1) return [{ x: 0, y: -0.06, width: 0.74 }];
  const width = 0.5, step = 0.32 / (count - 1);
  return Array.from({ length: count }, (_, index) => ({ x: index * step - 0.16, y: -0.06, width }));
}
