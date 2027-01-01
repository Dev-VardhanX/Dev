import '@fontsource/roboto/latin-700.css';
import '@fontsource/roboto/latin-900.css';
import './phone.css';
import {
  type CampusItem,
  DEMO_USER,
  ITEM_CATEGORIES,
  LISTING_TYPES,
  buildWhatsAppUrl,
  createSeedItems,
  filterItems,
  formatPriceText,
  isListingValid,
  validateSignup,
} from './logic';
import { ukIcons } from './icons';
import { campusArt } from './itemArt';

type Route =
  | 'home'
  | 'explore'
  | 'favourites'
  | 'account'
  | 'details'
  | 'add'
  | 'mylistings'
  | 'login'
  | 'signup';

interface PersistedData {
  items: CampusItem[];
  favoriteIds: string[];
  loggedIn: boolean;
  user: { uid: string; displayName: string; email: string };
}

const STORAGE_KEY = 'unikart_demo_v1';

function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function loadData(): PersistedData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        items: createSeedItems(campusArt),
        favoriteIds: ['uk-clrs', 'uk-notes'],
        loggedIn: true,
        user: { ...DEMO_USER },
      };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedData>;
    return {
      items: Array.isArray(parsed.items) && parsed.items.length ? parsed.items : createSeedItems(campusArt),
      favoriteIds: Array.isArray(parsed.favoriteIds) ? parsed.favoriteIds : [],
      loggedIn: typeof parsed.loggedIn === 'boolean' ? parsed.loggedIn : true,
      user: parsed.user?.uid ? parsed.user : { ...DEMO_USER },
    };
  } catch {
    return {
      items: createSeedItems(campusArt),
      favoriteIds: ['uk-clrs', 'uk-notes'],
      loggedIn: true,
      user: { ...DEMO_USER },
    };
  }
}

function saveData(data: PersistedData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage errors
  }
}

