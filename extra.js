// Killcam, game controllers and the leaderboard. The battle itself is in battle.js, the menu in app.js.

/* killcam: the last seconds are kept as small snapshots. When you are knocked out they are shown again from beside the enemy, in slow motion.
   The real battle carries on underneath, and everything is put back exactly as it was after each drawn frame */
const KC = window.KC = (() => {
  const KEEP = 4.2, STEP = 1 / 40, real = { shot: V.shot, gone: V.gone, hurt: V.hurt, fx: V.fx, death: V.death }, hid0 = hidden, feed0 = feed;
  let rec = [], evs = [], now = 0, acc = 0, rep = null, wait = null, game = null, drawing = false, lastD = 0, own = false;
  const on = () => window.MENU?.S().kc !== false;
  hidden = (p, t) => drawing ? false : hid0(p, t);
  // what is seen and heard is written down as it happens, and stays quiet while a replay is on
  for (const k in real) V[k] = (...a) => { if (own) return real[k](...a); if (k === 'hurt' && G && !G.menu && a[0] === me()) lastD = a[1]; if (G && !G.menu) evs.push([now, k, k === 'shot' || k === 'gone' ? [{ ...a[0] }] : a]); if (rep) return; return real[k](...a); };
  const snap = () => ({ t: now, p: G.P.map(p => [p.x, p.y, p.h, p.a, p.hp, p.dead, p.v, p.def, Object.fromEntries(Object.entries(p.fx).filter(q => q[1] > 0))]), b: G.B.map(b => ({ ...b, id: 'r' + b.id })) });
  feed = (a, b) => { feed0(a, b); if (!G || G.menu || !on() || rep || G.duo || b !== me().i || a === b) return; const K = a < 0 ? G.A.filter(t => t.team === -1 - a).sort((q, w) => Math.hypot(q.x - me().x, q.y - me().y) - Math.hypot(w.x - me().x, w.y - me().y))[0] : G.P[a]; if (K) wait = { K, i: a, at: now, d: lastD }; };
  const lerp = (a, b, k) => a + (b - a) * k;
  function begin() {
    const w = wait; wait = null; if (!rec.length) return; const p = me(), t0 = Math.max(rec[0].t, w.at - (G.F ? 1.7 : 2.3)), f = rec.reduce((q, r) => r.t < w.at ? r : q, rec[0]), V0 = f.p[p.i], K0 = w.i < 0 ? [w.K.x, w.K.y] : f.p[w.i], d = Math.hypot(K0[0] - V0[0], K0[1] - V0[1]);
    rep = { ...w, t: t0, t0, end: rec[rec.length - 1].t, n: 0, rx: rec.find(r => r.t >= t0).p.map(q => [q[0], q[1]]), look: null, real: 0, V: V0, K0, ev: evs.filter(e => e[0] >= t0) };
    const D = w.K.def, e = $('kc'), dir = Math.abs(angd(V0[2], Math.atan2(K0[1] - V0[1], K0[0] - V0[0]))), side = p.def.inf || p.def.air ? '' : dir < .8 ? 'front' : dir > 2.35 ? 'rear' : 'side';
    e.querySelector('b').textContent = w.i < 0 ? 'Anti-air gun' : w.K.name; e.querySelector('span').textContent = w.i < 0 ? '' : [D.n, D.gun].filter(Boolean).join(', ');
    e.querySelector('ul').replaceChildren(...[side && ['Hit in', side], ['From', Math.round(d / M2P) + ' m'], w.d >= 1 && ['Last hit', String(Math.round(w.d))]].filter(Boolean).map(([a, b]) => { const l = document.createElement('li'), s = document.createElement('small'), q = document.createElement('strong'); s.textContent = a; q.textContent = b; l.append(s, q); return l; }));
    e.hidden = false; $('battle').classList.add('kcam'); snd('lock', .4);
  }
  function stop() { if (!rep) return; if (rep.look && rep.lo) Object.assign(rep.lo, rep.look); rep = null; rec = []; evs = []; $('kc').hidden = true; $('battle').classList.remove('kcam'); }
  function draw(dt) {
    if (game !== G) { game = G; rep && stop(); rec = []; evs = []; wait = null; now = 0; }
    now += dt; if (!rep) {
      if (on() && (acc += dt) >= STEP) { acc = 0; rec.push(snap()); while (rec[0].t < now - KEEP) rec.shift(); while (evs.length && evs[0][0] < now - KEEP) evs.shift(); }
      V.render(dt); if (wait && now - wait.at > .5) begin(); return;
    }
    // the moment before the hit runs slowest
    const left = rep.at - rep.t, sp = left > .4 ? .85 : left > -.02 ? .32 : .6; rep.t += dt * sp; rep.real += dt; if (rep.t >= rep.end || !me().dead && G.cd <= 0) { stop(); V.render(dt); return; }
    let j = rec.findIndex(r => r.t >= rep.t); if (j < 1) j = 1; const A = rec[j - 1], B = rec[j] || A, k = clamp((rep.t - A.t) / Math.max(.001, B.t - A.t), 0, 1);
    const live = G.P.map(p => [p.x, p.y, p.h, p.a, p.hp, p.dead, p.v, p.def, p.fx, p.rx, p.ry]), lb = G.B, li = G.P.map(p => p.lk);
    G.P.forEach((p, i) => { const a = A.p[i], b = B.p[i], far = Math.hypot(a[0] - b[0], a[1] - b[1]) > 90, q = far ? 1 : k; p.x = lerp(a[0], b[0], q); p.y = lerp(a[1], b[1], q); p.h = a[2] + angd(a[2], b[2]) * q; p.a = a[3] + angd(a[3], b[3]) * q; [p.hp, p.dead, p.v, p.def, p.fx] = b.slice(4); [p.rx, p.ry] = rep.rx[i]; p.lk = null; });
    G.B = B.b.map(b => { const a = A.b.find(q => q.id === b.id); return a ? { ...b, x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) } : b; });
    own = drawing = true; try { while (rep.ev.length && rep.ev[0][0] <= rep.t) { const e = rep.ev.shift(); real[e[1]](...e[2]); } V.render(dt * sp); } finally { own = drawing = false; }
    rep.rx = G.P.map(p => [p.rx, p.ry]); G.P.forEach((p, i) => { [p.x, p.y, p.h, p.a, p.hp, p.dead, p.v, p.def, p.fx, p.rx, p.ry] = live[i]; p.lk = li[i]; }); G.B = lb;
  }
  // the camera starts low behind the enemy and glides along the shot to you
  function cam(c, look) {
    if (API.film) return API.film(c, look); if (!rep) return; rep.look ||= { x: look.x, z: look.z }; rep.lo = look; const my = me(), K = rep.i < 0 ? rep.K : G.P[rep.i], kx = K.rx ?? K.x, kz = K.ry ?? K.y, dx = my.rx - kx, dz = my.ry - kz, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d;
    const u = clamp((rep.t - (rep.at - .75)) / .75, 0, 1), f = u * u * (3 - 2 * u), hi = q => q.def?.air ? ALT : 14, S0 = 1 + Math.max(0, (K.def.hl || 20) - 34) / 40, S1 = 1 + Math.max(0, (my.def.hl || 20) - 34) / 40, bk = lerp(230 * S0, 210 * S1, f), px = lerp(kx, my.rx, f), pz = lerp(kz, my.ry, f), sw = lerp(70, -90, f);
    c.position.set(px - ux * bk - uz * sw, lerp(hi(K) + 145 * S0, hi(my) + 130 * S1, f), pz - uz * bk + ux * sw); const a = lerp(.35, 1, f), x = kx + dx * a, z = kz + dz * a, m = Math.min(d * .35, 220) * (1 - f); look.x = lerp(kx + ux * m, x, f); look.z = lerp(kz + uz * m, z, f); c.lookAt(look.x, lerp(hi(K), hi(my), f), look.z);
  }
  const skip = () => { if (!rep || rep.real < .35) return false; stop(); return true; };
  addEventListener('keydown', e => { if (!e.repeat && ['Space', 'Enter', 'Escape'].includes(e.code) && skip()) { e.preventDefault(); e.stopImmediatePropagation(); keys.delete(e.code); } }, true);
  addEventListener('pointerdown', e => { if (rep && !e.target.closest?.('#quit')) { e.preventDefault(); e.stopPropagation(); skip(); } }, true);
  const API = { draw, cam, skip, film: null, get on() { return !!rep; }, busy: () => !!rep || !!wait, stop }; return API;
})();

