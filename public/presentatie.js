import { rpc, esc, $, pijl, logo, confetti, punten, PT } from './common.js';
import qrcode from './qrcode.mjs';
import { dansers, mensen } from './poppetje.js';
const doek = $('#doek');
let S = null, rev = 0, fails = 0, end = null, bezig = false, namen = '', P = [];
const schaal = () => { const k = Math.min(innerWidth / 1920, innerHeight / 1080); doek.style.transform = `scale(${k}) translate(-50%,-50%)`; };
addEventListener('resize', schaal); schaal();

async function poll() {
  if (bezig) return; bezig = true;
  try {
    const r = await rpc('quiz_screen', { p_rev: rev });
    fails = 0; $('#off').hidden = true;
    end = r.left != null ? Date.now() + r.left * 1000 : null;
    if (!r.same) {
      const oud = S && JSON.stringify([S.idx, S.sub, S.step, S.standings, S.winners]);
      S = { ...S, ...r, standings: r.standings, winners: r.winners }; rev = r.rev;
      if (oud !== JSON.stringify([S.idx, S.sub, S.step, S.standings, S.winners])) { namen = ''; teken(); }
    } else Object.assign(S, { teams: r.teams, done: r.done, names: r.names });
    bij();
  } catch { if (++fails > 4) $('#off').hidden = false; }
  bezig = false;
}
setInterval(poll, 1000); poll();
async function haalMensen() {
  const r = await mensen(); if (!r || JSON.stringify(r) === JSON.stringify(P)) return;
  P = r; if (['lobby', 'final'].includes(S?.step.kind)) { namen = ''; teken(); bij(); }
}
setInterval(() => ['lobby', 'final'].includes(S?.step.kind) && haalMensen(), 3000); haalMensen();

const kaart = (h, c = '', d = 0) => `<div class="kaart pop ${c}" style="animation-delay:${d * .12}s">${h}</div>`;
const foto = (img, cap, d) => `<figure class="pop" style="animation-delay:${d * .12}s"><img src="/img/${img}.jpg" alt=""><figcaption>${cap}</figcaption></figure>`;
const tegels = t => `<div class="tegels">${[...t].map((c, i) => kaart(c, '', i)).join('')}</div>`;
const golf = () => `<svg class="pop" viewBox="0 0 1300 380" style="height:380px" aria-hidden="true">${[60, 120, 200, 150, 260, 340, 220, 120, 180, 300, 360, 240, 140, 90, 170, 280, 330, 210, 130, 240, 310, 190, 110, 160, 70].map((h, i) => `<rect x="${i * 52}" y="${190 - h / 2}" width="30" height="${h}" fill="${['#fff', '#0a2cca'][i % 2]}"/>`).join('')}</svg>`;
// Extra beeld voor vragen die op de telefoon alleen een invulveld hebben
const EXTRA = { 1: () => tegels('19??'), 4: golf, 8: () => '<p class="emo pop">🗳️</p>', 12: () => '<p class="reuze pop" style="color:var(--oranje)">#16</p>', 99: () => '<p class="emo pop">🗳️</p>' };

