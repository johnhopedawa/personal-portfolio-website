import * as THREE from 'three';
import { PATH } from '../config/overview';
import { POINTS } from '../config/perf';
import { TECH } from '../content/areas';
import type { Images } from '../content/assets';
import { dots, starColors, warp, type WarpMaterial } from '../particles/dotMaterial';
import { textPoints } from '../particles/sample';
import { box, rng } from '../particles/shapes';
import { PALETTE, STARFIELD, STARS } from '../styles/palette';
import { buildEnding, type Ending } from './ending';
import { NameGravity } from './nameGravity';
import { buildCreations, buildEducation, buildJourney, buildRest, type CreationsSection, type Section } from './sections';
import { buildTechField, type TechField } from './techField';

// The whole site is one scene: seven stops along −z (config/overview PATH.z).
// stops[k] is placed at its z; sections 1–5 hold a `content` group the Director scales into the visual region.
export type Stop = { root: THREE.Group; content: THREE.Group };
export type Overview = {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  stops: Stop[];
  name: THREE.Points[]; // intro: "JOHN" and "HOPE DAWA" in dots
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
  scene.add(dots(box(dustN, [170, 110, -zEnd + 260], [0, 0, zEnd / 2], r), STARFIELD.size, PALETTE.dot, STARFIELD.alpha, r, starColors(dustN, STARS, r)));

  const stops = PATH.z.map((z) => {
    const root = new THREE.Group();
    root.position.z = z;
    const content = new THREE.Group();
    root.add(content);
    scene.add(root);
    return { root, content };
  });

  // 0 · intro name, two lines like the old title block
  const name = [textPoints('JOHN', n(5200), 3.4, 640, 500), textPoints('HOPE DAWA', n(8200), 3.4, 1150, 500)].map((pts, i) => {
    const p = dots(pts, 1.5, PALETTE.icon, 1, r);
    p.position.y = i === 0 ? 1.9 : -1.9;
    stops[0].content.add(p);
    return p;
  });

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

  return { scene, camera, stops, name, gravity, tech, creations, sections, ending, warp: streaks };
}
