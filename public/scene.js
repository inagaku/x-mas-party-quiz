// The Christmas market behind the TV and the phones, painted on a canvas like a postcard of the
// sixties. Decoration only: nothing here knows or shows anything about the game.
// The drawings are SVG markup (market.js, people.js, animals.js). What stands still is painted
// once into layers; what moves is painted in every frame.
import { bear, NAMES as ANIMALS, rider } from './animals.js';
import { CAFES, PHONE, rocket, tram, TV, wheel } from './market.js';
import { cafe, COUNT, person } from './people.js';

const FRAME_MS = 10; // every frame of a 60 Hz screen, every second one at 120 Hz: phones play on battery all evening
const BRIGHT = ['#ffc145', '#ff5d6c', '#7fe0b0', '#8fb8ff', '#fff'];
const between = (a, b) => a + Math.random() * (b - a);
const pick = (items) => items[Math.floor(Math.random() * items.length)];

// A guest's name, never the same twice in a row.
export function nextVisitor(previous, names = ANIMALS) {
  return pick(names.filter((name) => name !== previous));
}

// How far a point is from the nearest of the boxes; 0 inside one, Infinity without any.
export const gapTo = (boxes, x, y) => Math.min(Infinity, ...boxes.map((b) => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.y0 - y, 0, y - b.y1))));

// --- SVG markup on a canvas ---

// Every shape as path data: old phones have no roundRect.
const oval = (x, y, rx, ry) => `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0z`;
const SHAPES = {
  path: (el) => el.getAttribute('d'),
  circle: (_el, n) => oval(n('cx'), n('cy'), n('r'), n('r')),
  ellipse: (_el, n) => oval(n('cx'), n('cy'), n('rx'), n('ry')),
  rect(_el, n) {
    const [x, y, w, h] = ['x', 'y', 'width', 'height'].map(n);
    const r = Math.min(n('rx'), w / 2, h / 2);
    const turn = (dx, dy) => `a${r} ${r} 0 0 1 ${dx} ${dy}`;
    return r ? `M${x + r} ${y}h${w - 2 * r}${turn(r, r)}v${h - 2 * r}${turn(-r, r)}h${2 * r - w}${turn(-r, -r)}v${2 * r - h}${turn(r, -r)}z` : `M${x} ${y}h${w}v${h}h${-w}z`;
  },
};

