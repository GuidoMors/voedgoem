/** Artwork of the village: houses, the markings on them, the forest and the rings in the snow. */

export interface HouseShape { wall: string; roof: string; snow: string; door: string; win: string }

/** All shapes are drawn in a 120 x 104 box. */
export const HOUSES: HouseShape[] = [
  // gable house
  {
    wall: "M26 58 L60 24 L94 58 V100 H26Z",
    roof: "M12 60 L60 12 L108 60 L101 67 L60 27 L19 67Z",
    snow: "M10 58 L60 6 L110 58 Q104 62 100 57 Q94 60 90 50 Q82 50 78 39 Q68 38 60 22 Q52 38 43 38 Q39 49 31 49 Q27 60 20 57 Q14 62 10 58Z",
    door: "M52 76 H68 V100 H52Z",
    win: "M34 66 H40 V72 H34Z M42 66 H48 V72 H42Z M34 74 H40 V80 H34Z M42 74 H48 V80 H42Z M72 66 H78 V72 H72Z M80 66 H86 V72 H80Z M72 74 H78 V80 H72Z M80 74 H86 V80 H80Z M56 44 H64 V54 H56Z"
  },
  // long house
  {
    wall: "M18 56 H102 V100 H18Z M76 10 H88 V34 H76Z",
    roof: "M8 62 L27 28 H93 L112 62Z",
    snow: "M9 59 L27 24 H93 L111 59 Q103 63 98 54 Q90 60 83 49 Q74 55 67 47 Q58 55 50 48 Q42 56 35 50 Q28 60 21 55 Q16 63 9 59Z M74 6 H90 V12 H74Z",
    door: "M79 74 H95 V100 H79Z",
    win: "M36 70 H43 V77 H36Z M45 70 H52 V77 H45Z M36 79 H43 V86 H36Z M45 79 H52 V86 H45Z M59 70 H66 V77 H59Z M68 70 H75 V77 H68Z M59 79 H66 V86 H59Z M68 79 H75 V86 H68Z"
  },
  // house with shed
  {
    wall: "M34 52 L60 18 L86 52 V100 H34Z M84 72 H110 V100 H84Z",
    roof: "M24 58 L60 8 L96 58 L89 63 L60 24 L31 63Z M82 74 L88 64 H108 L116 76Z",
    snow: "M22 56 L60 2 L98 56 Q91 61 87 52 Q80 52 77 40 Q68 36 60 19 Q52 36 43 40 Q40 52 33 52 Q29 61 22 56Z M82 72 L88 61 H108 L117 73 Q108 77 103 70 Q94 76 90 70 Q86 75 82 72Z",
    door: "M62 78 H76 V100 H62Z",
    win: "M42 68 H48 V75 H42Z M50 68 H56 V75 H50Z M42 77 H48 V84 H42Z M50 77 H56 V84 H50Z M55 42 H65 V54 H55Z M92 82 H102 V90 H92Z"
  },
  // barn
  {
    wall: "M22 56 L32 32 L60 14 L88 32 L98 56 V100 H22Z",
    roof: "M12 59 L26 27 L60 8 L94 27 L108 59 L100 63 L86 35 L60 20 L34 35 L20 63Z",
    snow: "M10 57 L24 23 L60 2 L96 23 L110 57 Q104 62 100 54 Q94 55 93 44 Q86 44 84 34 Q76 36 73 26 Q65 28 60 17 Q55 28 47 26 Q44 36 36 34 Q34 44 27 44 Q26 55 20 54 Q16 62 10 57Z",
    door: "M45 70 H59 V100 H45Z M61 70 H75 V100 H61Z",
    win: "M52 42 H59 V54 H52Z M61 42 H68 V54 H61Z M28 70 H34 V76 H28Z M28 78 H34 V84 H28Z M36 70 H41 V76 H36Z M36 78 H41 V84 H36Z M79 70 H84 V76 H79Z M79 78 H84 V84 H79Z M86 70 H92 V76 H86Z M86 78 H92 V84 H86Z"
  },
  // tower house
  {
    wall: "M24 38 H56 V100 H24Z M54 64 H104 V100 H54Z",
    roof: "M15 46 L40 6 L65 46Z M54 70 V52 H96 L113 70Z",
    snow: "M13 44 L40 -2 L67 44 Q61 48 57 39 Q51 41 48 29 Q42 29 40 19 Q38 29 32 29 Q29 41 23 39 Q19 48 13 44Z M56 64 V48 H97 L113 67 Q106 71 101 62 Q94 68 87 59 Q80 66 73 58 Q66 67 56 64Z",
    door: "M63 78 H77 V100 H63Z",
    win: "M35 64 V55 Q40 48 45 55 V64Z M35 74 H39 V80 H35Z M41 74 H45 V80 H41Z M35 82 H39 V88 H35Z M41 82 H45 V88 H41Z M83 77 H89 V83 H83Z M91 77 H97 V83 H91Z M83 85 H89 V91 H83Z M91 85 H97 V91 H91Z"
  },
  // cabin
  {
    wall: "M60 18 L100 100 H20Z",
    roof: "M60 8 L111 96 L102 101 L60 26 L18 101 L9 96Z",
    snow: "M6 95 L60 0 L114 95 Q108 101 104 91 Q97 92 97 79 Q89 80 88 66 Q80 66 79 52 Q71 50 69 36 Q63 33 60 20 Q57 33 51 36 Q49 50 41 52 Q40 66 32 66 Q31 80 23 79 Q23 92 16 91 Q12 101 6 95Z",
    door: "M53 76 H67 V100 H53Z",
    win: "M59 42 V58 H49Z M61 42 V58 H71Z M38 79 H43 V85 H38Z M45 79 H50 V85 H45Z M38 87 H43 V93 H38Z M45 87 H50 V93 H45Z M70 79 H75 V85 H70Z M77 79 H82 V85 H77Z M70 87 H75 V93 H70Z M77 87 H82 V93 H77Z"
  }
];

