import '@fontsource/roboto/latin-400.css';
import '@fontsource/roboto/latin-500.css';
import { playValueSplash } from './valueSplash';
import { playPicEditSplash } from './picedit/splash';
import { playTiloIntro } from './tilo/intro';
import { playLiltNibSplash } from './liltnib/splash';
import { playSnapShopSplash } from './snapshop/splash';
import { playUniKartIntro } from './unikart/intro';
import { playPyazLensSplash } from './pyazlens/splash';
import { playConnect4Intro } from './connect4/intro';
import type { ProjectDetails, ProjectRecord } from './data/projects';

// Keep the real card visible under the themed surface while the two expand together.
function cardTransition(dialog: HTMLDialogElement, card: HTMLElement, reduced: boolean, intro?: () => void) {
  function move(returning: boolean) {
    const box = card.getBoundingClientRect();
    const w = dialog.clientWidth, h = dialog.clientHeight;
    const dx = (w - box.left - box.right) / 2;
    const dy = (h - box.top - box.bottom) / 2;
    const duration = returning ? 410 : 540;
    const timing: KeyframeAnimationOptions = {
      duration, direction: returning ? 'reverse' : 'normal',
      easing: returning ? 'cubic-bezier(.3,.05,.5,1)' : 'cubic-bezier(.3,0,.25,1)',
    };
    const frame = (scale: number, x: number, y: number, radius: number) => {
      const left = box.left + x - box.width * (scale - 1) / 2;
      const top = box.top + y - box.height * (scale - 1) / 2;
      return 'inset(' + [top, w - left - box.width * scale, h - top - box.height * scale, left]
        .map(n => n + 'px').join(' ') + ' round ' + radius + 'px)';
    };
    const lift = card.animate([
      { scale: '1', translate: '0px 0px' },
      { scale: '1.045', translate: '0px -9px', offset: .24 },
      { scale: '1.22', translate: dx * .35 + 'px ' + (dy * .35 - 9) + 'px', offset: .58 },
      { scale: '1', translate: '0px 0px' },
    ], timing);
    const surface = dialog.animate([
      { clipPath: frame(1, 0, 0, 26), opacity: 0 },
      { clipPath: frame(1.045, 0, -9, 30), opacity: 0, offset: .24 },
      { clipPath: frame(1.3, dx * .35, dy * .35 - 9, 36), opacity: 1, offset: .58 },
      { clipPath: 'inset(0px 0px 0px 0px round 0px)', opacity: 1 },
    ], { ...timing, fill: returning ? 'forwards' : 'none' });
    return { lift, surface };
  }
  if (reduced) {
    queueMicrotask(() => { if (dialog.open) intro?.(); });
    return () => dialog.close();
  }
  const opening = move(false);
  // Start the original splash at the end of the lift, as the theme fades in.
  const launch = intro && window.setTimeout(() => { if (dialog.open) intro(); }, 125);
  return () => {
    window.clearTimeout(launch);
    if (opening.surface.playState === 'finished') {
      move(true).surface.onfinish = () => dialog.close();
    } else {
      opening.surface.onfinish = () => dialog.close();
      opening.surface.effect?.updateTiming({ fill: 'backwards' });
      opening.surface.reverse();
      opening.lift.reverse();
    }
  };
}

function firstVisit(id: string) {
  const key = 'portfolio.intro.' + id;
  try {
    if (localStorage.getItem(key)) return false;
    localStorage.setItem(key, 'seen');
  } catch { /* Storage may be blocked. */ }
  return true;
}

function addCopyLink(replay: HTMLButtonElement) {
  const copy = document.createElement('button');
  copy.type = 'button';
  copy.className = replay.classList.contains('c4-nav-btn') ? 'c4-nav-btn' :
    replay.classList.contains('pl-tb-replay') ? 'pl-tb-copy' : 'detail-copy';
  copy.textContent = 'Copy link';
  copy.setAttribute('aria-live', 'polite');
  copy.onclick = async () => {
    const url = location.href;
    try {
      await navigator.clipboard.writeText(url);
      copy.textContent = 'Copied!';
      setTimeout(() => { copy.textContent = 'Copy link'; }, 1800);
    } catch {
      window.prompt('Copy project link', url);
    }
  };
  replay.before(copy);
}

