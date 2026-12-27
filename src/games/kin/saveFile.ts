import { COLS, ROWS, cornersOf } from "./geometry";
import type { KinHistoryEntry, KinSnapshot } from "./types";

// Save files are made and read here, in the browser. The file is the whole state of the game as readable JSON:
//
// - players are written as "@Anna" instead of their account id;
// - tiles are written as "row 5, column 6" and the sides of tiles as "north-east";
// - the board is drawn as a map, one letter per tile.
//
// Everything can be edited. The server checks the result when the file is loaded (saves.ts).

export const FILE_TYPE = "Kin saved game";
const FORMAT = 1;
const SIDES = ["north-east", "east", "south-east", "south-west", "west", "north-west"];
// The Ark board has two tiles, so a building on it can also be on a side of the second one.
const ALL_SIDES = [...SIDES, ...SIDES.map(side => `second tile ${side}`)];
const LETTERS: Record<string, string> = { "~": "ocean", M: "mountain", F: "forest", A: "farmland", P: "plains", S: "snow", D: "desert" };
const LETTER_OF = Object.fromEntries(Object.entries(LETTERS).map(([letter, terrain]) => [terrain, letter]));

const HELP = [
  "You can edit everything in this file. Save it and load it in Kin to play on from it.",
  "Players are written as @name. To let someone else play, choose who takes each seat when you load the file.",
  "Tiles are written as \"row 5, column 6\"; row 1, column 1 is at the top left. \"the Ark\" is the Ark board.",
  "On the map, odd rows start further to the left than even rows. The letters are explained under \"letters\".",
  "This file shows the secrets of all players."
];

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type Dict = { [key: string]: Json };
const isDict = (value: unknown): value is Dict => typeof value === "object" && value !== null && !Array.isArray(value);
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const tileText = (tile: number) => tile < 0 ? "the Ark" : `row ${Math.floor(tile / COLS) + 1}, column ${(tile % COLS) + 1}`;
const TILE_TEXT = /^row (-?\d+), column (-?\d+)$/;
function tileOf(text: string): number {
  if (text === "the Ark") return -1;
  const [, row, column] = (TILE_TEXT.exec(text) ?? []).map(Number);
  if (!(row >= 1 && row <= ROWS && column >= 1 && column <= COLS)) throw new Error(`"${text}" is not on the board: it has ${ROWS} rows and ${COLS} columns.`);
  return (row - 1) * COLS + column - 1;
}

// A river runs along the side of a tile. Every edge is named after the first tile that has it.
const edgeOf = (tile: number, side: number) => [cornersOf(tile)[side], cornersOf(tile)[(side + 1) % 6]].sort().join("|");
let edgeNames: Map<string, string> | null = null;
function edgeText(edge: string): string {
  if (!edgeNames) {
    edgeNames = new Map();
    for (let tile = 0; tile < ROWS * COLS; tile++) SIDES.forEach((side, index) => {
      if (!edgeNames!.has(edgeOf(tile, index))) edgeNames!.set(edgeOf(tile, index), `${tileText(tile)}, ${side}`);
    });
  }
  return edgeNames.get(edge) ?? edge;
}
function edgeFrom(text: string): string {
  const at = text.lastIndexOf(", ");
  const side = SIDES.indexOf(text.slice(at + 2));
  if (side < 0) throw new Error(`"${text}" is not the side of a tile. The sides are ${SIDES.join(", ")}.`);
  return edgeOf(tileOf(text.slice(0, at)), side);
}

// Texts written for people; a name in them is not a reference to a player.
const PROSE = new Set(["promise", "title", "label", "username"]);
// Keys whose number is a tile.
const TILE_KEYS = new Set(["tile", "to", "over"]);

// Changes every key and value of the state. `text` gets each string with the key it belongs to.
function convert(value: Json, key: string, text: (value: string, key: string) => Json, number: (value: number, key: string) => Json): Json {
  if (typeof value === "string") return text(value, key);
  if (typeof value === "number") return number(value, key);
  if (Array.isArray(value)) return value.map(entry => convert(entry, key, text, number));
  if (isDict(value)) return Object.fromEntries(Object.entries(value).map(([name, entry]) => [String(text(name, "")), convert(entry, name, text, number)]));
  return value;
}

