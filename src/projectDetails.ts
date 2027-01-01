import '@fontsource/roboto/latin-400.css';
import '@fontsource/roboto/latin-500.css';
import { playValueSplash } from './valueSplash';
import type { ProjectDetails, ProjectRecord } from './data/projects';

export function openProject(project: ProjectRecord, details: ProjectDetails, card: HTMLElement) {
  const dialog = document.createElement('dialog');
  dialog.className = 'project-detail';
  dialog.dataset.project = project.id;
  dialog.setAttribute('aria-label', project.name);
  dialog.innerHTML = `
    <div class="detail-nav">
      <button class="detail-close" autofocus>← Back to portfolio</button>
      <button class="detail-replay">Replay splash ↻</button>
    </div>
    <div class="detail-body">
      <header>
        <img alt="" width="56" height="56">
        <div><small></small><h3 id="detail-title"></h3></div>
        <p></p>
        <a target="_blank" rel="noopener noreferrer">View on Google Play ↗</a>
      </header>
      <figure>
        <div class="value-device"></div>
        <figcaption>Try the app · Swipe to change modes</figcaption>
      </figure>
      <div class="detail-story"></div>
    </div>`;
  dialog.querySelector('header img')!.setAttribute('src', details.icon);
  dialog.querySelector('small')!.textContent = details.role;
  dialog.querySelector('h3')!.textContent = project.name;
  dialog.querySelector('p')!.textContent = details.subtitle;
  dialog.querySelector('a')!.href = details.store;
  const story = dialog.querySelector('.detail-story')!;
  for (const section of details.sections) {
    const title = document.createElement('h4');
    title.textContent = section.title;
    const copy = document.createElement('p');
    copy.textContent = section.body;
    story.append(title, copy);
  }
  const stack = document.createElement('h4');
  stack.textContent = 'Tech stack';
  const tech = document.createElement('ul');
  tech.className = 'fan-card-tech';
  for (const name of project.tech) {
    const item = document.createElement('li');
    item.textContent = name;
    tech.append(item);
  }
  story.append(stack, tech);

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const back = dialog.querySelector<HTMLButtonElement>('.detail-close')!;
  const replay = dialog.querySelector<HTMLButtonElement>('.detail-replay')!;
  const isValue = project.id === 'value';
  replay.hidden = !isValue;
  if (isValue) void document.fonts.load('500 22px Roboto', 'VALUE').catch(() => {});
  const origin = card.querySelector('.fan-card-head img') ?? card;
  const rect = origin.getBoundingClientRect();
  const center = (rect.x + rect.width / 2) + 'px ' + (rect.y + rect.height / 2) + 'px';
  const mask = [
    { clipPath: 'circle(0px at ' + center + ')' },
    { clipPath: 'circle(150vmax at ' + center + ')' },
  ];
  const body = dialog.querySelector<HTMLElement>('.detail-body')!;
  let cancelSplash: (() => void) | undefined;
  let closing = false;
  function intro() {
    if (closing || !dialog.open) return;
    dialog.classList.add('launching');
    body.inert = true;
    cancelSplash = playValueSplash(dialog, reduced, () => {
      cancelSplash = undefined;
      dialog.classList.remove('launching');
      body.inert = false;
      back.focus({ preventScroll: true });
    });
  }
  replay.onclick = intro;
  if (isValue) dialog.classList.add('launching');
  document.body.append(dialog);
  dialog.showModal();
  let dispose: (() => void) | undefined;
  if (isValue) void import('./value/phone').then(({ mountPhone }) => {
    if (dialog.open) dispose = mountPhone(dialog.querySelector<HTMLElement>('.value-device')!, reduced);
  });
  const enter = dialog.animate(mask, { duration: reduced ? 0 : 450, easing: 'cubic-bezier(.5,0,.25,1)' });
  if (isValue) enter.onfinish = intro;

  function close() {
    if (closing) return;
    closing = true;
    cancelSplash?.();
    if (reduced) return dialog.close();
    if (enter.playState === 'finished') {
      dialog.animate(mask, { direction: 'reverse', duration: 320, easing: 'ease-in-out' })
        .onfinish = () => dialog.close();
    } else {
      enter.onfinish = () => dialog.close();
      enter.reverse();
    }
  }
  back.onclick = close;
  dialog.oncancel = (event) => { event.preventDefault(); close(); };
  dialog.onclose = () => {
    cancelSplash?.();
    dispose?.();
    dialog.remove();
    card.querySelector('button')?.focus({ preventScroll: true });
  };
}
