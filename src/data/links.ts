import { githubUrl, linkedinUrl, publicEmail } from './profiles';

export type FooterShapeKind = 'circle' | 'triangle' | 'square' | 'pill';

export interface FooterLinkConfig {
  id: 'github' | 'linkedin' | 'email' | 'resume';
  label: string;
  shape: FooterShapeKind;
  href: string;
  external: boolean;
  ariaLabel: string;
}

// Replace the resume placeholder when the PDF is available.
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
    href: 'https://example.com/resume.pdf',
    external: true,
    ariaLabel: 'View resume (placeholder link)',
  },
] as const;
