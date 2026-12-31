// Snowmen, the buzzer and the printing postcard as inline SVG, as pure functions. Runs in the browser and in Node tests.
// CSS sets how big one SVG unit is with --px.
const INK = '#1a1733';
const [CORAL, MUSTARD, CREAM, MINT] = ['#d8344a', '#ffc145', '#f3f6ff', '#b9c6ec'];
const svg = (w, h, cls, body) => `<svg class="px ${cls}" viewBox="0 0 ${w} ${h}" style="--w:${w};--h:${h}" aria-hidden="true">${body}</svg>`;
const n = (x) => +x.toFixed(2);
const path = (d, fill, more = '') => `<path d="${d.replace(/-?\d+\.\d+/g, (x) => n(+x))}" fill="${fill}" ${more}/>`;
const line = (d, colour, width) => path(d, 'none', `stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"`);
const ball = (x, y, r, fill) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${fill}"/>`;

const COLOURS = [['#d8344a', '#96203a'], ['#ffc145', '#c97f1e'], ['#2f9e6b', '#1c6a52'], ['#4a7fe0', '#2c4fa8']];
export const colourOf = (i) => i % COLOURS.length;
export const hatOf = (i) => i % 6;

// Each hat sits with its brim on height y. r is half the width of the head; H is the hat's free height.
const HATS = [
  function santa(x, y, r, [a, b]) {
    return path(`M${x - r * 0.9} ${y}Q${x - r * 0.5} ${y - 9} ${x + r * 0.35} ${y - 8.6}Q${x + r * 1.2} ${y - 8} ${x + r * 1.15} ${y - 2.5}L${x + r * 0.75} ${y - 3.6}L${x + r * 0.9} ${y}z`, a)
      + path(`M${x + r * 0.1} ${y - 8.8}Q${x + r * 1.2} ${y - 8.6} ${x + r * 1.15} ${y - 2.5}L${x + r * 0.75} ${y - 3.6}Q${x + r * 0.7} ${y - 6.5} ${x + r * 0.1} ${y - 8.8}z`, b)
      + ball(x + r * 1.12, y - 1.8, 1.7, '#fff') + `<rect x="${n(x - r)}" y="${n(y - 1.4)}" width="${n(2 * r)}" height="3" rx="1.5" fill="#fff"/>`;
  },
  function cosmonaut(x, y, r, [a, b]) {
    const cy = y + r * 0.62;
    return `<circle cx="${x}" cy="${n(cy)}" r="${n(r * 1.22)}" fill="#8fb8ff" fill-opacity=".14" stroke="${a}" stroke-width="1.7"/>`
      + line(`M${x - r * 0.85} ${cy - r * 0.45}A${r} ${r} 0 0 1 ${x - r * 0.25} ${cy - r * 0.95}`, '#fff', 1)
      + line(`M${x + r * 0.6} ${cy - r * 1.1}L${x + r * 0.95} ${cy - r * 1.75}`, b, 0.8) + ball(x + r, cy - r * 1.85, 1.2, a)
      + `<rect x="${n(x - r * 1.45)}" y="${n(cy - 1.6)}" width="2" height="4" rx=".8" fill="${b}"/><rect x="${n(x + r * 1.45 - 2)}" y="${n(cy - 1.6)}" width="2" height="4" rx=".8" fill="${b}"/>`;
  },
  function ushanka(x, y, r, [a, b]) {
    const flap = (s) => path(`M${x + s * r * 0.8} ${y - 1}L${x + s * r * 1.25} ${y - 1}L${x + s * r * 1.35} ${y + r * 0.95}Q${x + s * r * 1.05} ${y + r * 1.15} ${x + s * r * 0.85} ${y + r * 0.8}z`, b);
    return flap(-1) + flap(1) + path(`M${x - r * 1.02} ${y}V${y - 4}Q${x - r} ${y - 7.6} ${x} ${y - 7.8}Q${x + r} ${y - 7.6} ${x + r * 1.02} ${y - 4}V${y}z`, a)
      + `<rect x="${n(x - r * 1.12)}" y="${n(y - 3.6)}" width="${n(r * 2.24)}" height="4.6" rx="1.6" fill="${b}"/>`
      + path(`M${x} ${y - 3.6}q.3 1.900 2.300 2.200q-2 .3 -2.300 2.200q-.3 -1.900 -2.300 -2.200q2 -.3 2.300 -2.200z`, a === COLOURS[1][0] ? CREAM : MUSTARD);
  },
  function bobble(x, y, r, [a, b]) {
    return path(`M${x - r * 0.95} ${y}C${x - r * 0.9} ${y - 8} ${x + r * 0.9} ${y - 8} ${x + r * 0.95} ${y}z`, a)
      + line(`M${x - r * 0.72} ${y - 2.9}l1.500 -1.500l1.500 1.500l1.500 -1.500l1.500 1.500l1.500 -1.500l1.500 1.500`, CREAM, 0.8)
      + `<rect x="${n(x - r * 1.05)}" y="${n(y - 1.3)}" width="${n(2.1 * r)}" height="2.900" rx="1.4" fill="${b}"/>` + ball(x, y - 7, 2.1, CREAM);
  },
  function bucket(x, y, r, [a]) {
    return `<g transform="rotate(-9 ${n(x)} ${n(y)})">${path(`M${x - r * 0.95} ${y + 0.6}L${x - r * 0.66} ${y - 7.6}H${x + r * 0.66}L${x + r * 0.95} ${y + 0.6}z`, '#8a9bc4')}${path(`M${x + r * 0.2} ${y + 0.6}V${y - 7.6}H${x + r * 0.66}L${x + r * 0.95} ${y + 0.6}z`, '#5f6d9c')}${path(`M${x - r * 0.88} ${y - 1.4}L${x - r * 0.8} ${y - 3.8}H${x + r * 0.8}L${x + r * 0.88} ${y - 1.4}z`, a)}</g>`;
  },
  function antlers(x, y, r, [a, b]) {
    const horn = (s) => line(`M${x + s * r * 0.45} ${y}Q${x + s * r * 0.5} ${y - 4} ${x + s * r * 1.05} ${y - 8}M${x + s * r * 0.58} ${y - 4}L${x + s * r * 0.2} ${y - 7}M${x + s * r * 0.75} ${y - 5.6}L${x + s * r * 1.3} ${y - 4.6}`, '#8a5230', 1.2)
      + ball(x + s * r * 1.05, y - 8, 1.1, s < 0 ? MUSTARD : CORAL) + ball(x + s * r * 0.2, y - 7, 1.1, s < 0 ? CREAM : MUSTARD) + ball(x + s * r * 1.3, y - 4.6, 1.1, s < 0 ? CORAL : CREAM);
    return horn(-1) + horn(1) + `<rect x="${n(x - r * 0.95)}" y="${n(y - 1)}" width="${n(1.9 * r)}" height="2.400" rx="1.2" fill="${a}"/>` + ball(x, y + 0.2, 1.1, b);
  },
];

