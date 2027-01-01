import '@fontsource/roboto/latin-700.css';
import '@fontsource/roboto/latin-900.css';
import './phone.css';
import {
  type AppliedFilters,
  type Product,
  PRICE_RANGES,
  SAMPLE_SCAN_TARGETS,
  SORT_OPTIONS,
  type SortOptionId,
  applySortAndFilters,
  generateSearchQueries,
  resolveDirectMerchantUrl,
  searchCatalog,
  buildDemoCatalog,
} from './catalog';
import { ssIcons } from './icons';
import { productArt } from './productArt';

type Route =
  | 'home'
  | 'search'
  | 'wishlist'
  | 'history'
  | 'recent'
  | 'settings'
  | 'details'
  | 'imagesearch';

interface HistoryEntry {
  id: string;
  query: string;
  timestamp: number;
  searchType: 'TEXT' | 'IMAGE';
}

interface PersistedState {
  wishlistIds: string[];
  recentIds: string[];
  history: HistoryEntry[];
}

const STORAGE_KEY = 'snapshop_demo_v1';

const CATEGORIES = [
  { title: 'Electronics', icon: () => ssIcons.devices(15), color: '#E0E7FF' },
  { title: 'Fashion', icon: () => ssIcons.bag(15), color: '#FFEDD5' },
  { title: 'Shoes & Watches', icon: () => ssIcons.watch(15), color: '#D1FAE5' },
  { title: 'Beauty', icon: () => ssIcons.spa(15), color: '#FCE7F3' },
  { title: 'Home', icon: () => ssIcons.home(15), color: '#E0F2FE' },
  { title: 'Fitness', icon: () => ssIcons.fitness(15), color: '#FEF3C7' },
  { title: 'Gaming', icon: () => ssIcons.gamepad(15), color: '#EDE9FE' },
];

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatRelativeTime(ts: number): string {
  const diffMin = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  if (diffMin < 1) return 'Just now';
  if (diffMin === 1) return '1 minute ago';
  if (diffMin < 60) return `${diffMin} minutes ago`;
  const hrs = Math.floor(diffMin / 60);
  if (hrs === 1) return '1 hour ago';
  if (hrs < 24) return `${hrs} hours ago`;
  const days = Math.floor(hrs / 24);
  return days === 1 ? '1 day ago' : `${days} days ago`;
}

function loadState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { wishlistIds: [], recentIds: [], history: [] };
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    return {
      wishlistIds: Array.isArray(parsed.wishlistIds) ? parsed.wishlistIds : [],
      recentIds: Array.isArray(parsed.recentIds) ? parsed.recentIds : [],
      history: Array.isArray(parsed.history) ? parsed.history : [],
    };
  } catch {
    return { wishlistIds: [], recentIds: [], history: [] };
  }
}

function saveState(state: PersistedState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota / privacy mode failures
  }
}

