import type { ReactNode } from "react";
import type { AbilityType } from "./types";

// Line icons on a 24px grid. Labels belong to the element around them.
function Line({ children, width = 2, className }: { children: ReactNode; width?: number; className?: string }) {
  return <svg className={`dworf-icon ${className ?? ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>;
}

const eye = <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" /><circle cx="12" cy="12" r="3" /></>;
const pickaxe = <path d="M3 9C7 4 14 4 18 9M10.5 6V21" />;
const lantern = <path d="M8 5a3 3 0 0 1 6 0M6.5 8h9M6.5 19h9M8 8v11M14 8v11M11 11.5v4" />;
const cross = <path d="M17.5 13.5l4 4M21.5 13.5l-4 4" />;
const plus = <path d="M19.5 13v5M17 15.5h5" />;

const ABILITY_ART: Record<AbilityType, ReactNode> = {
  lookGoal: <><circle cx="10.5" cy="10.5" r="6" /><path d="M15 15l5.5 5.5" /></>,
  lookDwarf: eye,
  destroyTunnel: <path d="M12 2l2.2 5.3L19 5l-2.3 4.8L22 12l-5.3 2.2L19 19l-4.8-2.3L12 22l-2.2-5.3L5 19l2.3-4.8L2 12l5.3-2.2L5 5l4.8 2.3z" />,
  destroyPickaxe: <>{pickaxe}{cross}</>,
  fixPickaxe: <>{pickaxe}{plus}</>,
  destroyLantern: <>{lantern}{cross}</>,
  fixLantern: <>{lantern}{plus}</>
};

export const AbilityIcon = ({ card }: { card: AbilityType }) => <Line width={1.7}>{ABILITY_ART[card]}</Line>;
export const EyeIcon = ({ off }: { off: boolean }) => <Line>{eye}{off && <path d="M4 3.5l16 17" />}</Line>;
export const ShopIcon = () => <Line><path d="M4 4h16l1.5 5.5H2.5z" /><path d="M2.5 9.5a3.16 3.16 0 0 0 6.33 0 3.16 3.16 0 0 0 6.34 0 3.16 3.16 0 0 0 6.33 0" /><path d="M4.5 13v7.5h15V13M9.5 20.5v-5h5v5" /></Line>;
export const TurnIcon = () => <Line width={2.2}><path d="M19.5 12a7.5 7.5 0 1 1-2.3-5.4M19.5 3.5v4.5h-4.5" /></Line>;
export const NextIcon = () => <Line width={3}><path d="M9 5l7 7-7 7" /></Line>;
export const LanternBrokenIcon = () => <Line><path d="M9 5.5a3 3 0 0 1 6 0M6.5 7h11M6.5 20.5h11M8 7v13.5M16 7v13.5" /><path d="M13 7.5l-2.6 4.5 3.2 2.2-2.2 5.8" strokeWidth="1.7" /></Line>;
export const PickaxeBrokenIcon = () => <Line><path d="M3.5 9.5C7.5 3.5 16.5 3.5 20.5 9.5" strokeWidth="2.8" /><path d="M12 5.5v5.5l-1.8 1.5M13.2 14.5l1.8-.8 2 7.3" /></Line>;

export const SkullIcon = () => (
  <svg className="dworf-icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 2.5c-5 0-8.5 3.4-8.5 8 0 2.9 1.4 5 3.5 6.2V20a1.5 1.5 0 0 0 1.5 1.5h7A1.5 1.5 0 0 0 17 20v-3.3c2.1-1.2 3.5-3.3 3.5-6.2 0-4.6-3.5-8-8.5-8z" fill="#e6ebe4" />
    <circle cx="8.6" cy="11.5" r="2.2" fill="#0c151b" /><circle cx="15.4" cy="11.5" r="2.2" fill="#0c151b" />
    <path d="M12 14.5l-1.2 2.3h2.4zM10.2 18.8v2.7M13.8 18.8v2.7" fill="#0c151b" stroke="#0c151b" strokeWidth="1" />
  </svg>
);

export const TunnelCardIcon = () => (
  <svg className="dworf-icon" viewBox="0 0 24 24" aria-hidden="true">
    <rect x="2" y="2" width="20" height="20" rx="4" fill="#0a1216" stroke="#e0a050" strokeWidth="2" />
    <path d="M3 12h18M12 3v18" stroke="#e0a050" strokeWidth="6" />
  </svg>
);

export const AbilityCardIcon = () => (
  <svg className="dworf-icon" viewBox="0 0 24 24" aria-hidden="true">
    <rect x="4" y="1.5" width="16" height="21" rx="3" fill="#24485a" stroke="#9bd3e6" strokeWidth="2" />
    <path d="M12 6.5l1.6 3.9L17.5 12l-3.9 1.6L12 17.5l-1.6-3.9L6.5 12l3.9-1.6z" fill="#9bd3e6" />
  </svg>
);

const NAV_ART = {
  stats: <path d="M5 20v-7M12 20V4M19 20v-11" strokeWidth="2.6" />,
  history: <path d="M4.5 12a7.5 7.5 0 1 0 2.3-5.4M4.5 3.5v4.5H9M12 8v4.5l3 2" />,
  chat: <path d="M4 5h16v11h-9l-4.5 4v-4H4z" />,
  host: <path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z" />,
  admin: <><path d="M4 7h9M18 7h2M4 17h2M11 17h9" /><circle cx="15.5" cy="7" r="2.5" /><circle cx="8.5" cy="17" r="2.5" /></>
};

// On phones the Dworf top bar shows these instead of the words.
export const NavIcon = ({ name }: { name: keyof typeof NAV_ART }) => <Line className="dworf-nav-icon">{NAV_ART[name]}</Line>;
