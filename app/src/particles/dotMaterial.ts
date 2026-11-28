import * as THREE from 'three';

// One material for every dot in the world. `uExpand` bursts the dots outward (tunnel transition).
const vertexShader = /* glsl */ `
  uniform float uSize, uPR, uExpand, uTime, uTwinkle;
  attribute float aRand;
  attribute vec3 aColor; // per-dot colour (starfield); unused when uUseColor = 0
  varying float vA;
  varying vec3 vColor;
  #ifdef USE_OFFSET
  attribute vec3 aOffset; // per-dot wobble of the intro name's stars (overview/nameGravity.ts)
  #endif
  #ifdef USE_FADE
  attribute float aFade; // per-dot brightness: 0 hides a star, above 1 brightens it (overview/nameGravity.ts)
  #endif
  void main() {
    vColor = aColor;
    vec3 p = position;
    #ifdef USE_OFFSET
    p += aOffset;
    #endif
    p *= 1.0 + uExpand * (1.5 + aRand * 7.0);
    p.z += uExpand * (aRand - 0.5) * 60.0;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float depth = max(-mv.z, 0.3);
    gl_PointSize = min(uSize * uPR * (0.55 + aRand * 0.9) * (30.0 / depth), 9.0 * uPR);
    vA = (0.45 + 0.55 * aRand) * (1.0 - uTwinkle * 0.35 * (0.5 + 0.5 * sin(uTime * 1.7 + aRand * 60.0)));
    vA *= smoothstep(0.4, 2.5, depth);
    #ifdef USE_FADE
    vA *= aFade;
    #endif
  }`;

const fragmentShader = /* glsl */ `
  uniform vec3 uColor;
  uniform float uAlpha, uUseColor;
  varying float vA;
  varying vec3 vColor;
  void main() {
    float r = length(gl_PointCoord - 0.5);
    if (r > 0.5) discard;
    gl_FragColor = vec4(mix(uColor, vColor, uUseColor), smoothstep(0.5, 0.05, r) * vA * uAlpha);
    #include <colorspace_fragment>
  }`;

export type DotMaterial = THREE.ShaderMaterial & {
  uniforms: {
    uSize: { value: number };
    uPR: { value: number };
    uExpand: { value: number };
    uTime: { value: number };
    uTwinkle: { value: number };
    uColor: { value: THREE.Color };
    uAlpha: { value: number };
    uUseColor: { value: number };
  };
  userData: { baseAlpha: number };
};

export function dotMaterial(size: number, color: string, alpha: number): DotMaterial {
  const m = new THREE.ShaderMaterial({
    uniforms: {
      uSize: { value: size },
      uPR: { value: 1 },
      uExpand: { value: 0 },
      uTime: { value: 0 },
      uTwinkle: { value: 1 },
      uColor: { value: new THREE.Color(color) },
      uAlpha: { value: alpha },
      uUseColor: { value: 0 },
    },
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  }) as DotMaterial;
  m.userData.baseAlpha = alpha;
  return m;
}

export function dots(positions: Float32Array, size: number, color: string, alpha: number, rand: () => number, colors?: Float32Array): THREE.Points<THREE.BufferGeometry, DotMaterial> {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const r = new Float32Array(positions.length / 3);
  for (let i = 0; i < r.length; i++) r[i] = rand();
  g.setAttribute('aRand', new THREE.BufferAttribute(r, 1));
  const m = dotMaterial(size, color, alpha);
  if (colors) {
    g.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    m.uniforms.uUseColor.value = 1;
  }
  const p = new THREE.Points(g, m);
  p.frustumCulled = false;
  return p;
}

/** Star colours by temperature, weighted toward white (see palette.STARS). Linear RGB per dot. */
export function starColors(n: number, stars: { color: string; weight: number }[], rand: () => number) {
  const total = stars.reduce((s, x) => s + x.weight, 0);
  const cols = stars.map((s) => new THREE.Color(s.color));
  const out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    let pick = rand() * total, j = 0;
    while (j < stars.length - 1 && pick > stars[j].weight) { pick -= stars[j].weight; j++; }
    out.set([cols[j].r, cols[j].g, cols[j].b], i * 3);
  }
  return out;
}

// Hyperdrive streaks for the tunnel transition: line segments along z that stream toward the camera
// and stretch with `uStretch`. Colour runs from `uColorA` (head) to `uColorB` (tail).
const warpVertex = /* glsl */ `
  uniform float uTime, uSpeed, uStretch;
  attribute vec3 aBase; // x, y, starting z
  attribute float aTail; // 0 head, 1 tail
  varying float vTail;
  void main() {
    vTail = aTail;
    float z = mod(aBase.z + uTime * uSpeed, 140.0) - 120.0;
    z -= aTail * uStretch * (0.6 + fract(aBase.z * 7.31) * 0.8);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(aBase.xy, z, 1.0);
  }`;
