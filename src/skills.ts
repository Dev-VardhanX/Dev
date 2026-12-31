import './skills.css';
import { sampleSkills } from './data/skills';
import { mountSkillBoardDraw, type PencilDrawBridge } from './skillsBoardDraw';

export function mountSkills(section: HTMLElement): PencilDrawBridge {
  const buttons = section.querySelectorAll<HTMLButtonElement>('[data-category]');
  const board = section.querySelector<HTMLElement>('.skill-board')!;
  const list = section.querySelector('ul')!;

  function select(button: HTMLButtonElement) {
    const category = button.dataset.category!;
    buttons.forEach(option => option.setAttribute('aria-pressed', String(option === button)));
    const tiles = sampleSkills[category].map(([label, icon, color], index) => {
      const tile = document.createElement('li');
      tile.style.animationDelay = index * 35 + 'ms';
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
