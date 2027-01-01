// Interactive web recreation of Tilo – Widgets & Wallpapers inside the 412x915 phone shell.
// Lazy-loaded when the user explores the Tilo project card.

import './phone.css';
import {
  TILO_CATEGORIES,
  TILO_FONT_LICENSES,
  TILO_WALLPAPERS,
  TILO_WIDGETS,
  findTiloWidget,
  type TiloWallpaperEntry,
  type TiloWidgetEntry,
} from './data';
import { tiloIconSvg, tiloLogoSvg } from './icons';
import { TILO_PRESETS, filterWidgets, presetById } from './themes';
import { createDefaultWidgetState, renderLiveWidget, type InteractiveWidgetState } from './widgets';

interface PinnedWidget {
  instanceId: string;
  widgetId: string;
  presetId: string;
}

interface TiloPrefs {
  hasSeenGuide: boolean;
  isProDemo: boolean;
  savedIds: string[];
  pinned: PinnedWidget[];
}

type Route = 'explore' | 'my_widgets' | 'wallpapers' | 'settings';

const STORAGE_KEY = 'tilo.portfolio.v1';

function loadPrefs(): TiloPrefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { hasSeenGuide: false, isProDemo: false, savedIds: ['daybook_clock', 'analog_clock'], pinned: [] };
    const p = JSON.parse(raw) as Partial<TiloPrefs>;
    return {
      hasSeenGuide: Boolean(p.hasSeenGuide),
      isProDemo: Boolean(p.isProDemo),
      savedIds: Array.isArray(p.savedIds) ? p.savedIds : [],
      pinned: Array.isArray(p.pinned) ? p.pinned : [],
    };
  } catch {
    return { hasSeenGuide: false, isProDemo: false, savedIds: [], pinned: [] };
  }
}

function savePrefs(p: TiloPrefs): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
  } catch {
    // ignore private-mode quota issues
  }
}

