// Live interactive widget previews that react in real time to all 9 Day Trip themes,
// clock ticks, taps (Counter / Tasks / Pomodoro / Sticky Note), and today's real date.

import { computeYearProgress, type TiloPreset } from './themes';

export interface InteractiveWidgetState {
  counter: number;
  note: string;
  tasks: Array<{ label: string; done: boolean }>;
  pomoSeconds: number;
  pomoRunning: boolean;
}

export function createDefaultWidgetState(): InteractiveWidgetState {
  return {
    counter: 7,
    note: 'Pick up film rolls & sketch the corner café before 5 PM.',
    tasks: [
      { label: 'Review layout grid', done: true },
      { label: 'Export wallpaper pack', done: false },
      { label: 'Charge camera battery', done: false },
    ],
    pomoSeconds: 25 * 60,
    pomoRunning: false,
  };
}

function radiusPx(p: TiloPreset, base = 18): string {
  return `${Math.round(Math.max(4, Math.min(26, base * Math.min(1.2, Math.max(0.45, p.rounding)))))}px`;
}

function fontCss(p: TiloPreset): string {
  if (p.fontStyle === 'serif') return 'Georgia, serif';
  if (p.fontStyle === 'condensed') return '"Space Grotesk", system-ui, sans-serif';
  return '"Space Grotesk", system-ui, sans-serif';
}

