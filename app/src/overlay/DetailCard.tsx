import { useEffect, useRef } from 'react';
import { EDUCATION, JOURNEY, PHOTOS, SITES, TECH, TECH_GROUPS } from '../content/areas';
import { LOGOS } from '../content/assets';
import type { Target } from '../state/frame';
import css from './Overlay.module.css';

/** The detail that used to need a page of its own: opened by clicking an item, scroll stays live. */
export function DetailCard({ target, onClose }: { target: Target; onClose: () => void }) {
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => close.current?.focus({ preventScroll: true }), [target]);
  const body = content(target);
  if (!body) return null;
  return (
    <section className={css.card} role="dialog" aria-labelledby="detail-title">
      <button ref={close} className={css.close} onClick={onClose} aria-label="Close">×</button>
      {body}
    </section>
  );
}

function content(t: Target) {
  if (t.kind === 'tech') {
    const it = TECH[t.index];
    if (!it) return null;
    const g = TECH_GROUPS[it.group];
    return (<><p className={css.eyebrow}>Tech Stack · {g.title}{it.tag ? ` · ${it.tag}` : ''}</p><h3 id="detail-title">{LOGOS[it.slug]?.title ?? it.slug}</h3><p>{g.body}</p></>);
  }
  if (t.kind === 'site') {
    const s = SITES[t.index];
    if (!s) return null;
    return (<><p className={css.eyebrow}>Creations · {s.tag}</p><h3 id="detail-title">{s.title}</h3><p>{s.body}</p>{s.stack && <p className={css.meta}>{s.stack}</p>}{s.href && <a href={s.href} target="_blank" rel="noreferrer">Visit {s.title} ↗</a>}</>);
  }
  if (t.kind === 'year') {
    const m = JOURNEY[t.index];
    if (!m) return null;
    return (<><p className={css.eyebrow}>Journey · {m.when}{m.era === 'upcoming' ? ' · upcoming' : ''}</p><h3 id="detail-title">{m.title}</h3><p>{m.org}</p></>);
  }
  if (t.kind === 'edu') {
    const e = EDUCATION[t.index];
    if (!e) return null;
    return (<><p className={css.eyebrow}>Education · {e.status}</p><h3 id="detail-title">{e.title}</h3><p>{e.body}</p></>);
  }
  if (t.kind === 'photo') {
    const p = PHOTOS[t.index];
    if (!p) return null;
    return (<><p className={css.eyebrow}>The Rest of Me{p.placeholder ? ' · placeholder' : ''}</p><h3 id="detail-title">{p.title}</h3><p>{p.body}</p></>);
  }
  return null;
}
