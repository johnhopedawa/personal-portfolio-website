// The scroll-first site (approved 2026-11-03): seven stops along one camera path.
// 0 intro · 1–5 the condensed sections · 6 the contact ending. Tune pacing and placement here.
import { HUB } from './layout';

export const STOP_IDS = ['intro', 'tech', 'creations', 'journey', 'education', 'rest', 'contact'] as const;
export type StopId = (typeof STOP_IDS)[number];
export const LAST_STOP = STOP_IDS.length - 1;

export const PATH = {
  fov: HUB.fov, // one camera for the whole site; the galaxy layout assumes this fov
  // Where each stop's content sits (z) and how far the camera rests in front of it.
  // The camera flies forward (−z) and passes through each section on the way to the next.
  z: [0, -70, -140, -210, -280, -350, -500],
  view: [26, 30, 30, 30, 30, 30, HUB.cameraZ],
  // Within one stop-to-stop span (0..1), the camera rests before `travel[0]` and after `travel[1]`.
  travel: [0.18, 0.82] as [number, number],
  travelReduced: [0.47, 0.53] as [number, number], // prefers-reduced-motion: an instant cut
};

// The stages of one page-to-page transition. Each list is where the camera is (0 = the page it leaves,
// 1 = the next page) at evenly spaced points of the transition's progress, one point per wheel notch,
// so keep SCROLL.ticksPerStop = list length − 1. Between points the camera follows a smooth monotone
// curve, so keys and swipes play the same choreography in one go. Scrolling back plays it in reverse.
export const STAGES = {
  // 1 text lifts · 2 section dims, warp starts · 3 mid-warp · 4 next page resolves · 5 its text arrives · 6 land
  page: [0, 0.07, 0.2, 0.5, 0.8, 0.93, 1],
  // intro → tech: 1 the name loosens · 2 it breaks into stars (camera still) · 3 dive into the stars · 4 warp · 5 tech resolves · 6 land
  intro: [0, 0, 0, 0.25, 0.55, 0.88, 1],
  // Stopped part way: while the camera is within this distance (in pages) of the page you came from
  // (notches 1–2), the transition holds where you stopped. The notch past that commits it, and the rest
  // plays straight on into the page in one continuous move (SCROLL.finishPerStop), so you are never left mid-warp.
  holdNear: 0.2,
};

// Fade windows, in stop units of distance between the camera's position e and a stop k (d = e − k).
export const FADE = {
  // The page ahead and the page left overlap with the warp, so a transition reads as one camera move.
  approach: [0.3, 0.9] as [number, number], // d < 0: the next section resolves from distance (solid once 0.3 away)
  pass: [0.15, 0.42] as [number, number], // d > 0: the section stays solid and rushes past, clearing just as the camera reaches it (~0.43)
  introPass: [0.2, 0.52] as [number, number], // the name fades later, so its stars stay visible while the camera dives in
  text: [0.01, 0.1] as [number, number], // HTML text of the page being left: lifts on the first notch
  textArrive: [0.02, 0.35] as [number, number], // HTML text of the page ahead: drifts in during the last third of the flight
};

export const SCROLL = {
  perStop: 1, // viewport heights of page scroll per stop (keeps a real scrollbar and #links)
  // Wheel scrubbing: each wheel tick plays one slice of the transition; the last slice lands on the page.
  ticksPerStop: 6, // wheel ticks to go from one page to the next (= STAGES.page.length − 1)
  tickPx: 50, // px of wheel delta that count as one tick (a mouse notch is ~100; trackpads send many small deltas)
  minTickGapMs: 70, // ticks closer together than this are merged, so a fast spin can't fire all slices at once
  sliceDuration: 0.3, // seconds each tick's slice takes to play, however hard the visitor scrolls
  finishPerStop: 0.75, // seconds per page of camera travel when a committed transition flows on into the page
  // Fast scroll: this much wheel travel inside fastWindowMs (about 3 notches) goes straight to the next page
  fastPx: 300,
  fastWindowMs: 250,
  fastPerStop: 0.55, // seconds per page of camera travel for that quick move
  stepDuration: 0.9, // seconds for one whole stop (keys, swipes, settling)
  navDuration: 1.0, // seconds for a top-bar / rail / galaxy jump, however far
  cooldownMs: 80, // input stays locked this long after a move ends (short: the spent-gesture rule below is what stops skipping)
  wheelThreshold: 4, // px: smaller wheel deltas are noise
  gestureGapMs: 120, // a wheel pause this long starts a new gesture (the gesture that lands on a page is spent)
  momentumRise: 1.6, // ...or a delta this many times the last one (a fresh flick on a momentum tail)
  swipePx: 40, // touch: this far is one swipe
  snapIdleMs: 170, // after dragging the scrollbar stops for this long, settle on the nearest stop
};

