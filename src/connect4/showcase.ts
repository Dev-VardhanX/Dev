import './showcase.css';

interface ShotItem {
  src: string;
  label: string;
  caption: string;
  isPortrait?: boolean;
}

const SHOTS: ShotItem[] = [
  {
    src: '/projects/connect4/shot-active.webp',
    label: 'Active Match',
    caption: 'Live 2-player turn with hover arrow indicator, glowing column preview, and Red vs Yellow scoreboard.',
  },
  {
    src: '/projects/connect4/shot-lobby.webp',
    label: 'Neon Lobby',
    caption: 'Glassmorphic lobby to host a secret 5-character room or join an existing match.',
  },
  {
    src: '/projects/connect4/shot-winning-board.webp',
    label: 'Winning Line',
    caption: 'Server-validated horizontal 4-in-a-row win highlighting the exact four pulsing chips.',
  },
  {
    src: '/projects/connect4/shot-victory.webp',
    label: 'Victory & Rematch',
    caption: 'End-of-match modal with real-time dual rematch consent badges (Red & Yellow checkmarks).',
  },
  {
    src: '/projects/connect4/shot-spectator.webp',
    label: 'Spectator Mode',
    caption: 'When a room already holds two players, extra visitors join live with the blue Spectating Match status.',
  },
  {
    src: '/projects/connect4/shot-tutorial.webp',
    label: 'How to Play',
    caption: 'First-visit tutorial overlay that buffers incoming Socket.IO events until dismissed.',
  },
  {
    src: '/projects/connect4/shot-mobile.webp',
    label: 'Mobile Arena',
    caption: 'Responsive 390×844 layout sized with dynamic viewport units to prevent vertical clipping.',
    isPortrait: true,
  },
];

const LIVE_URL = 'https://connect-4-ut2k.onrender.com/';
const GITHUB_URL = 'https://github.com/Dev-VardhanX/Connect-4';

