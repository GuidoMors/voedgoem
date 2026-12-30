import { useEffect, useState } from "react";
import { Pick, SeenIt, isDropdown, StepAnswers, useStepChoice, type StepChoice } from "./choice";
import {
  GM_CHOICE_STEPS, PRIVATE_RESULT_STEPS, confirmationSummary, gmInitialAction, isRecord, loversBlocker, roleName, stepTexts, wolfTargetBlocker
} from "./logic";
import { PrivateResult, SpareChain } from "./panels";
import { RoleIcon } from "./Village";
import type { Send } from "../types";
import type { WerewolvesRoleId, WerewolvesSeat, WerewolvesSnapshot, WerewolvesStep } from "./types";

export interface GameMaster {
  step: WerewolvesStep;
  title: string;
  /** The GM's own decision, or what they record for the one player who decides; the houses make it too. */
  choice: StepChoice | null;
  /** Everyone who votes in this step. */
  voters: WerewolvesSeat[];
  /** The completed step that the GM looks back at. */
  viewed: number | null;
  setViewed: (index: number | null) => void;
  summary: string;
  blocked: boolean;
  confirm: () => void;
  send: Send;
}

const stepLabel = (snapshot: WerewolvesSnapshot, step: WerewolvesStep) => stepTexts(step, step.role ? roleName(snapshot, step.role) : undefined).label;

/** Everything the GM's script, panel and houses share about the current step; null for everyone else. */
export function useGameMaster(snapshot: WerewolvesSnapshot, userId: string, send: Send): GameMaster | null {
  const step = snapshot.isGM && snapshot.phase === "playing" ? snapshot.currentStep : null;
  const [viewed, setViewed] = useState<number | null>(null);
  useEffect(() => { setViewed(null); }, [step?.id]);

  const voters = !step ? []
    : step.kind === "wolf-target" ? snapshot.seats.filter(seat => seat.alive && !seat.absent && seat.faction === "werewolf")
      : step.actorMode === "living" ? snapshot.seats.filter(seat => seat.alive && !seat.absent && !(step.kind === "court-vote" && snapshot.court?.suspects.includes(seat.id)))
        : [];
  // A voter's choice is recorded under their name; every other choice is the GM's decision for the step.
  const forUserId = step?.actorMode === "voter" ? step.voterId : undefined;
  const overrides = !!step && !forUserId && ["wolf-target", "mayor-election"].includes(step.kind);
  const decides = !!forUserId || overrides || !!step && GM_CHOICE_STEPS.has(step.kind) && step.actorMode !== "living"
    && !(step.kind === "fool-win" && step.actorMode !== "role") && !(step.kind === "lynch-result" && step.targetId);
  const choice = useStepChoice({
    snapshot, step: decides ? step : null,
    actorId: forUserId ?? (overrides ? undefined : step?.actorId ?? step?.voterId ?? (step?.actorMode === "mayor" ? snapshot.mayorId ?? undefined : undefined) ?? userId),
    action: !step ? null : forUserId ? step.submissions?.[forUserId] : overrides ? step.override : gmInitialAction(snapshot, step),
    onChange: value => send({ type: "gm_action", value: forUserId ? { forUserId, vote: value } : value })
  });
  if (!step) return null;

  const acknowledged = gmInitialAction(snapshot, step)?.acknowledged === true;
  const loversReady = (snapshot.lovers ?? []).every(id => !snapshot.seats.find(seat => seat.id === id)?.alive || step.submissions?.[id]?.acknowledged === true);
  return {
    step, title: stepLabel(snapshot, step), choice, voters, send, viewed, setViewed,
    summary: confirmationSummary(snapshot, step),
    blocked: PRIVATE_RESULT_STEPS.has(step.kind) && !acknowledged || wolfTargetBlocker(snapshot, step) !== null || loversBlocker(snapshot, step) !== null || step.kind === "lovers-meet" && !loversReady,
    confirm: () => send({ type: "confirm_step" })
  };
}

type HistoryEntry = NonNullable<WerewolvesSnapshot["stepHistory"]>[number];

