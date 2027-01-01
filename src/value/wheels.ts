import { pad } from './clock';

const wrap = (n: number, size: number) => (n % size + size) % size;
export function mountWheels(host: HTMLElement, values: number[], changed: () => void, reduced: boolean) {
  ['Hours', 'Minutes', 'Seconds'].forEach((name, index) => {
    const count = index ? 60 : 100;
    const col = document.createElement('div');
    col.innerHTML = `<small>${name}</small><button aria-label="Increase ${name}">+</button>
      <div role="spinbutton" tabindex="0" aria-label="${name}" aria-valuemin="0" aria-valuemax="${count - 1}">
        <div>${'<span></span>'.repeat(5)}</div>
      </div><button aria-label="Decrease ${name}">−</button>`;
    host.append(col);
    const wheel = col.querySelector<HTMLElement>('[role=spinbutton]')!;
    const row = wheel.firstElementChild as HTMLElement;
    const nums = row.querySelectorAll('span');
    let offset = 0;
    function position(delta: number, drag = true) {
      offset = delta;
      const shift = drag ? Math.round(delta) : 0;
      values[index] = wrap(values[index] - shift, count);
      offset -= shift;
      wheel.setAttribute('aria-valuenow', String(values[index]));
      row.style.transform = 'translateY(' + offset * 56 + 'px)';
      nums.forEach((num, i) => {
        num.textContent = pad(wrap(values[index] + i - 2, count));
        const d = Math.abs(i - 2 + offset);
        num.style.opacity = String(Math.max(.1, d < 1 ? 1 - d * .65 : .6 - d * .25));
        num.style.transform = 'scale(' + Math.max(.6, 1 - d * .35) + ')';
      });
      changed();
    }
    let animation = 0;
    function move(steps: number) {
      cancelAnimationFrame(animation);
      // Commit each tap immediately, even if another arrives mid-animation.
      values[index] = wrap(values[index] + steps, count);
      const start = performance.now();
      const initial = Math.max(-1, Math.min(1, offset + steps));
      function roll(time: number) {
        if (!host.isConnected) return;
        const t = reduced ? 1 : Math.min(1, Math.max(0, (time - start) / 180));
        position(initial * (1 - t) ** 3, false);
        if (t < 1) animation = requestAnimationFrame(roll);
      }
      roll(start);
    }
    const [plus, minus] = col.querySelectorAll('button');
    plus.onclick = () => move(1);
    minus.onclick = () => move(-1);
    wheel.onkeydown = e => {
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      e.preventDefault();
      move(e.key === 'ArrowUp' ? 1 : -1);
    };
    let wheelTime = -Infinity;
    wheel.onwheel = e => {
      e.preventDefault();
      if (e.timeStamp - wheelTime < 85 || !e.deltaY) return;
      wheelTime = e.timeStamp;
      move(Math.sign(e.deltaY));
    };
    let y = 0, startY = 0;
    wheel.onpointerdown = e => {
      cancelAnimationFrame(animation);
      wheel.setPointerCapture(e.pointerId);
      startY = y = e.clientY;
    };
    wheel.onpointermove = e => {
      if (!wheel.hasPointerCapture(e.pointerId)) return;
      position(offset + 3 * (e.clientY - y) / wheel.getBoundingClientRect().height);
      y = e.clientY;
    };
    wheel.onpointerup = e => {
      const rect = wheel.getBoundingClientRect();
      move(Math.abs(e.clientY - startY) < 4 ? Math.floor((e.clientY - rect.top) / rect.height * 3) - 1 : Math.round(-offset));
    };
    wheel.onpointercancel = () => move(0);
    position(0);
  });
}
