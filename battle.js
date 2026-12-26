// The battle: arena, simulation (run by one host), armour, bots, input and network snapshots. Drawing is in view.js.
const T = 64, GW = 26, LH = 15, SEAH = 5, WW = GW * T, LY = LH * T, // LY: where the land ends and the sea begins. The menu has no sea
  SEAY = LY + SEAH * T / 2, R = 24, AX = 700, AY = 470, HOMEX = 430; let GH = LH + SEAH, WH = GH * T; // AX, AY: how far aircraft may fly past each edge; HOMEX: where each side's airfield lies
const ROUNDS = 3, FLAGR = 88, AIRR = 240; // knockout: first to win three rounds. Capture the flag: first to fill the bar
const KIND = { k: ['Knockout', 'First to win 3 rounds. One life each round.'], f: ['Capture the flag', 'Hold flags to fill your bar. First full bar wins.'], d: ['Defence', 'Three defend a bunker, three attack it. Only 3v3.'] };
const KDS = ['k', 'f', 'd'], kdOf = (v, md) => KDS.includes(v) && (v !== 'd' || md === undefined || md === 5) ? v : 'k', sideOf = id => [...String(id)].reduce((a, c) => a + c.charCodeAt(0), 0) & 1; // which side holds the bunker
// Left half of each arena; the right half is the same turned round. # boulder, B pine (can be felled), ~ stream, * undergrowth, + repair
const MAPS = [
  { n: 'Pinewood', k: 'summer', m: [
    '..B...B..B...', '.....B....*..', '..#....#..*B.', '.....B.#.....', '...B**.....B.', '....**B...#..', '........B.#..', '....#....+..B', '....#.B......', '.B....**..##.', '..#..B**.....', '..#.....B..B.', '....B......**', '.B.....B...**', '...B......B..'] },
  { n: 'River ford', k: 'autumn', m: [
    '...B...B..*.~', '.....B....*.~', '..#.....B...~', '..#...B.....~', '..B.**..#...~', '....**B.#....', '.....#.......', '..B..#...+..#', '.....#....B..', '....B...B....', '.B......#...~', '...B.*..#.B.~', '....B*......~', '.B...*..B...~', '...B...B....~'] },
  { n: 'Winter pines', k: 'winter', m: [
    '...B..#...B..', '.B......B....', '....B....##..', '..#...*......', '..#...*.B.B..', '...B..*...B..', '..........#..', '....#..+..#**', '..B.......#..', '....B.*...B..', '..#...*.B....', '..#...*...B..', '....B....##..', '.B.....B.....', '...B..#...B..'] },
  { n: 'Morning pines', k: 'morning', m: [
    '....B..#..B..', '..B......B...', '.....**....#.', '..#..**.B..#.', '..#.......B..', '....B..#.....', '.B.....#..**.', '....#.....**.', '......B......', '..B...#...B..', '..#...#......', '..#.B...**.B.', '......B.**...', '.B.........#.', '....B..B...#.'] },
  { n: 'Jungle', k: 'jungle', m: [
    '..B..*...B..*', '.....*.#...B.', '.B..B..#..**.', '..#.......**.', '..#.**.B.....', '....**....#..', '.B.....*..#..', '....#..*....B', '....#......B.', '.B...B.**....', '..*....**.#..', '..*.#.....#..', '....#..B..*..', '.B.......B*..', '...B..#......'] },
];
// the sea below every arena, left half; the right half is its mirror image. # rock, . sandbank
const SEA = [
  ['~~~...~~~~~~~', '~~~~~~~~~~~~~', '~~~~~~~~~~~~~', '~~~~~~~~~~~~~', '~~~~~~~~~~~~~'],
  ['~~~~..~~~~~~~', '~~~~~~~~~~~~~', '~~~~~~~~~~~~~', '~~~~~~~~~~~~~', '~~~~~~~~~~~~~'],
  ['~~~..~~~~~~~~', '~~~~~~~~~~~~~', '~~~~~~~~~~~~~', '~~~~~~~~~~~~~', '~~~~~~~~~~~~~'],
  ['~~...~~~~~~~~', '~~~~~~~~~~~~~', '~~~~~~~~~~~~~', '~~~~~~~~~~~~~', '~~~~~~~~~~~~~'],
  ['~~~..~~~~~~~~', '~~~~~~~~~~~~~', '~~~~~~~~~~~~~', '~~~~~~~~~~~~~', '~~~~~~~~~~~~~']];
// canals cut into the land: first row, last row, first column, last column of each piece. The right half is the mirror image of the left
const CANAL = [
  [[4, 14, 8, 10], [4, 6, 8, 12]], // Pinewood: a loop round the middle
  [[2, 4, 9, 12], [4, 11, 9, 11], [10, 12, 9, 12], [12, 14, 11, 12]], // River ford: the river splits round an island
  [[4, 14, 7, 9], [8, 10, 7, 12]], // Winter pines: two canals joined in the middle
  [[11, 14, 5, 8], [7, 12, 7, 9], [3, 8, 9, 11], [3, 5, 9, 12]], // Morning pines: a wide leaning loop
  [[3, 14, 7, 9], [3, 5, 7, 12], [12, 14, 11, 12]]]; // Jungle: a big loop and a short dock
// drawbridges: row, column, length in tiles, 1 when it is crossed from top to bottom, width in tiles. One that reaches over the middle of the map is single
const BRIDGE = [
  [[7, 8, 3, 0, 2], [12, 8, 3, 0, 1], [4, 12, 3, 1, 2]],
  [[6, 9, 3, 0, 2], [13, 11, 4, 0, 1]],
  [[6, 7, 3, 0, 1], [12, 7, 3, 0, 2], [8, 11, 3, 1, 1]],
  [[9, 7, 3, 0, 2], [13, 5, 4, 0, 1], [3, 12, 3, 1, 2]],
  [[7, 7, 3, 0, 2], [12, 7, 3, 0, 1], [3, 12, 3, 1, 2]]];
const FX = ['turbo', 'brace', 'rapid', 'dash', 'cloak', 'shield', 'slow', 'pierce', 'burn', 'prot', 'show', 'load', 'flame', 'drive', 'flood'];
const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const angd = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const num = (v, d = 0) => Number.isFinite(+v) ? +v : d;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
let G = null, raf = 0; const ALT = 112; // how high aircraft fly
const $ = i => document.getElementById(i), cv = $('cv');

/* sound */
let AC = null, muted = false, BUS = null; const VOL = { m: .5, s: .8 };
function mix() { // one limiter, separate levels for music and effects
  if (BUS || !AC) return BUS; const lim = AC.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 8; const top = AC.createGain(); top.gain.value = .8; lim.attack.value = .002; lim.connect(top).connect(AC.destination); const s = AC.createGain(), m = AC.createGain(); s.connect(lim); m.connect(lim);
  BUS = { s, m }; setVol(); return BUS;
}
function setVol() { if (!BUS) return; BUS.s.gain.setTargetAtTime(muted ? 0 : VOL.s * 1.25, AC.currentTime, .05); BUS.m.gain.setTargetAtTime(muted ? 0 : Math.pow(VOL.m, 1.7) * (MOB ? 1.6 : 1.12), AC.currentTime, .08); }
/* the score: three orchestral tracks written for the game, played from files that loop without a seam */
const MUS = (() => {
  const LEN = { menu: 3200 / 60, hangar: 3840 / 92, battle: 7680 / 108, battle2: 7680 / 116, battle3: 7680 / 100, battle4: 7680 / 126 }, LVL = { menu: .86, hangar: .89, battle: 1, battle2: .97, battle3: .93, battle4: 1.03 }, PAD = .5, tracks = {}; let bag = [], song = null, src = null, fade = null, again = 0; // seconds in each loop, with a little extra on both sides
  const load = k => tracks[k] ||= fetch(`music/${k}.mp3?2`).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => new Promise((y, n) => { const q = AC.decodeAudioData(b, y, n); q?.catch?.(n); }));
  const self = { file: true, reset() { fade = null; src = null; for (const k in tracks) delete tracks[k]; }, get song() { return song; }, kick() { if (song && !fade) { const k = song; song = null; self.play(k); } },
    play(k) { if (k === 'battle') { if (!/^battle/.test(song || '')) { if (!bag.length) { bag = ['battle', 'battle2', 'battle3', 'battle4'].sort(() => Math.random() - .5); if (bag[0] === self.last) bag.push(bag.shift()); } self.n = self.last = bag.shift(); } k = self.n; } /* all four are played before one comes back */ if (k === song && fade) return; song = k; if (!AC || !mix()) return; clearTimeout(again); const o = fade; if (o) { o.gain.setTargetAtTime(0, AC.currentTime, .4); setTimeout(() => o.disconnect(), 2600); } if (src) { try { src.stop(AC.currentTime + 2.5); } catch { } src = null; } if (!k) { fade = null; return; } const f = fade = AC.createGain(); f.gain.value = 0; f.connect(BUS.m); for (const n in tracks) if (n !== k) delete tracks[n]; /* decoded music is large: keep only what is needed */
      load(k).then(b => { if (fade !== f || !AC) return; src = AC.createBufferSource(); src.buffer = b; src.loop = true; const L = LEN[k], p = Math.min(PAD, Math.max(.05, (b.duration - L) / 2)); src.loopStart = p; src.loopEnd = p + L; src.connect(f); { const T0 = AC.currentTime, D1 = /^battle/.test(k) ? 4.500 : 2.200, top = LVL[k] || 1; f.gain.setValueAtTime(0, T0); for (let i = 1; i <= 12; i++) f.gain.linearRampToValueAtTime(top * Math.pow(i / 12, 1.8), T0 + D1 * i / 12); } src.start(0, p); }).catch(() => { delete tracks[k]; if (fade === f) again = setTimeout(() => { if (song === k) { song = null; fade = null; self.play(k); } }, 6000); }); } };
  return self;
})();
document.addEventListener('visibilitychange', () => { if (AC) document.hidden ? AC.suspend().catch(() => { }) : AC.resume().catch(() => { }); if (document.hidden) hush?.pause(); });
const SFX = {}, SLEN = { cannon: 2.1, boom: 1.8, big: 1.5, shot: .9, thud: 1.1, lock: 1.3, crack: 1, smoke: 1, whistle: 1.1, win: .8, found: .9, up: .7, ric: .7, clang: .6, pen: .4, rifle: .4, mg: .16, snip: .2, splash: .5, ui: .1, reload: .25, abil: .3 }, SGAP = { mg: .1, rifle: .13, clang: .08, snip: .1, splash: .07 }, slast = {}; let voices = 0, baking = null;
function bake() { // all effects are drawn once, quietly in the background, when sound first starts
  if (AC && !bake.st) { bake.st = 1; for (const k of ['win', 'lose', 'found']) fetch(`music/${k}.mp3`).then(q => q.ok ? q.arrayBuffer() : Promise.reject()).then(b => new Promise((y, n) => { const q = AC.decodeAudioData(b, y, n); q?.catch?.(n); })).then(b => SFX[k] = b).catch(() => { }); }
  const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!OC) return; baking ||= (async () => { for (const k of ['ui', 'mg', 'rifle', 'shot', 'cannon', 'big', 'pen', 'ric', 'clang', 'boom', 'thud', 'reload', 'abil', 'crack', 'up', 'smoke', 'whistle', 'lock', 'snip', 'splash']) { if (SFX[k]) continue; try { const c = new OC(1, Math.ceil(44100 * SLEN[k]), 44100); synth(k, c, c.destination); SFX[k] = await new Promise((y, n) => { c.oncomplete = e => y(e.renderedBuffer); const q = c.startRendering(); q?.catch?.(n); }); } catch { } } })();
}
function snd(kind, vol = 1) {
  if (muted || !AC || AC.state !== 'running' || vol < .03) return; const b = SFX[kind], now = AC.currentTime; if (!b) return bake(); if (voices > (MOB ? 14 : 28) || now - (slast[kind] ?? -9) < (SGAP[kind] || .03)) return; slast[kind] = now;
  const s = AC.createBufferSource(), g = AC.createGain(); s.buffer = b; if (!['ui', 'found', 'up', 'win', 'lose', 'abil'].includes(kind)) s.playbackRate.value = .94 + Math.random() * .12; g.gain.value = Math.min(1, vol) * ({ found: .26, win: .42, lose: .42 }[kind] || 1); s.connect(g).connect(mix().s); voices++; s.onended = () => { voices--; g.disconnect(); }; s.start();
}
function synth(kind, AC, out) {
  const t = 0;
  const env = (v, d, at = 0) => { const g = AC.createGain(); g.gain.setValueAtTime(.0001, t + at); g.gain.exponentialRampToValueAtTime(v, t + at + .004); g.gain.exponentialRampToValueAtTime(.0004, t + at + d); g.connect(out); return g; };
  const tone = (ty, a, b, v, d, at = 0) => { const o = AC.createOscillator(); o.type = ty; o.frequency.setValueAtTime(a, t + at); o.frequency.exponentialRampToValueAtTime(b, t + at + d); o.connect(env(v, d, at)); o.start(t + at); o.stop(t + at + d); };
  const hiss = (a, b, v, d, at = 0, q = 'lowpass') => { const n = AC.createBufferSource(); n.buffer = snd.buf ||= (() => { const x = AC.createBuffer(1, 88200, 44100), y = x.getChannelData(0); for (let i = 0; i < y.length; i++) y[i] = Math.random() * 2 - 1; return x; })(); const f = AC.createBiquadFilter(); f.type = q; f.frequency.setValueAtTime(a, t + at); f.frequency.exponentialRampToValueAtTime(b, t + at + d); n.connect(f).connect(env(v, d, at)); n.start(t + at, Math.random() * .3); n.stop(t + at + d); };
  if (kind === 'shot') { hiss(5200, 260, .3, .28); tone('triangle', 190, 45, .3, .2); hiss(700, 120, .07, .7, .08); }
  if (kind === 'big') { hiss(4200, 130, .42, .5); tone('sine', 130, 30, .5, .42); hiss(500, 80, .13, 1.2, .1); }
  if (kind === 'cannon') { hiss(9000, 1200, .5, .07); hiss(3200, 90, .6, .75); tone('sine', 105, 24, .85, .6); tone('triangle', 62, 30, .4, .5, .02); hiss(420, 70, .2, 1.7, .16); hiss(900, 200, .05, .6, .42); }
  if (kind === 'snip') { hiss(6500, 2600, .05, .09); return; }
  if (kind === 'thud') { hiss(6000, 400, .4, .12); tone('sine', 120, 28, .7, .45); tone('square', 240, 70, .12, .12); for (const f of [330, 517, 790]) tone('triangle', f, f * .9, .06, .55, .02); hiss(800, 110, .16, .9, .06); }
  if (kind === 'pen') { hiss(3000, 200, .2, .2); tone('square', 210, 60, .1, .14); tone('sine', 90, 35, .25, .25); }
  if (kind === 'ric') { tone('triangle', 2900, 900, .12, .5); tone('square', 1730, 1650, .035, .3); tone('sine', 4100, 1500, .05, .6); }
  if (kind === 'clang') { for (const f of [410, 663, 1021, 1570]) tone('triangle', f, f * .97, .07, .45); hiss(3000, 900, .1, .06); }
  if (kind === 'boom') { hiss(2600, 60, .55, 1.3); tone('sine', 95, 22, .6, .8); hiss(900, 200, .1, 1.4, .25); }
  if (kind === 'crack') { for (const d of [0, .06, .13, .5]) hiss(2400, 500, d > .3 ? .2 : .12, d > .3 ? .35 : .05, d, d > .3 ? 'lowpass' : 'bandpass'); }
  if (kind === 'reload') { tone('square', 340, 190, .05, .05); tone('square', 520, 260, .05, .06, .09); }
  if (kind === 'rifle') { hiss(5200, 900, .12, .09); hiss(1200, 300, .05, .25, .03); }
  if (kind === 'mg') { hiss(3600, 700, .1, .06); tone('triangle', 150, 70, .06, .05); }
  if (kind === 'lock') { tone('sawtooth', 70, 38, .22, .8); hiss(1800, 90, .3, 1.1); for (const d of [0, .12]) tone('square', 900, 300, .06, .05, d); }
  if (kind === 'ui') tone('square', 620, 480, .035, .045);
  if (kind === 'found') { [294, 294, 440].forEach((f, i) => { tone('sawtooth', f, f, .07, .22, i * .16); tone('sine', f / 2, f / 2, .14, .3, i * .16); }); }
  if (kind === 'up') { for (const d of [0, .09, .18]) hiss(2600, 1400, .1, .05, d, 'bandpass'); tone('triangle', 520, 780, .1, .3, .22); }
  if (kind === 'splash') { hiss(2600, 700, .5, .22, 0, 'bandpass'); hiss(900, 320, .4, .42, .03, 'bandpass'); hiss(5200, 2400, .16, .34, .05, 'highpass'); }
  if (kind === 'smoke') hiss(1800, 500, .12, .9, 0, 'bandpass');
  if (kind === 'whistle') tone('sine', 1900, 500, .07, 1);
  if (kind === 'abil') { tone('square', 300, 420, .05, .09); tone('square', 420, 560, .05, .12, .1); }
  if (kind === 'win') [392, 523, 659, 784].forEach((f, i) => tone('triangle', f, f, .13, .3, i * .12));
}
let hush = null; // older iPhones mute web sound when the side switch is on, unless a normal media sound is playing
const wakeAudio = () => { try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { }
  try { AC ||= new (window.AudioContext || window.webkitAudioContext)({ latencyHint: MOB ? .06 : 'interactive' }); if (AC.state !== 'running' && !document.hidden) AC.resume().catch(() => {}); if (!wakeAudio.done) { const b = AC.createBufferSource(); b.buffer = AC.createBuffer(1, 1, 22050); b.connect(AC.destination); b.start(0); if (AC.state === 'running') wakeAudio.done = 1; }
    if (MOB && !navigator.audioSession && /iP(hone|ad|od)|Macintosh/.test(navigator.userAgent)) { if (!hush) { const n = 4000, u = new Uint8Array(44 + n), v = new DataView(u.buffer), w = (o, t) => [...t].forEach((c, i) => u[o + i] = c.charCodeAt(0)); w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true); u.fill(128, 44); hush = new Audio(URL.createObjectURL(new Blob([u], { type: 'audio/wav' }))); hush.loop = true; hush.setAttribute('playsinline', ''); } if (hush.paused && !document.hidden) hush.play().catch(() => { }); }
    mix(); MUS.kick(); bake(); } catch { } };
