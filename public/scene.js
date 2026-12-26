// The Christmas market behind the TV and the phones: a small canvas, drawn in art pixels and
// enlarged by CSS. Decoration only: nothing here knows or shows anything about the game.

const TICK_MS = 80;
const INK = '#1a1733';
const GLOW = '#ffd27a';
const SKY = ['#10142e', '#161c40', '#20285a', '#352e6a', '#5a366f', '#8f406c', '#cb5a5f', '#f08a55'];
const WALLS = ['#2c3566', '#43326a', '#27456f', '#54355f', '#363c78'];
const BRIGHT = ['#ffc145', '#ff5d6c', '#7fe0b0', '#8fb8ff', '#fff'];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

const hash = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
const pick = (items) => items[Math.floor(Math.random() * items.length)];
const dither = (x, y, amount) => amount > (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

// --- Animals and Santa: one letter per pixel, two frames of legs ---

const COLOURS = {
  k: INK, o: '#f07f3c', w: '#fff', y: '#ffc145', g: '#8f9cc8', r: '#d8344a', p: '#ff9a6b',
  b: '#8a5230', t: '#d9a06a', n: '#a4693c', e: '#2f9e6b',
};
const walker = (body, legsA, legsB) => [[...body, ...legsA], [...body, ...legsB]];
const FOX = walker([
  '............o..o..',
  'wo..........oooo..',
  'wwoo........okooo.',
  '.oooo.ooooooooowwk',
  '..oooooooooooowww.',
  '....oooooooooow...',
  '....ooooooooo.....',
], ['....oo.o..oo.o....', '....k..k..k..k....'], ['.....oo....oo.....', '.....kk....kk.....']);
const CAT = walker([
  '........k..k',
  'k.......kkkk',
  'k.......kyky',
  '.k......kkkk',
  '.kkkkkkkkkk.',
  '..kkkkkkkk..',
  '..kkkkkkkk..',
], ['..k.k..k.k..'], ['...kk...kk..']);
const PIGEON = walker([
  '.....ggg.',
  '.....gkgy',
  '.....rrr.',
  'gg..ggrg.',
  'gggggggg.',
  '.gggggg..',
  '..gggg...',
], ['...p.p...'], ['..p...p..']);
const BEAR = walker([
  '.......ww....',
  '.....rrrww...',
  '....rrrrr....',
  '...wwwwwww...',
  '..bbbbbbbbb..',
  '..bbkbbbkbb..',
  '..bbbtttbbb..',
  '...bbtktbb...',
  '...eeeeeee...',
  '..bbbbbbbbb..',
  '.bbbbtttbbbb.',
  '.bbbtttttbbb.',
  '.b.btttttb.b.',
  '...btttttb...',
  '...bbbbbbb...',
], ['...bbb.bbb...', '...bb...bb...'], ['....bbbbb....', '....bb.bb....']);
const BEAR_WAVES = BEAR.map((frame, i) => frame.map((row, y) => (
  y === 6 + i ? `${row.slice(0, 11)}bb` : y === 7 + i || y === 8 + i ? `${row.slice(0, 10)}bbb` : y > 9 && y < 13 ? `${row.slice(0, 10)}...` : row)));
const DEER = walker([
  '.......k.k.',
  '........kk.',
  '........nnr',
  'n......nnn.',
  '.nnnnnnnn..',
  '.nnnnnnn...',
], ['.n.n..n.n..'], ['n..n..n..n.']);
const SLEIGH = [
  '......ww.......',
  '.....rrr.......',
  '.....wpw.......',
  '.ee..rwr.......',
  'eyye.rrrr......',
  'rrrrrrrrrrr..r.',
  '.rrrrrrrrrrrr..',
  '..rrrrrrrrrr...',
  '...y.....y.....',
  '.yyyyyyyyyyyy..',
];

// Letters for the signs, 5 rows high: one number per row, its bits are the pixels. N, M and W are wider than 3.
const LETTERS = {
  A: [2, 5, 7, 5, 5], B: [6, 5, 6, 5, 6], C: [3, 4, 4, 4, 3], D: [6, 5, 5, 5, 6], E: [7, 4, 6, 4, 7], G: [3, 4, 5, 5, 3], H: [5, 5, 7, 5, 5],
  I: [7, 2, 2, 2, 7], K: [5, 5, 6, 5, 5], L: [4, 4, 4, 4, 7], M: [17, 27, 21, 17, 17], N: [9, 13, 11, 9, 9], R: [6, 5, 6, 5, 5],
  S: [3, 4, 2, 1, 6], T: [7, 2, 2, 2, 2], U: [5, 5, 5, 5, 7], W: [17, 17, 21, 21, 10], 0: [7, 5, 5, 5, 7], 2: [7, 1, 7, 4, 7], 7: [7, 1, 2, 2, 2],
};
const letterWidth = (ch) => Math.max(3, 32 - Math.clz32(Math.max(...LETTERS[ch])));
const textWidth = (word) => [...word].reduce((sum, ch) => sum + letterWidth(ch) + 1, -1);

// --- Drawing on a canvas context in whole pixels ---

function pen(c) {
  const rect = (x, y, w, h, colour) => { c.fillStyle = colour; c.fillRect(Math.round(x), Math.round(y), w, h); };
  const disc = (cx, cy, r, colour) => {
    for (let y = -r; y <= r; y++) {
      const half = Math.floor(Math.sqrt(r * r - y * y + r * 0.6));
      rect(cx - half, cy + y, 2 * half + 1, 1, colour);
    }
  };
  const line = (x0, y0, x1, y1, colour) => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) rect(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, 1, 1, colour);
  };
  const sprite = (rows, x, y, flip = false) => rows.forEach((row, j) => [...row].forEach((ch, i) => {
    if (ch !== '.') rect(x + (flip ? row.length - 1 - i : i), y + j, 1, 1, COLOURS[ch]);
  }));
  const text = (word, x, y, colour, size = 1) => {
    for (const ch of word) {
      const w = letterWidth(ch);
      LETTERS[ch].forEach((bits, j) => {
        for (let i = 0; i < w; i++) if (bits & (1 << (w - 1 - i))) rect(x + i * size, y + j * size, size, size, colour);
      });
      x += (w + 1) * size;
    }
  };
  return { rect, disc, line, sprite, text };
}

