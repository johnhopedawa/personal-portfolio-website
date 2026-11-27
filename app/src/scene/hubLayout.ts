import { HUB, HUB_LAYOUT, type Vec3 } from '../config/layout';

export type HubLayout = {
  center: Vec3; // centre of the name ring
  spheres: Vec3[];
  nodeScale: number; // sphere radius = HUB.sphereRadius * nodeScale
  ringScale: number;
  worldPerPx: number;
  portrait: boolean; // stacked phone layout: no connection lines (they would cross the rows)
};

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

/**
 * Place the five nodes for a viewport of `width × height` CSS pixels.
 * Nodes sit on an ellipse (fixed angles), fitted inside the area below the top bar, then:
 * - node centres are kept between minNodeDistance and maxNodeDistance radii apart,
 * - the name ring keeps clear of every node,
 * - the whole cluster (nodes + labels) is centred on the free area.
 */
export function computeHubLayout(width: number, height: number): HubLayout {
  const L = HUB_LAYOUT;
  const halfH = HUB.cameraZ * Math.tan((HUB.fov * Math.PI) / 360);
  const halfW = halfH * (width / height);
  const wpp = (2 * halfH) / height; // world units per CSS pixel at the galaxy plane
  const nav = L.topNavPx * wpp, hint = L.bottomHintPx * wpp, margin = L.edgeMarginPx * wpp;
  const label = (L.labelPx + L.labelGapPx) * wpp, labelHalfW = L.labelHalfWidthPx * wpp;
  const availH = halfH - (nav + hint) / 2 - margin;
  const centerY = (hint - nav) / 2; // middle of the free area between the top bar and the hint

  // Tall phone screens: a pentagon gets squeezed to tiny nodes, so use a stacked layout instead
  if ((halfW - margin) / availH < L.portrait.belowAspect) return portraitLayout(halfW, availH, centerY, margin, label, labelHalfW, wpp);

  const angles = L.anglesDeg.map((d) => (d * Math.PI) / 180);
  // follow the free area's shape: wide on desktop, tall and narrow on phones
  const stretch = clamp((halfW - margin) / availH, L.minAspectStretch, L.maxAspectStretch);
  const unit = angles.map((a) => [Math.cos(a) * stretch, Math.sin(a)] as [number, number]);
  const maxX = Math.max(...unit.map((u) => Math.abs(u[0])));
  const maxY = Math.max(...unit.map((u) => u[1])), minY = Math.min(...unit.map((u) => u[1]));
  const ring = unit.map((u, i) => Math.hypot(u[0] - unit[(i + 1) % 5][0], u[1] - unit[(i + 1) % 5][1]));
  const minPair = Math.min(...unit.flatMap((u, i) => unit.slice(i + 1).map((v) => Math.hypot(u[0] - v[0], u[1] - v[1]))));
  const maxNeighbour = Math.max(...ring);
  const minFromCenter = Math.min(...unit.map((u) => Math.hypot(u[0], u[1])));

  // labels are wider than small nodes: keep the outer labels inside the margin too
  const availWFor = (R: number) => halfW - margin - Math.max(0, labelHalfW - R);

  // Solve for node radius R and ellipse scale f together (a few passes converge).
  let nodeScale = clamp(availH / L.referenceHalfHeight, L.minNodeScale, L.maxNodeScale);
  let f = 1;
  for (let pass = 0; pass < 4; pass++) {
    const R = HUB.sphereRadius * nodeScale;
    f = Math.min((availWFor(R) - R) / maxX, (2 * availH - 2 * R - label) / (maxY - minY));
    // too close: shrink the nodes (never the spacing) so they can't overlap
    // labels hang under nodes, so count part of the label as node footprint
    const needR = (f * minPair) / L.minNodeDistance - label * L.labelFootprint;
    if (needR < R) nodeScale = Math.max(L.minNodeScale, needR / HUB.sphereRadius);
    else break;
  }
  const R = HUB.sphereRadius * nodeScale;
  // too far apart (ultrawide): pull the cluster in, with the node size already settled
  f = Math.min(f, (L.maxNodeDistance * R) / maxNeighbour);
  const ringRoom = f * minFromCenter - R * (1 + L.ringGap);
  const ringScale = clamp(ringRoom / HUB.ringClearRadius, 0.35, nodeScale * 1.25);

  // Centre the cluster's bounding box (node tops to label bottoms) on the free area.
  const ys = unit.map((u) => u[1] * f);
  const top = Math.max(...ys) + R, bottom = Math.min(...ys) - R - label;
  const dy = centerY - (top + bottom) / 2;

  return {
    center: [0, dy, 0],
    spheres: unit.map((u) => [u[0] * f, u[1] * f + dy, 0] as Vec3),
    nodeScale,
    ringScale,
    worldPerPx: wpp,
    portrait: false,
  };
}

/**
 * Portrait phones: the name ring is a header, and the nodes sit below it in rows of 2, 2, 1
 * (01 02 / 03 04 / 05). Nodes are sized from the screen width, then shrunk if the stack is too tall.
 */
function portraitLayout(halfW: number, availH: number, centerY: number, margin: number, label: number, labelHalfW: number, wpp: number): HubLayout {
  const P = HUB_LAYOUT.portrait;
  const usableW = halfW - margin;
  // two columns: centres at ±colX with colX = colGap·R, outer labels kept inside the margin
  let R = Math.min(usableW / (P.colGap + 1), (usableW - labelHalfW) / P.colGap);
  R = Math.min(R, HUB.sphereRadius * HUB_LAYOUT.maxNodeScale);
  const rowGap = P.rowGapPx * wpp;
  const height = (r: number) => {
    const ringR = r * P.ringToNode;
    return 2 * ringR + P.ringGap * r + 3 * (2 * r + label) + 2 * rowGap;
  };
  // too tall: shrink nodes (and ring) together until the stack fits
  const fit = (2 * availH) / height(R);
  if (fit < 1) R *= fit;
  R = Math.max(R, HUB.sphereRadius * HUB_LAYOUT.minNodeScale);
  const ringR = R * P.ringToNode;
  const colX = P.colGap * R;
  const top = centerY + height(R) / 2;
  const cy = top - ringR;
  const row = (i: number) => top - 2 * ringR - P.ringGap * R - R - i * (2 * R + label + rowGap);
  const spheres: Vec3[] = [
    [-colX, row(0), 0], // 01 Tech
    [colX, row(0), 0], // 02 Creations
    [-colX, row(1), 0], // 03 Journey
    [colX, row(1), 0], // 04 Education
    [0, row(2), 0], // 05 The Rest of Me
  ];
  return {
    center: [0, cy, 0],
    spheres,
    nodeScale: R / HUB.sphereRadius,
    ringScale: ringR / HUB.ringClearRadius,
    worldPerPx: wpp,
    portrait: true,
  };
}
