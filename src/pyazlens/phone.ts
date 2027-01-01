import './phone.css';
import {
  DEFECT_CLASSES,
  aggregateStats,
  cycleFilterState,
  evaluateOnion,
  filterHistoryRecords,
  summarizeBatch,
  type FilterState,
  type GradeLabel,
  type HistoryRecord,
  type VerifiedSample,
} from './logic';
import { getPyazStrings, translateDefect, translateGrade, type LangCode } from './strings';
import { plIcons } from './icons';

type PhoneRoute =
  | 'language'
  | 'userdetails'
  | 'otp'
  | 'home'
  | 'scan'
  | 'result'
  | 'history'
  | 'insights'
  | 'settings';

type ActiveDialog = null | 'guide' | 'ai' | 'privacy' | 'editProfile' | 'logout' | 'delete' | 'pdf';

interface PersistedState {
  lang: LangCode;
  userName: string;
  userPhone: string;
  userLocation: string;
  phoneVerified: boolean;
  onboarded: boolean;
  notifications: boolean;
  history: HistoryRecord[];
  nextId: number;
}

const STORAGE_KEY = 'pyazlens_demo_v1';

function esc(v: string): string {
  return v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function seedHistory(samples: VerifiedSample[]): HistoryRecord[] {
  const dates = ['2026-10-14 09:42', '2026-10-13 17:18', '2026-10-12 11:05'];
  return samples.slice(0, 3).map((s, idx) => {
    const graded = s.onions.map((o) => evaluateOnion(o));
    const sum = summarizeBatch(graded);
    return {
      id: 103 - idx,
      batchCode: s.batchCode,
      createdAt: dates[idx],
      sampleId: s.id,
      finalGrade: sum.finalGrade,
      totalOnions: sum.totalOnions,
      gradeA: sum.gradeCounts['Grade A'],
      gradeUrs: sum.gradeCounts['Grade URS'],
      rejected: sum.gradeCounts.REJECT,
      defects: { ...sum.defectSummary },
      thumb: s.image,
      location: s.location,
    };
  });
}

function loadState(samples: VerifiedSample[]): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<PersistedState>;
      if (Array.isArray(p.history)) {
        return {
          lang: p.lang === 'hi' ? 'hi' : 'en',
          userName: p.userName || 'Dev Vardhan',
          userPhone: p.userPhone || '',
          userLocation: p.userLocation || 'Nashik, MH',
          phoneVerified: Boolean(p.phoneVerified),
          onboarded: typeof p.onboarded === 'boolean' ? p.onboarded : true,
          notifications: typeof p.notifications === 'boolean' ? p.notifications : true,
          history: p.history,
          nextId: typeof p.nextId === 'number' ? p.nextId : 104,
        };
      }
    }
  } catch {
    // fallback to seed
  }
  return {
    lang: 'en',
    userName: 'Dev Vardhan',
    userPhone: '',
    userLocation: 'Nashik, MH',
    phoneVerified: false,
    onboarded: true,
    notifications: true,
    history: seedHistory(samples),
    nextId: 104,
  };
}

function saveState(st: PersistedState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(st));
  } catch {
    // ignore storage errors
  }
}

