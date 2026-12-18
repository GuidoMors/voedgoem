import assert from "node:assert/strict";
import test from "node:test";
import { WHOLE, deviceOf, planPlay, planWatch, type Box, type Item } from "./layout";

// Your team first. 0 as the second value marks free-for-all.
const MIXES: { name: string; sizes: number[]; teams: boolean }[] = [
  ...[1, 2, 3, 6, 7, 12, 20].map(players => ({ name: `${players} free-for-all`, sizes: Array<number>(players).fill(1), teams: false })),
  ...[[2, 2, 2], Array<number>(8).fill(2), Array<number>(6).fill(3), [4, 4, 4, 4, 4], [5, 5, 5], [10, 10], [1, 5, 2], [12, 6, 1, 1], [6, 12, 1, 1], [1, 12, 6, 1],
    [1, 19], [19, 1], [2], [5], [20], [13, 1, 1, 1, 1, 1, 1, 1], [1, 13, 1, 1, 1, 1, 1, 1]].map(sizes => ({ name: `teams ${sizes.join("-")}`, sizes, teams: true }))
];
const SCREENS = [
  [320, 560, true], [360, 640, true], [390, 844, true], [430, 932, true],
  [568, 320, true], [667, 331, true], [844, 390, true], [932, 430, true],
  [744, 1133, true], [820, 1180, true], [1024, 1366, true], [1024, 700, true], [1133, 744, true], [1180, 820, true], [1366, 1024, true],
  [1024, 640, false], [1280, 600, false], [1280, 730, false], [1366, 590, false], [1440, 800, false], [1920, 880, false], [2560, 1300, false], [3440, 1300, false]
].map(([width, height, touch]) => ({ width: width as number, height: height as number, touch: touch as boolean }));

const items = (sizes: number[]): Item[] => sizes.map((size, index) => ({ id: String(index), columns: size * 10 }));
const overlap = (a: Box, b: Box) => a.left < b.left + b.width - 0.5 && b.left < a.left + a.width - 0.5 && a.top < b.top + b.height - 0.5 && b.top < a.top + a.height - 0.5;

function check(label: string, screen: { width: number; height: number }, boxes: [string, Box][]) {
  boxes.forEach(([name, box], index) => {
    assert.ok(box.left >= -0.5 && box.top >= -0.5 && box.left + box.width <= screen.width + 0.5 && box.top + box.height <= screen.height + 0.5,
      `${label}: ${name} is off the screen: ${JSON.stringify(box)}`);
    for (const [other, otherBox] of boxes.slice(index + 1)) assert.ok(!overlap(box, otherBox), `${label}: ${name} overlaps ${other}: ${JSON.stringify([box, otherBox])}`);
  });
}

test("solo Tetris layout fits every mix of teams on every screen without overlaps", () => {
  for (const screen of SCREENS) for (const { name, sizes, teams } of MIXES) {
    const label = `${screen.width}x${screen.height} ${name}`;
    const all = items(sizes);
    const plan = planPlay(screen, all[0].columns, all.slice(1), teams);
    const menu: [string, Box][] = screen.touch ? [["menu", { left: screen.width - 54, top: 10, width: 44, height: 40 }]] : [];
    check(label, screen, [
      ["board", plan.board], ["stats", plan.stats], ["status", plan.status], ...menu,
      ...(plan.next ? [["next", plan.next] as [string, Box]] : []),
      ...(plan.strip ? [["strip", plan.strip] as [string, Box]] : []),
      ...plan.minis.map(mini => [`mini ${mini.id}`, mini.box] as [string, Box]),
      ...Object.entries(plan.buttons ?? {})
    ]);
    assert.ok(Math.abs(plan.board.left + plan.board.width / 2 - screen.width / 2) <= 1, `${label}: your board is centred`);
    assert.ok(plan.cell >= 10, `${label}: blocks of ${plan.cell}px`);
    const phone = deviceOf(screen) === "phone";
    assert.equal(plan.minis.filter(mini => mini.id !== WHOLE).length, phone ? 0 : all.length - 1, `${label}: other boards`);
    assert.equal(!!plan.strip || plan.minis.some(mini => mini.id === WHOLE), plan.view < all[0].columns, `${label}: whole-team view`);
  }
});

test("solo Tetris layout shows all boards at once when watching", () => {
  for (const screen of SCREENS) for (const { name, sizes, teams } of MIXES) for (const own of [false, true]) {
    const plan = planWatch(screen, items(sizes), teams, own);
    const label = `${screen.width}x${screen.height} watching ${name}`;
    assert.equal(plan.minis.length, sizes.length, label);
    check(label, screen, [["head", plan.head], ...plan.minis.map(mini => [`board ${mini.id}`, mini.box] as [string, Box])]);
  }
});

test("solo Tetris layout matches the approved mocks", () => {
  const plan = (width: number, height: number, touch: boolean, sizes: number[], teams = true) => planPlay({ width, height, touch }, sizes[0] * 10, items(sizes).slice(1), teams);
  const solo = plan(1280, 730, false, [1, 1, 1, 1, 1, 1], false);
  assert.ok(solo.minis.some(mini => mini.box.left < solo.board.left) && solo.minis.some(mini => mini.box.left > solo.board.left), "desktop: boards on both sides");
  const fives = plan(1280, 730, false, [5, 5, 5]);
  assert.equal(fives.view, 50);
  assert.ok(fives.minis.every(mini => mini.box.top > fives.board.top + fives.board.height), "desktop: wide teams go below");
  assert.equal(plan(1280, 730, false, [10, 10]).view, 50, "desktop: 50 columns that follow your piece");
  const pairs = plan(1180, 820, true, Array<number>(8).fill(2));
  assert.ok(pairs.minis.every(mini => mini.box.left + mini.box.width <= pairs.board.left || mini.box.left >= pairs.board.left + pairs.board.width), "sideways tablet: teams of 2 at the sides");
  const phone = plan(390, 844, true, [2, 2, 2]);
  assert.equal(phone.view, 13);
  assert.ok(phone.strip);
  const { left, right, rotateBack, down, rotate, hard } = plan(844, 390, true, [2, 2]).buttons!;
  assert.ok(left.left < rotateBack.left && hard.left < right.left && left.height > 2 * down.height, "sideways: tall left and right on the outside");
  assert.ok(rotateBack.top < down.top && rotate.top < hard.top, "sideways: rotate above drop");
});