export function mountTiloPhone(host: HTMLElement): () => void {
  const root = document.createElement('div');
  root.className = 'tilo-phone';

  const prefs = loadPrefs();
  const widgetState: InteractiveWidgetState = createDefaultWidgetState();
  let route: Route = 'explore';
  let explorePage = 'Home';
  let searchQuery = '';
  let showGuide = !prefs.hasSeenGuide;
  let guideManual = false;
  let editing: { widgetId: string; presetId: string; instanceId?: string } | null = null;
  let selectedWallpaper: TiloWallpaperEntry | null = null;
  let undoSnapshot: PinnedWidget[] | null = null;
  let expandedSetting = '';
  let modalEl: HTMLElement | null = null;
  let stopFns: Array<() => void> = [];
  let toastTimer = 0;

  const statusBar = document.createElement('div');
  statusBar.className = 'tl-statusbar';
  const clockEl = document.createElement('span');
  const syncClock = () => {
    const d = new Date();
    clockEl.textContent = `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
  };
  syncClock();
  const clockTimer = window.setInterval(syncClock, 30000);
  const tagEl = document.createElement('span');
  tagEl.textContent = 'Tilo · v1.0.0';
  statusBar.append(clockEl, tagEl);

  const screen = document.createElement('div');
  screen.className = 'tl-screen';

  const navWrap = document.createElement('div');
  navWrap.className = 'tl-nav-wrap';

  root.append(statusBar, screen, navWrap);
  host.append(root);

  const cleanupScreen = () => {
    stopFns.forEach((f) => f());
    stopFns = [];
    screen.innerHTML = '';
  };

  const closeModal = () => {
    modalEl?.remove();
    modalEl = null;
  };

  const toast = (msg: string) => {
    root.querySelector('.tl-toast')?.remove();
    const t = document.createElement('div');
    t.className = 'tl-toast';
    t.textContent = msg;
    root.append(t);
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => t.remove(), 2200);
  };

  const openModal = (title: string, buildBody: (body: HTMLElement) => void) => {
    closeModal();
    const bg = document.createElement('div');
    bg.className = 'tl-modal-bg';
    const box = document.createElement('div');
    box.className = 'tl-modal';
    const head = document.createElement('div');
    head.style.cssText = 'display:flex;align-items:center;justify-content:space-between;';
    const h = document.createElement('h4');
    h.textContent = title;
    h.style.cssText = 'margin:0;font:700 18px/1.1 "Space Grotesk",sans-serif;';
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'tl-round-btn';
    close.textContent = '×';
    close.style.fontSize = '20px';
    close.onclick = closeModal;
    head.append(h, close);
    const body = document.createElement('div');
    body.className = 'tl-modal-body';
    buildBody(body);
    box.append(head, body);
    bg.onclick = (e) => { if (e.target === bg) closeModal(); };
    bg.append(box);
    root.append(bg);
    modalEl = bg;
  };

  const openCategories = () => {
    openModal('Categories', (body) => {
      TILO_CATEGORIES.forEach((cat) => {
        const count = TILO_WIDGETS.filter((w) => w.category === cat).length;
        const row = document.createElement('button');
        row.type = 'button';
        row.className = explorePage === cat ? 'tl-cat-row is-active' : 'tl-cat-row';
        row.innerHTML = `<span>${cat}</span><span>${count} ›</span>`;
        row.onclick = () => {
          explorePage = cat;
          searchQuery = '';
          closeModal();
          render();
        };
        body.append(row);
      });
    });
  };

  const openProPrompt = (reason: string) => {
    openModal('Tilo Pro (Demo)', (body) => {
      const p = document.createElement('p');
      p.style.cssText = 'margin:0;font-size:13px;line-height:1.45;color:#555750;';
      p.textContent = `${reason} Unlocking here enables all Pro widgets, themes, and wallpapers locally in this portfolio preview with no Play Billing charge.`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tl-dark-btn';
      btn.textContent = prefs.isProDemo ? 'Pro already active' : '✦ Unlock Pro demo';
      btn.onclick = () => {
        prefs.isProDemo = true;
        savePrefs(prefs);
        closeModal();
        toast('Tilo Pro unlocked locally');
        render();
      };
      body.append(p, btn);
    });
  };

  const renderNav = () => {
    if (showGuide || editing || selectedWallpaper) {
      navWrap.hidden = true;
      return;
    }
    navWrap.hidden = false;
    navWrap.innerHTML = '';
    const nav = document.createElement('nav');
    nav.className = 'tl-nav';
    nav.setAttribute('aria-label', 'Tilo navigation');
    const items: Array<[Route, string, Parameters<typeof tiloIconSvg>[0]]> = [
      ['explore', 'Explore', 'nav_explore'],
      ['my_widgets', 'My widgets', 'nav_widgets'],
      ['wallpapers', 'Wallpapers', 'nav_wallpapers'],
      ['settings', 'Settings', 'nav_settings'],
    ];
    items.forEach(([id, label, icon]) => {
      const b = document.createElement('button');
      b.type = 'button';
      const active = route === id;
      b.className = active ? 'is-active' : '';
      b.setAttribute('aria-label', label);
      b.setAttribute('aria-current', active ? 'page' : 'false');
      b.innerHTML = `${tiloIconSvg(icon, 18)}${active ? `<span>${label}</span>` : ''}`;
      b.onclick = () => { route = id; render(); };
      nav.append(b);
    });
    navWrap.append(nav);
  };

  const renderGuide = () => {
    const wrap = document.createElement('div');
    wrap.className = 'tl-guide';
    const steps = guideManual
      ? [
          ['Hold an empty spot', 'On your home screen, press and hold an empty space.'],
          ['Find Tilo', 'Tap Widgets. Search for Tilo or scroll to its name.'],
          ['Drag and drop', 'Drag a widget to a free spot. Choose a theme and confirm.'],
        ]
      : [
          ['Find a widget', 'Swipe a row or search in Explore. Tap a widget to preview it.'],
          ['Make it yours', 'Choose a theme, tweak live content, and tap Save to favorite it.'],
          ['Place it on your screen', 'Tap Add to home screen to pin it into your My widgets tab.'],
        ];
    const badges = ['#e0fa63', '#dcd6ff', '#ffdac5'];

    wrap.innerHTML = `
      <div class="tl-guide-head">${tiloLogoSvg(30)}<span>Setup guide</span></div>
      <h4 class="tl-guide-title">Add your first widget</h4>
      <div class="tl-seg-pill">
        <button type="button" class="${!guideManual ? 'is-active' : ''}" data-m="0">In Tilo</button>
        <button type="button" class="${guideManual ? 'is-active' : ''}" data-m="1">From home</button>
      </div>
      <div class="tl-guide-art ${guideManual ? 'is-manual' : ''}">
        ${
          guideManual
            ? `<div class="tl-guide-mock"><span></span><span></span><span></span></div><span style="font-size:22px;color:#20211f;">→</span><img src="/projects/tilo/preview_split_clock.png" alt="">`
            : `<img src="/projects/tilo/preview_analog_clock.png" alt=""><img src="/projects/tilo/preview_daybook_clock.png" alt="">`
        }
      </div>
      <div class="tl-scroll" style="padding-bottom:6px;">
        ${steps
          .map(
            ([t, b], i) => `
          <div class="tl-step">
            <div class="tl-step-num" style="background:${badges[i]}">${i + 1}</div>
            <div><strong>${t}</strong><p>${b}</p></div>
          </div>`
          )
          .join('')}
      </div>
      <button type="button" class="tl-dark-btn" data-done>Done</button>
    `;

    wrap.querySelectorAll<HTMLButtonElement>('[data-m]').forEach((b) => {
      b.onclick = () => { guideManual = b.dataset.m === '1'; render(); };
    });
    wrap.querySelector<HTMLButtonElement>('[data-done]')!.onclick = () => {
      prefs.hasSeenGuide = true;
      savePrefs(prefs);
      showGuide = false;
      render();
    };
    screen.append(wrap);
  };

  const makeWidgetCard = (w: TiloWidgetEntry) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `tl-w-card ${w.wide ? 'is-wide' : 'is-sq'}`;
    card.innerHTML = `
      <img src="${w.preview}" alt="${w.name}" loading="lazy">
      <div class="tl-w-name">${w.name}</div>
      <div class="tl-w-meta">
        <span>${w.sizes.join(' · ')}</span>
        ${w.isPro ? '<span class="tl-pro-tag">Pro</span>' : ''}
      </div>
    `;
    card.onclick = () => {
      editing = { widgetId: w.id, presetId: 'paper_classic' };
      render();
    };
    return card;
  };

  const renderExplore = () => {
    const top = document.createElement('div');
    top.className = 'tl-topbar';
    top.innerHTML = `<div><h4 class="tl-topbar-title">Explore</h4><div class="tl-topbar-sub">32 curated · 105 in app</div></div>`;
    const actions = document.createElement('div');
    actions.style.cssText = 'display:flex;gap:7px;';
    const heart = document.createElement('button');
    heart.type = 'button';
    heart.className = explorePage === 'Saved' ? 'tl-round-btn is-active' : 'tl-round-btn';
    heart.setAttribute('aria-label', 'Saved widgets');
    heart.innerHTML = tiloIconSvg(explorePage === 'Saved' ? 'heart_filled' : 'heart', 19);
    heart.onclick = () => { explorePage = explorePage === 'Saved' ? 'Home' : 'Saved'; render(); };
    const menu = document.createElement('button');
    menu.type = 'button';
    menu.className = 'tl-round-btn';
    menu.setAttribute('aria-label', 'Browse categories');
    menu.innerHTML = tiloIconSvg('menu', 19);
    menu.onclick = openCategories;
    actions.append(heart, menu);
    top.append(actions);

    const searchWrap = document.createElement('div');
    searchWrap.className = 'tl-search-wrap';
    const searchBox = document.createElement('div');
    searchBox.className = 'tl-search-box';
    searchBox.innerHTML = tiloIconSvg('search', 17);
    const input = document.createElement('input');
    input.type = 'search';
    input.placeholder = 'Search widgets';
    input.value = searchQuery;
    input.setAttribute('aria-label', 'Search widgets');
    searchBox.append(input);
    searchWrap.append(searchBox);

    const rail = document.createElement('div');
    rail.className = 'tl-chip-rail';
    const filters = ['Home', 'All', ...TILO_CATEGORIES, 'Free', 'Pro'];
    filters.forEach((f) => {
      const p = document.createElement('button');
      p.type = 'button';
      p.className = !searchQuery.trim() && explorePage === f ? 'tl-pill is-active' : 'tl-pill';
      p.textContent = f;
      p.onclick = () => { explorePage = f; searchQuery = ''; render(); };
      rail.append(p);
    });

    const scroll = document.createElement('div');
    scroll.className = 'tl-scroll';

    const paintList = () => {
      scroll.innerHTML = '';
      const q = searchQuery.trim();
      const isHome = explorePage === 'Home' && !q;
      if (isHome) {
        TILO_CATEGORIES.forEach((cat) => {
          const items = TILO_WIDGETS.filter((w) => w.category === cat);
          const sec = document.createElement('div');
          const sh = document.createElement('div');
          sh.className = 'tl-sec-head';
          const h5 = document.createElement('h5');
          h5.textContent = cat;
          const all = document.createElement('button');
          all.type = 'button';
          all.textContent = 'See all ↗';
          all.onclick = () => { explorePage = cat; render(); };
          sh.append(h5, all);
          const hr = document.createElement('div');
          hr.className = 'tl-h-rail';
          items.forEach((it) => hr.append(makeWidgetCard(it)));
          sec.append(sh, hr);
          scroll.append(sec);
        });
        const browseBtn = document.createElement('button');
        browseBtn.type = 'button';
        browseBtn.className = 'tl-dark-btn';
        browseBtn.style.cssText = 'width:calc(100% - 32px);margin:14px 16px 4px;';
        browseBtn.textContent = 'Browse all categories';
        browseBtn.onclick = openCategories;
        scroll.append(browseBtn);
      } else {
        const list = filterWidgets(TILO_WIDGETS, explorePage, q, new Set(prefs.savedIds));
        const sh = document.createElement('div');
        sh.className = 'tl-sec-head';
        const h5 = document.createElement('h5');
        h5.textContent = q ? 'Search results' : explorePage;
        const back = document.createElement('button');
        back.type = 'button';
        back.textContent = 'Back home';
        back.onclick = () => { explorePage = 'Home'; searchQuery = ''; render(); };
        sh.append(h5, back);
        scroll.append(sh);
        if (!list.length) {
          const empty = document.createElement('div');
          empty.className = 'tl-empty';
          empty.innerHTML = `<strong>${explorePage === 'Saved' ? 'No saved widgets yet' : 'No matches'}</strong><p>${explorePage === 'Saved' ? 'Open any widget and tap the heart to bookmark it here.' : 'Try searching for clock, calendar, or note.'}</p>`;
          scroll.append(empty);
        } else {
          const grid = document.createElement('div');
          grid.className = 'tl-grid';
          list.forEach((w) => grid.append(makeWidgetCard(w)));
          scroll.append(grid);
        }
      }
    };

    input.oninput = () => {
      searchQuery = input.value;
      paintList();
    };
    paintList();
    screen.append(top, searchWrap, rail, scroll);
  };

  const renderEditor = () => {
    const ed = editing!;
    const w = findTiloWidget(ed.widgetId)!;
    const preset = presetById(ed.presetId);
    const isSaved = prefs.savedIds.includes(w.id);
    const lockedWidget = w.isPro && !prefs.isProDemo;
    const lockedTheme = preset.isPro && !prefs.isProDemo;

    const head = document.createElement('div');
    head.className = 'tl-editor-head';
    const back = document.createElement('button');
    back.type = 'button';
    back.className = 'tl-round-btn';
    back.setAttribute('aria-label', 'Back');
    back.innerHTML = tiloIconSvg('back', 19);
    back.onclick = () => { editing = null; render(); };
    const h = document.createElement('h4');
    h.textContent = w.name;
    const fav = document.createElement('button');
    fav.type = 'button';
    fav.className = isSaved ? 'tl-round-btn is-active' : 'tl-round-btn';
    fav.setAttribute('aria-label', isSaved ? 'Remove from saved' : 'Save widget');
    fav.innerHTML = tiloIconSvg(isSaved ? 'heart_filled' : 'heart', 19);
    fav.onclick = () => {
      prefs.savedIds = isSaved ? prefs.savedIds.filter((id) => id !== w.id) : [...prefs.savedIds, w.id];
      savePrefs(prefs);
      toast(isSaved ? 'Removed from saved' : 'Saved widget');
      render();
    };
    head.append(back, h, fav);

    const scroll = document.createElement('div');
    scroll.className = 'tl-scroll';

    const stage = document.createElement('div');
    stage.className = 'tl-editor-stage';
    stage.style.background = `linear-gradient(180deg, #faf9f4 0%, color-mix(in srgb, ${preset.secondary} 36%, #faf9f4) 50%, #faf9f4 100%)`;
    const live = renderLiveWidget(w.id, w.preview, preset, widgetState, () => {}, false);
    if (live.stop) stopFns.push(live.stop);
    stage.append(live.el);

    const meta = document.createElement('div');
    meta.className = 'tl-editor-meta';
    meta.innerHTML = `<strong>${preset.name}</strong> · <span>${w.sizes.join(' / ')}</span><p>${w.description}</p>`;

    const presetHead = document.createElement('div');
    presetHead.className = 'tl-sec-head';
    presetHead.innerHTML = `<h5>Themes</h5>${lockedWidget || lockedTheme ? '<span class="tl-pro-tag">Preview only</span>' : ''}`;

    const rail = document.createElement('div');
    rail.className = 'tl-preset-rail';
    TILO_PRESETS.forEach((p) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = p.id === preset.id ? 'tl-preset-item is-active' : 'tl-preset-item';
      btn.innerHTML = `
        <div class="tl-preset-swatch" style="background:${p.light};border-color:${p.dark}">
          <span style="background:${p.accent}"></span>
        </div>
        <div class="tl-preset-label">${p.isPro && !prefs.isProDemo ? tiloIconSvg('lock', 10) : ''}${p.name}</div>
      `;
      btn.onclick = () => { ed.presetId = p.id; render(); };
      rail.append(btn);
    });

    scroll.append(stage, meta, presetHead, rail);

    const footer = document.createElement('div');
    footer.style.cssText = 'padding:8px 16px 12px;flex:0 0 auto;';
    const cta = document.createElement('button');
    cta.type = 'button';
    cta.className = 'tl-dark-btn';
    cta.textContent = lockedWidget
      ? 'Unlock widget (Pro demo)'
      : lockedTheme
        ? 'Unlock theme (Pro demo)'
        : ed.instanceId
          ? 'Save changes'
          : 'Add to home screen';
    cta.onclick = () => {
      if (lockedWidget || lockedTheme) {
        openProPrompt(lockedWidget ? `${w.name} is a Pro widget.` : `${preset.name} is a Pro theme.`);
        return;
      }
      if (ed.instanceId) {
        prefs.pinned = prefs.pinned.map((it) =>
          it.instanceId === ed.instanceId ? { ...it, presetId: preset.id } : it
        );
        toast('Updated widget theme');
      } else {
        prefs.pinned = [
          { instanceId: `${Date.now()}`, widgetId: w.id, presetId: preset.id },
          ...prefs.pinned,
        ];
        toast('Added to My widgets');
      }
      savePrefs(prefs);
      editing = null;
      route = 'my_widgets';
      render();
    };
    footer.append(cta);

    screen.append(head, scroll, footer);
  };

  const renderMyWidgets = () => {
    const top = document.createElement('div');
    top.className = 'tl-topbar';
    top.innerHTML = `<div><h4 class="tl-topbar-title">My widgets</h4><div class="tl-topbar-sub">${prefs.pinned.length} placed</div></div>`;
    const scroll = document.createElement('div');
    scroll.className = 'tl-scroll';

    if (undoSnapshot) {
      const banner = document.createElement('div');
      banner.className = 'tl-undo-banner';
      banner.innerHTML = '<span>Applied look to all widgets.</span>';
      const undo = document.createElement('button');
      undo.type = 'button';
      undo.textContent = 'Undo';
      undo.style.cssText = 'text-decoration:underline;font-weight:700;';
      undo.onclick = () => {
        prefs.pinned = undoSnapshot!;
        undoSnapshot = null;
        savePrefs(prefs);
        render();
      };
      banner.append(undo);
      scroll.append(banner);
    }

    if (!prefs.pinned.length) {
      const empty = document.createElement('div');
      empty.className = 'tl-empty';
      empty.innerHTML = `
        <strong>No widgets yet</strong>
        <p>Add a widget from Explore to test live themes and bulk Apply-to-all here.</p>
      `;
      const go = document.createElement('button');
      go.type = 'button';
      go.className = 'tl-dark-btn';
      go.style.width = '180px';
      go.textContent = 'Go to Explore';
      go.onclick = () => { route = 'explore'; render(); };
      empty.append(go);
      scroll.append(empty);
    } else {
      const applyHead = document.createElement('div');
      applyHead.className = 'tl-sec-head';
      applyHead.innerHTML = '<h5>Apply look to all</h5>';
      const rail = document.createElement('div');
      rail.className = 'tl-chip-rail';
      TILO_PRESETS.slice(0, 5).forEach((p) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'tl-pill';
        b.textContent = p.name;
        b.onclick = () => {
          if (p.isPro && !prefs.isProDemo) {
            openProPrompt(`${p.name} is a Pro theme.`);
            return;
          }
          undoSnapshot = prefs.pinned.map((x) => ({ ...x }));
          prefs.pinned = prefs.pinned.map((x) => ({ ...x, presetId: p.id }));
          savePrefs(prefs);
          render();
        };
        rail.append(b);
      });
      scroll.append(applyHead, rail);

      const listWrap = document.createElement('div');
      listWrap.style.padding = '4px 16px';
      prefs.pinned.forEach((pin) => {
        const w = findTiloWidget(pin.widgetId);
        if (!w) return;
        const p = presetById(pin.presetId);
        const card = document.createElement('div');
        card.className = 'tl-pinned-card';
        const live = renderLiveWidget(w.id, w.preview, p, widgetState, () => {}, true);
        if (live.stop) stopFns.push(live.stop);
        const foot = document.createElement('div');
        foot.className = 'tl-pinned-foot';
        foot.innerHTML = `<div><strong>${w.name}</strong><small>${p.name} · ${w.sizes[0]}</small></div>`;
        const btns = document.createElement('div');
        btns.style.cssText = 'display:flex;gap:6px;';
        const edit = document.createElement('button');
        edit.type = 'button';
        edit.className = 'tl-pill';
        edit.textContent = 'Edit';
        edit.onclick = () => { editing = { widgetId: w.id, presetId: p.id, instanceId: pin.instanceId }; render(); };
        const rm = document.createElement('button');
        rm.type = 'button';
        rm.className = 'tl-pill';
        rm.textContent = 'Remove';
        rm.onclick = () => {
          prefs.pinned = prefs.pinned.filter((x) => x.instanceId !== pin.instanceId);
          savePrefs(prefs);
          render();
        };
        btns.append(edit, rm);
        foot.append(btns);
        card.append(live.el, foot);
        listWrap.append(card);
      });
      scroll.append(listWrap);
    }

    screen.append(top, scroll);
  };

  const renderWallpapers = () => {
    if (selectedWallpaper) {
      const wp = selectedWallpaper;
      const locked = wp.isPro && !prefs.isProDemo;
      const top = document.createElement('div');
      top.className = 'tl-editor-head';
      const back = document.createElement('button');
      back.type = 'button';
      back.className = 'tl-round-btn';
      back.setAttribute('aria-label', 'Back');
      back.innerHTML = tiloIconSvg('back', 19);
      back.onclick = () => { selectedWallpaper = null; render(); };
      top.append(back, Object.assign(document.createElement('h4'), { textContent: wp.name }));

      const body = document.createElement('div');
      body.style.cssText = 'flex:1;min-height:0;display:grid;place-items:center;padding:10px 24px;';
      const img = document.createElement('img');
      img.src = wp.src;
      img.alt = wp.name;
      img.style.cssText = 'max-height:100%;max-width:100%;border-radius:18px;border:3px solid #191917;box-shadow:5px 5px 0 #191917;';
      body.append(img);

      const foot = document.createElement('div');
      foot.style.cssText = 'padding:10px 16px 14px;';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tl-dark-btn';
      btn.textContent = locked ? 'Unlock Pro to download' : 'Download wallpaper';
      btn.onclick = () => {
        if (locked) { openProPrompt(`${wp.name} is a Pro wallpaper.`); return; }
        const a = document.createElement('a');
        a.href = wp.src;
        a.download = `${wp.id}.webp`;
        a.click();
        toast(`Saved ${wp.name}`);
      };
      foot.append(btn);
      screen.append(top, body, foot);
      return;
    }

    const top = document.createElement('div');
    top.className = 'tl-topbar';
    top.innerHTML = `<div><h4 class="tl-topbar-title">Wallpapers</h4><div class="tl-topbar-sub">12 shown · 24 in app</div></div>`;
    const scroll = document.createElement('div');
    scroll.className = 'tl-scroll';
    const grid = document.createElement('div');
    grid.className = 'tl-wp-grid';
    TILO_WALLPAPERS.forEach((wp) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'tl-wp-card';
      card.innerHTML = `
        <img src="${wp.src}" alt="${wp.name}" loading="lazy">
        <div class="tl-wp-meta"><span>${wp.name}</span>${wp.isPro ? '<span class="tl-pro-tag">Pro</span>' : ''}</div>
      `;
      card.onclick = () => { selectedWallpaper = wp; render(); };
      grid.append(card);
    });
    scroll.append(grid);
    screen.append(top, scroll);
  };

  const renderSettings = () => {
    const top = document.createElement('div');
    top.className = 'tl-topbar';
    top.innerHTML = `<div><h4 class="tl-topbar-title">Settings</h4><div class="tl-topbar-sub">App preferences</div></div>`;
    const scroll = document.createElement('div');
    scroll.className = 'tl-scroll';

    const proCard = document.createElement('div');
    proCard.className = 'tl-pro-card';
    proCard.innerHTML = `
      <div class="tl-pro-card-top"><strong>Tilo Pro</strong><span>${prefs.isProDemo ? 'Active' : '✦'}</span></div>
      <p>${prefs.isProDemo ? 'All Pro widgets, themes, and wallpapers are unlocked in this local portfolio demo.' : 'Unlock Pro widgets, six more Day Trip themes, and premium wallpapers (simulated locally).'}</p>
    `;
    const proBtn = document.createElement('button');
    proBtn.type = 'button';
    proBtn.className = 'tl-lime-btn';
    proBtn.textContent = prefs.isProDemo ? 'Lock Pro demo' : 'Unlock Pro demo';
    proBtn.onclick = () => {
      prefs.isProDemo = !prefs.isProDemo;
      savePrefs(prefs);
      toast(prefs.isProDemo ? 'Pro demo unlocked' : 'Pro demo locked');
      render();
    };
    proCard.append(proBtn);
    scroll.append(proCard);

    const addGroup = (title: string, rows: Array<{ label: string; sub?: string; expand?: string; onClick?: () => void }>) => {
      const h = document.createElement('div');
      h.className = 'tl-set-group-title';
      h.textContent = title;
      const box = document.createElement('div');
      box.className = 'tl-set-group';
      rows.forEach((r) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'tl-set-row';
        btn.innerHTML = `<div><strong>${r.label}</strong>${r.sub ? `<small>${r.sub}</small>` : ''}</div><span style="font-size:18px;color:#605f59;">›</span>`;
        btn.onclick = () => {
          if (r.onClick) r.onClick();
          else if (r.expand) { expandedSetting = expandedSetting === r.expand ? '' : r.expand; render(); }
        };
        box.append(btn);
        if (r.expand && expandedSetting === r.expand) {
          const note = document.createElement('div');
          note.className = 'tl-expand-note';
          note.textContent =
            r.expand === 'music'
              ? 'On Android, Tilo binds a NotificationListenerService to display live track metadata and playback controls.'
              : 'On Android, Tilo reads UsageStatsManager (PACKAGE_USAGE_STATS) locally with no network upload.';
          box.append(note);
        }
      });
      scroll.append(h, box);
    };

    addGroup('Your Tilo', [
      { label: 'Setup guide', sub: 'Add your first widget', onClick: () => { showGuide = true; render(); } },
      { label: 'Backup & Restore', sub: 'Android-only local export', onClick: () => toast('Available on Android (local Room + JSON backup)') },
    ]);
    addGroup('Widget access', [
      { label: 'Music player', sub: 'Notification access', expand: 'music' },
      { label: 'Screen time and data', sub: 'Usage access', expand: 'usage' },
    ]);
    addGroup('About', [
      {
        label: 'Privacy policy',
        onClick: () => openModal('Privacy policy', (body) => {
          const p = document.createElement('p');
          p.style.cssText = 'margin:0;font-size:12.5px;line-height:1.5;color:#4a4741;';
          p.textContent = 'Tilo stores widget configurations, notes, tasks, and photos locally using Room and DataStore (allowBackup=false). Weather widgets optionally query forecasts when configured. In this web preview, all state lives in your browser’s localStorage.';
          body.append(p);
        }),
      },
      {
        label: 'Open source licenses',
        sub: '4 bundled SIL OFL fonts',
        onClick: () => openModal('Open source licenses', (body) => {
          TILO_FONT_LICENSES.forEach((l) => {
            const card = document.createElement('div');
            card.style.cssText = 'background:#fff;border-radius:12px;padding:10px 12px;';
            card.innerHTML = `<strong style="display:block;font-size:13px;">${l.name}</strong><small style="color:#605f59;font-size:11px;">${l.license} · ${l.file}</small>`;
            body.append(card);
          });
        }),
      },
    ]);

    screen.append(top, scroll);
  };

  const render = () => {
    cleanupScreen();
    if (showGuide) renderGuide();
    else if (editing) renderEditor();
    else if (route === 'explore') renderExplore();
    else if (route === 'my_widgets') renderMyWidgets();
    else if (route === 'wallpapers') renderWallpapers();
    else if (route === 'settings') renderSettings();
    renderNav();
  };

  render();

  return () => {
    clearTimeout(toastTimer);
    clearInterval(clockTimer);
    closeModal();
    cleanupScreen();
    root.remove();
  };
}