// Where a section's visual sits on screen, as fractions of the visible half-width (x) and half-height (y).
// Text takes the left of the screen on landscape and the top on portrait.
export const REGION = {
  portraitBelow: 0.8, // width / height under which the portrait layout is used
  landscape: { cx: 0.34, cy: -0.04, w: 0.96, h: 1.5 },
  portrait: { cx: -0.05, cy: -0.36, w: 1.72, h: 1.06 }, // nudged left of the progress rail
  design: { w: 24, h: 16 }, // section builders work in this box; it is scaled to fit the region
};

// burstSpan: the name bursts apart over this share of the first transition's progress, driven by scroll
// (with 6 notches: notch 1 loosens, notch 2 breaks into stars, notch 3 is fully burst)
// lineSpan: the subtitle under the name breaks up over this share of the same progress, letter by letter,
// so it leaves in steps with the notches (each letter has its own moment in the span; lineSoft is how long one takes)
// lineDelay: seconds after load before the subtitle, scroll hint, top bar and rail fade in (over 0.8 s);
// 2.6 holds them back until the name has fully formed, for effect (John, 2026-11-27)
// nameFade / starfieldFade: seconds for the name's stars and the background stars to fade up from 0% once the
// fly-in clock starts, so nothing pops into view (John, 2026-11-27). Eased, so the first moments are very faint.
export const INTRO_ANIM = { nameFade: 1.4, starfieldFade: 4, assemble: 2.4, lineDelay: 2.6, scatter: 0.7, burst: 1.6, burstSpan: 0.5, burstCurve: 2.5, lineSpan: 0.4, lineSoft: 0.1 };

// Vertical spacing of the intro: the two name lines, the subtitle under them, and the block as a whole
// (2026-11-27). Gaps are in the name's cap heights (measured from its stars), so they scale with the name on
// every screen; the subtitle is placed from the name's real bottom edge (OverviewDirector setSize).
export const INTRO_LAYOUT = {
  lineGap: 0.42, // between JOHN and HOPE DAWA (was ~1.0)
  subtitleGap: 0.4, // from the bottom of HOPE DAWA to the top of the subtitle's line box
  subtitlePx: 23, // the subtitle's line box height (CSS: 13 px × line-height 1.8)
  lift: 0.05, // the block's centre sits this share of the half-height above the screen centre
};

// When the fly-in clock starts (scene/Stage.tsx). The first frames after the canvas appears stall while
// the scene warms up (~0.7 s measured, 2026-11-27); a wall clock would run on through that, so the name was
// already mostly formed when motion became smooth. Instead the name stays hidden until `smoothFrames`
// frames in a row each take under `smoothDt` seconds (or `timeout` seconds pass), then the clock advances by
// at most `maxStep` seconds per frame, so a later hitch slows the fly-in instead of skipping it.
export const INTRO_START = { smoothFrames: 3, smoothDt: 0.05, timeout: 2, maxStep: 1 / 30 };

