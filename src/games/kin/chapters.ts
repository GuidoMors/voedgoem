import type { KinSnapshot } from "./types";

export const CHAPTERS: Record<string, { color: string; icon: string; text: string }> = {
  "new-dawn": { color: "#f3e6c4", icon: "leader", text: "Lead in most of the six areas." },
  commonwealth: { color: "#a9dab1", icon: "gold", text: "Donate gold, or join the Opposition." },
  kingdom: { color: "#f6e8a8", icon: "law", text: "One King, and Rebels who want the throne." },
  empire: { color: "#e2a9a2", icon: "authority", text: "Win the neutral villages, and gather the most authority." },
  exploration: { color: "#cfe0f5", icon: "ruins", text: "Explore the ruins and collect the relics." }
};

// What the leader is called, and what comes into play for everybody. The cards of the leader are the ones in their court.
export const COMPONENTS: Record<string, { leader: string; role: string; cards: string[]; court: string[] }> = {
  commonwealth: {
    leader: "Commonwealth leader", role: "Everybody starts as a member of the Commonwealth. The Commonwealth laws replace the ordinary laws.",
    cards: ["commonwealth-donation", "oppose", "overthrow"], court: ["cautious-schemer"]
  },
  kingdom: {
    leader: "King", role: "Everybody else is a vassal of the King and gave them a Vassal Treaty. The King chooses which laws are enacted.",
    cards: ["taxation", "rebel", "vassal-diplomacy"], court: ["righteous-ruler", "iron-grip", "vassal-treaty"]
  },
  empire: {
    leader: "Emperor", role: "The Emperor places 3 neutral villages, everybody else 1. The Emperor wins a tie.",
    cards: ["unify", "surpress", "demagogue", "neutral-village", "neutral-city"], court: []
  },
  exploration: {
    leader: "Chapter leader", role: "In turn, everybody places additional ruins. The leader wins a tie.",
    cards: ["archeology-science", "archeology", "explore", "reclaim"], court: []
  }
};
export const leaderTitle = (chapter: string) => COMPONENTS[chapter]?.leader ?? "Leader";

// A server from before chapters could be chosen sends no chapter: that is always New Dawn.
export const isShortChapter = (options: KinSnapshot["options"]) => options.mode === "short" && !!options.chapter && options.chapter !== "new-dawn";

// A simplified game has no characters, only activation cards.
export const isSimplified = (options: Pick<KinSnapshot["options"], "mode">) => options.mode === "simplified";

// Whether the setup of this game ends with the chapter step.
export const hasChapterStep = (snapshot: Pick<KinSnapshot, "options">) => isShortChapter(snapshot.options);

// Why the game cannot start yet, or null.
export const missingLeader = ({ options, seats }: Pick<KinSnapshot, "options" | "seats">) =>
  isShortChapter(options) && !seats.some(seat => seat.id === options.leader) ? "Choose a leader for the chapter first" : null;
