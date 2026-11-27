import * as THREE from 'three';
import { dots, type DotMaterial } from '../particles/dotMaterial';
import { gauss, rng } from '../particles/shapes';
import { PALETTE } from '../styles/palette';

// The closing screen: a spray-grain frame of dots around the crisp HTML contact block
// (BRIEF 4A's "GET IN TOUCH" reference). Dense along the edge, fading inward, with a faint grain inside.
// The frame is rebuilt for the exact viewport on resize, so its corners always sit where the HTML expects.

export const ENDING_FRAME = {
  landscape: { w: 0.6, h: 0.56, maxAspect: 2.1 }, // share of the visible width / height
  portrait: { w: 0.86, h: 0.5, maxAspect: 2.1 },
  edge: 0.9, // world units of inward spray at the edge
  points: { edge: 9000, grain: 2200 },
  gather: 1.4, // uExpand while the camera is one stop away; the dots settle into the frame as it arrives
};

export type Ending = { group: THREE.Group; materials: DotMaterial[]; layout: (w: number, h: number) => void };

export function buildEnding(pointScale: number): Ending {
  const n = (x: number) => Math.max(200, Math.round(x * pointScale));
  const r = rng(11);
  const edge = dots(new Float32Array(n(ENDING_FRAME.points.edge) * 3), 1.6, PALETTE.dot, 0.95, r);
  const grain = dots(new Float32Array(n(ENDING_FRAME.points.grain) * 3), 1.1, PALETTE.dot, 0.22, r);
  const group = new THREE.Group();
  group.add(edge, grain);

  function fill(p: THREE.Points, w: number, h: number, seed: number, onEdge: boolean) {
    const attr = p.geometry.getAttribute('position') as THREE.BufferAttribute;
    const a = attr.array as Float32Array, count = attr.count, rr = rng(seed);
    for (let i = 0; i < count; i++) {
      let x: number, y: number;
      if (onEdge) {
        // a point on the perimeter, pushed inward by a half-gaussian so the edge is crisp outside and grainy inside
        const t = rr() * 2 * (w + h), inset = Math.abs(gauss(rr)) * ENDING_FRAME.edge, out = gauss(rr) * 0.06;
        if (t < w) { x = -w / 2 + t; y = h / 2 - inset + out; }
        else if (t < w + h) { x = w / 2 - inset + out; y = h / 2 - (t - w); }
        else if (t < 2 * w + h) { x = w / 2 - (t - w - h); y = -h / 2 + inset - out; }
        else { x = -w / 2 + inset - out; y = -h / 2 + (t - 2 * w - h); }
      } else {
        x = (rr() - 0.5) * w;
        y = (rr() - 0.5) * h;
      }
      a[i * 3] = x;
      a[i * 3 + 1] = y;
      a[i * 3 + 2] = gauss(rr) * 0.08;
    }
    attr.needsUpdate = true;
    p.geometry.computeBoundingSphere();
  }

  return {
    group,
    materials: [edge.material, grain.material],
    layout(w, h) {
      fill(edge, w, h, 21, true);
      fill(grain, w, h, 22, false);
    },
  };
}
