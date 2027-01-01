import {
  COIN_DIAMETER_MM,
  CROP_PADDING_PX,
  ONION_MIN_CONFIDENCE,
  evaluateOnion,
  summarizeBatch,
  type VerifiedSample,
} from '../logic';
import { plIcons } from '../icons';

interface EndpointDef {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  path: string;
  group: 'Vision & Grading' | 'Auth & Profiles' | 'History' | 'Health';
  auth: 'Bearer Firebase' | 'Public' | 'Dev OTP';
  summary: string;
  statuses: string;
}

const ENDPOINTS: EndpointDef[] = [
  { method: 'GET', path: '/', group: 'Health', auth: 'Public', summary: 'Service status & active inference device (cuda / cpu).', statuses: '200' },
  { method: 'POST', path: '/analyze', group: 'Vision & Grading', auth: 'Bearer Firebase', summary: 'Full pipeline: Model 1 → Coin scale → Crops → Model 2 → Grading → Supabase.', statuses: '200 · 400 · 401 · 403 · 500' },
  { method: 'POST', path: '/detect', group: 'Vision & Grading', auth: 'Public', summary: 'Model 1 standalone segmentation, coin calibration & hull diameter math.', statuses: '200 · 400 · 500' },
  { method: 'POST', path: '/crops', group: 'Vision & Grading', auth: 'Public', summary: 'Debug endpoint generating padded onion JPEG crops from bboxes.', statuses: '200 · 400 · 500' },
  { method: 'POST', path: '/auth/firebase', group: 'Auth & Profiles', auth: 'Public', summary: 'Verifies Firebase ID token, links by UID or phone, or creates user_profiles row.', statuses: '200 · 400 · 401 · 500' },
  { method: 'POST', path: '/users', group: 'Auth & Profiles', auth: 'Public', summary: 'Creates or looks up unverified user profile by name/phone/address.', statuses: '200 · 400 · 500' },
  { method: 'POST', path: '/users/verified', group: 'Auth & Profiles', auth: 'Dev OTP', summary: 'Consumes one-time verification_id token and persists verified profile.', statuses: '200 · 400 · 500' },
  { method: 'PUT', path: '/users/{user_profile_id}', group: 'Auth & Profiles', auth: 'Bearer Firebase', summary: 'Updates profile; blocks modifying a verified phone number without OTP.', statuses: '200 · 400 · 403 · 404' },
  { method: 'POST', path: '/auth/send-otp', group: 'Auth & Profiles', auth: 'Dev OTP', summary: 'Generates 6-digit SHA-256 hashed OTP (in-memory store, 5-min TTL, dev_otp).', statuses: '200 · 400' },
  { method: 'POST', path: '/auth/verify-otp', group: 'Auth & Profiles', auth: 'Dev OTP', summary: 'Validates OTP (max 5 attempts) and issues single-use verification_id (10-min TTL).', statuses: '200 · 400' },
  { method: 'GET', path: '/users/{user_profile_id}/inspections', group: 'History', auth: 'Bearer Firebase', summary: 'Lists inspections owned by the authenticated profile, newest first.', statuses: '200 · 403 · 500' },
  { method: 'GET', path: '/inspections/{inspection_id}', group: 'History', auth: 'Bearer Firebase', summary: 'Hydrates inspection with ordered detected_onions & onion_defects rows.', statuses: '200 · 403 · 404' },
  { method: 'DELETE', path: '/inspections/{inspection_id}', group: 'History', auth: 'Bearer Firebase', summary: 'Ownership check + delete (ON DELETE CASCADE removes onions & defects).', statuses: '200 · 403 · 404' },
];

