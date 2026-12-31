import './about.css';
import { github, githubUrl, leetcode, leetcodeUrl } from './data/profiles';
import {
  type GitHubActivity,
  type LeetCodeStats,
  difficultyStyles,
  ABOUT_PROFILE,
  type ContributionDay,
  type DifficultyStat,
} from './data/about';

const SVG_NS = 'http://www.w3.org/2000/svg';

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function svgEl<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number> = {}
): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  return node;
}

function externalArrowSvg(): SVGSVGElement {
  const svg = svgEl('svg', { viewBox: '0 0 16 16', 'aria-hidden': 'true' });
  svg.append(svgEl('path', { d: 'M5 11L11 5M6 5h5v5' }));
  return svg;
}

function buildProfileCard(): HTMLElement {
  const card = el('article', 'about-card about-card--profile');
  card.setAttribute('aria-label', 'Profile and education');

  if (ABOUT_PROFILE.isSample) {
    card.append(el('span', 'about-tape', 'Sample data'));
  }

  const head = el('div', 'about-profile-head');
  const photo = el('img', 'about-photo');
  photo.src = '/assets/avatar_original.png';
  photo.alt = '';
  photo.loading = 'lazy';
  photo.decoding = 'async';

  const nameGroup = el('div', 'about-name-group');
  nameGroup.append(
    el('h3', 'about-name', ABOUT_PROFILE.name),
    el('p', 'about-role', `${ABOUT_PROFILE.role} · ${ABOUT_PROFILE.location}`)
  );
  head.append(photo, nameGroup);

  const bio = el('p', 'about-bio', ABOUT_PROFILE.bio);

  const tags = el('ul', 'about-tags');
  tags.setAttribute('aria-label', 'Focus areas');
  ABOUT_PROFILE.tags.forEach((tag) => tags.append(el('li', undefined, tag)));

  const eduHead = el('h4', 'about-subhead');
  const capIcon = svgEl('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' });
  capIcon.append(
    svgEl('path', { d: 'M2 10l10-5 10 5-10 5z' }),
    svgEl('path', { d: 'M6 12.2v4.3c0 1.8 2.7 3 6 3s6-1.2 6-3v-4.3' }),
    svgEl('path', { d: 'M22 10v5' })
  );
  eduHead.append(capIcon, document.createTextNode('Education'));

  const eduList = el('ul', 'about-edu');
  for (const entry of ABOUT_PROFILE.education) {
    const item = el('li');
    const dot = el('span', 'about-edu-dot');
    dot.setAttribute('aria-hidden', 'true');
    dot.style.setProperty('--dot', entry.accent);

    const copy = el('div');
    copy.append(
      el('p', 'about-edu-degree', entry.degree),
      el('p', 'about-edu-meta', entry.school),
      el('p', 'about-edu-meta', `${entry.period} · ${entry.detail}`)
    );
    item.append(dot, copy);
    eduList.append(item);
  }

  card.append(head, bio, tags, eduHead, eduList);
  return card;
}

const loading = 'Loading activity…';

function pending(card: HTMLElement, head: HTMLElement, message: string) {
  card.append(head, el('p', 'about-card-sub', message));
  return card;
}

function mountStats<T extends { updatedAt: number }>(
  parent: HTMLElement, name: string, build: (stats?: T, message?: string) => HTMLElement
) {
  let card = build();
  let updatedAt = 0;
  parent.append(card);
  async function refresh() {
    try {
      const response = await fetch('/api/profiles/' + name, { signal: AbortSignal.timeout(15000) });
      if (!response.ok) throw new Error('Activity unavailable');
      const stats: T = await response.json();
      if (stats.updatedAt !== updatedAt) {
        const next = build(stats);
        const scroll = next.querySelector('.gh-scroll');
        const previous = card.querySelector('.gh-scroll');
        card.replaceWith(next);
        card = next;
        if (scroll) scroll.scrollLeft = previous?.scrollLeft ?? scroll.scrollWidth;
        updatedAt = stats.updatedAt;
      }
    } catch {
      if (!updatedAt) {
        const fallback = build(undefined, 'Activity is temporarily unavailable. Visit my profile for updates.');
        card.replaceWith(fallback);
        card = fallback;
      }
    }
    if (updatedAt && Date.now() - updatedAt > 30 * 60_000) {
      const sub = card.querySelector('.about-card-sub')!;
      if (!sub.querySelector('time')) {
        sub.append(el('time', undefined, ' · Last updated ' + new Date(updatedAt).toLocaleString()));
      }
    }
    if (card.isConnected) window.setTimeout(refresh, updatedAt ? 300_000 : 60_000);
  }
  void refresh();
}

