// What the snowmen on the shared screen do between two views: overtake, and take a snowball for a wrong answer.
// Decoration on top of a page that is complete without it.
export const FLY_MS = 380;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const scoreOf = (v, id) => v.players.find((p) => p.id === id)?.score ?? 0;

// Who has just answered wrong and how many points it took. It stands until somebody buzzes or the question changes.
export function missOf(before, v, miss = null) {
  if (before?.step !== v.step) return null;
  const id = v.out.find((one) => !before.out.includes(one));
  if (id) return { id, lost: Math.max(0, scoreOf(before, id) - scoreOf(v, id)) };
  return !v.buzzedBy && miss && v.out.includes(miss.id) ? miss : null;
}

const snowmen = (view) => [...view.querySelectorAll('.strip [data-id]')];
const snowmanOf = (view, id) => snowmen(view).find((o) => o.dataset.id === id);
export const spots = (view) => new Map(snowmen(view).map((o) => [o.dataset.id, o.getBoundingClientRect().left]));

// Everyone slides from where they stood; whoever moves up hops over the others.
export function slide(view, before) {
  if (calm()) return;
  const now = spots(view);
  for (const o of snowmen(view)) {
    const dx = before.get(o.dataset.id) - now.get(o.dataset.id);
    if (!(Math.abs(dx) > 2)) continue;
    const up = dx > 0;
    if (up) o.style.zIndex = 1;
    o.animate([
      { transform: `translate(${dx}px)` },
      { transform: `translate(${dx / 2}px, ${up ? -2.2 : 0}cqw)` },
      { transform: 'none' },
    ], { duration: 650, easing: 'ease-in-out' });
  }
}

// The snowball leaves before the new page is painted, so it lands on a snowman who is still awake.
export function throwAt(view, id) {
  const o = snowmanOf(view, id);
  if (!o || calm()) return false;
  const ball = Object.assign(document.createElement('i'), { className: 'snowball' });
  const box = o.getBoundingClientRect();
  const side = box.left + box.width / 2 < innerWidth / 2 ? 1 : -1;
  o.style.zIndex = 2;
  o.append(ball);
  ball.animate(Array.from({ length: 9 }, (_, i) => {
    const t = i / 8;
    return { transform: `translate(${side * 34 * (1 - t)}cqw, ${-20 * t * (1 - t)}cqw)` };
  }), { duration: FLY_MS, fill: 'forwards' });
  return true;
}

export function splat(view, id) {
  const o = snowmanOf(view, id);
  if (!o) return;
  for (let i = 0; i < 9; i += 1) {
    const bit = Object.assign(document.createElement('i'), { className: 'snowball' });
    const [x, y] = [Math.cos(i * 0.7) * (3 + (i % 3)), Math.sin(i * 0.7) * 3 - 1];
    o.append(bit);
    bit.animate([
      { transform: 'scale(.9)' },
      { transform: `translate(${x}cqw, ${y}cqw) scale(.5)`, offset: 0.4 },
      { transform: `translate(${x * 1.2}cqw, ${y + 5}cqw) scale(0)` },
    ], { duration: 650, easing: 'ease-out', fill: 'forwards' }).onfinish = () => bit.remove();
  }
  o.querySelector('.snowman').animate([
    { transform: 'none' }, { transform: 'rotate(-14deg)' }, { transform: 'rotate(7deg)' }, { transform: 'none' },
  ], { duration: 600, easing: 'ease-out' });
}
