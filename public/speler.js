import { rpc, esc, $, $$, store, pijl, logo, confetti, punten, PT, answerHtml, standHtml, beeld } from './common.js';
import { poppetje, dansers, voornaam, mensen } from './poppetje.js';
const app = $('#app');
const m = location.hash.match(/^#t=([0-9a-f-]{36})$/);
if (m) { store.set('quiz-token', m[1]); history.replaceState(null, '', '/'); }
let token = store.get('quiz-token'), S = null, rev = 0, fails = 0, end = null, timer, polling = false;
let P = [], gekozen = new Set(), leden = null;
const draft = {}, dirty = {}, sending = {}, failed = {};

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
    if (r.error === 'no_team') { token = null; store.set('quiz-token', null); S = null; leden = null; rev = 0; [draft, dirty, failed].forEach(o => Object.keys(o).forEach(k => delete o[k])); return joinScreen('Je team staat niet meer in de quiz. Meld je opnieuw aan.'); }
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
      if (q && r.mine && !dirty[q] && !draft[q]) draft[q] = r.mine;
      if (r.step.kind === 'q' && q && !r.mine && ander && !dirty[q] && !sending[q]) delete draft[q];
      if (!zelfde) { render(nieuw); if (ander) scrollTo(0, 0); }
    }
    if (Object.values(dirty).some(Boolean)) flush();
  } catch { if (++fails > 2) $('#off').hidden = false; }
  finally { polling = false; }
}
setInterval(poll, 1000);
document.addEventListener('visibilitychange', () => document.hidden ? flush() : poll());

/* ---------- wie zit er in het team ---------- */
async function haalMensen() {
  const kiezer = $('#leden'), kind = S?.step.kind;
  if (document.hidden || !(kiezer || kind === 'lobby' || kind === 'final')) return;
  const r = await mensen(); if (!r) return;
  const anders = JSON.stringify(r) !== JSON.stringify(P); P = r;
  if (!anders) return;
  if ($('#leden')) kies(); else if (S && ['lobby', 'final'].includes(S.step.kind)) render();
}
setInterval(haalMensen, 3000);
const eigen = () => P.filter(p => p.tname && p.tname === S?.team);
function kies() {
  const f = $('#leden'); if (!f) return;
  const bezet = p => p.team && p.tname !== S?.team;
  P.filter(bezet).forEach(p => gekozen.delete(p.id));
  f.hidden = !P.length;
  f.innerHTML = '<legend>Wie zitten er in jullie team?</legend>' + P.map((p, i) => `<button type="button" class="lid" data-lid="${esc(p.id)}" aria-pressed="${gekozen.has(p.id)}" ${bezet(p) ? 'disabled' : ''}>${poppetje(p, i, gekozen.has(p.id))}<span>${esc(voornaam(p))}</span>${bezet(p) ? `<small>Zit bij ${esc(p.tname)}</small>` : ''}</button>`).join('');
  $$('[data-lid]', f).forEach(b => b.onclick = () => { const id = b.dataset.lid; gekozen.has(id) ? gekozen.delete(id) : gekozen.add(id); kies(); $(`[data-lid="${CSS.escape(id)}"]`)?.focus({ preventScroll: true }); });
}
function ledenScherm() {
  leden = true; gekozen = new Set(eigen().map(p => p.id));
  shell(S.step.theme, `<h2>${esc(S.team)}</h2><form id="wijzig" class="velden"><fieldset id="leden" class="leden"></fieldset><p class="fout" role="alert"></p><button class="knop">Bewaar team</button></form>`, 5);
  kies(); scrollTo(0, 0);
  $('#wijzig').onsubmit = async e => {
    e.preventDefault(); const b = $('.knop', e.target); b.disabled = true;
    try {
      const r = await rpc('quiz_members', { p_token: token, p_people: [...gekozen] });
      if (r.error) $('.fout').textContent = r.error;
      else { P = await mensen() || P; leden = null; return render(); }
    } catch { $('.fout').textContent = 'Opslaan lukt niet. Probeer het opnieuw.'; }
    b.disabled = false;
  };
}