// --- The town, drawn once. Every building stands on the line y = base. ---

function sky(p, w, h, colours) {
  for (let y = 0; y < h; y++) {
    const at = Math.min(colours.length - 1.001, (y / h) ** 1.25 * (colours.length - 1));
    const n = Math.floor(at);
    p.rect(0, y, w, 1, colours[n]);
    for (let x = 0; x < w; x++) if (dither(x, y, at - n)) p.rect(x, y, 1, 1, colours[n + 1]);
  }
}

function house(p, x, base, w, height, seed) {
  const wall = WALLS[seed % WALLS.length];
  const top = base - height;
  p.rect(x, top, w, height, wall);
  p.rect(x + w - 2, top, 2, height, '#1d2350');
  if (seed % 3 === 0) { // stepped gable
    for (let i = 0; i < 4; i++) {
      p.rect(x + 2 + i * 3, top - 3 - i * 3, w - 4 - i * 6, 3, wall);
      p.rect(x + 2 + i * 3, top - 4 - i * 3, 3, 1, '#fff');
      p.rect(x + w - 5 - i * 3, top - 4 - i * 3, 3, 1, '#fff');
    }
  } else if (seed % 3 === 1) { // steep roof
    const slope = Math.floor(w / 2);
    for (let i = 0; i < slope; i++) {
      p.rect(x + i, top - 1 - Math.floor(i * 0.8), w - 2 * i, 1, '#6b2f4c');
      p.rect(x + i - 1, top - 2 - Math.floor(i * 0.8), 2, 2, '#fff');
      p.rect(x + w - i - 1, top - 2 - Math.floor(i * 0.8), 2, 2, '#fff');
    }
  } else { // flat roof with a chimney
    p.rect(x + 4, top - 6, 4, 6, wall);
    p.rect(x + 3, top - 7, 6, 2, '#fff');
    p.rect(x - 1, top - 2, w + 2, 2, '#fff');
  }
  for (let j = 0; j * 8 < height - 10; j++) {
    for (let i = 0; i * 6 < w - 7; i++) {
      const r = hash(seed * 31 + j * 7 + i * 3);
      p.rect(x + 3 + i * 6, top + 4 + j * 8, 3, 4, r > 0.72 ? '#1d2350' : r > 0.5 ? '#ff9d5c' : GLOW);
      p.rect(x + 2 + i * 6, top + 8 + j * 8, 5, 1, '#dfe7fb');
    }
  }
}

