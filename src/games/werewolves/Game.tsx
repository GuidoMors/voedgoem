import { useEffect, useState, type ReactNode } from "react";
import type { GameLobbyProps } from "../types";
import { CRESCENT, DESKTOP_VILLAGE, phoneVillage } from "./art";
import { SeenIt, useStepChoice } from "./choice";
import { GMBar, GMPanel, Script, useGameMaster } from "./GameMaster";
import { villageHouses } from "./houses";
import { PRIVATE_RESULT_STEPS, isRecord, isSecretStep, listNames, roleName, skyWord, stepTexts, timeOfDay, villageCount, winnerTitle } from "./logic";
import { Chronicle, HostArea, MoonCardInPlay, Panel, PrivateResult, RevealButton, SecretCard, SpareChain, TestBots, TownHeader } from "./panels";
import { Scene, useLayout } from "./Scene";
import { Village } from "./Village";
import type { WerewolvesSnapshot, WerewolvesStep } from "./types";

/** The step this player acts in, if it is their turn. */
function ownStep(snapshot: WerewolvesSnapshot, userId: string): WerewolvesStep | null {
  if (!snapshot.canAct || snapshot.isGM || snapshot.phase !== "playing") return null;
  const prompt = snapshot.privatePrompt;
  return snapshot.currentStep ?? (prompt ? {
    id: prompt.id, phase: snapshot.publicStep?.phase ?? "night", day: snapshot.day, kind: prompt.kind, prompt: prompt.prompt,
    actorMode: "role", actorId: userId, role: prompt.role ?? undefined, data: prompt.data
  } : null);
}

/** The bar at the bottom: red with the question when this player has to do something, otherwise what happens now. */
interface Band { act: boolean; title?: string; note?: string; /** The Guardian Spirit's tip, after the note. */ tip?: string; body?: ReactNode; extra?: ReactNode }

const CardsIcon = () => <svg className="ww-cards-icon" aria-hidden="true" viewBox="0 0 32 28">
  <path fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" d="M13.4 21.6 L8.6 23 L3.4 6.6 L14 3.2 L15 6.2" />
  <path fill="currentColor" fillRule="evenodd" d="M17.2 5.2 L28.6 8.2 Q29.6 8.5 29.3 9.5 L25.2 25 Q24.9 26 23.9 25.7 L12.5 22.7 Q11.5 22.4 11.8 21.4 L15.9 5.9 Q16.2 4.9 17.2 5.2Z M22.6 11.2 A4.6 4.6 0 1 0 23.6 18.6 A5 5 0 0 1 22.6 11.2Z" />
</svg>;

type Sheet = "cards" | "log" | "script";

/**
 * The bar at the bottom stays in view, unless it is too tall for the screen, such as with long Moon cards.
 * Then it becomes a normal part of the page, so that all of it can be reached by scrolling, and is scrolled to once.
 */
function watchBar(bar: HTMLDivElement | null) {
  if (!bar) return;
  const update = () => {
    // Without its styles, which can load later, the height says nothing.
    if (getComputedStyle(bar).position === "static") return;
    const tall = bar.offsetHeight > window.innerHeight * .92;
    if (tall === bar.classList.contains("tall")) return;
    bar.classList.toggle("tall", tall);
    if (tall) bar.scrollIntoView({ block: "start" });
  };
  const observer = new ResizeObserver(update);
  observer.observe(bar);
  window.addEventListener("resize", update);
  return () => { observer.disconnect(); window.removeEventListener("resize", update); };
}

