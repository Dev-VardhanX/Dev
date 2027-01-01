import './projects.css';
import { projects, type ProjectRecord } from './data/projects';
import { openProject } from './projectDetails';
import { pageInfo, projectPath } from './data/site';

function linkedProject() {
  const url = new URL(location.href);
  return url.pathname.match(/^\/work\/([a-z0-9-]+)\/?$/)?.[1] ?? url.searchParams.get('project');
}

function updatePageInfo(project?: ProjectRecord) {
  const { title, url, tags, schema } = pageInfo(project);
  document.title = title;
  document.querySelector('link[rel="canonical"]')?.setAttribute('href', url);
  for (const [name, content] of Object.entries(tags)) {
    document.querySelector(`meta[name="${name}"],meta[property="${name}"]`)?.setAttribute('content', content);
  }
  const data = document.querySelector('#page-schema');
  if (data) data.textContent = JSON.stringify(schema);
}

interface SlotPose {
  tx: number;      // % of card width
  ty: number;      // % of card height
  rot: number;     // degrees
  scale: number;
  opacity: number;
  dim: number;
  z: number;
}

interface ProgrammaticScroll {
  destIdx: number;
  destY: number;
  startedAt: number;
  lastScrollY: number;
}

// Exact Pillowfort showcase alternating fan curve
const DESKTOP_STOPS = [
  { tx: 0,  ty: 0,    rot: 0,   scale: 1.0,   opacity: 1, dim: 0.0 },
  { tx: 39, ty: -1.5, rot: 12,  scale: 0.777, opacity: 1, dim: 0.30 },
  { tx: 67, ty: -3.0, rot: -14, scale: 0.596, opacity: 1, dim: 0.42 },
  { tx: 86, ty: -4.0, rot: 8,   scale: 0.46,  opacity: 0, dim: 0.56 },
];

const MOBILE_STOPS = [
  { tx: 0,  ty: 0,    rot: 0,   scale: 1.0,  opacity: 1, dim: 0.0 },
  { tx: 29, ty: -1.5, rot: 10,  scale: 0.78, opacity: 1, dim: 0.34 },
  { tx: 48, ty: -3.0, rot: -12, scale: 0.61, opacity: 0.9, dim: 0.46 },
  { tx: 66, ty: -4.0, rot: 7,   scale: 0.48, opacity: 0, dim: 0.58 },
];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function modIndex(value: number, count: number): number {
  return ((value % count) + count) % count;
}

function samplePose(signedOffset: number, mobile: boolean): SlotPose {
  const stops = mobile ? MOBILE_STOPS : DESKTOP_STOPS;
  const sign = signedOffset < 0 ? -1 : 1;
  const d = Math.abs(signedOffset);
  const maxIdx = stops.length - 1;
  const clamped = Math.min(d, maxIdx);
  const i0 = Math.floor(clamped);
  const i1 = Math.min(i0 + 1, maxIdx);
  const frac = clamped - i0;

  const s0 = stops[i0];
  const s1 = stops[i1];

  const tx = lerp(s0.tx, s1.tx, frac) * sign;
  const ty = lerp(s0.ty, s1.ty, frac);
  const rot = lerp(s0.rot, s1.rot, frac) * sign;
  const scale = lerp(s0.scale, s1.scale, frac);
  const opacity = lerp(s0.opacity, s1.opacity, frac);
  const dim = lerp(s0.dim, s1.dim, frac);

  const z = d < 0.5
    ? 100
    : Math.max(10, Math.round(100 - Math.round(d * 10) * 2)) + (sign < 0 ? 1 : 0);

  return { tx, ty, rot, scale, opacity, dim, z };
}

function wrapDelta(index: number, pos: number, count: number): number {
  let d = (index - pos) % count;
  if (d > count / 2) d -= count;
  if (d < -count / 2) d += count;
  return d;
}