function gate(p, x, base) {
  const [stone, dark] = ['#d9b08a', '#a47a68'];
  p.rect(x + 4, base - 28, 72, 28, '#6b3f52');
  p.rect(x + 34, base - 28, 12, 28, '#ffb765');
  for (const at of [0, 13, 26, 46, 59, 72]) {
    p.rect(x + at, base - 28, 8, 28, stone);
    p.rect(x + at + 5, base - 28, 3, 28, dark);
    p.rect(x + at - 1, base - 2, 10, 2, dark);
  }
  p.rect(x - 2, base - 35, 84, 7, stone);
  p.rect(x - 2, base - 30, 84, 2, dark);
  p.rect(x + 14, base - 42, 52, 7, stone);
  p.rect(x + 14, base - 37, 52, 1, dark);
  p.rect(x - 2, base - 36, 16, 1, '#fff');
  p.rect(x + 66, base - 36, 16, 1, '#fff');
  p.rect(x + 14, base - 43, 52, 1, '#fff');
  // Four horses and the goddess
  const green = '#6fb59c';
  for (const at of [26, 32, 44, 50]) {
    p.rect(x + at, base - 47, 4, 3, green);
    p.rect(x + at + (at < 40 ? 0 : 3), base - 50, 2, 4, green);
    p.rect(x + at, base - 44, 1, 1, green);
    p.rect(x + at + 3, base - 44, 1, 1, green);
  }
  p.rect(x + 38, base - 52, 4, 9, green);
  p.rect(x + 39, base - 55, 2, 3, green);
  p.rect(x + 36, base - 51, 8, 1, green);
  p.rect(x + 42, base - 58, 1, 7, GLOW);
}

function reichstag(p, x, base) {
  const [stone, dark] = ['#8c86a8', '#665f8c'];
  p.rect(x, base - 24, 70, 24, stone);
  for (const at of [0, 62]) {
    p.rect(x + at, base - 32, 8, 32, stone);
    p.rect(x + at, base - 33, 8, 2, '#fff');
  }
  p.rect(x + 8, base - 25, 54, 2, '#fff');
  p.rect(x + 25, base - 28, 20, 28, stone);
  for (let i = 0; i < 6; i++) p.rect(x + 25 + i * 2, base - 29 - i, 20 - i * 4 > 0 ? 20 - i * 4 : 1, 1, i % 2 ? stone : '#fff');
  for (let i = 0; i < 5; i++) p.rect(x + 27 + i * 4, base - 22, 2, 22, dark);
  for (const at of [3, 11, 18, 48, 55, 65]) {
    p.rect(x + at, base - 19, 3, 5, GLOW);
    p.rect(x + at, base - 10, 3, 5, GLOW);
  }
  // Glass dome
  for (let i = 0; i < 11; i++) {
    const half = Math.round(Math.sqrt(121 - i * i));
    p.rect(x + 35 - half, base - 35 - i, 2 * half, 1, i % 3 ? '#ffdca0' : '#c99a86');
  }
  p.rect(x + 34, base - 46, 1, 12, '#c99a86');
}

function cathedral(p, x, base) {
  const [stone, dark, copper] = ['#77719c', '#565084', '#4fa08c'];
  p.rect(x, base - 26, 56, 26, stone);
  p.rect(x + 14, base - 36, 28, 36, stone);
  for (const at of [0, 46]) {
    p.rect(x + at, base - 36, 10, 36, stone);
    p.disc(x + at + 5, base - 37, 4, copper);
    p.rect(x + at, base - 37, 10, 2, '#fff');
    p.rect(x + at + 5, base - 46, 1, 5, GLOW);
  }
  for (let i = 0; i < 15; i++) {
    const half = Math.round(14 * Math.sqrt(1 - (i / 15) ** 2));
    p.rect(x + 28 - half, base - 37 - i, 2 * half, 1, copper);
    p.rect(x + 28 + half - 4, base - 37 - i, 3, 1, '#33796f');
  }
  p.rect(x + 14, base - 37, 28, 1, '#fff');
  p.rect(x + 20, base - 50, 9, 1, '#fff');
  p.rect(x + 25, base - 57, 6, 6, stone);
  p.rect(x + 27, base - 62, 2, 5, copper);
  p.rect(x + 27, base - 68, 1, 7, GLOW);
  p.rect(x + 25, base - 66, 5, 1, GLOW);
  for (const at of [4, 17, 23, 32, 38, 50]) p.rect(x + at, base - 22, 2, 8, GLOW);
  p.rect(x + 24, base - 12, 8, 12, dark);
  p.rect(x + 26, base - 10, 4, 10, GLOW);
}

