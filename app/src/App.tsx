import { useEffect, useMemo, useRef, useState } from 'react';
import { Fallback } from './a11y/Fallback';
import { STOP_IDS } from './config/overview';
import { loadImages, type Images } from './content/assets';
import type { Pointer } from './overview/OverviewDirector';
import { Overlay, type Actions } from './overlay/Overlay';
import { detectEnvironment, supportsWebGL } from './perf/quality';
import { Stage } from './scene/Stage';
import { OverviewScroll } from './scroll/OverviewScroll';
import { frame, getDiscrete, setDiscrete, subscribeDiscrete } from './state/frame';

export function App() {
  const env = useMemo(detectEnvironment, []);
  const staticMode = useMemo(() => !supportsWebGL() || new URLSearchParams(location.search).has('static'), []);
  const [images, setImages] = useState<Images | null>(null);
  const [error, setError] = useState<string | null>(null);
  const scroll = useMemo(() => (staticMode ? null : new OverviewScroll({ reducedMotion: env.reducedMotion })), [env, staticMode]);
  const pointer = useRef<Pointer>({ x: 0, y: 0, on: false });

  const actions = useMemo<Actions>(() => ({
    goTo: (k) => { setDiscrete({ detail: null }); scroll?.goTo(k); },
    open: (t) => setDiscrete({ detail: t }),
    closeDetail: () => setDiscrete({ detail: null }),
    openContact: () => setDiscrete({ contactOpen: true }),
    closeContact: () => setDiscrete({ contactOpen: false }),
  }), [scroll]);

  useEffect(() => {
    if (staticMode) return;
    loadImages().then(setImages).catch((e: Error) => setError(e.message));
  }, [staticMode]);

  useEffect(() => {
    if (!scroll || !images) return;
    scroll.attach();
    if (import.meta.env.DEV) Object.assign(window, { __scroll: scroll, __frame: frame });
    return () => scroll.dispose();
  }, [scroll, images]);

  useEffect(() => {
    if (!scroll) return;
    const onKey = (e: KeyboardEvent) => {
      const d = getDiscrete();
      if (e.key === 'Escape') { if (d.contactOpen) actions.closeContact(); else if (d.detail) actions.closeDetail(); return; }
      if (d.contactOpen || (e.target as HTMLElement).closest?.('input, textarea')) return;
      if (/^[1-5]$/.test(e.key)) actions.goTo(Number(e.key));
    };
    const setPointer = (e: PointerEvent) => (pointer.current = { x: (e.clientX / innerWidth) * 2 - 1, y: -((e.clientY / innerHeight) * 2 - 1), on: true });
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      setPointer(e);
      const overUi = (e.target as HTMLElement).closest?.('button, a, [role="dialog"], details');
      document.body.style.cursor = !overUi && (frame.hover || frame.centerHot) ? 'pointer' : '';
    };
    const onLeave = () => (pointer.current = { ...pointer.current, on: false });
    // a click (or tap) on the canvas opens whatever is under the pointer
    const activate = () => {
      const h = frame.hover;
      if (frame.centerHot) actions.openContact();
      else if (h?.kind === 'sphere') actions.goTo(h.index + 1);
      else if (h) actions.open(h);
      else if (getDiscrete().detail) actions.closeDetail();
    };
    // Taps (and clicks without a prior move) have no hover yet: aim the pointer at the click,
    // wait two frames so the scene has picked what is under it, then act.
    const onClick = (e: PointerEvent | MouseEvent) => {
      if ((e.target as HTMLElement).closest('button, a, [role="dialog"], details') || getDiscrete().contactOpen) return;
      const mouse = !('pointerType' in e) || e.pointerType === 'mouse' || e.pointerType === '';
      setPointer(e as PointerEvent);
      requestAnimationFrame(() => requestAnimationFrame(() => {
        activate();
        if (!mouse) pointer.current = { ...pointer.current, on: false };
      }));
    };
    addEventListener('keydown', onKey);
    addEventListener('pointermove', onMove);
    document.addEventListener('pointerleave', onLeave);
    addEventListener('click', onClick);
    return () => {
      removeEventListener('keydown', onKey);
      removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
      removeEventListener('click', onClick);
    };
  }, [scroll, actions]);

  // the address bar follows the section, so a recruiter can share a link to one of them
  useEffect(() => {
    let last = getDiscrete().stop;
    return subscribeDiscrete(() => {
      const { stop } = getDiscrete();
      if (stop === last) return;
      last = stop;
      history.replaceState(null, '', stop > 0 ? `#${STOP_IDS[stop]}` : location.pathname + location.search);
    });
  }, []);

  if (staticMode || error) return <Fallback />;
  // blank while loading; the name is for screen readers only
  if (!images || !scroll) return <div className="loading" role="status"><span className="sr-only">Loading John Hope Dawa's portfolio</span></div>;
  return (
    <>
      <Stage images={images} scroll={scroll} pointScale={env.quality.pointScale} dprCap={env.quality.dprCap} reducedMotion={env.reducedMotion} pointer={pointer} />
      <Overlay actions={actions} />
    </>
  );
}
