import type { AchievementRecord } from './data/achievements';
import './achievements.css';

const palettes = [
  ['#1a5295', '#bcdcff', '#ff798a'],
  ['#216d60', '#bcebd8', '#ffa848'],
  ['#a04925', '#ffe2a0', '#61bcb5'],
  ['#62429b', '#dfcdff', '#fa8ba8'],
  ['#a63762', '#ffd3dc', '#76b0ee'],
  ['#11667a', '#bdebf8', '#ff9b52'],
  ['#4445a1', '#cfd2ff', '#ef7993'],
];

function certificate(record: AchievementRecord, index: number) {
  const paper = document.createElement('div');
  paper.className = 'paper';
  if (record.imageUrl) {
    const image = new Image();
    image.src = record.imageUrl;
    image.alt = record.imageAlt ?? record.title;
    paper.append(image);
    return paper;
  }

  // Three different print layouts, with a foil seal and a signed lower margin.
  const [ink, tint, ribbon] = palettes[index % palettes.length];
  paper.style.setProperty('--print', ink);
  paper.style.setProperty('--tint', tint);
  paper.style.setProperty('--ribbon', ribbon);
  paper.dataset.layout = ['waves', 'classic', 'sun', 'waves', 'classic', 'sun', 'classic'][index % 7];
  paper.innerHTML = `
    <div class="engraving"></div>
    <div class="imprint"></div>
    <div class="event"></div>
    <div class="result"></div>
    <div class="recipient">Devardhan</div>
    <div class="signature"></div>
    <div class="seal"><i>★</i></div>
    <div class="issued"></div>`;
  paper.querySelector('.imprint')!.textContent = record.issuer;
  paper.querySelector('.event')!.textContent = record.title;
  paper.querySelector('.result')!.textContent = record.outcome;
  paper.querySelector('.signature')!.textContent = record.issuer.split(' ')[0];
  paper.querySelector('.issued')!.textContent = record.date;
  return paper;
}

export function mountAchievements(section: HTMLElement, records: AchievementRecord[]) {
  if (!records.length) return;
  const track = section.querySelector<HTMLElement>('.achievements-track')!;
  const viewport = track.parentElement!;
  viewport.style.setProperty('--count', String(records.length));
  const dialog = section.querySelector('dialog')!;
  const preview = dialog.querySelector('.preview-paper')!;
  const toggle = section.querySelector<HTMLButtonElement>('[data-action=toggle]')!;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = false;
  let hovering = false;
  let visible = false;
  let frame = 0;
  let last = 0;
  let step = 0;
  let offset = 0;
  let destination: number | null = null;
  let drag: { id: number; start: number; offset: number } | undefined;
  let swiped = false;

  const items = records.map((record, index) => {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-label', [record.isSample ? 'Sample certificate' : 'Certificate',
      record.title, record.outcome, record.issuer, record.date].join(', '));
    button.style.setProperty('--angle', [-3, 2, -1.5, 3, -2, 1.5, 2.5][index % 7] + 'deg');
    const sheet = certificate(record, index);
    if (record.isSample) {
      const label = document.createElement('small');
      label.textContent = 'Sample';
      sheet.append(label);
    }
    button.append(sheet);
    button.addEventListener('click', event => {
      if (swiped && event.detail) return;
      preview.replaceChildren(sheet.cloneNode(true));
      if (record.credentialUrl) {
        const link = document.createElement('a');
        link.href = record.credentialUrl;
        link.textContent = 'View credential ↗';
        preview.append(link);
      }
      dialog.showModal();
      sync();
    });
    button.addEventListener('focus', () => {
      if (button.matches(':focus-visible')) {
        destination = null;
        offset = -index * step;
        paint();
        sync();
      }
    });
    item.append(button);
    track.append(item);
    return item;
  });

  // Wrap individual sheets outside the viewport. Each certificate exists once,
  // so the entire row stays clickable and has a single keyboard reading order.
  function paint() {
    if (!step || reduced.matches) return;
    const span = step * items.length;
    items.forEach((item, i) => {
      const x = (offset + i * step) % span;
      const centered = x - Math.round(x / span) * span;
      item.style.transform = 'translate3d(' + centered + 'px,0,0)';
    });
  }

  function tick(now: number) {
    const dt = Math.max(0, Math.min(now - last, 60));
    last = now;
    if (destination !== null) {
      offset += (destination - offset) * (1 - Math.exp(-dt / 65));
      if (Math.abs(destination - offset) < .5) {
        offset = destination;
        destination = null;
        paint();
        sync();
        return;
      }
    } else {
      offset += dt * .022;
    }
    paint();
    frame = requestAnimationFrame(tick);
  }

  function sync() {
    cancelAnimationFrame(frame);
    toggle.setAttribute('aria-label', paused ? 'Resume certificates' : 'Pause certificates');
    toggle.classList.toggle('paused', paused);
    const autoplay = !paused && !hovering && !track.querySelector(':focus-visible');
    if (visible && !reduced.matches && !drag && !dialog.open && (destination !== null || autoplay)) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }

  toggle.onclick = () => { paused = !paused; sync(); };
  function advance(direction: number) {
    if (reduced.matches) {
      viewport.scrollBy({ left: direction * step });
    } else {
      destination = (destination ?? offset) - direction * step;
      sync();
    }
  }
  section.querySelector<HTMLButtonElement>('[data-action=previous]')!.onclick = () => advance(-1);
  section.querySelector<HTMLButtonElement>('[data-action=next]')!.onclick = () => advance(1);
  dialog.querySelector('button')!.onclick = () => dialog.close();
  dialog.onclick = e => { if (e.target === dialog) dialog.close(); };
  dialog.onclose = () => { hovering = matchMedia('(hover: hover)').matches && viewport.matches(':hover'); sync(); };
  track.addEventListener('focusout', () => queueMicrotask(sync));
  viewport.onpointerenter = e => { hovering = e.pointerType === 'mouse'; sync(); };
  viewport.onpointerleave = () => { hovering = false; sync(); };
  viewport.onpointerdown = e => {
    swiped = false;
    if (reduced.matches || !e.isPrimary || e.button !== 0) return;
    destination = null;
    drag = { id: e.pointerId, start: e.clientX, offset };
    sync();
  };
  viewport.onpointermove = e => {
    if (drag?.id !== e.pointerId) return;
    const dx = e.clientX - drag.start;
    if (!swiped && Math.abs(dx) < 5) return;
    swiped = true;
    viewport.setPointerCapture(e.pointerId);
    offset = drag.offset + dx;
    paint();
  };
  function release(e: PointerEvent) {
    if (drag?.id === e.pointerId) { drag = undefined; sync(); }
  }
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(viewport);
  new ResizeObserver(() => {
    const width = items[0].getBoundingClientRect().width;
    destination = null;
    offset = step ? offset * width / step : 0;
    step = width;
    paint();
  }).observe(items[0]);
  reduced.onchange = () => { destination = null; viewport.scrollLeft = 0; paint(); sync(); };
}