export function mountConnect4Showcase(
  container: HTMLElement,
  opts: { onClose: () => void; onReplayIntro: () => void },
): () => void {
  let index = 0;
  let lightboxOpen = false;
  let dragStartX: number | null = null;

  container.innerHTML = `
    <div class="c4-root">
      <div class="c4-ambient" aria-hidden="true">
        <span class="c4-orb c4-orb--red"></span>
        <span class="c4-orb c4-orb--yellow"></span>
        <span class="c4-orb c4-orb--blue"></span>
        <span class="c4-grid-bg"></span>
      </div>

      <div class="c4-nav" role="navigation" aria-label="Connect 4 showcase controls">
        <button type="button" class="c4-nav-btn c4-back" autofocus>← Back to portfolio</button>
        <button type="button" class="c4-nav-btn c4-replay">Replay intro ↻</button>
      </div>

      <div class="c4-scroll">
        <section class="c4-hero">
          <div class="c4-gallery-col">
            <div class="c4-frame" tabindex="0" aria-label="Gameplay screenshots carousel">
              <div class="c4-frame-bar">
                <span class="c4-bar-dots" aria-hidden="true"><i></i><i></i><i></i></span>
                <span class="c4-bar-label" id="c4-shot-label"></span>
                <button type="button" class="c4-expand-btn" id="c4-expand" aria-label="Expand screenshot">⤢ Expand</button>
              </div>
              <div class="c4-viewport" id="c4-viewport">
                <img id="c4-active-img" src="${SHOTS[0].src}" alt="${SHOTS[0].label}">
              </div>
              <p class="c4-shot-cap" id="c4-shot-cap"></p>
            </div>

            <div class="c4-gallery-controls">
              <button type="button" class="c4-arrow-btn" id="c4-prev" aria-label="Previous screenshot">←</button>
              <div class="c4-dots" role="tablist" aria-label="Screenshot slides">
                ${SHOTS.map(
                  (s, i) => `<button type="button" role="tab" class="c4-dot ${i === 0 ? 'is-active' : ''}" data-slide="${i}" aria-label="${s.label}" aria-selected="${i === 0}"></button>`,
                ).join('')}
              </div>
              <button type="button" class="c4-arrow-btn" id="c4-next" aria-label="Next screenshot">→</button>
            </div>
          </div>

          <aside class="c4-meta-col">
            <div class="c4-brand-lockup">
              <img src="/projects/connect4/icon.svg" alt="" width="56" height="56">
              <div>
                <span class="c4-badge">WEB GAME · SOLO PROJECT</span>
                <h2 class="c4-title">CONNECT <span class="c4-neon-red">4</span></h2>
              </div>
            </div>
            <p class="c4-tagline">Realtime Neon Multiplayer Arena</p>
            <p class="c4-desc">
              A server-authoritative multiplayer Connect 4 built with Express and Socket.IO.
              Host a private 5-character room, invite a friend to play live, or drop in as a spectator—wrapped
              in glassmorphic neon visuals and hybrid Web Audio sound effects.
            </p>

            <div class="c4-cta-row">
              <a href="${LIVE_URL}" target="_blank" rel="noopener noreferrer" class="c4-btn-play">
                <span>▶</span> Play Game
              </a>
              <a href="${GITHUB_URL}" target="_blank" rel="noopener noreferrer" class="c4-btn-gh">
                GitHub ↗
              </a>
            </div>

            <div class="c4-spec-row">
              <span>6×7 Board</span>
              <span>Socket.IO Rooms</span>
              <span>Spectator Mode</span>
              <span>Rematch Sync</span>
            </div>
          </aside>
        </section>

        <section class="c4-info-grid">
          <article class="c4-info-card">
            <h3>About the Game</h3>
            <p>
              Connect 4 Multiplayer brings the classic two-player disc-dropping duel into the browser with real-time rooms.
              One player hosts a secret room code as <strong>Red</strong> and shares it with a friend who joins as <strong>Yellow</strong>.
              Any additional visitor entering the same code automatically watches in <strong>Spectator Mode</strong> without disturbing the match.
            </p>
            <p>
              After a win or draw, both players must opt in via the rematch modal before the server resets the grid—and if one player leaves, the other is promoted back to Host automatically.
            </p>
          </article>

          <article class="c4-info-card">
            <h3>How to Play</h3>
            <ul class="c4-how-list">
              <li><span class="c4-key">1</span><span>Create a room code (or paste a friend’s code) in the Neon Lobby.</span></li>
              <li><span class="c4-key">🖱</span><span>Hover any column (or tap on mobile) to aim your drop preview arrow.</span></li>
              <li><span class="c4-key">↓</span><span>Click to drop a chip—gravity places it in the lowest empty slot on the server.</span></li>
              <li><span class="c4-key">4</span><span>Align <strong>4 chips</strong> horizontally, vertically, or diagonally to win. Full board = Draw.</span></li>
            </ul>
            <div class="c4-mini-chips">
              <span class="c4-chip-demo is-r">Red · Host</span>
              <span class="c4-chip-demo is-y">Yellow · Guest</span>
              <span class="c4-chip-demo is-b">Spectator</span>
            </div>
          </article>

          <article class="c4-info-card">
            <h3>Behind the Build</h3>
            <ul class="c4-build-list">
              <li><strong>Authoritative server (<code>server.js</code>):</strong> Turn ownership, column bounds, row gravity, 4-direction win checks, and draw detection all run on Node/Socket.IO.</li>
              <li><strong>Anti-spam input locking:</strong> Client locks board clicks during row-scaled drop animations (<code>350–600 ms</code>) with a <code>1.5 s</code> safety recovery timeout.</li>
              <li><strong>Socket event buffering:</strong> Events arriving while the tutorial modal is open queue inside <code>socketEventBuffer</code> and replay once closed.</li>
              <li><strong>O(1) DOM cache &amp; GPU cleanup:</strong> Pre-caches <code>cellElements[6][7]</code> and strips <code>.drop-r*</code> classes after landing.</li>
              <li><strong>Hybrid SoundManager:</strong> Caches custom MP3 stings (start, win, lose, draw, invalid) alongside Web Audio API synthesized drop sweeps and bounce thuds.</li>
            </ul>
          </article>

          <article class="c4-info-card">
            <h3>Technologies &amp; Role</h3>
            <p class="c4-role-note"><strong>My Contribution:</strong> Solo developer — designed the neon glassmorphic UI, implemented the authoritative Express + Socket.IO server, client state sync, audio engine, and Render deployment.</p>
            <ul class="c4-tech-list">
              <li>JavaScript</li>
              <li>Node.js</li>
              <li>Express 5</li>
              <li>Socket.IO 4</li>
              <li>HTML5</li>
              <li>CSS3</li>
              <li>Web Audio API</li>
              <li>Render</li>
            </ul>
            <p class="c4-render-note">Note: Hosted on Render—first load may take a few seconds if the server spins up from idle.</p>
          </article>
        </section>
      </div>

      <div class="c4-lightbox" id="c4-lightbox" hidden role="dialog" aria-modal="true" aria-label="Expanded gameplay screenshot">
        <button type="button" class="c4-lb-close" id="c4-lb-close" aria-label="Close expanded view">✕</button>
        <button type="button" class="c4-lb-nav c4-lb-prev" id="c4-lb-prev" aria-label="Previous screenshot">←</button>
        <figure class="c4-lb-fig">
          <img id="c4-lb-img" src="" alt="">
          <figcaption id="c4-lb-cap"></figcaption>
        </figure>
        <button type="button" class="c4-lb-nav c4-lb-next" id="c4-lb-next" aria-label="Next screenshot">→</button>
      </div>
    </div>
  `;

  const imgEl = container.querySelector<HTMLImageElement>('#c4-active-img')!;
  const labelEl = container.querySelector<HTMLElement>('#c4-shot-label')!;
  const capEl = container.querySelector<HTMLElement>('#c4-shot-cap')!;
  const viewport = container.querySelector<HTMLElement>('#c4-viewport')!;
  const dots = Array.from(container.querySelectorAll<HTMLButtonElement>('[data-slide]'));
  const lightbox = container.querySelector<HTMLElement>('#c4-lightbox')!;
  const lbImg = container.querySelector<HTMLImageElement>('#c4-lb-img')!;
  const lbCap = container.querySelector<HTMLElement>('#c4-lb-cap')!;

  const updateSlide = (nextIdx: number) => {
    index = ((nextIdx % SHOTS.length) + SHOTS.length) % SHOTS.length;
    const shot = SHOTS[index];
    imgEl.src = shot.src;
    imgEl.alt = shot.label;
    imgEl.classList.toggle('is-portrait', Boolean(shot.isPortrait));
    labelEl.textContent = `${index + 1} / ${SHOTS.length} · ${shot.label}`;
    capEl.textContent = shot.caption;
    dots.forEach((d, i) => {
      d.classList.toggle('is-active', i === index);
      d.setAttribute('aria-selected', String(i === index));
    });
    if (lightboxOpen) {
      lbImg.src = shot.src;
      lbImg.alt = shot.label;
      lbCap.textContent = `${shot.label} — ${shot.caption}`;
    }
  };

  const setLightbox = (open: boolean) => {
    lightboxOpen = open;
    lightbox.hidden = !open;
    if (open) {
      updateSlide(index);
      container.querySelector<HTMLButtonElement>('#c4-lb-close')?.focus({ preventScroll: true });
    }
  };

  updateSlide(0);

  container.querySelector<HTMLButtonElement>('.c4-back')!.onclick = opts.onClose;
  container.querySelector<HTMLButtonElement>('.c4-replay')!.onclick = opts.onReplayIntro;
  container.querySelector<HTMLButtonElement>('#c4-prev')!.onclick = () => updateSlide(index - 1);
  container.querySelector<HTMLButtonElement>('#c4-next')!.onclick = () => updateSlide(index + 1);
  container.querySelector<HTMLButtonElement>('#c4-expand')!.onclick = () => setLightbox(true);
  imgEl.onclick = () => setLightbox(true);
  dots.forEach((d) => {
    d.onclick = () => updateSlide(Number(d.dataset.slide));
  });

  container.querySelector<HTMLButtonElement>('#c4-lb-close')!.onclick = () => setLightbox(false);
  container.querySelector<HTMLButtonElement>('#c4-lb-prev')!.onclick = () => updateSlide(index - 1);
  container.querySelector<HTMLButtonElement>('#c4-lb-next')!.onclick = () => updateSlide(index + 1);
  lightbox.addEventListener('click', (ev) => {
    if (ev.target === lightbox) setLightbox(false);
  });

  const onPointerDown = (ev: PointerEvent) => {
    dragStartX = ev.clientX;
  };
  const onPointerUp = (ev: PointerEvent) => {
    if (dragStartX === null) return;
    const dx = ev.clientX - dragStartX;
    dragStartX = null;
    if (Math.abs(dx) > 42) {
      updateSlide(dx < 0 ? index + 1 : index - 1);
    }
  };
  viewport.addEventListener('pointerdown', onPointerDown);
  viewport.addEventListener('pointerup', onPointerUp);

  const onKey = (ev: KeyboardEvent) => {
    if (ev.key === 'ArrowLeft') {
      ev.preventDefault();
      updateSlide(index - 1);
    } else if (ev.key === 'ArrowRight') {
      ev.preventDefault();
      updateSlide(index + 1);
    } else if (ev.key === 'Escape' && lightboxOpen) {
      ev.preventDefault();
      ev.stopPropagation();
      setLightbox(false);
    }
  };
  window.addEventListener('keydown', onKey, true);

  return () => {
    window.removeEventListener('keydown', onKey, true);
    viewport.removeEventListener('pointerdown', onPointerDown);
    viewport.removeEventListener('pointerup', onPointerUp);
  };
}
