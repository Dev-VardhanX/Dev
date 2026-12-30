import type { PhysicsParams } from '../physics/SoftMesh';
import type { EyeConfigFile } from '../shaders/avatarShader';

export interface EyeTuneState {
  leftCenterPx: [number, number];
  leftRadiusPx: number;
  rightCenterPx: [number, number];
  rightRadiusPx: number;
  maxShiftPx: [number, number];
  followStrength: number;
}

export interface DebugFlags {
  showMesh: boolean;
  showEyeMarkers: boolean;
  pauseBreathing: boolean;
}

export interface PastelPreset {
  id: string;
  label: string;
  center: string;
  mid: string;
  edge: string;
}

export const PASTEL_PRESETS: PastelPreset[] = [
  { id: 'sky', label: 'Sky Blue', center: '#d8f3ff', mid: '#a9dfff', edge: '#81c8fa' },
  { id: 'blush', label: 'Blush Cream', center: '#faf1ec', mid: '#f2e8ef', edge: '#e2e8f5' },
  { id: 'mint', label: 'Mint Mist', center: '#f2faf6', mid: '#e2f2ec', edge: '#dae9f2' },
  { id: 'lilac', label: 'Soft Lilac', center: '#f7f2fc', mid: '#ece4f7', edge: '#e0e6f8' },
  { id: 'peach', label: 'Peach Glow', center: '#fff4ec', mid: '#fae6de', edge: '#f0e2ec' },
];

export interface DebugCallbacks {
  onChange: () => void;
  onResetMesh: () => void;
  onResetDefaults: () => void;
  onSelectPastel: (preset: PastelPreset) => void;
  getEyeJson: () => string;
}

export class DebugOverlay {
  private readonly panel: HTMLElement;
  private fpsEl!: HTMLElement;
  private stretchEl!: HTMLElement;
  private foldsEl!: HTMLElement;
  private activePastelId = PASTEL_PRESETS[0].id;
  private controls: Array<() => void> = [];
  private isOpen = false;

  constructor(
    panel: HTMLElement,
    private readonly params: PhysicsParams,
    private readonly eyeTune: EyeTuneState,
    private readonly flags: DebugFlags,
    private readonly config: EyeConfigFile,
    private readonly callbacks: DebugCallbacks
  ) {
    this.panel = panel;
    this.buildDom();
  }

  public get visible(): boolean {
    return this.isOpen;
  }

  public setVisible(open: boolean): void {
    this.isOpen = open;
    this.panel.classList.toggle('hidden', !open);
    this.callbacks.onChange();
  }

  public toggle(): boolean {
    this.setVisible(!this.isOpen);
    return this.isOpen;
  }

  public syncInputs(): void {
    for (const sync of this.controls) sync();
  }

  public updateStats(fps: number, maxDisp: number, folds: number, minEdgeRatio: number): void {
    if (!this.isOpen) return;
    this.fpsEl.textContent = `${Math.round(fps)}`;
    this.stretchEl.textContent = `${(maxDisp * 100).toFixed(1)}%`;
    this.foldsEl.textContent = `${folds}`;
    this.foldsEl.classList.toggle('ok', folds === 0 && minEdgeRatio >= 0.35);
    this.foldsEl.classList.toggle('warn', folds > 0 || minEdgeRatio < 0.35);
  }

