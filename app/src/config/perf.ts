// Performance budgets (see PROJECT_STATE.md › Architecture).

export type Tier = 'high' | 'low';

export const QUALITY: Record<Tier, { dprCap: number; pointScale: number }> = {
  high: { dprCap: 1.75, pointScale: 1 },
  low: { dprCap: 1.5, pointScale: 0.45 },
};

// Point counts at pointScale 1.
export const POINTS = {
  dust: 3500,
  ring: 4200,
  shell: 1500,
  rim: 700,
  sphereLogo: 2600,
  sphereImage: 6500,
  sphereSpiral: 2600,
  tunnel: 7000,
  areaDust: 2500,
  areaLogo: 1500,
  areaShape: 5200,
  frame: 1800,
};
