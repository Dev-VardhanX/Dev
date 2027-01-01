// Write plain HTML alongside the interactive Vite app. No Worker request is needed.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { ABOUT_PROFILE } from '../src/data/about.ts';
import { ACHIEVEMENTS } from '../src/data/achievements.ts';
import { projects } from '../src/data/projects.ts';
import { pageInfo, origin, projectPath } from '../src/data/site.ts';
import { githubUrl, leetcodeUrl, linkedinUrl, publicEmail } from '../src/data/profiles.ts';

const html = readFileSync('dist/index.html', 'utf8');
const escape = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const link = (href, label) => `<a href="${escape(href)}">${escape(label)}</a>`;
const list = items => '<ul>' + items.map(item => '<li>' + item + '</li>').join('') + '</ul>';

function overview() {
  return `<h2>Dev Vardhan</h2>
    <p>${escape(ABOUT_PROFILE.bio)}</p>
    <p>${[link(githubUrl, 'GitHub'), link(leetcodeUrl, 'LeetCode'), link(linkedinUrl, 'LinkedIn'),
      link('mailto:' + publicEmail, publicEmail)].join(' · ')}</p>
    <h2>Projects</h2>
    ${list(projects.map(p => link(projectPath(p.id), p.name) + ' — ' + escape(p.description)))}
    <h2>Education</h2>
    ${list(ABOUT_PROFILE.education.map(e => escape([e.degree, e.school, e.period].join(' · '))))}
    <h2>Achievements and experience</h2>
    ${list(ACHIEVEMENTS.map(a => link(a.imageUrl, a.title) + ' — ' + escape(a.outcome)))}`;
}

function details(p) {
  const d = p.details;
  const links = [d.store && link(d.store, d.storeLabel || 'Google Play'),
    d.secondaryStore && link(d.secondaryStore.url, d.secondaryStore.label)].filter(Boolean);
  return `<a href="/">← Dev Vardhan’s portfolio</a>
    <h2>${escape(d.title || p.name)}</h2>
    <p>${escape(d.subtitle)}</p>
    <p>${escape(d.role)}</p>
    <p>${escape(p.tech.join(' · '))}</p>
    <p>${links.join(' · ')}</p>
    <img src="${escape(p.screenshot)}" alt="${escape(p.alt)}" loading="lazy">
    ${d.sections.map(s => `<h3>${escape(s.title)}</h3><p>${escape(s.body)}</p>
      ${s.points ? list(s.points.map(pt => escape(pt.label + ' — ' + pt.text))) : ''}`).join('')}`;
}

const urls = [];
for (const project of [undefined, ...projects]) {
  const { title, url, tags, schema } = pageInfo(project);
  if (urls.includes(url) || !existsSync('dist' + new URL(tags['og:image']).pathname)) {
    throw Error('Duplicate URL or missing preview image for ' + url);
  }
  const dir = 'dist' + new URL(url).pathname;
  mkdirSync(dir, { recursive: true });
  const head = [
    `<title>${escape(title)}</title>`,
    `<link rel="canonical" href="${url}">`,
    ...Object.entries(tags).map(([key, value]) =>
      `<meta ${key.startsWith('og:') ? 'property' : 'name'}="${key}" content="${escape(value)}">`),
    `<script id="page-schema" type="application/ld+json">${JSON.stringify(schema).replaceAll('<', '\\u003c')}</script>`,
  ].join('\n    ');
  const page = html.replace(/<title>.*?<\/title>/, () => head)
    .replace('<article id="reading-view"></article>', () =>
      `<article id="reading-view">${project ? details(project) : overview()}</article>`);
  if (!page.includes('id="page-schema"') || !page.includes('<article id="reading-view"><'))
    throw Error('Missing portfolio HTML insertion point');
  writeFileSync(dir + 'index.html', page);
  urls.push(url);
}

writeFileSync('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(url => '  <url><loc>' + url + '</loc></url>').join('\n')}
</urlset>\n`);
writeFileSync('dist/robots.txt', `User-agent: *
Disallow: /api/

Sitemap: ${origin}/sitemap.xml
`);
