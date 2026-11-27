import { QUALITY, type Tier } from '../config/perf';

// Phones and small screens get fewer dots. `?tier=low` and `?reduced` force the low tier and reduced motion.
export function detectEnvironment() {
  const params = new URLSearchParams(location.search);
  const small = Math.min(innerWidth, innerHeight) < 600 || innerWidth < 700;
  const coarse = matchMedia('(pointer: coarse)').matches;
  const reducedMotion = params.has('reduced') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tier: Tier = (params.get('tier') as Tier) || (small || coarse ? 'low' : 'high');
  return { tier, reducedMotion, quality: QUALITY[tier] };
}

export function supportsWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}
