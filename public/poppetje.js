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
/* Groeten naar een ander team: een beweging met iets erbij. De teksten bij de soorten uit quiz_greet */
export const GROET = { hallo: 'Hallo!', hoera: 'Hoera!', proost: 'Proost!', haha: 'Haha!', snik: 'Snik!', kom: 'Kom maar op!', cool: 'Makkie!', liefs: 'Liefs!', gaap: 'Zzz...' };
// Wie stuurt, uit een groet van de database. Een team zonder leden krijgt zijn initialen als hoofd
export const afzender = g => g.pid ? { id: g.pid, name: g.pname, photo: g.photo } : { id: 'team', name: g.team };
export const groetTekst = g => `<p><b>${GROET[g.soort] || 'Hallo!'}</b>${g.pid ? `${esc(g.pname.split(' ')[0])} van ` : ''}${esc(g.team)}</p>`;
const spat = [[22, 60, O], [176, 40, G], [12, 130, '#fff'], [188, 118, O], [40, 14, '#78a5fb'], [160, 8, '#fff']].map(([x, y, k], i) => `<path class="spat" style="animation-delay:${-i * .17}s" d="m${x} ${y} 14 6-10 12Z" fill="${k}" stroke="${B}" stroke-width="2"/>`).join('');
const drup = [[78, 0], [122, .3], [78, .6], [122, .9]].map(([x, d]) => `<path class="drup" style="animation-delay:-${d}s" d="M${x} 104q-9 13 0 17 9-4 0-17Z" fill="#78a5fb" stroke="#fff" stroke-width="2.5"/>`).join('');
const HAND = { proost: `<g transform="rotate(140 161 208)"><path d="M148 172h28l-4 40h-20Z" fill="#ffd166" stroke="#fff" stroke-width="4" stroke-linejoin="round"/><path d="M146 166h32v12h-32Z" fill="#fff"/></g>` };
const hart = [[20, 90, '#fff', 1], [176, 70, '#c4210f', 1.3], [34, 30, '#c4210f', .8], [164, 14, '#fff', .9]].map(([x, y, k, g], i) => `<g transform="translate(${x} ${y}) scale(${g})"><path class="hart" style="animation-delay:-${i * .4}s" d="M0 14C-22-2-12-18 0-8 12-18 22-2 0 14Z" fill="${k}" stroke="${k === '#fff' ? B : '#fff'}" stroke-width="3"/></g>`).join('');
const zzz = ['z', 'Z', 'Z'].map((t, i) => `<text class="zz" style="animation-delay:-${i * .7}s" x="${150 + i * 14}" y="${60 - i * 18}" font-size="${26 + i * 9}" fill="#fff" stroke="${B}" stroke-width="7" paint-order="stroke">${t}</text>`).join('');
// Zit op het gezicht en beweegt dus mee met het hoofd
const GEZICHT = { snik: drup, cool: `<g class="bril"><path d="M54 88h92v7l-6 1c-1 18-7 24-19 24-11 0-16-7-18-20h-6c-2 13-7 20-18 20-12 0-18-6-19-24l-6-1Z" fill="#111" stroke="#fff" stroke-width="3" stroke-linejoin="round"/><path d="m70 96-5 14M118 96l-5 14" stroke="#fff" stroke-width="4" stroke-linecap="round"/></g>` };
const ERBIJ = { liefs: hart, gaap: zzz, hoera: spat, haha: ['HA', 'HA'].map((t, i) => `<text class="haha" style="animation-delay:-${i * .5}s" x="${i ? 178 : 20}" y="${i ? 58 : 84}" text-anchor="middle" font-size="30" fill="#fff" stroke="${B}" stroke-width="7" paint-order="stroke">${t}</text>`).join('') };
export function poppetje(p, i = 0, dans = true, groet = '') {
  const g = getal(p.id), blauw = i % 2, P = 'var(--pop,#0a2cca)', trui = blauw ? P : O, anders = blauw ? O : P;
  const hoofd = p.photo ? `<image href="/img/hoofd/${esc(p.id)}.webp" x="42" y="16" width="116" height="137.75"/>`
    : `<circle cx="100" cy="104" r="45" fill="#fff" stroke="${O}" stroke-width="4"/><text x="100" y="119" text-anchor="middle" font-size="38" fill="${B}">${esc(initialen(p.name))}</text>`;
  return `<svg class="pop3 ${groet ? 'g-' + groet : dans ? DANS[(g + i) % DANS.length] : ''}" viewBox="0 0 200 300" aria-hidden="true"><g class="lijf"><g fill="none" stroke-linecap="round" stroke-linejoin="round"><g class="bl">${lijn('M86 226V280H74', anders, 17)}</g><g class="br">${lijn('M114 226V280H126', anders, 17)}</g><g class="al">${lijn('M70 172 42 204', trui, 17)}<circle cx="39" cy="208" r="11" fill="#fff"/></g><g class="ar">${lijn('M130 172 158 204', trui, 17)}<circle cx="161" cy="208" r="11" fill="#fff"/>${HAND[groet] || ''}</g></g><path d="M68 158Q100 144 132 158L128 236H72Z" style="fill:${trui}" stroke="#fff" stroke-width="4" stroke-linejoin="round"/><path d="M80 182H105L125 201 105 220H80Z" fill="#fff"/><text x="99" y="207" text-anchor="middle" font-size="16" fill="${B}">VVD</text><g class="kopf">${hoofd}<g transform="translate(0 -7)">${HOED[g % 2](anders)}</g>${GEZICHT[groet] || ''}</g></g>${ERBIJ[groet] || ''}</svg>`;
}
// Alleen het hoofd met muts, recht en strak uitgesneden voor op een knop
export function kopje(p, i = 0) {
  const k = [B, O][i % 2];
  return `<svg class="kopje" viewBox="36 2 128 156" aria-hidden="true">${p.photo ? `<image href="/img/hoofd/${esc(p.id)}.webp" x="42" y="16" width="116" height="137.75"/>` : `<circle cx="100" cy="108" r="46" style="fill:${k}"/><text x="100" y="123" text-anchor="middle" font-size="40" fill="#fff">${esc(initialen(p.name))}</text>`}<g transform="translate(0 -3)">${HOED[0](k)}</g></svg>`;
}
export const dansers = (l, naam = true) => `<div class="dansers">${l.map((p, i) => `<figure>${poppetje(p, i)}${naam ? `<figcaption>${esc(voornaam(p))}</figcaption>` : ''}</figure>`).join('')}</div>`;

// Lukt ophalen niet, dan werkt de quiz gewoon door zonder poppetjes
export async function mensen() { try { const r = await rpc('quiz_people', {}); return Array.isArray(r) ? r : []; } catch { return null; } }
