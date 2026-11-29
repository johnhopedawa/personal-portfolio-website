import { LAST_STOP, PATH, SCROLL, STAGES } from '../config/overview';
import { getDiscrete } from '../state/frame';
import { camE, pOfE } from './stageCurve';

// Owns the scroll position (BRIEF 3H: one place decides scroll progress).
// Wheel: the transition is scrubbed. Each wheel tick plays one fixed slice of it (SCROLL.ticksPerStop
// slices per page, one per stage in config STAGES), and the last slice lands on the page. Slices are
// fixed-length, so speed never depends on how hard the visitor scrolls. Landing on a page locks input
// for a moment and spends the rest of that wheel gesture, so fast scrolling can't run on into the next page.
// Stopping part way: near the page you came from (the first notches) the transition holds where you
// stopped. The notch that leaves that zone commits it: the rest plays as one continuous move straight
// into the page ahead (or back home when reversing), so there is no pause and no one is stuck mid-warp.
// Swipes, keys and the nav play a whole stop at once.
//
// The page still really scrolls (a tall spacer), so the scrollbar and #section links keep working.
// The page position mirrors P; dragging the scrollbar moves P and settles on the nearest stop.
//
// Moves are timed in camera space: the director rests the camera while P is outside the travel
// window of a span, so a move only plays the visible part (k + t0 → k + t1) and lands on the stop
// the instant the camera arrives. No dead time before or after the animation.
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const NAV_KEYS: Record<string, number> = { ArrowDown: 1, PageDown: 1, ' ': 1, ArrowUp: -1, PageUp: -1 };

type Move = { from: number; to: number; start: number; dur: number; flow?: boolean }; // flow: already moving, so ease out only
type Scrub = { from: number; to: number; start: number; dur: number; dir: number }; // in U: whole stops + progress through the transition

export class OverviewScroll {
  private spacer: HTMLDivElement | null = null;
  private P = 0; // position in stops (0 intro … LAST_STOP contact ending)
  private home = 0; // the last page P sat exactly on
  private move: Move | null = null;
  private lockedUntil = 0; // input is ignored until this time (move end + cooldown)
  private ourY = -1; // the last page position we wrote, so our own writes aren't read back as input
  private lastNativeAt = 0; // last time the page was scrolled by something else (scrollbar drag)
  private lastWheelAt = 0;
  private lastWheelDelta = 0;
  private gestureUsed = false; // this wheel gesture already landed on a page
  private scrub: Scrub | null = null;
  private accum = 0; // wheel delta not yet counted as a tick
  private burst: { t: number; d: number }[] = []; // recent wheel deltas, to spot a fast scroll
  private lastTickAt = 0;
  private nativeDirty = false; // the scrollbar moved the page and it hasn't settled yet
  private swipe: { startY: number; used: boolean } | null = null;
  private held = false; // pointer down (scrollbar drag): never snap under it
  constructor(private opts: { reducedMotion: boolean }) {}

  private get stopPx() {
    return innerHeight * SCROLL.perStop;
  }
  private get t() {
    return this.opts.reducedMotion ? PATH.travelReduced : PATH.travel;
  }

  attach() {
    // the browser must not restore the old scroll position on refresh; the page decides where to start
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    const spacer = document.createElement('div');
    spacer.setAttribute('aria-hidden', 'true');
    spacer.style.cssText = 'position:relative;width:1px;pointer-events:none;';
    document.body.prepend(spacer);
    this.spacer = spacer;
    this.resize();
    addEventListener('resize', this.resize);
    addEventListener('wheel', this.onWheel, { passive: false });
    addEventListener('keydown', this.onKey);
    addEventListener('touchstart', this.onTouchStart, { passive: true });
    addEventListener('touchmove', this.onTouchMove, { passive: false });
    addEventListener('touchend', this.onTouchEnd, { passive: true });
    addEventListener('touchcancel', this.onTouchEnd, { passive: true });
    addEventListener('pointerdown', this.hold);
    addEventListener('pointerup', this.release);
    addEventListener('pointercancel', this.release);
    // A shared link (#creations) opens on that section. A refresh always starts from the beginning:
    // the address bar follows the section while scrolling, so without this a refresh would reopen
    // wherever the visitor last was.
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    const reload = nav?.type === 'reload';
    if (reload && location.hash) history.replaceState(null, '', location.pathname + location.search);
    const at = !reload && location.hash ? this.stopForHash(location.hash.slice(1)) : -1;
    if (at > 0) this.goTo(at, true);
    else this.P = 0;
    this.writeY();
  }