// The snowman grows quickly at first and never passes the largest size, so 12 always fit in a row.
export const snowmanRadius = (score) => Math.round(2 * (7 + 5 * (1 - Math.exp(-Math.max(0, score) / 12)))) / 2;

// A ball of snow as cut paper: white, with a blue half turned away from the moon.
const snow = (x, y, r) => ball(x, y, r, '#fff') + path(`M${x + r * 0.2} ${y - r * 0.98}A${r} ${r} 0 0 1 ${x + r * 0.2} ${y + r * 0.98}A${r * 0.75} ${r * 1.15} 0 0 0 ${x + r * 0.2} ${y - r * 0.98}z`, MINT);

// mood: '' standing, 'up' with both arms in the air, 'nap' asleep
export function snowman(i, score, mood = '') {
  const r = snowmanRadius(score);
  const head = Math.round(r * 1.5) / 2;
  const w = Math.ceil(2 * r) + 12 + (Math.ceil(2 * r) % 2);
  const h = Math.ceil(2 * r + 1.7 * head) + 11;
  const x = w / 2;
  const colours = COLOURS[colourOf(i)];
  const bodyY = h - r - 1;
  const headY = bodyY - r - head * 0.62;
  const eyeY = headY - head * 0.02;
  const e = head * 0.38;
  const neck = headY + head * 0.82;

  const arm = (s) => {
    const [ax, ay] = [x + s * r * 0.88, bodyY - r * 0.35];
    const [bx, by] = [ax + s * 5, ay + (mood === 'up' ? -6 : 3.5)];
    return line(`M${ax} ${ay}L${bx} ${by}M${ax + s * 3.2} ${ay + (by - ay) * 0.64}l${s * 2.4} ${mood === 'up' ? 0.4 : -1.2}`, '#a5633a', 1.3);
  };
  const lids = [-1, 1].map((s) => line(`M${x + s * e - 1.1} ${eyeY}q1.100 1.100 2.200 0`, INK, 0.7)).join('');
  const eyes = [-1, 1].map((s) => `<ellipse cx="${n(x + s * e)}" cy="${n(eyeY)}" rx="1.15" ry="1.65" fill="${INK}"/>${ball(x + s * e + 0.35, eyeY - 0.6, 0.42, '#fff')}`).join('');
  // --b: everyone blinks at their own moment, also when the whole row has just been painted
  return svg(w, h, 'snowman', `<g style="--b:-${n((i * 1.7) % 4.6)}s">`
    + `<g fill="${INK}" opacity=".85">${ball(x + 1, bodyY + 0.8, r, INK)}${ball(x + 1, headY + 0.8, head, INK)}</g>`
    + `<g class="arms">${arm(-1)}${arm(1)}</g>${snow(x, bodyY, r)}${snow(x, headY, head)}`
    + `<g>${[-1, 1].map((s) => ball(x + s * head * 0.68, eyeY + head * 0.3, head * 0.14, '#ff9aa8')).join('')}${mood === 'nap' ? lids : `<g>${lids}</g>`}</g>`
    // the open eyes cover the lids with a patch of snow, so a blink needs no second drawing
    + (mood === 'nap' ? '' : `<g class="eyes">${[-1, 1].map((s) => `<rect x="${n(x + s * e - 1.7)}" y="${n(eyeY - 0.5)}" width="3.4" height="1.8" fill="#fff"/>`).join('')}${eyes}</g>`)
    + path(`M${x - 0.6} ${eyeY + head * 0.12}L${x + head * 0.55} ${eyeY + head * 0.36}L${x - 0.6} ${eyeY + head * 0.44}z`, '#ff8a3c')
    + (mood === 'up' ? path(`M${x - head * 0.32} ${eyeY + head * 0.52}q${head * 0.3} ${head * 0.34} ${head * 0.6} 0z`, INK) : '')
    + path(`M${x + head * 0.2} ${neck}l${head * 0.62} 0l1.200 ${r * 0.8}l${-head * 0.6} .4z`, colours[1])
    + path(`M${x - head * 0.88} ${neck - 1.4}Q${x} ${neck + 1.6} ${x + head * 0.88} ${neck - 1.4}L${x + head * 0.94} ${neck + 1.2}Q${x} ${neck + 4.4} ${x - head * 0.94} ${neck + 1.2}z`, colours[0])
    + `<g class="hat">${HATS[hatOf(i)](x, headY - head * 0.6, head, colours)}</g></g>`);
}

