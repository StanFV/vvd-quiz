/* Muziek en geluid voor de presentatie. Alles wordt in de browser gemaakt, er zijn geen geluidsbestanden.
   Tempo is 120 tellen per minuut, gelijk aan de dansjes van de poppetjes. */
const TEL = .5, hz = n => 440 * 2 ** ((n - 69) / 12);
const NOOT = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midi = s => { const m = s.match(/^([A-G])(#?)(\d)$/); return 12 * (+m[3] + 1) + NOOT[m[1]] + (m[2] ? 1 : 0); };
const AKK = { C: [48, 52, 55], G: [43, 47, 50], F: [41, 45, 48], Am: [45, 48, 52], Dm: [50, 53, 57] };
// Lengtes in achtsten, akkoorden per halve maat. Beide liedjes zijn vrij van rechten.
const JINGLE = ['E5:2 E5:2 E5:4 E5:2 E5:2 E5:4 E5:2 G5:2 C5:3 D5:1 E5:8 F5:2 F5:2 F5:3 F5:1 F5:2 E5:2 E5:2 E5:1 E5:1 E5:2 D5:2 D5:2 E5:2 D5:4 G5:4 E5:2 E5:2 E5:4 E5:2 E5:2 E5:4 E5:2 G5:2 C5:3 D5:1 E5:8 F5:2 F5:2 F5:3 F5:1 F5:2 E5:2 E5:2 E5:1 E5:1 G5:2 G5:2 F5:2 D5:2 C5:8',
  'C C C C C C C C F F C C G G G G C C C C C C C C F F C C G G C C'];
const HAL = ['G5:3 F5:1 E5:2 D5:2 C5:2 D5:2 E5:2 C5:2 D5:1 E5:1 F5:1 D5:1 E5:3 D5:1 C5:2 B4:2 C5:4 G5:3 F5:1 E5:2 D5:2 C5:2 D5:2 E5:2 C5:2 D5:1 E5:1 F5:1 D5:1 E5:3 D5:1 C5:2 B4:2 C5:4 D5:3 E5:1 F5:2 D5:2 E5:3 F5:1 G5:2 D5:2 E5:1 F#5:1 G5:2 A5:1 B5:1 C6:2 B5:2 A5:2 G5:4 G5:3 F5:1 E5:2 D5:2 C5:2 D5:2 E5:2 C5:2 A5:1 A5:1 A5:1 A5:1 G5:3 F5:1 E5:2 D5:2 C5:4',
  'C C C C G C G C C C C C G C G C G G C G C C G G C C C C F C G C'];
const lees = ([m, a]) => { let t = 0; return { noten: m.split(' ').map(x => { const [n, l] = x.split(':'), o = { t, n: midi(n), l: +l }; t += +l; return o; }), akk: a.split(' ') }; };
const LIED = [JINGLE, HAL].map(lees);

export function klanken(c, uit) {
  const ruis = c.createBuffer(1, c.sampleRate, c.sampleRate), d = ruis.getChannelData(0);
  let z = 1; for (let i = 0; i < d.length; i++) { z = z * 16807 % 2147483647; d[i] = z / 1073741823.5 - 1; }
  const vol = (t, v, duur, bus, aanloop = .005) => { const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + aanloop); g.gain.exponentialRampToValueAtTime(.0001, t + duur); g.connect(bus || uit); return g; };
  const toon = (t, n, duur, v, bus, soort = 'triangle', naar) => { const o = c.createOscillator(); o.type = soort; o.frequency.setValueAtTime(hz(n), t); if (naar) o.frequency.exponentialRampToValueAtTime(naar, t + duur * .6); o.connect(vol(t, v, duur, bus)); o.start(t); o.stop(t + duur + .02); };
  const sis = (t, duur, v, bus, soort, f, aanloop) => { const s = c.createBufferSource(), b = c.createBiquadFilter(); s.buffer = ruis; s.loop = true; b.type = soort; b.frequency.value = f; s.connect(b); b.connect(vol(t, v, duur, bus, aanloop)); s.start(t, t * 7 % 1); s.stop(t + duur + .02); };
  const k = {
    toon, sis,
    bel: (t, n, v, b) => { toon(t, n, 1.1, v, b, 'sine'); toon(t, n + 12, .7, v * .45, b, 'sine'); toon(t, n + 28, .3, v * .2, b, 'sine'); },
    bas: (t, n, v, b, l = .3) => { toon(t, n, l, v, b); toon(t, n - 12, l, v * .7, b, 'sine'); },
    tik: (t, v, b) => toon(t, 34, .22, v, b, 'sine', 42),
    klap: (t, v, b) => sis(t, .16, v, b, 'bandpass', 1700),
    hoed: (t, v, b) => sis(t, .05, v, b, 'highpass', 8000),
    arre: (t, v, b) => { sis(t, .12, v, b, 'highpass', 6500); toon(t, 103, .1, v * .25, b, 'sine'); toon(t, 107, .1, v * .2, b, 'sine'); },
    bekken: (t, v, b) => { sis(t, 1.9, v, b, 'highpass', 4500); sis(t, .5, v * .6, b, 'bandpass', 2500); },
    akkoord: (t, l, duur, v, b) => l.forEach(n => { toon(t, n, duur, v, b, 'sawtooth'); toon(t, n + .08, duur, v * .7, b, 'triangle'); }),
  };
  return k;
}

/* Muziek die doorloopt: per achtste (i) wat er klinkt */
const ROND = ['Am', 'F', 'C', 'G'];
export const MUZIEK = {
  lobby(k, b, t, i) {
    const l = LIED[Math.floor(i / 128) % 2], p = i % 128, a = AKK[l.akk[Math.floor(p / 4)]];
    l.noten.filter(n => n.t === p).forEach(n => k.bel(t, n.n, .2, b));
    if (p % 4 === 0) k.bas(t, a[0], .2, b); if (p % 4 === 2) a.forEach(n => k.toon(t, n + 12, .22, .05, b));
    k.arre(t, p % 2 ? .05 : .1, b); if (p % 4 === 0) k.tik(t, .3, b);
  },
  dans(k, b, t, i) {
    const a = AKK[ROND[Math.floor(i / 8) % 4]], p = i % 8, vol = i % 64 >= 32;
    if (p % 2 === 0) k.tik(t, .55, b); else { k.bas(t, a[0], .24, b, .22); k.hoed(t, .12, b); }
    if (p % 4 === 2) k.klap(t, .28, b);
    k.toon(t, a[[0, 1, 2, 1, 0, 2, 1, 2][p]] + 24, .24, .09, b, 'square');
    if ([0, 3, 6].includes(p)) k.akkoord(t, a.map(n => n + 12), .2, .035, b);
    if (vol) { const m = [76, 0, 76, 74, 72, 0, 74, 0, 72, 0, 72, 69, 72, 0, 77, 0, 76, 0, 79, 0, 76, 74, 72, 0, 74, 0, 74, 76, 74, 0, 71, 0][i % 32]; if (m) k.bel(t, m, .16, b); }
    if (i % 32 === 0) k.bekken(t, .1, b);
  },
  // Tromgeroffel dat eerst aanzwelt en dan blijft hangen tot de quizmaster doorklikt
  spanning(k, b, t, i) {
    const v = Math.min(1, .3 + i / 16);
    for (let j = 0; j < 4; j++) k.sis(t + j * TEL / 8, .075, (j % 2 ? .1 : .14) * v, b, 'bandpass', 900);
    if (i % 4 === 0) k.tik(t, .55 * v, b); if (i % 4 === 1) k.tik(t, .3 * v, b);
    if (i % 8 === 0) [33, 40, 45].forEach(n => k.toon(t, n + (i % 16 ? 1 : 0), 2, .11 * v, b));
  },
};

/* Losse geluiden */
export const EFFECT = {
  ronde(k, b, t) { [60, 64, 67].forEach((n, i) => k.akkoord(t + i * .14, [n], .2, .12, b)); k.akkoord(t + .42, [60, 64, 67, 72], 1, .08, b); k.bekken(t + .42, .12, b); },
  vraag(k, b, t) { k.bel(t, 76, .16, b); k.bel(t + .12, 83, .16, b); },
  antwoord(k, b, t) { k.akkoord(t, [55, 59, 62], .16, .07, b); k.akkoord(t + .17, [60, 64, 67, 72], .8, .07, b); },
  tijd(k, b, t) { [48, 55, 60, 66].forEach(n => k.toon(t, n, 2.2, .14, b, 'sine')); k.bekken(t, .06, b); },
  klok(k, b, t, laat) { k.toon(t, laat ? 88 : 79, .07, laat ? .3 : .15, b, 'square'); if (laat) k.toon(t + .25, 88, .05, .16, b, 'square'); },
  plek(k, b, t, r) { const n = 60 + (3 - r) * 2; k.bekken(t, .3, b); k.tik(t, .8, b); k.akkoord(t, [n, n + 4, n + 7, n + 12], 1.1, .08, b); },
  winnaar(k, b, t) {
    [[0, 67], [.17, 67], [.33, 67], [.5, 72], [1, 67], [1.25, 72]].forEach(([s, n]) => k.akkoord(t + s, [n, n - 5, n - 8], .24, .08, b));
    k.akkoord(t + 1.5, [60, 64, 67, 72, 76], 1.6, .08, b); k.bekken(t, .3, b); k.bekken(t + 1.5, .3, b); k.tik(t, .8, b); k.tik(t + 1.5, .8, b);
    [84, 88, 91, 96].forEach((n, i) => k.bel(t + 1.5 + i * .1, n, .12, b));
  },
};

/* ---------- afspelen ---------- */
let c, k, baas, nu = null, wil = true;
const HARD = 1.2;
export function start(aan) {
  wil = aan; const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
  c = new C(); baas = c.createGain(); baas.gain.value = wil ? HARD : 0;
  const pers = c.createDynamicsCompressor(); baas.connect(pers); pers.connect(c.destination); k = klanken(c, baas);
  setInterval(plan, 200);
}
// De browser geeft pas geluid na een klik of toets op de pagina
export const mag = () => c?.state === 'running';
export const wek = () => c ? c.resume().catch(() => {}) : Promise.resolve();
export function zet(aan) { wil = aan; baas?.gain.setTargetAtTime(aan ? HARD : 0, c.currentTime, .05); }
function plan() {
  if (!nu || !mag()) return;
  if (nu.t < c.currentTime) nu.t = c.currentTime + .05;
  // Ruim vooruit plannen, want een browser remt een venster op de achtergrond af
  while (nu.t < c.currentTime + 1.3) { MUZIEK[nu.naam](k, nu.bus, nu.t, nu.i++); nu.t += TEL / 2; }
}
export function muziek(naam, wacht = 0) {
  if (!c || nu?.naam === naam || (!nu && !naam)) return;
  if (nu) { const b = nu.bus; b.gain.cancelScheduledValues(0); b.gain.setTargetAtTime(0, c.currentTime, .06); setTimeout(() => b.disconnect(), 2000); }
  nu = null; if (!naam) return;
  const bus = c.createGain(); bus.gain.value = { lobby: 1, dans: .9 }[naam] || 1; bus.connect(baas);
  nu = { naam, bus, i: 0, t: c.currentTime + .1 + wacht }; plan();
}
export function effect(naam, arg) { if (mag() && wil) EFFECT[naam](k, baas, c.currentTime + .03, arg); }