// if a device drops or freezes the sound, bring it back, starting afresh when it has to
let acT = -1, acN = 0; setInterval(() => { if (!AC || document.hidden) { acT = -1; return; } if (AC.state === 'running') { if (AC.currentTime === acT) { if (++acN > 1) { const o = AC; AC = BUS = null; voices = 0; acN = 0; acT = -1; for (const k in slast) delete slast[k]; wakeAudio.done = 0; MUS.reset(); try { o.close().catch(() => { }); } catch { } wakeAudio(); return; } } else acN = 0; acT = AC.currentTime; } else AC.resume().catch(() => { }); }, 1200);
// phones only allow sound from a finished tap, and take it away after a call or when the app is left, so every tap makes sure it is on
for (const e of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(e, () => { if (!AC || AC.state !== 'running' || !wakeAudio.done || hush?.paused) wakeAudio(); }, { capture: true, passive: true });

/* arena */
const FLAGS = [[5.5, 7.5]]; // the home flags of the left side, in tiles; the right side is the same turned round
function mkFlags() { const F = FLAGS.map(([c, r]) => ({ x: c * T, y: r * T, o: 0 })); return [...F, { x: WW / 2, y: LY / 2, o: -1, mid: 1 }, ...F.map(f => ({ x: WW - f.x, y: LY - f.y, o: 1 })), { x: WW / 2, y: LY + 1.5 * T, o: -1, sea: 1 }].map((f, i) => ({ ...f, i, v: f.o < 0 ? 0 : f.o ? 1 : -1, n: 'A★BS'[i] })); } // the last three float on the sea, for ships
/* defence: a bunker with four guns and a minefield. The other side gets three and a half minutes to blow it up */
const KDEF = { hl: 64, hwid: 96, ar: [0, 0, 0], sl: [1, 1, 1], r: 90 }, KHP = 11000, PREP = 10, KX = 5 * T, X3 = () => G.K ? [...G.T, ...G.A, G.K] : [...G.T, ...G.A], frozen = p => G.pr > 0 && p.team !== G.df;
const guard = () => [G.K.x + (G.df ? -1 : 1) * 165, G.K.y];
function mkBase() {
  if (!G.K) return; { const A = G.P.filter(p => p.team !== G.df), m = A.reduce((s, p) => s + p.max, 0) / A.length; G.K.hp = G.K.max = Math.round(clamp(m * 4.4, 2600, 11000) / 100) * 100; } /* as tough as the attackers can handle */ G.sc = G.df ? [0, 100] : [100, 0]; const f = G.df ? -1 : 1, K = G.K, o = G.P.findIndex(p => p.team === G.df); [[118, -150], [118, 150], [-70, -185], [-70, 185]].forEach(([a, b], i) => { const [x, y] = free(K.x + f * a, K.y + b); G.T.push(mkTurret(10 + i, x, y)); });
  let n = 0; for (let i = 0; i < 60 && n < 12; i++) { const x = K.x + f * rnd(215, 420), y = rnd(70, LY - 70); if (tile(x, y) !== '.' || G.M.some(m => Math.hypot(m.x - x, m.y - y) < 88)) continue; n++; G.M.push({ id: G.bid++, x, y, o, arm: 0, base: 1 }); }
}
function hurtK(d, by) { const K = G.K; if (!K || K.hp <= 0 || G.pr > 0 || G.over >= 0) return; if (G.P[by]?.def.ship) d *= .55; d = Math.min(d, K.hp); K.hp -= d; const o = G.P[by]; if (o) o.dm += d; V.hurt(K, d); if (K.hp <= .5) { K.hp = 0; fxEv('kboom', K.x, K.y); G.over = 1 - G.df; } }
function defence(dt) {
  if (G.pr > 0) { G.pr = Math.max(0, G.pr - dt); G.t += dt; if (!G.pr) fxEv('attack', G.K.x, G.K.y); }
  const v = G.K.hp / G.K.max * 100; G.sc[G.df] = v; G.sc[1 - G.df] = 100 - v; if (G.t <= 0) G.over = G.df;
}
function buildMap(i, kd, df = 0, menu) {
  GH = menu ? LH : LH + SEAH; WH = GH * T; const g = []; const m = MAPS[i].m, sea = SEA[i];
  for (let r = 0; r < GH; r++) { g[r] = []; for (let c = 0; c < GW; c++) g[r][c] = r >= LH ? sea[r - LH][c < 13 ? c : GW - 1 - c] : c < 13 ? m[r][c] : m[LH - 1 - r][GW - 1 - c]; }
  const br = []; if (!menu) {
    for (let r = 0; r < LH; r++) for (let c = 0; c < GW; c++) if (g[r][c] === '~') g[r][c] = '.';
    for (const [a, b, c0, c1] of CANAL[i]) for (let r = a; r <= b; r++) for (let c = c0; c <= c1; c++) g[r][c] = g[r][GW - 1 - c] = '~';
    for (const [r, c, n, v, w] of BRIDGE[i]) for (const m of c + (v ? w : n) - 1 === GW - 1 - c ? [0] : [0, 1]) { const cells = []; for (let k = 0; k < n; k++) for (let e = 0; e < w; e++) { const R = v ? r + k : r + e, C = v ? c + e : c + k; cells.push([R, m ? GW - 1 - C : C]); } if (cells.some(([R, C]) => g[R][C] !== '~')) for (let k = cells.length; k--;) if (g[cells[k][0]][cells[k][1]] !== '~') cells.splice(k, 1); for (const [R, C] of cells) g[R][C] = '='; const xs = cells.map(q => q[1]), ys = cells.map(q => q[0]), x0 = Math.min(...xs), x1 = Math.max(...xs) + 1, y0 = Math.min(...ys), y1 = Math.max(...ys) + 1; br.push({ x: (x0 + x1) / 2 * T, y: (y0 + y1) / 2 * T, hx: (x1 - x0) / 2 * T, hy: (y1 - y0) / 2 * T, v, cells, op: 0, k: 0 }); // both ends are kept free
      for (const [R, C] of cells) for (const [a, b] of v ? [[-1, 0], [1, 0], [-2, 0], [2, 0]] : [[0, -1], [0, 1], [0, -2], [0, 2]]) if ('#B*'.includes(g[R + a]?.[C + b] || '.')) g[R + a][C + b] = '.'; }
  }
  if (!menu) for (let c = 0; c < GW; c++) if (g[LH][c] === '.' && g[LH - 1][c] === '~') g[LH][c] = '~'; // no sandbank across the mouth of a bay
  if (kd === 'f') for (const f of mkFlags()) for (let r = 0; r < (f.sea ? 0 : LH); r++) for (let c = 0; c < GW; c++) if ('#B*'.includes(g[r][c]) && Math.hypot((c + .5) * T - f.x, (r + .5) * T - f.y) < 74) g[r][c] = '.';
  if (kd === 'd') { const x = df ? WW - KX : KX, y = LY / 2; for (let r = 0; r < LH; r++) for (let c = 0; c < GW; c++) { const d = Math.hypot((c + .5) * T - x, ((r + .5) * T - y) * .85); if (d < 262 && '#B*'.includes(g[r][c])) g[r][c] = '.'; } for (const r of [6, 7, 8]) for (const c of [4, 5]) g[r][df ? GW - 1 - c : c] = 'H'; }
  const near = (r0, c0) => { for (let d = 0; d < 4; d++) for (let a = -d; a <= d; a++) for (let b = -d; b <= d; b++) if (r0 + a < LH && g[r0 + a]?.[c0 + b] === '.') return [r0 + a, c0 + b]; return [r0, c0]; };
  for (const [r, c] of [[1, 4], [5, 3], [9, 7], [13, 5], [3, 9], [12, 10]]) { const [a, b] = near(r, c); g[a][b] = '+'; const [a2, b2] = near(LH - 1 - a, GW - 1 - b); g[a2][b2] = '+'; }
  const crates = [], pick = [];
  g.forEach((row, r) => row.forEach((t, c) => { if (t === 'B') crates.push({ r, c, hp: 90, up: true, push: 0, a: 0 }); if (t === '+') { pick.push({ x: (c + .5) * T, y: (r + .5) * T, up: true, t: 0 }); g[r][c] = '.'; } }));
  if (!menu) for (const [c, r] of [[5, 18.6], [11, 17.6]]) for (const x of [c * T + 32, WW - c * T - 32]) { const R1 = Math.floor(r), C1 = Math.floor(x / T); if (g[R1][C1] === '~') pick.push({ x, y: (r + .5) * T, up: true, t: 0, sea: 1 }); } // floating repair crates
  return { g, crates, pick, br };
}
const tile = (x, y) => { const c = Math.floor(x / T), r = Math.floor(y / T); return r < 0 || c < 0 || r >= GH || c >= GW ? '#' : G.g[r][c]; };
const WET = { '~': 1, w: 1, '=': 1 }, wet = t => t !== '~' && t !== 'w', isSea = (x, y) => WET[tile(x, y)] === 1, solid = t => t === '#' || t === '~' || t === 'w' || t === 'H', stops = t => t === '#' || t === 'B';
/* a drawbridge goes up when a ship comes close and nobody is standing on it. Every player's machine works this out from the same positions */
function bridges() {
  for (const b of G.br) { const near = G.P.some(q => q.def.ship && !q.dead && sideD(q, clamp(q.x, b.x - b.hx, b.x + b.hx), clamp(q.y, b.y - b.hy, b.y + b.hy)) < (b.op ? 92 : 78)), on = (x, y, e) => Math.abs(x - b.x) < b.hx + e && Math.abs(y - b.y) < b.hy + e;
    const busy = !b.op && near && (G.P.some(q => !q.dead && !q.def.air && !q.def.ship && on(q.x, q.y, 22)) || G.S.some(q => alive(q) && !inTruck(q) && on(q.x, q.y, 26))), tmp9 = 0; let op = near && !busy ? 1 : 0; b.busy = busy && !(b.wt > 5); b.wt = busy ? (b.wt || 0) + Math.min(.1, G.tm - (b.lt ?? G.tm)) : b.op && near ? 9 : 0; b.lt = G.tm; if (busy && b.wt > 5) op = 1; if (b.op || op) for (const q of [...G.P, ...G.S]) if (!q.dead && !q.def?.air && !q.def?.ship && !(q.k !== undefined && q.o !== undefined && inTruck(q)) && Math.abs(q.x - b.x) < b.hx + 10 && Math.abs(q.y - b.y) < b.hy + 10) { if (b.v) q.y += (q.y < b.y ? -1 : 1) * 3.4; else q.x += (q.x < b.x ? -1 : 1) * 3.4; } if (op !== b.op) { b.op = op; for (const [r, c] of b.cells) G.g[r][c] = op ? 'w' : '='; V.bridge?.(b); } }
}
function los(x, y, x2, y2) { const d = Math.hypot(x2 - x, y2 - y), n = Math.ceil(d / 16); for (let i = 1; i < n; i++) if (stops(tile(x + (x2 - x) * i / n, y + (y2 - y) * i / n))) return false; return true; }
function unstick(p) {
  const R = p.def?.r || 24;
  for (let it = 0; it < 2; it++) {
    const c0 = Math.floor((p.x - R) / T), c1 = Math.floor((p.x + R) / T), r0 = Math.floor((p.y - R) / T), r1 = Math.floor((p.y + R) / T);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      if (!(r < 0 || c < 0 || r >= GH || c >= GW) && !solid(G.g[r][c])) continue;
      const nx = clamp(p.x, c * T, c * T + T), ny = clamp(p.y, r * T, r * T + T), dx = p.x - nx, dy = p.y - ny, d = Math.hypot(dx, dy);
      if (d >= R) continue;
      if (d > .01) { p.x = nx + dx / d * R; p.y = ny + dy / d * R; } else p.y += 4;
    }
  }
  p.x = clamp(p.x, R, WW - R); p.y = clamp(p.y, R, WH - R);
}
// a hull is two circles, one at each end, so it is longer than it is wide and still fits through every one-tile gap at any angle.
// It is moved out of whatever it touches; what comes back is the direction it was pushed in
function hullHit(p, sol = solid) {
  const o = p.def.ship ? p.def.hl - p.def.hwid : 12, R = p.def.ship ? p.def.hwid : 20, c = Math.cos(p.h), s = Math.sin(p.h), ends = p.def.ship ? [o, o * .5, 0, -o * .5, -o] : [o, -o]; let nx = 0, ny = 0, tw = 0;
  for (let it = 0; it < 2; it++) for (const e of ends) { const X = p.x + c * e, Y = p.y + s * e, c0 = Math.floor((X - R) / T), c1 = Math.floor((X + R) / T), r0 = Math.floor((Y - R) / T), r1 = Math.floor((Y + R) / T); let best = 0, bx = 0, by = 0;
    for (let r = r0; r <= r1; r++) for (let q = c0; q <= c1; q++) { if (!(r < 0 || q < 0 || r >= GH || q >= GW) && !sol(G.g[r][q])) continue; const dx = X - clamp(X, q * T, q * T + T), dy = Y - clamp(Y, r * T, r * T + T), d = Math.hypot(dx, dy); if (d >= R) continue; const k = R - d; if (d < .01) { if (k > best) { best = k; bx = 0; by = 4 / k; } } else if (k > best) { best = k; bx = dx / d; by = dy / d; } }
    if (best) { const k = Math.min(best, 6); p.x += bx * k; p.y += by * k; nx += bx * k; ny += by * k; tw += (c * by - s * bx) * Math.sign(e) * k; } }
  const R2 = R + 1; p.x = clamp(p.x, R2, WW - R2); p.y = clamp(p.y, R2, WH - R2); const l = Math.hypot(nx, ny); return l > .001 ? [nx / l, ny / l, tw] : null;
}
// how far apart two hulls are: below zero they overlap. Gives the gap and the direction from q to p
const ends2 = p => { const R = p.def.r || (p.def.ship ? p.def.hwid : Math.max(14, p.def.hwid)), o = p.def.inf ? 0 : Math.max(0, p.def.hl - R), c = Math.cos(p.h) * o, s = Math.sin(p.h) * o; return [R, !o ? [[p.x, p.y]] : p.def.ship ? [1, .6, .2, -.2, -.6, -1].map(k => [p.x + c * k, p.y + s * k]) : [[p.x + c, p.y + s], [p.x, p.y], [p.x - c, p.y - s]]]; };
function gapTo(p, q) { const [R1, A] = ends2(p), [R2, B] = ends2(q); let b = 1e9, nx = 0, ny = 0; for (const [x, y] of A) for (const [X, Y] of B) { const dx = x - X, dy = y - Y, d = Math.hypot(dx, dy); if (d - R1 - R2 < b) { b = d - R1 - R2; nx = dx / (d || 1); ny = dy / (d || 1); } } return [b, nx, ny]; }
// hulls push each other apart, the lighter one more
function shove(p, top = 8) { let nx = 0, ny = 0; const len = p.def.hl + 4; for (const q of G.P) if (q !== p && !q.dead && !q.def.air && !(q.def.inf && !q.def.truck) && Math.abs(q.x - p.x) < len + q.def.hl && Math.abs(q.y - p.y) < len + q.def.hl) { const [g, x, y] = gapTo(p, q); if (g < 0) { const k = Math.min(top, -g) * clamp(q.def.mass / (q.def.mass + p.def.mass), .25, .75) * 1.2; p.x += x * k; p.y += y * k; nx += x * k; ny += y * k; } } const l = Math.hypot(nx, ny); return l > .001 ? [nx / l, ny / l, 0] : null; }
// against a wall the hull keeps the speed that points along it, and the wall turns the nose while the engine pulls. Returns the new forward speed
function slide(p, n, f, thr, dt, hr) { const c = Math.cos(p.h), s = Math.sin(p.h), sg = f < 0 || !f && thr < 0 ? -1 : 1, into = -(c * n[0] + s * n[1]) * sg; if (into <= .04) return f; const cr = c * n[1] - s * n[0]; if (thr && into < .97) p.h += Math.sign(cr) * sg * hr * (.25 + .5 * into) * Math.min(1, Math.abs(f) / 30 + .3) * dt; const cap = p.def.sp * Math.max(.0, Math.sqrt(Math.max(0, 1 - into * into))); return Math.abs(f) > cap ? f + clamp(sg * cap - f, -900 * dt, 900 * dt) : f; }
// Tanks only roll along their hull: they turn on their tracks, build up speed and brake
function wheels(p, I, dt) {
  const D = p.def; let c = Math.cos(p.h), s = Math.sin(p.h), f = p.vx * c + p.vy * s, side = p.vy * c - p.vx * s, thr = 0, want = 0;
  if (I.tank) { thr = I.thr; want = I.str; }
  else { // point where to go: it drives there in a curve, and backs out by itself when its nose is stuck
    const l = Math.min(1, Math.hypot(I.mx || 0, I.my || 0)); if (l > .15) { let e = angd(p.h, Math.atan2(I.my, I.mx)); if (Math.abs(e) > 2.5) { p.ts ||= e < 0 ? -1 : 1; e = Math.abs(e) * p.ts; } else p.ts = 0; want = clamp(e * 2.4, -1, 1); thr = l * (Math.abs(e) > 1.1 ? .62 : 1); if (p.bk0 > 0) { p.bk0 -= dt; thr = -.8; want = -want || .6; } else if (Math.abs(f) < 9 && (p.bot || Math.abs(e) > .35)) { if ((p.stk = (p.stk || 0) + dt) > .55) { p.stk = 0; p.bk0 = .75; } } else p.stk = 0; } else { p.stk = p.bk0 = 0; p.ts = 0; }
  }
  p.str = (p.str || 0) + clamp(want - (p.str || 0), -dt * 5.5, dt * 5.5);
  const top = D.sp * (thr < 0 ? .5 : 1) * (p.fx.slow > 0 ? .55 : 1) * (1 - .16 * Math.abs(p.str)), go = thr * top, br = go * f < 0 || Math.abs(go) < Math.abs(f), a = (br ? (thr ? 340 : 105) : 150 * (1.15 - .6 * Math.abs(f) / D.sp)) * dt; f += clamp(go - f, -a, a);
  p.h += f * p.str / (31 + f * f / 330) * dt; side *= Math.max(0, 1 - dt * 6.5); c = Math.cos(p.h); s = Math.sin(p.h); side -= f * p.str * dt * .55 * Math.min(1, Math.abs(f) / 90);
  p.vx = c * f - s * side; p.vy = s * f + c * side; p.dir = thr > .15 ? 1 : thr < -.15 ? -1 : 0; const x0 = p.x, y0 = p.y; p.x += p.vx * dt; p.y += p.vy * dt;
  for (const n of [shove(p), hullHit(p)]) if (n) { f = slide(p, n, f, thr, dt, 1.6); p.vx = Math.cos(p.h) * f; p.vy = Math.sin(p.h) * f; }
}
// a ship gathers way slowly, answers its rudder only while it moves, and swings its stern out in a turn
// a long hull against the shore: it is eased out of the bank and turned by it, the way a boat glances off a quay. Never more than a small step at a time
function hullSea(p, dt) {
  const D = p.def, R = D.hwid * .9, o = D.hl * .97 - R, J = D.hl * D.hl * .42, M9 = 150 * dt; let nx = 0, ny = 0, left = M9, turn = .9 * dt;
  for (let it = 0; it < 6 && left > .01; it++) { const c = Math.cos(p.h), s = Math.sin(p.h); let best = .02, bx = 0, by = 0, lv = 0;
    for (let q = -4; q <= 4; q++) { const e = q / 4 * o, X = p.x + c * e, Y = p.y + s * e; const c0 = Math.floor((X - R) / T), c1 = Math.floor((X + R) / T), r0 = Math.floor((Y - R) / T), r1 = Math.floor((Y + R) / T);
      for (let r = r0; r <= r1; r++) for (let k = c0; k <= c1; k++) { const out = r < 0 || k < 0 || r >= GH || k >= GW; if (!out && !wet(G.g[r][k])) continue; let dx = X - clamp(X, k * T, k * T + T), dy = Y - clamp(Y, r * T, r * T + T), d = Math.hypot(dx, dy); if (d >= R) continue;
        if (d < .01) { /* the middle of this part is on land: leave by the nearest side that has water */ let b = 1e9; for (const [ax, ay, w] of [[-1, 0, X - k * T], [1, 0, k * T + T - X], [0, -1, Y - r * T], [0, 1, r * T + T - Y]]) { const t = G.g[r + ay]?.[k + ax]; const v = w + (t !== undefined && !wet(t) ? 0 : 400); if (v < b) { b = v; dx = ax; dy = ay; } } d = -Math.min(b, 60); } else { dx /= d; dy /= d; }
        const dp = R - d; if (dp > best) { best = dp; bx = dx; by = dy; lv = c * e * dy - s * e * dx; } } }
    if (best <= .02) break; const m = Math.min(left, best / (1 + lv * lv / J)), a = clamp(lv * m / J, -turn, turn); p.x += bx * m; p.y += by * m; p.h += a; turn -= Math.abs(a); left -= m; nx += bx * m; ny += by * m; }
  p.x = clamp(p.x, R, WW - R); p.y = clamp(p.y, R, WH - R); const l = Math.hypot(nx, ny); return l > .001 ? [nx / l, ny / l] : null;
}
function sail(p, I, dt) {
  const D = p.def, sl = p.fx.slow > 0; let thr = 0, want = 0, c = Math.cos(p.h), s = Math.sin(p.h), f = p.vx * c + p.vy * s, side = p.vy * c - p.vx * s;
  if (I.tank) { thr = I.thr; want = I.str * (f < -6 ? -1 : 1); }
  else { const l = Math.min(1, Math.hypot(I.mx || 0, I.my || 0)); if (l > .15) { const e = angd(p.h, Math.atan2(I.my, I.mx)); want = clamp(e * 2.2, -1, 1); thr = l * (Math.abs(e) > 1.5 ? .55 : 1); } }
  p.rud = (p.rud || 0) + clamp(want - (p.rud || 0), -dt * 2.6, dt * 2.6);
  const top = D.sp * (thr < 0 ? .5 : 1) * (p.fx.turbo > 0 ? 1.45 : 1) * (sl ? .55 : 1) * (p.fx.flood > 0 ? .72 : 1) * (1 - .22 * Math.abs(p.rud)), go = thr * top, a = (go * f < 0 ? D.sp * .75 : Math.abs(go) < Math.abs(f) ? D.sp * .28 : D.sp * .5) * dt; f += clamp(go - f, -a, a);
  p.h += p.rud * D.hr * (sl ? .6 : 1) * clamp(.42 + Math.abs(f) / D.sp, 0, 1) * dt; c = Math.cos(p.h); s = Math.sin(p.h); side = side * Math.max(0, 1 - dt * 2.4) - f * p.rud * D.hr * dt * .5;
  p.vx = c * f - s * side; p.vy = s * f + c * side; p.dir = thr > .15 ? 1 : thr < -.15 ? -1 : 0; p.x += p.vx * dt; p.y += p.vy * dt;
  { const n = shove(p, 1.4); if (n) f = slide(p, n, f, thr, dt, D.hr * .8); }
  const n = hullSea(p, dt); if (n) { const into = -(Math.cos(p.h) * n[0] + Math.sin(p.h) * n[1]) * (f < 0 ? -1 : 1); if (Math.abs(f) > 30 && into > .3 && (p.bmp || 0) < G.tm) { p.bmp = G.tm + 1.2; fxEv('ram', p.x - n[0] * D.hwid, p.y - n[1] * D.hwid); } if (into > .03) { const cap = D.sp * Math.sqrt(Math.max(0, 1 - into * into)) * (into > .9 ? .4 : 1); if (Math.abs(f) > cap) f += clamp(Math.sign(f) * cap - f, -260 * dt, 260 * dt); } side *= .5; }
  // pushing against a bank and going nowhere: the bow swings by itself towards open water. Only a turn, the ship is never moved
  const pull = Math.abs(thr) > .2; p.jam = n && pull && Math.abs(f) < D.sp * .3 ? Math.min(3, (p.jam || 0) + dt) : Math.max(0, (p.jam || 0) - dt * 1.5); if (p.jam > .45) { const g = thr < 0 ? Math.PI : 0; let ba = 0, bo = -1; for (let i = 0; i < 13; i++) { const o = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .26, A = p.h + o; let q = 0; for (const [e, w] of [[1, g ? .5 : 1.4], [-1, g ? 1.4 : .5]]) for (let d = 24; d < D.hl + 80; d += 18) { if (!isSea(p.x + Math.cos(A) * d * e, p.y + Math.sin(A) * d * e)) break; q += w; } q -= Math.abs(o) * 1.2 - (Math.sign(o) === Math.sign(p.rud * (g ? -1 : 1)) && Math.abs(p.rud) > .3 ? 1.5 : 0); if (q > bo) { bo = q; ba = o; } } p.h += clamp(ba, -.75 * dt, .75 * dt); }
  c = Math.cos(p.h); s = Math.sin(p.h); p.vx = c * f - s * side; p.vy = s * f + c * side;
}
function drive(p, I, dt) {
  if (p.def.air) { // aircraft never stop: they bank towards where they are pointed and turn back at the edge
    // A and D turn, W opens the throttle, S slows right down; slower turns tighter and shoots straighter, but is easier to hit
    const e0 = 70, out = p.x < e0 - AX || p.y < e0 - AY || p.x > WW + AX - e0 || p.y > WH + AY - e0, wh = I.tank, go = Math.hypot(I.mx || 0, I.my || 0) > .2, wo = Math.atan2(WH / 2 - p.y, WW / 2 - p.x), w = out && Math.abs(angd(p.h, wo)) > .9 ? wo : null, k = wh ? I.thr > 0 ? 1.18 : I.thr < 0 ? .4 : .78 : go ? 1.08 : .4, v = p.def.sp * k * (p.fx.turbo > 0 ? 1.4 : 1); p.v = p.v || p.def.sp;
    const slowT = 1 + .4 * clamp(1 - p.v / p.def.sp, 0, 1), want = w !== null ? clamp(angd(p.h, w) * 3.5, -1, 1) * 1.500 : wh ? I.str : go ? clamp(angd(p.h, Math.atan2(I.my, I.mx)) * 3.5, -1, 1) : 0; p.tr = (p.tr || 0) + (want - (p.tr || 0)) * Math.min(1, dt * 7); p.h += p.tr * p.def.hr * slowT * dt; p.v += (v - p.v) * Math.min(1, dt * (k < .6 ? 2.600 : 1.800));
    p.vx = Math.cos(p.h) * p.v; p.vy = Math.sin(p.h) * p.v; p.x = clamp(p.x + p.vx * dt, 6 - AX, WW + AX - 6); p.y = clamp(p.y + p.vy * dt, 6 - AY, WH + AY - 6); p.dir = 0; return;
  }
  if (p.def.inf && !p.def.truck) { // a soldier runs any way and faces where he aims
    let mx = I.mx, my = I.my; const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; } const sp = p.def.sp * (p.fx.turbo > 0 ? 1.7 : 1), k = Math.min(1, dt * 11); p.vx += (mx * sp - p.vx) * k; p.vy += (my * sp - p.vy) * k; p.x += p.vx * dt; p.y += p.vy * dt; p.h += angd(p.h, p.a) * Math.min(1, dt * 12); p.dir = 0;
    for (const q of G.P) if (q !== p && !q.dead && !q.def.air) { const [g, x, y] = gapTo(p, q); if (g < 0) { p.x += x * Math.min(6, -g); p.y += y * Math.min(6, -g); } } unstick(p); return;
  }
  if (p.def.truck) return wheels(p, I, dt); if (p.def.ship) return sail(p, I, dt);
  const D = p.def, hurtTrack = p.fx.slow > 0; let thr = 0, turn = 0;
  if (I.tank) { thr = I.thr; turn = I.str * (thr < 0 ? -1 : 1); }
  else { const l = Math.min(1, Math.hypot(I.mx, I.my)); if (l > .15) { const w = Math.atan2(I.my, I.mx), e = angd(p.h, w); p.bkw = Math.abs(e) > (p.bkw ? 1.75 : 2.3); const e2 = p.bkw ? angd(p.h, w + Math.PI) : e, c = Math.cos(e2); turn = clamp(e2 * 3.5, -1, 1); thr = (p.bkw ? -1 : 1) * l * clamp((c - .1) / .6, 0, 1); } else p.bkw = false; }
  let top = D.sp * (thr < 0 ? .62 : 1) * (p.fx.turbo > 0 ? 1.6 : 1) * (hurtTrack ? .5 : 1), pull = D.sp * 1.15; if (p.fx.dash > 0) { thr = 1; top = 250; pull = 900; }
  p.tw = (p.tw || 0) + (turn - (p.tw || 0)) * Math.min(1, dt * 13); /* tracks take a moment to bite, so turns start and stop softly */
  let c = Math.cos(p.h), s = Math.sin(p.h), f = p.vx * c + p.vy * s, side = (p.vy * c - p.vx * s) * Math.max(0, 1 - dt * 7); const want = thr * top, a = pull * (Math.abs(want) < Math.abs(f) || want * f < 0 ? 2 : 1) * dt; f += clamp(want - f, -a, a);
  p.h += p.tw * D.hr * (hurtTrack ? .5 : 1) * dt; c = Math.cos(p.h); s = Math.sin(p.h); p.vx = c * f - s * side; p.vy = s * f + c * side; p.dir = thr > .15 ? 1 : thr < -.15 ? -1 : 0;
  p.x += p.vx * dt; p.y += p.vy * dt;
  for (const n of [shove(p), hullHit(p)]) if (n) { f = slide(p, n, f, thr, dt, D.hr); p.vx = Math.cos(p.h) * f; p.vy = Math.sin(p.h) * f; }
}
function newRound() { // everyone back to their side with full health
  G.rn++; G.rdT = 0; G.t = 120; G.cd = 3.4; G.B = []; G.M = []; G.T = []; G.arty = []; for (const p of G.P) { spawn(p); p.cd = Math.min(p.cd, 2); p.inp.f = false; p.pin = null; } for (const s of G.S) { placeSquad(s); s.in = G.P[s.o].d0 ? 1 : 0; } for (const t of G.A) { t.hp = t.max; t.men = [100, 100]; t.tgt = 0; } for (const h of G.pick) h.up = true;
}
const HALF = 400, late = () => !!G && !G.menu && !G.F && !G.K && G.t < 32 && G.cd <= 0 && !(G.rdT > 0);
function lastStand(dt) { if (!late()) return; for (const p of G.P) if (!p.dead && Math.abs(p.x - WW / 2) > HALF + 20 && G.t < 27) { p.st = (p.st || 0) + dt; if (p.st > .5) { p.st = 0; p.fx.prot = 0; hurt(p, p.max * (p.def.air ? .045 : .03), p.i); } } }
function rounds(dt) { // true when the simulation should stop here
  if (G.rdT > 0) { if ((G.rdT -= dt) > 0) return false; if (Math.max(...G.sc) >= ROUNDS) { G.over = G.sc[0] > G.sc[1] ? 0 : 1; return true; } newRound(); return true; }
  const n = [0, 1].map(t => G.P.filter(p => p.team === t && !p.dead).length), h = [0, 1].map(t => G.P.reduce((s, p) => s + (p.team === t && !p.dead ? p.hp / p.max : 0), 0));
  if (n[0] && n[1] && G.t > 0) return false; G.rw = !n[0] && !n[1] ? -1 : !n[1] ? 0 : !n[0] ? 1 : Math.abs(h[0] - h[1]) < .02 ? -1 : h[0] > h[1] ? 0 : 1; if (G.rw >= 0) G.sc[G.rw]++; G.rdT = 2.8; G.t = Math.max(0, G.t); return false;
}
function flags(dt) { // stand by a flag to turn it; every flag held fills the bar, the middle one counts double
  for (const f of G.F) {
    const w = [0, 0, 0, 0]; for (const p of G.P) if (!p.dead && (p.def.air || !f.sea === !p.def.ship) && Math.hypot(p.x - f.x, p.y - f.y) < (p.def.air ? AIRR : f.sea ? 190 : FLAGR)) p.def.air ? (w[p.team + 2] = .75) : w[p.team] += 1; for (const s of G.S) if (alive(s) && Math.hypot(s.x - f.x, s.y - f.y) < FLAGR) w[s.team] += .5;
    for (const t of [0, 1]) if (w[t + 2] && !w[1 - t]) w[t] = Math.max(w[t], w[t + 2]);
    f.w = w[0] && w[1] ? 3 : w[0] ? 1 : w[1] ? 2 : 0; const home = f.o < 0 ? 0 : f.o ? 1 : -1;
    if (f.w === 1 || f.w === 2) { const d = f.w === 2 ? 1 : -1, t = f.w - 1; f.v = clamp(f.v + d * dt * .3 * Math.min(2, w[t]), -1, 1); if (f.o >= 0 && f.o !== t && f.v * d >= 0) { f.o = -1; fxEv('flag', f.x, f.y, -1); } if (f.o < 0 && f.v * d >= 1) { f.o = t; fxEv('flag', f.x, f.y, t); } }
    else if (!f.w) f.v += clamp(home - f.v, -dt * .12, dt * .12);
    if (f.o >= 0) G.sc[f.o] = Math.min(100, G.sc[f.o] + dt * .14 * (f.sea ? G.m.mode === 1 ? 4 : 2 : f.mid ? 3.4 : 2));
  }
  if (Math.max(...G.sc) >= 100) G.over = G.sc[0] >= G.sc[1] ? 0 : 1;
}
// the flag worth going to: close ones first, and those that are not safely ours
function flagFor(x, y, team, sea) { let q = null, b = 1e9; for (const f of G.F) { if (!f.sea !== !sea) continue; const own = f.o === team, safe = own && Math.abs(f.v) > .98; if (safe) continue; const d = Math.hypot(f.x - x, f.y - y) * (f.mid ? .7 : own ? .8 : 1); if (d < b) { b = d; q = f; } } return q; }
function spawn(p) {
  const same = G.P.filter(q => q.team === p.team), i = same.indexOf(p), row = [[7], [4, 10], [4, 7, 10], [3, 6, 8, 11], [2, 5, 7, 9, 12]][same.length - 1][i];
  p.x = (p.team ? GW - 1.5 : 1.5) * T; p.y = p.sy = (row + .5) * T; if (p.def.ship) { const sh = same.filter(q => q.def.ship), n = sh.indexOf(p); p.x = p.team ? WW - 40 - p.def.hl : 40 + p.def.hl; p.y = LY + [[2.5], [1.7, 3.5], [1.2, 2.5, 3.8], [1.5, 3.4, 1.5, 3.4], [1.2, 2.5, 3.8, 1.8, 3.2]][sh.length - 1][n] * T; if (sh.length > 3 && n > (sh.length > 4 ? 2 : 1)) p.x += p.team ? -300 : 300; } if (p.def.air) p.x = p.team ? WW + HOMEX - 160 : 160 - HOMEX; p.h = p.a = p.team ? Math.PI : 0; p.vx = p.vy = 0;
  p.hp = p.max; p.dead = false; p.fixd = p.offT = 0; p.fo = 0; p.fx = {}; p.fx.prot = G.F || G.K ? 4 : 2; p.pt0 = 1; if (p.d0) { p.tk = null; p.fx.drive = 1e9; setMot(p); } p.rl = 0; p.sh = 0; p.rv++; p.rx = p.x; p.ry = p.y;
}

