// Galaxy hover and idle motion, travel streaks and the name/Contact swap. Scroll pacing lives in overview.ts.

export const HOVER = { scale: 0.1, ease: 0.12, slowSpin: 0.08 };

// Galaxy spheres share one idle motion: a slow sway around the vertical axis plus a gentle bob, out of phase.
export const IDLE = {
  sway: 0.4, // radians either side
  swaySpeed: 0.42, // rad/s of the sway cycle
  bob: 0.3, // world units up and down
  bobSpeed: 0.7,
};

// Travel streaks between sections: speed in world units per second.
export const WARP = { speed: 60 };

// Name ↔ "Contact" crossfade on hovering the galaxy's centre. Both directions use the same timing.
export const TITLE_SWAP = { durationMs: 450, blurPx: 8, enterRadius: 0.85, leaveRadius: 1.0 };
