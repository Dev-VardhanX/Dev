import './nav.css';

interface NavTarget {
  id: string;
  label: string;
  isHome?: boolean;
}

const NAV_TARGETS: readonly NavTarget[] = [
  { id: 'top', label: 'Home', isHome: true },
  { id: 'about', label: 'About' },
  { id: 'achievements', label: 'Awards' },
  { id: 'skills', label: 'Skills' },
  { id: 'projects', label: 'Projects' },
  { id: 'mark-wall', label: 'Wall' },
  { id: 'contact', label: 'Contact' },
] as const;

const SVG_NS = 'http://www.w3.org/2000/svg';

function homeIcon(): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const house = document.createElementNS(SVG_NS, 'path');
  house.setAttribute('d', 'M3.5 11.2 12 4l8.5 7.2M6 10.2V19a1.5 1.5 0 0 0 1.5 1.5h9A1.5 1.5 0 0 0 18 19v-8.8');
  svg.append(house);
  return svg;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function mountNav(): void {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const sections = NAV_TARGETS.map((t) => document.getElementById(t.id)).filter(
    (el): el is HTMLElement => el !== null
  );
  if (sections.length < 2) return;

  const nav = document.createElement('nav');
  nav.className = 'clay-nav';
  nav.setAttribute('aria-label', 'Page sections');

  const pill = document.createElement('div');
  pill.className = 'clay-nav-pill';

  const thumb = document.createElement('span');
  thumb.className = 'clay-nav-thumb';
  thumb.setAttribute('aria-hidden', 'true');
  pill.append(thumb);

  const linkMap = new Map<string, HTMLAnchorElement>();

  // Smooth custom rAF scroll state — prevents scroll-snap fighting and stops thumb ping-ponging.
  let animRaf = 0;
  let scrollLockTarget: string | null = null;
  let savedSnapType = '';

  function cancelSmoothScroll() {
    if (!animRaf && !scrollLockTarget) return;
    cancelAnimationFrame(animRaf);
    animRaf = 0;
    scrollLockTarget = null;
    document.documentElement.style.scrollSnapType = savedSnapType;
  }

  function computeTargetY(id: string): number | null {
    const maxTop = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    if (id === 'top') return 0;
    if (id === 'contact') return maxTop;

    const target = document.getElementById(id);
    if (!target) return null;

    // Land squarely on the first Projects showcase snap frame so cards + wordmark center nicely.
    if (id === 'projects') {
      const stage = target.querySelector<HTMLElement>('.showcase-stage');
      const stageH = stage ? stage.getBoundingClientRect().height : window.innerHeight;
      const centerOffset = Math.max(0, (window.innerHeight - stageH) / 2);
      return Math.min(maxTop, Math.max(0, target.getBoundingClientRect().top + window.scrollY - centerOffset));
    }

    // Keep section heading comfortably clear of the fixed pill (bottom edge ≈ 48px).
    const pillClearance = id === 'about' ? 36 : 48;
    return Math.min(maxTop, Math.max(0, target.getBoundingClientRect().top + window.scrollY - pillClearance));
  }

  function scrollToTarget(id: string) {
    cancelSmoothScroll();
    const destY = computeTargetY(id);
    if (destY === null) return;

    const startY = window.scrollY;
    const distance = destY - startY;

    if (reduced.matches || Math.abs(distance) < 2) {
      window.scrollTo({ top: destY, behavior: 'auto' });
      return;
    }

    scrollLockTarget = id;
    savedSnapType = document.documentElement.style.scrollSnapType;
    document.documentElement.style.scrollSnapType = 'none';

    const duration = Math.min(820, Math.max(380, 320 + Math.abs(distance) * 0.095));
    const startTime = performance.now();

    function step(now: number) {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = easeInOutCubic(progress);
      window.scrollTo({ top: startY + distance * eased, behavior: 'instant' });

      if (progress < 1) {
        animRaf = requestAnimationFrame(step);
      } else {
        animRaf = 0;
        scrollLockTarget = null;
        document.documentElement.style.scrollSnapType = savedSnapType;
      }
    }

    animRaf = requestAnimationFrame(step);
  }

  for (const item of NAV_TARGETS) {
    if (!document.getElementById(item.id)) continue;
    const link = document.createElement('a');
    link.href = `#${item.id}`;
    link.className = item.isHome ? 'clay-nav-link clay-nav-link--home' : 'clay-nav-link';
    if (item.isHome) {
      link.setAttribute('aria-label', item.label);
      link.title = item.label;
      link.append(homeIcon());
    } else {
      link.textContent = item.label;
    }

    link.addEventListener('click', (e) => {
      e.preventDefault();
      setActive(item.id);
      scrollToTarget(item.id);
    });

    linkMap.set(item.id, link);
    pill.append(link);
  }

  nav.append(pill);
  document.body.append(nav);

  let activeId = '';
  let thumbReady = false;

  function moveThumb(link: HTMLAnchorElement) {
    thumb.style.width = `${link.offsetWidth}px`;
    thumb.style.transform = `translate3d(${link.offsetLeft}px, 0, 0)`;
    if (!thumbReady) {
      thumb.classList.add('is-ready');
      thumbReady = true;
      // Enable smooth glide strictly after initial paint so the thumb never slides in from left: 0.
      requestAnimationFrame(() => thumb.classList.add('is-animated'));
    }
  }

  function setActive(id: string) {
    if (id === activeId) return;
    activeId = id;
    linkMap.forEach((link, key) => {
      if (key === id) {
        link.setAttribute('aria-current', 'true');
        moveThumb(link);
      } else {
        link.removeAttribute('aria-current');
      }
    });
  }

  function updateFromScroll() {
    if (scrollLockTarget) return;

    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    if (window.scrollY <= 8) {
      setActive('top');
      return;
    }
    if (window.scrollY >= maxScroll - 32 && linkMap.has('contact')) {
      setActive('contact');
      return;
    }

    const probeY = window.scrollY + window.innerHeight * 0.36;
    let current = sections[0].id;
    for (const section of sections) {
      const top = section.getBoundingClientRect().top + window.scrollY;
      if (top <= probeY) {
        current = section.id;
      } else {
        break;
      }
    }
    setActive(current);
  }

  let raf = 0;
  function scheduleUpdate() {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      updateFromScroll();
    });
  }

  // Real user input immediately takes over scrolling cleanly.
  window.addEventListener('wheel', cancelSmoothScroll, { passive: true });
  window.addEventListener('touchstart', cancelSmoothScroll, { passive: true });
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(e.key)) {
      cancelSmoothScroll();
    }
  });
  window.addEventListener('scroll', scheduleUpdate, { passive: true });
  window.addEventListener('resize', () => {
    cancelSmoothScroll();
    scheduleUpdate();
    const activeLink = linkMap.get(activeId);
    if (activeLink) moveThumb(activeLink);
  });

  // Re-sync thumb size once Fredoka finishes loading (without sliding lag).
  document.fonts?.ready.then(() => {
    const activeLink = linkMap.get(activeId);
    if (activeLink) moveThumb(activeLink);
  });

  updateFromScroll();
}
