import { useEffect, useRef } from 'react';
import { INTRO_ANIM } from '../config/overview';
import { INTRO, JOURNEY, SECTIONS, TECH, TECH_GROUPS, type TechGroup } from '../content/areas';
import { LOGOS } from '../content/assets';
import { frame, onFrame, type ScreenLabel } from '../state/frame';
import type { Actions } from './Overlay';
import css from './Overlay.module.css';

const pad = (n: number) => String(n).padStart(2, '0');
const touch = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
const name = (slug: string) => LOGOS[slug]?.title ?? slug;
const groups = Object.keys(TECH_GROUPS) as TechGroup[];

function TechList() {
  return (
    <dl className={css.techList}>
      {groups.map((g) => {
        const items = TECH.filter((t) => t.group === g);
        return (
          <div key={g}>
            <dt>{TECH_GROUPS[g].title}<span>{pad(items.length)}</span></dt>
            <dd>{items.map((t, i) => <span key={t.slug}>{i ? ' · ' : ''}{name(t.slug)}{t.tag && <small>{t.tag}</small>}</span>)}</dd>
          </div>
        );
      })}
    </dl>
  );
}
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const ease = (x: number) => x * x * (3 - 2 * x);

// The subtitle leaves the way the name does: the first notch loosens it, then its letters drop out one by
// one over the next notches, each at its own moment and drifting its own way (driven by the same progress).
const LINE = [...INTRO.line].map((ch, i) => {
  const h = (n: number) => { const x = Math.sin((i + 1) * 12.9898 + n * 78.233) * 43758.5453; return x - Math.floor(x); };
  const a = h(1) * Math.PI * 2, d = 10 + h(2) * 26;
  return { ch, at: 0.12 + h(3) * (INTRO_ANIM.lineSpan - 0.12 - INTRO_ANIM.lineSoft), dx: Math.cos(a) * d, dy: Math.sin(a) * d * 0.6 - 6, jx: (h(4) - 0.5) * 3, jy: (h(5) - 0.5) * 3 };
});
function placeLine(spans: (HTMLSpanElement | null)[], prog: number) {
  const loose = ease(clamp(prog / 0.17));
  spans.forEach((el, i) => {
    if (!el) return;
    const l = LINE[i], q = ease(clamp((prog - l.at) / INTRO_ANIM.lineSoft));
    el.style.opacity = String((1 - q) * (1 - 0.22 * loose));
    el.style.transform = `translate(${(l.jx * loose + l.dx * q).toFixed(2)}px, ${(l.jy * loose + l.dy * q).toFixed(2)}px)`;
    el.style.filter = q > 0.01 ? `blur(${(q * 2.5).toFixed(2)}px)` : '';
  });
}