function buildCardElement(project: ProjectRecord): HTMLElement {
  const card = document.createElement('article');
  card.className = 'fan-card';
  card.dataset.palette = project.palette;
  card.dataset.id = project.id;

  const surface = document.createElement('div');
  surface.className = 'fan-card-surface';

  const art = document.createElement('div');
  art.className = project.isPhoneShot ? 'fan-card-art is-phone' : 'fan-card-art';

  const img = new Image();
  img.src = project.screenshot;
  img.alt = project.alt;
  img.loading = 'lazy';
  img.draggable = false;
  if (project.isPhoneShot) {
    const phone = document.createElement('div');
    phone.className = 'fan-phone-frame';
    phone.append(img);
    art.append(phone);
    if (project.details) {
      for (const shot of project.details.sideShots) {
        const side = phone.cloneNode(false) as HTMLElement;
        const preview = img.cloneNode() as HTMLImageElement;
        preview.src = shot;
        preview.alt = '';
        side.append(preview);
        art.append(side);
      }
    }
  } else {
    art.append(img);
  }

  const head = document.createElement('div');
  head.className = 'fan-card-head';
  const title = document.createElement('h3');
  title.className = 'fan-card-title';
  title.textContent = project.name;
  head.append(title);
  if (project.details) {
    const icon = new Image(32, 32);
    icon.src = project.details.icon;
    icon.alt = '';
    head.prepend(icon);
    const status = document.createElement('span');
    status.className = 'fan-card-badge';
    status.textContent = project.details.status ?? 'On Google Play';
    if (project.details.status) {
      const low = project.details.status.toLowerCase();
      if (low.includes('review')) status.dataset.status = 'review';
      else if (low.includes('testing')) status.dataset.status = 'testing';
      else if (low.includes('github') || low.includes('apk')) status.dataset.status = 'github';
      else if (low.includes('team')) status.dataset.status = 'sih';
      else if (low.includes('game')) status.dataset.status = 'game';
    }
    head.append(status);
  }

  if (project.isSample) {
    const badge = document.createElement('span');
    badge.className = 'fan-card-badge';
    badge.textContent = 'Sample';
    head.append(badge);
  }

  const detailsWrap = document.createElement('div');
  detailsWrap.className = 'fan-card-details-wrap';
  const details = document.createElement('div');
  details.className = 'fan-card-details';

  const desc = document.createElement('p');
  desc.className = 'fan-card-desc';
  desc.textContent = project.description;

  const techList = document.createElement('ul');
  techList.className = 'fan-card-tech';
  techList.setAttribute('aria-label', 'Technologies');
  for (const t of project.tech.slice(0, 3)) {
    const li = document.createElement('li');
    li.textContent = t;
    techList.append(li);
  }

  const actions = document.createElement('div');
  actions.className = 'fan-card-actions';

  if (project.details) {
    const explore = document.createElement('a');
    explore.href = projectPath(project.id);
    explore.setAttribute('aria-label', 'Explore ' + project.name);
    explore.className = 'fan-btn fan-btn--primary';
    explore.textContent = 'Explore project';
    explore.setAttribute('aria-haspopup', 'dialog');
    actions.append(explore);
  } else {
    const shotLink = document.createElement('a');
    shotLink.className = 'fan-btn fan-btn--soft';
    shotLink.href = project.screenshot;
    shotLink.setAttribute('aria-label', `View ${project.name} screenshot`);
    shotLink.textContent = 'Preview';
    actions.append(shotLink);
  }

  if (project.demo) {
    const demoLink = document.createElement('a');
    demoLink.className = 'fan-btn fan-btn--primary';
    demoLink.href = project.demo;
    demoLink.setAttribute('aria-label', `Try ${project.name} demo`);
    demoLink.innerHTML = '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M4.2 2.8l8.6 5.2-8.6 5.2z" fill="currentColor"/></svg><span>Try demo</span>';
    actions.append(demoLink);
  }

  details.append(desc, techList, actions);
  detailsWrap.append(details);

  const dimOverlay = document.createElement('span');
  dimOverlay.className = 'fan-card-dim';
  dimOverlay.setAttribute('aria-hidden', 'true');

  surface.append(art, head, detailsWrap, dimOverlay);
  card.append(surface);
  return card;
}