export function mountPyazLensPhone(
  container: HTMLElement,
  samples: VerifiedSample[],
  options?: { initialRoute?: PhoneRoute; initialSampleId?: string },
): () => void {
  const state = loadState(samples);
  let route: PhoneRoute = options?.initialRoute ?? (state.onboarded ? 'home' : 'language');
  let selectedSample =
    samples.find((s) => s.id === options?.initialSampleId) ?? samples[0];
  let selectedOnionId: number = selectedSample.onions[0]?.id ?? 1;
  let expandedOnionId: number | null = selectedSample.onions[0]?.id ?? null;
  let resultBatchCode = selectedSample.batchCode;
  let scanSampleIdx = 0;
  let isAnalyzing = false;
  let analyzeTimer = 0;
  let toastText = '';
  let toastTimer = 0;
  let otpCountdown = 30;
  let otpTimer = 0;
  let pendingPhone = '';
  let searchQuery = '';
  const filters: Record<GradeLabel, FilterState> = {
    'Grade A': 'NEUTRAL',
    'Grade URS': 'NEUTRAL',
    REJECT: 'NEUTRAL',
  };
  let activeDialog: ActiveDialog = null;
  let deleteTargetId: number | null = null;
  let disposed = false;

  const root = document.createElement('div');
  root.className = 'pl-phone';
  container.replaceChildren(root);

  const showToast = (msg: string) => {
    toastText = msg;
    window.clearTimeout(toastTimer);
    render();
    toastTimer = window.setTimeout(() => {
      if (disposed) return;
      toastText = '';
      renderToastOnly();
    }, 2400);
  };

  const renderToastOnly = () => {
    const t = root.querySelector<HTMLElement>('.plp-toast');
    if (t) t.remove();
    if (toastText) {
      const el = document.createElement('div');
      el.className = 'plp-toast';
      el.textContent = toastText;
      root.append(el);
    }
  };

  const startOtpTimer = () => {
    window.clearInterval(otpTimer);
    otpCountdown = 30;
    otpTimer = window.setInterval(() => {
      if (disposed || route !== 'otp') {
        window.clearInterval(otpTimer);
        return;
      }
      if (otpCountdown > 0) {
        otpCountdown -= 1;
        const btn = root.querySelector<HTMLButtonElement>('#plp-resend-otp');
        if (btn) {
          btn.disabled = otpCountdown > 0;
          btn.textContent =
            otpCountdown > 0
              ? `${getPyazStrings(state.lang).resendOtpBtn} (${otpCountdown}s)`
              : getPyazStrings(state.lang).resendOtpBtn;
        }
      }
    }, 1000);
  };

  const openSampleResult = (sample: VerifiedSample, saveToHistory: boolean, existingCode?: string) => {
    selectedSample = sample;
    selectedOnionId = sample.onions[0]?.id ?? 1;
    expandedOnionId = sample.onions[0]?.id ?? null;
    if (saveToHistory) {
      const code = `PYAZ-${Math.floor(100000 + Math.random() * 899999)}`;
      const graded = sample.onions.map((o) => evaluateOnion(o));
      const sum = summarizeBatch(graded);
      state.history.unshift({
        id: state.nextId++,
        batchCode: code,
        createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
        sampleId: sample.id,
        finalGrade: sum.finalGrade,
        totalOnions: sum.totalOnions,
        gradeA: sum.gradeCounts['Grade A'],
        gradeUrs: sum.gradeCounts['Grade URS'],
        rejected: sum.gradeCounts.REJECT,
        defects: { ...sum.defectSummary },
        thumb: sample.image,
        location: state.userLocation || sample.location,
      });
      resultBatchCode = code;
      saveState(state);
    } else {
      resultBatchCode = existingCode ?? sample.batchCode;
    }
    route = 'result';
    render();
  };

  const gradeBadgeMeta = (grade: GradeLabel, lang: LangCode) => {
    const s = getPyazStrings(lang);
    if (grade === 'Grade A') return { bg: '#EAF7E5', color: '#55A83A', label: translateGrade('A', s) };
    if (grade === 'Grade URS') return { bg: '#FFF4D9', color: '#D49320', label: translateGrade('URS', s) };
    return { bg: '#FFE3E3', color: '#D94A4A', label: translateGrade('REJECT', s) };
  };

  const renderDonut = (aPct: number, uPct: number, rPct: number, size = 122) => {
    const r = 44;
    const c = 2 * Math.PI * r;
    const aLen = (aPct / 100) * c;
    const uLen = (uPct / 100) * c;
    const rLen = (rPct / 100) * c;
    return `
      <svg viewBox="0 0 112 112" width="${size}" height="${size}" class="plp-donut">
        <circle cx="56" cy="56" r="${r}" fill="none" stroke="#EFEAF1" stroke-width="14"/>
        <circle cx="56" cy="56" r="${r}" fill="none" stroke="#55A83A" stroke-width="14" stroke-dasharray="${aLen.toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 56 56)"/>
        <circle cx="56" cy="56" r="${r}" fill="none" stroke="#D49320" stroke-width="14" stroke-dasharray="${uLen.toFixed(1)} ${c.toFixed(1)}" stroke-dashoffset="${(-aLen).toFixed(1)}" transform="rotate(-90 56 56)"/>
        <circle cx="56" cy="56" r="${r}" fill="none" stroke="#D94A4A" stroke-width="14" stroke-dasharray="${rLen.toFixed(1)} ${c.toFixed(1)}" stroke-dashoffset="${(-(aLen + uLen)).toFixed(1)}" transform="rotate(-90 56 56)"/>
        <text x="56" y="53" text-anchor="middle" font-size="16" font-weight="800" fill="#511D50">${Math.round(aPct)}%</text>
        <text x="56" y="68" text-anchor="middle" font-size="9" font-weight="700" fill="#8D8790">GRADE A</text>
      </svg>`;
  };

  const renderBottomBar = () => {
    const s = getPyazStrings(state.lang);
    const items: { r: PhoneRoute; icon: string; label: string }[] = [
      { r: 'home', icon: plIcons.home, label: s.navHome },
      { r: 'history', icon: plIcons.history, label: s.navHistory },
      { r: 'scan', icon: plIcons.camera, label: s.navScan },
      { r: 'insights', icon: plIcons.pie, label: s.navInsights },
      { r: 'settings', icon: plIcons.settings, label: s.navSettings },
    ];
    return `
      <nav class="plp-nav" aria-label="App navigation">
        ${items
          .map((it) =>
            it.r === 'scan'
              ? `<button type="button" class="plp-nav-scan ${route === 'scan' ? 'is-active' : ''}" data-nav="scan">
                  <span class="plp-nav-scan-orb">${it.icon}</span>
                  <small>${it.label}</small>
                </button>`
              : `<button type="button" class="plp-nav-item ${route === it.r ? 'is-active' : ''}" data-nav="${it.r}">
                  <span class="plp-nav-ico">${it.icon}</span>
                  <small>${it.label}</small>
                </button>`,
          )
          .join('')}
      </nav>`;
  };

  const renderDialog = () => {
    if (!activeDialog) return '';
    const s = getPyazStrings(state.lang);
    if (activeDialog === 'guide') {
      return `
        <div class="plp-modal-back" data-close-dialog="1">
          <div class="plp-modal">
            <div class="plp-modal-head"><h4>${s.inspectionGuideItem}</h4><button type="button" data-close-dialog="1">${plIcons.close}</button></div>
            <div class="plp-modal-body">
              <div class="plp-guide-step"><b>1</b><div><strong>Flat contrasting surface</strong><p>Avoid heavy shadows and overlapping onions.</p></div></div>
              <div class="plp-guide-step"><b>2</b><div><strong>Place ₹10 coin (27.0 mm)</strong><p>Keep the coin flat beside the onions for accurate mm/px calibration.</p></div></div>
              <div class="plp-guide-step"><b>3</b><div><strong>Sharp overhead photo</strong><p>Keep every onion and coin fully inside the frame.</p></div></div>
              <div class="plp-guide-box is-good"><strong>✓ Good Photo</strong><span>Coin visible, clear focus, even light.</span></div>
              <div class="plp-guide-box is-bad"><strong>✕ Avoid</strong><span>Hidden coin, blur, extreme tilt.</span></div>
            </div>
            <button type="button" class="plp-btn-primary" data-close-dialog="1">${s.gotItBtn}</button>
          </div>
        </div>`;
    }
    if (activeDialog === 'ai') {
      return `
        <div class="plp-modal-back" data-close-dialog="1">
          <div class="plp-modal">
            <div class="plp-modal-head"><h4>${s.aiEngineInfoItem}</h4><button type="button" data-close-dialog="1">${plIcons.close}</button></div>
            <div class="plp-modal-body">
              <p class="plp-m-text"><strong>Stage 1:</strong> YOLO11n-seg detects onions and the ₹10 reference coin (27.0 mm) to measure convex-hull diameter in millimetres.</p>
              <p class="plp-m-text"><strong>Stage 2:</strong> EfficientNet-B0 classifies 6 defects across each padded crop (Rotten, Sprouted, Cut/Crack, Skin Damage, Sunburned, Misshapen).</p>
              <p class="plp-m-text"><strong>Grading Engine:</strong> Assigns Grade A (45–65 mm, 0 flaws), Grade URS (minor flaws), or REJECT.</p>
            </div>
            <button type="button" class="plp-btn-primary" data-close-dialog="1">${s.close}</button>
          </div>
        </div>`;
    }
    if (activeDialog === 'privacy') {
      return `
        <div class="plp-modal-back" data-close-dialog="1">
          <div class="plp-modal">
            <div class="plp-modal-head"><h4>${s.privacySecurityItem}</h4><button type="button" data-close-dialog="1">${plIcons.close}</button></div>
            <div class="plp-modal-body">
              <p class="plp-m-text">On Android, photos and results link to your verified Firebase UID in Supabase.</p>
              <p class="plp-m-text">In this portfolio preview, all data stays locally in your browser's localStorage with isolated verified test samples. No uploads leave your device.</p>
            </div>
            <button type="button" class="plp-btn-primary" data-close-dialog="1">${s.close}</button>
          </div>
        </div>`;
    }
    if (activeDialog === 'editProfile') {
      return `
        <div class="plp-modal-back" data-close-dialog="1">
          <div class="plp-modal">
            <div class="plp-modal-head"><h4>${s.editProfileTitle}</h4><button type="button" data-close-dialog="1">${plIcons.close}</button></div>
            <div class="plp-modal-body plp-form">
              <label>${s.fullNameLabel}<input type="text" id="plp-ep-name" value="${esc(state.userName)}"></label>
              <label>${s.locationLabel}<input type="text" id="plp-ep-loc" value="${esc(state.userLocation)}"></label>
            </div>
            <button type="button" class="plp-btn-primary" id="plp-ep-save">${s.saveBtn}</button>
          </div>
        </div>`;
    }
    if (activeDialog === 'logout') {
      return `
        <div class="plp-modal-back" data-close-dialog="1">
          <div class="plp-modal">
            <div class="plp-modal-head"><h4>${s.logoutConfirmTitle}</h4><button type="button" data-close-dialog="1">${plIcons.close}</button></div>
            <p class="plp-m-text">${s.logoutConfirmText}</p>
            <div class="plp-modal-row">
              <button type="button" class="plp-btn-outline" data-close-dialog="1">${s.cancelBtn}</button>
              <button type="button" class="plp-btn-danger" id="plp-logout-confirm">${s.logoutBtn}</button>
            </div>
          </div>
        </div>`;
    }
    if (activeDialog === 'delete' && deleteTargetId !== null) {
      return `
        <div class="plp-modal-back" data-close-dialog="1">
          <div class="plp-modal">
            <div class="plp-modal-head"><h4>${s.deleteTitle}</h4><button type="button" data-close-dialog="1">${plIcons.close}</button></div>
            <p class="plp-m-text">${s.deleteConfirmText.replace('%d', String(deleteTargetId))}</p>
            <div class="plp-modal-row">
              <button type="button" class="plp-btn-outline" data-close-dialog="1">${s.cancelBtn}</button>
              <button type="button" class="plp-btn-danger" id="plp-del-confirm">${s.deleteBtn}</button>
            </div>
          </div>
        </div>`;
    }
    if (activeDialog === 'pdf') {
      const graded = selectedSample.onions.map((o) => evaluateOnion(o));
      const sum = summarizeBatch(graded);
      return `
        <div class="plp-modal-back" data-close-dialog="1">
          <div class="plp-modal plp-pdf-modal">
            <div class="plp-modal-head"><h4>${s.pdfTitle} · ${s.pdfSubTitle}</h4><button type="button" data-close-dialog="1">${plIcons.close}</button></div>
            <div class="plp-pdf-sheet">
              <div class="plp-pdf-banner"><strong>PYAZLENS</strong><span>${resultBatchCode}</span></div>
              <p class="plp-pdf-meta">${s.pdfSummaryHeader}: ${sum.totalOnions} onions · ₹10 (27.0 mm) · ${selectedSample.coin.mmPerPixel.toFixed(4)} mm/px</p>
              <div class="plp-pdf-grades">
                <span style="color:#55A83A">A: ${sum.gradeCounts['Grade A']} (${sum.gradePercentages['Grade A']}%)</span>
                <span style="color:#D49320">URS: ${sum.gradeCounts['Grade URS']} (${sum.gradePercentages['Grade URS']}%)</span>
                <span style="color:#D94A4A">REJ: ${sum.gradeCounts.REJECT} (${sum.gradePercentages.REJECT}%)</span>
              </div>
              <div class="plp-pdf-table">
                ${graded
                  .slice(0, 8)
                  .map(
                    (g) => `<div><span>#${g.onion.id} · ${g.onion.diameterMm}mm</span><b>${g.grade}</b></div>`,
                  )
                  .join('')}
                ${graded.length > 8 ? `<div class="plp-pdf-more">+${graded.length - 8} more onions in full Android PDF</div>` : ''}
              </div>
            </div>
            <button type="button" class="plp-btn-primary" data-close-dialog="1">${s.close}</button>
          </div>
        </div>`;
    }
    return '';
  };

  const renderScreen = (): string => {
    const s = getPyazStrings(state.lang);

    if (route === 'language') {
      return `
        <div class="plp-screen plp-onboard">
          <div class="plp-brand-row">
            <img src="/projects/pyazlens/icon.webp" alt="" width="38" height="38" class="plp-mini-logo">
            <span class="plp-brand-text"><b>Pyaz</b><b class="is-green">Lens</b></span>
          </div>
          <h3 class="plp-ob-title">${s.chooseLanguage.replace('\n', '<br>')}</h3>
          <p class="plp-ob-sub">${s.selectLanguageSubtitle}</p>
          <button type="button" class="plp-lang-card ${state.lang === 'en' ? 'is-selected' : ''}" data-lang="en">
            <span class="plp-lang-badge">EN</span>
            <div><strong>English</strong><small>${s.defaultLanguageSub}</small></div>
            <span class="plp-radio">${state.lang === 'en' ? plIcons.check : ''}</span>
          </button>
          <button type="button" class="plp-lang-card ${state.lang === 'hi' ? 'is-selected' : ''}" data-lang="hi">
            <span class="plp-lang-badge">हि</span>
            <div><strong>हिंदी</strong><small>${s.hindiLanguageSub}</small></div>
            <span class="plp-radio">${state.lang === 'hi' ? plIcons.check : ''}</span>
          </button>
          <div class="plp-spacer"></div>
          <button type="button" class="plp-btn-primary" id="plp-lang-next">${s.continueBtn} ${plIcons.arrowRight}</button>
        </div>`;
    }

    if (route === 'userdetails') {
      return `
        <div class="plp-screen plp-onboard">
          <button type="button" class="plp-circle-back" id="plp-ud-back" aria-label="Back">${plIcons.back}</button>
          <h3 class="plp-ob-title">${s.enterDetailsTitle}</h3>
          <p class="plp-ob-sub">${s.enterDetailsSub}</p>
          <div class="plp-form">
            <label>${s.fullNameLabel} <em class="plp-req">*</em>
              <input type="text" id="plp-ud-name" placeholder="e.g. Dev Vardhan" value="${esc(state.userName)}">
            </label>
            <label>${s.phoneLabel} <em class="plp-opt">${s.optionalTag}</em>
              <input type="tel" id="plp-ud-phone" placeholder="+91 98765 43210" value="${esc(pendingPhone || state.userPhone)}">
            </label>
            <label>${s.locationLabel} <em class="plp-opt">${s.optionalTag}</em>
              <input type="text" id="plp-ud-loc" placeholder="Nashik, MH" value="${esc(state.userLocation)}">
            </label>
          </div>
          <div class="plp-spacer"></div>
          <button type="button" class="plp-btn-primary" id="plp-ud-submit">${s.sendOtpBtn} / ${s.continueBtn}</button>
          <button type="button" class="plp-text-btn" id="plp-ud-anon">${s.continueAnonymousBtn}</button>
        </div>`;
    }

    if (route === 'otp') {
      return `
        <div class="plp-screen plp-onboard">
          <button type="button" class="plp-circle-back" id="plp-otp-back" aria-label="Back">${plIcons.back}</button>
          <h3 class="plp-ob-title">${s.enterOtpTitle}</h3>
          <p class="plp-ob-sub">${s.enterOtpSub} <b>${esc(pendingPhone)}</b><br><small class="plp-demo-hint">Demo preview: any 6 digits (e.g. 123456)</small></p>
          <input type="text" id="plp-otp-code" maxlength="6" inputmode="numeric" class="plp-otp-input" placeholder="123456" value="123456" aria-label="6-digit OTP">
          <button type="button" class="plp-text-btn" id="plp-resend-otp" ${otpCountdown > 0 ? 'disabled' : ''}>${s.resendOtpBtn}${otpCountdown > 0 ? ` (${otpCountdown}s)` : ''}</button>
          <div class="plp-spacer"></div>
          <button type="button" class="plp-btn-primary" id="plp-otp-verify">${s.verifyOtpBtn}</button>
        </div>`;
    }

    if (route === 'home') {
      const recent = state.history.slice(0, 3);
      return `
        <div class="plp-screen plp-has-nav">
          <div class="plp-topbar" role="banner">
            <div class="plp-brand-row">
              <img src="/projects/pyazlens/icon.webp" alt="" width="34" height="34" class="plp-mini-logo">
              <span class="plp-brand-text"><b>Pyaz</b><b class="is-green">Lens</b></span>
            </div>
            <button type="button" class="plp-avatar-btn" data-nav="settings" aria-label="${s.navSettings}">${plIcons.user}</button>
          </div>
          <div class="plp-scroll">
            <p class="plp-greeting">${s.helloGreeting.replace('%s', esc(state.userName || 'User'))}</p>
            <section class="plp-hero-card">
              <div class="plp-hc-top">
                <div class="plp-hc-ico">${plIcons.sparkle}</div>
                <div>
                  <h4>${s.inspectOnionTitle}</h4>
                  <small>${s.inspectInstantSub}</small>
                </div>
              </div>
              <p>${s.inspectOnionSub}</p>
              <div class="plp-hc-btns">
                <button type="button" class="plp-btn-green" id="plp-home-scan">${plIcons.camera} ${s.scanBtn}</button>
                <button type="button" class="plp-btn-ghost" id="plp-home-upload">${plIcons.gallery} ${s.uploadBtn}</button>
              </div>
            </section>
            <section class="plp-coin-card">
              <div class="plp-coin-top">
                <span class="plp-coin-emoji" aria-hidden="true">₹10</span>
                <div>
                  <small>${s.coinBeforeScanHeader}</small>
                  <strong>${s.coinRequiredTitle}</strong>
                  <p>${s.coinRequiredDesc}</p>
                </div>
              </div>
              <button type="button" class="plp-coin-guide-btn" id="plp-open-guide">${plIcons.book} ${s.viewInspectionGuideBtn}</button>
            </section>
            <div class="plp-sec-row">
              <strong>${s.recentInspections}</strong>
              <button type="button" class="plp-link-btn" data-nav="history">${s.seeAll}</button>
            </div>
            ${
              recent.length === 0
                ? `<div class="plp-empty">${plIcons.history}<strong>${s.noInspectionsYet}</strong><small>${s.noInspectionsSub}</small></div>`
                : recent
                    .map((r) => {
                      const b = gradeBadgeMeta(r.finalGrade, state.lang);
                      return `
                        <button type="button" class="plp-hist-card" data-open-hist="${r.id}">
                          <img src="${r.thumb}" alt="">
                          <div class="plp-hist-info">
                            <strong>${r.batchCode}</strong>
                            <small>${s.onionsDetected.replace('%d', String(r.totalOnions))}</small>
                            <span>${r.createdAt}</span>
                          </div>
                          <span class="plp-pill" style="background:${b.bg};color:${b.color}">${b.label}</span>
                        </button>`;
                    })
                    .join('')
            }
          </div>
          ${renderBottomBar()}
        </div>`;
    }

    if (route === 'scan') {
      const pick = samples[scanSampleIdx];
      return `
        <div class="plp-screen plp-has-nav plp-scan-bg">
          <div class="plp-scan-top" role="banner">
            <div>
              <strong>${s.positionOnions}</strong>
              <small>${s.keepInsideFrame}</small>
            </div>
            <span class="plp-scan-demo-chip">Sample Demo</span>
          </div>
          <div class="plp-viewfinder">
            <img src="${pick.image}" alt="${pick.label}" class="plp-vf-img">
            <div class="plp-vf-frame"><i></i><i></i><i></i><i></i></div>
            <div class="plp-vf-coin-tip">₹10 · ${s.scanCoinRequired}</div>
            ${
              isAnalyzing
                ? `<div class="plp-analyzing">
                    <div class="plp-spinner"></div>
                    <strong>${s.analyzingOnions}</strong>
                    <small>${s.aiInspectingSub}</small>
                  </div>`
                : ''
            }
          </div>
          <div class="plp-scan-sheet">
            <p class="plp-scan-pick-label">${s.scanCoinInstruction}</p>
            <div class="plp-sample-strip">
              ${samples
                .map(
                  (sm, i) => `
                  <button type="button" class="plp-sample-thumb ${i === scanSampleIdx ? 'is-selected' : ''}" data-pick-scan="${i}">
                    <img src="${sm.image}" alt="">
                    <span>${sm.onions.length}</span>
                  </button>`,
                )
                .join('')}
            </div>
            <button type="button" class="plp-shutter-btn" id="plp-run-scan" ${isAnalyzing ? 'disabled' : ''}>
              ${plIcons.sparkle} ${isAnalyzing ? s.analyzingOnions : `${s.scanBtn} (${pick.onions.length})`}
            </button>
          </div>
          ${renderBottomBar()}
        </div>`;
    }

    if (route === 'result') {
      const graded = selectedSample.onions.map((o) => evaluateOnion(o));
      const sum = summarizeBatch(graded);
      const totalDef = DEFECT_CLASSES.reduce((acc, d) => acc + sum.defectSummary[d], 0);
      const polySvg = graded
        .map((g) => {
          const stroke =
            g.grade === 'Grade A' ? '#73C943' : g.grade === 'Grade URS' ? '#F0A82E' : '#EF5350';
          const fill =
            g.grade === 'Grade A'
              ? 'rgba(115,201,67,0.28)'
              : g.grade === 'Grade URS'
                ? 'rgba(240,168,46,0.28)'
                : 'rgba(239,83,80,0.28)';
          const sel = g.onion.id === selectedOnionId;
          const pts = g.onion.polygon.map((p) => `${p[0]},${p[1]}`).join(' ');
          const cx = (g.onion.bbox[0] + g.onion.bbox[2]) / 2;
          const cy = (g.onion.bbox[1] + g.onion.bbox[3]) / 2;
          return `<g data-res-oid="${g.onion.id}" class="plp-svg-o"><polygon points="${pts}" fill="${fill}" stroke="${sel ? '#fff' : stroke}" stroke-width="${sel ? 5 : 3}"/><circle cx="${cx}" cy="${cy}" r="16" fill="#3B123A" stroke="${stroke}" stroke-width="2.5"/><text x="${cx}" y="${cy + 5}" text-anchor="middle" font-size="13" font-weight="800" fill="#fff">#${g.onion.id}</text></g>`;
        })
        .join('');

      return `
        <div class="plp-screen">
          <div class="plp-res-top" role="banner">
            <button type="button" class="plp-circle-back" id="plp-res-back" aria-label="Back">${plIcons.back}</button>
            <div>
              <strong>${s.inspectionResultTitle}</strong>
              <small>${s.onionsAnalyzedSub.replace('%d', String(sum.totalOnions))} · ${resultBatchCode}</small>
            </div>
            <button type="button" class="plp-pdf-btn" id="plp-open-pdf" aria-label="${s.downloadPdfBtn}">${plIcons.pdf}</button>
          </div>
          <div class="plp-scroll plp-res-scroll">
            <div class="plp-viewer-card">
              <div class="plp-viewer-img-wrap" style="aspect-ratio:${selectedSample.width}/${selectedSample.height};max-height:240px">
                <img src="${selectedSample.image}" alt="">
                <svg viewBox="0 0 ${selectedSample.width} ${selectedSample.height}">${polySvg}</svg>
              </div>
              <div class="plp-legend-row">
                <span><i style="background:#55A83A"></i>Grade A</span>
                <span><i style="background:#D49320"></i>URS</span>
                <span><i style="background:#D94A4A"></i>Reject</span>
              </div>
            </div>

            <div class="plp-hero-donut-card">
              ${renderDonut(sum.gradePercentages['Grade A'], sum.gradePercentages['Grade URS'], sum.gradePercentages.REJECT)}
              <div class="plp-donut-leg">
                <div><strong style="color:#55A83A">${sum.gradePercentages['Grade A']}%</strong><span>${s.gradeA}</span></div>
                <div><strong style="color:#D49320">${sum.gradePercentages['Grade URS']}%</strong><span>${s.gradeUrs}</span></div>
                <div><strong style="color:#D94A4A">${sum.gradePercentages.REJECT}%</strong><span>${s.gradeReject}</span></div>
              </div>
            </div>

            <div class="plp-sum-pills">
              <div><small>${s.summaryTotalLabel}</small><strong>${sum.totalOnions}</strong></div>
              <div style="background:#EAF7E5;color:#55A83A"><small>${s.gradeA}</small><strong>${sum.gradeCounts['Grade A']}</strong></div>
              <div style="background:#FFF4D9;color:#D49320"><small>URS</small><strong>${sum.gradeCounts['Grade URS']}</strong></div>
              <div style="background:#FFE3E3;color:#D94A4A"><small>${s.gradeReject}</small><strong>${sum.gradeCounts.REJECT}</strong></div>
            </div>

            <div class="plp-criteria-row">
              <div><b style="color:#55A83A">Grade A</b><span>45–65mm · 0 flaws</span></div>
              <div><b style="color:#D49320">URS</b><span>Minor flaws*</span></div>
              <div><b style="color:#D94A4A">REJECT</b><span>Rot/Sprout/Cut</span></div>
            </div>
            <p class="plp-rule-note">*Backend rules (grading_service.py); Android chip copy shows ≥50mm / 40–50mm.</p>

            <div class="plp-def-card">
              <div class="plp-def-head">
                <strong>${s.defectSummaryTitle}</strong>
                <span class="${totalDef > 0 ? 'is-bad' : 'is-ok'}">${totalDef}</span>
              </div>
              <div class="plp-def-grid">
                ${DEFECT_CLASSES.map(
                  (d) => `<div class="plp-def-chip ${sum.defectSummary[d] > 0 ? 'is-hit' : ''}"><span>${translateDefect(d, s)}</span><b>${sum.defectSummary[d]}</b></div>`,
                ).join('')}
              </div>
            </div>

            <div class="plp-size-bar">
              <span>${s.refCoinCalibrated}</span>
              <small>${s.averageDiameter}: <b>${sum.avgDiameterMm}mm</b> · ${selectedSample.coin.mmPerPixel.toFixed(4)} mm/px</small>
            </div>

            <strong class="plp-ind-title">${s.individualResultsTitle}</strong>
            ${graded
              .map((g) => {
                const isOpen = expandedOnionId === g.onion.id;
                const b = gradeBadgeMeta(g.grade, state.lang);
                return `
                  <div class="plp-on-card ${g.onion.id === selectedOnionId ? 'is-sel' : ''}">
                    <button type="button" class="plp-on-head" data-exp-oid="${g.onion.id}">
                      ${g.onion.cropImage ? `<img src="${g.onion.cropImage}" alt="">` : ''}
                      <div class="plp-on-meta">
                        <strong>${s.onionLabel} #${g.onion.id}</strong>
                        <small>${g.onion.diameterMm} mm · ${g.defects.length ? g.defects.map((d) => translateDefect(d.name, s)).join(', ') : s.noDefectsDetected}</small>
                      </div>
                      <span class="plp-pill" style="background:${b.bg};color:${b.color}">${b.label}</span>
                      <span class="plp-exp-ico ${isOpen ? 'is-open' : ''}">${plIcons.chevronDown}</span>
                    </button>
                    ${
                      isOpen
                        ? `<div class="plp-on-body">
                            <div class="plp-on-dims">
                              <span>${s.diameterLabel}: <b>${g.onion.diameterMm}mm</b></span>
                              <span>${s.widthLabel}: <b>${g.onion.widthMm}mm</b></span>
                              <span>${s.heightLabel}: <b>${g.onion.heightMm}mm</b></span>
                            </div>
                            <p class="plp-on-reason">${g.reason}</p>
                            <div class="plp-on-probs">
                              ${DEFECT_CLASSES.map((d) => `<div><span>${translateDefect(d, s)}</span><i><b style="width:${(g.onion.probabilities[d] * 100).toFixed(0)}%;background:${g.onion.probabilities[d] >= 0.5 ? '#D94A4A' : '#B9B0BE'}"></b></i><small>${(g.onion.probabilities[d] * 100).toFixed(0)}%</small></div>`).join('')}
                            </div>
                          </div>`
                        : ''
                    }
                  </div>`;
              })
              .join('')}

            <button type="button" class="plp-btn-primary" id="plp-res-new">${s.newInspectionBtn}</button>
          </div>
        </div>`;
    }

    if (route === 'history') {
      const filtered = filterHistoryRecords(state.history, searchQuery, filters);
      const chipMeta: { key: GradeLabel; label: string }[] = [
        { key: 'Grade A', label: s.filterGradeA },
        { key: 'Grade URS', label: s.filterGradeUrs },
        { key: 'REJECT', label: s.filterRejected },
      ];
      return `
        <div class="plp-screen plp-has-nav">
          <div class="plp-plain-head" role="banner">
            <h3>${s.historyRecordsTitle}</h3>
          </div>
          <div class="plp-scroll">
            <div class="plp-search-box">
              ${plIcons.search}
              <input type="text" id="plp-hist-search" placeholder="${s.searchPlaceholder}" value="${esc(searchQuery)}">
              ${searchQuery ? `<button type="button" id="plp-hist-clear">${plIcons.close}</button>` : ''}
            </div>
            <div class="plp-filter-row">
              ${chipMeta
                .map((c) => {
                  const st = filters[c.key];
                  return `<button type="button" class="plp-fchip is-${st.toLowerCase()}" data-fgrade="${c.key}">${st === 'INCLUDE' ? '✓ ' : st === 'EXCLUDE' ? '✕ ' : ''}${c.label}</button>`;
                })
                .join('')}
            </div>
            ${
              filtered.length === 0
                ? `<div class="plp-empty">${plIcons.history}<strong>${s.noHistoryFound}</strong></div>`
                : filtered
                    .map((r) => {
                      const b = gradeBadgeMeta(r.finalGrade, state.lang);
                      return `
                        <div class="plp-hist-card is-with-del">
                          <button type="button" class="plp-hist-tap" data-open-hist="${r.id}">
                            <img src="${r.thumb}" alt="">
                            <div class="plp-hist-info">
                              <strong>#${r.id} · ${r.batchCode}</strong>
                              <small>${r.totalOnions} ${s.onionLabel} · A:${r.gradeA} URS:${r.gradeUrs} R:${r.rejected}</small>
                              <span>${r.createdAt}</span>
                            </div>
                            <span class="plp-pill" style="background:${b.bg};color:${b.color}">${b.label}</span>
                          </button>
                          <button type="button" class="plp-del-btn" data-del-hist="${r.id}" aria-label="${s.deleteBtn}">${plIcons.trash}</button>
                        </div>`;
                    })
                    .join('')
            }
          </div>
          ${renderBottomBar()}
        </div>`;
    }

    if (route === 'insights') {
      const stats = aggregateStats(state.history);
      const totG = Math.max(1, stats.gradeA + stats.gradeUrs + stats.rejected);
      const aPct = (stats.gradeA / totG) * 100;
      const uPct = (stats.gradeUrs / totG) * 100;
      const rPct = (stats.rejected / totG) * 100;
      const maxD = Math.max(1, ...DEFECT_CLASSES.map((d) => stats.defects[d]));
      return `
        <div class="plp-screen plp-has-nav">
          <div class="plp-plain-head" role="banner">
            <h3>${s.yourStatsTitle}</h3>
            <small>${s.statsSub}</small>
          </div>
          <div class="plp-scroll">
            ${
              stats.totalInspections === 0
                ? `<div class="plp-empty">${plIcons.pie}<strong>${s.noStatsYetTitle}</strong><small>${s.noStatsYetSub}</small></div>`
                : `
                  <div class="plp-stat-pair">
                    <div><strong>${stats.totalInspections}</strong><span>${s.totalInspectionsCard}</span></div>
                    <div><strong>${stats.totalOnions}</strong><span>${s.onionsAnalyzedCard}</span></div>
                  </div>
                  <div class="plp-stat-card">
                    <h4>${s.qualityDistTitle}</h4>
                    <div class="plp-hero-donut-card is-flat">
                      ${renderDonut(aPct, uPct, rPct, 114)}
                      <div class="plp-donut-leg">
                        <div><strong style="color:#55A83A">${stats.gradeA}</strong><span>${s.gradeA}</span></div>
                        <div><strong style="color:#D49320">${stats.gradeUrs}</strong><span>${s.gradeUrs}</span></div>
                        <div><strong style="color:#D94A4A">${stats.rejected}</strong><span>${s.gradeReject}</span></div>
                      </div>
                    </div>
                  </div>
                  <div class="plp-stat-card">
                    <h4>${s.defectAnalysisTitle}</h4>
                    <div class="plp-sbars">
                      ${DEFECT_CLASSES.map(
                        (d) => `<div class="plp-sbar-row"><span>${translateDefect(d, s)}</span><div><i style="width:${((stats.defects[d] / maxD) * 100).toFixed(1)}%"></i></div><b>${stats.defects[d]}</b></div>`,
                      ).join('')}
                    </div>
                  </div>`
            }
          </div>
          ${renderBottomBar()}
        </div>`;
    }

    // settings
    return `
      <div class="plp-screen plp-has-nav">
        <div class="plp-plain-head" role="banner"><h3>${s.settingsTitle}</h3></div>
        <div class="plp-scroll">
          <div class="plp-profile-card">
            <div class="plp-p-avatar">${plIcons.user}</div>
            <div>
              <strong>${esc(state.userName || 'User')}</strong>
              <small>${state.phoneVerified && state.userPhone ? `${s.phoneVerifiedTag} · ${esc(state.userPhone)}` : s.phoneNotAdded}</small>
              <span>${plIcons.pin} ${esc(state.userLocation || '—')}</span>
            </div>
            <button type="button" class="plp-edit-btn" id="plp-open-edit">${s.editProfileTitle.split(' ')[0]}</button>
          </div>
          <div class="plp-set-label">${s.preferencesTitle}</div>
          <div class="plp-set-group">
            <button type="button" class="plp-set-row" id="plp-toggle-lang">
              <span class="plp-set-ico">${plIcons.lang}</span>
              <div><strong>${s.appLanguageItem}</strong><small>${state.lang === 'en' ? 'English → हिंदी' : 'हिंदी → English'}</small></div>
              <span class="plp-lang-pill">${state.lang.toUpperCase()}</span>
            </button>
            <button type="button" class="plp-set-row" id="plp-toggle-notif">
              <span class="plp-set-ico">${plIcons.sparkle}</span>
              <div><strong>${s.reportNotifItem}</strong><small>${state.notifications ? 'On' : 'Off'}</small></div>
              <span class="plp-switch ${state.notifications ? 'is-on' : ''}"><i></i></span>
            </button>
          </div>
          <div class="plp-set-label">${s.aiHelpSectionTitle}</div>
          <div class="plp-set-group">
            <button type="button" class="plp-set-row" id="plp-set-ai">
              <span class="plp-set-ico">${plIcons.cpu}</span>
              <div><strong>${s.aiEngineInfoItem}</strong><small>${s.aiEngineSub}</small></div>
              ${plIcons.chevronRight}
            </button>
            <button type="button" class="plp-set-row" id="plp-set-guide">
              <span class="plp-set-ico">${plIcons.book}</span>
              <div><strong>${s.inspectionGuideItem}</strong><small>${s.inspectionGuideSub}</small></div>
              ${plIcons.chevronRight}
            </button>
            <button type="button" class="plp-set-row" id="plp-set-privacy">
              <span class="plp-set-ico">${plIcons.shield}</span>
              <div><strong>${s.privacySecurityItem}</strong><small>${s.privacySecuritySub}</small></div>
              ${plIcons.chevronRight}
            </button>
          </div>
          <div class="plp-about-line">${s.appVersionSub}</div>
          <button type="button" class="plp-logout-btn" id="plp-open-logout">${plIcons.logout} ${s.logoutBtn}</button>
        </div>
        ${renderBottomBar()}
      </div>`;
  };

  const render = () => {
    if (disposed) return;
    root.innerHTML = renderScreen() + renderDialog();
    renderToastOnly();
    bindEvents();
  };

  const bindEvents = () => {
    root.querySelectorAll<HTMLButtonElement>('[data-nav]').forEach((b) => {
      b.onclick = () => {
        const next = b.dataset.nav as PhoneRoute;
        route = next;
        render();
      };
    });

    root.querySelectorAll<HTMLElement>('[data-close-dialog]').forEach((el) => {
      el.onclick = (ev) => {
        if (el.classList.contains('plp-modal-back') && ev.target !== el) return;
        activeDialog = null;
        deleteTargetId = null;
        render();
      };
    });

    // Language onboarding
    root.querySelectorAll<HTMLButtonElement>('[data-lang]').forEach((b) => {
      b.onclick = () => {
        state.lang = b.dataset.lang as LangCode;
        saveState(state);
        render();
      };
    });
    root.querySelector('#plp-lang-next')?.addEventListener('click', () => {
      route = 'userdetails';
      render();
    });

    // UserDetails
    root.querySelector('#plp-ud-back')?.addEventListener('click', () => {
      route = 'language';
      render();
    });
    root.querySelector('#plp-ud-submit')?.addEventListener('click', () => {
      const name = root.querySelector<HTMLInputElement>('#plp-ud-name')!.value.trim();
      const phone = root.querySelector<HTMLInputElement>('#plp-ud-phone')!.value.trim();
      const loc = root.querySelector<HTMLInputElement>('#plp-ud-loc')!.value.trim();
      if (!name) return showToast('Enter your name');
      state.userName = name;
      state.userLocation = loc;
      if (phone) {
        pendingPhone = phone;
        route = 'otp';
        startOtpTimer();
        render();
      } else {
        state.userPhone = '';
        state.phoneVerified = false;
        state.onboarded = true;
        saveState(state);
        route = 'home';
        render();
      }
    });
    root.querySelector('#plp-ud-anon')?.addEventListener('click', () => {
      const name = root.querySelector<HTMLInputElement>('#plp-ud-name')?.value.trim() || 'Guest Farmer';
      state.userName = name;
      state.userPhone = '';
      state.phoneVerified = false;
      state.onboarded = true;
      saveState(state);
      route = 'home';
      render();
    });

    // OTP
    root.querySelector('#plp-otp-back')?.addEventListener('click', () => {
      window.clearInterval(otpTimer);
      route = 'userdetails';
      render();
    });
    root.querySelector('#plp-resend-otp')?.addEventListener('click', () => {
      startOtpTimer();
      showToast('OTP resent (demo)');
    });
    root.querySelector('#plp-otp-verify')?.addEventListener('click', () => {
      const code = root.querySelector<HTMLInputElement>('#plp-otp-code')!.value.trim();
      if (!/^\d{6}$/.test(code)) return showToast('Enter 6 digits');
      window.clearInterval(otpTimer);
      state.userPhone = pendingPhone;
      state.phoneVerified = true;
      state.onboarded = true;
      saveState(state);
      route = 'home';
      render();
    });

    // Home
    root.querySelector('#plp-home-scan')?.addEventListener('click', () => {
      route = 'scan';
      render();
    });
    root.querySelector('#plp-home-upload')?.addEventListener('click', () => {
      scanSampleIdx = 1;
      route = 'scan';
      render();
    });
    root.querySelector('#plp-open-guide')?.addEventListener('click', () => {
      activeDialog = 'guide';
      render();
    });
    root.querySelectorAll<HTMLElement>('[data-open-hist]').forEach((b) => {
      b.onclick = () => {
        const id = Number(b.dataset.openHist);
        const rec = state.history.find((h) => h.id === id);
        if (!rec) return;
        const sm = samples.find((x) => x.id === rec.sampleId) ?? samples[0];
        openSampleResult(sm, false, rec.batchCode);
      };
    });

    // Scan
    root.querySelectorAll<HTMLButtonElement>('[data-pick-scan]').forEach((b) => {
      b.onclick = () => {
        if (isAnalyzing) return;
        scanSampleIdx = Number(b.dataset.pickScan);
        render();
      };
    });
    root.querySelector('#plp-run-scan')?.addEventListener('click', () => {
      if (isAnalyzing) return;
      isAnalyzing = true;
      render();
      window.clearTimeout(analyzeTimer);
      analyzeTimer = window.setTimeout(() => {
        if (disposed) return;
        isAnalyzing = false;
        openSampleResult(samples[scanSampleIdx], true);
      }, 950);
    });

    // Result
    root.querySelector('#plp-res-back')?.addEventListener('click', () => {
      route = 'home';
      render();
    });
    root.querySelector('#plp-res-new')?.addEventListener('click', () => {
      route = 'scan';
      render();
    });
    root.querySelector('#plp-open-pdf')?.addEventListener('click', () => {
      activeDialog = 'pdf';
      render();
    });
    root.querySelectorAll<SVGElement>('[data-res-oid]').forEach((g) => {
      g.addEventListener('click', () => {
        const oid = Number(g.getAttribute('data-res-oid'));
        selectedOnionId = oid;
        expandedOnionId = oid;
        render();
      });
    });
    root.querySelectorAll<HTMLButtonElement>('[data-exp-oid]').forEach((b) => {
      b.onclick = () => {
        const oid = Number(b.dataset.expOid);
        selectedOnionId = oid;
        expandedOnionId = expandedOnionId === oid ? null : oid;
        render();
      };
    });

    // History
    const searchInput = root.querySelector<HTMLInputElement>('#plp-hist-search');
    if (searchInput) {
      searchInput.oninput = () => {
        searchQuery = searchInput.value;
        const pos = searchInput.selectionStart ?? searchQuery.length;
        render();
        const next = root.querySelector<HTMLInputElement>('#plp-hist-search');
        next?.focus();
        next?.setSelectionRange(pos, pos);
      };
    }
    root.querySelector('#plp-hist-clear')?.addEventListener('click', () => {
      searchQuery = '';
      render();
    });
    root.querySelectorAll<HTMLButtonElement>('[data-fgrade]').forEach((b) => {
      b.onclick = () => {
        const g = b.dataset.fgrade as GradeLabel;
        filters[g] = cycleFilterState(filters[g]);
        render();
      };
    });
    root.querySelectorAll<HTMLButtonElement>('[data-del-hist]').forEach((b) => {
      b.onclick = () => {
        deleteTargetId = Number(b.dataset.delHist);
        activeDialog = 'delete';
        render();
      };
    });
    root.querySelector('#plp-del-confirm')?.addEventListener('click', () => {
      if (deleteTargetId !== null) {
        state.history = state.history.filter((h) => h.id !== deleteTargetId);
        saveState(state);
        showToast('Deleted');
      }
      deleteTargetId = null;
      activeDialog = null;
      render();
    });

    // Settings
    root.querySelector('#plp-open-edit')?.addEventListener('click', () => {
      activeDialog = 'editProfile';
      render();
    });
    root.querySelector('#plp-ep-save')?.addEventListener('click', () => {
      const name = root.querySelector<HTMLInputElement>('#plp-ep-name')!.value.trim();
      const loc = root.querySelector<HTMLInputElement>('#plp-ep-loc')!.value.trim();
      if (!name) return showToast('Name required');
      state.userName = name;
      state.userLocation = loc;
      saveState(state);
      activeDialog = null;
      showToast('Profile saved');
    });
    root.querySelector('#plp-toggle-lang')?.addEventListener('click', () => {
      state.lang = state.lang === 'en' ? 'hi' : 'en';
      saveState(state);
      render();
    });
    root.querySelector('#plp-toggle-notif')?.addEventListener('click', () => {
      state.notifications = !state.notifications;
      saveState(state);
      render();
    });
    root.querySelector('#plp-set-ai')?.addEventListener('click', () => {
      activeDialog = 'ai';
      render();
    });
    root.querySelector('#plp-set-guide')?.addEventListener('click', () => {
      activeDialog = 'guide';
      render();
    });
    root.querySelector('#plp-set-privacy')?.addEventListener('click', () => {
      activeDialog = 'privacy';
      render();
    });
    root.querySelector('#plp-open-logout')?.addEventListener('click', () => {
      activeDialog = 'logout';
      render();
    });
    root.querySelector('#plp-logout-confirm')?.addEventListener('click', () => {
      state.onboarded = false;
      state.phoneVerified = false;
      state.userPhone = '';
      saveState(state);
      activeDialog = null;
      route = 'language';
      render();
    });
  };

  render();

  return () => {
    disposed = true;
    window.clearTimeout(analyzeTimer);
    window.clearTimeout(toastTimer);
    window.clearInterval(otpTimer);
  };
}
