// Spatial layout. Tune positions and distances here, not in scene code.
// World units are arbitrary; the hub camera sits HUB.cameraZ in front of the galaxy.

export type Vec3 = [number, number, number];

export const HUB = {
  cameraZ: 96,
  fov: 40,
  ringRadius: 9.2, // name ring, at nodeScale 1
  ringClearRadius: 9.5, // ring's outer edge (rim dots + glow), used for spacing
  sphereRadius: 8.2, // at nodeScale 1
};

// Home layout is computed from the viewport at runtime (scene/hubLayout.ts) and on resize.
// Distances are in units of the node radius so they hold at every screen size.
export const HUB_LAYOUT = {
  // A regular pentagon with one point at the bottom, so neighbours are evenly spaced.
  // Clockwise from top-left so numbering reads in John's order (Tech 01 … Rest 05). Degrees, 0 = right.
  anglesDeg: [126, 54, -18, -90, 198],
  topNavPx: 52, // fixed top bar (section shortcuts); the cluster centres in the space below it
  bottomHintPx: 48, // "Scroll to explore" line at the bottom
  labelHalfWidthPx: 80, // half the width of the widest label ("THE REST OF ME")
  edgeMarginPx: 28, // keep nodes and labels this far from the viewport edges
  labelPx: 46, // label block under each node (name + number + gap)
  labelGapPx: 12, // space between a node's rim and its label
  minNodeDistance: 3.0, // node centres at least 3.0 radii apart (0.5 radius of air between rims)
  maxNodeDistance: 7.0, // and no more than 7 radii apart on ultrawide screens
  ringGap: 0.5, // air between the name ring and the nearest node, in node radii
  referenceHalfHeight: 30, // usable half-height (world units) at which nodes are full size
  minNodeScale: 0.42,
  maxNodeScale: 1.1,
  maxAspectStretch: 1.35, // how much wider than tall the pentagon may stretch on wide screens
  minAspectStretch: 0.55, // and how narrow it may get on portrait phones
  labelFootprint: 0.35, // share of a label's height counted as part of its node when spacing
  resizeDebounceMs: 150,
  // Tall phone screens switch to a stacked layout: name ring on top, nodes in rows of 2, 2, 1.
  portrait: {
    belowAspect: 0.78, // usable width / usable height under which the stacked layout is used
    colGap: 1.45, // column centres at ±colGap node radii from the middle
    rowGapPx: 10, // extra space between a label and the next row
    ringToNode: 1.15, // name ring outer radius, in node radii
    ringGap: 0.35, // between the ring and the first row, in node radii
  },
};

// The "JOHN / HOPE DAWA" title block inside the ring. Negative moves it up.
export const TITLE = {
  offsetYPx: 0, // centred in the ring (the divider line under the name is gone)
  sizeOfRing: 0.17, // font size as a share of the ring radius: the name fills about 70% of the ring's width
};
