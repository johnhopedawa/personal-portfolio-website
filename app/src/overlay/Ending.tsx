import { useEffect, useRef } from 'react';
import { LAST_STOP } from '../config/overview';
import { ENDING } from '../content/contact';
import { ENDING_FRAME } from '../overview/ending';
import { frame, onFrame } from '../state/frame';
import css from './Ending.module.css';

/** The closing screen: contact details, crisp, inside the dotted frame (overview/ending.ts). */
export function Ending({ goTo }: { goTo: (stop: number) => void }) {
  const root = useRef<HTMLElement>(null);
  useEffect(() => onFrame(() => {
    const el = root.current;
    if (!el) return;
    const a = frame.textAlpha[LAST_STOP];
    el.style.opacity = String(a);
    el.style.visibility = a > 0.01 ? 'visible' : 'hidden';
    el.style.translate = `0 ${(-frame.textShift[LAST_STOP] * 6).toFixed(2)}vh`;
  }), []);

  // the HTML box matches the dotted frame: the same share of the screen, the same aspect cap
  const style = {
    '--fw': ENDING_FRAME.landscape.w, '--fh': ENDING_FRAME.landscape.h, '--fa': ENDING_FRAME.landscape.maxAspect,
    '--pw': ENDING_FRAME.portrait.w, '--ph': ENDING_FRAME.portrait.h, '--pa': ENDING_FRAME.portrait.maxAspect,
  } as React.CSSProperties;

  return (
    <section ref={root} id="contact" className={css.ending} style={style} aria-labelledby="ending-title">
      <div className={css.box}>
        <h2 id="ending-title" className={css.eyebrow}>{ENDING.eyebrow}</h2>
        <a className={css.email} href={ENDING.email.href}>{ENDING.email.value}</a>
        <p className={css.links}>
          or find me on{' '}
          {ENDING.links.map((l, i) => (
            <span key={l.label}>{i ? ' and ' : ''}<a href={l.href} target="_blank" rel="noreferrer">{l.label}</a></span>
          ))}
        </p>
      </div>
      <footer className={css.foot}>
        <span>{ENDING.owner}</span>
        <span>{ENDING.company.label} · <a href={ENDING.company.href}>{ENDING.company.value}</a></span>
        <button type="button" onClick={() => goTo(0)}>{ENDING.back} ↑</button>
      </footer>
    </section>
  );
}
