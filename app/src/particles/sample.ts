import * as THREE from 'three';
import { LOGOS } from '../content/assets';
import { gauss, rng } from './shapes';

// Turn an image, a logo or text into a point set by sampling a canvas.
// Brightness and edges both attract points, so outlines read clearly in dots.

type Opts = { height: number; edge: number; fill: number; gamma?: number; depth?: number; min?: number; seed: number };

function sampleCanvas(draw: (ctx: CanvasRenderingContext2D) => void, W: number, H: number, n: number, o: Opts) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);
  draw(ctx);
  const d = ctx.getImageData(0, 0, W, H).data;
  const lum = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) lum[i] = (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) / 255;
  const cand: number[] = [], weight: number[] = [];
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const i = y * W + x, l = lum[i];
      const edge = Math.abs(l - lum[i - 1]) + Math.abs(l - lum[i + 1]) + Math.abs(l - lum[i - W]) + Math.abs(l - lum[i + W]);
      const w = Math.pow(l, o.gamma ?? 1) * o.fill + edge * o.edge;
      if (w > (o.min ?? 0.04)) { cand.push(i); weight.push(Math.min(1, w)); }
    }
  }
  const out = new Float32Array(n * 3), r = rng(o.seed);
  if (!cand.length) return out;
  for (let j = 0; j < n; j++) {
    let q = 0;
    for (let tries = 0; tries < 30; tries++) { q = Math.floor(r() * cand.length); if (r() < weight[q]) break; }
    const px = cand[q] % W, py = Math.floor(cand[q] / W);
    out.set([((px + r() - W / 2) / H) * o.height, -((py + r() - H / 2) / H) * o.height, gauss(r) * (o.depth ?? 0.1)], j * 3);
  }
  return out;
}

/** solid fills the logo (small icons read better filled); otherwise outlines dominate. */
export function logoPoints(slug: string, n: number, height: number, solid = false) {
  const logo = LOGOS[slug];
  return sampleCanvas((ctx) => {
    if (!logo) return;
    ctx.save();
    ctx.translate(10, 10);
    ctx.scale(180 / 24, 180 / 24);
    ctx.fillStyle = '#fff';
    ctx.fill(new Path2D(logo.d));
    ctx.restore();
  }, 200, 200, n, { height, edge: solid ? 2.0 : 2.4, fill: solid ? 0.4 : 0.22, depth: 0.08, seed: slug.length * 31 });
}

/**
 * A tech logo as a sharp image (not dots): the Simple Icons path drawn into a transparent canvas,
 * on a plane `size` tall. Tinted with `color`; fades through uAlpha like everything else.
 */
const logoVertex = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const logoFragment = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uColor;
  uniform float uAlpha;
  varying vec2 vUv;
  void main() {
    gl_FragColor = vec4(uColor, texture2D(uMap, vUv).a * uAlpha);
    #include <colorspace_fragment>
  }`;
const logoTextures = new Map<string, THREE.CanvasTexture>();
export function logoMesh(slug: string, size: number, color: string) {
  let tex = logoTextures.get(slug);
  if (!tex) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const ctx = c.getContext('2d')!;
    const logo = LOGOS[slug];
    if (logo) {
      ctx.translate(8, 8);
      ctx.scale(240 / 24, 240 / 24);
      ctx.fillStyle = '#fff';
      ctx.fill(new Path2D(logo.d));
    }
    tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    logoTextures.set(slug, tex);
  }
  const m = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: tex }, uColor: { value: new THREE.Color(color) }, uAlpha: { value: 1 } },
    vertexShader: logoVertex,
    fragmentShader: logoFragment,
    transparent: true,
    depthWrite: false,
  });
  m.userData.baseAlpha = 1;
  return new THREE.Mesh(new THREE.PlaneGeometry(size, size), m);
}

/** `widthPx` widens the canvas for long text (the canvas is 200 px tall and maps to `height`). */
export function textPoints(text: string, n: number, height: number, widthPx = 640, weight = 600) {
  return sampleCanvas((ctx) => {
    ctx.fillStyle = '#fff';
    ctx.font = `${weight} 150px Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, widthPx / 2, 100);
  }, widthPx, 200, n, { height, edge: 1.2, fill: 0.5, depth: 0.15, seed: text.length * 17 });
}

/**
 * Education node: a clean line drawing of the Education icon (stacked books and an open laptop).
 * The source PNG is a soft sketch that turns to mush as dots, so it is redrawn here with strokes.
 */
export function educationPoints(n: number, height: number) {
  return sampleCanvas((ctx) => {
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    const book = (x: number, y: number, w: number, h: number, tilt: number) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(tilt);
      ctx.strokeRect(-w / 2, -h / 2, w, h);
      ctx.beginPath(); // page edges and spine
      for (let i = 1; i < 3; i++) { ctx.moveTo(-w / 2 + 12, -h / 2 + (h * i) / 3); ctx.lineTo(w / 2 - 6, -h / 2 + (h * i) / 3); }
      ctx.moveTo(-w / 2 + 12, -h / 2); ctx.lineTo(-w / 2 + 12, h / 2);
      ctx.stroke();
      ctx.restore();
    };
    book(150, 238, 210, 34, 0);
    book(144, 202, 190, 32, -0.03);
    book(156, 168, 176, 30, 0.04);
    ctx.beginPath(); // laptop on top of the stack: base, then screen
    ctx.moveTo(92, 150); ctx.lineTo(212, 150); ctx.lineTo(232, 162); ctx.lineTo(74, 162); ctx.closePath();
    ctx.moveTo(104, 150); ctx.lineTo(110, 72); ctx.lineTo(214, 72); ctx.lineTo(206, 150);
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.beginPath(); // code lines on the screen
    [[122, 92, 60], [122, 106, 44], [132, 120, 52], [122, 134, 30]].forEach(([x, y, w]) => { ctx.moveTo(x, y); ctx.lineTo(x + w, y); });
    ctx.stroke();
  }, 300, 300, n, { height, edge: 0.8, fill: 1, depth: 0.15, seed: 21 });
}

/** crop = [x, y, w, h] as fractions of the image. */
export function imagePoints(img: HTMLImageElement, crop: [number, number, number, number], n: number, height: number, seed: number) {
  return sampleCanvas((ctx) => {
    ctx.drawImage(img, crop[0] * img.width, crop[1] * img.height, crop[2] * img.width, crop[3] * img.height, 0, 0, 300, 300);
  }, 300, 300, n, { height, gamma: 2.0, edge: 1.0, fill: 1, depth: 0.2, min: 0.1, seed });
}
