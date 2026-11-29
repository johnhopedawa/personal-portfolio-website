import * as THREE from 'three';
import { INTRO_ANIM, NAME_GRAVITY as C } from '../config/overview';
import { dotMaterial, type DotMaterial } from '../particles/dotMaterial';
import { PALETTE } from '../styles/palette';

// The intro name's gravity stars, ported from John's "Gravity Stars" guide (2026-11-25).
// The cursor is a gravity source. Letter stars hold still on their spot (a tiny wobble) until something
// disturbs them: a strong enough pull, or a flick through them. Then they tear off for good and fall
// freely: plain softened inverse-square gravity, no springs, no drag (space), per-star friction only inside
// the cursor's cluster, so each loops a few times and sinks in. A replacement fades in on the empty spot
// after 2–4 s. A slow drag carries the cluster along; a flick outruns it. A soft glow grows with the
// number of stars collected.
//
// The name's look is unchanged: the same sampled dots, sizes, colour and assembly. The physics runs in
// screen pixels (the guide's numbers) and is mapped back into the name's 3D group each frame. Letter
// stars move through two attributes on their existing dots (aOffset wobble, aFade); loose stars are a
// second dot cloud in the same group, with the same material, so they look like the same stars.

const tw = Math.tan; // keep the hot loop free of property lookups below
const rand = (a: number, b: number) => a + Math.random() * (b - a);