/* match set-up. m = {id, mode, map, h, s:[{p?,b?,n,t,l,g}]}; net = {room, me} or null; ctrl = seats driven here */
function withAmmo(d, a) { const A = AMMO[a] || AMMO[0]; return { ...d, pen: d.pen * A.pen, dm: d.dm * A.dm, v: d.v * A.v, rl: d.rl * A.rl }; }
const round = b => !b.sq && b.w === G.P[b.o]?.ti ? AMMO[G.P[b.o].am] || AMMO[0] : AMMO[0]; // what this shell is made of
function startMatch(m, net, ctrl, done) {
  m.kd = kdOf(m.kd, m.mode); const df = sideOf(m.id), b = buildMap(m.map, m.kd, df);
  G = { m, ...b, P: [], B: [], M: [], ev: [], kf: [], seen: 0, ks: 0, sc: [0, 0], F: m.kd === 'f' ? mkFlags() : null, K: m.kd === 'd' ? { base: 1, team: df, x: df ? WW - KX : KX, y: LY / 2, rx: df ? WW - KX : KX, ry: LY / 2, vx: 0, vy: 0, h: df ? Math.PI : 0, hp: KHP, max: KHP, fx: {}, def: KDEF, i: 320 } : null, df, pr: m.kd === 'd' ? PREP : 0, rn: 1, rdT: 0, rw: -1, t: m.kd === 'f' ? 300 : m.kd === 'd' ? 210 : 120, cd: 3.4, over: -1, bid: 1, n: 0, net, ctrl, done, host: true, epoch: 1, last: performance.now(), snapAt: performance.now(), got: false, arty: [], ended: 0, duo: ctrl.length > 1, seq: 0, sendAt: 0, abn: {}, tm: 0 };
  const PW = m.s.map(s => { const D = defOf(s.t, s.u, s.e), B = TANKS[s.t], A = AMMO[s.a | 0] || AMMO[0], L = lvMul(s.l); return Math.pow(1.21, Math.min(12, B.need - 1)) * L * L * (D.hp / B.hp) * (D.dm / B.dm) * (B.rl / D.rl) * A.dm / A.rl; }), AVG = Math.exp(PW.reduce((a, v) => a + Math.log(v), 0) / PW.length), EV = window.FAIR ?? .8;
  G.P = m.s.map((s, i) => { const fair = Math.pow(AVG / PW[i], EV / 2); const def = withAmmo(defOf(s.t, s.u, s.e), s.a); const bk = s.b ? Math.pow(clamp((num(s.r, 20) - 1) / 19, 0, 1), .9) : 1; def.tv *= .55 + .45 * bk; if (fair > 1) def.pen *= Math.pow(fair, .7); return { i, bk, u: s.u, gr: okGear(typeof s.e === 'string' ? s.e : ''), sk: s.s | 0, am: s.a | 0, face: s.f || `art/a_${clamp(s.v | 0, 0, 7)}.webp`, team: s.g, name: s.n, def, lvl: s.l, fair, mul: lvMul(s.l) * (.5 + .5 * bk) * fair, peer: s.p || null, bot: !!s.b, max: Math.round(def.hp * lvMul(s.l) * (.75 + .25 * bk) * fair), fx: {}, cd: 2, rv: 0, k: 0, d: 0, dm: 0, roll: 0, kick: 0, abSeen: 0, inp: { mx: 0, my: 0, f: false }, ai: { t: 0, s: 1, st: 0 }, ti: s.t, ad: 300, ta: 0 }; });
  G.P.forEach(motor); G.P.forEach(spawn); mkSquads(); mkBase(); G.sel = null; G.ord = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; sqHud(); mkAA();
  if (net) { G.host = m.s[m.h].p === net.me; G.wait = true; }
  G.touch = matchMedia('(pointer:coarse)').matches; $('battle').hidden = false; V.build(); $('feed').textContent = ''; hudInit(); $('abil').hidden = false; document.body.className = 'fight';
  { const A = me().def.ab; $('abil').querySelector('span').innerHTML = abPic(me().def); $('abtip').innerHTML = `<b>${esc(A[1])}</b>${esc(A[2])}<small>Ready again after ${A[3]} s</small>`; $('abtip').className = 'on'; clearTimeout(startMatch.tp); startMatch.tp = setTimeout(() => $('abtip').className = '', 7000); } $('shi').innerHTML = firePic(me().def); keys.clear(); mouse.down = false; sticks.clear();
  MUS.play('battle'); cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
}
function stopMatch() { PING.clear(); clearTimeout(startMatch.tp); cancelAnimationFrame(raf); const g = G; if (g) V.clear(); G = null; $('battle').hidden = true; document.body.className = ''; g?.net?.room.leave?.().catch?.(() => { }); }
const me = () => G.P[G.ctrl[0]];

