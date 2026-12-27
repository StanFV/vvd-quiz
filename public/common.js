import { URL_, KEY } from './config.js';

export async function rpc(fn, body) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 6000);
  try {
    const r = await fetch(`${URL_}/rest/v1/rpc/${fn}`, { method: 'POST', signal: c.signal,
      headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (s, e = document) => e.querySelector(s);
export const $$ = (s, e = document) => [...e.querySelectorAll(s)];
export const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} },
};
const PIJL = { o: 'witblauw', b: 'witoranje', w: 'kleur' };
export const LOGO = PIJL;
export const pijl = (th, n, cls = '') => `<span class="pijl ${cls}"><img src="/img/pijl-${PIJL[th]}.png" alt=""><b>${esc(n)}</b></span>`;
export const logo = th => `<img class="logo" src="/img/logo-${LOGO[th]}.png" alt="VVD Gemeente Hardenberg">`;
const COL = { o: ['#fff', '#0a2cca', '#78a5fb', '#73f797'], b: ['#ff6400', '#fff', '#78a5fb', '#73f797'], w: ['#ff6400', '#0a2cca', '#78a5fb', '#73f797'] };
export function confetti(th, n, seed = 1) {
  let s = seed * 9301 + 7, o = '';
  const r = () => (s = (s * 16807 + 11) % 2147483647) / 2147483647;
  r(); r();
  for (let i = 0; i < n; i++) {
    const c = COL[th][i % 4];
    o += `<svg viewBox="-6 -6 88 88" style="left:${((i + r() * .7) / n * 94).toFixed(1)}%;top:${(r() * 78).toFixed(1)}%;width:${(20 + r() * 16).toFixed(0)}px;--r:${(r() * 360).toFixed(0)}deg;animation-delay:${(r() * .4).toFixed(2)}s"><path d="M0 0H36L76 38L36 76H0Z" fill="${c}" stroke="${c}" stroke-width="8" stroke-linejoin="round"/></svg>`;
  }
  return `<div class="confetti" aria-hidden="true">${o}</div>`;
}
export const punten = n => n === 1 ? '1 punt' : `${n} punten`;
export const PT = q => q.punten || ({ hint: 'Eén keer raden per hint', list: '3 punten voor het beste team', numbers: '1 punt per goed aantal', match: '1 punt per goede plaats', tf: '1 punt per stelling' }[q.type] || (q.type === 'closest' ? 'Wie het dichtstbij zit, wint' : punten(q.max)));

// Opdrachten hebben geen vraagnummer, daar staat een uitroepteken in de pijl
export const isOpdracht = s => ['opdracht', 'raden'].includes(s.q?.type);
export const nummer = s => isOpdracht(s) ? '!' : s.qid === 99 ? '=' : s.nr ?? s.qid;
// Klok die aftelt. data-duur is het aantal seconden, data-eind wat er staat als de tijd op is
export const klokStand = (k, end) => { const d = +k.dataset.duur || 60, r = Math.max(0, (end - Date.now()) / 1000); return { r, d, tekst: r > 0 ? Math.min(d, Math.ceil(r)) : k.dataset.eind || 'Stop!', breed: Math.min(100, r / d * 100) + '%' }; };
// Welke klok hoort bij dit moment van een opdracht?
export const klokData = b => ({ bezig: 'data-duur="90"', zin: 'data-duur="60"', wijs: 'data-duur="3" data-eind="Wijs!"' }[b?.fase]);

// Het goede antwoord, voor spelers en quizmaster. hits kleurt per onderdeel goed of fout.
export function answerHtml(step, hits, mine) {
  const a = step.ans || [];
  if (step.q.type === 'list') return `<p class="kernen">${a.map((x, i) => `<span class="${hits?.[i] ? 'ok' : ''}">${esc(x.t)}</span>`).join('')}</p>`;
  const per = hits && a.length === hits.length && a.length > 1 && step.qid !== 4;
  return `<ul class="ans ${a.some(x => x.img) ? 'foto' : ''} ${a.length === 1 ? 'een' : ''}">${a.map((x, i) => `<li class="pop">${x.img ? `<img src="/img/${x.img}.jpg" alt="">` : ''}<div>${x.l ? `<small>${esc(x.l)}</small>` : ''}<strong>${esc(x.t)}</strong>${x.n ? `<em>${esc(x.n)}</em>` : ''}${per ? `<i class="${hits[i] ? 'ok' : 'nee'}">${hits[i] ? '✓ Goed' : mine?.[i] ? '✗ ' + esc(mine[i]) : '✗ Niet ingevuld'}</i>` : ''}</div></li>`).join('')}</ul>`;
}
// dicht: plekken die nog niet onthuld zijn, alleen voor de quizmaster
export function standHtml(list, me, final, dicht = []) {
  if (!list.length) return '<p>Er zijn nog geen teams.</p>';
  return `<ol class="stand">${list.map(t => `<li class="${t.id === me ? 'ik' : ''} ${final && t.rank === 1 && !dicht.includes(1) ? 'top' : ''} ${dicht.includes(t.rank) ? 'dicht' : ''}"><b>${t.rank}</b><span>${esc(t.name)}${final && t.dist != null ? `<small>${t.dist} ernaast bij de gelijkspelvraag</small>` : ''}${dicht.includes(t.rank) ? '<small>Nog geheim</small>' : ''}</span><strong>${t.points}</strong></li>`).join('')}</ol>`;
}
// Beeld bij de vraag (zonder invulvelden)
export const citaat = q => q.citaat ? `<blockquote class="citaat"><p>“${esc(q.citaat)}”</p><cite>${esc(q.wie)}</cite></blockquote>` : '';
export const beeld = q => citaat(q) + (q.foto ? `<img class="beeld pop" src="/img/${q.foto}.jpg" alt="">` : '') + (q.emoji ? `<p class="emoji pop">${q.emoji}</p>` : '') + (q.big ? `<p class="big pop">${esc(q.big)}</p>` : '') + (q.img ? `<img class="beeld pop" src="/img/${q.img}.jpg" alt="Uitsnede van een overhemd met bloemetjes">` : '') + (q.note ? `<p class="note">${esc(q.note)}</p>` : '');
