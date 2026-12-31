import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { KinWorld } from "./types";
import { showTag } from "./tags";
import type { Cue, Mood } from "./world3d/cue";
import type { BoardScene } from "./world3d/scene";

const MAX_RATIO = 2;
// The canvas is larger than the board, in units of the board: pieces fall from above, and clouds drift in from the sides.
const ABOVE = 60, BESIDE = 60;

// Puts the 3D models of a board behind its clickable SVG layer. Without WebGL, or while the models load, `ready` stays false and the SVG draws the flat board itself.
// While `hold` is on, the board stays as it is: something that lies over it has to be read first.
export function useBoard3D(id: "world" | "ark" | "stage", world: KinWorld, { cue = null, hold = false, mood = "day", onReady }: { cue?: Cue | null; hold?: boolean; mood?: Mood; onReady?: () => void } = {}) {
  const host = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const latest = useRef({ world, cue, hold, mood, onReady });
  // The first cue that came while the board was on hold is the one it was held for.
  const held = useRef<Cue | null>(null);
  const refresh = useRef<(() => void) | null>(null);
  const [ready, setReady] = useState(false);
  latest.current = { world, cue, hold, mood, onReady };

  // Before the browser paints, so that a number never shows at the end of a move that still has to be shown.
  useLayoutEffect(() => { refresh.current?.(); }, [world, cue, hold, mood]);

  useEffect(() => {
    let stopped = false;
    let frame = 0;
    let release = () => {};
    void import("./world3d").then(({ describeArk, describeWorld, leaveScene, takeScene }) => {
      if (stopped || !host.current) return;
      const scene = takeScene(id);
      release = () => { scene.canvas.remove(); scene.onTag = null; leaveScene(id, scene, id === "stage" ? 0 : undefined); };
      let shifted = new Set<string>();
      // The numbers on the banners belong to the SVG layer and move along with them.
      const carry = () => {
        const shifts = scene.shifts();
        if (shifts.size === 0 && shifted.size === 0) return;
        for (const [army, [x, y]] of shifts) banner(svg.current, army)?.style.setProperty("translate", `${x}px ${y}px`);
        for (const army of shifted) if (!shifts.has(army)) banner(svg.current, army)?.style.removeProperty("translate");
        shifted = new Set(shifts.keys());
      };
      let drawn = scene.started;
      refresh.current = () => {
        const { world, cue, hold, mood } = latest.current;
        if (hold && drawn) { if (cue?.clash) held.current ??= cue; return; }
        scene.setMood(mood);
        scene.update((id === "ark" ? describeArk : describeWorld)(world), held.current ?? cue);
        held.current = null;
        drawn = true;
        carry();
      };
      scene.onTag = showTag;
      refresh.current();
      scene.canvas.className = "kin-canvas-3d";
      scene.canvas.setAttribute("aria-hidden", "true");
      host.current.prepend(scene.canvas);
      const follow = () => {
        if (scene.lost) { setReady(false); release(); return; }
        if (host.current && svg.current) { fit(scene, host.current, svg.current); carry(); }
        frame = requestAnimationFrame(follow);
      };
      follow();
      setReady(true);
      latest.current.onReady?.();
    }).catch(error => { console.warn("Kin: the 3D board is not available", error); if (!stopped) latest.current.onReady?.(); });
    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      refresh.current = null;
      release();
    };
  }, [id]);

  return { host, svg, ready };
}

const banner = (svg: SVGSVGElement | null, army: string) => svg?.querySelector<SVGGElement>(`[data-army="${CSS.escape(army)}"]`);

// Lays the canvas over the part of the board that is on screen, at screen resolution for every zoom level.
function fit(scene: BoardScene, host: HTMLElement, svg: SVGSVGElement) {
  const area = svg.getBoundingClientRect();
  const plane = host.closest(".kin-plane-viewport")?.getBoundingClientRect();
  const screen = plane ?? { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight };
  const box = svg.viewBox.baseVal;
  const scale = Math.min(area.width / box.width, area.height / box.height);
  // On a page with other things next to the board, nothing drifts over those.
  const beside = plane || host.closest(".k-stage") ? BESIDE * scale : 0;
  const left = Math.max(area.left - beside, screen.left), right = Math.min(area.right + beside, screen.right);
  const top = Math.max(area.top - ABOVE * scale, screen.top), bottom = Math.min(area.bottom, screen.bottom);
  if (right - left < 1 || bottom - top < 1) return;

  // Undo the zoom of the plane around the board: the canvas is placed in the host's own pixels.
  const outer = host.getBoundingClientRect();
  const zoom = outer.width / host.offsetWidth || 1;
  const style = scene.canvas.style;
  style.left = `${(left - outer.left) / zoom}px`;
  style.top = `${(top - outer.top) / zoom}px`;
  style.width = `${(right - left) / zoom}px`;
  style.height = `${(bottom - top) / zoom}px`;

  // The same mapping as the SVG's viewBox: scaled to fit and centered.
  const originX = area.left + (area.width - box.width * scale) / 2 - box.x * scale;
  const originY = area.top + (area.height - box.height * scale) / 2 - box.y * scale;
  const ratio = Math.min(window.devicePixelRatio || 1, MAX_RATIO);
  scene.render({
    left: (left - originX) / scale, right: (right - originX) / scale, top: (top - originY) / scale, bottom: (bottom - originY) / scale,
    width: Math.round((right - left) * ratio), height: Math.round((bottom - top) * ratio)
  });
}