/* the truck: both squads ride in the back until the driver sends everybody out */
const onTruck = p => p.fx.drive > 0 && !p.dead, inTruck = s => !!s.in && !!G.P[s.o]?.d0 && onTruck(G.P[s.o]);
function setMot(p) { p.def = p.fx.drive > 0 ? p.dT : p.d0; }
function motor(p) { if (p.def.inf !== 'truck') return; p.d0 = p.def; p.dT = { ...p.def, truck: 1, hl: 33, hwid: 13, r: 21, sp: 152 * p.def.kmh / 28, kmh: 80, hr: 2.1, mass: 2.6, rl: p.def.rl * .36, dm: Math.round(p.def.dm * .72), pen: p.def.pen * 1.45, cal: 12.7, rng: 450, tv: 7 }; p.fx.drive = 1e9; setMot(p); }
function hopOff(p, broken) {
  const c = Math.cos(p.h), n = Math.sin(p.h); p.fx.drive = 0; p.tk = broken ? null : { x: p.x, y: p.y, h: p.h }; setMot(p); for (const s of G.S) if (s.o === p.i && s.in) { s.in = 0; const e = s.k > 1 ? 0 : s.k ? 1 : -1, bk = e ? 14 : 66; [s.x, s.y] = free(p.x - c * bk - n * e * 44, p.y - n * bk + c * e * 44); s.h = p.h + e * 1.2; s.hold = 0; s.go = null; s.wp = null; s.hu = .4; s.sc = 0; }
  if (!p.dead) { [p.x, p.y] = free(p.x + c * 14 - n * 27, p.y + n * 14 + c * 27); p.vx = p.vy = 0; } fxEv(broken ? 'tbreak' : 'hop', p.tk?.x ?? p.x, p.tk?.y ?? p.y);
}
function hopOn(p) { const t = p.tk; if (t) { p.x = t.x; p.y = t.y; p.h = t.h; } p.tk = null; p.fx.drive = 1e9; p.vx = p.vy = 0; setMot(p); unstick(p); for (const s of G.S) if (s.o === p.i && alive(s) && Math.hypot(s.x - p.x, s.y - p.y) < 260) s.in = 1; fxEv('hopon', p.x, p.y); }
const MEDR = 150, medics = () => { const L = []; for (const s of G.S) if (rolesOf(s)[1] === 'medic' && s.hp[1] > 0 && !inTruck(s)) { const m = men(s).find(m => m[2] === 1); if (m) L.push([m[0], m[1], s.team]); } return L; };
function heals(dt) { // every friend inside a medic's ring gets better; two rings do not add up
  const L = medics(); if (!L.length) return; const by = (x, y, t) => L.some(m => m[2] === t && Math.hypot(m[0] - x, m[1] - y) < MEDR);
  for (const p of G.P) if (!p.dead && !p.def.air && p.hp < p.max && by(p.x, p.y, p.team)) p.hp = Math.min(p.max, p.hp + p.max * .045 * dt); for (const s of G.S) if (alive(s) && !inTruck(s)) for (const [x, y, i] of men(s)) if (s.hp[i] < 100 && by(x, y, s.team)) s.hp[i] = Math.min(100, s.hp[i] + 14 * dt);
}
/* host simulation */
function fxEv(k, x, y, x2 = 0, y2 = 0) { G.ev.push([++G.n, k, x | 0, y | 0, x2 | 0, y2 | 0]); if (G.ev.length > 14) G.ev.shift(); G.seen = G.n; playFx(k, x, y, x2, y2); }
function hurt(p, d, by) {
  if (p.dead || p.fx.prot > 0 || G.over >= 0 || G.rdT > 0 || frozen(p)) return;
  { const o = G.P[by]; if (o && o !== p) { if (o.def.ship) d *= p.def.ship ? .85 : p.def.air ? .85 : G.K && o.team === G.df ? .95 : .47; else if (p.def.ship) d *= o.def.air ? .58 : o.def.inf ? .6 : 1.02; } } /* ships have the reach, so the shore gets the harder punch */
  if (p.def.ship && by !== p.i) { p.lby = by; p.hitA = G.t2; } if (p.fx.shield > 0 && d > 20) { p.sh = (p.sh || 1) - 1; if (p.sh <= 0) p.fx.shield = 0; fxEv('block', p.x, p.y); return; }
  if (p.def.air) d *= clamp(1.500 - .5 * (p.v || p.def.sp) / p.def.sp, .85, 1.300);
  if (p.fx.brace > 0 && by !== p.i) { if (p.def.ab[0] === 'fort') { const o = G.P[by]; if (o && o !== p && !o.dead && !(o.fx.brace > 0)) hurt(o, d * .25, p.i); d *= .3; } else d *= .4; }
  d = Math.min(d, p.hp); if (d <= 0) return; p.hp -= d; const o = G.P[by]; if (o && o.team !== p.team) o.dm += d;
  showHurt(p, d); if (p.def.truck && p.hp > .5 && p.hp < p.max * .25) { hopOff(p, 1); p.cd = 18; }
  if (p.hp <= .5) {
    if (p.def.truck) hopOff(p, 1);
    p.hp = 0; p.dead = true; p.fx.drive = 0; p.tk = null; p.resp = G.F ? 4 : G.K ? p.team === G.df ? 7 : 5 : 90; p.d++; if (o && o !== p) o.k++; G.kf.push([++G.n, by, p.i]); if (G.kf.length > 3) G.kf.shift();
    feed(by, p.i); G.ks = G.n; showDeath(p);
  }
}
const sideD = (q, x, y) => { const c = Math.cos(q.h), s = Math.sin(q.h), a = (x - q.x) * c + (y - q.y) * s, b = -(x - q.x) * s + (y - q.y) * c; return Math.hypot(Math.max(0, Math.abs(a) - q.def.hl), Math.max(0, Math.abs(b) - q.def.hwid)); };
function splash(x, y, r, d, o, skip) {
  if (G.K && o.team !== G.df && Math.hypot(Math.max(0, Math.abs(x - G.K.x) - KDEF.hl), Math.max(0, Math.abs(y - G.K.y) - KDEF.hwid)) < r * .7) hurtK(d * .7, o.i);
  for (const t of G.A) if (t.team !== o.team && t.hp > 0) { const k = Math.hypot(t.x - x, t.y - y); if (k < r + 14) { hurtAA(t, d * .8); t.men.forEach((h, i) => { if (h > 0) t.men[i] = Math.max(0, h - d * .8); }); } }
  for (const q of G.P) if (!q.dead && !q.def.air && q.team !== o.team && q !== skip) { const k = q.def.ship ? sideD(q, x, y) : Math.hypot(q.x - x, q.y - y); if (k < r + R) hurt(q, d * (1 - .5 * k / (r + R)), o.i); }
  for (const t of [...G.T]) if (t.team !== o.team && Math.hypot(t.x - x, t.y - y) < r + 10) hurtT(t, d);
  for (const q of G.S) if (q.team !== o.team) men(q).forEach(([mx, my, i]) => { const k = Math.hypot(mx - x, my - y); if (k < r) hurtMan(q, i, d * (1 - .6 * k / r)); });
  for (const c of G.crates) if (c.up && Math.hypot((c.c + .5) * T - x, (c.r + .5) * T - y) < r * .8) fell(c, Math.atan2((c.r + .5) * T - y, (c.c + .5) * T - x));
}
function fell(c, a) { if (!c.up) return; c.up = false; c.a = a; G.g[c.r][c.c] = '.'; fxEv('tree', (c.c + .5) * T, (c.r + .5) * T, Math.round(a * 100)); }
const treeAt = (x, y) => { const c = Math.floor(x / T), r = Math.floor(y / T); return G.crates.find(k => k.up && k.r === r && k.c === c); };
// a pine only stops things near its trunk, so shells can slip past the edge of its tile
const trunk = (x, y) => { if (x < 0 || y < 0 || x > WW || y > WH) return true; const t = tile(x, y); if (t === '#' || t === 'H') return true; if (t !== 'B') return false; return Math.hypot(x - (Math.floor(x / T) + .5) * T, y - (Math.floor(y / T) + .5) * T) < 13; };
function shoot(p, w, a, o = {}) { const W = WP[w], m = p.def.hl + 16, b = { id: G.bid++, x: p.x + Math.cos(a) * m, y: p.y + Math.sin(a) * m, x0: p.x, y0: p.y, a, w, o: p.i, l: W.l / (w === p.ti ? (AMMO[p.am] || AMMO[0]).v : 1), pen: (w < NT ? p.def.pen : 40) * (o.ap ? 1.55 : 1), d: (w < NT ? p.def.dm : W.d) * (o.ap ? 1.15 : 1), rc: 0, hit: null }; if (trunk(b.x, b.y)) { b.x = p.x; b.y = p.y; } G.B.push(b); if (G.B.length > 80) G.B.shift(); return b; }
// soldiers and aircraft shoot up at an enemy aircraft when one is in their line of fire
function skyAim(p, a) { const tk = !p.def.inf && !p.def.air || !!p.def.truck; let q = null, b = tk ? p.def.rng + 110 : 700; for (const f of G.P) if (f.def.air && f.team !== p.team && !f.dead && !hidden(f, p.team)) { const d = Math.hypot(f.x - p.x, f.y - p.y), t = d / p.def.v; if (p.def.air && Math.abs(d - (p.ad ?? d)) > 140) continue; if (tk && Math.abs(Math.hypot(f.x + f.vx * t - p.x, f.y + f.vy * t - p.y) - (p.ad ?? d)) > 75) continue; const w = Math.atan2(f.y + f.vy * t - p.y, f.x + f.vx * t - p.x); if (d < b && Math.min(Math.abs(angd(a, w)), Math.abs(angd(a, Math.atan2(f.y - p.y, f.x - p.x)))) < Math.max(.12, 36 / d)) { b = d; q = f; } } return q; }
// how far a player's shot goes: to the aimed spot, never past the gun's range, and into the hull of an enemy standing right there
function reach(p, ad, a) { const top = p.def.rng * (p.fx.pierce > 0 && p.def.ab[0] === 'rail' ? 2 : 1), at = clamp(ad || top, p.def.hl + 24, top), x = p.x + Math.cos(a) * (at + 26), y = p.y + Math.sin(a) * (at + 26); for (const q of [...G.P, ...X3()]) if (q.team !== p.team && !q.dead && q.hp > 0 && !q.def.air && meet(p.x, p.y, x, y, q)) return at + 34; return at; }
// which guns can bear on a direction: the towers in the middle of the ship are in the way of the rest
const bears = (p, a) => p.def.sal.filter(t => Math.abs(angd(p.h + (t[0] > 0 ? 0 : Math.PI), a)) < 2.5);
function salvo(p, k = 1, wide = 1) {
  const D = p.def, far = p.fx.pierce > 0, top = D.rng * (far ? 1.5 : 1), at = clamp(p.ad || top, D.hl * .6 + 50, top), X = p.x + Math.cos(p.a) * at, Y = p.y + Math.sin(p.a) * at, c = Math.cos(p.h), s = Math.sin(p.h), A = round({ w: p.ti, o: p.i }), v = D.v * A.v, boom = p.fx.load > 0; let n = 0;
  for (const [tx, lv, br] of bears(p, p.a)) { const gx = p.x + c * tx * D.hl, gy = p.y + s * tx * D.hl, w = Math.atan2(Y - gy, X - gx); for (let j = 0; j < br; j++) { const e = (j - (br - 1) / 2) * 7, sp = (7 + at * .035) * wide, x = gx + Math.cos(w) * D.hwid * 1.3 - Math.sin(w) * e, y = gy + Math.sin(w) * D.hwid * 1.3 + Math.cos(w) * e, x2 = X - Math.sin(w) * e + rnd(-1, 1) * sp, y2 = Y + Math.cos(w) * e + rnd(-1, 1) * sp, d = Math.max(30, Math.hypot(x2 - x, y2 - y)), b = { id: G.bid++, x, y, a: Math.atan2(y2 - y, x2 - x), w: p.ti, o: p.i, l: (d + 6) / v, ln: d + 6, air: 1, arc: 1, pen: D.pen * (far ? 1.2 : 1), d: D.dm * k * (far ? 1.4 : 1), rc: 0, hit: null }; if (boom && !n) b.boom = 1; n++; G.B.push(b); if (G.B.length > 80) G.B.shift(); showShot(b); } }
  p.fx.load = 0; p.fx.pierce = 0; return n;
}
function steady(p, dt) {
  if (p.def.air || p.dead) { p.fo = 0; return; } const da = Math.abs(angd(p.fa ?? p.a, p.a)); if (da > .021) p.faR = da / Math.max(dt, .004); else p.faR = (p.faR || 0) * Math.max(0, 1 - dt * 12); if (da > .021 || da === 0) p.fa = p.a; const mv = Math.min(1, Math.hypot(p.vx, p.vy) / p.def.sp), want = clamp(1.12 - Math.min(1, (p.faR || 0) / 1.6) - mv * (p.def.ship ? .22 : .5), 0, 1); p.fo = clamp((p.fo || 0) + clamp(want - (p.fo || 0), -dt * 2.2, dt * (p.def.ship ? .62 : .95)), 0, p.inp.au ? .82 : 1);
}
const PERF = p => !p.bot && !p.auto && !RAPID(p) && (p.fo || 0) > .94;
function fire(p) {
  if (p.pt0) { p.pt0 = 0; if (G.t2 > 1) p.fx.prot = Math.min(p.fx.prot || 0, .4); }
  if (p.def.ship) { p.rl = p.rlm = p.def.rl * (p.fx.rapid > 0 ? .42 : 1); p.fx.cloak = 0; p.fx.show = Math.max(p.fx.show || 0, 1.2); const sky = p.bot || p.auto ? null : skyAim(p, p.a); if (sky) { for (let i = 0; i < 3; i++) { const b = shoot(p, p.ti, p.a + (i - 1) * .03); b.up = 1; b.d *= .8; showShot(b); } return; } const pf = PERF(p), n = salvo(p, pf ? 1.15 : 1, p.bot || p.auto ? 1 : 1.25 - .85 * (p.fo || 0)); if (pf && n) fxEv('perf', p.x, p.y, p.i); p.fo = (p.fo || 0) * .3; if (!n) p.rl = .2; return; }
  const ap = p.fx.pierce > 0, mv = Math.hypot(p.vx, p.vy) / p.def.sp; p.rl = p.rlm = p.def.rl * (p.fx.rapid > 0 ? .42 : 1); const big = p.fx.aimd > 0 ? 1.8 : 1; p.fx.aimd = 0; p.fx.cloak = 0; p.fx.show = Math.max(p.fx.show || 0, 1.2);
  const dir = p.a, sky = skyAim(p, dir), b = shoot(p, p.ti, dir + (Math.random() - Math.random()) * (p.bot || p.auto || p.def.air ? 1 : .75 * (1 - (p.fo || 0))) * ((p.def.inf === 'mg' ? .03 : p.def.air ? .004 + .008 * clamp((p.v || 0) / p.def.sp - .35, 0, 1) : .008) + .045 * (p.def.air ? .08 : Math.min(1, mv))), { ap }); b.d *= big; if (PERF(p)) { b.d *= 1.15; b.pen *= 1.08; fxEv('perf', p.x, p.y, p.i); } if (!RAPID(p)) p.fo = (p.fo || 0) * .3; if (ap && p.def.ab[0] === 'rail') { b.d *= 1.4; b.l *= 2; } if (p.fx.load > 0) { p.fx.load = 0; b.boom = 1; } if (sky) b.up = 1; if (!sky && !p.def.air && !p.bot && !p.auto) { const at = reach(p, p.ad, dir); b.l = Math.max(.02, (at - p.def.hl - 16) / (WP[p.ti].s * round(b).v)); } else if (!sky && !p.def.inf && !p.def.air && p.def.cal > 20) { const ax = p.x + Math.cos(dir) * p.ad, ay = p.y + Math.sin(dir) * p.ad; if (softAt(ax, ay, p.team, 48)) b.l = Math.max(.02, (p.ad - p.def.hl - 16) / (WP[p.ti].s * round(b).v)); } if (p.def.air) { b.air = 1; const s = p.wg = p.wg === 4 ? -4 : 4; b.x = p.x + Math.cos(dir) * 16 - Math.sin(dir) * s; b.y = p.y + Math.sin(dir) * 16 + Math.cos(dir) * s; if (!sky) { b.ln = clamp(p.ad || 300, 40, 540); b.l = (b.ln + 24) / p.def.v; } } showShot(b); if (!p.def.inf && !p.def.air) { p.vx -= Math.cos(p.a) * p.def.cal * .28; p.vy -= Math.sin(p.a) * p.def.cal * .28; } p.fx.pierce = 0;
}
// enemy soldiers standing near a spot: a shell aimed there bursts on the ground among them
function softAt(x, y, team, r) { return G.S.some(s => s.team !== team && Math.hypot(s.x - x, s.y - y) < r + 26 && !sqHid(s, team) && men(s).some(m => Math.hypot(m[0] - x, m[1] - y) < r)) || G.P.some(q => q.def.inf && q.team !== team && !q.dead && !hidden(q, team) && Math.hypot(q.x - x, q.y - y) < r * .8) || G.A.some(t => t.team !== team && t.hp > 0 && Math.hypot(t.x - x, t.y - y) < 20); }
/* armour. Finds the plate a shell meets, then compares its penetration with the thickness it must cross at that angle */
function meet(x0, y0, x1, y1, q, pad = 2) { // segment against the hull box: {t, nx, ny, side, cos}
  const c = Math.cos(q.h), s = Math.sin(q.h), L = q.def.hl + pad, W = q.def.hwid + pad, ax = (x0 - q.x) * c + (y0 - q.y) * s, ay = -(x0 - q.x) * s + (y0 - q.y) * c, dx = (x1 - x0) * c + (y1 - y0) * s, dy = -(x1 - x0) * s + (y1 - y0) * c;
  let lo = -1e9, hi = 1e9, n = null; for (const [p, d, e, k] of [[ax, dx, L, 0], [ay, dy, W, 1]]) { if (Math.abs(d) < 1e-6) { if (Math.abs(p) > e) return null; continue; } let a = (-e - p) / d, b = (e - p) / d; if (a > b) [a, b] = [b, a]; if (a > lo) { lo = a; n = k ? [0, -Math.sign(d)] : [-Math.sign(d), 0]; } hi = Math.min(hi, b); }
  if (!n || lo > hi || lo > 1 || hi < 0) return null; const l = Math.hypot(dx, dy) || 1, cos = -(dx * n[0] + dy * n[1]) / l, side = n[1] ? 1 : n[0] > 0 ? 0 : 2;
  return { t: Math.max(0, lo), nx: n[0] * c - n[1] * s, ny: n[0] * s + n[1] * c, side, cos: Math.max(.05, cos) };
}
function verdict(pen, cal, q, m) { const nom = q.def.ar[m.side], eff = nom * q.def.sl[m.side] / m.cos, over = cal > nom * 2.6; return { eff, kind: m.cos < .42 && !over ? 'ric' : pen >= eff ? 'pen' : m.cos < .7 ? 'ric' : 'non' }; }
const bounce = (b, nx, ny) => { const dx = Math.cos(b.a), dy = Math.sin(b.a), k = 2 * (dx * nx + dy * ny); b.a = Math.atan2(dy - k * ny, dx - k * nx) + rnd(-.08, .08); b.rc++; b.pen *= .6; b.d *= .55; b.l = Math.min(b.l, .45); };
function strike(b, q, m, x, y) { // true when the shell is spent
  const W = WP[b.w], o = G.P[b.o], deg = Math.round(b.a * 100); if (W.he) return true; if (q.base) { const s = isMG(b.w) || W.cal < 20; if (!s || Math.random() < .4) fxEv(s ? 'ping' : 'rock', x, y, Math.round(Math.atan2(m.ny, m.nx) * 100)); hurtK(b.d * (s ? .35 : 1) * o.mul, b.o); return true; } if (q.aa) { const s = isMG(b.w) || W.cal < 20; if (!isMG(b.w) || Math.random() < .4) fxEv(s ? 'ping' : 'pen', x, y, Math.round((b.a + Math.PI) * 100)); hurtAA(q, b.d * o.mul, s); return true; } if (q.def.air) { if (!isMG(b.w) || Math.random() < .5) fxEv('aping', x, y, deg); hurt(q, b.d * o.mul, b.aa ? -1 - o.team : b.o); return true; } if (q.tur) { if (!isMG(b.w) || Math.random() < .4) fxEv(isMG(b.w) ? 'ping' : 'pen', x, y, Math.round((b.a + Math.PI) * 100)); hurtT(q, b.d * (isMG(b.w) ? 1.6 : 1) * o.mul); return true; }
  if (round(b).fire && !q.tur && !q.aa && !q.def.air && !(q.fx.prot > 0) && Math.random() < (isMG(b.w) ? .06 : q.def.inf ? 1 : 0)) { q.fx.burn = 3; q.bby = b.o; }
  if (q.def.inf) { hurt(q, b.d * (isMG(b.w) ? 1 : .6) * o.mul, b.o); if (!isMG(b.w)) fxEv('dirt', x, y); (b.hit ||= []).push(q.i); return true; }
  if (isMG(b.w)) { const v = verdict(b.pen, W.cal, q, m); (b.hit ||= []).push(q.i); if (Math.random() < .5) fxEv('ping', x, y, Math.round(Math.atan2(m.ny, m.nx) * 100)); hurt(q, b.d * (q.def.ship ? o.def.air ? .45 : .12 : v.kind === 'pen' ? 1 : .45) * o.mul, b.o); return true; }
  const v = verdict(b.pen * rnd(.93, 1.07), W.cal, q, m), f = Math.round(Math.atan2(m.ny, m.nx) * 100); (b.hit ||= []).push(q.i); const RD = round(b); if (v.kind === 'ric' && (RD.nb || RD.he)) v.kind = b.pen >= v.eff ? 'pen' : 'non'; if (RD.fire && v.kind !== 'ric' && !(q.fx.prot > 0)) { q.fx.burn = 3; q.bby = b.o; fxEv('fire', x, y); }
  if (v.kind === 'ric') { fxEv('ric', x, y, f, deg); hurt(q, b.d * .06 * o.mul, b.o); b.x = x + m.nx * 5; b.y = y + m.ny * 5; bounce(b, m.nx, m.ny); return b.rc > 3; }
  if (v.kind === 'non') { fxEv('non', x, y, f, deg); hurt(q, b.d * (RD.he ? .4 : .1) * o.mul, b.o); return true; }
  fxEv('pen', x, y, f, deg); hurt(q, b.d * [1, 1.12, 1.35][m.side] * rnd(.92, 1.08) * o.mul, b.o);
  if (!q.dead && !(q.fx.prot > 0)) { if (m.side === 2 && Math.random() < .45) { q.fx.burn = 3; q.bby = b.o; fxEv('fire', x, y); } if (m.side === 1 && Math.random() < .3) { q.fx.slow = 2.5; fxEv('track', x, y); } }
  if (b.pen > v.eff * 2) { b.pen -= v.eff; b.d *= .6; b.l = Math.min(b.l, .5); b.x = x + Math.cos(b.a) * 4; b.y = y + Math.sin(b.a) * 4; return false; }
  return true;
}
function ability(p) {
  if (p.cd > 0 || p.dead || frozen(p)) return; const k = p.def.ab[0]; p.cd = p.def.ab[3];
  if (k === 'truck') { if (onTruck(p)) hopOff(p); else if (!p.tk || Math.hypot(p.tk.x - p.x, p.tk.y - p.y) < 85) hopOn(p); else { p.cd = .5; fxEv('tfar', p.tk.x, p.tk.y); } return; }
  if (k === 'para') { jump(p); return; }
  if (k === 'torp') { const c = Math.cos(p.a), n = Math.sin(p.a); p.fx.cloak = 0; p.fx.show = 1.2; for (let i = 0; i < 4; i++) { const a = p.a + (i - 1.5) * .085, x = p.x + c * (p.def.hwid + 6) - n * (i - 1.5) * 9, y = p.y + n * (p.def.hwid + 6) + c * (i - 1.5) * 9; if (!isSea(x, y)) continue; const b = { id: G.bid++, x, y, a, w: TOR, o: p.i, l: WP[TOR].l, pen: 999, d: WP[TOR].d, rc: 0, hit: null, sq: 1 }; G.B.push(b); showShot(b); } return; }
  if (k === 'fort') p.fx.brace = 4; if (k === 'load') { p.fx.load = 99; p.rl = Math.min(p.rl, .4); } if (k === 'rail') { p.fx.pierce = 9; p.rl = Math.min(p.rl, .4); } if (k === 'flame') p.fx.flame = 3; if (k === 'shield') { p.fx.shield = 7; p.sh = 2; } if (k === 'triple') { p.tri = 3; p.trt = 0; }
  if (k === 'ghost') { p.fx.cloak = 4; p.fx.show = 0; p.fx.turbo = 4; fxEv('cloak', p.x, p.y); return; }
  if (k === 'scan') { p.rl = Math.min(p.rl, .1); for (const q of G.P) if (q.team !== p.team && !q.dead) q.fx.show = 6; }
  if (k === 'quake') { fxEv('quake', p.x, p.y); splash(p.x, p.y, 165, 175 * p.mul, p); for (const q of G.P) if (q.team !== p.team && !q.dead && !q.def.air && Math.hypot(q.x - p.x, q.y - p.y) < 175) q.fx.slow = 3; return; }
  if (k === 'turbo') p.fx.turbo = 3; if (k === 'brace') p.fx.brace = 3; if (k === 'rapid') { p.fx.rapid = 4; p.rl = Math.min(p.rl, .2); } if (k === 'dash') { p.fx.dash = 1.1; p.rammed = 0; } if (k === 'pierce') { p.fx.pierce = 7; p.rl = Math.min(p.rl, .5); }
  if (k === 'cloak') { p.fx.cloak = 4; p.fx.show = 0; }
  if (k === 'screen') G.P.forEach(q => { if (q.team === p.team && !q.dead && Math.hypot(q.x - p.x, q.y - p.y) < 300) { q.fx.cloak = 4; q.fx.show = 0; } });
  if (k === 'heal') { p.hp = Math.min(p.max, p.hp + p.max * .35); p.fx.slow = 0; for (const q of G.P) if (q !== p && q.team === p.team && !q.dead && Math.hypot(q.x - p.x, q.y - p.y) < 300) { q.hp = Math.min(q.max, q.hp + q.max * .2); fxEv('heal', q.x, q.y); } }
  if (k === 'mine') { for (const f of [-1, 0, 1]) { const m = G.M.filter(m => m.o === p.i && !m.base); if (m.length > 5) G.M.splice(G.M.indexOf(m[0]), 1); const c = Math.cos(p.h), n = Math.sin(p.h), e = 38 + (f ? 0 : 14); G.M.push({ id: G.bid++, x: clamp(p.x - c * e - n * f * 34, 10, WW - 10), y: clamp(p.y - n * e + c * f * 34, 10, WH - 10), o: p.i, arm: .8 }); } }
  if (k === 'bomb') { const [n, d, r0, gap] = p.def.bm, c = Math.cos(p.h), s = Math.sin(p.h), v = Math.hypot(p.vx, p.vy); for (let i = 0; i < n; i++) { const e = n > 1 ? (i % 2 ? 1 : -1) * 13 : 0, x0 = p.x + c * v * i * gap - s * e, y0 = p.y + s * v * i * gap + c * e; G.arty.push({ x: x0 + c * v * .95, y: y0 + s * v * .95, x0, y0, t: .95 + i * gap, o: p.i, r: r0, d, b: 1 }); } return; }
  if (k === 'ghillie') { p.fx.cloak = 6; p.fx.show = 0; p.fx.aimd = 14; fxEv('cloak', p.x, p.y); return; }
  if (k === 'grenade') { let d = clamp(p.ad || 180, 50, 250), a = p.a; if (p.bot || p.auto) { let b = 270; for (const q of [...G.P, ...G.A, ...G.S]) { if (q.team === p.team || q.dead || q.hp <= 0 || q.def?.air || q.def && hidden(q, p.team)) continue; const e = Math.hypot(q.x - p.x, q.y - p.y); if (e < b) { b = e; d = Math.max(50, e); a = Math.atan2(q.y - p.y, q.x - p.x); } } } const x = clamp(p.x + Math.cos(a) * d, 10, WW - 10), y = clamp(p.y + Math.sin(a) * d, 10, WH - 10); G.arty.push({ x, y, t: .9, o: p.i, r: 80, d: 240 }); p.fx.show = Math.max(p.fx.show || 0, 1); fxEv('nade', p.x, p.y, x, y); return; }
  if (k === 'turret') { const o = G.T.find(t => t.o === p.i); if (o) G.T.splice(G.T.indexOf(o), 1); const [x, y] = free(p.x + Math.cos(p.a) * 26, p.y + Math.sin(p.a) * 26); G.T.push(mkTurret(p.i, x, y)); fxEv('deploy', x, y); return; }
  if (k === 'he') { p.fx.cloak = 0; p.fx.show = 1.2; showShot(shoot(p, p.def.cal > 100 ? HE2 : HE1, p.a)); return; }
  if (k === 'arty') { const d = clamp(p.ad, 80, 620), x = clamp(p.x + Math.cos(p.a) * d, 20, WW - 20), y = clamp(p.y + Math.sin(p.a) * d, 20, WH - 20); for (let i = 0; i < 6; i++) { const a = rnd(0, TAU), e = i ? rnd(20, 105) : 0; G.arty.push({ x: x + Math.cos(a) * e, y: y + Math.sin(a) * e, t: 1.1 + i * .16, o: p.i }); } fxEv('arty', x, y); return; }
  fxEv(k, p.x, p.y);
}
const inBush = p => [[0, 0], [14, 0], [-14, 0], [0, 14], [0, -14]].some(([a, b]) => tile(p.x + a, p.y + b) === '*');
function hidden(p, team) { // can this team see p?
  if (late()) return false;
  if (p.aa) return false; if (p.def.air) return p.team !== team && p.fx.cloak > 0 && !(p.fx.show > 0);
  if (p.team === team || p.fx.show > 0) return false; const cl = p.fx.cloak > 0; if (!cl && !inBush(p)) return false;
  return !G.P.some(q => q.team === team && !q.dead && Math.hypot(q.x - p.x, q.y - p.y) < (cl ? 90 : SKINS[p.sk]?.leaf ? 95 : 140));
}
function route(p, tx, ty) { // next tile centre on the shortest way to tx,ty
  const sc = clamp(Math.floor(p.x / T), 0, GW - 1), sr = clamp(Math.floor(p.y / T), 0, GH - 1), ec = clamp(Math.floor(tx / T), 0, GW - 1), er = clamp(Math.floor(ty / T), 0, GH - 1);
  const D = new Int16Array(GW * GH).fill(-1), Q = [er * GW + ec]; D[Q[0]] = 0;
  for (let i = 0; i < Q.length; i++) { const u = Q[i], r = u / GW | 0, c = u % GW; if (r === sr && c === sc) break; for (const [a, b] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const y = r + a, x = c + b; if (y < 0 || x < 0 || y >= GH || x >= GW || D[y * GW + x] >= 0 || G.g[y][x] === '#' || G.g[y][x] === '~' || G.g[y][x] === 'H') continue; D[y * GW + x] = D[u] + (G.g[y][x] === 'w' ? 3 : 1); Q.push(y * GW + x); } }
  let best = D[sr * GW + sc], bx = tx, by = ty; if (best < 0) return null;
  for (const [a, b] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const y = sr + a, x = sc + b; if (y < 0 || x < 0 || y >= GH || x >= GW) continue; const d = D[y * GW + x]; if (d >= 0 && d < best) { best = d; bx = (x + .5) * T; by = (y + .5) * T; } }
  return [bx, by];
}
const roomy = (x, y, x2, y2) => { const d = Math.hypot(x2 - x, y2 - y) || 1, n = Math.ceil(d / 16), ax = -(y2 - y) / d * 21, ay = (x2 - x) / d * 21; for (let i = 1; i <= n; i++) { const a = x + (x2 - x) * i / n, b = y + (y2 - y) * i / n; if (blk(a + ax, b + ay) || blk(a - ax, b - ay)) return false; } return true; };
function path(p, tx, ty) { let at = route(p, tx, ty), go = at; if (!at) return at; for (let i = 0; i < 9 && (at[0] !== tx || at[1] !== ty); i++) { at = route({ x: at[0], y: at[1] }, tx, ty); if (!at || !roomy(p.x, p.y, at[0], at[1])) break; go = at; } return go; }
const sees = (x, y, q) => q.def?.air || los(x, y, q.x, q.y);
function thinkAir(p, dt) { // attack runs: fly over, keep the guns on the target, bomb, go on past, come round again
  const A = p.ai, I = p.inp; A.x = (A.x || 0) - dt; I.f = false; let q = null, bd = 1e9, w = p.h + .5; for (const f of [...G.P, ...X3()]) if (f.team !== p.team && !f.dead && f.hp > 0 && !hidden(f, p.team)) { const d = Math.hypot(f.x - p.x, f.y - p.y) * (f.aa ? 1.7 : f.def.air ? .8 : 1); if (d < bd) { bd = d; q = f; } }
  if (q) {
    const d = Math.hypot(q.x - p.x, q.y - p.y), t = d / p.def.v; if (p.rl > 0 && Math.random() < dt * 2 || A.e === undefined) A.e =  botAim(p, d), A.ld = rnd(.1 + .3 * p.bk, 1.15); p.a = Math.atan2(q.y + (q.vy || 0) * t * A.ld - p.y, q.x + (q.vx || 0) * t * A.ld - p.x) + A.e; p.ad = d + A.e * 300; I.f = d < 380 && (A.r = (A.r || 0) + dt) % 2.6 < .6 + .9 * p.bk; w = A.x > 0 ? A.eh : Math.atan2(q.y - p.y, q.x - p.x);
    if (p.def.pj && p.cd <= 0 && d < 320 && p.x > 40 && p.x < WW - 40 && p.y > 40 && p.y < WH - 40 && Math.random() < dt * (.8 + 2 * p.bk)) ability(p);
    if (!q.def.air) { if (!p.def.pj && p.def.ab[0] === 'bomb' && p.cd <= 0 && Math.random() < dt * (1.5 + 60 * p.bk) && Math.hypot(p.x + p.vx * .95 - q.x - (q.vx || 0) * .9, p.y + p.vy * .95 - q.y - (q.vy || 0) * .9) < 46) ability(p); if (d < 80 && A.x <= 0) { A.x = rnd(1.1, 1.9); A.eh = p.h + rnd(-.5, .5); } } else if (d < 60 && A.x <= 0) { A.x = .8; A.eh = p.h + rnd(-1, 1); }
  }
  if (G.F && !(A.x > 0)) { let f = null, b = 1e9; for (const k of G.F) if (k.o !== p.team) { const e = Math.hypot(k.x - p.x, k.y - p.y); if (e < b) { b = e; f = k; } } if (f && (!q || Math.hypot(q.x - p.x, q.y - p.y) > 330 || (p.i + (G.t2 / 12 | 0)) % 2)) { const a = Math.atan2(f.y - p.y, f.x - p.x); w = b > 170 ? a : a + 1.35; } }
  if (p.def.ab[0] === 'ghost' && p.cd <= 0 && p.hp < p.max * .6 && Math.random() < dt) ability(p);
  if (late() && Math.abs(p.x - WW / 2) > HALF - 120) w = Math.atan2(LY / 2 - p.y, WW / 2 - p.x);
  I.mx = Math.cos(w); I.my = Math.sin(w);
}
// most bot shots go wide: about one in five is on target at rank 1, nearly half at rank 20
const botAim = (p, d) => Math.random() < .16 + .27 * p.bk ? rnd(-1, 1) * .05 : (Math.random() < .5 ? -1 : 1) * (30 / Math.max(60, d) + rnd(.05, .2));
const clearSea = (p, a, d) => { const w = p.def.hwid + 12, c = Math.cos(a), s = Math.sin(a); for (let i = 24; i <= d; i += 20) for (const e of [-w, 0, w]) if (!isSea(p.x + c * i - s * e, p.y + s * i + c * e)) return i; return d; };
const beach = (q, from) => { let b = 1e9, X = q.x, Y = LY - 32; for (let r = 0; r < LH; r++) for (let c = 0; c < GW; c++) if (!solid(G.g[r][c])) { const x = (c + .5) * T, y = (r + .5) * T, d = Math.hypot(x - q.x, y - q.y) + (from ? Math.hypot(x - from.x, y - from.y) * .25 : 0); if (d < b) { b = d; X = x; Y = y; } } return [X, Y]; };
function thinkShip(p, dt) {
  const A = p.ai, I = p.inp, D = p.def; I.tank = true; I.f = false; I.thr = 0; I.str = 0; A.t -= dt; let q = null, bd = 1e9;
  for (const f of [...G.P, ...X3()]) if (f.team !== p.team && !f.dead && f.hp > 0 && !f.def.air && !hidden(f, p.team)) { const d = Math.hypot(f.x - p.x, f.y - p.y) * (f.def.ship ? .95 : f.base ? .8 : f.aa || f.tur ? 1.8 : 1) * (G.K && p.team === G.df && Math.hypot(f.x - G.K.x, f.y - G.K.y) < 450 ? .45 : 1); if (d < bd) { bd = d; q = f; } }
  const d = q ? Math.hypot(q.x - p.x, q.y - p.y) : 1e9; let w = p.h, go = .9;
  if (q) { if (p.rl > D.rl * .8 || A.e === undefined) { A.e = (Math.random() < .25 + .35 * p.bk ? rnd(-1, 1) * 12 : rnd(-1, 1) * 60); A.e2 = rnd(-1, 1) * (70 - 40 * p.bk); A.ld = rnd(.3, .6 + .5 * p.bk); } const t = d / D.v * A.ld, X = q.x + (q.vx || 0) * t, Y = q.y + (q.vy || 0) * t, want = Math.atan2(Y - p.y, X - p.x) + A.e / Math.max(120, d); p.ad = Math.hypot(X - p.x, Y - p.y) + A.e2; p.a += clamp(angd(p.a, want), -dt * D.tv, dt * D.tv); I.f = p.rl <= 0 && d < D.rng + 40 && Math.abs(angd(p.a, want)) < .05; 
    if (p.cd <= 0 && Math.random() < dt * (.15 + 3 * p.bk)) { const k = D.ab[0]; if (k === 'heal' ? p.hp < p.max * .55 : k === 'fort' || k === 'ghost' ? p.hp < p.max * .7 : k === 'torp' ? q.def.ship && d < 420 && Math.abs(angd(p.a, want)) < .1 && clearSea(p, p.a, Math.min(d, 300)) > Math.min(d, 300) - 60 : d < D.rng) ability(p); } }
  // where to sail: a sea flag, a floating repair crate, or a place in the canals from where the enemy can be reached
  if (late() && !A.ls) { A.ls = 1; A.go2 = 0; } else if (!late()) A.ls = 0; A.go2 = (A.go2 || 0) - dt; const at = A.wp && Math.hypot(A.wp[0] - p.x, A.wp[1] - p.y); let goal = null; if (G.F) { const f = flagFor(p.x, p.y, p.team, 1); if (f && (f.o !== p.team || Math.hypot(f.x - p.x, f.y - p.y) < 500)) { goal = [f.x, f.y]; if (Math.hypot(f.x - p.x, f.y - p.y) < 70) go = 0; } }
  if (p.hp < p.max * .45) { let b = 620; for (const h of G.pick) if (h.sea && h.up) { const e = Math.hypot(h.x - p.x, h.y - p.y); if (e < b) { b = e; goal = [h.x, h.y]; go = 1; } } }
  if (goal) { const n = docks().reduce((a, k) => Math.hypot(k[0] - goal[0], k[1] - goal[1]) < Math.hypot(a[0] - goal[0], a[1] - goal[1]) ? k : a); if (!A.wp || A.wp[0] !== n[0] || A.wp[1] !== n[1]) { A.wp = n; A.D = null; } }
  else if (!A.wp || at < 60 || A.go2 <= 0) { A.go2 = rnd(8, 14); const tx = q ? q.x : WW / 2, ty = q ? q.y : LY / 2; let b = 1e9; for (const k of docks()) { const e = Math.hypot(k[0] - tx, k[1] - ty), sc = Math.abs(e - D.rng * .5) + (k[1] < LY ? 0 : 230) + (late() && Math.abs(k[0] - WW / 2) > HALF - 90 ? 900 : 0) + Math.hypot(k[0] - p.x, k[1] - p.y) * .12 + Math.random() * 260 + (Math.hypot(k[0] - p.x, k[1] - p.y) < 150 ? 260 : 0) + (G.br.some(r => Math.hypot(r.x - k[0], r.y - k[1]) < D.hl + 60) ? 400 : 0) + (G.P.some(o => o !== p && o.team === p.team && o.def.ship && o.ai.wp === k) ? 300 : 0); if (sc < b) { b = sc; A.wp = k; } } A.D = null; }
  A.rt2 = (A.rt2 || 0) - dt; if (A.rt2 <= 0 || !A.nx) { A.rt2 = .3; A.nx = seaWay(p, A); } const nx = A.nx || A.wp; if (nx) w = Math.atan2(nx[1] - p.y, nx[0] - p.x);
  { const f = p.vx * Math.cos(p.h) + p.vy * Math.sin(p.h), e = angd(p.h, w); A.stk = Math.abs(f) < 7 && go > 0 ? (A.stk || 0) + dt : 0; if (A.stk > (G.br.some(b => b.busy && Math.hypot(b.x - p.x, b.y - p.y) < 260) ? 4 : 1.3)) { A.bk = rnd(1.2, 2.2); A.stk = 0; A.rt2 = 0; } if (A.bk > 0) { A.bk -= dt; I.thr = -1; I.str = clamp(e * 2, -1, 1) * (f < -6 ? -1 : 1); } else { I.thr = go * (Math.abs(e) > 1.4 ? .35 : Math.abs(e) > .6 ? .6 : 1); I.str = clamp(e * 2.6, -1, 1); } }
}
// points where a ship fits: the corners that have water on all four sides. Worked out once for each match
const wetC = (r, c) => r > 0 && c > 0 && r < GH && c < GW && [[0, 0], [-1, 0], [0, -1], [-1, -1]].every(([a, b]) => WET[G.g[r + a][c + b]]);
const seaRoom = k => { G.rm ||= new Map(); const c = k[1] * 9999 + k[0]; let v = G.rm.get(c); if (v === undefined) { v = 0; for (const [a, b] of [[-32, -32], [32, -32], [-32, 32], [32, 32]]) if ([[0, 0], [40, 0], [-40, 0], [0, 40], [0, -40]].every(([e, f]) => isSea(k[0] + a + e, k[1] + b + f))) v++; G.rm.set(c, v); } return v; };
function docks() { if (G.dk) return G.dk; G.dk = []; for (let r = 1; r < GH; r++) for (let c = 1; c < GW; c++) if (wetC(r, c)) G.dk.push([c * T, r * T]); return G.dk; }
function seaWay(p, A) { // follow the shortest way to A.wp, as far ahead as the hull can go in a straight line
  const N = GW + 1; if (!A.wp) return null; if (!A.D) { const D = A.D = new Int16Array(N * (GH + 1)).fill(-1), Q = [A.wp[1] / T * N + A.wp[0] / T]; D[Q[0]] = 0; docks(); G.wt ||= new Set(G.dk.map(k => k[1] / T * N + k[0] / T)); for (let i = 0; i < Q.length; i++) for (const o of [1, -1, N, -N, N + 1, N - 1, -N + 1, -N - 1]) { const u = Q[i] + o; if (!G.wt.has(u) || D[u] >= 0) continue; D[u] = D[Q[i]] + 1; Q.push(u); } }
  const D = A.D; let u = -1, b = 1e9; for (const o of G.dk) { const k = o[1] / T * N + o[0] / T, e = Math.hypot(o[0] - p.x, o[1] - p.y); if (e < 150 && D[k] >= 0) { const q = e + D[k] * 12; if (q < b) { b = q; u = k; } } } if (u < 0) return A.wp;
  const open = (x, y) => { const d = Math.hypot(x - p.x, y - p.y) || 1, c = (x - p.x) / d, s = (y - p.y) / d, w = p.def.hwid + 5; for (let i = 20; i < d; i += 18) for (const e of [-w, w]) if (!isSea(p.x + c * i - s * e, p.y + s * i + c * e)) return false; return true; }; let go = u;
  for (let i = 0; i < 12 && D[u] > 0; i++) { let n = -1, m = D[u]; for (const o of [N, -N, 1, -1, N + 1, N - 1, -N + 1, -N - 1]) if (G.wt.has(u + o) && D[u + o] >= 0 && D[u + o] < m) { m = D[u + o]; n = u + o; } if (n < 0) break; u = n; if (!open(u % N * T, (u / N | 0) * T)) break; go = u; }
  return [go % N * T, (go / N | 0) * T];
}
function think(p, dt) {
  if (p.def.air) return thinkAir(p, dt); if (p.def.ship) return thinkShip(p, dt);
  const A = p.ai, I = p.inp, W = WP[p.ti], range = p.def.rng; A.t -= dt; A.st -= dt;
  const foes = [...G.P, ...X3()].filter(q => q.team !== p.team && !q.dead && q.hp > 0 && !hidden(q, p.team)); let q = null, bd = 1e9;
  for (const f of foes) { const d = Math.hypot(f.x - p.x, f.y - p.y) * (f.hp / f.max * .4 + .6) * (f.aa ? 1.9 : f.base ? .8 : f.def.ship ? 1.5 : f.def.air && !p.def.inf ? 1.5 : 1); if (d < bd) { bd = d; q = f; } }
  I.f = false;
  if (q) { const m = meet(p.x, p.y, q.x, q.y, q); A.can = q.def.air || q.base || !m || verdict(p.def.pen * (p.fx.pierce > 0 ? 1.55 : 1), W.cal, q, m).kind === 'pen'; }
  const see = q && sees(p.x, p.y, q), d = q ? Math.hypot(q.x - p.x, q.y - p.y) : 1e9;
  if (q) {
    if (p.rl > p.def.rl * .8 || A.e === undefined) { A.e = botAim(p, d); A.ld = rnd(.3, .5 + .5 * p.bk); } const tt = d / p.def.v * A.ld; p.ad = d; const want = Math.atan2(q.y + (q.vx ? q.vy : 0) * tt - p.y, q.x + (q.vx || 0) * tt - p.x) + A.e;
    p.a += clamp(angd(p.a, want), -dt * p.def.tv, dt * p.def.tv); A.w = see && p.rl <= 0 ? (A.w || 0) + dt : 0; A.r = (A.r || 0) + dt; I.f = see && d < range + 12 && Math.abs(angd(p.a, want)) < .05 && (p.def.rl < .3 ? A.r % 2.6 < .7 + 1.9 * p.bk : A.w >= .3 + 1.1 * (1 - p.bk));
    if (p.cd <= 0 && see && Math.random() < dt * (.12 + 60 * p.bk * p.bk)) { const k = p.def.ab[0]; if (k === 'heal' ? p.hp < p.max * .55 : k === 'flame' || k === 'quake' ? d < 150 : k === 'triple' || k === 'load' || k === 'rail' ? d < 480 && Math.abs(angd(p.a, want)) < .1 : k === 'fort' || k === 'shield' || k === 'brace' ? p.hp < p.max * .75 : k === 'cloak' || k === 'ghost' || k === 'screen' ? p.hp < p.max * .6 : k === 'dash' ? d < 230 && Math.abs(angd(p.h, Math.atan2(q.y - p.y, q.x - p.x))) < .4 : k === 'turret' ? d < 330 : k === 'truck' ? onTruck(p) && (d < 330 || p.hp < p.max * .6) : k === 'grenade' ? d < 240 : k === 'ghillie' ? p.hp < p.max * .8 || d < 420 : k === 'pierce' ? !A.can || Math.random() < .01 : k === 'he' ? I.f : k === 'arty' ? Math.abs(angd(p.a, want)) < .15 : d < range) ability(p); }
  }
  if (A.t <= 0) {
    A.t = rnd(.25, .4); let gx = q ? q.x : (p.team ? 5 : GW - 5) * T, gy = q ? q.y : A.gy ||= rnd(2, 12) * T, fix = false; if (q?.def.ship) [gx, gy] = beach(q, p); if (q?.base) gx += (G.df ? -1 : 1) * 125; let flank = false; if (q && A.can === false && !q.def.ship && !q.def.air && !q.base && !q.aa && !q.tur && p.bk > .25 && d < range * 1.3) { const e = Math.hypot(p.x - q.x, p.y - q.y); const w = q.h + (angd(q.h, Math.atan2(p.y - q.y, p.x - q.x)) > 0 ? 1 : -1) * 2.1; [gx, gy] = free(q.x + Math.cos(w) * Math.min(150, e * .7), q.y + Math.sin(w) * Math.min(150, e * .7)); flank = true; } if (late() && Math.abs(p.x - WW / 2) > HALF - 70) { [gx, gy] = free(WW / 2 + (p.x < WW / 2 ? -1 : 1) * (HALF - 190), clamp(p.y, 90, LY - 90)); flank = true; }
    if (p.hp < p.max * .45) { const h = G.pick.filter(h => h.up).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]; if (h) { gx = h.x; gy = h.y; fix = true; } }
    let hold = false; if (G.F && !fix) { const f = flagFor(p.x, p.y, p.team); if (f && (!see || d > range * .45)) { const e = Math.hypot(f.x - p.x, f.y - p.y); if (e < 46) hold = true; else { gx = f.x; gy = f.y; fix = !see || e < FLAGR * 1.6; } } }
    if (G.K && !fix && p.team === G.df) { A.gd ||= rnd(-190, 190); const [x, y] = guard(), e = Math.hypot(x - p.x, y + A.gd - p.y); if (e > 210) { [gx, gy] = free(x, y + A.gd); fix = !see || e > 420; } else if (!see) hold = true; }
    if (hold || !fix && !flank && see && d < range * .7) A.go = null; else A.go = path(p, gx, gy);
  }
  if (A.go) { I.mx = A.go[0] - p.x; I.my = A.go[1] - p.y; const l = Math.hypot(I.mx, I.my) || 1; if (l < 6) A.t = 0; I.mx /= l; I.my /= l; }
  else if (q) { if (A.st <= 0 || Math.hypot(p.vx, p.vy) < 25) { if (A.st < .9) { A.s = -A.s; A.st = rnd(.9, 1.8); } } const a = Math.atan2(q.y - p.y, q.x - p.x), k = A.can === false ? .75 : d < range * .35 ? -.6 : .1; I.mx = -Math.sin(a) * A.s + Math.cos(a) * k; I.my = Math.cos(a) * A.s + Math.sin(a) * k; }
  else I.mx = I.my = 0;
}
function simulate(dt) {
  if (G.over >= 0) return;
  if (G.cd > 0) { G.cd -= dt; return; }
  G.t -= dt; G.t2 = (G.t2 || 0) + dt;
  if (G.F) { if (G.t <= 0 && Math.abs(G.sc[0] - G.sc[1]) > .05) { G.over = G.sc[0] > G.sc[1] ? 0 : 1; return; } if (G.t < -45) { G.over = 2; return; } flags(dt); if (G.over >= 0) return; } else if (G.K) { defence(dt); if (G.over >= 0) return; } else if (rounds(dt)) return; else lastStand(dt);
  // running into another tank hurts both, the lighter one more
  for (let i = 0; i < G.P.length; i++) for (let j = i + 1; j < G.P.length; j++) { const p = G.P[i], q = G.P[j]; if (p.dead || q.dead || p.team === q.team || p.def.air || q.def.air || p.def.inf && q.def.inf && !p.def.truck && !q.def.truck) continue; const [gp, ux, uy] = gapTo(q, p); if (gp > 4) continue; const v = (p.vx - q.vx) * ux + (p.vy - q.vy) * uy; p.hitT ||= {}; if (v < 16 || (p.hitT[j] || 0) > G.t2) continue; p.hitT[j] = G.t2 + .7; const mp = p.def.mass, mq = q.def.mass, x = (p.x + q.x) / 2, y = (p.y + q.y) / 2;
    if (p.def.inf && !p.def.truck || q.def.inf && !q.def.truck) { const s = p.def.inf && !p.def.truck ? p : q, o = s === p ? q : p; hurt(s, 200, o.i); continue; } fxEv('ram', x, y); const k = v * 3.4; hurt(p, k * mq / (mp + mq) * (p.fx.brace > 0 ? .4 : 1), j); if (!q.dead) hurt(q, k * mp / (mp + mq), i); }
  for (let i = 0; i < G.P.length; i++) for (let j = i + 1; j < G.P.length; j++) { const p = G.P[i], q = G.P[j]; if (!p.def.air || !q.def.air || p.dead || q.dead) continue; const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1; if (d > 44) continue; const a = Math.atan2(dy, dx); p.h += clamp(angd(p.h, a + Math.PI), -1, 1) * dt * 2.500; q.h += clamp(angd(q.h, a), -1, 1) * dt * 2.500; if (p.team === q.team || d > 30 || p.fx.prot > 0 || q.fx.prot > 0) continue; p.hitT ||= {}; if ((p.hitT[j] || 0) > G.t2) continue; p.hitT[j] = G.t2 + 1.200; fxEv('crash', (p.x + q.x) / 2, (p.y + q.y) / 2); const m = Math.min(p.max, 2400), n = Math.min(q.max, 2400); hurt(p, 260 + n * .32, j); if (!q.dead) hurt(q, 260 + m * .32, i); }
  for (const p of G.P) {
    p.cd = Math.max(0, p.cd - dt); p.rl -= dt;
    if (p.dead) { if ((G.F || G.K) && (p.resp -= dt) <= 0) spawn(p); continue; } if (frozen(p)) { p.inp.f = false; p.vx = p.vy = 0; continue; }
    for (const k in p.fx) if (p.fx[k] > 0) p.fx[k] -= dt;
    if (p.tri > 0 && (p.trt -= dt) <= 0) { p.tri--; p.trt = .2; p.fx.show = 1.2; p.fx.cloak = 0; { const b = shoot(p, p.ti, p.a + (p.tri - 1) * (p.def.inf ? .07 : .03)); if (p.def.inf) { b.d *= .5; b.l = Math.max(.02, (reach(p, p.ad, p.a) - p.def.hl - 16) / (WP[p.ti].s * round(b).v)); } showShot(b); } p.vx -= Math.cos(p.a) * 14; p.vy -= Math.sin(p.a) * 14; }
    if (p.fx.flame > 0) { p.fx.show = 1.2; p.flt = (p.flt || 0) + dt; if (p.flt > .12) { p.flt = 0; const inF = (x, y) => { const d = Math.hypot(x - p.x, y - p.y); return d < 175 && Math.abs(angd(p.a, Math.atan2(y - p.y, x - p.x))) < .36 && los(p.x, p.y, x, y); }; for (const q of [...G.P]) if (q.team !== p.team && !q.dead && !q.def.air && !(q.fx.prot > 0) && inF(q.x, q.y)) { q.fx.burn = 2.5; q.bby = p.i; hurt(q, 17 * p.mul, p.i); } for (const s of G.S) if (s.team !== p.team) for (const [x, y, i] of men(s)) if (inF(x, y)) hurtMan(s, i, 22); for (const t of [...G.T]) if (t.team !== p.team && inF(t.x, t.y)) hurtT(t, 24); for (const t of G.A) if (t.team !== p.team && t.hp > 0 && inF(t.x, t.y)) hurtAA(t, 18, 1); } }
    if (p.def.ship) { if (p.hp < p.max * .3 && !(p.fx.prot > 0)) p.fx.flood = 1; else if (p.hp > p.max * .4) p.fx.flood = 0; if ((G.t2 || 0) - (p.hitA ?? -99) > 7) p.fx.flood = 0; if (p.fx.flood > 0) { p.fx.flood = 1; p.ft = (p.ft || 0) + dt; if (p.ft > .5) { p.ft = 0; { const h0 = p.hitA; hurt(p, p.max * .0032, p.lby ?? p.i); p.hitA = h0; } if (p.dead) continue; } } }
    if (p.fx.burn > 0) { p.bt = (p.bt || 0) + dt; if (p.bt > .3) { p.bt = 0; hurt(p, 14, p.bby ?? p.i); if (p.dead) continue; } }
    if (p.bot || p.auto) think(p, dt);
    if (p.bot || p.auto || G.ctrl.includes(p.i)) drive(p, p.inp, dt);
    if (p.def.air) { p.heat = Math.max(0, (p.heat || 0) - dt / 1.700); if (p.heat < .3) p.hot = 0; } // guns overheat after about two seconds of steady fire
    if (p.inp.f && p.rl <= 0 && !p.hot) { fire(p); if (p.def.air && (p.heat += p.def.rl * (1 / 3.4 + 1 / 1.700)) >= 1) { p.heat = 1; p.hot = 1; } }
    if ((!p.def.inf || p.def.truck) && !p.def.air && (Math.hypot(p.vx, p.vy) > 8 || p.fx.dash > 0)) for (const c of G.crates) if (c.up && !p.def.ship && Math.hypot((c.c + .5) * T - p.x, (c.r + .5) * T - p.y) < R + 10) { fell(c, Math.atan2((c.r + .5) * T - p.y, (c.c + .5) * T - p.x)); const k = p.def.truck ? .72 : .55; p.vx *= k; p.vy *= k; }
    steady(p, dt); mgun(p, dt);
    if (p.fx.dash > 0 && !p.rammed) for (const q of G.P) if (q.team !== p.team && !q.dead && !q.def.air && gapTo(p, q)[0] < 14) { p.rammed = 1; fxEv('ram', (p.x + q.x) / 2, (p.y + q.y) / 2); hurt(q, 190 * p.mul, p.i); break; }
    if (p.def.air) { const off = p.x < -170 || p.x > WW + 170 || p.y < -200 || p.y > WH + 200, hm = (G.F || G.K) && Math.abs(p.x - (p.team ? WW + HOMEX : -HOMEX)) < 230 && Math.abs(p.y - LY / 2) < 520; if (hm && p.hp < p.max && (p.fixd || 0) < p.max * .6) { const v = Math.min(p.max - p.hp, p.max * .045 * dt); p.hp += v; p.fixd = (p.fixd || 0) + v; p.offT = 0; } else p.offT = off ? (p.offT || 0) + dt : Math.max(0, (p.offT || 0) - dt * 3); if (p.offT > 7) { p.offT -= .5; p.fx.prot = 0; hurt(p, p.max * .04, p.i); } continue; } // patched up over the home airfield
    for (const h of G.pick) if (h.up && p.hp < p.max && (h.sea ? p.def.ship && sideD(p, h.x, h.y) < 26 : !p.def.ship && Math.hypot(h.x - p.x, h.y - p.y) < 42)) { h.up = false; h.t = 16; p.hp = Math.min(p.max, p.hp + Math.max(130, p.max * .14)); fxEv('heal', p.x, p.y); }
  }
  simSquads(dt); simTurrets(dt); simAA(dt);
  for (const h of G.pick) if (!h.up && (h.t -= dt) <= 0) h.up = true;
  for (let i = G.M.length; i--;) { const m = G.M[i], o = G.P[m.o]; m.arm -= dt; if (m.arm > 0) continue; if (G.P.some(q => q.team !== o.team && !q.dead && !q.def.air && Math.hypot(q.x - m.x, q.y - m.y) < 46)) { G.M.splice(i, 1); fxEv('boom', m.x, m.y); splash(m.x, m.y, 95, 330 * o.mul, o); } }
  for (let i = G.arty.length; i--;) { const a = G.arty[i]; a.t -= dt; if (a.b && !a.s && a.t <= .95) { a.s = 1; fxEv('bomb', a.x0, a.y0, a.x, a.y); } if (a.t <= 0) { G.arty.splice(i, 1); fxEv(a.r > 90 ? 'boom' : 'shell', a.x, a.y); splash(a.x, a.y, a.r || 62, (a.d || 150) * G.P[a.o].mul, G.P[a.o]); } }
  for (let i = G.B.length; i--;) if (moveBullet(G.B[i], dt, true)) { showGone(G.B[i]); G.B.splice(i, 1); }
}
function soft(x, y, o, cal = 50) { const R1 = 30 + Math.min(cal, 130) * .22; for (const s of G.S) if (s.team !== o.team && Math.hypot(s.x - x, s.y - y) < 80) for (const [mx, my, i] of men(s)) { const d = Math.hypot(mx - x, my - y); if (d < R1) hurtMan(s, i, 135 * (1 - .62 * d / R1)); } for (const q of G.P) if (q.def.inf && q.team !== o.team && !q.dead && Math.hypot(q.x - x, q.y - y) < R1 + 4) hurt(q, 55 + Math.min(cal, 130) * 1.100, o.i); for (const t of G.A) if (t.team !== o.team && t.hp > 0 && Math.hypot(t.x - x, t.y - y) < 34) t.men.forEach((h, i) => { if (h > 0) { t.men[i] = Math.max(0, h - 50); t.cr = 14; } }); }
function swim(b, dt, real) { // a torpedo: slow, straight, only in water, and only a ship is deep enough to be hit
  const W = WP[TOR], o = G.P[b.o], x0 = b.x, y0 = b.y; b.tr = (b.tr || 0) + W.s * dt; b.x += Math.cos(b.a) * W.s * dt; b.y += Math.sin(b.a) * W.s * dt; if (!real) return false; b.l -= dt; if (b.l <= 0) return true;
  if (b.tr > 40) for (const q of G.P) if (q.def.ship && q.team !== o.team && !q.dead && Math.abs(q.x - b.x) < 130 && Math.abs(q.y - b.y) < 130 && meet(x0, y0, b.x, b.y, q, 4)) { fxEv('torp', b.x, b.y); hurt(q, W.d * o.mul * (1 + o.def.q * .12), b.o); if (!q.dead && !(q.fx.prot > 0)) q.fx.slow = Math.max(q.fx.slow || 0, 3); return true; }
  if (!isSea(b.x, b.y)) { fxEv('torp', x0, y0); splash(x0, y0, 60, 90 * o.mul, o); return true; } return false;
}
function moveBullet(b, dt, real) { // true when spent
  if (b.w === TOR) return swim(b, dt, real); const W = WP[b.w], o = G.P[b.o], x0 = b.x0 ?? b.x, y0 = b.y0 ?? b.y; b.x0 = b.y0 = undefined; const RD = round(b), vs = W.s * RD.v; b.x += Math.cos(b.a) * vs * dt; b.y += Math.sin(b.a) * vs * dt; b.tr = (b.tr || 0) + vs * dt; const sky = b.up, high = b.air && !sky && b.tr < (b.ln || 150) - 62, low = !sky && !high;
  if (!real) return false; b.l -= dt; let end = b.l <= 0; if (end && !b.air && !b.up && b.l < 0) { b.x += Math.cos(b.a) * vs * b.l; b.y += Math.sin(b.a) * vs * b.l; b.l = 0; } // stop exactly at the end of its flight, not a step past it
  let best = null, bq = null; for (const q of [...G.P, ...X3()]) if (!q.dead && q.hp > 0 && (q.def.air ? sky : low) && q.team !== o.team && !b.hit?.includes(q.i) && Math.abs(q.x - b.x) < 135 && Math.abs(q.y - b.y) < 135) { const m = meet(x0, y0, b.x, b.y, q, o.def.air ? q.def.air ? 14 : 8 : 2); if (m && (!best || m.t < best.t)) { best = m; bq = q; } }
  const L = Math.hypot(b.x - x0, b.y - y0), n = Math.max(1, Math.ceil(L / 7)), x1 = b.x, y1 = b.y; let px = x0, py = y0;
  for (let i = 1; i <= n && !end; i++) {
    const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; if (best && i / n >= best.t) break;
    if (!sky && !b.air && trunk(x, y)) {
      best = null; const tr = treeAt(x, y);
      if (tr) { tr.hp -= b.d * o.mul; if (tr.hp <= 0 || W.he) fell(tr, b.a); else fxEv('chip', x, y); if (!W.he && b.pen > 60) { b.pen -= 30; b.d *= .85; b.x = x + Math.cos(b.a) * 30; b.y = y + Math.sin(b.a) * 30; return false; } b.x = px; b.y = py; end = true; }
      else { const hx = trunk(x, py), hy = trunk(px, y), nx = hx && !hy ? -Math.sign(x1 - x0) : 0, ny = nx ? 0 : -Math.sign(y1 - y0) || 1, c = -(Math.cos(b.a) * nx + Math.sin(b.a) * ny); b.x = px; b.y = py; if (!W.he && c < .5 && b.rc < 3) { fxEv('ricr', px, py, Math.round(Math.atan2(ny, nx) * 100)); bounce(b, nx, ny); return false; } if (!W.he) fxEv('rock', px, py, Math.round(Math.atan2(ny, nx) * 100)); end = true; }
    } px = x; py = y;
  }
  if (!low) { } else if (!end && !best && (isMG(b.w) || W.cal < 20)) for (const q of G.S) if (q.team !== o.team && Math.hypot(q.x - b.x, q.y - b.y) < 60 && !end) { for (const [mx, my, i] of men(q)) { const k = clamp(((mx - x0) * (x1 - x0) + (my - y0) * (y1 - y0)) / (L * L || 1), 0, 1); if (Math.hypot(x0 + (x1 - x0) * k - mx, y0 + (y1 - y0) * k - my) < 9) { hurtMan(q, i, isMG(b.w) ? 45 : 400); if (isMG(b.w)) { end = true; break; } } } }
  else if (!end && !best && b.w !== RKT) for (const q of G.S) if (q.team !== o.team && Math.hypot(q.x - b.x, q.y - b.y) < 60 && men(q).some(([mx, my]) => { const k = clamp(((mx - x0) * (x1 - x0) + (my - y0) * (y1 - y0)) / (L * L || 1), 0, 1); return Math.hypot(x0 + (x1 - x0) * k - mx, y0 + (y1 - y0) * k - my) < 10; })) { fxEv('dirt', q.x, q.y); men(q).forEach(([mx, my, i]) => { if (Math.hypot(mx - q.x, my - q.y) < 44) hurtMan(q, i, rnd(60, 150)); }); b.x = q.x; b.y = q.y; end = true; break; }
  if (best && !end) { const x = x0 + (x1 - x0) * best.t, y = y0 + (y1 - y0) * best.t; if (W.he) { b.x = x; b.y = y; } if (strike(b, bq, best, x, y) || b.boom || b.arc) { b.x = x; b.y = y; b.l = 1; end = true; b.on = bq; } }
  if (end && low && isRkt(b.w)) { fxEv('rpg', b.x, b.y); splash(b.x, b.y, 78, b.d * .34 * o.mul, o); for (const q of G.P) if (q.team !== o.team && !q.dead && !q.def.air && !(q.fx.prot > 0) && Math.hypot(q.x - b.x, q.y - b.y) < 52) { q.fx.slow = Math.max(q.fx.slow || 0, 1.800); const a = Math.atan2(q.y - b.y, q.x - b.x); q.vx += Math.cos(a) * 70; q.vy += Math.sin(a) * 70; } }
  if (end && b.arc && !b.boom) { const r = 30 + W.cal * .1; if (!b.on) fxEv('fall', b.x, b.y, W.cal, 0); splash(b.x, b.y, r, b.d * .5 * o.mul * (RD.he ? 1.5 : 1), o, b.on); if (RD.fire) for (const q of G.P) if (q.team !== o.team && !q.dead && !q.def.air && Math.random() < .3 && Math.hypot(q.x - b.x, q.y - b.y) < r + 20) { q.fx.burn = 3; q.bby = b.o; } }
  if (end && b.boom) { fxEv('mega', b.x, b.y); splash(b.x, b.y, 175, 430 * o.mul, o); }
  if (end && low && !W.he && RD.he && W.cal >= 30) { fxEv('pop', b.x, b.y); splash(b.x, b.y, 74, b.d * .5 * o.mul, o); }
  if (end && low && !W.he && !b.air && !b.up && W.cal >= 30) soft(b.x, b.y, o, W.cal); // a shell bursts: men close by are hit too
  if (end && W.he) { fxEv(b.w === HE2 ? 'boom' : 'pop', b.x, b.y); splash(b.x, b.y, W.he, W.d * o.mul, o); }
  return end;
}
/* infantry: each soldier leads two squads of six. They go after the enemy by themselves and fire on the move; once sent somewhere they hold there until told otherwise */
const OFF = [[12, -9], [12, 9], [-3, -17], [-3, 17], [-15, -8], [-15, 9]], ROLE = [['mg', 'rifle', 'rifle', 'rifle', 'mg', 'rifle'], ['rocket', 'rifle', 'rocket', 'rifle', 'snipe', 'rifle'], ['snipe', 'snipe', 'rifle', 'rifle', 'rifle', 'rifle']], ROLET = [['mg', 'medic', 'rifle', 'rifle', 'mg', 'rifle'], ['rocket', 'medic', 'rocket', 'rifle', 'rifle', 'rifle'], ['mg', 'medic', 'rocket', 'mg', 'rifle', 'rifle']], REACH = [235, 225, 330], RCH = s => s.pa ? 260 : REACH[s.k], FALL = 3, blk = (x, y) => { const t = tile(x, y); return t === '#' || t === '~' || t === 'H'; };
function free(x, y) { x = clamp(x, 16, WW - 16); y = clamp(y, 16, WH - 16); if (!blk(x, y)) return [x, y]; for (let d = 32; d < 260; d += 24) for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, X = x + Math.cos(a) * d, Y = y + Math.sin(a) * d; if (X > 16 && Y > 16 && X < WW - 16 && Y < WH - 16 && !blk(X, Y)) return [X, Y]; } return [x, y]; }
const PARA = Array(6).fill('rifle'), rolesOf = s => s.pa ? PARA : !G.menu && TANKS[G.P[s.o]?.ti]?.inf === 'truck' ? ROLET[s.k % 3] : ROLE[s.k % 3];
function men(s) { if (inTruck(s) || s.pt > 0) return []; const c = Math.cos(s.h), n = Math.sin(s.h), a = []; for (let i = 0; i < 6; i++) if (s.hp[i] > 0) a.push([s.x + OFF[i][0] * c - OFF[i][1] * n, s.y + OFF[i][0] * n + OFF[i][1] * c, i]); return a; }
const sqs = i => G.S.filter(s => s.o === i).map(s => s.k), p2k = s => G.P[s.o].bk, squad = (o, k) => G.S.find(s => s.o === o && s.k === k), alive = s => !inTruck(s) && !(s.pt > 0) && s.hp.some(h => h > 0);
function placeSquad(s) { if (s.pa) { Object.assign(s, { hp: Array(6).fill(0), pt: 0, resp: 1e9, go: null, wp: null, tgt: 0, tk: 0, hold: 0, x: s.x || 0, y: s.y || 0, rx: s.x || 0, ry: s.y || 0, h: s.h || 0, side: 1, hu: 0, rt: 0, rf: 0, at: 1, sc: 0, show: 0, in: 0 }); return; } const p = G.P[s.o], d = p.team ? -1 : 1, far = G.m.mode === 1 ? 290 : 92; [s.x, s.y] = free((p.team ? WW - 96 : 96) + d * (s.k ? 26 : 62), p.sy + (s.k > 1 ? 0 : s.k ? far : -far) * .6); s.hold = 0; s.hu = rnd(.5, 1.500); s.side = s.k ? 1 : -1; s.rx = s.x; s.ry = s.y; s.h = p.team ? Math.PI : 0; s.hp = Array(6).fill(100); s.go = null; s.tgt = 0; s.resp = 20; s.rt = 0; s.wp = null; s.rf = rnd(0, .5); s.at = rnd(2, 5); s.sc = 0; s.show = 0; s.in = 0; }
function mkSquads() { G.S = []; G.T = []; for (const p of G.P) if (p.def.inf) for (let k = 0; k < (p.d0 ? 3 : 2); k++) { const s = { o: p.i, k, team: p.team, na: p.def.na }; placeSquad(s); s.in = p.d0 ? 1 : 0; G.S.push(s); } for (const p of G.P) if (p.def.pj) for (let k = 0; k < (G.m.mode === 1 ? p.def.pj : 4); k++) { const s = { o: p.i, k, pa: 1, team: p.team, na: p.def.na }; placeSquad(s); G.S.push(s); } }
function jump(p) { // the emptiest squad goes back up and jumps again; with everyone still fighting there is nobody left to send
  const c = Math.cos(p.h), n = Math.sin(p.h), X = p.x + c * p.def.sp * .35, Y = p.y + n * p.def.sp * .35; if (X < 20 || Y < 20 || X > WW - 20 || Y > WH - 20) { p.cd = .4; fxEv('nojump', p.x, p.y, 1, p.i); return; }
  const up = s => s.hp.filter(h => h > 0).length, two = G.S.filter(s => s.o === p.i && s.pa && !(s.pt > 0) && up(s) < 4).sort((a, b) => up(a) - up(b)).slice(0, 2); if (!two.length) { p.cd = .4; fxEv('nojump', p.x, p.y, 2, p.i); return; }
  two.forEach((s, j) => { const e = two.length > 1 ? j * 2 - 1 : 0; [s.x, s.y] = free(X - n * e * 30 - c * j * 34, Y + c * e * 30 - n * j * 34); s.rx = s.x; s.ry = s.y; s.h = p.h; s.hp = Array(6).fill(100); s.pt = FALL + j * .55; s.go = null; s.wp = null; s.hold = 0; s.hu = 0; s.tgt = 0; s.tk = 0; s.sc = 0; s.rf = .3; s.at = 1; s.rt = 0; s.show = 1; }); fxEv('jump', p.x, p.y, two[0].x, two[0].y);
}
function hurtMan(s, i, d) { if (s.hp[i] <= 0) return; s.hp[i] -= d * .55 * (tile(s.x, s.y) === '*' ? .6 : 1); if (s.hp[i] <= 0) { s.hp[i] = 0; V.fall(s, i); } }
function sqHid(s, team) { return s.team !== team && !(s.show > 0) && tile(s.x, s.y) === '*' && !G.P.some(q => q.team === team && !q.dead && Math.hypot(q.x - s.x, q.y - s.y) < 150) && !G.S.some(q => q.team === team && alive(q) && Math.hypot(q.x - s.x, q.y - s.y) < 130); }
const clearWalk = (x, y, x2, y2) => { const d = Math.hypot(x2 - x, y2 - y), n = Math.ceil(d / 14); for (let i = 1; i <= n; i++) { const a = x + (x2 - x) * i / n, b = y + (y2 - y) * i / n; if (blk(a - 9, b - 9) || blk(a + 9, b + 9) || blk(a - 9, b + 9) || blk(a + 9, b - 9)) return false; } return true; };
function sendSquad(s, x, y) { if (x < 0) { s.hold = 0; s.go = null; s.hu = 0; return; } s.hold = 1; s.go = free(x, y); s.rt = 0; s.wp = null; }
function hunt(s) { hunt0(s); const q = s.sh; s.sh = null; if (q) { const [x, y] = beach(q, s); s.go = free(x + s.side * 26, y - 10); } }
function hunt0(s) { if (G.F && s.k) { const f = flagFor(s.x, s.y, s.team); if (f) { s.go = free(f.x + rnd(-24, 24), f.y + rnd(-24, 24)); return; } } // the nearest thing worth attacking, tanks first, approached to firing distance and circled
  let q = null, b = 1e9; for (const f of G.P) if (f.team !== s.team && !f.dead && !f.def.air && !hidden(f, s.team)) { const d = Math.hypot(f.x - s.x, f.y - s.y) * (f.def.inf ? 1.150 : f.def.ship ? 1.7 : 1); if (d < b) { b = d; q = f; } } for (const f of G.S) if (f.team !== s.team && alive(f) && !sqHid(f, s.team)) { const d = Math.hypot(f.x - s.x, f.y - s.y) * 1.400; if (d < b) { b = d; q = f; } } if (!q) for (const f of G.A) if (f.team !== s.team && f.hp > 0) { const d = Math.hypot(f.x - s.x, f.y - s.y); if (d < b) { b = d; q = f; } }
  if (G.K) { if (s.team !== G.df) { const d = Math.hypot(G.K.x - s.x, G.K.y - s.y) * (s.k ? .7 : 1); if (d < b) { b = d; q = G.K; } } else if (!q || Math.hypot(q.x - G.K.x, q.y - G.K.y) > 560) { const [x, y] = guard(); if (Math.hypot(x - s.x, y - s.y) > 150) s.go = free(x + rnd(-40, 40), y + (s.k % 2 ? 110 : -110) + rnd(-30, 30)); return; } }
  if (!q) return; if (q.def?.ship) { s.sh = q; return; } const d = Math.hypot(q.x - s.x, q.y - s.y), see = d < RCH(s) && los(s.x, s.y, q.x, q.y); if (Math.random() < .12) s.side *= -1; if (!see) { s.go = free(q.x, q.y); s.rt = Math.min(s.rt, .2); } else { const a = Math.atan2(s.y - q.y, s.x - q.x) + s.side * .42, r = clamp(d * .9, 125, 185); s.go = free(q.x + Math.cos(a) * r, q.y + Math.sin(a) * r); s.wp = null; } }
