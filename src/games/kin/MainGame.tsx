import { useEffect, useMemo, useRef, useState, type ButtonHTMLAttributes, type Ref, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { WorldBoard } from "./Board";
import { BuildingBoard, PhaseBoard, TechnologyBoard } from "./Boards";
import { Plane, type PlaneView } from "./Plane";
import { ArkBoard, type Spot } from "./Buildings";
import { BUILDINGS } from "./buildings.data";
import { isSimplified } from "./chapters";
import { AttackPanel, BattleReport, DefendPanel, ReactionPanel } from "./Battle";
import { AbilityForm, DIRECT_ABILITIES } from "./Neutrals";
import { AREAS, VictoryPanel } from "./Victory";
import { CommonwealthDecision } from "./Commonwealth";
import { useMessages } from "./messages";
import { MOTION_LEVELS, setLife, setMotionLevel, useLife, useMotionLevel } from "./motion";
import { Shows } from "./Shows";
import type { Moments } from "./useMoments";
import { moodOf } from "./world3d/cue";
import { TurnBanner } from "./TurnBanner";
import { foundText, ReclaimPanel, SalvagePanel } from "./Archeology";
import { councilText, CouncilPanel, LAW_TRACKS, LawCard, QuantumPanel } from "./Council";
import { AuctionPanel, auctionText, TacticsPanel } from "./Tactics";
import { PaymentPanel, Steps } from "./Expansion";
import { cardDef, CourtCards, GameCard, ItemCard, type CardPick } from "./Cards";
import { CharacterCard } from "./CharacterCard";
import { CHARACTERS } from "./characters.data";
import { CITY_STATES, INDIGO, kinColor, kinInk, PHASES } from "./colors";
import { empireTask } from "./Empire";
import { RESOURCE_ICON } from "./icons";
import { chapterName, characterName, promiseWarning } from "./labels";
import { NumberInput } from "./NumberInput";
import { BASIC, Btn, capital, Choices, cssVars, Icon, PlayerBar, PlayerChoices, Popup, resourceOptions, Tip } from "./ui";
import { HotkeyPanel, MouseCards, useHotkeys, type HotkeyAction, type HotkeyOption } from "./HotkeyPanel";
import { useReorder } from "./useReorder";
import { ACTION_KEYS, BUILDING_KEYS, chosenSet, clickSource, courtOrder, FIRST_DRAW, inOrder, listKeys, sourceKey, sourceSets, TECHNOLOGY_KEYS, type Draw } from "./hotkeys";
import { BarterComposer, BarterOfferBanner, VerdictBanner } from "./Treaties";
import type { KinItem, KinMessage, KinPlaceOption, KinSnapshot, KinWorld } from "./types";

const RESOURCES: { id: string; name: string; kin?: string; chapter?: string }[] = [
  ...["gold", "lumber", "stone", "food", "gear", "mana", "relic"].map(id => ({ id, name: capital(id) })),
  { id: "tradegood", name: "Tradegoods", kin: "syndicate" },
  { id: "influence", name: "Influence", kin: "hanshu" },
  { id: "virtue", name: "Virtue", kin: "lumon" },
  { id: "authority", name: "Authority", chapter: "empire" }
];

const BOARDS = [
  { id: "world", name: "World board", color: "#17696c" },
  { id: "phase", name: "Phase board", color: "#6f3f93" },
  { id: "building", name: "Building board", color: "#85591f" },
  { id: "technology", name: "Technology board", color: "#2f5f8d" }
] as const;

const COURT_TABS = [
  { id: "characters", name: "Characters", icon: "character" },
  { id: "effects", name: "Effects", icon: "effects" },
  { id: "treaties", name: "Treaties", icon: "treaty" },
  { id: "tactics", name: "Tactics", icon: "tactics" }
] as const;

type BoardId = (typeof BOARDS)[number]["id"];
type CourtTab = (typeof COURT_TABS)[number]["id"];

// The action cards that can be activated.
// Actions that are used as soon as they are confirmed, without another choice, and actions whose target is chosen in the list of hotkeys.
const DIRECT = ["oppose", "overthrow", "rebel", "craftdwarves"];
const LISTED = ["research", "publicize", "dissolve", "revoke", "iron-grip", "ruthless-capitalists"];
// Loong's power for a Move when 1 influence is paid.
const LONG_REACH_POWER = 6;
type ActionId = "move" | "nomads" | "drifting-citadel" | "research" | "publicize" | "barter" | "dissolve" | "build" | "deploy" | "demolish" | "reclaim" | "revoke" | "iron-grip" | "rebel" | "craftdwarves" | "recruit" | "reinforce" | "harvest" | "embark" | "battle" | "explore" | "ruthless-capitalists" | "oppose" | "overthrow" | "unify" | "surpress";
const ACTIONS: ActionId[] = ["move", "nomads", "drifting-citadel", "research", "publicize", "barter", "dissolve", "build", "deploy", "demolish", "reclaim", "revoke", "iron-grip", "rebel", "craftdwarves", "recruit", "reinforce", "harvest", "embark", "battle", "explore", "ruthless-capitalists", "oppose", "overthrow", "unify", "surpress"];

const ARROWS = { left: "M15 2L6 7l9 5", right: "M5 2l9 5-9 5", up: "M4 11l6-6 6 6", down: "M4 4l6 6 6-6" };
function HexButton({ arrow, label, open, onClick, className = "" }: { arrow: keyof typeof ARROWS; label: string; open: boolean; onClick: () => void; className?: string }) {
  return <button type="button" className={`k-hex ${className}`} aria-label={label} title={label} aria-expanded={open} onClick={onClick}><span><svg width="20" height="14" viewBox="0 0 20 14" aria-hidden="true"><path d={ARROWS[arrow]} fill="none" stroke="currentColor" strokeWidth="4" /></svg></span></button>;
}

// The button at the top right. Its label changes with the turn, so it ignores a click right after that:
// a double click on Pass, or pressing the space bar twice, would otherwise also press Force pass and skip the rest of the phase.
const LABEL_REST = 700;
function TopButton({ label, onClick, ...props }: { label: string; ref?: Ref<HTMLButtonElement> } & ButtonHTMLAttributes<HTMLButtonElement>) {
  const changed = useRef(-Infinity);
  const shown = useRef(label);
  useEffect(() => {
    if (shown.current === label) return;
    shown.current = label;
    changed.current = performance.now();
  }, [label]);
  return <button type="button" {...props} onClick={event => { if (performance.now() - changed.current >= LABEL_REST) onClick?.(event); }} className={`k-pass k-slab ${label.length > 8 ? "long" : ""}`}>{label}</button>;
}

function Toast({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  return <div className="k-toast k-slab" role="status"><p>{children}</p><button type="button" className="k-x" aria-label="Close" onClick={onClose}>✕</button></div>;
}

function readOrder(key: string): string[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(list) ? list.filter(entry => typeof entry === "string") : [];
  } catch { return []; }
}

const toggled = (list: string[], id: string) => list.includes(id) ? list.filter(entry => entry !== id) : [...list, id];


export function MainGame({ snapshot, userId, isHost, send: dispatch, hostControls, moments, staged }: { snapshot: KinSnapshot; userId: string; isHost: boolean; send: (action: Record<string, unknown>) => void; hostControls?: ReactNode; moments: Moments; staged: boolean }) {
  const world = snapshot.world as KinWorld;
  const [board, setBoard] = useState<BoardId>("world");
  const boardViews = useRef<Partial<Record<BoardId, PlaneView>>>({});
  const [boardOpen, setBoardOpen] = useState(0);
  const [relicDialog, setRelicDialog] = useState(false);
  const [relicAmount, setRelicAmount] = useState(1);
  const [relicResource, setRelicResource] = useState("gold");
  const [collapsed, setCollapsed] = useState(() => { const small = window.matchMedia("(max-width: 900px)").matches; return { left: small, right: small, bottom: true }; });
  const [standingsOpen, setStandingsOpen] = useState(false);
  const [hostOpen, setHostOpen] = useState(false);
  const [hostSlot, setHostSlot] = useState<HTMLElement | null>(null);
  useEffect(() => setHostSlot(document.getElementById("kin-host-slot")), []);
  const [openedReport, setOpenedReport] = useState(0);
  const [showing, setShowing] = useState(false);
  const fold = (side: "left" | "right" | "bottom") => setCollapsed(current => ({ ...current, [side]: !current[side] }));
  const [preferredCourtTab, setCourtTab] = useState<CourtTab>("characters");
  const myId = snapshot.seats.some(seat => seat.id === userId) ? userId : snapshot.order[0];
  const [selectedId, setSelectedId] = useState(myId);
  const selected = snapshot.seats.find(seat => seat.id === selectedId) ?? snapshot.seats[0];
  const kinOf = (id: string) => world.kins.find(kin => kin.id === world.kinPicks[id]);
  const simplified = isSimplified(snapshot.options);
  const tabName = (tab: (typeof COURT_TABS)[number]) => simplified && tab.id === "characters" ? "Activation" : tab.name;
  const selectedKin = selected ? kinOf(selected.id) : undefined;
  const courtCharacters = CHARACTERS.filter(def => world.charClaims[def.id] === selected?.id);
  // The order in which you laid the characters and activation cards of your own court, kept in this browser for this game.
  const orderKey = `kin-court-order:${window.location.hash}:${userId}`;
  const [savedOrder, setSavedOrder] = useState<{ key: string; list: string[] }>({ key: "", list: [] });
  const courtSaved = savedOrder.key === orderKey ? savedOrder.list : readOrder(orderKey);
  const courtCards = inOrder([
    ...courtCharacters.map(def => ({ key: `character:${def.id}`, def, item: undefined })),
    ...world.items.filter(item => item.zone === `court:${selected?.id}` && cardDef(item.def)?.kind === "activation").map(item => ({ key: `item:${item.id}`, def: undefined, item }))
  ], card => card.key, selected?.id === userId ? courtSaved : []);
  const courtRow = useRef<HTMLDivElement>(null);
  const canCheat = snapshot.testing && isHost;
  const activePlayer = world.play?.turn ?? world.turn;

  const play = world.play;
  const explorationPlacing = !!world.exploration?.placing;
  const canPlaceExploration = explorationPlacing && world.exploration?.player === userId && snapshot.seats.some(seat => seat.id === userId);
  const empire = world.empire;
  const empirePlacing = !!empire?.placing;
  const canPlaceVillage = empirePlacing && empire?.player === userId && snapshot.seats.some(seat => seat.id === userId);
  const chapterPlacing = explorationPlacing || empirePlacing;
  const chapterDecision = chapterPlacing || !!(snapshot.victory?.pending || play?.donation || play?.schemer || play?.oppose);
  const send = (action: Record<string, unknown>) => {
    if (explorationPlacing) {
      if (action.type === "abort" || (action.type === "placeExplorationRuins" && canPlaceExploration && world.exploration?.tiles.includes(Number(action.tile)))) dispatch(action);
      return;
    }
    if (empirePlacing) {
      if (action.type === "abort" || (action.type === "placeNeutralVillage" && canPlaceVillage && empire?.tiles.includes(Number(action.tile)))) dispatch(action);
      return;
    }
    if (!chapterDecision || ["donate", "schemerRespond", "opposeRespond", "chooseChapter"].includes(String(action.type))) dispatch(action);
  };
  const myTurn = !!play && !chapterDecision && play.turn === userId && snapshot.seats.some(seat => seat.id === userId);
  const move = myTurn ? play.move : null;
  // The blocks the army leaves behind on its next step; by default it brings both a treasure and a relic block.
  const [leave, setLeave] = useState<("treasure" | "relic")[]>([]);
  const movingTile = move ? world.armies.find(army => army.id === move.army)?.tile : undefined;
  const carryKinds = (["treasure", "relic"] as const).filter(kind => world.blocks?.some(block => block.tile === movingTile && block.kind === kind));
  const carrying = carryKinds.filter(kind => !leave.includes(kind));
  // The action that is being set up, and which cards are tapped for it: by default the leftmost ones in the court.
  const [action, setAction] = useState<ActionId | null>(null);
  const [draw, setDraw] = useState<Draw>(FIRST_DRAW);
  // The power that the place under the mouse needs (Build and Demolish).
  const [hoverPower, setHoverPower] = useState<number | null>(null);
  // The technology, treaty, law or player that is marked in the list of hotkeys, and the event card that waits for Enter.
  const [mark, setMark] = useState("");
  const [eventId, setEventId] = useState<string | null>(null);
  // Build: the blueprint chosen, and the place or building chosen when more cards or resources still have to be paid.
  const [blueprint, setBlueprint] = useState<string | null>(null);
  const [target, setTarget] = useState<{ place: KinPlaceOption } | null>(null);
  // Reinforce: the first army and then its partner; Embark: the army whose ocean tile is chosen next.
  const [pair, setPair] = useState<{ first: string; second?: string } | null>(null);
  const [embarkArmy, setEmbarkArmy] = useState<string | null>(null);
  // Battle: the tile that is attacked, once the army is chosen.
  const [strikeTile, setStrikeTile] = useState<number | null>(null);
  // Reclaim: the tile building chosen.
  const [reclaimAt, setReclaimAt] = useState<string | null>(null);
  // Salvage: the building to demolish, with the cards that pay, while the resources to gain back are chosen.
  const [salvageAt, setSalvageAt] = useState<{ building: string; name: string; needed: number; cards: { kind: string; id: string }[] } | null>(null);
  const [chosenPay, setPay] = useState<string | null>(null);
  const [guildResource, setGuildResource] = useState("gold");
  const [dedication, setDedication] = useState("gold");
  const [observatoryKins, setObservatoryKins] = useState<string[]>([]);
  const [longReach, setLongReach] = useState(false);
  const [revokeWith, setRevokeWith] = useState<string | null>(null);
  const [lawTrack, setLawTrack] = useState<"rebel" | "kingdom">("rebel");
  const [openAbility, setOpenAbility] = useState<string | null>(null);
  const { open: messages, close: closeMessages } = useMessages(`kin-messages:${window.location.hash}:${userId}`, snapshot.resultMessages ?? []);
  const [exploreChoice, setExploreChoice] = useState("warp");
  const [calcOpen, setCalcOpen] = useState(false);
  const [calc, setCalc] = useState({ target: "", action: "", character: "" });
  const [deepOpen, setDeepOpen] = useState<"chosen-thrall" | "whispered-gifts" | null>(null);
  const [deep, setDeep] = useState({ character: "", to: "", card: "" });
  const available = myTurn && !move && play.options ? play.options : null;
  // The cards that can pay for an action: those of the phase, or for Surpress every untapped card.
  // The armies that can move with a card of this power.
  const movers = (power: number): string[] => available?.armiesByPower?.[power] ?? available?.armies ?? [];
  // Only the cards that can move an army; Loong can also do it with Long Reach.
  const moveSources = () => {
    const able = available!.sources.filter(source => movers(source.power).length > 0 || (source.kind === "character" && source.id === "loong" && !!available!.longReach && movers(LONG_REACH_POWER).length > 0));
    return able.length > 0 ? able : available!.sources;
  };
  const sourcesOf = (def: string | null) => !available ? [] : def === "move" ? moveSources() : def === "surpress" ? available.surpressSources ?? [] : def === "battle" ? available.battleSources ?? available.sources : available.sources;
  const sources = action ? courtOrder(sourcesOf(action), world.items, courtSaved) : [];
  // Only what the untapped cards together have enough power for.
  const totalPower = (available?.sources ?? []).reduce((sum, source) => sum + source.power, 0);
  const buildOptions = (available?.build ?? []).map(option => ({ ...option, places: option.places.filter(place => place.power <= totalPower) })).filter(option => option.places.length > 0);
  const demolishOptions = (available?.demolish ?? []).filter(option => option.power <= totalPower);
  const chosenBlueprint = action === "build" ? buildOptions.find(option => option.def === blueprint) : undefined;
  // Influential: 1 influence replaces the 5 power of Revoke, so only one card is tapped.
  const byInfluence = !!available?.revokeInfluence && (totalPower < 5 || revokeWith === "influence");
  const needFor = (power: number | undefined) => target?.place.power ?? hoverPower ?? power ?? 0;
  const need = action === "build" ? (chosenBlueprint ? needFor(Math.min(...chosenBlueprint.places.map(place => place.power))) : 0)
    : action === "demolish" ? needFor(Math.min(...demolishOptions.map(option => option.power)))
    : action === "revoke" ? (byInfluence ? 0 : 5) : action === "iron-grip" ? Math.max(1, available?.ironGrip?.power ?? 1) : 0;
  const sourcesText = JSON.stringify(sources);
  const sets = useMemo(() => sourceSets(JSON.parse(sourcesText), need), [sourcesText, need]);
  const pool = chosenSet(sets, draw);
  const picked = pool.length > 0 ? pool[0] : null;
  const refs = (cards: typeof pool) => cards.map(source => ({ kind: source.kind, id: source.id }));
  const activeLawIds = world.activeLaws ?? (world.kingdom ? [...world.kingdom.rebel, ...world.kingdom.kingdom] : world.law ? [world.law.id] : []);
  const forbiddenActions = world.forbiddenActions?.[userId] ?? (world.kingdom ? [] : world.law?.forbids ?? []);
  const isForbidden = (def: string) => forbiddenActions.includes(def);
  const revokeLawIds = available?.revokeLaws ?? activeLawIds;
  const commonwealth = world.commonwealth;
  const partyLeader = commonwealth ? commonwealth.members.includes(userId) ? commonwealth.leader : commonwealth.oppositionLeader : null;
  const personalGold = (player: string) => snapshot.seats.find(seat => seat.id === player)?.resources.gold ?? 0;
  const usable = (def: string) => !!available && sourcesOf(def).length > 0 && !isForbidden(def) && (
    def === "oppose" ? play?.phase === "control" && !!commonwealth && userId !== commonwealth.leader && userId !== commonwealth.oppositionLeader
    : def === "overthrow" ? play?.phase === "control" && !!partyLeader && partyLeader !== userId && personalGold(userId) > personalGold(partyLeader)
    : def === "revoke" ? !!available.revoke && revokeLawIds.length > 0 && (totalPower >= 5 || !!available.revokeInfluence)
    : def === "iron-grip" ? !!available.ironGrip && available.ironGrip.laws.length > 0 && totalPower >= available.ironGrip.power
    : def === "rebel" ? !!available.rebel
    : def === "unify" ? (available.unify?.length ?? 0) > 0
    : def === "surpress" ? (available.surpress?.length ?? 0) > 0
    : def === "move" ? available.armies.length > 0
    : def === "research" ? available.research.length > 0
    : def === "publicize" ? available.publicize.length > 0
    : def === "barter" ? (available.barter?.targets.length ?? 0) > 0
    : def === "build" ? buildOptions.length > 0
    : def === "deploy" ? (available.deploy?.length ?? 0) > 0
    : def === "demolish" ? demolishOptions.length > 0
    : def === "recruit" ? (available.recruit?.length ?? 0) > 0
    : def === "reinforce" ? (available.reinforce?.length ?? 0) > 0
    : def === "harvest" ? (available.harvest?.length ?? 0) > 0
    : def === "embark" ? (available.embark?.length ?? 0) > 0
    : def === "battle" ? (available.battle?.length ?? 0) > 0
    : def === "explore" ? (available.explore?.length ?? 0) > 0
    : def === "reclaim" ? (available.reclaim?.length ?? 0) > 0
    : def === "craftdwarves" ? !!available.craft
    : def === "nomads" ? (available.nomads?.length ?? 0) > 0
    : def === "ruthless-capitalists" ? (available.ruthless?.length ?? 0) > 0
    : def === "drifting-citadel" ? (available.drift?.length ?? 0) > 0
    : available.dissolve.length > 0
  );
  const actionCardIds = available && !action
    ? world.items.filter(item => (item.zone === "board:phase" || item.zone === `court:${userId}`) && ACTIONS.includes(item.def as ActionId) && usable(item.def)).map(item => item.id)
    : [];
  const unusableReason = (def: string): string => {
    if (isForbidden(def)) return world.kingdom ? "An effective Kingdom law forbids this action." : `${world.law?.name ?? "The active law"} is enacted: this card is forbidden.`;
    if (sourcesOf(def).length === 0) return simplified ? "You have no untapped activation card to activate it with." : def === "battle" ? "You have no untapped Control character to lead the attack." : "You have no untapped activation card or character to activate it with.";
    const reasons: Record<string, string> = {
      unify: "Your armies next to a neutral village or city need more than double the strength of the army on it.",
      surpress: (snapshot.seats.find(seat => seat.id === userId)?.resources.authority ?? 0) < 1 ? "You need 1 authority." : "You have no army below maximum strength on a Barracks or another building where you can Recruit.",
      revoke: !available?.revoke || revokeLawIds.length === 0 ? "No law is enacted." : "Your untapped cards add up to less than 5 power.",
      "iron-grip": !available?.ironGrip?.laws.length ? "The law discard pile is empty." : "Your untapped cards do not have enough power.",
      rebel: !available?.rebel ? "You are not an eligible direct vassal, or your army is not stronger than the King's." : "You need an untapped Control source.",
      move: "None of your armies can move.",
      research: "You cannot research any technology.",
      publicize: "You have no technology to publicize.",
      barter: "There is nobody you can barter with.",
      build: "You cannot build anything right now.",
      deploy: "You need 2 food, room under your army limit, and a Barracks or another building you can recruit on, without an army on its tile.",
      demolish: "There is nothing you can demolish.",
      recruit: `You need ${available?.recruitCost ?? 2} food, and an army below its maximum strength on a Barracks or another building you can recruit on.`,
      reinforce: "No army has a partner to reinforce.",
      harvest: "You need an army that is not exhausted on farmland, a forest or a mountain, without a tile building there.",
      embark: "No army can embark.",
      battle: "No army has an enemy to attack.",
      explore: "There is nothing to explore.",
      reclaim: "You need an army on your own tile building or Vault, with a treasure or relic block on that tile.",
      craftdwarves: "You need 5 gold and a tactics deck that is not empty.",
      nomads: "None of your villages has a free snow tile next to it.",
      "ruthless-capitalists": "You need 3 tradegoods and a connected player with whom you hold no Trade Treaty.",
      "drifting-citadel": "The Ark has no unbuilt tile next to it to drift to.",
      dissolve: "There is no treaty to dissolve.",
      oppose: !commonwealth ? "Only available during Commonwealth." : "Party leaders cannot Oppose.",
      overthrow: !commonwealth ? "Only available during Commonwealth." : "You need more personal gold than your current party leader (vassals' gold does not count)."
    };
    return reasons[def] ?? "Not available.";
  };
  const disabledCards: Record<string, string> = {};
  if (available && !action) {
    for (const item of world.items) {
      if (!(item.zone === "board:phase" || item.zone === `court:${userId}`) || !ACTIONS.includes(item.def as ActionId) || usable(item.def)) continue;
      if (cardDef(item.def)?.phase !== play?.phase && !isForbidden(item.def)) continue;
      disabledCards[item.id] = unusableReason(item.def);
    }
  }
  const sourceKeys = new Set(sets.flatMap(set => set.map(sourceKey)));
  const poolKeys = new Set(pool.map(sourceKey));
  const viewingMyCourt = selected?.id === userId;
  const courtItems = world.items.filter(item => item.zone === `court:${selected?.id}`);
  const courtEffects = courtItems.filter(item => {
    const def = cardDef(item.def);
    return (def?.kind === "faction" || def?.kind === "chapter") && def.form !== "action" && def.form !== "event";
  });
  const graphiscope = viewingMyCourt && sourceKeys.has("tactic:graphiscope");
  const kindCount = (...kinds: string[]) => courtItems.filter(item => kinds.includes(cardDef(item.def)?.kind ?? "")).length;
  const courtCounts: Record<CourtTab, number> = {
    characters: courtCharacters.length + kindCount("activation"),
    effects: courtEffects.length,
    treaties: kindCount("treaty", "ban"),
    tactics: !selected ? 0 : (world.tactics?.hands[selected.id]?.length ?? 0) + (viewingMyCourt ? world.subterfuge?.mine.length ?? 0 : world.subterfuge?.counts[selected.id] ?? 0)
  };
  const hasCards = (tab: CourtTab) => courtCounts[tab] > 0 || (tab === "characters" && graphiscope);
  const courtTab = hasCards(preferredCourtTab) ? preferredCourtTab : COURT_TABS.find(tab => hasCards(tab.id))?.id ?? null;
  // Every action is set up on the World board; the other boards can still be opened to click a blueprint or technology there.
  const focusBoard: BoardId | null = chapterPlacing || move || action ? "world" : null;
  const boardNeedsAttention = (id: BoardId) => focusBoard === id || ((actionCardIds.length > 0 || eventsAvailable) && id === "phase");
  const focusCourt: CourtTab | null = openAbility ? "characters" : null;
  useEffect(() => { if (focusBoard) setBoard(focusBoard); }, [focusBoard]);
  const hasOptions = !!play?.options;
  const hasBarter = !!play?.barter;
  useEffect(() => { cancel(); }, [myTurn, play?.turn, play?.phase, snapshot.round, hasOptions, hasBarter]);
  useEffect(() => {
    if (chapterPlacing) {
      setRelicDialog(false);
      setOpenAbility(null);
      setCalcOpen(false);
      setDeepOpen(null);
      setHostOpen(false);
    }
  }, [chapterPlacing]);
  // Your own court is shown, so that you can click other cards to tap.
  useEffect(() => { if (action) { setSelectedId(userId); setCourtTab("characters"); } }, [action, userId]);

  const pickSource = (kind: "character" | "item" | "tactic", id: string) => setDraw(current => clickSource(sets, current, sourceKey({ kind, id })));
  const cancel = () => { setAction(null); setDraw(FIRST_DRAW); setHoverPower(null); setMark(""); setEventId(null); setBlueprint(null); setTarget(null); setPair(null); setEmbarkArmy(null); setStrikeTile(null); setReclaimAt(null); setSalvageAt(null); setPay(null); setLongReach(false); setRevokeWith(null); setObservatoryKins([]); setLawTrack("rebel"); };
  const start = (def: string) => { cancel(); setAction(def as ActionId); };
  const hasCult = world.items.some(item => item.def === "underwater-cult" && item.zone === `court:${userId}`);
  const placeOf = (place: KinPlaceOption) => ({ tile: place.tile, ...(place.side !== undefined ? { side: place.side } : {}), ...(place.to !== undefined ? { to: place.to } : {}) });
  // Send the Build right away when no basic resources have to be chosen for it; otherwise ask which ones.
  const sendBuild = (place: KinPlaceOption, cards: typeof pool, basic: Record<string, number> = {}) => {
    send({ type: "build", kind: cards[0].kind, card: cards[0].id, def: blueprint, place: placeOf(place), extra: refs(cards.slice(1)), basic, ...(blueprint === "guild-hall" ? { resource: guildResource } : {}), ...(blueprint === "grand-observatory" ? { kins: observatoryKins } : {}), ...(blueprint === "village" && hasCult ? { dedication } : {}) });
    cancel();
  };
  // The cards that pay for a place that is clicked: the same ones that hovering it shows.
  const poolFor = (power: number) => chosenSet(sourceSets(sources, power), draw);
  const chooseBlueprint = (def: string) => {
    // A card you looped to stays in use, together with what else the building needs.
    if (!chosenBlueprint && draw.index > 0 && picked) setDraw({ index: 0, must: [sourceKey(picked)], not: [] });
    setBlueprint(def); setHoverPower(null);
    setTarget(null);
  };
  const blueprintPick: CardPick | undefined = picked && action === "build" && !target
    ? {
      ids: new Set(world.items.filter(item => buildOptions.some(option => option.def === item.def) && (item.zone === "board:building" || item.zone === `court:${userId}`)).map(item => item.id)),
      onPick: id => { chooseBlueprint(world.items.find(item => item.id === id)!.def); setBoard("world"); }
    }
    : undefined;
  const spots: Spot[] = [];
  if (picked && !target) {
    const shapeOf = (kind: string, place: { side?: number; to?: number }): Spot["shape"] => place.to !== undefined ? "cross" : place.side === undefined ? "tile" : kind === "edge" ? "edge" : "slice";
    if (action === "build" && chosenBlueprint) {
      const kind = BUILDINGS.find(entry => entry.id === chosenBlueprint.def)?.kind ?? "tile";
      for (const place of chosenBlueprint.places) {
        spots.push({
          key: `${place.tile}-${place.side ?? ""}-${place.to ?? ""}`, shape: shapeOf(kind, place), tile: place.tile, side: place.side, to: place.to,
          title: `Build the ${chosenBlueprint.name} here (build power ${place.power}${place.free ? ", free: Seedling Villages" : ""})`,
          onEnter: () => setHoverPower(place.power),
          onClick: () => chosenBlueprint.cost.basic === 0 || place.free ? sendBuild(place, poolFor(place.power)) : setTarget({ place })
        });
      }
    }
    if (action === "deploy") {
      for (const id of available?.deploy ?? []) {
        const building = world.buildings.find(entry => entry.id === id);
        if (building) spots.push({ key: id, shape: shapeOf(building.kind, building), tile: building.tile, side: building.side, title: "Deploy an army here", onClick: () => { send({ type: "deploy", kind: picked.kind, card: picked.id, building: id }); cancel(); } });
      }
    }
    if (action === "demolish" && !salvageAt) {
      const nameOf = (def: string) => BUILDINGS.find(entry => entry.id === def)?.name ?? def;
      for (const option of demolishOptions) {
        const building = world.buildings.find(entry => entry.id === option.building);
        if (building) spots.push({
          key: option.building, shape: shapeOf(building.kind, building), tile: building.tile, side: building.side,
          title: `Demolish the ${nameOf(building.def)} (build power ${option.power})`,
          onEnter: () => setHoverPower(option.power),
          onClick: () => {
            const [first, ...extra] = poolFor(option.power);
            if (option.salvage) return setSalvageAt({ building: option.building, name: nameOf(building.def), needed: option.salvage, cards: refs([first, ...extra]) });
            send({ type: "demolish", kind: first.kind, card: first.id, building: option.building, extra: refs(extra) });
            cancel();
          }
        });
      }
    }
    if (action === "battle" && embarkArmy && strikeTile === null) {
      for (const tile of available?.battle?.find(option => option.army === embarkArmy)?.targets ?? []) {
        spots.push({ key: `strike-${tile}`, shape: "tile", tile, title: "Attack this tile", onClick: () => setStrikeTile(tile) });
      }
    }
    if (action === "unify") {
      for (const id of available?.unify ?? []) {
        const building = world.buildings.find(entry => entry.id === id);
        if (building) spots.push({ key: `unify-${id}`, shape: "tile", tile: building.tile, title: `Unify this ${cardDef(building.def)?.name.toLowerCase()}`, onClick: () => { send({ type: "unify", kind: picked.kind, card: picked.id, building: id }); cancel(); } });
      }
    }
    if (action === "reclaim" && !reclaimAt) {
      for (const option of available?.reclaim ?? []) {
        const building = world.buildings.find(entry => entry.id === option.building);
        if (building) spots.push({
          key: `reclaim-${option.building}`, shape: "tile", tile: building.tile,
          title: `Reclaim ${option.treasure} treasure and ${option.relic} relic block(s)`,
          onClick: () => option.treasure > 0 ? setReclaimAt(option.building) : (send({ type: "reclaim", kind: picked.kind, card: picked.id, building: option.building, basic: {} }), cancel())
        });
      }
    }
    if (action === "nomads") {
      for (const option of available?.nomads ?? []) {
        for (const tile of option.tiles) {
          spots.push({ key: `nomads-${option.village}-${tile}`, shape: "tile", tile, title: "Move your village here", onClick: () => { send({ type: "nomads", kind: picked.kind, card: picked.id, village: option.village, tile }); cancel(); } });
        }
      }
    }
    if (action === "drifting-citadel") {
      for (const tile of available?.drift ?? []) {
        spots.push({ key: `drift-${tile}`, shape: "tile", tile, title: "Drift the Ark here", onClick: () => { send({ type: "driftingCitadel", kind: picked.kind, card: picked.id, tile }); cancel(); } });
      }
    }
    // Oxylium: the Ark explores ruins next to it.
    if (action === "explore" && available?.explore?.includes("ark")) {
      for (const tile of available.oxylium ?? []) {
        if (world.armies.some(army => army.tile === tile && available.explore!.includes(army.id))) continue;
        spots.push({ key: `ark-${tile}`, shape: "tile", tile, title: "Explore these ruins with the Ark", onClick: () => { send({ type: "explore", kind: picked.kind, card: picked.id, army: "ark", tile, ...(world.tactics?.archeologist ? { choice: exploreChoice } : {}) }); cancel(); } });
      }
    }
    if (action === "embark" && embarkArmy) {
      for (const tile of available?.embark?.find(option => option.army === embarkArmy)?.tiles ?? []) {
        spots.push({ key: `embark-${tile}`, shape: "tile", tile, title: "Embark onto this ocean tile", onClick: () => { send({ type: "embark", kind: picked.kind, card: picked.id, army: embarkArmy, tile }); cancel(); } });
      }
    }
  }
  // Recruit: food, or what a character lets you pay with instead. Without a choice it is the first one you can pay.
  const payments = action !== "recruit" ? [] : [
    ...((snapshot.seats.find(seat => seat.id === userId)?.resources.food ?? 0) >= (available?.recruitCost ?? 2) ? [{ id: "food", label: `${available?.recruitCost ?? 2} food` }] : []),
    ...(available?.goldRecruit ? [{ id: "gold", label: `Goros: ${available.recruitCost ?? 2} gold` }] : []),
    ...(available?.manaRecruit ? [{ id: "mana", label: `Daegobark: ${available.recruitCost ?? 2} mana` }] : []),
    ...(available?.yuguan ? [{ id: "influence", label: "Yuguan: 1 influence" }] : [])
  ];
  const pay = chosenPay ?? payments[0]?.id;
  const canLongReach = action === "move" && picked?.kind === "character" && picked.id === "loong" && !!available?.longReach;
  // The armies that can be clicked for the chosen Control action.
  const armyChoices: string[] | undefined = !picked ? undefined
    : action === "move" ? movers(canLongReach && longReach ? LONG_REACH_POWER : picked.power)
    : action === "recruit" ? available?.recruit
    : action === "surpress" ? available?.surpress
    : action === "harvest" ? available?.harvest
    : action === "explore" ? available?.explore
    : action === "embark" ? (embarkArmy ? [] : available?.embark?.map(option => option.army))
    : action === "battle" ? (embarkArmy ? [] : available?.battle?.map(option => option.army))
    : action === "reinforce" ? (pair?.second ? [] : pair ? available?.reinforce?.find(option => option.army === pair.first)?.partners : available?.reinforce?.map(option => option.army))
    : undefined;
  const onArmy = (army: string) => {
    if (!picked) return;
    if (action === "move") send({ type: "activateMove", kind: picked.kind, card: picked.id, army, ...(canLongReach && longReach ? { longReach: true } : {}) });
    else if (action === "explore") send({ type: action, kind: picked.kind, card: picked.id, army, ...(world.tactics?.archeologist ? { choice: exploreChoice } : {}) });
    else if (action === "recruit") send({ type: action, kind: picked.kind, card: picked.id, army, ...(pay === "gold" ? { gold: true } : pay === "mana" ? { mana: true } : pay === "influence" ? { yuguan: true } : {}) });
    else if (action === "harvest" || action === "surpress") send({ type: action, kind: picked.kind, card: picked.id, army });
    else if (action === "embark" || action === "battle") { setEmbarkArmy(army); return; }
    else if (action === "reinforce") { setPair(pair ? { ...pair, second: army } : { first: army }); return; }
    cancel();
  };
  const reinforceTotal = pair?.second ? (world.armies.find(army => army.id === pair.first)?.strength ?? 0) + (world.armies.find(army => army.id === pair.second)?.strength ?? 0) : 0;
  const itemPick: CardPick | undefined = viewingMyCourt && sources.length > 0
    ? { ids: new Set(sources.filter(source => source.kind === "item" && sourceKeys.has(sourceKey(source))).map(source => source.id)), chosen: new Set(pool.filter(source => source.kind === "item").map(source => source.id)), onPick: id => pickSource("item", id) }
    : undefined;
  const actionPick: CardPick | undefined = actionCardIds.length > 0 || Object.keys(disabledCards).length > 0
    ? { ids: new Set(actionCardIds), disabled: disabledCards, onPick: id => start(world.items.find(item => item.id === id)!.def) }
    : undefined;
  const eventReason = (item: KinItem): string => {
    if (item.def === "seasons-change") return "Seasons Change happens automatically at the start of the Event phase.";
    if (item.tapped) return "This event card was already activated this round.";
    const reasons: Record<string, string> = {
      attrition: "No army stands on unbuilt snow.",
      "lapsed-treaties": "No trade treaty is held by a disconnected player and no promise treaty awaits a verdict.",
      archeology: "There is no tile where ruins can be placed.",
      tactician: "The Tactician needs a known Science, a card in the tactics deck and someone with gold to bid.",
      calculators: "Only the Archive Ark can use this, and another player needs a character in their court.",
      "mass-harvest": "The Ark must stand on farmland, a forest or a mountain with a Worksite on the ark board.",
      "chosen-thrall": "Only the Deep Ones can use this, once at a time, and another player needs a character in their court.",
      "whispered-gifts": "Only the Deep Ones can use this, while the subterfuge deck still has a card."
    };
    return reasons[item.def] ?? "This event card cannot be activated now.";
  };
  // Event cards cost nothing: clicking one on the phase board activates it.
  const eventPick: CardPick | undefined = myTurn && play?.phase === "event" && !play.battle && !play.barter && !play.council && !play.auction
    ? (() => {
      const events = world.items.filter(item => item.zone === "board:phase" && (cardDef(item.def)?.kind === "event" || cardDef(item.def)?.form === "event"));
      const enabled = events.filter(item => play.events?.includes(item.def) && !item.tapped);
      const disabled = Object.fromEntries(events.filter(item => !enabled.includes(item)).map(item => [item.id, eventReason(item)]));
      return events.length === 0 ? undefined : { ids: new Set(enabled.map(item => item.id)), disabled, onPick: (id: string) => {
        const def = world.items.find(item => item.id === id)!.def;
        if (def === "calculators") setCalcOpen(true);
        else if (def === "chosen-thrall" || def === "whispered-gifts") setDeepOpen(def);
        else send({ type: "activateEvent", def });
      } };
    })()
    : undefined;
  const eventsAvailable = (eventPick?.ids.size ?? 0) > 0;
  // What it costs to publicize each technology in a court, also those the player cannot pay for.
  const publicizeCosts = Object.fromEntries(world.items.filter(item => item.zone.startsWith("court:") && item.def !== "steampower" && cardDef(item.def)?.kind === "technology")
    .map(item => [item.id, item.owner === userId ? 0 : (cardDef(item.def)?.gearCost ?? 0) + Number(cardDef("publicize")?.parameters?.["extra-gear"] ?? 1)]));
  // Research and Publicize send their target right away; the technology is the last choice.
  const techAction = (type: "research" | "publicize", options: { item: string }[] | undefined): CardPick | undefined =>
    picked && action === type && options
      ? { ids: new Set(options.map(option => option.item)), costs: type === "publicize" ? publicizeCosts : undefined, onPick: tech => { send({ type, kind: picked.kind, card: picked.id, tech }); cancel(); } }
      : undefined;
  const dissolvePick: CardPick | undefined = picked && action === "dissolve" && available
    ? { ids: new Set(available.dissolve), onPick: treaty => { send({ type: "dissolve", kind: picked.kind, card: picked.id, treaty }); cancel(); } }
    : undefined;
  const names: Record<string, string> = {
    ...Object.fromEntries(snapshot.seats.map(seat => [seat.id, seat.username])),
    ...Object.fromEntries(world.kins.map(kin => [`kin:${kin.id}`, kin.name])),
    ...(empire ? { [CITY_STATES]: "The City States" } : {})
  };

  // --- Hotkeys ---
  const phaseOf = (item: KinItem) => { const def = cardDef(item.def); return def?.kind === "event" || def?.form === "event" ? "event" : def?.kind === "action" || def?.form === "action" ? def.phase : undefined; };
  const inPhase = play ? world.items.filter((item, i, all) => (item.zone === "board:phase" || item.zone === `court:${userId}`) && item.def !== "seasons-change" && ACTION_KEYS[item.def] && phaseOf(item) === play.phase && all.findIndex(other => other.def === item.def && (other.zone === "board:phase" || other.zone === `court:${userId}`)) === i) : [];
  const waiting = !myTurn ? "It is not your turn." : move ? "First finish your Move." : "Finish the decision first.";
  const hotkeyActions: HotkeyAction[] = inPhase.map(item => ({
    def: item.def, name: cardDef(item.def)?.name ?? item.def, key: ACTION_KEYS[item.def], active: action === item.def || eventId === item.id,
    reason: play?.phase === "event" ? (!eventPick ? waiting : eventPick.ids.has(item.id) ? undefined : eventPick.disabled?.[item.id] ?? "This event card cannot be activated now.") : !available ? waiting : usable(item.def) ? undefined : unusableReason(item.def)
  }));
  const itemCard = (id: string) => () => { const item = world.items.find(entry => entry.id === id); return item && <ItemCard item={item} kins={world.kins} kinPicks={world.kinPicks} names={names} />; };
  const listed = (label: string, entries: { id: string; name: string; key?: string; note?: string; reason?: string; card?: () => ReactNode }[]) => {
    const keys = listKeys(entries, ACTION_KEYS[action!]);
    return { label, list: entries.map((entry, i): HotkeyOption => ({ ...entry, key: keys[i], chosen: (action === "build" ? blueprint : mark) === entry.id })) };
  };
  const itemEntry = (id: string) => { const item = world.items.find(entry => entry.id === id); return { id, name: cardDef(item?.def ?? "")?.name ?? id, key: TECHNOLOGY_KEYS[item?.def ?? ""], card: itemCard(id) }; };
  const lawCard = (id: string) => () => <LawCard id={id} laws={world.lawList ?? (world.law ? [world.law] : [])} />;
  const lawEntry = (id: string) => ({ id, name: world.lawList?.find(law => law.id === id)?.name ?? (world.law?.id === id ? world.law.name : capital(id)), note: world.kingdom && action === "revoke" ? LAW_TRACKS.find(track => world.kingdom![track.id].includes(id))?.label : undefined, card: lawCard(id) });
  const hotkeyOptions = !picked || !available ? undefined
    : action === "build" ? listed("Building", world.items.filter((item, i, all) => BUILDING_KEYS[item.def] && (item.zone === "board:building" || item.zone === `court:${userId}`) && all.findIndex(other => other.def === item.def && other.zone === item.zone) === i)
      .map(item => ({ id: item.def, name: cardDef(item.def)?.name ?? item.def, key: BUILDING_KEYS[item.def], card: itemCard(item.id), reason: buildOptions.some(option => option.def === item.def) ? undefined : "You cannot build this now: there is no place for it, or you have too little power or resources." })))
    : action === "research" ? listed("Technology", available.research.map(option => ({ ...itemEntry(option.item), note: `${option.cost} gear` })))
    : action === "publicize" ? listed("Technology", available.publicize.map(option => ({ ...itemEntry(option.item), note: option.cost ? `${option.cost} gear` : "free" })))
    : action === "dissolve" ? listed("Treaty", available.dissolve.map(id => ({ ...itemEntry(id), note: `from ${names[world.items.find(item => item.id === id)?.giver ?? ""] ?? "?"}` })))
    : action === "revoke" ? listed("Law", revokeLawIds.map(lawEntry))
    : action === "iron-grip" ? listed("Law", (available.ironGrip?.laws ?? []).map(lawEntry))
    : action === "ruthless-capitalists" ? listed("Player", (available.ruthless ?? []).map(id => ({ id, name: names[id] ?? "?", note: kinOf(id)?.name })))
    : undefined;
  // Choices with a normal value. They have the number keys.
  const one = (label: string, options: { id: string; label: ReactNode; icon?: string }[], value: string | undefined, pick: (id: string) => void) => ({ label, pick, list: options.map(option => ({ id: option.id, label: String(option.label), icon: option.icon, on: option.id === value })) });
  const hotkeyExtras = !picked ? undefined
    : action === "recruit" && payments.length > 1 ? one("Pay with", payments, pay, setPay)
    : action === "revoke" && available?.revokeInfluence ? one("Pay with", [...(totalPower >= 5 ? [{ id: "power", label: "5 power" }] : []), { id: "influence", label: "Influential: 1 influence", icon: "influence" }], byInfluence ? "influence" : "power", setRevokeWith)
    : canLongReach ? one("Speed", [{ id: "", label: `Power ${picked.power}` }, { id: "influence", label: "Power 6 for 1 influence" }], longReach ? "influence" : "", id => setLongReach(!!id))
    : action === "explore" && world.tactics?.archeologist ? one("The ruins hold", [{ id: "warp", label: "A warp: 2 mana", icon: "warp" }, { id: "treasure", label: "A treasure block", icon: "treasure" }, { id: "relic", label: "A relic block", icon: "relic" }], exploreChoice, setExploreChoice)
    : action === "iron-grip" ? one("Track", LAW_TRACKS.map(track => ({ ...track })), lawTrack, id => setLawTrack(id as typeof lawTrack))
    : action === "build" && blueprint === "village" && hasCult ? one("Dedicated to", resourceOptions(), dedication, setDedication)
    : action === "build" && blueprint === "guild-hall" ? one("Your tradegoods become", resourceOptions(), guildResource, setGuildResource)
    : action === "build" && blueprint === "grand-observatory" ? { label: `Treaties of up to 3 Kin (${observatoryKins.length})`, pick: (id: string) => setObservatoryKins(current => current.includes(id) || current.length < 3 ? toggled(current, id) : current), list: (available?.observatory ?? []).map(kin => ({ id: kin.id, label: kin.name, icon: undefined, on: observatoryKins.includes(kin.id) })) }
    : undefined;
  const canReorder = viewingMyCourt && courtTab === "characters" && courtCards.length > 1;
  const reorder = useReorder(courtRow, canReorder ? courtCards.map(card => card.key) : [], list => {
    setSavedOrder({ key: orderKey, list });
    try { localStorage.setItem(orderKey, JSON.stringify(list)); } catch { /* Without storage the order lasts until the page is reloaded. */ }
  });
  const eventItem = eventId && eventPick?.ids.has(eventId) ? world.items.find(item => item.id === eventId) : undefined;
  const direct = !!action && DIRECT.includes(action), fromList = !!action && LISTED.includes(action);
  const marked = hotkeyOptions?.list.find(entry => entry.chosen);
  const confirmLabel = eventItem ? `Use ${cardDef(eventItem.def)?.name}` : direct ? action === "craftdwarves" ? "Pay 5 gold for a tactics card" : `Use ${cardDef(action)?.name}` : fromList ? marked ? `${cardDef(action)?.name}: ${marked.name}` : "Confirm" : undefined;
  const confirmOff = fromList && !marked ? `Choose a ${hotkeyOptions?.label.toLowerCase()} first` : undefined;
  const useAction = (id: string) => {
    if (eventItem) { eventPick!.onPick(eventItem.id); cancel(); return; }
    if (!picked || !action || (fromList && !hotkeyOptions?.list.some(entry => entry.id === id))) return;
    const card = { kind: picked.kind, card: picked.id };
    if (direct) send({ type: action, ...card });
    else if (action === "research" || action === "publicize") send({ type: action, ...card, tech: id });
    else if (action === "dissolve") send({ type: action, ...card, treaty: id });
    else if (action === "revoke") send({ type: action, ...card, law: id, ...(byInfluence ? { influence: true } : { extra: refs(pool.slice(1)) }) });
    else if (action === "iron-grip") send({ type: "ironGrip", ...card, law: id, track: lawTrack, extra: refs(pool.slice(1)) });
    else if (action === "ruthless-capitalists") send({ type: "ruthless", ...card, target: id });
    else return;
    cancel();
  };
  const loop = () => setDraw(current => ({ index: current.must.length + current.not.length > 0 ? 0 : current.index + 1, must: [], not: [] }));
  // A key press or click on an action: start it, or loop through the cards that can be tapped for it.
  const pressAction = (def: string) => {
    const entry = hotkeyActions.find(option => option.def === def);
    if (!entry || entry.reason) return;
    if (play?.phase !== "event") { if (entry.active) loop(); else start(def); return; }
    const item = inPhase.find(option => option.def === def)!;
    // These open a window with a choice of their own.
    if (["calculators", "chosen-thrall", "whispered-gifts"].includes(def)) eventPick!.onPick(item.id);
    else { cancel(); setBoard("world"); setEventId(item.id); }
  };
  const chooseOption = (id: string) => action === "build" ? chooseBlueprint(id) : setMark(id);
  // The space bar presses the button at the top right, but only while that button is about passing.
  const passButton = useRef<HTMLButtonElement>(null);
  const canPass = !chapterDecision && !move && !action && !eventItem;
  const pressPass = () => { if (canPass) passButton.current?.click(); };
  useHotkeys(key => {
    if (key === " ") { pressPass(); return true; }
    // Escape does the same as the Stop or Undo button at the top.
    if (key === "Escape" && move) { send({ type: "moveStop" }); return true; }
    if (!action && !eventItem && key === "Escape") return false;
    if (key === "Escape") { cancel(); return true; }
    if (key === "Enter") { if (!confirmLabel || confirmOff) return false; useAction(mark); return true; }
    const extra = /^[0-9]$/.test(key) ? hotkeyExtras?.list[(Number(key) + 9) % 10] : undefined;
    if (extra) { hotkeyExtras!.pick(extra.id); return true; }
    if (action && key === ACTION_KEYS[action]) { loop(); return true; }
    if (hotkeyOptions) {
      // While a list is open its keys go before those of the other actions.
      const option = hotkeyOptions.list.find(entry => entry.key === key);
      if (option && !option.reason) chooseOption(option.id);
      return !!option;
    }
    const other = hotkeyActions.find(entry => entry.key === key);
    if (other) pressAction(other.def);
    return !!other;
  });

  // What the player on turn chooses, for themselves and for the players who wait.
  const steps: Record<string, [string, string]> = {
    activation: ["Choose a card to tap", "is choosing a card to tap"],
    army: ["Click a highlighted army", "is choosing an army"],
    tile: ["Click a highlighted tile", "is choosing a tile"],
    building: ["Click a highlighted building", "is choosing a building"],
    blueprint: ["Choose a building in the list", "is choosing a blueprint"],
    technology: ["Choose a technology in the list", "is choosing a technology"],
    treaty: ["Choose a treaty in the list", "is choosing a treaty"],
    dialog: ["Finish your action", "is finishing an action"]
  };
  const promised = myTurn ? promiseWarning(world.items, userId, action, names) : undefined;
  const localStep = relicDialog || openAbility || calcOpen || deepOpen || action === "barter" || target || strikeTile !== null || reclaimAt || salvageAt || pair?.second ? "dialog"
    : !picked ? "default"
    : direct || ["revoke", "iron-grip", "ruthless-capitalists"].includes(action ?? "") ? "dialog"
    : action === "build" ? (chosenBlueprint ? "tile" : "blueprint")
    : action === "research" || action === "publicize" ? "technology"
    : action === "dissolve" ? "treaty"
    : action === "deploy" || action === "demolish" || action === "reclaim" || action === "unify" ? "building"
    : embarkArmy || action === "nomads" || action === "drifting-citadel" ? "tile" : "army";
  const pendingDecision = chapterDecision || !!(play?.move || play?.battle || play?.reaction || play?.auction || play?.quantum || play?.consent || play?.council || play?.barter);
  const sendStep = useRef(send);
  sendStep.current = send;
  const gameOver = !!snapshot.victory?.result;
  useEffect(() => {
    if (myTurn && !pendingDecision && !gameOver) sendStep.current({ type: "selectionStep", step: localStep, round: snapshot.round, phase: play?.phase });
  }, [myTurn, pendingDecision, localStep, snapshot.round, play?.phase, play?.turn, gameOver]);
  const step = myTurn ? localStep : play?.selectionStep;
  const say = (player: string | null | undefined, mine: string, theirs: string) => player === userId ? mine : `${names[player ?? ""] ?? "Somebody"} ${theirs}`;
  const mySeat = snapshot.seats.find(seat => seat.id === userId);
  const canTapRelics = (mySeat?.resources.relic ?? 0) > (mySeat?.relicsTapped ?? 0);
  const [mineStep, otherStep] = steps[step ?? ""] ?? (play?.phase === "event"
    ? [eventsAvailable ? "Choose an event: press its key or click its card" : "No event card can be used: pass", "is choosing an event card"]
    : [actionCardIds.length > 0 ? "Choose an action: press its key or click its card" : canTapRelics ? "Tap relics for resources, or pass" : "No action card can be used: pass", "is choosing an action card"]);
  const instruction = explorationPlacing
    ? `${say(world.exploration?.player, "Click a highlighted tile to place ruins", "is placing ruins")} (${world.exploration?.placed}/${world.exploration?.target})`
    : empire?.placing ? `${say(empire.player, ...empireTask(empire))} (${empire.placed}/${empire.target})`
    : play?.schemer ? say(play.schemer.player, "Choose whether you go last", "is choosing whether to go last")
    : play?.oppose ? say(play.oppose.leader, "Approve or decline Oppose", "is answering Oppose")
    : play?.donation ? say(play.turn, "Choose how much gold you donate", "is choosing a donation")
    : play?.reaction ? !play.reaction.owner ? play.reaction.title : say(play.reaction.owner, "Make your decision", "is making a decision")
    : play?.consent ? say(play.consent.owner, "Answer the request", "is answering a request")
    : play?.battle ? say(play.battle.defender, "Defend yourself: choose a general and dice", "is defending")
    : play?.auction ? say(play.turn, "Bid or fold", "is bidding")
    : play?.quantum ? say(play.quantum.player, "Choose the cards to draw", "is choosing cards")
    : play?.council ? say(play.council.king ?? play.council.voters.find(voter => !(voter in play.council!.votes)), "Choose a law", "is choosing a law")
    : play?.barter ? say(play.barter.to, "Accept or decline the barter offer", "is answering a barter offer")
    : play?.move ? say(play.turn, "Click a highlighted tile to move there", "is moving an army")
    : play ? say(play.turn, confirmLabel && !relicDialog ? confirmOff ? `${confirmOff.replace(" first", "")} in the list` : `Press Enter to confirm: ${confirmLabel}` : mineStep, otherStep) : "";

  const controlledBot = snapshot.bots.find(bot => bot.id === userId);
  const botForcePass = controlledBot && controlledBot.forcePass !== false;
  const topPlain = (label: string, props: ButtonHTMLAttributes<HTMLButtonElement>) => <TopButton ref={passButton} label={label} {...props} />;
  const deciding = !!play && (!!play.barter || !!play.battle || !!play.council || !!play.auction || !!play.quantum || !!play.consent || !!play.reaction);
  const animations = useMotionLevel(), life = useLife();
  const level = MOTION_LEVELS.findIndex(entry => entry.id === animations);
  const turnIsMine = !!play && !snapshot.victory?.result && play.turn === userId && !play.autoEventPass && snapshot.seats.some(seat => seat.id === userId);
  const passing = !myTurn && !!play?.forcePass?.includes(userId);
  const passLabel = controlledBot ? botForcePass ? "Turn off force pass" : "Force pass" : play?.autoEventPass ? "Auto pass" : myTurn ? "Pass" : passing ? "Stop passing" : "Force pass";
  const topButton = chapterDecision ? topPlain(explorationPlacing ? "Placing ruins" : empirePlacing ? "Placing villages" : "Decision pending", { disabled: true })
    : move ? topPlain(move.moved ? "Stop moving" : "Stop", { title: move.moved ? "Escape" : "Escape. The card stays tapped", onClick: () => send({ type: "moveStop" }) })
    : action || eventItem ? topPlain("Undo", { title: "Escape. Take back your choice", onClick: cancel })
    : controlledBot ? topPlain(passLabel, { "aria-pressed": !!botForcePass, disabled: !play || (!botForcePass && myTurn && (deciding || !!play.move || !!play.reaction)), title: botForcePass ? "Space. Turn off this bot's persistent force pass mode" : "Space. Pass this turn and keep force pass enabled across phases", onClick: () => send({ type: "bot:forcePass", enabled: !botForcePass }) })
    : topPlain(passLabel, {
      disabled: !snapshot.seats.some(seat => seat.id === userId) || !play || play.autoEventPass || (myTurn && deciding),
      title: play?.autoEventPass ? "You pass by yourself, because you have no event card to use" : myTurn ? "Space. End your turn without activating a card" : passing ? "Space. You pass all your turns until the next phase. Click to play again" : "Space. Pass all your turns until the next phase",
      onClick: () => send(myTurn ? { type: "pass", round: snapshot.round, phase: play?.phase } : { type: "forcePass", enabled: !passing })
    });

  const victory = snapshot.victory;
  const result = victory?.result;
  const own = snapshot.seats.find(seat => seat.id === userId);
  const freeRelics = Math.max(0, (own?.resources.relic ?? 0) - (own?.relicsTapped ?? 0));
  const chapterStatus = !victory ? "" : victory.chapter === "exploration" ? `Exploration: ${world.exploration?.ruins ?? world.blocks.filter(block => block.kind === "ruins").length} ruins left`
    : victory.chapter === "empire" && empire ? `Empire: ${empire.cityStates.buildings} still neutral`
    : victory.chapter === "kingdom" && world.kingdom ? `Kingdom: ${names[world.kingdom.king] ?? "?"} is King`
    : victory.chapter === "commonwealth" && commonwealth ? `Commonwealth: step ${commonwealth.step} of 10`
    : `${chapterName(victory.chapter)}: lead ${victory.needed} of ${AREAS.length}`;
  // Under the title of an action popup: which kind of action it is and what pays for it.
  const actionDef = action ? cardDef(action) : undefined;
  const actionSub = `${capital(actionDef?.phase ?? play?.phase ?? "discovery")} action${picked ? ` · tapping ${picked.name} (power ${picked.power})` : ""}`;
  const actionTone = actionDef?.phase ?? "discovery";
  const chosenDef = blueprint ? cardDef(blueprint) : undefined;
  const secrets = [
    ...(play?.thrall ? [`Chosen Thrall: ${characterName(play.thrall)}.`] : []),
    ...(play?.predictions ?? []).map(entry => `Calculators: ${names[entry.target] ?? entry.target} will ${cardDef(entry.action)?.name ?? entry.action} with ${characterName(entry.character)}.`)
  ];
  // A Battle you fought opens by itself, one at a time; everything else is a short message at the top.
  const inWindow = (message: KinMessage) => message.kind === "report" && (message.id === openedReport || [message.report.attacker.player, message.report.defender.player].includes(userId));
  const shown = messages.find(message => message.id === openedReport && message.kind === "report") ?? messages.find(inWindow);
  const toasts = messages.filter(message => !inWindow(message));
  const messageText = (message: KinMessage): ReactNode => message.kind === "report"
    ? <><strong>{names[message.report.attacker.player]}</strong> attacked <strong>{names[message.report.defender.player]}</strong>. <button type="button" className="k-link" onClick={() => setOpenedReport(message.id)}>See the result</button></>
    : message.kind === "auction" ? auctionText(message.auction, world, names)
    : message.kind === "council" ? councilText(message.council, world.lawList ?? [])
    : message.kind === "found" ? foundText(message.found, names[message.found.player] ?? "?")
    : message.text;
  const consent = play?.consent;
  const consentTexts = consent && (consent.plea
    ? { title: "Merciful Plea", mine: `${names[consent.player] ?? "?"} pleads for mercy through Qumono: pay 2 gold, or cancel your attack.`, theirs: "answer Qumono's Merciful Plea", yes: "Pay 2 gold", no: "Cancel the attack" }
    : consent.counterfuge
    ? { title: "Counterfuge", mine: "A secret tactics card was drawn for the Tactician auction. Use Rohdrimbral's Counterfuge to discard it and draw a new card?", theirs: "decide on Counterfuge. A secret tactics card was drawn", yes: "Discard it", no: "Keep it" }
    : { title: "Coppygen", mine: `${names[consent.player] ?? "?"}'s Coppygen asks to copy data from your building next to the Ark. Both of you gain 1 gear if you agree.`, theirs: "answer Coppygen", yes: "Agree", no: "Decline" });

  return (
    <div className="kin-main">
      <main className="kin-main-middle" data-board={board} data-mood={moodOf(play?.phase)}>
        <Plane key={board} fit={board !== "world"} initialView={boardViews.current[board]} onViewChange={view => { boardViews.current[board] = view; }} focusKey={boardNeedsAttention(board) ? JSON.stringify([boardOpen, action, blueprint, armyChoices, spots.map(spot => spot.key), move?.targets, actionCardIds, [...(eventPick?.ids ?? [])], available?.research, available?.publicize]) : undefined}>
          {board === "world" && <>
            <WorldBoard
              world={world}
              pickableArmies={armyChoices}
              onArmy={armyChoices ? onArmy : undefined}
              movingArmy={move?.army}
              moveTargets={move?.targets}
              spots={spots}
              cue={moments.cue}
              hold={!!shown}
              mood={moodOf(play?.phase)}
              onExplorationTile={canPlaceExploration ? tile => send({ type: "placeExplorationRuins", tile }) : undefined}
              onNeutralVillage={canPlaceVillage ? tile => send({ type: "placeNeutralVillage", tile }) : undefined}
              onMoveTile={move ? tile => { send({ type: "moveStep", tile, ...(carrying.length > 0 ? { blocks: carrying } : {}) }); setLeave([]); } : undefined}
            />
            <ArkBoard world={world} spots={spots} selecting={!!(armyChoices || move)} />
            {/* The hotkeys lie on the table to the right of the tiles, and move and zoom along with them. */}
            {play && !result && !chapterPlacing && <HotkeyPanel title={PHASES.find(entry => entry.id === play.phase)?.name ?? "Actions"} kins={world.kins} actions={hotkeyActions} options={hotkeyOptions} extras={hotkeyExtras?.list ?? []} extrasLabel={hotkeyExtras?.label} tapped={pool}
              confirm={confirmLabel ? { label: confirmLabel, off: confirmOff } : undefined} onConfirm={() => useAction(mark)} onCancel={cancel}
              passLabel={canPass && !play.autoEventPass && !(myTurn && deciding) ? passLabel : undefined} onPass={pressPass}
              onAction={def => (direct && action === def) || eventItem?.def === def ? useAction(mark) : pressAction(def)}
              onOption={id => fromList && mark === id ? useAction(id) : chooseOption(id)} onExtra={id => hotkeyExtras?.pick(id)} />}
          </>}
          {board === "building" && <BuildingBoard world={world} names={names} pick={blueprintPick} />}
          {board === "technology" && <TechnologyBoard world={world} names={names} pick={techAction("research", available?.research) ?? techAction("publicize", available?.publicize)} />}
          {board === "phase" && <PhaseBoard world={world} names={names} pick={actionPick ?? eventPick} current={play?.phase} />}
        </Plane>
      </main>

      {board === "world" && picked && !target && <MouseCards sources={pool} kins={world.kins} items={world.items} />}

      <header className="k-top">
        <button type="button" className="k-round k-slab" aria-expanded={standingsOpen} aria-controls="kin-standings" title={standingsOpen ? "Close the standings" : "Show the standings"} disabled={!victory} onClick={() => setStandingsOpen(!standingsOpen)}>
          <span className="k-round-text"><strong>Round {Math.max(snapshot.round, 1)}</strong><span>{chapterStatus}</span></span>
          {victory?.chapter === "new-dawn" && <span className="k-areas">{AREAS.map(area => {
            const leader = victory.leaders[area.id];
            const label = `${area.name}: ${leader ? `${names[leader] ?? "?"} leads` : "nobody leads"}`;
            return <span key={area.id} title={label}><Icon id={area.icon} size={33} label={label} /><i style={leader ? { background: kinColor(kinOf(leader)) } : undefined} /></span>;
          })}</span>}
        </button>
        <div className="k-call k-slab">
          <span className="k-phases" aria-label="Phases">{PHASES.map(entry => <Tip key={entry.id} className={`k-phase ${entry.id === play?.phase ? "now" : ""}`} label={`${entry.name} phase${entry.id === play?.phase ? ", now" : ""}`} content={entry.name}><i style={{ background: entry.id === play?.phase ? entry.color : `color-mix(in srgb, ${entry.color} 72%, ${INDIGO})` }} /></Tip>)}</span>
          <span className={`k-instruction ${myTurn ? "mine" : ""}`} role="status">{result ? "The game is over" : instruction}</span>
        </div>
        {topButton}
      </header>

      <nav className={`kin-main-left ${collapsed.left ? "collapsed" : ""}`} aria-label="Boards">
        {BOARDS.map(entry => <button key={entry.id} type="button" className={`k-nav k-slab ${boardNeedsAttention(entry.id) ? "needed" : ""}`} aria-current={board === entry.id ? "page" : undefined} aria-label={entry.name} style={cssVars({ "--face": entry.color })}
          onClick={() => { setBoard(entry.id); setBoardOpen(current => current + 1); }}><span>{entry.name}</span></button>)}
        <HexButton arrow={collapsed.left ? "right" : "left"} label={collapsed.left ? "Show the board tabs" : "Fold the board tabs"} open={!collapsed.left} onClick={() => fold("left")} />
      </nav>

      <aside className={`kin-main-right ${collapsed.right ? "collapsed" : ""}`} aria-label="Players">
        <ol>{snapshot.order.map(id => {
          const seat = snapshot.seats.find(entry => entry.id === id);
          return seat && <li key={id} data-player={id} className={id === userId ? "mine" : undefined}><PlayerBar id={id} name={seat.username} kin={kinOf(id)} isYou={id === userId} connected={seat.connected} onTurn={activePlayer === id} selected={selected?.id === id} onClick={() => setSelectedId(id)} /></li>;
        })}</ol>
        <HexButton arrow={collapsed.right ? "left" : "right"} label={collapsed.right ? "Show the players" : "Fold the players"} open={!collapsed.right} onClick={() => fold("right")} />
      </aside>

      <TurnBanner turn={turnIsMine ? `${snapshot.round} ${play.phase}` : null} ready={myTurn && !showing && !staged && !shown} id={userId} name={names[userId] ?? ""} kin={kinOf(userId)} phase={`${PHASES.find(entry => entry.id === play?.phase)?.name ?? ""} phase`} />
      <Shows moments={moments} quiet={turnIsMine} hold={!!shown || staged} onBusy={setShowing} world={world} names={names} kinOf={kinOf} userId={userId} />

      {standingsOpen && victory && <section id="kin-standings" className={`k-standings-panel k-slab ${victory.chapter === "new-dawn" ? "" : "wide"}`} aria-label="Standings">
        <header><h2>{chapterName(victory.chapter)}</h2><button type="button" className="k-x" aria-label="Close the standings" onClick={() => setStandingsOpen(false)}>✕</button></header>
        <div className="k-standings-body"><VictoryPanel victory={victory} names={names} world={world} /></div>
      </section>}

      <div className="k-notices">
        <div id="kin-minis">
          {secrets.length > 0 && <Tip className="k-mini k-slab" label="Your secrets" wide content={secrets.map(text => <p key={text}>{text}</p>)}><strong>Secret</strong> only you see this</Tip>}
        </div>
        {move && carryKinds.length > 0 && <div className="k-toast k-slab">
          <Choices label="Bring along on the next step" options={carryKinds.map(kind => ({ id: kind, label: `${capital(kind)} block`, icon: kind }))} value={[...carrying]} onChange={id => setLeave(toggled(leave, id) as typeof leave)} />
        </div>}
        {promised && <div className="k-toast k-slab" role="status"><p>{promised}</p></div>}
        {toasts.length > 0 && <div className="k-messages">
          {toasts.map(message => <Toast key={message.id} onClose={() => closeMessages(message.id)}>{messageText(message)}</Toast>)}
        </div>}
        {toasts.length > 2 && <button type="button" className="k-toast k-slab k-close-all" onClick={() => closeMessages(...toasts.map(message => message.id))}>Close all {toasts.length} messages</button>}
      </div>

      <footer className={`kin-main-bottom ${collapsed.bottom ? "collapsed" : ""}`} style={cssVars({ "--kin": kinColor(selectedKin), "--ink": kinInk(selectedKin) })} aria-label={`Court of ${selected?.username ?? "?"}`}>
        <div className={`k-court ${collapsed.bottom ? "closed" : ""}`} data-tab={courtTab ?? "empty"} ref={courtRow} data-reorder={canReorder || undefined}
          onPointerDown={reorder.onPointerDown} onPointerMove={reorder.onPointerMove} onPointerUp={reorder.onPointerUp} onPointerCancel={reorder.onPointerCancel}
          onClickCapture={event => { const dragged = reorder.dragged(); if (!dragged && !collapsed.bottom) return; event.stopPropagation(); event.preventDefault(); if (!dragged) fold("bottom"); }}>
          {!courtTab && !collapsed.bottom && <p className="k-toast k-slab">No cards in this court.</p>}
          {courtTab === "characters" && courtCards.map(({ key, def, item }) => {
            if (item) return <ItemCard key={key} item={item} kins={world.kins} kinPicks={world.kinPicks} names={names} pick={itemPick} />;
            const option = viewingMyCourt && myTurn ? play?.abilities?.find(entry => entry.character === def.id) : undefined;
            return <CharacterCard
              key={key}
              def={def}
              borrowedAbility={world.borrowed?.[def.id]}
              power={(viewingMyCourt ? sources.find(source => source.kind === "character" && source.id === def.id)?.power : undefined) ?? world.charPowers?.[def.id]}
              kins={world.kins}
              state="claimed"
              tapped={world.charTapped.includes(def.id)}
              selectable={viewingMyCourt && sourceKeys.has(`character:${def.id}`)}
              selected={poolKeys.has(`character:${def.id}`)}
              onPick={() => pickSource("character", def.id)}
              ability={option && { reason: option.reason, open: openAbility === def.id, onUse: () => DIRECT_ABILITIES.includes(option.ability ?? def.id) ? send({ type: "ability", character: def.id }) : setOpenAbility(def.id) }}
            />;
          })}
          {courtTab === "characters" && graphiscope && <Btn primary={poolKeys.has("tactic:graphiscope")} className="k-court-btn" onClick={() => pickSource("tactic", "graphiscope")}>Use the Graphiscope · power 2</Btn>}
          {courtTab === "effects" && courtEffects.map(item => <ItemCard key={item.id} item={item} kins={world.kins} kinPicks={world.kinPicks} names={names} />)}
          {courtTab === "treaties" && selected && <CourtCards world={world} player={selected.id} names={names} kinds={["treaty", "ban"]} pick={viewingMyCourt ? dissolvePick : undefined} />}
          {courtTab === "tactics" && selected && <TacticsPanel world={world} play={play} names={names} userId={userId} player={selected.id} myTurn={myTurn} graphiscopeSelected={poolKeys.has("tactic:graphiscope")} graphiscopeUsable={!!action && sourceKeys.has("tactic:graphiscope")} onGraphiscope={() => pickSource("tactic", "graphiscope")} send={send} />}
        </div>
        <div className="k-bar">
          <ul className={`k-purse k-slab ${Object.values(selected?.resources ?? {}).join("").length > 9 || !viewingMyCourt ? "tight" : ""}`} data-player={selected?.id} aria-label={`Resources of ${selected?.username ?? "?"}`}>
            {RESOURCES.filter(entry => (!entry.kin || entry.kin === world.kinPicks[selected?.id ?? ""]) && (!entry.chapter || (entry.chapter === "empire" && !!empire))).map(entry => {
              const amount = selected?.resources[entry.id] ?? 0;
              if (entry.id !== "relic") return <li key={entry.id} data-resource={entry.id} title={`${entry.name}: ${amount}, and ${selected?.production[entry.id] ?? 0} more at Seasons Change`}><Icon id={RESOURCE_ICON[entry.id]} size={34} label={entry.name} /><b>{amount}</b><span>+{selected?.production[entry.id] ?? 0}</span></li>;
              const inside = <><Icon id="relic" size={34} label="Relics" /><b>{amount}</b><span>{selected?.relicsTapped ?? 0}/{amount}</span></>;
              return <li key="relic" title={`${selected?.relicsTapped ?? 0} of ${amount} relics tapped`}>{viewingMyCourt && amount > 0
                ? <button type="button" aria-label="Tap relics" title={selected?.relicTapReason ?? "Tap relics to gain basic resources"} disabled={chapterDecision || !!selected?.relicTapReason || freeRelics === 0} onClick={() => { setRelicAmount(1); setRelicResource("gold"); setRelicDialog(true); }}>{inside}</button> : inside}</li>;
            })}
          </ul>
          {!viewingMyCourt && <span className="k-viewing">Court of <strong>{selected?.username}</strong></span>}
          <span className="k-grow" />
          <div className="k-tabs">
            {COURT_TABS.map(tab => <button key={tab.id} type="button" data-tab={tab.id} className={`k-tab k-slab ${courtTab === tab.id ? "red" : ""} ${viewingMyCourt && focusCourt === tab.id ? "needed" : ""}`} aria-pressed={courtTab === tab.id} disabled={!hasCards(tab.id)} title={hasCards(tab.id) ? undefined : `No ${tabName(tab).toLowerCase()} in this court`}
              onClick={() => { if (courtTab === tab.id) fold("bottom"); else { setCourtTab(tab.id); setCollapsed(current => ({ ...current, bottom: false })); } }}>
              <Icon id={tab.icon} size={28} /><span>{tabName(tab)}</span><b>{courtCounts[tab.id]}</b></button>)}
          </div>
          <HexButton className={`big ${collapsed.bottom && viewingMyCourt && focusCourt ? "needed" : ""}`} arrow={collapsed.bottom ? "up" : "down"} label={collapsed.bottom ? "Show the cards" : "Hide the cards"} open={!collapsed.bottom} onClick={() => fold("bottom")} />
        </div>
      </footer>

      {/* Decisions of the game. They open for the player who decides; the others see them as a note at the top. */}
      {chapterDecision && <CommonwealthDecision key={`${play?.donation?.activator}:${play?.turn}`} world={world} seats={snapshot.seats} names={names} userId={userId} send={send} />}
      {play?.barter && <BarterOfferBanner key={JSON.stringify(play.barter)} world={world} offer={play.barter} userId={userId} names={names} send={send} />}
      {play && play.verdicts.length > 0 && <VerdictBanner world={world} verdicts={play.verdicts} userId={userId} names={names} send={send} />}
      {play?.auction && <AuctionPanel key={`${play.auction.activator}-${play.auction.card}`} auction={play.auction} turn={play.turn} world={world} names={names} userId={userId} gold={own?.resources.gold ?? 0} send={send} />}
      {consent && consentTexts && <Popup title={consentTexts.title} sub={consent.owner === userId ? "Your decision" : `Waiting for ${names[consent.owner] ?? "?"}`} tone="event" attention={consent.owner === userId} aside={consent.owner === userId ? "Answer" : `Waiting for ${names[consent.owner] ?? "?"}`} footer={consent.owner === userId && <>
        <Btn onClick={() => send({ type: "consentRespond", accept: false })}>{consentTexts.no}</Btn>
        <Btn primary onClick={() => send({ type: "consentRespond", accept: true })}>{consentTexts.yes}</Btn>
      </>}><p>{consent.owner === userId ? consentTexts.mine : `Waiting for ${names[consent.owner] ?? "?"} to ${consentTexts.theirs}.`}</p></Popup>}
      {!chapterDecision && play?.council && <CouncilPanel council={play.council} laws={world.lawList ?? []} names={names} userId={userId} onVote={(law, grand) => send({ type: "vote", law, ...(grand ? { grand: true } : {}) })} onRoyalEnact={(law, track) => send({ type: "royalEnact", law, track })} />}
      {!chapterDecision && play?.quantum && <QuantumPanel quantum={play.quantum} laws={world.lawList ?? []} subterfuge={world.subterfugeList ?? []} names={names} userId={userId} onChoose={cards => send({ type: "quantum", cards })} />}
      {play?.battle?.defender === userId && myId === userId && !play.battle.round && !play.consent && <DefendPanel battle={play.battle} names={names}
        onConfirm={(general, dice, smite, predict, plea, counterattack) => send({ type: "battleRespond", general, dice, ...(smite ? { smite: true } : {}), ...(predict !== undefined ? { predict } : {}), ...(plea ? { plea: true } : {}), ...(counterattack ? { counterattack: true } : {}) })}
        onFlee={tile => send({ type: "flee", tile })} />}
      {play?.reaction && <ReactionPanel key={`${play.reaction.kind}-${play.reaction.owner}-${play.reaction.title}`} reaction={play.reaction} round={play.battle?.round} world={world} userId={userId} names={names} onAnswer={choices => send({ type: "reactionRespond", choices })} />}
      {shown?.kind === "report" && <BattleReport key={shown.id} report={shown.report} world={world} names={names} userId={userId} onClose={() => closeMessages(shown.id)} />}
      {result && <Popup title={`${names[result.winner] ?? "?"} wins the game`} sub={`Round ${result.round}`} tone="expansion" aside="Show the result" footer={isHost && <Btn primary onClick={() => send({ type: "abort" })}>Back to the lobby</Btn>}>
        <p>{result.reason} {chapterName(result.chapter)} was won in round {result.round}.</p>
        {victory!.history.length > 0 && <ol className="k-list">{victory!.history.map((entry, index) => <li key={index}>{chapterName(entry.chapter)}: {names[entry.winner] ?? "?"} in round {entry.round}</li>)}</ol>}
        <VictoryPanel victory={victory!} names={names} world={world} />
      </Popup>}

      {/* Event cards that ask for a secret choice. */}
      {calcOpen && myTurn && play?.calculators && <Popup title="Calculators" sub="Event · only you see your prediction" tone="event" width={860} onClose={() => setCalcOpen(false)} footer={<>
        <Btn onClick={() => setCalcOpen(false)}>Cancel</Btn>
        <Btn primary off={(!calc.target || !calc.action || !calc.character) && "Choose a player, an action and a character first"} onClick={() => { send({ type: "activateEvent", def: "calculators", ...calc }); setCalcOpen(false); setCalc({ target: "", action: "", character: "" }); }}>Predict</Btn>
      </>}>
        <p>Predict an action that another player will take with a character this round.</p>
        <PlayerChoices label="Player" players={play.calculators.players.map(entry => entry.player)} value={calc.target} names={names} kinOf={kinOf} onChange={target => setCalc({ ...calc, target, character: "" })} />
        <Choices label="Action" value={calc.action} options={play.calculators.actions.map(id => ({ id, label: cardDef(id)?.name ?? id, color: PHASES.find(entry => entry.id === cardDef(id)?.phase)?.color }))} onChange={id => setCalc({ ...calc, action: id })} />
        {calc.target && <Choices label="Character" value={calc.character} options={(play.calculators.players.find(entry => entry.player === calc.target)?.characters ?? []).map(id => ({ id, label: characterName(id) }))} onChange={character => setCalc({ ...calc, character })} />}
      </Popup>}
      {deepOpen === "chosen-thrall" && myTurn && <Popup title="Chosen Thrall" sub="Event · only you see your choice" tone="event" onClose={() => setDeepOpen(null)} footer={<>
        <Btn onClick={() => setDeepOpen(null)}>Cancel</Btn>
        <Btn primary off={!deep.character && "Choose a character first"} onClick={() => { send({ type: "activateEvent", def: "chosen-thrall", character: deep.character }); setDeepOpen(null); setDeep({ character: "", to: "", card: "" }); }}>Choose</Btn>
      </>}>
        <p>Secretly choose a character of another player. If they use it as general against you, or to Move next to your army, it joins your court.</p>
        <Choices label="Character" value={deep.character} onChange={character => setDeep({ ...deep, character })} options={(play?.thrallTargets ?? []).map(id => ({ id, label: `${characterName(id)} (${names[world.charClaims[id]] ?? "?"})`, color: kinColor(kinOf(world.charClaims[id])) }))} />
      </Popup>}
      {deepOpen === "whispered-gifts" && myTurn && play?.whisper && <Popup title="Whispered Gifts" sub="Event · give a subterfuge card" tone="event" width={860} onClose={() => setDeepOpen(null)} footer={<>
        <Btn onClick={() => setDeepOpen(null)}>Cancel</Btn>
        <Btn primary off={(!deep.to || !deep.card) && "Choose a player and a card first"} onClick={() => { send({ type: "activateEvent", def: "whispered-gifts", to: deep.to, card: deep.card }); setDeepOpen(null); setDeep({ character: "", to: "", card: "" }); }}>Give</Btn>
      </>}>
        <p>Give another player a subterfuge card of your choice from the deck.</p>
        <PlayerChoices label="Player" players={play.whisper.players} value={deep.to} names={names} kinOf={kinOf} onChange={to => setDeep({ ...deep, to })} />
        <Choices label="Subterfuge card" value={deep.card} onChange={card => setDeep({ ...deep, card })} options={play.whisper.cards.map(id => ({ id, label: world.subterfugeList?.find(card => card.id === id)?.name ?? cardDef(id)?.name ?? id }))} />
        {deep.card && <p className="k-rule">{world.subterfugeList?.find(card => card.id === deep.card)?.text}</p>}
      </Popup>}
      {viewingMyCourt && myTurn && openAbility && (play?.abilities ?? []).filter(option => option.character === openAbility && !option.reason).map(option =>
        <AbilityForm key={option.character} option={option} world={world} names={names} send={message => { send(message); setOpenAbility(null); }} onClose={() => setOpenAbility(null)} />)}

      {/* The last choices of the action that is being set up. */}
      {picked && action === "barter" && available && !hasBarter && <BarterComposer world={world} sub={actionSub} players={snapshot.seats} userId={userId} names={names} targets={available.barter?.targets ?? []} mintable={available.barter?.mintable ?? []} promises={available.barter?.promises} promiseIncludes={available.barter?.promiseIncludes} warning={promised} simplified={simplified} source={picked} sources={sources} onSource={key => setDraw({ index: 0, must: [key], not: [] })} send={send} onClose={cancel} />}
      {picked && target && available && <PaymentPanel key={JSON.stringify(target.place)} title="Build" sub={actionSub} tone="expansion" confirm="Pay and build"
        card={chosenDef && <><span className="k-caps">You are building</span><GameCard def={chosenDef} kins={world.kins} /></>}
        power={target.place.power} picked={picked} pooled={pool.slice(1).map(sourceKey)} sources={sources}
        basic={chosenBlueprint?.cost.basic} fixed={chosenBlueprint?.cost.resources} stock={own?.resources}
        onBack={() => setTarget(null)} onCancel={cancel}
        onConfirm={(extra, basic) => sendBuild(target.place, [picked, ...sources.filter(source => extra.some(entry => entry.kind === source.kind && entry.id === source.id))], basic)}><Steps list={["Building", "Tile", "Pay"]} at={2} /></PaymentPanel>}
      {action === "demolish" && salvageAt && <SalvagePanel sub={actionSub} name={salvageAt.name} needed={salvageAt.needed} onCancel={cancel}
        onConfirm={basic => { const [first, ...extra] = salvageAt.cards; send({ type: "demolish", kind: first.kind, card: first.id, building: salvageAt.building, extra, basic }); cancel(); }} />}
      {picked && action === "reclaim" && reclaimAt && <ReclaimPanel sub={actionSub} treasure={available?.reclaim?.find(option => option.building === reclaimAt)?.treasure ?? 0} relic={available?.reclaim?.find(option => option.building === reclaimAt)?.relic ?? 0} onCancel={cancel}
        onConfirm={basic => { send({ type: "reclaim", kind: picked.kind, card: picked.id, building: reclaimAt, basic }); cancel(); }} />}
      {picked && action === "battle" && embarkArmy && strikeTile !== null && <AttackPanel sub={actionSub} general={picked.power} army={world.armies.find(army => army.id === embarkArmy)?.strength ?? 0} kinds={available?.dice ?? ["strategic"]}
        smite={picked.kind === "character" && picked.id === "barendam" && !!available?.smite} predict={picked.kind === "character" && picked.id === "liangzhuge" && !!available?.predict} onCancel={cancel}
        onConfirm={(dice, smite, predict) => { send({ type: "battle", kind: picked.kind, card: picked.id, army: embarkArmy, tile: strikeTile, dice, ...(smite ? { smite: true } : {}), ...(predict !== undefined ? { predict } : {}) }); cancel(); }} />}
      {picked && action === "reinforce" && pair?.second && <Popup title="Reinforce" sub={actionSub} tone={actionTone} onClose={cancel} footer={<><Btn onClick={() => setPair({ first: pair.first })}>Back</Btn><Btn onClick={cancel}>Cancel</Btn></>}>
        <p>The two armies have {reinforceTotal} strength together. Click how it is divided: the first army you chose, then the second.</p>
        <Choices label="First army and second army" value="" onChange={value => { send({ type: "reinforce", kind: picked.kind, card: picked.id, first: pair.first, second: pair.second, strength: Number(value) }); cancel(); }}
          options={Array.from({ length: Math.max(0, reinforceTotal - 1) }, (_, index) => index + 1).filter(value => value !== world.armies.find(army => army.id === pair.first)?.strength).map(value => ({ id: String(value), label: `${value} and ${reinforceTotal - value}`, icon: "strength" }))} />
      </Popup>}

      {relicDialog && <Popup title="Tap relics" sub={`${freeRelics} untapped`} tone="discovery" onClose={() => setRelicDialog(false)} footer={<>
        <Btn onClick={() => setRelicDialog(false)}>Cancel</Btn>
        <Btn primary off={own?.relicTapReason || (chapterDecision && "Wait for the decision") || ((!Number.isInteger(relicAmount) || relicAmount < 1 || relicAmount > freeRelics) && "Choose how many relics you tap")} onClick={() => { send({ type: "tapRelics", amount: relicAmount, resource: relicResource }); setRelicDialog(false); }}>Tap {relicAmount} for {relicAmount} {relicResource}</Btn>
      </>}>
        <p>You gain one basic resource of your choice for each relic you tap.</p>
        <section><h4 className="k-caps">Relics to tap</h4><NumberInput aria-label="Relics to tap" min={1} max={freeRelics} value={relicAmount} onValueChange={value => setRelicAmount(Number(value))} /></section>
        <Choices label="You gain" options={resourceOptions(BASIC)} value={relicResource} onChange={setRelicResource} />
      </Popup>}
      {hostSlot && createPortal(<button type="button" className="kin-host-link" title="Change how fast animations go. A click or key always skips what is moving" onClick={() => setMotionLevel(MOTION_LEVELS[(level + 1) % MOTION_LEVELS.length].id)}>Animations: {MOTION_LEVELS[level].label}</button>, hostSlot)}
      {hostSlot && createPortal(<button type="button" className="kin-host-link" aria-pressed={life} title="Waving flags, smoke, clouds, birds and glittering water on the World board" onClick={() => setLife(!life)}>Background life: {life ? "On" : "Off"}</button>, hostSlot)}
      {hostControls && hostSlot && createPortal(<button type="button" className="kin-host-link" aria-haspopup="dialog" onClick={() => setHostOpen(true)}>Host controls</button>, hostSlot)}
      {hostOpen && <Popup title="Host controls" sub="For the host and for testing" onClose={() => setHostOpen(false)} width={900}>
        <div className="k-host">{hostControls}</div>
        {canCheat && <>
          <Choices label="Testing: give yourself 100" value="" options={RESOURCES.filter(entry => !entry.chapter && (!entry.kin || entry.kin === world.kinPicks[userId])).map(entry => ({ id: entry.id, label: entry.name, icon: RESOURCE_ICON[entry.id] }))} onChange={resource => send({ type: "giveResource", resource })} />
          <Choices label="Testing: give yourself an activation card" value="" options={["discovery", "expansion", "control", "universal"].map(kind => ({ id: kind, label: capital(kind) }))} onChange={kind => send({ type: "giveActivation", card: `activation-${kind}` })} />
        </>}
      </Popup>}
    </div>
  );
}
