import type { ProjectRecord } from './projects.ts';
import { githubUrl, linkedinUrl, leetcodeUrl } from './profiles.ts';

export const origin = 'https://dev.dev0vardhan.workers.dev';
export const projectPath = (id: string) => '/work/' + id + '/';
const person = {
  '@type': 'Person', '@id': origin + '/#dev-vardhan', name: 'Dev Vardhan',
  url: origin + '/', jobTitle: 'Android Developer',
  image: origin + '/assets/avatar_original.webp',
  sameAs: [githubUrl, linkedinUrl, leetcodeUrl],
};

export function pageInfo(project?: ProjectRecord) {
  const url = origin + (project ? projectPath(project.id) : '/');
  const title = project
    ? project.pageTitle + ' | Dev Vardhan'
    : 'Dev Vardhan | Android Developer Portfolio';
  const description = project
    ? project.description + ' Built with ' + project.tech.slice(0, 3).join(', ') + '.'
    : 'Explore Dev Vardhan’s Android apps built with Kotlin and Jetpack Compose. Try VALUE, PicEdit and other interactive demos, and see how each project came together.';
  const image = origin + (project ? project.screenshot : '/portfolio-preview.jpg');
  const tags = {
    description,
    'og:title': title, 'og:type': 'website', 'og:site_name': 'Dev Vardhan',
    'og:url': url, 'og:description': description, 'og:image': image,
    'og:image:alt': project?.alt ?? 'Dev Vardhan, Android developer',
    'twitter:card': 'summary_large_image', 'twitter:title': title,
    'twitter:description': description, 'twitter:image': image,
  };
  const schema = {
    '@context': 'https://schema.org',
    '@type': project ? 'WebPage' : 'ProfilePage',
    url, name: title, description,
    mainEntity: project ? {
      '@type': 'CreativeWork',
      name: project.name, description: project.description, image, url,
      contributor: person, keywords: project.tech,
    } : person,
  };
  return { title, url, tags, schema };
}