function order(k, x, y) { // k 0..2, or 3 for all of them
  const p = me(); if (!p.def.inf) return; const list = k > 2 ? sqs(p.i) : [k]; list.forEach((n, j) => { const [X, Y] = free(x, y + (j - (list.length - 1) / 2) * 60); G.ord[n] = [G.ord[n][0] + 1, X | 0, Y | 0]; if (G.host) { const s = squad(p.i, n); if (s && alive(s)) sendSquad(s, X, Y); } V.flag(X, Y); }); snd('abil', .6); G.sel = null; sqHud();
}
function riders(s, p, dt) { // rifles and machine guns at soldiers and planes, a rocket now and then at a tank
  const bk = p.bot ? .3 + .4 * p.bk : 1, n = s.hp.filter((h, i) => h > 0 && rolesOf(s)[i] !== 'medic').length; if (!n) return;
  if ((s.sc -= dt) <= 0) { s.sc = .3; s.ri = 0; s.tk = 0; let bd = 300, tk = 340; G.S.forEach((q, i) => { if (q.team !== s.team && alive(q)) { const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < bd && !sqHid(q, s.team) && los(p.x, p.y, q.x, q.y)) { bd = d; s.ri = 1 + i; } } }); for (const q of G.P) if (q.team !== s.team && !q.dead && !hidden(q, s.team)) { const d = Math.hypot(q.x - p.x, q.y - p.y); if (q.def.inf || q.def.air) { if (d < bd + (q.def.air ? 60 : 0) && sees(p.x, p.y, q)) { bd = d; s.ri = 100 + q.i; } } if (!q.def.inf || q.def.truck) if (d < tk && sees(p.x, p.y, q)) { tk = d; s.tk = 100 + q.i; } } }
  if ((s.rf -= dt) <= 0 && s.ri) { s.rf = .75; const hit = .2 * bk, q = aimAt(s.ri); if (s.ri < 100) { const l = men(q); for (let i = 0; i < n && l.length; i++) if (Math.random() < hit) hurtMan(q, l[Math.random() * l.length | 0][2], rnd(28, 55)); } else if (q && !q.dead) hurt(q, n * hit * (q.def.air ? 3 : 8), s.o); }
  if (s.k > 0 && (s.at -= dt) <= 0) { const q = s.tk && G.P[s.tk - 100]; if (!q || q.dead || !s.hp.some((h, i) => h > 0 && rolesOf(s)[i] === 'rocket')) { s.at = .6; return; } s.at = rnd(5.5, 7.5) * (p.bot ? 2.2 - p.bk : 1); p.fx.show = Math.max(p.fx.show || 0, 1.5); const W = WP[RKT], tt = Math.hypot(q.x - p.x, q.y - p.y) / W.s, a = Math.atan2(q.y + q.vy * tt - p.y, q.x + q.vx * tt - p.x) + rnd(-.05, .05), b = { id: G.bid++, x: p.x + Math.cos(a) * 30, y: p.y + Math.sin(a) * 30, a, w: RKT, o: p.i, l: .7, pen: W.pen, d: W.d / p.mul, rc: 0, hit: null, sq: 1, up: q.def.air || 0 }; G.B.push(b); showShot(b); }
}
function simSquads(dt) {
  heals(dt); for (const s of G.S) {
    if (inTruck(s)) { const p = G.P[s.o]; s.x = s.rx = p.x; s.y = s.ry = p.y; s.h = p.h; s.tgt = 0; s.hp.forEach((h, i) => { if (h > 0) s.hp[i] = Math.min(100, h + 5 * dt); }); if (G.cd <= 0) { riders(s, p, dt); s.tgt = s.ri || 0; } if (!s.hp.some(h => h > 0)) { s.in = 0; s.resp = 20; } continue; }
    if (s.pt > 0) { s.pt = Math.max(0, s.pt - dt); s.tgt = 0; continue; }
    if (G.pr > 0 && s.team !== G.df) { s.tgt = 0; continue; }
    if (!alive(s)) { s.tgt = 0; s.resp -= dt; if (s.resp <= 0) placeSquad(s); continue; } s.show -= dt; let mv = false;
    if (!s.hold && (s.hu -= dt) <= 0) { s.hu = rnd(.7, 1.200); hunt(s); }
    if (s.go) { let [tx, ty] = s.go; if (!clearWalk(s.x, s.y, tx, ty)) { if ((s.rt -= dt) <= 0 || !s.wp) { s.rt = .6; s.wp = route(s, tx, ty); } if (s.wp) [tx, ty] = s.wp; else { s.go = null; tx = s.x; ty = s.y; } } const dx = tx - s.x, dy = ty - s.y, d = Math.hypot(dx, dy); if (d < 5) { if (s.wp && s.go && Math.hypot(s.go[0] - s.x, s.go[1] - s.y) > 6) { s.rt = 0; s.wp = null; } else s.go = null; } else { mv = true; const v = Math.min(d, (s.tgt && !s.hold ? 31 : 42) * dt); s.x += dx / d * v; s.y += dy / d * v; s.h += angd(s.h, Math.atan2(dy, dx)) * Math.min(1, dt * 5); } }
    if ((s.sc -= dt) <= 0) { s.sc = .3; s.tgt = 0; let bd = RCH(s), tk = RCH(s) + 15, t2 = 0; G.S.forEach((q, i) => { if (q.team !== s.team && alive(q)) { const d = Math.hypot(q.x - s.x, q.y - s.y); if (d < bd && !sqHid(q, s.team) && los(s.x, s.y, q.x, q.y)) { bd = d; s.tgt = 1 + i; } } }); for (const q of G.P) if (q.team !== s.team && !q.dead) { const d = Math.hypot(q.x - s.x, q.y - s.y); if (d < tk + (q.def.air ? 90 : 0) && !hidden(q, s.team) && sees(s.x, s.y, q)) { tk = d; t2 = 100 + q.i; } } if (!s.tgt && !t2) G.A.forEach((q, i) => { if (q.team !== s.team && q.hp > 0 && Math.hypot(q.x - s.x, q.y - s.y) < RCH(s) && los(s.x, s.y, q.x, q.y)) s.tgt = 300 + i; }); if (G.K && s.team !== G.df && Math.hypot(G.K.x - s.x, G.K.y - s.y) < RCH(s) + 40) { if (!s.tgt && !t2) s.tgt = 320; if (!t2) t2 = 320; } s.tk = t2; if (t2 && t2 < 300 && (!s.tgt || G.P[t2 - 100].def.air && Math.random() < .5)) s.tgt = t2; }
    if (s.tgt) { const q = aimAt(s.tgt); if (q) s.h += angd(s.h, Math.atan2(q.y - s.y, q.x - s.x)) * Math.min(1, dt * 4); }
    if ((s.rf -= dt) <= 0 && s.tgt) { s.rf = (s.pa ? .45 : [.42, .7, 1][s.k]) * (mv ? 1.250 : 1); s.show = 1.5; const n = men(s).length, hit = (mv ? .21 : .28) * (G.P[s.o].bot ? .3 + .4 * G.P[s.o].bk : 1); if (s.tgt < 100) { const q = G.S[s.tgt - 1], l = men(q); for (let i = 0; i < n && l.length; i++) if (Math.random() < hit) { const m = l[Math.random() * l.length | 0]; hurtMan(q, m[2], rnd(28, 55) * (s.k === 2 && !s.pa ? 1.8 : 1)); } } else if (s.tgt === 320) hurtK(n * hit * 7, s.o); else if (s.tgt >= 300) hurtAA(G.A[s.tgt - 300], n * hit * 14, 1); else { const q = G.P[s.tgt - 100]; if (q) hurt(q, q.def.air ? n * hit * 2.5 : q.def.inf ? n * hit * 9 : (s.pa ? n * 1.1 : s.k === 0 ? n * .9 : 0) * (q.def.ship ? .15 : 1), s.o); } }
    if (s.k > 0 && (s.at -= dt) <= 0 && s.tk) { const q = aimAt(s.tk), w = RKT; if (q && !q.dead && s.hp.some((h, i) => h > 0 && !/rifle|medic/.test(rolesOf(s)[i]))) { s.at = rnd(6, 8) * (G.P[s.o].bot ? 2.2 - p2k(s) : 1); s.show = 2; const i = s.hp.findIndex((h, i) => h > 0 && !/rifle|medic/.test(rolesOf(s)[i])), m = men(s).find(m => m[2] === i), p = G.P[s.o], W = WP[w], tt = Math.hypot(q.x - m[0], q.y - m[1]) / W.s, a = Math.atan2(q.y + q.vy * tt - m[1], q.x + q.vx * tt - m[0]) + rnd(-.05, .05) * (mv ? 1.800 : 1), b = { id: G.bid++, x: m[0] + Math.cos(a) * 12, y: m[1] + Math.sin(a) * 12, a, w, o: p.i, l: .7, pen: W.pen, d: W.d / p.mul, rc: 0, hit: null, sq: 1, up: q.def.air || 0 }; G.B.push(b); showShot(b); } else s.at = 1; }
    for (const q of G.P) if (q.team !== s.team && !q.dead && !q.def.air && Math.hypot(q.vx, q.vy) > 14) men(s).forEach(([x, y, i]) => { if (Math.hypot(q.x - x, q.y - y) < 19) hurtMan(s, i, 400); });
  }
}
const aimAt = c => c === 320 ? G.K : c >= 300 ? G.A[c - 300] : c >= 200 ? G.T.find(t => t.o === c - 200) : c >= 100 ? G.P[c - 100] : G.S[c - 1];
/* the soldier's turret: a small gun behind sandbags that picks its own targets */
const TDEF = { hl: 11, hwid: 11, ar: [0, 0, 0], sl: [1, 1, 1], r: 13 };
function mkTurret(o, x, y) { const bs = o > 9, own = bs ? Math.max(0, G.P.findIndex(p => p.team === G.df)) : o, p = G.P[own]; return { tur: 1, own, bs, o, team: p.team, na: p.def.na, x, y, rx: x, ry: y, vx: 0, vy: 0, h: 0, a: bs ? G.K?.h || 0 : p.a, hp: bs ? 900 : 500, max: bs ? 900 : 500, life: bs ? 1e9 : 45, rl: 1, ms: 0, sc: 0, tgt: 0, fx: {}, def: TDEF, i: 200 + o }; }
function hurtT(t, d) { if (t.hp <= 0) return; t.hp -= d; V.hurt(t, d); if (t.hp <= 0) { G.T.splice(G.T.indexOf(t), 1); fxEv('pop', t.x, t.y); } }
function simTurrets(dt) {
  for (const t of [...G.T]) {
    if ((t.life -= dt) <= 0) { hurtT(t, 9999); continue; } for (const q of G.P) if (q.team !== t.team && !q.dead && !q.def.inf && !q.def.air && Math.hypot(q.x - t.x, q.y - t.y) < 30 && Math.hypot(q.vx, q.vy) > 12) { hurtT(t, 9999); break; } if (t.hp <= 0) continue;
    if ((t.sc -= dt) <= 0) { t.sc = .3; t.tgt = 0; let b = t.bs ? 430 : 340; for (const q of G.P) if (q.team !== t.team && !q.dead) { const d = Math.hypot(q.x - t.x, q.y - t.y); if (d < b && !hidden(q, t.team) && sees(t.x, t.y, q)) { b = d; t.tgt = 100 + q.i; } } b = Math.min(b, 280); G.S.forEach((q, i) => { if (q.team !== t.team && alive(q)) { const d = Math.hypot(q.x - t.x, q.y - t.y); if (d < b && !sqHid(q, t.team) && los(t.x, t.y, q.x, q.y)) { b = d; t.tgt = 1 + i; } } }); }
    t.rl -= dt; t.ms -= dt; const q = aimAt(t.tgt); if (!q) continue; const w = Math.atan2(q.y + (q.vy || 0) * .25 - t.y, q.x + (q.vx || 0) * .25 - t.x), e = angd(t.a, w); t.a += clamp(e, -dt * 2.600, dt * 2.600); if (Math.abs(e) > .12) continue;
    if (t.tgt >= 100 && !q.def.inf) { if (t.rl <= 0) { t.rl = 1.9; const p = G.P[t.own], b = { id: G.bid++, x: t.x + Math.cos(t.a) * 20, y: t.y + Math.sin(t.a) * 20, a: t.a + rnd(-.03, .03), w: TUR, o: t.own, tk: t.o, l: WP[TUR].l * (t.bs ? 1.3 : 1), pen: WP[TUR].pen, d: WP[TUR].d / p.mul, rc: 0, hit: null, sq: 1, up: q.def.air || 0 }; G.B.push(b); showShot(b); } }
    else if (t.ms <= 0) { t.ms = .14; if (t.tgt >= 100) { if (Math.random() < .3) hurt(q, 16, t.own); } else { const l = men(q); if (l.length && Math.random() < .26) hurtMan(q, l[Math.random() * l.length | 0][2], rnd(30, 60)); } }
  }
}
/* anti-air guns: two a side in big matches, one in 1v1. Two men work each gun with rifles slung on their backs, and unsling them when soldiers come close */
const ADEF = { hl: 15, hwid: 15, ar: [0, 0, 0], sl: [1, 1, 1], r: 16 };
function mkAA() {
  G.A = []; const rows = G.m.mode === 1 ? [5] : [2, 12]; for (const team of [0, 1]) for (const r0 of rows) { let c = 3, r = r0; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [2, 0], [-1, 0]]) if (MAPS[G.m.map].m[r0 + b]?.[3 + a] === '.') { c = 3 + a; r = r0 + b; break; }
    if (team) { c = GW - 1 - c; r = LH - 1 - r; } const x = (c + .5) * T, y = (r + .5) * T; G.A.push({ aa: 1, team, x, y, rx: x, ry: y, vx: 0, vy: 0, h: 0, a: team ? Math.PI : 0, hp: 650, max: 650, men: [100, 100], tgt: 0, rl: 1, ms: 0, sc: rnd(0, .3), rs: 0, cr: 0, fx: {}, def: ADEF, i: 300 + G.A.length, na: G.P.find(p => p.team === team).def.na.replace(/France|Japan/, 'UK') }); }
}
function hurtAA(t, d, small) { if (t.hp <= 0) return; const m = t.men.findIndex(h => h > 0); if (small && m >= 0 && Math.random() < .65) { t.men[m] = Math.max(0, t.men[m] - d * 1.5); t.cr = 14; return; } t.hp -= small ? d * .4 : d; V.hurt(t, small ? d * .4 : d); if (t.men.every(h => h <= 0)) t.cr = 14; if (t.hp <= 0) { t.hp = 0; t.rs = 30; t.tgt = 0; fxEv('pop', t.x, t.y); } }
function simAA(dt) {
  for (const t of G.A) {
    const own = G.P.find(p => p.team === t.team), by = -1 - t.team; if (t.hp <= 0) { if ((t.rs -= dt) <= 0) { t.hp = t.max; t.men = [100, 100]; fxEv('deploy', t.x, t.y); } continue; }
    for (const q of G.P) if (q.team !== t.team && !q.dead && !q.def.inf && !q.def.air && Math.hypot(q.x - t.x, q.y - t.y) < 30 && Math.hypot(q.vx, q.vy) > 12) hurtAA(t, 9999); if (t.hp <= 0) continue;
    const n = t.men.filter(h => h > 0).length; if (n < 2 && (t.cr -= dt) <= 0) { t.men = [100, 100]; t.cr = 14; } if (!n) { t.tgt = 0; continue; }
    if ((t.sc -= dt) <= 0) { t.sc = .25; t.tgt = 0; let b = 500; for (const q of G.P) if (q.def.air && q.team !== t.team && !q.dead) { const d = Math.hypot(q.x - t.x, q.y - t.y); if (d < b) { b = d; t.tgt = 100 + q.i; } }
      if (!t.tgt) { b = 240; G.S.forEach((q, i) => { if (q.team !== t.team && alive(q)) { const d = Math.hypot(q.x - t.x, q.y - t.y); if (d < b && !sqHid(q, t.team) && los(t.x, t.y, q.x, q.y)) { b = d; t.tgt = 1 + i; } } }); for (const q of G.P) if (q.def.inf && q.team !== t.team && !q.dead) { const d = Math.hypot(q.x - t.x, q.y - t.y); if (d < b && !hidden(q, t.team) && los(t.x, t.y, q.x, q.y)) { b = d; t.tgt = 100 + q.i; } } } }
    const q = aimAt(t.tgt); t.rl -= dt; t.ms -= dt; if (!q) continue;
    if (q.def?.air) { const d = Math.hypot(q.x - t.x, q.y - t.y), tt = d / WP[AAW].s, w = Math.atan2(q.y + q.vy * tt - t.y, q.x + q.vx * tt - t.x), e = angd(t.a, w); t.a += clamp(e, -dt * 2.4, dt * 2.4); if (Math.abs(e) < .1 && t.rl <= 0) { t.rl = n > 1 ? .2 : .38; const a = t.a + rnd(-.075, .075), b = { id: G.bid++, x: t.x + Math.cos(a) * 24, y: t.y + Math.sin(a) * 24, a, w: AAW, o: own.i, l: WP[AAW].l, pen: 30, d: WP[AAW].d / own.mul, rc: 0, hit: null, sq: 1, up: 1, aa: 1 }; G.B.push(b); showShot(b); } }
    else if (t.ms <= 0) { t.ms = .9; for (let i = 0; i < n; i++) if (Math.random() < .35) { if (t.tgt >= 100) hurt(q, 16, by); else { const l = men(q); if (l.length) hurtMan(q, l[Math.random() * l.length | 0][2], rnd(30, 60)); } } }
  }
}
function mgun(p, dt) { // the hull machine gun looks after infantry by itself
  if (p.def.inf && !p.def.truck || p.def.air) { p.mgt = 0; return; }
  if ((p.ms = (p.ms || 0) - dt) <= 0) { p.ms = .3; p.mgt = 0; { let b = p.def.ship ? 450 : 400; for (const q of G.P) if (q.def.air && q.team !== p.team && !q.dead) { const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < b) { b = d; p.mgt = 100 + q.i; } } if (p.mgt) return; } let bd = 270; G.S.forEach((q, i) => { if (q.team !== p.team && alive(q)) { const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < bd && !sqHid(q, p.team) && los(p.x, p.y, q.x, q.y)) { bd = d; p.mgt = 1 + i; } } }); for (const q of G.P) if (q.def.inf && q.team !== p.team && !q.dead) { const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < bd && !hidden(q, p.team) && los(p.x, p.y, q.x, q.y)) { bd = d; p.mgt = 100 + q.i; } } }
  if (p.mgt && (p.mr = (p.mr || 0) - dt) <= 0) { p.mr = .16; if (p.mgt >= 100) { const q = G.P[p.mgt - 100]; if (q.dead) p.mgt = 0; else if (Math.random() < (q.def.air ? .42 : .25) * (p.bot ? .35 + .4 * p.bk : 1)) hurt(q, q.def.air ? p.def.ship ? 26 : 17 : 13, p.i); return; } const l = men(G.S[p.mgt - 1]); if (!l.length) p.mgt = 0; else if (Math.random() < .2) hurtMan(G.S[p.mgt - 1], l[Math.random() * l.length | 0][2], rnd(30, 60)); }
}
let sqKey = '';
function sqHud() { const b = $('sq'); if (!G || G.menu) return; if (!me().def.inf) { if (sqKey !== '-') { sqKey = '-'; b.replaceChildren(); } return; } const i = G.ctrl[0], held = k => { const s = squad(i, k); return G.host ? s.hold : G.ord[k][0] > 0 && G.ord[k][1] >= 0; }, key = sqs(i).map(k => squad(i, k).hp.map(h => Math.ceil(h / 20)).join('') + (G.sel === k || G.sel === 3) + held(k) + inTruck(squad(i, k))).join(); if (key === sqKey) return; sqKey = key; b.innerHTML = sqs(i).map(k => { const s = squad(i, k), on = G.sel === k || G.sel === 3; return `<button data-k="${k}" class="${on ? 'on' : ''} ${alive(s) ? '' : 'out'}" aria-label="Squad ${k + 1}, ${held(k) ? 'holding' : 'attacking'}"><b>${k + 1}${ico(['mg', 'rocket', 'medic'][k])}</b><span>${s.hp.map(h => `<i style="--h:${Math.ceil(h / 20) * 20}%"></i>`).join('')}</span><small>${inTruck(s) ? 'Riding' : on ? 'Click ground' : held(k) ? 'Holding' : 'Attacking'}</small></button>`; }).join(''); }

