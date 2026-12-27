import { rpc, esc, $, store, pijl, logo, confetti, punten, PT, isOpdracht, nummer, klokStand, klokData, citaat } from './common.js';
import qrcode from './qrcode.mjs';
import { dansers, mensen, poppetje, afzender, groetTekst } from './poppetje.js';
import * as geluid from './geluid.js';
const doek = $('#doek');
let S = null, rev = 0, fails = 0, end = null, bezig = false, namen = '', P = [];
const schaal = () => { const k = Math.min(innerWidth / 1920, innerHeight / 1080); for (const e of [doek, $('#groeten')]) e.style.transform = `scale(${k}) translate(-50%,-50%)`; };
addEventListener('resize', schaal); schaal();

async function poll() {
  if (bezig) return; bezig = true;
  try {
    const r = await rpc('quiz_screen', { p_rev: rev });
    fails = 0; $('#off').hidden = true;
    end = r.left != null ? Date.now() + r.left * 1000 : null;
    const groeten = r.groeten || []; delete r.groeten;
    if (!r.same) {
      const was = S;
      const oud = S && JSON.stringify([S.idx, S.sub, S.step, S.standings, S.winners, S.gokken, S.rondewinst]);
      const net = !!was && was.idx === r.idx && r.geheim < was.geheim;
      S = { ...S, ...r, standings: r.standings, winners: r.winners, beurt: r.beurt, gokken: r.gokken, geheim: r.geheim, aantal: r.aantal, rondewinst: r.rondewinst, net }; rev = r.rev;
      if (oud !== JSON.stringify([S.idx, S.sub, S.step, S.standings, S.winners, S.gokken, S.rondewinst])) { namen = ''; teken(); klink(was); }
    } else Object.assign(S, { teams: r.teams, done: r.done, names: r.names });
    bij(); ontvang(groeten);
  } catch { if (++fails > 4) $('#off').hidden = false; }
  bezig = false;
}
setInterval(poll, 1000); poll();
// Emoji's van de teams krijgen een eigen plek en komen nooit over de inhoud heen.
// In de lobby is dat de ruimte naast de QR-code, verder de strook onderin tussen de tekst en het logo.
const gehad = new Set(), rijtje = [];
function ontvang(l) { for (const g of l) if (!gehad.has(g.id)) { gehad.add(g.id); if (rijtje.length < 12) rijtje.push(g); } if (S) toon(); }
function plekken() {
  const d = doek.getBoundingClientRect(), k = d.width / 1920, vak = e => { const r = e.getBoundingClientRect(); return { l: (r.left - d.left) / k, r: (r.right - d.left) / k }; };
  if (S.step.kind === 'lobby') { const l = Math.max(...[...doek.querySelectorAll('.lob h1 span,.lob p span')].map(e => vak(e).r)) + 20, r = vak($('.lob .qr')).l - 20; return [{ x: l, w: r - l }]; }
  const l = Math.max(108, ...[...doek.querySelectorAll('.onder .pt,.onder .teller')].map(e => vak(e).r + 30)), r = vak($('.onder .logo')).l - 20, n = Math.max(1, Math.min(4, Math.floor((r - l) / 340)));
  return Array.from({ length: n }, (_, i) => ({ x: l + i * (r - l) / n, w: (r - l) / n }));
}
function toon() {
  const laag = $('#groeten'), p = rijtje.length ? plekken() : [];
  while (rijtje.length) {
    const i = p.findIndex((_, i) => !laag.querySelector(`[data-plek="${i}"]`)); if (i < 0) break;
    const g = rijtje.shift(), e = document.createElement('div');
    e.className = S.step.kind === 'lobby' ? 'groet groot' : 'groet'; e.dataset.plek = i; e.style.left = p[i].x + 'px'; e.style.width = p[i].w + 'px';
    e.innerHTML = groetTekst(g) + poppetje(afzender(g), g.id % 2, true, g.soort);
    laag.append(e); setTimeout(() => e.classList.add('weg'), 4200); setTimeout(() => { e.remove(); toon(); }, 4600);
  }
  document.body.classList.toggle('groeten', !!laag.firstChild);
}
const DANS = ['lobby', 'stand', 'final'];
async function haalMensen() {
  const r = await mensen(); if (!r || JSON.stringify(r) === JSON.stringify(P)) return;
  P = r; if (S) S.net = false; if (DANS.includes(S?.step.kind)) { namen = ''; teken(); bij(); }
}
setInterval(() => DANS.includes(S?.step.kind) && haalMensen(), 3000); haalMensen();

