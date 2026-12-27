import { book } from "./rulebookData";
import { RuleText, RULEBOOK_EVENT, type RulebookJump } from "./Cards";
import { CARDS } from "./cards.data";
import { INK, kinColor, kinInk } from "./colors";
import { cssVars, pressable } from "./ui";
import type { KinInfo } from "./types";

export { kinColor };

const KIN_IMAGES: Record<string, string> = {
  ethereal: "the-ethereal",
  hanshu: "dynasty-of-hanshu",
  wanderers: "the-wanderers",
  lumon: "pride-of-lumon",
  beastmen: "beastman-tribes",
  ark: "archive-enclave",
  hammers: "hammers-of-the-ash",
  syndicate: "seven-streams-syndicate",
  tree: "children-of-the-great-tree",
  deepones: "deep-ones"
};

export const kinImage = (id: string) => KIN_IMAGES[id] ? `/images/kin/${KIN_IMAGES[id]}.webp` : undefined;

export function kinText(kin: KinInfo) {
  const doc = book.docs.find(d => d.file.startsWith("12-") && d.title === kin.name);
  const gameplay = doc?.blocks.flatMap(block => block.t === "p" ? [block.text] : [])
    .map(text => /(?:^|\s)Gameplay:\s*(.+)/i.exec(text)?.[1]).find(Boolean);
  return {
    gameplay,
    docSlug: doc?.slug,
    docHeading: doc?.blocks.find(block => block.t === "h")?.id
  };
}

export function KinCard({ kin, owner, unavailableReason, available, onPick, onRead }: { kin: KinInfo; owner?: string; unavailableReason?: string; available: boolean; onPick?: () => void; onRead?: () => void }) {
  const { gameplay, docSlug, docHeading } = kinText(kin);
  const core = CARDS.find(card => card.kind === "faction" && card.kin === kin.id && card.core);
  const pickable = available && !owner && !unavailableReason && !!onPick;
  return (
    <article className={`kin-card k-slab ${owner || unavailableReason ? "taken" : ""} ${pickable ? "selectable" : ""}`} style={cssVars({ "--kin": kinColor(kin), "--ink": kinInk(kin), "--text-ink": INK })}
      aria-label={pickable ? `Pick ${kin.name}` : kin.name} {...pressable(pickable ? onPick : undefined)}>
      <header>
        <h3>{kin.name}</h3>
        {(onRead || (docSlug && docHeading)) && <button type="button" className="k-info" aria-label={`Read about ${kin.name}`} title={`Read about ${kin.name}`} onClick={event => {
          event.stopPropagation();
          if (onRead) onRead();
          else if (docSlug && docHeading) window.dispatchEvent(new CustomEvent<RulebookJump>(RULEBOOK_EVENT, { detail: { doc: docSlug, id: docHeading } }));
        }}>i</button>}
      </header>
      {kinImage(kin.id) && <img className="kin-card-art" src={kinImage(kin.id)} alt="" />}
      <div className="kin-card-text">
        {gameplay && <p><RuleText text={gameplay} /></p>}
        {core && <p><strong>{core.name}</strong> <RuleText text={core.text} /></p>}
      </div>
      {(owner || unavailableReason) && <p className="kin-card-owner">{owner ? `Picked by ${owner}` : unavailableReason}</p>}
    </article>
  );
}