/** The content of a save file for the game as it is now. */
export function createSave(snapshot: KinSnapshot, savedAt = new Date()): Dict {
  const { save, world } = snapshot;
  if (!save || !world) throw new Error("There is no game to save yet.");
  const names = new Map<string, string>();
  for (const { id, username } of snapshot.seats) names.set(id, [...names.values()].includes(username) ? `${username}_${names.size + 1}` : username);
  // Ids stand alone, or next to one of these signs: "court:<id>", "<id>><id>".
  const ids = new RegExp(`(^|[:>|])(${[...names.keys()].map(escape).join("|") || "(?!)"})(?=$|[:>|])`, "g");
  const inProse = new RegExp(`\\{(${[...names.keys()].map(escape).join("|") || "(?!)"})\\}`, "g");
  const toFile = (value: unknown) => convert(JSON.parse(JSON.stringify(value ?? null)) as Json, "", (text, key) =>
    PROSE.has(key) ? text
      : key === "text" || key === "secret" ? text.replace(inProse, (_, id: string) => `@${names.get(id)}`)
      : text.replace(ids, (_, before: string, id: string) => `${before}@${names.get(id)}`),
  (number, key) => TILE_KEYS.has(key) ? tileText(number) : key === "side" ? ALL_SIDES[number] ?? number : number) as Dict;

  const { version, phase, round, options, players, order, seats: _seats, rng, play, world: setup, chapter, cards, gameId, recorded, tappedTiles, ...rest } = save as unknown as Dict;
  const { rivers, ...setupRest } = setup as Dict;
  const riverList: string[][] = [];
  for (const [edge, river] of Object.entries(rivers as Record<string, number>)) (riverList[river] ??= []).push(edgeText(edge));
  return {
    file: FILE_TYPE,
    format: FORMAT,
    savedAt: savedAt.toISOString(),
    help: HELP,
    game: { ...toFile({ phase, round, options }), rulesVersion: version, id: gameId ?? null, countedInStatistics: recorded },
    players: (order as string[]).map(id => {
      const { resources, relicsTapped } = (players as Record<string, Dict>)[id];
      return { name: `@${names.get(id)}`, resources, ...(relicsTapped === undefined ? {} : { relicsTapped }) };
    }),
    turn: toFile(play),
    chapter: toFile(chapter),
    board: {
      letters: LETTERS,
      map: Array.from({ length: ROWS }, (_, row) => world.board.slice(row * COLS, (row + 1) * COLS).map(terrain => LETTER_OF[terrain]).join(" ")),
      tappedTiles: (tappedTiles as number[]).map(tileText),
      rivers: Array.from(riverList, river => river ?? [])
    },
    buildings: toFile(world.buildings),
    armies: toFile(world.armies),
    characters: Object.values(toFile(cards)),
    cards: toFile(world.items),
    setup: toFile(setupRest),
    other: toFile(rest),
    randomNumbers: rng,
    history: toFile((snapshot.history ?? []).map(({ id: _id, ...entry }) => entry))
  } as Dict;
}

export interface LoadedFile {
  // The names of the seats in turn order, with what helps to recognise them.
  seats: { name: string; kin: string | null }[];
  round: number;
  phase: string;
  chapter: string;
  savedAt: string | null;
  // The state for the server, once every seat (by its name in the file) has a player id.
  toGame(playerOf: Record<string, string>): Dict;
}

function part(file: Dict, key: string): Dict {
  const value = file[key];
  if (!isDict(value)) throw new Error(`The part "${key}" is missing.`);
  return value;
}
function listPart(file: Dict, key: string): Json[] {
  const value = file[key];
  if (!Array.isArray(value)) throw new Error(`The part "${key}" must be a list.`);
  return value;
}