/** A stable house shape per player, spread over all shapes so that one kind does not take over the village. */
export function houseShapes(ids: string[]): Record<string, number> {
  const most = Math.ceil(ids.length / HOUSES.length);
  const used = HOUSES.map(() => 0);
  const shapes: Record<string, number> = {};
  for (const id of [...ids].sort()) {
    let shape = [...id].reduce((hash, letter) => (hash * 31 + letter.charCodeAt(0)) >>> 0, 7) % HOUSES.length;
    while (used[shape] >= most) shape = (shape + 1) % HOUSES.length;
    used[shape]++;
    shapes[id] = shape;
  }
  return shapes;
}

/** A row of fir trees standing on height y, as one path. */
function firs(y: number, lowest: number, highest: number, step: number, from: number, to: number) {
  let seed = step * 31;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const outline = [[-.5, 0], [-.22, .42], [-.34, .4], [-.12, .72], [-.2, .7], [0, 1], [.2, .7], [.12, .72], [.34, .4], [.22, .42], [.5, 0]];
  let path = `M${from} 400 V${y}`;
  for (let x = from; x < to;) {
    const width = step * (.8 + random() * .5);
    const height = lowest + random() * (highest - lowest);
    path += outline.map(([a, b]) => ` L${Math.round(x + width * (a + .5))} ${Math.round(y - height * b)}`).join("");
    x += width;
  }
  return path + " V400Z";
}

/** One continuous forest, wide enough for very wide windows. Both are drawn in viewBox "-2400 0 7200 400". */
export const FOREST_BACK = firs(150, 50, 105, 58, -2400, 4800);
export const FOREST_FRONT = firs(176, 30, 80, 40, -2400, 4800);
const snowfield = (depth: number) => `M-2400 ${depth} V172 C-2000 160 -1700 180 -1300 172 C-1000 166 -200 189 0 176 Q300 156 620 172 T1240 166 T1860 174 T2400 162 C2520 139 2700 160 2960 168 S3500 160 3800 170 S4500 176 4800 166 V${depth}Z`;
export const SNOWFIELD = snowfield(400);
/** The same edge of the snow, deep enough to clip the rings of a whole village. */
export const SNOWFIELD_DEEP = snowfield(2000);
/** The forest on the back of a secret role card, in a 224 x 268 box. */
export const CARD_FOREST = firs(292, 50, 120, 44, 0, 260).replace("M0 400", "M0 292").replace("V400Z", "V292Z");

export const CRESCENT = "M20.5 14.6A9 9 0 0 1 9.4 3.5a9 9 0 1 0 11.1 11.1Z";

export interface VillageSize { width: number; height: number; rx: number; ry: number; /** 2 is an ellipse; higher is squarer. */ shape: number; /** How much vertical distance counts when spacing the houses. */ vertical: number }

/** Seats around the fire, evenly spaced along the ring, clockwise from the top. Offsets from the centre. */
export function seatRing(count: number, { rx, ry, shape, vertical }: VillageSize): { x: number; y: number }[] {
  const steps = 1200;
  const bend = (value: number) => Math.sign(value) * Math.abs(value) ** (2 / shape);
  const points: { x: number; y: number }[] = [];
  const lengths = [0];
  for (let i = 0; i <= steps; i++) {
    const angle = -Math.PI / 2 + 2 * Math.PI * i / steps;
    points.push({ x: bend(Math.cos(angle)) * rx, y: bend(Math.sin(angle)) * ry });
    if (i) lengths.push(lengths[i - 1] + Math.hypot(points[i].x - points[i - 1].x, (points[i].y - points[i - 1].y) * vertical));
  }
  let at = 0;
  return Array.from({ length: count }, (_, seat) => {
    while (lengths[at] < lengths[steps] * seat / count) at++;
    return points[at];
  });
}

/** Below a house: its name, and in a game also a role and a status. */
export const houseLabel = (house: number, tags: boolean) => {
  const name = Math.min(16, Math.max(11, house * .23));
  return { name, height: name * 1.3 + 4 + (tags ? name + 5 : 0) };
};

/** The village that fits in this space: an oval of any shape, with the largest houses that stay clear of each other. */
export function fitVillage(count: number, space: { width: number; height: number }, tags: boolean): VillageSize & { house: number } {
  const width = Math.min(space.width, 912);
  const height = Math.min(space.height, 760);
  let size = { width, height, rx: 0, ry: 0, shape: 2.4, vertical: .78, house: 80 };
  for (let house = 80; house >= 30; house -= 2) {
    const wide = house * 1.16, tall = house * .87 + houseLabel(house, tags).height;
    // A rounder ring looks best; a squarer one has more room.
    for (const shape of [2.4, 3, 4, 6]) for (const vertical of [.78, 1, 1.25]) {
      size = { width, height, house, shape, vertical, rx: Math.max(0, width / 2 - house * .72), ry: Math.max(0, height / 2 - tall / 2 - 2) };
      const spots = seatRing(count, size);
      if (spots.every((spot, index) => spots.slice(index + 1).every(other => Math.abs(spot.x - other.x) >= wide || Math.abs(spot.y - other.y) >= tall))) return size;
    }
  }
  // Too many for a very small screen: they touch here and there.
  return { ...size, shape: 3, vertical: 1 };
}