const warpFragment = /* glsl */ `
  uniform vec3 uColorA, uColorB;
  uniform float uAlpha;
  varying float vTail;
  void main() {
    gl_FragColor = vec4(mix(uColorA, uColorB, vTail), (1.0 - vTail) * uAlpha);
    #include <colorspace_fragment>
  }`;
export type WarpMaterial = THREE.ShaderMaterial & {
  uniforms: { uTime: { value: number }; uSpeed: { value: number }; uStretch: { value: number }; uAlpha: { value: number }; uColorA: { value: THREE.Color }; uColorB: { value: THREE.Color } };
};
export function warp(n: number, rand: () => number) {
  const base = new Float32Array(n * 6), tail = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const t = rand() * Math.PI * 2, rr = 2.5 + Math.pow(rand(), 0.7) * 10, z = rand() * 140;
    base.set([Math.cos(t) * rr, Math.sin(t) * rr, z, Math.cos(t) * rr, Math.sin(t) * rr, z], i * 6);
    tail[i * 2 + 1] = 1;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); // unused; aBase drives the shader
  g.setAttribute('aBase', new THREE.BufferAttribute(base, 3));
  g.setAttribute('aTail', new THREE.BufferAttribute(tail, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uSpeed: { value: 30 }, uStretch: { value: 1 }, uAlpha: { value: 1 }, uColorA: { value: new THREE.Color('#fff') }, uColorB: { value: new THREE.Color('#fff') } },
    vertexShader: warpVertex,
    fragmentShader: warpFragment,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  }) as WarpMaterial;
  m.userData.baseAlpha = 0.9;
  const lines = new THREE.LineSegments(g, m);
  lines.frustumCulled = false;
  return lines;
}

// Dark panel behind a node's icon (disc) or a project card (rect), so background stars don't show through.
const discVertex = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const discFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uAlpha, uRound;
  varying vec2 vUv;
  void main() {
    float d = length(vUv - 0.5) * 2.0;
    gl_FragColor = vec4(uColor, uAlpha * mix(1.0, smoothstep(1.0, 0.82, d), uRound));
    #include <colorspace_fragment>
  }`;
export function backdropMaterial(color: string, alpha: number, shape: 'disc' | 'rect' = 'disc') {
  const m = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uAlpha: { value: alpha }, uRound: { value: shape === 'disc' ? 1 : 0 } },
    vertexShader: discVertex,
    fragmentShader: discFragment,
    transparent: true,
    depthWrite: false,
  });
  m.userData.baseAlpha = alpha;
  return m;
}

// Photos and screenshots: sharp images. `uRound` switches to a circular mask (climbing sphere).
const imageVertex = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const imageFragment = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uAlpha, uGlow, uRound;
  varying vec2 vUv;
  void main() {
    vec3 c = texture2D(uMap, vUv).rgb;
    vec2 e = min(vUv, 1.0 - vUv);
    float rect = smoothstep(0.0, 0.012, min(e.x, e.y));
    float disc = smoothstep(0.5, 0.44, length(vUv - 0.5));
    float m = mix(rect, disc, uRound);
    c *= mix(1.0, 0.9 + uGlow * 0.8, uRound);
    gl_FragColor = vec4(c, m * uAlpha);
    #include <colorspace_fragment>
  }`;

export type ImageMaterial = THREE.ShaderMaterial & {
  uniforms: { uMap: { value: THREE.Texture }; uAlpha: { value: number }; uGlow: { value: number }; uRound: { value: number } };
  userData: { baseAlpha: number };
};

export function imageMaterial(texture: THREE.Texture, round: boolean): ImageMaterial {
  const m = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: texture }, uAlpha: { value: 1 }, uGlow: { value: 0 }, uRound: { value: round ? 1 : 0 } },
    vertexShader: imageVertex,
    fragmentShader: imageFragment,
    transparent: true,
    depthWrite: false,
    blending: round ? THREE.AdditiveBlending : THREE.NormalBlending,
  }) as ImageMaterial;
  m.userData.baseAlpha = 1;
  return m;
}

/** Multiply every material's base alpha under `obj` by `a`. */
export function setOpacity(obj: THREE.Object3D, a: number) {
  obj.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.ShaderMaterial | undefined;
    if (m && m.uniforms && m.uniforms.uAlpha) m.uniforms.uAlpha.value = (m.userData.baseAlpha ?? 1) * a;
  });
}

// Soft additive glow behind a point of interest (Journey rings): a gaussian falloff on a plane.
const haloFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uAlpha;
  varying vec2 vUv;
  void main() {
    float d = length(vUv - 0.5) * 2.0;
    gl_FragColor = vec4(uColor, uAlpha * exp(-d * d * 4.5) * smoothstep(1.0, 0.7, d));
    #include <colorspace_fragment>
  }`;
export function haloMaterial(color: THREE.ColorRepresentation, alpha: number) {
  const m = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uAlpha: { value: alpha } },
    vertexShader: discVertex,
    fragmentShader: haloFragment,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  m.userData.baseAlpha = alpha;
  return m;
}