function buildLeetCodeCard(stats?: LeetCodeStats, message = loading): HTMLElement {
  const card = el('article', 'about-card about-card--leetcode');
  card.setAttribute('aria-label', 'LeetCode stats');

  const head = el('div', 'about-card-head');
  const titleRow = el('div', 'about-card-title-row');
  const iconBox = el('div', 'about-card-icon');
  iconBox.setAttribute('aria-hidden', 'true');
  const lcSvg = svgEl('svg', { viewBox: '0 0 24 24' });
  lcSvg.append(
    svgEl('path', { d: 'M9 7.5 4.5 12 9 16.5' }),
    svgEl('path', { d: 'M15 7.5 19.5 12 15 16.5' }),
    svgEl('path', { d: 'M13.2 5.8 10.8 18.2' })
  );
  iconBox.append(lcSvg);

  const titleCopy = el('div');
  titleCopy.append(
    el('h3', 'about-card-title', 'LeetCode'),
    el('p', 'about-card-sub', `@${leetcode}`)
  );
  titleRow.append(iconBox, titleCopy);

  const link = el('a', 'about-ext-link', 'Profile');
  link.href = leetcodeUrl;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.append(externalArrowSvg());
  head.append(titleRow, link);

  if (!stats) return pending(card, head, message);
  const difficulties = difficultyStyles.map((style, i) => ({ ...style, ...stats.difficulties[i] }));
  const totalSolved = difficulties.reduce((sum, d) => sum + d.solved, 0);

  // Tactile clay donut/pie chart
  const donutWrap = el('div', 'lc-donut-wrap');
  const svg = svgEl('svg', {
    viewBox: '0 0 200 200',
    class: 'lc-donut-svg',
    role: 'img',
    'aria-label': `LeetCode pie chart: ${totalSolved} solved (${difficulties.map((d) => `${d.solved} ${d.label}`).join(', ')})`,
  });

  const cx = 100;
  const cy = 100;
  const r = 74;
  const circ = 2 * Math.PI * r;
  const strokeW = 26;
  // Reserve every gap first. A small slice can be shorter than its round
  // caps, so scale the remaining strokes to fit the ring after clamping.
  const slices = difficulties.filter(stat => stat.solved > 0);
  const gapPx = slices.length > 1 ? strokeW + 9 : 0;
  const available = circ - slices.length * gapPx;
  const lengths = slices.map(stat => Math.max(4, circ * stat.solved / totalSolved - gapPx));
  const lengthSum = lengths.reduce((sum, length) => sum + length, 0);

  // Recessed cream-sky track ring beneath the slices
  svg.append(
    svgEl('circle', {
      cx,
      cy,
      r,
      fill: 'none',
      stroke: '#e3f0f9',
      'stroke-width': strokeW + 4,
    })
  );

  const centerNum = el('span', 'lc-center-num', String(totalSolved));
  const centerLabel = el('span', 'lc-center-label', 'solved');
  const center = el('div', 'lc-donut-center');
  center.append(centerNum, centerLabel);

  const sliceMap = new Map<DifficultyStat['id'], SVGCircleElement>();
  const btnMap = new Map<DifficultyStat['id'], HTMLButtonElement>();
  let hoveredId: DifficultyStat['id'] | null = null;
  let lockedId: DifficultyStat['id'] | null = null;

  function renderActive() {
    const id = hoveredId ?? lockedId;
    svg.classList.toggle('has-active', id !== null);
    sliceMap.forEach((circle, key) => {
      const active = key === id;
      circle.classList.toggle('is-active', active);
      circle.setAttribute('stroke-width', active ? String(strokeW + 5) : String(strokeW));
    });
    btnMap.forEach((btn, key) => {
      const active = key === id;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(key === lockedId));
    });

    if (id === null) {
      centerNum.textContent = String(totalSolved);
      centerLabel.textContent = 'solved';
      return;
    }
    const stat = difficulties.find((d) => d.id === id);
    if (stat) {
      const pct = ((stat.solved / Math.max(1, totalSolved)) * 100).toFixed(0);
      centerNum.textContent = String(stat.solved);
      centerLabel.textContent = `${stat.label} · ${pct}%`;
    }
  }

  function bindInteractive(elNode: Element, id: DifficultyStat['id']) {
    elNode.addEventListener('pointerenter', () => {
      hoveredId = id;
      renderActive();
    });
    elNode.addEventListener('pointerleave', () => {
      if (hoveredId === id) hoveredId = null;
      renderActive();
    });
    elNode.addEventListener('focus', () => {
      hoveredId = id;
      renderActive();
    });
    elNode.addEventListener('blur', () => {
      if (hoveredId === id) hoveredId = null;
      renderActive();
    });
    elNode.addEventListener('click', () => {
      lockedId = lockedId === id ? null : id;
      hoveredId = lockedId;
      renderActive();
    });
  }

  // Wrap slices in an SVG group rotated -90deg around (100, 100) so CSS never overrides the pivot.
  const sliceGroup = svgEl('g', { transform: `rotate(-90 ${cx} ${cy})` });
  let offset = 0;
  for (const [index, stat] of slices.entries()) {
    const segLen = available * (lengths[index] / lengthSum);
    const circle = svgEl('circle', {
      cx,
      cy,
      r,
      fill: 'none',
      stroke: stat.color,
      'stroke-width': strokeW,
      'stroke-linecap': 'round',
      'stroke-dasharray': `${segLen} ${circ - segLen}`,
      'stroke-dashoffset': -(offset + gapPx * 0.5),
      class: 'lc-slice',
      tabindex: 0,
      role: 'button',
      'aria-label': `${stat.label}: ${stat.solved} of ${stat.total} solved`,
    });
    bindInteractive(circle, stat.id);
    circle.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        lockedId = lockedId === stat.id ? null : stat.id;
        hoveredId = lockedId;
        renderActive();
      }
    });
    sliceMap.set(stat.id, circle);
    sliceGroup.append(circle);
    offset += segLen + gapPx;
  }
  svg.append(sliceGroup);

  donutWrap.append(svg, center);

  const legend = el('ul', 'lc-legend');
  for (const stat of difficulties) {
    const li = el('li');
    const btn = el('button', 'lc-legend-btn');
    btn.type = 'button';
    btn.setAttribute('aria-pressed', 'false');
    btn.style.setProperty('--tint', stat.tint);
    btn.style.setProperty('--dot', stat.color);
    btn.style.setProperty('--lip', stat.lip);

    const swatch = el('span', 'lc-swatch');
    swatch.setAttribute('aria-hidden', 'true');
    const name = el('span', undefined, stat.label);

    const track = el('span', 'lc-bar-track');
    track.setAttribute('aria-hidden', 'true');
    const fill = el('span', 'lc-bar-fill');
    fill.style.setProperty('--pct', `${Math.min(100, (stat.solved / stat.total) * 100).toFixed(1)}%`);
    track.append(fill);

    const count = el('span', 'lc-count', `${stat.solved}/${stat.total}`);
    btn.append(swatch, name, track, count);
    bindInteractive(btn, stat.id);

    btnMap.set(stat.id, btn);
    li.append(btn);
    legend.append(li);
  }

  const body = el('div', 'lc-body');
  body.append(donutWrap, legend);

  const meta = el('div', 'lc-meta');
  const makePill = (label: string, value: string) => {
    const pill = el('span', 'lc-pill');
    pill.append(document.createTextNode(`${label} `), el('strong', undefined, value));
    return pill;
  };
  meta.append(
    makePill('Rank', '#' + stats.ranking.toLocaleString('en-US')),
    makePill('Max streak', `${stats.streakDays}d`),
    makePill('Accept', stats.acceptance)
  );

  card.append(head, body, meta);
  return card;
}

