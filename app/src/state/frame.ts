// Per-frame view of the world, written by the OverviewDirector and read by the HTML overlay.
// Continuous values live here (mutated every frame, never in React state).
export type LabelKind = 'tech' | 'techArea' |'site' | 'year' | 'band' | 'edu' | 'photo' | 'sport' | 'sportL' | 'sportR' | 'sphere';
export type ScreenLabel = { key: string; text: string; sub?: string; tag?: string; kind: LabelKind; x: number; y: number; o: number; hot: boolean; target?: Target };
export type Target = { kind: 'tech' | 'site' | 'year' | 'edu' | 'photo' | 'sphere'; index: number };
export type FrameView = {
  P: number; // scroll position in stops (0 intro … 6 contact ending)
  e: number; // camera position in stops after the rest/travel easing
  sectionAlpha: number[]; // per stop, the 3D content
  textAlpha: number[]; // per stop, its HTML text
  textShift: number[]; // per stop, signed distance from rest (drives the text drift)
  introLine: number; // 0..1, the line under the intro name
  introProg: number; // 0..1, progress of the intro's transition (the notches); the subtitle breaks up with it
  introLineTop: number; // px from the top of the screen to the subtitle's line box (set on resize: under the name)
  labels: ScreenLabel[];
  hover: Target | null; // what a click would open
  centerHot: boolean; // unused since the galaxy ending was replaced (2026-11-24); always false
  center: { x: number; y: number; o: number; rPx: number };
  region: { x: number; y: number; w: number; h: number }; // the visual region, as screen fractions
  portrait: boolean;
};

export const frame: FrameView = {
  P: 0,
  e: 0,
  sectionAlpha: [1, 0, 0, 0, 0, 0, 0],
  textAlpha: [1, 0, 0, 0, 0, 0, 0],
  textShift: [0, 0, 0, 0, 0, 0, 0],
  introLine: 0,
  introProg: 0,
  introLineTop: -1,
  labels: [],
  hover: null,
  centerHot: false,
  center: { x: 0.5, y: 0.5, o: 0, rPx: 120 },
  region: { x: 0.68, y: 0.5, w: 0.56, h: 0.8 },
  portrait: false,
};

// Frame listeners: overlay components update their DOM directly here (no React re-render per frame).
const listeners = new Set<() => void>();
export const onFrame = (fn: () => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};
export const emitFrame = () => listeners.forEach((fn) => fn());

// Discrete state that does change React output.
export type Discrete = { stop: number; contactOpen: boolean; detail: Target | null; portrait: boolean };
let discrete: Discrete = { stop: 0, contactOpen: false, detail: null, portrait: false };
const discreteListeners = new Set<() => void>();
export const getDiscrete = () => discrete;
export const subscribeDiscrete = (fn: () => void) => {
  discreteListeners.add(fn);
  return () => void discreteListeners.delete(fn);
};
export function setDiscrete(next: Partial<Discrete>) {
  const merged = { ...discrete, ...next };
  if (merged.stop === discrete.stop && merged.contactOpen === discrete.contactOpen && merged.detail === discrete.detail && merged.portrait === discrete.portrait) return;
  discrete = merged;
  discreteListeners.forEach((fn) => fn());
}