function tvTower(p, x, base, height) {
  const ball = base - Math.round(height * 0.66);
  for (let y = ball; y < base; y++) {
    const half = 1 + Math.floor(((y - ball) / (base - ball)) ** 2 * 4);
    p.rect(x - half, y, 2 * half + 1, 1, '#b7b4d6');
    p.rect(x + 1, y, half, 1, '#7d79a8');
  }
  p.disc(x, ball, 8, '#d5d3ec');
  p.rect(x + 2, ball - 5, 5, 11, '#9a97c4');
  p.rect(x - 8, ball, 17, 2, INK);
  for (let i = -7; i < 8; i += 2) p.rect(x + i, ball, 1, 1, GLOW);
  p.rect(x - 5, ball - 8, 11, 1, '#fff');
  p.rect(x - 1, ball - 18, 3, 10, '#b7b4d6');
  for (let y = base - height; y < ball - 18; y++) p.rect(x, y, 1, 1, Math.floor(y / 4) % 2 ? '#fff' : '#d8344a');
}

function fir(p, x, base, tiers) {
  p.rect(x - 2, base - 5, 5, 6, '#6b4028');
  let y = base - 5;
  for (let t = 0; t < tiers; t++) {
    const wide = (tiers - t) * 3 + 3;
    for (let i = 0; i < 9; i++) {
      const half = Math.max(1, Math.round(wide * (1 - i / 12)));
      p.rect(x - half, y - i, 2 * half + 1, 1, i < 2 ? '#174f4b' : '#23705c');
      p.rect(x + Math.floor(half / 3), y - i, half - Math.floor(half / 3), 1, '#174f4b');
    }
    p.rect(x - wide, y - 1, 4, 2, '#fff');
    p.rect(x - wide + 4, y, 3, 1, '#dfe7fb');
    p.rect(x + wide - 3, y - 1, 4, 2, '#dfe7fb');
    y -= 7;
  }
  return y;
}

function stall(p, x, base, sign, [a, b], goods) {
  // Timber, a lit inside, a seller, goods on the counter
  p.rect(x + 2, base - 26, 40, 26, '#4a2418');
  p.rect(x + 4, base - 24, 36, 13, '#ffb35a');
  p.rect(x + 4, base - 24, 36, 3, '#c9743c');
  p.rect(x + 19, base - 20, 6, 6, '#ffd9b8');
  p.rect(x + 18, base - 22, 8, 2, a);
  p.rect(x + 20, base - 18, 1, 1, INK);
  p.rect(x + 23, base - 18, 1, 1, INK);
  p.rect(x + 17, base - 14, 10, 3, a);
  for (let i = 0; i < 5; i++) {
    const at = x + 6 + (i > 1 ? 14 : 0) + i * 4;
    p.rect(at, base - 14, 3, 3, goods[i % goods.length]);
    p.rect(at, base - 14, 1, 1, '#fff');
  }
  p.rect(x, base - 11, 44, 3, '#a4623a');
  for (let i = 0; i < 5; i++) p.rect(x + 3 + i * 8, base - 8, 7, 8, i % 2 ? '#7a4226' : '#8a4e2e');
  // Striped awning with a scalloped edge and snow on it
  for (let i = 0; i < 12; i++) {
    const colour = i % 2 ? b : a;
    p.rect(x - 2 + i * 4, base - 31, 4, 7, colour);
    p.rect(x - 1 + i * 4, base - 24, 2, 1, colour);
  }
  p.rect(x - 1, base - 33, 46, 2, '#fff');
  p.rect(x + 1, base - 34, 42, 1, '#fff');
  for (const at of [2, 11, 23, 37]) p.rect(x + at, base - 31, 4, 1, '#fff');
  // Sign
  const w = textWidth(sign) + 4;
  const left = x + 22 - Math.floor(w / 2);
  p.rect(left, base - 43, w, 9, INK);
  p.rect(left + 1, base - 42, w - 2, 7, '#7a4226');
  p.text(sign, left + 2, base - 41, '#ffe2a8');
  p.rect(left, base - 44, w, 1, '#fff');
}

function ground(p, w, h, top, lamps) {
  for (let x = 0; x < w; x++) {
    const y = top + Math.round(Math.sin(x / 17) * 1.3 + Math.sin(x / 7) * 0.7);
    p.rect(x, y, 1, h - y, '#e6ecff');
    for (let j = y; j < h; j++) {
      const lit = Math.max(0, ...lamps.map((at) => 1 - Math.hypot((x - at) / 34, (j - top) / 11)));
      const shade = 0.1 + 0.5 * ((j - top) / (h - top)) + 0.18 * Math.sin(x / 23 + j / 5);
      if (dither(x, j, lit)) p.rect(x, j, 1, 1, '#ffe0ac');
      else if (dither(x, j, shade)) p.rect(x, j, 1, 1, '#c3cff2');
    }
  }
}

