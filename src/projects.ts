import './projects.css';
import { sampleProjects as projects } from './data/projects';

export function mountProjects(section: HTMLElement) {
  if (!projects.length) {
    section.hidden = true;
    return;
  }
  const stage = section.querySelector('article')!;
  const image = stage.querySelector('img')!;
  const demo = stage.querySelector<HTMLAnchorElement>('.demo-link')!;
  const shot = stage.querySelector<HTMLAnchorElement>('.shot-link')!;
  const picker = section.querySelector<HTMLButtonElement>('.project-picker')!;
  const dialog = section.querySelector('dialog')!;
  const list = dialog.querySelector('.project-options')!;
  const nav = section.querySelector<HTMLElement>('.project-navigation')!;
  const [prev, next] = nav.querySelectorAll('button');
  let current = 0;

  const options = projects.map((project, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    const thumbnail = new Image();
    thumbnail.alt = '';
    thumbnail.src = project.screenshot;
    thumbnail.loading = 'lazy';
    button.append(thumbnail, project.name);
    button.onclick = () => {
      show(index);
      dialog.close();
    };
    list.append(button);
    return button;
  });

  function show(index: number) {
    current = (index + projects.length) % projects.length;
    const project = projects[current];
    stage.className = 'project ' + project.id;
    stage.querySelector('h3')!.textContent = project.name;
    stage.querySelector('p')!.textContent = project.description;
    image.src = project.screenshot;
    image.alt = project.alt;
    stage.querySelector('ul')!.replaceChildren(...project.tech.map(tech => {
      const item = document.createElement('li');
      item.textContent = tech;
      return item;
    }));
    demo.href = project.demo;
    demo.setAttribute('aria-label', 'Try ' + project.name + ' demo');
    shot.href = project.screenshot;
    shot.setAttribute('aria-label', 'View ' + project.name + ' screenshot');
    nav.querySelector('span')!.textContent = (current + 1) + ' / ' + projects.length;
    options.forEach((option, i) => option.setAttribute('aria-current', String(i === current)));
    // Preserve the selection when returning from a demo or full-size screenshot.
    history.replaceState({ ...history.state, project: project.id }, '');
  }

  prev.onclick = () => show(current - 1);
  next.onclick = () => show(current + 1);
  picker.onclick = () => {
    dialog.showModal();
    options[current].focus();
  };
  dialog.querySelector('button')!.onclick = () => dialog.close();
  dialog.onclick = e => { if (e.target === dialog) dialog.close(); };
  picker.hidden = nav.hidden = projects.length === 1;
  const initial = history.state?.project ?? new URLSearchParams(location.search).get('project');
  show(Math.max(0, projects.findIndex(p => p.id === initial)));
}
