// Shown when the name in the centre is clicked (approved 2026-10-28).
export const CONTACT: { label: string; value: string; href?: string }[] = [
  { label: 'Email', value: 'johnhope.dawa@gmail.com', href: 'mailto:johnhope.dawa@gmail.com' },
  { label: 'Location', value: 'Coquitlam, BC' },
  { label: 'GitHub', value: 'github.com/johnhopedawa', href: 'https://github.com/johnhopedawa' },
  { label: 'LinkedIn', value: 'linkedin.com/in/johnhopedawa', href: 'https://linkedin.com/in/johnhopedawa' },
];

// The closing screen (2026-11-24): a minimal contact ending, written for employers.
// The personal email leads. Nyao Software is named once, quietly in the footer, as John's own company,
// so it doesn't read as an agency pitch.
export const ENDING = {
  eyebrow: 'Get in touch',
  email: { value: 'johnhope.dawa@gmail.com', href: 'mailto:johnhope.dawa@gmail.com' },
  links: [
    { label: 'LinkedIn', href: 'https://linkedin.com/in/johnhopedawa' },
    { label: 'GitHub', href: 'https://github.com/johnhopedawa' },
  ],
  owner: '© 2026 John Hope Dawa · Coquitlam, BC',
  company: { label: 'Nyao Software', value: 'hello@nyaosoftware.com', href: 'mailto:hello@nyaosoftware.com' },
  back: 'Back to the start',
};
