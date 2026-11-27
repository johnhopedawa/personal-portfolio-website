import { useEffect, useRef } from 'react';

// The intro's JOHN HOPE DAWA star-dot name, shrunk to a one-line header mark.
// Same Arial 600 as the intro, drawn once as white dots of varied size and brightness.

const W = 116, H = 18; // CSS px
const NAME = 'JOHN HOPE DAWA';

function seeded(seed: number) {
  return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
}

function draw(c: HTMLCanvasElement) {
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  c.width = Math.round(W * dpr);
  c.height = Math.round(H * dpr);
  const ctx = c.getContext('2d');
  if (!ctx) return;

  // Mask: the text at 8x, used only to decide where dots go.
  const S = 8, mw = W * S, mh = H * S;
  const m = document.createElement('canvas');
  m.width = mw;
  m.height = mh;
  const mc = m.getContext('2d', { willReadFrequently: true })!;
  mc.fillStyle = '#fff';
  mc.font = `600 ${11.5 * S}px Arial, sans-serif`;
  mc.textAlign = 'left';
  mc.textBaseline = 'middle';
  mc.fillText(NAME, 1 * S, (H / 2 + 0.5) * S);
  const px = mc.getImageData(0, 0, mw, mh).data;
  const lit = (x: number, y: number) => {
    const i = (Math.min(mh - 1, Math.max(0, Math.round(y * S))) * mw + Math.min(mw - 1, Math.max(0, Math.round(x * S)))) * 4;
    return px[i] > 110;
  };

  const dot = getComputedStyle(c).getPropertyValue('--dot').trim() || '#e9edf5';
  ctx.scale(dpr, dpr);
  ctx.fillStyle = dot;
  const r = seeded(20271);
  const step = 1.0;
  for (let y = 0; y < H; y += step) {
    for (let x = 0; x < W; x += step) {
      const jx = x + (r() - 0.5) * step * 0.9, jy = y + (r() - 0.5) * step * 0.9;
      if (!lit(jx, jy) || r() < 0.18) continue;
      const big = r() < 0.06;
      ctx.globalAlpha = big ? 1 : 0.45 + r() * 0.45;
      ctx.beginPath();
      ctx.arc(jx, jy, big ? 0.62 : 0.3 + r() * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function NameMark() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const redraw = () => draw(c);
    document.fonts?.ready.then(redraw);
    redraw();
    const mq = matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
    mq.addEventListener?.('change', redraw);
    return () => mq.removeEventListener?.('change', redraw);
  }, []);
  return <canvas ref={ref} style={{ width: 'var(--mark-w, 116px)', aspectRatio: `${W} / ${H}`, display: 'block' }} aria-hidden="true" />;
}
