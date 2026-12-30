import './wall.css';

type Mark = { x: number; y: number; color: string };
const colors = {
  Raspberry: '#f24781', Tangerine: '#ff803e', Sunshine: '#ffc52d',
  Mint: '#2fbd8d', Sky: '#319cff', Violet: '#9165ec',
};
const palette = Object.values(colors);
const storageKey = 'portfolio.demo-mark.v1';

// Fixed sample positions keep the background identical after a reload.
const samples: Mark[] = [
  [7, 24, 4], [14, 64, 0], [18, 33, 2], [26, 18, 3], [32, 54, 5],
  [41, 25, 0], [48, 76, 4], [52, 15, 2], [59, 37, 3], [63, 66, 1],
  [70, 23, 5], [78, 55, 4], [87, 19, 0], [94, 46, 3], [90, 76, 2],
  [6, 83, 5], [23, 84, 1], [38, 87, 3], [74, 83, 0], [82, 34, 1],
  [9, 48, 3], [25, 43, 4], [44, 57, 2], [55, 86, 5], [68, 46, 2],
  [83, 88, 3], [33, 32, 1], [16, 12, 5], [58, 56, 0], [29, 71, 2],
].map(([x, y, color]) => ({ x: x / 100, y: y / 100, color: palette[color] }));

function loadMark(): Mark | null {
  try {
    const mark = JSON.parse(localStorage.getItem(storageKey) ?? 'null');
    if (mark && Number.isFinite(mark.x) && Number.isFinite(mark.y) &&
        mark.x >= 0 && mark.x <= 1 && mark.y >= 0 && mark.y <= 1 &&
        /^#[0-9a-f]{6}$/i.test(mark.color)) return mark;
  } catch { /* Storage can be unavailable in private browsing. */ }
  return null;
}

export function mountWall(wall: HTMLElement) {
  const board = wall.querySelector<HTMLButtonElement>('.wall-board')!;
  const target = wall.querySelector<HTMLElement>('.wall-target')!;
  const picker = wall.querySelector<HTMLInputElement>('input[type=color]')!;
  const undo = wall.querySelector<HTMLButtonElement>('.wall-undo')!;
  const instruction = wall.querySelector<HTMLElement>('.wall-instruction')!;
  const total = wall.querySelector<HTMLElement>('.wall-total')!;
  const prompt = instruction.textContent;
  let mine = loadMark();
  let color = mine?.color ?? palette[0];
  let cursor = { x: .5, y: .5 };

  const buttons = Object.entries(colors).map(([name, value]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', name);
    button.title = name;
    button.style.setProperty('--paint', value);
    button.onclick = () => selectColor(value);
    picker.parentElement!.before(button);
    return button;
  });

  function selectColor(value: string) {
    color = value;
    picker.value = value;
    wall.style.setProperty('--paint', value);
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(value === palette[i])));
    picker.parentElement!.classList.toggle('custom', !palette.includes(value));
  }
  picker.oninput = () => selectColor(picker.value);
  selectColor(color);

  function position(element: HTMLElement, point: Pick<Mark, 'x' | 'y'>) {
    element.style.setProperty('--x', point.x * 100 + '%');
    element.style.setProperty('--y', point.y * 100 + '%');
  }

  function dot(mark: Mark) {
    const node = document.createElement('span');
    node.className = 'wall-dot';
    node.setAttribute('aria-hidden', 'true');
    node.style.setProperty('--paint', mark.color);
    position(node, mark);
    board.append(node);
    return node;
  }
  samples.forEach(dot);
  const visitor = dot(mine ?? { ...cursor, color });
  visitor.classList.add('visitor');

  function render() {
    visitor.hidden = !mine;
    board.disabled = !!mine;
    board.setAttribute('aria-label', mine ? 'Your dot is on the board' : 'Place your dot');
    undo.disabled = !mine;
    picker.disabled = !!mine;
    buttons.forEach(button => button.disabled = !!mine);
    if (mine) {
      position(visitor, mine);
      visitor.style.setProperty('--paint', mine.color);
    }
    instruction.textContent = mine ? 'Your dot is on the board. Undo to place it again.' : prompt;
    total.textContent = (samples.length + Number(!!mine)) + (mine ? ' marks, including yours' : ' marks');
    position(target, cursor);
  }

  function save(mark: Mark | null) {
    mine = mark;
    try {
      if (mine) localStorage.setItem(storageKey, JSON.stringify(mine));
      else localStorage.removeItem(storageKey);
    } catch { /* Keep the wall interactive in memory. */ }
    render();
  }

  // Keep the entire dot inside the drawing area, including after resizing.
  function constrain(x: number, y: number) {
    const clamp = (value: number, size: number) => Math.max(16 / size, Math.min(1 - 16 / size, value));
    return { x: clamp(x, board.clientWidth), y: clamp(y, board.clientHeight) };
  }
  function point(event: MouseEvent) {
    const rect = board.getBoundingClientRect();
    return constrain((event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height);
  }
  board.onpointerenter = board.onpointermove = event => {
    cursor = point(event);
    position(target, cursor);
  };
  board.onkeydown = event => {
    const dx = Number(event.key === 'ArrowRight') - Number(event.key === 'ArrowLeft');
    const dy = Number(event.key === 'ArrowDown') - Number(event.key === 'ArrowUp');
    if (!dx && !dy) return;
    event.preventDefault();
    cursor = constrain(cursor.x + dx * .025, cursor.y + dy * .025);
    position(target, cursor);
  };
  board.onclick = event => {
    if (mine) return;
    const keyboard = event.detail === 0;
    save({ ...(keyboard ? cursor : point(event)), color });
    if (keyboard) undo.focus({ preventScroll: true });
  };
  undo.onclick = event => {
    save(null);
    if (!event.detail) board.focus({ preventScroll: true });
  };
  render();
}
