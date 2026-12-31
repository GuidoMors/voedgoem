// The time of an animation: a list of steps that each draw one thing from 0 to 1. `finish` puts everything in its last position at once.

export type Ease = (t: number) => number;
export const smooth: Ease = t => t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
export const out: Ease = t => 1 - (1 - t) ** 3;
export const into: Ease = t => t * t * t;
export const plain: Ease = t => t;
// Goes a little too far and comes back.
export const over: Ease = t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
export const bounce: Ease = t => {
  const n = 7.5625, d = 2.75;
  if (t < 1 / d) return n * t * t;
  if (t < 2 / d) return n * (t - 1.5 / d) ** 2 + 0.75;
  if (t < 2.5 / d) return n * (t - 2.25 / d) ** 2 + 0.9375;
  return n * (t - 2.625 / d) ** 2 + 0.984375;
};
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

interface Item { start: number; ms: number; step: (t: number) => void; ease: Ease }

export class Timeline {
  private items: Item[] = [];
  private clock = 0;

  get busy() { return this.items.length > 0; }

  // Runs `step` from `at` milliseconds from now, for `ms`. Returns when it ends, to put the next step behind it.
  // `step` is not called before its start: whoever adds it sets the first position.
  add(at: number, ms: number, step: (t: number) => void, ease: Ease = smooth): number {
    this.items.push({ start: this.clock + at, ms, step, ease });
    this.items.sort((a, b) => a.start - b.start);
    return at + ms;
  }

  call(at: number, what: () => void): number { return this.add(at, 0, what); }

  advance(ms: number) {
    this.clock += ms;
    for (const item of [...this.items]) {
      if (item.start > this.clock || !this.items.includes(item)) continue;
      const t = item.ms ? Math.min(1, (this.clock - item.start) / item.ms) : 1;
      if (t === 1) this.items.splice(this.items.indexOf(item), 1);
      item.step(item.ease(t));
    }
  }

  // In the order in which the steps start, so that the last one has the last word. Steps may add new ones.
  finish() {
    while (this.items.length > 0) {
      const item = this.items.shift()!;
      this.clock = Math.max(this.clock, item.start + item.ms);
      item.step(item.ease(1));
    }
  }

  clear() { this.items = []; }
}
