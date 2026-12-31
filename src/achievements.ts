import type { AchievementRecord } from './data/achievements';
import type { CertPalette } from './certificateTexture';
import { PaperClothesline, type PaperAnchor } from './paperSim';
import { RopeSimulation, type RopeEnd, type RopeSample } from './ropeSim';
import './achievements.css';

const palettes: Array<[string, string, string]> = [
  ['#1a5295', '#bcdcff', '#ff798a'],
  ['#a63762', '#ffd3dc', '#76b0ee'],
  ['#11667a', '#bdebf8', '#ff9b52'],
  ['#62429b', '#dfcdff', '#fa8ba8'],
  ['#216d60', '#bcebd8', '#ffa848'],
  ['#a04925', '#ffe2a0', '#61bcb5'],
  ['#4445a1', '#cfd2ff', '#ef7993'],
];

const layouts: Array<'waves' | 'classic' | 'sun'> = [
  'waves', 'classic', 'sun', 'classic', 'waves', 'sun', 'classic',
];

const restAngles = [-2.5, 2, -1.2, 2.4, -1.8, 1.5, 2.2];
const PEG_PIVOT_Y = 30; // Rope centerline inside .achievements-viewport (matches button transform-origin: 50% -17px)
const PEG_PIVOT_DIST = 17; // Distance from rope center (30px) to card top edge (47px)
const SVG_NS = 'http://www.w3.org/2000/svg';