export function mountUniKartPhone(container: HTMLElement): () => void {
  const data = loadData();
  const objectUrls = new Set<string>();
  let toastTimer = 0;
  let toastText = '';
  let disposed = false;

  let route: Route = data.loggedIn ? 'home' : 'login';
  const backStack: Route[] = [];
  let activeItemId = '';
  let editingItemId: string | null = null;
  let myListingsTab: 'All' | 'Available' | 'Sold' = 'All';

  // Explore filter state
  let searchQuery = '';
  let selectedCategory = '';
  let selectedType = '';
  let minPrice = 0;
  let maxPrice = 10000;
  let showExploreFilters = true;

  // WhatsApp modal preview
  let waPreview: { item: CampusItem; url: string } | null = null;

  // Auth draft
  let loginEmail = 'aarav.campus@example.edu';
  let loginPass = 'demo1234';
  let loginShowPass = false;
  let loginError = '';

  let suName = '';
  let suEmail = '';
  let suPass = '';
  let suConfirm = '';
  let suShow = false;
  let suError = '';

  // Add/Edit draft
  let draft = {
    title: '',
    price: '',
    category: '',
    description: '',
    location: '',
    phone: '',
    rentPrice: '',
    rentDuration: '',
    exchangeFor: '',
    types: [] as string[],
    imageUrls: [] as string[],
  };

  container.innerHTML = `
    <div class="uk-phone" role="application" aria-label="UniKart interactive Android app preview">
      <div class="uk-statusbar" aria-hidden="true">
        <span>10:42</span>
        <span class="uk-status-icons">
          <svg width="13" height="10" viewBox="0 0 14 10" fill="currentColor"><rect x="0" y="6" width="2.4" height="4" rx=".6"/><rect x="3.8" y="4" width="2.4" height="6" rx=".6"/><rect x="7.6" y="2" width="2.4" height="8" rx=".6"/><rect x="11.4" y="0" width="2.4" height="10" rx=".6"/></svg>
          <svg width="11" height="11" viewBox="0 0 12 14" fill="currentColor"><rect x="3.5" y="0" width="5" height="2" rx=".8"/><rect x="1.5" y="2" width="9" height="11" rx="2"/></svg>
        </span>
      </div>
      <div class="uk-host"></div>
      <button type="button" class="uk-fab" aria-label="Add Item">${ukIcons.add(24)}</button>
      <nav class="uk-bottom-nav" aria-label="UniKart navigation"></nav>
      <input type="file" accept="image/*" multiple class="uk-file-input" hidden />
    </div>
  `;

  const root = container.querySelector<HTMLElement>('.uk-phone')!;
  const statusbar = root.querySelector<HTMLElement>('.uk-statusbar')!;
  const host = root.querySelector<HTMLElement>('.uk-host')!;
  const fab = root.querySelector<HTMLButtonElement>('.uk-fab')!;
  const bottomNav = root.querySelector<HTMLElement>('.uk-bottom-nav')!;
  const fileInput = root.querySelector<HTMLInputElement>('.uk-file-input')!;

  const showToast = (msg: string) => {
    toastText = msg;
    if (toastTimer) window.clearTimeout(toastTimer);
    renderToast();
    toastTimer = window.setTimeout(() => {
      toastText = '';
      renderToast();
    }, 2200);
  };

  const renderToast = () => {
    root.querySelector('.uk-toast')?.remove();
    if (!toastText) return;
    const t = document.createElement('div');
    t.className = 'uk-toast';
    t.setAttribute('role', 'status');
    t.textContent = toastText;
    root.append(t);
  };

  const clearToast = () => {
    toastText = '';
    if (toastTimer) {
      window.clearTimeout(toastTimer);
      toastTimer = 0;
    }
  };

  const navigate = (next: Route, push = true) => {
    if (push && route !== next) backStack.push(route);
    route = next;
    clearToast();
    render();
  };

  const goBack = () => {
    route = backStack.pop() ?? 'home';
    clearToast();
    render();
  };

  const toggleFav = (itemId: string) => {
    const idx = data.favoriteIds.indexOf(itemId);
    if (idx === -1) {
      data.favoriteIds.push(itemId);
      showToast('Saved to Favourites');
    } else {
      data.favoriteIds.splice(idx, 1);
      showToast('Removed from Favourites');
    }
    saveData(data);
    render();
  };

  const openAdd = (editItem?: CampusItem) => {
    editingItemId = editItem?.id ?? null;
    if (editItem) {
      draft = {
        title: editItem.title,
        price: editItem.price,
        category: editItem.category,
        description: editItem.description,
        location: editItem.location,
        phone: editItem.userPhone,
        rentPrice: editItem.rentPrice,
        rentDuration: editItem.rentDuration,
        exchangeFor: editItem.exchangeFor,
        types: [...editItem.types],
        imageUrls: [...editItem.imageUrls],
      };
    } else {
      draft = {
        title: '',
        price: '',
        category: '',
        description: '',
        location: '',
        phone: '',
        rentPrice: '',
        rentDuration: '',
        exchangeFor: '',
        types: ['Sell'],
        imageUrls: [],
      };
    }
    navigate('add', true);
  };

  fab.onclick = () => openAdd();

  fileInput.onchange = () => {
    const files = Array.from(fileInput.files ?? []).slice(0, 5);
    if (!files.length) return;
    draft.imageUrls = files.map((f) => {
      const url = URL.createObjectURL(f);
      objectUrls.add(url);
      return url;
    });
    if (route === 'add') renderAdd();
  };

  const itemCardHtml = (item: CampusItem, showFav = true) => {
    const isFav = data.favoriteIds.includes(item.id);
    const thumb = item.imageUrls[0] || campusArt.deskSetup;
    return `
      <div class="uk-card" data-open-item="${esc(item.id)}" role="button" tabindex="0">
        <div class="uk-card-media">
          <img src="${thumb}" alt="${esc(item.title)}" loading="lazy" />
          ${item.sold ? '<span class="uk-sold-pill">SOLD</span>' : ''}
          ${
            showFav
              ? `<button type="button" class="uk-fav-btn ${isFav ? 'saved' : ''}" data-fav="${esc(item.id)}" aria-label="${isFav ? 'Remove favourite' : 'Add favourite'}">
                  ${isFav ? ukIcons.heartFill(15) : ukIcons.heartOutline(15)}
                </button>`
              : ''
          }
        </div>
        <div class="uk-card-body">
          <div class="uk-card-title">${esc(item.title)}</div>
          <div class="uk-card-price">${esc(formatPriceText(item))}</div>
          <div class="uk-type-row">
            ${item.types.map((t) => `<span class="uk-type-tag">${esc(t)}</span>`).join('')}
          </div>
          <div class="uk-card-loc">${esc(item.location)}</div>
        </div>
      </div>
    `;
  };

  const bindCards = (scope: HTMLElement) => {
    scope.querySelectorAll<HTMLElement>('[data-fav]').forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        toggleFav(btn.dataset.fav ?? '');
      };
    });
    scope.querySelectorAll<HTMLElement>('[data-open-item]').forEach((card) => {
      card.onclick = () => {
        activeItemId = card.dataset.openItem ?? '';
        navigate('details', true);
      };
    });
  };

  const renderHome = () => {
    host.innerHTML = `
      <div class="uk-scroll">
        <div class="uk-head-row">
          <img src="/projects/unikart/mark.webp" alt="UniKart Logo" />
          <h2>UniKart</h2>
        </div>
        <p class="uk-sec-label">Recently Added</p>
        ${
          data.items.length
            ? `<div class="uk-grid">${data.items.map((i) => itemCardHtml(i)).join('')}</div>`
            : `<div class="uk-empty"><strong>No items yet</strong><span style="font-size:12.5px;color:var(--uk-ink-2);">Start exploring or add your first listing</span></div>`
        }
      </div>
    `;
    bindCards(host);
  };

  const renderExplore = () => {
    const filtered = filterItems(data.items, {
      searchQuery,
      selectedCategory,
      selectedType,
      minPrice,
      maxPrice,
    });

    host.innerHTML = `
      <div class="uk-explore-top">
        <h2 style="margin:0 0 10px;font-size:24px;font-weight:700;">Explore</h2>
        <div class="uk-search-pill">
          ${ukIcons.search(19)}
          <input type="text" placeholder="Search items..." value="${esc(searchQuery)}" data-exp-search aria-label="Search items" />
        </div>
      </div>
      <div class="uk-scroll" data-exp-scroll style="padding-top:4px;">
        <div class="uk-filter-collapse ${showExploreFilters ? '' : 'hidden'}">
          <div class="uk-filter-box">
            <div style="font-size:12px;font-weight:700;">Type</div>
            <div class="uk-chip-scroll">
              ${LISTING_TYPES.map(
                (t) => `<button type="button" class="uk-chip ${selectedType === t ? 'selected' : ''}" data-type="${t}">${t}</button>`
              ).join('')}
            </div>

            <div style="font-size:12px;font-weight:700;">Category</div>
            <div class="uk-chip-scroll">
              <button type="button" class="uk-chip ${!selectedCategory ? 'selected' : ''}" data-cat="">All</button>
              ${ITEM_CATEGORIES.map(
                (c) => `<button type="button" class="uk-chip ${selectedCategory === c ? 'selected' : ''}" data-cat="${c}">${c}</button>`
              ).join('')}
            </div>

            <div style="display:flex;align-items:center;justify-content:space-between;">
              <span style="font-size:12px;font-weight:700;">Price Range</span>
              <span style="font-size:12px;color:var(--uk-ink-2);" data-price-label>₹${minPrice} - ₹${maxPrice}</span>
            </div>
            <div class="uk-range-pair">
              <input type="range" min="0" max="10000" step="100" value="${minPrice}" data-min-range aria-label="Minimum price" />
              <input type="range" min="0" max="10000" step="100" value="${maxPrice}" data-max-range aria-label="Maximum price" />
            </div>

            <div style="display:flex;justify-content:flex-end;">
              <button type="button" style="font-size:12.5px;font-weight:700;color:var(--uk-primary);padding:2px 6px;" data-exp-clear>Clear</button>
            </div>
          </div>
        </div>
        ${
          filtered.length
            ? `<div class="uk-grid">${filtered.map((i) => itemCardHtml(i)).join('')}</div>`
            : `<div class="uk-empty"><span>No items found 😕</span></div>`
        }
      </div>
    `;

    const sInput = host.querySelector<HTMLInputElement>('[data-exp-search]')!;
    sInput.oninput = () => {
      searchQuery = sInput.value;
      const pos = sInput.selectionStart;
      renderExplore();
      const next = host.querySelector<HTMLInputElement>('[data-exp-search]');
      if (next) {
        next.focus();
        if (pos !== null) next.setSelectionRange(pos, pos);
      }
    };
    const scroller = host.querySelector<HTMLElement>('[data-exp-scroll]')!;
    scroller.onscroll = () => {
      const nextShow = scroller.scrollTop < 10;
      if (nextShow !== showExploreFilters) {
        showExploreFilters = nextShow;
        host.querySelector('.uk-filter-collapse')?.classList.toggle('hidden', !showExploreFilters);
      }
    };
    host.querySelectorAll<HTMLElement>('[data-type]').forEach((b) => {
      b.onclick = () => {
        const val = b.dataset.type ?? '';
        selectedType = selectedType === val ? '' : val;
        renderExplore();
      };
    });
    host.querySelectorAll<HTMLElement>('[data-cat]').forEach((b) => {
      b.onclick = () => {
        selectedCategory = b.dataset.cat ?? '';
        renderExplore();
      };
    });
    const minR = host.querySelector<HTMLInputElement>('[data-min-range]')!;
    const maxR = host.querySelector<HTMLInputElement>('[data-max-range]')!;
    minR.onchange = () => {
      minPrice = Math.min(Number(minR.value), maxPrice);
      renderExplore();
    };
    maxR.onchange = () => {
      maxPrice = Math.max(Number(maxR.value), minPrice);
      renderExplore();
    };
    host.querySelector<HTMLElement>('[data-exp-clear]')!.onclick = () => {
      searchQuery = '';
      selectedCategory = '';
      selectedType = '';
      minPrice = 0;
      maxPrice = 10000;
      showExploreFilters = true;
      renderExplore();
    };
    bindCards(host);
  };

  const renderFavourites = () => {
    const favItems = data.items.filter((i) => data.favoriteIds.includes(i.id));
    host.innerHTML = `
      <div class="uk-scroll">
        <div class="uk-head-row">
          <img src="/projects/unikart/mark.webp" alt="UniKart Logo" />
          <h2>Favourites</h2>
        </div>
        ${
          favItems.length
            ? `<p class="uk-sec-label">Your saved items</p><div class="uk-grid">${favItems.map((i) => itemCardHtml(i)).join('')}</div>`
            : `<div class="uk-empty"><strong>No favourites yet</strong><span style="font-size:12.5px;color:var(--uk-ink-2);">Items you save will appear here</span></div>`
        }
      </div>
    `;
    bindCards(host);
  };

  const renderDetails = () => {
    const item = data.items.find((i) => i.id === activeItemId);
    if (!item) {
      goBack();
      return;
    }
    const isOwner = data.loggedIn && item.userId === data.user.uid;
    const isFav = data.favoriteIds.includes(item.id);
    const waUrl = buildWhatsAppUrl(item);

    host.innerHTML = `
      <div class="uk-scroll">
        <div class="uk-topbar-inline">
          <button type="button" class="uk-icon-plain" data-back aria-label="Back">${ukIcons.back(20)}</button>
          <span style="flex:1;font-weight:700;font-size:15px;">Item Details</span>
          <button type="button" class="uk-icon-plain" data-det-fav style="color:${isFav ? '#dc2626' : '#49454f'};" aria-label="Toggle favourite">
            ${isFav ? ukIcons.heartFill(20) : ukIcons.heartOutline(20)}
          </button>
        </div>

        <div class="uk-detail-photos">
          ${(item.imageUrls.length ? item.imageUrls : [campusArt.deskSetup])
            .map((url) => `<img src="${url}" alt="${esc(item.title)}" />`)
            .join('')}
        </div>

        <div style="padding:12px 4px 0;">
          ${item.sold ? '<span class="uk-sold-pill" style="position:static;display:inline-block;margin-bottom:8px;">SOLD</span>' : ''}
          <h3 style="margin:0 0 8px;font-size:20px;font-weight:700;">${esc(item.title)}</h3>
          ${item.types.includes('Sell') && item.price ? `<div style="font-size:18px;font-weight:700;color:var(--uk-primary);margin-bottom:4px;">Price: ₹${esc(item.price)}</div>` : ''}
          ${item.types.includes('Rent') && item.rentPrice ? `<div style="font-size:15px;font-weight:700;color:var(--uk-primary);margin-bottom:4px;">Rent: ₹${esc(item.rentPrice)} / ${esc(item.rentDuration)}</div>` : ''}
          ${item.types.includes('Exchange') && !item.types.includes('Sell') && !item.types.includes('Rent') ? `<div style="font-size:15px;font-weight:700;color:var(--uk-primary);margin-bottom:4px;">Available for Exchange</div>` : ''}
          <div style="font-size:13px;color:var(--uk-ink-2);margin-bottom:10px;">📍 ${esc(item.location)}</div>

          <div style="display:flex;flex-wrap:wrap;gap:7px;">
            <span class="uk-chip">${esc(item.category)}</span>
            ${item.types.map((t) => `<span class="uk-chip selected">${esc(t)}</span>`).join('')}
          </div>

          ${
            item.types.includes('Exchange') && item.exchangeFor
              ? `<div style="margin-top:14px;"><div class="uk-sec-label" style="margin-bottom:4px;">Exchange For</div><div style="font-size:13px;">${esc(item.exchangeFor)}</div></div>`
              : ''
          }

          <div class="uk-divider"></div>

          ${
            isOwner
              ? `
            <div class="uk-sec-label">Manage Listing</div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;">
              <button type="button" class="uk-btn-outlined" data-edit>Edit</button>
              <button type="button" class="uk-btn-outlined error" data-delete>Delete</button>
            </div>
            <button type="button" class="uk-btn-primary" data-toggle-sold>${item.sold ? 'Mark as Available' : 'Mark as Sold'}</button>
            <div class="uk-divider"></div>`
              : ''
          }

          <div class="uk-sec-label" style="margin-bottom:5px;">Description</div>
          <p style="margin:0;font-size:13px;line-height:1.45;color:var(--uk-ink-2);">${esc(item.description || 'No description provided.')}</p>

          <div class="uk-divider"></div>

          <div class="uk-sec-label" style="margin-bottom:8px;">Seller Information</div>
          <div class="uk-seller-card">
            <strong style="font-size:13.5px;">${esc(item.userName || 'Unknown Seller')}</strong>
            <span style="font-size:12px;color:var(--uk-ink-2);">${esc(item.userEmail)}</span>
            ${item.userPhone ? `<span style="font-size:12px;color:var(--uk-ink-2);">${esc(item.userPhone)}</span>` : ''}
          </div>

          <div style="margin-top:16px;">
            <button type="button" class="uk-btn-primary" data-wa ${item.sold || !waUrl ? 'disabled' : ''}>
              ${item.sold ? 'Item Sold' : !waUrl ? 'Phone Not Available' : 'Chat on WhatsApp'}
            </button>
          </div>
        </div>
      </div>
    `;

    host.querySelector('[data-back]')!.addEventListener('click', goBack);
    host.querySelector('[data-det-fav]')!.addEventListener('click', () => toggleFav(item.id));
    host.querySelector('[data-edit]')?.addEventListener('click', () => openAdd(item));
    host.querySelector('[data-delete]')?.addEventListener('click', () => {
      data.items = data.items.filter((i) => i.id !== item.id);
      data.favoriteIds = data.favoriteIds.filter((id) => id !== item.id);
      saveData(data);
      showToast('Listing deleted');
      goBack();
    });
    host.querySelector('[data-toggle-sold]')?.addEventListener('click', () => {
      item.sold = !item.sold;
      saveData(data);
      showToast(item.sold ? 'Marked as Sold' : 'Marked as Available');
      renderDetails();
    });
    host.querySelector('[data-wa]')?.addEventListener('click', () => {
      if (waUrl) {
        waPreview = { item, url: waUrl };
        renderModal();
      }
    });
  };

  const renderAdd = () => {
    const valid = isListingValid(draft);
    const isEdit = Boolean(editingItemId);

    host.innerHTML = `
      <div class="uk-scroll">
        <div class="uk-topbar-inline">
          <button type="button" class="uk-icon-plain" data-back aria-label="Back">${ukIcons.back(20)}</button>
          <h2 style="margin:0;font-size:21px;font-weight:700;">${isEdit ? 'Edit Item' : 'Add Item'}</h2>
        </div>
        <p style="margin:0 0 14px;font-size:12.5px;color:var(--uk-ink-2);">List something for sell, rent or exchange</p>

        <div class="uk-form-card">
          <strong style="font-size:14px;">Basic Details</strong>
          <div class="uk-field"><label>Title</label><input data-f="title" value="${esc(draft.title)}" placeholder="Item title" /></div>
          <div class="uk-field"><label>Category</label>
            <select data-f="category">
              <option value="">Select category</option>
              ${ITEM_CATEGORIES.map((c) => `<option value="${c}" ${draft.category === c ? 'selected' : ''}>${c}</option>`).join('')}
            </select>
          </div>
          <div class="uk-field"><label>Location</label><input data-f="location" value="${esc(draft.location)}" placeholder="e.g. Hostel B, Library" /></div>
          <div class="uk-field ${draft.phone && draft.phone.length < 10 ? 'error' : ''}"><label>Phone Number (WhatsApp)</label><input data-f="phone" maxlength="10" value="${esc(draft.phone)}" placeholder="10-digit number" /></div>
          <span style="font-size:10.5px;color:${draft.phone && draft.phone.length < 10 ? 'var(--uk-error)' : 'var(--uk-ink-2)'};">
            ${draft.phone && draft.phone.length < 10 ? 'Enter a valid 10-digit number' : 'Used for WhatsApp contact'}
          </span>
        </div>

        <div class="uk-form-card">
          <strong style="font-size:14px;">Listing Type</strong>
          <div class="uk-chip-scroll">
            ${LISTING_TYPES.map((t) => `<button type="button" class="uk-chip ${draft.types.includes(t) ? 'selected' : ''}" data-draft-type="${t}">${t}</button>`).join('')}
          </div>
        </div>

        ${
          draft.types.length
            ? `
          <div class="uk-form-card">
            <strong style="font-size:14px;">Type Details</strong>
            ${draft.types.includes('Sell') ? `<div class="uk-field"><label>Price (₹)</label><input data-f="price" value="${esc(draft.price)}" placeholder="e.g. 500" /></div>` : ''}
            ${draft.types.includes('Rent') ? `<div class="uk-field"><label>Rent Price (₹)</label><input data-f="rentPrice" value="${esc(draft.rentPrice)}" placeholder="e.g. 60" /></div><div class="uk-field"><label>Duration (day/week/month)</label><input data-f="rentDuration" value="${esc(draft.rentDuration)}" placeholder="week" /></div>` : ''}
            ${draft.types.includes('Exchange') ? `<div class="uk-field"><label>Looking to exchange with</label><input data-f="exchangeFor" value="${esc(draft.exchangeFor)}" placeholder="e.g. OS Notes" /></div>` : ''}
          </div>`
            : ''
        }

        <div class="uk-form-card">
          <strong style="font-size:14px;">Description</strong>
          <div class="uk-field"><label>Description</label><textarea rows="3" data-f="description" placeholder="Condition, age, extras...">${esc(draft.description)}</textarea></div>
        </div>

        <div class="uk-form-card">
          <strong style="font-size:14px;">Images</strong>
          <button type="button" class="uk-btn-primary" style="height:38px;border-radius:12px;" data-pick-imgs>Pick Images (up to 5)</button>
          ${draft.imageUrls.length ? `<div class="uk-img-strip">${draft.imageUrls.map((u) => `<img src="${u}" alt="" />`).join('')}</div>` : '<span style="font-size:11px;color:var(--uk-ink-2);">Optional in demo (uses studio campus artwork if omitted)</span>'}
        </div>

        <button type="button" class="uk-btn-primary" data-post ${valid ? '' : 'disabled'}>
          ${isEdit ? 'Update Listing' : 'Post Item'}
        </button>
      </div>
    `;

    host.querySelector('[data-back]')!.addEventListener('click', goBack);
    host.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('[data-f]').forEach((el) => {
      el.oninput = () => {
        const key = el.dataset.f as keyof typeof draft;
        let val = el.value;
        if (key === 'phone') val = val.replace(/\D/g, '').slice(0, 10);
        (draft[key] as string) = val;
        if (key === 'phone') el.value = val;
        const postBtn = host.querySelector<HTMLButtonElement>('[data-post]');
        if (postBtn) postBtn.disabled = !isListingValid(draft);
      };
    });
    host.querySelectorAll<HTMLElement>('[data-draft-type]').forEach((b) => {
      b.onclick = () => {
        const t = b.dataset.draftType ?? '';
        draft.types = draft.types.includes(t)
          ? draft.types.filter((x) => x !== t)
          : [...draft.types, t];
        renderAdd();
      };
    });
    host.querySelector('[data-pick-imgs]')!.addEventListener('click', () => {
      fileInput.value = '';
      fileInput.click();
    });
    host.querySelector('[data-post]')!.addEventListener('click', () => {
      if (!isListingValid(draft)) return;
      const fallbackArt: Record<string, string> = {
        Books: campusArt.textbook,
        Electronics: campusArt.calculator,
        Fashion: campusArt.labCoat,
        Furniture: campusArt.table,
        Notes: campusArt.notes,
        Sports: campusArt.racket,
        Stationery: campusArt.drafter,
        Others: campusArt.kettle,
      };
      const imgs = draft.imageUrls.length
        ? draft.imageUrls
        : [fallbackArt[draft.category] ?? campusArt.deskSetup];

      if (editingItemId) {
        const idx = data.items.findIndex((i) => i.id === editingItemId);
        if (idx !== -1) {
          data.items[idx] = {
            ...data.items[idx],
            ...draft,
            imageUrls: imgs,
          };
        }
        showToast('Listing updated');
      } else {
        data.items.unshift({
          id: `uk-${Date.now()}`,
          title: draft.title.trim(),
          price: draft.price.trim(),
          category: draft.category,
          types: [...draft.types],
          description: draft.description.trim(),
          imageUrls: imgs,
          location: draft.location.trim() || 'Campus Pickup',
          userId: data.user.uid,
          userName: data.user.displayName,
          userEmail: data.user.email,
          userPhone: draft.phone.trim(),
          timestamp: Date.now(),
          sold: false,
          rentPrice: draft.rentPrice.trim(),
          rentDuration: draft.rentDuration.trim(),
          exchangeFor: draft.exchangeFor.trim(),
        });
        showToast('Item posted locally');
      }
      saveData(data);
      editingItemId = null;
      goBack();
    });
  };

  const renderAccount = () => {
    host.innerHTML = `
      <div class="uk-scroll">
        <h2 style="margin:0 0 16px;font-size:24px;font-weight:700;">Account</h2>
        <div class="uk-account-card">
          <div class="uk-avatar">👤</div>
          <strong style="font-size:18px;">${esc(data.user.displayName)}</strong>
          <span style="font-size:13px;color:var(--uk-ink-2);">${esc(data.user.email)}</span>
        </div>
        <p class="uk-sec-label">Manage</p>
        <button type="button" class="uk-btn-primary" style="margin-bottom:10px;" data-my-listings>My Listings</button>
        <button type="button" class="uk-btn-outlined error" data-logout>Logout</button>
        <div style="text-align:center;margin-top:60px;font-size:11.5px;color:rgba(28,27,31,0.5);">UniKart</div>
      </div>
    `;
    host.querySelector('[data-my-listings]')!.addEventListener('click', () => navigate('mylistings', true));
    host.querySelector('[data-logout]')!.addEventListener('click', () => {
      data.loggedIn = false;
      saveData(data);
      backStack.length = 0;
      navigate('login', false);
    });
  };

  const renderMyListings = () => {
    const mine = data.items.filter((i) => i.userId === data.user.uid);
    const filtered =
      myListingsTab === 'Available'
        ? mine.filter((i) => !i.sold)
        : myListingsTab === 'Sold'
          ? mine.filter((i) => i.sold)
          : mine;

    host.innerHTML = `
      <div class="uk-scroll">
        <div class="uk-topbar-inline">
          <button type="button" class="uk-icon-plain" data-back aria-label="Back">${ukIcons.back(20)}</button>
          <h2 style="margin:0;font-size:22px;font-weight:700;">My Listings</h2>
        </div>
        <p style="margin:0 0 12px;font-size:12.5px;color:var(--uk-ink-2);">Manage your posted items</p>
        <div class="uk-tab-row">
          ${(['All', 'Available', 'Sold'] as const)
            .map((t) => `<button type="button" class="uk-tab-btn ${myListingsTab === t ? 'active' : ''}" data-ml-tab="${t}">${t}</button>`)
            .join('')}
        </div>
        ${
          filtered.length
            ? `<div class="uk-grid">${filtered.map((i) => itemCardHtml(i, false)).join('')}</div>`
            : `<div class="uk-empty"><strong>No ${myListingsTab} items</strong></div>`
        }
      </div>
    `;
    host.querySelector('[data-back]')!.addEventListener('click', goBack);
    host.querySelectorAll<HTMLElement>('[data-ml-tab]').forEach((b) => {
      b.onclick = () => {
        myListingsTab = b.dataset.mlTab as typeof myListingsTab;
        renderMyListings();
      };
    });
    bindCards(host);
  };

  const renderLogin = () => {
    host.innerHTML = `
      <div class="uk-auth">
        <div class="uk-auth-hero">
          <div class="uk-auth-brand">
            <img src="/projects/unikart/logo.webp" alt="UniKart" />
            <span style="font-size:18px;font-weight:700;">UniKart</span>
          </div>
          <h2>Sign in to your<br/>Account</h2>
          <p class="uk-auth-switch">Don't have an account? <button type="button" data-go-su>Sign Up</button></p>
        </div>
        <form class="uk-auth-form" data-login-form>
          <div class="uk-field"><label>Email</label>${ukIcons.email(18)}<input type="email" value="${esc(loginEmail)}" data-le placeholder="you@campus.edu" /></div>
          <div class="uk-field"><label>Password</label>${ukIcons.lock(18)}<input type="${loginShowPass ? 'text' : 'password'}" value="${esc(loginPass)}" data-lp placeholder="Password" /><button type="button" data-lvis aria-label="Toggle password">${loginShowPass ? ukIcons.eye(18) : ukIcons.eyeOff(18)}</button></div>
          <div style="display:flex;align-items:center;justify-content:space-between;font-size:12px;">
            <label style="display:flex;align-items:center;gap:6px;"><input type="checkbox" checked /> Remember me</label>
            <button type="button" style="color:var(--uk-blue);font-weight:600;" data-forgot>Forgot Password?</button>
          </div>
          <button type="submit" class="uk-btn-blue">Log In</button>
          ${loginError ? `<div style="color:var(--uk-error);font-size:12px;">${esc(loginError)}</div>` : ''}
          <div style="text-align:center;color:#4b5563;font-size:12.5px;margin:10px 0 4px;">Or Continue with</div>
          <button type="button" class="uk-google-btn" data-google>
            <img src="/projects/unikart/google.webp" alt="" /> Sign in with Google
          </button>
          <p style="margin:6px 0 0;font-size:10.5px;color:#6b7280;text-align:center;">Demo mode — Firebase Auth stays offline here.</p>
        </form>
      </div>
    `;
    const le = host.querySelector<HTMLInputElement>('[data-le]')!;
    const lp = host.querySelector<HTMLInputElement>('[data-lp]')!;
    le.oninput = () => { loginEmail = le.value; };
    lp.oninput = () => { loginPass = lp.value; };
    host.querySelector('[data-lvis]')!.addEventListener('click', () => {
      loginShowPass = !loginShowPass;
      renderLogin();
    });
    host.querySelector('[data-go-su]')!.addEventListener('click', () => {
      suError = '';
      navigate('signup', true);
    });
    host.querySelector('[data-forgot]')!.addEventListener('click', () => showToast('Demo mode: password reset simulated'));
    const completeAuth = () => {
      data.loggedIn = true;
      saveData(data);
      backStack.length = 0;
      navigate('home', false);
    };
    host.querySelector('[data-login-form]')!.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!loginEmail.trim() || !loginPass.trim()) {
        loginError = 'Enter email and password to sign in';
        renderLogin();
        return;
      }
      loginError = '';
      completeAuth();
    });
    host.querySelector('[data-google]')!.addEventListener('click', completeAuth);
  };

  const renderSignup = () => {
    host.innerHTML = `
      <div class="uk-auth">
        <div class="uk-auth-hero">
          <button type="button" style="color:#fff;margin-bottom:10px;display:inline-flex;" data-back aria-label="Back">${ukIcons.back(22)}</button>
          <h2>Register</h2>
          <p class="uk-auth-switch">Already have an account? <button type="button" data-go-li>Login</button></p>
        </div>
        <form class="uk-auth-form" data-su-form>
          <div class="uk-field"><label>User Name</label>${ukIcons.person(18)}<input value="${esc(suName)}" data-sn /></div>
          <div class="uk-field"><label>Email</label>${ukIcons.email(18)}<input type="email" value="${esc(suEmail)}" data-se /></div>
          <div class="uk-field"><label>Password</label>${ukIcons.lock(18)}<input type="${suShow ? 'text' : 'password'}" value="${esc(suPass)}" data-sp /><button type="button" data-svis aria-label="Toggle password">${suShow ? ukIcons.eye(18) : ukIcons.eyeOff(18)}</button></div>
          <div class="uk-field"><label>Confirm Password</label>${ukIcons.lock(18)}<input type="${suShow ? 'text' : 'password'}" value="${esc(suConfirm)}" data-sc /></div>
          <button type="submit" class="uk-btn-blue">Register</button>
          ${suError ? `<div style="color:var(--uk-error);font-size:12px;">${esc(suError)}</div>` : ''}
        </form>
      </div>
    `;
    host.querySelector('[data-back]')!.addEventListener('click', goBack);
    host.querySelector('[data-go-li]')!.addEventListener('click', () => navigate('login', false));
    host.querySelector('[data-svis]')!.addEventListener('click', () => {
      suShow = !suShow;
      renderSignup();
    });
    const sn = host.querySelector<HTMLInputElement>('[data-sn]')!;
    const se = host.querySelector<HTMLInputElement>('[data-se]')!;
    const sp = host.querySelector<HTMLInputElement>('[data-sp]')!;
    const sc = host.querySelector<HTMLInputElement>('[data-sc]')!;
    sn.oninput = () => { suName = sn.value; };
    se.oninput = () => { suEmail = se.value; };
    sp.oninput = () => { suPass = sp.value; };
    sc.oninput = () => { suConfirm = sc.value; };
    host.querySelector('[data-su-form]')!.addEventListener('submit', (e) => {
      e.preventDefault();
      const err = validateSignup({ userName: suName, email: suEmail, password: suPass, confirmPassword: suConfirm });
      if (err) {
        suError = err;
        renderSignup();
        return;
      }
      data.user = { uid: DEMO_USER.uid, displayName: suName.trim(), email: suEmail.trim() };
      data.loggedIn = true;
      saveData(data);
      suError = '';
      backStack.length = 0;
      navigate('home', false);
    });
  };

  const renderNav = () => {
    const isAuth = route === 'login' || route === 'signup';
    statusbar.classList.toggle('dark', isAuth);
    bottomNav.hidden = isAuth;
    fab.hidden = route !== 'home';
    if (isAuth) return;

    const tabs: { id: Route; label: string; icon: string }[] = [
      { id: 'home', label: 'Home', icon: ukIcons.home(20) },
      { id: 'explore', label: 'Explore', icon: ukIcons.search(20) },
      { id: 'favourites', label: 'Favourites', icon: ukIcons.star(20) },
      { id: 'account', label: 'Account', icon: ukIcons.person(20) },
    ];
    bottomNav.innerHTML = tabs
      .map(
        (t) => `
        <button type="button" class="uk-nav-item ${route === t.id ? 'active' : ''}" data-nav="${t.id}">
          <span class="uk-nav-pill">${t.icon}</span>
          ${route === t.id ? `<span>${t.label}</span>` : ''}
        </button>`
      )
      .join('');
    bottomNav.querySelectorAll<HTMLElement>('[data-nav]').forEach((b) => {
      b.onclick = () => {
        const dest = b.dataset.nav as Route;
        if (dest === route) return;
        backStack.length = 0;
        navigate(dest, false);
      };
    });
  };

  const renderModal = () => {
    root.querySelectorAll('.uk-backdrop').forEach((e) => e.remove());
    if (!waPreview) return;
    const { item, url } = waPreview;
    const bg = document.createElement('div');
    bg.className = 'uk-backdrop';
    bg.innerHTML = `
      <div class="uk-dialog" role="dialog" aria-label="WhatsApp contact preview">
        <h3>Chat on WhatsApp</h3>
        <p>Demo preview — UniKart opens a pre-filled <code>wa.me</code> link directly to ${esc(item.userName)} (no message is sent here):</p>
        <div class="uk-url-box">${esc(url)}</div>
        <div style="display:flex;justify-content:flex-end;gap:8px;">
          <button type="button" class="uk-btn-outlined" style="width:auto;padding:0 14px;height:40px;" data-wa-close>Close</button>
          <a href="${esc(url)}" target="_blank" rel="noopener noreferrer" class="uk-btn-primary" style="width:auto;">Open WhatsApp ↗</a>
        </div>
      </div>
    `;
    bg.querySelector('[data-wa-close]')!.addEventListener('click', () => {
      waPreview = null;
      renderModal();
    });
    bg.onclick = (e) => {
      if (e.target === bg) {
        waPreview = null;
        renderModal();
      }
    };
    root.append(bg);
  };

  const render = () => {
    if (disposed) return;
    switch (route) {
      case 'home': renderHome(); break;
      case 'explore': renderExplore(); break;
      case 'favourites': renderFavourites(); break;
      case 'account': renderAccount(); break;
      case 'details': renderDetails(); break;
      case 'add': renderAdd(); break;
      case 'mylistings': renderMyListings(); break;
      case 'login': renderLogin(); break;
      case 'signup': renderSignup(); break;
    }
    renderNav();
    renderModal();
    renderToast();
  };

  render();

  return () => {
    disposed = true;
    if (toastTimer) window.clearTimeout(toastTimer);
    for (const url of objectUrls) URL.revokeObjectURL(url);
    objectUrls.clear();
  };
}
