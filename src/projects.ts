import './projects.css';
import { sampleProjects } from './data/projects';

export function mountProjects(section: HTMLElement) {
  const template = section.querySelector('template')!;
  for (const project of sampleProjects) {
    const card = template.content.firstElementChild!.cloneNode(true) as HTMLElement;
    card.classList.add(project.id);
    card.querySelector('h3')!.textContent = project.name;
    card.querySelector('p')!.textContent = project.description;
    const image = card.querySelector('img')!;
    image.src = project.screenshot;
    image.alt = project.alt;
    for (const tech of project.tech) {
      const item = document.createElement('li');
      item.textContent = tech;
      card.querySelector('ul')!.append(item);
    }
    const demo = card.querySelector<HTMLAnchorElement>('.demo-link')!;
    demo.href = project.demo;
    demo.setAttribute('aria-label', 'Try ' + project.name + ' demo');
    const shot = card.querySelector<HTMLAnchorElement>('.shot-link')!;
    shot.href = project.screenshot;
    shot.setAttribute('aria-label', 'View ' + project.name + ' screenshot');
    section.append(card);
  }
}
