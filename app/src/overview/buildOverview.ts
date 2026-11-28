import * as THREE from 'three';
import { INTRO_LAYOUT, INTRO_PRELUDE, PATH } from '../config/overview';
import { POINTS } from '../config/perf';
import { TECH } from '../content/areas';
import type { Images } from '../content/assets';
import { dots, starColors, warp, type WarpMaterial } from '../particles/dotMaterial';
import { textPoints } from '../particles/sample';
import { box, rng } from '../particles/shapes';
import { PALETTE, STARFIELD, STARS } from '../styles/palette';
import { buildEnding, type Ending } from './ending';
import { NameGravity } from './nameGravity';
import { buildPrelude, nameFlySpeed } from './prelude';
import { buildCreations, buildEducation, buildJourney, buildRest, type CreationsSection, type Section } from './sections';
import { buildTechField, type TechField } from './techField';

// The whole site is one scene: seven stops along −z (config/overview PATH.z).
// stops[k] is placed at its z; sections 1–5 hold a `content` group the Director scales into the visual region.
export type Stop = { root: THREE.Group; content: THREE.Group };
export type Overview = {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  starfield: THREE.Points; // background stars along the whole path (fade in on load: OverviewDirector)
  prelude: THREE.Points; // the load's opening, before the name forms (overview/prelude.ts)
  preludeSpeed: number; // its top speed: the name stars' speed as they start forming, at name scale 1
  stops: Stop[];
  name: THREE.Points[]; // intro: "JOHN" and "HOPE DAWA" in dots
  nameBox: { top: number; bottom: number; cap: number }; // the name's letter tops / bottoms and cap height (content units)
  gravity: NameGravity; // the cursor's gravity on the name's stars, and the stars it tears loose
  tech: TechField;
  creations: CreationsSection;
  sections: Section[]; // index = stop − 1 (tech's anchors are made per frame)
  ending: Ending; // 6 · the closing contact frame
  warp: THREE.LineSegments;
};

export function buildOverview(images: Images, pointScale: number): Overview {
  const r = rng(3);
  const n = (x: number) => Math.max(60, Math.round(x * pointScale));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(PATH.fov, 16 / 9, 0.1, 900);
  const zEnd = PATH.z[PATH.z.length - 1];

  // starfield along the whole path, so travel always has something passing by
  const dustN = n(POINTS.dust * 2.2);
  const starfield = dots(box(dustN, [170, 110, -zEnd + 260], [0, 0, zEnd / 2], r), STARFIELD.size, PALETTE.dot, STARFIELD.alpha, r, starColors(dustN, STARS, r));
  scene.add(starfield);

  const stops = PATH.z.map((z) => {
    const root = new THREE.Group();
    root.position.z = z;
    const content = new THREE.Group();
    root.add(content);
    scene.add(root);
    return { root, content };
  });

  // 0 · intro name, two lines like the old title block. Each line's letter height is measured from its stars
  // (ignoring the few stray ones), and the lines are set INTRO_LAYOUT.lineGap cap heights apart.
  const lines = [textPoints('JOHN', n(5200), 3.4, 640, 500), textPoints('HOPE DAWA', n(8200), 3.4, 1150, 500)];
  const bounds = lines.map((pts) => {
    const ys = Float32Array.from({ length: pts.length / 3 }, (_, j) => pts[j * 3 + 1]).sort();
    return { lo: ys[Math.floor(ys.length * 0.01)], hi: ys[Math.floor(ys.length * 0.99)] };
  });
  const cap = (bounds[0].hi - bounds[0].lo + bounds[1].hi - bounds[1].lo) / 2;
  const half = (cap * (1 + INTRO_LAYOUT.lineGap)) / 2; // each line's centre, above / below the block's centre
  const name = lines.map((pts, i) => {
    const p = dots(pts, 1.5, PALETTE.icon, 1, r);
    p.position.y = (i === 0 ? half : -half) - (bounds[i].lo + bounds[i].hi) / 2;
    stops[0].content.add(p);
    return p;
  });
  const nameBox = { top: half + cap / 2, bottom: -half - cap / 2, cap };

  const tech = buildTechField(TECH);
  stops[1].content.add(tech.group);
  const creations = buildCreations(images, pointScale);
  const sections: Section[] = [{ group: tech.group, anchors: [] }, creations, buildJourney(pointScale), buildEducation(pointScale), buildRest(images, pointScale)];
  sections.forEach((s, i) => i > 0 && stops[i + 1].content.add(s.group));

  // 6 · the ending: a dotted frame around the HTML contact block
  const ending = buildEnding(pointScale);
  stops[6].content.add(ending.group);

  // hyperdrive streaks while travelling between stops (the approved tunnel, used lightly)
  const streaks = warp(n(POINTS.tunnel * 0.6), r);
  const wm = streaks.material as WarpMaterial;
  wm.uniforms.uColorA.value.set(PALETTE.dot);
  wm.uniforms.uColorB.value.set(PALETTE.glow);
  streaks.scale.set(2.2, 2.2, 1);
  scene.add(streaks);

  const gravity = new NameGravity(name, stops[0].content, 1.5, 1);

  // the load's opening: stars rushing past the camera before the name forms
  const prelude = buildPrelude(n(INTRO_PRELUDE.count), PATH.z[0] + PATH.view[0], r);
  scene.add(prelude);

  return { scene, camera, starfield, prelude, preludeSpeed: nameFlySpeed(name), stops, name, nameBox, gravity, tech, creations, sections, ending, warp: streaks };
}