export function mountProjects(section: HTMLElement): void {
  if (!projects.length) {
    section.hidden = true;
    return;
  }

  const track = section.querySelector<HTMLElement>('.showcase-track')!;
  const stage = section.querySelector<HTMLElement>('.showcase-stage')!;
  const fan = section.querySelector<HTMLElement>('.showcase-fan')!;
  const controls = section.querySelector<HTMLElement>('.showcase-controls')!;
  const countEl = controls.querySelector<HTMLElement>('.project-count')!;
  const prevBtn = controls.querySelector<HTMLButtonElement>('[data-action="prev"]')!;
  const nextBtn = controls.querySelector<HTMLButtonElement>('[data-action="next"]')!;
  const picker = section.querySelector<HTMLButtonElement>('.project-picker')!;
  const dialog = section.querySelector<HTMLDialogElement>('dialog.project-index')!;
  const list = dialog.querySelector<HTMLElement>('.project-options')!;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const mobileMq = matchMedia('(max-width: 720px)');

  const count = projects.length;
  track.style.setProperty('--card-count', String(count));

  for (let i = 0; i < count; i++) {
    const snap = document.createElement('span');
    snap.className = 'showcase-snap';
    snap.style.setProperty('--snap-index', String(i));
    snap.setAttribute('aria-hidden', 'true');
    track.append(snap);
  }

  const cards: HTMLElement[] = [];
  const hoverAmounts = new Array<number>(count).fill(0);
  let current = 0;
  let frontClassIdx = -1;
  let active: HTMLDialogElement | undefined;
  let pos = 0;
  let targetPos = 0;
  let frame = 0;
  let lastNow = performance.now();
  let hoveredIndex: number | null = null;
  let programmatic: ProgrammaticScroll | null = null;

  // Drag state
  let dragId: number | null = null;
  let dragging = false;
  let dragMoved = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let dragStartPos = 0;
  let lastDragX = 0;
  let lastDragTime = 0;
  let dragVelocity = 0; // cards per second

  const options = projects.map((project, index) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    const thumb = new Image();
    thumb.alt = '';
    thumb.src = project.screenshot;
    thumb.loading = 'lazy';
    btn.append(thumb, project.name);
    btn.onclick = () => {
      goTo(index);
      dialog.close();
    };
    list.append(btn);
    return btn;
  });

  projects.forEach((project, index) => {
    const card = buildCardElement(project);
    card.addEventListener('pointerenter', () => {
      if (dragging || index === frontClassIdx) return;
      hoveredIndex = index;
      ensureAnimating();
    });
    card.addEventListener('pointerleave', () => {
      if (hoveredIndex === index) {
        hoveredIndex = null;
        ensureAnimating();
      }
    });
    card.addEventListener('click', (e) => {
      if (dragMoved) {
        e.preventDefault();
        return;
      }
      if (index !== current) {
        e.preventDefault();
        goTo(index);
      } else if (project.details) {
        if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        showProject(index, true);
      }
    });
    fan.append(card);
    cards.push(card);
  });

  function getScrollMetrics(): { startY: number; rangePx: number; stepPx: number } {
    const trackRect = track.getBoundingClientRect();
    const stageH = stage.offsetHeight || window.innerHeight;
    const stickyTop = Math.max(0, (window.innerHeight - stageH) * 0.5);
    const startY = window.scrollY + trackRect.top - stickyTop;
    const rangePx = Math.max(1, track.offsetHeight - stageH);
    const stepPx = count > 1 ? rangePx / (count - 1) : rangePx;
    return { startY, rangePx, stepPx };
  }

  function readScrollProgress(): number {
    if (count <= 1 || reduced.matches) return current;
    const { startY, rangePx } = getScrollMetrics();
    const p = (window.scrollY - startY) / rangePx;
    return Math.max(0, Math.min(count - 1, p * (count - 1)));
  }

  function normalizePos(): void {
    const wrapped = modIndex(pos, count);
    const shift = wrapped - pos;
    pos = wrapped;
    targetPos += shift;
    dragStartPos += shift;
  }

  function syncCounter(activeIndex: number): void {
    const clamped = modIndex(activeIndex, count);
    if (clamped !== current || countEl.textContent === '') {
      current = clamped;
      countEl.textContent = `${current + 1} / ${count}`;
      options.forEach((opt, i) => opt.setAttribute('aria-current', String(i === current)));
    }
  }

  function syncFrontClasses(activeIndex: number): void {
    const clamped = activeIndex < 0 ? -1 : modIndex(activeIndex, count);
    if (clamped === frontClassIdx) return;
    frontClassIdx = clamped;
    if (clamped >= 0 && hoveredIndex === clamped) hoveredIndex = null;
    cards.forEach((card, i) => {
      const isFront = i === clamped;
      card.classList.toggle('is-front', isFront);
      card.tabIndex = isFront ? -1 : 0;
      card.setAttribute('aria-label', isFront ? '' : `Show ${projects[i].name}`);
      if (isFront) {
        card.removeAttribute('role');
      } else {
        card.setAttribute('role', 'button');
      }
      card.querySelectorAll<HTMLElement>('a, button').forEach((link) => {
        link.tabIndex = isFront ? 0 : -1;
      });
    });
  }

  function showProject(index: number, push: boolean) {
    const project = projects[index];
    if (active || !project.details) return;
    const target = new URL(location.href);
    target.pathname = projectPath(project.id);
    target.searchParams.delete('project');
    target.hash = '';
    if (push) history.pushState({ ...history.state, fromDeck: true }, '', target);
    else if (target.href !== location.href) history.replaceState(history.state, '', target);
    updatePageInfo(project);
    const detail = openProject(project, project.details, cards[index]);
    active = detail;
    detail.addEventListener('close', () => {
      active = undefined;
      const url = new URL(location.href);
      updatePageInfo();
      if (linkedProject() !== project.id) return;
      if (history.state?.fromDeck) history.back();
      else {
        url.pathname = '/';
        url.searchParams.delete('project');
        history.replaceState(history.state, '', url);
      }
    }, { once: true });
  }

  function followLink() {
    const id = linkedProject();
    const index = projects.findIndex(p => p.id === id);
    if (active && active.dataset.project !== id) {
      if (index >= 0) active.addEventListener('close', followLink, { once: true });
      // Follow the same animated exit as Escape, even on older mobile browsers.
      if (active.dispatchEvent(new Event('cancel', { cancelable: true }))) active.close();
      return;
    }
    if (index < 0) return;
    requestAnimationFrame(() => {
      if (active || linkedProject() !== id) return;
      scrollToUnwrapped(index, index, true);
      showProject(index, false);
    });
  }

  function renderFan(): void {
    const mobile = mobileMq.matches;
    for (let i = 0; i < count; i++) {
      const card = cards[i];
      const delta = wrapDelta(i, pos, count);
      const pose = samplePose(delta, mobile);
      const h = i === frontClassIdx ? 0 : hoverAmounts[i];

      const finalScale = pose.scale * (1 + 0.032 * h);
      const finalTy = pose.ty - 1.2 * h;
      const finalDim = Math.max(0, pose.dim - 0.14 * h);

      card.style.transform = `translate3d(${pose.tx.toFixed(2)}%, ${finalTy.toFixed(2)}%, 0) rotate(${pose.rot.toFixed(2)}deg) scale(${finalScale.toFixed(3)})`;
      card.style.zIndex = String(pose.z);
      card.style.opacity = pose.opacity.toFixed(3);
      card.style.setProperty('--fan-dim', finalDim.toFixed(3));
      card.inert = pose.opacity <= 0.08;
      card.style.pointerEvents = pose.opacity > 0.08 ? 'auto' : 'none';
    }
  }

  function tick(now: number): void {
    frame = 0;
    const dt = Math.min(Math.max((now - lastNow) * 0.001, 0.001), 0.05);
    lastNow = now;

    // Release programmatic lock once smooth scroll finishes or times out
    if (programmatic) {
      const curY = window.scrollY;
      const distY = Math.abs(curY - programmatic.destY);
      const elapsed = now - programmatic.startedAt;
      if (distY <= 2 || elapsed > 1200) {
        programmatic = null;
      } else {
        programmatic.lastScrollY = curY;
      }
    }

    if (reduced.matches) {
      pos = targetPos;
      hoverAmounts.fill(0);
      syncCounter(Math.round(pos));
      syncFrontClasses(Math.round(pos));
      renderFan();
      return;
    }

    // Smooth rate-independent follow:
    // - active drag: crisp damped follow (26) so fast whips glide cleanly with zero teleporting
    // - scroll-driven: matches Pillowfort's exact 0.18 @ 60Hz feel (12)
    // - click/flick settle: smooth ease-out (14)
    const rate = dragging ? 26 : programmatic ? 14 : 12;
    const follow = 1 - Math.exp(-rate * dt);
    const delta = targetPos - pos;
    pos += delta * follow;

    let stillMoving = Math.abs(delta) > 0.0012;
    if (!stillMoving) {
      pos = targetPos;
      if (!dragging && !programmatic) {
        normalizePos();
      }
    }

    // Smooth back-card hover interpolation (zero jarring pop during fast cursor sweeps)
    const hoverFollow = 1 - Math.exp(-16 * dt);
    for (let i = 0; i < count; i++) {
      const want = !dragging && !programmatic && hoveredIndex === i && i !== frontClassIdx ? 1 : 0;
      const hd = want - hoverAmounts[i];
      if (Math.abs(hd) > 0.004) {
        hoverAmounts[i] += hd * hoverFollow;
        stillMoving = true;
      } else {
        hoverAmounts[i] = want;
      }
    }

    const rounded = Math.round(pos);
    syncCounter(rounded);

    // Fold drawers cleanly while whipping fast across cards so none poke out behind the deck
    const isWhipping = dragging && (Math.abs(dragVelocity) > 1.8 || Math.abs(delta) > 0.35);
    syncFrontClasses(isWhipping ? -1 : rounded);

    renderFan();

    if (stillMoving || programmatic !== null) {
      frame = requestAnimationFrame(tick);
    }
  }

  function ensureAnimating(): void {
    if (!frame) {
      lastNow = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }

  function cancelProgrammatic(): void {
    if (!programmatic) return;
    programmatic = null;
    normalizePos();
  }

  function onScroll(): void {
    if (reduced.matches || dragging || programmatic) return;
    targetPos = readScrollProgress();
    ensureAnimating();
  }

  function scrollToUnwrapped(destUnwrapped: number, destIdx: number, instant = false): void {
    hoveredIndex = null;

    if (reduced.matches) {
      programmatic = null;
      if (instant) stage.scrollIntoView({ block: 'center', behavior: 'instant' });
      pos = destIdx;
      targetPos = destIdx;
      syncCounter(destIdx);
      syncFrontClasses(destIdx);
      renderFan();
      return;
    }

    const { startY, stepPx } = getScrollMetrics();
    const destY = startY + destIdx * stepPx;
    targetPos = destUnwrapped;
    syncCounter(destIdx);

    if (instant) {
      programmatic = null;
      pos = destIdx;
      targetPos = destIdx;
      window.scrollTo({ top: destY, behavior: 'instant' });
      syncFrontClasses(destIdx);
      renderFan();
      return;
    }

    programmatic = {
      destIdx,
      destY,
      startedAt: performance.now(),
      lastScrollY: window.scrollY,
    };
    window.scrollTo({ top: destY, behavior: 'smooth' });
    ensureAnimating();
  }

  function goTo(index: number): void {
    const destIdx = modIndex(index, count);
    const shortDelta = wrapDelta(destIdx, pos, count);
    scrollToUnwrapped(pos + shortDelta, destIdx, false);
  }

  // Real user vertical input immediately hands control back to vertical scrolling
  window.addEventListener('wheel', cancelProgrammatic, { passive: true });
  window.addEventListener('touchmove', cancelProgrammatic, { passive: true });
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', () => {
    if (!reduced.matches && !dragging && !programmatic) {
      targetPos = readScrollProgress();
      ensureAnimating();
    } else {
      renderFan();
    }
  });

  // Keyboard support inside the showcase
  fan.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      goTo(current - 1);
      return;
    }
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      goTo(current + 1);
      return;
    }
    if ((e.key === 'Enter' || e.key === ' ') && e.target instanceof HTMLElement && e.target.classList.contains('fan-card')) {
      const idx = cards.indexOf(e.target);
      if (idx !== -1 && idx !== current) {
        e.preventDefault();
        goTo(idx);
      }
    }
  });

  // Buttery circular drag/flick with damped rAF follow, velocity settle & zero scroll fight
  fan.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    if (e.target instanceof Element && e.target.closest('a, button')) return;
    cancelProgrammatic();
    dragId = e.pointerId;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    lastDragX = e.clientX;
    lastDragTime = performance.now();
    dragStartPos = pos;
    dragVelocity = 0;
    dragMoved = false;
    dragging = false;
  });

  fan.addEventListener('pointermove', (e) => {
    if (e.pointerId !== dragId) return;
    const dx = e.clientX - dragStartX;
    const dy = e.clientY - dragStartY;

    if (!dragging) {
      // Respect vertical touch scrolling instead of hijacking it
      if (Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) {
        dragId = null;
        return;
      }
      if (Math.abs(dx) < 6) return;
      dragging = true;
      dragMoved = true;
      hoveredIndex = null;
      fan.classList.add('is-dragging');
      try { fan.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    }

    const now = performance.now();
    const cardW = cards[0]?.getBoundingClientRect().width || 380;
    const scalePx = Math.max(180, cardW * 0.72);
    const instDt = Math.max(0.004, (now - lastDragTime) * 0.001);
    const instVel = -(e.clientX - lastDragX) / scalePx / instDt;
    dragVelocity = lerp(dragVelocity, instVel, 0.35);
    lastDragX = e.clientX;
    lastDragTime = now;

    // Continuous unwrapped circular axis — zero hard wall at 0 or count-1!
    targetPos = dragStartPos - dx / scalePx;
    ensureAnimating();
  });

  const endDrag = (e: PointerEvent) => {
    if (e.pointerId !== dragId) return;
    const wasDragging = dragging;
    dragging = false;
    dragId = null;
    fan.classList.remove('is-dragging');
    try { fan.releasePointerCapture(e.pointerId); } catch { /* ignore */ }

    if (wasDragging) {
      // Zero momentum if pointer paused before releasing
      const paused = performance.now() - lastDragTime > 90;
      const v = paused ? 0 : Math.max(-14, Math.min(14, dragVelocity));
      const throwCards = Math.max(-2, Math.min(2, v * 0.14));
      const snappedUnwrapped = Math.round(targetPos + throwCards);
      const destIdx = modIndex(snappedUnwrapped, count);
      dragVelocity = 0;
      scrollToUnwrapped(snappedUnwrapped, destIdx, false);
      setTimeout(() => { dragMoved = false; }, 80);
    } else {
      dragVelocity = 0;
      dragMoved = false;
    }
  };
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);
  fan.addEventListener('lostpointercapture', endDrag);

  prevBtn.onclick = () => goTo(current - 1);
  nextBtn.onclick = () => goTo(current + 1);
  picker.onclick = () => {
    dialog.showModal();
    options[current].focus();
  };
  dialog.querySelector('button')!.onclick = () => dialog.close();
  dialog.onclick = (e) => { if (e.target === dialog) dialog.close(); };

  mobileMq.addEventListener('change', renderFan);
  reduced.addEventListener('change', () => {
    programmatic = null;
    if (reduced.matches) {
      normalizePos();
      targetPos = current;
      pos = current;
      hoverAmounts.fill(0);
      syncFrontClasses(current);
      renderFan();
    } else {
      targetPos = readScrollProgress();
      ensureAnimating();
    }
  });

  controls.hidden = count <= 1;
  picker.hidden = count <= 1;

  pos = targetPos = readScrollProgress();
  syncCounter(Math.round(pos));
  syncFrontClasses(Math.round(pos));
  renderFan();
  window.addEventListener('popstate', followLink);
  followLink();
}