/* game controllers: Xbox, PlayStation and most others. Left stick drives, right stick aims and locks on, right trigger fires */
const PAD = (() => {
  const L = { x0: 0, y0: 0, x: 0, y: 0, left: true }, Rr = () => ({ x0: 0, y0: 0, x: 0, y: 0, left: false, t0: 0 }); let R1 = Rr(), use = false, was = [], hot = 0, dir = '', dirT = 0, hold = null, id = '', fire1 = false, padSet = false, lastHp = 0;
  const get = () => { let g = null; try { for (const q of navigator.getGamepads?.() || []) if (q?.connected && q.buttons.length > 9 && (!g || q.index === id)) g = q; } catch { } return g; };
  const ps = g => /054c|playstation|dualsense|dualshock|wireless controller/i.test(g.id), b = (g, n) => (g.buttons[n]?.value || 0) > .35 || !!g.buttons[n]?.pressed, dz = (x, y, q = .22) => { const l = Math.hypot(x, y); if (l < q) return [0, 0, 0]; const m = Math.min(1, (l - q) / (1 - q - .06)); return [x / l * m, y / l * m, m]; };
  const rumble = (a, w, ms) => { try { get()?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: a, weakMagnitude: w })?.catch?.(() => { }); } catch { } };
  const say = t => { const e = $('padn'); e.textContent = t; e.hidden = false; clearTimeout(say.t); say.t = setTimeout(() => { e.hidden = true; }, 3500); };
  function mode(v) { if (use === v) return; use = v; document.body.classList.toggle('pad', v); if (!v) { hold = null; document.querySelector('.pf')?.classList.remove('pf'); if (G && !G.menu && padSet) { G.touch = matchMedia('(pointer:coarse)').matches; padSet = false; me().pin = null; } } }
  addEventListener('gamepadconnected', e => { id = e.gamepad.index; say('Controller connected'); }); addEventListener('gamepaddisconnected', () => { mode(false); say('Controller disconnected'); });
  addEventListener('pointermove', e => { if (use && Math.hypot(e.movementX || 0, e.movementY || 0) > 3) mode(false); }); addEventListener('pointerdown', e => { if (e.isTrusted) mode(false); }, true); addEventListener('keydown', e => { if (e.isTrusted) mode(false); });

  /* in battle: the sticks go through the same aiming that phones use, so lock-on works the same */
  const read0 = readInput; readInput = dt => {
    const g = use && get(); if (!g || !G || G.menu) return read0(dt); const p = me(), l = dz(g.axes[0], g.axes[1]), r = dz(g.axes[2], g.axes[3], .28), f = b(g, 7) || b(g, 0) && !KC.on; G.touch = padSet = true;
    sticks.clear(); if (l[2]) { L.x0 = L.y0 = 0; L.x = l[0] * 48; L.y = l[1] * 48; sticks.set('pl', L); } if (r[2]) { R1.x0 = R1.y0 = 0; R1.x = r[0] * 74; R1.y = r[1] * 74; sticks.set('pr', R1); } else { if (R1.on && !p.dead) p.pin = p.lk; R1 = Rr(); }
    const au = AUTOSHOOT; AUTOSHOOT = false; G.shq = 0; try { read0(dt); } finally { AUTOSHOOT = au; } sticks.clear(); if (p.dead) return; if (p.def.air && !r[2] && !p.pin) { p.a = p.h; p.ad = p.def.rng * .9; }
    p.inp.f = f; p.inp.au = false; if (p.hp < lastHp - 40) rumble(Math.min(1, (lastHp - p.hp) / 400), .4, 180); lastHp = p.hp; if (f && p.rl <= 0 && p.def.rl > .5 && !fire1) rumble(.7, .5, 130); fire1 = f && p.rl <= 0;
  };
  function battle(g, hit) {
    if (KC.on) { if (hit(0) || hit(1)) KC.skip(); return; } const p = me(); if (p.dead) { const s = $('spec'); if (!s.hidden) { if (hit(0)) s.querySelector('.go')?.click(); if (hit(14) || hit(4)) s.querySelector('[data-s="-1"]')?.click(); if (hit(15) || hit(5)) s.querySelector('[data-s="1"]:not(.go)')?.click(); } }
    else { if (hit(6) || hit(5) || hit(2)) press(0); if (p.def.inf) { if (hit(14)) pickSq(0); if (hit(12)) pickSq(1); if (hit(15)) pickSq(2); if (hit(13)) pickSq(3); if (hit(3)) { const d = clamp(p.ad || 200, 60, 500); order(G.sel ?? 3, p.x + Math.cos(p.a) * d, p.y + Math.sin(p.a) * d); } } if (b(g, 4)) V.zoom(-6); if (b(g, 11)) V.zoom(6); }
    if (hit(9)) $('quit').click();
  }

  /* in the menus: the stick or arrows move from button to button, A presses, B goes back, the bumpers change page */
  const vis = e => { if (e.disabled || e.closest('[hidden]')) return false; const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4 && getComputedStyle(e).visibility !== 'hidden'; };
  const top = () => [...document.querySelectorAll('.over:not([hidden])')].filter(e => e.id !== 'vs').pop() || $('menu'), list = () => [...top().querySelectorAll('button,input,a[href]')].filter(vis);
  const focus = e => { if (!e) return; document.querySelector('.pf')?.classList.remove('pf'); e.classList.add('pf'); e.focus({ preventScroll: true }); e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); };
  const cur = () => { const a = document.querySelector('.pf') || document.activeElement; return a && a !== document.body && top().contains(a) && vis(a) ? a : null; };
  function move(d) {
    const c = cur(), Ls = list(); if (!c) { focus(Ls.find(e => e.id === 'find') || Ls.find(e => e.classList.contains('go')) || Ls[0]); return; } if (c.type === 'range' && (d === 'l' || d === 'r')) { c.value = +c.value + (d === 'r' ? 5 : -5); c.dispatchEvent(new Event('input', { bubbles: true })); c.dispatchEvent(new Event('change', { bubbles: true })); return; }
    const a = c.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2, v = d === 'u' || d === 'd', s = d === 'r' || d === 'd' ? 1 : -1; let best = null, m = 1e9; for (const e of Ls) { if (e === c) continue; const q = e.getBoundingClientRect(), x = q.left + q.width / 2 - ax, y = q.top + q.height / 2 - ay, al = (v ? y : x) * s, gap = v ? Math.max(0, q.left - a.right, a.left - q.right) : Math.max(0, q.top - a.bottom, a.top - q.bottom); if (al < 6) continue; const w = al + gap * 3 + Math.abs(v ? x : y) * .3; if (w < m) { m = w; best = e; } } if (best) { focus(best); snd('ui', .5); }
  }
  const back = () => { for (const [o, k] of [['ranks', 'rx'], ['lead', 'lbx'], ['pull', 'keep'], ['got', 'gc'], ['res', 'home2'], ['queue', 'qx'], ['friend', 'fx'], ['legal', 'lx'], ['onl', 'wx']]) if ($(o) && !$(o).hidden) { $(k)?.click(); return; } document.querySelector('#tabs [data-s=home]').click(); };
  function menu(g, hit, now) {
    if (!$('title').hidden) { if (hit(0) || hit(9)) window.startGame?.(); return; } const x = g.axes[0], y = g.axes[1], d = b(g, 12) || y < -.55 ? 'u' : b(g, 13) || y > .55 ? 'd' : b(g, 14) || x < -.55 ? 'l' : b(g, 15) || x > .55 ? 'r' : ''; if (d !== dir) { dir = d; dirT = now + 380; if (d) move(d); } else if (d && now > dirT) { dirT = now + 120; move(d); }
    if (hit(0)) { wakeAudio(); const c = cur(); if (!c) move('d'); else if (c.id === 'hold') { hold = c; c.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: false })); } else if (c.type === 'text' || c.id === 'nick' || c.id === 'code') c.focus(); else { const sel = c.id ? '#' + CSS.escape(c.id) : [...c.attributes].filter(a => a.name.startsWith('data-')).map(a => `[${a.name}="${CSS.escape(a.value)}"]`).join(''), box = c.parentElement?.closest('[id]')?.id; c.click(); setTimeout(() => { if (use && !cur() && sel) focus(list().find(e => e.matches(sel) && (!box || e.closest('#' + CSS.escape(box))))); }, 60); } }
    if (hold && !b(g, 0)) { hold.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', bubbles: false })); hold = null; } if (hit(1)) back();
    if (top() === $('menu')) { const T = ['home', 'inv', 'store', 'packs', 'set'], i = T.findIndex(k => !$(k).hidden), n = hit(5) ? 1 : hit(4) ? -1 : 0; if (n) { document.querySelector(`#tabs [data-s=${T[(i + n + 5) % 5]}]`).click(); document.querySelector('.pf')?.classList.remove('pf'); document.activeElement?.blur?.(); } const r = dz(g.axes[2], 0); if (r[2]) V.spin(r[0] * .05); }
  }
  let mid = 0; setInterval(() => { // controllers have no events of their own: they are read sixty times a second
    const g = get(); if (!g) return; const now = performance.now(), st = g.buttons.map((_, n) => b(g, n)), any = st.some(Boolean) || g.axes.slice(0, 4).some(a => Math.abs(a) > .5); if (any && document.hasFocus()) { if (!use) { mode(true); document.body.classList.toggle('ps', ps(g)); } } const hit = n => st[n] && !was[n]; if (use) { if (G && !G.menu && $('res').hidden) battle(g, hit); else menu(g, hit, now); } was = st;
  }, 16);
  return { get on() { return use; }, rumble };
})();