/** The intro line, the five section texts, and labels pinned to 3D objects. The ending is overlay/Ending.tsx. */
export function OverviewLayer({ actions }: { actions: Actions }) {
  const techSheet = useRef<HTMLDialogElement>(null);
  const intro = useRef<HTMLDivElement>(null);
  const hint = useRef<HTMLParagraphElement>(null);
  const letters = useRef<(HTMLSpanElement | null)[]>([]);
  const blocks = useRef<(HTMLElement | null)[]>([]);
  const pins = useRef<HTMLDivElement>(null);
  const pool = useRef(new Map<string, HTMLButtonElement>());
  const act = useRef(actions);
  act.current = actions;

  useEffect(() => onFrame(() => {
    const a0 = frame.textAlpha[0];
    if (intro.current) {
      intro.current.style.opacity = String(a0 * frame.introLine);
      // sits under the name's real bottom edge (OverviewDirector setSize); CSS top is the fallback
      if (frame.introLineTop >= 0) intro.current.style.top = `${frame.introLineTop.toFixed(1)}px`;
    }
    if (hint.current) hint.current.style.opacity = String(a0 * frame.introLine * 0.7 * (1 - ease(clamp(frame.introProg / 0.17))));
    if (a0 > 0.001) placeLine(letters.current, frame.introProg);
    blocks.current.forEach((el, j) => {
      if (!el) return;
      const k = j + 1, a = frame.textAlpha[k], d = frame.textShift[k];
      el.style.opacity = String(a);
      el.style.visibility = a > 0.01 ? 'visible' : 'hidden';
      el.style.translate = `0 ${(-d * 8).toFixed(2)}vh`;
    });
    if (pins.current) place(pins.current, pool.current, frame.labels, act.current);
  }), []);

  return (
    <>
      <div ref={intro} className={css.intro}>
        <h1 className="sr-only">{INTRO.name}</h1>
        <p aria-label={INTRO.line}>{LINE.map((l, i) => (l.ch === ' ' ? ' ' : <span key={i} ref={(el) => (letters.current[i] = el)} className={css.ch} aria-hidden="true">{l.ch}</span>))}</p>
      </div>
      <p ref={hint} className={css.hint} aria-hidden="true">{touch ? 'Swipe up' : 'Scroll'}</p>
      {SECTIONS.map((s, j) => (
        <section key={s.id} id={s.id} ref={(el) => (blocks.current[j] = el)} className={css.text} aria-labelledby={`h-${s.id}`}>
          <p className={css.eyebrow}>{pad(j + 1)} · {s.label}</p>
          <h2 id={`h-${s.id}`}>{s.title}</h2>
          <p>{s.line}{s.id === 'tech' && (touch ? ' Tap a logo for its name.' : ' Hover a logo for its name.')}</p>
          {s.id === 'tech' && (
            <>
              <TechList />
              <button type="button" className={css.techMore} aria-haspopup="dialog" onClick={() => techSheet.current?.showModal()}>
                List all {TECH.length}
              </button>
            </>
          )}
        </section>
      ))}
      <dialog ref={techSheet} className={css.techSheet} role="dialog" aria-labelledby="tech-sheet-title"
        onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
        <div className={css.sheetBody}>
          <header><h2 id="tech-sheet-title">Tech stack</h2><button type="button" onClick={() => techSheet.current?.close()}>Close</button></header>
          <TechList />
        </div>
      </dialog>
      <div ref={pins} className={css.labels} />
    </>
  );
}

// Labels are pooled DOM nodes, moved every frame. Clickable ones are real buttons (keyboard reachable).
function place(root: HTMLDivElement, pool: Map<string, HTMLButtonElement>, labels: ScreenLabel[], actions: Actions) {
  const seen = new Set<string>();
  for (const l of labels) {
    let el = pool.get(l.key);
    if (!el) {
      el = document.createElement('button');
      el.type = 'button';
      el.className = `${css.label} ${css[l.kind] ?? ''}`;
      el.innerHTML = `<b></b>${l.sub ? '<small></small>' : ''}`;
      el.querySelector('b')!.textContent = l.text;
      if (l.tag) el.querySelector('b')!.insertAdjacentHTML('beforeend', `<i>${l.tag}</i>`);
      if (l.kind === 'year' && l.target) {
        const milestone = JOURNEY[l.target.index];
        const employer = document.createElement('span');
        employer.className = css.employer;
        employer.textContent = ' · ' + milestone.org;
        el.querySelector('small')!.append(milestone.when, employer);
      } else if (l.sub) el.querySelector('small')!.textContent = l.sub;
      if (l.kind === 'edu' && l.tag) { const i = el.querySelector('i')!; el.prepend(i); }
      const t = l.target;
      if (t) {
        el.dataset.click = '';
        el.onclick = () => (t.kind === 'sphere' ? actions.goTo(t.index + 1) : actions.open(t));
      } else el.tabIndex = -1;
      root.appendChild(el);
      pool.set(l.key, el);
    }
    el.style.left = `${l.x * 100}%`;
    el.style.top = `${l.y * 100}%`;
    el.style.opacity = String(l.o);
    el.style.visibility = l.o > 0.02 ? 'visible' : 'hidden';
    el.classList.toggle(css.hot, l.hot);
    seen.add(l.key);
  }
  pool.forEach((el, key) => { if (!seen.has(key)) el.style.visibility = 'hidden'; });
}
