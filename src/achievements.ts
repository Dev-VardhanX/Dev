import { LooseLine } from './looseLine';
import type { AchievementRecord } from './data/achievements';
import { PaperClothesline, type PaperAnchor } from './paperSim';
import { RopeSimulation, type RopeEnd, type RopeSample } from './ropeSim';
import './achievements.css';

const restAngles = [-2.5, 2, -1.2, 2.4, -1.8, 1.5, 2.2];
const PEG_PIVOT_Y = 30;
const SVG_NS = 'http://www.w3.org/2000/svg';

function svgEl<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string> = {}): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, v);
  }
  return el;
}

interface RopeDom {
  svg: SVGSVGElement;
  shadowPath: SVGPathElement;
  outlinePath: SVGPathElement;
  basePath: SVGPathElement;
  twistPath: SVGPathElement;
  hitPath: SVGPathElement;
  leftHookGroup: SVGGElement;
  rightHookGroup: SVGGElement;
  leftHalo: SVGCircleElement;
  rightHalo: SVGCircleElement;
  leftKnotGroup: SVGGElement;
  rightKnotGroup: SVGGElement;
}

function createRopeHook(side: RopeEnd): { group: SVGGElement; halo: SVGCircleElement } {
  const group = svgEl('g', {
    class: `rope-hook rope-hook--${side}`,
    role: 'button',
    tabindex: '-1',
    'aria-label': `Reattach ${side} end of clothesline`,
  });
  const halo = svgEl('circle', { class: 'rope-hook-halo', cx: '0', cy: '0', r: '23' });
  const plateShadow = svgEl('circle', { cx: '0', cy: '3', r: '13', fill: 'rgba(28, 60, 96, 0.22)' });
  const plate = svgEl('circle', {
    cx: '0',
    cy: '0',
    r: '12',
    fill: '#f6d69c',
    stroke: '#8a522b',
    'stroke-width': '2.4',
  });
  const rim = svgEl('circle', { cx: '0', cy: '0', r: '7.5', fill: '#d69755', stroke: '#8a522b', 'stroke-width': '1.6' });
  const pin = svgEl('circle', { cx: '-1.5', cy: '-1.5', r: '2.5', fill: '#fff5d8' });
  const hit = svgEl('circle', { class: 'rope-hook-hit', cx: '0', cy: '0', r: '28', fill: 'transparent' });
  group.append(halo, plateShadow, plate, rim, pin, hit);
  return { group, halo };
}

function createRopeKnot(side: RopeEnd): SVGGElement {
  const group = svgEl('g', {
    class: `rope-knot rope-knot--${side}`,
    'aria-label': `Drag ${side} rope end to detach or reattach`,
  });
  const hit = svgEl('circle', { class: 'rope-knot-hit', cx: '0', cy: '0', r: '30', fill: 'transparent' });
  const tail = svgEl('path', {
    d: side === 'left' ? 'M -2 2 Q -10 12 -7 22' : 'M 2 2 Q 10 12 7 22',
    fill: 'none',
    stroke: '#c98a4a',
    'stroke-width': '5.5',
    'stroke-linecap': 'round',
  });
  const tailHi = svgEl('path', {
    d: side === 'left' ? 'M -2 2 Q -10 12 -7 22' : 'M 2 2 Q 10 12 7 22',
    fill: 'none',
    stroke: '#f8d89b',
    'stroke-width': '2',
    'stroke-dasharray': '3 3',
    'stroke-linecap': 'round',
  });
  const knotShadow = svgEl('ellipse', { cx: '0', cy: '3', rx: '9', ry: '7.5', fill: 'rgba(28, 60, 96, 0.24)' });
  const knotBody = svgEl('ellipse', {
    cx: '0',
    cy: '0',
    rx: '8.5',
    ry: '7',
    fill: '#e3ad68',
    stroke: '#8a522b',
    'stroke-width': '2.1',
  });
  const wrap1 = svgEl('path', {
    d: 'M -4 -6 Q 0 0 -3 6',
    fill: 'none',
    stroke: '#9a5f32',
    'stroke-width': '1.8',
    'stroke-linecap': 'round',
  });
  const wrap2 = svgEl('path', {
    d: 'M 2 -6 Q 5 0 2 6',
    fill: 'none',
    stroke: '#fff0c8',
    'stroke-width': '1.6',
    'stroke-linecap': 'round',
  });
  group.append(tail, tailHi, knotShadow, knotBody, wrap1, wrap2, hit);
  return group;
}

