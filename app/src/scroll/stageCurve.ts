import { LAST_STOP, PATH, STAGES } from '../config/overview';

// P (scroll position, in stops) -> e (camera position, in stops), shared by the director and the scroller
// so they always agree. Within a span, P rests before travel[0] and after travel[1]; between them the
// transition's progress u (0..1) runs through the stage table in config (STAGES), one point per wheel notch,
// joined by a monotone cubic so the camera never overshoots or runs backwards between notches.
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (u: number) => u * u * (3 - 2 * u);

/** Monotone (Fritsch–Carlson) cubic through ys at evenly spaced x in 0..1. */
function monotone(ys: readonly number[]) {
  const n = ys.length - 1, h = 1 / n;
  const d = ys.slice(1).map((y, j) => (y - ys[j]) / h); // secant slopes
  const m = ys.map((_, j) => (j === 0 ? d[0] : j === n ? d[n - 1] : d[j - 1] * d[j] <= 0 ? 0 : (d[j - 1] + d[j]) / 2));
  for (let j = 0; j < n; j++) {
    if (d[j] === 0) { m[j] = 0; m[j + 1] = 0; continue; }
    const a = m[j] / d[j], b = m[j + 1] / d[j], s = a * a + b * b;
    if (s > 9) { const t = 3 / Math.sqrt(s); m[j] = t * a * d[j]; m[j + 1] = t * b * d[j]; }
  }
  return (u: number) => {
    u = clamp(u);
    const j = Math.min(n - 1, Math.floor(u / h)), t = (u - j * h) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[j] + (t3 - 2 * t2 + t) * h * m[j] + (-2 * t3 + 3 * t2) * ys[j + 1] + (t3 - t2) * h * m[j + 1];
  };
}

const introCurve = monotone(STAGES.intro);
const pageCurve = monotone(STAGES.page);
const curve = (span: number, reduced: boolean) => (reduced ? smooth : span === 0 ? introCurve : pageCurve);
const travel = (reduced: boolean) => (reduced ? PATH.travelReduced : PATH.travel);

/** Camera position e (in stops) for scroll position P. */
export function camE(P: number, reduced: boolean) {
  if (P >= LAST_STOP) return LAST_STOP;
  const [t0, t1] = travel(reduced);
  const i = Math.max(0, Math.floor(P)), u = clamp((P - i - t0) / (t1 - t0));
  return i + curve(i, reduced)(u);
}

/** The transition's progress (0..1) at P within its span: what the wheel notches step through. */
export function progressOf(P: number, reduced: boolean) {
  const [t0, t1] = travel(reduced);
  const i = Math.min(LAST_STOP - 1, Math.floor(P));
  return P >= LAST_STOP ? 1 : clamp((P - i - t0) / (t1 - t0));
}

/** Inverse of camE: the P that puts the camera at e (on flat stretches, the earliest such P). */
export function pOfE(e: number, reduced: boolean) {
  if (e >= LAST_STOP) return LAST_STOP;
  const i = Math.floor(e), frac = e - i;
  if (frac < 1e-6) return i; // at a stop: sit on it exactly
  const c = curve(i, reduced);
  let lo = 0, hi = 1;
  for (let k = 0; k < 40; k++) {
    const mid = (lo + hi) / 2;
    if (c(mid) < frac) lo = mid; else hi = mid;
  }
  const [t0, t1] = travel(reduced);
  return i + t0 + (t1 - t0) * hi;
}