export function mountSnapShopPhone(container: HTMLElement): () => void {
  const catalog = buildDemoCatalog(productArt);
  const byId = new Map(catalog.map((p) => [p.id, p]));
  const persisted = loadState();
  const timers = new Set<number>();
  const objectUrls = new Set<string>();
  let disposed = false;

  const later = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timers.delete(id);
      if (!disposed) fn();
    }, ms);
    timers.add(id);
    return id;
  };

  let route: Route = 'home';
  const backStack: Route[] = [];
  let homeDraft = '';
  let searchQuery = '';
  let rawResults: Product[] = [];
  let isSearching = false;
  let isFromVisualSearch = false;
  let selectedSort: SortOptionId = 'RECOMMENDED';
  let filters: AppliedFilters = { minRating: 0, merchant: null, priceRange: 'ALL' };
  let showFilterSheet = false;
  let activeProduct: Product | null = null;

  // Image search state
  let imageMode: 'CAMERA' | 'GALLERY' = 'CAMERA';
  let selectedSampleIdx = 0;
  let previewUrl: string | null = null;
  let previewLabel = '';
  let previewFileName = '';
  let isAnalyzing = false;

  // Dialog / toast state
  let confirmDialog: {
    title: string;
    body: string;
    confirmText: string;
    onConfirm: () => void;
  } | null = null;
  let dealDialog: { source: string; title: string; rawUrl: string; resolvedUrl: string } | null =
    null;
  let toastText = '';
  let toastTimer = 0;

  container.innerHTML = `
    <div class="ss-phone" role="application" aria-label="SnapShop interactive Android app preview">
      <div class="ss-statusbar" aria-hidden="true">
        <span>10:48</span>
        <span class="ss-status-icons">
          <svg width="13" height="10" viewBox="0 0 14 10" fill="currentColor"><rect x="0" y="6" width="2.4" height="4" rx=".6"/><rect x="3.8" y="4" width="2.4" height="6" rx=".6"/><rect x="7.6" y="2" width="2.4" height="8" rx=".6"/><rect x="11.4" y="0" width="2.4" height="10" rx=".6"/></svg>
          <svg width="13" height="10" viewBox="0 0 16 12" fill="currentColor"><path d="M8 10.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM2.3 5.2l1.4 1.4a6 6 0 0 1 8.6 0l1.4-1.4a8 8 0 0 0-11.4 0zm2.8 2.8 1.4 1.4a2 2 0 0 1 3 0l1.4-1.4a4 4 0 0 0-5.8 0z"/></svg>
          <svg width="11" height="11" viewBox="0 0 12 14" fill="currentColor"><rect x="3.5" y="0" width="5" height="2" rx=".8"/><rect x="1.5" y="2" width="9" height="11" rx="2"/></svg>
        </span>
      </div>
      <div class="ss-screen-host"></div>
      <div class="ss-bottom-nav-wrap">
        <nav class="ss-bottom-nav ss-clay" aria-label="SnapShop navigation"></nav>
      </div>
      <input type="file" accept="image/*" class="ss-file-input" hidden />
    </div>
  `;

  const root = container.querySelector<HTMLElement>('.ss-phone')!;
  const screenHost = root.querySelector<HTMLElement>('.ss-screen-host')!;
  const navWrap = root.querySelector<HTMLElement>('.ss-bottom-nav-wrap')!;
  const navBar = root.querySelector<HTMLElement>('.ss-bottom-nav')!;
  const fileInput = root.querySelector<HTMLInputElement>('.ss-file-input')!;

  const showToast = (msg: string) => {
    toastText = msg;
    if (toastTimer) window.clearTimeout(toastTimer);
    renderToast();
    toastTimer = window.setTimeout(() => {
      toastText = '';
      renderToast();
    }, 2400);
  };

  const renderToast = () => {
    root.querySelector('.ss-toast')?.remove();
    if (!toastText) return;
    const t = document.createElement('div');
    t.className = 'ss-toast';
    t.setAttribute('role', 'status');
    t.textContent = toastText;
    root.append(t);
  };

  const isWishlisted = (id: string) => persisted.wishlistIds.includes(id);

  const toggleWishlist = (product: Product) => {
    const idx = persisted.wishlistIds.indexOf(product.id);
    if (idx === -1) {
      persisted.wishlistIds.unshift(product.id);
      showToast('Added to wishlist');
    } else {
      persisted.wishlistIds.splice(idx, 1);
      showToast('Removed from wishlist');
    }
    saveState(persisted);
    render();
  };

  const recordHistory = (query: string, searchType: 'TEXT' | 'IMAGE') => {
    const clean = query.trim();
    if (!clean) return;
    persisted.history = [
      { id: `${Date.now()}-${Math.random()}`, query: clean, timestamp: Date.now(), searchType },
      ...persisted.history.filter((h) => h.query.toLowerCase() !== clean.toLowerCase()),
    ].slice(0, 20);
    saveState(persisted);
  };

  const recordView = (product: Product) => {
    persisted.recentIds = [
      product.id,
      ...persisted.recentIds.filter((id) => id !== product.id),
    ].slice(0, 12);
    saveState(persisted);
  };

  const navigate = (next: Route, pushBack = true) => {
    if (pushBack && route !== next) backStack.push(route);
    route = next;
    showFilterSheet = false;
    toastText = '';
    if (toastTimer) {
      window.clearTimeout(toastTimer);
      toastTimer = 0;
    }
    render();
  };

  const goBack = () => {
    if (route === 'imagesearch' && isAnalyzing) {
      isAnalyzing = false;
      render();
      return;
    }
    if (route === 'imagesearch' && previewUrl) {
      previewUrl = null;
      render();
      return;
    }
    const prev = backStack.pop() ?? 'home';
    route = prev;
    render();
  };

  const runSearch = (query: string, fromVisual = false) => {
    const q = query.trim();
    if (!q) {
      showToast('Please enter a product to search');
      return;
    }
    searchQuery = q;
    isFromVisualSearch = fromVisual;
    isSearching = true;
    showFilterSheet = false;
    if (!fromVisual) recordHistory(q, 'TEXT');
    if (route !== 'search') navigate('search', true);
    else render();

    later(() => {
      rawResults = searchCatalog(catalog, q);
      isSearching = false;
      if (route === 'search') render();
    }, 420);
  };

  const openDetails = (product: Product) => {
    activeProduct = product;
    recordView(product);
    navigate('details', true);
  };

  const openVisualSearch = (mode: 'CAMERA' | 'GALLERY') => {
    imageMode = mode;
    previewUrl = null;
    previewLabel = '';
    previewFileName = '';
    isAnalyzing = false;
    navigate('imagesearch', true);
    if (mode === 'GALLERY') {
      // Trigger picker only if initiated from direct user click
      try {
        fileInput.value = '';
        fileInput.click();
      } catch {
        // Fallback sample strip remains visible
      }
    }
  };

  const openDealPreview = (product: Product) => {
    const resolved = resolveDirectMerchantUrl(product.buyUrl, product.source, product.title) ?? product.buyUrl;
    dealDialog = {
      source: product.source,
      title: product.title,
      rawUrl: product.buyUrl,
      resolvedUrl: resolved,
    };
    renderOverlays();
  };

  fileInput.onchange = () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    objectUrls.add(url);
    previewUrl = url;
    previewLabel = file.name.replace(/\.[^.]+$/, '').replace(/[-_]/g, ' ');
    previewFileName = file.name.toLowerCase();
    imageMode = 'GALLERY';
    render();
  };

  const renderProductCard = (p: Product) => {
    const saved = isWishlisted(p.id);
    return `
      <div class="ss-pcard ss-clay ss-clay-press" data-open-product="${escapeHtml(p.id)}" role="button" tabindex="0">
        <div class="ss-pcard-img">
          <img src="${p.imageUrl}" alt="${escapeHtml(p.title)}" loading="lazy" />
          <button type="button" class="ss-heart-btn ${saved ? 'saved' : ''}" data-heart="${escapeHtml(p.id)}" aria-label="${saved ? 'Remove from wishlist' : 'Add to wishlist'}">
            ${saved ? ssIcons.heartFill(15) : ssIcons.heartOutline(15)}
          </button>
        </div>
        <div class="ss-pcard-meta">
          <span class="ss-badge">${escapeHtml(p.source)}</span>
          ${
            p.rating
              ? `<span class="ss-rating-pill">${ssIcons.star(10)} ${p.rating.toFixed(1)}</span>`
              : ''
          }
        </div>
        <div class="ss-pcard-title">${escapeHtml(p.title)}</div>
        <div class="ss-pcard-bottom">
          <span class="ss-price">${escapeHtml(p.price)}</span>
          ${p.reviewsCount ? `<span class="ss-reviews">(${p.reviewsCount})</span>` : ''}
        </div>
      </div>
    `;
  };

  const bindProductCards = (scope: HTMLElement) => {
    scope.querySelectorAll<HTMLElement>('[data-heart]').forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const p = byId.get(btn.dataset.heart ?? '');
        if (p) toggleWishlist(p);
      };
    });
    scope.querySelectorAll<HTMLElement>('[data-open-product]').forEach((card) => {
      card.onclick = () => {
        const p = byId.get(card.dataset.openProduct ?? '');
        if (p) openDetails(p);
      };
    });
  };

  const renderHome = () => {
    const wishCount = persisted.wishlistIds.length;
    const recentItems = persisted.recentIds
      .map((id) => byId.get(id))
      .filter((p): p is Product => Boolean(p));

    screenHost.innerHTML = `
      <div class="ss-topbar" role="banner">
        <div class="ss-brand-row">
          <div class="ss-logo-badge ss-clay"><img src="/projects/snapshop/logo.webp" alt="SnapShop" /></div>
          <div>
            <p class="ss-brand-name">SnapShop</p>
            <p class="ss-brand-sub">Smart Price Discovery</p>
          </div>
        </div>
        <div class="ss-topbar-actions">
          <button type="button" class="ss-wish-pill ss-clay ss-clay-press ${wishCount ? 'has-items' : ''}" data-go="wishlist" aria-label="Wishlist">
            ${ssIcons.heartFill(15)}${wishCount ? `<span>${wishCount}</span>` : ''}
          </button>
          <button type="button" class="ss-icon-btn ss-clay ss-clay-press" data-go="settings" aria-label="Settings">
            ${ssIcons.settings(17)}
          </button>
        </div>
      </div>
      <div class="ss-scroll">
        <section class="ss-hero ss-clay">
          <div style="flex:1;min-width:0;">
            <span class="ss-hero-kicker">${ssIcons.sparkles(12)} AI PRICE RADAR</span>
            <h2>Find anything.<br/>Shop smarter.</h2>
            <p>Compare live prices across top stores instantly with text or camera.</p>
          </div>
          <div class="ss-hero-emblem">
            <img src="/projects/snapshop/logo.webp" alt="" />
          </div>
        </section>

        <form class="ss-search-bar ss-clay-inset" data-home-form>
          <span class="ss-search-icon">${ssIcons.search(19)}</span>
          <input type="text" placeholder="Search products, brands, models..." value="${escapeHtml(homeDraft)}" aria-label="Search products" />
          ${
            homeDraft
              ? `<button type="button" class="ss-mini-clear" data-clear-home aria-label="Clear">${ssIcons.clear(16)}</button>`
              : ''
          }
          <button type="button" class="ss-icon-btn soft-indigo ss-clay-press" style="width:34px;height:34px;" data-cam="CAMERA" aria-label="Visual Search">
            ${ssIcons.camera(16)}
          </button>
        </form>

        <section class="ss-visual-card ss-clay">
          <div class="ss-visual-head">
            <div class="ss-visual-icon">${ssIcons.camera(21)}</div>
            <div>
              <h3>Search with an Image</h3>
              <p>Snap a real item to find exact store listings</p>
            </div>
          </div>
          <div class="ss-visual-actions">
            <button type="button" class="ss-btn primary" data-cam="CAMERA">${ssIcons.camera(16)} Photo</button>
            <button type="button" class="ss-btn secondary" data-cam="GALLERY">${ssIcons.gallery(16)} Gallery</button>
          </div>
        </section>

        ${
          persisted.history.length
            ? `
          <section>
            <div class="ss-sec-head">
              <h3 class="ss-sec-title">${ssIcons.history(16)} Recent Searches</h3>
            </div>
            <div class="ss-flow">
              ${persisted.history
                .slice(0, 6)
                .map(
                  (h) =>
                    `<button type="button" class="ss-chip ss-clay-press" data-run="${escapeHtml(h.query)}">${escapeHtml(h.query)}</button>`
                )
                .join('')}
            </div>
          </section>`
            : ''
        }

        ${
          recentItems.length
            ? `
          <section>
            <div class="ss-sec-head">
              <h3 class="ss-sec-title">${ssIcons.trendingUp(16)} Recently Viewed</h3>
              <button type="button" class="ss-link-btn" data-go="recent">See All</button>
            </div>
            <div class="ss-hrow">
              ${recentItems
                .slice(0, 8)
                .map(
                  (p) => `
                <button type="button" class="ss-mini-card ss-clay ss-clay-press" data-open-product="${escapeHtml(p.id)}">
                  <div class="ss-mini-card-img"><img src="${p.imageUrl}" alt="${escapeHtml(p.title)}" /></div>
                  <div class="ss-mini-card-title">${escapeHtml(p.title)}</div>
                  <div class="ss-mini-card-price">${escapeHtml(p.price)}</div>
                </button>`
                )
                .join('')}
            </div>
          </section>`
            : ''
        }

        <section>
          <div class="ss-sec-head">
            <h3 class="ss-sec-title">Explore Categories</h3>
          </div>
          <div class="ss-flow">
            ${CATEGORIES.map(
              (c) => `
              <button type="button" class="ss-cat-btn ss-clay ss-clay-press" data-run="${escapeHtml(c.title)}">
                <span class="ss-cat-dot" style="background:${c.color};">${c.icon()}</span>
                <span>${escapeHtml(c.title)}</span>
              </button>`
            ).join('')}
          </div>
        </section>
      </div>
    `;

    const input = screenHost.querySelector<HTMLInputElement>('[data-home-form] input')!;
    input.oninput = () => {
      homeDraft = input.value;
    };
    screenHost.querySelector<HTMLFormElement>('[data-home-form]')!.onsubmit = (e) => {
      e.preventDefault();
      runSearch(homeDraft || 'Electronics');
    };
    screenHost.querySelector<HTMLElement>('[data-clear-home]')?.addEventListener('click', () => {
      homeDraft = '';
      renderHome();
    });
    screenHost.querySelectorAll<HTMLElement>('[data-go]').forEach((el) => {
      el.onclick = () => navigate(el.dataset.go as Route);
    });
    screenHost.querySelectorAll<HTMLElement>('[data-cam]').forEach((el) => {
      el.onclick = () => openVisualSearch(el.dataset.cam as 'CAMERA' | 'GALLERY');
    });
    screenHost.querySelectorAll<HTMLElement>('[data-run]').forEach((el) => {
      el.onclick = () => runSearch(el.dataset.run ?? '');
    });
    bindProductCards(screenHost);
  };

  const renderSearch = () => {
    const displayed = applySortAndFilters(rawResults, selectedSort, filters);
    const isFilterActive =
      filters.minRating > 0 || filters.merchant !== null || filters.priceRange !== 'ALL';

    let content = '';
    if (isSearching) {
      content = `
        <div class="ss-loading-note"><span class="ss-loading-dot"></span>Finding products...</div>
        <div class="ss-grid">
          ${Array.from({ length: 6 })
            .map(
              () => `
            <div class="ss-skel-card ss-clay">
              <div class="ss-skel-bar ss-skel-img"></div>
              <div class="ss-skel-bar" style="width:52%;height:11px;"></div>
              <div class="ss-skel-bar" style="width:86%;height:13px;"></div>
              <div class="ss-skel-bar" style="width:42%;height:14px;background:#dfe3ff;"></div>
            </div>`
            )
            .join('')}
        </div>
      `;
    } else if (displayed.length) {
      content = `<div class="ss-grid">${displayed.map(renderProductCard).join('')}</div>`;
    } else if (rawResults.length) {
      content = `
        <div class="ss-empty">
          <div class="ss-empty-circle ss-clay">${ssIcons.filterList(34)}</div>
          <h3>No matches for active filters</h3>
          <p>Try adjusting your price range, merchant, or minimum rating filters.</p>
          <button type="button" class="ss-btn primary" data-reset-filters>Reset Filters</button>
        </div>`;
    } else if (isFromVisualSearch) {
      content = `
        <div class="ss-empty">
          <div class="ss-empty-circle ss-clay">${ssIcons.camera(32)}</div>
          <h3>No store listings found</h3>
          <p>Try snapping another sample item or searching directly by text.</p>
          <button type="button" class="ss-btn primary" data-cam="CAMERA">Take New Photo</button>
        </div>`;
    } else {
      content = `
        <div class="ss-empty">
          <div class="ss-empty-circle ss-clay"><img src="/projects/snapshop/logo.webp" alt="" /></div>
          <h3>Find products across top stores</h3>
          <p>Type any product or brand name to compare prices across Amazon, Flipkart, and more.</p>
          <button type="button" class="ss-btn primary" data-try="Wireless Earbuds">Try 'Wireless Earbuds'</button>
        </div>`;
    }

    screenHost.innerHTML = `
      <form class="ss-search-row" data-search-form>
        <div class="ss-search-bar ss-clay">
          <span class="ss-search-icon">${ssIcons.search(17)}</span>
          <input type="text" value="${escapeHtml(searchQuery)}" placeholder="Search products..." aria-label="Search products" />
          ${
            searchQuery
              ? `<button type="button" class="ss-mini-clear" data-clear-search aria-label="Clear">${ssIcons.clear(14)}</button>`
              : ''
          }
          <button type="button" class="ss-icon-btn soft-indigo" style="width:28px;height:28px;" data-cam="CAMERA" aria-label="Camera">${ssIcons.camera(14)}</button>
          <button type="button" class="ss-icon-btn soft-indigo" style="width:28px;height:28px;" data-cam="GALLERY" aria-label="Gallery">${ssIcons.gallery(14)}</button>
        </div>
        <button type="submit" class="ss-btn primary ss-search-go">Search</button>
      </form>
      ${
        rawResults.length && !isSearching
          ? `
        <div class="ss-results-bar">
          <div class="ss-results-count">
            <span>${displayed.length} ${displayed.length === 1 ? 'Product' : 'Products'}</span>
            ${isFromVisualSearch ? '<span class="ss-badge indigo">PHOTO MATCH</span>' : ''}
          </div>
          <button type="button" class="ss-filter-btn ss-clay ss-clay-press ${isFilterActive ? 'active' : ''}" data-open-filter>
            ${ssIcons.tune(14)} Filter & Sort ${isFilterActive ? '<span class="ss-active-dot"></span>' : ''}
          </button>
        </div>`
          : ''
      }
      <div class="ss-scroll">${content}</div>
    `;

    const input = screenHost.querySelector<HTMLInputElement>('[data-search-form] input')!;
    input.oninput = () => {
      searchQuery = input.value;
    };
    screenHost.querySelector<HTMLFormElement>('[data-search-form]')!.onsubmit = (e) => {
      e.preventDefault();
      runSearch(searchQuery);
    };
    screenHost.querySelector<HTMLElement>('[data-clear-search]')?.addEventListener('click', () => {
      searchQuery = '';
      renderSearch();
    });
    screenHost.querySelectorAll<HTMLElement>('[data-cam]').forEach((el) => {
      el.onclick = () => openVisualSearch(el.dataset.cam as 'CAMERA' | 'GALLERY');
    });
    screenHost.querySelector<HTMLElement>('[data-open-filter]')?.addEventListener('click', () => {
      showFilterSheet = true;
      renderOverlays();
    });
    screenHost.querySelector<HTMLElement>('[data-reset-filters]')?.addEventListener('click', () => {
      selectedSort = 'RECOMMENDED';
      filters = { minRating: 0, merchant: null, priceRange: 'ALL' };
      renderSearch();
    });
    screenHost.querySelector<HTMLElement>('[data-try]')?.addEventListener('click', () => {
      runSearch('Wireless Earbuds');
    });
    bindProductCards(screenHost);
  };

  const renderImageSearch = () => {
    const sample = SAMPLE_SCAN_TARGETS[selectedSampleIdx];
    const activePreview = previewUrl ?? productArt[sample.artKey];
    const title = isAnalyzing ? 'Identifying...' : previewUrl ? 'Photo Preview' : 'Visual Search';

    let body = '';
    if (isAnalyzing) {
      body = `
        <div class="ss-analyzing">
          <div class="ss-analyzing-card ss-clay">
            <img src="${activePreview}" alt="" />
          </div>
          <h3 style="margin:0 0 6px;font-size:20px;font-weight:900;">Finding products...</h3>
          <p style="margin:0;font-size:12px;line-height:1.45;color:var(--ss-ink-2);max-width:240px;">
            Matching your photo with live store listings across India
          </p>
          <div class="ss-spinner"></div>
          <button type="button" class="ss-btn secondary" data-cancel-scan>Cancel</button>
        </div>
      `;
    } else if (previewUrl) {
      body = `
        <div class="ss-preview-wrap">
          <div class="ss-preview-card ss-clay">
            <img src="${previewUrl}" alt="Selected product photo" />
          </div>
          <button type="button" class="ss-btn primary" style="width:100%;" data-analyze>
            ${ssIcons.search(17)} Find Matching Products
          </button>
          <button type="button" class="ss-btn secondary" style="width:100%;" data-retake>
            ${imageMode === 'CAMERA' ? 'Retake Photo' : 'Choose Another Photo'}
          </button>
        </div>
      `;
    } else {
      body = `
        <div class="ss-camera-stage">
          <div class="ss-cam-guide">${ssIcons.camera(14)} Center the product in the viewfinder</div>
          <div class="ss-viewfinder">
            <img src="${productArt[sample.artKey]}" alt="${escapeHtml(sample.label)}" />
            <div class="ss-scan-line"></div>
          </div>
          <div class="ss-sample-strip" aria-label="Sample objects to scan">
            ${SAMPLE_SCAN_TARGETS.map(
              (s, i) => `
              <button type="button" class="ss-sample-chip ${i === selectedSampleIdx ? 'active' : ''}" data-sample="${i}">
                ${escapeHtml(s.label)}
              </button>`
            ).join('')}
          </div>
          <div class="ss-cam-controls">
            <button type="button" class="ss-cam-side ss-clay-press" data-pick-gallery aria-label="Upload from Gallery">
              ${ssIcons.gallery(22)}
            </button>
            <button type="button" class="ss-btn primary ss-shutter" data-capture aria-label="Capture Photo">
              ${ssIcons.camera(30)}
            </button>
            <span style="width:48px;"></span>
          </div>
        </div>
      `;
    }

    screenHost.innerHTML = `
      <div class="ss-topbar" role="banner">
        <button type="button" class="ss-icon-btn ss-clay ss-clay-press" data-back aria-label="Back">${ssIcons.back(18)}</button>
        <h2 class="ss-topbar-title">${title}</h2>
        <div class="ss-logo-badge ss-clay" style="width:38px;height:38px;"><img src="/projects/snapshop/logo.webp" alt="" style="width:26px;height:26px;" /></div>
      </div>
      ${body}
    `;

    screenHost.querySelector<HTMLElement>('[data-back]')!.onclick = goBack;
    screenHost.querySelectorAll<HTMLElement>('[data-sample]').forEach((btn) => {
      btn.onclick = () => {
        selectedSampleIdx = Number(btn.dataset.sample);
        renderImageSearch();
      };
    });
    screenHost.querySelector<HTMLElement>('[data-capture]')?.addEventListener('click', () => {
      previewUrl = productArt[sample.artKey];
      previewLabel = sample.label;
      previewFileName = '';
      imageMode = 'CAMERA';
      renderImageSearch();
    });
    screenHost.querySelector<HTMLElement>('[data-pick-gallery]')?.addEventListener('click', () => {
      fileInput.value = '';
      fileInput.click();
    });
    screenHost.querySelector<HTMLElement>('[data-retake]')?.addEventListener('click', () => {
      previewUrl = null;
      if (imageMode === 'GALLERY') {
        fileInput.value = '';
        fileInput.click();
      }
      renderImageSearch();
    });
    screenHost.querySelector<HTMLElement>('[data-cancel-scan]')?.addEventListener('click', () => {
      isAnalyzing = false;
      renderImageSearch();
    });
    screenHost.querySelector<HTMLElement>('[data-analyze]')?.addEventListener('click', () => {
      isAnalyzing = true;
      renderImageSearch();
      later(() => {
        if (!isAnalyzing) return;
        isAnalyzing = false;
        let query: string;
        if (previewFileName) {
          const guess = ['watch', 'shoe', 'sneaker', 'headphone', 'earbud', 'mug', 'lamp', 'hoodie', 'jacket', 'speaker', 'phone', 'keyboard', 'mouse']
            .find((kw) => previewFileName.includes(kw));
          query = guess ?? (previewLabel || 'Electronics');
        } else {
          query = generateSearchQueries(sample.recognized)[0];
        }
        recordHistory(query, 'IMAGE');
        backStack.pop(); // match Android popUpTo(ImageSearch, inclusive = true)
        runSearch(query, true);
      }, 950);
    });
  };

  const renderDetails = () => {
    const p = activeProduct;
    if (!p) {
      navigate('home', false);
      return;
    }
    const saved = isWishlisted(p.id);
    const related = catalog
      .filter((item) => item.id !== p.id && item.category === p.category)
      .concat(catalog.filter((item) => item.id !== p.id && item.category !== p.category))
      .slice(0, 5);

    screenHost.innerHTML = `
      <div class="ss-topbar" role="banner">
        <button type="button" class="ss-icon-btn ss-clay ss-clay-press" data-back aria-label="Back">${ssIcons.back(18)}</button>
        <h2 class="ss-topbar-title">Product Details</h2>
        <div class="ss-topbar-actions">
          <button type="button" class="ss-icon-btn ss-clay-press ${saved ? 'soft-red' : 'ss-clay'}" data-detail-heart aria-label="Save to Wishlist">
            ${saved ? ssIcons.heartFill(18) : ssIcons.heartOutline(18)}
          </button>
          <button type="button" class="ss-icon-btn ss-clay ss-clay-press" data-share aria-label="Share">
            ${ssIcons.share(17)}
          </button>
        </div>
      </div>
      <div class="ss-scroll with-cta">
        <div class="ss-detail-hero ss-clay">
          <img src="${p.imageUrl}" alt="${escapeHtml(p.title)}" />
        </div>

        <section class="ss-detail-card ss-clay">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span class="ss-badge indigo">${ssIcons.store(11)} ${escapeHtml(p.source)}</span>
            <span class="ss-verified">${ssIcons.verified(13)} Verified Listing</span>
          </div>
          <h3 class="ss-detail-title">${escapeHtml(p.title)}</h3>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <div>
              <div class="ss-detail-price">${escapeHtml(p.price)}</div>
              <div style="font-size:10.5px;color:var(--ss-ink-2);">Best store offer detected</div>
            </div>
            ${
              p.rating
                ? `<span class="ss-rating-pill" style="padding:6px 10px;border-radius:11px;font-size:12.5px;">${ssIcons.star(14)} ${p.rating.toFixed(1)} <span style="font-weight:500;color:var(--ss-ink-2);">(${p.reviewsCount ?? 0})</span></span>`
                : ''
            }
          </div>
        </section>

        <section class="ss-detail-card ss-clay">
          <h4 style="margin:0 0 10px;font-size:13.5px;font-weight:800;">Merchant & Listing Info</h4>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
            <div style="display:flex;align-items:center;gap:10px;">
              <div class="ss-hist-icon visual">${ssIcons.store(18)}</div>
              <div>
                <div style="font-size:13px;font-weight:700;">${escapeHtml(p.source)}</div>
                <div style="font-size:10.5px;color:var(--ss-ink-2);">Official Store Partner</div>
              </div>
            </div>
            <div style="font-size:14.5px;font-weight:900;">${escapeHtml(p.price)}</div>
          </div>
        </section>

        <section>
          <h4 style="margin:0 0 10px;font-size:14.5px;font-weight:800;">Compare Similar Offers & Prices</h4>
          <div style="display:flex;flex-direction:column;gap:9px;">
            ${related
              .map(
                (r) => `
              <div class="ss-offer-card ss-clay ss-clay-press" data-open-product="${escapeHtml(r.id)}">
                <div class="ss-offer-thumb"><img src="${r.imageUrl}" alt="" /></div>
                <div style="flex:1;min-width:0;">
                  <span class="ss-badge" style="margin-bottom:3px;">${escapeHtml(r.source)}</span>
                  <div style="font-size:12px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(r.title)}</div>
                  <div style="font-size:12.5px;font-weight:900;color:var(--ss-mint-dark);">${escapeHtml(r.price)}</div>
                </div>
                <button type="button" class="ss-btn secondary" style="padding:7px 10px;border-radius:12px;font-size:11px;" data-offer-deal="${escapeHtml(r.id)}">
                  ${ssIcons.openInNew(12)} Deal
                </button>
              </div>`
              )
              .join('')}
          </div>
        </section>
      </div>
      <div class="ss-detail-cta">
        <button type="button" class="ss-heart-sq ss-clay-press ${saved ? 'saved' : 'ss-clay'}" data-detail-heart aria-label="Save to Wishlist">
          ${saved ? ssIcons.heartFill(22) : ssIcons.heartOutline(22)}
        </button>
        <button type="button" class="ss-btn primary" style="flex:1;height:48px;" data-view-deal>
          ${ssIcons.openInNew(16)} View Deal
        </button>
      </div>
    `;

    screenHost.querySelector<HTMLElement>('[data-back]')!.onclick = goBack;
    screenHost.querySelectorAll<HTMLElement>('[data-detail-heart]').forEach((b) => {
      b.onclick = () => toggleWishlist(p);
    });
    screenHost.querySelector<HTMLElement>('[data-share]')!.onclick = () => {
      const shareText = `Compare prices for ${p.title}: ${resolveDirectMerchantUrl(p.buyUrl, p.source, p.title)}`;
      void navigator.clipboard?.writeText(shareText).catch(() => {});
      showToast('Share link copied');
    };
    screenHost.querySelector<HTMLElement>('[data-view-deal]')!.onclick = () => openDealPreview(p);
    screenHost.querySelectorAll<HTMLElement>('[data-offer-deal]').forEach((b) => {
      b.onclick = (e) => {
        e.stopPropagation();
        const offer = byId.get(b.dataset.offerDeal ?? '');
        if (offer) openDealPreview(offer);
      };
    });
    bindProductCards(screenHost);
  };

  const renderWishlist = () => {
    const items = persisted.wishlistIds
      .map((id) => byId.get(id))
      .filter((p): p is Product => Boolean(p));

    screenHost.innerHTML = `
      <div class="ss-topbar" role="banner">
        <div class="ss-brand-row">
          <div class="ss-icon-btn soft-red" style="border-radius:12px;">${ssIcons.heartFill(18)}</div>
          <div>
            <p class="ss-brand-name">My Wishlist</p>
            <p class="ss-brand-sub" style="color:var(--ss-ink-2);font-weight:500;">Tracked favorite deals</p>
          </div>
        </div>
        ${items.length ? `<span class="ss-badge indigo">${items.length} SAVED</span>` : ''}
      </div>
      <div class="ss-scroll">
        ${
          items.length
            ? `<div class="ss-grid">${items.map(renderProductCard).join('')}</div>`
            : `
          <div class="ss-empty">
            <div class="ss-empty-circle ss-clay"><img src="/projects/snapshop/logo.webp" alt="" /></div>
            <h3>Your wishlist is waiting</h3>
            <p>Save products you love to track their prices across top stores and find them here later.</p>
          </div>`
        }
      </div>
    `;
    bindProductCards(screenHost);
  };

  const renderHistory = () => {
    screenHost.innerHTML = `
      <div class="ss-topbar" role="banner">
        <div class="ss-brand-row">
          <div class="ss-icon-btn soft-indigo" style="border-radius:12px;">${ssIcons.history(18)}</div>
          <div>
            <p class="ss-brand-name">Search History</p>
            <p class="ss-brand-sub" style="color:var(--ss-ink-2);font-weight:500;">Recent lookups and visual scans</p>
          </div>
        </div>
        ${
          persisted.history.length
            ? `<button type="button" class="ss-icon-btn soft-red ss-clay-press" data-clear-all-history aria-label="Clear All History">${ssIcons.trash(18)}</button>`
            : ''
        }
      </div>
      <div class="ss-scroll">
        ${
          persisted.history.length
            ? persisted.history
                .map(
                  (h) => `
              <div class="ss-hist-card ss-clay ss-clay-press" data-run="${escapeHtml(h.query)}">
                <div class="ss-hist-icon ${h.searchType === 'IMAGE' ? 'visual' : ''}">
                  ${h.searchType === 'IMAGE' ? ssIcons.camera(18) : ssIcons.search(18)}
                </div>
                <div style="flex:1;min-width:0;">
                  <div style="font-size:13.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(h.query)}</div>
                  <div style="font-size:11px;color:var(--ss-ink-2);margin-top:2px;">${formatRelativeTime(h.timestamp)} • ${h.searchType === 'IMAGE' ? 'Visual Search' : 'Text Search'}</div>
                </div>
                <button type="button" class="ss-mini-clear" style="background:var(--ss-variant);" data-del-history="${escapeHtml(h.query)}" aria-label="Delete">${ssIcons.clear(13)}</button>
              </div>`
                )
                .join('')
            : `
          <div class="ss-empty">
            <div class="ss-empty-circle ss-clay"><img src="/projects/snapshop/logo.webp" alt="" /></div>
            <h3>No search history yet</h3>
            <p>Searches you perform using text or camera will automatically be saved here for quick access.</p>
          </div>`
        }
      </div>
    `;

    screenHost.querySelectorAll<HTMLElement>('[data-run]').forEach((el) => {
      el.onclick = () => runSearch(el.dataset.run ?? '');
    });
    screenHost.querySelectorAll<HTMLElement>('[data-del-history]').forEach((el) => {
      el.onclick = (e) => {
        e.stopPropagation();
        const q = el.dataset.delHistory ?? '';
        persisted.history = persisted.history.filter((h) => h.query !== q);
        saveState(persisted);
        renderHistory();
      };
    });
    screenHost.querySelector<HTMLElement>('[data-clear-all-history]')?.addEventListener('click', () => {
      confirmDialog = {
        title: 'Clear Search History?',
        body: 'This will permanently remove all your past searches from this device.',
        confirmText: 'Clear All',
        onConfirm: () => {
          persisted.history = [];
          saveState(persisted);
          showToast('Search history cleared');
          render();
        },
      };
      renderOverlays();
    });
  };

  const renderRecent = () => {
    const items = persisted.recentIds
      .map((id) => byId.get(id))
      .filter((p): p is Product => Boolean(p));

    screenHost.innerHTML = `
      <div class="ss-topbar" role="banner">
        <button type="button" class="ss-icon-btn ss-clay ss-clay-press" data-back aria-label="Back">${ssIcons.back(18)}</button>
        <h2 class="ss-topbar-title">Recently Viewed</h2>
        ${items.length ? `<span class="ss-badge indigo">${items.length} ITEMS</span>` : '<span style="width:38px;"></span>'}
      </div>
      <div class="ss-scroll no-nav">
        ${
          items.length
            ? `<div class="ss-grid">${items.map(renderProductCard).join('')}</div>`
            : `
          <div class="ss-empty">
            <div class="ss-empty-circle ss-clay"><img src="/projects/snapshop/logo.webp" alt="" /></div>
            <h3>No recently viewed products</h3>
            <p>Products you inspect or explore will automatically appear here for convenient reference.</p>
          </div>`
        }
      </div>
    `;
    screenHost.querySelector<HTMLElement>('[data-back]')!.onclick = goBack;
    bindProductCards(screenHost);
  };

  const renderSettings = () => {
    screenHost.innerHTML = `
      <div class="ss-topbar" role="banner">
        <button type="button" class="ss-icon-btn ss-clay ss-clay-press" data-back aria-label="Back">${ssIcons.back(18)}</button>
        <h2 class="ss-topbar-title">Settings</h2>
        <span style="width:38px;"></span>
      </div>
      <div class="ss-scroll no-nav">
        <div class="ss-detail-card ss-clay" style="display:flex;align-items:center;gap:14px;">
          <div class="ss-logo-badge ss-clay" style="width:52px;height:52px;border-radius:16px;">
            <img src="/projects/snapshop/logo.webp" alt="SnapShop" style="width:40px;height:40px;" />
          </div>
          <div>
            <div style="font-size:17.5px;font-weight:900;letter-spacing:-0.3px;">SnapShop</div>
            <div style="font-size:11.5px;color:var(--ss-ink-2);margin-top:2px;">Smart Visual & Price Discovery v1.0</div>
          </div>
        </div>

        <div>
          <div style="font-size:12.5px;font-weight:800;color:var(--ss-indigo);margin:0 0 8px 4px;">Application</div>
          <div class="ss-detail-card ss-clay" style="display:flex;flex-direction:column;gap:10px;">
            <div class="ss-settings-item">
              <div class="ss-hist-icon visual"><img src="/projects/snapshop/logo.webp" alt="" style="width:24px;height:24px;object-fit:contain;" /></div>
              <div>
                <div style="font-size:13.5px;font-weight:700;">About SnapShop</div>
                <div style="font-size:11px;color:var(--ss-ink-2);">Find anything. Shop smarter. Compare live prices.</div>
              </div>
            </div>
            <div class="ss-settings-item">
              <div class="ss-hist-icon visual">${ssIcons.info(18)}</div>
              <div>
                <div style="font-size:13.5px;font-weight:700;">Version</div>
                <div style="font-size:11px;color:var(--ss-ink-2);">1.0 (Claymorphism Edition)</div>
              </div>
            </div>
          </div>
        </div>

        <div>
          <div style="font-size:12.5px;font-weight:800;color:var(--ss-indigo);margin:0 0 8px 4px;">Data & Storage</div>
          <div class="ss-detail-card ss-clay" style="display:flex;flex-direction:column;gap:10px;">
            <button type="button" class="ss-settings-item" data-set-clear="history">
              <div class="ss-hist-icon visual">${ssIcons.history(18)}</div>
              <div>
                <div style="font-size:13.5px;font-weight:700;">Clear Search History</div>
                <div style="font-size:11px;color:var(--ss-ink-2);">Remove all past text and camera searches</div>
              </div>
            </button>
            <button type="button" class="ss-settings-item" data-set-clear="recent">
              <div class="ss-hist-icon visual">${ssIcons.schedule(18)}</div>
              <div>
                <div style="font-size:13.5px;font-weight:700;">Clear Recently Viewed</div>
                <div style="font-size:11px;color:var(--ss-ink-2);">Remove all tracked recently browsed products</div>
              </div>
            </button>
          </div>
        </div>
      </div>
    `;

    screenHost.querySelector<HTMLElement>('[data-back]')!.onclick = goBack;
    screenHost.querySelector<HTMLElement>('[data-set-clear="history"]')!.onclick = () => {
      confirmDialog = {
        title: 'Clear All Search History?',
        body: 'This will permanently remove your recorded text and photo searches.',
        confirmText: 'Clear',
        onConfirm: () => {
          persisted.history = [];
          saveState(persisted);
          showToast('Search history cleared');
        },
      };
      renderOverlays();
    };
    screenHost.querySelector<HTMLElement>('[data-set-clear="recent"]')!.onclick = () => {
      confirmDialog = {
        title: 'Clear Recently Viewed?',
        body: 'This will remove all recently viewed products from your history.',
        confirmText: 'Clear',
        onConfirm: () => {
          persisted.recentIds = [];
          saveState(persisted);
          showToast('Recently viewed cleared');
        },
      };
      renderOverlays();
    };
  };

  const renderBottomNav = () => {
    const show = route === 'home' || route === 'search' || route === 'wishlist' || route === 'history';
    navWrap.hidden = !show;
    if (!show) return;

    const tabs: { id: Route; label: string; icon: string }[] = [
      { id: 'home', label: 'Home', icon: ssIcons.home(19) },
      { id: 'search', label: 'Search', icon: ssIcons.search(19) },
      { id: 'wishlist', label: 'Wishlist', icon: ssIcons.heartFill(18) },
      { id: 'history', label: 'History', icon: ssIcons.history(19) },
    ];

    navBar.innerHTML = tabs
      .map(
        (t) => `
        <button type="button" class="ss-nav-item ${route === t.id ? 'active' : ''}" data-tab="${t.id}" aria-current="${route === t.id ? 'page' : 'false'}">
          ${t.icon}${route === t.id ? `<span>${t.label}</span>` : ''}
        </button>`
      )
      .join('');

    navBar.querySelectorAll<HTMLElement>('[data-tab]').forEach((b) => {
      b.onclick = () => {
        const dest = b.dataset.tab as Route;
        if (dest === route) return;
        backStack.length = 0;
        route = dest;
        showFilterSheet = false;
        toastText = '';
        if (toastTimer) {
          window.clearTimeout(toastTimer);
          toastTimer = 0;
        }
        render();
      };
    });
  };

  const renderOverlays = () => {
    root.querySelectorAll('.ss-backdrop').forEach((el) => el.remove());

    if (showFilterSheet) {
      let stagedSort = selectedSort;
      let staged: AppliedFilters = { ...filters };
      const merchants = Array.from(new Set(rawResults.map((p) => p.source))).slice(0, 8);
      const ratings = [
        { val: 0, label: 'All Ratings' },
        { val: 2, label: '2★ & above' },
        { val: 3, label: '3★ & above' },
        { val: 4, label: '4★ & above' },
      ];

      const backdrop = document.createElement('div');
      backdrop.className = 'ss-backdrop';
      const drawSheet = () => {
        backdrop.innerHTML = `
          <div class="ss-sheet" role="dialog" aria-label="Sort and filter">
            <div class="ss-drag-handle"></div>
            <div class="ss-sheet-body">
              <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;margin-bottom:12px;">
                <div>
                  <h3 style="margin:0;font-size:17px;font-weight:900;">Sort & Filter</h3>
                  <p style="margin:2px 0 0;font-size:11px;color:var(--ss-ink-2);">Customize your product search results</p>
                </div>
                <button type="button" class="ss-link-btn" style="padding:4px;" data-sheet-reset>Reset All</button>
              </div>

              <div style="font-size:12px;font-weight:800;margin:0 0 7px;">Sort Products By</div>
              <div class="ss-flow" style="margin-bottom:13px;">
                ${SORT_OPTIONS.map(
                  (o) => `<button type="button" class="ss-chip ${stagedSort === o.id ? 'selected' : ''}" data-sort="${o.id}">${escapeHtml(o.displayName)}</button>`
                ).join('')}
              </div>

              <div style="font-size:12px;font-weight:800;margin:0 0 7px;">Price Range</div>
              <div class="ss-flow" style="margin-bottom:13px;">
                ${PRICE_RANGES.map(
                  (r) => `<button type="button" class="ss-chip ${staged.priceRange === r.id ? 'selected' : ''}" data-price="${r.id}">${escapeHtml(r.displayName)}</button>`
                ).join('')}
              </div>

              <div style="font-size:12px;font-weight:800;margin:0 0 7px;">Minimum Rating</div>
              <div class="ss-flow" style="margin-bottom:13px;">
                ${ratings
                  .map(
                    (r) => `<button type="button" class="ss-chip ${staged.minRating === r.val ? 'selected' : ''}" data-rating="${r.val}">${escapeHtml(r.label)}</button>`
                  )
                  .join('')}
              </div>

              ${
                merchants.length
                  ? `
                <div style="font-size:12px;font-weight:800;margin:0 0 7px;">Stores & Merchants</div>
                <div class="ss-flow">
                  <button type="button" class="ss-chip ${staged.merchant === null ? 'selected' : ''}" data-store="">All Stores</button>
                  ${merchants
                    .map(
                      (m) => `<button type="button" class="ss-chip ${staged.merchant === m ? 'selected' : ''}" data-store="${escapeHtml(m)}">${escapeHtml(m)}</button>`
                    )
                    .join('')}
                </div>`
                  : ''
              }
            </div>

            <div class="ss-sheet-footer">
              <button type="button" class="ss-btn secondary" data-sheet-cancel>Cancel</button>
              <button type="button" class="ss-btn primary" data-sheet-apply>${ssIcons.check(16)} Apply Filters</button>
            </div>
          </div>
        `;
        backdrop.querySelector('[data-sheet-reset]')!.addEventListener('click', () => {
          stagedSort = 'RECOMMENDED';
          staged = { minRating: 0, merchant: null, priceRange: 'ALL' };
          drawSheet();
        });
        backdrop.querySelectorAll<HTMLElement>('[data-sort]').forEach((b) => {
          b.onclick = () => {
            stagedSort = b.dataset.sort as SortOptionId;
            drawSheet();
          };
        });
        backdrop.querySelectorAll<HTMLElement>('[data-price]').forEach((b) => {
          b.onclick = () => {
            staged.priceRange = b.dataset.price as AppliedFilters['priceRange'];
            drawSheet();
          };
        });
        backdrop.querySelectorAll<HTMLElement>('[data-rating]').forEach((b) => {
          b.onclick = () => {
            staged.minRating = Number(b.dataset.rating);
            drawSheet();
          };
        });
        backdrop.querySelectorAll<HTMLElement>('[data-store]').forEach((b) => {
          b.onclick = () => {
            const val = b.dataset.store || null;
            staged.merchant = val && staged.merchant === val ? null : val;
            drawSheet();
          };
        });
        backdrop.querySelector('[data-sheet-cancel]')!.addEventListener('click', () => {
          showFilterSheet = false;
          renderOverlays();
        });
        backdrop.querySelector('[data-sheet-apply]')!.addEventListener('click', () => {
          selectedSort = stagedSort;
          filters = { ...staged };
          showFilterSheet = false;
          render();
        });
      };
      backdrop.onclick = (e) => {
        if (e.target === backdrop) {
          showFilterSheet = false;
          renderOverlays();
        }
      };
      drawSheet();
      root.append(backdrop);
    }

    if (confirmDialog) {
      const dlg = confirmDialog;
      const backdrop = document.createElement('div');
      backdrop.className = 'ss-backdrop center';
      backdrop.innerHTML = `
        <div class="ss-dialog" role="alertdialog" aria-label="${escapeHtml(dlg.title)}">
          <h3>${escapeHtml(dlg.title)}</h3>
          <p>${escapeHtml(dlg.body)}</p>
          <div style="display:flex;justify-content:flex-end;gap:10px;">
            <button type="button" class="ss-btn secondary" style="padding:9px 14px;border-radius:12px;" data-dlg-cancel>Cancel</button>
            <button type="button" class="ss-btn destructive" style="padding:9px 14px;border-radius:12px;" data-dlg-ok>${escapeHtml(dlg.confirmText)}</button>
          </div>
        </div>
      `;
      backdrop.querySelector('[data-dlg-cancel]')!.addEventListener('click', () => {
        confirmDialog = null;
        renderOverlays();
      });
      backdrop.querySelector('[data-dlg-ok]')!.addEventListener('click', () => {
        confirmDialog = null;
        dlg.onConfirm();
        renderOverlays();
      });
      backdrop.onclick = (e) => {
        if (e.target === backdrop) {
          confirmDialog = null;
          renderOverlays();
        }
      };
      root.append(backdrop);
    }

    if (dealDialog) {
      const info = dealDialog;
      const backdrop = document.createElement('div');
      backdrop.className = 'ss-backdrop center';
      const wasUnwrapped = info.rawUrl !== info.resolvedUrl;
      backdrop.innerHTML = `
        <div class="ss-dialog" role="dialog" aria-label="Direct merchant URL resolved">
          <div style="display:flex;align-items:center;gap:6px;margin-bottom:6px;">
            <span class="ss-badge indigo">${wasUnwrapped ? 'REDIRECT UNWRAPPED' : 'DIRECT STORE LINK'}</span>
          </div>
          <h3>${escapeHtml(info.source)}</h3>
          <p style="margin-bottom:10px;">MerchantUrlResolver resolved this listing directly to the store search/product URL (demo preview—no order is placed).</p>
          <div class="ss-url-box">${escapeHtml(info.resolvedUrl)}</div>
          <div style="display:flex;justify-content:flex-end;gap:8px;">
            <button type="button" class="ss-btn secondary" style="padding:9px 13px;border-radius:12px;" data-deal-close>Close</button>
            <a href="${escapeHtml(info.resolvedUrl)}" target="_blank" rel="noopener noreferrer" class="ss-btn primary" style="padding:9px 13px;border-radius:12px;text-decoration:none;color:#fff;">
              Open ${ssIcons.openInNew(13)}
            </a>
          </div>
        </div>
      `;
      backdrop.querySelector('[data-deal-close]')!.addEventListener('click', () => {
        dealDialog = null;
        renderOverlays();
      });
      backdrop.onclick = (e) => {
        if (e.target === backdrop) {
          dealDialog = null;
          renderOverlays();
        }
      };
      root.append(backdrop);
    }
  };

  const render = () => {
    if (disposed) return;
    switch (route) {
      case 'home':
        renderHome();
        break;
      case 'search':
        renderSearch();
        break;
      case 'imagesearch':
        renderImageSearch();
        break;
      case 'details':
        renderDetails();
        break;
      case 'wishlist':
        renderWishlist();
        break;
      case 'history':
        renderHistory();
        break;
      case 'recent':
        renderRecent();
        break;
      case 'settings':
        renderSettings();
        break;
    }
    renderBottomNav();
    renderOverlays();
    renderToast();
  };

  render();

  return () => {
    disposed = true;
    for (const id of timers) window.clearTimeout(id);
    timers.clear();
    if (toastTimer) window.clearTimeout(toastTimer);
    for (const url of objectUrls) URL.revokeObjectURL(url);
    objectUrls.clear();
  };
}