/** Reads a save file. Throws an Error that says what is wrong with it. */
export function readSave(content: string): LoadedFile {
  let file: Json;
  try {
    file = JSON.parse(content) as Json;
  } catch (error) {
    throw new Error(`This file is not valid JSON. ${error instanceof Error ? error.message : ""}`.trim());
  }
  if (!isDict(file) || file.file !== FILE_TYPE) throw new Error("This is not a Kin save file.");
  if (file.format !== FORMAT) throw new Error("This save file was made by another version of Kin.");
  const saved: Dict = file;
  const game = part(saved, "game");
  const players = listPart(saved, "players").map((player, index) => {
    if (!isDict(player) || typeof player.name !== "string" || !/^@./.test(player.name)) throw new Error(`Player ${index + 1} needs a name that starts with @.`);
    return player as Dict & { name: string };
  });
  const seatNames = players.map(player => player.name);
  const double = seatNames.find((name, index) => seatNames.indexOf(name) !== index);
  if (double) throw new Error(`There are two players with the name ${double}.`);
  const board = part(saved, "board");
  const setup = part(saved, "setup");
  const kinPicks = isDict(setup.kinPicks) ? setup.kinPicks : {};
  const chapter = isDict(saved.chapter) && typeof saved.chapter.current === "string" ? saved.chapter.current
    : isDict(game.options) && typeof game.options.chapter === "string" ? game.options.chapter : "new-dawn";

  const terrain = listPart(board, "map").flatMap((row, index) => {
    const letters = String(row).trim().split(/\s+/);
    if (letters.length !== COLS) throw new Error(`Row ${index + 1} of the map has ${letters.length} tiles instead of ${COLS}.`);
    return letters.map((letter, column) => {
      if (!Object.hasOwn(LETTERS, letter)) throw new Error(`"${letter}" in row ${index + 1}, column ${column + 1} of the map is not a tile.`);
      return LETTERS[letter];
    });
  });
  if (terrain.length !== ROWS * COLS) throw new Error(`The map needs ${ROWS} rows.`);

  const longestFirst = [...seatNames].sort((a, b) => b.length - a.length);
  const inProse = new RegExp(`(${longestFirst.map(escape).join("|")})(?!\\w)`, "g");
  const toGame = (playerOf: Record<string, string>): Dict => {
    const fromFile = (value: Json | undefined) => convert(value ?? null, "", (text, key) => {
      if (PROSE.has(key)) return text;
      if (key === "text" || key === "secret") return text.replace(inProse, name => `{${playerOf[name]}}`);
      if (TILE_KEYS.has(key) && (TILE_TEXT.test(text) || text === "the Ark")) return tileOf(text);
      if (key === "side") {
        if (!ALL_SIDES.includes(text)) throw new Error(`"${text}" is not a side of a tile. The sides are ${SIDES.join(", ")}.`);
        return ALL_SIDES.indexOf(text);
      }
      return text.replace(/(^|[:>|])(@[^:>|]*)(?=$|[:>|])/g, (_, before: string, name: string) => {
        if (!Object.hasOwn(playerOf, name)) throw new Error(`${name} is not in the list of players.`);
        return before + playerOf[name];
      });
    }, number => number) as Dict;
    const rivers: Record<string, number> = {};
    listPart(board, "rivers").forEach((river, index) => { for (const edge of Array.isArray(river) ? river : []) rivers[edgeFrom(String(edge))] = index; });
    const cards = (fromFile(listPart(saved, "characters")) as unknown as Json[]).map((card, index) => {
      if (!isDict(card) || typeof card.id !== "string") throw new Error(`Character ${index + 1} has no id.`);
      return [card.id, card] as const;
    });
    const optional = Object.fromEntries(Object.entries(fromFile(saved.other ?? {})).filter(([, value]) => value !== null));
    const chapterState = fromFile(saved.chapter);
    return {
      ...optional,
      ...(chapterState ? { chapter: chapterState } : {}),
      version: game.rulesVersion,
      phase: game.phase,
      round: game.round,
      options: fromFile(game.options),
      gameId: game.id,
      recorded: game.countedInStatistics,
      order: seatNames.map(name => playerOf[name]),
      players: Object.fromEntries(players.map(({ name, ...player }) => [playerOf[name], player])),
      play: fromFile(saved.turn),
      world: { ...fromFile(setup), rivers },
      terrain,
      tappedTiles: listPart(board, "tappedTiles").map(tile => tileOf(String(tile))),
      buildings: fromFile(listPart(saved, "buildings")),
      armies: fromFile(listPart(saved, "armies")),
      items: fromFile(listPart(saved, "cards")),
      cards: Object.fromEntries(cards),
      rng: saved.randomNumbers,
      history: fromFile(listPart(saved, "history"))
    };
  };

  return {
    seats: seatNames.map(name => ({ name: name.slice(1), kin: typeof kinPicks[name] === "string" ? kinPicks[name] as string : null })),
    round: Number(game.round) || 0,
    phase: isDict(saved.turn) && typeof saved.turn.phase === "string" ? saved.turn.phase : "setup",
    chapter,
    savedAt: typeof saved.savedAt === "string" ? saved.savedAt : null,
    toGame: playerOf => toGame(Object.fromEntries(Object.entries(playerOf).map(([name, id]) => [`@${name}`, id])))
  };
}

const LINE = 150;
/** JSON with every object or list on one line when it fits, so that a building or a card is one line. */
export function stringify(value: Json, indent = ""): string {
  const inline = (entry: Json): string => Array.isArray(entry) ? `[${entry.map(inline).join(", ")}]`
    : isDict(entry) ? Object.keys(entry).length ? `{ ${Object.entries(entry).map(([key, inner]) => `${JSON.stringify(key)}: ${inline(inner)}`).join(", ")} }` : "{}"
    : JSON.stringify(entry);
  const short = inline(value);
  if (typeof value !== "object" || value === null || (indent && indent.length + short.length <= LINE)) return short;
  const deeper = `${indent}  `;
  const lines = Array.isArray(value) ? value.map(entry => deeper + stringify(entry, deeper))
    : Object.entries(value).map(([key, entry]) => `${deeper}${JSON.stringify(key)}: ${stringify(entry, deeper)}`);
  const [open, close] = Array.isArray(value) ? "[]" : "{}";
  return lines.length ? `${open}\n${lines.join(",\n")}\n${indent}${close}` : open + close;
}

export const saveFileName = (snapshot: Pick<KinSnapshot, "round">, now = new Date()) =>
  `kin-round-${snapshot.round}-${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}-${String(now.getHours()).padStart(2, "0")}${String(now.getMinutes()).padStart(2, "0")}.json`;

/** Downloads the game as a file. Nothing is asked from or sent to the server. */
export function downloadSave(snapshot: KinSnapshot) {
  const url = URL.createObjectURL(new Blob([stringify(createSave(snapshot))], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = saveFileName(snapshot);
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** The sentence of a history entry, in pieces, so that players can be shown in bold. */
export function historyParts(text: string, names: Record<string, string>): { text: string; player?: string }[] {
  return text.split(/(\{[^{}]+\})/).filter(Boolean).map(piece => {
    const id = /^\{(.+)\}$/.exec(piece)?.[1];
    return id && names[id] ? { text: names[id], player: id } : { text: id === "city-states" ? "the City States" : id ?? piece };
  });
}

export type { KinHistoryEntry };