/* network: presence only, so viewers who cannot send events can still play */
const packP = p => [p.x | 0, p.y | 0, Math.round(p.h * 50), Math.round(p.a * 50), Math.ceil(p.hp), FX.reduce((s, k, i) => s | (p.fx[k] > 0 ? 1 << i : 0), 0), Math.round(p.cd * 10), p.dead ? Math.ceil(p.resp * 10) : -1, p.k, p.d, Math.round(p.dm), p.rv, p.def.air ? Math.round((p.heat || 0) * 50) + (p.hot ? 100 : 0) : Math.max(0, Math.round(p.rl * 20)), p.mgt || 0, p.tk ? [p.tk.x | 0, p.tk.y | 0, Math.round(p.tk.h * 50)] : 0];
function pack() { return { e: G.epoch, q: ++G.seq, id: G.m.id, t: +G.t.toFixed(1), c: +G.cd.toFixed(2), s: G.sc.map(v => +v.toFixed(1)), y: [G.rn, +G.rdT.toFixed(1), G.rw, +G.pr.toFixed(1), G.K ? Math.ceil(G.K.hp) : 0], w: G.F ? G.F.map(f => [f.o, Math.round(f.v * 50), f.w | 0]) : 0, o: G.over, p: G.P.map(packP), b: G.B.map(b => [b.id, b.x | 0, b.y | 0, Math.round(b.a * 50), b.w, b.o, (b.up ? 1 : 0) | (b.air ? 2 : 0) | (b.aa || b.arc ? 4 : 0) | (b.ln | 0) >> 3 << 3]), m: G.M.map(m => [m.id, m.x | 0, m.y | 0, m.o]), k: G.crates.map(c => +c.up).join(''), h: G.pick.map(c => +c.up).join(''), v: G.ev, f: G.kf, n: G.n, i: G.S.map(s => s.pa && !(s.pt > 0) && !s.hp.some(h => h > 0) ? 0 : [s.x | 0, s.y | 0, s.hp.map(h => h > 0 ? Math.max(1, Math.round(h / 11.2)) : 0).join(''), s.tgt, Math.round(s.h * 10), s.pa ? Math.ceil((s.pt || 0) * 20) : +!!s.in]), u: G.T.map(t => [t.o, t.x | 0, t.y | 0, Math.round(t.a * 50), Math.ceil(t.hp), t.tgt]), a: G.A.map(t => [Math.round(t.a * 50), Math.ceil(t.hp), t.men.map(h => Math.ceil(h)).join('.'), t.tgt]), z: G.P.map(p => p.peer && Number.isFinite(p.lasti) ? p.lasti : 0) }; }
/* ping: every message is numbered and the other side sends the latest number back, so the gap is a real round trip */
const PING = { net: 0, srv: 0, sent: new Map(), seen: new Map(), hist: new Map(),
  out(q, now) { this.sent.set(q, now); if (this.sent.size > 120) this.sent.delete(this.sent.keys().next().value); },
  back(who, q, now) { if (!q || this.seen.get(who) === q) return; this.seen.set(who, q); const t = this.sent.get(q); if (t === undefined) return; const h = this.hist.get(who) || []; h.push(now - t); if (h.length > 15) h.shift(); this.hist.set(who, h); const m = [...this.hist.values()].map(a => [...a].sort((x, y) => x - y)[a.length >> 1]); this.net = Math.max(1, Math.round(Math.max(...m))); },
  clear() { this.net = 0; this.sent.clear(); this.seen.clear(); this.hist.clear(); },
  async probe() { if (document.hidden) return; const c = new AbortController(), k = setTimeout(() => c.abort(), 4000), t = performance.now(); try { const r = await fetch('LICENSE.txt', { cache: 'no-store', signal: c.signal }); if (!r.ok) throw 0; await r.arrayBuffer(); const e = performance.getEntriesByType('resource').filter(e => e.name.endsWith('/LICENSE.txt')).pop(); performance.clearResourceTimings(); const v = e && e.requestStart > 0 && e.responseStart > e.requestStart ? e.responseStart - e.requestStart : performance.now() - t; /* the browser's own network timing, so a busy page does not count */ this.srv = Math.max(1, Math.round(this.srv ? this.srv * .6 + v * .4 : v)); } catch { if (this.miss = !this.miss) return clearTimeout(k); this.srv = 0; } clearTimeout(k); this.show(); },
  show() { const v = G && !G.menu && G.net ? this.net : this.srv; for (const e of document.querySelectorAll('.ping')) { e.className = 'ping ' + (!v ? '' : v < 90 ? 'g' : v < 180 ? 'm' : 'b'); e.lastElementChild.textContent = v ? v + ' ms' : 'Ping --'; } } };
