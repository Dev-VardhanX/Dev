import { githubUrl } from './profiles';

export type FooterShapeKind = 'circle' | 'triangle' | 'square' | 'pill';

export interface FooterLinkConfig {
  id: 'github' | 'linkedin' | 'email' | 'resume';
  label: string;
  shape: FooterShapeKind;
  href: string;
  external: boolean;
  ariaLabel: string;
}

/**
 * Replace these placeholder URLs with your real profile, email, and resume links.
 * Both the physics clay shapes and the plain text links below use this single object.
 */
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
    href: 'https://www.linkedin.com/in/your-username',
    external: true,
    ariaLabel: 'LinkedIn profile (placeholder link)',
  },
  {
    id: 'email',
    label: 'Email',
    shape: 'square',
    href: 'mailto:hello@example.com',
    external: false,
    ariaLabel: 'Send email (placeholder address)',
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
