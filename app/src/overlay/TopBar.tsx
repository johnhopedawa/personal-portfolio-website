import { useState } from 'react';
import { SECTIONS } from '../content/areas';
import { NameMark } from './NameMark';
import type { Actions } from './Overlay';
import css from './Overlay.module.css';

const pad = (n: number) => String(n).padStart(2, '0');
const SHORT: Record<string, string> = { 'Tech Stack': 'Tech', 'The Rest of Me': 'Rest of Me' };

/** Secondary navigation: scroll is primary, this jumps. Collapses to one menu button on phones. */
export function TopBar({ stop, actions }: { stop: number; actions: Actions }) {
  const [open, setOpen] = useState(false);
  const go = (k: number) => { setOpen(false); actions.goTo(k); };
  const items = [...SECTIONS.map((s, j) => ({ k: j + 1, text: `${pad(j + 1)} ${SHORT[s.label] ?? s.label}` }))];
  const current = stop >= 1 && stop <= SECTIONS.length ? `${pad(stop)} / ${pad(SECTIONS.length)} ${SHORT[SECTIONS[stop - 1].label] ?? SECTIONS[stop - 1].label}` : 'Sections';
  return (
    <header className={css.bar}>
      <button className={`${css.mark} ${stop === 0 ? css.markHidden : ''}`} onClick={() => go(0)} aria-label="John Hope Dawa, back to the start" aria-hidden={stop === 0 || undefined} tabIndex={stop === 0 ? -1 : undefined}><NameMark /></button>
      <div>
        <nav aria-label="Sections">
          {items.map((it) => (
            <button key={it.k} className={stop === it.k ? css.on : ''} aria-current={stop === it.k ? 'true' : undefined} onClick={() => go(it.k)}>{it.text}</button>
          ))}
          <button className={css.contactBtn} onClick={actions.openContact}>Contact</button>
        </nav>
        <button className={css.menuBtn} aria-expanded={open} onClick={() => setOpen(!open)}>{current} ▾</button>
        <button className={`${css.menuBtn} ${css.contactBtn}`} onClick={actions.openContact}>Contact</button>
        {open && (
          <div className={css.menu}>
            {items.map((it) => <button key={it.k} className={stop === it.k ? css.on : ''} onClick={() => go(it.k)}>{it.text}</button>)}
          </div>
        )}
      </div>
    </header>
  );
}