const glowVertex = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const glowFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uGlow, uAlpha;
  varying vec2 vUv;
  void main() {
    float d = length(vUv - 0.5) * 2.0;
    // glow at the centre, 35% of it at 0.35 of the radius, nothing at the edge
    float a = d < 0.35 ? mix(1.0, 0.35, d / 0.35) : mix(0.35, 0.0, (d - 0.35) / 0.65);
    gl_FragColor = vec4(uColor, max(a, 0.0) * uGlow * uAlpha);
    #include <colorspace_fragment>
  }`;

type Line = { points: THREE.Points; offset: THREE.BufferAttribute; fade: THREE.BufferAttribute; rand: Float32Array; start: number; n: number };

export class NameGravity {
  readonly free: THREE.Points<THREE.BufferGeometry, DotMaterial>;
  readonly glowMesh: THREE.Mesh;
  private glowMat: THREE.ShaderMaterial;
  private lines: Line[] = [];
  private N = 0;
  // letter stars (content units for home, everything else per star)
  private hx: Float32Array; private hy: Float32Array; private hz: Float32Array;
  private lineOf: Uint8Array; private idxOf: Int32Array;
  private phase: Float32Array; private friction: Float32Array; private fade: Float32Array;
  // Opening offsets relative to each star's letter, in viewport widths and heights.
  private startX: Float32Array; private startY: Float32Array;
  private breakAt: Float32Array; // fly-in progress at which this star breaks away (−1: it settles)
  // loose stars (screen px, y up, relative to the name's origin)
  private fx: Float32Array; private fy: Float32Array; private fz: Float32Array;
  private fvx: Float32Array; private fvy: Float32Array;
  private fAlive: Uint8Array; private fCap: Uint8Array; private fFric: Float32Array; private fPhase: Float32Array;
  private fPos: THREE.BufferAttribute; private fFade: THREE.BufferAttribute; private fRand: THREE.BufferAttribute;
  private freeHead = 0;
  private lastSwarm = 0;
  private glow = 0; private glowX = 0; private glowY = 0;
  private lastK = 0;
  private last = -1;
  private v = new THREE.Vector3();
  // cursor, from pointer events (client px, y down)
  private mouse = { cx: -1e4, cy: -1e4, vx: 0, vy: 0, et: 0, ex: 0, ey: 0, inside: false, seen: false, px: 0, py: 0, x: 0, y: 0, fresh: true };
  private off: (() => void)[] = [];

  constructor(names: THREE.Points[], parent: THREE.Group, size: number, alpha: number) {
    let total = 0;
    for (const p of names) total += p.geometry.getAttribute('position').count;
    this.N = total;
    this.hx = new Float32Array(total); this.hy = new Float32Array(total); this.hz = new Float32Array(total);
    this.lineOf = new Uint8Array(total); this.idxOf = new Int32Array(total);
    this.phase = new Float32Array(total); this.friction = new Float32Array(total); this.fade = new Float32Array(total).fill(1);
    this.startX = new Float32Array(total); this.startY = new Float32Array(total);
    this.breakAt = new Float32Array(total).fill(-1);
    let start = 0;
    names.forEach((p, li) => {
      const g = p.geometry, pos = g.getAttribute('position').array as Float32Array, n = pos.length / 3;
      const offset = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
      const fade = new THREE.BufferAttribute(new Float32Array(n).fill(1), 1).setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('aOffset', offset);
      g.setAttribute('aFade', fade);
      const m = p.material as THREE.ShaderMaterial;
      m.defines = { ...(m.defines ?? {}), USE_OFFSET: '', USE_FADE: '' };
      m.needsUpdate = true;
      for (let j = 0; j < n; j++) {
        const i = start + j;
        this.hx[i] = pos[j * 3] + p.position.x;
        this.hy[i] = pos[j * 3 + 1] + p.position.y;
        this.hz[i] = pos[j * 3 + 2] + p.position.z;
        this.lineOf[i] = li; this.idxOf[i] = j;
        this.phase[i] = Math.random() * Math.PI * 2;
        const radius = Math.sqrt(Math.random());
        this.startX[i] = 0.4 * Math.tanh(this.hx[i] / 4) + 0.48 * radius * Math.cos(this.phase[i]);
        this.startY[i] = 0.8 * radius * Math.sin(this.phase[i]);
        this.friction[i] = rand(C.orbitFriction[0], C.orbitFriction[1]);
        if (Math.random() < C.introBreakaway) this.breakAt[i] = rand(C.introBreakAt[0], C.introBreakAt[1]);
      }
      this.lines.push({ points: p, offset, fade, rand: g.getAttribute('aRand').array as Float32Array, start, n });
      start += n;
    });

    // loose stars: same dot material as the name, so a torn-off star looks exactly like it did on its letter
    const F = C.freeMax;
    this.fx = new Float32Array(F); this.fy = new Float32Array(F); this.fz = new Float32Array(F);
    this.fvx = new Float32Array(F); this.fvy = new Float32Array(F);
    this.fAlive = new Uint8Array(F); this.fCap = new Uint8Array(F);
    this.fFric = new Float32Array(F); this.fPhase = new Float32Array(F);
    const g = new THREE.BufferGeometry();
    this.fPos = new THREE.BufferAttribute(new Float32Array(F * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.fFade = new THREE.BufferAttribute(new Float32Array(F), 1).setUsage(THREE.DynamicDrawUsage);
    this.fRand = new THREE.BufferAttribute(new Float32Array(F), 1).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.fPos);
    g.setAttribute('aFade', this.fFade);
    g.setAttribute('aRand', this.fRand);
    g.setAttribute('aColor', new THREE.BufferAttribute(new Float32Array(F * 3), 3));
    const mat = dotMaterial(size, PALETTE.icon, alpha);
    mat.defines = { USE_FADE: '' };
    this.free = new THREE.Points(g, mat);
    this.free.frustumCulled = false;
    parent.add(this.free);

    // the glow around the cursor
    this.glowMat = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(PALETTE.icon) }, uGlow: { value: 0 }, uAlpha: { value: 1 } },
      vertexShader: glowVertex, fragmentShader: glowFragment,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.glowMat.userData.baseAlpha = 1;
    this.glowMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.glowMat);
    this.glowMesh.visible = false;
    this.glowMesh.frustumCulled = false;
    parent.add(this.glowMesh);

    this.listen();
    if (import.meta.env.DEV) Object.assign(window, { __gravity: this }); // for hand tests in the console
  }

  /** Pointer tracking on the window, so nothing on the page is blocked. Velocity comes from event timestamps. */
  private listen() {
    const m = this.mouse;
    const move = (e: PointerEvent) => {
      if (!m.seen || !m.inside) { m.vx = m.vy = 0; m.fresh = true; }
      else {
        const dtMs = e.timeStamp - m.et;
        if (dtMs > 0 && dtMs < 100) {
          const k = 16.667 / dtMs;
          m.vx += ((e.clientX - m.ex) * k - m.vx) * 0.5;
          m.vy += ((e.clientY - m.ey) * k - m.vy) * 0.5;
        }
      }
      m.ex = e.clientX; m.ey = e.clientY; m.et = e.timeStamp;
      m.cx = e.clientX; m.cy = e.clientY;
      m.inside = e.pointerType === 'mouse' ? true : e.pressure > 0;
      m.seen = true;
    };
    const down = (e: PointerEvent) => { m.cx = m.ex = e.clientX; m.cy = m.ey = e.clientY; m.et = e.timeStamp; m.vx = m.vy = 0; m.inside = true; m.seen = true; m.fresh = true; };
    const up = (e: PointerEvent) => { if (e.pointerType !== 'mouse') m.inside = false; };
    const leave = () => { m.inside = false; };
    addEventListener('pointermove', move, { passive: true });
    addEventListener('pointerdown', down, { passive: true });
    addEventListener('pointerup', up);
    document.documentElement.addEventListener('pointerleave', leave);
    addEventListener('blur', leave);
    this.off.push(() => {
      removeEventListener('pointermove', move);
      removeEventListener('pointerdown', down);
      removeEventListener('pointerup', up);
      document.documentElement.removeEventListener('pointerleave', leave);
      removeEventListener('blur', leave);
    });
  }

  dispose() { this.off.forEach((f) => f()); this.off = []; }

  private scheduleRespawn(i: number) { this.fade[i] = -rand(C.respawnDelay[0], C.respawnDelay[1]) / C.respawnFade; }

  /** Hand letter star i to the loose pool at (x, y) px with velocity (vx, vy); its spot refills later. */
  private breakFree(i: number, x: number, y: number, vx: number, vy: number) {
    const F = C.freeMax;
    let f = this.freeHead, tries = 0;
    while (this.fCap[f] && tries++ < 64) f = (f + 1) % F; // never overwrite the cluster
    this.freeHead = (f + 1) % F;
    this.fx[f] = x; this.fy[f] = y; this.fz[f] = this.hz[i];
    this.fvx[f] = vx; this.fvy[f] = vy;
    this.fAlive[f] = 1; this.fCap[f] = 0;
    this.fFric[f] = this.friction[i]; this.fPhase[f] = this.phase[i];
    const L = this.lines[this.lineOf[i]];
    (this.fRand.array as Float32Array)[f] = L.rand[this.idxOf[i]]; // same size and brightness as on the letter
    this.fRand.needsUpdate = true;
    this.scheduleRespawn(i);
  }

  /**
   * One frame. `enabled`: the cursor may act (the name has assembled and the page isn't scrolling away).
   * `assemble`: the name's fly-in progress (0..1). `expand`: the scroll burst, so loose stars burst with it.
   */
  update(cam: THREE.PerspectiveCamera, content: THREE.Group, W: number, H: number, time: number, enabled: boolean, settled: boolean, reduced: boolean, assemble: number, expand: number, twinkle: number) {
    const now = performance.now();
    const dt = this.last < 0 ? 1 : Math.min(3, Math.max(0.25, (now - this.last) / 16.667));
    this.last = now;
    const sec = dt / 60;
    const m = this.mouse;

    // screen mapping: px per content unit, and where the name's origin sits on screen
    content.getWorldPosition(this.v);
    const dist = Math.max(0.1, cam.position.z - this.v.z);
    const kScreen = (H / (2 * dist * tw((cam.fov * Math.PI) / 360))) * content.scale.x;
    // The guide's numbers were tuned on letters about referenceCapPx tall. The physics runs in that frame
    // (px scaled so our letters are that tall), so the effect keeps its proportions at any letter size:
    // sc = screen px per guide px, k = guide px per name unit.
    const sc = (kScreen * C.capUnits) / C.referenceCapPx, k = kScreen / sc;
    this.v.project(cam);
    const ox = ((this.v.x + 1) / 2) * W, oy = ((1 - this.v.y) / 2) * H;
    if (this.lastK && Math.abs(kScreen / this.lastK - 1) > 0.01) {
      // resized: clear the loose pool (the guide's rule), let every empty spot refill
      this.fAlive.fill(0); this.fCap.fill(0);
      for (let i = 0; i < this.N; i++) if (this.fade[i] < 0) this.fade[i] = Math.max(this.fade[i], -0.5);
    }
    this.lastK = kScreen;

    // the cursor in name px (y up). Velocity from pointer events, eased to zero once they stop.
    const active = enabled && m.inside && m.seen;
    if (!active || performance.now() - m.et > 60) { const d = Math.pow(0.75, dt); m.vx *= d; m.vy *= d; }
    m.x = (m.cx - ox) / sc; m.y = (oy - m.cy) / sc;
    if (m.fresh || !active) { m.px = m.x; m.py = m.y; m.fresh = !active; }
    const mvx = m.vx / sc, mvy = -m.vy / sc;
    const speed = Math.hypot(mvx, mvy);
    const fast = active && speed > C.fastSpeed;

    // swipe segment: last frame's cursor to this frame's, so a flick can't skip stars in between
    const sx0 = m.px, sy0 = m.py, sx1 = m.x, sy1 = m.y;
    const sdx = sx1 - sx0, sdy = sy1 - sy0, segLen2 = sdx * sdx + sdy * sdy || 1;
    const dirX = speed ? mvx / speed : 0, dirY = speed ? mvy / speed : 0;
    const flingR = C.flingRadius + Math.min(speed, 60) * 0.3;
    const minX = Math.min(sx0, sx1) - flingR, maxX = Math.max(sx0, sx1) + flingR;
    const minY = Math.min(sy0, sy1) - flingR, maxY = Math.max(sy0, sy1) + flingR;
    m.px = m.x; m.py = m.y;
    const s70 = Math.min(speed, 70);
    // flick tug on a star at (x, y): along the path and toward it; returns 0 when out of reach
    let kx = 0, ky = 0;
    const flick = (x: number, y: number) => {
      kx = 0; ky = 0;
      if (!fast || x < minX || x > maxX || y < minY || y > maxY) return;
      let u = ((x - sx0) * sdx + (y - sy0) * sdy) / segLen2;
      u = u < 0 ? 0 : u > 1 ? 1 : u;
      const ex = x - (sx0 + sdx * u), ey = y - (sy0 + sdy * u), ed = Math.sqrt(ex * ex + ey * ey) || 1;
      if (ed >= flingR) return;
      const q = (1 - ed / flingR) ** 2;
      kx = (dirX * s70 * C.flingAlong - (ex / ed) * s70 * C.flingPull) * q;
      ky = (dirY * s70 * C.flingAlong - (ey / ed) * s70 * C.flingPull) * q;
    };

    const pullScale = 1 / (1 + speed * C.movingPull);
    const stir = C.loosenAtRest + (1 - C.loosenAtRest) * Math.min(1, speed / C.loosenMoving);
    const carry = Math.min(1, C.carryMaxSpeed / (speed || 1));
    const carryX = mvx * carry, carryY = mvy * carry;
    const R = C.influenceRadius, R2 = R * R, soft2 = C.soft * C.soft;
    const capture2 = C.captureRadius * C.captureRadius, release2 = C.releaseRadius * C.releaseRadius;
    const coreSoft2 = C.coreSoft * C.coreSoft;
    const wob = reduced ? 0 : C.wobble;
    const fadeStep = sec / C.respawnFade;
    // inverse-square near the cursor, plus a weak, wide outer field that fades out at the edge of reach
    const rawPull = (d2: number, d: number) => Math.min(C.maxPull, C.G / (d2 + soft2) + C.outerPull * (1 - d / R)) * Math.min(1, (1 - d / R) * 3);
    const pull = (d2: number, d: number) => rawPull(d2, d) * pullScale;

    // Smoothstep accelerates the scattered stars, then brings each to rest on its letter.
    const remaining = 1 - assemble * assemble * (3 - 2 * assemble);
    const rate = -6 * assemble * (1 - assemble) / (INTRO_ANIM.assemble * 60);
    const viewW = W / kScreen, viewH = H / kScreen;

    // ---- letter stars: pinned to their spot until disturbed, then on their own for good
    for (const L of this.lines) {
      const offA = L.offset.array as Float32Array, fadeA = L.fade.array as Float32Array;
      for (let j = 0; j < L.n; j++) {
        const i = L.start + j;
        if (this.fade[i] < 1) this.fade[i] = Math.min(1, this.fade[i] + fadeStep);
        const fd = this.fade[i];
        fadeA[j] = fd <= 0 ? 0 : fd * fd; // a replacement eases in from black
        const wx = Math.sin(time * 0.9 + this.phase[i]) * wob, wy = Math.cos(time * 0.7 + this.phase[i] * 1.3) * wob;
        offA[j * 3] = wx / k;
        offA[j * 3 + 1] = wy / k;
        if (!settled) {
          const dx = this.startX[i] * viewW, dy = this.startY[i] * viewH;
          offA[j * 3] += dx * remaining;
          offA[j * 3 + 1] += dy * remaining;
          // The brightest stars lead. The rest fade up along their own paths.
          const reveal = Math.min(1, Math.max(0, (assemble - (1 - L.rand[j]) * 0.55) / 0.1));
          fadeA[j] *= reveal * reveal * (3 - 2 * reveal);
          if (this.breakAt[i] >= 0 && assemble >= this.breakAt[i]) {
            this.breakAt[i] = -1;
            const veer = rand(C.introBreakVeer[0], C.introBreakVeer[1]) * (Math.random() < 0.5 ? -1 : 1);
            this.breakFree(i, (this.hx[i] + offA[j * 3]) * k, (this.hy[i] + offA[j * 3 + 1]) * k,
              (dx - dy * veer) * rate * k, (dy + dx * veer) * rate * k);
            fadeA[j] = 0;
          }
        }
        if (fd < 1 || !settled) continue; // still arriving, or fading in: can't be torn off yet
        const sx = this.hx[i] * k + wx, sy = this.hy[i] * k + wy;
        flick(sx, sy);
        let disturbed = Math.hypot(kx, ky) > 0.4;
        if (!disturbed && active && !fast) {
          const dx = m.x - sx, dy = m.y - sy, d2 = dx * dx + dy * dy;
          if (d2 < R2) {
            const d = Math.sqrt(d2) || 1, g = pull(d2, d);
            if (g > C.detachForce) { kx = (dx / d) * g * dt; ky = (dy / d) * g * dt; disturbed = true; }
            else {
              // the weak outer field: no instant tear, but now and then it loosens a star, more often closer in.
              // Judged on the full pull (not weakened by speed), so a passing cursor thins a wide band.
              const raw = rawPull(d2, d);
              if (Math.random() < C.loosenRate * Math.pow(Math.min(1, raw / C.detachForce), C.loosenCurve) * stir * sec) {
                const nx = dx / d, ny = dy / d;
                kx = (nx - ny * C.swirl) * raw * dt; ky = (ny + nx * C.swirl) * raw * dt;
                disturbed = true;
              }
            }
          }
        }
        if (disturbed) { this.breakFree(i, sx, sy, kx, ky); fadeA[j] = 0; }
      }
      L.offset.needsUpdate = true;
      L.fade.needsUpdate = true;
    }

    // ---- loose stars: no drag (space); near a slow cursor they fall into its cluster
    const steps = Math.ceil(dt * 2), h = dt / steps;
    const freeDrag = Math.pow(C.freeDrag, dt);
    const posA = this.fPos.array as Float32Array, fadeA = this.fFade.array as Float32Array;
    const left = -ox / sc - C.offscreenMargin, right = (W - ox) / sc + C.offscreenMargin;
    const top = oy / sc + C.offscreenMargin, bottom = (oy - H) / sc - C.offscreenMargin;
    let swarm = 0;
    for (let f = 0; f < C.freeMax; f++) {
      if (!this.fAlive[f]) { fadeA[f] = 0; continue; }
      let x = this.fx[f], y = this.fy[f], vx = this.fvx[f], vy = this.fvy[f];
      let cap = this.fCap[f];
      if (cap) {
        const dx = m.x - x, dy = m.y - y;
        if (!active || dx * dx + dy * dy > release2 || swarm >= C.maxSwarm) cap = 0; // escapes with the velocity it has
        else {
          // falling around the cursor: softened inverse-square gravity, friction measured in the cursor's frame
          swarm++;
          const drag = Math.pow(1 - this.fFric[f], h);
          for (let s = 0; s < steps; s++) {
            const gx = m.x - x, gy = m.y - y, r2 = gx * gx + gy * gy + coreSoft2;
            const g = C.coreG / (r2 * Math.sqrt(r2));
            vx = carryX + (vx + gx * g * h - carryX) * drag;
            vy = carryY + (vy + gy * g * h - carryY) * drag;
            x += vx * h; y += vy * h;
          }
        }
      }
      if (!cap) {
        flick(x, y);
        vx += kx; vy += ky;
        if (active && !fast) {
          const dx = m.x - x, dy = m.y - y, d2 = dx * dx + dy * dy;
          if (d2 < R2) {
            const d = Math.sqrt(d2) || 1, g = pull(d2, d), nx = dx / d, ny = dy / d;
            vx += (nx - ny * C.swirl) * g * dt;
            vy += (ny + nx * C.swirl) * g * dt;
            if (d2 < capture2 && swarm < C.maxSwarm && speed < C.captureSpeed) cap = 1;
          }
        }
        vx *= freeDrag; vy *= freeDrag;
        x += vx * dt; y += vy * dt;
        if (x < left || x > right || y > top || y < bottom) { this.fAlive[f] = 0; this.fCap[f] = 0; fadeA[f] = 0; continue; }
      }
      this.fx[f] = x; this.fy[f] = y; this.fvx[f] = vx; this.fvy[f] = vy; this.fCap[f] = cap;
      posA[f * 3] = x / k; posA[f * 3 + 1] = y / k; posA[f * 3 + 2] = this.fz[f];
      // brighter while moving, and while held in the cluster
      fadeA[f] = 1 + Math.min(0.5, Math.hypot(vx, vy) * 0.05) + (cap ? 0.25 : 0);
    }
    this.fPos.needsUpdate = true;
    this.fFade.needsUpdate = true;
    this.lastSwarm = swarm;

    // ---- glow: eases toward a level set by how many stars are collected; never jumps
    const target = active ? C.maxGlow * (1 - Math.exp(-swarm / C.glowStars)) : 0;
    this.glow += (target - this.glow) * (1 - Math.exp(-sec / C.glowEase));
    if (active) { this.glowX = m.x; this.glowY = m.y; }
    const show = this.glow > 0.003;
    this.glowMesh.visible = show;
    if (show) {
      const r = C.glowRadius[0] + (this.glow / C.maxGlow) * (C.glowRadius[1] - C.glowRadius[0]);
      this.glowMesh.position.set(this.glowX / k, this.glowY / k, 0);
      this.glowMesh.scale.setScalar((2 * r) / k);
      this.glowMat.uniforms.uGlow.value = this.glow;
    }

    // the loose stars burst and twinkle with the name
    this.free.material.uniforms.uExpand.value = expand;
    this.free.material.uniforms.uTwinkle.value = twinkle;
  }

  /** For tests: stars held around the cursor, loose stars, empty letter spots, glow. */
  get stats() {
    let loose = 0, empty = 0;
    for (let f = 0; f < C.freeMax; f++) loose += this.fAlive[f];
    for (let i = 0; i < this.N; i++) if (this.fade[i] < 1) empty++;
    return { swarm: this.lastSwarm, loose, empty, glow: +this.glow.toFixed(3), letters: this.N };
  }
}
