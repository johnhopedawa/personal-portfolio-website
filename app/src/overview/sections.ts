import * as THREE from 'three';
import { EDUCATION, JOURNEY, PHOTOS, SITES, SPORTS } from '../content/areas';
import type { Images, SiteImage } from '../content/assets';
import { backdropMaterial, dots, haloMaterial, imageMaterial } from '../particles/dotMaterial';
import { CREATIONS_FLOW, JOURNEY_FLOW, JOURNEY_LOOK } from '../config/overview';
import { browser, circle, gauss, gradCap, line, perimeter, rng, spiralAt } from '../particles/shapes';
import type { LabelKind, Target } from '../state/frame';
import { PALETTE } from '../styles/palette';

// Sections 02–05, each built inside the REGION.design box (24 × 16, centred on the origin).
// Readable text is HTML: a section lists `anchors`, 3D points the overlay pins its labels to.

export type Anchor = { key: string; obj: THREE.Object3D; local: THREE.Vector3; kind: LabelKind; text: string; sub?: string; tag?: string; target?: Target };
// `animate` (optional) runs every frame while the section is on screen; `ambient` is false under reduced motion.
// `arrange` (optional) switches to a phone layout and returns the design box it needs instead of REGION.design.
export type Section = { group: THREE.Group; anchors: Anchor[]; drift?: THREE.Object3D[]; arrange?: (portrait: boolean) => { w: number; h: number } | null; animate?: (time: number, dt: number, ambient: boolean) => void };

// The image may still be loading (content/assets startImages): the texture fills in when it arrives.
// scene/Stage.tsx uploads it to the GPU at that moment, so it never stalls a transition later.
const texture = ({ img }: SiteImage) => {
  const t = new THREE.Texture(img);
  t.colorSpace = THREE.SRGBColorSpace;
  if (img.complete && img.naturalWidth) t.needsUpdate = true;
  else img.addEventListener('load', () => (t.needsUpdate = true), { once: true });
  return t;
};

// ---- 02 Creations: all five cards at once, three on top and two below, slightly staggered in depth.
// Phones: two columns, three rows.
export const CARD = { w: 7, h: 4.4 };
export type CreationsSection = Section & { cards: THREE.Group[] };
export function buildCreations(images: Images, pointScale: number): CreationsSection {
  const r = rng(23);
  const n = (x: number) => Math.max(60, Math.round(x * pointScale));
  const group = new THREE.Group();
  const wide: [number, number, number][] = [[-8.2, 3.7, -1.2], [0, 3.7, -0.4], [8.2, 3.7, -1.2], [-4.1, -3.9, 0.4], [4.1, -3.9, 0.4]];
  const tall: [number, number, number][] = [[-3.9, 6.6, 0], [3.9, 6.6, 0], [-3.9, 0, 0], [3.9, 0, 0], [0, -6.6, 0]];
  const anchors: Anchor[] = [];
  const frames: ((shift: number) => void)[] = [];
  const cards = SITES.map((site, i) => {
    const card = new THREE.Group();
    const { w, h } = CARD;
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.3, h + 0.3), backdropMaterial(PALETTE.bg, 0.95, 'rect'));
    panel.renderOrder = -1;
    card.add(panel);
    if (site.img) {
      const img = images[site.img];
      card.add(new THREE.Mesh(new THREE.PlaneGeometry(w, Math.min(h, (w * img.h) / img.w)), imageMaterial(texture(img), false)));
    } else card.add(dots(browser(n(2200), w - 0.6, h - 0.6, r), 1.3, PALETTE.dot, 1, r));
    // the frame: each star keeps its place `u` around the card and its jitter; the loop turns under them
    const fw = w + 0.3, fh = h + 0.3, fn = n(1100), around = 2 * (fw + fh);
    const u = new Float32Array(fn), jit = new Float32Array(fn * 3);
    for (let k = 0; k < fn; k++) { u[k] = r(); jit.set([gauss(r) * 0.05, gauss(r) * 0.05, gauss(r) * 0.05], k * 3); }
    const pos = new Float32Array(fn * 3);
    const frameObj = dots(pos, 1.2, PALETTE.dot, 0.85, r);
    const place = (shift: number) => {
      for (let k = 0; k < fn; k++) {
        const [x, y] = perimeter(((u[k] + shift) % 1) * around, fw, fh);
        pos[k * 3] = x + jit[k * 3]; pos[k * 3 + 1] = y + jit[k * 3 + 1]; pos[k * 3 + 2] = jit[k * 3 + 2];
      }
      frameObj.geometry.attributes.position.needsUpdate = true;
    };
    place(i * 0.17);
    frames.push(place);
    card.add(frameObj);
    group.add(card);
    anchors.push({ key: `site-${i}`, obj: card, local: new THREE.Vector3(0, -h / 2 - 0.35, 0), kind: 'site', text: site.title, sub: site.tag, target: { kind: 'site', index: i } });
    return card;
  });
  const arrange = (portrait: boolean) => {
    cards.forEach((card, i) => {
      const [x, y, z] = (portrait ? tall : wide)[i];
      card.position.set(x, y, z);
      card.rotation.y = portrait ? 0 : -x * 0.018;
    });
    return portrait ? { w: 15.6, h: 19.8 } : null;
  };
  arrange(false);
  // the frames' flow advances only while ambient motion is on; each card starts at its own offset
  let flow = 0;
  const animate = (_time: number, dt: number, ambient: boolean) => {
    if (!ambient) return;
    flow = (flow + dt / CREATIONS_FLOW.loop) % 1;
    frames.forEach((place, i) => place(flow + i * 0.17));
  };
  return { group, anchors, cards, arrange, animate };
}

