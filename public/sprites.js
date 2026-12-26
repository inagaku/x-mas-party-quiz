// Pixel sprites as inline SVG, as pure functions. Runs in the browser and in Node tests.
// One SVG unit is one art pixel; CSS sets how big a pixel is with --px.

const INK = '#1a1733';
const SNOW = '#f3f6ff';
const SHADE = '#b9c6ec';

function grid(w, h) {
  const cells = Array.from({ length: h }, () => Array(w).fill(null));
  const set = (x, y, colour) => { if (cells[y] && x >= 0 && x < w) cells[y][x] = colour; };
  const rect = (x, y, rw, rh, colour) => {
    for (let j = 0; j < rh; j++) for (let i = 0; i < rw; i++) set(x + i, y + j, colour);
  };
  // colour may be a function of the position inside the disc, from -1 to 1
  const disc = (cx, cy, r, colour) => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const [dx, dy] = [(x + 0.5 - cx) / r, (y + 0.5 - cy) / r];
        if (dx * dx + dy * dy <= 1) set(x, y, typeof colour === 'function' ? colour(dx, dy) : colour);
      }
    }
  };
  // One path per colour, made of horizontal runs.
  const paths = () => {
    const runs = new Map();
    cells.forEach((row, y) => {
      for (let x = 0; x < w;) {
        const colour = row[x];
        let end = x + 1;
        while (end < w && row[end] === colour) end++;
        if (colour) runs.set(colour, `${runs.get(colour) ?? ''}M${x} ${y}h${end - x}v1h${x - end}z`);
        x = end;
      }
    });
    return [...runs].map(([colour, d]) => `<path fill="${colour}" d="${d}"/>`).join('');
  };
  return { set, rect, disc, paths };
}

const svg = (w, h, cls, body) => `<svg class="px ${cls}" viewBox="0 0 ${w} ${h}" style="--w:${w};--h:${h}" shape-rendering="crispEdges" aria-hidden="true">${body}</svg>`;

// Scarf, hat and sign colours follow join order; six hats and four colours tell 12 players apart.
const COLOURS = [['#d8344a', '#96203a'], ['#ffc145', '#c97f1e'], ['#2f9e6b', '#1c6a52'], ['#4a7fe0', '#2c4fa8']];
export const colourOf = (i) => i % COLOURS.length;
export const hatOf = (i) => i % 6;

// Each hat sits with its brim on row y. r is half the width of the head.
const HATS = [
  function santa(g, cx, y, r, [a, b]) {
    for (let i = 0; i < 6; i++) g.rect(cx - r + 1 + i, y - 2 - i, 2 * r - 2 - i * 2 + (i > 2 ? 1 : 0), 1, i % 3 ? a : b);
    g.rect(cx - r, y - 1, 2 * r, 2, '#fff');
    g.rect(cx, y - 9, 3, 3, '#fff');
  },
  function topHat(g, cx, y, r, [a]) {
    g.rect(cx - r + 2, y - 7, 2 * r - 4, 7, INK);
    g.rect(cx - r + 2, y - 3, 2 * r - 4, 2, a);
    g.rect(cx - r - 1, y - 1, 2 * r + 2, 2, INK);
    g.rect(cx - r + 3, y - 6, 1, 3, '#4a4a7a');
  },
  function bobble(g, cx, y, r, [a, b]) {
    g.rect(cx - r + 1, y - 4, 2 * r - 2, 4, a);
    g.rect(cx - r + 2, y - 5, 2 * r - 4, 1, a);
    for (let x = cx - r + 1; x < cx + r - 1; x += 2) g.set(x, y - 3, b);
    g.rect(cx - r, y - 1, 2 * r, 2, b);
    g.rect(cx - 1, y - 8, 3, 3, '#fff');
  },
  function earmuffs(g, cx, y, r, [a, b]) {
    g.rect(cx - r + 1, y - 2, 2 * r - 2, 1, INK);
    g.rect(cx - r - 1, y - 1, 2, 4, INK);
    g.rect(cx + r - 1, y - 1, 2, 4, INK);
    g.rect(cx - r - 2, y + 2, 3, 5, a);
    g.rect(cx + r - 1, y + 2, 3, 5, a);
    g.rect(cx - r - 2, y + 6, 3, 1, b);
    g.rect(cx + r - 1, y + 6, 3, 1, b);
  },
  function bucket(g, cx, y, r, [a]) {
    g.rect(cx - r + 2, y - 7, 2 * r - 4, 3, '#8a9bc4');
    g.rect(cx - r + 1, y - 4, 2 * r - 2, 4, '#8a9bc4');
    g.rect(cx + r - 4, y - 6, 2, 6, '#5f6d9c');
    g.rect(cx - r + 1, y - 3, 2 * r - 2, 1, a);
    g.rect(cx - r, y - 1, 2 * r, 2, '#5f6d9c');
  },
  function antlers(g, cx, y, r, [a, b]) {
    for (const s of [-1, 1]) {
      const x = s < 0 ? cx - 4 : cx + 3;
      g.rect(x, y - 6, 1, 6, '#8a5a34');
      g.rect(x + s, y - 5, 1, 1, '#8a5a34');
      g.rect(x + 2 * s, y - 8, 1, 4, '#8a5a34');
      g.rect(x - s, y - 8, 1, 3, '#8a5a34');
    }
    g.rect(cx - r + 1, y - 1, 2 * r - 2, 2, a);
    g.rect(cx - 1, y - 1, 2, 2, b);
  },
];

