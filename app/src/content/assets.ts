import type { ImageKey } from './areas';
import logosJson from './logos.json';

// Files in public/assets are produced by scripts/prepare_assets.py from "Image references".
export const IMAGE_URLS: Record<ImageKey, string> = {
  climb: '/assets/climb.jpg',
  portrait: '/assets/portrait.jpg',
  shot: '/assets/shot.jpg',
  siteDevops: '/assets/site-devops.jpg',
  siteNyao: '/assets/site-nyao.jpg',
  siteLsa: '/assets/site-lsa.jpg',
  creationsIcon: '/assets/creations-icon.png',
  educationIcon: '/assets/education-icon.jpg',
};

// Display names that differ from Simple Icons titles.
const NAMES: Record<string, string> = { gnubash: 'Bash', traefikproxy: 'Traefik', argo: 'Argo CD', amazonwebservices: 'AWS', googlecloud: 'Google Cloud' };
export const LOGOS = Object.fromEntries(
  Object.entries(logosJson as Record<string, { title: string; d: string }>).map(([slug, l]) => [slug, { ...l, title: NAMES[slug] ?? l.title }]),
);

export type Images = Record<ImageKey, HTMLImageElement>;

export function loadImages(): Promise<Images> {
  const entries = Object.entries(IMAGE_URLS) as [ImageKey, string][];
  return Promise.all(
    entries.map(
      ([key, url]) =>
        new Promise<[ImageKey, HTMLImageElement]>((resolve, reject) => {
          const img = new Image();
          img.onload = () => resolve([key, img]);
          img.onerror = () => reject(new Error(`Could not load ${url}`));
          img.src = url;
        }),
    ),
  ).then((pairs) => Object.fromEntries(pairs) as Images);
}
