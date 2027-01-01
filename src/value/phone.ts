import 'typeface-droid-sans-mono';
import '@fontsource/roboto/latin-300.css';
import './phone.css';
import { Clock, digits, cents, pad, timerStyles, watchStyles, type Style } from './clock';
import { drawDial } from './dial';
import { mountWheels } from './wheels';
import { Alarm, signals } from './alarm';

const icons = {
  settings: 'M19.4 13a7 7 0 0 0 0-2l2.1-1.7-2.1-3.6-2.6 1A8 8 0 0 0 15 5.6L14.5 3h-5L9 5.6a8 8 0 0 0-1.8 1.1l-2.6-1-2.1 3.6L4.6 11a7 7 0 0 0 0 2l-2.1 1.7 2.1 3.6 2.6-1A8 8 0 0 0 9 18.4l.5 2.6h5l.5-2.6a8 8 0 0 0 1.8-1.1l2.6 1 2.1-3.6ZM12 8.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7',
  expand: 'M5 5h5v2H7v3H5zm9 0h5v5h-2V7h-3zm5 9v5h-5v-2h3v-3zM5 14h2v3h3v2H5z',
  lap: 'M4 21V4h8l1 2h7v10h-8l-1-2H6v7z',
  reset: 'M11 2v3a8 8 0 1 1-7 9h2a6 6 0 1 0 5-7v3L7 6z',
};
const icon = (key: keyof typeof icons) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${icons[key]}"/></svg>`;
const button = (action: string, content: string, label = '', cls = '') =>
  `<button type="button" data-do="${action}" class="${cls}" ${label ? 'aria-label="' + label + '"' : ''}>${content}</button>`;
const canvas = '<canvas width="760" height="1160"></canvas>';
const format = (ms: number) => digits(ms, true) + cents(ms);
const timer = new Clock(), watch = new Clock();
let total = 0;
const prefs = { styles: ['Circle', 'Circle'] as Style[], step: 0, values: [0, 5, 0], sound: 0, gradual: false, vibrate: true };
const storageKey = 'value-preview-v1';
try {
  const saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null');
  if (saved && timerStyles.includes(saved.styles[0]) && watchStyles.includes(saved.styles[1])
    && saved.values.length === 3 && saved.values.every((x: number, i: number) => Number.isInteger(x) && x >= 0 && x < (i ? 60 : 100))) {
    prefs.styles = saved.styles;
    prefs.values = saved.values;
    prefs.step = Math.min(2, Math.max(0, Number(saved.step) || 0));
    prefs.vibrate = !!saved.vibrate;
    prefs.gradual = !!saved.gradual;
    prefs.sound = signals[saved.sound] ? Number(saved.sound) : 0;
  }
} catch { /* Storage can be disabled. */ }
function save() {
  try { localStorage.setItem(storageKey, JSON.stringify(prefs)); } catch { /* Session only. */ }
}

