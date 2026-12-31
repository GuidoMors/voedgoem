import { useState, type ReactNode } from "react";
import { KickButton } from "../../components/KickButton";
import { Person } from "../../avatar/Avatar";
import type { GameLobbyProps } from "../types";
import { TERRAIN_NAMES, WorldBoard } from "./Board";
import { ArkBoard } from "./Buildings";
import { CourtCards } from "./Cards";
import { MainGame } from "./MainGame";
import { isStage } from "./moments";
import { Stage } from "./Stage";
import { useMoments, type Moments } from "./useMoments";
import { hasChapterStep, isSimplified, missingLeader } from "./chapters";
import { ChapterOptions, ChapterStep } from "./ChapterSetup";
import { ChapterChoice } from "./Commonwealth";
import { empireTask } from "./Empire";
import { KinHistory, LoadGame } from "./History";
import { KinCard } from "./KinCard";
import { CharacterCard } from "./CharacterCard";
import { CHARACTERS } from "./characters.data";
import { kinOfPlayer } from "./labels";
import { Btn, Choices, Icon, PlayerBar, resourceOptions } from "./ui";
import type { KinMode, KinSnapshot, KinWorld } from "./types";

const MODES: { id: KinMode; name: string; text: string }[] = [
  { id: "simplified", name: "Simplified game", text: "The New Dawn chapter without characters. Everybody starts with four activation cards of power 3." },
  { id: "short", name: "Short game", text: "You play one chapter. The winner of the chapter wins the game." },
  { id: "long", name: "Long game", text: "You play chapters until someone wins two chapters in a row." },
  { id: "campaign", name: "Campaign", text: "You play chapters until there are none left. The player who won the most chapters wins the game." }
];

type Props = GameLobbyProps<KinSnapshot> & { hostControls?: ReactNode; lobbyId: string };

function Waiting({ snapshot, userId, isHost, isAdmin, isDisplay, send, lobbyId }: Props) {
  const me = snapshot.seats.some(seat => seat.id === userId);
  const full = snapshot.seats.length >= snapshot.maxPlayers;
  const canStart = snapshot.seats.length >= snapshot.minPlayers;
  const noLeader = missingLeader(snapshot);
  return (
    <div className="kin-waiting">
      <section className="k-panel k-slab" aria-label="Players">
        <header><h2>Players</h2><span className="k-count">{snapshot.seats.length} of {snapshot.maxPlayers}</span></header>
        <ol className="k-seats">
          {Array.from({ length: snapshot.maxPlayers }, (_, index) => {
            const seat = snapshot.seats[index];
            return <li key={index}>{seat
              ? <><PlayerBar id={seat.id} name={seat.username} isYou={seat.id === userId} connected={seat.connected !== false} note={seat.id === snapshot.host.id ? "Host" : "Ready to play"} /><KickButton id={seat.id} name={seat.username} isHost={isHost} isAdmin={isAdmin} send={send} /></>
              // Whoever joins takes the first open seat, whichever one they click.
              : me || isDisplay ? <span className="k-seat-open">Open seat</span>
              : <button type="button" className="k-seat-open" title="Take a seat" onClick={() => send({ type: "join" })}>Open seat</button>}</li>;
          })}
        </ol>
        {!me && <Btn primary off={full && "All seats are taken"} onClick={() => send({ type: "join" })}>{full ? "All seats are taken" : "Take a seat"}</Btn>}
        <h3>Spectators <span className="k-count">{snapshot.spectators.length}</span></h3>
        {snapshot.spectators.length === 0 ? <p className="k-note">Nobody is watching. Up to 20 people can be in the lobby; everyone without a seat watches.</p>
          : <ul className="k-watchers">{snapshot.spectators.map(person => <li key={person.id}><Person id={person.id} name={person.username} isYou={person.id === userId} /></li>)}</ul>}
      </section>
      <section className="k-panel k-slab" aria-label="Game">
        <header><h2>The game</h2><span className="k-count">{snapshot.minPlayers} to {snapshot.maxPlayers} players</span></header>
        <div className="k-modes" role="group" aria-label="Game type">
          {MODES.map(mode => {
            const on = snapshot.options.mode === mode.id;
            return <button key={mode.id} type="button" className="k-mode" aria-pressed={on} disabled={!isHost} onClick={() => send({ type: "setOptions", mode: mode.id })}>
              <strong>{mode.name}{on && <span aria-hidden="true"> ✓</span>}</strong><span>{mode.text}</span>
            </button>;
          })}
        </div>
        <ChapterOptions snapshot={snapshot} isHost={isHost} send={send} />
        {isHost
          ? <Choices label="Testing" value={snapshot.options.testing ? "on" : ""} options={[{ id: "on", label: "Give the host testing tools" }]} onChange={() => send({ type: "setOptions", testing: !snapshot.options.testing })} />
          : snapshot.options.testing && <p className="k-note">Testing is on: the host has testing tools.</p>}
        {!isDisplay && <div className="k-load"><p className="k-grow k-note">Do you have a save file? Anyone in the lobby can load it to continue that game.</p><LoadGame snapshot={snapshot} lobbyId={lobbyId} /></div>}
        <footer>
          {isHost
            ? <><p className="k-grow k-note">{canStart ? noLeader ? `${noLeader}.` : "Everybody ready?" : `At least ${snapshot.minPlayers} players are needed to start.`}</p><Btn primary className="big" off={!canStart ? "Not enough players yet" : noLeader} onClick={() => send({ type: "start" })}>Start Kin</Btn></>
            : <p className="k-grow">Waiting for <strong>{snapshot.host.name}</strong> to start the game.</p>}
        </footer>
      </section>
    </div>
  );
}