/** The decision that counted in an earlier step, when one person made it. */
function decisionText(entry: HistoryEntry): string {
  const value = entry.override ?? entry.chosen;
  if (!value || entry.step.actorMode === "living" && !entry.override) return "";
  if (typeof value.name === "string") return value.name;
  const ids = [value.targetId, ...Array.isArray(value.targetIds) ? value.targetIds : []].filter((id): id is string => typeof id === "string");
  const names = ids.map(id => entry.names[id] ?? id).join(", ");
  if (names && entry.step.kind === "lynch-spare" && entry.step.voterId) return `${entry.names[entry.step.voterId] ?? "Someone"} spared ${names}`;
  return names || (value.pass === true ? "Nobody" : "");
}

/** What happened this night or day, what happens now and what comes next. */
export function Script({ snapshot, gm }: { snapshot: WerewolvesSnapshot; gm: GameMaster }) {
  const { step, viewed, setViewed } = gm;
  const history = snapshot.stepHistory ?? [];
  const done = history.map((entry, index) => ({ entry, index })).filter(({ entry }) => entry.step.phase === step.phase && entry.step.day === step.day);
  const next = (snapshot.stepsRemaining ?? []).slice(1).filter(item => item.phase === step.phase);
  const at = viewed ?? history.length;
  const doneItems = done.map(({ entry, index }) => <li key={`${entry.step.id}-${index}`}>
    <button type="button" className="ww-script-step done" aria-pressed={viewed === index} onClick={() => setViewed(viewed === index ? null : index)}>
      <strong>{stepLabel(snapshot, entry.step)}</strong><span>Done{decisionText(entry) && `. ${decisionText(entry)}`}</span>
    </button>
  </li>);
  // A step that the GM looks back at is never hidden in the closed list.
  const viewsDone = done.some(({ index }) => index === viewed);
  const [doneOpen, setDoneOpen] = useState(viewsDone);
  useEffect(() => { if (viewsDone) setDoneOpen(true); }, [viewsDone, viewed]);
  return <section className="ww-panel ww-script" aria-label="Script">
    <h2>{step.phase === "before-first-night" ? "Before the first night" : step.phase === "night" ? "Tonight" : "Today"}</h2>
    {done.length > 0 && <details open={doneOpen} onToggle={event => setDoneOpen(event.currentTarget.open)}>
      <summary>{done.length} earlier {done.length === 1 ? "step" : "steps"}</summary><ol>{doneItems}</ol>
    </details>}
    <ol>
      <li aria-current="step"><button type="button" className="ww-script-step now" onClick={() => setViewed(null)}><strong>{gm.title}</strong></button></li>
      {next.map(item => <li key={item.id}><strong>{stepLabel(snapshot, item)}</strong></li>)}
    </ol>
    {snapshot.upcomingSteps?.map((group, index) => {
      const steps = <ol>{group.steps.map((text, item) => <li key={item}>{text}</li>)}</ol>;
      return group.current ? <div key={index} className="next"><h3>Later today</h3>{steps}</div>
        : <details key={index} className="next"><summary>{group.phase === "night" ? "Next night" : "Next day"}</summary>{steps}</details>;
    })}
    <div className="ww-script-buttons">
      <button type="button" className="ww-outline" disabled={at === 0} onClick={() => setViewed(at - 1)}>Previous step</button>
      {viewed !== null && <button type="button" className="ww-outline" onClick={() => setViewed(at + 1 < history.length ? at + 1 : null)}>Next step</button>}
    </div>
  </section>;
}

const HISTORY_LABELS: Record<string, string> = {
  candidate: "Runs for mayor", skip: "Skip the lynch", reveal: "Reveals", acknowledged: "Seen it", abstain: "Abstains", pass: "Passes", kill: "Attacks",
  usePotion: "Uses the potion", usePoison: "Uses the poison", saveTarget: "Saves", poisonTarget: "Poisons"
};