// The buzzer. The colours come from CSS, by state.
export const buzzerPad = svg(58, 64, 'pad', `<circle cx="30.500" cy="34.500" r="27.500" fill="var(--side)"/><circle cx="29" cy="29" r="28.500" fill="var(--edge)"/><circle cx="29" cy="29" r="26.500" fill="var(--face)"/><circle cx="29" cy="29" r="23.800" fill="none" stroke="var(--shine)" stroke-width="1" stroke-dasharray=".1 3.640" stroke-linecap="round"/>`);

// A postcard printed one ink after another, for the wait while the AI draws.
const tree = (dx) => [0, 1, 2].map((k) => `M${45 + dx} ${20 + k * 20}L${29 - k * 5 + dx} ${50 + k * 21}H${61 + k * 5 + dx}z`).join('');
export const painting = `<svg class="px painting" viewBox="0 0 90 120" style="--w:9;--h:12" aria-hidden="true"><g class="ink" style="--n:0"><circle cx="66" cy="26" r="14" fill="${MUSTARD}"/><path d="M0 94Q30 82 90 96V120H0z" fill="${MUSTARD}" opacity=".5"/></g><g class="ink" style="--n:1"><path d="${tree(2.5)}" fill="${CORAL}"/><circle cx="68" cy="28" r="14" fill="none" stroke="${CORAL}" stroke-width="1.5"/></g><g class="ink" style="--n:2"><path d="${tree(0)}" fill="#2f9e6b"/><path d="M42 92h6v9h-6z" fill="${INK}"/></g><g class="ink" style="--n:3"><path d="M0 100Q40 88 90 101V120H0z" fill="${CREAM}"/>${[[14, 18], [30, 34], [12, 58], [78, 58], [74, 80], [20, 80], [44, 10], [84, 44]].map(([a, b]) => `<circle cx="${a}" cy="${b}" r="2" fill="${CREAM}"/>`).join('')}<circle cx="36" cy="64" r="2.500" fill="${MUSTARD}"/><circle cx="54" cy="84" r="2.500" fill="${MUSTARD}"/><circle cx="48" cy="46" r="2.500" fill="${CREAM}"/></g></svg>`;