function svgEl<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string> = {}): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, v);
  }
  return el;
}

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

  // Subtle clay pill chip floating in the clear sky between empty hooks only when detached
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
  let lastPointerClientX = 0;
  let lastPointerClientY = 0;
  let certRopeDrag: { id: number; index: number; startX: number; startY: number; moved: boolean } | undefined;
  let draggedCert = false;
  let wasDetached = false;
  let hasFallenOffSite = false;
  const EDGE_SCROLL_ZONE = 96;

  // Fixed rope arc fractions & resting X positions for each certificate (single-rope static row)
  const ropeTs = records.map(() => 0.5);
  const restCenterX = records.map(() => 0);

  let padTop = 120;
  let padBottom = 260;
  let vpWidth = viewport.clientWidth || window.innerWidth;
  let certW = 228;
  let certH = certW / 1.42;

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
      if (draggedCert && event.detail) return;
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
    button.addEventListener('pointerdown', e => {
      if (reduced.matches || !e.isPrimary || e.button !== 0) return;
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

  const rope = new RopeSimulation();
  const ropeDom = buildRopeDom();
  const ropeSample: RopeSample = { x: 0, y: 0, vx: 0, vy: 0, angle: 0 };

  let paperSim: PaperClothesline | null = null;
  function mountPaperSim() {
    if (paperSim || reduced.matches) return;
    try {
      paperSim = new PaperClothesline(viewport, records, certPalettes, restAngles);
      viewport.append(ropeDom.svg);
      section.classList.add('has-paper-mesh');
      layoutRowAndBounds();
    } catch {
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
  mountPaperSim();

  const anchors: PaperAnchor[] = records.map(() => ({
    x: 0, y: 0, w: 0, h: 0, ropeAngle: 0, freeFactor: 0, visible: true, pegAngle: 0,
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

    certW = Math.max(54, slotW * (1 - gapFrac));
    certH = certW / 1.42;

    viewport.style.setProperty('--step', `${slotW.toFixed(2)}px`);
    viewport.style.setProperty('--card-pad', `${(slotW * gapFrac * 0.5).toFixed(2)}px`);

    for (let i = 0; i < items.length; i++) {
      const cx = groupLeft + (i + 0.5) * slotW;
      restCenterX[i] = cx;
      ropeTs[i] = Math.max(0.04, Math.min(0.96, (cx - leftHookX) / span));
      // Static flexbox/grid placement; items stay pinned in order with zero wrap motion
      items[i].style.transform = '';
    }

    const vpRect = viewport.getBoundingClientRect();
    const vpDocTop = vpRect.top + window.scrollY;

    // No bottom floor — detached rope & cards fall freely right past the bottom edge of the website!
    padTop = 120;
    padBottom = 260;

    const topCeiling = rope.isDetached ? -vpDocTop + 18 : PEG_PIVOT_Y - 68;
    rope.setAttachmentWeights(ropeTs);
    rope.configure({
      leftHookX,
      leftHookY: PEG_PIVOT_Y,
      rightHookX,
      rightHookY: PEG_PIVOT_Y,
      floorY: Infinity,
      topY: topCeiling,
      minX: 18,
      maxX: Math.max(180, vpWidth - 18),
    });

    if (!rope.isDetached) {
      ropeDom.svg.style.position = '';
      ropeDom.svg.style.left = '';
      ropeDom.svg.style.width = '';
      ropeDom.svg.style.top = `${-padTop}px`;
      ropeDom.svg.style.height = `${vpRect.height + padTop + padBottom}px`;
      ropeDom.svg.setAttribute('viewBox', `0 ${-padTop} ${vpWidth} ${vpRect.height + padTop + padBottom}`);
    }
    paperSim?.setStageBounds(padTop, padBottom, Infinity);
  }

  function syncFreefallOverlay() {
    const isDet = rope.isDetached;
    const vpRect = viewport.getBoundingClientRect();
    const winW = window.innerWidth;
    const winH = window.innerHeight;

    if (isDet) {
      const vpDocTop = vpRect.top + window.scrollY;
      rope.floorY = Infinity;
      rope.topY = -vpDocTop + 18;
      paperSim?.setStageBounds(padTop, padBottom, Infinity);

      ropeDom.svg.style.position = 'fixed';
      ropeDom.svg.style.left = '0';
      ropeDom.svg.style.top = '0';
      ropeDom.svg.style.width = `${winW}px`;
      ropeDom.svg.style.height = `${winH}px`;
      ropeDom.svg.setAttribute('viewBox', `${-vpRect.left} ${-vpRect.top} ${winW} ${winH}`);
      paperSim?.setFreefallView(true, vpRect.left, vpRect.top, winW, winH);
    } else {
      paperSim?.setFreefallView(false, 0, 0, winW, winH);
    }
  }

  function clientToRope(clientX: number, clientY: number): { x: number; y: number } {
    const rect = viewport.getBoundingClientRect();
    return { x: clientX - rect.left, y: clientY - rect.top };
  }

  function onDetachStateChanged() {
    const isDet = rope.isDetached;
    section.classList.toggle('is-rope-detached', isDet);
    reattachBtn.hidden = !isDet;
    if (isDet && !wasDetached) {
      wasDetached = true;
      hasFallenOffSite = false;
      syncFreefallOverlay();
    } else if (!isDet && wasDetached) {
      wasDetached = false;
      hasFallenOffSite = false;
      layoutRowAndBounds();
      paperSim?.setFreefallView(false, 0, 0, window.innerWidth, window.innerHeight);
      renderRopeDom();
      syncAnchorsFromRope();
      paperSim?.update(1 / 60, anchors);
      applyPegTransforms();
      paperSim?.kickAll(0, -300);
    }
  }

  function renderRopeDom() {
    const d = rope.getSvgPath();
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
    const isDet = rope.isDetached;
    const freeFactor = rope.bothDetached ? 1 : isDet ? 0.78 : 0;

    for (let i = 0; i < buttons.length; i++) {
      rope.sampleAt(ropeTs[i], ropeSample);
      const prevAngle = anchors[i].pegAngle || 0;
      anchors[i].x = ropeSample.x - PEG_PIVOT_DIST * Math.sin(prevAngle);
      anchors[i].y = ropeSample.y + PEG_PIVOT_DIST * Math.cos(prevAngle);
      anchors[i].w = certW;
      anchors[i].h = certH;
      anchors[i].ropeAngle = ropeSample.angle;
      anchors[i].freeFactor = freeFactor;
      anchors[i].visible = true;
    }
  }

  function applyPegTransforms() {
    for (let i = 0; i < buttons.length; i++) {
      rope.sampleAt(ropeTs[i], ropeSample);
      const dx = ropeSample.x - restCenterX[i];
      const dy = ropeSample.y - PEG_PIVOT_Y;
      const deg = ((anchors[i].pegAngle || 0) * 180) / Math.PI;
      buttons[i].style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) rotate(${deg.toFixed(2)}deg)`;
    }
  }

  function applyEdgeAutoScroll() {
    const activeDrag = ropeDragId !== null || Boolean(certRopeDrag?.moved);
    if (!activeDrag || !rope.isDetached) return;
    const vh = window.innerHeight;
    let dy = 0;
    if (lastPointerClientY < EDGE_SCROLL_ZONE) {
      dy = -((EDGE_SCROLL_ZONE - lastPointerClientY) / EDGE_SCROLL_ZONE) * 18;
    } else if (lastPointerClientY > vh - EDGE_SCROLL_ZONE) {
      dy = ((lastPointerClientY - (vh - EDGE_SCROLL_ZONE)) / EDGE_SCROLL_ZONE) * 18;
    }
    if (Math.abs(dy) > 0.5) {
      window.scrollBy(0, dy);
      const p = clientToRope(lastPointerClientX, lastPointerClientY);
      rope.moveDrag(p.x, p.y);
    }
  }

  function tick(now: number) {
    const dtMs = Math.max(0, Math.min(now - last, 60));
    const dtSec = dtMs * 0.001;
    last = now;

    if (paperSim) {
      applyEdgeAutoScroll();
      rope.step(dtSec);
      onDetachStateChanged();
      if (rope.isDetached) syncFreefallOverlay();
      renderRopeDom();
      syncAnchorsFromRope();
      paperSim.update(dtSec, anchors);
      applyPegTransforms();

      // Once both ends fall completely past the bottom of the website, pause rAF cleanly until reattached
      const vpRect = viewport.getBoundingClientRect();
      const docH = Math.max(document.documentElement.scrollHeight, window.innerHeight);
      const offSiteLimitY = docH - (vpRect.top + window.scrollY) + 460;
      if (rope.bothDetached && !rope.isDragging && rope.hasFallenOut(offSiteLimitY)) {
        hasFallenOffSite = true;
        frame = 0;
        return;
      }

      frame = requestAnimationFrame(tick);
      return;
    }
    frame = 0;
  }

  function sync() {
    cancelAnimationFrame(frame);
    frame = 0;
    const active = visible || (rope.isDetached && !hasFallenOffSite) || ropeDragId !== null || Boolean(certRopeDrag);
    const needsLoop = active && !reduced.matches && !dialog.open && Boolean(paperSim);
    if (needsLoop) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }

  reattachBtn.onclick = () => {
    const vpRect = viewport.getBoundingClientRect();
    const offscreen = vpRect.bottom < 40 || vpRect.top > window.innerHeight - 40;
    rope.reattachBoth();
    onDetachStateChanged();
    if (offscreen) {
      section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    sync();
  };

  dialog.querySelector('button')!.onclick = () => dialog.close();
  dialog.onclick = e => { if (e.target === dialog) dialog.close(); };
  dialog.onclose = sync;

  function beginRopeDrag(e: PointerEvent, explicitEnd?: RopeEnd) {
    if (reduced.matches || !e.isPrimary || e.button !== 0 || !paperSim) return;
    e.stopPropagation();
    e.preventDefault();
    const p = clientToRope(e.clientX, e.clientY);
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
    paperSim?.setPointer(e.clientX, e.clientY, 1 / 60);
    sync();
  };
  viewport.onpointerleave = () => {
    paperSim?.clearPointer();
    sync();
  };

  window.addEventListener('pointermove', e => {
    lastPointerClientX = e.clientX;
    lastPointerClientY = e.clientY;
    if (visible || rope.isDetached || ropeDragId !== null || certRopeDrag) {
      paperSim?.setPointer(e.clientX, e.clientY, 1 / 60);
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
        const p = clientToRope(e.clientX, e.clientY);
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

  function release(e: PointerEvent) {
    if (ropeDragId === e.pointerId) {
      ropeDragId = null;
      rope.endDrag();
      ropeDom.svg.classList.remove('is-dragging-rope');
      section.classList.remove('is-dragging-rope');
      onDetachStateChanged();
      sync();
    }
    if (certRopeDrag?.id === e.pointerId) {
      if (certRopeDrag.moved) {
        rope.endDrag();
        ropeDom.svg.classList.remove('is-dragging-rope');
        section.classList.remove('is-dragging-rope');
        onDetachStateChanged();
      }
      certRopeDrag = undefined;
      sync();
    }
  }
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);

  layoutRowAndBounds();

  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(viewport);
  new ResizeObserver(() => {
    layoutRowAndBounds();
    paperSim?.resize();
    if (paperSim) {
      renderRopeDom();
      syncAnchorsFromRope();
      paperSim.update(1 / 60, anchors);
      applyPegTransforms();
    }
  }).observe(viewport);

  reduced.onchange = () => {
    viewport.scrollLeft = 0;
    if (reduced.matches) {
      rope.reattachBoth();
      onDetachStateChanged();
      unmountPaperSim();
    } else {
      mountPaperSim();
      paperSim?.resize();
    }
    sync();
  };
}