/** Whether the explanation of a step is open, in the bar at the bottom of small screens. */
interface Explanation { open: boolean; onToggle: (open: boolean) => void }

/** What the GM does in a step. Private results say enough by themselves. */
function StepText({ snapshot, step, explanation }: { snapshot: WerewolvesSnapshot; step: WerewolvesStep; explanation?: Explanation }) {
  if (PRIVATE_RESULT_STEPS.has(step.kind)) return null;
  // Games from before the list was sent only have the prompt.
  const smelly = step.kind === "smelly-reveal" ? step.data?.targetIds : null;
  if (Array.isArray(smelly)) return <>
    <p>Announce the smelly players:</p>
    <ul className="ww-announce">{smelly.map(id => <li key={String(id)}>{snapshot.seats.find(seat => seat.id === id)?.username ?? "A player who left"}</li>)}</ul>
    <p className="ww-note">(Do not say who the Defiler is)</p>
  </>;
  return explanation ? <Explained text={step.prompt} explanation={explanation} /> : <p>{step.prompt}</p>;
}

/** An explanation that starts closed. */
function Explained({ text, explanation }: { text: string; explanation?: Explanation }) {
  return <details className="ww-explanation" open={explanation?.open} onToggle={event => explanation?.onToggle(event.currentTarget.open)}>
    <summary>Explanation</summary><p>{text}</p>
  </details>;
}

/** A completed step: what was chosen, and a way to go back to it. */
function History({ snapshot, gm, entry, explanation }: { snapshot: WerewolvesSnapshot; gm: GameMaster; entry: HistoryEntry; explanation?: Explanation }) {
  const [confirming, setConfirming] = useState(false);
  const text = (value: unknown): string => {
    if (typeof value === "boolean") return value ? "Yes" : "No";
    if (Array.isArray(value)) return value.map(text).join(", ");
    return entry.names[String(value)] ?? snapshot.moonCatalog.find(card => card.id === value)?.name ?? snapshot.roleCatalog.find(role => role.id === value)?.name ?? String(value);
  };
  const choice = (value: Record<string, unknown>) => Object.entries(value).filter(([key]) => key !== "userId")
    .map(([key, item]) => `${HISTORY_LABELS[key] ? `${HISTORY_LABELS[key]}: ` : ""}${text(item)}`).join(" · ");
  const votes = Object.entries(entry.submissions);
  const rows = votes.map(([id, value]) => ({ name: entry.names[id] ?? id, value }));
  if (entry.override) rows.push({ name: "GM choice", value: entry.override });
  else if (!votes.length && entry.chosen) rows.push({ name: "Recorded choice", value: entry.chosen });
  return <section className="ww-panel ww-gm-panel ww-history" aria-label="Earlier step">
    <h2>{stepLabel(snapshot, entry.step)}</h2>
    <StepText snapshot={snapshot} step={entry.step} explanation={explanation} />
    {rows.length ? <dl className="ww-votes">{rows.map(({ name, value }, index) => <div key={index} className="ww-history-choice"><dt>{name}</dt><dd>{choice(value)}</dd></div>)}</dl>
      : <p className="ww-note">Nobody made a choice in this step.</p>}
    {!entry.canRewind ? <p className="ww-note">You can only go back to steps of this day and the day before.</p>
      : confirming ? <>
        <p><strong>Everything after this step is undone and has to be played again. Go back?</strong></p>
        <button type="button" className="ww-confirm" onClick={() => { gm.send({ type: "rewind", historyStepId: entry.step.id }); gm.setViewed(null); }}>Yes, go back</button>
        <button type="button" className="ww-outline" onClick={() => setConfirming(false)}>Cancel</button>
      </> : <button type="button" className="ww-outline" onClick={() => setConfirming(true)}>Go back to this step</button>}
    <button type="button" className="ww-outline" onClick={() => gm.setViewed(null)}>Return to the current step</button>
  </section>;
}

