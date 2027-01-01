import { plIcons } from '../icons';

interface ArchNode {
  id: string;
  label: string;
  sub: string;
  owner: 'me' | 'team' | 'infra';
  badge: string;
  color: string;
  summary: string;
  details: string[];
  targetTab?: string;
}

const ARCH_NODES: ArchNode[] = [
  {
    id: 'android',
    label: 'Android App',
    sub: 'Kotlin · Jetpack Compose',
    owner: 'me',
    badge: 'Built by me',
    color: '#73C943',
    summary: 'Bilingual (English & Hindi) mobile client built with CameraX, Retrofit, Material 3, and Firebase Auth.',
    details: [
      'Captures or uploads onion photos alongside a mandatory ₹10 reference coin.',
      'Phone OTP verification or anonymous Firebase fallback before calling /analyze.',
      'Interactive OnionInspectionViewer lets users tap individual masks & export PDF reports.',
    ],
    targetTab: 'mobile',
  },
  {
    id: 'portal',
    label: 'Web Portal',
    sub: 'HTML · CSS · JS on Vercel',
    owner: 'team',
    badge: 'Built by teammates',
    color: '#A78BFA',
    summary: 'Team-built responsive web interface deployed on Vercel that shares the same FastAPI backend and Firebase Auth.',
    details: [
      'Proxies /api/backend/* server-side through Vercel rewrites.',
      'Uses Firebase Anonymous Auth compat SDK + localStorage caching.',
      'Mirrors mobile grading insights & printable browser reports.',
    ],
    targetTab: 'portal',
  },
  {
    id: 'auth',
    label: 'Firebase Auth',
    sub: 'ID Token Verification',
    owner: 'me',
    badge: 'Integrated by me',
    color: '#F59E0B',
    summary: 'Both clients pass Bearer Firebase ID tokens verified server-side via firebase_admin.auth.verify_id_token().',
    details: [
      'Maps verified firebase_uid to Supabase user_profiles.',
      'Protects /analyze, history reads, inspection deletes, and profile updates.',
      'Returns HTTP 401 on invalid/expired tokens and 403 on mismatched profile IDs.',
    ],
    targetTab: 'backend',
  },
  {
    id: 'api',
    label: 'FastAPI Backend',
    sub: '13 REST Endpoints',
    owner: 'me',
    badge: 'Built by me',
    color: '#73C943',
    summary: 'Orchestrates auth verification, image decoding, both ML stages, calibration math, grading, and Supabase storage.',
    details: [
      'FastAPI 0.141 + Uvicorn + OpenCV 5.0 + PyTorch 2.14 + Ultralytics 8.4.',
      'Saves padded onion crops (CROP_PADDING = 10 px) served via StaticFiles.',
      'Clean error responses (400 missing coin / bad file, 401/403 auth, 404 missing record).',
    ],
    targetTab: 'backend',
  },
  {
    id: 'model1',
    label: 'Model 1: YOLO11n-seg',
    sub: '5.71 MiB · 2 classes',
    owner: 'me',
    badge: 'Trained by me',
    color: '#E879F9',
    summary: 'Instance segmentation detecting both the ₹10 reference coin and each onion mask inside the frame.',
    details: [
      'Trained on 84 images (58/16/10 split), early stopped at epoch 75 / 100.',
      'Computes mm_per_pixel = 27.0 / ((coin_w + coin_h) / 2) and convex-hull diameter.',
      'Filters onion detections at ONION_MIN_CONFIDENCE = 0.50.',
    ],
    targetTab: 'ai',
  },
  {
    id: 'model2',
    label: 'Model 2: EfficientNet-B0',
    sub: '15.61 MiB · 6 defects',
    owner: 'me',
    badge: 'Trained by me',
    color: '#E879F9',
    summary: 'Multi-label defect classifier fine-tuned end-to-end on 1,459 onion crops across 6 defect classes.',
    details: [
      'Sigmoid outputs across Rotten, Sprouted, Cut/Crack, Skin Damage, Sunburned, Misshapen.',
      'Held-out test set (147 images) ranges from 0.98 F1 (Sprouted) to 0.62 F1 (Sunburned).',
      'Best checkpoint saved at epoch 26 (val macro-F1 0.832).',
    ],
    targetTab: 'ai',
  },
  {
    id: 'grading',
    label: 'Grading Engine',
    sub: 'grading_service.py',
    owner: 'me',
    badge: 'Built by me',
    color: '#55A83A',
    summary: 'Deterministic rule engine combining millimeter diameter and defect probabilities into Grade A, Grade URS, or REJECT.',
    details: [
      'Priority 1: REJECT on Rotten, Cut/Crack, or Sprouted (≥ 0.50).',
      'Priority 2: Grade A if 45.0–65.0 mm and all 6 defects clear.',
      'Priority 3: Grade URS allows Skin Damage, Sunburned, or Misshapen (URS bounds TODO).',
    ],
    targetTab: 'backend',
  },
  {
    id: 'db',
    label: 'Supabase DB & Storage',
    sub: 'Postgres + Bucket',
    owner: 'me',
    badge: 'Integrated by me',
    color: '#3ECF8E',
    summary: 'Stores user profiles, batch codes, inspection summaries, per-onion masks/measurements, defects, and uploaded images.',
    details: [
      '5 relational tables with ON DELETE CASCADE cleanup.',
      'Raw inspection photos uploaded to inspection-images Storage bucket.',
      'Cropped per-onion JPEGs persisted on disk under /inspection-crops.',
    ],
    targetTab: 'backend',
  },
];

