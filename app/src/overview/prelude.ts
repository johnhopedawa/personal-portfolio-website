import * as THREE from 'three';
import { INTRO_ANIM, INTRO_PRELUDE as C } from '../config/overview';
import { PALETTE } from '../styles/palette';

// The load's opening, before the name forms (John, 2026-11-27): a jump to hyperspace, like a loading screen.
// Stars fade in ahead of the camera and stream toward it, speeding up to full speed at C.accelEnd, then hold
// that speed, flying past the screen edges, until the rush fades out. A star that passes the camera loops
// back to the far end of the tunnel, where the horizon fade hides it, so the stream never runs dry.
// The motion is one uniform, uDist (distance travelled, from preludeDistance), so it stays smooth at any frame rate.
// Top speed matches the name stars' speed as they start forming (nameFlySpeed).
const L = C.depth[1] + C.behind; // loop length: far end ahead of the camera to C.behind past it

const vertexShader = /* glsl */ `
  uniform float uDist, uStopDist, uSize, uPR, uCamZ;
  attribute vec3 aStart; // x, y around the camera's axis; z its starting place along the loop (0 = far end)
  attribute float aRand;
  varying float vA;
  void main() {
    float k = 0.75 + aRand * 0.5; // each star a little faster or slower than the rest
    float run = aStart.z + uDist * k;
    // after lastSpawn (uStopDist stops growing), a star that has looped round once more is gone for good
    if (floor(run / ${L.toFixed(1)}) > floor((aStart.z + uStopDist * k) / ${L.toFixed(1)})) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0); // off screen
      gl_PointSize = 0.0;
      vA = 0.0;
      return;
    }
    float ahead = ${C.depth[1].toFixed(1)} - mod(run, ${L.toFixed(1)});
    vec4 mv = modelViewMatrix * vec4(aStart.xy, uCamZ - ahead, 1.0);
    gl_Position = projectionMatrix * mv;
    float depth = max(-mv.z, 0.3);
    gl_PointSize = clamp(uSize * uPR * (0.55 + aRand * 0.9) * (30.0 / depth), ${C.minPx.toFixed(2)} * uPR, 9.0 * uPR);
    vA = (0.45 + 0.55 * aRand) * smoothstep(0.4, 3.0, depth) * smoothstep(${C.horizon.toFixed(1)}, ${(C.horizon * 0.6).toFixed(1)}, depth);
  }`;
const fragmentShader = /* glsl */ `
  uniform vec3 uColor;
  uniform float uAlpha;
  varying float vA;
  void main() {
    float r = length(gl_PointCoord - 0.5);
    if (r > 0.5) discard;
    gl_FragColor = vec4(uColor, smoothstep(0.5, 0.05, r) * vA * uAlpha);
    #include <colorspace_fragment>
  }`;

export type PreludeMaterial = THREE.ShaderMaterial & { uniforms: { uDist: { value: number }; uStopDist: { value: number }; uAlpha: { value: number } } };

/** Loop length: a star that has travelled this far (÷ its speed factor, slowest 0.75) since lastSpawn has exited. */
export const PRELUDE_LOOP = L;

/**
 * Distance travelled `s` seconds into the opening (world units). Speed grows exponentially in two phases up
 * to `vPeak`: gently until driftEnd (startSpeed → fadeEndSpeed, as shares of vPeak), then steeply by
 * accelEnd. It then eases (smoothstep) down to `vEnd` by nameAt, and holds vEnd.
 */
export function preludeDistance(s: number, vPeak: number, vEnd: number) {
  const a0 = C.driftEnd, a1 = C.accelEnd, a2 = C.nameAt, v0 = C.startSpeed * vPeak, v1 = C.fadeEndSpeed * vPeak;
  const k1 = Math.log(v1 / v0) / a0, k2 = Math.log(vPeak / v1) / (a1 - a0);
  const grow = (v: number, k: number, t: number) => (v * (Math.exp(k * t) - 1)) / k; // ∫ v·e^(k·t)
  // ∫ of v = vPeak − (vPeak − vEnd)·(3u² − 2u³) over u = 0..u, times the settle's length
  const settle = (u: number) => (a2 - a1) * (vPeak * u - (vPeak - vEnd) * (u ** 3 - u ** 4 / 2));
  if (s <= 0) return 0;
  if (s < a0) return grow(v0, k1, s);
  const d1 = grow(v0, k1, a0);
  if (s < a1) return d1 + grow(v1, k2, s - a0);
  const d2 = d1 + grow(v1, k2, a1 - a0);
  if (s < a2) return d2 + settle((s - a1) / (a2 - a1));
  return d2 + settle(1) + vEnd * (s - a2);
}

/**
 * How fast the name's stars move (world units/s, median) as their fly-in starts, before it eases out.
 * The dot shader places a star at p·(1 + E·(1.5 + 7r)) with depth offset E·(r − 0.5)·60 (particles/dotMaterial),
 * and E falls from scatter·3 at a rate of scatter·3·3 / assemble at the start (OverviewDirector's cubic ease-out).
 */
export function nameFlySpeed(names: THREE.Points[]) {
  const dE = (INTRO_ANIM.scatter * 3 * 3) / INTRO_ANIM.assemble;
  const speeds: number[] = [];
  for (const p of names) {
    const pos = p.geometry.getAttribute('position').array as Float32Array, rnd = p.geometry.getAttribute('aRand').array as Float32Array;
    for (let i = 0; i < rnd.length; i++) {
      const s = 1.5 + 7 * rnd[i];
      const vx = pos[i * 3] * s, vy = pos[i * 3 + 1] * s, vz = pos[i * 3 + 2] * s + (rnd[i] - 0.5) * 60;
      speeds.push(Math.hypot(vx, vy, vz) * dE);
    }
  }
  speeds.sort((a, b) => a - b);
  return speeds[Math.floor(speeds.length / 2)] ?? 80;
}

/** `camZ`: where the camera rests on the intro; the stars stream toward it. */
export function buildPrelude(n: number, camZ: number, rand: () => number) {
  const start = new Float32Array(n * 3), r = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = rand() * Math.PI * 2, rr = C.radius[0] + (C.radius[1] - C.radius[0]) * Math.sqrt(rand());
    const ahead = C.depth[0] + rand() * (C.depth[1] - C.depth[0]);
    start.set([Math.cos(a) * rr, Math.sin(a) * rr, C.depth[1] - ahead], i * 3);
    r[i] = rand();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); // unused; aStart drives the shader
  g.setAttribute('aStart', new THREE.BufferAttribute(start, 3));
  g.setAttribute('aRand', new THREE.BufferAttribute(r, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: {
      uDist: { value: 0 }, uStopDist: { value: 0 }, uSize: { value: C.size }, uPR: { value: 1 }, uAlpha: { value: 0 },
      uCamZ: { value: camZ }, uColor: { value: new THREE.Color(PALETTE.icon) },
    },
    vertexShader, fragmentShader, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }) as PreludeMaterial;
  m.userData.baseAlpha = 1;
  const p = new THREE.Points(g, m);
  p.frustumCulled = false;
  p.visible = false;
  return p;
}
