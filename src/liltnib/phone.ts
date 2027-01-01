// Interactive web recreation of LiltNib (Draw-Music) inside the 412x915 phone shell.
// Lazy-loaded when the user opens the LiltNib project card.

import './phone.css';
import {
  BUILTIN_SONGS,
  COLUMNS,
  PALETTES,
  PENS,
  ROOTS,
  ROWS,
  compileColumnNotes,
  paletteById,
  penColor,
  songToStrokes,
  symmetryPoint,
  type LnStroke,
  type PaletteId,
  type PenId,
  type Pt,
  type ScaleId,
  type SongPreset,
} from './music';
import { LiltSynth } from './synth';

interface SavedSketch {
  id: string;
  name: string;
  bpm: number;
  root: number;
  scale: ScaleId;
  palette: PaletteId;
  radial: boolean;
  strokes: LnStroke[];
}

interface LiltPrefs {
  theme: PaletteId;
  touchSounds: boolean;
  reduceMotion: boolean;
  leftHanded: boolean;
  saved: SavedSketch[];
}

type Route = 'home' | 'studio' | 'saved' | 'settings';

const STORAGE_KEY = 'liltnib.portfolio.v1';
const RAINBOW = ['#FF463C', '#FFBE13', '#69BC20', '#008EED', '#FF7613', '#9742EB', '#54B927'];

function loadPrefs(): LiltPrefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { theme: 'Paper', touchSounds: true, reduceMotion: false, leftHanded: false, saved: [] };
    const p = JSON.parse(raw) as Partial<LiltPrefs>;
    return {
      theme: (p.theme && PALETTES.some((x) => x.id === p.theme) ? p.theme : 'Paper') as PaletteId,
      touchSounds: p.touchSounds !== false,
      reduceMotion: Boolean(p.reduceMotion),
      leftHanded: Boolean(p.leftHanded),
      saved: Array.isArray(p.saved) ? p.saved : [],
    };
  } catch {
    return { theme: 'Paper', touchSounds: true, reduceMotion: false, leftHanded: false, saved: [] };
  }
}

function savePrefs(p: LiltPrefs): void {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(p)); } catch { /* ignore */ }
}

interface Bloom { x: number; y: number; color: string; born: number; }

