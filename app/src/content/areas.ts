// Portfolio content. Sources: BRIEF.md section 5 and John's answers (2026-10-28).
// Each section is shown whole on one screen (approved 2026-11-03); the old step-by-step
// pages are in the git tag `split-pages-backup`. Anything marked `placeholder` is waiting on John.

export type ImageKey = 'climb' | 'portrait' | 'shot' | 'siteDevops' | 'siteNyao' | 'siteLsa' | 'sitePortfolio' | 'creationsIcon' | 'educationIcon';
export type SectionId = 'tech' | 'creations' | 'journey' | 'education' | 'rest';

export const SECTIONS: { id: SectionId; label: string; title: string; line: string }[] = [
  { id: 'tech', label: 'Tech Stack', title: 'Everything I build with', line: 'Tools from my own K3s cluster, nyaosoftware.com and client work.' },
  { id: 'creations', label: 'Creations', title: 'Five things I’ve built', line: 'Live sites, a client project and the homelab that runs them.' },
  { id: 'journey', label: 'Journey', title: 'From property management to software', line: 'Four and a half years managing buildings, now building software.' },
  { id: 'education', label: 'Education', title: 'Where I’ve trained', line: 'A flight attendant diploma, a property management course, and BCIT Computer Systems Technology.' },
  { id: 'rest', label: 'The Rest of Me', title: 'Away from the keyboard', line: 'Five sports, a 3D printer, and the person in between.' },
];

// ---- 01 Tech Stack: grouped by the skill areas an employer looks for. Each area floats as its own
// cluster in the field, with its name above it. To add tech, add its Simple Icons slug here (see README)
// under the area it belongs to (`short` is the cluster name on phones); it finds its own place inside that area's cluster.
export type TechGroup = 'software' | 'frontend' | 'devops' | 'network';
export const TECH_GROUPS: Record<TechGroup, { title: string; short: string; body: string }> = {
  software: { title: 'Software Engineering', short: 'Software', body: 'Languages, APIs and databases behind my own apps and client work. Java is self-study ahead of BCIT.' },
  frontend: { title: 'Frontend Development', short: 'Frontend', body: 'Interfaces for nyaosoftware.com, client sites and this one.' },
  devops: { title: 'DevOps', short: 'DevOps', body: 'Containers, a K3s cluster at home, GitOps deploys, infrastructure as code and monitoring.' },
  network: { title: 'Networking & IT', short: 'Networking & IT', body: 'Linux servers, Cloudflare, port forwarding, reverse proxies and the hardware the homelab runs on.' },
};
export type TechItem = { slug: string; group: TechGroup; tag?: 'learning' };
export const TECH: TechItem[] = [
  { slug: 'javascript', group: 'software' },
  { slug: 'python', group: 'software' },
  { slug: 'java', group: 'software', tag: 'learning' },
  { slug: 'kotlin', group: 'software' },
  { slug: 'nodedotjs', group: 'software' },
  { slug: 'express', group: 'software' },
  { slug: 'postgresql', group: 'software' },
  { slug: 'mongodb', group: 'software' },
  { slug: 'react', group: 'frontend' },
  { slug: 'vite', group: 'frontend' },
  { slug: 'tailwindcss', group: 'frontend' },
  { slug: 'html5', group: 'frontend' },
  { slug: 'css3', group: 'frontend' },
  { slug: 'vercel', group: 'frontend' },
  { slug: 'docker', group: 'devops' },
  { slug: 'kubernetes', group: 'devops' },
  { slug: 'k3s', group: 'devops' },
  { slug: 'helm', group: 'devops' },
  { slug: 'argo', group: 'devops' },
  { slug: 'githubactions', group: 'devops' },
  { slug: 'jenkins', group: 'devops' },
  { slug: 'terraform', group: 'devops' },
  { slug: 'prometheus', group: 'devops' },
  { slug: 'grafana', group: 'devops' },
  { slug: 'googlecloud', group: 'devops' },
  { slug: 'amazonwebservices', group: 'devops' },
  { slug: 'railway', group: 'devops' },
  { slug: 'linux', group: 'network' },
  { slug: 'ubuntu', group: 'network' },
  { slug: 'gnubash', group: 'network' },
  { slug: 'cloudflare', group: 'network' },
  { slug: 'nginx', group: 'network' },
  { slug: 'traefikproxy', group: 'network' },
  { slug: 'raspberrypi', group: 'network' },
  { slug: 'arduino', group: 'network' },
];

