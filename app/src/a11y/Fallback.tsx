import { EDUCATION, INTRO, JOURNEY, PHOTOS, SECTIONS, SITES, TECH, TECH_GROUPS, type TechGroup } from '../content/areas';
import { LOGOS } from '../content/assets';
import { CONTACT, ENDING } from '../content/contact';
import css from './Fallback.module.css';

const heading = (id: string) => SECTIONS.find((s) => s.id === id)!;

// Shown when WebGL is unavailable (or with ?static): the same seven stops as plain, semantic HTML.
export function Fallback() {
  const groups = Object.keys(TECH_GROUPS) as TechGroup[];
  return (
    <main className={css.page}>
      <header>
        <h1>{INTRO.name}</h1>
        <p>{INTRO.line}</p>
      </header>
      <section aria-labelledby="h-tech">
        <h2 id="h-tech">{heading('tech').label}</h2>
        {groups.map((g) => (
          <div key={g}><h3>{TECH_GROUPS[g].title}</h3><p>{TECH.filter((t) => t.group === g).map((t) => (LOGOS[t.slug]?.title ?? t.slug) + (t.tag ? ` (${t.tag})` : '')).join(' · ')}</p></div>
        ))}
      </section>
      <section aria-labelledby="h-creations">
        <h2 id="h-creations">{heading('creations').label}</h2>
        {SITES.map((s) => <div key={s.title}><h3>{s.href ? <a href={s.href}>{s.title}</a> : s.title} <small>{s.tag}</small></h3><p>{s.body}</p></div>)}
      </section>
      <section aria-labelledby="h-journey">
        <h2 id="h-journey">{heading('journey').label}</h2>
        <ol>{JOURNEY.map((s) => <li key={s.when}><b>{s.when}</b> {s.title}, {s.org}{s.era === 'upcoming' ? ' (upcoming)' : ''}</li>)}</ol>
      </section>
      <section aria-labelledby="h-education">
        <h2 id="h-education">{heading('education').label}</h2>
        {EDUCATION.map((s) => <div key={s.title}><h3>{s.title} <small>{s.status}</small></h3><p>{s.body}</p></div>)}
      </section>
      <section aria-labelledby="h-rest">
        <h2 id="h-rest">{heading('rest').label}</h2>
        {PHOTOS.map((s) => <div key={s.title}><h3>{s.title}</h3><p>{s.body}</p></div>)}
      </section>
      <section aria-labelledby="h-contact">
        <h2 id="h-contact">Contact</h2>
        <dl>{CONTACT.map((c) => <div key={c.label}><dt>{c.label}</dt><dd>{c.href ? <a href={c.href}>{c.value}</a> : c.value}</dd></div>)}<div><dt>{ENDING.company.label}</dt><dd><a href={ENDING.company.href}>{ENDING.company.value}</a></dd></div></dl>
      </section>
    </main>
  );
}