setInterval(() => PING.show(), 500);
// how fast another player's aircraft is really going, from how far it moved between messages
function airV(p, d, ms) { const v = ms > 8 && ms < 600 ? clamp(d / ms * 1000, p.def.sp * .4, p.def.sp * 1.12) : p.def.sp; p.v = p.v ? p.v + (v - p.v) * .3 : v; p.vx = Math.cos(p.h) * p.v; p.vy = Math.sin(p.h) * p.v; }
// speed from the last two places it really was; roll() moves it on until the next message comes
function glide(p, x, y, now) { const dt = (now - (p.gAt || 0)) / 1000; if (dt > .5 || p.gx === undefined || Math.hypot(x - p.gx, y - p.gy) > 90) { p.vx = p.vy = 0; } else if (dt > .012) { const k = Math.min(1, dt * 4), m = p.def.sp * 1.9; p.vx += (clamp((x - p.gx) / dt, -m, m) - p.vx) * k; p.vy += (clamp((y - p.gy) / dt, -m, m) - p.vy) * k; } else return; p.gx = x; p.gy = y; p.gAt = now; }
function roll(p, now, dt) { if (p.dead || p.def.air || now - (p.gAt || 0) > 160) return; const x = p.x + p.vx * dt, y = p.y + p.vy * dt; if (p.def.ship ? isSea(x, y) : !solid(tile(x, y))) { p.x = x; p.y = y; } }
function apply(s) {
  if (s.id !== G.m.id || !Array.isArray(s.p) || s.p.length !== G.P.length) return;
  G.t = num(s.t); G.cd = num(s.c); G.sc = [num(s.s?.[0]), num(s.s?.[1])]; if (Array.isArray(s.y)) { G.rn = clamp(num(s.y[0], 1) | 0, 1, 99); G.rdT = num(s.y[1]); G.rw = num(s.y[2], -1); if (G.K) { G.pr = clamp(num(s.y[3]), 0, PREP); const h = clamp(num(s.y[4]), 0, G.K.max); if (h < G.K.hp - 1) V.hurt(G.K, G.K.hp - h); G.K.hp = h; } } if (G.F && Array.isArray(s.w)) G.F.forEach((f, i) => { const a = s.w[i]; if (Array.isArray(a)) { f.o = [0, 1].includes(a[0]) ? a[0] : -1; f.v = clamp(num(a[1]) / 50, -1, 1); f.w = num(a[2]) | 0; } }); G.over = num(s.o, -1); G.epoch = num(s.e, 1);
  G.P.forEach((p, i) => {
    const a = s.p[i]; if (!Array.isArray(a)) return; const mine = G.ctrl.includes(i), dead = num(a[7], -1) >= 0, rv = num(a[11]);
    if (!mine || rv !== p.rv) { const wx = p.def.air ? AX : 0, wy = p.def.air ? AY : 0, nx = clamp(num(a[0]), -wx, WW + wx), ny = clamp(num(a[1]), -wy, WH + wy); const pd = Math.hypot(nx - p.x, ny - p.y), pn = performance.now(); if (rv !== p.rv) { p.rx = nx; p.ry = ny; p.vx = p.vy = 0; } if (!mine && !p.def.air) glide(p, nx, ny, pn); p.x = nx; p.y = ny; p.h = num(a[2]) / 50; if (!mine) p.a = num(a[3]) / 50; p.rv = rv; if (p.def.air && !mine) { airV(p, pd, pn - (p.apAt || 0)); p.apAt = pn; } }
    const hp = num(a[4]); if (hp < p.hp - 1 && !p.dead) showHurt(p, p.hp - hp); p.hp = hp; if (dead && !p.dead) showDeath(p); p.dead = dead; p.resp = num(a[7]) / 10;
    const fl = num(a[5]); FX.forEach((k, j) => p.fx[k] = fl >> j & 1 ? .5 : 0); if (p.d0) { if (p.fx.drive) p.fx.drive = 1e9; setMot(p); const k = a[14]; p.tk = Array.isArray(k) ? { x: clamp(num(k[0]), 0, WW), y: clamp(num(k[1]), 0, WH), h: num(k[2]) / 50 } : null; if (mine && p.wasD !== p.fx.drive > 0) { p.x = clamp(num(a[0]), 0, WW); p.y = clamp(num(a[1]), 0, WH); p.h = num(a[2]) / 50; p.vx = p.vy = 0; } p.wasD = p.fx.drive > 0; } p.cd = num(a[6]) / 10; p.k = num(a[8]); p.d = num(a[9]); p.dm = num(a[10]); if (p.def.air) { p.hot = num(a[12]) >= 100 ? 1 : 0; p.heat = num(a[12]) % 100 / 50 || (p.hot ? 1 : 0); p.rl = 0; p.mgt = 0; } else { const rl = num(a[12]) / 20; if (rl > p.rl + .15) p.rlm = rl; p.rl = rl; p.mgt = num(a[13]); }
  });
  if (Array.isArray(s.u)) { const T0 = new Map(G.T.map(t => [t.o, t])); G.T = s.u.slice(0, 12).filter(a => G.P[a?.[0]] || G.K && a?.[0] > 9 && a[0] < 14).map(a => { const t = T0.get(a[0]) || mkTurret(a[0], num(a[1]), num(a[2])); T0.delete(a[0]); if (Math.hypot(t.x - num(a[1]), t.y - num(a[2])) > 4) { t.x = num(a[1]); t.y = num(a[2]); } t.a = num(a[3]) / 50; t.hp = num(a[4]); t.tgt = num(a[5]) | 0; if (!aimAt(t.tgt)) t.tgt = 0; return t; }); }
  if (Array.isArray(s.i) && s.i.length === G.S.length) G.S.forEach((q, i) => { let a = s.i[i]; if (a === 0) a = [q.x, q.y, '000000', 0, q.h * 10, 0]; if (!Array.isArray(a)) return; const x = clamp(num(a[0]), 0, WW), y = clamp(num(a[1]), 0, WH), mk = String(a[2]); if (Math.hypot(x - q.x, y - q.y) > 120) { q.rx = x; q.ry = y; } q.in = G.P[q.o].d0 && a[5] ? 1 : 0; if (q.pa) { const t = clamp(num(a[5]) / 20, 0, FALL + 1); if (t > (q.pt || 0) + .4) { q.rx = x; q.ry = y; } q.pt = t; } q.x = x; q.y = y; q.h = num(a[4]) / 10; q.tgt = clamp(num(a[3]) | 0, 0, 330); if (!aimAt(q.tgt)) q.tgt = 0; if (q.tgt) q.show = 1; else q.show -= .05; q.hp.forEach((h, j) => { const v = num(mk[j]) * 11.2; if (h > 0 && !v) V.fall(q, j); q.hp[j] = Math.min(100, v); }); });
  if (Array.isArray(s.a)) G.A.forEach((t, i) => { const a = s.a[i]; if (!Array.isArray(a)) return; t.a = num(a[0]) / 50; const hp = clamp(num(a[1]), 0, t.max); if (hp < t.hp - 1) V.hurt(t, t.hp - hp); t.hp = hp; t.men = String(a[2]).split('.').slice(0, 2).map(v => clamp(num(v), 0, 100)); if (t.men.length < 2) t.men = [0, 0]; t.tgt = clamp(num(a[3]) | 0, 0, 299); if (!aimAt(t.tgt)) t.tgt = 0; });
  const old = new Map(G.B.map(b => [b.id, b])), B = [];
  for (const a of (Array.isArray(s.b) ? s.b.slice(0, 100) : [])) { if (!WP[a?.[4]] || !G.P[a[5]]) continue; const id = num(a[0]); let b = old.get(id); const x = num(a[1]), y = num(a[2]); if (b) { old.delete(id); const na = num(a[3]) / 50; if (Math.abs(angd(b.a, na)) > .1) { b.x = x; b.y = y; } else { b.x += (x - b.x) * .4; b.y += (y - b.y) * .4; } b.a = na; } else { b = { id, x, y, a: num(a[3]) / 50, w: a[4], o: a[5], l: .5, pen: WP[a[4]].pen || 40, d: WP[a[4]].d, rc: 0, up: num(a[6]) & 1, air: num(a[6]) & 2, aa: num(a[6]) & 4 && !TANKS[a[4]]?.ship ? 4 : 0, arc: num(a[6]) & 4 && TANKS[a[4]]?.ship ? 1 : 0, ln: num(a[6]) >> 3 << 3 }; if (G.got) showShot(b); } B.push(b); G.bid = Math.max(G.bid, id + 500); }
  old.forEach(showGone); G.B = B;
  G.M = (Array.isArray(s.m) ? s.m.slice(0, 40) : []).filter(a => G.P[a?.[3]]).map(a => ({ id: num(a[0]), x: num(a[1]), y: num(a[2]), o: a[3], arm: 0 }));
  G.crates.forEach((c, i) => { c.up = String(s.k)[i] === '1'; G.g[c.r][c.c] = c.up ? 'B' : '.'; }); G.pick.forEach((c, i) => { c.up = String(s.h)[i] === '1'; if (!c.up) c.t = 8; });
  for (const e of (Array.isArray(s.v) ? s.v : [])) if (e?.[0] > G.seen) { G.seen = e[0]; playFx(e[1], num(e[2]), num(e[3]), num(e[4]), num(e[5])); }
  for (const k of (Array.isArray(s.f) ? s.f : [])) if (k?.[0] > G.ks) { G.ks = k[0]; feed(k[1], k[2]); }
  G.n = num(s.n); G.got = true;
}
function netStep(now) {
  const { room, me: my } = G.net, peers = room.peers(), seat = new Map(G.P.filter(p => p.peer).map(p => [p.peer, p]));
  const here = new Set();
  for (const pe of peers) {
    const p = seat.get(pe.peer); if (!p) continue; here.add(pe.peer); if (pe.peer === my) continue; const { s, i } = pe.presence || {};
    if (s && typeof s === 'object' && num(s.e) > 0) {
      const newer = num(s.e) > G.epoch || (num(s.e) === G.epoch && pe.peer < my);
      if (G.host && newer && s.q !== p.lastq) { G.host = false; room.presence({ s: null }).catch(() => { }); }
      if (!G.host && num(s.e) >= G.epoch && s.q !== p.lastq) { p.lastq = s.q; p.lastAt = now; G.snapAt = now; apply(s); PING.back(pe.peer, num(s.z?.[me().i]), now); }
    }
    if (G.host && Array.isArray(i)) { PING.back(pe.peer, num(i[11]), now);
      if (i[0] !== p.lasti) { p.lasti = i[0]; p.inAt = now; if (p.auto) { p.auto = false; p.rv++; }
        if (num(i[7]) === p.rv && !p.dead) { const x = num(i[1]), y = num(i[2]), lim = 70 + Math.max(p.def.sp * (p.def.air ? 2.3 : 3.4), 300) * Math.min(1, (now - (p.mvAt || now)) / 1000); if (Math.hypot(x - p.x, y - p.y) < lim && (p.def.air || (p.def.ship ? isSea(x, y) : !solid(tile(x, y))))) { const pd = Math.hypot(x - p.x, y - p.y); glide(p, x, y, now); p.x = x; p.y = y; p.h = num(i[3]) / 50; if (p.def.air) airV(p, pd, now - (p.mvAt || 0)); } else p.rv++; }
        p.mvAt = now; p.a = num(i[4]) / 50; p.inp.f = !!i[5]; p.inp.au = i[5] === 2; p.ad = clamp(num(i[8], 300), 0, 700); if (Array.isArray(i[10])) i[10].slice(0, 3).forEach((o, k) => { if (Array.isArray(o) && num(o[0]) > ((p.on ||= [0, 0, 0])[k] || 0)) { p.on[k] = num(o[0]); const s = squad(p.i, k); if (s && alive(s)) sendSquad(s, num(o[1]), num(o[2])); } }); if (num(i[6]) > p.abSeen) { p.abSeen = num(i[6]); if (G.cd <= 0) ability(p); } }
    }
  }
  const age = now - G.start0;
  if (G.host) {
    for (const p of G.P) if (p.peer && p.peer !== my && !p.auto && now - (p.inAt || G.start0) > (p.inAt ? 3500 : 9000)) p.auto = true;
    if (G.wait) { if (age > 7000 || G.P.every(p => !p.peer || p.peer === my || p.inAt)) G.wait = false; else G.cd = 3.4; }
    if (now - G.sendAt > 48) { G.sendAt = now; let s = pack(); while (JSON.stringify(s).length > 3500 && s.b.length) s.b.splice(0, 10); PING.out(s.q, now); room.presence({ s }).catch(() => { }); }
  } else {
    if (now - G.sendAt > 40) { G.sendAt = now; const p = me(); const hp = G.P.filter(q => q.peer && q.peer !== my).sort((a, b) => num(b.lastAt) - num(a.lastAt))[0]; PING.out(G.seq + 1, now); room.presence({ i: [++G.seq, p.x | 0, p.y | 0, Math.round(p.h * 50), Math.round(p.a * 50), p.inp.f ? p.inp.au ? 2 : 1 : 0, G.abn[p.i] || 0, p.rv, p.ad | 0, p.dir || 0, G.ord, num(hp?.lastq)] }).catch(() => { }); }
    const rank = G.P.filter(p => p.peer && p.i < me().i).length;
    if (G.over < 0 && now - G.snapAt > (G.got ? 2600 : 11000) + rank * 1500) { G.host = true; PING.clear(); G.epoch++; G.P.forEach(p => { p.inAt = now; }); G.wait = false; room.presence({ i: null }).catch(() => { }); }
  }
}

const showShot = b => V.shot(b), showGone = b => V.gone(b), showHurt = (p, d) => V.hurt(p, d), showDeath = p => V.death(p), playFx = (...a) => V.fx(...a);
function feed(a, b) { const A = a < 0 ? { name: 'Anti-air', team: -1 - a, def: { inf: 'flak' } } : G.P[a], B = G.P[b]; if (!A || !B || G.menu) return; const d = document.createElement('div'), my = me().team, sp = p => { const q = document.createElement('span'); q.textContent = p.name; q.className = p.team === my ? 'a' : 'b'; return q; }; const k = document.createElement('span'); k.innerHTML = ico(A.def.inf || (A.def.air ? 'plane' : A.def.ship ? 'ship' : 'hit')); d.append(...(A === B ? [k, sp(B)] : [sp(A), k, sp(B)])); $('feed').append(d); while ($('feed').children.length > 4) $('feed').firstChild.remove(); setTimeout(() => d.remove(), 6000); }

