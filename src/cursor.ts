import './cursor.css';

type CursorKind = 'default' | 'pointer' | 'grab' | 'grabbing' | 'text';

interface CursorDef {
  width: number;
  height: number;
  hx: number; // hotspot X in CSS px
  hy: number; // hotspot Y in CSS px
  svg: string;
}

// Rich deep navy-charcoal ink + crisp warm marshmallow fill + thick white die-cut sticker halo
const INK = '#16243d';
const FILL = '#fffefa';

const CURSORS: Record<CursorKind, CursorDef> = {
  // Bold rounded die-cut sticker arrow (generous viewBox margin prevents halo clipping)
  default: {
    width: 50,
    height: 53,
    hx: 12,
    hy: 9,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="50" height="53" viewBox="0 0 50 52" fill="none">
      <path d="M13.5 10.5 36.5 26.8c1.3.9.9 3-.7 3.3l-8.4 1.4 4.8 8.3c.7 1.2.3 2.7-.9 3.4l-2.3 1.3c-1.2.7-2.7.3-3.4-.9l-4.7-8.2-6.1 5.6c-1.2 1.1-3.1.2-3.1-1.4l-.5-27.4c0-1.9 1.1-2.6 2.3-1.7Z"
        stroke="#ffffff" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"/>
      <path d="M13.5 10.5 36.5 26.8c1.3.9.9 3-.7 3.3l-8.4 1.4 4.8 8.3c.7 1.2.3 2.7-.9 3.4l-2.3 1.3c-1.2.7-2.7.3-3.4-.9l-4.7-8.2-6.1 5.6c-1.2 1.1-3.1.2-3.1-1.4l-.5-27.4c0-1.9 1.1-2.6 2.3-1.7Z"
        fill="${FILL}" stroke="${INK}" stroke-width="3.7" stroke-linejoin="round" stroke-linecap="round"/>
    </svg>`,
  },

  // Chunky rounded cartoon pointing hand
  pointer: {
    width: 50,
    height: 53,
    hx: 17,
    hy: 8,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="50" height="53" viewBox="0 0 54 56" fill="none">
      <path d="M18.5 23.5 16.4 14.2c-.6-2.8 1.2-5 3.6-5.2 2.2-.2 4 1.3 4.6 4l1.6 7.5c.8-2.3 3-3.4 5-2.6 1.5.6 2.4 1.8 2.8 3.2.8-1.9 2.7-2.8 4.6-2 1.6.7 2.5 2.1 2.7 3.8 1-1.3 2.9-1.6 4.2-.6 1.2.9 1.6 2.4 1.2 4.1l-2.1 9.8c-1.5 6.5-6.6 10.6-13.6 10.6-6.9 0-11.2-3.3-14.4-8.8l-4.2-6.8c-1.5-2.4-.9-5.3 1.4-6.7 2-1.2 4-.8 4.7 1.1Z"
        stroke="#ffffff" stroke-width="8.8" stroke-linejoin="round" stroke-linecap="round"/>
      <path d="M18.5 23.5 16.4 14.2c-.6-2.8 1.2-5 3.6-5.2 2.2-.2 4 1.3 4.6 4l1.6 7.5c.8-2.3 3-3.4 5-2.6 1.5.6 2.4 1.8 2.8 3.2.8-1.9 2.7-2.8 4.6-2 1.6.7 2.5 2.1 2.7 3.8 1-1.3 2.9-1.6 4.2-.6 1.2.9 1.6 2.4 1.2 4.1l-2.1 9.8c-1.5 6.5-6.6 10.6-13.6 10.6-6.9 0-11.2-3.3-14.4-8.8l-4.2-6.8c-1.5-2.4-.9-5.3 1.4-6.7 2-1.2 4-.8 4.7 1.1Z"
        fill="${FILL}" stroke="${INK}" stroke-width="3.7" stroke-linejoin="round" stroke-linecap="round"/>
    </svg>`,
  },

  // Chunky open grabbing hand
  grab: {
    width: 52,
    height: 52,
    hx: 26,
    hy: 26,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="52" height="52" viewBox="0 0 58 58" fill="none">
      <path d="M19.2 27.8 16.6 17.6c-.7-2.4.8-4.5 3-4.9 2-.4 3.9 1 4.5 3.3l1.4 6.2L25 13.5c-.2-2.6 1.5-4.5 3.9-4.5 2.2 0 3.8 1.6 4.1 4.2l.8 8.7 1.6-7.2c.5-2.3 2.4-3.7 4.5-3.2 2 .5 3.3 2.5 2.8 4.8l-1.8 8.4 2.4-4.8c1-2.1 3.1-2.9 5-1.9 1.9 1 2.5 3.2 1.5 5.4l-4.5 11.2c-2.2 6.8-7.4 11.9-15.4 11.9-7 0-11.7-3.8-14.8-9.5l-3.7-6.6c-1.3-2.3-.7-5 1.4-6.3 2.1-1.3 4.5-.6 6.4 1.7Z"
        stroke="#ffffff" stroke-width="8.8" stroke-linejoin="round" stroke-linecap="round"/>
      <path d="M19.2 27.8 16.6 17.6c-.7-2.4.8-4.5 3-4.9 2-.4 3.9 1 4.5 3.3l1.4 6.2L25 13.5c-.2-2.6 1.5-4.5 3.9-4.5 2.2 0 3.8 1.6 4.1 4.2l.8 8.7 1.6-7.2c.5-2.3 2.4-3.7 4.5-3.2 2 .5 3.3 2.5 2.8 4.8l-1.8 8.4 2.4-4.8c1-2.1 3.1-2.9 5-1.9 1.9 1 2.5 3.2 1.5 5.4l-4.5 11.2c-2.2 6.8-7.4 11.9-15.4 11.9-7 0-11.7-3.8-14.8-9.5l-3.7-6.6c-1.3-2.3-.7-5 1.4-6.3 2.1-1.3 4.5-.6 6.4 1.7Z"
        fill="${FILL}" stroke="${INK}" stroke-width="3.7" stroke-linejoin="round" stroke-linecap="round"/>
    </svg>`,
  },

  // Smooth rounded clenched grabbing fist
  grabbing: {
    width: 50,
    height: 47,
    hx: 25,
    hy: 24,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="50" height="47" viewBox="0 0 56 52" fill="none">
      <path d="M17.5 23.5c-.2-3.4 1.9-5.8 4.8-5.8 1.8 0 3.3.9 4.2 2.2.8-2.6 2.8-4.2 5.4-4.2 2.2 0 4 1.2 4.8 3 .9-1.7 2.6-2.8 4.6-2.6 2.6.2 4.6 2.3 4.6 5.1 1.4-.6 3.1-.5 4.4.4 1.6 1.1 2.3 3.1 1.9 5.3l-.9 5.6c-1.3 7.7-6.9 13-14.8 13-7.6 0-12.9-3.9-16.2-9.5l-2.6-4.5c-1.7-2.4-1.3-5.6 1-7.2 1.6-1.1 3.7-1.1 5.2.1l-.4-.9Z"
        stroke="#ffffff" stroke-width="8.8" stroke-linejoin="round" stroke-linecap="round"/>
      <path d="M17.5 23.5c-.2-3.4 1.9-5.8 4.8-5.8 1.8 0 3.3.9 4.2 2.2.8-2.6 2.8-4.2 5.4-4.2 2.2 0 4 1.2 4.8 3 .9-1.7 2.6-2.8 4.6-2.6 2.6.2 4.6 2.3 4.6 5.1 1.4-.6 3.1-.5 4.4.4 1.6 1.1 2.3 3.1 1.9 5.3l-.9 5.6c-1.3 7.7-6.9 13-14.8 13-7.6 0-12.9-3.9-16.2-9.5l-2.6-4.5c-1.7-2.4-1.3-5.6 1-7.2 1.6-1.1 3.7-1.1 5.2.1"
        fill="${FILL}" stroke="${INK}" stroke-width="3.7" stroke-linejoin="round" stroke-linecap="round"/>
      <path d="M26.5 20v4.8M36.7 19v4.8M45.9 21.2v4.3"
        stroke="${INK}" stroke-width="2.9" stroke-linecap="round"/>
    </svg>`,
  },

  // Chunky rounded bone-shaped I-beam cursor
  text: {
    width: 30,
    height: 43,
    hx: 15,
    hy: 22,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="30" height="43" viewBox="0 0 38 52" fill="none">
      <path d="M13 11c3.1 0 5.1 1.4 6 3 .9-1.6 2.9-3 6-3a3 3 0 0 1 0 6c-2.2 0-3.2 1.1-3.2 3v12c0 1.9 1 3 3.2 3a3 3 0 0 1 0 6c-3.1 0-5.1-1.4-6-3-.9 1.6-2.9 3-6 3a3 3 0 0 1 0-6c2.2 0 3.2-1.1 3.2-3V20c0-1.9-1-3-3.2-3a3 3 0 0 1 0-6Z"
        stroke="#ffffff" stroke-width="8.4" stroke-linejoin="round" stroke-linecap="round"/>
      <path d="M13 11c3.1 0 5.1 1.4 6 3 .9-1.6 2.9-3 6-3a3 3 0 0 1 0 6c-2.2 0-3.2 1.1-3.2 3v12c0 1.9 1 3 3.2 3a3 3 0 0 1 0 6c-3.1 0-5.1-1.4-6-3-.9 1.6-2.9 3-6 3a3 3 0 0 1 0-6c2.2 0 3.2-1.1 3.2-3V20c0-1.9-1-3-3.2-3a3 3 0 0 1 0-6Z"
        fill="${FILL}" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/>
    </svg>`,
  },
};

function toDataUri(svg: string): string {
  const encoded = encodeURIComponent(svg.replace(/\s+/g, ' ').trim())
    .replace(/'/g, '%27')
    .replace(/"/g, '%22');
  return `data:image/svg+xml,${encoded}`;
}

const DATA_URIS: Record<CursorKind, string> = {
  default: toDataUri(CURSORS.default.svg),
  pointer: toDataUri(CURSORS.pointer.svg),
  grab: toDataUri(CURSORS.grab.svg),
  grabbing: toDataUri(CURSORS.grabbing.svg),
  text: toDataUri(CURSORS.text.svg),
};

function installCssVars(): void {
  const root = document.documentElement.style;
  (Object.keys(CURSORS) as CursorKind[]).forEach((kind) => {
    const def = CURSORS[kind];
    const fallback = kind === 'default' ? 'default' : kind;
    root.setProperty(`--cursor-${kind}`, `url("${DATA_URIS[kind]}") ${def.hx} ${def.hy}, ${fallback}`);
  });
}

function classifyTarget(target: EventTarget | null, isGrabbing: boolean): CursorKind {
  if (isGrabbing) return 'grabbing';
  if (!(target instanceof Element)) return 'default';

  // Empty clay building blocks, floating solid stickers & clothesline rope/knots are grab-and-place toys
  if (
    target.closest('.clay-toy') ||
    target.closest('.clay-sticker') ||
    target.closest('.rope-hit') ||
    target.closest('.rope-knot')
  ) {
    return 'grab';
  }

  // Empty clothesline hooks snap the rope back on click; fallen certs can be dragged to tug the rope
  if (target.closest('.rope-hook.is-empty')) return 'pointer';
  if (target.closest('.achievements.is-rope-detached .achievements-track button')) return 'grab';

  // Interactive links, buttons, clay link shapes, back project cards & Mark Wall board
  if (
    target.closest(
      'a[href], button:not(:disabled), summary, select, label, [role="button"], .wall-board:not(:disabled)'
    )
  ) {
    return 'pointer';
  }

  // Hero portrait stretch area
  if (target.id === 'stage') {
    const el = target as HTMLElement;
    if (el.classList.contains('dragging')) return 'grabbing';
    if (el.style.cursor === 'grab') return 'grab';
    return 'default';
  }

  // Front/background area of Projects showcase fan is draggable
  if (target.closest('.showcase-fan')) {
    return 'grab';
  }

  // Non-interactive selectable text
  if (target.closest('p, h1, h2, h3, input[type="text"], textarea, [contenteditable]')) {
    return 'text';
  }

  return 'default';
}

function isAnyActiveDragDom(): boolean {
  return Boolean(
    document.querySelector('.clay-shape.is-held') ||
      document.querySelector('.clay-sticker.is-held') ||
      document.querySelector('.rope-svg.is-dragging-rope') ||
      document.querySelector('.showcase-fan.is-dragging') ||
      document.querySelector('#stage.dragging')
  );
}

export function mountCursor(): void {
  installCssVars();

  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (!finePointer.matches) return;

  const root = document.documentElement;
  const stage = document.getElementById('stage');

  const wrap = document.createElement('div');
  wrap.className = 'drawn-cursor';
  wrap.setAttribute('aria-hidden', 'true');
  wrap.dataset.kind = 'default';

  const rotor = document.createElement('div');
  rotor.className = 'drawn-cursor-rotor';

  const img = document.createElement('img');
  img.className = 'drawn-cursor-art';
  img.alt = '';
  img.draggable = false;

  rotor.append(img);
  wrap.append(rotor);
  document.body.append(wrap);

  let currentKind: CursorKind = 'default';
  let hasMoved = false;
  let lastX = 0;
  let targetX = -120;
  let targetY = -120;
  let downX = 0;
  let downY = 0;
  let tiltDeg = 0;
  let targetTilt = 0;
  let frame = 0;
  let scrollFrame = 0;
  let lastNow = performance.now();
  let isPressed = false;
  let isDragging = false;
  let pressKind: 'none' | 'grab-target' | 'clay-link' | 'showcase' | 'other' = 'none';
  let wasStageGrab = false;
  let lastTarget: EventTarget | null = null;
  let switchTimer = 0;
  let holdTimer = 0;

  function applyKind(kind: CursorKind): void {
    const def = CURSORS[kind];
    img.src = DATA_URIS[kind];
    img.style.setProperty('--w', `${def.width}px`);
    img.style.setProperty('--h', `${def.height}px`);
    img.style.setProperty('--hx', `${def.hx}px`);
    img.style.setProperty('--hy', `${def.hy}px`);
    img.style.left = `${-def.hx}px`;
    img.style.top = `${-def.hy}px`;
    wrap.dataset.kind = kind;

    if (kind !== currentKind) {
      currentKind = kind;
      wrap.classList.add('is-switching');
      clearTimeout(switchTimer);
      switchTimer = window.setTimeout(() => wrap.classList.remove('is-switching'), 95);
    }
  }

  function hasOpenDialog(): boolean {
    return Boolean(document.querySelector('dialog[open]'));
  }

  function syncDrawnMode(): void {
    const active = finePointer.matches && !hasOpenDialog() && hasMoved;
    root.classList.toggle('is-cursor-drawn', active);
    root.classList.toggle('is-cursor-grabbing', isDragging);
  }

  function resolveLiveTarget(fallback?: EventTarget | null): EventTarget | null {
    if (!hasMoved) return fallback ?? null;
    return document.elementFromPoint(targetX, targetY) ?? fallback ?? null;
  }

  function refreshCursor(target?: EventTarget | null): void {
    const activeDrag = isPressed && isDragging;
    const nextKind = classifyTarget(target ?? resolveLiveTarget(lastTarget), activeDrag);
    if (nextKind !== currentKind) applyKind(nextKind);
    syncDrawnMode();
  }

  function tick(now: number): void {
    frame = 0;
    const dt = Math.min(Math.max((now - lastNow) * 0.001, 0.001), 0.05);
    lastNow = now;

    if (!reduced.matches) {
      const lerp = 1 - Math.exp(-14 * dt);
      tiltDeg += (targetTilt - tiltDeg) * lerp;
      targetTilt *= Math.exp(-9 * dt);
      rotor.style.transform = `rotate(${tiltDeg.toFixed(2)}deg)`;
      if (Math.abs(tiltDeg) > 0.08 || Math.abs(targetTilt) > 0.08) {
        frame = requestAnimationFrame(tick);
      } else {
        tiltDeg = 0;
        rotor.style.transform = '';
      }
    } else {
      rotor.style.transform = '';
    }
  }

  function scheduleTilt(): void {
    if (!frame && !reduced.matches) {
      lastNow = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }

  function clearHoldTimer(): void {
    if (holdTimer) {
      window.clearTimeout(holdTimer);
      holdTimer = 0;
    }
  }

  applyKind('default');

  const observer = new MutationObserver(() => {
    syncDrawnMode();
  });
  observer.observe(document.body, { attributes: true, attributeFilter: ['open'], subtree: true });

  window.addEventListener('pointermove', (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
    targetX = e.clientX;
    targetY = e.clientY;
    wrap.style.transform = `translate3d(${targetX}px, ${targetY}px, 0)`;

    if (!hasMoved) {
      hasMoved = true;
      lastX = targetX;
      wrap.classList.add('is-visible');
      syncDrawnMode();
    }

    const dx = targetX - lastX;
    lastX = targetX;

    if (!reduced.matches && currentKind !== 'text') {
      const clamped = Math.max(-16, Math.min(16, dx * 0.55));
      targetTilt = Math.max(-16, Math.min(16, targetTilt * 0.45 + clamped * 0.55));
      scheduleTilt();
    } else {
      targetTilt = 0;
      rotor.style.transform = '';
    }

    // Switch pressed clay-link / showcase card into grabbing fist as soon as pointer moves past tap threshold
    if (isPressed && !isDragging) {
      const movedDist = Math.hypot(targetX - downX, targetY - downY);
      if (
        pressKind === 'grab-target' ||
        ((pressKind === 'clay-link' || pressKind === 'showcase') && movedDist > 5) ||
        (pressKind === 'other' && isAnyActiveDragDom())
      ) {
        isDragging = true;
        clearHoldTimer();
      }
    }

    lastTarget = e.target;
    refreshCursor(isDragging ? e.target : resolveLiveTarget(e.target));
  }, { passive: true });

  // Update cursor immediately whenever the page scrolls underneath a stationary mouse!
  window.addEventListener('scroll', () => {
    if (!hasMoved || scrollFrame) return;
    scrollFrame = requestAnimationFrame(() => {
      scrollFrame = 0;
      const live = resolveLiveTarget(lastTarget);
      lastTarget = live;
      refreshCursor(live);
    });
  }, { passive: true });

  window.addEventListener('pointerdown', (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
    if (e.button !== 0) return;

    targetX = e.clientX;
    targetY = e.clientY;
    downX = e.clientX;
    downY = e.clientY;
    isPressed = true;
    wrap.classList.add('is-pressed');
    clearHoldTimer();

    const el = e.target instanceof Element ? e.target : null;
    if (!el) {
      pressKind = 'other';
      refreshCursor(e.target);
      return;
    }

    // Toy blocks, hero portrait, and clothesline viewport grab immediately on hold!
    wasStageGrab = Boolean(el.closest('#stage') && (stage?.style.cursor === 'grab' || stage?.classList.contains('dragging')));
    if (
      el.closest('.clay-toy') ||
      el.closest('.clay-sticker') ||
      el.closest('.rope-hit') ||
      el.closest('.rope-knot') ||
      wasStageGrab
    ) {
      pressKind = 'grab-target';
      isDragging = true;
    } else if (el.closest('.clay-link')) {
      // Quick tap stays pointer (link); holding > 130ms or moving > 5px switches to grabbing fist!
      pressKind = 'clay-link';
      isDragging = false;
      holdTimer = window.setTimeout(() => {
        if (isPressed && pressKind === 'clay-link') {
          isDragging = true;
          refreshCursor(lastTarget);
        }
      }, 130);
    } else if (el.closest('.showcase-fan') && !el.closest('a, [role="button"]')) {
      pressKind = 'showcase';
      isDragging = false;
      holdTimer = window.setTimeout(() => {
        if (isPressed && pressKind === 'showcase') {
          isDragging = true;
          refreshCursor(lastTarget);
        }
      }, 130);
    } else {
      pressKind = 'other';
      isDragging = false;
    }

    lastTarget = e.target;
    refreshCursor(e.target);
  }, { passive: true });

  const endPress = (e?: Event) => {
    if (e?.type === 'lostpointercapture' && !isPressed) return;
    clearHoldTimer();
    const keepStageGrab = wasStageGrab;
    wasStageGrab = false;
    isPressed = false;
    isDragging = false;
    pressKind = 'none';
    wrap.classList.remove('is-pressed');
    // Use LIVE elementFromPoint after releasing a throw/drag so cursor never stays stuck on old target!
    const live = resolveLiveTarget(lastTarget);
    lastTarget = live;
    if (keepStageGrab && live instanceof Element && live.id === 'stage') {
      if (currentKind !== 'grab') applyKind('grab');
      syncDrawnMode();
    } else {
      refreshCursor(live);
    }
  };
  window.addEventListener('pointerup', endPress, { passive: true });
  window.addEventListener('pointercancel', endPress, { passive: true });
  window.addEventListener('lostpointercapture', endPress, { passive: true });

  document.documentElement.addEventListener('pointerleave', () => {
    clearHoldTimer();
    wrap.classList.remove('is-visible');
    hasMoved = false;
    syncDrawnMode();
  });

  const resetAll = () => {
    clearHoldTimer();
    wrap.classList.remove('is-visible', 'is-pressed');
    hasMoved = false;
    isPressed = false;
    isDragging = false;
    pressKind = 'none';
    syncDrawnMode();
  };

  window.addEventListener('blur', resetAll);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) resetAll();
  });

  finePointer.addEventListener('change', syncDrawnMode);
  reduced.addEventListener('change', () => {
    if (reduced.matches) {
      targetTilt = 0;
      tiltDeg = 0;
      rotor.style.transform = '';
    }
  });
}