function NightDeaths({ snapshot }: { snapshot: WerewolvesSnapshot }) {
  const preview = snapshot.nightDeathPreview;
  if (!preview) return <p className="ww-note">Waiting for the summary of tonight's deaths.</p>;
  return <>
    {preview.deaths.length ? <ul className="ww-deaths" aria-label="Night deaths">{preview.deaths.map(death => {
      const player = snapshot.seats.find(seat => seat.id === death.id);
      return <li key={death.id}><RoleIcon snapshot={snapshot} role={player?.role} size={20} /><span><strong>{player?.username ?? death.id}</strong>, killed by: {death.reason}</span></li>;
    })}</ul> : <p>Nobody died tonight.</p>}
    {preview.notes.map((note, index) => <p key={index} className="ww-note">{note}</p>)}
  </>;
}

/** Who died and as what, large enough to read out. */
function DeathReveal({ snapshot, step }: { snapshot: WerewolvesSnapshot; step: WerewolvesStep }) {
  const player = snapshot.seats.find(seat => seat.id === step.targetId);
  const role = snapshot.roleCatalog.find(item => item.id === player?.role);
  const reason = typeof step.data?.reason === "string" ? step.data.reason : null;
  return <div className="ww-death">
    <strong>{player?.username ?? "Unknown player"}</strong>
    {role && <span className={`ww-faction ${role.faction}`}><RoleIcon snapshot={snapshot} role={role.id} size={34} />{role.name}</span>}
    {reason && <p>{reason === "heartbreak" ? "Died of heartbreak" : `Killed by: ${reason}`}</p>}
    {snapshot.buried && <p className="ww-warning">Roles are not shown on death. Say who died, but keep the role secret.</p>}
  </div>;
}

/** What the lynch leads to, so that the GM knows before confirming. */
function LynchOutcome({ snapshot }: { snapshot: WerewolvesSnapshot }) {
  const outcome = snapshot.gmActions!.lynchOutcome as {
    targetName: string; role: WerewolvesRoleId | null; isFool: boolean; judgeMayIntervene: boolean; willDie: boolean; roleRevealed: boolean; following: string[];
  };
  return <div className="ww-lynch-outcome">
    <p><strong>{outcome.targetName} is lynched.</strong></p>
    {outcome.isFool ? <p>{outcome.targetName} reveals as the <strong>Fool</strong>, stays alive and wins. They are out of play, and no ability is triggered by a death.</p>
      : outcome.willDie && <>
        <p>{outcome.targetName} will die. {outcome.roleRevealed ? <>Their role, <strong>{roleName(snapshot, outcome.role)}</strong>, is revealed.</> : "Their role stays hidden."}</p>
        {outcome.judgeMayIntervene && <p>In the next step, the Judge may reveal themselves, become mayor and restart the lynch.</p>}
      </>}
    {outcome.following.length > 0 && <><strong>Following steps</strong><ul>{outcome.following.map(item => <li key={item}>{item}</li>)}</ul></>}
  </div>;
}

const WIN_CHECKS: Record<string, [title: string, why: string]> = {
  none: ["The game continues", "The game continues because there are still both villagers and werewolves alive."],
  villagers: ["The villagers win", "The villagers win because there are no werewolves left."],
  werewolves: ["The werewolves win", "The werewolves win because there are no villagers left."],
  lovers: ["The lovers win", "The lovers win because they are the only two players left."],
  draw: ["The game is a draw", "The game is a draw because there are no villagers and no werewolves left."]
};

function WinCheck({ check, explanation }: { check: Record<string, unknown>; explanation?: Explanation }) {
  const [title, why] = WIN_CHECKS[String(check.winner ?? "none")] ?? WIN_CHECKS.none;
  return <><p className="ww-title">{title}</p><Explained text={why} explanation={explanation} /></>;
}

/** One voter with their answer, which the GM can give or change for them. */
function VoterRow({ snapshot, step, voter, send }: { snapshot: WerewolvesSnapshot; step: WerewolvesStep; voter: WerewolvesSeat; send: Send }) {
  const choice = useStepChoice({
    snapshot, step, actorId: voter.id, action: step.submissions?.[voter.id], onChange: vote => send({ type: "gm_action", value: { forUserId: voter.id, vote } })
  });
  return <li className="ww-voter">
    <span>{step.kind === "wolf-target" && <RoleIcon snapshot={snapshot} role={voter.role} size={20} />}{voter.username}</span>
    {choice && <StepAnswers choice={choice} label={`Choice of ${voter.username}`} empty="Waiting" snapshot={snapshot} />}
  </li>;
}

