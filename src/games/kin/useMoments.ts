import { useMemo, useState } from "react";
import { motionRate } from "./motion";
import { cueOf, momentsBetween, type Moment } from "./moments";
import type { KinSnapshot } from "./types";
import type { Cue } from "./world3d/cue";

export interface Moments { id: number; list: Moment[]; cue: Cue | null }
let count = 0;

// Compares every snapshot with the one that was shown before it. The list stays the same until something new happens.
export function useMoments(snapshot: KinSnapshot): Moments {
  const [state, setState] = useState<{ snapshot: KinSnapshot; id: number; list: Moment[] }>({ snapshot, id: 0, list: [] });
  let current = state;
  if (state.snapshot !== snapshot) {
    const list = motionRate() ? momentsBetween(state.snapshot, snapshot) : [];
    current = list.length > 0 ? { snapshot, id: ++count, list } : { ...state, snapshot };
    setState(current);
  }
  const { id, list } = current;
  return useMemo(() => ({ id, list, cue: cueOf(list, id) }), [id, list]);
}