// ---- 03 Journey: the whole spiral, every milestone on it, labels in an even column beside it.
// The spiral runs from the first milestone's ring to the last one's. Its stars flow up along it, into the
// top ring and straight back out of the bottom one: the two end rings are the gates of a wormhole.
const Y0 = 2021, Y1 = 2030.3;
const tOf = (year: number) => Math.min(1, Math.max(0, (year - Y0) / (Y1 - Y0)));

/** Dots along a polyline, evenly by length. `dash` keeps only the first `on` of every `period` units. */
function polyline(pts: THREE.Vector3[], perUnit: number, jitter: number, r: () => number, dash?: { period: number; on: number }) {
  const out: number[] = [];
  let run = 0;
  for (let k = 0; k < pts.length - 1; k++) {
    const a = pts[k], b = pts[k + 1], len = a.distanceTo(b), m = Math.max(1, Math.round(len * perUnit));
    for (let j = 0; j < m; j++) {
      const s = run + (j / m) * len;
      if (dash && s % dash.period > dash.on) continue;
      const q = a.clone().lerp(b, j / m);
      out.push(q.x + gauss(r) * jitter, q.y + gauss(r) * jitter, q.z + gauss(r) * jitter);
    }
    run += len;
  }
  return new Float32Array(out);
}

/** A ring of dots in the xy plane; `dashes` > 0 leaves that many gaps around it. */
function ringDots(n: number, radius: number, jitter: number, r: () => number, dashes = 0) {
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    if (dashes && Math.floor((t / (Math.PI * 2)) * dashes * 2) % 2) continue;
    out.push(Math.cos(t) * radius + gauss(r) * jitter, Math.sin(t) * radius + gauss(r) * jitter, gauss(r) * jitter);
  }
  return new Float32Array(out);
}