const PILE_TYPES = ["mountain", "forest", "farmland"] as const;
const LAST_TYPES = ["plains", "snow", "desert"] as const;

const CHARACTER_PROMPTS = [
  "claim a character of your own Kin.",
  "claim a second character of your own Kin.",
  "claim a Discovery character.",
  "claim an Expansion character.",
  "claim a Control character."
];

// Mirrors the server's climateOfRow: snow in the top 2 and bottom 2 rows, desert in the middle 2, plains elsewhere.
const rowClimate = (row: number) => row < 2 || row >= 12 ? "snow" : row === 6 || row === 7 ? "desert" : "plains";

const STEPS: KinWorld["step"][] = ["tiles", "lastTiles", "rivers", "kin", "setup", "characters", "chapter"];
const STEP_TITLES: Partial<Record<KinWorld["step"], string>> = { tiles: "Build the world", lastTiles: "The last tiles", rivers: "Rivers", kin: "Pick your Kin", setup: "Starting setup", characters: "Characters", chapter: "The chapter" };
const stepTitle = (step: KinWorld["step"]) => STEP_TITLES[step] ?? "Setup";

// A big moment lies over whichever screen comes after it.
function Started(props: GameLobbyProps<KinSnapshot> & { hostControls?: ReactNode }) {
  const moments = useMoments(props.snapshot);
  const [seen, setSeen] = useState(0);
  const stage = moments.id > seen ? moments.list.find(isStage) : undefined;
  return <>
    <StartedScreen {...props} moments={moments} staged={!!stage} />
    {stage && <Stage key={moments.id} moment={stage} id={moments.id} snapshot={props.snapshot} onDone={() => setSeen(moments.id)} />}
  </>;
}

function StartedScreen({ moments, staged, ...props }: GameLobbyProps<KinSnapshot> & { hostControls?: ReactNode; moments: Moments; staged: boolean }) {
  const { snapshot, userId, isHost, send, hostControls } = props;
  if (snapshot.victory?.pending) return <ChapterChoice snapshot={snapshot} userId={userId} send={send} />;
  if (snapshot.world?.step === "done") {
    return (
      <MainGame snapshot={snapshot} userId={userId} isHost={isHost} send={send} hostControls={hostControls} moments={moments} staged={staged} />
    );
  }
  return <SetupScreen {...props} />;
}