export function mountLiltNibPhone(host: HTMLElement): () => void {
  const root = document.createElement('div');
  root.className = 'liltnib-phone';
  const synth = new LiltSynth();
  const prefs = loadPrefs();

  let route: Route = 'home';
  let sketchName = 'My sketch';
  let paletteId: PaletteId = prefs.theme;
  let pen: PenId = 'Marimba';
  let tool: 'draw' | 'erase' = 'draw';
  let radial = false;
  let showGrid = true;
  let bpm = 120;
  let rootKey = 0;
  let scale: ScaleId = 'Pentatonic';
  let strokes: LnStroke[] = [];
  let undoStack: LnStroke[][] = [];
  let redoStack: LnStroke[][] = [];
  let playing = false;
  let playhead = 0;
  let lastCol = -1;
  let rafId = 0;
  let lastNow = 0;
  let blooms: Bloom[] = [];
  let sheetEl: HTMLElement | null = null;
  let toastTimer = 0;
  let activeCleanup: (() => void) | null = null;

  const syncPaletteAttr = () => {
    const p = paletteById(route === 'studio' ? paletteId : prefs.theme);
    root.dataset.dark = String(p.dark);
  };
  syncPaletteAttr();

  const statusBar = document.createElement('div');
  statusBar.className = 'ln-statusbar';
  const clockEl = document.createElement('span');
  const syncClock = () => {
    const d = new Date();
    clockEl.textContent = `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
  };
  syncClock();
  const clockTimer = window.setInterval(syncClock, 30000);
  statusBar.append(clockEl, Object.assign(document.createElement('span'), { textContent: 'LiltNib · v1.0.2' }));

  const screen = document.createElement('div');
  screen.className = 'ln-screen';
  const navWrap = document.createElement('div');
  navWrap.className = 'ln-nav-wrap';
  root.append(statusBar, screen, navWrap);
  host.append(root);

  const toast = (msg: string) => {
    root.querySelector('.ln-toast')?.remove();
    const t = document.createElement('div');
    t.className = 'ln-toast';
    t.textContent = msg;
    root.append(t);
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => t.remove(), 2000);
  };

  const closeSheet = () => {
    sheetEl?.remove();
    sheetEl = null;
  };

  const stopPlayback = () => {
    playing = false;
    lastCol = -1;
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
  };

  const openSong = (song: SongPreset) => {
    stopPlayback();
    sketchName = song.name;
    bpm = song.bpm;
    rootKey = song.root;
    scale = song.scale;
    pen = song.pen;
    paletteId = song.palette;
    radial = false;
    strokes = songToStrokes(song);
    undoStack = [];
    redoStack = [];
    playhead = 0;
    route = 'studio';
    render();
  };

  const openBlank = (useRadial: boolean) => {
    stopPlayback();
    sketchName = useRadial ? 'Mandala sketch' : 'My sketch';
    paletteId = prefs.theme;
    radial = useRadial;
    bpm = 120;
    rootKey = 0;
    scale = 'Pentatonic';
    strokes = [];
    undoStack = [];
    redoStack = [];
    playhead = 0;
    route = 'studio';
    render();
  };

  const renderNav = () => {
    if (route === 'studio') { navWrap.hidden = true; return; }
    navWrap.hidden = false;
    navWrap.innerHTML = '';
    const pill = document.createElement('div');
    pill.className = 'ln-nav-pill ln-key';
    const items: Array<[Route, string, string]> = [
      ['home', 'Home', '🏠'],
      ['saved', 'Saved', '🎵'],
      ['settings', 'Settings', '⚙'],
    ];
    items.forEach(([id, label, icon]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = route === id ? 'is-active' : '';
      b.innerHTML = `<span aria-hidden="true">${icon}</span><span>${label}</span>`;
      b.onclick = () => { stopPlayback(); route = id; render(); };
      pill.append(b);
    });
    const fab = document.createElement('button');
    fab.type = 'button';
    fab.className = 'ln-fab ln-key';
    fab.setAttribute('aria-label', 'New sketch');
    fab.textContent = '+';
    fab.onclick = () => openBlank(false);
    navWrap.append(pill, fab);
  };

  const renderHome = () => {
    const head = document.createElement('div');
    head.className = 'ln-home-head';
    head.innerHTML = `
      <div class="ln-icon-badge"><img src="/projects/liltnib/icon-fg.png" alt=""></div>
      <div class="ln-rainbow-title">${[...'LiltNib'].map((c, i) => `<span style="color:${RAINBOW[i]}">${c}</span>`).join('')}</div>
      <button type="button" class="ln-round-key ln-key" aria-label="Help">?</button>
    `;
    head.querySelector('button')!.onclick = () => {
      toast('Draw lines on the paper, then tap Play!');
    };

    const scroll = document.createElement('div');
    scroll.className = 'ln-scroll';

    const hero = document.createElement('div');
    hero.className = 'ln-hero ln-key';
    hero.innerHTML = `
      <div class="ln-hero-stage">
        <img class="ln-frog" src="/projects/liltnib/toy_frog.webp" alt="LiltNib mascot frog">
        <div class="ln-mini-canvas">
          <div class="ln-mini-tabs"><span></span><span></span></div>
          <svg viewBox="0 0 120 90" width="100%" height="100%" aria-hidden="true">
            <path d="M12 68 C32 18, 56 80, 74 34 S102 48, 110 24" fill="none" stroke="#805AF6" stroke-width="5" stroke-linecap="round"/>
            <path d="M18 44 Q46 18 70 52 T106 58" fill="none" stroke="#FF805D" stroke-width="4" stroke-linecap="round"/>
            <circle cx="74" cy="34" r="6" fill="#13B99F"/>
            <circle cx="38" cy="36" r="4" fill="#FFDB48"/>
          </svg>
        </div>
      </div>
      <div class="ln-hero-btns">
        <button type="button" class="ln-cta ln-key is-cream" data-new-mandala>Mandala</button>
        <button type="button" class="ln-cta ln-key is-cherry" data-new-draw>New drawing</button>
      </div>
    `;
    hero.querySelector<HTMLButtonElement>('[data-new-mandala]')!.onclick = () => openBlank(true);
    hero.querySelector<HTMLButtonElement>('[data-new-draw]')!.onclick = () => openBlank(false);
    scroll.append(hero);

    const sh = document.createElement('div');
    sh.className = 'ln-sec-head';
    sh.innerHTML = '<h5>Songs · Tap to play</h5>';
    scroll.append(sh);

    const rail = document.createElement('div');
    rail.className = 'ln-songs-rail';
    BUILTIN_SONGS.forEach((song) => {
      const p = paletteById(song.palette);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'ln-song-card ln-key';
      card.style.setProperty('--key-fill', p.dark ? '#ebe6ff' : p.paper);
      card.innerHTML = `
        <span class="ln-song-dot" style="background:${penColor(song.pen)}">♪</span>
        <strong>${song.name}</strong>
        <small>${song.pen} · ${song.bpm} BPM</small>
      `;
      card.onclick = () => openSong(song);
      rail.append(card);
    });
    scroll.append(rail);

    const tplHead = document.createElement('div');
    tplHead.className = 'ln-sec-head';
    tplHead.innerHTML = '<h5>Try a studio mode</h5>';
    scroll.append(tplHead);

    const coverCard = document.createElement('button');
    coverCard.type = 'button';
    coverCard.className = 'ln-card ln-key';
    coverCard.style.cssText = 'width:calc(100% - 24px);text-align:left;display:flex;align-items:center;gap:12px;';
    coverCard.innerHTML = `
      <img src="/projects/liltnib/cover_toys.webp" alt="" style="width:76px;height:52px;object-fit:cover;border-radius:12px;flex:0 0 auto;">
      <div><strong style="display:block;font-size:14px;">Freeplay Canvas</strong><small style="opacity:.75;">32×20 grid · 9 Web Audio voices · Mandala mode</small></div>
    `;
    coverCard.onclick = () => openBlank(false);
    scroll.append(coverCard);

    screen.append(head, scroll);
  };

  const openTuningSheet = (onChange: () => void) => {
    closeSheet();
    const bg = document.createElement('div');
    bg.className = 'ln-sheet-bg';
    const sheet = document.createElement('div');
    sheet.className = 'ln-sheet';
    sheet.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <strong style="font-size:16px;">Tempo &amp; pitch</strong>
        <button type="button" class="ln-chip" data-close>Done</button>
      </div>
      <div>
        <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:4px;"><span>Tempo</span><strong data-bpm-val>${bpm} BPM</strong></div>
        <input type="range" min="40" max="240" value="${bpm}" style="width:100%;accent-color:#FF6859;">
      </div>
      <div style="font-size:12px;">Key</div>
      <div class="ln-chip-grid" data-keys></div>
      <div style="font-size:12px;">Scale</div>
      <div class="ln-chip-grid" data-scales></div>
      <div style="font-size:12px;">Canvas palette</div>
      <div class="ln-chip-grid" data-pals></div>
    `;
    const slider = sheet.querySelector('input')!;
    const bpmVal = sheet.querySelector('[data-bpm-val]')!;
    slider.oninput = () => {
      bpm = Number(slider.value);
      bpmVal.textContent = `${bpm} BPM`;
      onChange();
    };
    const kWrap = sheet.querySelector('[data-keys]')!;
    ROOTS.forEach((lbl, idx) => {
      const c = document.createElement('button');
      c.type = 'button';
      c.className = idx === rootKey ? 'ln-chip is-active' : 'ln-chip';
      c.textContent = lbl;
      c.onclick = () => {
        rootKey = idx;
        kWrap.querySelectorAll('.ln-chip').forEach((x) => x.classList.toggle('is-active', x === c));
        onChange();
      };
      kWrap.append(c);
    });
    const sWrap = sheet.querySelector('[data-scales]')!;
    (['Pentatonic', 'Major', 'Minor'] as ScaleId[]).forEach((sc) => {
      const c = document.createElement('button');
      c.type = 'button';
      c.className = sc === scale ? 'ln-chip is-active' : 'ln-chip';
      c.textContent = sc;
      c.onclick = () => {
        scale = sc;
        sWrap.querySelectorAll('.ln-chip').forEach((x) => x.classList.toggle('is-active', x === c));
        onChange();
      };
      sWrap.append(c);
    });
    const pWrap = sheet.querySelector('[data-pals]')!;
    PALETTES.forEach((p) => {
      const c = document.createElement('button');
      c.type = 'button';
      c.className = p.id === paletteId ? 'ln-chip is-active' : 'ln-chip';
      c.textContent = p.id;
      c.onclick = () => {
        paletteId = p.id;
        pWrap.querySelectorAll('.ln-chip').forEach((x) => x.classList.toggle('is-active', x === c));
        syncPaletteAttr();
        onChange();
      };
      pWrap.append(c);
    });
    sheet.querySelector<HTMLButtonElement>('[data-close]')!.onclick = closeSheet;
    bg.onclick = (e) => { if (e.target === bg) closeSheet(); };
    bg.append(sheet);
    root.append(bg);
    sheetEl = bg;
  };

  const renderStudio = () => {
    const bar = document.createElement('div');
    bar.className = 'ln-studio-bar';
    const back = document.createElement('button');
    back.type = 'button';
    back.className = 'ln-round-key ln-key';
    back.setAttribute('aria-label', 'Home');
    back.textContent = '←';
    back.onclick = () => { stopPlayback(); closeSheet(); route = 'home'; render(); };
    const title = document.createElement('h4');
    title.textContent = sketchName;
    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'ln-tool-btn';
    saveBtn.style.cssText = 'flex:0 0 auto;padding:0 10px;';
    saveBtn.textContent = 'Save';
    saveBtn.onclick = () => {
      const item: SavedSketch = {
        id: `${Date.now()}`,
        name: sketchName,
        bpm,
        root: rootKey,
        scale,
        palette: paletteId,
        radial,
        strokes: strokes.map((s) => ({ ...s, points: s.points.map((pt) => ({ ...pt })) })),
      };
      prefs.saved = [item, ...prefs.saved.slice(0, 14)];
      savePrefs(prefs);
      toast('Saved on device');
    };
    bar.append(back, title, saveBtn);

    const canvasWrap = document.createElement('div');
    canvasWrap.className = 'ln-canvas-wrap';
    const canvas = document.createElement('canvas');
    const hint = document.createElement('div');
    hint.className = 'ln-hint-pill';
    hint.textContent = radial ? 'Draw a petal, then tap Play' : 'Sketch a line, then tap Play';
    canvasWrap.append(canvas, hint);

    const ctx = canvas.getContext('2d')!;
    const resize = () => {
      const r = canvasWrap.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(r.width * dpr));
      canvas.height = Math.max(1, Math.round(r.height * dpr));
      drawCanvas();
    };

    const drawStrokePts = (pts: Pt[], color: string, lw: number) => {
      if (!pts.length) return;
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = lw;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (pts.length === 1) {
        ctx.beginPath();
        ctx.arc(pts[0].x * canvas.width, pts[0].y * canvas.height, lw * 0.65, 0, Math.PI * 2);
        ctx.fill();
        return;
      }
      ctx.beginPath();
      ctx.moveTo(pts[0].x * canvas.width, pts[0].y * canvas.height);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x * canvas.width, pts[i].y * canvas.height);
      ctx.stroke();
    };

    const drawCanvas = () => {
      const pal = paletteById(paletteId);
      hint.hidden = strokes.length > 0;
      canvasWrap.style.background = pal.paper;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = pal.paper;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Subtle guide grid
      if (showGrid) {
        ctx.strokeStyle = pal.dark ? 'rgba(255,255,255,0.09)' : 'rgba(23,27,67,0.08)';
        ctx.lineWidth = 1;
        if (radial) {
          const cx = canvas.width / 2;
          const cy = canvas.height / 2;
          const mr = Math.min(cx, cy) * 0.94;
          for (let r = 1; r <= 4; r++) {
            ctx.beginPath();
            ctx.arc(cx, cy, (mr * r) / 4, 0, Math.PI * 2);
            ctx.stroke();
          }
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2;
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(cx + Math.sin(a) * mr, cy - Math.cos(a) * mr);
            ctx.stroke();
          }
        } else {
          for (let c = 0; c < COLUMNS; c += 4) {
            const x = (c / COLUMNS) * canvas.width;
            ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke();
          }
          for (let r = 0; r < ROWS; r += 4) {
            const y = (r / ROWS) * canvas.height;
            ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke();
          }
        }
      }

      const baseLw = Math.max(4, canvas.width * 0.012);
      strokes.forEach((s) => {
        const col = penColor(s.pen);
        if (s.radial) {
          const folds = s.folds ?? 6;
          const copies = folds * (s.mirror ? 2 : 1);
          for (let i = 0; i < copies; i++) {
            drawStrokePts(s.points.map((pt) => symmetryPoint(pt, folds, Boolean(s.mirror), i)), col, baseLw);
          }
        } else {
          drawStrokePts(s.points, col, baseLw);
        }
      });

      // Sweeping playhead
      if (playing || playhead > 0) {
        ctx.strokeStyle = pal.accent;
        ctx.lineWidth = Math.max(2.5, canvas.width * 0.005);
        if (radial) {
          const a = playhead * Math.PI * 2;
          const cx = canvas.width / 2;
          const cy = canvas.height / 2;
          const mr = Math.min(cx, cy) * 0.96;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + Math.sin(a) * mr, cy - Math.cos(a) * mr);
          ctx.stroke();
        } else {
          const px = playhead * canvas.width;
          ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, canvas.height); ctx.stroke();
        }
      }

      // Expanding ripple blooms
      const now = performance.now();
      blooms = blooms.filter((b) => now - b.born < 420);
      blooms.forEach((b) => {
        const age = (now - b.born) / 420;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - age);
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(b.x * canvas.width, b.y * canvas.height, 6 + age * 28, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.arc(b.x * canvas.width, b.y * canvas.height, Math.max(1, 7 - age * 4), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    };

    // Pointer drawing + touch sounds
    let drawingNow: LnStroke | null = null;
    let lastTouchRow = -1;
    const toNorm = (e: PointerEvent): Pt => {
      const r = canvas.getBoundingClientRect();
      return {
        x: Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)),
        y: Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)),
      };
    };
    const triggerNoteSound = (pt: Pt) => {
      const row = ROWS - 1 - Math.max(0, Math.min(ROWS - 1, Math.floor(pt.y * ROWS)));
      if (prefs.touchSounds && row !== lastTouchRow) {
        lastTouchRow = row;
        synth.play(pen, row, rootKey, scale);
      }
    };
    canvas.onpointerdown = (e) => {
      canvas.setPointerCapture(e.pointerId);
      const pt = toNorm(e);
      if (tool === 'erase') {
        const before = strokes.length;
        undoStack.push(strokes.slice());
        redoStack = [];
        strokes = strokes.filter((s) => !s.points.some((p) => Math.hypot(p.x - pt.x, p.y - pt.y) < 0.06));
        if (strokes.length === before) undoStack.pop();
        drawCanvas();
        return;
      }
      undoStack.push(strokes.slice());
      redoStack = [];
      drawingNow = { points: [pt], pen, radial, folds: 6, mirror: true };
      strokes.push(drawingNow);
      lastTouchRow = -1;
      triggerNoteSound(pt);
      drawCanvas();
    };
    canvas.onpointermove = (e) => {
      if (!drawingNow) return;
      const pt = toNorm(e);
      const prev = drawingNow.points[drawingNow.points.length - 1];
      if (!prev || Math.hypot(pt.x - prev.x, pt.y - prev.y) > 0.01) {
        drawingNow.points.push(pt);
        triggerNoteSound(pt);
        drawCanvas();
      }
    };
    const finishStroke = () => { drawingNow = null; lastTouchRow = -1; };
    canvas.onpointerup = finishStroke;
    canvas.onpointercancel = finishStroke;

    // Dock
    const dock = document.createElement('div');
    dock.className = 'ln-dock';

    const penRail = document.createElement('div');
    penRail.className = 'ln-pen-rail';
    PENS.forEach((p) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = p.id === pen && tool === 'draw' ? 'ln-pen-btn is-active' : 'ln-pen-btn';
      b.innerHTML = `<span class="ln-pen-dot" style="background:${p.color}"></span><span>${p.id}</span>`;
      b.onclick = () => {
        pen = p.id;
        tool = 'draw';
        penRail.querySelectorAll('.ln-pen-btn').forEach((x) => x.classList.toggle('is-active', x === b));
        eraseBtn.classList.remove('is-active');
        if (prefs.touchSounds) synth.play(pen, 7, rootKey, scale);
      };
      penRail.append(b);
    });

    const row = document.createElement('div');
    row.className = 'ln-controls-row';
    const playBtn = document.createElement('button');
    playBtn.type = 'button';
    playBtn.className = 'ln-play-btn ln-key';
    playBtn.setAttribute('aria-label', 'Play');
    playBtn.textContent = '▶';

    const tickPlayback = (now: number) => {
      if (!playing) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      // 32 eighth-note slots = 16 beats
      const loopSec = (16 * 60) / bpm;
      playhead = (playhead + dt / loopSec) % 1;
      const col = Math.floor(playhead * COLUMNS);
      if (col !== lastCol) {
        lastCol = col;
        const grid = compileColumnNotes(strokes);
        grid[col].slice(0, 6).forEach((note) => {
          synth.play(note.pen, note.row, rootKey, scale);
          const color = penColor(note.pen);
          if (radial) {
            const a = ((col + 0.5) / COLUMNS) * Math.PI * 2;
            const r = (1 - (note.row + 0.5) / ROWS) * 0.44;
            blooms.push({ x: 0.5 + Math.sin(a) * r, y: 0.5 - Math.cos(a) * r, color, born: now });
          } else {
            blooms.push({ x: (col + 0.5) / COLUMNS, y: 1 - (note.row + 0.5) / ROWS, color, born: now });
          }
        });
      }
      drawCanvas();
      rafId = requestAnimationFrame(tickPlayback);
    };

    playBtn.onclick = () => {
      if (playing) {
        stopPlayback();
        playBtn.textContent = '▶';
        playBtn.classList.remove('is-playing');
        playBtn.setAttribute('aria-label', 'Play');
        drawCanvas();
      } else {
        playing = true;
        lastNow = performance.now();
        lastCol = -1;
        playBtn.textContent = '❚❚';
        playBtn.classList.add('is-playing');
        playBtn.setAttribute('aria-label', 'Pause');
        rafId = requestAnimationFrame(tickPlayback);
      }
    };

    const eraseBtn = document.createElement('button');
    eraseBtn.type = 'button';
    eraseBtn.className = 'ln-tool-btn';
    eraseBtn.textContent = 'Erase';
    eraseBtn.onclick = () => {
      tool = tool === 'erase' ? 'draw' : 'erase';
      eraseBtn.classList.toggle('is-active', tool === 'erase');
    };

    const radBtn = document.createElement('button');
    radBtn.type = 'button';
    radBtn.className = radial ? 'ln-tool-btn is-active' : 'ln-tool-btn';
    radBtn.textContent = 'Mandala';
    radBtn.onclick = () => {
      radial = !radial;
      radBtn.classList.toggle('is-active', radial);
      drawCanvas();
    };

    const tuneBtn = document.createElement('button');
    tuneBtn.type = 'button';
    tuneBtn.className = 'ln-tool-btn';
    tuneBtn.textContent = `${bpm} BPM`;
    tuneBtn.onclick = () => openTuningSheet(() => {
      tuneBtn.textContent = `${bpm} BPM`;
      drawCanvas();
    });

    const row2 = document.createElement('div');
    row2.className = 'ln-controls-row';
    const undoBtn = document.createElement('button');
    undoBtn.type = 'button';
    undoBtn.className = 'ln-tool-btn';
    undoBtn.textContent = 'Undo';
    undoBtn.onclick = () => {
      const prev = undoStack.pop();
      if (prev) { redoStack.push(strokes); strokes = prev; drawCanvas(); }
    };
    const redoBtn = document.createElement('button');
    redoBtn.type = 'button';
    redoBtn.className = 'ln-tool-btn';
    redoBtn.textContent = 'Redo';
    redoBtn.onclick = () => {
      const nxt = redoStack.pop();
      if (nxt) { undoStack.push(strokes); strokes = nxt; drawCanvas(); }
    };
    const gridBtn = document.createElement('button');
    gridBtn.type = 'button';
    gridBtn.className = showGrid ? 'ln-tool-btn is-active' : 'ln-tool-btn';
    gridBtn.textContent = 'Grid';
    gridBtn.onclick = () => { showGrid = !showGrid; gridBtn.classList.toggle('is-active', showGrid); drawCanvas(); };
    const pngBtn = document.createElement('button');
    pngBtn.type = 'button';
    pngBtn.className = 'ln-tool-btn';
    pngBtn.textContent = 'PNG';
    pngBtn.onclick = () => {
      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = `${sketchName.toLowerCase().replace(/\s+/g, '-')}.png`;
      a.click();
      toast('Exported PNG');
    };
    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'ln-tool-btn';
    clearBtn.textContent = 'Clear';
    clearBtn.onclick = () => {
      if (!strokes.length) return;
      undoStack.push(strokes.slice());
      redoStack = [];
      strokes = [];
      drawCanvas();
    };

    row.append(playBtn, eraseBtn, radBtn, tuneBtn);
    row2.append(undoBtn, redoBtn, gridBtn, pngBtn, clearBtn);
    dock.append(penRail, row, row2);

    screen.append(bar, canvasWrap, dock);
    window.addEventListener('resize', resize);
    requestAnimationFrame(resize);
    activeCleanup = () => {
      window.removeEventListener('resize', resize);
      stopPlayback();
    };
  };

  const renderSaved = () => {
    const scroll = document.createElement('div');
    scroll.className = 'ln-scroll';
    scroll.style.paddingTop = '8px';

    if (prefs.saved.length) {
      const mine = document.createElement('div');
      mine.className = 'ln-card ln-key';
      mine.innerHTML = '<h5>My sketches</h5>';
      prefs.saved.forEach((sk) => {
        const r = document.createElement('div');
        r.className = 'ln-saved-row';
        r.innerHTML = `<div><strong>${sk.name}</strong><small>${sk.bpm} BPM · ${sk.scale} · ${sk.strokes.length} strokes</small></div>`;
        const btns = document.createElement('div');
        btns.style.cssText = 'display:flex;gap:6px;';
        const open = document.createElement('button');
        open.className = 'ln-chip is-active';
        open.textContent = 'Open';
        open.onclick = () => {
          sketchName = sk.name; bpm = sk.bpm; rootKey = sk.root; scale = sk.scale;
          paletteId = sk.palette; radial = sk.radial;
          strokes = sk.strokes.map((s) => ({ ...s, points: s.points.map((pt) => ({ ...pt })) }));
          route = 'studio'; render();
        };
        const del = document.createElement('button');
        del.className = 'ln-chip';
        del.textContent = '×';
        del.onclick = () => {
          prefs.saved = prefs.saved.filter((x) => x.id !== sk.id);
          savePrefs(prefs);
          render();
        };
        btns.append(open, del);
        r.append(btns);
        mine.append(r);
      });
      scroll.append(mine);
    }

    const lib = document.createElement('div');
    lib.className = 'ln-card ln-key';
    lib.innerHTML = '<h5>Built-in songs</h5>';
    BUILTIN_SONGS.forEach((song) => {
      const r = document.createElement('div');
      r.className = 'ln-saved-row';
      r.innerHTML = `<div><strong>${song.name}</strong><small>${song.pen} · ${ROOTS[song.root]} ${song.scale} · ${song.bpm} BPM</small></div>`;
      const play = document.createElement('button');
      play.className = 'ln-chip is-active';
      play.textContent = 'Open';
      play.onclick = () => openSong(song);
      r.append(play);
      lib.append(r);
    });
    scroll.append(lib);
    screen.append(scroll);
  };

  const renderSettings = () => {
    const scroll = document.createElement('div');
    scroll.className = 'ln-scroll';
    scroll.style.paddingTop = '8px';

    const themeCard = document.createElement('div');
    themeCard.className = 'ln-card ln-key';
    themeCard.innerHTML = '<h5>Colour theme</h5>';
    const grid = document.createElement('div');
    grid.className = 'ln-swatches';
    PALETTES.forEach((p) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = prefs.theme === p.id ? 'ln-swatch-btn is-active' : 'ln-swatch-btn';
      b.style.background = p.paper;
      b.style.color = p.ink;
      b.textContent = p.id;
      b.onclick = () => {
        prefs.theme = p.id;
        paletteId = p.id;
        savePrefs(prefs);
        syncPaletteAttr();
        render();
      };
      grid.append(b);
    });
    themeCard.append(grid);

    const prefsCard = document.createElement('div');
    prefsCard.className = 'ln-card ln-key';
    prefsCard.innerHTML = '<h5>Studio preferences</h5>';
    const mkToggle = (label: string, val: boolean, onFlip: (v: boolean) => void) => {
      const r = document.createElement('div');
      r.className = 'ln-toggle-row';
      const sw = document.createElement('button');
      sw.type = 'button';
      sw.className = val ? 'ln-switch is-on' : 'ln-switch';
      sw.textContent = val ? 'ON' : 'OFF';
      sw.onclick = () => { onFlip(!val); savePrefs(prefs); render(); };
      r.append(Object.assign(document.createElement('span'), { textContent: label }), sw);
      return r;
    };
    prefsCard.append(
      mkToggle('Touch sounds', prefs.touchSounds, (v) => { prefs.touchSounds = v; }),
      mkToggle('Reduce motion', prefs.reduceMotion, (v) => { prefs.reduceMotion = v; }),
      mkToggle('Left-handed layout', prefs.leftHanded, (v) => { prefs.leftHanded = v; })
    );

    const aboutCard = document.createElement('div');
    aboutCard.className = 'ln-card ln-key';
    aboutCard.innerHTML = `
      <h5>About LiltNib</h5>
      <p style="margin:0 0 6px;font-size:12.5px;line-height:1.4;">Sketches stay offline on your device (<code>allowBackup=false</code>). Web preview uses Web Audio API oscillators modeled on Synth.kt.</p>
      <small style="opacity:.75;">Version 1.0.2 · liltnib.drawmusic@gmail.com</small>
    `;

    scroll.append(themeCard, prefsCard, aboutCard);
    screen.append(scroll);
  };

  const render = () => {
    activeCleanup?.();
    activeCleanup = null;
    closeSheet();
    screen.innerHTML = '';
    syncPaletteAttr();
    if (route === 'home') renderHome();
    else if (route === 'studio') renderStudio();
    else if (route === 'saved') renderSaved();
    else renderSettings();
    renderNav();
  };

  render();

  return () => {
    clearTimeout(toastTimer);
    clearInterval(clockTimer);
    stopPlayback();
    closeSheet();
    activeCleanup?.();
    synth.dispose();
    root.remove();
  };
}