function buildRopeDom(): RopeDom {
  const svg = svgEl('svg', { class: 'rope-svg', 'aria-hidden': 'false' });
  const shadowPath = svgEl('path', { class: 'rope-shadow' });
  const outlinePath = svgEl('path', { class: 'rope-outline' });
  const basePath = svgEl('path', { class: 'rope-base' });
  const twistPath = svgEl('path', { class: 'rope-twist' });
  const hitPath = svgEl('path', { class: 'rope-hit' });

  const leftHook = createRopeHook('left');
  const rightHook = createRopeHook('right');
  const leftKnotGroup = createRopeKnot('left');
  const rightKnotGroup = createRopeKnot('right');

  svg.append(
    leftHook.group,
    rightHook.group,
    shadowPath,
    outlinePath,
    basePath,
    twistPath,
    hitPath,
    leftKnotGroup,
    rightKnotGroup
  );

  return {
    svg,
    shadowPath,
    outlinePath,
    basePath,
    twistPath,
    hitPath,
    leftHookGroup: leftHook.group,
    rightHookGroup: rightHook.group,
    leftHalo: leftHook.halo,
    rightHalo: rightHook.halo,
    leftKnotGroup,
    rightKnotGroup,
  };
}

export function mountAchievements(section: HTMLElement, records: AchievementRecord[]) {
  if (!records.length) return;
  const track = section.querySelector<HTMLElement>('.achievements-track')!;
  const viewport = track.parentElement!;
  viewport.style.setProperty('--count', String(records.length));
  const dialog = section.querySelector('dialog')!;
  const preview = dialog.querySelector('.preview-paper')!;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  const reattachBtn = document.createElement('button');
  reattachBtn.type = 'button';
  reattachBtn.className = 'rope-reattach';
  reattachBtn.dataset.action = 'reattach';
  reattachBtn.hidden = true;
  reattachBtn.setAttribute('aria-label', 'Reattach clothesline rope');
  reattachBtn.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12a7 7 0 0 1 12.1-4.8L19 9m0-5v5h-5M19 12a7 7 0 0 1-12.1 4.8L5 15m0 5v-5h5"/></svg><span>Reattach rope</span>`;
  viewport.append(reattachBtn);

  let visible = false;
  let frame = 0;
  let last = 0;
  let ropeDragId: number | null = null;
  let certRopeDrag: { id: number; index: number; startX: number; startY: number; moved: boolean } | undefined;
  let draggedCert = false;
  let pointerX = 0, pointerY = 0;
  const footer = document.getElementById('contact')!;
  let returning: ((dt: number) => void) | undefined;
  let overlay = false;
  let overlayTop = 0;

  // Fixed rope arc fractions & resting X positions for each certificate (single-rope static row)
  const ropeTs = records.map(() => 0.5);
  const restCenterX = records.map(() => 0);


  let vpWidth = viewport.clientWidth || window.innerWidth;
  let certW = 228;
  const minAspect = Math.min(...records.map(record => record.aspect));

  const images: { image: HTMLImageElement; aspect: number }[] = [];
  const buttons: HTMLButtonElement[] = [];
  const items = records.map((record, index) => {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-haspopup', 'dialog');
    const description = [record.title, record.outcome, record.issuer, record.date].join(', ');
    button.setAttribute('aria-label', 'Certificate: ' + description);
    button.style.setProperty('--angle', restAngles[index % restAngles.length] + 'deg');
    const sheet = document.createElement('div');
    sheet.className = 'paper';
    sheet.style.setProperty('--aspect', String(record.aspect));
    const image = new Image();
    image.alt = 'Dev Vardhan, ' + description;
    image.draggable = false;
    image.src = record.imageUrl;
    images.push({ image, aspect: record.aspect });
    sheet.append(image);
    button.append(sheet);
    button.addEventListener('click', event => {
      if (returning || (draggedCert && event.detail)) return;
      const caption = document.createElement('p');
      const title = document.createElement('strong');
      title.textContent = record.title;
      caption.append(title, [record.outcome, record.issuer, record.date].join(' \u00b7 '));
      openPreview(index, sheet, caption);
    });
    button.addEventListener('pointerdown', e => {
      if (returning || reduced.matches || !e.isPrimary || e.button !== 0) return;
      if (!paperSim || certRopeDrag || ropeDragId !== null) return;
      button.setPointerCapture(e.pointerId);
      draggedCert = false;
      // Dragging any peg or certificate (> 5px) pulls & stretches the elastic rope; tapping opens the preview!
      certRopeDrag = { id: e.pointerId, index, startX: e.clientX, startY: e.clientY, moved: false };
      e.stopPropagation();
    });
    buttons.push(button);
    item.append(button);
    track.append(item);
    return item;
  });

  // Stable mobile targets share the moving papers' preview and animation.
  const shortcuts = document.createElement('div');
  shortcuts.className = 'certificate-shortcuts';
  shortcuts.setAttribute('role', 'group');
  shortcuts.setAttribute('aria-label', 'View certificates');
  let shortcut: HTMLButtonElement | undefined;
  records.forEach((record, index) => {
    const link = document.createElement('button');
    link.type = 'button';
    link.setAttribute('aria-haspopup', 'dialog');
    link.textContent = record.shortTitle ?? record.title;
    link.onclick = () => {
      shortcut = link;
      buttons[index].click();
    };
    shortcuts.append(link);
  });
  viewport.after(shortcuts);

  const loose = new LooseLine();
  const rope = new RopeSimulation();
  const ropeDom = buildRopeDom();
  const ropeSample: RopeSample = { x: 0, y: 0, vx: 0, vy: 0, angle: 0 };

  let paperSim: PaperClothesline | null = null;
  function mountPaperSim() {
    if (paperSim || reduced.matches) return;
    try {
      paperSim = new PaperClothesline(viewport, images, restAngles);
      viewport.append(ropeDom.svg);
      section.classList.add('has-paper-mesh');
    } catch (error) {
      console.warn('Using static certificates because WebGL could not start.', error);
      paperSim?.dispose();
      paperSim = null;
      ropeDom.svg.remove();
      section.classList.remove('has-paper-mesh');
    }
  }
  function unmountPaperSim() {
    if (!paperSim) return;
    paperSim.dispose();
    paperSim = null;
    ropeDom.svg.remove();
    section.classList.remove('has-paper-mesh');
    buttons.forEach(btn => { btn.style.transform = ''; });
  }

  const anchors: PaperAnchor[] = records.map(() => ({
    x: 0, y: 0, w: 0, h: 0, ropeAngle: 0, clearance: Infinity, pegAngle: 0, pegLength: 17,
  }));

  function layoutRowAndBounds() {
    vpWidth = viewport.clientWidth || window.innerWidth;
    const hookInset = Math.max(20, Math.min(44, vpWidth * 0.03));
    const leftHookX = hookInset;
    const rightHookX = Math.max(leftHookX + 140, vpWidth - hookInset);
    const span = rightHookX - leftHookX;

    // Evenly fit all certificates side-by-side along the single rope with breathing room near both brass hooks
    const innerPad = Math.min(54, span * 0.045);
    const usable = Math.max(100, span - innerPad * 2);
    const maxSlotW = 282;
    const slotW = Math.min(maxSlotW, usable / items.length);
    const groupW = slotW * items.length;
    const groupLeft = (vpWidth - groupW) * 0.5;
    const gapFrac = vpWidth < 620 ? 0.06 : 0.09;

    certW = slotW * (1 - gapFrac);

    const pegLength = Math.min(17, Math.max(8, certW * .14));
    viewport.style.setProperty('--peg', pegLength + 'px');
    viewport.style.setProperty('--step', `${slotW.toFixed(2)}px`);
    viewport.style.setProperty('--card-pad', `${(slotW * gapFrac * 0.5).toFixed(2)}px`);

    for (let i = 0; i < items.length; i++) {
      const cx = groupLeft + (i + 0.5) * slotW;
      restCenterX[i] = cx;
      anchors[i].pegLength = pegLength;
      anchors[i].w = certW;
      anchors[i].h = certW / records[i].aspect;
      ropeTs[i] = Math.max(0.04, Math.min(0.96, (cx - leftHookX) / span));
      // Static flexbox/grid placement; items stay pinned in order with zero wrap motion
      items[i].style.transform = '';
    }

    viewport.style.setProperty('--rope-width', vpWidth + 'px');
    viewport.style.setProperty('--sheet-height', certW / minAspect + 'px');
    const bounds = measureBounds();
    rope.setAttachmentWeights(ropeTs);
    rope.configure({
      leftHookX,
      leftHookY: PEG_PIVOT_Y,
      rightHookX,
      rightHookY: PEG_PIVOT_Y,
      ...bounds,
      minX: 18,
      maxX: Math.max(180, vpWidth - 18),
    });

    ropeDom.svg.setAttribute('preserveAspectRatio', 'none');
    updateView();
  }

  // Read the footer itself. Scroll height can include the falling objects.
  function measureBounds() {
    const rect = viewport.getBoundingClientRect();
    const bottom = footer.getBoundingClientRect().bottom - rect.top;
    return {
      topY: -rect.top - window.scrollY + 26,
      floorY: bottom - certW / minAspect - anchors[0].pegLength - 8,
    };
  }

  function updateView() {
    const needsOverlay = rope.isDetached || rope.isDragging;
    if (needsOverlay !== overlay) {
      overlay = needsOverlay;
      section.classList.toggle('rope-overlay', overlay);
    }
    overlayTop = overlay ? viewport.getBoundingClientRect().top : 0;
    const height = overlay ? window.innerHeight : viewport.clientHeight;
    ropeDom.svg.setAttribute('viewBox', `0 ${-overlayTop} ${vpWidth} ${height}`);
    paperSim?.resize(height, overlayTop);
  }

  function clientToRope(clientX: number, clientY: number): { x: number; y: number } {
    const rect = viewport.getBoundingClientRect();
    return { x: clientX - rect.left, y: clientY - rect.top };
  }

  function onDetachStateChanged() {
    const isDet = rope.isDetached;
    section.classList.toggle('is-rope-detached', isDet);
    section.classList.toggle('is-rope-returning', !!returning);
    const wasOverlay = overlay;
    updateView();
    reattachBtn.hidden = !isDet || !!returning;
    if (returning) return;
    loose.update(rope, overlayTop + window.scrollY, anchors, ropeTs);
    if (wasOverlay && !overlay) draw(1 / 60);
  }

  function renderRopeDom() {
    const d = rope.getSvgPath(loose.pegs);
    ropeDom.shadowPath.setAttribute('d', d);
    ropeDom.outlinePath.setAttribute('d', d);
    ropeDom.basePath.setAttribute('d', d);
    ropeDom.twistPath.setAttribute('d', d);
    ropeDom.hitPath.setAttribute('d', d);

    const stretchRatio = Math.max(1, rope.getCurrentLength() / Math.max(1, rope.restSpan));
    const dashLen = (4.5 * stretchRatio).toFixed(2);
    ropeDom.twistPath.style.strokeDasharray = `${dashLen} ${(4.2 * stretchRatio).toFixed(2)}`;

    ropeDom.leftHookGroup.setAttribute('transform', `translate(${rope.leftHookX.toFixed(1)}, ${rope.leftHookY.toFixed(1)})`);
    ropeDom.rightHookGroup.setAttribute('transform', `translate(${rope.rightHookX.toFixed(1)}, ${rope.rightHookY.toFixed(1)})`);

    ropeDom.leftHookGroup.classList.toggle('is-empty', !rope.leftAttached);
    ropeDom.rightHookGroup.classList.toggle('is-empty', !rope.rightAttached);
    ropeDom.leftHookGroup.classList.toggle('is-snap-ready', rope.nearLeftHook);
    ropeDom.rightHookGroup.classList.toggle('is-snap-ready', rope.nearRightHook);

    ropeDom.leftHookGroup.setAttribute('tabindex', rope.leftAttached ? '-1' : '0');
    ropeDom.rightHookGroup.setAttribute('tabindex', rope.rightAttached ? '-1' : '0');

    const lp = rope.leftPulse;
    const rp = rope.rightPulse;
    ropeDom.leftHalo.style.transform = `scale(${(1 + lp * 0.45).toFixed(2)})`;
    ropeDom.rightHalo.style.transform = `scale(${(1 + rp * 0.45).toFixed(2)})`;

    const ln = rope.nodes[0];
    const rn = rope.nodes[rope.nodeCount - 1];
    const la = (rope.getEndAngle('left') * 180) / Math.PI;
    const ra = (rope.getEndAngle('right') * 180) / Math.PI;
    ropeDom.leftKnotGroup.setAttribute('transform', `translate(${ln.x.toFixed(1)}, ${ln.y.toFixed(1)}) rotate(${(la * 0.25).toFixed(1)})`);
    ropeDom.rightKnotGroup.setAttribute('transform', `translate(${rn.x.toFixed(1)}, ${rn.y.toFixed(1)}) rotate(${(ra * 0.25).toFixed(1)})`);
  }

  function syncAnchorsFromRope() {
    for (let i = 0; i < buttons.length; i++) {
      rope.sampleAt(ropeTs[i], ropeSample);
      anchors[i].x = ropeSample.x;
      anchors[i].y = ropeSample.y;
      anchors[i].ropeAngle = ropeSample.angle;
      if (!returning) {
        anchors[i].foldScale = undefined;
        loose.syncAnchor(anchors[i], i);
      }
      anchors[i].clearance = rope.floorY - ropeSample.y;
    }
  }

  function applyPegTransforms() {
    for (let i = 0; i < buttons.length; i++) {
      const dx = anchors[i].x - restCenterX[i];
      const dy = anchors[i].y - PEG_PIVOT_Y + overlayTop;
      const deg = ((anchors[i].pegAngle || 0) * 180) / Math.PI;
      buttons[i].style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) rotate(${deg.toFixed(2)}deg)`;
    }
  }

  function followPointer(dt: number) {
    const zone = Math.min(96, window.innerHeight * .2);
    const edge = Math.max(0, pointerY - window.innerHeight + zone) - Math.max(0, zone - pointerY);
    if (edge) window.scrollBy({ top: Math.max(-1, Math.min(1, edge / zone)) * 1150 * dt, behavior: 'instant' });
    const p = clientToRope(pointerX, pointerY);
    rope.moveDrag(p.x, p.y);
  }

  function draw(dt: number) {
    renderRopeDom();
    syncAnchorsFromRope();
    // Skip mesh uploads and full-screen WebGL draws when the line is offscreen.
    const inView = !overlay || anchors.some(a => {
      const y = a.y + overlayTop;
      return y > -a.h - a.w && y < window.innerHeight + a.w;
    });
    if (paperSim) {
      if (paperSim.canvas.hidden === inView) paperSim.canvas.hidden = !inView;
      if (inView) paperSim.update(dt, anchors);
    }
    applyPegTransforms();
  }

  function tick(now: number) {
    const dtMs = Math.max(0, Math.min(now - last, 60));
    const dtSec = dtMs * 0.001;
    last = now;

    if (paperSim) {
      returning?.(dtSec);
      if (rope.isDragging) followPointer(dtSec);
      if (overlay || rope.isDragging || rope.isDetached) {
        const bounds = measureBounds();
        rope.setBounds(bounds.topY, bounds.floorY);
        onDetachStateChanged();
      }
      if (!returning && !loose.active) rope.step(dtSec);
      draw(dtSec);

      frame = requestAnimationFrame(tick);
      return;
    }
    frame = 0;
  }

  function sync() {
    const active = visible || rope.isDetached || ropeDragId !== null || Boolean(certRopeDrag);
    const needsLoop = active && !reduced.matches && !dialog.open && Boolean(paperSim);
    if (!needsLoop) {
      cancelAnimationFrame(frame);
      frame = 0;
    } else if (!frame) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }

  reattachBtn.onclick = () => {
    if (returning || rope.isDragging || !rope.isDetached) return;
    const lift = rope.beginReturn();
    const angles = anchors.map(a => a.physicalAngle);
    loose.clear();
    const startY = window.scrollY;
    const rect = section.getBoundingClientRect();
    const travel = rect.top + (rect.height - window.innerHeight) / 2;
    const distance = Math.max(Math.abs(travel), ...rope.nodes.map(n => Math.abs(n.y - PEG_PIVOT_Y)));
    const duration = .72 + Math.min(.72, distance / 5200);
    // If the visitor scrolled away from the fallen line, take up the
    // offscreen distance first. Then keep the braid in view as we scroll.
    const rowTop = viewport.getBoundingClientRect().top;
    const center = anchors.reduce((sum, a) => sum + a.y, 0) / anchors.length;
    const below = rowTop + center - window.innerHeight * .72;
    const catchUp = travel < 0 && anchors.every(a => rowTop + a.y > window.innerHeight)
      ? Math.min(.95, below / Math.max(1, center - PEG_PIVOT_Y))
      : 0;
    let elapsed = 0;
    returning = dt => {
      elapsed += dt;
      const t = Math.min(1, elapsed / duration);
      const progress = t * t * (3 - 2 * t);
      const lead = Math.min(1, t / .29);
      const liftProgress = progress + catchUp * (lead * lead * (3 - 2 * lead) - progress);
      lift(liftProgress);
      window.scrollTo({ top: startY + travel * progress, behavior: 'instant' });
      for (const [i, angle] of angles.entries()) {
        if (angle === undefined) continue;
        anchors[i].foldScale = Math.max(0, 1 - t * 3);
        if (!anchors[i].foldScale) anchors[i].flex = undefined;
        // Unwind a tumbling sheet along the shortest arc, then release it
        // early enough for the paper pendulum to swing under its own weight.
        const u = Math.min(1, t / .74);
        anchors[i].physicalAngle = u < 1
          ? Math.atan2(Math.sin(angle), Math.cos(angle)) * (1 - u * u * (3 - 2 * u))
          : undefined;
      }
      if (t === 1) returning = undefined;
    };
    onDetachStateChanged();
    sync();
  };

  let selected: { index: number; sheet: HTMLElement; enlarged: HTMLElement } | null = null;
  let zoom: Animation | undefined;

  // The button follows the live peg, even when the line is loose. Its paper
  // stays in the layout so the return trip has a target after a resize.
  function animateSheet(index: number, sheet: HTMLElement, enlarged: HTMLElement, returning = false) {
    const from = sheet.getBoundingClientRect();
    const to = enlarged.getBoundingClientRect();
    const dx = from.left + from.width / 2 - (to.left + to.width / 2);
    const dy = from.top + from.height / 2 - (to.top + to.height / 2);
    const angle = anchors[index].pegAngle;
    const scale = certW / to.width;
    const frames = [
      { transform: `translate(${dx}px, ${dy}px) rotate(${angle}rad) scale(${scale})` },
      { transform: 'translate(0, 0) rotate(0rad) scale(1)' },
    ];
    return enlarged.animate(returning ? frames.reverse() : frames, {
      duration: returning ? 340 : 460,
      easing: returning ? 'cubic-bezier(.4,0,.2,1)' : 'cubic-bezier(.22,.78,.22,1)',
      fill: 'both',
    });
  }

  function openPreview(index: number, sheet: HTMLElement, caption: HTMLElement) {
    if (dialog.open) return;
    const enlarged = sheet.cloneNode(true) as HTMLElement;
    selected = { index, sheet, enlarged };
    preview.replaceChildren(enlarged, caption);
    dialog.showModal();
    sync();
    sheet.style.visibility = 'hidden';
    paperSim?.setPreview(index);
    if (!reduced.matches && paperSim) zoom = animateSheet(index, sheet, enlarged);
    dialog.classList.add('expanded');
  }

  function closePreview() {
    if (!selected || !dialog.classList.contains('expanded')) return;
    dialog.classList.remove('expanded');
    if (!zoom || reduced.matches || !paperSim) {
      dialog.close();
      return;
    }
    if (zoom.playState === 'finished') {
      // Measure again in case the device rotated while the preview was open.
      zoom.cancel();
      zoom = animateSheet(selected.index, selected.sheet, selected.enlarged, true);
    } else {
      // An early dismissal should reverse from the current scale without jumping.
      zoom.reverse();
    }
    zoom.onfinish = () => dialog.close();
  }

  dialog.querySelector('button')!.onclick = closePreview;
  dialog.onclick = e => { if (e.target === dialog || e.target === preview) closePreview(); };
  dialog.oncancel = e => { e.preventDefault(); closePreview(); };
  dialog.onclose = () => {
    zoom?.cancel();
    zoom = undefined;
    if (selected) {
      selected.sheet.style.visibility = '';
      paperSim?.setPreview(null);
      (shortcut ?? buttons[selected.index]).focus({ preventScroll: true });
      shortcut = undefined;
      selected = null;
    }
    sync();
  };

  function beginRopeDrag(e: PointerEvent, explicitEnd?: RopeEnd) {
    if (returning || reduced.matches || !e.isPrimary || e.button !== 0 || !paperSim || certRopeDrag || ropeDragId !== null) return;
    e.stopPropagation();
    e.preventDefault();
    const p = clientToRope(e.clientX, e.clientY);
    ropeDom.svg.setPointerCapture(e.pointerId);
    pointerX = e.clientX;
    pointerY = e.clientY;
    ropeDragId = e.pointerId;
    rope.startDrag(p.x, p.y, explicitEnd);
    ropeDom.svg.classList.add('is-dragging-rope');
    section.classList.add('is-dragging-rope');
    sync();
  }

  ropeDom.leftKnotGroup.addEventListener('pointerdown', e => beginRopeDrag(e, 'left'));
  ropeDom.rightKnotGroup.addEventListener('pointerdown', e => beginRopeDrag(e, 'right'));
  ropeDom.hitPath.addEventListener('pointerdown', e => beginRopeDrag(e));

  function handleHookActivate(side: RopeEnd) {
    if (returning) return;
    if (side === 'left' && !rope.leftAttached) {
      rope.reattach('left');
      onDetachStateChanged();
      sync();
    } else if (side === 'right' && !rope.rightAttached) {
      rope.reattach('right');
      onDetachStateChanged();
      sync();
    }
  }
  ropeDom.leftHookGroup.addEventListener('click', e => { e.stopPropagation(); handleHookActivate('left'); });
  ropeDom.rightHookGroup.addEventListener('click', e => { e.stopPropagation(); handleHookActivate('right'); });
  ropeDom.leftHookGroup.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleHookActivate('left'); }
  });
  ropeDom.rightHookGroup.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleHookActivate('right'); }
  });

  viewport.onpointerenter = e => {
    paperSim?.setPointer(e.clientX, e.clientY);
    sync();
  };
  viewport.onpointerleave = () => {
    paperSim?.clearPointer();
    sync();
  };

  window.addEventListener('pointermove', e => {
    if (e.pointerId === ropeDragId || e.pointerId === certRopeDrag?.id) {
      pointerX = e.clientX;
      pointerY = e.clientY;
    }
    if (!dialog.open && (visible || rope.isDetached || ropeDragId !== null || certRopeDrag)) {
      paperSim?.setPointer(e.clientX, e.clientY);
    }

    if (ropeDragId === e.pointerId) {
      const p = clientToRope(e.clientX, e.clientY);
      rope.moveDrag(p.x, p.y);
      onDetachStateChanged();
      return;
    }

    if (certRopeDrag?.id === e.pointerId) {
      const dist = Math.hypot(e.clientX - certRopeDrag.startX, e.clientY - certRopeDrag.startY);
      if (!certRopeDrag.moved && dist >= 5) {
        certRopeDrag.moved = true;
        draggedCert = true;
        const p = clientToRope(certRopeDrag.startX, certRopeDrag.startY);
        rope.startDragAtT(ropeTs[certRopeDrag.index], p.x, p.y);
        ropeDom.svg.classList.add('is-dragging-rope');
        section.classList.add('is-dragging-rope');
      }
      if (certRopeDrag.moved) {
        const p = clientToRope(e.clientX, e.clientY);
        rope.moveDrag(p.x, p.y);
        onDetachStateChanged();
      }
    }
  });

  function release(e?: PointerEvent) {
    if (e && ropeDragId !== e.pointerId && certRopeDrag?.id !== e.pointerId) return;
    ropeDragId = null;
    certRopeDrag = undefined;
    rope.endDrag();
    ropeDom.svg.classList.remove('is-dragging-rope');
    section.classList.remove('is-dragging-rope');
    if (!e || e.pointerType !== 'mouse') paperSim?.clearPointer();
    onDetachStateChanged();
    sync();
  }
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  viewport.addEventListener('lostpointercapture', release);
  window.addEventListener('blur', () => release());

  mountPaperSim();
  layoutRowAndBounds();

  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(viewport);
  window.addEventListener('resize', layoutRowAndBounds);
  new ResizeObserver(() => {
    layoutRowAndBounds();
    if (paperSim) draw(1 / 60);
  }).observe(viewport);

  reduced.onchange = () => {
    viewport.scrollLeft = 0;
    if (reduced.matches) {
      returning = undefined;
      release();
      rope.reattachBoth();
      onDetachStateChanged();
      unmountPaperSim();
    } else {
      mountPaperSim();
      layoutRowAndBounds();
    }
    sync();
  };
  return loose;
}