  private buildDom(): void {
    this.panel.innerHTML = '';

    const header = document.createElement('div');
    header.className = 'debug-header';
    const title = document.createElement('span');
    title.className = 'debug-title';
    title.textContent = 'Debug · Mesh & Eyes';
    const closeBtn = document.createElement('button');
    closeBtn.className = 'debug-btn';
    closeBtn.style.flex = '0 0 auto';
    closeBtn.style.padding = '2px 8px';
    closeBtn.textContent = 'D';
    closeBtn.title = 'Close debug overlay (D)';
    closeBtn.addEventListener('click', () => this.setVisible(false));
    header.append(title, closeBtn);
    this.panel.appendChild(header);

    // Telemetry chips
    const stats = document.createElement('div');
    stats.className = 'debug-stats';
    const makeChip = (label: string, initial: string) => {
      const chip = document.createElement('div');
      chip.className = 'stat-chip';
      const l = document.createElement('span');
      l.className = 'stat-label';
      l.textContent = label;
      const v = document.createElement('span');
      v.className = 'stat-val';
      v.textContent = initial;
      chip.append(l, v);
      stats.appendChild(chip);
      return v;
    };
    this.fpsEl = makeChip('FPS', '60');
    this.stretchEl = makeChip('Stretch', '0.0%');
    this.foldsEl = makeChip('Folds', '0');
    this.foldsEl.classList.add('ok');
    this.panel.appendChild(stats);

    // Overlay toggles
    const visSec = this.makeSection('Overlay');
    visSec.append(
      this.makeToggle('Mesh wireframe (60×60)', () => this.flags.showMesh, (v) => {
        this.flags.showMesh = v;
        this.callbacks.onChange();
      }),
      this.makeToggle('Eye contours & iris markers', () => this.flags.showEyeMarkers, (v) => {
        this.flags.showEyeMarkers = v;
        this.callbacks.onChange();
      }),
      this.makeToggle('Pause breathing', () => this.flags.pauseBreathing, (v) => {
        this.flags.pauseBreathing = v;
        this.callbacks.onChange();
      })
    );

    // Background swatches
    const swatchRow = document.createElement('div');
    swatchRow.className = 'swatches';
    for (const preset of PASTEL_PRESETS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'swatch' + (preset.id === this.activePastelId ? ' active' : '');
      btn.title = preset.label;
      btn.style.background = `radial-gradient(circle at 35% 35%, ${preset.center}, ${preset.edge})`;
      btn.addEventListener('click', () => {
        this.activePastelId = preset.id;
        swatchRow.querySelectorAll('.swatch').forEach((el) => el.classList.remove('active'));
        btn.classList.add('active');
        this.callbacks.onSelectPastel(preset);
      });
      swatchRow.appendChild(btn);
    }
    visSec.appendChild(swatchRow);

    // Eye Tracking & Alignment controls
    const eyeSec = this.makeSection(`Eyes (${this.config.imageSize[0]}×${this.config.imageSize[1]} px)`);
    eyeSec.append(
      this.makeSlider('Follow strength', 0, 1.5, 0.05, () => this.eyeTune.followStrength, (v) => {
        this.eyeTune.followStrength = v;
      }),
      this.makeSlider('Head tilt', 0, 2.0, 0.05, () => this.params.tiltStrength, (v) => {
        this.params.tiltStrength = v;
      }),
      this.makeSlider('Max shift X', 2, 14, 0.2, () => this.eyeTune.maxShiftPx[0], (v) => {
        this.eyeTune.maxShiftPx[0] = v;
      }, 'px'),
      this.makeSlider('Max shift Y', 1, 7, 0.2, () => this.eyeTune.maxShiftPx[1], (v) => {
        this.eyeTune.maxShiftPx[1] = v;
      }, 'px'),
      this.makeSlider('L iris X', 455, 488, 0.2, () => this.eyeTune.leftCenterPx[0], (v) => {
        this.eyeTune.leftCenterPx[0] = v;
      }, 'px'),
      this.makeSlider('L iris Y', 348, 374, 0.2, () => this.eyeTune.leftCenterPx[1], (v) => {
        this.eyeTune.leftCenterPx[1] = v;
      }, 'px'),
      this.makeSlider('L radius', 11, 20, 0.2, () => this.eyeTune.leftRadiusPx, (v) => {
        this.eyeTune.leftRadiusPx = v;
      }, 'px'),
      this.makeSlider('R iris X', 626, 659, 0.2, () => this.eyeTune.rightCenterPx[0], (v) => {
        this.eyeTune.rightCenterPx[0] = v;
      }, 'px'),
      this.makeSlider('R iris Y', 348, 374, 0.2, () => this.eyeTune.rightCenterPx[1], (v) => {
        this.eyeTune.rightCenterPx[1] = v;
      }, 'px'),
      this.makeSlider('R radius', 11, 20, 0.2, () => this.eyeTune.rightRadiusPx, (v) => {
        this.eyeTune.rightRadiusPx = v;
      }, 'px')
    );

    // Physics controls
    const physSec = this.makeSection('Slime Physics');
    physSec.append(
      this.makeSlider('Stiffness', 50, 280, 5, () => this.params.stiffness, (v) => {
        this.params.stiffness = v;
      }),
      this.makeSlider('Jiggle coupling', 120, 700, 10, () => this.params.neighborStrength, (v) => {
        this.params.neighborStrength = v;
      }),
      this.makeSlider('Damping', 2.0, 14.0, 0.1, () => this.params.damping, (v) => {
        this.params.damping = v;
      }),
      this.makeSlider('Grab radius', 0.1, 0.34, 0.005, () => this.params.grabRadius, (v) => {
        this.params.grabRadius = v;
      }),
      this.makeSlider('Max stretch', 0.12, 0.42, 0.01, () => this.params.maxStretch, (v) => {
        this.params.maxStretch = v;
      }),
      this.makeSlider('Breathing', 0, 2.2, 0.05, () => this.params.breathStrength, (v) => {
        this.params.breathStrength = v;
      })
    );

    // Action buttons
    const actions = document.createElement('div');
    actions.className = 'debug-actions';
    const resetMeshBtn = document.createElement('button');
    resetMeshBtn.type = 'button';
    resetMeshBtn.className = 'debug-btn';
    resetMeshBtn.textContent = 'Reset Mesh';
    resetMeshBtn.addEventListener('click', () => this.callbacks.onResetMesh());

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'debug-btn';
    copyBtn.textContent = 'Copy JSON';
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(this.callbacks.getEyeJson());
        copyBtn.textContent = 'Copied!';
        setTimeout(() => { copyBtn.textContent = 'Copy JSON'; }, 1200);
      } catch {
        copyBtn.textContent = 'Logged';
        console.info(this.callbacks.getEyeJson());
        setTimeout(() => { copyBtn.textContent = 'Copy JSON'; }, 1200);
      }
    });

    const defaultsBtn = document.createElement('button');
    defaultsBtn.type = 'button';
    defaultsBtn.className = 'debug-btn';
    defaultsBtn.textContent = 'Defaults';
    defaultsBtn.addEventListener('click', () => {
      this.callbacks.onResetDefaults();
      this.syncInputs();
    });

    actions.append(resetMeshBtn, copyBtn, defaultsBtn);
    this.panel.appendChild(actions);
  }

  private makeSection(title: string): HTMLElement {
    const sec = document.createElement('div');
    sec.className = 'debug-section';
    const h = document.createElement('div');
    h.className = 'debug-section-title';
    h.textContent = title;
    sec.appendChild(h);
    this.panel.appendChild(sec);
    return sec;
  }

  private makeToggle(
    labelText: string,
    get: () => boolean,
    set: (v: boolean) => void
  ): HTMLElement {
    const row = document.createElement('label');
    row.className = 'toggle-row';
    const span = document.createElement('span');
    span.textContent = labelText;
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = get();
    input.addEventListener('change', () => set(input.checked));
    this.controls.push(() => { input.checked = get(); });
    row.append(span, input);
    return row;
  }

  private makeSlider(
    labelText: string,
    min: number,
    max: number,
    step: number,
    get: () => number,
    set: (v: number) => void,
    unit = ''
  ): HTMLElement {
    const row = document.createElement('div');
    row.className = 'control-row';
    const label = document.createElement('label');
    label.textContent = labelText;
    const out = document.createElement('output');
    const format = (v: number) => (step >= 1 ? `${v.toFixed(0)}${unit}` : step >= 0.1 ? `${v.toFixed(1)}${unit}` : `${v.toFixed(3)}${unit}`);
    out.textContent = format(get());

    const input = document.createElement('input');
    input.type = 'range';
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.value = String(get());
    input.addEventListener('input', () => {
      const v = Number(input.value);
      set(v);
      out.textContent = format(v);
      this.callbacks.onChange();
    });

    this.controls.push(() => {
      const v = get();
      input.value = String(v);
      out.textContent = format(v);
    });

    row.append(label, out, input);
    return row;
  }
}