const kaart = (h, c = '', d = 0) => `<div class="kaart pop ${c}" style="animation-delay:${d * .12}s">${h}</div>`;
const foto = (img, cap, d) => `<figure class="pop" style="animation-delay:${d * .12}s"><img src="/img/${img}.jpg" alt=""><figcaption>${cap}</figcaption></figure>`;
const tegels = t => `<div class="tegels">${[...t].map((c, i) => kaart(c, '', i)).join('')}</div>`;
const golf = () => `<svg class="pop" viewBox="0 0 1300 380" style="height:380px" aria-hidden="true">${[60, 120, 200, 150, 260, 340, 220, 120, 180, 300, 360, 240, 140, 90, 170, 280, 330, 210, 130, 240, 310, 190, 110, 160, 70].map((h, i) => `<rect x="${i * 52}" y="${190 - h / 2}" width="30" height="${h}" fill="${['#fff', '#0a2cca'][i % 2]}"/>`).join('')}</svg>`;
// Extra beeld voor vragen die op de telefoon alleen een invulveld hebben
const EXTRA = { 1: () => tegels('19??'), 4: golf, 8: () => '<p class="emo pop">🗳️</p>', 12: () => '<p class="reuze pop" style="color:var(--oranje)">#16</p>', 99: () => '<p class="emo pop">🗳️</p>' };