function read(el, inherited) {
  const own = (name) => el.getAttribute(name) ?? inherited[name];
  const n = (name) => parseFloat(el.getAttribute(name) ?? 0);
  const m = el.transform?.baseVal.consolidate()?.matrix;
  const style = Object.fromEntries(['fill', 'stroke'].map((name) => [name, own(name)]));
  const node = { classes: el.classList, m: m && [m.a, m.b, m.c, m.d, m.e, m.f], alpha: parseFloat(el.getAttribute('opacity') ?? 1), ...style };
  if (SHAPES[el.localName]) {
    node.path = new Path2D(SHAPES[el.localName](el, n));
    node.width = n('stroke-width') || 1;
    node.cap = el.getAttribute('stroke-linecap') ?? 'butt';
    node.join = el.getAttribute('stroke-linejoin') ?? 'miter';
    node.dash = (el.getAttribute('stroke-dasharray') ?? '').split(' ').filter(Boolean).map(Number);
  } else if (el.localName === 'text') {
    Object.assign(node, { text: el.textContent, x: n('x'), y: n('y'), centred: el.hasAttribute('text-anchor'), font: `${el.getAttribute('font-weight')} ${n('font-size')}px ${el.getAttribute('font-family')}`, spacing: `${n('letter-spacing')}px` });
  } else node.kids = [...el.children].map((kid) => read(kid, style));
  return node;
}
const parse = (markup) => read(new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${markup}</svg>`, 'image/svg+xml').documentElement, { fill: '#000', stroke: 'none' });

// pose: { class: (c) => ... } moves the parts of a drawing that carry that class.
function paint(c, node, pose = {}) {
  c.save();
  if (node.m) c.transform(...node.m);
  for (const name of node.classes) pose[name]?.(c);
  c.globalAlpha *= node.alpha;
  if (node.kids) for (const kid of node.kids) paint(c, kid, pose);
  else if (node.text) {
    c.font = node.font;
    c.letterSpacing = node.spacing;
    c.textAlign = node.centred ? 'center' : 'left';
    c.fillStyle = node.fill;
    c.fillText(node.text, node.x, node.y);
  } else {
    if (node.fill !== 'none') { c.fillStyle = node.fill; c.fill(node.path); }
    if (node.stroke !== 'none') {
      c.strokeStyle = node.stroke;
      c.lineWidth = node.width;
      c.lineCap = node.cap;
      c.lineJoin = node.join;
      c.setLineDash(node.dash);
      c.stroke(node.path);
    }
  }
  c.restore();
}

// --- Movement ---

const ease = (t) => t * t * (3 - 2 * t);
// Value at t (0 to 1) between the marks [when, value].
function along(marks, t) {
  const next = marks.findIndex(([when]) => when > t);
  if (next < 1) return marks.at(next).at(1);
  const [[t0, a], [t1, b]] = [marks[next - 1], marks[next]];
  return a + (b - a) * ease((t - t0) / (t1 - t0));
}
const turn = (c, degrees, x, y) => { c.translate(x, y); c.rotate((degrees * Math.PI) / 180); c.translate(-x, -y); };
const NOD = [[0, 0], [0.06, 6], [0.12, -3], [0.18, 6], [0.24, -3], [0.3, 6], [0.38, -5], [0.46, 0], [1, 0]];
const TELL = [[0, 0], [0.08, -72], [0.15, -48], [0.22, -72], [0.3, -48], [0.42, 0], [1, 0]];
const SIP = [[0, 0], [0.7, 0], [0.78, 1], [0.9, 1], [1, 0]];

const nodding = (t) => ({ head: (c) => turn(c, along(NOD, (t / 7) % 1), 0, -66) });
const steaming = (t) => ({ steam(c) { const k = (1 - Math.cos(t * 1.57)) / 2; c.translate(0, -3 * k); c.globalAlpha *= 1 - 0.6 * k; } });
const talking = (t) => ({ ...nodding(t), ...steaming(t), arm: (c) => turn(c, along(TELL, (t / 7) % 1), 1, -57) });
const walking = (t) => {
  const swing = 17 * Math.cos(t * 5);
  return {
    ...steaming(t),
    a: (c) => turn(c, swing, 0, -28),
    b: (c) => turn(c, -swing, 0, -28),
    arm: (c) => turn(c, -swing, 1, -57),
    who: (c) => c.translate(0, -1.6 * Math.abs(Math.sin(t * 5))),
  };
};
// Each friend at a table nods and sips in their own time.
const dining = (t, seed) => {
  let own = t + seed;
  return {
    ...steaming(t),
    friend: () => { own += 3.3; },
    head: (c) => turn(c, along(NOD, (own / 7) % 1), 0, -66),
    sip(c) { const k = along(SIP, (own / 8) % 1); c.translate(-5 * k, -7 * k); turn(c, -16 * k, 1, -57); },
  };
};

// The top of the snow hill in front, as three curves: [from, to, y0, bend, y1].
const HILL = [[-20, 640, 738, 700, 738], [640, 1240, 738, 776, 740], [1240, 1620, 740, 704, 722]];
function hill(x) {
  const [x0, x1, y0, bend, y1] = HILL.find((h) => x <= h[1]) ?? HILL[2];
  const t = Math.min(1, Math.max(0, (x - x0) / (x1 - x0)));
  return (1 - t) ** 2 * y0 + 2 * t * (1 - t) * bend + t * t * y1 + 24;
}

// --- Guests: play(c, dt) paints a guest dt seconds later and says whether it stays. ---

function flower(c, x, y, r, [a, b], age) {
  const t = age / 2.1;
  const size = 1 - (1 - Math.min(1, t * 1.6)) ** 3;
  c.save();
  c.translate(x, y + Math.max(0, t - 0.5) * 50);
  c.scale(size, size);
  c.globalAlpha = Math.min(1, 2 - 2 * t);
  c.lineCap = 'round';
  c.lineWidth = 3.5;
  for (let i = 0; i < 20; i++) {
    const long = i % 2 ? r * 0.62 : r;
    c.fillStyle = c.strokeStyle = i % 2 ? b : a;
    c.beginPath();
    c.moveTo(0, -r * 0.2);
    c.lineTo(0, -long);
    c.stroke();
    c.beginPath();
    c.arc(0, -long - 7, i % 2 ? 3.5 : 5.5, 0, 7);
    c.fill();
    c.rotate(Math.PI / 10);
  }
  c.restore();
}

// A paper burst: rises from behind the roofs, or opens at once where someone tapped.
function burst(x, y, r, from, layer = 'sky') {
  const colours = [pick(BRIGHT), pick(BRIGHT)];
  let age = from ? 0 : 0.8;
  return {
    layer, burst: { x, y, r },
    play(c, dt) {
      age += dt;
      if (age < 0.8) {
        const rise = y + (from - y) * (1 - age / 0.8) ** 2.2;
        c.strokeStyle = colours[0];
        c.lineWidth = 4;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(x, rise);
        c.lineTo(x, rise + r * 0.6);
        c.stroke();
      } else flower(c, x, y, r, colours, age - 0.8);
      return age < 2.88;
    },
  };
}

function comet(x, y) {
  const [tilt, size] = [between(0.24, 0.45), between(0.55, 1)];
  let age = 0;
  return {
    layer: 'sky',
    play(c, dt) {
      age += dt / 1.5;
      c.save();
      c.translate(x, y);
      c.rotate(tilt);
      c.scale(size, size);
      c.translate(620 * age ** 1.6, 0);
      c.globalAlpha = Math.max(0, Math.min(1, age / 0.15, (1 - age) / 0.3));
      paint(c, COMET());
      c.restore();
      return age < 1;
    },
  };
}
// Drawings are read when first needed: Node tests import this file and have no DOM.
const once = (make) => { let made; return () => (made ??= make()); };
const COMET = once(() => parse('<path d="M0 0L-190 -7Q-200 0 -190 7z" fill="#8fb8ff" opacity=".55"/><path d="M0 0L-110 -4V4z" fill="#fff"/><path d="M0 -17Q2 -2 17 0Q2 2 0 17Q-2 2 -17 0Q-2 -2 0 -17z" fill="#fff3c4"/>'));
const TRAM = once(() => parse(tram));
const BEAR = once(() => parse(bear));
const ROCKET = once(() => parse(rocket));

function puff(x, y) {
  const bits = Array.from({ length: 12 }, () => ({ x, y, vx: between(-90, 90), vy: between(-190, -60), r: between(3, 7) }));
  let age = 0;
  return {
    layer: 'slope',
    play(c, dt) {
      age += dt;
      c.fillStyle = '#fff';
      for (const b of bits) {
        b.x += b.vx * dt;
        b.y += (b.vy += 420 * dt) * dt;
        c.beginPath();
        c.arc(b.x, b.y, Math.max(0, b.r * (1 - age)), 0, 7);
        c.fill();
      }
      return age < 1;
    },
  };
}

// An animal crosses on skis or a snowboard. Two jumps in a run: a full row of twelve snowmen hides whoever stays on the ground.
function run(name) {
  const board = Math.random() < 0.5;
  const drawing = parse(rider(name, board ? 'board' : 'ski'));
  const first = between(150, 260);
  const jumps = [first, first + between(610, 700)].map((from) => ({ from, length: between(440, 520), height: between(95, 120) }));
  const flip = board ? pick(jumps) : null;
  const [way, speed] = [pick([1, -1]), between(210, 260)];
  let gone = -110;
  let t = 0;
  return {
    layer: 'slope',
    tap() { if (!jumps.some((j) => gone > j.from && gone < j.from + j.length)) jumps.unshift({ from: gone, length: 240, height: 70 }); },
    play(c, dt) {
      t += dt;
      gone += speed * dt;
      const x = way > 0 ? gone : 1600 - gone;
      const jump = jumps.find((j) => gone > j.from && gone < j.from + j.length);
      const u = jump ? (gone - jump.from) / jump.length : 0;
      const y = hill(x) - (jump ? 4 * jump.height * u * (1 - u) : 0);
      const slope = (Math.atan2(hill(x + way * 8) - hill(x), 8) * 180) / Math.PI;
      Object.assign(this, { x, y: y - 40 });
      c.save();
      c.translate(x, y);
      c.scale(way * 0.6, 0.6);
      // up on the way up, down on the way down; one jump on a snowboard also turns over
      turn(c, jump ? (u - 0.5) * 44 - (jump === flip ? 360 * ease(u) : 0) : slope, 0, -50);
      if (!jump) {
        c.fillStyle = '#fff';
        for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(-50 - i * 9 - (t * 40 + i * 3) % 6, -4 - (i % 3) * 8, 6 - i * 0.7, 0, 7); c.fill(); }
      }
      paint(c, drawing, { tails: (k) => turn(k, 9 * Math.sin(t * 9), 0, -69) });
      c.restore();
      return gone < 1720;
    },
  };
}

const TOWN_GUESTS = {
  // The Berlin bear walks in, stops to wave, and walks on.
  bear() {
    const [way, stop] = [pick([1, -1]), between(480, 1120)];
    let [x, wave, t, hop] = [way > 0 ? -60 : 1660, 5, 0, 0];
    return {
      layer: 'market',
      tap() { hop = 0.5; },
      play(c, dt) {
        t += dt;
        hop = Math.max(0, hop - dt);
        const waving = wave > 0 && (x - stop) * way >= 0;
        if (waving) wave -= dt; else x += way * 42 * dt;
        const y = 728 - 30 * Math.sin(hop * 2 * Math.PI);
        Object.assign(this, { x, y: y - 60 });
        c.save();
        c.translate(x, y);
        c.scale(way, 1);
        paint(c, BEAR(), waving ? { wave: (k) => turn(k, -128 + 14 * Math.sin(t * 8), 19, -62) } : walking(t));
        c.restore();
        return x > -80 && x < 1680;
      },
    };
  },
  tram() {
    let x = 1640;
    return {
      layer: 'town',
      play(c, dt) {
        x -= 150 * dt;
        c.save();
        c.translate(x, 706);
        paint(c, TRAM());
        c.restore();
        return x > -500;
      },
    };
  },
  gust(s) {
    let t = 0;
    return { layer: 'sky', play(_c, dt) { t += dt; s.wind = t < 6 ? Math.sin((t / 6) * Math.PI) * 190 : 0; return t < 6; } };
  },
};

// --- People: mostly they stand and talk, now and then a group strolls on. ---

function crowd() {
  const drawings = Array.from({ length: COUNT }, (_, i) => Object.fromEntries(['', 'gift', 'mug'].map((hold) => [hold, parse(person(i, hold))])));
  const tables = CAFES.map((one) => ({ x: one[0], drawing: parse(cafe(...one)) }));
  const groups = [];
  function company(x) {
    const here = x !== undefined;
    const kind = here ? pick(['two', 'two', 'child']) : pick(['one', 'two', 'two', 'child']);
    const a = Math.floor(Math.random() * COUNT);
    const b = (a + 1 + Math.floor(Math.random() * (COUNT - 1))) % COUNT;
    const someone = (i, dx, size, hold = '') => ({ dx, size, drawing: drawings[i][hold], own: between(0, 7) });
    const way = pick([1, -1]);
    groups.push({
      people: kind === 'one' ? [someone(a, 0, 1, pick(['', 'gift', 'mug']))] : [someone(b, 21, kind === 'child' ? 0.66 : 0.97), someone(a, -21, 1)],
      kind, way, near: Math.random() < 0.5, x: x ?? (way > 0 ? -60 : 1660),
      speed: between(13, 20), walk: between(10, 40), rest: here ? between(8, 60) : 0, facing: here ? 1 : 0,
    });
  }
  for (const x of [250, 580, 720, 1038, 1340]) company(x + between(-12, 12));

  // Room to stop: on the market, clear of the café tables and of others who are talking.
  const free = (g) => g.x > 190 && g.x < 1410 && tables.every(({ x }) => Math.abs(x - g.x) > 88)
    && groups.every((o) => o === g || o.rest <= 0 || Math.abs(o.x - g.x) > 84);
  function step(g, dt) {
    if (g.rest > 0) {
      g.rest -= dt;
      // one group walks at a time, the others keep talking
      if (g.rest <= 0 && groups.some((o) => o !== g && o.rest <= 0)) g.rest = between(4, 12);
      if (g.rest <= 0) g.walk = between(5, 12);
    } else {
      g.x += g.way * g.speed * dt;
      g.walk -= dt;
      if (g.walk < 0 && free(g)) g.rest = g.kind === 'one' ? between(10, 20) : between(30, 60);
    }
    g.facing = Math.min(1, Math.max(0, g.facing + (g.rest > 0 ? dt : -dt) / 0.35));
  }
  function show(c, g, t) {
    c.save();
    c.translate(g.x, g.near ? 726 : 713);
    c.scale(g.way, 1);
    for (const { dx, size, drawing, own } of g.people) {
      c.save();
      c.translate(dx, 0);
      // the one in front turns round to talk
      c.scale(size * (dx > 0 ? 1 - 2 * ease(g.facing) : 1), size);
      const pose = g.rest > 0 ? talking(t + own) : walking(t + own);
      pose.who?.(c);
      paint(c, drawing, pose);
      c.restore();
    }
    c.restore();
  }
  return (c, dt, t) => {
    for (const g of [...groups]) {
      step(g, dt);
      if (g.x < -70 || g.x > 1670) { groups.splice(groups.indexOf(g), 1); company(); }
    }
    for (const g of groups) if (!g.near) show(c, g, t);
    tables.forEach(({ drawing }, i) => paint(c, drawing, dining(t, i * 2.3)));
    for (const g of groups) if (g.near) show(c, g, t);
  };
}
// Two friends by the stall on the phone.
function pair() {
  const friends = [[142, 1, parse(person(0))], [170, -1, parse(person(1))]];
  return (c, _dt, t) => friends.forEach(([x, way, drawing], i) => {
    c.save();
    c.translate(x, 750);
    c.scale(way * 0.62, 0.62);
    paint(c, drawing, talking(t + i * 3.5));
    c.restore();
  });
}

// --- The running scene ---

// Behind the town: the rocket's way across the sky as two curves, and the big wheel.
// It passes below the titles of every round and climbs only at the moon.
const FLIGHT = [[[-420, 500], [400, 425], [1180, 385]], [[1180, 385], [1560, 365], [2300, -330]]];
function flight(c, t, trail) {
  const at = (t / 13) % 2;
  const [[x0, y0], [x1, y1], [x2, y2]] = FLIGHT[Math.floor(at)];
  const u = at % 1;
  const mix = (a, b, d) => (1 - u) ** 2 * a + 2 * u * (1 - u) * b + u * u * d;
  c.save();
  c.translate(mix(x0, x1, x2), mix(y0, y1, y2));
  c.rotate(Math.atan2((1 - u) * (y1 - y0) + u * (y2 - y1), (1 - u) * (x1 - x0) + u * (x2 - x1)));
  c.scale(1.4, 1.4);
  paint(c, ROCKET(), { trail: (k) => { k.globalAlpha *= trail; } });
  c.restore();
}
const WHEEL = once(() => parse(`<g transform="translate(958 560)">${wheel(112)}</g>`));

const KINDS = {
  tv: {
    drawing: TV, ground: 700, flakes: 110, people: crowd,
    behind(c, t, trail) {
      flight(c, t + 9, trail);
      const angle = t * 4;
      paint(c, WHEEL(), { spin: (k) => turn(k, angle, 0, 0), hang: (k) => turn(k, -angle, 0, 0) });
    },
    // to the right of the title; at the end of the game anywhere below it
    rocketRange: [860, 1420], burst: [110, 330, 60, 115], finale: [160, 1440, 260, 440], comet: [120, 900, 20, 170],
    cheer: [60, 1540, 70, 600], // wherever the cards leave room, also in front of the town
    events: { fireworks: [5, 10, 20], comet: [12, 35, 70], animal: [9, 45, 90], town: [25, 40, 80] },
  },
  phone: {
    drawing: PHONE, ground: 742, flakes: 46, people: pair,
    rocketRange: [60, 330], burst: [90, 300, 34, 62], finale: [60, 330, 90, 300], comet: [0, 120, 60, 240],
    events: { comet: [20, 40, 80] },
  },
};

// Paper grain: fine dark specks, the same tile everywhere.
const grain = once(() => {
  const tile = Object.assign(document.createElement('canvas'), { width: 256, height: 256 });
  const c = tile.getContext('2d');
  const image = c.createImageData(256, 256);
  for (let i = 0; i < image.data.length; i += 4) image.data.set([26, 26, 20, Math.random() ** 4 * 45], i);
  c.putImageData(image, 0, 0);
  return tile;
});

export function startScene(canvas, name) {
  const kind = KINDS[name];
  const c = canvas.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const drawings = Object.fromEntries(Object.entries(kind.drawing).map(([key, markup]) => [key, parse(markup)]));
  const people = kind.people();
  const s = { wind: 0 };
  const due = Object.entries(kind.events).map(([event, [first, from, to]]) => ({ event, left: first, from, to }));
  const last = {};
  let guests = [];
  let layers;
  let flakes;
  let view;
  let t = 0;
  let party = false;
  let nextLaunch = 0;

  let watched = [];
  let texts = []; // where the text stands, in the units of the scene
  let covers = []; // and the cards, which hide what is behind them
  let cards = [];
  let trail = 1; // beside a card the flame of the rocket looks like a part of it
  let nextLook = 0;
  const place = (px, py) => {
    const box = canvas.getBoundingClientRect();
    return [view.left + ((px - box.left) / box.width) * (view.right - view.left), view.top + ((py - box.top) / box.height) * (view.bottom - view.top)];
  };
  function look() {
    nextLook = t + 0.5; // pages scroll and fonts arrive late
    const box = (shape) => {
      const { left, top, right, bottom } = shape.getBoundingClientRect();
      const [[x0, y0], [x1, y1]] = [place(left, top), place(right, bottom)];
      return { x0, y0, x1, y1 };
    };
    texts = watched.map((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return box(range);
    });
    covers = cards.map(box);
  }

  const isClear = ({ x, y, r }) => gapTo(texts, x, y) > r + 15;

  const world = (k) => k.setTransform(view.k, 0, 0, view.k, -view.left * view.k, -view.top * view.k);
  // Only a layer's own band of the picture is kept, from y0 down to y1.
  function layer(drawing, y0 = view.top, y1 = view.bottom) {
    const from = Math.max(0, Math.floor((y0 - view.top) * view.k));
    const image = Object.assign(document.createElement('canvas'), { width: canvas.width, height: Math.ceil((y1 - view.top) * view.k) - from });
    const k = image.getContext('2d');
    world(k);
    k.translate(0, -from / view.k);
    paint(k, drawing);
    k.setTransform(1, 0, 0, 1, 0, 0);
    k.globalCompositeOperation = 'source-atop';
    k.fillStyle = k.createPattern(grain(), 'repeat');
    k.fillRect(0, 0, image.width, image.height);
    return { image, from };
  }

  function build() {
    if (name === 'tv') {
      // Always 16:10; a 16:9 window cuts off the top of the sky.
      [canvas.width, canvas.height] = [1920, 1200];
      view = { k: 1.2, left: 0, top: -100, right: 1600, bottom: 900 };
    } else {
      const sharp = Math.min(devicePixelRatio, 2);
      const [w, h] = [innerWidth, innerHeight];
      const scale = Math.max(h / 844, Math.min(w, 500) / 390, w / 780);
      [canvas.width, canvas.height] = [Math.ceil(w * sharp), Math.ceil(h * sharp)];
      view = { k: scale * sharp, left: 195 - w / scale / 2, top: 844 - h / scale, right: 195 + w / scale / 2, bottom: 844 };
    }
    const g = kind.ground;
    layers = { sky: layer(drawings.sky), town: layer(drawings.town, g - 440), market: layer(drawings.market, g - 270, g + 60), front: layer(drawings.front, g - 420) };
    const [w, h] = [view.right - view.left, view.bottom - view.top];
    flakes = Array.from({ length: kind.flakes }, (_, i) => ({ x: view.left + Math.random() * w, y: view.top + Math.random() * h, z: between(0.4, 1), turn: Math.random() * 6, star: i % 5 === 0 }));
  }

  // cheer: a range where the burst must also be clear of the cards, and stands in front of the town.
  const launch = (cheer) => {
    const [y0, y1, r0, r1] = kind.burst;
    const [left, right, top, low] = cheer ?? (party ? kind.finale : [...kind.rocketRange, y0, y1]);
    // A few tries for a spot clear of the text; with none, this one is not launched.
    for (let i = 0; i < (cheer ? 60 : 20); i++) {
      const [x, y, r] = [between(left, right), between(top, low), between(r0, r1)];
      if (isClear({ x, y, r }) && !(cheer && gapTo(covers, x, y) < r * 0.6)) { guests.push(burst(x, y, r, kind.ground - 80, cheer ? 'slope' : 'sky')); return; }
    }
  };
  const EVENTS = {
    fireworks() { const n = pick([1, 2, 3, 3]); for (let i = 0; i < n; i++) setTimeout(launch, i * between(280, 520), null); },
    comet() { const [x0, x1, y0, y1] = kind.comet; guests.push(comet(between(x0, x1), between(y0, y1))); },
    animal() { last.animal = nextVisitor(last.animal); guests.push(run(last.animal)); },
    town() { last.town = nextVisitor(last.town, Object.keys(TOWN_GUESTS)); guests.push(TOWN_GUESTS[last.town](s)); },
  };

  function snow(dt) {
    const [w, h] = [view.right - view.left, view.bottom - view.top];
    c.fillStyle = c.strokeStyle = '#fff';
    c.lineWidth = 2.5;
    c.lineCap = 'butt';
    c.setLineDash([]);
    for (const f of flakes) {
      f.turn += dt;
      f.y += 60 * f.z * dt;
      f.x += (Math.sin(f.turn * 0.7) * 9 + s.wind * f.z) * dt;
      if (f.y > view.bottom + 12) f.y -= h + 24;
      f.x = view.left + ((f.x - view.left + w) % w);
      const gap = gapTo(texts, f.x, f.y);
      if (gap < 6) continue; // white flakes beside white letters read as commas and dots
      c.save();
      c.globalAlpha = Math.min(1, (gap - 6) / 20);
      c.translate(f.x, f.y);
      c.scale(f.z, f.z);
      c.beginPath();
      if (f.star) {
        c.rotate(f.turn * 0.4);
        for (let i = 0; i < 3; i++) { c.rotate(Math.PI / 3); c.moveTo(0, -11); c.lineTo(0, 11); }
        c.stroke();
      } else {
        c.arc(0, 0, 4.5, 0, 7);
        c.fill();
      }
      c.restore();
    }
  }

  function draw(dt) {
    world(c);
    const put = ({ image, from }) => { c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(image, 0, from); world(c); };
    const play = (where) => { guests = guests.filter((guest) => guest.layer !== where || guest.play(c, dt)); };
    put(layers.sky);
    let i = 0;
    paint(c, drawings.stars, { twinkle: (k) => { k.globalAlpha *= 0.65 + 0.35 * Math.sin(t * 1.3 + i++ * 2.4); } });
    play('sky');
    kind.behind?.(c, t, trail);
    put(layers.town);
    play('town');
    put(layers.market);
    let n = 0;
    paint(c, drawings.wires, { bulb: (k) => { if ((t / 4 + (n++ % 5) * 0.2) % 1 > 0.75) k.globalAlpha *= 0.35; } });
    people(c, dt, t);
    play('market');
    put(layers.front);
    play('slope');
    snow(dt);
  }

  function step(dt) {
    t += dt;
    if (t > nextLook) look();
    for (const one of due) if ((one.left -= dt) < 0) { one.left = between(one.from, one.to); EVENTS[one.event](); }
    if (party && t > nextLaunch) { nextLaunch = t + 0.9; launch(); }
    trail = Math.min(1, Math.max(0, trail + (covers.length ? -dt : dt) * 3));
    draw(dt);
  }

  let before = 0;
  function frame(now) {
    if (calm.matches) return;
    if (now - before >= FRAME_MS) {
      // after a pause in the background the scene goes on from where it stopped
      step(Math.min(now - before, 100) / 1000);
      before = now;
    }
    requestAnimationFrame(frame);
  }
  const start = () => {
    if (calm.matches) guests = [];
    draw(0);
    requestAnimationFrame(frame);
  };

  build();
  start();
  calm.addEventListener('change', start);
  // The signs of the stalls are part of a layer: paint it again when their font is here.
  document.fonts.load('900 22px Nunito', 'GLÜHWEIN').then(() => { build(); if (calm.matches) draw(0); }, () => {});
  if (name === 'phone') {
    let size = innerWidth;
    // Only a turn of the phone rebuilds the scene; the keyboard changes the height alone.
    addEventListener('resize', () => { if (innerWidth !== size) { size = innerWidth; build(); draw(0); } });
  }

  // A tap on the scenery: fireworks in the sky, a puff of snow on the ground, a hop from a guest.
  document.addEventListener('pointerdown', (event) => {
    if (calm.matches || event.target.closest('button,input,textarea,label,.card')) return;
    const [x, y] = place(event.clientX, event.clientY);
    const guest = guests.find((one) => one.tap && Math.hypot(one.x - x, one.y - y) < 70);
    if (guest) guest.tap();
    else if (y < kind.ground) guests.push(burst(x, y, between(kind.burst[2], kind.burst[3])));
    else guests.push(puff(x, y));
  });

  return {
    // Fireworks for a right answer; at the end of the game they do not stop.
    cheer() { if (!calm.matches) for (let i = 0; i < 5; i++) setTimeout(launch, i * 230, kind.cheer); },
    setParty(on) { party = on; },
    // Text that stands right on the scene: snow and fireworks leave it readable. over: cards that would hide a cheer.
    keepClear(elements, over = []) {
      watched = [...elements];
      cards = [...over];
      look();
      // Fireworks of the page before go out where the new text stands.
      guests = guests.filter((guest) => !guest.burst || isClear(guest.burst));
      if (calm.matches) draw(0);
    },
  };
}