function SetupScreen({ snapshot, userId, isHost, send }: GameLobbyProps<KinSnapshot>) {
  const [pick, setPick] = useState<(typeof PILE_TYPES)[number]>("mountain");
  const [lastPick, setLastPick] = useState<(typeof LAST_TYPES)[number]>("plains");
  const [dedication, setDedication] = useState("gold");
  const world = snapshot.world;
  if (!world) return <p className="k-screen">Loading the world…</p>;
  const names = new Map(snapshot.seats.map(seat => [seat.id, seat]));
  const nameOf = (id: string) => names.get(id)?.username ?? "?";
  const myTurn = world.turn === userId;
  const turnName = world.turn ? nameOf(world.turn) : null;
  const chosen = world.pile[pick] > 0 ? pick : PILE_TYPES.find(type => world.pile[type] > 0);
  const lastPile = world.lastPile;
  const lastChosen = lastPile && lastPile[lastPick] > 0 ? lastPick : LAST_TYPES.find(type => (lastPile?.[type] ?? 0) > 0);
  const step = world.step;
  const steps = STEPS.filter(id => id === "chapter" ? hasChapterStep(snapshot) : id !== "characters" || !isSimplified(snapshot.options));
  const leader = snapshot.victory?.leader;
  const placing = world.empire?.placing ? empireTask(world.empire) : world.exploration?.placing ? ["Click a highlighted tile to place ruins", "is placing ruins"] : null;
  const draft = CHARACTERS.filter(def => world.charPool.includes(def.id));
  const draftRows = [
    { id: "eligible", title: "You can choose from", characters: draft.filter(def => !world.charClaims[def.id] && world.charEligible.includes(def.id)) },
    ...snapshot.order.map(id => ({ id, title: `Court of ${nameOf(id)}`, characters: draft.filter(def => world.charClaims[def.id] === id) })),
    { id: "ineligible", title: "Not in this round", characters: draft.filter(def => !world.charClaims[def.id] && !world.charEligible.includes(def.id)) }
  ];
  const prompt = step === "tiles" ? (myTurn ? `Choose a tile type, then click an ocean tile to place a ${chosen ?? "land"} tile.` : `Waiting for ${turnName} to place a tile.`)
    : step === "lastTiles" ? (myTurn ? `Choose a tile type, then click an ocean tile in a ${lastChosen ?? "matching"} row.` : `Waiting for ${turnName} to place a tile.`)
    : step === "rivers" ? (myTurn
      ? (world.freeEnd ? "Click a highlighted corner to extend your river. It ends when it touches a river or the ocean." : "Click a highlighted corner of a mountain to start your river.")
      : `Waiting for ${turnName} to draw river ${world.riversDone + 1} of ${world.riverTotal}.`)
    : step === "kin" ? (myTurn ? "Pick your Kin." : `Waiting for ${turnName} to pick a Kin.`)
    : step === "setup" ? (myTurn ? world.setup?.prompt : `Waiting for ${turnName} to place their starting buildings.`)
    : step === "chapter" ? (placing ? (myTurn ? `${placing[0]}.` : `${turnName} ${placing[1]}.`)
      : myTurn || isHost ? "Everything is handed out. Start the first round when everybody is ready." : `Waiting for ${turnName} or the host to start the first round.`)
    : myTurn ? CHARACTER_PROMPTS[world.charRound ?? 0].replace(/^./, letter => letter.toUpperCase()) : `Waiting for ${turnName} to ${CHARACTER_PROMPTS[world.charRound ?? 0]}`;
  // The tiles that are left to place, as chips.
  const pile = <T extends string>(label: string, types: readonly T[], left: Record<T, number>, value: T | undefined, onChange: (type: T) => void) =>
    <div className="k-pile" role="group" aria-label={label}><span className="k-caps">{label}</span>{types.map(type => <button key={type} type="button" className="k-chip" aria-pressed={myTurn && value === type} disabled={!myTurn || left[type] === 0} onClick={() => onChange(type)}><Icon id={`tile-${type}`} size={28} />{TERRAIN_NAMES[type as keyof typeof TERRAIN_NAMES]} <b>{left[type]}</b></button>)}</div>;
  const court = snapshot.seats.some(seat => seat.id === userId) ? userId : snapshot.order[0];
  return (
    <div className="kin-setup">
      <header className="kin-setup-top">
        <div className="k-round k-slab"><span className="k-round-text"><strong>{stepTitle(step)}</strong><span>{step === "rivers" ? `River ${Math.min(world.riversDone + 1, world.riverTotal)} of ${world.riverTotal}` : `Step ${steps.indexOf(step) + 1} of ${steps.length}`}</span></span></div>
        <div className={`k-call k-slab ${myTurn ? "mine" : ""}`}><span className={`k-instruction ${myTurn ? "mine" : ""}`} role="status">{prompt}</span></div>
      </header>
      <div className="kin-setup-main">
        {(step === "tiles" || (step === "lastTiles" && lastPile) || (step === "setup" && myTurn && world.setup?.dedicate)) && <div className="k-setup-tools k-slab">
          {step === "tiles" && pile("Tiles left", PILE_TYPES, world.pile, chosen, setPick)}
          {step === "lastTiles" && lastPile && pile("Tiles left", LAST_TYPES, lastPile, lastChosen, setLastPick)}
          {step === "setup" && <Choices label="The village is dedicated to" options={resourceOptions()} value={dedication} onChange={setDedication} />}
        </div>}
        {step === "kin" && <div className="kin-cards">
          {world.kins.map(kin => {
            const ownerId = Object.keys(world.kinPicks).find(id => world.kinPicks[id] === kin.id);
            const retired = world.retiredKins?.includes(kin.id);
            return <KinCard key={kin.id} kin={kin} owner={ownerId && nameOf(ownerId)} unavailableReason={retired ? "This Kin collapsed" : undefined} available={myTurn && !ownerId && !retired} onPick={() => send({ type: "pickKin", kin: kin.id })} />;
          })}
        </div>}
        {step === "characters" && draftRows.map(row => row.characters.length > 0 && <section key={row.id} className="kin-draft-row" aria-label={row.title}>
          <h3>{row.title} <span className="k-count">{row.characters.length}</span></h3>
          <div className="k-cards">{row.characters.map(def => {
            const ownerId = world.charClaims[def.id];
            return <CharacterCard key={def.id} def={def} kins={world.kins} state={ownerId ? "claimed" : world.charEligible.includes(def.id) ? "eligible" : "ineligible"} onPick={myTurn ? () => send({ type: "pickCharacter", character: def.id }) : undefined} />;
          })}</div>
        </section>)}
        {step === "chapter" && <ChapterStep snapshot={snapshot} userId={userId} isHost={isHost} send={send} board={<WorldBoard world={world}
          onExplorationTile={myTurn ? tile => send({ type: "placeExplorationRuins", tile }) : undefined}
          onNeutralVillage={myTurn ? tile => send({ type: "placeNeutralVillage", tile }) : undefined} />} />}
        {step !== "characters" && step !== "kin" && step !== "chapter" && <WorldBoard
          world={world}
          onTile={step === "tiles" && myTurn && chosen ? index => send({ type: "placeTile", tile: index, terrain: chosen })
            : step === "lastTiles" && myTurn && lastChosen ? index => send({ type: "placeLastTile", tile: index, terrain: lastChosen }) : undefined}
          tileAllowed={step === "lastTiles" && lastChosen ? index => rowClimate(Math.floor(index / 20)) === lastChosen : undefined}
          onVertex={step === "rivers" && myTurn ? vertex => send({ type: world.freeEnd ? "riverExtend" : "riverStart", vertex }) : undefined}
          onSetupTile={step === "setup" && myTurn ? tile => send({ type: "setupPlace", tile, ...(world.setup?.dedicate ? { dedication } : {}) }) : undefined}
          onSetupSide={step === "setup" && myTurn ? side => send({ type: "setupPlace", side }) : undefined}
        />}
        {step === "setup" && <>
          <ArkBoard world={world} onSetupSide={myTurn ? side => send({ type: "setupPlace", side }) : undefined} />
          <section className="kin-draft-row"><h3>{court === userId ? "Your starting cards" : `Starting cards of ${nameOf(court)}`}</h3>
            <div className="k-cards"><CourtCards world={world} player={court} /></div></section>
        </>}
      </div>
      <aside className="kin-setup-side" aria-label="Players">
        <ol>{snapshot.order.map(id => {
          const seat = names.get(id);
          return seat && <li key={id}><PlayerBar id={id} name={seat.username} kin={kinOfPlayer(world, id)} isYou={id === userId} connected={seat.connected !== false} onTurn={world.turn === id}
            note={step === "chapter" && id === leader ? "Chapter leader" : undefined} /></li>;
        })}</ol>
        {snapshot.testing && isHost && snapshot.seed !== null && <p className="k-note">Testing seed: {snapshot.seed}</p>}
      </aside>
    </div>
  );
}

export function KinLobby(props: Props) {
  // A loaded game can have other players: choices made for the previous ones are then dropped.
  return <>
    {props.snapshot.phase === "lobby" ? <Waiting {...props} /> : <Started key={props.snapshot.order.join()} {...props} />}
    <KinHistory snapshot={props.snapshot} userId={props.userId} isDisplay={props.isDisplay} lobbyId={props.lobbyId} />
  </>;
}
