// The town and the Christmas market as SVG markup, for public/scene.js to paint. Pure functions; everything stands on y = 0.
const SKY = ['#10142e', '#161c40', '#20285a', '#352e6a', '#5a366f', '#8f406c', '#cb5a5f', '#f08a55'];
const [INK, SNOW, SHADE, RED, GOLD, FIR, FIR_LOW, BLUE] = ['#1a1733', '#f3f6ff', '#b9c6ec', '#d8344a', '#ffc145', '#2f9e6b', '#174f4b', '#4a7fe0'];
const [TIMBER, LIGHT, DARK, BREAD, WARM] = ['#7a4226', '#8a4e2e', '#4a2418', '#e0b987', '#d98a2a'];
const times = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const rect = (x, y, w, h, fill, more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${more}/>`;
const dot = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const put = (x, y, s, inner) => `<g transform="translate(${x} ${y}) scale(${s})">${inner}</g>`;

// The evening sky, printed in flat inks.
const sky = (colours, w, base, left = 0) => rectSky(colours[0], w, left) + colours.slice(1).map((c, i) => {
  const y = base * ((i + 1) / 7) ** 0.8;
  const d = 26 - i * 2;
  return `<path fill="${c}" d="M${left} ${y}Q${left + w * 0.25} ${y - (i % 2 ? d : -d)} ${left + w * 0.5} ${y}T${left + w} ${y}V900H${left}z"/>`;
}).join('');
const rectSky = (c, w, left) => rect(left, -400, w, 1300, c);

// The back row of the town: evening walls, small lit windows, snow on the roofs.
const WALLS = ['#2c3566', '#43326a', '#27456f', '#54355f', '#363c78'];
function house(x, y, w, h, i) {
  const wall = WALLS[i % 5];
  const steps = [0, 1, 2, 3];
  const roof = [
    () => steps.map((n) => rect(n * w * 0.12 + w * 0.06, -h - 13 - n * 13, w * 0.88 - n * w * 0.24, 14, wall)
      + [n * w * 0.12 + w * 0.06, w * 0.94 - n * w * 0.12 - w * 0.12].map((sx) => rect(sx, -h - 17 - n * 13, w * 0.12, 5, SNOW)).join('')).join(''),
    () => `<path fill="#6b2f4c" d="M-3 ${-h}L${w / 2} ${-h - w * 0.5}L${w + 3} ${-h}z"/><path fill="none" stroke="${SNOW}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round" d="M-4 ${-h}L${w / 2} ${-h - w * 0.5}L${w + 4} ${-h}"/>`,
    () => rect(w * 0.18, -h - 24, 15, 24, wall) + rect(w * 0.18 - 3, -h - 28, 21, 6, SNOW) + rect(-3, -h - 6, w + 6, 8, SNOW),
  ][i % 3]();
  const [cols, rows] = [Math.floor((w - 16) / 25), Math.floor((h - 14) / 34)];
  const left = (w - 8 - cols * 25 + 13) / 2;
  const panes = times(rows, (f) => times(cols, (c) => {
    const n = (i * 31 + f * 7 + c * 13) % 10;
    return rect(left + c * 25, -h + 16 + f * 34, 12, 17, n > 6 ? '#1d2350' : n > 4 ? '#ff9d5c' : '#ffd27a') + rect(left - 2 + c * 25, -h + 33 + f * 34, 16, 3, SHADE);
  }));
  return put(x, y, 1, rect(0, -h, w, h, wall) + rect(w - 8, -h, 8, h, '#1d2350') + roof + panes);
}

const BERRY = '#a81f38';
const mug = (x) => `<path fill="none" stroke="${BERRY}" stroke-width="3" d="M${x + 11} -62h5v7h-5"/>${rect(x, -66, 12, 15, BERRY)}${rect(x, -66, 12, 3, SNOW)}<path d="M${x + 5} -70q-4 -5 0 -9t0 -9" fill="none" stroke="${SNOW}" stroke-width="2" opacity=".8"/>`;
const heart = (x, y, s = 1) => `<path d="M${x} ${y - 22}V${y - 9}" stroke="${RED}" stroke-width="2"/>${put(x, y, s, `<path d="M0 11C-20 -3 -10 -16 0 -7C10 -16 20 -3 0 11z" fill="${TIMBER}" stroke="${SNOW}" stroke-width="2.500"/><circle cy="-1" r="2.500" fill="${GOLD}"/>`)}`;
const GOODS = {
  'GLÜHWEIN': [-60, -38, 26, 48].map(mug).join(''),
  'BRATWURST': `${rect(-66, -56, 50, 5, INK)}${[-64, -50, -36].map((x) => `<rect x="${x}" y="-65" width="13" height="8" rx="4" fill="#a4562e"/>`).join('')}${[24, 46].map((x) => `<rect x="${x}" y="-60" width="20" height="9" rx="4.500" fill="${BREAD}"/><rect x="${x - 3}" y="-64" width="26" height="6" rx="3" fill="#a4562e"/>`).join('')}`,
  'LEBKUCHEN': [-58, -36, 36, 58].map((x, i) => heart(x, -86 + (i % 2) * 7)).join('') + [-60, -42, 30, 48].map((x) => dot(x + 6, -57, 7, LIGHT) + dot(x + 6, -57, 2, SNOW)).join(''),
  'MANDELN': [-62, -42, 26, 46].map((x, i) => `<path d="M${x} -68h16l-8 18z" fill="${[BERRY, SHADE][i % 2]}"/>${dot(x + 4, -70, 4, LIGHT)}${dot(x + 11, -70, 4, TIMBER)}${dot(x + 8, -74, 4, LIGHT)}`).join(''),
};
// A stall stands on y = 0 and is 190 wide. a: the awning's colour.
const STRIPE = '#b9c6ec';
function stall(sign, a) {
  const half = 14 + sign.length * 8.4;
  return `<path fill="${INK}" transform="translate(7 5)" d="M-84 0V-104L-98 -106L-84 -150H84L98 -106L84 -104V0z"/>
${rect(-84, -120, 168, 120, DARK)}${rect(-76, -116, 152, 66, WARM)}${rect(-76, -116, 152, 20, '#a4623a')}
<path d="M-15 -50V-66Q0 -78 15 -66V-50z" fill="${a}"/>${dot(0, -80, 12, '#ffd9b8')}<path d="M-13 -83Q0 -104 13 -83z" fill="${a}"/>${dot(0, -96, 4, SNOW)}${dot(-4, -79, 1.6, INK)}${dot(5, -79, 1.6, INK)}
${GOODS[sign]}${rect(-90, -51, 180, 9, LIGHT)}${times(6, (i) => rect(-82 + i * 27.6, -42, 26, 42, i % 2 ? '#5e3220' : '#6b3a24'))}
${times(8, (i) => { const [t0, t1, b0, b1] = [-84 + i * 21, -63 + i * 21, -98 + i * 24.5, -73.5 + i * 24.5]; return `<path fill="${i % 2 ? STRIPE : a}" d="M${t0} -150H${t1}L${b1} -108a12.250 11 0 0 1 -24.500 0z"/>`; })}
<path fill="${SNOW}" d="M-90 -146Q-88 -160 -70 -158Q-40 -166 0 -160T70 -159Q90 -160 90 -146Q76 -138 66 -146T40 -144T10 -146T-24 -143T-58 -146T-90 -146z"/>
${rect(-half, -194, half * 2, 31, INK, 'transform="translate(4 4)"')}${rect(-half, -194, half * 2, 31, TIMBER)}<text y="-171" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="900" font-size="22" letter-spacing=".8" fill="#ffe2a8">${sign}</text><path d="M${-half} -194q${half * 0.5} -9 ${half} -3t${half} 3z" fill="${SNOW}"/>`;
}

export const wheel = (r) => `<path d="M0 0L${-r * 0.55} ${r * 1.5}M0 0L${r * 0.55} ${r * 1.5}" stroke="#4a4a86" stroke-width="7"/>${dot(4, 4, r, 'none').replace('/>', ` stroke="${INK}" stroke-width="6"/>`)}<g class="spin"><circle r="${r}" fill="none" stroke="#7a6fc0" stroke-width="6"/><circle r="${r * 0.82}" fill="none" stroke="#7a6fc0" stroke-width="2"/>
${times(12, (i) => `<path transform="rotate(${i * 30})" d="M0 0V${-r}" stroke="#7a6fc0" stroke-width="2.500"/>`)}${times(24, (i) => { const a = (i * Math.PI) / 12; return dot((Math.cos(a) * r).toFixed(1), (Math.sin(a) * r).toFixed(1), 3, i % 2 ? GOLD : SNOW); })}
${times(12, (i) => { const a = ((i + 0.5) * Math.PI) / 6; const [x, y] = [(Math.cos(a) * r).toFixed(1), (Math.sin(a) * r).toFixed(1)]; return put(x, y, 1, `<g class="hang"><path d="M-10 2H10L7 16H-7z" fill="${[RED, GOLD, FIR, BLUE][i % 4]}"/><path d="M-11 2Q0 -9 11 2z" fill="${SNOW}"/></g>`); })}</g>${dot(0, 0, 9, GOLD)}`;

// Bulbs on a wire between posts.
const wire = (points, sag, step = 26) => points.slice(1).map(([x1, y1], k) => {
  const [x0, y0] = points[k];
  const n = Math.round((x1 - x0) / step);
  return `<path d="M${x0} ${y0}Q${(x0 + x1) / 2} ${(y0 + y1) / 2 + sag * 2} ${x1} ${y1}" fill="none" stroke="${INK}" stroke-width="2.500"/>${times(n - 1, (i) => { const t = (i + 1) / n; return dot((x0 + (x1 - x0) * t).toFixed(1), (y0 + (y1 - y0) * t + sag * 4 * t * (1 - t) + 6).toFixed(1), 5.5, [GOLD, '#ff7d7d', '#ffe2a8', '#9fe8c4'][i % 4]).replace('/>', ' class="bulb"/>'); })}`;
}).join('');


// --- Berlin, trees and the sky ---

const box = (x, y, w, h) => `M${x} ${y}h${w}v${h}h${-w}z`;
// Cheap print: the second colour never lands exactly on the first.
const off = (shape, under, over) => `<g fill="${under}" transform="translate(6 5)">${shape}</g><g fill="${over}">${shape}</g>`;
const silhouette = (d, x, y, s, under, over) => off(`<path d="${d}" transform="translate(${x} ${y}) scale(${s})"/>`, under, over);
const GATE = [0, 1, 2, 3, 4, 5].map((i) => box(-120 + i * 43.6, -96, 22, 96)).join('') + box(-126, -122, 252, 28) + box(-78, -146, 156, 26)
  + [-40, -22, 10, 28].map((x) => `M${x} -146v-14l-5 -5 6 -9 7 6v22z`).join('') + 'M-4 -146v-34h8v34zM-1 -180v-26h2v26z';
const TOWER = 'M-15 0L-5 -262H5L15 0zM-27 -280a27 27 0 1 1 54 0a27 27 0 1 1 -54 0zM-6 -304h12l-3 -44h-6zM-2 -346h4l-1 -76h-2z';
const DOME = `${box(-90, -80, 180, 80) + box(-48, -112, 96, 40) + box(-90, -108, 30, 30) + box(60, -108, 30, 30)}M-90 -108a15 20 0 0 1 30 0zM60 -108a15 20 0 0 1 30 0zM-46 -112C-46 -190 46 -190 46 -112zM-9 -186h18v40h-18zM-9 -186a9 10 0 0 1 18 0zM-1.5 -222h3v28h-3zM-8 -214h16v3h-16z`;
const gate = (x, y, s) => silhouette(GATE, x, y, s, '#a47a68', '#d9b08a');
const tower = (x, y, s) => silhouette(TOWER, x, y, s, '#7d79a8', '#e6ecff') + `<path d="M${x - 27 * s} ${y - 284 * s}h${54 * s}v${8 * s}h${-54 * s}z" fill="${RED}"/>`;
const STAR = 'M0 -44Q4 -6 26 0Q4 6 0 44Q-4 6 -26 0Q-4 -6 0 -44z';
const star = (x, y, s, c) => put(x, y, s, `<path fill="${c}" d="${STAR}"/>`);
const atom = (x, y, s, c) => put(x, y, s, times(8, (i) => `<g transform="rotate(${i * 45})"><path d="M0 0V${i % 2 ? -24 : -40}" stroke="${c}" stroke-width="3"/>${dot(0, i % 2 ? -26 : -43, i % 2 ? 3 : 5, c)}</g>`));
const fir = (x, y, s, n = 4) => put(x, y, s, `<path d="M-3 0V-40H3V0z" fill="${INK}"/>${times(n, (i) => {
  const [w, t, b] = [66 - i * 12, -100 - i * 52, -26 - i * 50];
  return `<path fill="${FIR}" d="M0 ${t}L${-w} ${b}L0 ${b + 12}z"/><path fill="${FIR_LOW}" d="M0 ${t}L${w} ${b}L0 ${b + 12}z"/>${dot(-w + 4, b + 7, 6, [RED, GOLD, SNOW][i % 3])}${dot(w - 4, b + 7, 6, [GOLD, SNOW, RED][i % 3])}`;
})}${star(0, -112 - (n - 1) * 52, 0.5, GOLD)}`);
// A wooden post that holds a garland at x, y.
const post = (x, y) => `<path d="M${x + 3} ${y}V722" stroke="${INK}" stroke-width="7"/><path d="M${x} ${y - 6}V722" stroke="${TIMBER}" stroke-width="7"/><path d="M${x - 7} ${y - 5}q7 -11 14 0z" fill="${SNOW}"/>`;
// Warm light of a stall on the snow.
const pool = (x, y, rx) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${rx * 0.13}" fill="#ffe0ac"/>`;
const row = (houses) => houses.map((q) => house(...q)).join('');

export const rocket = `<g class="trail"><path d="M-60 0Q-190 14 -330 2Q-190 -14 -60 0" fill="${GOLD}"/><path d="M-60 0Q-140 7 -220 0Q-140 -7 -60 0" fill="${SNOW}"/></g>
<path d="M-66 -34L-20 -14V14L-66 34L-50 0z" fill="${RED}"/>${off('<path d="M-56 -14Q20 -40 92 0Q20 40 -56 14z"/>', GOLD, SNOW)}<path d="M58 -14.5Q78 -9 92 0Q78 9 58 14.5z" fill="${RED}"/>
<text x="-42" y="8" font-family="Futura,'Century Gothic',Nunito,sans-serif" font-weight="800" font-size="24" fill="${SKY[0]}">2027</text>${dot(38, 0, 10, SKY[0])}${dot(35, -3, 3, SNOW)}`;

// The yellow Berlin tram, heading left. Two cars, its nose at x = 0.
export const tram = [0, 232].map((x) => `<path d="M${x + 6} -6V-92Q${x + 8} -104 ${x + 24} -104H${x + 216}Q${x + 226} -104 ${x + 226} -92V-6z" fill="${INK}" transform="translate(5 4)"/>
<path d="M${x} -10L${x + 5} -92Q${x + 8} -104 ${x + 24} -104H${x + 216}Q${x + 226} -104 ${x + 226} -92V-10z" fill="${GOLD}"/>${rect(x + 1, -34, 225, 7, '#c97f1e')}${rect(x + 18, -108, 196, 6, SNOW)}
${times(5, (i) => rect(x + 14 + i * 42, -88, 34, 38, '#fff0c4') + (i % 2 ? '' : `<path d="M${x + 22 + i * 42} -50v-10q9 -9 18 0v10z" fill="${[BLUE, RED, FIR][i / 2]}"/>${dot(x + 31 + i * 42, -69, 7, '#ffd9b8')}`))}${[40, 186].map((at) => dot(x + at, -8, 9, INK) + dot(x + at, -8, 3, SHADE)).join('')}`).join('')
  + `<path d="M110 -106L128 -128L110 -146M98 -146H126" fill="none" stroke="${INK}" stroke-width="4"/>${dot(6, -40, 5, SNOW)}`;

// --- The two scenes, back to front. Coordinates: the TV is 1600 x 900, a phone 390 x 844. ---

// Small stars that twinkle: [x, y, size]. Four points, so that nobody takes them for snow.
const twinkle = (stars) => stars.map(([x, y, s], i) => `<g class="twinkle">${star(x, y, s, i % 3 ? '#dfe6ff' : '#ffe2a8')}</g>`).join('');

export const CAFES = [[411, 722, [0, 1]], [905, 720, [2, 5, 7], true], [1171, 722, [6, 4]]];

export const TV = {
  sky: `${sky(SKY, 1600, 700)}${off('<circle cx="1448" cy="150" r="88"/>', '#eec98f', '#ffe9b8')}${dot(1412, 122, 15, '#eec98f')}${dot(1478, 180, 20, '#eec98f')}${dot(1484, 110, 9, '#eec98f')}
${atom(1300, 72, 0.6, SNOW)}${atom(66, 400, 0.8, GOLD)}${star(62, 240, 0.8, SNOW)}${star(1540, 270, 0.7, GOLD)}`,
  stars: twinkle([[190, 262, 0.26], [330, 352, 0.2], [480, 236, 0.22], [640, 318, 0.26], [700, 44, 0.24], [800, 190, 0.2], [930, 96, 0.28], [1040, 268, 0.22], [1130, 150, 0.24], [1240, 330, 0.2], [1290, 212, 0.26], [1560, 60, 0.22], [420, -40, 0.24], [1090, -50, 0.22]]),
  town: `${row([[140, 700, 84, 150, 1], [224, 700, 76, 196, 0], [300, 700, 92, 136, 2], [392, 700, 84, 182, 4], [476, 700, 92, 150, 3], [568, 700, 78, 190, 6]])}
${silhouette(DOME, 1128, 700, 1.22, '#33796f', '#4fa08c')}${row([[1196, 700, 92, 176, 7], [1288, 700, 84, 146, 5], [1372, 700, 64, 186, 9]])}${tower(1440, 700, 1)}${gate(778, 704, 1.02)}
<path d="M-20 1000V690Q220 660 520 692T1120 694T1620 676V1000z" fill="#e6ecff"/>${pool(306, 716, 150)}${pool(530, 718, 140)}${pool(1062, 718, 150)}${pool(1286, 714, 140)}`,
  market: `${[[410, 474], [652, 520], [904, 520], [1168, 478]].map((p) => post(...p)).join('')}
${put(300, 716, 0.84, stall('GLÜHWEIN', '#a81f38'))}${put(522, 718, 0.84, stall('BRATWURST', '#1f7a55'))}${put(1060, 718, 0.84, stall('LEBKUCHEN', '#c97f1e'))}${put(1280, 714, 0.84, stall('MANDELN', '#3c66c4'))}`,
  wires: wire([[92, 470], [410, 474], [652, 520]], 20) + wire([[904, 520], [1168, 478], [1440, 470], [1540, 500]], 18),
  front: `${fir(92, 740, 1.3, 5)}${fir(1534, 736, 1.25, 5)}${fir(1420, 734, 0.6, 3)}
<path d="M-20 1000V738Q300 700 640 738T1240 740T1620 722V1000z" fill="${SHADE}"/><path d="M-20 806Q300 768 640 806T1240 806T1620 790" fill="none" stroke="#9dade0" stroke-width="4" stroke-dasharray="40 14 8 14"/>`,
};

export const PHONE = {
  sky: `${sky(SKY.slice(0, 5), 800, 1050, -200)}${atom(34, 150, 0.5, GOLD)}${atom(356, 210, 0.55, '#ff7d7d')}${star(352, 36, 0.4, SNOW)}${star(30, 40, 0.4, GOLD)}`,
  stars: twinkle([[78, 92, 0.18], [306, 118, 0.2], [120, 236, 0.16], [262, 300, 0.18], [30, 330, 0.2], [364, 392, 0.17], [96, 470, 0.18], [230, 520, 0.16]]),
  town: `${row([[58, 742, 48, 84, 1], [106, 742, 44, 112, 0], [206, 742, 48, 96, 4], [254, 742, 50, 124, 3]])}${tower(366, 742, 0.56)}${gate(168, 742, 0.42)}
<path d="M-200 844V732Q60 716 180 734T600 726V844z" fill="#e6ecff"/>${pool(300, 748, 92)}`,
  market: put(300, 748, 0.56, stall('GLÜHWEIN', '#a81f38')),
  wires: wire([[36, 600], [366, 582]], 26, 22),
  front: `${fir(36, 754, 0.6)}<path d="M-200 844V758Q80 742 200 758T600 752V844z" fill="${SHADE}"/>`,
};