export const ConfirmButton = ({ gm }: { gm: GameMaster }) =>
  <button type="button" className="ww-confirm" disabled={gm.blocked} onClick={gm.confirm}>Confirm and continue</button>;

/** The GM's controls for the current step, or a completed step from the script. */
export function GMPanel({ snapshot, gm, explanation }: { snapshot: WerewolvesSnapshot; gm: GameMaster; /** Only inside GMBar, which has the title and the confirm button itself. */ explanation?: Explanation }) {
  const inBar = !!explanation;
  const winCheck = (gm.step.kind === "day-check" || gm.step.kind.startsWith("day-check-after")) && isRecord(snapshot.gmActions?.lastWinCheck) ? snapshot.gmActions.lastWinCheck : null;
  const { step, choice, send } = gm;
  const entry = gm.viewed === null ? undefined : snapshot.stepHistory?.[gm.viewed];
  if (entry) return <History key={gm.viewed} snapshot={snapshot} gm={gm} entry={entry} explanation={explanation} />;
  const actions = snapshot.gmActions;
  const name = (id?: string | null) => snapshot.seats.find(seat => seat.id === id)?.username;
  const record = (value: Record<string, unknown>) => send({ type: "gm_action", value });
  const decider = name(step.voterId ?? step.actorId ?? (step.actorMode === "mayor" ? snapshot.mayorId : undefined));
  const initial = gmInitialAction(snapshot, step);
  const nightSummary = actions?.nightResolutionSummary;
  const turn = snapshot.spiritTurn;
  return <section className="ww-panel ww-gm-panel" aria-label="Game Master controls">
    {!inBar && <h2>{gm.title}</h2>}
    {/* A death and the win check say it all below. */}
    {!(step.kind === "death-reveal" && step.targetId || winCheck) && <StepText snapshot={snapshot} step={step} explanation={explanation} />}
    {step.kind === "bearman-growl" && isRecord(actions?.bearman) && <>
      <p><strong>{actions.bearman.growl ? "The bear growls." : "The bear does not growl."}</strong></p>
      {Array.isArray(actions.bearman.reasons) && <ul>{actions.bearman.reasons.map((reason, index) => <li key={index}>{String(reason)}</li>)}</ul>}
    </>}
    {step.kind === "night-deaths" && <NightDeaths snapshot={snapshot} />}
    {step.kind === "death-reveal" && step.targetId && <DeathReveal snapshot={snapshot} step={step} />}
    {PRIVATE_RESULT_STEPS.has(step.kind) && <>
      <PrivateResult snapshot={snapshot} step={step} />
      <SeenIt value={initial} onChange={record} />
    </>}
    {step.kind === "lovers-meet" && <ul className="ww-votes">{snapshot.seats.filter(seat => snapshot.lovers?.includes(seat.id)).map(seat => <li key={seat.id} className="ww-voter">
      <span>{seat.username}</span><SeenIt value={step.submissions?.[seat.id]} onChange={vote => record({ forUserId: seat.id, vote })} />
    </li>)}</ul>}
    {step.kind === "mayor-speeches" && <p>{snapshot.mayorCandidates.length ? <>Running for mayor: <strong>{snapshot.mayorCandidates.map(name).join(", ")}</strong></> : "Nobody runs for mayor."}</p>}
    {step.kind === "lynch-result" && isRecord(actions?.lynchOutcome) && <LynchOutcome snapshot={snapshot} />}
    {winCheck && <WinCheck check={winCheck} explanation={explanation} />}
    {step.phase !== "day" && isRecord(nightSummary) && Array.isArray(nightSummary.events) && <details className="ww-pick-list">
      <summary>Night events, only for you</summary><ol>{nightSummary.events.map((event, index) => <li key={index}>{String(event)}</li>)}</ol>
    </details>}
    {step.kind === "wolf-target" && step.wiseWolfWarning && <p className="ww-warning">Wise Wolf: thumbs-down for a chosen target. The pack may still keep it.</p>}

    {step.kind === "lynch-spare" && <SpareChain snapshot={snapshot} next={choice?.picked[0]} />}
    {gm.voters.length > 0 && <>
      <h3>{["mayor-nominations", "skip-vote"].includes(step.kind) ? "Answers" : "Votes"}</h3>
      <ul className="ww-votes">{gm.voters.map(voter => <VoterRow key={voter.id} snapshot={snapshot} step={step} voter={voter} send={send} />)}</ul>
      {choice && <div className="ww-decide">
        <h3>Or decide yourself</h3>
        <StepAnswers choice={choice} label="Your decision" empty="Follow the votes" snapshot={snapshot} />
        {choice.clear && !isDropdown(choice) && <button type="button" className="ww-outline" onClick={choice.clear}>Follow the votes again</button>}
      </div>}
    </>}
    {!gm.voters.length && choice && <div className="ww-decide">
      {decider && <h3>{decider} chooses</h3>}
      <StepAnswers choice={choice} label={decider ? `Choice of ${decider}` : "Your choice"} empty={choice.limit > 2 ? "Nobody" : "Pick a house or choose here"} snapshot={snapshot} />
      {choice.clear && !choice.questions.length && !isDropdown(choice) && <button type="button" className="ww-outline" onClick={choice.clear}>Clear choice</button>}
      {step.optional && <p className="ww-note">This is optional. Confirm without a choice to pass.</p>}
    </div>}
    {turn && <div className="ww-decide">
      <h3>{snapshot.guardianSpirit?.username ?? "Guardian Spirit"} gives a tip</h3>
      <Pick label="Guardian Spirit's tip" empty={`No tip for the ${roleName(snapshot, turn.role)}`} onClear={turn.targetId ? () => send({ type: "spirit_tip", targetId: null }) : null}
        answers={snapshot.seats.filter(seat => turn.optionIds.includes(seat.id)).map(seat => ({
          text: seat.username, on: turn.targetId === seat.id, pick: () => send({ type: "spirit_tip", targetId: turn.targetId === seat.id ? null : seat.id })
        }))} />
    </div>}
    {!inBar && <><p className="ww-summary" aria-live="polite" hidden={gm.summary === step.prompt}>{gm.summary}</p><ConfirmButton gm={gm} /></>}
  </section>;
}

