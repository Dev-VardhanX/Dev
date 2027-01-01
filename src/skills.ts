import './skills.css';
import { skills } from './data/skills';
import { mountSkillBoardDraw, type PencilDrawBridge } from './skillsBoardDraw';

export function mountSkills(section: HTMLElement): PencilDrawBridge {
  const buttons = section.querySelectorAll<HTMLButtonElement>('[data-category]');
  const board = section.querySelector<HTMLElement>('.skill-board')!;
  const list = board.querySelector<HTMLUListElement>('#skills-list')!;
  const tape = board.querySelector<HTMLElement>('.skill-tape')!;
  const releases = board.querySelector<HTMLElement>('.android-releases')!;

  function select(button: HTMLButtonElement) {
    const category = button.dataset.category!;
    buttons.forEach(option => option.setAttribute('aria-pressed', String(option === button)));
    const template = board.querySelector<HTMLTemplateElement>(`#${category}-note`);
    tape.hidden = !template;
    tape.textContent = category === 'ai' ? 'Currently learning' : 'Built with AI';
    list.classList.toggle('has-note', !!template);
    const label = button.textContent!.trim();
    list.setAttribute('aria-label', template ? `${label} · ${tape.textContent}` : label);
    list.classList.toggle('is-languages', category === 'languages');
    list.classList.toggle('is-tools', category === 'tools');
    releases.hidden = category !== 'android';
    const tiles = skills[category].map(([label, icon, color], index) => {
      const tile = document.createElement('li');
      tile.style.animationDelay = index * 35 + 'ms';
      if (typeof icon === 'string') {
        const image = document.createElement('img');
        image.src = icon;
        image.alt = '';
        image.draggable = false;
        tile.append(image, label);
        return tile;
      }
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('aria-hidden', 'true');
      const path = document.createElementNS(svg.namespaceURI, 'path');
      path.setAttribute('d', icon.path);
      path.setAttribute('fill', color ?? '#' + icon.hex);
      svg.append(path);
      tile.append(svg, label);
      return tile;
    });
    if (template) {
      const note = document.createElement('li');
      note.className = 'skill-note';
      note.append(template.content.cloneNode(true));
      tiles.push(note);
    }
    list.replaceChildren(...tiles);
  }

  buttons.forEach(button => {
    button.addEventListener('click', () => {
      if (button.getAttribute('aria-pressed') !== 'true') select(button);
    });
  });
  select(buttons[0]);

  return mountSkillBoardDraw(board, list);
}
