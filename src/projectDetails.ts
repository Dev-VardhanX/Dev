import type { ProjectDetails, ProjectRecord } from './data/projects';

export function openProject(project: ProjectRecord, details: ProjectDetails, card: HTMLElement) {
  const dialog = document.createElement('dialog');
  dialog.className = 'project-detail';
  dialog.setAttribute('aria-labelledby', 'detail-title');
  dialog.innerHTML = `
    <button class="detail-close" aria-label="Close project" autofocus>×</button>
    <div class="detail-body">
      <header>
        <img alt="" width="56" height="56">
        <div><small></small><h3 id="detail-title"></h3></div>
        <p></p>
        <a target="_blank" rel="noopener noreferrer">View on Google Play ↗</a>
      </header>
      <figure>
        <div class="detail-gallery" aria-label="Project screenshots" role="region" tabindex="0"></div>
        <figcaption>
          <button aria-label="Previous screenshot">←</button>
          <span aria-live="polite"></span>
          <button aria-label="Next screenshot">→</button>
        </figcaption>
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

  const strip = dialog.querySelector<HTMLElement>('.detail-gallery')!;
  const caption = dialog.querySelector('figcaption span')!;
  const shots = details.gallery;
  for (const shot of shots) {
    const image = new Image();
    image.loading = 'lazy';
    image.alt = shot.caption;
    image.src = shot.src;
    strip.append(image);
  }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let index = 0;
  function describe() {
    caption.textContent = `${shots[index].caption} · ${index + 1}/${shots.length}`;
  }
  describe();
  strip.onscroll = () => {
    const next = Math.round(strip.scrollLeft / strip.clientWidth);
    if (next !== index && shots[next]) {
      index = next;
      describe();
    }
  };
  function step(direction: number) {
    const next = (index + direction + shots.length) % shots.length;
    const wrap = Math.abs(next - index) > 1;
    strip.scrollTo({ left: next * strip.clientWidth, behavior: reduced || wrap ? 'instant' : 'smooth' });
  }
  const [prev, next] = dialog.querySelectorAll<HTMLButtonElement>('figcaption button');
  prev.onclick = () => step(-1);
  next.onclick = () => step(1);
  dialog.onkeydown = (event) => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      step(event.key === 'ArrowLeft' ? -1 : 1);
    }
  };

  document.body.append(dialog);
  dialog.showModal();
  const from = card.getBoundingClientRect();
  const to = dialog.getBoundingClientRect();
  const dx = from.x + from.width / 2 - to.x - to.width / 2;
  const dy = from.y + from.height / 2 - to.y - to.height / 2;
  const motion = dialog.animate([
    { transform: `translate(${dx}px, ${dy}px) scale(${from.width / to.width})`, opacity: 0.3 },
    { transform: 'none', opacity: 1 },
  ], { duration: reduced ? 0 : 360, easing: 'cubic-bezier(.2,.75,.2,1)' });
  let closing = false;
  function close() {
    if (closing) return;
    closing = true;
    if (reduced || !motion.currentTime) return dialog.close();
    motion.playbackRate = -1.6;
    motion.play();
    motion.onfinish = () => dialog.close();
  }
  dialog.querySelector<HTMLButtonElement>('.detail-close')!.onclick = close;
  dialog.oncancel = (event) => { event.preventDefault(); close(); };
  dialog.onclick = (event) => { if (event.target === dialog) close(); };
  dialog.onclose = () => {
    dialog.remove();
    card.querySelector('button')?.focus({ preventScroll: true });
  };
}
