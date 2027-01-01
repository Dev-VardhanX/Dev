export interface PencilDrawBridge {
  onPickUp(): void;
  onMove(tipClientX: number, tipClientY: number): boolean; // returns true while tip is actively writing inside the board
  onEnd(drawOnBoard?: boolean): void;
  activeColor(): string;
}

interface StrokePoint {
  nx: number; // normalized [0..1] across #skills-list width
  ny: number; // normalized [0..1] across #skills-list height
  w: number;  // relative stroke width multiplier (0.7..1.35)
}

interface Stroke {
  color: string;
  points: StrokePoint[];
}

const PEN_COLORS: ReadonlyArray<{ hex: string; label: string }> = [
  { hex: '#263b69', label: 'Graphite ink' },
  { hex: '#e24c7d', label: 'Berry ink' },
  { hex: '#2f72cc', label: 'Blue ink' },
  { hex: '#d9841b', label: 'Amber ink' },
];

function getRotationRad(el: Element): number {
  const tr = getComputedStyle(el).transform;
  if (!tr || tr === 'none') return 0;
  const m = new DOMMatrixReadOnly(tr);
  return Math.atan2(m.b, m.a);
}

/**
 * Mounts an unobtrusive tactile drawing canvas directly over the cork `#skills-list` surface,
 * inheriting `.skill-board`'s exact tilt while surviving category switches cleanly.
 */
