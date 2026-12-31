import './skills.css';
import { skills } from './data/skills';
import { mountSkillBoardDraw, type PencilDrawBridge } from './skillsBoardDraw';

export function mountSkills(section: HTMLElement): PencilDrawBridge {
  const buttons = section.querySelectorAll<HTMLButtonElement>('[data-category]');
  const board = section.querySelector<HTMLElement>('.skill-board')!;
  const list = board.querySelector<HTMLUListElement>('#skills-list')!;
  const tape = board.querySelector<HTMLElement>('.skill-tape')!;
  const aiNote = board.querySelector<HTMLTemplateElement>('#ai-note')!;
  const releases = board.querySelector<HTMLElement>('.android-releases')!;

  function select(button: HTMLButtonElement) {
    const category = button.dataset.category!;
    buttons.forEach(option => option.setAttribute('aria-pressed', String(option === button)));
    tape.hidden = category !== 'ai' && category !== 'web';
    tape.textContent = category === 'ai' ? 'Currently learning' : 'Sample board';
    list.classList.toggle('is-ai', category === 'ai');
    list.setAttribute('aria-label', category === 'ai' ? 'AI and ML tools I’m learning' : button.textContent!.trim());
    list.classList.toggle('is-languages', category === 'languages');
    releases.hidden = category !== 'android';
    const tiles = skills[category].map(([label, icon, color], index) => {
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
    if (category === 'ai') {
      const note = document.createElement('li');
      note.className = 'ai-note';
      note.append(aiNote.content.cloneNode(true));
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