export function openProject(project: ProjectRecord, details: ProjectDetails, card: HTMLElement) {
  if (project.id === 'pyazlens') {
    return openPyazLensShowcase(project, card);
  }
  if (project.id === 'connect4') {
    return openConnect4Showcase(project, card);
  }
  const isValue = project.id === 'value';
  const isPicEdit = project.id === 'picedit';
  const isTilo = project.id === 'tilo';
  const isLilt = project.id === 'liltnib';
  const isSnap = project.id === 'snapshop';
  const isUniKart = project.id === 'unikart';
  const hasSplash = isValue || isPicEdit || isTilo || isLilt || isSnap || isUniKart;
  const deviceClass = isPicEdit
    ? 'picedit-device'
    : isTilo
      ? 'tilo-device'
      : isLilt
        ? 'liltnib-device'
        : isSnap
          ? 'snapshop-device'
          : isUniKart
            ? 'unikart-device'
            : 'value-device';

  const dialog = document.createElement('dialog');
  dialog.className = 'project-detail';
  dialog.dataset.project = project.id;
  dialog.setAttribute('aria-label', project.name);
  dialog.innerHTML = `
    <div class="detail-nav">
      <button class="detail-close" autofocus>← Portfolio</button>
      <button class="detail-jump">Details ↓</button>
      <button class="detail-replay">Replay intro ↻</button>
    </div>
    <div class="detail-body">
      <header>
        <img alt="" width="56" height="56">
        <div><small></small><h3 id="detail-title"></h3></div>
        <p></p>
        ${
          details.store
            ? `<div class="detail-links"><a target="_blank" rel="noopener noreferrer"></a>${
                details.secondaryStore
                  ? '<a class="detail-secondary-link" target="_blank" rel="noopener noreferrer"></a>'
                  : ''
              }</div>`
            : `<span class="detail-status-pill">${details.status ?? 'Closed testing'}</span>`
        }
      </header>
      <figure>
        <div class="${deviceClass}"></div>
        <figcaption></figcaption>
      </figure>
      <div class="detail-story"></div>
    </div>`;
  dialog.querySelector('header img')!.setAttribute('src', details.icon);
  dialog.querySelector('small')!.textContent = details.role;
  dialog.querySelector('h3')!.textContent = details.title ?? project.name;
  const subtitle = dialog.querySelector('p')!;
  subtitle.textContent = details.subtitle;
  if (details.showTechLine) {
    const line = document.createElement('div');
    line.className = 'detail-tech-line';
    line.textContent = project.tech.join(' · ');
    subtitle.after(line);
  }
  const storeLink = dialog.querySelector('header a') as HTMLAnchorElement | null;
  if (storeLink && details.store) {
    storeLink.href = details.store;
    storeLink.textContent = details.storeLabel ?? 'View on Google Play ↗';
  }
  const secondaryLink = dialog.querySelector('header a.detail-secondary-link') as HTMLAnchorElement | null;
  if (secondaryLink && details.secondaryStore) {
    secondaryLink.href = details.secondaryStore.url;
    secondaryLink.textContent = details.secondaryStore.label;
  }
  if (details.store) {
    const pill = document.createElement('span');
    pill.className = 'detail-status-pill';
    pill.textContent = details.status ?? 'On Google Play';
    dialog.querySelector('.detail-links')!.before(pill);
  }
  dialog.querySelector('figcaption')!.textContent =
    details.caption ?? 'Try the app · Swipe to change modes';

  const story = dialog.querySelector('.detail-story')!;
  const technical = document.createElement('details');
  const summary = document.createElement('summary');
  summary.textContent = 'Behind the build';
  technical.append(summary);
  for (const section of details.sections) {
    const title = document.createElement('h4');
    title.textContent = section.title;
    const copy = document.createElement('p');
    copy.textContent = section.body;
    if (section.title === 'Behind the build') technical.append(copy);
    else story.append(title, copy);
    if (section.points) {
      const group = document.createElement('div');
      group.className = 'detail-points';
      const list = document.createElement('ul');
      for (const point of section.points) {
        const item = document.createElement('li');
        const label = document.createElement('strong');
        label.textContent = point.label;
        item.append(label, point.text);
        list.append(item);
      }
      group.append(list);
      if (section.showScreenshot) {
        const shot = new Image();
        shot.src = project.screenshot;
        shot.alt = project.alt;
        shot.loading = 'lazy';
        group.append(shot);
      }
      story.append(group);
    }
  }
  const stack = document.createElement('h4');
  stack.textContent = 'Tech stack';
  const tech = document.createElement('ul');
  tech.className = 'fan-card-tech';
  for (const name of project.tech) {
    const item = document.createElement('li');
    item.textContent = name;
    tech.append(item);
  }
  technical.append(stack, tech);
  if (!details.showTechLine || technical.querySelector('p')) story.append(technical);

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const back = dialog.querySelector<HTMLButtonElement>('.detail-close')!;
  const replay = dialog.querySelector<HTMLButtonElement>('.detail-replay')!;
  addCopyLink(replay);
  const jump = dialog.querySelector<HTMLButtonElement>('.detail-jump')!;
  const scroller = dialog.querySelector<HTMLElement>('.detail-body')!;
  const header = scroller.querySelector('header')!;
  const atStory = () => header.getBoundingClientRect().top < scroller.getBoundingClientRect().top + 80;
  scroller.onscroll = () => { jump.textContent = atStory() ? 'Demo ↑' : 'Details ↓'; };
  jump.onclick = () => {
    const top = atStory() ? 0 : scroller.scrollTop + header.getBoundingClientRect().top - scroller.getBoundingClientRect().top - 12;
    scroller.scrollTo({ top, behavior: reduced ? 'instant' : 'smooth' });
  };
  replay.hidden = !hasSplash;
  const autoIntro = hasSplash && firstVisit(project.id);
  if (isValue) void document.fonts.load('500 22px Roboto', 'VALUE').catch(() => {});

  let cancelSplash: (() => void) | undefined;
  let closing = false;
  function intro() {
    if (closing || !dialog.open) return;
    cancelSplash?.();
    dialog.classList.add('launching');
    scroller.inert = true;
    const play = isPicEdit
      ? playPicEditSplash
      : isTilo
        ? playTiloIntro
        : isLilt
          ? playLiltNibSplash
          : isSnap
            ? playSnapShopSplash
            : isUniKart
              ? playUniKartIntro
              : playValueSplash;
    cancelSplash = play(dialog, reduced, () => {
      cancelSplash = undefined;
      dialog.classList.remove('launching');
      scroller.inert = false;
      back.focus({ preventScroll: true });
    });
  }
  replay.onclick = intro;
  if (autoIntro) dialog.classList.add('launching');
  document.body.append(dialog);
  dialog.showModal();

  // Brief coral aperture rim flash on PicEdit shutter transition
  if (isPicEdit && autoIntro && !reduced) {
    const flash = document.createElement('div');
    flash.className = 'picedit-shutter-flash';
    dialog.append(flash);
    const fa = flash.animate(
      [{ opacity: 0.9 }, { opacity: 0 }],
      { duration: 480, easing: 'ease-out' }
    );
    fa.onfinish = () => flash.remove();
  }

  // Brief indigo/mint corner-bracket flash on SnapShop viewfinder transition
  if (isSnap && autoIntro && !reduced) {
    const flash = document.createElement('div');
    flash.className = 'snapshop-scanner-flash';
    dialog.append(flash);
    const fa = flash.animate(
      [
        { opacity: 0, transform: 'scale(0.86)' },
        { opacity: 0.95, transform: 'scale(1)' },
        { opacity: 0, transform: 'scale(1.04)' },
      ],
      { duration: 540, easing: 'cubic-bezier(.22,1,.36,1)' }
    );
    fa.onfinish = () => flash.remove();
  }

  // Brief striped awning flash on UniKart storefront roll-down transition
  if (isUniKart && autoIntro && !reduced) {
    const flash = document.createElement('div');
    flash.className = 'unikart-awning-flash';
    dialog.append(flash);
    const fa = flash.animate(
      [{ opacity: 0.95, transform: 'translateY(-100%)' }, { opacity: 0, transform: 'translateY(0)' }],
      { duration: 520, easing: 'cubic-bezier(.22,1,.36,1)' }
    );
    fa.onfinish = () => flash.remove();
  }

  let dispose: (() => void) | undefined;
  if (isValue) {
    void import('./value/phone').then(({ mountPhone }) => {
      if (dialog.open) dispose = mountPhone(dialog.querySelector<HTMLElement>('.value-device')!, reduced);
    });
  } else if (isPicEdit) {
    void import('./picedit/phone').then(({ mountPicEditPhone }) => {
      if (dialog.open) dispose = mountPicEditPhone(dialog.querySelector<HTMLElement>('.picedit-device')!);
    });
  } else if (isTilo) {
    void import('./tilo/phone').then(({ mountTiloPhone }) => {
      if (dialog.open) dispose = mountTiloPhone(dialog.querySelector<HTMLElement>('.tilo-device')!);
    });
  } else if (isLilt) {
    void import('./liltnib/phone').then(({ mountLiltNibPhone }) => {
      if (dialog.open) dispose = mountLiltNibPhone(dialog.querySelector<HTMLElement>('.liltnib-device')!);
    });
  } else if (isSnap) {
    void import('./snapshop/phone').then(({ mountSnapShopPhone }) => {
      if (dialog.open) dispose = mountSnapShopPhone(dialog.querySelector<HTMLElement>('.snapshop-device')!);
    });
  } else if (isUniKart) {
    void import('./unikart/phone').then(({ mountUniKartPhone }) => {
      if (dialog.open) dispose = mountUniKartPhone(dialog.querySelector<HTMLElement>('.unikart-device')!);
    });
  }

  const returnToCard = cardTransition(dialog, card, reduced, autoIntro ? intro : undefined);

  function close() {
    if (closing) return;
    closing = true;
    cancelSplash?.();
    returnToCard();
  }
  back.onclick = close;
  dialog.oncancel = (event) => { event.preventDefault(); close(); };
  dialog.onclose = () => {
    cancelSplash?.();
    dispose?.();
    dialog.remove();
    card.querySelector('button')?.focus({ preventScroll: true });
  };
  return dialog;
}