/* leaderboard: every player leaves one signed line with the message relays, which keep the newest one. The signature means nobody can change another player's line */
const BOARD = (() => {
  const host = window.GAMEHOST?.board, M = window.MENU, all = new Map(), CK = 'tanksout-board', b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), un = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), enc = new TextEncoder(), alg = { name: 'ECDSA', namedCurve: 'P-256' }, sg = { name: 'ECDSA', hash: 'SHA-256' };
  const line = e => JSON.stringify([e.n, e.r, e.w, e.g, e.v, e.k, e.t]), hex = b => Array.from(new Uint8Array(b).slice(0, 8), q => q.toString(16).padStart(2, '0')).join(''), int = (v, a) => Number.isInteger(v) && v >= 0 && v <= a;
  let me1 = null, watching = false, dirty = 0; const ok = !!(host && window.crypto?.subtle);
  const shape = e => e && typeof e === 'object' && typeof e.n === 'string' && e.n.length < 30 && int(e.r, 10000) && int(e.w, 1e6) && int(e.g, 1e6) && e.w <= e.g && e.r <= e.g * 80 + 1000 && int(e.v, 7) && int(e.k, TANKS.length - 1) && int(e.t, Date.now() / 1000 + 86400 | 0) && e.t > Date.now() / 1000 - 86400 * 120;
  async function took(id, e) { // a line only counts when its signature fits its name plate
    if (!/^[0-9a-f]{16}$/.test(id)) return; if (e?.x === 1 && typeof e.p === 'string') { } else if (!shape(e)) return; if ((all.get(id)?.t || 0) >= e.t || all.size > 2000 || typeof e.p !== 'string' || typeof e.s !== 'string' || e.p.length > 100 || e.s.length > 100) return;
    try { const pk = un(e.p); if (hex(await crypto.subtle.digest('SHA-256', pk)) !== id) return; const key = await crypto.subtle.importKey('raw', pk, alg, false, ['verify']); if (!await crypto.subtle.verify(sg, key, un(e.s), enc.encode(e.x === 1 ? 'gone' + e.t : line(e)))) return; } catch { return; }
    if ((all.get(id)?.t || 0) >= e.t) return; if (e.x === 1) all.set(id, { t: e.t, x: 1 }); else all.set(id, { n: e.n, r: e.r, w: e.w, g: e.g, v: e.v, k: e.k, t: e.t }); if (!dirty) dirty = setTimeout(() => { dirty = 0; draw(); try { localStorage.setItem(CK, JSON.stringify(list().slice(0, 100).map(([i, q]) => [i, q]))); } catch { } }, 250);
  }
  async function who() { // the key pair travels with the save, so the same player keeps one line on every device
    if (me1) return me1; const S = M.S(); if (!Array.isArray(S.lk) || S.lk.length !== 3) { const k = await crypto.subtle.generateKey(alg, true, ['sign', 'verify']), j = await crypto.subtle.exportKey('jwk', k.privateKey); S.lk = [j.x, j.y, j.d]; M.save(); }
    const [x, y, d] = M.S().lk, j = { kty: 'EC', crv: 'P-256', x, y }, raw = new Uint8Array([4, ...un(x), ...un(y)]), key = await crypto.subtle.importKey('jwk', { ...j, d }, alg, false, ['sign']); return me1 = { key, p: b64(raw), id: hex(await crypto.subtle.digest('SHA-256', raw)), lk: x };
  }
  let sent = ''; async function post() {
    if (!ok) return; try { const S = M.S(), t = Date.now() / 1000 | 0; if (me1 && S.lk && me1.lk !== S.lk[0]) me1 = null; const k = await who(), off = S.lb === false; if (!off && !(S.g > 0)) return; const e = off ? { x: 1, t } : { n: M.tidy(S.name), r: S.rp | 0, w: Math.min(S.w | 0, S.g | 0), g: S.g | 0, v: S.pf | 0, k: M.unit(), t }, key = off ? 'off' : line({ ...e, t: 0 }); if (sent === key) return; sent = key; if (!off && !shape(e)) return;
      e.p = k.p; e.s = b64(await crypto.subtle.sign(sg, k.key, enc.encode(off ? 'gone' + t : line(e)))); host.post(k.id, JSON.stringify(e)); took(k.id, e); } catch { }
  }
  const list = () => [...all].filter(q => !q[1].x).sort((a, b) => b[1].r - a[1].r || b[1].w - a[1].w || a[1].t - b[1].t);
  function draw() {
    if ($('lead').hidden) return; const L = list(), mi = L.findIndex(q => q[0] === me1?.id), row = ([id, e], i) => `<li class="${id === me1?.id ? 'me' : ''} ${i < 3 ? 'p' + (i + 1) : ''}"><b>${i + 1}</b><img src="art/a_${e.v}.webp" alt=""><span><strong>${esc(M.tidy(e.n))}</strong><small>${esc(TANKS[e.k].n)}</small></span><i>${M.badge(rankOf1(e.r))}<em>${M.RANKS[rankOf1(e.r) - 1]}</em></i><u>${e.w.toLocaleString('en-GB')}</u><q>${e.r.toLocaleString('en-GB')}</q></li>`;
    $('lbl').innerHTML = L.slice(0, 100).map(row).join('') || `<li class="none">${ok ? 'Finish a battle to be the first on the board' : 'The leaderboard needs a connection'}</li>`; $('lbme').innerHTML = mi > 7 ? row(L[mi], mi) : ''; $('lbme').hidden = mi <= 7;
  }
  const rankOf1 = r => M.rankOf(r);
  function open() { M.show('lead'); draw(); if (ok) who().then(draw).catch(() => { }); if (!watching && ok) { watching = true; host.watch(took); } post(); $('lbx').focus({ preventScroll: true }); }
  try { for (const [i, e] of JSON.parse(localStorage.getItem(CK) || '[]')) if (/^[0-9a-f]{16}$/.test(i) && shape(e)) all.set(i, { ...e, t: e.t - 1 }); } catch { }
  $('lbx').onclick = () => { snd('ui'); M.show('lead', false); }; addEventListener('keydown', e => { if (e.key === 'Escape') M.show('lead', false); });
  document.addEventListener('click', e => { if (e.target.closest?.('.lbb')) { wakeAudio(); snd('ui'); open(); } });
  for (const [id, k] of [['kcs', 'kc'], ['lbs', 'lb']]) { const f = () => $(id).querySelectorAll('button').forEach(q => q.setAttribute('aria-pressed', !!+q.dataset.v === (M.S()[k] !== false))); f(); $(id).onclick = e => { const q = e.target.closest('[data-v]'); if (!q) return; M.S()[k] = !!+q.dataset.v; M.save(); f(); snd('ui'); if (k === 'lb') post(); }; }
  setTimeout(post, 6000); setInterval(post, 20000); return { open, post, took, all };
})();