// --- What lives in the scene. A visitor draws itself at age t and says whether it stays. ---

const across = (t, speed, w, size) => -size + t * speed <= w;
// Walks in from one side; everyone who walks can be startled into a hop by a tap.
function walk(frames, { speed = 1, y, pause = null, still = frames }) {
  const [w, flip] = [frames[0][0].length, Math.random() < 0.5];
  let steps = 0;
  return {
    draw(p, s) {
      const x = flip ? s.w - steps * speed : steps * speed - w;
      const resting = pause && Math.abs(x - s.w * pause.at) < speed && pause.left-- > 0;
      if (!resting) steps++;
      this.x = x + w / 2;
      this.y = y;
      const set = resting ? still : frames;
      const frame = set[Math.floor((resting ? pause.left : steps) / 3) % 2];
      if (this.hop > 0) this.hop--;
      p.sprite(frame, x, y - frame.length - [0, 3, 5, 6, 6, 5, 3][this.hop ?? 0], flip);
      return across(steps, speed, s.w, w);
    },
  };
}

const VISITORS = {
  fox: (s) => ({ layer: 'near', ...walk(FOX, { speed: 2, y: s.top + 12, pause: { at: 0.3 + Math.random() * 0.4, left: 26 }, still: [FOX[0], FOX[0]] }) }),
  bear: (s) => ({ layer: 'near', ...walk(BEAR, { y: s.top + 13, pause: { at: 0.25 + Math.random() * 0.5, left: 40 }, still: [BEAR_WAVES[0], BEAR[0]] }) }),
  pigeons: (s) => {
    const flock = [0, 1, 2].map((i) => walk(PIGEON, { y: s.top + 9 + i * 3, speed: 0.8 + i * 0.12, pause: { at: 0.3 + i * 0.17, left: 20 } }));
    return {
      layer: 'near',
      draw(p, scene) {
        const stay = flock.map((bird) => { if (this.hop > 0) bird.hop = this.hop; return bird.draw(p, scene); });
        this.hop = 0;
        ({ x: this.x, y: this.y } = flock[1]);
        return stay.some(Boolean);
      },
    };
  },
  cat: (s) => ({ layer: 'far', ...walk(CAT, { speed: 1, y: s.roof, pause: { at: 0.4 + Math.random() * 0.2, left: 30 }, still: [CAT[0], CAT[0]] }) }),
  santa: (s) => {
    const y = s.h * 0.2;
    return {
      layer: 'sky',
      draw(p, { w }, t) {
        const x = t * 1.8 - 60;
        const bob = (n) => Math.round(Math.sin(t / 5 + n) * 2);
        p.line(x + 13, y + bob(0) + 5, x + 46, y + bob(1) + 4, '#ffd27a');
        p.sprite(SLEIGH, x, y + bob(0));
        p.sprite(DEER[t >> 2 & 1], x + 21, y + bob(0.6));
        p.sprite(DEER[(t >> 2 & 1) ^ 1], x + 37, y + bob(1));
        for (let i = 1; i < 9; i++) if ((t + i) % 3) p.rect(x - i * 4, y + 8 + bob(i / 2), 1, 1, i % 2 ? GLOW : '#fff');
        return x < w;
      },
    };
  },
  star: (s) => {
    const [x, y] = [s.w * (0.1 + Math.random() * 0.5), s.h * (0.08 + Math.random() * 0.12)];
    return {
      layer: 'sky',
      draw(p, _s, t) {
        for (let i = 0; i < 12; i++) p.rect(x + t * 5 - i * 2, y + t * 1.6 - i * 0.7, i < 3 ? 2 : 1, 1, i < 5 ? '#fff' : '#8fb8ff');
        return t < 18;
      },
    };
  },
  tram: (s) => ({
    layer: 'far',
    draw(p, { w, top }, t) {
      const x = w - t * 2.2;
      for (const car of [0, 46]) {
        p.rect(x + car, top - 20, 44, 17, '#ffc62e');
        p.rect(x + car, top - 21, 44, 1, '#fff');
        p.rect(x + car, top - 8, 44, 2, INK);
        for (let i = 0; i < 5; i++) {
          p.rect(x + car + 3 + i * 8, top - 18, 6, 8, '#fff0c4');
          if (hash(i + car) > 0.4) p.rect(x + car + 5 + i * 8, top - 14, 3, 4, '#5a366f');
        }
        p.rect(x + car + 5, top - 3, 6, 3, INK);
        p.rect(x + car + 32, top - 3, 6, 3, INK);
      }
      p.line(x + 24, top - 22, x + 30, top - 29, '#8f9cc8');
      p.rect(x - 1, top - 9, 2, 2, '#fff');
      return x > -100;
    },
  }),
  gust: () => ({ layer: 'sky', draw(_p, s, t) { s.wind = Math.sin((t / 70) * Math.PI) * 2.6; return t < 70; } }),
  firework: (s) => { s.launch(); return { layer: 'sky', draw: () => false }; },
};