const regels = l => `<ol class="spel">${l.map((r, i) => kaart(`<b>${i + 1}</b><span>${esc(r)}</span>`, '', i)).join('')}</ol>`;
const klokrij = b => `<div class="klokrij"><p class="klok3" id="klok" role="timer" ${klokData(b)}></p><div class="balk2"><i id="balk"></i></div></div>`;
const STAAN = { schandaal: 'Wie is jullie wethouder? Ga met je rug naar het scherm staan.', horen: 'Koptelefoon op en met je rug naar het scherm. De rest gaat ervoor staan.' };
function opdracht(q, b) {
  if (!b || b.fase === 'uitleg') return regels(q.regels);
  if (b.fase === 'klaar') return `<div><strong class="antw2 pop ${b.team?.length > 14 ? 'l' : 'm'}">${esc(b.team)}</strong><p class="sub2" style="margin-top:34px">${STAAN[q.soort]}</p></div>`;
  if (b.fase === 'bezig') return `<div class="raster schand">${[['Wat?', b.tekst.wat], ['Waar?', b.tekst.waar], ['Pikant detail?', b.tekst.detail]].map(([k, t], i) => kaart(`<b>${k}</b><p>${esc(t)}</p>`, '', i)).join('')}</div>${klokrij(b)}`;
  if (b.fase === 'zin') return `<strong class="antw2 l pop">${esc(b.tekst)}</strong>${klokrij(b)}`;
  if (b.fase === 'wijs') return `<p class="klok2 wijs" id="klok" role="timer" ${klokData(b)}></p>`;
  return `<div><p class="sub2">Wie van ons</p><strong class="antw2 l pop">${esc(b.tekst)}</strong></div>`;
}
const radenVraag = q => S.sub ? `<div class="twee vier">${q.vragen.map((v, i) => kaart(`<b>${'ABCD'[i]}</b><span>${esc(v.t)}<em>${v.o.map(esc).join('<br>')}</em></span>`, '', i)).join('')}</div>` : regels(q.regels);
// Per team wat de teamgenoot invulde en wat het team gokte
function gokken(q) {
  const g = S.gokken || [], n = g.length;
  return `<p class="sub2">${'ABCD'[S.sub]}. ${esc(q.vragen[S.sub].t)}</p><div class="gokken ${n > 6 ? 'veel' : ''}" style="grid-template-columns:repeat(${n > 6 ? 4 : n > 4 || n === 3 ? 3 : 2},minmax(0,1fr))">${g.map((t, i) => kaart(`<b>${esc(t.name)}</b><strong>${t.zelf ? esc(t.zelf) : 'Niets ingevuld'}</strong><em>${t.gok ? (t.gok === t.zelf ? '✓ Goed gegokt' : `✗ Het team dacht: ${esc(t.gok)}`) : '✗ Het team gokte niets'}</em>`, t.zelf && t.zelf === t.gok ? 'goed2' : '', i)).join('')}</div>`;
}
// YouTube wil weten op welke site het fragment staat, en de site zelf stuurt dat niet mee
const filmUrl = v => `https://www.youtube-nocookie.com/embed/${encodeURIComponent(v)}?rel=0${S.sub ? '&autoplay=1' : ''}`;
const film = x => `<div class="metfilm"><div><strong class="antw2 pop ${x.t.length > 10 ? 's' : 'l'}">${esc(x.t)}</strong>${x.n ? `<p class="sub2">${esc(x.n)}</p>` : ''}</div><iframe src="${esc(filmUrl(x.v))}" title="Fragment" allow="autoplay; encrypted-media; fullscreen" referrerpolicy="strict-origin-when-cross-origin"></iframe></div>`;
function voet(s) {
  const b = S.beurt, q = s.q;
  if (q.type === 'raden') return s.kind === 'a' || !S.sub ? '' : S.sub === 1 ? 'Eén teamgenoot vult in.' : 'Nu gokt de rest van het team.';
  return { bezig: 'Opstaan is ja. Blijven zitten is nee.', zin: `${b?.team}: ${b?.goed} goed`, vraag: `Ogen dicht. Vraag ${b?.nr}`, wijs: 'En ogen open!' }[b?.fase] || '';
}