export function renderOverviewTab(
  host: HTMLElement,
  onNavigate: (tab: string) => void,
): void {
  let selectedId = 'api';

  const draw = () => {
    const active = ARCH_NODES.find((n) => n.id === selectedId) ?? ARCH_NODES[0];
    host.innerHTML = `
      <div class="pl-overview-grid">
        <section class="pl-hero-band">
          <div class="pl-hero-copy">
            <span class="pl-eyebrow">SIH26031 · FULL-STACK COMPUTER VISION ECOSYSTEM</span>
            <h2>End-to-end onion quality inspection, from <em>pocket camera</em> to graded batch report.</h2>
            <p class="pl-lead">
              PyazLens pairs a bilingual Kotlin/Compose Android app, a two-stage PyTorch &amp; YOLO11n-seg vision pipeline,
              and a Firebase-authenticated FastAPI + Supabase backend—turning a photo with a ₹10 coin into calibrated millimeter
              sizing, multi-label defect detection, and Grade A / URS / REJECT decisions.
            </p>
            <div class="pl-hero-actions">
              <button type="button" class="pl-btn pl-btn--green" data-go="ai">Explore AI Demo →</button>
              <button type="button" class="pl-btn pl-btn--ghost" data-go="mobile">Try Android App</button>
              <button type="button" class="pl-btn pl-btn--ghost" data-go="backend">Trace Backend Flow</button>
            </div>
            <div class="pl-ext-links">
              <a href="https://github.com/Dev-VardhanX/PyazLens" target="_blank" rel="noopener noreferrer">
                GitHub Repo ${plIcons.external}
              </a>
              <a href="https://pyazlens.vercel.app" target="_blank" rel="noopener noreferrer">
                Live Web Portal ${plIcons.external}
              </a>
            </div>
          </div>
          <div class="pl-hero-metrics">
            <div class="pl-stat-tile">
              <strong>3</strong>
              <span>Core pillars built by me<small>Android · AI/ML · Backend</small></span>
            </div>
            <div class="pl-stat-tile">
              <strong>2</strong>
              <span>Chained vision models<small>YOLO11n-seg → EfficientNet-B0</small></span>
            </div>
            <div class="pl-stat-tile">
              <strong>13</strong>
              <span>FastAPI REST endpoints<small>Auth · Inference · History</small></span>
            </div>
            <div class="pl-stat-tile">
              <strong>27 mm</strong>
              <span>₹10 coin calibration<small>Pixel-to-mm hull sizing</small></span>
            </div>
          </div>
        </section>

        <section class="pl-surface-card">
          <div class="pl-section-head">
            <div>
              <h3>My Contribution Breakdown</h3>
              <p>Clear ownership across the team submission for SIH26031.</p>
            </div>
            <span class="pl-pill-tag">Team Project · Honest Attribution</span>
          </div>
          <div class="pl-contrib-grid">
            <article class="pl-contrib-card is-mine">
              <div class="pl-contrib-icon">${plIcons.camera}</div>
              <div>
                <span class="pl-owner-tag is-mine">Built by me</span>
                <h4>Android Application</h4>
                <p>Kotlin, Jetpack Compose, Material 3, CameraX capture, Retrofit API client, Firebase Phone OTP &amp; anonymous auth, bilingual English/Hindi UI, interactive result masks, and PDF generation.</p>
              </div>
            </article>
            <article class="pl-contrib-card is-mine">
              <div class="pl-contrib-icon">${plIcons.cpu}</div>
              <div>
                <span class="pl-owner-tag is-mine">Trained by me</span>
                <h4>AI / ML Pipeline</h4>
                <p>Trained both YOLO11n-seg (onion + ₹10 coin segmentation) and EfficientNet-B0 (6-class multi-label defect classifier), evaluated splits, calibrated sizing geometry, and exported production checkpoints.</p>
              </div>
            </article>
            <article class="pl-contrib-card is-mine">
              <div class="pl-contrib-icon">${plIcons.server}</div>
              <div>
                <span class="pl-owner-tag is-mine">Built by me</span>
                <h4>Backend &amp; Integration</h4>
                <p>Designed the 13-endpoint FastAPI service, Firebase Admin token verification, OpenCV crop/convex-hull math, grading_service.py engine, Supabase Postgres/Storage wiring, and end-to-end client integration.</p>
              </div>
            </article>
            <article class="pl-contrib-card is-team">
              <div class="pl-contrib-icon">${plIcons.globe}</div>
              <div>
                <span class="pl-owner-tag is-team">Built by teammates</span>
                <h4>Web Portal</h4>
                <p>The responsive browser portal at pyazlens.vercel.app (scanner UI, insights view, and Vercel rewrite proxy) was developed by my teammates and connects to my backend API.</p>
              </div>
            </article>
          </div>
        </section>

        <section class="pl-surface-card">
          <div class="pl-section-head">
            <div>
              <h3>Interactive System Architecture</h3>
              <p>Click any component to inspect its exact role, data contract, and ownership.</p>
            </div>
          </div>
          <div class="pl-arch-layout">
            <div class="pl-arch-diagram" role="list" aria-label="PyazLens system architecture">
              <div class="pl-arch-tier">
                <span class="pl-tier-label">Clients</span>
                <div class="pl-tier-nodes">
                  ${renderNodeBtn('android', selectedId)}
                  ${renderNodeBtn('portal', selectedId)}
                </div>
              </div>
              <div class="pl-arch-connector" aria-hidden="true"><span>Bearer Firebase ID Token + Multipart Image</span></div>
              <div class="pl-arch-tier">
                <span class="pl-tier-label">Auth &amp; API</span>
                <div class="pl-tier-nodes">
                  ${renderNodeBtn('auth', selectedId)}
                  ${renderNodeBtn('api', selectedId)}
                </div>
              </div>
              <div class="pl-arch-connector" aria-hidden="true"><span>Sequential Inference &amp; Calibration</span></div>
              <div class="pl-arch-tier">
                <span class="pl-tier-label">AI &amp; Rules</span>
                <div class="pl-tier-nodes pl-tier-3">
                  ${renderNodeBtn('model1', selectedId)}
                  ${renderNodeBtn('model2', selectedId)}
                  ${renderNodeBtn('grading', selectedId)}
                </div>
              </div>
              <div class="pl-arch-connector" aria-hidden="true"><span>Persist Inspection, Masks, Crops &amp; Defects</span></div>
              <div class="pl-arch-tier">
                <span class="pl-tier-label">Persistence</span>
                <div class="pl-tier-nodes">
                  ${renderNodeBtn('db', selectedId)}
                </div>
              </div>
            </div>

            <aside class="pl-arch-inspector" aria-live="polite">
              <span class="pl-owner-tag ${active.owner === 'team' ? 'is-team' : 'is-mine'}">${active.badge}</span>
              <h4>${active.label}</h4>
              <p class="pl-arch-sub">${active.sub}</p>
              <p class="pl-arch-summary">${active.summary}</p>
              <ul class="pl-arch-bullets">
                ${active.details.map((d) => `<li>${d}</li>`).join('')}
              </ul>
              ${
                active.targetTab
                  ? `<button type="button" class="pl-btn pl-btn--plum" data-go="${active.targetTab}">Open ${
                      active.targetTab === 'mobile'
                        ? 'Mobile App'
                        : active.targetTab === 'ai'
                          ? 'AI / ML'
                          : active.targetTab === 'backend'
                            ? 'Backend & Architecture'
                            : 'Web Portal'
                    } tab →</button>`
                  : ''
              }
            </aside>
          </div>
        </section>

        <section class="pl-surface-card pl-two-col-prose">
          <div>
            <h3>The Real-World Problem</h3>
            <p>Onion grading at farms and mandis is subjective, slow, and hard to standardize without scales or calipers. PyazLens brings repeatable visual inspection to a standard smartphone camera using an everyday ₹10 Indian coin (27.0 mm known diameter) as the physical calibration reference—no specialized hardware required.</p>
          </div>
          <div>
            <h3>Verified Tech Stack</h3>
            <ul class="pl-tech-chips">
              <li>Kotlin</li>
              <li>Jetpack Compose</li>
              <li>CameraX</li>
              <li>Retrofit</li>
              <li>Material 3</li>
              <li>FastAPI 0.141</li>
              <li>Uvicorn</li>
              <li>OpenCV 5.0</li>
              <li>PyTorch 2.14</li>
              <li>TorchVision 0.29</li>
              <li>YOLO11n-seg</li>
              <li>EfficientNet-B0</li>
              <li>Firebase Auth</li>
              <li>Supabase Postgres</li>
              <li>Supabase Storage</li>
            </ul>
          </div>
        </section>
      </div>
    `;

    host.querySelectorAll<HTMLButtonElement>('[data-node]').forEach((btn) => {
      btn.onclick = () => {
        selectedId = btn.dataset.node!;
        draw();
      };
    });
    host.querySelectorAll<HTMLButtonElement>('[data-go]').forEach((btn) => {
      btn.onclick = () => onNavigate(btn.dataset.go!);
    });
  };

  draw();
}

function renderNodeBtn(id: string, selectedId: string): string {
  const n = ARCH_NODES.find((x) => x.id === id)!;
  return `
    <button type="button" class="pl-arch-node ${id === selectedId ? 'is-selected' : ''} ${n.owner === 'team' ? 'is-team' : ''}" data-node="${n.id}" style="--node-accent:${n.color}">
      <span class="pl-node-dot"></span>
      <strong>${n.label}</strong>
      <small>${n.sub}</small>
    </button>
  `;
}
