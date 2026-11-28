import * as THREE from 'three';
import { WARP } from '../config/motion';
import { DRIFT, FADE, INTRO_ANIM, INTRO_LAYOUT, INTRO_PRELUDE, NAME_GRAVITY, LAST_STOP, PATH, REGION, TECH_FIELD } from '../config/overview';
import { TECH_GROUPS } from '../content/areas';
import { LOGOS } from '../content/assets';
import { setOpacity, type DotMaterial, type WarpMaterial } from '../particles/dotMaterial';
import { camE, progressOf } from '../scroll/stageCurve';
import { frame, type ScreenLabel, type Target } from '../state/frame';
import type { Overview } from './buildOverview';
import { ENDING_FRAME } from './ending';
import { PRELUDE_LOOP, preludeDistance, type PreludeMaterial } from './prelude';
import { CARD } from './sections';
import { applyTechDim } from './techField';

export type Pointer = { x: number; y: number; on: boolean };

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sstep = ([a, b]: readonly [number, number], x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// Applies the scroll position to the scene every frame, in a fixed order (BRIEF 3H):
// 1. P → camera on the path (deterministic)  2. camera kept centred (no pointer parallax)
// 3. ambient motion (time)  4. screen-space view for the HTML overlay.
export class OverviewDirector {
  private v = new THREE.Vector3();
  private look = new THREE.Vector3();
  private aspect = 16 / 9;
  private width = 1;
  private height = 1;
  private portrait = false;
  private times: { m: THREE.ShaderMaterial }[] = [];
  private regionSize: [number, number][] = [];
  private lastP = 0;
  private dir = 1; // direction of travel (+1 forward, −1 back), kept while at rest

  constructor(private o: Overview, private reducedMotion: boolean) {
    o.scene.traverse((obj) => {
      const m = (obj as THREE.Points).material as THREE.ShaderMaterial | undefined;
      if (m?.uniforms?.uTime) this.times.push({ m });
    });
  }

  /** Viewport changed: refit every section into its visual region, and the ending's frame to the screen. */
  setSize(width: number, height: number) {
    this.width = width;
    this.height = height;
    const a = width / height;
    this.aspect = a;
    this.portrait = a < REGION.portraitBelow;
    const cam = this.o.camera;
    cam.aspect = a;
    cam.updateProjectionMatrix();
    const R = this.portrait ? REGION.portrait : REGION.landscape;
    const tan = Math.tan((PATH.fov * Math.PI) / 360);
    frame.portrait = this.portrait;
    frame.region = { x: (R.cx + 1) / 2, y: (1 - R.cy) / 2, w: R.w / 2, h: R.h / 2 };
    this.o.stops.forEach((s, k) => {
      const hh = PATH.view[k] * tan, hw = hh * a;
      if (k === 0) {
        // the name fills about 80% of the width on phones, never more than its design size
        const sc = Math.min(1, (hw * 2 * 0.82) / 19.6);
        s.content.scale.setScalar(sc);
        // name + subtitle as one block, centred a little above the middle (config INTRO_LAYOUT); the
        // subtitle (HTML) is placed a fixed share of a cap height under the name's real bottom edge
        const L = INTRO_LAYOUT, box = this.o.nameBox, pxPerUnit = height / (2 * hh);
        const gap = L.subtitleGap * box.cap * sc;
        const top = box.top * sc, bottom = box.bottom * sc - gap - L.subtitlePx / pxPerUnit;
        const y = hh * L.lift - (top + bottom) / 2;
        s.content.position.y = y;
        frame.introLineTop = height / 2 - (y + box.bottom * sc - gap) * pxPerUnit;
        return;
      }
      if (k === LAST_STOP) {
        // the ending's frame spans a fixed share of the screen at its rest distance (the HTML block matches it)
        const F = this.portrait ? ENDING_FRAME.portrait : ENDING_FRAME.landscape;
        const fh = F.h * hh * 2, fw = Math.min(F.w * hw * 2, fh * F.maxAspect);
        s.content.position.set(0, 0, 0);
        s.content.scale.setScalar(1);
        this.o.ending.layout(fw, fh);
        return;
      }
      const w = R.w * hw, h = R.h * hh;
      s.content.position.set(R.cx * hw, R.cy * hh, 0);
      this.regionSize[k] = [w, h];
      if (k === 1) {
        s.content.scale.setScalar(1);
        this.o.tech.layout(w, h);
      } else {
        const box = this.o.sections[k - 1].arrange?.(this.portrait) ?? REGION.design;
        s.content.scale.setScalar(Math.min(w / box.w, h / box.h));
      }
    });
  }

  private project(p: THREE.Vector3) {
    this.v.copy(p).project(this.o.camera);
    return { x: (this.v.x + 1) / 2, y: (1 - this.v.y) / 2, behind: this.v.z > 1 };
  }
  private worldOf(obj: THREE.Object3D, local: THREE.Vector3) {
    return local.clone().applyMatrix4(obj.matrixWorld);
  }
  /** Projected size (screen fraction of height) of `size` world units at the object's position. */
  private screenSize(worldPos: THREE.Vector3, size: number) {
    const d = Math.max(0.1, this.o.camera.position.z - worldPos.z);
    return size / (2 * d * Math.tan((PATH.fov * Math.PI) / 360));
  }

  update(P: number, time: number, dt: number, elapsed: number, pointer: Pointer, ambient: boolean) {
    const o = this.o, cam = o.camera;
    // ---- 1. position on the path: rest near each stop, travel between them
    // the transition's stages (config STAGES) map scroll progress to the camera; leaving the intro, the
    // camera holds for the first notches while the name bursts in place
    const i = Math.min(LAST_STOP - 1, Math.floor(P));
    const e = camE(P, this.reducedMotion);
    const travel = e - i;
    const camAt = (k: number) => PATH.z[k] + PATH.view[k];
    const camZ = e >= LAST_STOP ? camAt(LAST_STOP) : camAt(i) + (camAt(i + 1) - camAt(i)) * travel;
    // ---- 2. the camera stays centred on the path; the cursor never moves it
    cam.position.set(0, 0, camZ);
    cam.lookAt(this.look.set(0, 0, camZ - 60));
    cam.updateMatrixWorld();
    frame.P = P;
    frame.e = e;

    // ---- section fades, stacked into one camera move: the page being left stays solid until the camera
    // is almost through it, while the page ahead (in the direction of travel) is already resolving and
    // its text drifts in during the last stretch of the flight, rather than after the camera stops
    if (Math.abs(P - this.lastP) > 1e-6) this.dir = Math.sign(P - this.lastP);
    this.lastP = P;
    const ahead = e >= LAST_STOP ? LAST_STOP : this.dir > 0 ? Math.ceil(e - 1e-6) : Math.floor(e + 1e-6);
    o.stops.forEach((s, k) => {
      const d = e - k;
      let a = d < 0 ? 1 - sstep(FADE.approach, -d) : 1 - sstep(k === 0 ? FADE.introPass : FADE.pass, d);
      if (k === LAST_STOP && d >= 0) a = 1;
      if (k === 0 && d <= 0) a = 1;
      frame.sectionAlpha[k] = a;
      frame.textAlpha[k] = 1 - sstep(k === ahead ? FADE.textArrive : FADE.text, Math.abs(d));
      frame.textShift[k] = d;
      s.root.visible = a > 0.002;
      if (s.root.visible) setOpacity(s.content, a);
    });
    o.scene.updateMatrixWorld();

    // ---- 3. ambient motion and per-section view
    const amb = ambient ? 1 : 0;
    for (const t of this.times) t.m.uniforms.uTime.value = time;
    const pX = (pointer.x + 1) / 2, pY = (1 - pointer.y) / 2;
    const labels: ScreenLabel[] = [];
    let hover: Target | null = null;

    // the load's opening (overview/prelude.ts): stars rush past the camera, then the name forms from
    // INTRO_PRELUDE.nameAt on. elapsed < 0: the load clock hasn't started yet (scene/Stage.tsx).
    // peaks at INTRO_PRELUDE.peakSpeed, then settles to the name stars' speed as they start forming;
    // both follow the name's current size (phones shrink it). From lastSpawn on, no star is recycled, so
    // the layer is done once even the slowest star (speed factor 0.75) has run a whole loop since then.
    const sc = o.stops[0].content.scale.x;
    const dist = (s: number) => preludeDistance(s, INTRO_PRELUDE.peakSpeed * sc, o.preludeSpeed * sc);
    const pDist = dist(elapsed), stopDist = dist(Math.min(elapsed, INTRO_PRELUDE.lastSpawn));
    o.prelude.visible = !this.reducedMotion && elapsed >= 0 && (pDist - stopDist) * 0.75 < PRELUDE_LOOP;
    if (o.prelude.visible) {
      const pm = o.prelude.material as PreludeMaterial;
      pm.uniforms.uDist.value = pDist;
      pm.uniforms.uStopDist.value = stopDist;
      pm.uniforms.uAlpha.value = sstep([0, INTRO_PRELUDE.fadeIn], elapsed) * frame.sectionAlpha[0];
    }
    const nameT = elapsed < 0 ? -1 : elapsed - (this.reducedMotion ? 0 : INTRO_PRELUDE.nameAt);

    // intro: dots gather into the name, then burst outward as the camera flies through it
    const assemble = this.reducedMotion ? 1 : clamp(nameT / INTRO_ANIM.assemble);
    const gather = 1 - (1 - assemble) * (1 - assemble) * (1 - assemble);
    // ease-in, so the first wheel tick visibly loosens the name rather than throwing it fully apart
    // driven by scroll progress (not the eased camera), so the first tick already shows the name loosening
    const prog0 = P >= 1 ? 1 : progressOf(P, this.reducedMotion);
    const burst = this.reducedMotion ? 0 : Math.pow(clamp(prog0 / INTRO_ANIM.burstSpan), INTRO_ANIM.burstCurve) * INTRO_ANIM.burst;
    // nameT < 0: the name's fly-in hasn't started, so it stays hidden. Once it starts, the name's stars fade
    // up from 0%; the background stars fade up from the start of the load, rather than popping in.
    const nameFade = nameT < 0 ? 0 : sstep([0, INTRO_ANIM.nameFade], nameT);
    const starMat = o.starfield.material as DotMaterial;
    starMat.uniforms.uAlpha.value = starMat.userData.baseAlpha * (elapsed < 0 ? 0 : sstep([0, INTRO_ANIM.starfieldFade], elapsed));
    o.name.forEach((p) => {
      p.visible = nameT >= 0;
      const m = p.material as DotMaterial;
      m.uniforms.uAlpha.value = m.userData.baseAlpha * frame.sectionAlpha[0] * nameFade;
      (p.material as DotMaterial).uniforms.uExpand.value = (1 - gather) * INTRO_ANIM.scatter * 3 + burst;
      (p.material as DotMaterial).uniforms.uTwinkle.value = this.reducedMotion ? 0 : NAME_GRAVITY.twinkle;
    });
    // eased (smoothstep) so the subtitle, hint, top bar and rail arrive softly, like everything else
    frame.introLine = this.reducedMotion ? 1 : sstep([INTRO_ANIM.lineDelay, INTRO_ANIM.lineDelay + 0.8], nameT);
    frame.introProg = prog0;
    // the cursor's gravity on the name (overview/nameGravity.ts): live once the name has assembled,
    // and let go as soon as the scroll starts taking the name apart. Paused while the intro is out of view.
    if (frame.sectionAlpha[0] > 0.002) {
      const settled = gather > 0.999;
      o.gravity.update(cam, o.stops[0].content, this.width, this.height, time, settled && prog0 < 0.02, settled, this.reducedMotion, assemble, burst, this.reducedMotion ? 0 : NAME_GRAVITY.twinkle);
    }

    // 01 tech: floating field; hovering a logo stops it and shows its name
    const near = (k: number) => Math.abs(e - k) < 0.2;
    let hovered = -1;
    if (near(1) && pointer.on) {
      let best = Infinity;
      o.tech.logos.forEach((l, j) => {
        const w = l.mesh.getWorldPosition(this.v.clone());
        const c = this.project(w), rad = this.screenSize(w, o.tech.size) * 0.55;
        const dist = Math.hypot((pX - c.x) * this.aspect, pY - c.y);
        if (dist < rad && dist < best) { best = dist; hovered = j; }
      });
    }
    o.tech.update(dt, hovered, ambient);
    if (hovered >= 0) hover = { kind: 'tech', index: hovered };
    o.tech.logos.forEach((l, j) => {
      if (l.hover < 0.05 || frame.textAlpha[1] < 0.01) return;
      const w = l.mesh.getWorldPosition(this.v.clone());
      const c = this.project(new THREE.Vector3(w.x, w.y - (o.tech.size * TECH_FIELD.hoverScale) / 2 - 0.25, w.z));
      labels.push({ key: `tech-${j}`, kind: 'tech', text: LOGOS[l.item.slug]?.title ?? l.item.slug, sub: TECH_GROUPS[l.item.group].title, tag: l.item.tag, x: c.x, y: c.y, o: l.hover * frame.textAlpha[1], hot: true });
    });
    // each skill area's name sits above its cluster; hovering a logo fades the other areas
    applyTechDim(o.tech, TECH_FIELD.dim);
    if (frame.textAlpha[1] > 0.01) {
      const focus = hovered >= 0 ? o.tech.logos[hovered].item.group : null;
      o.tech.areas.forEach((a) => {
        const c = this.project(this.worldOf(o.tech.group, a.head));
        const off = focus && focus !== a.group ? TECH_FIELD.dim : 0;
        labels.push({ key: `area-${a.group}${this.portrait ? '-s' : ''}`, kind: 'techArea', text: this.portrait ? a.short : a.title, x: c.x, y: c.y, o: frame.textAlpha[1] * (1 - off), hot: focus === a.group });
      });
    }

    // 02 creations: cards lift on hover; click opens the project's card
    o.creations.cards.forEach((card, j) => {
      let want = 0;
      if (near(2) && pointer.on && !hover) {
        const sc = o.stops[2].content.scale.x;
        const c = this.project(card.getWorldPosition(this.v.clone()));
        const wPos = card.getWorldPosition(new THREE.Vector3());
        const hh = this.screenSize(wPos, CARD.h * sc) / 2, hw = hh * (CARD.w / CARD.h) / this.aspect;
        if (Math.abs(pX - c.x) < hw && Math.abs(pY - c.y) < hh) { want = 1; hover = { kind: 'site', index: j }; }
      }
      const s0 = card.scale.x;
      card.scale.setScalar(s0 + ((1 + want * 0.06) - s0) * 0.15);
    });

    // 02 creations: each card's frame of stars flows around it
    if (o.stops[2].root.visible) o.creations.animate?.(time, dt, ambient);
    // 03 journey: the spiral flows, its rings turn, its centre line sways (only while on screen)
    if (o.stops[3].root.visible) o.sections[2].animate?.(time, dt, ambient);

    // 04 / 05: slow drift
    o.sections[3].drift?.forEach((obj) => (obj.rotation.y = 0.5 + amb * Math.sin(time * DRIFT.speed) * DRIFT.education));
    o.sections[4].drift?.forEach((obj, j) => {
      const home = obj.userData.home as { y: number; ry: number };
      obj.position.y = home.y + amb * Math.sin(time * DRIFT.speed + j * 2.1) * DRIFT.rest;
      obj.rotation.y = home.ry + amb * Math.sin(time * DRIFT.speed * 0.7 + j) * 0.05;
    });
    o.scene.updateMatrixWorld();

    // pinned labels for sections 02–05
    o.sections.forEach((s, j) => {
      const k = j + 1, a = frame.textAlpha[k];
      if (a < 0.01) return;
      for (const an of s.anchors) {
        const c = this.project(this.worldOf(an.obj, an.local));
        if (c.behind) continue;
        const hot = !!(hover && an.target && hover.kind === an.target.kind && hover.index === an.target.index);
        labels.push({ key: an.key, kind: an.kind, text: an.text, sub: an.sub, tag: an.tag, x: c.x, y: c.y, o: a, hot, target: an.target });
      }
    });

    // 06 ending: the frame's dots settle into place as the camera arrives (and scatter again going back up)
    const away = Math.max(0, LAST_STOP - e);
    const spread = this.reducedMotion ? 0 : sstep([0, 0.85], away) * ENDING_FRAME.gather;
    for (const m of o.ending.materials) {
      m.uniforms.uExpand.value = spread;
      m.uniforms.uTwinkle.value = 0.4;
    }
    frame.centerHot = false;

    // hyperdrive streaks: strongest in the middle of a move, none at rest
    // (raised to a power so the early, holdable stages only hint at the warp)
    const moving = e >= LAST_STOP || this.reducedMotion ? 0 : Math.pow(Math.sin(Math.PI * (e - Math.floor(e))), 2.2);
    o.warp.visible = moving > 0.01;
    o.warp.position.set(0, 0, camZ - 20);
    const wm = o.warp.material as WarpMaterial;
    wm.uniforms.uTime.value = time;
    wm.uniforms.uSpeed.value = WARP.speed;
    wm.uniforms.uStretch.value = 1 + 12 * moving;
    wm.uniforms.uAlpha.value = 0.32 * moving;

    frame.labels = labels;
    frame.hover = hover;
  }
}