export function mountSkillBoardDraw(boardEl: HTMLElement, listEl: HTMLElement): PencilDrawBridge {
  const canvas = document.createElement('canvas');
  canvas.className = 'skill-draw-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  boardEl.append(canvas);

  const ctx = canvas.getContext('2d')!;
  const strokes: Stroke[] = [];
  let activeStroke: Stroke | null = null;
  let currentColor = PEN_COLORS[0].hex;
  let cssW = 0;
  let cssH = 0;
  let dpr = 1;
  let lastLocalX = 0;
  let lastLocalY = 0;

  // Compact clay mini-toolbar along the bottom edge of the board — stays hidden until first stroke!
  const tools = document.createElement('div');
  tools.className = 'skill-draw-tools';
  tools.hidden = true;
  tools.setAttribute('role', 'toolbar');
  tools.setAttribute('aria-label', 'Board drawing tools');

  const swatches: HTMLButtonElement[] = PEN_COLORS.map((def, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'skill-draw-swatch';
    btn.style.setProperty('--ink', def.hex);
    btn.setAttribute('aria-label', def.label);
    btn.setAttribute('aria-pressed', String(idx === 0));
    btn.addEventListener('click', () => {
      currentColor = def.hex;
      swatches.forEach((s) => s.setAttribute('aria-pressed', String(s === btn)));
    });
    return btn;
  });

  const undoBtn = document.createElement('button');
  undoBtn.type = 'button';
  undoBtn.className = 'skill-draw-action';
  undoBtn.setAttribute('aria-label', 'Undo last stroke');
  undoBtn.title = 'Undo';
  undoBtn.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 4-6 6 6 6M4 10h10a5 5 0 0 1 0 10h-2"/></svg>`;
  undoBtn.addEventListener('click', () => {
    strokes.pop();
    activeStroke = null;
    syncTools();
    redrawAll();
  });

  const clearBtn = document.createElement('button');
  clearBtn.type = 'button';
  clearBtn.className = 'skill-draw-action skill-draw-action--clear';
  clearBtn.setAttribute('aria-label', 'Clear board drawing');
  clearBtn.title = 'Clear';
  clearBtn.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 11v6m4-6v6M9 7l1-3h4l1 3m-8 0 1 12a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2l1-12"/></svg>`;
  clearBtn.addEventListener('click', () => {
    strokes.length = 0;
    activeStroke = null;
    syncTools();
    redrawAll();
  });

  let drawing = false;
  let pointer: number | null = null;
  const modeBtn = document.createElement('button');
  modeBtn.type = 'button';
  modeBtn.className = 'skill-draw-action skill-draw-mode';
  modeBtn.addEventListener('click', () => setDrawing(!drawing));
  tools.append(...swatches, undoBtn, clearBtn, modeBtn);
  boardEl.append(tools);

  function syncTools(): void {
    tools.hidden = !drawing && strokes.length === 0;
    modeBtn.textContent = drawing ? 'Done' : 'Draw';
    undoBtn.disabled = clearBtn.disabled = !strokes.length;
  }

  function setDrawing(enabled: boolean): void {
    drawing = enabled;
    pointer = null;
    activeStroke = null;
    canvas.classList.toggle('is-drawing', enabled);
    boardEl.classList.toggle('is-pencil-ready', enabled);
    syncTools();
  }

  function layoutCanvas(): void {
    // Anchor directly over #skills-list inside .skill-board's local (unrotated) coordinate frame
    const left = listEl.offsetLeft;
    const top = listEl.offsetTop;
    const w = listEl.offsetWidth;
    const h = listEl.offsetHeight;
    if (!w || !h) return;

    canvas.style.left = `${left}px`;
    canvas.style.top = `${top}px`;
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    canvas.style.borderRadius = getComputedStyle(listEl).borderRadius;

    const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
    if (Math.abs(w - cssW) > 0.5 || Math.abs(h - cssH) > 0.5 || nextDpr !== dpr) {
      cssW = w;
      cssH = h;
      dpr = nextDpr;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      redrawAll();
    }
  }

  function drawSegment(color: string, p0: StrokePoint, p1: StrokePoint, p2?: StrokePoint): void {
    const baseW = Math.max(3.2, Math.min(6.2, cssW * 0.0085));
    const width = baseW * ((p0.w + p1.w) * 0.5);

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = color;

    // Soft textured pencil/chalk pass (subtle width grain)
    ctx.globalAlpha = 0.24;
    ctx.lineWidth = width * 1.48;
    ctx.beginPath();
    if (p2) {
      ctx.moveTo((p0.nx + p1.nx) * 0.5 * cssW, (p0.ny + p1.ny) * 0.5 * cssH);
      ctx.quadraticCurveTo(p1.nx * cssW, p1.ny * cssH, (p1.nx + p2.nx) * 0.5 * cssW, (p1.ny + p2.ny) * 0.5 * cssH);
    } else {
      ctx.moveTo(p0.nx * cssW, p0.ny * cssH);
      ctx.lineTo(p1.nx * cssW, p1.ny * cssH);
    }
    ctx.stroke();

    // Crisp readable core stroke
    ctx.globalAlpha = 0.90;
    ctx.lineWidth = width;
    ctx.stroke();
    ctx.restore();
  }

  function drawFullStroke(stroke: Stroke): void {
    const pts = stroke.points;
    if (!pts.length) return;
    if (pts.length === 1) {
      const baseW = Math.max(3.2, Math.min(6.2, cssW * 0.0085));
      ctx.save();
      ctx.fillStyle = stroke.color;
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.arc(pts[0].nx * cssW, pts[0].ny * cssH, baseW * 0.52, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }
    if (pts.length === 2) {
      drawSegment(stroke.color, pts[0], pts[1]);
      return;
    }
    // Initial half-segment + smooth quadratic midpoint chain
    drawSegment(stroke.color, pts[0], {
      nx: (pts[0].nx + pts[1].nx) * 0.5,
      ny: (pts[0].ny + pts[1].ny) * 0.5,
      w: (pts[0].w + pts[1].w) * 0.5,
    });
    for (let i = 0; i < pts.length - 2; i++) {
      drawSegment(stroke.color, pts[i], pts[i + 1], pts[i + 2]);
    }
    const last = pts.length - 1;
    drawSegment(stroke.color, {
      nx: (pts[last - 1].nx + pts[last].nx) * 0.5,
      ny: (pts[last - 1].ny + pts[last].ny) * 0.5,
      w: (pts[last - 1].w + pts[last].w) * 0.5,
    }, pts[last]);
  }

  function redrawAll(): void {
    ctx.clearRect(0, 0, cssW, cssH);
    for (const s of strokes) drawFullStroke(s);
  }

  /**
   * Maps viewport client coords of the pencil's graphite tip into the rotated corkboard's local coords.
   */
  function clientToBoardLocal(clientX: number, clientY: number): { lx: number; ly: number; inside: boolean } {
    const boardRect = boardEl.getBoundingClientRect();
    const cx = boardRect.left + boardRect.width * 0.5;
    const cy = boardRect.top + boardRect.height * 0.5;
    const rad = -getRotationRad(boardEl);
    const dx = clientX - cx;
    const dy = clientY - cy;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const unrotBoardX = dx * cos - dy * sin + boardEl.offsetWidth * 0.5;
    const unrotBoardY = dx * sin + dy * cos + boardEl.offsetHeight * 0.5;

    const lx = unrotBoardX - listEl.offsetLeft;
    const ly = unrotBoardY - listEl.offsetTop;
    const pad = 2;
    const inside = lx >= pad && lx <= cssW - pad && ly >= pad && ly <= cssH - pad;
    return { lx, ly, inside };
  }

  layoutCanvas();
  new ResizeObserver(layoutCanvas).observe(boardEl);

  // Each press starts at the new contact point. Hovering never lays down ink.
  canvas.addEventListener('pointerdown', (e) => {
    if (!drawing || pointer !== null || e.button !== 0) return;
    pointer = e.pointerId;
    canvas.setPointerCapture(pointer);
    bridge.onMove(e.clientX, e.clientY);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (pointer === e.pointerId) bridge.onMove(e.clientX, e.clientY);
  });
  function lift(e: PointerEvent): void {
    if (pointer !== e.pointerId) return;
    if (e.type === 'pointerup') bridge.onMove(e.clientX, e.clientY);
    pointer = null;
    activeStroke = null;
  }
  canvas.addEventListener('pointerup', lift);
  canvas.addEventListener('pointercancel', lift);
  canvas.addEventListener('lostpointercapture', lift);
  document.addEventListener('keydown', (e) => {
    if (drawing && e.key === 'Escape') setDrawing(false);
  });

  const bridge: PencilDrawBridge = {
    onPickUp() {
      setDrawing(false);
      layoutCanvas();
      boardEl.classList.add('is-pencil-ready');
    },

    onMove(tipClientX: number, tipClientY: number): boolean {
      if (!cssW || !cssH) layoutCanvas();
      const { lx, ly, inside } = clientToBoardLocal(tipClientX, tipClientY);

      if (!inside) {
        activeStroke = null;
        return false;
      }

      const nx = lx / cssW;
      const ny = ly / cssH;

      if (!activeStroke) {
        activeStroke = { color: currentColor, points: [{ nx, ny, w: 1.0 }] };
        strokes.push(activeStroke);
        lastLocalX = lx;
        lastLocalY = ly;
        syncTools();
        drawFullStroke(activeStroke);
        return true;
      }

      const dist = Math.hypot(lx - lastLocalX, ly - lastLocalY);
      if (dist < 2.2) return true;

      // Subtle pressure feel: slow careful writing is richer, quick flicks are lighter/thinner
      const w = Math.max(0.72, Math.min(1.24, 1.18 - dist * 0.015));
      const pt: StrokePoint = { nx, ny, w };
      activeStroke.points.push(pt);
      lastLocalX = lx;
      lastLocalY = ly;

      const len = activeStroke.points.length;
      if (len === 2) {
        drawSegment(activeStroke.color, activeStroke.points[0], activeStroke.points[1]);
      } else {
        drawSegment(
          activeStroke.color,
          activeStroke.points[len - 3],
          activeStroke.points[len - 2],
          activeStroke.points[len - 1]
        );
      }
      return true;
    },

    onEnd(drawOnBoard = false) {
      setDrawing(drawOnBoard);
    },

    activeColor() {
      return currentColor;
    },
  };
  return bridge;
}