// Names of the visitors, never the same twice in a row.
export function nextVisitor(previous, names = Object.keys(VISITORS)) {
  return pick(names.filter((name) => name !== previous));
}

// --- The running scene ---

const LAYOUTS = {
  tv: {
    ground: 58,
    sky: SKY,
    far(p, w, base) {
      let x = -4;
      [[24, 54], [28, 44], [22, 60], [26, 40]].forEach(([wide, tall], i) => { house(p, x, base, wide, tall, i); x += wide; });
      reichstag(p, 94, base);
      [[24, 50], [22, 38]].forEach(([wide, tall], i) => { house(p, 232 + i * 24, base, wide, tall, i + 4); });
      gate(p, 152, base);
      cathedral(p, 280, base);
      house(p, 336, base, 24, 46, 6);
      house(p, 358, base, 28, 36, 8);
      tvTower(p, 368, base, 150);
      p.rect(234, base - 74, 40, 15, INK);
      p.rect(238, base - 59, 1, 6, INK);
      p.rect(268, base - 59, 1, 6, INK);
      return { sign: [239, base - 72] };
    },
    near(p, w, base) {
      stall(p, 46, base, 'GLUHWEIN', ['#d8344a', '#fff'], ['#96203a', '#d8344a']);
      stall(p, 98, base, 'BRATWURST', ['#2f9e6b', '#fff'], ['#a4562e', '#c97f1e']);
      stall(p, 242, base, 'LEBKUCHEN', ['#ffc145', '#d8344a'], ['#8a5230', '#ff9aa8', '#8a5230']);
      stall(p, 294, base, 'MANDELN', ['#4a7fe0', '#fff'], ['#c97f1e', '#8a5230', '#ffc145']);
    },
    tree: [21, 9],
    wheel: [211, 74, 27],
    lamps: [68, 120, 264, 316],
    wires: [[36, 144], [144, 238], [238, 346]],
    steam: [62, 112],
    folk: 5,
    flakes: 130,
  },
  phone: {
    ground: 34,
    sky: SKY.slice(0, 5),
    far(p, w, base) {
      for (let x = -6, i = 0; x < w; i++) { house(p, x, base, 22 + (i % 3) * 3, 34 + (i * 13) % 20, i); x += 22 + (i % 3) * 3; }
      gate(p, Math.round(w / 2) - 40, base);
      tvTower(p, w - 12, base, 116);
      return {};
    },
    near(p, w, base) { stall(p, w - 62, base, 'GLUHWEIN', ['#d8344a', '#fff'], ['#96203a', '#d8344a']); },
    tree: [15, 6],
    lamps: [40, 100],
    wires: [[-4, 60], [60, 160]],
    steam: [90],
    folk: 1,
    flakes: 60,
  },
};

