import { esc, rpc } from './common.js';

/* Een getekend poppetje met de foto als hoofd. Zonder foto krijgt het een getekend hoofd met initialen. */
const DANS = ['zwaai', 'twist', 'spring', 'robot', 'schop', 'wiegel'];
const O = '#ff6400', B = '#0a2cca', G = '#73f797';
export const voornaam = p => p.name.split(' ')[0];
const initialen = n => { const w = n.split(' '); return (w[0][0] + (w.length > 1 ? w.at(-1)[0] : '')).toUpperCase(); };
const getal = s => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
const lijn = (d, k, b) => `<path d="${d}" stroke="#fff" stroke-width="${b + 8}"/><path d="${d}" style="stroke:${k}" stroke-width="${b}"/>`;
const HOED = [
  k => `<path d="M57 60C60 24 96 2 132 14c18 6 27 22 27 38l-14 2c-3-10-8-14-13-14 5 6 8 14 9 22Z" style="fill:${k}" stroke="#fff" stroke-width="4" stroke-linejoin="round"/><circle cx="152" cy="56" r="11" fill="#fff"/><rect x="48" y="52" width="104" height="18" rx="9" fill="#fff"/>`,
  k => `<path d="M100 2 134 62Q100 74 66 62Z" style="fill:${k}" stroke="#fff" stroke-width="4" stroke-linejoin="round"/><path d="m88 25 28 6M79 41l46 9" stroke="${G}" stroke-width="7"/><circle cx="100" cy="6" r="9" fill="${G}"/>`,
];
export function poppetje(p, i = 0, dans = true) {
  const g = getal(p.id), blauw = i % 2, P = 'var(--pop,#0a2cca)', trui = blauw ? P : O, anders = blauw ? O : P;
  const hoofd = p.photo ? `<image href="/img/hoofd/${esc(p.id)}.webp" x="42" y="16" width="116" height="137.75"/>`
    : `<circle cx="100" cy="104" r="45" fill="#fff" stroke="${O}" stroke-width="4"/><text x="100" y="119" text-anchor="middle" font-size="38" fill="${B}">${esc(initialen(p.name))}</text>`;
  return `<svg class="pop3 ${dans ? DANS[(g + i) % DANS.length] : ''}" viewBox="0 0 200 300" aria-hidden="true"><g class="lijf"><g fill="none" stroke-linecap="round" stroke-linejoin="round"><g class="bl">${lijn('M86 226V280H74', anders, 17)}</g><g class="br">${lijn('M114 226V280H126', anders, 17)}</g><g class="al">${lijn('M70 172 42 204', trui, 17)}<circle cx="39" cy="208" r="11" fill="#fff"/></g><g class="ar">${lijn('M130 172 158 204', trui, 17)}<circle cx="161" cy="208" r="11" fill="#fff"/></g></g><path d="M68 158Q100 144 132 158L128 236H72Z" style="fill:${trui}" stroke="#fff" stroke-width="4" stroke-linejoin="round"/><path d="M80 182H105L125 201 105 220H80Z" fill="#fff"/><text x="99" y="207" text-anchor="middle" font-size="16" fill="${B}">VVD</text><g class="kopf">${hoofd}<g transform="translate(0 -7)">${HOED[g % 2](anders)}</g></g></g></svg>`;
}
export const dansers = (l, naam = true) => `<div class="dansers">${l.map((p, i) => `<figure>${poppetje(p, i)}${naam ? `<figcaption>${esc(voornaam(p))}</figcaption>` : ''}</figure>`).join('')}</div>`;

// Lukt ophalen niet, dan werkt de quiz gewoon door zonder poppetjes
export async function mensen() { try { const r = await rpc('quiz_people', {}); return Array.isArray(r) ? r : []; } catch { return null; } }
