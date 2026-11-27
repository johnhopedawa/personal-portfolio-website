import { useEffect, useRef } from 'react';
import { LAST_STOP, STOP_IDS } from '../config/overview';
import { SECTIONS } from '../content/areas';
import { frame, onFrame } from '../state/frame';
import css from './Overlay.module.css';

const NAMES = ['Start', ...SECTIONS.map((s) => s.label), 'Contact'];

/** A dotted rail on the right edge: one tick per stop, a glint that follows the camera. */
export function ProgressRail({ stop, goTo }: { stop: number; goTo: (k: number) => void }) {
  const glint = useRef<HTMLSpanElement>(null);
  useEffect(() => onFrame(() => {
    if (glint.current) glint.current.style.top = `${(frame.e / LAST_STOP) * 100}%`;
  }), []);
  return (
    <div className={css.rail} aria-label="Progress">
      {STOP_IDS.map((id, k) => (
        <button key={id} className={k === LAST_STOP ? css.sphereTick : ''} style={{ top: `${(k / LAST_STOP) * 100}%` }} aria-label={NAMES[k]} aria-current={stop === k ? 'true' : undefined} title={NAMES[k]} onClick={() => goTo(k)} />
      ))}
      <span ref={glint} className={css.glint} aria-hidden="true" />
    </div>
  );
}