function buildGitHubCard(stats?: GitHubActivity, message = loading): HTMLElement {
  const card = el('article', 'about-card about-card--wide about-card--github');
  card.setAttribute('aria-label', 'GitHub contribution heatmap');

  const head = el('div', 'about-card-head');
  const titleRow = el('div', 'about-card-title-row');
  const iconBox = el('div', 'about-card-icon');
  iconBox.setAttribute('aria-hidden', 'true');
  iconBox.style.setProperty('--icon-bg', '#dcf5e7');
  iconBox.style.setProperty('--icon-lip', '#a8debf');
  iconBox.style.setProperty('--icon-ink', '#185c3d');

  const ghSvg = svgEl('svg', { viewBox: '0 0 24 24' });
  ghSvg.append(
    svgEl('path', {
      d: 'M9 19c-4.3 1.4-4.3-2.5-6-3m12 5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12.3 12.3 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21',
    })
  );
  iconBox.append(ghSvg);

  const titleCopy = el('div');
  titleCopy.append(
    el('h3', 'about-card-title', 'GitHub Activity'),
    el('p', 'about-card-sub', `@${github}`)
  );
  titleRow.append(iconBox, titleCopy);

  const right = el('div', 'gh-head-right');
  const makeStat = (label: string, value: string, sky = false) => {
    const pill = el('span', sky ? 'gh-stat-pill gh-stat-pill--sky' : 'gh-stat-pill');
    pill.append(el('strong', undefined, value), document.createTextNode(` ${label}`));
    return pill;
  };
  const link = el('a', 'about-ext-link', 'GitHub');
  link.href = githubUrl;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.append(externalArrowSvg());

  if (!stats) {
    head.append(titleRow, link);
    return pending(card, head, message);
  }
  right.append(
    makeStat('contributions', stats.totalContributions.toLocaleString()),
    makeStat('longest streak', `${stats.longestStreak}d`, true),
    makeStat('repos', String(stats.repos), true),
    makeStat('stars', String(stats.stars), true),
    link
  );
  head.append(titleRow, right);

  const scroll = el('div', 'gh-scroll');
  const board = el('div', 'gh-board');

  const months = el('div', 'gh-months');
  months.setAttribute('aria-hidden', 'true');
  const firstRow = new Date(stats.days[0].dateIso).getUTCDay();
  const weeks = Math.ceil((firstRow + stats.days.length) / 7);
  board.style.setProperty('--weeks', String(weeks));
  stats.days.forEach((day, i) => {
    if (!day.dateIso.endsWith('-01')) return;
    const column = Math.floor((firstRow + i) / 7);
    if (column >= weeks - 1) return;
    const label = new Date(day.dateIso).toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' });
    const span = el('span', undefined, label);
    span.style.gridColumn = String(column + 1);
    months.append(span);
  });

  const weekdays = el('div', 'gh-weekdays');
  weekdays.setAttribute('aria-hidden', 'true');
  ['', 'Mon', '', 'Wed', '', 'Fri', ''].forEach((label) => {
    weekdays.append(el('span', undefined, label));
  });

  const grid = el('div', 'gh-grid');
  grid.setAttribute('role', 'grid');
  grid.setAttribute('aria-label', 'Weekly GitHub contribution grid');

  const readout = el('p', 'gh-readout');
  readout.setAttribute('aria-live', 'polite');

  const total = stats.totalContributions.toLocaleString();
  function showDefaultReadout() {
    readout.textContent = '';
    readout.append(
      el('strong', undefined, `${total} contributions`),
      document.createTextNode(' in the last year · hover or tap any tile to inspect')
    );
  }

  function showDayReadout(day: ContributionDay, label: string) {
    const word = day.count === 1 ? 'contribution' : 'contributions';
    readout.textContent = '';
    readout.append(
      el('strong', undefined, `${day.count} ${word}`),
      document.createTextNode(` on ${label}`)
    );
  }

  let selectedCell: HTMLButtonElement | null = null;
  const dates = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' });
  for (const day of stats.days) {
    const label = dates.format(new Date(day.dateIso));
    const cell = el('button', 'gh-cell');
    if (!grid.childElementCount) cell.style.gridRow = String(firstRow + 1);
    cell.type = 'button';
    cell.dataset.level = String(day.level);
    cell.setAttribute('aria-label', `${day.count} contributions on ${label}`);

    cell.addEventListener('pointerenter', () => showDayReadout(day, label));
    cell.addEventListener('focus', () => showDayReadout(day, label));
    cell.addEventListener('pointerleave', () => {
      if (!selectedCell) showDefaultReadout();
    });
    cell.addEventListener('blur', () => {
      if (!selectedCell) showDefaultReadout();
    });
    cell.addEventListener('click', () => {
      if (selectedCell === cell) {
        cell.classList.remove('is-selected');
        selectedCell = null;
        showDefaultReadout();
      } else {
        selectedCell?.classList.remove('is-selected');
        cell.classList.add('is-selected');
        selectedCell = cell;
        showDayReadout(day, label);
      }
    });

    grid.append(cell);
  }

  showDefaultReadout();
  board.append(months, weekdays, grid);
  scroll.append(board);

  const footer = el('div', 'gh-footer');
  const legend = el('div', 'gh-legend');
  legend.setAttribute('aria-hidden', 'true');
  legend.append(el('span', undefined, 'Less'));
  [0, 1, 2, 3, 4].forEach((level) => {
    const sw = el('span', 'gh-legend-swatch');
    sw.style.setProperty('--swatch', `var(--lvl-${level})`);
    legend.append(sw);
  });
  legend.append(el('span', undefined, 'More'));
  footer.append(readout, legend);

  card.append(head, scroll, footer);
  return card;
}

export function mountAbout(section: HTMLElement): void {
  const inner = el('div', 'about-inner');
  let title = section.querySelector<HTMLElement>('#about-title');
  if (!title) {
    title = el('h2');
    title.id = 'about-title';
    title.append(document.createTextNode('About '), el('span', undefined, 'me'));
  }

  const bento = el('div', 'about-bento');
  bento.append(buildProfileCard());
  mountStats(bento, 'leetcode', buildLeetCodeCard);
  mountStats(bento, 'github', buildGitHubCard);
  inner.append(title, bento);
  section.replaceChildren(inner);
}