export function renderLiveWidget(
  widgetId: string,
  previewSrc: string,
  preset: TiloPreset,
  state: InteractiveWidgetState,
  onMutate: () => void,
  compact = false
): { el: HTMLElement; stop?: () => void } {
  const wrap = document.createElement('div');
  wrap.className = compact ? 'tilo-live-card is-compact' : 'tilo-live-card';
  wrap.style.setProperty('--tw-dark', preset.dark);
  wrap.style.setProperty('--tw-light', preset.light);
  wrap.style.setProperty('--tw-accent', preset.accent);
  wrap.style.setProperty('--tw-secondary', preset.secondary);
  wrap.style.setProperty('--tw-radius', radiusPx(preset, compact ? 14 : 20));
  wrap.style.setProperty('--tw-font', fontCss(preset));

  let timer: number | undefined;
  const stop = () => { if (timer) clearInterval(timer); };

  if (widgetId === 'analog_clock') {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 200 200');
    svg.setAttribute('class', 'tilo-analog-svg');
    let ticks = '';
    for (let i = 0; i < 60; i++) {
      const maj = i % 5 === 0;
      ticks += `<line x1="100" y1="${maj ? 12 : 16}" x2="100" y2="${maj ? 26 : 22}" stroke="${preset.light}" stroke-width="${maj ? 3.5 : 1.8}" stroke-linecap="round" transform="rotate(${i * 6} 100 100)"/>`;
    }
    svg.innerHTML = `
      <circle cx="100" cy="100" r="96" fill="${preset.dark}"/>
      ${ticks}
      <text x="100" y="46" text-anchor="middle" fill="${preset.light}" font-size="22" font-weight="700" font-family="Space Grotesk, sans-serif">12</text>
      <text x="160" y="108" text-anchor="middle" fill="${preset.light}" font-size="22" font-weight="700" font-family="Space Grotesk, sans-serif">3</text>
      <text x="100" y="172" text-anchor="middle" fill="${preset.light}" font-size="22" font-weight="700" font-family="Space Grotesk, sans-serif">6</text>
      <text x="40" y="108" text-anchor="middle" fill="${preset.light}" font-size="22" font-weight="700" font-family="Space Grotesk, sans-serif">9</text>
      <line class="ta-hour" x1="100" y1="100" x2="100" y2="56" stroke="${preset.light}" stroke-width="8" stroke-linecap="round"/>
      <line class="ta-min" x1="100" y1="100" x2="100" y2="38" stroke="${preset.light}" stroke-width="6" stroke-linecap="round"/>
      <line class="ta-sec" x1="100" y1="112" x2="100" y2="32" stroke="${preset.accent}" stroke-width="2.5" stroke-linecap="round"/>
      <circle cx="100" cy="100" r="7" fill="${preset.accent}"/>
    `;
    const sync = () => {
      const d = new Date();
      const s = d.getSeconds();
      const m = d.getMinutes() + s / 60;
      const h = (d.getHours() % 12) + m / 60;
      svg.querySelector('.ta-hour')!.setAttribute('transform', `rotate(${h * 30} 100 100)`);
      svg.querySelector('.ta-min')!.setAttribute('transform', `rotate(${m * 6} 100 100)`);
      svg.querySelector('.ta-sec')!.setAttribute('transform', `rotate(${s * 6} 100 100)`);
    };
    sync();
    timer = window.setInterval(sync, 1000);
    wrap.classList.add('is-round');
    wrap.append(svg);
    return { el: wrap, stop };
  }

  if (widgetId === 'daybook_clock' || widgetId === 'split_clock' || widgetId === 'precision_clock') {
    wrap.classList.add('is-daybook');
    const top = document.createElement('div');
    top.className = 'tdb-top';
    const mid = document.createElement('div');
    mid.className = 'tdb-mid';
    const bot = document.createElement('div');
    bot.className = 'tdb-bot';
    const sync = () => {
      const d = new Date();
      const day = d.toLocaleDateString(undefined, { weekday: 'long' });
      const dateStr = d.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
      const h = d.getHours();
      const hr = h % 12 || 12;
      const ampm = h >= 12 ? 'PM' : 'AM';
      top.innerHTML = `<span class="tdb-dot"></span><span>${day}</span><span class="tdb-dot"></span>`;
      mid.textContent = `${hr}:${String(d.getMinutes()).padStart(2, '0')} ${ampm}`;
      bot.textContent = dateStr;
    };
    sync();
    timer = window.setInterval(sync, 15000);
    wrap.append(top, mid, bot);
    return { el: wrap, stop };
  }

  if (widgetId === 'counter') {
    wrap.classList.add('is-counter');
    wrap.innerHTML = `
      <div class="tc-label">DAILY REPS</div>
      <div class="tc-num">${state.counter}</div>
      <div class="tc-btns">
        <button type="button" class="tc-dec" aria-label="Decrease">−</button>
        <button type="button" class="tc-inc" aria-label="Increase">+</button>
      </div>
    `;
    if (!compact) {
      wrap.querySelector<HTMLButtonElement>('.tc-dec')!.onclick = () => {
        state.counter = Math.max(0, state.counter - 1);
        wrap.querySelector('.tc-num')!.textContent = String(state.counter);
        onMutate();
      };
      wrap.querySelector<HTMLButtonElement>('.tc-inc')!.onclick = () => {
        state.counter += 1;
        wrap.querySelector('.tc-num')!.textContent = String(state.counter);
        onMutate();
      };
    }
    return { el: wrap };
  }

  if (widgetId === 'tasks') {
    wrap.classList.add('is-tasks');
    const head = document.createElement('div');
    head.className = 'tt-head';
    head.innerHTML = `<span>TASKS</span><span>${state.tasks.filter((t) => t.done).length}/${state.tasks.length}</span>`;
    const list = document.createElement('div');
    list.className = 'tt-list';
    const paint = () => {
      list.innerHTML = '';
      state.tasks.forEach((task) => {
        const row = document.createElement('button');
        row.type = 'button';
        row.className = task.done ? 'tt-item is-done' : 'tt-item';
        row.innerHTML = `<span class="tt-box">${task.done ? '✓' : ''}</span><span class="tt-text">${task.label}</span>`;
        if (!compact) {
          row.onclick = () => {
            task.done = !task.done;
            head.lastElementChild!.textContent = `${state.tasks.filter((t) => t.done).length}/${state.tasks.length}`;
            paint();
            onMutate();
          };
        }
        list.append(row);
      });
    };
    paint();
    wrap.append(head, list);
    return { el: wrap };
  }

  if (widgetId === 'sticky_note') {
    wrap.classList.add('is-note');
    wrap.innerHTML = `<div class="tn-strip">NOTE</div>`;
    if (compact) {
      const p = document.createElement('p');
      p.className = 'tn-body';
      p.textContent = state.note;
      wrap.append(p);
    } else {
      const ta = document.createElement('textarea');
      ta.className = 'tn-input';
      ta.value = state.note;
      ta.rows = 3;
      ta.setAttribute('aria-label', 'Edit sticky note');
      ta.oninput = () => { state.note = ta.value; onMutate(); };
      wrap.append(ta);
    }
    return { el: wrap };
  }

  if (widgetId === 'year_progress') {
    const yp = computeYearProgress();
    wrap.classList.add('is-year');
    let dots = '';
    const cols = 12;
    const filled = Math.round((yp.percent / 100) * 36);
    for (let i = 0; i < 36; i++) {
      dots += `<span class="${i < filled ? 'is-on' : ''}"></span>`;
    }
    wrap.innerHTML = `
      <div class="ty-top"><span>${new Date().getFullYear()}</span><span>${yp.daysLeft}d left</span></div>
      <div class="ty-pct">${yp.percent}%</div>
      <div class="ty-dots" style="grid-template-columns:repeat(${cols},1fr)">${dots}</div>
    `;
    return { el: wrap };
  }

  if (widgetId === 'pomodoro') {
    wrap.classList.add('is-pomo');
    const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    wrap.innerHTML = `
      <div class="tp-tag">FOCUS SESSION</div>
      <div class="tp-time">${fmt(state.pomoSeconds)}</div>
      <button type="button" class="tp-btn">${state.pomoRunning ? 'Pause' : 'Start'}</button>
    `;
    const timeEl = wrap.querySelector('.tp-time')!;
    const btn = wrap.querySelector<HTMLButtonElement>('.tp-btn')!;
    const syncTimer = () => {
      if (timer) { clearInterval(timer); timer = undefined; }
      if (state.pomoRunning) {
        timer = window.setInterval(() => {
          state.pomoSeconds = state.pomoSeconds > 0 ? state.pomoSeconds - 1 : 25 * 60;
          timeEl.textContent = fmt(state.pomoSeconds);
        }, 1000);
      }
    };
    if (!compact) {
      btn.onclick = () => {
        state.pomoRunning = !state.pomoRunning;
        btn.textContent = state.pomoRunning ? 'Pause' : 'Start';
        syncTimer();
      };
    }
    syncTimer();
    return { el: wrap, stop };
  }

  if (widgetId === 'battery') {
    wrap.classList.add('is-battery');
    const bars = Array.from({ length: 10 }, (_, i) => `<span class="${i < 8 ? 'is-on' : ''}"></span>`).join('');
    wrap.innerHTML = `
      <div class="tb-head"><span>BATTERY</span><span>DEMO 82%</span></div>
      <div class="tb-val">82%</div>
      <div class="tb-bars">${bars}</div>
    `;
    return { el: wrap };
  }

  // Fallback for preview-only widgets: show the real Android rendered PNG inside a theme-tinted frame
  wrap.classList.add('is-themed-img');
  const frameBg = preset.night ? preset.dark : preset.light;
  wrap.style.background = frameBg;
  const img = document.createElement('img');
  img.src = previewSrc;
  img.alt = '';
  const tag = document.createElement('span');
  tag.className = 'ti-theme-tag';
  tag.textContent = preset.name;
  wrap.append(img, tag);
  return { el: wrap };
}