// The load's opening (overview/prelude.ts), before the name forms, like a loading screen: a jump to hyperspace
// (John, 2026-11-27), in three phases:
//   1. gentle (0 → driftEnd): stars speed up gently, exponentially (startSpeed → fadeEndSpeed, both shares
//      of peakSpeed): a conservative version of phase 2. Meanwhile they fade up from 0% over fadeIn, which
//      is timed on its own and runs on into phase 2 (John, 2026-11-27: shorter phase 1, same fade-in).
//   2. speed-up (driftEnd → accelEnd): exponential surge to peakSpeed
//   3. settle (accelEnd → nameAt): eases down from peakSpeed to the name stars' speed as their fly-in starts
//      (measured from the name: overview/prelude.ts nameFlySpeed), so the rush hands over to the forming
//      name at the same pace; then holds that speed.
//   From lastSpawn on, no new stars: each star that flies past the camera is gone for good, so the stream
//   thins out until the last ones have exited (no fade-out; John, 2026-11-27).
//   Throughout, stars endlessly fly past (each one that passes the camera is recycled far ahead, out of sight).
// nameAt: seconds into the opening when the name's fly-in starts (a little before the rush ends, so there is
// no empty moment). Everything of the name, its subtitle and the top bar runs from nameAt.
// All times in seconds.
export const INTRO_PRELUDE = {
  driftEnd: 0.4, // end of the gentle phase 1 (was 1.4, the whole fade-in; John tried 0.7 and 0.2: 0.2 too abrupt)
  accelEnd: 0.9, // peak speed reached here (speed-up takes 0.5 s), then it settles
  lastSpawn: 1.4, // after this, stars that pass the camera are not recycled; the rest fly on until they exit
  nameAt: 2.0, // also when the settle reaches the name stars' speed
  peakSpeed: 220, // world units per second at the peak (the camera sits 26 in front of the name)
  startSpeed: 0.01, // share of peakSpeed as the first stars appear
  fadeEndSpeed: 0.08, // share of peakSpeed at the end of phase 1 (so speed grows ×8 over phase 1, ×12.5 over phase 2)
  count: 6000, // stars (scaled by the device's point budget)
  radius: [1, 26] as [number, number], // distance from the camera's axis (world units)
  depth: [12, 110] as [number, number], // where stars start, ahead of the camera; also the loop's far end
  behind: 30, // how far past the camera a star goes before it is recycled far ahead
  horizon: 120, // stars further than this are faded (they fade in from the far distance)
  fadeIn: 1.4, // fading up from 0% (independent of the phases)
  size: 2.2,
  minPx: 1.1, // smallest a star is drawn (CSS px), so distant ones still show as dots
};

// The intro name's gravity stars (overview/nameGravity.ts), ported from John's "Gravity Stars" guide
// (2026-11-25). The cursor is a gravity source. Distances in the guide's px (scaled to our letter size by
// referenceCapPx), speeds in those px per 60fps frame.
export const NAME_GRAVITY = {
  referenceCapPx: 125, // letter cap height the numbers below were tuned on (the guide's reference page)
  capUnits: 1.83, // our name's cap height in name units (Arial 600 sampled 3.4 tall per line)
  influenceRadius: 650, // px range of the outer pull (John, 2026-11-25: guide's 230, doubled, then bigger again)
  G: 2600, // outer pull strength: force = G / (d² + soft²)
  soft: 28, // softening so the force doesn't blow up at d = 0
  outerPull: 0.12, // the weak outer field's pull at the cursor, fading to 0 at influenceRadius (raise to tug a wider band harder)
  swirl: 0.35, // sideways component so stars spiral in rather than fall straight
  maxPull: 2.2, // cap on the outer pull
  movingPull: 0.2, // a moving cursor pulls weaker (a flyby has less time to act)
  detachForce: 0.45, // pull needed to tear a star off its letter at once
  loosenRate: 2.5, // weaker pulls loosen stars by chance: per second, at just under detachForce...
  loosenCurve: 1.6, // ...falling off as (pull / detachForce)^curve, so a pass thins a wide band instead of cutting a line
  loosenMoving: 10, // a moving cursor stirs: full loosening at this speed and above...
  loosenAtRest: 0.05, // ...and only this share of it while the cursor rests, so a still cursor doesn't slowly erode the name
  captureRadius: 62, // px within which loose stars start falling freely around the cursor
  captureSpeed: 4, // cursor must be slower than this to capture (a normal pass doesn't vacuum up words)
  releaseRadius: 170, // px beyond which a falling star escapes
  coreG: 1000, // gravity inside the cluster (lower = lazier, calmer loops)
  coreSoft: 34, // softens gravity at the centre so close passes aren't violent
  orbitFriction: [0.012, 0.035] as [number, number], // per-star energy loss per frame: each loops a little, then sinks in
  carryMaxSpeed: 6, // fastest the cluster follows the cursor, so a flick leaves it behind
  maxSwarm: 700, // most stars held at once
  fastSpeed: 26, // cursor speed that counts as a flick
  flingRadius: 50, // base flick reach (grows a little with speed)
  flingAlong: 0.08, // flick tug along its path
  flingPull: 0.05, // ...and toward its path, like a passing mass (never outward)
  respawnDelay: [2, 4] as [number, number], // seconds before a replacement star fades in where one tore off
  respawnFade: 1.4, // seconds for it to fade in from black
  freeDrag: 1, // 1 = space: loose stars never slow down
  offscreenMargin: 40, // px past the screen edge before a loose star is removed
  freeMax: 5000, // loose-star pool size
  glowStars: 350, // stars collected to reach about two thirds of full glow
  maxGlow: 0.34, // brightest the glow gets
  glowEase: 0.6, // seconds for the glow to catch up with the collected count
  glowRadius: [50, 160] as [number, number], // glow radius in px, from first stars to full
  wobble: 0.7, // px of idle wobble on a letter star
  twinkle: 0.7, // dot shader twinkle on the name (0 = none)
  introBreakaway: 0.06, // share of stars that never settle after the fly-in: they keep their momentum and drift off
  introBreakAt: [0.55, 0.8] as [number, number], // when in the fly-in (0..1) each of them breaks away (earlier = faster, further out)
  introBreakVeer: [0.4, 1.0] as [number, number], // sideways share of its speed, either way, so they curve past the name instead of all crossing its centre
};

