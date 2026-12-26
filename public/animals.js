// Guests of the market. Animals on skis and snowboards, as SVG. They face right and ride on y = 0; about 120 units tall.
const INK = '#1a1733';
const SNOW = '#f3f6ff';
const line = (d, colour, width) => `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const dot = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const shape = (d, fill) => `<path d="${d}" fill="${fill}"/>`;

// fur, its shaded side, jacket, scarf; tail and head are drawn round a head of radius 21 at 0,0
const KINDS = {
  rabbit: {
    fur: '#fff', low: '#b9c6ec', coat: '#d8344a', scarf: '#ffc145',
    tail: dot(-24, -36, 9, '#fff'),
    ears: shape('M-4 -16C-22 -34 -48 -44 -54 -34C-54 -24 -30 -10 -10 -8z', '#b9c6ec') + shape('M4 -18C-8 -44 -30 -60 -39 -52C-42 -40 -22 -18 -6 -12z', '#fff') + shape('M0 -20C-10 -38 -26 -51 -32 -48C-32 -40 -16 -24 -6 -17z', '#ff9aa8'),
    face: `<ellipse cx="16" cy="7" rx="10" ry="8" fill="#fff"/>${dot(25, 3, 3.5, '#ff9aa8')}<path d="M16 12h7v6h-7z" fill="#fff" stroke="#b9c6ec"/>`,
  },
  fox: {
    fur: '#f07f3c', low: '#c9602a', coat: '#1f7a55', scarf: '#f3f6ff',
    tail: shape('M-16 -34C-34 -22 -66 -32 -74 -62C-52 -62 -34 -58 -18 -46z', '#f07f3c') + shape('M-74 -62C-71 -49 -64 -40 -55 -35C-53 -43 -53 -52 -56 -60z', '#fff'),
    ears: shape('M-17 -10L-20 -40L0 -21z', '#c9602a') + shape('M-4 -18L4 -44L17 -13z', '#f07f3c') + shape('M2 -20L5 -34L12 -16z', INK),
    face: shape('M4 -2Q22 -4 40 9Q24 20 4 19z', '#f07f3c') + shape('M2 8Q22 6 40 9Q24 21 2 20z', '#fff') + dot(39, 8, 4, INK),
  },
  raccoon: {
    fur: '#8f9cc8', low: '#5f6d9c', coat: '#ffc145', scarf: '#d8344a',
    tail: line('M-18 -38Q-44 -34 -62 -58', '#8f9cc8', 19) + line('M-33 -38L-30 -37M-47 -45L-45 -43M-60 -57L-62 -59', INK, 17),
    ears: dot(-13, -17, 9, '#5f6d9c') + dot(9, -20, 9, '#8f9cc8') + dot(9, -19, 4.5, INK),
    face: shape('M-8 -7Q12 -14 24 -1Q20 10 4 7Q-6 4 -8 -7z', INK) + shape('M-9 -9Q10 -17 23 -5Q10 -11 -9 -5z', '#fff') + `<ellipse cx="20" cy="9" rx="13" ry="8" fill="#fff"/>` + dot(31, 5, 4, INK),
  },
  hog: {
    fur: '#8a5230', low: '#5e3220', coat: '#3c66c4', scarf: '#ffc145',
    tail: line('M-20 -36q-14 2 -14 -8t-8 -4', '#5e3220', 4),
    ears: shape('M-20 6L-31 0L-24 -6L-33 -14L-22 -17L-25 -28L-13 -25L-10 -35L0 -24L-6 0z', '#4a2418') + shape('M-6 -14Q-10 -32 6 -36Q14 -26 10 -14z', '#5e3220'),
    face: shape('M8 -8Q26 -7 36 -3V15Q22 19 6 18z', '#a4693c') + `<ellipse cx="36" cy="6" rx="6" ry="10" fill="#ff9aa8"/>${dot(36, 3, 1.7, INK)}${dot(36, 9, 1.7, INK)}` + shape('M22 14Q31 12 30 1Q21 5 18 13z', '#fff'),
  },
};
export const NAMES = Object.keys(KINDS);

// ride: 'ski' with poles, 'board' with goggles and arms out
export function rider(name, ride) {
  const { fur, low, coat, scarf, tail, ears, face } = KINDS[name];
  const board = ride === 'board';
  const body = 'M-22 -28Q-27 -64 2 -72Q29 -68 26 -28Q2 -18 -22 -28z';
  return (board
    ? line('M-52 -13Q-46 -4 -34 -4H36Q48 -4 54 -13', INK, 10) + line('M-52 -14Q-46 -5 -34 -5H36Q48 -5 54 -14', scarf === SNOW ? '#d8344a' : scarf, 6)
    : line('M-46 -8H44Q58 -8 64 -20', '#7a4226', 5))
    + (board ? '' : line('M36 -48L10 -4', INK, 3))
    + tail + line(board ? 'M-8 -30L-24 -20L-20 -9' : 'M-6 -30L8 -21L-4 -11', low, 12) + line(board ? 'M10 -30L24 -20L20 -9' : 'M10 -30L24 -20L12 -8', fur === '#fff' ? '#dfe6ff' : fur, 12)
    + line(board ? 'M-26 -9h10M16 -9h10' : 'M-6 -9h11M10 -7h11', INK, 8)
    + (board ? '' : line('M-52 -3H40Q54 -3 60 -15', '#d8344a', 5))
    + (board ? line('M-10 -58L-38 -68', coat, 11) + dot(-41, -69, 7, low) : '')
    + `<g transform="translate(3 2)">${shape(body, INK)}</g>${shape(body, coat)}${line('M-23 -44Q2 -36 26 -44', SNOW, 5)}`
    + `<g transform="translate(14 -88)">${ears}${dot(2, 2, 21, INK)}${dot(0, 0, 21, fur)}${face}${board
      ? line('M-21 -6L6 -7', INK, 6) + `<rect x="3" y="-14" width="21" height="13" rx="6" fill="#ffc145" stroke="${INK}" stroke-width="3"/>` + line('M9 -10l5 0', '#fff', 2.5)
      : (name === 'raccoon' ? dot(9, -3, 4.5, '#fff') : '') + dot(9, -3, 3.2, INK) + dot(10, -4, 1.1, '#fff')}</g>`
    + line('M-4 -69Q12 -62 26 -70', scarf, 9) + `<g class="tails">${line('M-4 -69Q-20 -76 -32 -68T-54 -70', scarf, 8)}</g>`
    + (board ? line('M10 -58L40 -66', coat, 11) + dot(43, -67, 7, fur) : line('M4 -58L20 -44L34 -50', coat, 11) + dot(36, -50, 6.5, fur) + line('M39 -56L22 -1', INK, 3) + dot(24, -7, 4, INK));
}

// The Berlin bear in a Santa hat and a green scarf, on foot; 120 units tall.
const [FUR, FUR_LOW, TAN] = ['#8a5230', '#5e3220', '#d9a06a'];
export const bear = `<g class="leg b">${line('M11 -26V-8', FUR_LOW, 17)}${line('M10 -5h9', INK, 9)}</g><g class="leg a">${line('M-9 -26V-8', FUR, 17)}${line('M-10 -5h9', INK, 9)}</g>${line('M-20 -62L-30 -38', FUR_LOW, 12)}
<g transform="translate(4 3)">${shape('M-28 -44Q-28 -78 0 -78Q30 -78 30 -44Q30 -16 0 -16Q-28 -16 -28 -44z', INK)}</g>${shape('M-28 -44Q-28 -78 0 -78Q30 -78 30 -44Q30 -16 0 -16Q-28 -16 -28 -44z', FUR)}<ellipse cx="9" cy="-42" rx="16" ry="20" fill="${TAN}"/>
${dot(-13, -108, 8, FUR_LOW)}${dot(17, -109, 8, FUR)}${dot(17, -109, 4, TAN)}${dot(3, -93, 22, FUR)}<ellipse cx="14" cy="-87" rx="13" ry="10" fill="${TAN}"/><ellipse cx="22" cy="-91" rx="5" ry="4" fill="${INK}"/>${dot(5, -98, 2.6, INK)}${dot(18, -99, 2.6, INK)}${line('M11 -82q5 4 10 0', INK, 2)}
${shape('M-15 -106Q-14 -130 8 -130Q-2 -124 20 -108z', '#d8344a')}${line('M-15 -106Q2 -114 21 -107', '#fff', 7)}${dot(9, -130, 5, '#fff')}
${line('M-17 -73Q4 -66 23 -73', '#2f9e6b', 9)}${line('M-10 -72L-15 -50', '#1c6a52', 8)}<g class="wave">${line('M19 -62L34 -44', FUR, 12)}</g>`;
