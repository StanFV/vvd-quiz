import { rpc, esc, $, $$, store, pijl, logo, confetti, punten, PT, answerHtml, standHtml, nummer, isOpdracht } from './common.js';
import { dansers, mensen, poppetje, kopje, voornaam, GROET, afzender, groetTekst } from './poppetje.js';
const app = $('#app');
const m = location.hash.match(/^#t=([0-9a-f-]{36})$/);
if (m) { store.set('quiz-token', m[1]); history.replaceState(null, '', '/'); }
let token = store.get('quiz-token'), S = null, rev = 0, fails = 0, end = null, timer, polling = false;
let P = [], teams = [];
const DEEL = [null, 'zelf', 'gok'], draft = {}, dirty = {}, sending = {}, failed = {};

/* ---------- opslaan ---------- */
function change(qid, v) { draft[qid] = v; dirty[qid] = true; delete failed[qid]; status('Bezig met opslaan'); clearTimeout(timer); timer = setTimeout(flush, 350); }
async function flush() {
  clearTimeout(timer);
  for (const k of Object.keys(dirty)) {
    if (!dirty[k] || sending[k]) continue;
    sending[k] = true; dirty[k] = false;
    try {
      const r = await rpc('quiz_answer', { p_token: token, p_qid: +k, p_value: draft[k] });
      if (r.error) failed[k] = r.error;
    } catch { dirty[k] = true; }
    sending[k] = false;
  }
  const q = S?.step.qid;
  if (q && draft[q] && S.step.kind === 'q') status(dirty[q] ? 'Nog niet opgeslagen, we proberen het opnieuw' : failed[q] ? 'Deze vraag is gesloten' : '✓ Opgeslagen');
}
const status = t => { const e = $('#status'); if (e) e.textContent = t; };

/* ---------- meelopen met de quizmaster ---------- */
async function poll() {
  if (!token || polling) return;
  polling = true;
  const want = token;
  try {
    const r = await rpc('quiz_player', { p_token: token, p_rev: rev });
    fails = 0; $('#off').hidden = true;
    if (want !== token) return;
    if (r.error === 'no_team') { token = null; store.set('quiz-token', null); S = null; rev = 0; [draft, dirty, failed].forEach(o => Object.keys(o).forEach(k => delete o[k])); return joinScreen('Je team staat niet meer in de quiz. Meld je opnieuw aan.'); }
    const lijst = JSON.stringify(teams) !== JSON.stringify(r.teams || []);
    teams = r.teams || []; ontvang(r.groeten || []); delete r.teams; delete r.groeten;
    if (r.left != null) end = Date.now() + r.left * 1000; else end = null;
    if (!r.same) {
      // Bij een onthulling is het grote scherm eerst, de telefoon volgt
      if (S && S.idx === r.idx && r.geheim < S.geheim) await new Promise(f => setTimeout(f, 1500));
      const nieuw = !S || S.idx !== r.idx || S.sub !== r.sub;
      if (S && S.idx !== r.idx) flush();
      const zelfde = S && JSON.stringify({ ...S, rev: 0, left: 0 }) === JSON.stringify({ ...r, rev: 0, left: 0 });
      const ander = !S || S.idx !== r.idx;
      S = r; rev = r.rev;
      const q = r.step.qid;
      // Bij Ken je teamgenoot begint het gokken met een lege telefoon, en een antwoord hoort altijd bij het juiste deel
      if (r.step.q?.type === 'raden' && draft[q] && (r.step.kind === 'a' || draft[q][0] !== DEEL[r.sub])) { delete draft[q]; delete dirty[q]; delete failed[q]; }
      if (q && r.mine && !dirty[q] && !draft[q]) draft[q] = r.mine;
      if (r.step.kind === 'q' && q && !r.mine && ander && !dirty[q] && !sending[q]) delete draft[q];
      if (!zelfde) { render(nieuw); if (ander) scrollTo(0, 0); }
    }
    if (lijst) { if (S?.step.kind === 'lobby') render(); venster(); }
    knop();
    if (Object.values(dirty).some(Boolean)) flush();
  } catch { if (++fails > 2) $('#off').hidden = false; }
  finally { polling = false; }
}
setInterval(poll, 1000);
document.addEventListener('visibilitychange', () => document.hidden ? flush() : poll());

/* ---------- wie zit er in welk team ---------- */
async function haalMensen() {
  // Buiten de schermen met poppetjes hoeft het maar één keer, voor de gezichten op de knop
  if (document.hidden || !token || !S || (P.length && !DANS.includes(S.step.kind))) return;
  const r = await mensen(), oud = JSON.stringify(P); P = r || P;
  if (oud !== JSON.stringify(P)) { if (DANS.includes(S?.step.kind)) render(); venster(); knop(); }
}
setInterval(haalMensen, 3000);
const DANS = ['lobby', 'round', 'stand', 'final'];
const leden = naam => P.filter(p => p.tname === naam);
function lobby(th) {
  const e = leden(S.team), rest = teams.map(t => t.name);
  shell(th, `<h1>Jullie doen mee!</h1>${e.length ? dansers(e) : ''}<p style="font-size:22px">${e.length ? `Dit is ${esc(S.team)}. De quiz start zodra de quizmaster doorklikt.` : `${esc(S.team)} staat klaar. De quizmaster deelt de teams zo in.`}</p>${rest.length ? `<div class="rivalen"><h2>De andere teams.</h2>${rest.map(n => { const l = leden(n); return `<section><h3>${esc(n)}</h3>${l.length ? dansers(l) : '<p>Wacht op de indeling</p>'}</section>`; }).join('')}</div>` : ''}<ul class="regels">${['De vragen staan op het grote scherm', 'Vul samen in op deze telefoon', 'Je antwoord wordt vanzelf opgeslagen', 'Na elke ronde zie je de antwoorden', 'Opzoeken is vals spelen'].map(t => `<li><img src="/img/pijl-witoranje.png" alt="">${t}</li>`).join('')}</ul>`, 9);
}

/* ---------- emoji sturen naar een ander team of het grote scherm ---------- */
const gehad = new Set(), rijtje = []; let bezig = false, naar = null, wie = null, wacht = 0;
const klokt = () => S?.step.kind === 'q' && S.step.q.type === 'list' && S.sub === 1 && end > Date.now();
// Zonder ingedeelde leden stuurt het team zelf, met zijn initialen als hoofd
const eigen = () => { const l = leden(S.team); return l.length ? l : [{ id: 'team', name: S.team }]; };
const stuurders = () => $('#groet');
function knop() {
  const k = $('.stuur'); if (!k) return; k.hidden = klokt(); if (k.hidden) return;
  const l = eigen(), sleutel = l.map(p => p.id).join(); if (k.dataset.wie === sleutel) return;
  k.dataset.wie = sleutel; k.innerHTML = `<span class="kopjes">${l.slice(0, 3).map(kopje).join('')}</span><span>Stuur een emoji</span>`;
}
function venster() {
  const d = stuurders(); if (!d?.open || !S) return;
  const l = eigen(); if (!teams.some(t => t.id === naar)) naar = null; if (!l.some(p => p.id === wie)) wie = l[0].id;
  const i = l.findIndex(p => p.id === wie), doel = teams.find(t => t.id === naar) || { id: null, name: 'het grote scherm' };
  $('.vak', d).innerHTML = `<h3>Stuur een emoji.</h3><p>Waar moet hij heen?</p><div class="doelen">${[{ id: '', name: 'Het grote scherm' }, ...teams].map(t => `<button data-naar="${t.id}" aria-pressed="${t.id === (naar || '')}">${esc(t.name)}</button>`).join('')}</div>${l.length > 1 ? `<p>Wie van jullie?</p><div class="wie">${l.map((p, k) => `<button data-wie="${esc(p.id)}" aria-pressed="${p.id === wie}">${poppetje(p, k, false)}<span>${esc(voornaam(p))}</span></button>`).join('')}</div>` : ''}<p>Tik om te sturen.</p><div class="soorten">${Object.entries(GROET).map(([s, t]) => `<button data-soort="${s}">${poppetje(l[i], i, true, s)}<span>${t}</span></button>`).join('')}</div>`;
  $$('[data-naar]', d).forEach(b => b.onclick = () => { naar = b.dataset.naar || null; melding(''); venster(); });
  $$('[data-wie]', d).forEach(b => b.onclick = () => { wie = b.dataset.wie; venster(); });
  $$('[data-soort]', d).forEach(b => b.onclick = () => stuur(b.dataset.soort, doel));
  rem();
}
const melding = (t, fout) => { const e = $('.melding', stuurders()); e.textContent = t; e.classList.toggle('mis', !!fout); };
const rem = () => $$('[data-soort]', stuurders()).forEach(b => b.disabled = Date.now() < wacht);
async function stuur(soort, doel) {
  if (Date.now() < wacht) return;
  wacht = Date.now() + 2500; rem(); setTimeout(rem, 2550); melding('Onderweg');
  try { const r = await rpc('quiz_greet', { p_token: token, p_team: doel.id, p_person: wie, p_soort: soort }); r.error ? melding(r.error, true) : melding(`✓ Verstuurd naar ${doel.name}`); }
  catch { melding('Versturen lukt nu niet. Probeer het opnieuw.', true); }
}
async function openGroet() {
  let d = stuurders();
  if (!d) { d = document.createElement('dialog'); d.id = 'groet'; d.innerHTML = '<div class="vak"></div><p class="melding" role="status"></p>'; document.body.append(d); }
  melding(''); d.showModal(); venster();
  const r = await mensen(); if (r && JSON.stringify(r) !== JSON.stringify(P)) { P = r; venster(); }
}
app.addEventListener('click', e => e.target.closest('.stuur') && openGroet());
// Binnengekomen poppetjes komen één voor één in beeld, zonder iets te blokkeren
function ontvang(l) { for (const g of l) if (!gehad.has(g.id)) { gehad.add(g.id); if (rijtje.length < 6) rijtje.push(g); } if (!bezig) toon(); }
function toon() {
  const g = rijtje.shift(); if (!g) { bezig = false; return; }
  bezig = true;
  const e = document.createElement('div');
  e.className = 'binnen'; e.setAttribute('role', 'status');
  e.innerHTML = `${poppetje(afzender(g), g.id % 2, true, g.soort)}${groetTekst(g)}`;
  // Staat er een venster open, dan moet het poppetje daar bovenop
  ($('dialog[open]') || document.body).append(e);
  setTimeout(() => e.classList.add('weg'), 3200); setTimeout(() => { e.remove(); toon(); }, 3600);
}

/* ---------- schermen ---------- */
let vorig = null;
function shell(th, body, conf = 6, kop = true) {
  // Alleen een nieuw scherm komt in beweging op, niet elke kleine wijziging
  const nu = kop && S ? `${S.idx}.${S.sub}` : 'aanmelden', nieuw = nu !== vorig; vorig = nu;
  document.body.className = th;
  $('meta[name=theme-color]').content = { o: '#ff6400', b: '#0a2cca', w: '#ffffff' }[th];
  app.innerHTML = `${kop && S ? `<div class="kop"><span>${esc(S.team)}</span><span>${S.step.qid && S.step.qid < 99 ? `${S.step.qid} van 23` : ''}</span></div>` : ''}<main class="${nieuw ? 'in' : ''}">${body}</main><div class="voet">${confetti(th, conf, (S?.idx || 0) + 3)}${logo(th)}</div>${kop && S ? '<button class="stuur" hidden></button>' : ''}`;
  knop();
}
// Wie won de ronde? Pas bekend als de stand helemaal is onthuld
function rondewinst() {
  const w = S.rondewinst; if (!w) return '';
  const n = w.teams.map(t => esc(t.name)), ik = w.teams.some(t => t.id === S.me || t.name === S.team), d = P.filter(p => w.teams.some(t => t.id === p.team));
  const tekst = n.length > 1 ? `${n.slice(0, -1).join(', ')} en ${n.at(-1)} winnen` : ik ? 'Jullie winnen' : `${n[0]} wint`;
  return `<div class="kaart winst1"><b>${tekst} ronde&nbsp;${w.n}!</b><span>Met ${punten(w.punten)}${n.length > 1 ? ' per team' : ''}</span>${d.length ? dansers(d) : ''}</div>`;
}
function joinScreen(msg = '') {
  shell('b', `<h1>De grote <span style="white-space:nowrap">VVD-quiz</span> van 2026.</h1><form id="join" class="velden"><label><span>Hoe heet jullie team?</span><input name="n" maxlength="24" autocomplete="off" required placeholder="Teamnaam" enterkeyhint="go"></label><p class="fout" role="alert">${esc(msg)}</p><button class="knop">Doe mee</button></form><p>Eén telefoon per team is genoeg.</p>`, 8, false);
  $('#join').onsubmit = async e => {
    e.preventDefault(); const b = $('.knop', e.target), f = $('.fout'); b.disabled = true; f.textContent = '';
    try { const r = await rpc('quiz_join', { p_name: e.target.n.value }); if (r.error) f.textContent = r.error; else { token = r.token; store.set('quiz-token', token); rev = 0; await poll(); haalMensen(); } }
    catch { f.textContent = 'Aanmelden lukt nu niet. Controleer je internet en probeer het opnieuw.'; }
    b.disabled = false;
  };
}
// Tijdens de onthulling: wat is er nog geheim, en zit het eigen team daarbij?
function geheim() {
  if (!S.geheim) return '';
  const ik = S.standings.some(t => t.id === S.me);
  return `<div class="kaart uitslag"><b>Kijk naar het grote scherm!</b>${ik ? 'Wie staan er bovenaan?' : S.geheim === 1 ? 'Er is nog één plek over. Dat belooft wat voor jullie!' : S.aantal > 3 ? 'Jullie staan in de top 3. Maar op welke plek?' : 'Op welke plek staan jullie?'}</div>`;
}
// Goed of fout per vraag in de ronde die net is nagekeken
function ronde() {
  const l = S.ronde || []; if (!l.length) return '';
  const uit = q => q.type === 'opdracht' ? [q.points ? 'ok' : 'nee', q.points ? 'Goed gedaan' : 'Geen punten'] : q.leeg && !q.points ? ['nee', 'Niet ingevuld'] : q.type === 'list' ? [q.points ? 'ok' : 'deels', `${q.cnt} ${q.cnt === 1 ? 'kern' : 'kernen'} goed`]
    : q.type === 'closest' ? [q.points ? 'ok' : 'nee', q.points ? 'Het dichtstbij' : 'Niet het dichtstbij'] : !q.points ? ['nee', 'Fout'] : q.points < q.max && q.type !== 'hint' ? ['deels', `${q.points} van ${q.max} goed`] : ['ok', 'Goed'];
  const p = l.reduce((a, q) => a + q.points, 0), m = l.reduce((a, q) => a + q.max, 0);
  return `<h3 class="rondekop">Jullie ronde: ${p} van ${m} punten</h3><ol class="ronde1">${l.map(q => { const [c, t] = uit(q); return `<li class="${c}"><i aria-hidden="true">${{ ok: '✓', nee: '✗', deels: '~' }[c]}</i><span>${q.title ? esc(q.title.replace(/\.$/, '')) : 'Vraag ' + q.qid}<small>${t}</small></span><b>${q.points ? '+' + q.points : '0'}</b></li>`; }).join('')}</ol>`;
}
function render() {
  const s = S.step, th = s.theme;
  if (s.kind === 'lobby') return lobby(th);
  if (s.kind === 'round') return shell(th, `${pijl(th, s.n, 'groot')}<h1>${esc(s.title).replace(': ', ':<br>')}</h1><p class="pt" style="font-size:20px">${esc(s.info)}</p>${rondewinst()}`, 9);
  if (s.kind === 'wait') return shell(th, `<h1>Tijd is om.</h1><p style="font-size:22px">Ronde ${s.n} zit erop. We gaan de antwoorden bekijken.</p>`, 9);
  if (s.kind === 'stand' || (s.kind === 'final' && S.geheim)) return shell(th, `<h2>${s.kind === 'final' ? 'De einduitslag.' : esc(s.title)}</h2>${geheim()}${rondewinst()}${S.standings.length ? `${s.kind === 'stand' ? '<h3 class="rondekop">Jullie plek</h3>' : ''}${standHtml(S.standings, S.me)}` : ''}${ronde()}`, 7);
  if (s.kind === 'final') { const w = S.standings.filter(t => t.rank === 1), ik = w.some(t => t.id === S.me), d = P.filter(p => w.some(t => t.id === p.team)); if (!P.length) haalMensen(); return shell(th, `<h1>${ik ? 'Hoera, jullie winnen!' : 'Hoera, we hebben winnaars!'}</h1>${d.length ? dansers(d) : ''}${standHtml(S.standings, S.me, true)}${ronde()}<p style="font-size:21px">Bedankt voor een mooi jaar. Proost!</p>`, 14); }
  const head = `<div class="vraag kort">${pijl(th, nummer(s))}<h2>${isOpdracht(s) ? esc(s.q.title) : s.qid === 99 ? 'Gelijkspel' : 'Vraag ' + s.qid}</h2></div>`;
  if (isOpdracht(s) && (s.kind === 'a' || s.q.type === 'opdracht' || !S.sub)) return shell(th, head + opdracht(s), 7);
  if (s.kind === 'a') {
    const n = S.points, mine = (S.mine || []).filter(Boolean), list = s.q.type === 'list';
    const own = list ? `Jullie hadden ${S.cnt} ${S.cnt === 1 ? 'kern' : 'kernen'} goed` : !mine.length ? 'Jullie hebben niets ingevuld' : s.q.type === 'hint' ? S.mine.map((x, i) => x && `Hint ${i + 1}: ${esc(x)}`).filter(Boolean).join('<br>') : (s.ans.length === 1 || s.qid === 4) ? 'Jullie antwoord: ' + mine.map(esc).join(' en ') : '';
    const res = s.qid === 99 ? `<div class="kaart uitslag">${own}</div>` : `<div class="kaart uitslag ${n ? 'goed' : ''}"><b>${n ? '+' + punten(n) : 'Geen punten'}</b>${own}</div>`;
    return shell(th, head + res + answerHtml(s, S.hits, S.mine), 5);
  }
  question(s, th, head);
}
function opdracht(s) {
  const q = s.q, b = S.beurt, groot = '<div class="kaart uitslag"><b>Kijk naar het grote scherm!</b>', n = S.points;
  if (s.kind === 'a') {
    if (q.type === 'opdracht') return n ? `<div class="kaart uitslag goed"><b>+${punten(n)}</b>Goed gedaan!</div>` : `${groot}De quizmasters verdelen de punten.</div>`;
    if (S.sub < q.vragen.length - 1) return `${groot}Hoe goed kennen jullie je teamgenoot?</div>`;
    const m = S.mine || [];
    return `<div class="kaart uitslag ${n ? 'goed' : ''}"><b>${n ? '+' + punten(n) : 'Geen punten'}</b>${S.cnt} van de ${q.vragen.length} goed gegokt</div><ul class="ans">${q.vragen.map((v, i) => `<li><div><small>${esc(v.t)}</small><strong>${esc(m[i] || 'Niets ingevuld')}</strong><i class="${S.hits?.[i] ? 'ok' : 'nee'}">${S.hits?.[i] ? '✓ Goed gegokt' : m[i + 4] ? '✗ ' + esc(m[i + 4]) : '✗ Geen gok'}</i></div></li>`).join('')}</ul>`;
  }
  if (q.type === 'raden') return `${groot}Kies alvast één teamgenoot. Die krijgt zo deze telefoon.</div>`;
  if (b?.team && b.team === S.team) return '<div class="kaart uitslag goed"><b>Jullie zijn aan de beurt!</b>Leg de telefoon weg en kom naar voren.</div>';
  return `${groot}${b?.team ? `${esc(b.team)} is aan de beurt.` : 'Deze opdracht doe je zonder telefoon.'}</div>`;
}
function question(s, th, head) {
  const q = s.q, id = s.qid, v = () => draft[id] || [], open = !S.locked;
  // De vraag zelf staat bewust alleen op het grote scherm.
  let b = head + `<p class="pt">${PT(q)}</p>`;
  const set = (i, x, n) => { const a = Array.from({ length: n }, (_, k) => v()[k] ?? ''); if (q.type === 'raden') a[0] = DEEL[S.sub]; a[i] = x; change(id, a); };
  const n = q.type === 'raden' ? 5 : q.fields?.length || 1;
  if (!open) return shell(th, b + '<p class="kaart">Deze vraag is al besproken.</p>', 5);
  if (q.type === 'text' || q.type === 'closest') {
    b += `<div class="velden">${q.fields.map((f, i) => {
      const naam = n === 1 ? 'Jullie antwoord' : f.length === 1 ? f : `Antwoord ${i + 1}`;
      return `<label><span>${naam}</span><input data-i="${i}" ${q.numeric ? 'inputmode="numeric"' : ''} maxlength="80" autocomplete="off" autocorrect="off" spellcheck="false" value="${esc(v()[i])}" placeholder="Typ hier"></label>`;
    }).join('')}</div>`;
  } else if (q.type === 'choice') {
    b += `<div class="keuzes">${q.options.map(o => `<button class="keuze" data-o="${esc(o)}" aria-pressed="${v()[0] === o}">${esc(o)}</button>`).join('')}</div>`;
  } else if (q.type === 'raden') {
    const zelf = S.sub === 1;
    b += `<div class="kaart uitslag"><b>${zelf ? 'Geef de telefoon aan één teamgenoot' : 'Wat vulde je teamgenoot in?'}</b>${zelf ? 'Vul eerlijk in. De rest kijkt niet mee.' : 'Je teamgenoot staat en zegt niets. De rest gokt.'}</div><div class="keuzes">${q.vragen.map((x, i) => `<div class="kaart"><p>Vraag ${'ABCD'[i]}</p><div class="duo drie" role="group" aria-label="Vraag ${'ABCD'[i]}">${x.o.map(o => `<button class="keuze" data-i="${i + 1}" data-o="${esc(o)}" aria-pressed="${v()[i + 1] === o}">${esc(o)}</button>`).join('')}</div></div>`).join('')}</div>`;
  } else if (q.type === 'tf') {
    b += `<div class="keuzes">${q.fields.map((f, i) => `<div class="kaart"><p>Stelling ${'ABCD'[i]}</p><div class="duo" role="group" aria-label="Stelling ${'ABCD'[i]}">${q.options.map(o => `<button class="keuze" data-i="${i}" data-o="${o}" aria-pressed="${v()[i] === o}">${o}</button>`).join('')}</div></div>`).join('')}</div>`;
  } else if (q.type === 'match') {
    b += `<div class="velden">${q.fields.map((f, i) => `<label><span>${'ABCD'[i]}. ${esc(f)}</span><select data-i="${i}"><option value="">Kies een plaats</option>${q.options.map(o => `<option ${v()[i] === o ? 'selected' : ''}>${o}</option>`).join('')}</select></label>`).join('')}</div>`;
  } else if (q.type === 'numbers') {
    b += `<p class="kaart" id="rest"></p><div class="velden" style="gap:11px">${q.fields.map((f, i) => `<div class="getal"><span>${esc(f)}</span><div class="stap"><button data-i="${i}" data-d="-1" aria-label="${esc(f)} één minder">−</button><b data-n="${i}"></b><button data-i="${i}" data-d="1" aria-label="${esc(f)} één meer">+</button></div></div>`).join('')}</div>`;
  } else if (q.type === 'hint') {
    b += `<div class="kaart hint"><p>Hint ${S.sub + 1} van 3</p></div>`;
    const m = S.mine || [], vast = m[S.sub];
    b += m.map((x, i) => x && i < S.sub ? `<p class="note">Bij hint ${i + 1} dachten jullie: ${esc(x)}</p>` : '').join('');
    b += vast ? `<div class="kaart">Jullie gok bij hint ${S.sub + 1}: ${esc(vast)}</div>${S.sub < 2 ? '<p class="note">Twijfel je? Bij de volgende hint mag je nog een keer.</p>' : ''}` : `<form id="raad" class="velden"><label><span>Wie is het?</span><input name="g" maxlength="80" autocomplete="off" placeholder="Jullie antwoord" value="${esc($('#raad input')?.value || '')}"></label><button class="knop">Raad nu voor ${punten(3 - S.sub)}</button><p class="fout" role="alert"></p></form>`;
  } else if (q.type === 'list') {
    b += S.sub === 0 ? '<p class="kaart" style="font-size:22px">Houd je duimen klaar. De klok start zo.</p>'
      : `<div><p class="klok" id="klok" role="timer"></p><div class="balk"><i id="balk"></i></div></div><form id="lijst" class="rij"><input name="k" maxlength="40" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="Typ hier" aria-label="Antwoord" enterkeyhint="send"><button class="knop">Voeg toe</button></form><div class="chips" id="chips"></div>`;
  }
  b += '<p class="status" id="status" role="status"></p>';
  shell(th, b, 5);
  if (v().some(Boolean) && q.type !== 'hint') status(failed[id] ? 'Deze vraag is gesloten' : dirty[id] || sending[id] ? 'Bezig met opslaan' : '✓ Opgeslagen');

  $$('.velden input[data-i]').forEach(e => e.oninput = () => set(+e.dataset.i, e.value, n));
  $$('select[data-i]').forEach(e => e.onchange = () => set(+e.dataset.i, e.value, n));
  $$('.keuze').forEach(e => e.onclick = () => { set(+(e.dataset.i || 0), e.dataset.o, n); $$('.keuze', e.parentNode).forEach(x => x.setAttribute('aria-pressed', x === e)); });
  if (q.type === 'numbers') {
    const show = () => { const a = q.fields.map((_, i) => +(v()[i] || 0)), r = q.total - a.reduce((x, y) => x + y, 0); $$('[data-n]').forEach((e, i) => e.textContent = a[i]); $('#rest').textContent = r === 0 ? 'Alle 33 zetels zijn verdeeld' : `Nog ${r} van de 33 zetels te verdelen`; $$('[data-d="1"]').forEach(e => e.disabled = r <= 0); };
    $$('[data-d]').forEach(e => e.onclick = () => { const i = +e.dataset.i; set(i, String(Math.max(0, +(v()[i] || 0) + +e.dataset.d)), n); draft[id] = draft[id].map(x => x || '0'); show(); });
    show();
  }
  if ($('#raad')) $('#raad').onsubmit = async e => {
    e.preventDefault(); const g = e.target.g.value.trim(); if (!g) return; const bt = $('button', e.target); bt.disabled = true;
    try { const r = await rpc('quiz_answer', { p_token: token, p_qid: id, p_value: [g] }); if (r.error && r.error !== 'al_geraden') throw 0; rev = 0; await poll(); if ($('#raad')) { rev = 0; await poll(); } }
    catch { $('.fout', e.target).textContent = 'Versturen lukt niet. Probeer het opnieuw.'; bt.disabled = false; }
  };
  if ($('#lijst')) {
    const show = () => { $('#chips').innerHTML = v().map((x, i) => `<button data-x="${i}" aria-label="Verwijder ${esc(x)}">${esc(x)} ✕</button>`).join(''); $$('[data-x]').forEach(e => e.onclick = () => { if (end > Date.now()) { change(id, v().filter((_, i) => i !== +e.dataset.x)); show(); } }); };
    const add = () => { const e = $('#lijst').k, t = e.value.trim(); e.value = ''; const w = t.split(/[,;\n]+/).map(x => x.trim()).filter(x => x && !v().some(y => y.toLowerCase() === x.toLowerCase())); if (w.length && v().length + w.length <= 60) { change(id, [...v(), ...w]); show(); } };
    $('#lijst').onsubmit = e => { e.preventDefault(); if (end > Date.now()) add(); $('#lijst').k.focus(); };
    $('#lijst')._add = add; show(); tick();
  }
}
function tick() {
  const k = $('#klok'); if (!k || end == null) return;
  const r = Math.max(0, (end - Date.now()) / 1000), f = $('#lijst');
  k.textContent = r > 0 ? Math.min(60, Math.ceil(r)) : 'Stop!'; $('#balk').style.width = Math.min(100, r / 60 * 100) + '%';
  if (r <= 0 && !f.k.disabled) { f._add(); flush(); f.k.disabled = true; $('button', f).disabled = true; } else if (r > 0 && f.k.disabled) { f.k.disabled = false; $('button', f).disabled = false; }
}
setInterval(tick, 200);
token ? poll().then(haalMensen) : joinScreen();
