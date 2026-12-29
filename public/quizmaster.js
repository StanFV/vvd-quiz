import { rpc, esc, $, $$, store, pijl, logo, confetti, punten, PT, answerHtml, standHtml, beeld, isOpdracht, nummer, klokStand, klokData } from './common.js';
import qrcode from './qrcode.mjs';
import { poppetje, voornaam } from './poppetje.js';
const app = $('#app2'), dlg = $('#dlg');
const h = location.hash.match(/^#code=(.+)$/);
if (h) { store.set('quiz-code', decodeURIComponent(h[1])); history.replaceState(null, '', location.pathname); }
let code = store.get('quiz-code'), M = null, steps = [], last = '', busy = false, fails = 0, end = null, toon = store.get('quiz-toon') !== 'nee', seq = 0, P = [], tel = 0, open = null, uit = '[]', keuzes = '';
const qr = t => { const q = qrcode(0, 'M'); q.addData(t); q.make(); return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); };

async function call(action = 'state', arg = {}) {
  const n = ++seq;
  const r = await rpc('quiz_master', { p_code: code, p_action: action, p_arg: arg });
  if (r.error === 'code') { code = null; store.set('quiz-code', null); login('Deze code klopt niet.'); return null; }
  fails = 0; $('#off').hidden = true;
  // Zijn er vragen aan- of uitgezet of schermen bijgekomen, dan de lijst opnieuw halen
  const u = JSON.stringify(r.uit || []), oud = !r.steps && (u !== uit || r.last !== steps.length - 1);
  if (r.steps) { steps = r.steps; uit = u; }
  if (n < seq && action === 'state') return r;
  end = r.left != null ? Date.now() + r.left * 1000 : null;
  M = r; render(); if (oud) { await call('state', { full: true }); if (dlg.open && $('.vlijst', dlg)) vragen(); } return r;
}
async function act(action, arg) {
  if (busy) return; busy = true; $$('.bar button').forEach(b => b.disabled = true);
  try { await call(action, arg); } catch { $('#off').hidden = false; }
  busy = false; $$('.bar button').forEach(b => b.disabled = false);
}
const go = d => M && act(d, { idx: M.idx, sub: M.sub });
setInterval(async () => { if (code && M && !busy) try { await call(); if (M && tel++ % 3 === 0) await deelnemers(); } catch { if (++fails > 2) $('#off').hidden = false; } }, 1200);

// Deelnemers en het slotje. Lukt het niet, dan loopt de quiz gewoon door.
async function deelnemers() {
  try { const r = await rpc('quiz_teams', { p_code: code, p_action: 'state', p_arg: {} }); if (r.people) neem(r); } catch { return; }
  render();
  // Staat het menu open, dan komen nieuwe teams er vanzelf bij, behalve als je net iets kiest of typt
  if (dlg.open && dlg.dataset.menu && !$('.keuslijst') && !/INPUT|SELECT/.test(document.activeElement?.tagName) && dlg.dataset.menu !== menuSleutel()) indeling();
}
const neem = r => { P = r.people; if ('open' in r) open = r.open; };
const menuSleutel = () => JSON.stringify([P, M.teams.map(t => [t.id, t.name, t.online])]);

