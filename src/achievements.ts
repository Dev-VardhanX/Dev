import type { AchievementRecord } from './data/achievements';
import type { CertPalette } from './certificateTexture';
import { PaperClothesline } from './paperSim';
import './achievements.css';

const palettes: Array<[string, string, string]> = [
  ['#1a5295', '#bcdcff', '#ff798a'],
  ['#216d60', '#bcebd8', '#ffa848'],
  ['#a04925', '#ffe2a0', '#61bcb5'],
  ['#62429b', '#dfcdff', '#fa8ba8'],
  ['#a63762', '#ffd3dc', '#76b0ee'],
  ['#11667a', '#bdebf8', '#ff9b52'],
  ['#4445a1', '#cfd2ff', '#ef7993'],
];

const layouts: Array<'waves' | 'classic' | 'sun'> = [
  'waves', 'classic', 'sun', 'waves', 'classic', 'sun', 'classic',
];

const restAngles = [-3, 2, -1.5, 3, -2, 1.5, 2.5];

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
  paper.dataset.layout = layouts[index % layouts.length];
  paper.innerHTML = `
    <div class="engraving"></div>
    <div class="imprint"></div>
    <div class="event"></div>
    <div class="result"></div>
    <div class="recipient">Dev Vardhan</div>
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

  const certPalettes: CertPalette[] = records.map((_, index) => {
    const [ink, tint, ribbon] = palettes[index % palettes.length];
    return { ink, tint, ribbon, layout: layouts[index % layouts.length] };
  });

  const buttons: HTMLButtonElement[] = [];
  const items = records.map((record, index) => {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-label', [record.isSample ? 'Sample certificate' : 'Certificate',
      record.title, record.outcome, record.issuer, record.date].join(', '));
    button.style.setProperty('--angle', restAngles[index % restAngles.length] + 'deg');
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
    buttons.push(button);
    item.append(button);
    track.append(item);
    return item;
  });

  // Shared WebGL cloth/paper simulation canvas (falls back cleanly to static DOM paper if reduced motion or no WebGL)
  let paperSim: PaperClothesline | null = null;
  function mountPaperSim() {
    if (paperSim || reduced.matches) return;
    try {
      paperSim = new PaperClothesline(viewport, records, certPalettes, restAngles);
      section.classList.add('has-paper-mesh');
    } catch {
      paperSim = null;
      section.classList.remove('has-paper-mesh');
    }
  }
  function unmountPaperSim() {
    if (!paperSim) return;
    paperSim.dispose();
    paperSim = null;
    section.classList.remove('has-paper-mesh');
  }
  mountPaperSim();

  const anchors = records.map(() => ({ x: 0, y: 0, w: 0, h: 0 }));
  function sampleAnchors() {
    const vpRect = viewport.getBoundingClientRect();
    for (let i = 0; i < buttons.length; i++) {
      const r = buttons[i].getBoundingClientRect();
      anchors[i].x = r.left - vpRect.left + r.width * 0.5;
      anchors[i].y = r.top - vpRect.top;
      anchors[i].w = r.width;
      anchors[i].h = r.height;
    }
  }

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
    const dtMs = Math.max(0, Math.min(now - last, 60));
    last = now;

    const autoplay = !paused && !hovering && !drag && !track.querySelector(':focus-visible');
    if (destination !== null) {
      offset += (destination - offset) * (1 - Math.exp(-dtMs / 65));
      if (Math.abs(destination - offset) < .5) {
        offset = destination;
        destination = null;
      }
      paint();
    } else if (autoplay) {
      offset += dtMs * .022;
      paint();
    }

    if (paperSim) {
      sampleAnchors();
      paperSim.update(dtMs * 0.001, anchors);
      // Keep running so breeze sway, hover curl, and inertia settle continuously while visible!
      frame = requestAnimationFrame(tick);
      return;
    }

    if (destination !== null || autoplay) {
      frame = requestAnimationFrame(tick);
    } else {
      frame = 0;
    }
  }

  function sync() {
    cancelAnimationFrame(frame);
    frame = 0;
    toggle.setAttribute('aria-label', paused ? 'Resume certificates' : 'Pause certificates');
    toggle.classList.toggle('paused', paused);
    const autoplay = !paused && !hovering && !track.querySelector(':focus-visible');
    const needsLoop = visible && !reduced.matches && !dialog.open && (
      Boolean(paperSim) || (!drag && (destination !== null || autoplay))
    );
    if (needsLoop) {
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
      // Give the hanging papers an immediate crisp inertial swing as the arrow moves the rope!
      paperSim?.kickAll(direction * 420);
      sync();
    }
  }
  section.querySelector<HTMLButtonElement>('[data-action=previous]')!.onclick = () => advance(-1);
  section.querySelector<HTMLButtonElement>('[data-action=next]')!.onclick = () => advance(1);
  dialog.querySelector('button')!.onclick = () => dialog.close();
  dialog.onclick = e => { if (e.target === dialog) dialog.close(); };
  dialog.onclose = () => {
    hovering = matchMedia('(hover: hover)').matches && viewport.matches(':hover');
    sync();
  };
  track.addEventListener('focusout', () => queueMicrotask(sync));
  viewport.onpointerenter = e => {
    hovering = e.pointerType === 'mouse';
    paperSim?.setPointer(e.clientX, e.clientY, 1 / 60);
    sync();
  };
  viewport.onpointerleave = () => {
    hovering = false;
    paperSim?.clearPointer();
    sync();
  };
  viewport.onpointerdown = e => {
    swiped = false;
    paperSim?.setPointer(e.clientX, e.clientY, 1 / 60);
    if (reduced.matches || !e.isPrimary || e.button !== 0) return;
    destination = null;
    drag = { id: e.pointerId, start: e.clientX, offset };
    sync();
  };
  viewport.onpointermove = e => {
    paperSim?.setPointer(e.clientX, e.clientY, 1 / 60);
    if (drag?.id !== e.pointerId) return;
    const dx = e.clientX - drag.start;
    if (!swiped && Math.abs(dx) < 5) return;
    swiped = true;
    viewport.setPointerCapture(e.pointerId);
    offset = drag.offset + dx;
    paint();
  };
  function release(e: PointerEvent) {
    if (drag?.id === e.pointerId) {
      drag = undefined;
      if (e.pointerType !== 'mouse') paperSim?.clearPointer();
      sync();
    }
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
    paperSim?.resize();
    if (paperSim) {
      sampleAnchors();
      paperSim.update(1 / 60, anchors);
    }
  }).observe(viewport);
  reduced.onchange = () => {
    destination = null;
    viewport.scrollLeft = 0;
    if (reduced.matches) {
      unmountPaperSim();
    } else {
      mountPaperSim();
      paperSim?.resize();
    }
    paint();
    sync();
  };
}