const DB_TABLES = [
  { name: 'user_profiles', pk: 'id', cols: ['firebase_uid', 'name', 'phone', 'address', 'phone_verified'] },
  { name: 'batches', pk: 'id', cols: ['batch_code (PYAZ-XXXXXX)'] },
  { name: 'inspections', pk: 'id', cols: ['user_profile_id → FK', 'batch_id → FK', 'image_url', 'total_onions', 'final_grade', 'grade_a/urs/rejected counts & %', '6 defect counts'] },
  { name: 'detected_onions', pk: 'id', cols: ['inspection_id → CASCADE', 'tracking_id', 'diameter/width/height_mm', 'grade & reason', 'bbox', 'segmentation', 'crop_url'] },
  { name: 'onion_defects', pk: 'id', cols: ['detected_onion_id → CASCADE', 'defect_class', 'confidence'] },
];

export function renderBackendTab(host: HTMLElement, samples: VerifiedSample[]): () => void {
  let sampleIdx = 0;
  let activeStage = 0;
  let apiFilter = 'All';
  let timer = 0;
  let running = false;

  const stopRun = () => {
    window.clearInterval(timer);
    timer = 0;
    running = false;
  };

  const buildStages = (sample: VerifiedSample) => {
    const graded = sample.onions.map((o) => evaluateOnion(o));
    const summary = summarizeBatch(graded);
    const first = graded[0];
    return [
      {
        num: 1,
        label: 'Firebase Auth',
        short: 'HTTPBearer',
        color: '#F59E0B',
        file: 'main.py · get_authenticated_profile()',
        desc: 'Extracts the Bearer JWT, calls firebase_admin.auth.verify_id_token(), and matches firebase_uid to Supabase user_profiles.',
        payload: {
          headers: { Authorization: 'Bearer <firebase-id-token-redacted>' },
          resolved_profile: { id: '<user_profile_id>', firebase_uid: '<uid-redacted>', status: 'verified' },
          guards: { invalid_token: '401 Unauthorized', missing_profile: '403 Forbidden' },
        },
      },
      {
        num: 2,
        label: 'Upload & Decode',
        short: 'MIME + RGB',
        color: '#8B5CF6',
        file: 'main.py · analyze_batch()',
        desc: 'Validates content_type.startswith("image/"), reads bytes asynchronously, and decodes into an RGB PIL Image + NumPy array.',
        payload: {
          endpoint: 'POST /analyze',
          content_type: 'image/webp',
          dimensions_px: [sample.width, sample.height],
          form_fields: { name: 'Demo User', phone: '<optional>', address: '<optional>' },
          validation_error: '400 Please upload an image file.',
        },
      },
      {
        num: 3,
        label: 'Model 1 · Segment',
        short: 'YOLO11n-seg',
        color: '#E879F9',
        file: 'main.py · analyze_onion_image()',
        desc: `Runs YOLO11n-seg at imgsz=640, conf=0.25. Splits coin and onion polygon masks and filters onions below ONION_MIN_CONFIDENCE=${ONION_MIN_CONFIDENCE}.`,
        payload: {
          model: 'model/model1/best.pt (5.71 MiB, weights protected)',
          imgsz: 640,
          coin_detected: true,
          coin_confidence: sample.coin.confidence,
          onions_kept: sample.onions.length,
          onion_min_confidence: ONION_MIN_CONFIDENCE,
          missing_coin_response: '400 Coin was not detected. Keep 27 mm coin visible.',
        },
      },
      {
        num: 4,
        label: 'Coin Calibration',
        short: '27.0 mm ref',
        color: '#D49320',
        file: 'main.py · mm_per_pixel',
        desc: 'Picks the largest coin contour by cv2.contourArea(), averages bounding width & height, and computes physical mm per pixel.',
        payload: {
          reference_coin_diameter_mm: COIN_DIAMETER_MM,
          coin_width_px: sample.coin.widthPx,
          coin_height_px: sample.coin.heightPx,
          formula: `27.0 / ((${sample.coin.widthPx} + ${sample.coin.heightPx}) / 2)`,
          coin_diameter_px: sample.coin.diameterPx,
          mm_per_pixel: sample.coin.mmPerPixel,
        },
      },
      {
        num: 5,
        label: 'Hull Sizing & Crop',
        short: 'OpenCV',
        color: '#06B6D4',
        file: 'main.py · crop_onion()',
        desc: `Computes cv2.convexHull max pairwise distance × mm_per_pixel for diameter_mm, boundingRect for width/height, and saves padded (${CROP_PADDING_PX}px) JPEGs.`,
        payload: {
          sample_onion_id: first.onion.id,
          crop_padding_px: CROP_PADDING_PX,
          diameter_mm: first.onion.diameterMm,
          width_mm: first.onion.widthMm,
          height_mm: first.onion.heightMm,
          bbox_scaled: first.onion.bbox,
          crop_box_scaled: first.onion.cropBox,
          crop_url: `/inspection-crops/inspection_<hex>_onion_${first.onion.id}.jpg`,
        },
      },
      {
        num: 6,
        label: 'Model 2 · Defects',
        short: 'EfficientNet-B0',
        color: '#EC4899',
        file: 'services/model2_service.py · predict_defects()',
        desc: 'Resizes each crop to 224×224, applies ImageNet normalization, runs torch.sigmoid(outputs), and thresholds 6 defects at 0.50.',
        payload: {
          model: 'model/model2/best.pt (15.61 MiB, weights protected)',
          transform: 'Resize(224,224) -> ToTensor -> Normalize(ImageNet)',
          sample_onion_id: first.onion.id,
          probabilities: first.onion.probabilities,
          classification: first.classification,
          defects_above_0_50: first.defects,
        },
      },
      {
        num: 7,
        label: 'Grading Engine',
        short: 'grade_onion()',
        color: '#73C943',
        file: 'services/grading_service.py',
        desc: 'Priority: 1) REJECT (Rotten, Cut/Crack, Sprouted ≥ 0.50) → 2) Grade A (45.0–65.0 mm, 0 flaws) → 3) Grade URS (minor flaws; bounds TODO).',
        payload: {
          sample_onion_id: first.onion.id,
          onion_grade: first.grade,
          onion_reason: first.reason,
          batch_final_grade: summary.finalGrade,
          grade_counts: summary.gradeCounts,
          grade_percentages: summary.gradePercentages,
          defect_summary: summary.defectSummary,
        },
      },
      {
        num: 8,
        label: 'Supabase Persist',
        short: 'DB + Bucket',
        color: '#3ECF8E',
        file: 'database.py',
        desc: 'Generates PYAZ-XXXXXX batch code, uploads original photo to inspection-images bucket, and inserts relational rows across 4 tables.',
        payload: {
          batch_code: sample.batchCode,
          storage_bucket: 'inspection-images (public URL)',
          tables_written: ['batches', 'inspections', 'detected_onions', 'onion_defects'],
          note: 'detection_confidence is currently written as None in main.py',
          cascade_delete: 'DELETE /inspections/{id} cascades children',
        },
      },
      {
        num: 9,
        label: 'JSON Response',
        short: 'HTTP 200',
        color: '#73C943',
        file: 'main.py · return payload',
        desc: 'Returns structured totals, calibration scale, per-onion masks/crops/probabilities, batch summary percentages, and defect counts.',
        payload: {
          success: true,
          user_profile_id: '<profile_id>',
          total_onions: summary.totalOnions,
          measurement: { reference_coin_diameter_mm: 27.0, mm_per_pixel: sample.coin.mmPerPixel },
          summary: {
            grade_a: summary.gradeCounts['Grade A'],
            grade_urs: summary.gradeCounts['Grade URS'],
            rejected: summary.gradeCounts['REJECT'],
            grade_a_percentage: summary.gradePercentages['Grade A'],
            grade_urs_percentage: summary.gradePercentages['Grade URS'],
            rejected_percentage: summary.gradePercentages['REJECT'],
          },
          defect_summary: summary.defectSummary,
        },
      },
    ];
  };

  const draw = () => {
    const sample = samples[sampleIdx];
    const stages = buildStages(sample);
    const current = stages[activeStage];
    const groups = ['All', 'Vision & Grading', 'Auth & Profiles', 'History', 'Health'];
    const filteredEndpoints =
      apiFilter === 'All' ? ENDPOINTS : ENDPOINTS.filter((e) => e.group === apiFilter);

    host.innerHTML = `
      <div class="pl-backend-grid">
        <section class="pl-surface-card">
          <div class="pl-section-head">
            <div>
              <h3>Live Request Simulator · <code>POST /analyze</code></h3>
              <p>Pick a real verified sample batch and watch the exact backend execution order from <code>main.py</code> step by step.</p>
            </div>
            <div class="pl-sim-controls">
              <select class="pl-select" id="pl-be-sample" aria-label="Select sample batch">
                ${samples
                  .map((s, i) => `<option value="${i}" ${i === sampleIdx ? 'selected' : ''}>${s.label} (${s.onions.length})</option>`)
                  .join('')}
              </select>
              <button type="button" class="pl-btn pl-btn--green" id="pl-be-run">${running ? 'Running…' : `${plIcons.play} Run Sample Inspection`}</button>
            </div>
          </div>

          <div class="pl-pipe-track" role="tablist" aria-label="Backend execution stages">
            ${stages
              .map(
                (st, i) => `
                <button type="button" class="pl-pipe-step ${i === activeStage ? 'is-active' : ''} ${i < activeStage ? 'is-done' : ''}" data-stage="${i}" style="--st-color:${st.color}">
                  <span class="pl-step-num">${st.num}</span>
                  <strong>${st.label}</strong>
                  <small>${st.short}</small>
                </button>`,
              )
              .join('')}
          </div>

          <div class="pl-pipe-inspector">
            <div class="pl-pipe-meta">
              <div class="pl-pipe-badge" style="background:${current.color}22;color:${current.color === '#73C943' ? '#2F6E14' : '#3B123A'}">
                Stage ${current.num} / 9 · ${current.file}
              </div>
              <h4>${current.label}</h4>
              <p>${current.desc}</p>
              <div class="pl-pipe-thumb-row">
                <img src="${sample.image}" alt="${sample.label}" class="pl-pipe-src-thumb">
                ${
                  current.num >= 5 && sample.onions[0]?.cropImage
                    ? `<span class="pl-pipe-arrow">→</span><img src="${sample.onions[0].cropImage}" alt="Padded crop of onion #1" class="pl-pipe-crop-thumb">`
                    : ''
                }
                <div class="pl-pipe-step-btns">
                  <button type="button" class="pl-mini-btn" id="pl-be-prev" ${activeStage === 0 ? 'disabled' : ''}>← Prev</button>
                  <button type="button" class="pl-mini-btn" id="pl-be-next" ${activeStage === stages.length - 1 ? 'disabled' : ''}>Next →</button>
                </div>
              </div>
            </div>
            <div class="pl-json-box">
              <div class="pl-json-head"><span>Verified Stage Payload (Redacted Safe View)</span><small>${sample.batchCode}</small></div>
              <pre><code>${JSON.stringify(current.payload, null, 2)}</code></pre>
            </div>
          </div>
        </section>

        <section class="pl-surface-card">
          <div class="pl-section-head">
            <div>
              <h3>API Surface (13 FastAPI Endpoints)</h3>
              <p>Exact routes verified from <code>backend/main.py</code>. Private hosts, secrets, and keys are omitted.</p>
            </div>
            <div class="pl-chip-row" role="tablist">
              ${groups
                .map(
                  (g) => `<button type="button" class="pl-filter-chip ${apiFilter === g ? 'is-active' : ''}" data-grp="${g}">${g}</button>`,
                )
                .join('')}
            </div>
          </div>
          <div class="pl-ep-list">
            ${filteredEndpoints
              .map(
                (e) => `
                <div class="pl-ep-row">
                  <span class="pl-method pl-method--${e.method.toLowerCase()}">${e.method}</span>
                  <code class="pl-ep-path">${e.path}</code>
                  <span class="pl-ep-auth ${e.auth === 'Bearer Firebase' ? 'is-lock' : e.auth === 'Dev OTP' ? 'is-dev' : ''}">${e.auth}</span>
                  <span class="pl-ep-desc">${e.summary}</span>
                  <small class="pl-ep-codes">${e.statuses}</small>
                </div>`,
              )
              .join('')}
          </div>
        </section>

        <section class="pl-backend-bottom">
          <div class="pl-surface-card">
            <div class="pl-section-head">
              <div>
                <h3>Supabase Schema (5 Tables)</h3>
                <p>Relational persistence with <code>ON DELETE CASCADE</code> cleanup + Storage bucket <code>inspection-images</code>.</p>
              </div>
            </div>
            <div class="pl-erd-grid">
              ${DB_TABLES.map(
                (t) => `
                <div class="pl-erd-card">
                  <div class="pl-erd-head">${plIcons.database}<strong>${t.name}</strong></div>
                  <ul>
                    <li><span class="pl-pk">PK</span> ${t.pk}</li>
                    ${t.cols.map((c) => `<li>${c}</li>`).join('')}
                  </ul>
                </div>`,
              ).join('')}
            </div>
          </div>

          <div class="pl-surface-card">
            <h3>Honest Engineering Notes from Source Audit</h3>
            <ul class="pl-audit-list">
              <li><strong>Android vs. Backend size copy mismatch:</strong> <code>InspectionResultScreen.kt</code> displays chips saying <em>Grade A: ≥50mm</em> / <em>URS: 40–50mm</em>, whereas <code>grading_service.py</code> actually enforces <strong>45.0–65.0 mm</strong> for Grade A and placeholder <code>0.0–1000.0 mm</code> (<code># TODO</code>) for URS.</li>
              <li><strong>Batch <code>final_grade</code> heuristic:</strong> <code>main.py</code> sets the batch header to <code>Grade A</code> if <em>any</em> onion is Grade A, else <code>Grade URS</code> if any is URS, else <code>REJECT</code>.</li>
              <li><strong>Minor cleanup opportunities:</strong> <code>detection_confidence</code> is saved as <code>None</code> in <code>detected_onions</code> even though Model 1 returns it, and <code>update_user_profile()</code> is defined twice identically in <code>database.py</code>.</li>
              <li><strong>Deployment &amp; CORS:</strong> Backend runs on Uvicorn with CORS restricted to localhost dev origins; the Vercel web portal proxies requests server-side via <code>/api/backend/*</code>.</li>
              <li><strong>Development OTP routes:</strong> <code>/auth/send-otp</code> stores SHA-256 hashed 6-digit codes in memory (5-min TTL, 5 max attempts) and returns <code>dev_otp</code> strictly for dev testing alongside Firebase Auth.</li>
            </ul>
          </div>
        </section>
      </div>
    `;

    host.querySelector<HTMLSelectElement>('#pl-be-sample')!.onchange = (ev) => {
      stopRun();
      sampleIdx = Number((ev.target as HTMLSelectElement).value);
      activeStage = 0;
      draw();
    };
    host.querySelector<HTMLButtonElement>('#pl-be-run')!.onclick = () => {
      stopRun();
      activeStage = 0;
      running = true;
      draw();
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      timer = window.setInterval(() => {
        if (activeStage >= stages.length - 1) {
          stopRun();
          draw();
          return;
        }
        activeStage += 1;
        draw();
      }, reduced ? 200 : 1050);
    };
    host.querySelectorAll<HTMLButtonElement>('[data-stage]').forEach((btn) => {
      btn.onclick = () => {
        stopRun();
        activeStage = Number(btn.dataset.stage);
        draw();
      };
    });
    host.querySelector<HTMLButtonElement>('#pl-be-prev')?.addEventListener('click', () => {
      stopRun();
      activeStage = Math.max(0, activeStage - 1);
      draw();
    });
    host.querySelector<HTMLButtonElement>('#pl-be-next')?.addEventListener('click', () => {
      stopRun();
      activeStage = Math.min(stages.length - 1, activeStage + 1);
      draw();
    });
    host.querySelectorAll<HTMLButtonElement>('[data-grp]').forEach((btn) => {
      btn.onclick = () => {
        apiFilter = btn.dataset.grp!;
        draw();
      };
    });
  };

  draw();
  return stopRun;
}