export function ActiveGame({ snapshot, userId, isHost, isAdmin, isDisplay = false, send, hostControls }: GameLobbyProps<WerewolvesSnapshot> & { hostControls?: ReactNode }) {
  const layout = useLayout();
  const compact = layout !== "wide";
  const [secrets, setSecrets] = useState(false);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [refused, setRefused] = useState<{ step: string; name: string } | null>(null);
  useEffect(() => { setSheet(null); }, [compact]);

  const gm = useGameMaster(snapshot, userId, send);
  // The GM can fold the controls of a step to see the village; the next step opens them again.
  const [foldedStep, setFoldedStep] = useState<string | null>(null);
  useEffect(() => { if (gm?.viewed != null) setSheet(null); }, [gm?.viewed]);
  const results = snapshot.phase === "results";
  const player = !!snapshot.viewer && !snapshot.isGM && !isDisplay;
  const step = isDisplay ? null : ownStep(snapshot, userId);
  const action = isRecord(snapshot.action) ? snapshot.action : null;
  const act = (value: Record<string, unknown>) => send({ type: "select_action", value });
  const ownChoice = useStepChoice({ snapshot, step, actorId: userId, action, onChange: act });

  const name = (id?: string | null) => snapshot.seats.find(seat => seat.id === id)?.username ?? "a player";
  const spirit = !isDisplay && !snapshot.isGM && !results && snapshot.guardianSpirit?.id === userId;
  const tipping = spirit && !step ? snapshot.spiritTurn : null;
  // A bystander must not be able to read someone's role from the screen before they reveal their secrets.
  const masked = !!step && !secrets && isSecretStep(step.kind);
  const sparing = step?.kind === "lynch-spare";
  const choice = gm ? gm.choice : tipping ? {
    options: snapshot.seats.filter(seat => tipping.optionIds.includes(seat.id)), picked: tipping.targetId ? [tipping.targetId] : [], limit: 1, clear: null, answers: [], questions: [], special: null, controls: null,
    toggle: (id: string) => send({ type: "spirit_tip", targetId: tipping.targetId === id ? null : id })
  } : ownChoice;

  const houses = villageHouses({
    snapshot, userId, secrets: snapshot.isGM || secrets, isDisplay, choice,
    decoys: masked ? snapshot.seats.filter(seat => seat.alive && !seat.absent && seat.id !== userId).map(seat => seat.id) : [],
    verb: sparing ? "Spare" : "Choose",
    pickedText: gm ? "Chosen" : tipping ? "Your tip" : sparing ? "Spared by you" : "Your choice",
    onPick: id => {
      const allowed = choice?.options.some(option => option.id === id);
      setRefused(allowed || !step ? null : { step: step.id, name: name(id) });
      if (allowed) choice?.toggle(id);
    }
  });

  const reveal = player && !results ? <RevealButton shown={secrets} onToggle={() => setSecrets(shown => !shown)} /> : null;

  const seenIt = <SeenIt value={action} onChange={act} />;
  function turnBand(step: WerewolvesStep): Band {
    if (!secrets && (step.kind === "lovers-meet" || PRIVATE_RESULT_STEPS.has(step.kind))) return {
      act: true, title: "There is a message for you", note: "Reveal your secrets to read it.",
      extra: <button type="button" className="ww-solid" onClick={() => setSecrets(true)}>Reveal secrets</button>
    };
    if (PRIVATE_RESULT_STEPS.has(step.kind)) return { act: true, body: <PrivateResult snapshot={snapshot} step={step} />, extra: seenIt };
    if (step.kind === "lovers-meet") return {
      act: true, title: `You are in love with ${name(snapshot.lovers?.find(id => id !== userId))}`, note: "If one of you dies, the other dies too.", extra: seenIt
    };
    const picked = ownChoice?.picked.map(name) ?? [];
    const options = !!ownChoice?.options.length;
    const texts = stepTexts(step);
    let title = !masked ? texts.title : !options ? "It is your turn" : ownChoice?.limit === 2 ? "Choose two players" : "Choose a player";
    let note = !masked ? texts.note : options ? "Pick a glowing house." : "Reveal your secrets to see what you can do.";
    if (picked.length) {
      title = `You ${sparing ? "spare" : step.kind === "alchemist-actions" && !masked ? "poison" : "chose"} ${listNames(picked)}`;
      note = sparing ? `${picked[0]} chooses next, once the GM moves on.`
        : ["lovers", "defiler-mark"].includes(step.kind) && picked.length < ownChoice!.limit ? "Pick one more house." : "You can still change it until the GM moves on.";
    }
    if (step.kind === "wolf-target" && !masked) {
      const votes = (snapshot.wolfSubmissions ?? []).filter(vote => vote.userId !== userId)
        .map(vote => `${name(vote.userId)} chose ${vote.targetId ? name(vote.targetId) : "nobody"}.`);
      note = [...votes, snapshot.wolfWarning ? "The Wise Wolf gives a thumbs-down." : "", texts.note].filter(Boolean).join(" ");
    }
    // Under Good Manners the mayor chooses for someone who interrupted.
    const proxyFor = sparing && typeof step.data?.voterId === "string" && step.data.voterId !== userId ? name(step.data.voterId) : null;
    if (proxyFor && !picked.length) { title = `Spare someone for ${proxyFor}`; note = `${proxyFor} interrupted today, so you choose for them.`; }
    if (masked && refused?.step === step.id) note = `You cannot choose ${refused.name}. Pick another house.`;
    const spiritTurn = snapshot.spiritTurn?.stepId === step.id ? snapshot.spiritTurn : null;
    if (spiritTurn && !spiritTurn.targetId) note += " The Guardian Spirit may make a house glow as a tip.";
    return {
      act: true, title, note, tip: spiritTurn?.targetId ? `The Guardian Spirit makes ${name(spiritTurn.targetId)} glow.` : undefined,
      extra: <>
        {masked ? ownChoice?.controls && <button type="button" className="ww-ghost-button" onClick={() => setSecrets(true)}>{options ? "More choices" : "Reveal secrets"}</button> : ownChoice?.controls}
        {ownChoice?.clear && (masked || !ownChoice.questions.length) && <button type="button" className="ww-ghost-button" onClick={ownChoice.clear}>Clear choice</button>}
      </>
    };
  }
  function band(): Band | null {
    if (gm) return null;
    if (results) {
      const winners = snapshot.results?.filter(result => result.won).map(result => result.username) ?? [];
      return {
        act: false, title: winnerTitle(snapshot.result?.winner), note: winners.length ? `Winners: ${listNames(winners)}.` : "Nobody wins.",
        extra: isAdmin && !isDisplay && <button type="button" className="ww-solid" onClick={() => send({ type: "close_results" })}>Return to lobby</button>
      };
    }
    if (step) return turnBand(step);
    if (tipping) return { act: true, title: "You are the Guardian Spirit", note: `The ${roleName(snapshot, tipping.role)} is choosing a player. Pick a house to make it glow, as a tip.` };
    const lynched = snapshot.publicStep?.kind === "lynch-result" && snapshot.publicStep.lynchTargetId;
    if (lynched) return {
      act: false, title: `${snapshot.publicActions.moonCard === "executioner" ? "The executioner" : "The village"} has decided to lynch: ${lynched === userId ? "you" : name(lynched)}`
    };
    return {
      act: false, title: snapshot.publicStep?.prompt ?? "The game is in progress.",
      note: snapshot.interruptedIds?.includes(userId) ? "You interrupted today, so you cannot vote. The mayor makes your lynch choice."
        : spirit ? "You are the Guardian Spirit tonight. Keep an eye on this screen: you can give tips."
          : snapshot.publicStep?.kind === "lynch-spare" && snapshot.publicStep.voterId ? `${name(snapshot.publicStep.voterId)} chooses who is spared.` : ""
    };
  }
  const now = band();
  const bar = now && <section className={`ww-band${now.act ? " act" : ""}${!results && !gm && snapshot.publicStep?.kind === "lynch-result" ? " below" : ""}`} aria-live="polite" aria-label={now.act ? "Your turn" : "What happens now"}>
    {now.body ?? <div className="ww-band-text">
      <p className={`ww-title${(now.title?.length ?? 0) > 44 ? " long" : ""}`}>{now.title}</p>{now.note && <p className="ww-note">{now.note}{now.tip && <> <strong className="ww-tip">{now.tip}</strong></>}</p>}
    </div>}
    {!results && <SpareChain snapshot={snapshot} userId={userId} next={sparing ? ownChoice?.picked[0] : undefined} />}
    {now.extra && <div className="ww-band-extra">{now.extra}</div>}
  </section>;

  const moonName = snapshot.publicActions.moonCardName;
  const log = <Panel title="Chronicle"><Chronicle snapshot={snapshot} /></Panel>;
  const exit = isHost && !isDisplay && !results && <button type="button" className="ww-outline" onClick={() =>
    {
    if (!window.confirm("Exit this game and return everyone to the lobby? The current game will be discarded.")) return;
    send({ type: "abort" });
    // On phones this button is inside the site menu, which has no further use now.
    document.querySelector<HTMLElement>('.burger[aria-expanded="true"]')?.click();
  }}>Exit game</button>;
  const hostArea = exit && <HostArea>{exit}</HostArea>;
  const tab = (id: Sheet, content: ReactNode, label?: string) =>
    <button type="button" className="ww-nav" aria-label={label} aria-expanded={sheet === id} onClick={() => setSheet(open => open === id ? null : id)}>{content}</button>;

  return <Scene time={timeOfDay(snapshot)} word={skyWord(snapshot)} className={`ww-game ${layout}${gm ? " gm" : ""}`}>
    {disc => <>
      <div className="ww-columns">
        {!compact && <div className="ww-side">
          <TownHeader snapshot={snapshot} />
          {gm ? <Script snapshot={snapshot} gm={gm} /> : <>
            {reveal && <div className="ww-own-card"><SecretCard snapshot={snapshot} userId={userId} shown={secrets} />{reveal}</div>}
            <MoonCardInPlay snapshot={snapshot} />
          </>}
        </div>}
        <div className="ww-middle">
          {disc}
          <Village snapshot={snapshot} houses={houses} size={layout === "phone" ? phoneVillage(snapshot.seats.length) : DESKTOP_VILLAGE}>
            {compact && moonName && <button type="button" className="ww-moon-chip" onClick={() => setSheet("cards")}><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d={CRESCENT} /></svg>{moonName}</button>}
            <p className="ww-count">{villageCount(snapshot)}</p>
          </Village>
        </div>
        {!compact && <aside className="ww-side">
          {gm && <><GMPanel snapshot={snapshot} gm={gm} /><MoonCardInPlay snapshot={snapshot} /></>}
          {log}{hostArea}
        </aside>}
      </div>
      {compact && hostArea && <div className="ww-below">{hostArea}</div>}
      {hostControls && <TestBots>{hostControls}</TestBots>}
      {!compact ? bar : <div className="ww-bottom" ref={watchBar}>
        {sheet && <div className="ww-sheet">
          {sheet === "cards" && <>
            <TownHeader snapshot={snapshot} />
            {reveal && <SecretCard snapshot={snapshot} userId={userId} shown={secrets} />}
            <MoonCardInPlay snapshot={snapshot} />
          </>}
          {sheet === "log" && log}
          {sheet === "script" && gm && <Script snapshot={snapshot} gm={gm} />}
        </div>}
        {bar}
        {gm && <GMBar snapshot={snapshot} gm={gm} folded={!!sheet || foldedStep === gm.step.id} onFold={() => {
          setSheet(null);
          setFoldedStep(sheet || foldedStep === gm.step.id ? null : gm.step.id);
        }} />}
        <nav className="ww-nav-bar" aria-label="Panels">
          {reveal}
          {(reveal || moonName || snapshot.ghostMessage) && tab("cards", <CardsIcon />, reveal ? "My cards" : "Cards in play")}
          {gm && tab("script", "Script")}
          {tab("log", "Chronicle")}
        </nav>
      </div>}
    </>}
  </Scene>;
}