export function buildJourney(pointScale: number): Section {
  const r = rng(31);
  const n = (x: number) => Math.max(60, Math.round(x * pointScale));
  const group = new THREE.Group();
  const H = 15, R = 2.2, TURNS = 3.5, sx = -8.6, colX = -4.4;
  const F = JOURNEY_FLOW, L = JOURNEY_LOOK;
  const p = [0, 0, 0];
  const at = (t: number) => (spiralAt(t, H, R, TURNS, p), new THREE.Vector3(sx + p[0], p[1], p[2]));
  const envelope = (t: number) => R * (0.35 + 0.65 * Math.sin(Math.PI * t)); // the spiral's radius at t
  const last = JOURNEY.length - 1;
  const t0 = tOf(JOURNEY[0].year), t1 = tOf(JOURNEY[last].year), span = t1 - t0;
  const ringT = JOURNEY.map((m) => tOf(m.year));

  // ---- the stream: each star keeps its place `u` along the path and its own jitter; the path shifts under them
  const ns = n(3200 * span);
  const u = new Float32Array(ns), jit = new Float32Array(ns * 3);
  for (let i = 0; i < ns; i++) {
    u[i] = r();
    jit.set([gauss(r) * 0.08, gauss(r) * 0.05, gauss(r) * 0.08], i * 3);
  }
  const spiralPos = new Float32Array(ns * 3), spiralFade = new Float32Array(ns);
  const spiralObj = dots(spiralPos, 1.5, PALETTE.icon, 0.9, r);
  spiralObj.geometry.setAttribute('aFade', new THREE.BufferAttribute(spiralFade, 1));
  spiralObj.material.defines = { ...(spiralObj.material.defines ?? {}), USE_FADE: '' };
  spiralObj.position.x = sx;
  const placeSpiral = (shift: number) => {
    for (let i = 0; i < ns; i++) {
      const s = (u[i] + shift) % 1, t = t0 + s * span;
      spiralAt(t, H, R, TURNS, p);
      spiralPos[i * 3] = p[0] + jit[i * 3];
      spiralPos[i * 3 + 1] = p[1] + jit[i * 3 + 1];
      spiralPos[i * 3 + 2] = p[2] + jit[i * 3 + 2];
      // into the top gate, out of the bottom one; a little brighter while passing through each middle ring
      let glow = 0;
      for (let k = 1; k < last; k++) { const d = (t - ringT[k]) / L.passGlow.width; glow += Math.exp(-d * d); }
      spiralFade[i] = Math.min(1, s / F.mouth, (1 - s) / F.mouth) * (1 + L.passGlow.boost * Math.min(1, glow));
    }
    const g = spiralObj.geometry.attributes;
    g.position.needsUpdate = g.aFade.needsUpdate = true;
  };
  placeSpiral(0);

  // ---- centre line, between the same two rings; each star sways left and right on its own
  const yA = at(t0).y, yB = at(t1).y;
  const na = n(150);
  const axisBase = line([sx, yA, 0], [sx, yB, 0], na, 0.02, r), axisPos = axisBase.slice();
  const axisPhase = new Float32Array(na), axisRate = new Float32Array(na);
  for (let i = 0; i < na; i++) { axisPhase[i] = r() * Math.PI * 2; axisRate[i] = 0.6 + r() * 0.8; }
  const axisObj = dots(axisPos, 1.3, PALETTE.dot, 0.55, r);
  group.add(spiralObj, axisObj);

  // ---- rings. Each one's face (its axis) points along the path; it spins only about that axis.
  // The end rings are gates: their axis is tipped so they read as a thin ellipse (gateAspect : 1) set
  // across the path. The top gate is still upcoming: dashed, at half brightness.
  const zAxis = new THREE.Vector3(0, 0, 1), wheel = new THREE.Quaternion();
  const rings = JOURNEY.map((m, i) => {
    const t = ringT[i], node = at(t);
    const axis = at(Math.min(1, t + 1e-3)).sub(at(Math.max(0, t - 1e-3))).normalize();
    const gate = i === 0 || i === last, upcoming = m.era === 'upcoming';
    if (gate) {
      // seen from the front, a ring whose axis has z-component k shows as a k : 1 ellipse
      const k = 1 / L.gateAspect, flat = Math.hypot(axis.x, axis.y) || 1;
      axis.set((axis.x / flat) * Math.sqrt(1 - k * k), (axis.y / flat) * Math.sqrt(1 - k * k), k);
    }
    const ring = gate
      ? dots(ringDots(n(72), L.gateRadius, 0.025, r, upcoming ? 10 : 0), 2.9, PALETTE.icon, upcoming ? 0.5 : 1, r)
      : dots(circle(n(40), 0.32, 0.03, r), 2.6, PALETTE.icon, 1, r);
    ring.position.copy(node);
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(L.halo.size, L.halo.size), haloMaterial(PALETTE.icon, L.halo.alpha * (upcoming ? 0.5 : 1)));
    halo.position.copy(node).add(new THREE.Vector3(0, 0, -0.05));
    halo.renderOrder = -1;
    group.add(halo, ring);
    return { ring, face: new THREE.Quaternion().setFromUnitVectors(zAxis, axis), phase: r() * Math.PI * 2, node };
  });
  const turnRings = (spin: number) => rings.forEach((g) => g.ring.quaternion.copy(g.face).multiply(wheel.setFromAxisAngle(zAxis, g.phase + spin)));
  turnRings(0);

  // ---- labels in an even column, each tied to its ring by an elbow leader: horizontal at the ring's
  // height, an angled jog (every jog in the same column), then horizontal into the label. Leaders start
  // just outside the stream, so none crosses it; years and rows both climb, so no two leaders cross.
  const anchors: Anchor[] = [];
  const count = JOURNEY.length, pitch = (H + 1) / count;
  const [jogA, jogB] = L.leader.jog;
  JOURNEY.forEach((m, i) => {
    const node = rings[i].node;
    const row = new THREE.Vector3(colX, -H / 2 + pitch * (i + 0.5), 0);
    const ringR = i === 0 || i === last ? L.gateRadius : 0.32;
    const x0 = Math.max(node.x + ringR + 0.08, sx + envelope(ringT[i]) + L.leader.clear);
    const pts = [new THREE.Vector3(x0, node.y, 0), new THREE.Vector3(jogA, node.y, 0), new THREE.Vector3(jogB, row.y, 0), new THREE.Vector3(L.leader.end, row.y, 0)];
    const upcoming = m.era === 'upcoming';
    group.add(dots(polyline(pts, L.leader.perUnit * pointScale, 0.006, r, upcoming ? { period: 0.28, on: 0.15 } : undefined), L.leader.size, PALETTE.dot, L.leader.alpha, r));
    anchors.push({ key: `year-${i}`, obj: group, local: row, kind: 'year', text: m.title, sub: `${m.when} · ${m.org}`, tag: upcoming ? 'upcoming' : undefined, target: { kind: 'year', index: i } });
  });
  // the two chapters of the story, named left of the spiral beside their milestones
  const firstTech = JOURNEY.findIndex((m) => m.era !== 'property');
  const mid = (a: number, b: number) => -H / 2 + pitch * ((a + b) / 2 + 0.5);
  anchors.push({ key: 'band-property', obj: group, local: new THREE.Vector3(sx - R - 1, mid(0, firstTech - 1), 0), kind: 'band', text: 'Property management', sub: '2021–2025' });
  anchors.push({ key: 'band-tech', obj: group, local: new THREE.Vector3(sx - R - 1, mid(firstTech, count - 1), 0), kind: 'band', text: 'Tech', sub: 'from 2025' });
  // phones: the spiral moves to the left edge and grows, so the label column gets the rest of the width
  const arrange = (portrait: boolean) => {
    group.position.x = portrait ? 4.6 : 0;
    return portrait ? { w: 12, h: H + 1.5 } : null;
  };
  // the stars' places along the path and the rings' turn advance only while ambient motion is on
  let flow = 0, spin = 0;
  const animate = (time: number, dt: number, ambient: boolean) => {
    if (!ambient) return;
    flow = (flow + dt / F.loop) % 1;
    spin += dt * F.ringSpin;
    placeSpiral(flow);
    turnRings(spin);
    for (let i = 0; i < na; i++) axisPos[i * 3] = axisBase[i * 3] + Math.sin(time * F.axisSpeed * axisRate[i] + axisPhase[i]) * F.axisSway;
    axisObj.geometry.attributes.position.needsUpdate = true;
  };
  return { group, anchors, arrange, animate };
}

