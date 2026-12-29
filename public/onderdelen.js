/* Keuzelijsten en vensters in VVD-stijl. Werkt vanzelf op de hele pagina:
   - elke gewone <select> krijgt een eigen knop en lijst. De select blijft bestaan en houdt de waarde, dus onchange en .value werken gewoon
   - op een telefoon of tablet ligt de echte select onzichtbaar over de knop, zodat het toestel zijn eigen lijst opent. Dat werkt daar altijd
   - met <body data-lijst="vvd"> krijgt een telefoon toch de VVD-lijst. Komt die niet goed in beeld, dan gebruikt dat toestel voortaan zijn eigen lijst
   - een <option> met data-soort="vraag" of "antwoord" krijgt een gekleurd label van het deel voor de dubbele punt
   - elke <dialog> krijgt een kruisje en sluit ook met een klik ernaast */
const waarde = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
const TIK = matchMedia('(hover: none) and (pointer: coarse)').matches;
const NOOD = 'keus-toestel', lees = () => { try { return localStorage.getItem(NOOD); } catch { return null; } };
let eigen = TIK && (document.body.dataset.lijst !== 'vvd' || !!lees());
let open = null, nr = 0;

// Zet de tekst van een optie in een regel, met een gekleurd label als hij een soort heeft
function vul(el, o) {
  const t = o?.textContent || '', i = o?.dataset.soort ? t.indexOf(': ') : -1; el.textContent = '';
  if (i < 0) return el.append(t);
  const b = document.createElement('b'), s = document.createElement('span'); b.className = 'soort ' + o.dataset.soort; b.textContent = t.slice(0, i); s.textContent = t.slice(i + 2); el.append(b, ' ', s);
}
function maak(sel) {
  sel.dataset.mooi = '1';
  const k = document.createElement(TIK ? 'div' : 'button'); k.className = 'keus'; k.id = 'keus' + ++nr;
  if (!eigen) {
    if (TIK) k.tabIndex = 0; else k.type = 'button';
    sel.tabIndex = -1; sel.setAttribute('aria-hidden', 'true');
    k.setAttribute('role', 'combobox'); k.setAttribute('aria-haspopup', 'listbox'); k.setAttribute('aria-expanded', 'false');
  }
  k.innerHTML = '<span></span><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 6.5 10 14l7-7.5" fill="none" stroke="currentColor" stroke-width="3.5"/></svg>';
  const naam = sel.getAttribute('aria-label') || sel.closest('label')?.querySelector('span')?.textContent || '';
  const bij = () => { const o = sel.selectedOptions[0], t = o?.textContent || ''; vul(k.firstChild, o); k.classList.toggle('leeg', !!o && !o.value); if (!k.classList.contains('tik')) { k.setAttribute('aria-label', `${naam}: ${t}`); k.disabled = sel.disabled; } };
  // Ook bijwerken als de app de waarde of de opties zelf verandert
  Object.defineProperty(sel, 'value', { configurable: true, get() { return waarde.get.call(sel); }, set(v) { waarde.set.call(sel, v); bij(); } });
  new MutationObserver(bij).observe(sel, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled'] });
  sel.addEventListener('change', bij);
  if (eigen) { sel.after(k); toestel(sel, k); return bij(); }
  sel.addEventListener('focus', () => k.focus()); sel.after(k); bij();
  k.onclick = e => { if (k.classList.contains('tik')) return; e.preventDefault(); k.tik = 0; if (open?.k === k) { open.door = true; sluit(); } else { toon(sel, k); if (TIK) controle(sel, k, open); } };
  // Wel getikt maar geen klik gekregen: dan ook de lijst van het toestel
  if (TIK) { k.onpointerup = () => { const n = k.tik = Date.now(); setTimeout(() => { if (k.tik === n) nood(); }, 900); }; k.onpointercancel = () => k.tik = 0; }
  k.onkeydown = e => toets(e, sel, k);
}
// Legt de echte select over de knop
function toestel(sel, k) {
  for (const a of ['role', 'aria-haspopup', 'aria-expanded', 'aria-controls', 'aria-activedescendant', 'aria-label', 'tabindex']) k.removeAttribute(a);
  sel.removeAttribute('aria-hidden'); sel.removeAttribute('tabindex'); k.firstChild.setAttribute('aria-hidden', 'true'); k.classList.add('tik'); k.append(sel);
}
function nood() {
  if (eigen) return; eigen = true; try { localStorage.setItem(NOOD, '1'); } catch {} sluit(true);
  document.querySelectorAll('select[data-mooi]').forEach(s => { const k = s.nextElementSibling; if (k?.classList.contains('keus')) toestel(s, k); });
}
// Staat de lijst even na de tik echt in beeld? Zo niet, en sloot de quizmaster hem niet zelf, dan nood()
function controle(sel, k, o) {
  setTimeout(() => {
    if (o.door || !k.isConnected) return; const r = o.l.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    if (open !== o || r.height < 40 || !o.l.contains(document.elementFromPoint(x, y))) nood();
  }, 400);
}
function toon(sel, k) {
  sluit(true);
  const l = document.createElement('div'); l.className = 'keuslijst'; l.id = k.id + 'l'; l.setAttribute('role', 'listbox');
  const opties = [...sel.options]; let groep = null;
  opties.forEach((o, i) => {
    const g = o.parentNode.tagName === 'OPTGROUP' ? o.parentNode : null;
    if (g && g !== groep) { const h = document.createElement('p'); h.textContent = g.label; l.append(h); } groep = g;
    const d = document.createElement('div'); d.id = `${l.id}-${i}`; d.dataset.i = i; d.setAttribute('role', 'option'); d.setAttribute('aria-selected', o.selected); d.setAttribute('aria-label', o.textContent); if (o.dataset.soort) d.dataset.soort = o.dataset.soort; vul(d, o); l.append(d);
  });
  // In een venster moet de lijst in het venster staan, anders is hij niet aan te klikken
  (k.closest('dialog') || document.body).append(l);
  if (l.showPopover && !(TIK && !k.closest('dialog'))) { l.popover = 'manual'; l.showPopover(); }
  open = { sel, k, l, b: innerWidth, i: -1, zoek: '', t: 0 };
  k.setAttribute('aria-expanded', 'true'); k.setAttribute('aria-controls', l.id);
  plaats(); wijs(Math.max(0, sel.selectedIndex), true);
  l.onpointermove = e => { const d = e.target.closest('[data-i]'); if (d && +d.dataset.i !== open?.i) wijs(+d.dataset.i); };
  l.onpointerdown = e => { if (e.pointerType === 'mouse') e.preventDefault(); };
  l.onclick = e => { const d = e.target.closest('[data-i]'); if (d) { e.preventDefault(); e.stopPropagation(); kies(+d.dataset.i); } };
}
function plaats() {
  const { k, l } = open, r = k.getBoundingClientRect(), onder = innerHeight - r.bottom - 14, boven = r.top - 14, op = onder < Math.min(l.scrollHeight + 6, 300) && boven > onder;
  l.classList.toggle('op', op); l.style.maxHeight = Math.min(440, op ? boven : onder) + 'px';
  const b = Math.min(Math.max(r.width, 210), innerWidth - 24); l.style.width = b + 'px';
  l.style.left = Math.max(12, Math.min(r.left, innerWidth - b - 12)) + 'px';
  l.style.top = op ? 'auto' : r.bottom + 6 + 'px'; l.style.bottom = op ? innerHeight - r.top + 6 + 'px' : 'auto';
}
function wijs(i, midden) {
  const o = open; o.l.querySelector('.hier')?.classList.remove('hier'); const d = o.l.querySelector(`[data-i="${i}"]`); if (!d) return;
  o.i = i; d.classList.add('hier'); o.k.setAttribute('aria-activedescendant', d.id);
  if (midden) o.l.scrollTop = d.offsetTop - o.l.clientHeight / 2 + d.offsetHeight / 2;
}
const zicht = () => open.l.querySelector('.hier')?.scrollIntoView({ block: 'nearest' });
function kies(i) {
  open.door = true; const { sel, k } = open, anders = sel.selectedIndex !== i; sluit(); k.focus({ preventScroll: true });
  if (anders) { sel.selectedIndex = i; sel.dispatchEvent(new Event('change', { bubbles: true })); }
}
function sluit(meteen) {
  if (!open) return; const { k, l } = open; open = null;
  k.setAttribute('aria-expanded', 'false'); k.removeAttribute('aria-activedescendant'); k.removeAttribute('aria-controls');
  if (meteen === true) return l.remove(); l.classList.add('weg'); setTimeout(() => l.remove(), 140);
}
function toets(e, sel, k) {
  const hier = open?.k === k, n = sel.options.length;
  if (!hier) { if (['ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); e.stopPropagation(); toon(sel, k); } return; }
  e.stopPropagation();
  const naar = { ArrowDown: Math.min(n - 1, open.i + 1), ArrowUp: Math.max(0, open.i - 1), Home: 0, End: n - 1, PageDown: Math.min(n - 1, open.i + 8), PageUp: Math.max(0, open.i - 8) }[e.key];
  if (naar != null) { e.preventDefault(); wijs(naar); zicht(); }
  else if (e.key === 'Enter' || (e.key === ' ' && !open.zoek)) { e.preventDefault(); kies(open.i); }
  else if (e.key === 'Escape') { e.preventDefault(); sluit(); }
  else if (e.key === 'Tab') sluit();
  else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
    e.preventDefault(); const o = open; clearTimeout(o.t); o.t = setTimeout(() => o.zoek = '', 700); o.zoek += e.key.toLowerCase();
    const i = [...sel.options].findIndex(x => x.textContent.toLowerCase().startsWith(o.zoek)); if (i >= 0) { wijs(i); zicht(); }
  }
}
addEventListener('pointerdown', e => { if (open && !open.l.contains(e.target) && !open.k.contains(e.target)) { open.door = true; sluit(); } }, true);
// Schuift de pagina of het venster, dan schuift de lijst mee tot de knop uit beeld is
addEventListener('scroll', e => {
  if (!open || e.target === open.l) return;
  const r = open.k.getBoundingClientRect(), v = open.k.closest('dialog')?.getBoundingClientRect();
  if (!open.k.closest('.bar') && (r.bottom < Math.max(0, v?.top ?? 0) || r.top > Math.min(innerHeight, v?.bottom ?? innerHeight))) sluit(); else plaats();
}, true);
// Op een iPhone verandert de hoogte telkens als de adresbalk in- of uitklapt: dan blijft de lijst open. Alleen bij draaien sluit hij
addEventListener('resize', () => { if (open) innerWidth === open.b ? plaats() : sluit(); });

function venster(d) {
  if (!d.dataset.mooi) {
    d.dataset.mooi = '1'; let naast = false;
    const buiten = e => { const r = d.getBoundingClientRect(); return e.target === d && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom); };
    d.addEventListener('pointerdown', e => naast = buiten(e));
    d.addEventListener('click', e => { if (naast && buiten(e)) d.close(); naast = false; });
    d.addEventListener('cancel', e => { if (open) { e.preventDefault(); sluit(); } });
    d.addEventListener('close', () => sluit(true));
  }
  if (d.childElementCount && !d.querySelector(':scope > .sluit')) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'sluit'; b.setAttribute('aria-label', 'Sluiten'); b.title = 'Sluiten';
    b.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 3l14 14M17 3 3 17" fill="none" stroke="currentColor" stroke-width="3.5"/></svg>'; b.onclick = () => d.close(); d.prepend(b);
  }
}
function bijwerken() {
  if (open && !open.k.isConnected) sluit(true);
  document.querySelectorAll('select:not([data-mooi])').forEach(maak); document.querySelectorAll('dialog').forEach(venster);
}
new MutationObserver(bijwerken).observe(document.body, { childList: true, subtree: true }); bijwerken();
