import './wall.css';

type Mark = { x: number; y: number; color: string };
const colors = {
  Raspberry: '#f24781', Tangerine: '#ff803e', Sunshine: '#ffc52d',
  Mint: '#2fbd8d', Sky: '#319cff', Violet: '#9165ec',
};
const palette = Object.values(colors);
type SavedMark = Mark & { id: number; mine: 0 | 1 };
type Snapshot = { marks: SavedMark[]; count: number };

export function mountWall(wall: HTMLElement) {
  const board = wall.querySelector<HTMLButtonElement>('.wall-board')!;
  const target = wall.querySelector<HTMLElement>('.wall-target')!;
  const picker = wall.querySelector<HTMLInputElement>('input[type=color]')!;
  const undo = wall.querySelector<HTMLButtonElement>('.wall-undo')!;
  const instruction = wall.querySelector<HTMLElement>('.wall-instruction')!;
  const total = wall.querySelector<HTMLElement>('.wall-total')!;
  const loading = board.querySelector<HTMLElement>('.wall-loading')!;
  const prompt = instruction.textContent;
  const error = wall.querySelector<HTMLElement>('.wall-error')!;
  const retry = document.createElement('button');
  retry.type = 'button';
  retry.className = 'wall-retry';
  retry.textContent = 'Try again';
  retry.hidden = true;
  retry.onclick = () => void sync();
  error.after(retry);
  let mine: SavedMark | undefined;
  let color = palette[0];
  let ready = false;
  let saving = false;
  let request: AbortController | undefined;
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
  const nodes = new Map<number, HTMLElement>();
  function controls() {
    const locked = !ready || saving;
    retry.disabled = !!request;
    board.disabled = locked || !!mine;
    board.setAttribute('aria-label', mine ? 'Your dot is on the board' : 'Place your dot');
    undo.disabled = locked || !mine;
    picker.disabled = saving || !!mine;
    buttons.forEach(button => button.disabled = picker.disabled);
  }

  function render({ marks, count }: Snapshot) {
    const ids = new Set(marks.map(mark => mark.id));
    for (const [id, node] of nodes) {
      if (!ids.has(id)) {
        node.remove();
        nodes.delete(id);
      }
    }
    for (const mark of marks) {
      const node = nodes.get(mark.id) ?? dot(mark);
      node.classList.toggle('visitor', !!mark.mine);
      nodes.set(mark.id, node);
    }
    mine = marks.find(mark => mark.mine);
    if (mine) selectColor(mine.color);
    instruction.textContent = mine ? 'Your dot is on the board. Undo to place it again.' : prompt;
    const label = count + (count === 1 ? ' mark' : ' marks') + (mine ? ', including yours' : '');
    if (total.textContent !== label) total.textContent = label;
    ready = true;
  }

  let version: string | null = null;
  async function sync(change?: Mark | null, keyboard = false) {
    const writing = change !== undefined;
    if (saving || (!writing && request)) return;
    if (writing && (!ready || (change === null ? !mine : !!mine))) return;
    // A late background refresh must never overwrite a newer save response.
    request?.abort();
    const controller = new AbortController();
    request = controller;
    saving = writing;
    controls();
    try {
      const response = await fetch(change === null ? '/api/marks/' + mine!.id : '/api/marks', {
        method: !writing ? 'GET' : change ? 'POST' : 'DELETE',
        headers: {
          'X-Mark-Wall': '1', 'Content-Type': 'application/json',
          ...(!writing && ready && version ? { 'X-Wall-Version': version } : {}),
        },
        body: change ? JSON.stringify(change) : undefined,
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]),
      });
      if (response.status === 204 || controller.signal.aborted) return;
      if (!response.ok) {
        if (response.status === 401) {
          loading.hidden = true;
          ready = false;
          retry.hidden = true;
          total.textContent = 'Cookies required';
          error.textContent = 'Enable cookies and reload to leave a mark.';
          error.hidden = false;
          return;
        }
        throw new Error('Wall unavailable');
      }
      const data: Snapshot = await response.json();
      if (controller.signal.aborted) return;
      loading.hidden = true;
      version = response.headers.get('X-Wall-Version');
      render(data);
      retry.hidden = true;
      error.hidden = true;
    } catch {
      if (controller.signal.aborted) return;
      ready = false;
      loading.hidden = true;
      retry.hidden = false;
      total.textContent = 'Reconnecting…';
      error.textContent = writing ? 'Could not confirm the change. Checking the wall again.' : 'The wall is offline. We’ll retry automatically.';
      error.hidden = false;
    } finally {
      if (request === controller) {
        request = undefined;
        saving = false;
        controls();
        if (keyboard && ready) (mine ? undo : board).focus({ preventScroll: true });
      }
    }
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
    const keyboard = event.detail === 0;
    void sync({ ...(keyboard ? cursor : point(event)), color }, keyboard);
  };
  undo.onclick = event => void sync(null, !event.detail);
  position(target, cursor);
  let visible = false;
  function refresh() {
    if (visible && !document.hidden) void sync();
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    refresh();
  }, { rootMargin: '200px' }).observe(wall);
  document.addEventListener('visibilitychange', refresh);
  window.addEventListener('online', refresh);
  window.addEventListener('pageshow', refresh);
  setInterval(refresh, 4000);
}