// ---- 04 Education: the cap above three crisp blocks, newest first (BCIT centred on top, the older two below)
export function buildEducation(pointScale: number): Section {
  const r = rng(41);
  const group = new THREE.Group();
  const cap = dots(gradCap(Math.max(60, Math.round(5200 * pointScale)), r), 1.5, PALETTE.icon, 1, r);
  cap.scale.setScalar(0.8);
  cap.position.set(0, 7.2, 0);
  cap.rotation.set(0.42, 0.5, 0);
  group.add(cap);
  const slots: [number, number][] = [[0, 3.4], [-6.2, -3], [6.2, -3]];
  const anchors: Anchor[] = EDUCATION.map((e, i) => ({ key: `edu-${i}`, obj: group, local: new THREE.Vector3(slots[i][0], slots[i][1], 0), kind: 'edu', text: e.title, sub: e.body, tag: e.status, target: { kind: 'edu', index: i } }));
  // phones: the blocks pull in toward the middle so both columns fit the width
  const arrange = (portrait: boolean) => {
    anchors.forEach((a, i) => (a.local.x = Math.sign(slots[i][0]) * (portrait ? 4.6 : 6.2)));
    return portrait ? { w: 17, h: 18 } : null;
  };
  return { group, anchors, drift: [cap], arrange };
}