function vraag(s) {
  const q = s.q;
  if (q.type === 'opdracht') return opdracht(q, S.beurt);
  if (q.type === 'raden') return radenVraag(q);
  if (q.citaat) return citaat(q) + (q.type === 'choice' ? `<div class="raster">${q.options.map((o, i) => kaart(esc(o), 'optie', i)).join('')}</div>` : '');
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
// Grote foto rechts, met links de vraag of het antwoord
function metfoto(s) {
  const x = s.kind === 'a' ? s.ans[0] : null;
  return `<div class="metfoto"><div class="kop2">${pijl(s.theme, nummer(s))}<h2>${esc(s.q.title)}</h2></div><div class="tekst">${x ? `<strong class="antw2 pop s">${esc(x.t)}</strong>${x.n ? `<p class="sub2">${esc(x.n)}</p>` : ''}` : (s.q.options || []).map((o, i) => kaart(esc(o), '', i)).join('')}</div><div class="plaat"><img class="pop" src="/img/${x?.foto || s.q.foto}.jpg" alt=""></div></div>`;
}
const rij = l => l.length > 3 ? `${l.length} teams` : l.length > 1 ? `${l.slice(0, -1).join(', ')} en ${l.at(-1)}` : l[0];
const kaal = t => t.replace(/[“”]/g, '');
function antwoord(s) {
  if (s.q.type === 'raden') return gokken(s.q);
  if (s.q.type === 'opdracht') return S.winners?.length ? `<div class="gokken score" style="grid-template-columns:repeat(${Math.min(S.winners.length, S.winners.length > 6 ? 4 : 3)},minmax(0,1fr))">${S.winners.map((t, i) => kaart(`<b>${esc(t.name)}</b><strong>${punten(t.points)}</strong>`, i ? '' : 'goed2', i)).join('')}</div>` : '<p class="antw2 l">Wie krijgt de punten?</p><p class="sub2">De quizmasters zijn eruit zodra ze het eens zijn.</p>';
  const q = s.q, a = s.ans, x = a[0];
  if (x.v) return film(x);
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
// Podium met de top 3. Plekken die nog geheim zijn, hebben een vraagteken.
function podium() {
  const final = S.step.kind === 'final', g = S.geheim || 0, l = S.standings, n = S.aantal ?? l.length;
  if (!n) return '<div class="mid"><p>Er zijn nog geen teams.</p></div>';
  const open = [1, 2, 3].filter(r => l.some(t => t.rank === r)), plekken = [2, 1, 3].filter(r => open.includes(r) || (g && r <= n && r < Math.min(4, ...open)));
  const rest = l.filter(t => t.rank > 3), breed = rest.length ? 370 : 520, nieuw = S.net ? Math.min(...open) : 0;
  const vak = r => {
    const T = l.filter(t => t.rank === r), d = P.filter(p => T.some(t => t.id === p.team)), w = Math.min(final && r === 1 && !g ? 170 : 130, (breed - 10 * (d.length - 1)) / Math.max(1, d.length));
    const naam = Math.max(0, ...T.map(t => t.name.length)), veel = T.length > 2 || naam > 15;
    return `<section class="plek3 p${r} ${T.length ? '' : 'dicht'} ${r === nieuw ? 'nieuw' : ''}">${d.length ? `<div style="--w:${Math.max(56, w)}px">${dansers(d)}</div>` : ''}<div class="blok"><b>${r}</b>${T.length ? `<div class="namen3 ${T.length > 4 ? 'propvol' : veel ? 'veel' : ''}">${T.map(t => `<strong>${esc(t.name)}${final && !g && t.dist != null ? `<small>${t.dist} ernaast bij gelijkspel</small>` : ''}</strong>`).join('')}</div><em>${punten(T[0].points)}</em>` : '<strong class="vraagteken">?</strong>'}</div></section>`;
  };
  const kol = Math.ceil(rest.length / 9);
  return `<div class="mid laag"><div class="erepodium ${rest.length ? 'metrest' : ''}" style="--breed:${breed}px"><div class="treden">${plekken.map(vak).join('')}</div>${rest.length ? `<ol class="stand rest ${kol > 1 ? 'smal' : ''}" style="grid-template-columns:repeat(${kol},minmax(0,1fr));grid-template-rows:repeat(${Math.ceil(rest.length / kol)},auto)">${rest.map(t => `<li><b>${t.rank}</b><span>${esc(t.name)}</span><strong>${t.points}</strong></li>`).join('')}</ol>` : ''}</div></div>`;
}
function gewonnen() {
  const w = S.rondewinst; if (!w) return '';
  const n = w.teams.map(t => esc(t.name));
  return `<p class="teller pop">${n.length > 3 ? `${n.length} teams winnen` : n.length > 1 ? `${rij(n)} winnen` : `${n[0]} wint`} ronde ${w.n} met ${punten(w.punten)}</p>`;
}
let getoond = '', filmstap = null;
function teken() {
  const s = S.step, th = s.theme, zaad = S.idx + 3;
  document.body.classList.remove('o', 'b', 'w'); document.body.classList.add(th);
  const onder = (l = '', n = 9) => `<div class="onder">${l}${confetti(th, n, zaad)}${logo(th)}</div>`;
  let h;
  if (s.kind === 'lobby') {
    const q = qrcode(0, 'M'); q.addData(location.origin); q.make();
    const dans = P.some(p => p.team);
    h = `<div class="lob ${dans ? 'klein2' : ''}"><div><h1><span>De grote<br>VVD-quiz<br>van 2026.</span></h1><p><span>Scan de code of ga naar</span><strong><span>${esc(location.host)}</span></strong></p></div><div class="qr">${q.createSvgTag({ cellSize: 4, margin: 0, scalable: true })}</div></div><div class="onder ${dans ? 'dans' : ''}"><div class="${dans ? 'vloer' : 'namen'}" id="namen"></div>${logo(th)}</div>`;
  } else if (s.kind === 'round') h = `<div class="ronde"><div><h1>${esc(s.title).replace(': ', ':<br>')}</h1><p class="pt">${esc(s.info)}</p></div>${pijl(th, s.n, 'groot')}</div>${onder('', 12)}`;
  else if (s.kind === 'wait') h = `<div class="mid"><h1>Tijd is om.</h1><p class="sub2">We bekijken de antwoorden van ronde ${s.n}.</p></div>${onder('', 14)}`;
  else if (s.kind === 'stand') h = `<h2 class="kort">${esc(s.title)}</h2>${podium()}${onder(gewonnen())}`;
  else if (s.kind === 'final') h = `<h2 class="kort">${S.geheim ? 'De einduitslag.' : esc(s.title)}</h2>${podium()}${onder('<p class="teller">' + (S.geheim ? 'Wie wint de VVD-quiz van 2026?' : 'Bedankt voor een mooi jaar. Proost!') + '</p>', S.geheim ? 7 : 14)}`;
  else if (s.q?.foto) h = metfoto(s) + onder(s.kind === 'q' ? `<p class="pt">${PT(s.q)}</p><p class="teller" id="teller"></p>` : '', 5);
  else {
    const kop = `<div class="kop2">${pijl(th, nummer(s))}<h2>${esc(s.q.title)}</h2></div>`;
    h = s.kind === 'q' ? `${kop}<div class="mid">${vraag(s)}</div>${onder(`<p class="pt">${PT(s.q)}</p>${isOpdracht(s) ? `<p class="teller">${esc(voet(s))}</p>` : ''}<p class="teller" id="teller"></p>`, 7)}` : `${kop}<div class="mid">${antwoord(s)}</div>${onder()}`;
  }
  // Een nieuw scherm heeft een andere vrije ruimte
  if (getoond !== `${S.idx}.${S.sub}`) { getoond = `${S.idx}.${S.sub}`; $('#groeten').replaceChildren(); document.body.classList.remove('groeten'); }
  // Het antwoord met een fragment blijft staan. De klik van de quizmaster start alleen de video, en een lopend fragment begint niet opnieuw
  const v = s.kind === 'a' && s.ans?.[0]?.v, f = $('.metfilm iframe');
  if (v && f && filmstap === S.idx) { const u = filmUrl(v); if (f.getAttribute('src') !== u) f.src = u; return; }
  filmstap = v ? S.idx : null; doek.innerHTML = h; tik();
}
function bij() {
  const t = $('#teller'); if (t) t.textContent = S.teams && S.step.q.type !== 'opdracht' && !(['list', 'raden'].includes(S.step.q.type) && !S.sub) ? `${S.done} van ${S.teams} teams` : '';
  const n = $('#namen'), k = JSON.stringify(S.names);
  if (n && k !== namen && n.className === 'vloer') {
    namen = k;
    // Breedte per poppetje: alles moet links van het logo passen
    const vakken = S.names.map(x => Math.max(1, P.filter(p => p.tname === x).length)), tot = vakken.reduce((a, b) => a + b, 0);
    n.style.setProperty('--w', Math.min(150, (1450 - 36 * (vakken.length - 1) - 14 * (tot - vakken.length)) / tot) + 'px');
    n.innerHTML = S.names.map(x => { const d = P.filter(p => p.tname === x); return `<section style="width:${d.length ? 'auto' : 'var(--w)'}">${d.length ? dansers(d) : ''}<b>${esc(x)}</b></section>`; }).join('');
  } else if (n && k !== namen) { namen = k; n.classList.toggle('veel', S.names.length > 7); n.innerHTML = S.names.length ? S.names.map(x => `<span class="pop">${esc(x)}</span>`).join('') : '<p>Eén telefoon per team. Wie is er als eerste?</p>'; }
}
let seconde = 0;
function tik() {
  const k = $('#klok'); if (!k || end == null) return;
  const { r, d, tekst, breed } = klokStand(k, end);
  const sec = Math.ceil(r); if (sec !== seconde) { if (seconde > sec && sec < Math.max(d, 4)) sec ? geluid.effect('klok', sec <= 10) : geluid.effect('tijd'); seconde = sec; }
  k.textContent = tekst; k.classList.toggle('laatste', d > 10 && r <= 10 && r > 0); const bk = $('#balk'); if (bk) bk.style.width = breed;
}
setInterval(tik, 100);

/* ---------- muziek en geluid ---------- */
function klink(was) {
  const k = S.step.kind, zelfde = was?.idx === S.idx;
  let wacht = 0;
  if (was && !zelfde && S.idx > was.idx) { const e = { round: 'ronde', q: 'vraag', a: 'antwoord', wait: 'tijd' }[k]; if (e) geluid.effect(e); }
  if (was && zelfde && S.sub > was.sub && isOpdracht(S.step)) geluid.effect(k === 'a' || S.beurt?.goed ? 'antwoord' : 'vraag');
  if (S.net) {
    const r = Math.min(...S.standings.map(t => t.rank));
    if (S.geheim) { geluid.muziek(null); geluid.effect('plek', r); wacht = 1.4; }
    else if (k === 'final') { geluid.effect('winnaar'); wacht = 2.9; } else { geluid.effect('plek', 1); wacht = 1.2; }
  }
  geluid.muziek(k === 'lobby' ? 'lobby' : ['stand', 'final'].includes(k) && S.aantal ? (S.geheim ? 'spanning' : 'dans') : null, wacht);
}
let hoor = store.get('quiz-geluid') !== 'nee';
const gk = $('#geluid'), toonGeluid = () => { const doof = hoor && !geluid.mag(); gk.textContent = hoor && !doof ? 'Geluid uit' : 'Geluid aan'; document.body.classList.toggle('doof', doof); };
const wissel = async () => { if (geluid.mag()) hoor = !hoor; else { hoor = true; await geluid.wek(); } geluid.zet(hoor); store.set('quiz-geluid', hoor ? 'ja' : 'nee'); toonGeluid(); };
geluid.start(hoor); toonGeluid(); setInterval(toonGeluid, 1000);
gk.onclick = e => { e.stopPropagation(); gk.blur(); wissel(); };
const wek = async e => { if (hoor && !geluid.mag() && !gk.contains(e.target) && e.key?.toLowerCase() !== 'm') { await geluid.wek(); toonGeluid(); } };
addEventListener('click', wek); addEventListener('keydown', wek);
addEventListener('keydown', e => { if (e.key.toLowerCase() === 'm' && !e.ctrlKey && !e.metaKey && !e.repeat) wissel(); });

/* ---------- volledig scherm en scherm aan houden ---------- */
const vol = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {});
$('#vol').onclick = vol; doek.ondblclick = vol;
addEventListener('keydown', e => { if (e.key.toLowerCase() === 'f' && !e.ctrlKey && !e.metaKey) vol(); });
document.addEventListener('fullscreenchange', () => { const v = !!document.fullscreenElement; document.body.classList.toggle('vol', v); $('#vol').innerHTML = v ? '<span aria-hidden="true">✕</span> Sluit volledig scherm' : 'Volledig scherm'; $('#vol').blur(); wakker(); });
let rust; const wakker = () => { document.body.classList.remove('stil'); clearTimeout(rust); rust = setTimeout(() => document.body.classList.add('stil'), 3000); };
addEventListener('mousemove', wakker); wakker();
const aan = () => { if (!document.hidden) { navigator.wakeLock?.request('screen').catch(() => {}); poll(); } };
document.addEventListener('visibilitychange', aan); aan();