/** The current step at the bottom of a phone or tablet, with everything the GM can do in it. */
export function GMBar({ snapshot, gm, folded, onFold }: { snapshot: WerewolvesSnapshot; gm: GameMaster; /** Only the title and the confirm button, to see more of the village. */ folded: boolean; onFold: () => void }) {
  const { step, summary } = gm;
  // Stays as the GM left it, for the next steps too.
  const [open, onToggle] = useState(false);
  const panel = <GMPanel snapshot={snapshot} gm={gm} explanation={{ open, onToggle }} />;
  if (gm.viewed !== null) return <div className="ww-gm-bar"><div className="ww-gm-bar-body">{panel}</div></div>;
  return <div className="ww-gm-bar">
    <h2><button type="button" className="ww-gm-bar-title" aria-expanded={!folded} aria-controls="ww-gm-step" onClick={onFold}>
      {gm.title}<svg viewBox="0 0 12 8" aria-hidden="true"><path fill="currentColor" d="M0 0h12L6 8z" /></svg>
    </button></h2>
    <div id="ww-gm-step" key={step.id} className="ww-gm-bar-body" hidden={folded}>{panel}</div>
    <div className="ww-gm-bar-confirm">
      {summary !== step.prompt && <p className="ww-note" aria-live="polite">{summary}</p>}
      <ConfirmButton gm={gm} />
    </div>
  </div>;
}
