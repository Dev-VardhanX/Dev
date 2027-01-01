import { githubUrl, linkedinUrl, publicEmail } from './profiles';

export type FooterShapeKind = 'circle' | 'triangle' | 'square' | 'pill';

export interface FooterLinkConfig {
  id: 'github' | 'linkedin' | 'email' | 'resume';
  label: string;
  shape: FooterShapeKind;
  href?: string;
  external: boolean;
  ariaLabel: string;
}

// Add an href to Resume when the PDF is available.
export const FOOTER_LINKS: readonly FooterLinkConfig[] = [
  {
    id: 'github',
    label: 'GitHub',
    shape: 'circle',
    href: githubUrl,
    external: true,
    ariaLabel: 'Dev-VardhanX on GitHub',
  },
  {
    id: 'linkedin',
    label: 'LinkedIn',
    shape: 'triangle',
    href: linkedinUrl,
    external: true,
    ariaLabel: 'Dev Vardhan on LinkedIn',
  },
  {
    id: 'email',
    label: 'Email',
    shape: 'square',
    href: `mailto:${publicEmail}`,
    external: false,
    ariaLabel: `Email Dev Vardhan at ${publicEmail}`,
  },
  {
    id: 'resume',
    label: 'Resume',
    shape: 'pill',
    external: false,
    ariaLabel: 'Resume (coming soon)',
  },
] as const;