// ---- 05 The Rest of Me: Sports, the portrait and 3D printing together, loosely placed in depth
// (phones: portrait and printer above, the Sports constellation across the bottom).
// Each item's resting pose is in userData.home; the Director adds a slow drift on top.
const REST_H = 9; // every item fits a 7.6 × 9 slot; its label sits just under the slot

/** Sports: a constellation that branches like a tree, trunk at the bottom, one star per sport. */
// Joints first, then one leaf per SPORTS entry in order. `side` puts the name beside the star, away
// from the trunk; without it the name sits above.
const SPORT_STARS: { at: [number, number, number]; from: number; side?: 'L' | 'R' }[] = [
  { at: [0, -4.3, 0], from: -1 }, // 0 root
  { at: [0, -2, 0.1], from: 0 }, // 1 lower fork
  { at: [0, 0.8, -0.1], from: 1 }, // 2 upper fork
  { at: [-2.6, -0.5, -0.5], from: 1, side: 'L' }, // Tennis
  { at: [-1.8, 2.5, 0.3], from: 2, side: 'L' }, // Badminton
  { at: [0, 4, -0.2], from: 2 }, // Bouldering
  { at: [1.8, 2.5, -0.3], from: 2, side: 'R' }, // Ultimate Frisbee
  { at: [2.6, -0.5, 0.5], from: 1, side: 'R' }, // Volleyball
];
const LEAF0 = SPORT_STARS.length - SPORTS.length;
function sportsConstellation(pointScale: number, r: ReturnType<typeof rng>) {
  const g = new THREE.Group();
  const n = (x: number) => Math.max(8, Math.round(x * pointScale));
  SPORT_STARS.forEach((s, i) => {
    const leaf = i >= LEAF0, root = i === 0;
    // the star: a bright core plus a soft halo of fine dots
    const core = new Float32Array(9);
    for (let k = 0; k < 3; k++) core.set([s.at[0] + gauss(r) * 0.02, s.at[1] + gauss(r) * 0.02, s.at[2]], k * 3);
    g.add(dots(core, leaf || root ? 9 : 6, PALETTE.icon, 1, r));
    const halo = new Float32Array(n(leaf ? 70 : 40) * 3);
    for (let k = 0; k < halo.length / 3; k++) halo.set([s.at[0] + gauss(r) * 0.22, s.at[1] + gauss(r) * 0.22, s.at[2] + gauss(r) * 0.1], k * 3);
    g.add(dots(halo, 1.3, PALETTE.dot, 0.55, r));
    // the branch back to its parent, a faint dotted line
    if (s.from >= 0) {
      const p = SPORT_STARS[s.from].at, len = Math.hypot(s.at[0] - p[0], s.at[1] - p[1]);
      g.add(dots(line(p, s.at, n(len * 26), 0.012, r), 1.2, PALETTE.dot, 0.5, r));
    }
  });
  return g;
}