/* ---------- schermen ---------- */
function shell(th, body, conf = 6, kop = true) {
  document.body.className = th;
  $('meta[name=theme-color]').content = { o: '#ff6400', b: '#0a2cca', w: '#ffffff' }[th];
  app.innerHTML = `${kop && S ? `<div class="kop"><span>${esc(S.team)}</span><span>${S.step.qid && S.step.qid < 99 ? `Vraag ${S.step.qid} van 23` : ''}</span></div>` : ''}<main>${body}</main><div class="voet">${confetti(th, conf, (S?.idx || 0) + 3)}${logo(th)}</div>`;
}
function joinScreen(msg = '') {
  shell('b', `<h1>De grote <span style="white-space:nowrap">VVD-quiz</span> van 2026.</h1><form id="join" class="velden"><label><span>Hoe heet jullie team?</span><input name="n" maxlength="24" autocomplete="off" required placeholder="Teamnaam" enterkeyhint="go"></label><fieldset id="leden" class="leden" hidden></fieldset><p class="fout" role="alert">${esc(msg)}</p><button class="knop">Doe mee</button></form><p>Eén telefoon per team is genoeg.</p>`, 8, false);
  gekozen = new Set(); kies(); haalMensen();
  $('#join').onsubmit = async e => {
    e.preventDefault(); const b = $('.knop', e.target), f = $('.fout'); b.disabled = true; f.textContent = '';
    try { const r = await rpc('quiz_join', { p_name: e.target.n.value, ...(gekozen.size && { p_people: [...gekozen] }) }); if (r.error) { f.textContent = r.error; haalMensen(); } else { P = await mensen() || P; token = r.token; store.set('quiz-token', token); rev = 0; await poll(); } }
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
  const uit = q => q.leeg && !q.points ? ['nee', 'Niet ingevuld'] : q.type === 'list' ? [q.points ? 'ok' : 'deels', `${q.cnt} ${q.cnt === 1 ? 'kern' : 'kernen'} goed`]
    : q.type === 'closest' ? [q.points ? 'ok' : 'nee', q.points ? 'Het dichtstbij' : 'Niet het dichtstbij'] : !q.points ? ['nee', 'Fout'] : q.points < q.max && q.type !== 'hint' ? ['deels', `${q.points} van ${q.max} goed`] : ['ok', 'Goed'];
  const p = l.reduce((a, q) => a + q.points, 0), m = l.reduce((a, q) => a + q.max, 0);
  return `<h3 class="rondekop">Jullie ronde: ${p} van ${m} punten</h3><ol class="ronde1">${l.map(q => { const [c, t] = uit(q); return `<li class="${c}"><i aria-hidden="true">${{ ok: '✓', nee: '✗', deels: '~' }[c]}</i><span>Vraag ${q.qid}<small>${t}</small></span><b>${q.points ? '+' + q.points : '0'}</b></li>`; }).join('')}</ol>`;
}
function render() {
  const s = S.step, th = s.theme;
  if (s.kind !== 'lobby') leden = null;
  if (leden) return;
  if (s.kind === 'lobby') { const e = eigen(); shell(th, `<h1>Jullie doen mee!</h1>${e.length ? dansers(e) : ''}${P.length ? `<button class="tekstknop" id="wie">${e.length ? 'Teamleden wijzigen' : 'Kies jullie teamleden'}</button>` : ''}<p style="font-size:22px">${esc(S.team)} staat klaar. De quiz start zodra de quizmaster doorklikt.</p><ul class="regels">${['Speel samen op deze telefoon', 'Je antwoord wordt vanzelf opgeslagen', 'Na elke ronde zie je de antwoorden', 'Opzoeken is vals spelen'].map(t => `<li><img src="/img/pijl-witoranje.png" alt="">${t}</li>`).join('')}</ul>`, 9); if ($('#wie')) $('#wie').onclick = ledenScherm; if (!P.length) haalMensen(); return; }
  if (s.kind === 'round') return shell(th, `${pijl(th, s.n, 'groot')}<h1>${esc(s.title).replace(': ', ':<br>')}</h1><p class="pt" style="font-size:20px">${esc(s.info)}</p>`, 9);
  if (s.kind === 'wait') return shell(th, `<h1>Tijd is om.</h1><p style="font-size:22px">Ronde ${s.n} zit erop. We gaan de antwoorden bekijken.</p>`, 9);
  if (s.kind === 'stand' || (s.kind === 'final' && S.geheim)) return shell(th, `<h2>${s.kind === 'final' ? 'De einduitslag.' : esc(s.title)}</h2>${geheim()}${S.standings.length ? standHtml(S.standings, S.me) : ''}${ronde()}`, 7);
  if (s.kind === 'final') { const w = S.standings.filter(t => t.rank === 1), ik = w.some(t => t.id === S.me), d = P.filter(p => w.some(t => t.id === p.team)); if (!P.length) haalMensen(); return shell(th, `<h1>${ik ? 'Hoera, jullie winnen!' : 'Hoera, we hebben winnaars!'}</h1>${d.length ? dansers(d) : ''}${standHtml(S.standings, S.me, true)}${ronde()}<p style="font-size:21px">Bedankt voor een mooi jaar. Proost!</p>`, 14); }
  const head = `<div class="vraag">${pijl(th, s.qid === 99 ? '=' : s.qid)}<h2>${esc(s.q.title)}</h2></div>`;
  if (s.kind === 'a') {
    const n = S.points, mine = (S.mine || []).filter(Boolean), list = s.q.type === 'list';
    const own = list ? `Jullie hadden ${S.cnt} ${S.cnt === 1 ? 'kern' : 'kernen'} goed` : !mine.length ? 'Jullie hebben niets ingevuld' : s.q.type === 'hint' ? S.mine.map((x, i) => x && `Hint ${i + 1}: ${esc(x)}`).filter(Boolean).join('<br>') : (s.ans.length === 1 || s.qid === 4) ? 'Jullie antwoord: ' + mine.map(esc).join(' en ') : '';
    const res = s.qid === 99 ? `<div class="kaart uitslag">${own}</div>` : `<div class="kaart uitslag ${n ? 'goed' : ''}"><b>${n ? '+' + punten(n) : 'Geen punten'}</b>${own}</div>`;
    return shell(th, head + res + answerHtml(s, S.hits, S.mine), 5);
  }
  question(s, th, head);
}
function question(s, th, head) {
  const q = s.q, id = s.qid, v = () => draft[id] || [], open = !S.locked;
  let b = head + `<p class="pt">${PT(q)}</p>` + beeld(q);
  const set = (i, x, n) => { const a = Array.from({ length: n }, (_, k) => v()[k] ?? ''); a[i] = x; change(id, a); };
  const n = q.fields?.length || 1;
  if (!open) return shell(th, b + '<p class="kaart">Deze vraag is al besproken.</p>', 5);
  if (q.type === 'text' || q.type === 'closest') {
    b += `<div class="velden">${q.fields.map((f, i) => {
      const inp = `<input data-i="${i}" ${q.numeric ? 'inputmode="numeric"' : ''} maxlength="80" autocomplete="off" autocorrect="off" spellcheck="false" value="${esc(v()[i])}" placeholder="Jullie antwoord" aria-label="${esc(n > 1 ? 'Antwoord ' + f : f)}">`;
      if (q.imgs) return `<div class="veld metbeeld breed"><img src="/img/${q.imgs[i]}.jpg" alt="Poster ${f} met afgeplakte foto’s"><div class="veld"><span>${f}</span>${inp}</div></div>`;
      if (q.emojis) return `<div class="veld metemoji"><span class="e">${f}. ${q.emojis[i]}</span>${inp}</div>`;
      return `<label><span>${esc(f)}</span>${inp}</label>`; }).join('')}</div>`;
  } else if (q.type === 'choice') {
    b += `<div class="keuzes">${q.options.map(o => `<button class="keuze" data-o="${esc(o)}" aria-pressed="${v()[0] === o}">${esc(o)}</button>`).join('')}</div>`;
  } else if (q.type === 'tf') {
    b += `<div class="keuzes">${q.fields.map((f, i) => `<div class="kaart"><p>${'ABCD'[i]}. ${esc(f)}</p><div class="duo">${q.options.map(o => `<button class="keuze" data-i="${i}" data-o="${o}" aria-pressed="${v()[i] === o}">${o}</button>`).join('')}</div></div>`).join('')}</div>`;
  } else if (q.type === 'match') {
    b += `<div class="velden">${q.fields.map((f, i) => `<div class="veld metbeeld"><img src="/img/${q.imgs[i]}.jpg" alt="Foto van ${f}"><label><span>${f} woont in</span><select data-i="${i}"><option value="">Kies een plaats</option>${q.options.map(o => `<option ${v()[i] === o ? 'selected' : ''}>${o}</option>`).join('')}</select></label></div>`).join('')}</div>`;
  } else if (q.type === 'numbers') {
    b += `<p class="kaart" id="rest"></p><div class="velden" style="gap:11px">${q.fields.map((f, i) => `<div class="getal"><span>${esc(f)}</span><div class="stap"><button data-i="${i}" data-d="-1" aria-label="${esc(f)} één minder">−</button><b data-n="${i}"></b><button data-i="${i}" data-d="1" aria-label="${esc(f)} één meer">+</button></div></div>`).join('')}</div>`;
  } else if (q.type === 'hint') {
    b += q.hints.map((h, i) => `<div class="kaart hint"><small>Hint ${i + 1}<em>${punten(3 - i)}</em></small><p>${esc(h)}</p></div>`).join('');
    const m = S.mine || [], vast = m[S.sub];
    b += m.map((x, i) => x && i < S.sub ? `<p class="note">Bij hint ${i + 1} dachten jullie: ${esc(x)}</p>` : '').join('');
    b += vast ? `<div class="kaart">Jullie gok bij hint ${S.sub + 1}: ${esc(vast)}</div>${S.sub < 2 ? '<p class="note">Twijfel je? Bij de volgende hint mag je nog een keer.</p>' : ''}` : `<form id="raad" class="velden"><label><span>Wie is het?</span><input name="g" maxlength="80" autocomplete="off" placeholder="Jullie antwoord" value="${esc($('#raad input')?.value || '')}"></label><button class="knop">Raad nu voor ${punten(3 - S.sub)}</button><p class="fout" role="alert"></p></form>`;
  } else if (q.type === 'list') {
    b += S.sub === 0 ? '<p class="kaart" style="font-size:22px">Houd je duimen klaar. De klok start zo.</p>'
      : `<div><p class="klok" id="klok" role="timer"></p><div class="balk"><i id="balk"></i></div></div><form id="lijst" class="rij"><input name="k" maxlength="40" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="Typ een kern" aria-label="Kern" enterkeyhint="send"><button class="knop">Voeg toe</button></form><div class="chips" id="chips"></div>`;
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
token ? poll() : joinScreen();
