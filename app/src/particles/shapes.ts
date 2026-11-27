// Procedural point sets. Each returns Float32Array(n * 3) in local units.

export type Rand = () => number;

export function rng(seed: number): Rand {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function gauss(r: Rand) {
  let u = 0;
  while (u === 0) u = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(Math.PI * 2 * r());
}

const TAU = Math.PI * 2;

export function sphereShell(n: number, radius: number) {
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n, rr = Math.sqrt(1 - y * y), t = i * 2.39996;
    a.set([Math.cos(t) * rr * radius, y * radius, Math.sin(t) * rr * radius], i * 3);
  }
  return a;
}

export function circle(n: number, radius: number, jitter: number, r: Rand) {
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const t = (i / n) * TAU;
    a.set([Math.cos(t) * radius + gauss(r) * jitter, Math.sin(t) * radius + gauss(r) * jitter, gauss(r) * jitter], i * 3);
  }
  return a;
}

export function line(from: number[], to: number[], n: number, jitter: number, r: Rand) {
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const t = i / Math.max(1, n - 1);
    for (let k = 0; k < 3; k++) a[i * 3 + k] = from[k] + (to[k] - from[k]) * t + gauss(r) * jitter;
  }
  return a;
}

export function box(n: number, size: [number, number, number], offset: [number, number, number], r: Rand) {
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) a[i * 3 + k] = (r() - 0.5) * size[k] + offset[k];
  return a;
}

/** Noisy ring around the name. */
export function nameRing(n: number, radius: number, r: Rand) {
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const t = r() * TAU, wob = Math.sin(t * 5 + 1) * 0.5 + Math.sin(t * 3) * 0.4;
    const rr = radius + wob + gauss(r) * (r() < 0.8 ? 0.35 : 1.6);
    a.set([Math.cos(t) * rr * 1.08, Math.sin(t) * rr * 0.92, gauss(r) * 1.2], i * 3);
  }
  return a;
}

/** Vertical spiral timeline (Journey sphere). */
export function spiral(n: number, height: number, radius: number, turns: number, r: Rand) {
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const t = r(), y = (t - 0.5) * height, ang = t * turns * TAU, rr = radius * (0.35 + 0.65 * Math.sin(Math.PI * t));
    a.set([Math.cos(ang) * rr + gauss(r) * 0.08, y + gauss(r) * 0.05, Math.sin(ang) * rr + gauss(r) * 0.08], i * 3);
  }
  return a;
}

/**
 * Creations node: three browser windows fanned out in depth (back, middle, front).
 * The front one has a title bar with three buttons, a hero block and text lines; the others are outlines.
 */
export function windowStack(n: number, r: Rand) {
  const a = new Float32Array(n * 3);
  const w = 8.6, h = 5.8;
  // centred on the middle card, so the icon turns around its own centre and never drifts off-centre
  const cards: [number, number, number][] = [[-0.85, 0.75, -1.3], [0, 0, 0], [0.85, -0.75, 1.3]];
  for (let i = 0; i < n; i++) {
    const q = r();
    const front = q < 0.6;
    const [cx, cy, cz] = front ? cards[2] : cards[q < 0.8 ? 0 : 1];
    let x: number, y: number;
    const p = r();
    if (!front || p < 0.42) [x, y] = perimeter(r() * 2 * (w + h), w, h);
    else if (p < 0.54) { x = -w / 2 + r() * w; y = h / 2 - 1; } // title bar
    else if (p < 0.6) { const b = Math.floor(r() * 3); const t = r() * TAU; x = -w / 2 + 0.6 + b * 0.55 + Math.cos(t) * 0.17; y = h / 2 - 0.5 + Math.sin(t) * 0.17; } // buttons
    else if (p < 0.8) { [x, y] = perimeter(r() * 2 * (3.4 + 2.6), 3.4, 2.6); x += -w / 2 + 2.3; y += -0.5; } // hero block
    else { const row = Math.floor(r() * 4); x = 0.6 + r() * (row % 2 ? 2.2 : 3.2); y = 0.6 - row * 0.85; } // text lines
    a.set([x + cx + gauss(r) * 0.04, y + cy + gauss(r) * 0.04, cz + gauss(r) * 0.04], i * 3);
  }
  return a;
}