function login(msg = '') {
  M = null; last = ''; document.body.className = 'b';
  app.innerHTML = `<div id="app"><main><h1>Quizmaster.</h1><form class="velden"><label><span>Code van de quizmaster</span><input name="c" type="password" autocomplete="current-password" required></label><p class="fout" role="alert">${esc(msg)}</p><button class="knop">Open de quiz</button></form></main><div class="voet">${confetti('b', 7, 5)}${logo('b')}</div></div>`;
  $('form').onsubmit = async e => { e.preventDefault(); code = e.target.c.value.trim(); try { if (await call('state', { full: true })) store.set('quiz-code', code); } catch { $('.fout').textContent = 'Geen verbinding. Probeer het opnieuw.'; } };
}
function naam(x) {
  if (!x) return ''; const t = { lobby: 'Aanmelden', wait: 'Einde ronde', final: 'Einduitslag' }[x.kind];
  if (x.qid > 100) return `${x.kind === 'a' ? 'Punten' : 'Opdracht'}: ${x.title}`;
  return t || (x.kind === 'q' || x.kind === 'a' ? `${x.kind === 'a' ? 'Antwoord' : 'Vraag'} ${x.qid === 99 ? 'gelijkspel' : (x.nr ?? x.qid) + ': ' + x.title}` : x.title);
}
// Welke plekken zijn nog niet onthuld? De quizmaster ziet ze al wel, de teams niet.
const dicht = () => ['stand', 'final'].includes(M.step.kind) ? [...new Set(M.standings.map(t => t.rank).filter(r => r <= 3))].sort().slice(0, Math.max(0, M.step.subs - M.sub)) : [];
const volgende = () => steps.find(x => x.idx > M.idx && !x.skip);
function knopTekst() {
  const s = M.step, d = dicht();
  if (d.length) return d.at(-1) === 1 ? (s.kind === 'final' ? 'Onthul de winnaar' : 'Onthul plek 1') : `Onthul plek ${d.at(-1)}`;
  if (s.q && isOpdracht(s)) {
    const b = M.beurt, op = end != null && end < Date.now();
    if (s.q.type === 'raden' && s.kind === 'q') return ['Teamgenoot vult in', 'Laat het team gokken', 'Toon de antwoorden'][M.sub];
    if (s.kind === 'a' && M.sub < s.subs) return `Toon vraag ${'ABCD'[M.sub + 1]}`;
    if (s.kind === 'q' && (!s.subs || (b.laatste && ['bezig', 'wijs'].includes(b.fase)) || (b.laatste && b.fase === 'zin' && (op || M.sub === s.subs)))) return 'Geef de punten';
    if (s.kind === 'q') return { uitleg: s.q.soort === 'stemming' ? 'Eerste vraag' : 'Eerste team', klaar: s.q.soort === 'horen' ? 'Start de klok' : 'Toon schandaal en start', bezig: 'Volgend team', zin: op || M.sub % 9 === 0 ? 'Volgend team' : 'Goed! Volgende zin', vraag: 'Tel af: 3, 2, 1', wijs: 'Volgende vraag' }[b.fase];
  }
  if (s.kind === 'a' && M.sub < s.subs) return 'Speel het fragment';
  if (M.sub < s.subs) return s.q.type === 'list' ? 'Start de klok' : `Toon hint ${M.sub + 2}`;
  const n = volgende();
  if (s.kind === 'lobby') return 'Start de quiz'; if (s.kind === 'wait') return 'Toon antwoorden'; if (s.kind === 'round' && !(n?.qid > 100)) return 'Eerste vraag';
  if (!n) return 'Klaar';
  if (n.qid > 100) return 'Naar de opdracht';
  return n.kind === 'q' && n.qid !== 99 ? 'Volgende vraag' : n.kind === 'a' ? 'Volgend antwoord' : n.kind === 'stand' ? 'Tussenstand' : n.kind === 'round' ? 'Volgende ronde' : n.kind === 'wait' ? 'Sluit de ronde' : 'Verder';
}
const REGELS = l => `<ol class="spel">${l.map(r => `<li>${esc(r)}</li>`).join('')}</ol>`;
const KLOK = b => `<div><p class="klok" id="klok" role="timer" ${klokData(b)}></p><div class="balk"><i id="balk"></i></div></div>`;
function opdracht(s) {
  const q = s.q, b = M.beurt, g = t => `<p style="font-size:34px">${t}</p>`;
  if (s.kind === 'a') return q.type === 'raden' ? g(`${'ABCD'[M.sub]}. ${esc(q.vragen[M.sub].t)}`) : g('Geef rechts de punten met − en +. Het grote scherm loopt mee.');
  if (q.type === 'raden') return M.sub ? g(M.sub === 1 ? 'Eén teamgenoot vult stiekem in.' : 'Die teamgenoot gaat staan. De rest gokt.') + `<ol class="spel" type="A">${q.vragen.map(v => `<li>${esc(v.t)}<br><small>${v.o.map(esc).join(' / ')}</small></li>`).join('')}</ol>` : REGELS(q.regels);
  if (b.fase === 'uitleg') return REGELS(q.regels);
  if (b.fase === 'klaar') return g(`${esc(b.team)} is aan de beurt.`) + `<p style="font-size:22px">${q.soort === 'horen' ? 'Staat de muziek hard genoeg? Start dan de klok.' : 'Staat de wethouder met de rug naar het scherm? Start dan de klok.'}</p>`;
  if (b.fase === 'bezig') return `<div class="opties">${[['Wat', b.tekst.wat], ['Waar', b.tekst.waar], ['Pikant detail', b.tekst.detail]].map(([k, t]) => `<div class="kaart"><small>${k}</small><br>${esc(t)}</div>`).join('')}</div>${KLOK(b)}`;
  if (b.fase === 'zin') return g(esc(b.tekst)) + KLOK(b) + `<p style="font-size:22px">${esc(b.team)}: ${b.goed} goed. Klik zodra de zin klopt. Onthoud het aantal voor de punten.</p>`;
  return g(`Wie van ons ${esc(b.tekst)}`) + (b.fase === 'wijs' ? `<p class="klok" id="klok" role="timer" ${klokData(b)}></p>` : '<p style="font-size:22px">Lees de vraag voor, want iedereen heeft de ogen dicht. Turf daarna welk team eensgezind wijst.</p>');
}
function podium() {
  const s = M.step, th = s.theme, q = s.q, site = location.origin;
  if (s.kind === 'lobby') return `<h1>Doe mee.</h1><div class="join"><div class="qr">${qr(site)}</div><p>Scan de code of ga naar<strong>${esc(location.host)}</strong>Eén telefoon per team.</p></div>`;
  if (s.kind === 'round') return `${pijl(th, s.n, 'groot')}<h1>${esc(s.title).replace(': ', ':<br>')}</h1><p class="pt" style="font-size:24px">${esc(s.info)}</p>`;
  if (s.kind === 'wait') return `<h1>Tijd is om.</h1><p style="font-size:26px">Hierna komen de antwoorden van ronde ${s.n}.</p>`;
  if (s.kind === 'stand') return `<h2>${esc(s.title)}</h2>${standHtml(M.standings, null, false, dicht())}`;
  if (s.kind === 'final') return `<h1>${dicht().length ? 'De einduitslag.' : 'Hoera, we hebben winnaars!'}</h1>${standHtml(M.standings, null, true, dicht())}`;
  let b = `<div class="vraag">${pijl(th, nummer(s))}<h2>${esc(q.title)}</h2></div>`;
  if (isOpdracht(s)) return `${b}<p class="pt">${PT(q)}</p>${opdracht(s)}`;
  if (s.kind === 'a') return b + answerHtml(s) + (s.ans?.[0]?.v ? `<p style="font-size:20px">${M.sub ? 'Het fragment speelt op het grote scherm.' : 'Bij dit antwoord hoort een fragment.'} Speelt het niet? <a href="https://www.youtube.com/watch?v=${esc(s.ans[0].v)}" target="_blank" rel="noopener" style="color:inherit">Open het op YouTube</a>.</p>` : '');
  b += `<p class="pt">${PT(q)}</p>` + beeld(q);
  if (q.type === 'hint') b += q.hints.map((x, i) => `<div class="kaart hint"><small>Hint ${i + 1}<em>${punten(3 - i)}</em></small><p>${esc(x)}</p></div>`).join('');
  else if (q.type === 'list') b += M.sub ? '<div><p class="klok" id="klok" role="timer"></p><div class="balk"><i id="balk"></i></div></div>' : '<p style="font-size:24px">Iedereen klaar? Start dan de klok.</p>';
  else if (q.emojis) b += `<div class="opties">${q.emojis.map((e, i) => `<div class="kaart">${q.fields[i]}<p class="e">${e}</p></div>`).join('')}</div>`;
  else if (q.imgs) b += `<div class="opties smal">${q.imgs.map((e, i) => `<div class="kaart"><img src="/img/${e}.jpg" alt="">${q.fields[i]}</div>`).join('')}</div>${q.options ? `<p style="font-size:24px">${q.options.slice(0, -1).join(', ')} of ${q.options.at(-1)}?</p>` : ''}`;
  else if (q.type === 'tf') b += `<div class="opties">${q.fields.map((e, i) => `<div class="kaart">${'ABCD'[i]}. ${esc(e)}</div>`).join('')}</div>`;
  else if (q.type === 'choice') b += `<div class="opties">${q.options.map(e => `<div class="kaart" style="font-size:30px">${esc(e)}</div>`).join('')}</div>`;
  else if (q.type === 'numbers') b += `<div class="opties">${q.fields.map(e => `<div class="kaart">${esc(e)}</div>`).join('')}</div>`;
  return b;
}
function antw(t, q) {
  const v = t.value; if (!v || !v.some(Boolean)) return 'Niets ingevuld';
  if (q.type === 'raden') return q.vragen.map((_, i) => `<span class="${t.hits?.[i] ? 'ok' : v[i + 4] ? 'nee' : ''}">${'ABCD'[i]}: ${esc(v[i] || 'leeg')}${v[i + 4] ? `, gok ${esc(v[i + 4])}` : ''}</span>`).join('<br>');
  if (q.type === 'list') return `${t.cnt} goed: ${v.map(esc).join(', ')}`;
  if (q.type === 'closest') return esc(v[0]);
  if (q.type === 'hint') return v.map((x, i) => x && `<span class="${t.cnt && i === t.sub ? 'ok' : 'nee'}">Hint ${i + 1}: ${esc(x)}</span>`).filter(Boolean).join(', ');
  const loose = M.step.qid === 4, lab = { numbers: 1, match: 1 }[q.type] ? q.fields : v.length > 1 && !loose ? 'ABCD'.split('') : [];
  return v.map((x, i) => `<span class="${loose ? '' : t.hits?.[i] ? 'ok' : 'nee'}">${lab[i] ? esc(lab[i]) + ': ' : ''}${esc(x || 'leeg')}</span>`).join(', ');
}
const wie = t => P.filter(p => p.team === t.id).map(p => esc(voornaam(p))).join(', ');
const SLOT = o => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${o ? 'M7 11V7a5 5 0 0 1 9.6-2' : 'M7 11V7a5 5 0 0 1 10 0v4'}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M4 11h16v11H4z" fill="currentColor"/></svg>`;
const boven = () => `<div class="boven">${open === null ? '' : `<button class="slot ${open ? 'los' : ''}" role="switch" aria-checked="${open}" data-slot>${SLOT(open)}${open ? 'Aanmelden open' : 'Aanmelden dicht'}</button>`}<button class="klein" data-indeling>Teams (${M.teams.length})</button>${steps.some(x => 'skip' in x) ? `<button class="klein" data-vragen>Vragen (${telVragen()})</button>` : ''}</div>`;
const telVragen = () => { const l = steps.filter(x => x.kind === 'q' && x.qid !== 99), a = l.filter(x => x.active).length; return a === l.length ? a : `${a} van ${l.length}`; };
const stap = (t, q) => `<div class="stap ${t.manual ? 'hand' : ''}"><button data-p="${t.id}" data-v="${t.points - 1}" ${t.points <= 0 ? 'disabled' : ''} aria-label="Punt eraf voor ${esc(t.name)}">−</button><b title="${t.manual ? 'Door jou aangepast' : ''}">${t.points}</b><button data-p="${t.id}" data-v="${t.points + 1}" ${t.points >= q.max ? 'disabled' : ''} aria-label="Punt erbij voor ${esc(t.name)}">+</button></div>`;
function zij() { return boven() + inhoud(); }
function inhoud() {
  const s = M.step, q = s.q, T = M.teams, zien = s.kind === 'a' || toon;
  if (!q) return `<div class="zijkop"><h3>${T.length === 1 ? '1 team' : T.length + ' teams'}</h3>${s.kind === 'lobby' ? '<a class="klein" href="/presentatie" target="_blank" rel="noopener">Open presentatie</a>' : ''}${s.kind === 'lobby' || s.kind === 'final' ? '<button class="klein licht" data-reset>Quiz leegmaken</button>' : ''}</div>${P.length ? `${s.kind === 'lobby' && T.length ? `<p>${P.some(p => !p.team) ? `${P.filter(p => !p.team).length} van de ${P.length} deelnemers ${P.filter(p => !p.team).length === 1 ? "heeft" : "hebben"} nog geen team.` : 'Iedereen zit in een team. De quiz kan beginnen.'}</p>` : ''}` : ''}<div>${T.map(t => { const p = M.standings.find(x => x.id === t.id); return `<div class="team ${t.online ? 'aan' : ''}"><span class="naam">${esc(t.name)}</span><span class="antw">${t.online ? 'Verbonden' : 'Niet verbonden'}${s.kind === 'lobby' ? '' : ', ' + punten(p?.points || 0)}${wie(t) && `<br>${wie(t)}`}</span><div class="acties"><button class="klein licht" data-link="${t.id}">Andere telefoon</button><button class="klein licht" data-weg="${t.id}">Verwijder</button></div></div>`; }).join('') || '<p>Nog geen teams. Laat ze de QR-code scannen.</p>'}</div>`;
  if (q.type === 'opdracht') return `<div class="zijkop"><h3>Punten</h3></div><p>${esc(PT(q))}. Je kunt ze nu al geven.</p><div>${T.map(t => `<div class="team ${t.online ? 'aan' : ''}"><span class="naam">${esc(t.name)}</span>${wie(t) ? `<span class="antw">${wie(t)}</span>` : ''}${stap(t, q)}</div>`).join('')}</div>`;
  const inge = t => q.type === 'raden' && s.kind === 'q' ? M.sub > 0 && !!t.value && t.value.slice(M.sub === 1 ? 0 : 4, M.sub === 1 ? 4 : 8).every(Boolean) : q.type === 'hint' && s.kind === 'q' ? !!t.value?.[M.sub] : !!t.value?.some(Boolean), klaar = T.filter(inge).length;
  return `<div class="zijkop"><h3>${klaar} van ${T.length} teams ${klaar === 1 ? 'heeft' : 'hebben'} iets ingevuld</h3>${s.kind === 'q' ? `<button class="klein" data-toon>${toon ? 'Verberg antwoorden' : 'Toon antwoorden'}</button>` : ''}</div>
  ${s.kind === 'q' && toon && q.type !== 'raden' ? `<p class="geheim">Goed antwoord: ${M.show.map(x => (x.l ? esc(x.l) + ': ' : '') + esc(x.t)).join(', ')}</p>` : ''}
  <div>${T.map(t => `<div class="team ${t.online ? 'aan' : ''}"><span class="naam">${esc(t.name)}</span><span class="antw">${zien ? antw(t, q) : inge(t) ? '✓ Ingevuld' : 'Nog bezig'}</span>${zien && s.qid !== 99 ? stap(t, q) : ''}</div>`).join('')}</div>
  ${zien && s.qid !== 99 ? '<p style="font-size:15px">De app kijkt zelf na. Is een antwoord toch goed of fout, pas de punten dan aan met − en +.</p>' : ''}`;
}
function render() {
  const s = M.step, key = JSON.stringify([M.idx, M.sub, s, M.teams, M.standings, toon, steps, P, open]);
  if (key === last) return;
  const stage = `${M.idx}.${M.sub}.${s.kind === 'stand' || s.kind === 'final' ? JSON.stringify(M.standings) : ''}`;
  if (!$('.meester')) { app.innerHTML = '<div class="meester"><section class="podium"></section><aside class="zij"></aside></div><nav class="bar"><button class="knop terug">Vorige</button><select aria-label="Ga naar"></select><button class="knop vooruit"></button></nav>'; $('.terug').onclick = () => go('prev'); $('.vooruit').onclick = () => go('next'); $('.bar select').onchange = e => spring(+e.target.value); }
  document.body.className = s.theme;
  const p = $('.podium');
  if (p.dataset.k !== stage) { p.dataset.k = stage; p.innerHTML = podium() + confetti(s.theme, s.qid ? 7 : 12, M.idx + 2); if (!last || JSON.parse(last)[0] !== M.idx) scrollTo(0, 0); }
  $('.zij').innerHTML = zij();
  const sel = $('.bar select'); if (keuzes !== JSON.stringify(steps) || !sel.options.length) {
    keuzes = JSON.stringify(steps);
    // Per ronde een kopje in de lijst
    let g = 'Begin'; const groepen = new Map();
    for (const x of steps) { if (x.skip) continue; if (x.kind === 'round') g = x.title.replace(/\.$/, ''); else if (x.qid === 99 && x.kind === 'q') g = 'Einde'; if (!groepen.has(g)) groepen.set(g, []); groepen.get(g).push(x); }
    sel.innerHTML = [...groepen].map(([n, l]) => `<optgroup label="${esc(n)}">${l.map(x => `<option value="${x.idx}"${'qa'.includes(x.kind) ? ` data-soort="${x.kind === 'a' ? 'antwoord' : 'vraag'}"` : ''}>${esc(naam(x))}</option>`).join('')}</optgroup>`).join('');
  }
  sel.value = M.idx; $('.vooruit').textContent = knopTekst(); $('.vooruit').style.visibility = M.idx === M.last && !dicht().length ? 'hidden' : ''; $('.terug').hidden = !(M.idx || M.sub);
  last = key; tick();
}
/* ---------- teams samenstellen ---------- */
async function zet(action, arg) {
  let fout = '';
  try {
    const r = await rpc('quiz_teams', { p_code: code, p_action: action, p_arg: arg });
    if (r.people) neem(r); else fout = r.error === 'code' ? 'Deze code klopt niet.' : r.error;
    if (action === 'team' && !fout) await call();
  } catch { fout = 'Opslaan lukt niet. Probeer het opnieuw.'; }
  render(); if (action !== 'open') indeling(fout);
}
function indeling(fout = '') {
  const y = dlg.scrollTop, vrij = P.filter(p => !p.team); dlg.className = 'breed'; dlg.dataset.menu = menuSleutel();
  const chip = (p, i, k, wat) => `<li>${poppetje(p, i, false)}${esc(p.name)}${k ? `<button ${k}="${esc(p.id)}" aria-label="${wat} ${esc(p.name)}">✕</button>` : ''}</li>`;
  const optie = (p, t) => `<option value="${esc(p.id)}">${esc(p.name)}${t ? ` (nu ${esc(t)})` : ''}</option>`;
  dlg.innerHTML = `<h3>${M.teams.length === 1 ? '1 team' : M.teams.length + ' teams'}</h3><p class="fout" role="alert">${esc(fout)}</p>
  <ul class="teams">${M.teams.map(t => { const er = P.filter(p => p.team === t.id), ander = P.filter(p => p.team && p.team !== t.id); return `<li class="team ${t.online ? 'aan' : ''}"><span class="naam">${esc(t.name)}</span><div class="acties"><button class="klein licht" data-link="${t.id}">Andere telefoon</button><button class="klein licht" data-weg="${t.id}" aria-label="Verwijder ${esc(t.name)}">Verwijder</button></div>
    ${er.length ? `<ul class="leden">${er.map((p, i) => chip(p, i, 'data-los', 'Haal uit het team:')).join('')}</ul>` : ''}${P.length > er.length ? `<select data-bij="${t.id}" aria-label="Voeg iemand toe aan ${esc(t.name)}"><option value="">+ Voeg iemand toe</option>${vrij.map(p => optie(p)).join('')}${ander.length ? `<optgroup label="Zit al in een team">${ander.map(p => optie(p, p.tname)).join('')}</optgroup>` : ''}</select>` : ''}</li>`; }).join('') || '<li class="team">Nog geen teams. Laat ze de QR-code scannen of maak er hieronder zelf een.</li>'}</ul>
  <h4 class="tussen">Nog geen team</h4>${vrij.length ? `<ul class="leden">${vrij.map((p, i) => chip(p, i, p.id.startsWith('gast-') ? 'data-gast' : '', 'Verwijder')).join('')}</ul>` : '<p>Iedereen zit in een team.</p>'}
  <div class="erbij"><form data-nieuw="team"><input name="n" maxlength="24" required autocomplete="off" placeholder="Nieuw team" aria-label="Naam van het nieuwe team"><button class="klein">Maak</button></form><form data-nieuw="guest"><input name="n" maxlength="40" required autocomplete="off" placeholder="Extra deelnemer" aria-label="Naam van de extra deelnemer"><button class="klein">Voeg toe</button></form></div>
  <p style="font-size:16px;margin-top:12px">Een team dat je hier maakt, open je op een telefoon met de knop Andere telefoon.</p><div class="rij"><button class="klein licht" id="nee">Klaar</button></div>`;
  $('#nee').onclick = () => dlg.close();
  const terug = () => indeling();
  $$('[data-bij]', dlg).forEach(e => e.onchange = () => e.value && zet('assign', { person: e.value, team: e.dataset.bij }));
  $$('[data-los]', dlg).forEach(e => e.onclick = () => zet('assign', { person: e.dataset.los, team: '' }));
  $$('[data-gast]', dlg).forEach(e => e.onclick = () => zet('unguest', { person: e.dataset.gast }));
  $$('[data-weg]', dlg).forEach(e => e.onclick = () => weg(e.dataset.weg, terug));
  $$('[data-link]', dlg).forEach(e => e.onclick = () => link(e.dataset.link, terug));
  $$('[data-nieuw]', dlg).forEach(f => f.onsubmit = e => { e.preventDefault(); zet(f.dataset.nieuw, { name: f.n.value }); });
  if (!dlg.open) dlg.showModal(); dlg.scrollTop = y;
}
/* ---------- vragen aan en uit ---------- */
function vragen() {
  const y = dlg.scrollTop; dlg.className = 'breed'; dlg.dataset.menu = '';
  const groepen = []; for (const x of steps) { if (x.kind === 'round') groepen.push({ titel: x.title, l: [] }); else if (x.kind === 'q' && x.qid !== 99) groepen.at(-1).l.push(x); }
  // Overgeslagen en al voorbij: die vraag heeft niemand gezien, dus kan hij niet meer aan
  const laat = x => !x.active && x.idx <= M.idx && x.qid < 99 && x.nr == null;
  const knop = (aan, q, naam, dis) => `<button class="schuif" role="switch" aria-checked="${aan}" aria-label="${esc(naam)}" data-qids="${q}" ${dis ? 'disabled' : ''}><i></i></button>`;
  dlg.innerHTML = `<h3>Vragen aan en uit</h3><p>Wat uit staat, slaat de quiz over. De nummers en punten passen zich vanzelf aan.</p><p class="fout" role="alert"></p>
  ${groepen.map(g => { const aan = g.l.some(x => x.active), kan = g.l.filter(x => aan ? x.active : !laat(x)); return `<div class="vronde"><h4>${esc(g.titel)}</h4>${knop(aan, kan.map(x => x.qid), 'Hele ronde ' + g.titel, !kan.length)}</div>
    <ul class="vlijst">${g.l.map(x => `<li class="${x.active ? '' : 'uit'}"><b class="soort ${x.active ? 'vraag' : ''}">${x.qid > 100 ? 'Opdracht' : x.nr ? 'Vraag ' + x.nr : 'Vraag'}</b><span>${esc(x.title)}${laat(x) ? '<small>Al voorbij</small>' : x.idx === M.idx ? '<small>Nu in beeld</small>' : ''}</span>${knop(x.active, x.qid, x.title, laat(x))}</li>`).join('')}</ul>`; }).join('')}
  <div class="rij"><button class="klein licht" id="nee">Klaar</button></div>`;
  $('#nee').onclick = () => dlg.close();
  $$('[data-qids]', dlg).forEach(e => e.onclick = () => {
    const qids = e.dataset.qids.split(',').map(Number), active = e.getAttribute('aria-checked') !== 'true';
    const doe = async () => {
      $$('.schuif', dlg).forEach(b => b.disabled = true); let fout = ''; busy = true;
      try { await rpc('quiz_master', { p_code: code, p_action: 'active', p_arg: { qids, active } }); await call('state', { full: true }); } catch { fout = 'Opslaan lukt niet. Probeer het opnieuw.'; }
      busy = false; if (!M) return dlg.close(); vragen(); $('.fout', dlg).textContent = fout; $(`[data-qids="${e.dataset.qids}"]`, dlg)?.focus({ preventScroll: true });
    };
    // Al gesteld of nu in beeld: eerst even vragen, want dat merken de teams
    const gezien = !active && steps.some(x => x.kind === 'q' && qids.includes(x.qid) && x.idx <= M.idx && M.idx > 0);
    if (gezien) vraag('Toch uitzetten?', 'Dit is al gevraagd of staat nu in beeld. De punten ervoor vervallen en staat het in beeld, dan gaat de quiz meteen door naar het volgende scherm.', 'Zet uit', doe, vragen); else doe();
  });
  if (!dlg.open) dlg.showModal(); dlg.scrollTop = y;
}
function vraag(t, b, ja, f, terug) { dlg.className = ''; dlg.dataset.menu = ''; dlg.innerHTML = `<h3>${t}</h3><p>${b}</p><div class="rij">${ja ? `<button class="klein" id="ja">${ja}</button>` : ''}<button class="klein licht" id="nee">${ja ? 'Annuleer' : 'Sluit'}</button></div>`; $('#nee').onclick = () => terug ? terug() : dlg.close(); if (ja) $('#ja').onclick = () => { if (!terug) dlg.close(); f(); }; if (!dlg.open) dlg.showModal(); }
function weg(id, terug) {
  const t = M.teams.find(x => x.id === id); if (!t) return;
  vraag('Team verwijderen?', `${esc(t.name)} verdwijnt met alle antwoorden. Dit kun je niet terugdraaien.`, 'Verwijder team', async () => { await act('remove', { team: id }); if (terug) { P = P.map(p => p.team === id ? { ...p, team: null, tname: null } : p); render(); terug(); } }, terug);
}
function link(id, terug) {
  const t = M.teams.find(x => x.id === id); if (!t) return;
  vraag('Verder op een andere telefoon', `Laat ${esc(t.name)} deze code scannen. Alle antwoorden blijven staan.<span class="qr" style="display:block;margin-top:14px;padding:0">${qr(location.origin + '/#t=' + t.token)}</span>`, '', null, terug);
}
function spring(i) {
  const over = steps.filter(x => x.kind === 'a' && !x.skip && x.idx > M.idx && x.idx <= i).length;
  const f = () => act('goto', { idx: i });
  if (i > (volgende()?.idx ?? 0) && over) { $('.bar select').value = M.idx; vraag('Vooruit springen?', 'Je slaat dan vragen of antwoorden over. Vragen waarvan het antwoord al voorbij is, kunnen teams niet meer invullen.', 'Ga toch', f); } else f();
}
app.addEventListener('click', e => {
  const d = e.target.closest('button')?.dataset; if (!d || !M) return;
  if ('toon' in d) { toon = !toon; store.set('quiz-toon', toon ? 'ja' : 'nee'); render(); }
  else if (d.p) act('points', { team: d.p, qid: M.step.qid, points: +d.v });
  else if (d.weg) weg(d.weg);
  else if (d.link) link(d.link);
  else if ('slot' in d) zet('open', { open: !open });
  else if ('indeling' in d) indeling();
  else if ('vragen' in d) vragen();
  else if ('reset' in d) vraag('Quiz leegmaken?', 'Alle teams, antwoorden en punten verdwijnen en de quiz begint opnieuw. Dit kun je niet terugdraaien.', 'Maak leeg', async () => { await act('reset', {}); if (open === false) zet('open', { open: true }); });
});
addEventListener('keydown', e => { if (!M || dlg.open || e.repeat || /INPUT|SELECT/.test(e.target.tagName)) return; if (['ArrowRight', 'PageDown'].includes(e.key)) { e.preventDefault(); go('next'); } if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); go('prev'); } });
function tick() { const k = $('#klok'); if (!k || end == null) return; const { tekst, breed } = klokStand(k, end), b = $('#balk'); k.textContent = tekst; if (b) b.style.width = breed; if (M?.beurt) $('.vooruit').textContent = knopTekst(); }
setInterval(tick, 200);
code ? call('state', { full: true }).catch(() => login('Geen verbinding. Vernieuw de pagina.')) : login();