// 01 Tech Stack: one floating cluster per skill area. Adding a logo needs no other change.
export const TECH_FIELD = {
  size: 2.1, // largest logo size (design units), used when there is room
  minSize: 1.3, // floor for wide screens; narrow ones shrink it so neighbours never overlap
  depth: 1.6, // logos float within ±depth/2 in z (more would let perspective push grid neighbours together)
  gap: 1.75, // grid pitch, in logo sizes (1.75 leaves 0.75 of a logo between neighbours)
  jitter: 0.16, // how far a logo strays from its grid spot, as a fraction of the pitch
  areaGap: 0.07, // space between clusters, as a fraction of the field's width / height
  headSpace: 0.075, // room above each cluster for its area name, as a fraction of the field's height
  dim: 0.62, // hovering a logo fades the other areas by this much
  drift: 0.36, // design units of wander around each home spot (kept small so neighbours never touch)
  speed: 0.22, // drift speed
  hoverScale: 1.22,
};

export const DRIFT = { education: 0.35, rest: 0.45, speed: 0.18 }; // slow sway on the calmer sections

// 03 Journey: the spiral's stars flow upward along it, into the last milestone's ring and back out of
// the first one's, like a wormhole joining the two ends. The rings turn in place; the centre line sways.
export const JOURNEY_FLOW = {
  loop: 70, // seconds for one star to travel the whole spiral
  mouth: 0.035, // share of the path at each end over which stars fade into / out of the rings
  ringSpin: 0.35, // rad/s, each milestone ring (standing across the spiral) turning in its own plane, like a wheel
  axisSway: 0.07, // design units: how far each centre-line star sways left and right
  axisSpeed: 0.7, // sway speed (each star runs at 0.6–1.4× this, with its own phase)
};
// 03 Journey look: the two end rings are the wormhole's gates
export const JOURNEY_LOOK = {
  gateRadius: 0.42, // end rings (middle rings are 0.32)
  gateAspect: 3, // end rings show as an ellipse this many times longer than wide, across the path
  halo: { size: 1.7, alpha: 0.14 }, // soft glow behind each ring
  passGlow: { boost: 0.7, width: 0.006 }, // stars brighten by up to +boost within ±width of a ring along the path
  leader: { alpha: 0.65, size: 1.5, perUnit: 42, jog: [-5.85, -5.0] as [number, number], end: -4.7, clear: 0.3 },
};

// 02 Creations: each card's frame of stars flows clockwise around the card, a closed loop
export const CREATIONS_FLOW = { loop: 40 }; // seconds for one star to go once around its card