/** Education node: a graduation cap (diamond board, skull cap, tassel). Seen from slightly above. */
export function gradCap(n: number, r: Rand) {
  const a = new Float32Array(n * 3);
  const D = 6.4, top = 1.4; // board half-diagonal, board height
  const corner = (k: number): [number, number] => [[D, 0], [0, D], [-D, 0], [0, -D]][k % 4] as [number, number];
  for (let i = 0; i < n; i++) {
    const q = r();
    let x: number, y: number, z: number;
    if (q < 0.42) { // board edges, two layers for thickness
      const k = Math.floor(r() * 4), t = r(), [x0, z0] = corner(k), [x1, z1] = corner(k + 1);
      x = x0 + (x1 - x0) * t; z = z0 + (z1 - z0) * t; y = top - (r() < 0.5 ? 0 : 0.35);
    } else if (q < 0.55) { // sparse board surface
      const u = r() * 2 - 1, v = r() * 2 - 1;
      x = (u + v) * D * 0.5; z = (v - u) * D * 0.5; y = top;
    } else if (q < 0.85) { // skull cap: a band that narrows slightly toward the bottom rim
      const t = r() * TAU, s = r(), rr = 3.3 - s * 0.4;
      x = Math.cos(t) * rr; z = Math.sin(t) * rr; y = top - 0.35 - s * 3.1;
      if (r() < 0.35) y = top - 3.45; // denser bottom rim
    } else if (q < 0.92) { // cord: centre button → corner → hanging down
      const t = r();
      if (t < 0.55) { const u = t / 0.55; x = D * 0.92 * u; z = 0; y = top + 0.15; }
      else { x = D * 0.92; z = 0; y = top + 0.15 - ((t - 0.55) / 0.45) * 3.4; }
    } else { // tassel tuft
      x = D * 0.92 + gauss(r) * 0.28; z = gauss(r) * 0.28; y = top - 3.3 - r() * 1.4;
    }
    a.set([x + gauss(r) * 0.04, y + gauss(r) * 0.04, z + gauss(r) * 0.04], i * 3);
  }
  return a;
}

/** Cylinder of dots the camera flies through. */
export function tunnel(n: number, r: Rand) {
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const t = r() * TAU, rr = 3 + r() * 9;
    a.set([Math.cos(t) * rr, Math.sin(t) * rr, -r() * 140 + 20], i * 3);
  }
  return a;
}

function perimeter(t: number, w: number, h: number): [number, number] {
  if (t < w) return [t - w / 2, h / 2];
  if (t < w + h) return [w / 2, h / 2 - (t - w)];
  if (t < 2 * w + h) return [w / 2 - (t - w - h), -h / 2];
  return [-w / 2, -h / 2 + (t - 2 * w - h)];
}

/** Rectangle outline (frame around a screenshot). */
export function frame(n: number, w: number, h: number, r: Rand) {
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const [x, y] = perimeter(r() * 2 * (w + h), w, h);
    a.set([x + gauss(r) * 0.05, y + gauss(r) * 0.05, gauss(r) * 0.05], i * 3);
  }
  return a;
}

/** Simplified browser window: outline, address bar, text lines. */
export function browser(n: number, w: number, h: number, r: Rand) {
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const q = r();
    let x: number, y: number;
    if (q < 0.55) [x, y] = perimeter(r() * 2 * (w + h), w, h);
    else if (q < 0.68) { x = -w / 2 + r() * w; y = h / 2 - 0.9; }
    else {
      const row = Math.floor(r() * 5);
      x = -w / 2 + 0.8 + r() * (w - 1.6) * (row === 0 ? 0.5 : 0.35 + ((row * 3) % 5) / 8);
      y = h / 2 - 1.9 - row * ((h - 2.6) / 5);
    }
    a.set([x + gauss(r) * 0.04, y + gauss(r) * 0.04, gauss(r) * 0.05], i * 3);
  }
  return a;
}