export function startScene(canvas, kind) {
  const layout = LAYOUTS[kind];
  const screen = canvas.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const s = { wind: 0, sparks: [] };
  let layers;
  let stars;
  let flakes;
  let folk;
  let sign;
  let tip;
  let visitor = null;
  let last = null;
  let born = 0;
  let due = 40;
  let tick = 0;
  let party = false;

  const layer = (draw) => {
    const c = Object.assign(document.createElement('canvas'), { width: s.w, height: s.h });
    draw(pen(c.getContext('2d')));
    return c;
  };

  function build() {
    // A phone's art pixel is 3 CSS pixels; the TV's scene always has the same size.
    [s.w, s.h] = kind === 'tv' ? [384, 240] : [Math.ceil(innerWidth / 3), Math.ceil(innerHeight / 3)];
    [canvas.width, canvas.height] = [s.w, s.h];
    s.top = s.h - layout.ground;
    s.roof = s.top - 40;
    layers = {
      sky: layer((p) => {
        sky(p, s.w, s.top, layout.sky);
        const [x, y] = kind === 'tv' ? [14, 78] : [s.w - 26, 62];
        p.disc(x, y, 11, '#ffe9b8');
        for (const [dx, dy, r] of [[-4, -3, 2], [3, 3, 3], [4, -5, 1], [-5, 5, 1]]) p.disc(x + dx, y + dy, r, '#eec98f');
      }),
      far: layer((p) => { ({ sign } = layout.far(p, s.w, s.top + 1)); }),
      near: layer((p) => {
        ground(p, s.w, s.h, s.top, layout.lamps);
        layout.near(p, s.w, s.top + 4);
        tip = fir(p, layout.tree[0], s.top + 8, layout.tree[1]);
      }),
    };
    stars = Array.from({ length: Math.round(s.w / 5) }, (_, i) => [hash(i) * s.w, hash(i + 99) * s.top * 0.6, i]);
    flakes = Array.from({ length: layout.flakes }, (_, i) => ({ x: Math.random() * s.w, y: Math.random() * s.h, z: i % 3, turn: Math.random() * 6 }));
    folk = Array.from({ length: layout.folk }, (_, i) => ({ x: Math.random() * s.w, v: (i % 2 ? 1 : -1) * (0.25 + (i % 3) * 0.1), i }));
    visitor = null;
  }

  s.burst = (x, y, colours, n = 26, force = 2.4) => {
    for (let i = 0; i < n; i++) {
      const [a, v] = [(i / n) * Math.PI * 2, force * (0.45 + Math.random() * 0.55)];
      s.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 14 + Math.random() * 10, colour: pick(colours) });
    }
  };
  s.launch = () => {
    const main = pick(BRIGHT);
    s.burst(s.w * (0.08 + Math.random() * 0.84), s.h * (0.16 + Math.random() * 0.22), [main, main, '#fff'], 34, 3);
  };

  function wheel(p) {
    const [cx, up, r] = layout.wheel;
    const cy = s.top - up;
    for (const side of [-1, 1]) p.line(cx, cy, cx + side * 14, s.top, '#4a4a86');
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      p.rect(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 1, 1, (i + (tick >> 2)) % 4 ? '#7a6fc0' : GLOW);
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + tick / 90;
      const [x, y] = [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
      p.line(cx, cy, x, y, '#4a4a86');
      p.rect(x - 2, y, 5, 4, BRIGHT[i % 4]);
      p.rect(x - 1, y + 1, 3, 1, INK);
    }
    p.disc(cx, cy, 2, GLOW);
  }

  function lights(p) {
    if (sign) p.text('2027', ...sign, party && tick % 6 < 3 ? '#fff' : tick % 90 === 0 ? '#c97f1e' : '#ffc145', 2);
    for (const [x0, x1] of layout.wires) {
      for (let x = Math.max(0, x0), n = 0; x < x1; x++, n++) {
        const k = (x - x0) / (x1 - x0);
        const y = s.top - 62 + Math.round(14 * 4 * k * (1 - k));
        p.rect(x, y, 1, 1, '#2b2f5a');
        if (n % 7 === 3) p.rect(x, y + 1, 2, 2, (n / 7 + (tick >> 3)) % 5 < 1 ? '#c97f1e' : [GLOW, '#ff7d7d', '#9fe8c4'][Math.floor(n / 7) % 3]);
      }
    }
    const [tx, tiers] = layout.tree;
    for (let i = 0; i < tiers * 4; i++) {
      const row = Math.floor(i / 4);
      const wide = (tiers - row) * 3;
      const on = (i * 5 + (tick >> 3)) % 4;
      p.rect(tx - wide + ((i % 4) + 0.5) * (wide / 2) + (row % 2), s.top + 1 - row * 7 - (i % 2) * 3, 2, 2, on ? BRIGHT[i % 4] : '#174f4b');
    }
    const glint = tick % 24 < 12 ? 0 : 1;
    p.rect(tx, tip - 7 - glint, 1, 9 + 2 * glint, '#ffc145');
    p.rect(tx - 4 - glint, tip - 3, 9 + 2 * glint, 1, '#ffc145');
    p.rect(tx - 1, tip - 4, 3, 3, '#fff3c4');
    if (tick % 20 < 10) p.rect(kind === 'tv' ? 368 : s.w - 12, s.top - (kind === 'tv' ? 150 : 116), 1, 2, '#ff5d6c');
    for (const x of layout.steam) {
      for (let i = 0; i < 4; i++) {
        const t = (tick / 3 + i * 6) % 24;
        if (t < 18) p.rect(x + Math.sin(t / 3 + i) * 2, s.top - 40 - t, t < 9 ? 2 : 1, 1, '#b9c6ec');
      }
    }
  }

  function stroll(p) {
    for (const one of folk) {
      one.x = (one.x + one.v + s.w + 10) % (s.w + 10);
      const [x, y] = [Math.round(one.x) - 5, s.top + 1 + (one.i % 3) * 2];
      const coat = ['#d8344a', '#4a7fe0', '#2f9e6b', '#ffc145', '#8f5fc0'][one.i % 5];
      const step = Math.floor(tick / 4 + one.i) % 2;
      p.rect(x + 1, y - 13, 3, 2, BRIGHT[(one.i + 2) % 4]);
      p.rect(x + 1, y - 11, 3, 3, '#ffd9b8');
      p.rect(x, y - 8, 5, 5, coat);
      p.rect(x, y - 8, 5, 1, '#fff');
      p.rect(x + (step ? 0 : 1), y - 3, 1, 3, INK);
      p.rect(x + (step ? 4 : 3), y - 3, 1, 3, INK);
    }
  }

  function snow(p) {
    for (const f of flakes) {
      f.turn += 0.08;
      f.y += 0.35 + f.z * 0.35;
      f.x += Math.sin(f.turn) * 0.25 + (0.12 + s.wind) * (0.5 + f.z * 0.4);
      if (f.y > s.h) { f.y = -2; f.x = Math.random() * s.w; }
      f.x = (f.x + s.w) % s.w;
      p.rect(f.x, f.y, f.z === 2 ? 2 : 1, f.z === 2 ? 2 : 1, f.z ? '#fff' : '#a9b6e4');
    }
  }

  function sparks(p) {
    s.sparks = s.sparks.filter((k) => k.life-- > 0);
    for (const k of s.sparks) {
      k.x += k.vx;
      k.y += k.vy;
      k.vx *= 0.92;
      k.vy = k.vy * 0.92 + 0.07;
      p.rect(k.x, k.y, k.life > 12 ? 2 : 1, k.life > 12 ? 2 : 1, k.colour);
    }
  }

  function draw() {
    const p = pen(screen);
    const show = (name) => {
      if (visitor?.layer === name && !visitor.draw(p, s, tick - born)) visitor = null;
    };
    screen.drawImage(layers.sky, 0, 0);
    for (const [x, y, i] of stars) if ((tick + i * 17) % 60 > 5) p.rect(x, y, 1, 1, i % 4 ? '#8fa0dc' : '#fff');
    show('sky');
    sparks(p);
    if (layout.wheel) wheel(p);
    screen.drawImage(layers.far, 0, 0);
    show('far');
    screen.drawImage(layers.near, 0, 0);
    lights(p);
    stroll(p);
    show('near');
    snow(p);
  }

  function step() {
    tick++;
    if (!visitor && tick > due) {
      last = nextVisitor(last);
      visitor = VISITORS[last](s);
      born = tick;
      due = tick + 60 + Math.random() * 90; // 5 to 12 seconds, or as soon as this one has left
    }
    if (party && tick % 11 === 0) s.launch();
    draw();
  }

  let before = 0;
  function frame(now) {
    if (calm.matches) return;
    if (now - before >= TICK_MS) {
      before = now;
      step();
    }
    requestAnimationFrame(frame);
  }
  const start = () => { draw(); requestAnimationFrame(frame); };

  build();
  start();
  calm.addEventListener('change', start);
  if (kind === 'phone') {
    let size = innerWidth;
    // Only a turn of the phone rebuilds the scene; the keyboard changes the height alone.
    addEventListener('resize', () => { if (innerWidth !== size) { size = innerWidth; build(); draw(); } });
  }

  // A tap on the scenery: fireworks in the sky, a puff of snow on the ground, a hop from an animal.
  document.addEventListener('pointerdown', (event) => {
    if (calm.matches || event.target.closest('button,input,textarea,label,.card')) return;
    const box = canvas.getBoundingClientRect();
    const [x, y] = [((event.clientX - box.left) / box.width) * s.w, ((event.clientY - box.top) / box.height) * s.h];
    if (visitor?.x !== undefined && Math.hypot(visitor.x - x, visitor.y - 8 - y) < 18) visitor.hop = 6;
    else if (y < s.top) s.burst(x, y, [pick(BRIGHT), '#fff']);
    else s.burst(x, y, ['#fff', '#b9c6ec'], 14, 1.6);
  });

  return {
    // Fireworks for a right answer; at the end of the game they do not stop.
    cheer() { if (!calm.matches) for (let i = 0; i < 4; i++) setTimeout(s.launch, i * 260); },
    setParty(on) { party = on; },
  };
}
