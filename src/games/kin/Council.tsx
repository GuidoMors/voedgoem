import { useState } from "react";
import { CardShell, fitText, RuleText } from "./Cards";
import { book } from "./rulebookData";
import { slugify } from "./rulebookParser";
import { Btn, Choices, Popup } from "./ui";
import type { KinCouncil, KinCouncilResult, KinLaw, KinQuantum } from "./types";

type Names = Record<string, string>;
export const lawName = (laws: KinLaw[], id: string) => laws.find(law => law.id === id)?.name ?? id;
export const LAW_TRACKS = [{ id: "rebel", label: "Rebel track" }, { id: "kingdom", label: "Kingdom track" }] as const;

// The rulebook also lists the values that the server reads. A card does not show those.
const DATA_LINE = /^(Forbidden actions?|Technology|Reward \w+):/;
export const lawText = (lines: string[]) => lines.filter(line => !DATA_LINE.test(line)).join(" ");

export function LawCard({ id, laws, selected, tally, onChoose }: { id: string; laws: KinLaw[]; selected?: boolean; tally?: string; onChoose?: () => void }) {
  const law = laws.find(entry => entry.id === id);
  const rewarding = !!law?.rewards?.length;
  const doc = book.docs.find(entry => entry.file === (rewarding ? "11-2-1-commonwealth-laws.md" : "25-laws.md"));
  const index = doc?.blocks.findIndex(block => block.t === "h" && slugify(block.text.split("|")[0].trim()) === id) ?? -1;
  const rules = index >= 0 ? doc?.blocks[index + 1] : undefined;
  const text = rewarding
    ? `Commonwealth members gain 1 [[gold]] each time they complete a matching action: ${law.rewards!.map(action => `[[${action}]]`).join(", ")}.`
    : rules?.t === "quote" ? lawText(rules.lines) : `Forbids: ${law?.forbids.join(", ") ?? ""}`;
  return <CardShell type={rewarding ? "commonwealth" : "law"} label={rewarding ? "Commonwealth law" : "Law"} name={lawName(laws, id)} size={fitText(text)} badge={tally}
    state={{ selectable: !!onChoose, selected, onClick: onChoose }}>
    <h3>{lawName(laws, id)}</h3><hr /><div className="kc-text"><p><RuleText text={text} /></p></div>
  </CardShell>;
}

// Quantum Collapse: the Ethereal picks which cards are drawn.
export function QuantumPanel({ quantum, laws, subterfuge, names, userId, onChoose }: { quantum: KinQuantum; laws: KinLaw[]; subterfuge: { id: string; name: string; text?: string }[]; names: Names; userId: string; onChoose: (cards: string[]) => void }) {
  const [chosen, setChosen] = useState<string[]>([]);
  const mine = quantum.player === userId;
  const what = quantum.kind === "laws" ? "law" : "subterfuge card";
  const waiting = `Waiting for ${names[quantum.player] ?? "the Ethereal"}`;
  const toggle = (id: string) => setChosen(current => current.includes(id) ? current.filter(other => other !== id) : quantum.pick === 1 ? [id] : current.length < quantum.pick ? [...current, id] : current);
  return (
    <Popup title="Quantum Collapse" sub={mine ? `Choose ${quantum.pick} ${what}${quantum.pick === 1 ? "" : "s"} to draw` : waiting} tone={quantum.kind === "laws" ? "law" : "tactics"} attention={mine} aside={mine ? "Choose" : waiting} width={1080}
      footer={mine && <><strong className="k-grow">{chosen.length} of {quantum.pick} chosen</strong><Btn primary off={chosen.length !== quantum.pick && `Choose ${quantum.pick} first`} onClick={() => { onChoose(chosen); setChosen([]); }}>Draw</Btn></>}>
      {!mine && <p>{waiting} to choose the {what}{quantum.pick === 1 ? "" : "s"}.</p>}
      <div className="k-cards">{quantum.options.map(id => {
        if (quantum.kind === "laws") return <LawCard key={id} id={id} laws={laws} selected={chosen.includes(id)} onChoose={() => toggle(id)} />;
        const card = subterfuge.find(entry => entry.id === id);
        return <CardShell key={id} type="subterfuge" label="Subterfuge" name={card?.name ?? id} size={fitText(card?.text ?? "")} state={{ selectable: true, selected: chosen.includes(id), onClick: () => toggle(id) }}><h3>{card?.name ?? id}</h3><hr /><div className="kc-text"><p>{card?.text}</p></div></CardShell>;
      })}</div>
    </Popup>
  );
}

// The voters vote one by one for one of the laws that were drawn. In the Kingdom chapter the King chooses instead.
export function CouncilPanel({ council, laws, names, userId, onVote, onRoyalEnact }: { council: KinCouncil; laws: KinLaw[]; names: Names; userId: string; onVote: (law: string, grand: boolean) => void; onRoyalEnact: (law: string, track: "rebel" | "kingdom") => void }) {
  const voter = council.king ?? council.voters.find(entry => !(entry in council.votes));
  const mine = voter === userId;
  const [law, setLaw] = useState("");
  const [grand, setGrand] = useState(false);
  const [track, setTrack] = useState<"rebel" | "kingdom">("rebel");
  const waiting = `Waiting for ${names[voter ?? ""] ?? "the votes"}`;
  const votes = (id: string) => Object.values(council.votes).filter(vote => vote === id).length;
  const confirm = () => {
    if (council.king) onRoyalEnact(law, track);
    else onVote(law, grand);
    setGrand(false);
    setLaw("");
  };
  return (
    <Popup title="Council" sub={council.king ? "Event · the King enacts one law" : "Event · the law with the most votes is enacted"} tone="event" attention={mine} aside={mine ? "Vote" : waiting} width={880} footer={<>
      <p className="k-grow">{council.king ? mine ? "Choose one law and its track." : `${waiting} to choose a law.` : <>
        <strong>{mine ? "Your votes are equal to your population." : `${waiting} to vote.`}</strong><br />
        <span className="k-note">Voted: {council.voters.filter(entry => entry in council.votes).map(entry => names[entry] ?? entry).join(", ") || "nobody yet"}</span></>}</p>
      {mine && <Btn primary off={!council.laws.includes(law) && "Choose a law first"} onClick={confirm}>{council.king ? "Enact this law" : "Vote for this law"}</Btn>}
    </>}>
      <div className="k-cards">{council.laws.map(id => <LawCard key={id} id={id} laws={laws} selected={mine && law === id} tally={!council.king && votes(id) > 0 ? `${votes(id)}✓` : undefined} onChoose={mine ? () => setLaw(id) : undefined} />)}</div>
      {mine && council.king && <Choices label="Track on the law board" options={[...LAW_TRACKS]} value={track} onChange={id => setTrack(id as typeof track)} />}
      {mine && !council.king && council.canGrand && <Choices label="Yamanano: Grand Works" options={[{ id: "grand", label: "Pay 1 influence for 3 more votes", icon: "influence" }]} value={grand ? "grand" : ""} onChange={() => setGrand(!grand)} />}
    </Popup>
  );
}

export const councilText = (result: KinCouncilResult, laws: KinLaw[]) => result.track
  ? `${lawName(laws, result.enacted ?? "")} is enacted on the ${result.track} track.`
  : `The council voted: ${result.laws.map(law => `${lawName(laws, law)} ${result.tally[law] ?? 0}`).join(", ")}. ${result.enacted ? `${lawName(laws, result.enacted)} is enacted.` : "It was a tie: no law is enacted."}`;
