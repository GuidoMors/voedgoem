/**
 * Markings that show on a house what is known about its player. A marking is drawn in the same
 * 120 x 104 box as the house, and every kind has its own place, so several can be combined.
 */

/** The colours a marking is made of, from back to front. */
export const MARK_COLORS = {
  ink: "#0b1427", wood: "#8a5a2e", red: "#f0343a", green: "#35ab70", purple: "#a66bea", pink: "#ff7fb0", orange: "#ff9a3c",
  blue: "#9fdcff", gold: "#ffd35a", white: "#ffffff", fold: "#dc9a2c", trim: "#b3242b", detail: "#0b1427", liqG: "#35ab70", liqP: "#a66bea"
} as const;
export type MarkColor = keyof typeof MARK_COLORS;
type MarkPaths = Partial<Record<MarkColor, string>>;
/** Parts without an outline of their own. */
export const FLAT_COLORS: MarkColor[] = ["ink", "detail", "fold", "trim", "liqG", "liqP"];

const f = (n: number) => +n.toFixed(1);
const rect = (x: number, y: number, w: number, h: number) => `M${f(x)} ${f(y)} h${f(w)} v${f(h)} h${f(-w)}Z`;
const disc = (x: number, y: number, r: number) => `M${f(x - r)} ${f(y)} a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const poly = (p: number[][]) => 'M' + p.map(([x, y]) => `${f(x)} ${f(y)}`).join(' L') + 'Z';
const bar = (x1: number, y1: number, x2: number, y2: number, w: number) => { const l = Math.hypot(x2 - x1, y2 - y1), a = (y2 - y1) / l * w / 2, c = (x2 - x1) / l * w / 2; return poly([[x1 - a, y1 + c], [x2 - a, y2 + c], [x2 + a, y2 - c], [x1 + a, y1 - c]]); };
const cross = (x: number, y: number, s: number, w: number) => bar(x - s, y - s, x + s, y + s, w) + bar(x + s, y - s, x - s, y + s, w);
const heart = (x: number, y: number, s: number) => `M${f(x)} ${f(y + s)} C${f(x - s * 1.7)} ${f(y - s * .2)} ${f(x - s * .8)} ${f(y - s * 1.3)} ${f(x)} ${f(y - s * .45)} C${f(x + s * .8)} ${f(y - s * 1.3)} ${f(x + s * 1.7)} ${f(y - s * .2)} ${f(x)} ${f(y + s)}Z`;
const shield = (x: number, y: number, s: number) => `M${f(x - s)} ${f(y - s)} H${f(x + s)} V${f(y + s * .2)} Q${f(x + s)} ${f(y + s * 1.1)} ${f(x)} ${f(y + s * 1.5)} Q${f(x - s)} ${f(y + s * 1.1)} ${f(x - s)} ${f(y + s * .2)}Z`;
const star = (x: number, y: number, s: number) => `M${f(x)} ${f(y - s)} Q${f(x + s * .15)} ${f(y - s * .15)} ${f(x + s)} ${f(y)} Q${f(x + s * .15)} ${f(y + s * .15)} ${f(x)} ${f(y + s)} Q${f(x - s * .15)} ${f(y + s * .15)} ${f(x - s)} ${f(y)} Q${f(x - s * .15)} ${f(y - s * .15)} ${f(x)} ${f(y - s)}Z`;
const paw = (x: number, y: number, s: number) => disc(x, y, f(s * .62)) + disc(x - s * .75, y - s * .65, f(s * .3)) + disc(x - s * .27, y - s * 1.05, f(s * .3)) + disc(x + s * .27, y - s * 1.05, f(s * .3)) + disc(x + s * .75, y - s * .65, f(s * .3));
const wave = (x: number, y: number, h: number, w: number) => { const p: number[][] = [], q: number[][] = []; for (let i = 0; i <= 12; i++) { const t = i / 12, dx = Math.sin(t * Math.PI * 2) * 3.4, yy = y - h * t, ww = w * (1 - t * .6); p.push([x + dx - ww, yy]); q.unshift([x + dx + ww, yy]); } return poly([...p, ...q]); };
const flame = (x: number, y: number, s: number) => `M${f(x)} ${f(y - s * 1.6)} Q${f(x + s * .3)} ${f(y - s * .8)} ${f(x + s * .8)} ${f(y - s * .3)} Q${f(x + s * .9)} ${f(y + s * .7)} ${f(x)} ${f(y + s * .7)} Q${f(x - s * .9)} ${f(y + s * .7)} ${f(x - s * .75)} ${f(y - s * .2)} Q${f(x - s * .2)} ${f(y - s * .6)} ${f(x)} ${f(y - s * 1.6)}Z`;
const flask = (x: number, y: number) => ({ glass: `M${x - 3} ${y - 22} H${x + 3} V${y - 14} L${x + 9} ${y - 3} Q${x + 9} ${y} ${x + 6} ${y} H${x - 6} Q${x - 9} ${y} ${x - 9} ${y - 3} L${x - 3} ${y - 14}Z`, liq: `M${x - 4.6} ${y - 10} H${x + 4.6} L${x + 7.6} ${y - 3.5} Q${x + 7} ${y - 1.5} ${x + 5} ${y - 1.5} H${x - 5} Q${x - 7} ${y - 1.5} ${x - 7.6} ${y - 3.5}Z` });
const bubble = (x: number, y: number) => `M${x - 15} ${y - 10} H${x + 15} V${y + 8} H${x - 2} L${x - 9} ${y + 16} V${y + 8} H${x - 15}Z`;
// anchors: door centre x / top / width, front gable, roof top
interface Anchor { dx: number; dy: number; dw: number; gx: number; gy: number; tx: number; ty: number }
const ANCHORS: Anchor[] = [{ dx: 60, dy: 76, dw: 16, gx: 60, gy: 46, tx: 60, ty: 6 }, { dx: 87, dy: 74, dw: 16, gx: 67, gy: 41, tx: 60, ty: 24 }, { dx: 69, dy: 78, dw: 14, gx: 60, gy: 45, tx: 60, ty: 2 }, { dx: 60, dy: 72, dw: 30, gx: 60, gy: 46, tx: 60, ty: 2 }, { dx: 70, dy: 78, dw: 14, gx: 40, gy: 56, tx: 40, ty: 0 }, { dx: 60, dy: 76, dw: 14, gx: 60, gy: 48, tx: 60, ty: 0 }];
const MARKS = {
  mayor: (_: Anchor): MarkPaths => ({
    wood: rect(110, -8, 4, 109) + rect(108, -4, 43, 3.6),
    gold: disc(112, -12, 5) + disc(152, -2.2, 3) + 'M117 0 Q124 6 132 2 Q140 6 147 0 C151 20 144 40 149 70 Q141 66 132 54 Q124 66 115 70 C119 44 113 22 117 0Z',
    fold: 'M120 2 C118 22 124 42 119 66 L123 62 C127 42 122 22 124 3.6Z M140 3.6 C143 22 138 42 141 62 L145 66 C141 42 147 22 144 2Z M130 3 C132 16 129 30 132 54 L134.5 57 C133 34 135 18 134 3Z',
    trim: 'M115 70 Q124 66 132 54 Q141 66 149 70 L148.4 62 Q140 58 132 46 Q124 58 115.8 62Z',
    detail: 'M123 33 L121.5 20 L127 25.5 L132 16.5 L137 25.5 L142.5 20 L141 33Z M123 35 H141 V38 H123Z'
  }),
  candidate: (a: Anchor): MarkPaths => ({ red: poly([[a.gx - 7, a.gy + 6], [a.gx - 1, a.gy + 6], [a.gx - 4, a.gy + 21], [a.gx - 8, a.gy + 17]]) + poly([[a.gx + 1, a.gy + 6], [a.gx + 7, a.gy + 6], [a.gx + 8, a.gy + 17], [a.gx + 4, a.gy + 21]]), blue: disc(a.gx, a.gy, 10), white: disc(a.gx, a.gy, 5) }),
  dead: (_: Anchor): MarkPaths => ({ ink: 'M100 66 H107 V76 H116 V83 H107 V102 H100 V83 H91 V76 H100Z' }),
  smelly: (a: Anchor): MarkPaths => ({ green: wave(a.tx - 24, a.ty + 14, 24, 2.6) + wave(a.tx - 12, a.ty + 3, 24, 2.6) + wave(a.tx - 36, a.ty + 25, 24, 2.6) }),
  away: (a: Anchor): MarkPaths => ({ wood: bar(a.dx - 13, a.dy + 2, a.dx + 13, a.dy + 20, 5) + bar(a.dx + 13, a.dy + 2, a.dx - 13, a.dy + 20, 5) + bar(a.dx - 14, a.dy + 11, a.dx + 14, a.dy + 11, 5), detail: [14, 23, 32, 41, 50, 59].map((v, i) => [a.dx > 80 ? a.dx - v : a.dx + v, i % 2 ? 102 : 106]).map(([x, y]) => `M${x - 3} ${y} a3.4 1.8 0 1 0 6.8 0 a3.4 1.8 0 1 0 -6.8 0Z`).join('') }),
  won: (_: Anchor): MarkPaths => { const s: Record<string, string> = { red: '', green: '', purple: '', gold: '' }, k = Object.keys(s); for (let i = 0; i < 9; i++) { const t = i / 8; s[k[i % 4]] += disc(12 + 96 * t, 62 + 12 * Math.sin(Math.PI * t), 4.4); } return s; },
  voting: (a: Anchor): MarkPaths => ({ gold: rect(a.dx - a.dw / 2, a.dy, a.dw, 100 - a.dy) + poly([[a.dx - a.dw / 2, 100], [a.dx + a.dw / 2, 100], [a.dx + a.dw / 2 + 12, 108], [a.dx - a.dw / 2 - 12, 108]]) }),
  spared: (a: Anchor): MarkPaths => ({ green: disc(a.dx, a.dy + 10, 10), detail: disc(a.dx, a.dy + 10, 4.5), gold: poly([[a.dx - 7, a.dy + 16], [a.dx, a.dy + 19], [a.dx + 7, a.dy + 16], [a.dx + 7, a.dy + 24], [a.dx, a.dy + 20], [a.dx - 7, a.dy + 24]]) }),
  risk: (a: Anchor): MarkPaths => ({ white: cross(a.dx, a.dy + 12, 9, 5) }),
  lynch: (_: Anchor): MarkPaths => ({ wood: rect(40, 70, 4, 34) + rect(108, 66, 4, 38) + rect(92, 74, 3, 30), orange: flame(42, 64, 10) + flame(110, 60, 10), gold: flame(42, 66, 5) + flame(110, 62, 5), white: 'M84 58 H87 V70 H92 V56 H95 V70 H100 V58 H103 V75 H84Z' }),
  suspect: (a: Anchor): MarkPaths => ({ white: rect(a.gx - 10, a.gy - 11, 20, 27), detail: disc(a.gx, a.gy - 3, 5) + `M${a.gx - 7} ${a.gy + 9} Q${a.gx - 7} ${a.gy + 3} ${a.gx} ${a.gy + 3} Q${a.gx + 7} ${a.gy + 3} ${a.gx + 7} ${a.gy + 9}Z` + rect(a.gx - 7, a.gy + 11, 14, 2.4) }),
  advocate: (a: Anchor): MarkPaths => ({ gold: rect(a.gx - 1.5, a.gy - 13, 3, 26) + rect(a.gx - 15, a.gy - 11, 30, 3) + rect(a.gx - 7, a.gy + 12, 14, 3) + `M${a.gx - 20} ${a.gy + 2} H${a.gx - 6} Q${a.gx - 13} ${a.gy + 11} ${a.gx - 20} ${a.gy + 2}Z M${a.gx + 6} ${a.gy + 2} H${a.gx + 20} Q${a.gx + 13} ${a.gy + 11} ${a.gx + 6} ${a.gy + 2}Z` }),
  interrupted: (a: Anchor): MarkPaths => ({ white: bubble(a.tx + 36, a.ty + 8), detail: cross(a.tx + 36, a.ty + 7, 5, 3.4) }),
  ghost: (a: Anchor): MarkPaths => ({ blue: bubble(a.tx + 36, a.ty + 8), detail: disc(a.tx + 28, a.ty + 7, 2.2) + disc(a.tx + 36, a.ty + 7, 2.2) + disc(a.tx + 44, a.ty + 7, 2.2) }),
  spirit: (a: Anchor): MarkPaths => ({ blue: `M${a.tx - 19} ${a.ty - 9} a19 6.5 0 1 0 38 0 a19 6.5 0 1 0 -38 0Z M${a.tx - 13} ${a.ty - 9} a13 3 0 1 1 26 0 a13 3 0 1 1 -26 0Z` + star(a.tx - 34, a.ty + 10, 7) + star(a.tx + 36, a.ty + 4, 9) }),
  love: (a: Anchor): MarkPaths => ({ pink: heart(a.tx + 20, a.ty + 4, 9) + heart(a.tx + 36, a.ty + 18, 7) + heart(a.tx + 35, a.ty - 5, 5) }),
  imitated: (_: Anchor): MarkPaths => ({ orange: paw(50, 105, 5.5) + paw(68, 102, 5.5) + paw(86, 106, 5.5) + paw(104, 101, 5.5) }),
  cut: (_: Anchor): MarkPaths => ({ red: 'M18 62 Q60 74 106 58 Q62 86 18 70Z ' + [[36, 14], [52, 22], [66, 12], [80, 20], [93, 10]].map(([x, l]) => `M${x - 2} 70 H${x + 2} V${70 + l} a2 2.4 0 1 1 -4 0Z`).join('') }),
  victim: (_: Anchor): MarkPaths => ({ red: 'M44 8 Q44 56 24 98 Q34 54 36 10Z M66 4 Q67 56 48 102 Q57 54 57 5Z M89 8 Q91 56 73 98 Q81 54 80 10Z' }),
  protected: (a: Anchor): MarkPaths => ({ ink: shield(a.dx, a.dy + 8, 13), blue: shield(a.dx, a.dy + 8, 10.5), detail: rect(a.dx - 1.5, a.dy - 2.5, 3, 25) + rect(a.dx - 10.5, a.dy + 5, 21, 3) }),
  saved: (_: Anchor): MarkPaths => { const q = flask(100, 104); return { white: q.glass, liqG: q.liq }; },
  poisoned: (_: Anchor): MarkPaths => { const q = flask(100, 104); return { white: q.glass, liqP: q.liq, purple: disc(96, 74, 3) + disc(104, 66, 4) + disc(98, 56, 2.6) }; },
  tip: (a: Anchor): MarkPaths => ({ blue: star(a.tx - 32, a.ty + 10, 9) + star(a.tx + 30, a.ty + 6, 11) + star(a.tx + 2, a.ty - 10, 8) + star(104, 66, 7) + star(14, 60, 7) }),
  warned: (a: Anchor): MarkPaths => ({ gold: poly([[a.tx, a.ty - 18], [a.tx + 15, a.ty + 8], [a.tx - 15, a.ty + 8]]), detail: rect(a.tx - 1.6, a.ty - 9, 3.2, 9) + disc(a.tx, a.ty + 3.6, 1.9) })
} satisfies Record<string, (anchor: Anchor) => MarkPaths>;

export type Mark = keyof typeof MARKS;

/** Where the sign with a role icon hangs on each house shape. */
export const signSpot = (shape: number) => ({ x: ANCHORS[shape].gx, y: ANCHORS[shape].gy });

/** The combined drawing of several markings on one house, one path per colour. */
export function markPaths(marks: Mark[], shape: number): MarkPaths {
  const result: MarkPaths = {};
  for (const mark of marks) {
    for (const [color, path] of Object.entries(MARKS[mark](ANCHORS[shape])) as [MarkColor, string][]) {
      result[color] = (result[color] ?? "") + path;
    }
  }
  return result;
}