  dispose() {
    removeEventListener('resize', this.resize);
    removeEventListener('wheel', this.onWheel);
    removeEventListener('keydown', this.onKey);
    removeEventListener('touchstart', this.onTouchStart);
    removeEventListener('touchmove', this.onTouchMove);
    removeEventListener('touchend', this.onTouchEnd);
    removeEventListener('touchcancel', this.onTouchEnd);
    removeEventListener('pointerdown', this.hold);
    removeEventListener('pointerup', this.release);
    removeEventListener('pointercancel', this.release);
    this.spacer?.remove();
  }

  private stopForHash = (id: string) => ['intro', 'tech', 'creations', 'journey', 'education', 'rest', 'contact'].indexOf(id);
  private hold = () => (this.held = true);
  private release = () => (this.held = false);

  private resize = () => {
    if (this.spacer) this.spacer.style.height = `${LAST_STOP * this.stopPx + innerHeight}px`;
    this.writeY();
  };

  /** Input inside an open dialog (contact, a detail card) scrolls that dialog, not the site. */
  private inDialog(target: EventTarget | null) {
    return getDiscrete().contactOpen || !!(target as HTMLElement | null)?.closest?.('[role="dialog"], details, input, textarea, select');
  }

  private onWheel = (e: WheelEvent) => {
    if (e.ctrlKey || this.inDialog(e.target)) return; // ctrl+wheel is pinch-zoom
    e.preventDefault();
    const d = (Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : 0) * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1);
    const now = performance.now(), mag = Math.abs(d);
    // A new gesture starts after a pause, or when the delta jumps up (a fresh flick on top of a
    // decaying trackpad momentum tail).
    const fresh = now - this.lastWheelAt > SCROLL.gestureGapMs || mag > this.lastWheelDelta * SCROLL.momentumRise;
    this.lastWheelAt = now;
    this.lastWheelDelta = mag;
    if (fresh) { this.gestureUsed = false; this.accum = 0; }
    if (now < this.lockedUntil) this.gestureUsed = true; // input during a lock is spent, not queued
    if (mag < SCROLL.wheelThreshold || this.gestureUsed || this.move) return;
    // A fast scroll means "take me to the next page now". The browser delivers a fast spin as a quick
    // burst of events that the tick gate below would merge into one or two notches (which only hold),
    // so measure the burst itself: enough wheel travel in a short window commits straight to the page
    // ahead in one quick move. The rest of the spin is spent, so it never runs past one page.
    this.burst = this.burst.filter((b) => now - b.t < SCROLL.fastWindowMs && Math.sign(b.d) === Math.sign(d));
    this.burst.push({ t: now, d });
    if (!this.opts.reducedMotion && Math.abs(this.burst.reduce((s, b) => s + b.d, 0)) >= SCROLL.fastPx) {
      this.burst = [];
      this.commit(Math.sign(d), SCROLL.fastPerStop);
      return;
    }
    if (Math.sign(d) !== Math.sign(this.accum)) this.accum = 0;
    this.accum += d;
    if (Math.abs(this.accum) < SCROLL.tickPx || now - this.lastTickAt < SCROLL.minTickGapMs) return;
    this.accum = 0; // a big delta is still one tick
    this.lastTickAt = now;
    if (this.opts.reducedMotion) { if (this.step(Math.sign(d))) this.gestureUsed = true; }
    else this.scrubTick(Math.sign(d));
  };

  /** One wheel tick: advance the transition's progress one even slice (1/ticksPerStop). The slice that lands on a page locks input. */
  private scrubTick(dir: number) {
    const now = performance.now(), N = SCROLL.ticksPerStop;
    const cur = this.scrub ? this.scrubAt(now) : this.uOf(this.P);
    const base = this.scrub && now - this.scrub.start < this.scrub.dur ? this.scrub.to : cur;
    // next slice boundary in that direction (from between boundaries, the nearest one ahead)
    const slot = dir > 0 ? Math.floor(base * N + 1e-6) + 1 : Math.ceil(base * N - 1e-6) - 1;
    const to = clamp(slot / N, 0, LAST_STOP);
    if (Math.abs(to - base) < 1e-6) return;
    const landing = Math.abs(to - Math.round(to)) < 1e-6;
    if (!landing && Math.abs(camE(this.pOfU(to), this.opts.reducedMotion) - this.home) > STAGES.holdNear + 1e-6) {
      // this notch leaves the hold zone: the transition is committed, so it flows straight on into the
      // page ahead (or back home) in one continuous move, with no stop at the notch and no idle wait
      this.commit(dir, SCROLL.finishPerStop, to);
      return;
    }
    this.slide(cur, to, dir, SCROLL.sliceDuration * 1000);
  }
  /** Flow straight on to the page ahead in `dir` (from `at`, or from where the transition is now), in one move. */
  private commit(dir: number, perStop: number, at = this.scrub ? this.scrub.to : this.uOf(this.P)) {
    const target = clamp(dir > 0 ? Math.floor(at + 1e-6) + 1 : Math.ceil(at - 1e-6) - 1, 0, LAST_STOP);
    this.gestureUsed = true;
    if (target === this.e()) return;
    this.start(target, Math.abs(target - this.e()) * perStop, true);
  }
  private slide(from: number, to: number, dir: number, dur: number) {
    const now = performance.now();
    this.scrub = { from, to, start: now, dur, dir };
    if (Math.abs(to - Math.round(to)) < 1e-6) {
      this.lockedUntil = now + dur + SCROLL.cooldownMs;
      this.gestureUsed = true;
    }
  }
  /** Progress U (whole stops + progress through the transition) part way through the current slice. */
  private scrubAt(now: number) {
    const s = this.scrub!;
    const k = s.dur ? clamp((now - s.start) / s.dur, 0, 1) : 1;
    return s.from + (s.to - s.from) * (1 - Math.pow(1 - k, 3)); // ease-out inside the slice: answers at once, then settles
  }
  /** U (whole stops + progress through the transition) <-> P. The director turns progress into the camera's
   *  hyperdrive curve and drives every effect from it, so each slice shows real in-between states. */
  private uOf(P: number) {
    const [t0, t1] = this.t;
    const i = Math.min(LAST_STOP, Math.floor(P));
    return i + clamp((P - i - t0) / (t1 - t0), 0, 1);
  }
  private pOfU(U: number) {
    const [t0, t1] = this.t;
    const i = Math.floor(U + 1e-9), f = U - i;
    return f < 1e-6 ? i : i + t0 + (t1 - t0) * f;
  }

  private onKey = (e: KeyboardEvent) => {
    if (e.altKey || e.ctrlKey || e.metaKey || this.inDialog(e.target)) return;
    if ((e.target as HTMLElement)?.closest?.('button, a') && (e.key === ' ' || e.key === 'Enter')) return;
    let dir = NAV_KEYS[e.key];
    if (e.key === ' ' && e.shiftKey) dir = -1;
    if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      if (performance.now() >= this.lockedUntil) this.goTo(e.key === 'Home' ? 0 : LAST_STOP);
      return;
    }
    if (!dir) return;
    e.preventDefault();
    if (!e.repeat) this.step(dir);
  };

  private onTouchStart = (e: TouchEvent) => {
    this.swipe = e.touches.length === 1 && !this.inDialog(e.target)
      ? { startY: e.touches[0].clientY, used: performance.now() < this.lockedUntil }
      : null;
  };
  private onTouchMove = (e: TouchEvent) => {
    if (!this.swipe || !e.cancelable) return;
    // Keep suppressing native panning until lift, including moves after the section has landed.
    e.preventDefault();
    if (this.swipe.used) return;
    const dy = this.swipe.startY - e.touches[0].clientY;
    if (Math.abs(dy) < SCROLL.swipePx) return;
    this.swipe.used = true;
    this.step(Math.sign(dy), SCROLL.swipeDuration);
  };
  private onTouchEnd = () => (this.swipe = null);

  /** Move one stop forward (+1) or back (−1). Returns false when locked or already at an end. */
  step(dir: number, duration = SCROLL.stepDuration) {
    if (!dir || performance.now() < this.lockedUntil) return false;
    const U = this.uOf(this.P); // from part way through a scrub, go on to the page ahead (or back)
    const from = this.move ? this.move.to : U;
    const to = clamp(dir > 0 ? Math.floor(from + 1e-6) + 1 : Math.ceil(from - 1e-6) - 1, 0, LAST_STOP);
    if (to === from) return false;
    this.start(to, duration);
    return true;
  }

  /** Go to stop k: one fixed-length move however far (top bar, rail, galaxy, keys 1–5). */
  goTo(k: number, immediate = false) {
    const to = clamp(Math.round(k), 0, LAST_STOP);
    if (immediate) {
      this.move = null;
      this.scrub = null;
      this.P = to;
      this.writeY();
      return;
    }
    if (to === this.e()) return;
    this.start(to, Math.abs(to - this.e()) > 1 ? SCROLL.navDuration : SCROLL.stepDuration);
  }

  /** The camera position (in stops) for the current P, matching the director's rest/travel easing. */
  private e(P = this.P) {
    return camE(P, this.opts.reducedMotion);
  }
  /** Inverse of e(): the P that puts the camera at e. */
  private pOf(e: number) {
    return pOfE(e, this.opts.reducedMotion);
  }

  private start(to: number, seconds: number, flow = false) {
    const now = performance.now();
    const dur = this.opts.reducedMotion ? 0 : seconds * 1000;
    this.scrub = null;
    this.nativeDirty = false;
    this.move = { from: this.e(), to, start: now, dur, flow };
    this.lockedUntil = now + dur + SCROLL.cooldownMs;
    if (!dur) this.finish();
  }
  private finish() {
    if (!this.move) return;
    this.P = this.move.to;
    this.move = null;
    this.writeY();
  }

  private writeY() {
    const y = Math.round(this.P * this.stopPx);
    this.ourY = y;
    if (Math.abs(scrollY - y) > 0.5) scrollTo(0, y);
  }

  /** Called once per frame from the render loop. Returns P, the position in stops. */
  tick(_timeMs: number) {
    const now = performance.now();
    if (this.move) {
      const m = this.move;
      const u = m.dur ? clamp((now - m.start) / m.dur, 0, 1) : 1;
      if (u >= 1) this.finish();
      else if (m.flow) {
        // a committed transition finishing: leaves at once and eases only into the landing, timed in
        // camera space so the camera never pauses between the notch and the page
        this.P = this.pOf(m.from + (m.to - m.from) * (1 - (1 - u) * (1 - u)));
        this.writeY();
      } else if (Number.isInteger(m.from) && Math.abs(m.to - m.from) === 1) {
        // one stop: play P linearly through the travel window; the director's smoothstep eases it,
        // exactly as before, but the move starts and ends with the camera (no rest time either side)
        const [t0, t1] = this.t;
        const f = m.to > m.from ? t0 + (t1 - t0) * u : t1 - (t1 - t0) * u;
        this.P = Math.min(m.from, m.to) + f;
        this.writeY();
      } else {
        // a jump (or a settle from between stops): the same smoothstep over the whole camera distance,
        // so it never pauses at the stops it passes
        this.P = this.pOf(m.from + (m.to - m.from) * u * u * (3 - 2 * u));
        this.writeY();
      }
    } else if (this.scrub) {
      const sc = this.scrub;
      this.P = clamp(this.pOfU(this.scrubAt(now)), 0, LAST_STOP);
      if (now - sc.start >= sc.dur) {
        const landed = Math.abs(sc.to - Math.round(sc.to)) < 1e-6;
        if (landed) {
          this.P = Math.round(sc.to);
          this.scrub = null;
        } else if (Math.abs(this.e() - this.home) <= STAGES.holdNear + 1e-6) {
          // stopped on one of the first notches out of the page they came from: hold right here
          this.scrub = null;
        } else {
          // (safety: a slice should never end past the hold zone, since scrubTick flows those straight on)
          const target = clamp(sc.dir > 0 ? Math.ceil(sc.to) : Math.floor(sc.to), 0, LAST_STOP);
          this.start(target, Math.abs(target - this.e()) * SCROLL.finishPerStop, true);
        }
      }
      this.writeY();
    } else {
      // the scrollbar (or anything else) moved the page: follow it, then settle on the nearest stop
      const y = scrollY;
      if (Math.abs(y - this.ourY) > 1) {
        this.ourY = y;
        this.P = clamp(y / this.stopPx, 0, LAST_STOP);
        this.lastNativeAt = now;
        this.nativeDirty = true;
      } else if (this.nativeDirty && !this.held && now - this.lastNativeAt > SCROLL.snapIdleMs) {
        const stop = Math.round(this.P);
        if (Math.abs(this.P - stop) <= 1e-3) {
          this.nativeDirty = false;
          this.P = stop;
          this.writeY();
        } else {
          this.start(stop, SCROLL.stepDuration);
        }
      }
    }
    // the page the visitor is on (or last landed on), which a part-way transition holds near
    if (Math.abs(this.P - Math.round(this.P)) < 1e-6) this.home = Math.round(this.P);
    return clamp(this.P, 0, LAST_STOP);
  }
}
