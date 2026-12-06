import type { WaarLandSnapshot } from "./types";

export type GlobeView = WaarLandSnapshot["globeView"];

export function wrapLongitude(longitude: number): number {
  return ((longitude + 180) % 360 + 360) % 360 - 180;
}

export function interpolateGlobeView(from: GlobeView, to: GlobeView, progress: number): GlobeView {
  if (progress >= 1) return to;
  return {
    longitude: wrapLongitude(from.longitude + wrapLongitude(to.longitude - from.longitude) * progress),
    latitude: from.latitude + (to.latitude - from.latitude) * progress,
    zoom: from.zoom + (to.zoom - from.zoom) * progress
  };
}
