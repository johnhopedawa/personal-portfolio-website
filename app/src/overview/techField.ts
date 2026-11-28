import * as THREE from 'three';
import { TECH_FIELD } from '../config/overview';
import { TECH_GROUPS, type TechGroup, type TechItem } from '../content/areas';
import { logoMesh } from '../particles/sample';
import { LOGO_COLORS } from '../content/assets';
import { PALETTE } from '../styles/palette';

// 01 Tech Stack: each skill area (TECH_GROUPS) floats as its own loose cluster, with the area's name
// pinned above it. Areas share the field like a treemap: two per row, each cell's area proportional to
// how many logos it holds. Inside a cell logos sit on a loose grid; each one's jitter, depth and drift
// come from a hash of its slug, so a new entry in TECH places itself and the layout is the same on every visit.

const hash = (s: string, salt: number) => {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
};

export type TechLogo = { item: TechItem; mesh: THREE.Mesh; home: THREE.Vector3; phase: [number, number, number]; clock: number; hover: number; dim: number };
/** One skill area's cluster. `head` is the top-left of its name, in the field's local space. */
export type TechArea = { group: TechGroup; title: string; short: string; count: number; head: THREE.Vector3; w: number };
export type TechField = {
  group: THREE.Group;
  logos: TechLogo[];
  areas: TechArea[];
  size: number;
  layout: (w: number, h: number) => void;
  update: (dt: number, hovered: number, ambient: boolean) => void;
};

export function buildTechField(items: TechItem[]): TechField {
  const group = new THREE.Group();
  const C = TECH_FIELD;
  const logos: TechLogo[] = items.map((item) => {
    const mesh = logoMesh(item.slug, 1, LOGO_COLORS[item.slug] ?? PALETTE.icon);
    group.add(mesh);
    return { item, mesh, home: new THREE.Vector3(), phase: [hash(item.slug, 7) * 6.28, hash(item.slug, 8) * 6.28, hash(item.slug, 9) * 6.28], clock: 0, hover: 0, dim: 0 };
  });
  const areas: TechArea[] = (Object.keys(TECH_GROUPS) as TechGroup[])
    .map((g) => ({ group: g, title: TECH_GROUPS[g].title, short: TECH_GROUPS[g].short, count: items.filter((t) => t.group === g).length, head: new THREE.Vector3(), w: 0 }))
    .filter((a) => a.count > 0);
  const field: TechField = { group, logos, areas, size: C.size, layout, update };

  // Fit the field into a w × h box (world units). Called on build and on resize.
  function layout(w: number, h: number) {
    const rows: TechArea[][] = [];
    for (let i = 0; i < areas.length; i += 2) rows.push(areas.slice(i, i + 2));
    const total = items.length || 1;
    const gx = w * C.areaGap, gy = h * C.areaGap;
    const head = h * C.headSpace; // room above each cluster for its name
    type Cell = { x: number; y: number; w: number; h: number; area: TechArea; cols: number; rows: number };
    const cells: Cell[] = [];
    let top = h / 2;
    rows.forEach((row) => {
      const rowCount = row.reduce((s, a) => s + a.count, 0);
      const rh = (h - gy * (rows.length - 1)) * (rowCount / total);
      let left = -w / 2;
      row.forEach((a) => {
        const cw = (w - gx * (row.length - 1)) * (a.count / rowCount);
        const ih = rh - head;
        // the column count that gives the roomiest spacing in this cell (ties: fewer empty slots)
        let cols = 1, best = -1;
        for (let k = 1; k <= a.count; k++) {
          const p = Math.min(cw / k, ih / Math.ceil(a.count / k)) - (k * Math.ceil(a.count / k) - a.count) * 1e-3;
          if (p > best) { best = p; cols = k; }
        }
        cells.push({ x: left, y: top - head, w: cw, h: ih, area: a, cols, rows: Math.ceil(a.count / cols) });
        a.head.set(left, top, 0);
        a.w = cw;
        left += cw + gx;
      });
      top -= rh + gy;
    });
    // one logo size for the whole field, set by the tightest cell
    const pitch = Math.min(...cells.map((c) => Math.min(c.w / c.cols, c.h / c.rows)));
    field.size = Math.max(C.minSize * Math.min(1, w / 40), Math.min(C.size, pitch / C.gap));
    const jx = C.jitter;
    cells.forEach((c) => {
      const own = logos.filter((l) => l.item.group === c.area.group);
      const sx = c.w / c.cols, sy = c.h / c.rows;
      // spread logos evenly over the rows (13 in 4 rows is 4·3·3·3, not 4·4·4·1); short rows are centred
      const base = Math.floor(own.length / c.rows), extra = own.length % c.rows;
      let r = 0, col = 0;
      own.forEach((l) => {
        const inRow = base + (r < extra ? 1 : 0);
        const x0 = c.x + (c.w - inRow * sx) / 2;
        l.home.set(
          x0 + (col + 0.5) * sx + (hash(l.item.slug, 1) - 0.5) * sx * jx,
          c.y - (r + 0.5) * sy + (hash(l.item.slug, 2) - 0.5) * sy * jx,
          (hash(l.item.slug, 3) - 0.5) * C.depth,
        );
        if (++col >= inRow) { col = 0; r++; }
      });
    });
  }

  // Drift around each home; a hovered logo stops and grows so its name can be read, and the
  // other areas fade back so its cluster stands out.
  function update(dt: number, hovered: number, ambient: boolean) {
    const s = field.size, amp = C.drift * (s / C.size);
    const focus = hovered >= 0 ? logos[hovered].item.group : null;
    logos.forEach((l, i) => {
      l.hover += ((i === hovered ? 1 : 0) - l.hover) * 0.15;
      l.dim += ((focus && l.item.group !== focus ? 1 : 0) - l.dim) * 0.12;
      if (ambient && i !== hovered) l.clock += dt * C.speed;
      const t = l.clock, [a, b, c] = l.phase;
      l.mesh.position.set(l.home.x + Math.sin(t * 1.1 + a) * amp, l.home.y + Math.sin(t * 0.9 + b) * amp * 0.8, l.home.z + Math.sin(t * 0.7 + c) * amp * 1.5);
      l.mesh.scale.setScalar(s * (1 + l.hover * (C.hoverScale - 1)));
    });
  }

  return field;
}

/** Call after the section's opacity is set: fades logos outside the hovered area. */
export function applyTechDim(field: TechField, amount: number) {
  for (const l of field.logos) {
    const m = l.mesh.material as THREE.ShaderMaterial;
    m.uniforms.uAlpha.value *= 1 - l.dim * amount;
  }
}