// ---- 02 Creations
export type SiteItem = { title: string; tag: string; body: string; stack?: string; img?: ImageKey; href?: string };
export const SITES: SiteItem[] = [
  { title: 'johnhopedawa.com', tag: 'Main website', img: 'sitePortfolio', body: 'The hub you are in now. Everything else hangs off it.' },
  { title: 'devops.johnhopedawa.com', tag: 'DevOps portfolio', img: 'siteDevops', href: 'https://devops.johnhopedawa.com', stack: 'K3s · Helm · Argo CD · Terraform', body: 'An over-engineered site on a 3-node bare-metal K3s cluster: Helm, Argo CD, Prometheus and Grafana, Terraform on GCP.' },
  { title: 'nyaosoftware.com', tag: 'My company', img: 'siteNyao', href: 'https://nyaosoftware.com', stack: 'React · Node/Express · GitHub Actions · K3s', body: 'Websites and internal systems for small businesses. React and Node/Express, shipped through GitHub Actions and Docker Hub to K3s.' },
  { title: 'littlesparrowsacademy.com', tag: 'Client work', img: 'siteLsa', href: 'https://littlesparrowsacademy.com', stack: 'Built through Nyao Software', body: 'A website for a new Burnaby daycare, with staff and parent portals, built through Nyao Software.' },
  { title: 'The homelab', tag: 'Experiments', stack: '2 mini PCs + Raspberry Pi · K3s', body: 'Two MQ910 mini PCs and a Raspberry Pi running everything above for about $2 a month.' },
];

// ---- 03 Journey (starts at 2021, approved 2026-10-28)
export type JourneyItem = { year: number; when: string; title: string; org: string; era: 'property' | 'tech' | 'upcoming' };
export const JOURNEY: JourneyItem[] = [
  { year: 2021.3, when: 'Apr 2021', title: 'Assistant Manager', org: 'Hollyburn Properties', era: 'property' },
  { year: 2021.95, when: 'Dec 2021', title: 'Relief Manager', org: 'Hollyburn Properties', era: 'property' },
  { year: 2022.3, when: 'Apr 2022', title: 'Resident Manager', org: 'Hollyburn Properties · 600+ units', era: 'property' },
  { year: 2023.2, when: 'Mar 2023', title: 'Resident Manager', org: 'Centurion Properties', era: 'property' },
  { year: 2025.1, when: 'Feb 2025', title: 'Assistant Property Manager', org: 'Parkbridge · 403 pads · until Sep 2025', era: 'property' },
  { year: 2025.3, when: 'Apr 2025', title: 'Founded Nyao Software', org: 'Founder & DevOps engineer', era: 'tech' },
  { year: 2025.7, when: 'Sep 2025', title: 'Full-time self-study', org: 'Java, HTML/CSS, JavaScript', era: 'tech' },
  { year: 2025.8, when: 'Oct 2025', title: 'Built my K3s homelab', org: 'johnhopedawa.com goes live', era: 'tech' },
  { year: 2027.05, when: 'Jan 2027', title: 'BCIT CST Diploma', org: 'Computer Systems Technology · to end of 2029', era: 'tech' },
  { year: 2030.05, when: 'Jan 2030', title: 'BCIT BScACS', org: 'BSc in Applied Computer Science', era: 'upcoming' },
];

// ---- 04 Education
export type EduItem = { status: string; title: string; body: string };
export const EDUCATION: EduItem[] = [
  { status: '2027 – 2029', title: 'BCIT Computer Systems Technology', body: 'Diploma, Burnaby campus. January 2027 to the end of 2029.' },
  { status: '2023', title: 'UBC Sauder Rental Property Management Licensing Course', body: 'Completed the course in 2023. I did not sit the licensing exam.' },
  { status: '2020', title: 'Flight Attendant Diploma', body: 'Completed the flight attendant diploma program in 2020.' },
];

// ---- 05 The Rest of Me
// The portrait is a photo; Sports and 3D printing are drawn in white dots (`draw`) so they sit in the
// star field: Sports is a branching constellation, one star per sport.
export const SPORTS = ['Tennis', 'Badminton', 'Bouldering', 'Ultimate Frisbee', 'Volleyball'];
export type PhotoItem = { img?: ImageKey; draw?: 'sports' | 'print'; title: string; body: string; placeholder?: boolean };
export const PHOTOS: PhotoItem[] = [
  { draw: 'sports', title: 'Sports', body: 'Tennis, badminton, bouldering, ultimate frisbee and volleyball. Results and stories for each arrive later.', placeholder: true },
  { img: 'portrait', title: 'Hi, I’m John', body: 'A short line about who I am away from a keyboard.', placeholder: true },
  { draw: 'print', title: '3D printing', body: 'Prints, parts and the projects behind them go here.', placeholder: true },
];

export const INTRO = { name: 'John Hope Dawa', line: 'Software Engineer · DevOps Engineer' };
