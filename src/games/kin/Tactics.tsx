import { useState } from "react";
import { CardShell, fitText, RuleText } from "./Cards";
import { NumberInput } from "./NumberInput";
import { Btn, Choices, Icon, Popup } from "./ui";
import type { KinAuction, KinAuctionResult, KinPlay, KinTacticCard, KinTacticOption, KinWorld } from "./types";

type Send = (action: Record<string, unknown>) => void;
type Names = Record<string, string>;

const nameOf = (list: KinTacticCard[] | undefined, id: string) => (id === "secret" ? "Secret tactics card" : list?.find(card => card.id === id)?.name ?? id);

export function TacticCard({ card, type = "tactics", state }: { card: KinTacticCard; type?: "tactics" | "subterfuge"; state?: { selectable?: boolean; selected?: boolean; disabledReason?: string; onClick?: () => void } }) {
  return <CardShell type={type} label={type === "tactics" ? "Tactics" : "Subterfuge"} name={card.name} size={fitText(card.text)} state={state}
    info={<p>{type === "tactics" ? "Everybody can see this card. Playing it uses your turn, and it is discarded after use." : "Only you can see this card."}</p>}>
    <h3>{card.name}</h3><hr /><div className="kc-text"><p><RuleText text={card.text} /></p></div>
  </CardShell>;
}
const HIDDEN = (owner: string) => <CardShell type="subterfuge" label="Subterfuge" name="Hidden subterfuge card" className="kc-back"><h3>?</h3><hr /><div className="kc-text"><p>{owner}'s hidden card.</p></div></CardShell>;

// `turn` is the player who bids now; auction.active only lists who is still in.
export function AuctionPanel({ auction, turn, world, names, userId, gold, send }: { auction: KinAuction; turn: string; world: KinWorld; names: Names; userId: string; gold: number; send: Send }) {
  const [amount, setAmount] = useState(auction.bid + 1);
  const mine = turn === userId;
  const bid = Math.max(auction.bid + 1, amount);
  const waiting = `Waiting for ${names[turn] ?? "?"}`;
  const secret = auction.card === "secret";
  const card = world.tacticsList?.find(entry => entry.id === auction.card) ?? { id: auction.card, name: nameOf(world.tacticsList, auction.card), text: secret ? "The winner draws a card from the subterfuge deck. Only they can see it." : "" };
  return (
    <Popup title="Tactician" sub="Event · the highest bid wins the card" tone="event" attention={mine} aside={mine ? "Bid or fold" : waiting} footer={mine ? <>
      <span className="k-grow" />
      <Btn onClick={() => send({ type: "fold" })}>Fold</Btn>
      <Btn primary off={bid > gold && "You do not have that much gold"} onClick={() => send({ type: "bid", amount: bid })}>Bid {bid} gold</Btn>
    </> : <strong className="k-grow">{waiting}.</strong>}>
      <div className="k-pay">
        <div className="k-pay-card"><TacticCard card={card} type={secret ? "subterfuge" : "tactics"} /></div>
        <div className="k-pay-main">
          <section><h4 className="k-caps">Highest bid</h4><p className="k-power-line"><Icon id="gold" size={34} /><strong>{auction.bid}</strong> {auction.leader ? `by ${names[auction.leader] ?? "?"}` : "nobody has bid yet"}</p></section>
          <section><h4 className="k-caps">Still in</h4><p>{auction.active.map(id => names[id] ?? "?").join(", ") || "Nobody"}</p></section>
          {mine && <section><h4 className="k-caps">Your bid · you have {gold} gold</h4><NumberInput aria-label="Bid" min={auction.bid + 1} max={gold} value={bid} onValueChange={value => setAmount(Math.floor(Number(value) || 0))} /></section>}
        </div>
      </div>
    </Popup>
  );
}

export const auctionText = (result: KinAuctionResult, world: KinWorld, names: Names) => result.winner
  ? `${names[result.winner] ?? "?"} won the ${nameOf(world.tacticsList, result.card)} for ${result.bid} gold.`
  : `Nobody bid: the ${nameOf(world.tacticsList, result.card)} was discarded.`;

function PlayPopup({ card, option, onPlay, onClose }: { card: KinTacticCard; option: KinTacticOption; onPlay: (target?: string) => void; onClose: () => void }) {
  const [target, setTarget] = useState(option.targets?.length === 1 ? option.targets[0].id : "");
  return <Popup title={card.name} sub="Tactics card" tone="tactics" onClose={onClose} footer={<><Btn onClick={onClose}>Cancel</Btn><Btn primary off={!!option.targets && !target && "Choose a target first"} onClick={() => onPlay(option.targets ? target : undefined)}>Play</Btn></>}>
    <p><RuleText text={card.text} /></p>
    <p>Playing this card uses your turn.</p>
    {option.targets && <Choices label="Target" options={option.targets} value={target} onChange={setTarget} />}
  </Popup>;
}

// Tactics cards lie open; subterfuge cards are shown only to their holder. Clicking a playable card opens its popup.
export function TacticsPanel({ world, play, names, userId, player, myTurn, graphiscopeSelected, graphiscopeUsable, onGraphiscope, send }: {
  world: KinWorld;
  play: KinPlay | null;
  names: Names;
  userId: string;
  player: string;
  myTurn: boolean;
  graphiscopeSelected: boolean;
  graphiscopeUsable: boolean;
  onGraphiscope: () => void;
  send: Send;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const own = player === userId;
  const cardOf = (list: KinTacticCard[] | undefined, id: string) => list?.find(card => card.id === id) ?? { id, name: id, text: "" };
  const optionOf = (id: string) => own && myTurn ? play?.tacticOptions?.find(entry => entry.card === id) : undefined;
  const openOption = open ? optionOf(open) : undefined;
  return <>
    {(world.tactics?.hands[player] ?? []).map((id, index) => {
      const graphiscope = id === "graphiscope" && own;
      const playable = graphiscope ? graphiscopeUsable : !!optionOf(id)?.playable;
      const reason = !own || playable ? undefined
        : graphiscope ? "Choose an action card first; the Graphiscope then pays as a power 2 activation card."
        : myTurn ? "Not playable right now." : "You can play tactics cards on your own turn.";
      return <TacticCard key={`${id}-${index}`} card={cardOf(world.tacticsList, id)} state={{ selectable: playable, selected: graphiscope && graphiscopeSelected, disabledReason: reason, onClick: graphiscope ? onGraphiscope : () => setOpen(id) }} />;
    })}
    {own && (world.subterfuge?.mine ?? []).map((id, index) => <TacticCard key={`s-${id}-${index}`} type="subterfuge" card={cardOf(world.subterfugeList, id)} />)}
    {!own && Array.from({ length: world.subterfuge?.counts[player] ?? 0 }, (_, index) => <span key={`h-${index}`}>{HIDDEN(names[player] ?? "?")}</span>)}
    {open && openOption?.playable && <PlayPopup card={cardOf(world.tacticsList, open)} option={openOption} onClose={() => setOpen(null)} onPlay={target => { send({ type: "playTactic", card: open, target }); setOpen(null); }} />}
  </>;
}