// The snowman grows quickly at first and never passes the largest size, so 12 always fit in a row.
const SMALLEST = 7;
const LARGEST = 12;
export const snowmanRadius = (score) => Math.round(2 * (SMALLEST + (LARGEST - SMALLEST) * (1 - Math.exp(-Math.max(0, score) / 12)))) / 2;

const snowBall = (dx, dy) => (dx * 0.6 + dy > 0.62 ? SHADE : SNOW);

// mood: '' standing, 'up' with both arms in the air, 'nap' asleep
export function snowman(i, score, mood = '') {
  const r = snowmanRadius(score);
  const head = Math.round(r * 1.5) / 2;
  const w = Math.ceil(2 * r) + 12 + (Math.ceil(2 * r) % 2);
  const h = Math.ceil(2 * r + 1.7 * head) + 11;
  const cx = w / 2;
  const colours = COLOURS[colourOf(i)];
  const bodyY = h - r - 1;
  const headY = Math.round(bodyY - r - head * 0.7);
  const half = Math.round(head);

  const g = grid(w, h);
  g.disc(cx, bodyY, r + 1, INK);
  g.disc(cx, headY, head + 1, INK);
  g.disc(cx, bodyY, r, snowBall);
  g.disc(cx, headY, head, snowBall);
  // Scarf, with its tail to one side.
  const neck = Math.round(headY + head * 0.8);
  g.rect(cx - half + 1, neck, 2 * half - 2, 2, colours[0]);
  g.rect(cx - half + 2, neck + 2, 2 * half - 4, 1, colours[1]);
  g.rect(cx + 2, neck + 2, 3, 4, colours[0]);
  g.rect(cx + 2, neck + 5, 3, 1, colours[1]);
  // Face: closed lids, carrot, cheeks and a smile. The open eyes lie over the lids.
  const eyeY = Math.round(headY - 1);
  g.rect(cx - 4, eyeY + 1, 2, 1, INK);
  g.rect(cx + 2, eyeY + 1, 2, 1, INK);
  g.rect(cx - 1, eyeY + 2, 3, 1, '#ff8a3c');
  g.rect(cx - 1, eyeY + 1, 2, 1, '#ffb05c');
  g.set(cx - 5, eyeY + 2, '#ff9aa8');
  g.set(cx + 4, eyeY + 2, '#ff9aa8');
  if (mood === 'up') g.rect(cx - 1, eyeY + 4, 2, 1, INK);
  HATS[hatOf(i)](g, cx, Math.round(headY - head * 0.62), half, colours);

  const eyes = grid(w, h);
  for (const x of [cx - 4, cx + 2]) {
    eyes.rect(x, eyeY - 1, 2, 3, INK);
    eyes.set(x, eyeY - 1, '#fff');
  }

  const arms = grid(w, h);
  const twig = '#6b4028';
  const shoulder = Math.round(bodyY - r * 0.35);
  for (const s of [-1, 1]) {
    const from = s < 0 ? Math.floor(cx - r) : Math.ceil(cx + r) - 1;
    const turn = mood === 'up' ? -1 : 1;
    for (let n = 0; n < 5; n++) arms.rect(from + s * n, shoulder + turn * n - (turn < 0 ? 1 : 0), 1, 2, twig);
    arms.set(from + s * 4, shoulder + turn * 2, twig);
  }

  return svg(w, h, 'snowman', `${g.paths()}<g class="arms">${arms.paths()}</g>${mood === 'nap' ? '' : `<g class="eyes">${eyes.paths()}</g>`}`);
}

// The buzzer: a thick round button. The colours come from CSS, by state.
const pad = grid(58, 64);
pad.disc(29, 35, 29, 'var(--edge)');
pad.disc(29, 34, 28, 'var(--side)');
pad.disc(29, 29, 29, 'var(--edge)');
pad.disc(29, 29, 27.5, (dx, dy) => {
  const far = Math.hypot(dx, dy);
  return far > 0.8 && far < 0.9 && dy < -0.2 && dx < -0.1 ? 'var(--shine)' : 'var(--face)';
});
export const buzzerPad = svg(58, 64, 'pad', pad.paths());

// A picture that paints itself pixel by pixel, for the wait while the AI draws.
const MOTIF = ['....r....', '...rgr...', '..rgygr..', '...ggg...', '..ggrgg..', '.gygggyg.', '...ggg...', '..ggygg..', '.grgggrg.', 'ggggygggg', '....w....', 'sssssssss'];
const PAINT = { '.': '#2f3c7e', r: '#d8344a', g: '#2f9e6b', y: '#ffc145', w: '#7a4226', s: '#f3f6ff' };
export const painting = svg(9, 12, 'painting', MOTIF.flatMap((row, y) => [...row].map((c, x) => `<rect x="${x}" y="${y}" width="1" height="1" fill="${PAINT[c]}" style="--n:${y * 9 + x}"/>`)).join(''));