/* input */
let STEER = true, AUTOSHOOT = true; const keys = new Set(), mouse = { x: 0, y: 0, down: false }, sticks = new Map();
const GAMEKEYS = /^(Key[WASDEQ]|Digit[1-3]|Arrow\w+|Space|Shift\w+)$/;
addEventListener('keydown', e => { if (!G || G.menu || !$('res').hidden) return; if (GAMEKEYS.test(e.code)) e.preventDefault(); if (!e.repeat) { keys.add(e.code); if (e.code === 'KeyE' || e.code.startsWith('Shift')) press(0); else if (/^Digit/.test(e.code)) pickSq(+e.code[5] - 1); else if (e.code === 'KeyQ') pickSq(3); } });
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); mouse.down = false; sticks.clear(); });
function release(k) { for (const n of k > 2 ? sqs(me().i) : [k]) { G.ord[n] = [G.ord[n][0] + 1, -1, 0]; if (G.host) { const s = squad(me().i, n); if (s) sendSquad(s, -1, 0); } } G.sel = null; snd('abil', .6); sqHud(); }
function pickSq(k) { if (!G || G.menu || !me().def.inf) return; if (k < 3 && !squad(me().i, k)) return; if (G.sel === k) { release(k); return; } G.sel = G.sel === k ? null : k; snd('ui'); sqHud(); }
$('sq').onpointerdown = e => { const b = e.target.closest('[data-k]'); if (b) { e.preventDefault(); pickSq(+b.dataset.k); } };
function orderTap(x, y, right) { // true when the click was for the infantry
  if (!me().def.inf) return right; const [gx, gy] = V.ground(x, y); if (right) { order(G.sel ?? 3, gx, gy); return true; } if (G.sel !== null) { order(G.sel, gx, gy); return true; }
  for (const k of sqs(G.ctrl[0])) { const s = squad(G.ctrl[0], k); if (s && alive(s) && Math.hypot(s.x - gx, s.y - gy) < 24) { pickSq(k); return true; } } return false; }
function press(n) { if (!G || G.cd > 0) return; const p = G.P[G.ctrl[n]]; if (p.dead || p.cd > 0 || frozen(p)) return; if (G.host) ability(p); else G.abn[p.i] = (G.abn[p.i] || 0) + 1; }
let spin = null; cv.onpointerdown = e => { wakeAudio(); if (!G) return; if (G.menu) { spin = e.clientX; cv.setPointerCapture(e.pointerId); return; } if (e.pointerType === 'touch') { if (orderTap(e.clientX, e.clientY)) return; sticks.set(e.pointerId, { t0: performance.now(), x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, left: e.clientX < innerWidth / 2 }); } else { mouse.x = e.clientX; mouse.y = e.clientY; if (!orderTap(e.clientX, e.clientY, e.button === 2)) mouse.down = true; } try { cv.setPointerCapture(e.pointerId); } catch { } };
cv.onpointermove = e => { if (G?.menu) { if (spin !== null) { V.spin((e.clientX - spin) * .008); spin = e.clientX; } return; } const s = sticks.get(e.pointerId); if (s) { s.x = e.clientX; s.y = e.clientY; } else if (e.pointerType !== 'touch') { mouse.x = e.clientX; mouse.y = e.clientY; } };
cv.onpointerup = cv.onpointercancel = e => { spin = null; const s0 = sticks.get(e.pointerId); if (s0 && G && !G.menu && e.type === 'pointerup') { s0.x = e.clientX; s0.y = e.clientY; stickUp(s0); } if (!sticks.delete(e.pointerId) && e.button !== 2) mouse.down = false; };
cv.onwheel = e => { e.preventDefault(); if (!G || G.menu) return; V.zoom(e.deltaY); };
cv.oncontextmenu = e => e.preventDefault(); { const b = $('shell'); b.style.pointerEvents = 'auto'; b.style.touchAction = 'none'; b.onpointerdown = e => { if (!G || G.menu) return; e.preventDefault(); e.stopPropagation(); if (e.pointerType === 'touch') G.touch = true; G.fb = e.pointerId + 1; G.shq = .4; try { b.setPointerCapture(e.pointerId); } catch { } }; b.onpointerup = b.onpointercancel = () => { if (G) G.fb = 0; }; } $('abil').onpointerdown = e => { e.preventDefault(); press(0); };
/* the target lock: whatever enemy is closest to the pointer is held until the pointer has clearly left it. The gun then leads it by itself */
const aimPt = (p, q, ox = 0, oy = 0) => { let t = 0, x = 0, y = 0; const v = p.def.v * (AMMO[p.am] || AMMO[0]).v, bx = p.def.air ? 1 : 1; for (let i = 0; i < 3; i++) { x = q.x + ox + (q.vx || 0) * t; y = q.y + oy + (q.vy || 0) * t; t = Math.max(0, Math.hypot(x - p.x, y - p.y) - p.def.hl * bx * .5) / v; } return [x, y]; };
const unitsOf = p => [...G.P, ...X3()].filter(f => f.team !== p.team && !f.dead && f.hp > 0 && !hidden(f, p.team));
function lockOn(p) { // mouse
  const R1 = p.def.air ? 190 : 112; let q = null, b = 1e9; for (const f of unitsOf(p)) { const s = V.pt(f.rx ?? f.x, f.def.air ? ALT : 10, f.ry ?? f.y), big = f.def.ship || f.base ? 50 : 0, on = !f.def.air && over(f, 4), d = on ? 0 : Math.max(0, Math.hypot(s[0] - mouse.x, s[1] - mouse.y) - big) * (f.aa || f.tur ? 1.35 : 1) * (p.lk === f ? .5 : 1) * (!p.def.air && !p.def.ship && !f.def.air && !sees(p.x, p.y, f) ? 1.6 : 1); if (d < R1 && d < b) { b = d; q = f; } } return q;
}
const over = (f, e = 0) => { const m = V.ground(mouse.x, mouse.y), c = Math.cos(f.h), s = Math.sin(f.h), x = m[0] - f.x, y = m[1] - f.y; return Math.abs(x * c + y * s) < f.def.hl + e && Math.abs(-x * s + y * c) < f.def.hwid + e; };
function setLock(p, q) { if (p.lk !== q) { p.lk = q; p.lkT = G.tm; if (q && p === me()) { snd('ui', .5); if (G.touch) navigator.vibrate?.(12); } } }
function nearestFoe(p) { let q = null, b = 1e9; const top = p.def.rng * 1.1; for (const f of unitsOf(p)) { const e = Math.hypot(f.x - p.x, f.y - p.y), d = e * (f.def.air && !p.def.inf && !p.def.air ? 1.5 : 1) * (f.aa || f.tur ? 1.4 : 1) * (.65 + .35 * f.hp / f.max) * (!p.def.air && !p.def.ship && !sees(p.x, p.y, f) ? 1.8 : 1) * (e > top ? 1.6 : 1) * (p.lk === f ? .72 : 1); if (d < b) { b = d; q = f; } } return q; }
const foeOk = (p, q) => q && !q.dead && q.hp > 0 && !hidden(q, p.team) && Math.hypot(q.x - p.x, q.y - p.y) < p.def.rng * 1.7;
// the enemy a thumb is pointing at: angle first, and the one already held is hard to lose
function coneFoe(p, a) { let q = null, b = 1; for (const f of unitsOf(p)) { const m = aimPt(p, f), d = Math.hypot(m[0] - p.x, m[1] - p.y), top = p.def.rng * 1.12 + f.def.hl; if (d > top) continue; const e = Math.min(Math.abs(angd(a, Math.atan2(m[1] - p.y, m[0] - p.x))), Math.abs(angd(a, Math.atan2(f.y - p.y, f.x - p.x)))), w = Math.max(p.def.air ? .5 : .24, (f.def.hl + 34) / Math.max(60, d)) * (p.lk === f ? 1.6 : 1), k = e / w * (.75 + .25 * d / top) * (!p.def.air && !p.def.ship && !sees(p.x, p.y, f) ? 1.7 : 1); if (k < b) { b = k; q = f; } } return q; }
const RAPID = p => p.def.air || p.def.rl < .55, SW = 74; // these keep firing for as long as the thumb is down; SW: how far the thumb travels for full range
function tapLock(x, y) { const p = me(); let q = null, b = 92; for (const f of unitsOf(p)) { const s = V.pt(f.rx ?? f.x, f.def.air ? ALT : 12, f.ry ?? f.y), d = Math.hypot(s[0] - x, s[1] - y) - (f.def.ship || f.base ? 40 : 0); if (d < b) { b = d; q = f; } } return q; }
function stickUp(s) { // letting go of the right thumb
  const p = me(); if (!p || p.dead || s.left) return; const l = Math.hypot(s.x - s.x0, s.y - s.y0);
  if (s.on) { if (l > 13 || s.far) { if (!RAPID(p)) { G.shq = .4; G.shO = p.of; } p.pin = p.lk; } return; } // back in the middle: nothing is fired
  if (performance.now() - s.t0 < 320) { const q = tapLock(s.x, s.y); if (q) { p.pin = p.pin === q ? null : q; setLock(p, p.pin); } else G.shq = .4; }
}
function readInput(dt) {
  { const p = me(), I = p.inp; G.all = (G.all || 0) + dt; if (!p.dead && (I.f || Math.abs(I.mx || 0) + Math.abs(I.my || 0) > .2) || p.dead) G.act = (G.act || 0) + dt; }
  G.ctrl.forEach((si, n) => {
    const p = G.P[si], I = p.inp, k = c => keys.has(c); if (p.dead) { p.lk = null; I.f = false; return; }
    const tv = p.def.tv * (p.def.air || p.def.ship ? 1 : 1.3), turn = a => { p.ta = a; p.a += clamp(angd(p.a, a), -dt * tv, dt * tv); }, auto = q0 => { const q = q0 || nearestFoe(p); setLock(p, q); if (q) { const o9 = q === p.pin && !AUTOSHOOT && p.of || q === p.pin && G.shq > 0 && p.of || [0, 0], m = aimPt(p, q, o9[0], o9[1]); p.ad = Math.hypot(m[0] - p.x, m[1] - p.y); turn(Math.atan2(m[1] - p.y, m[0] - p.x)); } else turn(p.h); };
    {
      I.mx = (k('KeyD') || k('ArrowRight')) - (k('KeyA') || k('ArrowLeft')); I.my = (k('KeyS') || k('ArrowDown')) - (k('KeyW') || k('ArrowUp')); I.f = mouse.down || k('Space'); I.au = false; I.tank = STEER && !G.touch && (!p.def.inf || !!p.def.truck); I.thr = -I.my; I.str = I.mx;
      if (sticks.size || G.touch) { G.touch = true; I.tank = false; I.f = false; let aimed = false;
        if (p.pin && !foeOk(p, p.pin)) p.pin = null; G.shq = Math.max(0, (G.shq || 0) - dt); if (G.fb) G.shq = Math.max(G.shq, .05);
        for (const s of sticks.values()) { let dx = s.x - s.x0, dy = s.y - s.y0, l = Math.hypot(dx, dy); if (s.left) { if (l > 62) { s.x0 = s.x - dx / l * 62; s.y0 = s.y - dy / l * 62; } if (l > 8) { const m = Math.min(1, l / 45); I.mx = dx / l * m; I.my = dy / l * m; } continue; }
          if (l > SW + 14) { s.x0 = s.x - dx / l * (SW + 14); s.y0 = s.y - dy / l * (SW + 14); l = SW + 14; } if (l < 13 && !s.on) continue; s.on = 1; p.of = null; if (l < 13) { p.lk = null; continue; } aimed = true;
          const a = Math.atan2(dy, dx); s.a = s.a === undefined ? a : s.a + angd(s.a, a) * Math.min(1, dt * 20); const q = coneFoe(p, s.a); setLock(p, q); p.pin = null; s.q = q;
          if (q) { let ox = 0, oy = 0; if (!q.def.air) { const dq = Math.hypot(q.x - p.x, q.y - p.y) || 1, c0 = Math.atan2(q.y - p.y, q.x - p.x), sp9 = clamp(angd(c0, s.a) * dq / (q.def.hl + 26), -1, 1), px = -(q.y - p.y) / dq, py = (q.x - p.x) / dq, h9 = q.h || 0, hx9 = Math.cos(h9), hy9 = Math.sin(h9), wd = Math.abs(px * hx9 + py * hy9) * q.def.hl + Math.abs(-px * hy9 + py * hx9) * q.def.hwid; ox = px * sp9 * wd * .86; oy = py * sp9 * wd * .86; } p.of = [ox, oy]; const m = aimPt(p, q, ox, oy); p.ad = Math.hypot(m[0] - p.x, m[1] - p.y); turn(Math.atan2(m[1] - p.y, m[0] - p.x)); } else { turn(s.a); p.ad = p.def.ship ? p.def.hl * .6 + 60 + clamp((l - 13) / SW, 0, 1) * (p.def.rng - p.def.hl * .6 - 60) : p.def.air ? p.def.rng * .9 : p.def.rng; }
          const at = Math.abs(angd(p.a, p.ta)) < (p.def.air ? .3 : .08); if (RAPID(p)) I.f = at; else if (AUTOSHOOT && G.shq <= 0 && q && at && (p.fo || 0) > .9 && (p.def.ship || sees(p.x, p.y, q)) && Math.hypot(q.x - p.x, q.y - p.y) < p.def.rng + q.def.hl) I.f = true; }
        if (!aimed) { const q = p.pin || (AUTOSHOOT ? nearestFoe(p) : null), d = q ? Math.hypot(q.x - p.x, q.y - p.y) : 1e9; if (q && (p.pin || d < p.def.rng * 1.25)) { auto(q); if (AUTOSHOOT) I.au = true; if (AUTOSHOOT && d < p.def.rng * .97 + q.def.hl && Math.abs(angd(p.a, p.ta)) < (p.def.air ? .3 : .09) && (p.def.ship || sees(p.x, p.y, q))) I.f = true; } else { setLock(p, null); if (AUTOSHOOT) { turn(p.h); p.ad = p.def.rng * .7; } } }
        if (G.shq > 0 && (aimed || !p.lk || Math.abs(angd(p.a, p.ta ?? p.a)) < .3)) { I.f = true; if (!RAPID(p) && p.rl > .05 && G.shq < .1 && p.rl < .8) G.shq = .1; } } // manual: the gun stays where the thumb left it
      else { let m = V.ground(mouse.x, mouse.y); const q = lockOn(p); setLock(p, q); if (q) m = !p.def.air && !q.def.air && over(q, 4) ? aimPt(p, q, m[0] - q.x, m[1] - q.y) : aimPt(p, q); p.ad = Math.hypot(m[0] - p.x, m[1] - p.y); turn(Math.atan2(m[1] - p.y, m[0] - p.x)); }
    }
    if (!G.host) { steady(p, dt); if (p.def.air) { const off = p.x < -170 || p.x > WW + 170 || p.y < -200 || p.y > WH + 200; p.offT = off ? (p.offT || 0) + dt : 0; } } if (!G.host && G.cd <= 0 && !frozen(p)) drive(p, I, dt); else if (!G.host && frozen(p)) p.vx = p.vy = 0;
  });
}

function frame(now) {
  if (!G) return; raf = requestAnimationFrame(frame);
  let gap = (now - G.last) / 1000; G.last = now; G.start0 ??= now; if (gap > 1) G.snapAt = now; let dt = clamp(gap, 0, .1); G.tm += dt;
  G.err = .13; if (G.br.length) bridges(); readInput(dt); if (G.net) { netStep(now); if (!G) return; if (G.over < 0) for (const p of G.P) if (!G.ctrl.includes(p.i) && (!G.host || p.peer && !p.auto)) roll(p, now, dt); } if (!G) return;
  if (G.host) { for (let l = dt; l > .0001; l -= 1 / 60) simulate(Math.min(l, 1 / 60)); }
  else { if (G.over < 0) for (const b of G.B) moveBullet(b, dt, false); }
  KC.draw(dt); hud();
  if (G.over >= 0 && !KC.busy()) { G.ended += dt; if (G.ended > 1.8 && !G.told) { G.told = true; G.done(G); } }
}
let hudK = '';
function crop(c, i) { const a = cardArt(i); if (!a) artReady(String(i), () => crop(c, i)); else c.getContext('2d').drawImage(a, !TANKS[i].inf ? 60 : 110, !TANKS[i].inf ? 110 : 90, !TANKS[i].inf ? 300 : 200, !TANKS[i].inf ? 300 : 200, 0, 0, c.width, c.height); }
function hudInit() { hudK = ''; const my = me(); crop($('face'), my.ti); $('hpm').textContent = '/ ' + my.max; $('hpg').style.width = '100%'; my.last = my.hp; const n = Math.ceil(my.max / 250); $('hps').style.background = `repeating-linear-gradient(90deg,transparent 0 calc(${25000 / my.max}% - 2px),#0b0d08 calc(${25000 / my.max}% - 2px) ${25000 / my.max}%)`;
  for (const t of [0, 1]) { $('t' + t).replaceChildren(...G.P.filter(p => (p.team === my.team) === !t).map(p => { const f = document.createElement('figure'), c = document.createElement('img'), n = document.createElement('figcaption'); c.alt = ''; c.src = p.face; f.dataset.i = p.i; n.textContent = p.name.replace(/ \(bot\)$/, ''); f.className = p === my ? 'me' : ''; f.append(c, n); return f; })); $('s' + t).innerHTML = G.F || G.K ? '<em class="cb"><u></u></em><b></b>' : '<i></i>'.repeat(ROUNDS); } $('flg').innerHTML = G.F ? G.F.map(f => `<span data-f="${f.i}"><u></u><b>${f.mid ? '★' : f.n}</b></span>`).join('') : ''; $('flg').hidden = !G.F; $('sb').classList.toggle('ctf', !!G.F); $('sb').classList.toggle('m5', G.m.mode > 3); }
// out in knockout: a button to watch the team mates who are still fighting, one after the other
let spK = '';
const mates = () => { const my = me(); return my.dead && !G.F && !G.K && !G.duo && G.over < 0 && !(G.rdT > 0) ? G.P.filter(q => q.team === my.team && q !== my && !q.dead) : []; };
function spec(d) { if (!G || G.menu) return; const L = mates(); if (!L.length) return; const k = L.findIndex(q => q.i === G.sp); G.sp = L[k < 0 ? 0 : (k + d + L.length) % L.length].i; snd('ui'); spec$(); }
const watched = () => { const q = G.sp === undefined ? null : G.P[G.sp]; return q && me().dead && !q.dead ? q : null; };
function spec$() {
  const e = $('spec'), my = me(), L = mates(); if (!my.dead) G.sp = undefined; else if (G.sp !== undefined && L.length && G.P[G.sp].dead) { G.spT = (G.spT || 0) + 1; if (G.spT > 70) { G.spT = 0; G.sp = L[0].i; } } else G.spT = 0;
  const q = watched(), k = !L.length ? '' : q ? 'w' + q.i + '.' + L.length : 'b' + L.length; if (k !== spK) { spK = k; e.hidden = !k; $('battle').classList.toggle('watch', !!q); e.innerHTML = !k ? '' : q ? `<button data-s="-1" aria-label="Previous team mate" ${L.length < 2 ? 'disabled' : ''}>&#8249;</button><div><small>${ico('see')} Spectating</small><b>${esc(q.name)}</b><span>${esc(q.def.n)}</span><i><u></u></i></div><button data-s="1" aria-label="Next team mate" ${L.length < 2 ? 'disabled' : ''}>&#8250;</button>` : `<button class="go" data-s="0">${ico('see')} Spectate</button>`; }
  if (q) { const u = e.querySelector('u'), f = clamp(q.hp / q.max, 0, 1); u.style.width = f * 100 + '%'; u.className = f < .3 ? 'low' : f < .6 ? 'mid' : ''; }
}
$('spec').addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (b) spec(+b.dataset.s); });
addEventListener('keydown', e => { if (!G || G.menu || e.repeat || !mates().length) return; const l = e.key.toLowerCase(), d = l === 'arrowleft' || l === 'a' ? -1 : l === 'arrowright' || l === 'd' ? 1 : l === ' ' || l === 'enter' ? 0 : null; if (d !== null && e.target?.tagName !== 'BUTTON') spec(d); });
let hidK = '';
function hud() {
  { const p = me(), b = !p.dead && !p.def.air && (p.fx.cloak > 0 || inBush(p)), k = !b ? '' : hidden(p, 1 - p.team) ? 'h' : 's'; if (k !== hidK) { hidK = k; const e = $('hid'); e.className = k; e.innerHTML = k ? ico('eye') + (k === 'h' ? 'Hidden' : 'Spotted') : ''; } }
  const my = me(), t = Math.max(0, Math.ceil(G.t)), fx = ['flood', 'burn', 'slow', 'cloak', 'brace', 'rapid', 'pierce', 'turbo', 'load', 'shield', 'flame'].filter(k => my.fx[k] > 0).join(), k = [G.sc.map(v => v.toFixed(1)), t, my.team, fx, G.P.map(p => +p.dead)].join(); if (G.F) G.F.forEach(f => { const e = $('flg').children[f.i], ow = f.o < 0 ? 'n' : f.o === my.team ? 'a' : 'b', c = ow + (f.w === 3 ? ' x' : ''); if (e.className !== c) e.className = c; const v = my.team ? f.v : -f.v, h = Math.round(Math.abs(v) * 20) * 5 + '%'; if (e.dataset.h !== h + (v > 0)) { e.dataset.h = h + (v > 0); e.firstElementChild.style.cssText = `height:${h};background:${v > 0 ? '#4e93c8' : '#d0492e'}`; } })
  if (k !== hudK) { hudK = k; [G.sc[my.team], G.sc[1 - my.team]].forEach((v, n) => { const e = $('s' + n); if (G.F || G.K) { e.firstElementChild.firstElementChild.style.width = v + '%'; e.lastElementChild.textContent = Math.floor(v) + '%'; } else [...e.children].forEach((q, j) => q.classList.toggle('on', j < v)); }); $('st').textContent = G.t <= 0 ? G.F ? 'Next' : '0:00' : (t / 60 | 0) + ':' + String(t % 60).padStart(2, '0'); document.querySelectorAll('.tm figure').forEach(c => c.classList.toggle('out', G.P[+c.dataset.i].dead)); $('fxs').innerHTML = [['flood', 'wave', 1], ['burn', 'fire', 1], ['slow', 'tracks', 1], ['cloak', 'smoke', 0], ['brace', 'armour', 0], ['rapid', 'loader', 0], ['pierce', 'dart', 0], ['turbo', 'engine', 0], ['load', 'burst', 0], ['shield', 'shield2', 0], ['flame', 'fire', 0]].filter(q => my.fx[q[0]] > 0).map(q => `<span class="${q[2] ? 'bad' : 'good'}">${ico(q[1])}</span>`).join(''); }
  const ab = $('abil'), cd = my.cd > .05; ab.style.setProperty('--a', clamp(my.cd / my.def.ab[3], 0, 1) * 360 + 'deg'); ab.classList.toggle('rdy', !cd); { const t = cd ? my.cd < 1 ? my.cd.toFixed(1) : String(Math.ceil(my.cd)) : ''; if ($('abn').textContent !== t) $('abn').textContent = t; }
  let h = ''; if (G.over >= 0) h = G.over === 2 ? 'Draw' : G.duo ? G.P[G.over].name + ' wins' : G.over === my.team ? 'Victory' : 'Defeat'; else if (G.net && (G.wait && G.host || !G.host && !G.got)) h = 'Waiting for players'; else if (G.cd > 0) h = G.cd > .4 ? Math.ceil(G.cd - .4) + `<small>${G.F ? 'Hold flags to fill your bar' : G.K ? my.team === G.df ? 'Protect the bunker' : 'Destroy the bunker' : `Round ${G.rn}, first to 3 wins`}</small>` : 'Go'; else if (G.pr > 0) h = Math.ceil(G.pr) + (my.team === G.df ? '<small>Get ready. The attackers are coming</small>' : '<small>You attack soon. Destroy the bunker</small>'); else if (G.rdT > 0) h = G.rw < 0 ? 'Round drawn' : G.rw === my.team ? 'Round won' : 'Round lost'; else if (my.fx.flood > 0 && !my.dead && (G.tm % 9) < 3) h = '<small>Taking on water! Sail over a floating repair crate</small>'; else if (!my.dead && (my.offT || 0) > 1.5) h = `Go back<small>Fly back to the battle${my.offT > 5 ? ', your plane is taking damage' : ''}</small>`; else if (late() && !my.dead && (G.t > 27 || Math.abs(my.x - WW / 2) > HALF)) h = '<small>Last stand: get to the middle! Outside the red lines you lose health</small>'; else if (my.dead && !G.duo) h = G.F || G.K ? `Back in ${Math.max(1, Math.ceil(my.resp))}` : 'Out<small>Your team fights on</small>';
  spec$(); if (watched()) h = '';
  const hb = $('hpb'), hf = clamp(my.hp / my.max, 0, 1), rf = my.def.air ? my.hot ? .001 : 1 - (my.heat || 0) : clamp(1 - my.rl / (my.rlm || my.def.rl), 0, 1); { const t = my.def.air ? my.hot ? 'Hot' : '' : my.rl > .15 && my.def.rl > .3 ? my.rl.toFixed(1) : ''; if ($('shn').textContent !== t) $('shn').textContent = t; $('shell').classList.toggle('wait', !!t); } hb.style.width = $('hpg').style.width = hf * 100 + '%'; hb.className = hf < .3 ? 'low' : hf < .6 ? 'mid' : ''; $('hpt').textContent = Math.max(0, Math.ceil(my.hp)); $('rlb').style.strokeDashoffset = 119.4 * (1 - rf); $('shell').classList.toggle('rdy', my.def.air ? !my.hot : rf >= 1);
  sqHud();
  h = h.includes('<') ? h : esc(h); if ($('msg').dataset.h !== h) { $('msg').dataset.h = h; $('msg').innerHTML = h; }
}
