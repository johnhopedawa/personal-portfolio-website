// Shared colour tokens for WebGL and SVG. CSS mirrors these in global.css.
export const PALETTE = {
  bg: '#05060a',
  dot: '#e9edf5',
  icon: '#f4f7ff', // node icons: the brightest, coolest white in the scene
  glow: '#8fb4ff',
  muted: '#7d8494',
  warm: '#e8c37a',
};

// Background starfield by colour temperature, weighted toward white, so it reads as "sky"
// and never competes with the pure-white node icons.
export const STARS = [
  { color: '#9fb7ff', weight: 0.14 }, // blue-white
  { color: '#d9e2ff', weight: 0.2 }, // white (cool)
  { color: '#fff4ea', weight: 0.34 }, // white (warm)
  { color: '#ffd9a1', weight: 0.16 }, // yellow
  { color: '#ffb27a', weight: 0.1 }, // orange
  { color: '#ff8466', weight: 0.06 }, // red
];

// How the starfield is drawn relative to icons (legibility).
export const STARFIELD = { size: 0.95, alpha: 0.42, backdropAlpha: 0.9 };
