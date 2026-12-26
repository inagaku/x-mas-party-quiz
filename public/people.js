// Visitors of the market, as SVG. They face right and stand on y = 0; a grown-up is about 95 units tall.
const [INK, SNOW, RED, GOLD] = ['#1a1733', '#f3f6ff', '#d8344a', '#ffc145'];
const line = (d, colour, width) => `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const dot = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const shape = (d, fill) => `<path d="${d}" fill="${fill}"/>`;

const HATS = {
  bobble: (a, b) => shape('M-11 -81Q-10 -97 1 -97Q12 -97 13 -81z', a) + line('M-10 -82H12', b, 5) + dot(0, -98, 4, SNOW),
  beret: (a) => shape('M-14 -84Q-14 -95 2 -95Q17 -94 14 -85Q0 -88 -14 -84z', a) + line('M1 -95v-3', a, 2.5),
  fur: (a, b) => `<rect x="-12" y="-94" width="26" height="13" rx="6" fill="${b}"/>` + line('M-8 -90H9', a, 3),
  hair: (a) => shape('M-12 -76Q-14 -92 1 -91Q12 -91 13 -83Q4 -87 -2 -84Q-4 -72 -8 -68Q-13 -70 -12 -76z', a),
};
// coat, its shaded side, hat, second hat colour, kind of hat, hair, skin, scarf
const LOOKS = [
  ['#a81f38', '#7d1730', '#ffe9c2', '#e0b987', 'beret', '#4a2418', '#ffd9b8', '#ffe9c2'],
  ['#3c66c4', '#2c4fa8', '#d8344a', '#96203a', 'bobble', '#1a1733', '#e8b48a', '#d8344a'],
  ['#1f7a55', '#14513f', '#7a4226', '#4a2418', 'fur', '#7a4226', '#ffd9b8', '#ffc145'],
  ['#c97f1e', '#96601a', '#2b3a86', '#1a2459', 'bobble', '#4a2418', '#a4693c', '#2b3a86'],
  ['#565e8f', '#353c66', '#4a2418', '#4a2418', 'hair', '#4a2418', '#ffd9b8', '#d8344a'],
  ['#8f406c', '#5a366f', '#1a1733', '#1a1733', 'hair', '#1a1733', '#8a5230', '#ffc145'],
  ['#7a4226', '#4a2418', '#1f7a55', '#14513f', 'bobble', '#c97f1e', '#ffd9b8', '#1f7a55'],
  ['#dfe6ff', '#b9c6ec', '#d8344a', '#96203a', 'beret', '#c97f1e', '#ffd9b8', '#d8344a'],
];
const mug = (x, y) => line(`M${x + 5} ${y - 3}h3v4h-3`, RED, 2) + `<rect x="${x - 4}" y="${y - 6}" width="9" height="10" rx="1.500" fill="${RED}"/><path d="M${x - 4} ${y - 5}h9" stroke="${SNOW}" stroke-width="2"/>`
  + `<path class="steam" d="M${x} ${y - 9}q-3 -4 0 -7t0 -7" fill="none" stroke="${SNOW}" stroke-width="1.800" stroke-linecap="round" opacity=".8"/>`;
export const COUNT = LOOKS.length;

// hold: '' hands down, 'mug', 'gift'
export function person(i, hold = '') {
  const [coat, low, hat, trim, kind, hair, skin, scarf] = LOOKS[i % COUNT];
  const leg = (cls, x) => `<g class="leg ${cls}">${line(`M${x} -28V-6`, i % 2 ? '#353c66' : '#4a2418', 8)}${line(`M${x} -3h5`, INK, 6)}</g>`;
  const arm = hold === 'mug' ? `<g class="sip">${line('M1 -57L11 -45L18 -50', low, 7)}${mug(21, -52)}</g>`
    : hold === 'gift' ? `${line('M1 -57L6 -42L15 -40', low, 7)}<rect x="9" y="-54" width="17" height="14" fill="${GOLD}"/><path d="M17.500 -54v14M9 -47h17" stroke="${RED}" stroke-width="3"/>`
      : `<g class="arm">${line('M1 -57L4 -36', low, 7)}${dot(4, -33, 3.5, skin)}</g>`;
  return `${leg('b', 5)}${leg('a', -5)}${shape('M-12 -62Q0 -71 13 -62L19 -23Q0 -18 -19 -23z', coat)}${shape('M4 -66Q9 -65 13 -62L19 -23Q12 -21 6 -20.500Q10 -44 4 -66z', low)}`
    + `<g class="head">${kind === 'hair' ? '' : shape('M-10 -84Q-15 -72 -10 -66H-1V-84z', hair)}${dot(1, -78, 11.5, skin)}${dot(7, -79, 1.6, INK)}${dot(5, -73.5, 2.2, '#ff9aa8')}${line('M9 -72q-2 2 -4 1.500', INK, 1.2)}`
    + `${HATS[kind](hat, trim)}</g>${line('M-8 -65Q1 -61 10 -65', scarf, 6)}${line('M-6 -64L-9 -50', scarf, 5)}${arm}`;
}

const stand = (x, y, i, flip) => `<g class="friend" transform="translate(${x} ${y}) scale(${flip ? -1 : 1} 1)">${person(i, 'mug')}</g>`;
// A standing table with friends round it. who: numbers of the people, the third stands behind.
export const cafe = (x, y, who, board = false) => `<g class="cafe" transform="translate(${x} ${y})">${board ? `<path d="M-92 0L-86 -47H-54L-48 0" fill="none" stroke="#4a2418" stroke-width="5"/><path d="M-88 -46h36v35h-36z" fill="${INK}" stroke="#7a4226" stroke-width="4"/><text x="-70" y="-29" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="900" font-size="12" fill="#ffe2a8">CAFÉ</text><path d="M-76 -23h9v7h-9zM-67 -21h3v3h-3" fill="none" stroke="#ffe2a8" stroke-width="1.500"/>` : ''}
${who[2] === undefined ? '' : stand(3, -9, who[2], false)}<ellipse cy="1" rx="17" ry="4" fill="${INK}"/><path d="M0 0V-40" stroke="#4a2418" stroke-width="6"/><path d="M-22 -43H22L19 -28Q0 -24 -19 -28z" fill="${SNOW}"/><path d="M-19 -31Q0 -27 19 -31" fill="none" stroke="#a81f38" stroke-width="3"/><rect x="-24" y="-46" width="48" height="6" rx="3" fill="#8a4e2e"/>
<rect x="-3" y="-56" width="6" height="10" fill="#ffe9c2"/><path class="bulb" d="M0 -66q5 6 0 10q-5 -4 0 -10z" fill="${GOLD}"/>${stand(-38, 0, who[0], false)}${stand(38, 0, who[1], true)}</g>`;
