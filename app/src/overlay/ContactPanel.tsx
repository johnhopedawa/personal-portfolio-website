import { useEffect, useRef } from 'react';
import { CONTACT } from '../content/contact';
import css from './Overlay.module.css';

export function ContactPanel({ onClose }: { onClose: () => void }) {
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => close.current?.focus(), []);
  return (
    <div className={css.contactBackdrop} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className={css.contact} role="dialog" aria-modal="true" aria-labelledby="contact-title">
        <h2 id="contact-title">Contact</h2>
        <dl>
          {CONTACT.map((c) => (
            <div key={c.label}>
              <dt>{c.label}</dt>
              <dd>{c.href ? <a href={c.href} target={c.href.startsWith('http') ? '_blank' : undefined} rel="noreferrer">{c.value}</a> : c.value}</dd>
            </div>
          ))}
        </dl>
        <button ref={close} onClick={onClose}>Close</button>
      </section>
    </div>
  );
}