function openPyazLensShowcase(project: ProjectRecord, card: HTMLElement) {
  const dialog = document.createElement('dialog');
  const autoIntro = firstVisit(project.id);
  dialog.className = autoIntro ? 'project-detail launching' : 'project-detail';
  dialog.dataset.project = project.id;
  dialog.setAttribute('aria-label', `${project.name} flagship showcase`);

  const host = document.createElement('div');
  host.style.cssText = 'position:relative;width:100%;height:100%;overflow:hidden;';
  dialog.append(host);

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let cancelSplash: (() => void) | undefined;
  let disposeShowcase: (() => void) | undefined;
  let closing = false;

  const playIntro = () => {
    if (closing || !dialog.open) return;
    cancelSplash?.();
    dialog.classList.add('launching');
    host.inert = true;
    cancelSplash = playPyazLensSplash(dialog, reduced, () => {
      cancelSplash = undefined;
      dialog.classList.remove('launching');
      host.inert = false;
      host.querySelector<HTMLButtonElement>('.pl-tb-back')?.focus({ preventScroll: true });
    });
  };

  const close = () => {
    if (closing) return;
    closing = true;
    cancelSplash?.();
    returnToCard();
  };

  document.body.append(dialog);
  dialog.showModal();

  if (autoIntro && !reduced) {
    const flash = document.createElement('div');
    flash.className = 'pyazlens-iris-flash';
    dialog.append(flash);
    const fa = flash.animate(
      [
        { opacity: 0, transform: 'scale(0.35)' },
        { opacity: 0.9, transform: 'scale(1)' },
        { opacity: 0, transform: 'scale(1.45)' },
      ],
      { duration: 540, easing: 'cubic-bezier(.22,1,.36,1)' },
    );
    fa.onfinish = () => flash.remove();
  }

  void import('./pyazlens/showcase').then(({ mountPyazLensShowcase }) => {
    if (dialog.open) {
      disposeShowcase = mountPyazLensShowcase(host, {
        onClose: close,
        onReplaySplash: playIntro,
      });
      addCopyLink(host.querySelector<HTMLButtonElement>('.pl-tb-replay')!);
      if (!autoIntro) host.querySelector<HTMLButtonElement>('.pl-tb-back')?.focus({ preventScroll: true });
    }
  });

  const returnToCard = cardTransition(dialog, card, reduced, autoIntro ? playIntro : undefined);

  dialog.oncancel = (event) => {
    event.preventDefault();
    close();
  };
  dialog.onclose = () => {
    cancelSplash?.();
    disposeShowcase?.();
    dialog.remove();
    card.querySelector('button')?.focus({ preventScroll: true });
  };
  return dialog;
}

