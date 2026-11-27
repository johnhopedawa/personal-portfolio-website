# Portfolio app

The site behind johnhopedawa.com. It is fully static and calls no APIs.

```
npm install
npm run dev        # http://localhost:5173
```

One continuous scroll through seven stops: name intro → 01 Tech Stack → 02 Creations → 03 Journey → 04 Education → 05 The Rest of Me → a minimal contact ending (`content/contact.ts` `ENDING`). Each section shows everything on one screen; clicking an item opens a detail card.

Useful URL flags: `?static` shows the no-WebGL page, `?reduced` forces reduced motion, `?tier=low` uses fewer dots. `#tech`, `#creations`… open on that section.

Controls: scroll or swipe (it settles on the nearest section), keys 1–5 jump to a section, the top bar and the dots on the right jump anywhere, Esc closes a card.

## Where things live

| Folder | What it owns |
| --- | --- |
| `src/config/` | Everything tunable: the camera path, fades, snap and section layout (`overview.ts`), galaxy layout (`layout.ts`), galaxy motion (`motion.ts`), point budgets (`perf.ts`) |
| `src/content/` | All text and lists. `areas.ts` is the file to edit for content |
| `src/scroll/` | `OverviewScroll.ts`: page scroll → position in stops, soft snap, jumps |
| `src/overview/` | The scene: `buildOverview`, the floating `techField`, the other `sections`, the closing `ending` (dotted frame; its HTML is `overlay/Ending.tsx`), and `OverviewDirector` (applies the scroll position every frame) |
| `src/particles/` | Dot shader, procedural shapes, image/logo/text sampling |
| `src/scene/` | `Stage` (R3F canvas and the single frame loop), `hubLayout` (responsive galaxy positions) |
| `src/overlay/` | Readable HTML: section text, labels, detail card, top bar, progress rail, contact |
| `src/a11y/` | No-WebGL fallback |

Adding tech: put the Simple Icons SVG in `../sketches/src/icons/`, run `python scripts/prepare_assets.py`, then add one line to `TECH` in `src/content/areas.ts` with its skill area (`group`). The logo finds its own place in that area's cluster.