type Page = 'gallery' | 'main' | 'settings' | 'sound' | 'privacy' | 'finished';
export function mountPhone(host: HTMLElement, reduced: boolean) {
  const alarm = new Alarm();
  const phone = document.createElement('div');
  phone.className = 'value-phone';
  phone.setAttribute('role', 'group');
  phone.setAttribute('aria-label', 'Interactive VALUE app');
  host.append(phone);
  const resize = new ResizeObserver(() => {
    phone.style.transform = 'scale(' + host.clientWidth / 412 + ')';
  });
  resize.observe(host);
  let page: Page = prefs.step < 2 ? 'gallery' : 'main';
  let mode = 0;
  let target = prefs.step === 1 ? 1 : 0;
  let slide = 0;
  let styles: readonly Style[] = timerStyles;
  let full = false, hideAt = 0;
  let renderFrame: (now: number) => void = () => {};
  let frame = 0;
  let timeout = 0;
  let galleryStart = performance.now();
  const find = <T extends HTMLElement = HTMLElement>(selector: string) => phone.querySelector<T>(selector)!;
  const selectedTime = () => ((prefs.values[0] * 60 + prefs.values[1]) * 60 + prefs.values[2]) * 1000;
  const header = (title: string) => button('back', '←', 'Back', 'v-icon') + '<h5>' + title + '</h5>';
  const entry = (key: string, label: string, value = '') => button(key, label + '<span>' + value + '　›</span>', '', 'v-entry');
  const toggle = (key: 'gradual' | 'vibrate', label: string) => button(key,
    '<span>' + label + '</span><i class="' + (prefs[key] ? 'on' : '') + '"></i>', '', 'v-entry');
  const controls = (label: string) => mode
    ? button('lap', icon('lap'), 'Lap', 'v-icon') + button('run', label, '', 'v-main') + button('reset', icon('reset'), 'Reset', 'v-icon')
    : (total ? button('reset', 'Reset', '', 'v-outline') : '') + button('run', label, '', 'v-main');

  function setSlide(index: number) {
    slide = Math.max(0, Math.min(styles.length - 1, index));
    find('.v-track').style.transform = 'translateX(' + (-slide * 344) + 'px)';
    phone.querySelectorAll('.v-choice, .v-dots button').forEach((item, i) => {
      const active = i % styles.length === slide;
      item.classList.toggle('current', active);
      if (item instanceof HTMLButtonElement && item.classList.contains('v-choice')) item.tabIndex = active ? 0 : -1;
    });
  }
  function gallery() {
    styles = target ? watchStyles : timerStyles;
    const kind = target ? 'stopwatch' : 'timer';
    const first = prefs.step < 2;
    const title = first ? 'Choose your ' + kind + ' style' : (target ? 'Stopwatch' : 'Timer') + ' style';
    const helper = first ? 'Step ' + (target + 1) + ' of 2 · you can change it later' : 'Tap a style to apply it';
    const current = first ? -1 : styles.indexOf(prefs.styles[target]);
    phone.innerHTML = `<div class="v-gallery">
      <div class="v-title">${first ? '<div class="v-progress"><i></i><i></i></div>' : button('back','×','Close styles','v-icon')}
      <strong>${title}</strong><span>${helper}</span></div>
      <div class="v-track">${styles.map((style,i) => button('choose-' + i,
        canvas + '<b>' + style + '</b><span>' + (current === i ? 'Selected' : 'Select') + '</span>',
        'Select ' + style, 'v-choice' + (i === current ? ' selected' : ''))).join('')}</div>
      <div class="v-dots">${styles.map((style,i) => button('slide-' + i,'','Preview ' + style)).join('')}</div>
      <div class="v-arrows">${button('prev','‹','Previous style','v-icon')}${button('next','›','Next style','v-icon')}</div>
    </div>`;
    if (first) phone.querySelectorAll('.v-progress i')[target].classList.add('current');
    setSlide(Math.max(0, current));
    const previews = phone.querySelectorAll('canvas');
    previews.forEach(el => { el.height = 570; });
    galleryStart = performance.now();
    let previousSlide = -1;
    renderFrame = now => {
      if (slide !== previousSlide) {
        galleryStart = now;
        previousSlide = slide;
      } else if (reduced) return;
      const elapsed = reduced ? 4000 : Math.min(10000, Math.floor((now - galleryStart) % 11000));
      previews.forEach((el, i) => {
        if (i !== slide && now !== galleryStart) return;
        const time = i === slide ? elapsed : 4000;
        drawDial(el, styles[i], target ? time : 10000 - time, 10000, !!target, false, reduced);
      });
    };
  }

  function laps() {
    const list = watch.laps;
    const times = list.map(lap => lap.split);
    const best = list.length >= 3 ? times.indexOf(Math.min(...times)) : -1;
    const worst = list.length >= 3 ? times.indexOf(Math.max(...times)) : -1;
    return '<div class="v-laps"><div><span>LAP</span><span>SPLIT</span><span>TOTAL</span></div>' +
      list.map(({total, split}, i) => `<div><span>Lap ${pad(list.length - i)}
        ${i === best ? '<b>BEST</b>' : i === worst ? '<b class="worst">WORST</b>' : ''}</span>
        <span>${format(split)}</span><span>${format(total)}</span></div>`).join('') + '</div>';
  }

  function main() {
    const clock = mode ? watch : timer;
    const running = clock.started !== null;
    const picking = !mode && !total;
    const label = running ? 'Pause' : (clock.elapsed || (!mode && total)) ? 'Resume' : 'Start';
    const canExpand = mode || total;
    phone.innerHTML = `<div class="v-home ${mode ? 'v-watch' : ''} ${full ? 'v-full' : ''}">
      <div class="v-top"><b>VALUE</b>
        ${canExpand ? button('full', full ? '×' : icon('expand'),full ? 'Exit fullscreen' : 'Fullscreen','v-icon') : ''}
        ${full ? '' : button('settings',icon('settings'),'Settings','v-icon')}</div>
      <div class="v-modes">${button('timer','Timer' + (total && mode ? ' •' : ''))}${button('watch','Stopwatch' + (!mode && watch.started !== null ? ' •' : ''))}</div>
      ${picking ? '<div class="v-picker"><h5>Set Timer</h5><div class="v-wheels"></div></div>' : '<div class="v-dial">' + canvas + '<output></output></div>'}
      ${full && !mode ? '' : '<div class="v-actions">' + controls(label) + '</div>'}
      ${mode && !full ? laps() : ''}
    </div>`;
    if (picking) {
      const run = find<HTMLButtonElement>('[data-do=run]');
      mountWheels(find('.v-wheels'), prefs.values, () => { run.disabled = !selectedTime(); }, reduced);
      return;
    }
    if (mode) {
      find<HTMLButtonElement>('[data-do=lap]').disabled = watch.laps.length >= 99 ||
        (!running && watch.elapsed <= (watch.laps[0]?.total ?? 0));
      find<HTMLButtonElement>('[data-do=reset]').disabled = !running && !watch.elapsed;
    }
    const dial = find<HTMLCanvasElement>('canvas');
    dial.height = mode && !full ? 720 : 1160;
    const output = find('output');
    const home = find('.v-home');
    hideAt = performance.now() + 3000;
    let last = -1;
    renderFrame = now => {
      if (full) home.classList.toggle('v-hidden', now > hideAt);
      const ms = mode ? clock.read(now) : Math.max(0, total - clock.read(now));
      if (ms === last) return;
      last = ms;
      drawDial(dial, prefs.styles[mode], ms, total || 1, !!mode, !running && (!!total && !mode || !!clock.elapsed), reduced);
      const value = mode ? format(ms) : digits(ms);
      if (output.textContent !== value) output.textContent = value;
    };
  }

  function settings() {
    const sound = signals[prefs.sound] ?? 'Custom';
    phone.innerHTML = header('Settings') + '<small>Timer</small>' +
      entry('timer-style','Timer style',prefs.styles[0]) + entry('sound','Alarm sound',sound) +
      toggle('vibrate','Vibration') + toggle('gradual','Gradual volume<em>Starts quiet and gets louder over about 10 seconds</em>') +
      '<small>Stopwatch</small>' + entry('watch-style','Stopwatch style',prefs.styles[1]) +
      '<small>About</small>' + entry('privacy','Privacy policy') +
      '<div class="v-entry">Version<span>1.1.1</span></div>';
  }
  function sounds() {
    const row = (i: number) => button('tone-' + i, (signals[i] ?? 'Custom') +
      (i === prefs.sound ? '<span>✓</span>' : ''), '', 'v-entry');
    phone.innerHTML = header('Alarm sound') + '<small>Default</small>' + row(0) +
      '<small>Browser tones</small>' + signals.slice(1).map((_, i) => row(i + 1)).join('') +
      '<small>My sounds</small>' + (alarm.custom ? row(signals.length) : '') +
      button('add', '+　Add from device', '', 'v-entry') + '<input type="file" accept="audio/*" hidden>';
    const input = find<HTMLInputElement>('input');
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      alarm.choose(file);
      action('tone-' + signals.length);
    };
  }
  function render() {
    renderFrame = () => {};
    phone.dataset.page = page;
    phone.scrollTop = 0;
    if (page === 'gallery') gallery();
    if (page === 'main') main();
    if (page === 'settings') settings();
    if (page === 'sound') sounds();
    if (page === 'privacy') phone.innerHTML = header('Privacy policy') +
      '<div class="v-policy">This preview saves your style choices, timer duration and alarm preferences in this browser. Your laps and running sessions stay in memory until you reload the page. Custom sounds play locally and are released when you leave the project.</div>';
    if (page === 'finished') phone.innerHTML = '<div class="v-finish"><b>VALUE</b><div>00:00:00<small>TIME’S UP</small></div>' +
      button('dismiss','Dismiss','','v-main') + '</div>';
    renderFrame(performance.now());
  }
  function finish() {
    if (timer.started === null || timer.read(performance.now()) < total) return;
    timer.reset();
    total = 0;
    page = 'finished';
    mode = 0;
    full = false;
    alarm.play(prefs.sound, prefs.gradual);
    if (prefs.vibrate) navigator.vibrate?.([200, 150, 200]);
    render();
  }

  function action(key: string) {
    const now = performance.now();
    const clock = mode ? watch : timer;
    const lastMode = mode;
    const previous = page;
    const wasPicking = !mode && !total;
    if (key.startsWith('slide-')) return setSlide(+key.slice(6));
    if (key.startsWith('choose-')) {
      const i = +key.slice(7);
      if (i !== slide) return setSlide(i);
      prefs.styles[target] = styles[i];
      if (prefs.step < 2) {
        prefs.step++;
        if (prefs.step === 2) page = 'main';
        else target = 1;
      } else page = 'settings';
      save();
    } else if (key.startsWith('tone-')) {
      alarm.unlock();
      prefs.sound = +key.slice(5);
      alarm.play(prefs.sound, false, true);
      save();
    } else switch (key) {
      case 'next': return setSlide((slide + 1) % styles.length);
      case 'prev': return setSlide((slide + styles.length - 1) % styles.length);
      case 'add': return find<HTMLInputElement>('input').click();
      case 'gradual': case 'vibrate': prefs[key] = !prefs[key]; save(); break;
      case 'settings': case 'sound': case 'privacy': page = key; break;
      case 'timer-style': case 'watch-style':
        target = key === 'timer-style' ? 0 : 1;
        page = 'gallery';
        break;
      case 'back':
        alarm.stop();
        page = page === 'settings' ? 'main' : 'settings';
        break;
      case 'timer': case 'watch':
        mode = key === 'timer' ? 0 : 1;
        break;
      case 'full': full = !full; break;
      case 'run':
        if (!mode && !total) {
          total = selectedTime();
          if (!total) return;
          save();
        }
        if (!mode) alarm.unlock();
        clock.toggle(now);
        break;
      case 'reset':
        clock.reset();
        if (!mode) total = 0;
        full = false;
        break;
      case 'lap': watch.lap(now); break;
      case 'dismiss': alarm.stop(); page = 'main'; break;
    }
    clearTimeout(timeout);
    if (timer.started !== null) timeout = window.setTimeout(finish, Math.max(0, total - timer.read(now)));
    render();
    if (!reduced && (page !== previous || page === 'gallery')) {
      const direction = key === 'back' ? -1 : 1;
      const content = Array.from(phone.children);
      for (const item of content) {
        item.animate([{ opacity: 0, translate: direction * (page === 'gallery' ? 100 : 18) + '% 0' },
          { opacity: 1, translate: '0 0' }], { duration: 320, easing: 'cubic-bezier(.4,0,.2,1)' });
      }
    } else if (!reduced && mode === lastMode && page === 'main' && (wasPicking !== (!mode && !total) || key === 'full')) {
      find('.v-home').animate([{ opacity: 0, scale: '.98' }, { opacity: 1, scale: '1' }],
        { duration: 280, easing: 'cubic-bezier(.4,0,.2,1)' });
    }
    if (!reduced && mode !== lastMode && page === 'main') {
      const distance = mode ? 1 : -1;
      find('.v-modes').animate([
        { transform: 'translateX(' + -105 * distance + 'px)' }, { transform: 'translateX(0)' },
      ], { duration: 300, easing: 'cubic-bezier(.2,.85,.24,1.1)', pseudoElement: '::before' });
      phone.querySelectorAll('.v-picker,.v-dial,.v-actions,.v-laps').forEach(item =>
        item.animate([{ transform: 'translateX(' + 100 * distance + '%)' }, { transform:'none' }],
          { duration: 280, easing: 'cubic-bezier(.2,.75,.25,1)' }));
    }
  }

  let down = 0, top = 0, swiped = false;
  let dragging: HTMLElement | null = null;
  phone.onpointerdown = e => {
    down = e.clientX;
    top = e.clientY;
    swiped = false;
    dragging = page === 'gallery' && !reduced && (e.target as Element).closest('.v-track') ? find('.v-track') : null;
    hideAt = performance.now() + 3000;
  };
  phone.onpointermove = e => {
    if (!dragging || !e.buttons) return;
    const dx = (e.clientX - down) * 412 / host.clientWidth;
    if (Math.abs(dx) < 5) return;
    dragging.style.transition = 'none';
    dragging.style.transform = 'translateX(' + (dx - slide * 344) + 'px)';
    if (!phone.hasPointerCapture(e.pointerId)) phone.setPointerCapture(e.pointerId);
  };
  function releaseSlide() {
    if (!dragging) return;
    dragging.style.transition = '';
    dragging = null;
    setSlide(slide);
  }
  phone.onpointercancel = releaseSlide;
  phone.onpointerup = e => {
    releaseSlide();
    const dx = e.clientX - down;
    if (Math.abs(dx) < 28 || Math.abs(dx) < Math.abs(e.clientY - top) || full) return;
    swiped = true;
    if ((e.target as Element).closest('[role=spinbutton]')) return;
    if (page === 'gallery') action(dx < 0 ? 'next' : 'prev');
    if (page === 'main') action(dx < 0 ? 'watch' : 'timer');
  };
  phone.onclick = e => {
    if (swiped && e.detail) return;
    const key = (e.target as Element).closest('button')?.dataset.do;
    if (key) action(key);
    else if (full) hideAt = performance.now() + 3000;
  };
  phone.onkeydown = e => {
    if (page === 'gallery' && ['ArrowLeft','ArrowRight'].includes(e.key)) {
      e.preventDefault();
      action(e.key === 'ArrowRight' ? 'next' : 'prev');
    }
  };
  function tick() {
    finish();
    if (page === 'main' || (page === 'gallery' && !host.closest('.launching'))) renderFrame(performance.now());
    frame = requestAnimationFrame(tick);
  }
  render();
  void document.fonts.load('42px "Droid Sans Mono"').then(() => {
    if (host.isConnected && page === 'main' && phone.querySelector('canvas')) render();
  });
  tick();
  return () => {
    clearTimeout(timeout);
    cancelAnimationFrame(frame);
    resize.disconnect();
    alarm.dispose();
    if (prefs.sound === signals.length) prefs.sound = 0;
  };
}