function vraag(s) {
  const q = s.q;
  if (q.type === 'hint') return `<div class="raster" style="grid-template-columns:repeat(3,1fr)">${q.hints.map((h, i) => kaart(`<b>Hint ${i + 1}</b><p>${esc(h)}</p><em>${punten(3 - i)}</em>`, 'hintk')).join('')}</div>`;
  if (q.type === 'list') return S.sub ? '<p class="klok2" id="klok" role="timer"></p><div class="balk2"><i id="balk"></i></div>' : '<p class="antw2 l" style="color:inherit">Telefoons klaar?</p><p class="sub2">De klok start zo. Elke goede kern telt.</p>';
  if (q.type === 'choice') return `<div class="raster">${q.options.map((o, i) => kaart(esc(o), 'optie ' + (o.length > 8 ? 'lang' : ''), i)).join('')}</div>`;
  if (q.type === 'tf') return `<div class="twee">${q.fields.map((f, i) => kaart(`<b>${'ABCD'[i]}</b><span>${esc(f)}</span>`, '', i)).join('')}</div>`;
  if (q.type === 'numbers') return `<div class="twee">${q.fields.map((f, i) => kaart(`<span>${esc(f)}</span><span>?</span>`, 'rij2', i / 2)).join('')}</div>`;
  if (q.type === 'match') return `<div class="fotos">${q.imgs.map((m, i) => foto(m, `${'ABCD'[i]}. ${esc(q.fields[i])}`, i)).join('')}</div><p class="plek">${q.options.slice(0, -1).map(esc).join(', ')} of ${esc(q.options.at(-1))}?</p>`;
  if (q.emojis) return `<div class="raster">${q.emojis.map((e, i) => kaart(`<small>${q.fields[i]}</small><p class="e">${e}</p>`, '', i)).join('')}</div>`;
  if (q.imgs) return `<div class="fotos breed">${q.imgs.map((m, i) => foto(m, q.fields[i], i)).join('')}</div>`;
  if (EXTRA[s.qid]) return EXTRA[s.qid]() + (q.note ? `<p class="sub2" style="text-align:center">${esc(q.note)}</p>` : '');
  if (q.img) return `<div class="solo" style="justify-content:center"><img class="pop" src="/img/${q.img}.jpg" alt="Uitsnede van een overhemd"></div>`;
  if (q.big) return `<p class="reuze pop">${esc(q.big)}</p>`;
  return `<p class="emo pop ${[...q.emoji || ''].length > 2 ? 'drie' : ''}">${q.emoji || ''}</p>`;
}
const rij = l => l.length > 3 ? `${l.length} teams` : l.length > 1 ? `${l.slice(0, -1).join(', ')} en ${l.at(-1)}` : l[0];
const kaal = t => t.replace(/[“”]/g, '');
function antwoord(s) {
  const q = s.q, a = s.ans, x = a[0];
  const w = S.winners && (S.winners.length ? kaart(q.type === 'list' ? `3 punten voor ${rij(S.winners.map(t => esc(t.name)))} met ${S.winners[0].cnt} ${S.winners[0].cnt === 1 ? 'kern' : 'kernen'}` : `1 punt voor ${rij(S.winners.map(t => `${esc(t.name)} (${esc(t.value)})`))}`, 'winst goed2', 4) : '');
  if (q.type === 'list') return `<div class="kern2">${a.map(k => `<span>${esc(k.t)}</span>`).join('')}</div>${w || ''}`;
  if (q.type === 'choice') return `<div class="raster">${q.options.map(o => kaart(esc(o), `optie ${o.length > 8 ? 'lang' : ''} ${o === kaal(x.t) ? 'goed2' : 'dof'}`)).join('')}</div>${x.n ? `<p class="sub2">${esc(x.n)}</p>` : ''}`;
  if (q.type === 'tf') return `<div class="twee">${a.map((k, i) => kaart(`<b>${k.l}</b><span class="uit"><strong>${esc(k.t)}</strong><em>${esc(k.n)}</em></span>`, k.t === 'Waar' ? 'goed2' : '', i)).join('')}</div>`;
  if (q.type === 'numbers') return `<div class="zetels">${[...a].sort((m, n) => m.t - n.t).map((k, i) => `<div class="pop ${k.l === 'VVD' ? 'vvd' : ''}" style="animation-delay:${i * .15}s"><span>${esc(k.l)}</span><b>${k.t}</b><span>${'<i></i>'.repeat(+k.t)}</span></div>`).join('')}</div>`;
  if (a.length > 1 && x.img) return `<div class="fotos ${q.imgs && a.length === 3 ? 'breed' : ''}">${a.map((k, i) => foto(k.img, q.type === 'match' ? `<small>${esc(k.l)}</small>${esc(k.t)}` : `${esc(k.l)}. ${esc(k.t)}`, i)).join('')}</div>`;
  if (a.length > 1) return `<div class="lijst2">${a.map((k, i) => kaart(`${q.emojis ? `<span class="e">${q.emojis[i]}</span>` : ''}<span>${esc(k.t)}${k.n ? `<em>${esc(k.n)}</em>` : ''}</span>`, '', i)).join('')}</div>`;
  if (x.img) return `<div class="solo"><img class="pop" src="/img/${x.img}.jpg" alt=""><strong>${esc(x.t).replace(' ', '<br>')}</strong></div>`;
  const n = x.t.length;
  return `<div><strong class="antw2 pop ${n > 16 ? 'l' : n > 10 ? 'm' : ''}">${esc(x.t)}</strong>${x.n ? `<p class="sub2" style="margin-top:30px">${esc(x.n)}</p>` : ''}</div>${w || ''}`;
}
function stand(l, final) {
  if (!l.length) return '<p>Er zijn nog geen teams.</p>';
  const max = final ? 7 : 8, k = Math.ceil(l.length / max), rijen = Math.ceil(l.length / Math.min(k, 3));
  return `<ol class="stand ${k > 1 ? 'dicht' : ''}" style="grid-template-rows:repeat(${rijen},auto);grid-template-columns:repeat(${Math.ceil(l.length / rijen)},minmax(0,1fr))">${l.map((t, i) => `<li class="pop ${final && t.rank === 1 ? 'top' : ''}" style="animation-delay:${i * .08}s"><b>${t.rank}</b><span>${esc(t.name)}${final && t.dist != null ? `<small>${t.dist} ernaast bij gelijkspel</small>` : ''}</span><strong>${t.points}</strong></li>`).join('')}</ol>`;
}
function finale() {
  const w = S.standings.filter(t => t.rank === 1).map(t => t.id), d = P.filter(p => w.includes(p.team));
  if (!d.length) return `<div class="mid">${stand(S.standings, true)}</div>`;
  return `<div class="mid"><div class="finale" style="--w:${d.length < 4 ? 230 : d.length < 9 ? 150 : 100}px">${stand(S.standings, true)}${dansers(d)}</div></div>`;
}
function teken() {
  const s = S.step, th = s.theme, zaad = S.idx + 3;
  document.body.classList.remove('o', 'b', 'w'); document.body.classList.add(th);
  const onder = (l = '', n = 9) => `<div class="onder">${l}${confetti(th, n, zaad)}${logo(th)}</div>`;
  let h;
  if (s.kind === 'lobby') {
    const q = qrcode(0, 'M'); q.addData(location.origin); q.make();
    const dans = P.some(p => p.team);
    h = `<div class="lob ${dans ? 'klein2' : ''}"><div><h1>De grote<br>VVD-quiz<br>van 2026.</h1><p>Scan de code of ga naar<strong>${esc(location.host)}</strong></p></div><div class="qr">${q.createSvgTag({ cellSize: 4, margin: 0, scalable: true })}</div></div><div class="onder ${dans ? 'dans' : ''}"><div class="${dans ? 'vloer' : 'namen'}" id="namen"></div>${logo(th)}</div>`;
  } else if (s.kind === 'round') h = `<div class="ronde"><div><h1>${esc(s.title).replace(': ', ':<br>')}</h1><p class="pt">${esc(s.info)}</p></div>${pijl(th, s.n, 'groot')}</div>${onder('', 12)}`;
  else if (s.kind === 'wait') h = `<div class="mid"><h1>Tijd is om.</h1><p class="sub2">We bekijken de antwoorden van ronde ${s.n}.</p></div>${onder('', 14)}`;
  else if (s.kind === 'stand') h = `<h2 class="kort">${esc(s.title)}</h2><div class="mid">${stand(S.standings)}</div>${onder()}`;
  else if (s.kind === 'final') h = `<h2 class="kort">${esc(s.title)}</h2>${finale()}${onder('<p class="teller">Bedankt voor een mooi jaar. Proost!</p>', 12)}`;
  else {
    const kop = `<div class="kop2">${pijl(th, s.qid === 99 ? '=' : s.qid)}<h2>${esc(s.q.title)}</h2></div>`;
    h = s.kind === 'q' ? `${kop}<div class="mid">${vraag(s)}</div>${onder(`<p class="pt">${PT(s.q)}</p><p class="teller" id="teller"></p>`, 7)}` : `${kop}<div class="mid">${antwoord(s)}</div>${onder()}`;
  }
  doek.innerHTML = h; tik();
}
function bij() {
  const t = $('#teller'); if (t) t.textContent = S.teams && !(S.step.q.type === 'list' && !S.sub) ? `${S.done} van ${S.teams} teams` : '';
  const n = $('#namen'), k = JSON.stringify(S.names);
  if (n && k !== namen && n.className === 'vloer') {
    namen = k;
    // Breedte per poppetje: alles moet links van het logo passen
    const vakken = S.names.map(x => Math.max(1, P.filter(p => p.tname === x).length)), tot = vakken.reduce((a, b) => a + b, 0);
    n.style.setProperty('--w', Math.min(150, (1450 - 36 * (vakken.length - 1) - 14 * (tot - vakken.length)) / tot) + 'px');
    n.innerHTML = S.names.map(x => { const d = P.filter(p => p.tname === x); return `<section style="width:${d.length ? 'auto' : 'var(--w)'}">${d.length ? dansers(d) : ''}<b>${esc(x)}</b></section>`; }).join('');
  } else if (n && k !== namen) { namen = k; n.classList.toggle('veel', S.names.length > 7); n.innerHTML = S.names.length ? S.names.map(x => `<span class="pop">${esc(x)}</span>`).join('') : '<p>Eén telefoon per team. Wie is er als eerste?</p>'; }
}
function tik() {
  const k = $('#klok'); if (!k || end == null) return;
  const r = Math.max(0, (end - Date.now()) / 1000);
  k.textContent = r > 0 ? Math.min(60, Math.ceil(r)) : 'Stop!'; k.classList.toggle('laatste', r <= 10 && r > 0); $('#balk').style.width = Math.min(100, r / 60 * 100) + '%';
}
setInterval(tik, 100);

/* ---------- volledig scherm en scherm aan houden ---------- */
const vol = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {});
$('#vol').onclick = vol; doek.ondblclick = vol;
addEventListener('keydown', e => { if (e.key.toLowerCase() === 'f' && !e.ctrlKey && !e.metaKey) vol(); });
document.addEventListener('fullscreenchange', () => document.body.classList.toggle('vol', !!document.fullscreenElement));
let rust; const wakker = () => { document.body.classList.remove('stil'); clearTimeout(rust); rust = setTimeout(() => document.body.classList.add('stil'), 3000); };
addEventListener('mousemove', wakker); wakker();
const aan = () => { if (!document.hidden) { navigator.wakeLock?.request('screen').catch(() => {}); poll(); } };
document.addEventListener('visibilitychange', aan); aan();
