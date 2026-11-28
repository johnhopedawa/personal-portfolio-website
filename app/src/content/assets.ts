import type { ImageKey } from './areas';
import sizes from './imageSizes.json';
import logosJson from './logos.json';

// Files in public/assets are produced by scripts/prepare_assets.py from "Image references",
// which also writes their pixel sizes to imageSizes.json.
export const IMAGE_URLS: Record<ImageKey, string> = {
  climb: '/assets/climb.jpg',
  portrait: '/assets/portrait.jpg',
  shot: '/assets/shot.jpg',
  siteDevops: '/assets/site-devops.jpg',
  siteNyao: '/assets/site-nyao.jpg',
  siteLsa: '/assets/site-lsa.jpg',
  sitePortfolio: '/assets/site-portfolio.jpg',
  creationsIcon: '/assets/creations-icon.png',
  educationIcon: '/assets/education-icon.jpg',
};

// Display names that differ from Simple Icons titles.
const NAMES: Record<string, string> = { gnubash: 'Bash', traefikproxy: 'Traefik', argo: 'Argo CD', amazonwebservices: 'AWS', googlecloud: 'Google Cloud' };
// Brand colours (Simple Icons hex). Brands whose colour is black or near-black would vanish on the dark
// scene, so AWS uses its orange, Helm a lighter navy, and Express / Vercel / Railway stay white.
export const LOGO_COLORS: Record<string, string> = {
  amazonwebservices: '#FF9900', arduino: '#00878F', argo: '#EF7B4D', cloudflare: '#F38020', css3: '#1572B6',
  docker: '#2496ED', githubactions: '#2088FF', gnubash: '#4EAA25', googlecloud: '#4285F4', grafana: '#F46800',
  helm: '#5B6EE1', html5: '#E34F26', java: '#E76F00', javascript: '#F7DF1E', jenkins: '#D24939', k3s: '#FFC61C',
  kotlin: '#7F52FF', kubernetes: '#326CE5', linux: '#FCC624', mongodb: '#47A248', nginx: '#009639',
  nodedotjs: '#5FA04E', postgresql: '#4169E1', prometheus: '#E6522C', python: '#3776AB', raspberrypi: '#A22846',
  react: '#61DAFB', tailwindcss: '#06B6D4', terraform: '#844FBA', traefikproxy: '#24A1C1', ubuntu: '#E95420',
  vite: '#646CFF',
};
export const LOGOS = Object.fromEntries(
  Object.entries(logosJson as Record<string, { title: string; d: string }>).map(([slug, l]) => [slug, { ...l, title: NAMES[slug] ?? l.title }]),
);

/** An image that may still be loading; `w`/`h` are its known pixel size, so layout never waits for it. */
export type SiteImage = { img: HTMLImageElement; w: number; h: number };
export type Images = Record<ImageKey, SiteImage>;

/**
 * Start loading every image and return at once. Only the later sections use images, so the intro never
 * waits for them: their textures fill in when each file arrives (overview/sections.ts).
 */
export function startImages(): Images {
  const known = sizes as Record<string, number[]>;
  const entries = (Object.entries(IMAGE_URLS) as [ImageKey, string][]).map(([key, url]) => {
    const img = new Image();
    img.decoding = 'async';
    img.onerror = () => console.warn(`Could not load ${url}`);
    img.src = url;
    const [w, h] = known[url.split('/').pop()!] ?? [1, 1];
    return [key, { img, w, h }] as const;
  });
  return Object.fromEntries(entries) as Images;
}