/** 3D printing: a printer frame mid-print. A vase grows in layer lines on the bed, the nozzle on the last layer. */
function printer(pointScale: number, r: ReturnType<typeof rng>) {
  const g = new THREE.Group();
  const n = (x: number) => Math.max(8, Math.round(x * pointScale));
  const bed = -3.2, top = 0.9, layers = 22, X = 3.2, gantry = 2.6;
  const add = (pts: Float32Array, size: number, alpha: number, color = PALETTE.dot) => g.add(dots(pts, size, color, alpha, r));
  // bed: square outline and a sparse grid, seen from slightly above
  const bedPts: number[] = [];
  for (let i = 0; i < n(420); i++) {
    const q = r(), t = r() * 6 - 3;
    if (q < 0.6) { const side = Math.floor(r() * 4); const [x, z] = [[t, -3], [t, 3], [-3, t], [3, t]][side]; bedPts.push(x, bed, z); }
    else { const a = Math.round(r() * 6 - 3); bedPts.push(...(r() < 0.5 ? [a, bed, t] : [t, bed, a])); }
  }
  add(new Float32Array(bedPts), 1.1, 0.35);
  // frame: two uprights and the gantry the nozzle rides on
  add(line([-X, bed, 0], [-X, gantry, 0], n(150), 0.01, r), 1.1, 0.32);
  add(line([X, bed, 0], [X, gantry, 0], n(150), 0.01, r), 1.1, 0.32);
  add(line([-X, gantry, 0], [X, gantry, 0], n(170), 0.01, r), 1.1, 0.32);
  // the print: stacked rings with a gentle vase profile; the top layer is only partly laid down
  const radius = (y: number) => { const t = (y - bed) / (top - bed); return 1.25 + 0.55 * Math.sin(t * Math.PI * 0.9 + 0.3); };
  const vase: number[] = [];
  const end = Math.PI * 2 * 0.68; // how far round the last layer has got
  for (let k = 0; k <= layers; k++) {
    const y = bed + ((top - bed) * k) / layers, rr = radius(y), last = k === layers;
    const count = n(rr * 34 * (last ? 0.68 : 1));
    for (let i = 0; i < count; i++) {
      const a = last ? (i / count) * end : (i / count) * Math.PI * 2;
      vase.push(Math.cos(a) * rr, y + gauss(r) * 0.01, Math.sin(a) * rr);
    }
  }
  add(new Float32Array(vase), 1.6, 0.95, PALETTE.icon);
  // nozzle: a small cone pointing down at the end of the last layer, on a carriage hanging from the gantry
  const rr = radius(top), nx = Math.cos(end) * rr, nz = Math.sin(end) * rr, tip = top + 0.25;
  const noz: number[] = [];
  for (let i = 0; i < n(160); i++) {
    const s = r(), a = r() * Math.PI * 2, w = 0.08 + s * 0.45;
    noz.push(nx + Math.cos(a) * w, tip + s * 0.9, nz + Math.sin(a) * w);
  }
  add(new Float32Array(noz), 1.3, 0.9, PALETTE.icon);
  add(line([nx, tip + 0.9, nz], [nx, gantry, 0], n(40), 0.01, r), 1.2, 0.5);
  const hot = new Float32Array([nx, top + 0.05, nz, nx, top + 0.05, nz]);
  add(hot, 7, 1, PALETTE.icon); // the freshly laid point under the tip
  g.rotation.x = 0.32; // look down onto the bed a little
  g.position.y = 0.2;
  g.scale.setScalar(1.1);
  const wrap = new THREE.Group();
  wrap.add(g);
  return wrap;
}

export function buildRest(images: Images, pointScale: number): Section {
  const r = rng(53);
  const group = new THREE.Group();
  const wide: [number, number, number, number][] = [[-9.7, 0.5, -1, 0.1], [0, -0.3, 0.6, 0], [8.4, 0.5, -1, -0.1]]; // Sports sits further left: its right-hand names need room before the portrait
  const tall: [number, number, number, number][] = [[0, -7.2, 0.4, 0], [-4.2, 6, 0, 0.06], [4.2, 6, 0, -0.06]];
  const anchors: Anchor[] = [];
  const drift: THREE.Object3D[] = [];
  PHOTOS.forEach((p, i) => {
    const target: Target = { kind: 'photo', index: i };
    let obj: THREE.Object3D, hh = REST_H;
    if (p.img) {
      const img = images[p.img];
      const w = Math.min(7.6, (REST_H * img.w) / img.h);
      hh = Math.min(REST_H, (w * img.h) / img.w);
      obj = new THREE.Mesh(new THREE.PlaneGeometry(w, hh), imageMaterial(texture(img), false));
    } else if (p.draw === 'sports') {
      obj = sportsConstellation(pointScale, r);
      // each sport is named beside or above its star, away from the branches, and opens the Sports card
      SPORTS.forEach((name, j) => {
        const s = SPORT_STARS[LEAF0 + j], [x, y, z] = s.at;
        anchors.push({ key: `sport-${j}`, obj, local: new THREE.Vector3(x, y, z), kind: s.side === 'L' ? 'sportL' : s.side === 'R' ? 'sportR' : 'sport', text: name, target });
      });
    } else obj = printer(pointScale, r);
    group.add(obj);
    drift.push(obj);
    anchors.push({ key: `photo-${i}`, obj, local: new THREE.Vector3(0, -hh / 2 - 0.4, 0), kind: 'photo', text: p.title, tag: p.placeholder ? 'placeholder' : undefined, target });
  });
  const arrange = (portrait: boolean) => {
    drift.forEach((m, i) => {
      const [x, y, z, ry] = (portrait ? tall : wide)[i];
      m.userData.home = { x, y, z, ry };
      m.position.set(x, y, z);
      m.rotation.y = ry;
    });
    return portrait ? { w: 17, h: 26.5 } : null;
  };
  arrange(false);
  return { group, anchors, drift, arrange };
}