function openConnect4Showcase(project: ProjectRecord, card: HTMLElement) {
  const dialog = document.createElement('dialog');
  const autoIntro = firstVisit(project.id);
  dialog.className = autoIntro ? 'project-detail launching' : 'project-detail';
  dialog.dataset.project = project.id;
  dialog.setAttribute('aria-label', `${project.name} showcase`);

  const host = document.createElement('div');
  host.style.cssText = 'position:relative;width:100%;height:100%;overflow:hidden;';
  dialog.append(host);

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let cancelIntro: (() => void) | undefined;
  let disposeShowcase: (() => void) | undefined;
  let closing = false;

  const runIntro = () => {
    if (closing || !dialog.open) return;
    cancelIntro?.();
    if (reduced) {
      dialog.classList.remove('launching');
      host.inert = false;
      host.querySelector<HTMLButtonElement>('.c4-back')?.focus({ preventScroll: true });
      return;
    }
    dialog.classList.add('launching');
    host.inert = true;
    cancelIntro = playConnect4Intro(dialog, reduced, () => {
      cancelIntro = undefined;
      dialog.classList.remove('launching');
      host.inert = false;
      host.querySelector<HTMLButtonElement>('.c4-back')?.focus({ preventScroll: true });
    });
  };

  const close = () => {
    if (closing) return;
    closing = true;
    cancelIntro?.();
    returnToCard();
  };

  document.body.append(dialog);
  dialog.showModal();

  void import('./connect4/showcase').then(({ mountConnect4Showcase }) => {
    if (dialog.open) {
      disposeShowcase = mountConnect4Showcase(host, {
        onClose: close,
        onReplayIntro: runIntro,
      });
      addCopyLink(host.querySelector<HTMLButtonElement>('.c4-replay')!);
      if (!autoIntro) host.querySelector<HTMLButtonElement>('.c4-back')?.focus({ preventScroll: true });
    }
  });

  const returnToCard = cardTransition(dialog, card, reduced, autoIntro ? runIntro : undefined);

  dialog.oncancel = (event) => {
    event.preventDefault();
    close();
  };
  dialog.onclose = () => {
    cancelIntro?.();
    disposeShowcase?.();
    dialog.remove();
    card.querySelector('button')?.focus({ preventScroll: true });
  };
  return dialog;
}
