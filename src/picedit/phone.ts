// Interactive web recreation of PicEdit inside the 412x915 portfolio phone shell.
// Lazy-loaded when the user opens the PicEdit project card.

import './phone.css';
import { brandMarkSvg, iconSvg } from './icons';
import { clampQuality, formatBytes, sanitizeFolderName } from './math';
import { PRO_TOOLS, TOOL_CATALOG, findTool, posterPaper, renderPosterArtSvg, type ToolId } from './posters';
import { renderToolScreen, type ToolResult } from './phoneTools';
import {
  BUNDLED_SAMPLES,
  OPEN_SOURCE_LIBRARIES,
  PRO_PREVIEW_IMAGES,
  effectiveTheme,
  loadPrefs,
  savePrefs,
  type PhotoItem,
  type PicEditPrefs,
  type ThemeMode,
} from './state';

type Route =
  | { name: 'home' }
  | { name: 'tool'; toolId: ToolId }
  | { name: 'result'; result: ToolResult }
  | { name: 'settings' }
  | { name: 'privacy' }
  | { name: 'licenses' };

type HomeFilter = 'ALL' | 'FREE' | 'PRO';

export function mountPicEditPhone(host: HTMLElement): () => void {
  const root = document.createElement('div');
  root.className = 'picedit-phone';
  const prefs: PicEditPrefs = loadPrefs();
  const applyTheme = () => { root.dataset.theme = effectiveTheme(prefs.themeMode); };
  applyTheme();

  const mediaQuery = matchMedia('(prefers-color-scheme: light)');
  const onSchemeChange = () => { if (prefs.themeMode === 'system') applyTheme(); };
  mediaQuery.addEventListener('change', onSchemeChange);

  const fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.accept = 'image/*';
  fileInput.hidden = true;

  const statusBar = document.createElement('div');
  statusBar.className = 'pe-statusbar';
  const clockEl = document.createElement('span');
  const syncClock = () => {
    const d = new Date();
    clockEl.textContent = `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
  };
  syncClock();
  const clockTimer = window.setInterval(syncClock, 30000);
  const sysIcons = document.createElement('span');
  sysIcons.textContent = 'Offline · 100%';
  statusBar.append(clockEl, sysIcons);

  const screenWrap = document.createElement('div');
  screenWrap.className = 'pe-screen';

  const navBar = document.createElement('div');
  navBar.className = 'pe-navbar';
  navBar.innerHTML = '<span></span>';

  root.append(statusBar, screenWrap, navBar, fileInput);
  host.append(root);

  let homeFilter: HomeFilter = 'ALL';
  let activePhoto: PhotoItem = {
    id: 'sample-coast',
    name: 'coastal-sunset.webp',
    src: '/projects/picedit/pro_preview_adjust_before.webp',
    bytes: 25928,
    mime: 'image/webp',
    width: 600,
    height: 450,
    isBundled: true,
  };
  let photoQueue: PhotoItem[] = [activePhoto];
  let screenCleanups: Array<() => void> = [];
  let createdUrls: string[] = [];
  let routeStack: Route[] = [{ name: 'home' }];
  let sheetEl: HTMLElement | null = null;
  let toastTimer = 0;

  const loadImg = (src: string): Promise<HTMLImageElement> =>
    new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = reject;
      im.src = src;
    });

  // Prime natural dimensions for the initial bundled photo
  void loadImg(activePhoto.src).then((im) => {
    activePhoto.width = im.naturalWidth;
    activePhoto.height = im.naturalHeight;
  }).catch(() => {});

  const toast = (msg: string) => {
    root.querySelector('.pe-toast')?.remove();
    const t = document.createElement('div');
    t.className = 'pe-toast';
    t.textContent = msg;
    root.append(t);
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => t.remove(), 2200);
  };

  const clearScreen = () => {
    screenCleanups.forEach((fn) => fn());
    screenCleanups = [];
    screenWrap.innerHTML = '';
  };

  const currentRoute = () => routeStack[routeStack.length - 1];
  const pushRoute = (r: Route) => { routeStack.push(r); render(); };
  const popRoute = () => { if (routeStack.length > 1) { routeStack.pop(); render(); } };

  const readFileToPhoto = async (file: File): Promise<PhotoItem> => {
    const url = URL.createObjectURL(file);
    createdUrls.push(url);
    const im = await loadImg(url);
    const buf = await file.arrayBuffer().catch(() => undefined);
    return {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: file.name,
      src: url,
      bytes: file.size,
      mime: file.type || 'image/jpeg',
      width: im.naturalWidth,
      height: im.naturalHeight,
      rawBuffer: buf,
    };
  };

  const pickPhotos = (multiple: boolean, cb: (added: PhotoItem[]) => void) => {
    fileInput.multiple = multiple;
    fileInput.value = '';
    fileInput.onchange = async () => {
      const files = Array.from(fileInput.files ?? []);
      if (!files.length) return;
      const items = await Promise.all(files.map(readFileToPhoto));
      activePhoto = items[0];
      if (!multiple) photoQueue = [...items];
      else photoQueue.push(...items);
      cb(items);
    };
    fileInput.click();
  };

  const openSamplePicker = () => {
    closeSheet();
    const backdrop = document.createElement('div');
    backdrop.className = 'pe-sheet-backdrop';
    const sheet = document.createElement('div');
    sheet.className = 'pe-sheet';
    sheet.style.setProperty('--sheet-paper', '#97D9FF');
    sheet.innerHTML = `
      <div class="pe-sheet-handle"></div>
      <h4 class="pe-sheet-title">Choose a photo</h4>
      <p class="pe-sheet-sub">Upload from your device or pick a bundled sample.</p>
      <div class="pe-overview-grid"></div>
      <button type="button" class="pe-sheet-cta">Upload from device</button>
    `;
    const grid = sheet.querySelector('.pe-overview-grid')!;
    BUNDLED_SAMPLES.forEach((s) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'pe-overview-item';
      const im = document.createElement('img');
      im.src = s.src;
      im.alt = '';
      im.style.cssText = 'width:32px;height:32px;border-radius:7px;object-fit:cover;flex:0 0 auto;';
      b.append(im, s.name.replace('.webp', ''));
      b.onclick = async () => {
        const loaded = await loadImg(s.src);
        activePhoto = {
          id: s.id, name: s.name, src: s.src, bytes: 25928, mime: 'image/webp',
          width: loaded.naturalWidth, height: loaded.naturalHeight, isBundled: true,
        };
        photoQueue = [activePhoto];
        closeSheet();
        render();
        toast(`Loaded ${s.name}`);
      };
      grid.append(b);
    });
    (sheet.querySelector('.pe-sheet-cta') as HTMLButtonElement).onclick = () => {
      pickPhotos(false, () => {
        closeSheet();
        render();
        toast(`Loaded ${activePhoto.name}`);
      });
    };
    backdrop.onclick = (e) => { if (e.target === backdrop) closeSheet(); };
    backdrop.append(sheet);
    root.append(backdrop);
    sheetEl = backdrop;
  };

  const closeSheet = () => {
    sheetEl?.remove();
    sheetEl = null;
  };

  const openProSheet = (initialToolId?: ToolId) => {
    closeSheet();
    let idx = initialToolId ? PRO_TOOLS.findIndex((t) => t.id === initialToolId) : -1;

    const backdrop = document.createElement('div');
    backdrop.className = 'pe-sheet-backdrop';
    const sheet = document.createElement('div');
    sheet.className = 'pe-sheet';
    backdrop.append(sheet);
    backdrop.onclick = (e) => { if (e.target === backdrop) closeSheet(); };

    const drawSheet = () => {
      const tool = idx >= 0 ? PRO_TOOLS[idx] : null;
      sheet.style.setProperty('--sheet-paper', tool ? posterPaper(tool.id) : '#D4F770');
      sheet.innerHTML = '';

      const handle = document.createElement('div');
      handle.className = 'pe-sheet-handle';

      const head = document.createElement('div');
      head.className = 'pe-sheet-head';
      const badge = document.createElement('span');
      badge.className = 'pe-sheet-badge';
      badge.textContent = prefs.demoProUnlocked ? 'PRO UNLOCKED (DEMO)' : 'PRO · ONE-TIME';
      const closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.className = 'pe-sheet-pill';
      closeBtn.textContent = 'Close';
      closeBtn.onclick = closeSheet;
      head.append(badge, closeBtn);

      const title = document.createElement('h4');
      title.className = 'pe-sheet-title';
      title.textContent = tool ? tool.name : 'PicEdit Pro';
      const sub = document.createElement('p');
      sub.className = 'pe-sheet-sub';
      sub.textContent = tool
        ? PRO_PREVIEW_IMAGES[tool.id].caption
        : `All ${PRO_TOOLS.length} tools and Saved presets in one offline purchase.`;

      sheet.append(handle, head, title, sub);

      if (tool) {
        const preview = PRO_PREVIEW_IMAGES[tool.id];
        const cmp = document.createElement('div');
        cmp.className = 'pe-compare';
        cmp.style.setProperty('--split', '50%');
        cmp.innerHTML = `
          <img src="${preview.before}" alt="Before">
          <div class="pe-compare-after"><img src="${preview.after}" alt="After"></div>
          <div class="pe-compare-line"><div class="pe-compare-knob">↔</div></div>
          <span class="pe-compare-tag is-left">Before</span>
          <span class="pe-compare-tag is-right">After</span>
        `;
        const moveSplit = (x: number) => {
          const r = cmp.getBoundingClientRect();
          const pct = Math.max(4, Math.min(96, ((x - r.left) / r.width) * 100));
          cmp.style.setProperty('--split', `${pct}%`);
        };
        let drag = false;
        cmp.onpointerdown = (e) => { drag = true; cmp.setPointerCapture(e.pointerId); moveSplit(e.clientX); };
        cmp.onpointermove = (e) => { if (drag) moveSplit(e.clientX); };
        cmp.onpointerup = () => { drag = false; };

        const pager = document.createElement('div');
        pager.className = 'pe-sheet-pager';
        const prev = document.createElement('button');
        prev.className = 'pe-sheet-pill';
        prev.textContent = '‹ Prev';
        prev.onclick = () => { idx = (idx - 1 + PRO_TOOLS.length) % PRO_TOOLS.length; drawSheet(); };
        const count = document.createElement('span');
        count.textContent = `${idx + 1} / ${PRO_TOOLS.length}`;
        const all = document.createElement('button');
        all.className = 'pe-sheet-pill';
        all.textContent = `All ${PRO_TOOLS.length} tools`;
        all.onclick = () => { idx = -1; drawSheet(); };
        const next = document.createElement('button');
        next.className = 'pe-sheet-pill';
        next.textContent = 'Next ›';
        next.onclick = () => { idx = (idx + 1) % PRO_TOOLS.length; drawSheet(); };
        pager.append(prev, all, count, next);
        sheet.append(cmp, pager);
      } else {
        const grid = document.createElement('div');
        grid.className = 'pe-overview-grid';
        PRO_TOOLS.forEach((t, i) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'pe-overview-item';
          btn.innerHTML = `${iconSvg(t.icon, 16)}<span>${t.name}</span>`;
          btn.onclick = () => { idx = i; drawSheet(); };
          grid.append(btn);
        });
        sheet.append(grid);
      }

      const cta = document.createElement('button');
      cta.type = 'button';
      cta.className = 'pe-sheet-cta';
      cta.textContent = prefs.demoProUnlocked && tool
        ? `Open ${tool.name}`
        : 'Try Pro preview (demo unlock)';
      cta.onclick = () => {
        if (!prefs.demoProUnlocked) {
          prefs.demoProUnlocked = true;
          savePrefs(prefs);
          toast('Pro demo unlocked locally');
        }
        closeSheet();
        if (tool) pushRoute({ name: 'tool', toolId: tool.id });
        else render();
      };
      const note = document.createElement('p');
      note.className = 'pe-sheet-note';
      note.textContent = 'Portfolio simulation — no Play Billing charge is made. Toggle anytime in Settings.';
      sheet.append(cta, note);
    };

    drawSheet();
    root.append(backdrop);
    sheetEl = backdrop;
  };

  const makeTopBar = (title: string, badge?: string) => {
    const bar = document.createElement('div');
    bar.className = 'pe-topbar';
    const back = document.createElement('button');
    back.type = 'button';
    back.className = 'pe-icon-btn';
    back.setAttribute('aria-label', 'Back');
    back.innerHTML = iconSvg('arrow_back', 22);
    back.onclick = popRoute;
    const h = document.createElement('h4');
    h.textContent = title;
    bar.append(back, h);
    if (badge) {
      const b = document.createElement('span');
      b.className = 'pe-topbar-badge';
      b.textContent = badge;
      bar.append(b);
    }
    return bar;
  };

  const renderHome = () => {
    const header = document.createElement('div');
    header.className = 'pe-home-header';
    header.innerHTML = `<div class="pe-brand">${brandMarkSvg(26)}<span class="pe-brand-name">PicEdit</span></div>`;
    if (!prefs.demoProUnlocked) {
      const unlock = document.createElement('button');
      unlock.type = 'button';
      unlock.className = 'pe-unlock-btn';
      unlock.innerHTML = `${iconSvg('crown', 14)}<span>Unlock Pro</span>`;
      unlock.onclick = () => openProSheet();
      header.append(unlock);
    }
    const settingsBtn = document.createElement('button');
    settingsBtn.type = 'button';
    settingsBtn.className = 'pe-icon-btn';
    settingsBtn.setAttribute('aria-label', 'Settings');
    settingsBtn.innerHTML = iconSvg('settings', 21);
    settingsBtn.onclick = () => pushRoute({ name: 'settings' });
    header.append(settingsBtn);

    const filters = document.createElement('div');
    filters.className = 'pe-filters';
    filters.setAttribute('role', 'tablist');
    const filterDefs: Array<[HomeFilter, string, number]> = [
      ['ALL', 'All tools', TOOL_CATALOG.length],
      ['FREE', 'Free', TOOL_CATALOG.filter((t) => !t.isPro).length],
      ['PRO', 'Pro', PRO_TOOLS.length],
    ];
    filterDefs.forEach(([id, lbl, count]) => {
      const tab = document.createElement('button');
      tab.type = 'button';
      tab.className = 'pe-filter-tab';
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-selected', String(homeFilter === id));
      tab.textContent = `${lbl} ${count}`;
      tab.onclick = () => { homeFilter = id; render(); };
      filters.append(tab);
    });

    const scroll = document.createElement('div');
    scroll.className = 'pe-scroll';
    const grid = document.createElement('div');
    grid.className = 'pe-poster-grid';

    const list = TOOL_CATALOG.filter((t) =>
      homeFilter === 'ALL' ? true : homeFilter === 'FREE' ? !t.isPro : t.isPro
    );
    list.forEach((tool) => {
      const locked = tool.isPro && !prefs.demoProUnlocked;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'pe-poster-card';
      card.dataset.tool = tool.id;
      card.style.setProperty('--paper', tool.paper);
      card.style.setProperty('--span', String(tool.span));
      card.innerHTML = `
        <div class="pe-poster-top">
          ${iconSvg(tool.icon, 19)}
          ${locked ? `<span class="pe-pro-chip">${iconSvg('lock', 10)}<span>Pro</span></span>` : ''}
        </div>
        ${renderPosterArtSvg(tool.id)}
        <span class="pe-poster-title">${tool.homeTitle}</span>
      `;
      card.onclick = () => {
        if (locked) openProSheet(tool.id);
        else pushRoute({ name: 'tool', toolId: tool.id });
      };
      grid.append(card);
    });
    scroll.append(grid);

    const chooseBtn = document.createElement('button');
    chooseBtn.type = 'button';
    chooseBtn.className = 'pe-cta-btn';
    chooseBtn.innerHTML = `<span class="pe-cta-icon">${iconSvg('add_photo', 20)}</span><span>Choose a photo</span>`;
    chooseBtn.onclick = openSamplePicker;

    screenWrap.append(header, filters, scroll, chooseBtn);
  };

  const renderTool = (toolId: ToolId) => {
    const def = findTool(toolId)!;
    const scroll = document.createElement('div');
    scroll.className = 'pe-scroll';
    const footer = document.createElement('div');
    screenWrap.append(makeTopBar(def.name, def.isPro ? 'Pro demo' : undefined), scroll, footer);
    void renderToolScreen(toolId, {
      body: scroll,
      footer,
      photo: activePhoto,
      queue: photoQueue,
      prefs,
      loadImg,
      pickPhotos,
      showResult: (result) => {
        createdUrls.push(result.afterSrc);
        pushRoute({ name: 'result', result });
      },
      toast,
      registerCleanup: (fn) => screenCleanups.push(fn),
      openSamplePicker,
    });
  };

  const renderResult = (res: ToolResult) => {
    const scroll = document.createElement('div');
    scroll.className = 'pe-scroll';

    const cmp = document.createElement('div');
    cmp.className = 'pe-compare';
    cmp.style.setProperty('--split', '50%');
    cmp.innerHTML = `
      <img src="${res.beforeSrc}" alt="Original">
      <div class="pe-compare-after"><img src="${res.afterSrc}" alt="Processed"></div>
      <div class="pe-compare-line"><div class="pe-compare-knob">↔</div></div>
      <span class="pe-compare-tag is-left">Before</span>
      <span class="pe-compare-tag is-right">After</span>
    `;
    const moveSplit = (x: number) => {
      const r = cmp.getBoundingClientRect();
      const pct = Math.max(4, Math.min(96, ((x - r.left) / r.width) * 100));
      cmp.style.setProperty('--split', `${pct}%`);
    };
    let drag = false;
    cmp.onpointerdown = (e) => { drag = true; cmp.setPointerCapture(e.pointerId); moveSplit(e.clientX); };
    cmp.onpointermove = (e) => { if (drag) moveSplit(e.clientX); };
    cmp.onpointerup = () => { drag = false; };

    const card = document.createElement('div');
    card.className = 'pe-card';
    card.style.marginTop = '12px';
    const pct = Math.round((1 - res.afterBytes / Math.max(1, res.beforeBytes)) * 100);
    card.innerHTML = `
      <div class="pe-exif-kv"><span>Size</span><span>${formatBytes(res.beforeBytes)} → ${formatBytes(res.afterBytes)} (${pct >= 0 ? `${pct}% smaller` : `+${Math.abs(pct)}%`})</span></div>
      <div class="pe-exif-kv"><span>Output</span><span>${res.afterDims}</span></div>
      <div class="pe-exif-kv"><span>Folder</span><span>Pictures/${prefs.outputFolder}</span></div>
      ${res.note ? `<p class="pe-note">${res.note}</p>` : ''}
    `;

    const homeBtn = document.createElement('button');
    homeBtn.type = 'button';
    homeBtn.className = 'pe-cta-btn';
    homeBtn.textContent = 'Done · Back to tools';
    homeBtn.onclick = () => { routeStack = [{ name: 'home' }]; render(); };

    const dlBtn = document.createElement('button');
    dlBtn.type = 'button';
    dlBtn.className = 'pe-cta-btn is-primary';
    dlBtn.textContent = `Download ${res.downloadName}`;
    dlBtn.onclick = () => {
      const a = document.createElement('a');
      a.href = res.afterSrc;
      a.download = res.downloadName;
      a.click();
      toast('Saved to Downloads');
    };

    scroll.append(cmp, card);
    screenWrap.append(makeTopBar(res.title), scroll, dlBtn, homeBtn);
  };

  const renderSettings = () => {
    const scroll = document.createElement('div');
    scroll.className = 'pe-scroll';

    // Appearance (System / Light / Dark / AMOLED)
    const appCard = document.createElement('div');
    appCard.className = 'pe-card';
    appCard.innerHTML = '<div class="pe-card-title">Appearance</div>';
    const tGrid = document.createElement('div');
    tGrid.className = 'pe-theme-grid';
    const modes: Array<[ThemeMode, string]> = [
      ['system', 'System'], ['light', 'Light'], ['dark', 'Dark'], ['amoled', 'AMOLED'],
    ];
    modes.forEach(([m, lbl]) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = prefs.themeMode === m ? 'pe-theme-card is-active' : 'pe-theme-card';
      btn.innerHTML = `<span class="pe-theme-mini is-${m}"></span><span>${lbl}</span>`;
      btn.onclick = () => {
        prefs.themeMode = m;
        savePrefs(prefs);
        applyTheme();
        render();
      };
      tGrid.append(btn);
    });
    appCard.append(tGrid);

    // Export defaults
    const qCard = document.createElement('div');
    qCard.className = 'pe-card';
    qCard.innerHTML = '<div class="pe-card-title">Export defaults</div>';
    const qRow = document.createElement('div');
    qRow.className = 'pe-field-row';
    const qVal = document.createElement('span');
    qVal.textContent = `${prefs.defaultQuality}%`;
    qRow.append(document.createTextNode('Default quality'), qVal);
    const qInput = document.createElement('input');
    qInput.type = 'range';
    qInput.min = '10';
    qInput.max = '100';
    qInput.value = String(prefs.defaultQuality);
    qInput.oninput = () => {
      prefs.defaultQuality = clampQuality(Number(qInput.value));
      qVal.textContent = `${prefs.defaultQuality}%`;
      savePrefs(prefs);
    };
    const qNote = document.createElement('p');
    qNote.className = 'pe-note';
    qNote.textContent = "For JPG and WebP. PNG isn't affected.";
    qCard.append(qRow, qInput, qNote);

    // Output folder
    const fCard = document.createElement('div');
    fCard.className = 'pe-card';
    fCard.innerHTML = '<div class="pe-card-title">Output</div>';
    const fInput = document.createElement('input');
    fInput.type = 'text';
    fInput.value = prefs.outputFolder;
    const fPath = document.createElement('p');
    fPath.className = 'pe-note';
    fPath.textContent = `Pictures/${prefs.outputFolder} · Download/${prefs.outputFolder}`;
    const fBtns = document.createElement('div');
    fBtns.className = 'pe-chip-row';
    fBtns.style.marginTop = '8px';
    const fApply = document.createElement('button');
    fApply.className = 'pe-chip is-active';
    fApply.textContent = 'Apply';
    fApply.onclick = () => {
      prefs.outputFolder = sanitizeFolderName(fInput.value);
      fInput.value = prefs.outputFolder;
      fPath.textContent = `Pictures/${prefs.outputFolder} · Download/${prefs.outputFolder}`;
      savePrefs(prefs);
      toast('Folder updated');
    };
    const fReset = document.createElement('button');
    fReset.className = 'pe-chip';
    fReset.textContent = 'Reset name';
    fReset.onclick = () => {
      prefs.outputFolder = 'PicEdit';
      fInput.value = 'PicEdit';
      fPath.textContent = 'Pictures/PicEdit · Download/PicEdit';
      savePrefs(prefs);
    };
    fBtns.append(fApply, fReset);
    fCard.append(fInput, fPath, fBtns);

    // Pro card (simulated demo toggle)
    const proCard = document.createElement('div');
    proCard.className = 'pe-card';
    proCard.innerHTML = `
      <div class="pe-card-title">PicEdit Pro (Portfolio Demo)</div>
      <div class="pe-stat-row">
        <span>Status: <strong>${prefs.demoProUnlocked ? 'Pro (demo unlocked)' : 'Free'}</strong></span>
      </div>
    `;
    const proToggle = document.createElement('button');
    proToggle.type = 'button';
    proToggle.className = 'pe-chip is-active';
    proToggle.style.marginTop = '8px';
    proToggle.textContent = prefs.demoProUnlocked ? 'Lock Pro tools (test paywall)' : 'Unlock Pro demo';
    proToggle.onclick = () => {
      prefs.demoProUnlocked = !prefs.demoProUnlocked;
      savePrefs(prefs);
      toast(prefs.demoProUnlocked ? 'Pro demo unlocked' : 'Pro tools locked');
      render();
    };
    proCard.append(proToggle);

    // About links
    const aboutCard = document.createElement('div');
    aboutCard.className = 'pe-card';
    aboutCard.innerHTML = '<div class="pe-card-title">About</div>';
    const mkRow = (title: string, sub: string, onClick?: () => void) => {
      const r = document.createElement('button');
      r.type = 'button';
      r.className = 'pe-list-row';
      r.innerHTML = `<div><div>${title}</div><small>${sub}</small></div>${onClick ? iconSvg('chevron_right', 18) : ''}`;
      if (onClick) r.onclick = onClick;
      return r;
    };
    aboutCard.append(
      mkRow('Privacy policy', '100% offline · No internet permission', () => pushRoute({ name: 'privacy' })),
      mkRow('Open source licenses', `${OPEN_SOURCE_LIBRARIES.length} libraries`, () => pushRoute({ name: 'licenses' })),
      mkRow('Contact', 'picedit.contact.us@gmail.com', () => {
        void navigator.clipboard?.writeText('picedit.contact.us@gmail.com').catch(() => {});
        toast('Copied');
      }),
      mkRow('Version', 'Version 1.0.2 (3)')
    );

    scroll.append(appCard, qCard, fCard, proCard, aboutCard);
    screenWrap.append(makeTopBar('Settings'), scroll);
  };

  const renderPrivacy = () => {
    const scroll = document.createElement('div');
    scroll.className = 'pe-scroll';
    const card = document.createElement('div');
    card.className = 'pe-card';
    card.innerHTML = `
      <div class="pe-card-title">Offline by design</div>
      <p class="pe-note" style="margin-bottom:8px;">The Android manifest removes <code>INTERNET</code>, <code>ACCESS_NETWORK_STATE</code>, and ONNX Runtime telemetry initializers at build time. Every photo edit, crop, compression, PDF export, and background cutout happens strictly on your device.</p>
      <p class="pe-note">There are no ads, accounts, cloud uploads, or analytics SDKs. In this portfolio preview, all Canvas operations stay inside your browser tab.</p>
    `;
    scroll.append(card);
    screenWrap.append(makeTopBar('Privacy policy'), scroll);
  };

  const renderLicenses = () => {
    const scroll = document.createElement('div');
    scroll.className = 'pe-scroll';
    const card = document.createElement('div');
    card.className = 'pe-card';
    OPEN_SOURCE_LIBRARIES.forEach((lib) => {
      const r = document.createElement('div');
      r.className = 'pe-license-row';
      r.innerHTML = `<strong>${lib.name} (${lib.version})</strong><span>${lib.license}</span>`;
      card.append(r);
    });
    scroll.append(card);
    screenWrap.append(makeTopBar('Open source licenses'), scroll);
  };

  const render = () => {
    clearScreen();
    const r = currentRoute();
    if (r.name === 'home') renderHome();
    else if (r.name === 'tool') renderTool(r.toolId);
    else if (r.name === 'result') renderResult(r.result);
    else if (r.name === 'settings') renderSettings();
    else if (r.name === 'privacy') renderPrivacy();
    else if (r.name === 'licenses') renderLicenses();
  };

  render();

  return () => {
    clearTimeout(toastTimer);
    clearInterval(clockTimer);
    mediaQuery.removeEventListener('change', onSchemeChange);
    closeSheet();
    clearScreen();
    createdUrls.forEach((u) => URL.revokeObjectURL(u));
    root.remove();
  };
}
