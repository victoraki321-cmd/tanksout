// Stand-alone version: online play on any network, saving and the owner switch for a normal website.
// Everyone talks through small public message relays over a normal secure web connection, so home wifi, mobile data and different countries all work.
// When two players can also reach each other directly, their match switches to that quicker path; if it drops, the relay carries on.
// The game moved from the old address to its own one. Players who open the old link are sent on and take their progress with them.
{
  const KEY = 'tank-card-arena-v1', NEW = 'https://tanksout.github.io/', OLDH = window.OLDHOST || 'victoraki321-cmd.github.io', to = window.NEWSITE || NEW;
  if (location.hostname === OLDH) fetch(to + 'version.json?' + Date.now(), { cache: 'no-store' }).then(r => r.json()).then(j => { // only once the new address has this version
    if (!(j.v >= (window.BUILD | 0))) return; let h = /^#owner-/.test(location.hash) ? location.hash : ''; try { const s = localStorage.getItem(KEY); if (!h && s && s.length < 60000) h = '#save=' + encodeURIComponent(s); } catch { } location.replace(to + h);
  }).catch(() => { });
  else { // arriving with progress: only plain numbers and short plain texts are taken over, and games already played here are joined with it, never replaced
    const m = /^#save=(.+)$/.exec(location.hash); if (m) { history.replaceState(null, '', location.pathname + location.search); try {
      const clean = (v, d = 0) => { if (typeof v === 'boolean' || Number.isFinite(v)) return v; if (typeof v === 'string') return /^data:image\/jpeg;base64,[A-Za-z0-9+/=]{1,40000}$/.test(v) ? v : v.replace(/[<>&"'`\\]/g, '').slice(0, 60); if (d > 4 || !v || typeof v !== 'object') return undefined; if (Array.isArray(v)) return v.slice(0, 60).map(x => clean(x, d + 1)); const o = {}; for (const k of Object.keys(v).slice(0, 120)) { if (k === '__proto__') continue; const x = clean(v[k], d + 1); if (x !== undefined) o[k.replace(/[<>&"'`\\]/g, '')] = x; } return o; };
      const s = clean(JSON.parse(decodeURIComponent(m[1]))); if (s && s.own && typeof s.own === 'object' && Number.isFinite(s.v)) { const had = JSON.parse(localStorage.getItem(KEY) || 'null'); if (had && had.g > 0) { delete s.ow; window.CAME = s; } else localStorage.setItem(KEY, JSON.stringify(s)); }
    } catch { } }
  }
}
{
  const APP = 'tanksout-gr-v17', OWNER = 'e7c0d019411b2a67b5eb5b1f1318fad1b3dede727174b0ce94d0d8afd0a465d1';
  const RELAYS = window.RELAYS || ['wss://broker.hivemq.com:8884/mqtt', 'wss://public:public@public.cloud.shiftr.io:443/', 'wss://broker.emqx.io:8084/mqtt', 'wss://test.mosquitto.org:8081/mqtt'], ICE = window.ICE || [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }, { urls: 'stun:stun.cloudflare.com:3478' }], NODIRECT = /[?&]relay\b/.test(location.search);
  const me = 'p' + Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join(''), okId = v => typeof v === 'string' && /^p[0-9a-f]{16}$/.test(v), okP = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {}, enc = new TextEncoder(), dec = new TextDecoder();

  /* a small MQTT client: connect, subscribe, publish */
  class Relay {
    constructor(url, i) { const u = new URL(url); this.auth = u.username && [u.username, u.password]; u.username = u.password = ''; this.url = u.href; this.lag = 150 + i * 5; this.sent = new Map(); this.i = i; this.on = false; this.subs = new Map(); this.n = 1; this.back = 800; this.buf = new Uint8Array(0); this.open(); }
    open() {
      let ws; try { ws = this.ws = new WebSocket(this.url, 'mqtt'); } catch { return; } ws.binaryType = 'arraybuffer'; const slow = setTimeout(() => ws.close(), 9000); this.buf = new Uint8Array(0);
      ws.onopen = () => this.pkt(0x10, [...this.str('MQTT'), 4, this.auth ? 0xc2 : 2, 0, 30, ...this.str(me + '-' + Math.random().toString(36).slice(2, 7)), ...(this.auth || []).flatMap(v => this.str(v))]);
      ws.onmessage = e => { clearTimeout(slow); this.heard = Date.now(); this.read(new Uint8Array(e.data)); };
      ws.onclose = () => { clearTimeout(slow); clearInterval(this.hb); const was = this.on; this.on = false; this.sent.clear(); if (was) changed(); setTimeout(() => this.open(), this.back + Math.random() * 500); this.back = Math.min(20000, this.back * 1.8); };
    }
    str(s) { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; }
    pkt(h, body) { const b = body instanceof Uint8Array ? body : Uint8Array.from(body), l = []; let n = b.length; do { let d = n % 128; n = n / 128 | 0; l.push(n ? d | 128 : d); } while (n); const o = new Uint8Array(1 + l.length + b.length); o[0] = h; o.set(l, 1); o.set(b, 1 + l.length); try { if (this.ws.readyState === 1) this.ws.send(o); } catch { } }
    read(d) {
      const b = new Uint8Array(this.buf.length + d.length); b.set(this.buf); b.set(d, this.buf.length); let p = 0;
      for (;;) { let q = p + 1, n = 0, m = 1, c; if (q >= b.length) break; do { if (q >= b.length) { c = -1; break; } c = b[q++]; n += (c & 127) * m; m *= 128; } while (c & 128); if (c === -1 || q + n > b.length) break; this.got(b[p], b.subarray(q, q + n)); p = q + n; } this.buf = b.slice(p);
    }
    got(h, b) {
      if (h >> 4 === 2) { if (b[1]) return this.ws.close(); this.on = true; this.back = 800; for (const t of this.subs.keys()) this.ask(t); clearInterval(this.hb); this.hb = setInterval(() => { if (Date.now() - this.heard > 45000) return this.ws.close(); this.pkt(0xc0, []); }, 12000); changed(); }
      else if (h >> 4 === 3) { const l = b[0] << 8 | b[1], t = dec.decode(b.subarray(2, 2 + l)), i = t.lastIndexOf('/'), f = this.subs.get(t.slice(0, i) + '/+'); if (!f || b.length > 9000) return; let m; try { m = JSON.parse(dec.decode(b.subarray(2 + l + (h & 6 ? 2 : 0)))); } catch { return; } f(t.slice(i + 1), m, this.i); }
    }
    ask(t) { const n = this.n = this.n % 65000 + 1; this.pkt(0x82, [n >> 8, n & 255, ...this.str(t), 0]); }
    sub(t, f) { this.subs.set(t, f); if (this.on) this.ask(t); }
    unsub(t) { this.subs.delete(t); if (this.on) { const n = this.n = this.n % 65000 + 1; this.pkt(0xa2, [n >> 8, n & 255, ...this.str(t)]); } }
    mark(k) { this.sent.set(k, performance.now()); if (this.sent.size > 60) this.sent.delete(this.sent.keys().next().value); }
    echo(k) { const t = this.sent.get(k); if (t === undefined) return; for (const j of this.sent.keys()) { this.sent.delete(j); if (j === k) break; } this.lag += (performance.now() - t - this.lag) * .2; }
    keep(t, s) { if (!this.on) return false; const a = this.str(t), b = enc.encode(s), o = new Uint8Array(a.length + b.length); o.set(a); o.set(b, a.length); this.pkt(0x31, o); return true; } // the relay holds on to this one for whoever asks later
    get slow() { const f = this.sent.values().next().value; return Math.max(this.lag, f === undefined ? 0 : performance.now() - f); }
    pub(t, s) { if (!this.on || this.ws.bufferedAmount > 40000) return; const a = this.str(t), b = enc.encode(s), o = new Uint8Array(a.length + b.length); o.set(a); o.set(b, a.length); this.pkt(0x30, o); }
  }
  let R = null; const rooms = new Set(), changed = () => rooms.forEach(r => r.relay()); const relays = () => R ||= RELAYS.map((u, i) => new Relay(u, i));

  function open(name, quick) { // quick rooms are matches: many messages a second and a try at a direct path
    const base = `${APP}/${name.replace(/[^\w-]/g, '')}`, P = new Map([[me, { peer: me, sameTab: true, presence: {} }]]), info = new Map(), subs = [], conS = [], L = relays(); let on = false, alive = true, seq = Math.floor(Date.now() / 1000) % 1e7 * 100, snap = [...P.values()], dirty = false, last = 0, tm = 0;
    const tell = () => { snap = [...P.values()].sort((a, b) => a.peer < b.peer ? -1 : 1); subs.forEach(f => f({ peers: snap })); }, bits = () => L.reduce((s, r) => s | (r.on ? 1 << r.i : 0), 0);
    const state = () => { const v = alive && L.some(r => r.on); if (v !== on) { on = v; conS.forEach(f => f({ connected: v })); } };
    const drop = id => { const q = info.get(id); q?.pc?.close(); info.delete(id); if (P.delete(id)) tell(); };
    function took(id, m, via) { // the same news can arrive by several paths; only the newest counts
      if (!alive || !okId(id) || !m || typeof m !== 'object') return; if (id === me) { if (quick && via !== 'd') L[via].echo(m.n); return; } if (m.x) { if (info.has(id)) drop(id); return; }
      if (m.to) { if (m.to === me && quick) signal(id, m); return; } if (!Number.isFinite(m.n)) return; let q = info.get(id), fresh = !q; if (fresh) { if (info.size > 80) return; info.set(id, q = { n: -1, b: 0, dc: null, pc: null }); } q.at = Date.now(); if (Number.isInteger(m.b)) q.b = m.b; if (m.n <= q.n && q.n - m.n < 5000) return; q.n = m.n; if (m.p) P.set(id, { peer: id, sameTab: false, presence: okP(m.p) }); if (m.p || fresh) { if (!P.has(id)) P.set(id, { peer: id, sameTab: false, presence: {} }); tell(); } if (fresh) { flush(true); if (quick && !NODIRECT && me < id) setTimeout(() => call(id), 150); }
    }
    // direct path between two players in a match
    const sig = (to, o) => { const s = JSON.stringify({ to, ...o }); L.forEach(r => r.pub(`${base}/${me}`, s)); };
    function link(id) { const q = info.get(id); if (!q || typeof RTCPeerConnection === 'undefined') return null; q.pc?.close(); q.dc = null; const pc = q.pc = new RTCPeerConnection({ iceServers: ICE }); q.wait = []; pc.onicecandidate = e => { if (e.candidate) sig(id, { c: e.candidate.toJSON() }); }; pc.onconnectionstatechange = () => { if (q.pc !== pc) return; if (['failed', 'closed', 'disconnected'].includes(pc.connectionState)) { q.dc = null; if (pc.connectionState === 'failed' && alive && me < id && (q.tries = (q.tries || 0) + 1) < 3) setTimeout(() => call(id), 4000); } }; return pc; }
    const wire = (q, id, dc) => { dc.onopen = () => { q.dc = dc; }; dc.onclose = () => { if (q.dc === dc) q.dc = null; }; dc.onmessage = e => { if (typeof e.data !== 'string' || e.data.length > 9000) return; q.dAt = Date.now(); try { took(id, JSON.parse(e.data), 'd'); } catch { } }; };
    async function call(id) { const q = info.get(id), pc = alive && link(id); if (!pc) return; wire(q, id, pc.createDataChannel('g', { ordered: false, maxRetransmits: 0 })); try { await pc.setLocalDescription(await pc.createOffer()); sig(id, { d: pc.localDescription.toJSON() }); } catch { } }
    async function signal(id, m) { if (NODIRECT) return; let q = info.get(id); if (!q) { info.set(id, q = { n: -1, b: 0, at: Date.now() }); P.set(id, { peer: id, sameTab: false, presence: {} }); tell(); } const key = JSON.stringify(m.d || m.c); q.sg ||= new Set(); if (q.sg.has(key)) return; q.sg.add(key); if (q.sg.size > 200) q.sg.clear(); try { if (m.d?.type === 'offer') { const pc = link(id); if (!pc) return; pc.ondatachannel = e => wire(q, id, e.channel); await pc.setRemoteDescription(m.d); await pc.setLocalDescription(await pc.createAnswer()); sig(id, { d: pc.localDescription.toJSON() }); for (const c of q.wait) await pc.addIceCandidate(c); q.wait = null; } else if (m.d?.type === 'answer' && q.pc) { await q.pc.setRemoteDescription(m.d); for (const c of q.wait || []) await q.pc.addIceCandidate(c); q.wait = null; } else if (m.c && q.pc) { if (q.wait) q.wait.push(m.c); else await q.pc.addIceCandidate(m.c); } } catch { } }
    // send the latest state: directly where possible, through one relay both sides use otherwise
    let relayAt = 0, full = 0, way = null; function flush(all) {
      if (!alive) return; clearTimeout(tm); tm = 0; const now = Date.now(); last = now; dirty = false; const s = JSON.stringify({ n: ++seq, b: bits(), p: P.get(me).presence }); let need = 0, far = false; for (const [, q] of info) { if (q.dc?.readyState === 'open' && now - (q.dAt || 0) < 4000) { if (q.dc.bufferedAmount < 20000) try { q.dc.send(s); } catch { } } else { far = true; if (q.dc?.readyState === 'open') try { q.dc.send(s); } catch { } need |= q.b; } }
      if (all || now - full > (quick ? 3000 : 5000)) { full = now; relayAt = now; L.forEach(r => { if (quick && r.on) r.mark(seq); r.pub(`${base}/${me}`, s); }); return; }
      if (!quick) { L.forEach(r => r.pub(`${base}/${me}`, s)); return; } if (!far) return; if (now - relayAt < 62) { dirty = true; later(62 - (now - relayAt)); return; } relayAt = now; let c = bits(); for (const [, q] of info) if (q.b & c) c &= q.b; const able = L.filter(r => r.on && (!c || c >> r.i & 1)), best = able.reduce((a, r) => !a || r.slow < a.slow ? r : a, null); if (best && !(able.includes(way) && way.slow < best.slow * 1.3 + 15)) way = best; (c && way ? [way] : L).forEach(r => { if (r.on) r.mark(seq); r.pub(`${base}/${me}`, s); });
    }
    const later = ms => { if (!tm) tm = setTimeout(() => { tm = 0; if (dirty) flush(); }, ms); };
    L.forEach(r => r.sub(`${base}/+`, (id, m, i) => took(id, m, i))); const beat = setInterval(() => { const now = Date.now(); if (now - last > (quick ? 900 : 4000)) flush(); for (const [id, q] of info) if (now - q.at > (quick ? 12000 : 16000)) drop(id); }, 500);
    const room = { peers: () => snap, connected: () => on, onPeers(f) { subs.push(f); queueMicrotask(() => f({ peers: snap })); }, onConnection(f) { conS.push(f); }, direct: () => [...info.values()].filter(q => q.dc?.readyState === 'open').length,
      async presence(patch) { const o = { ...P.get(me).presence, ...patch }; for (const k in o) if (o[k] === null) delete o[k]; P.set(me, { peer: me, sameTab: true, presence: o }); tell(); if (quick) flush(); else { dirty = true; const w = 250 - (Date.now() - last); w <= 0 ? flush() : later(w); } },
      relay() { state(); if (on) flush(true); }, async leave() { if (!alive) return; L.forEach(r => { r.pub(`${base}/${me}`, '{"x":1}'); r.unsub(`${base}/+`); }); alive = false; rooms.delete(room); clearInterval(beat); clearTimeout(tm); for (const q of info.values()) q.pc?.close(); on = false; conS.forEach(f => f({ connected: false })); }, bye: () => L.forEach(r => r.pub(`${base}/${me}`, '{"x":1}')) };
    rooms.add(room); state(); if (on) flush(true); return room;
  }
  addEventListener('pagehide', e => { if (!e.persisted) rooms.forEach(r => r.bye()); }); addEventListener('online', () => R?.forEach(r => { if (!r.on) { r.back = 300; } }));
  let lobby = null; const own = (async () => { // a private link switches endless gold on for this device
    const K = 'tanksout-owner'; try { const m = /^#owner-([0-9a-f]{8,64})$/.exec(location.hash); if (m) { history.replaceState(null, '', location.pathname + location.search); const h = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(m[1]))), b => b.toString(16).padStart(2, '0')).join(''); if (h === OWNER) localStorage.setItem(K, h); } return localStorage.getItem(K) === OWNER; } catch { return false; }
  })();
  const store = { get: async () => ({ exists: false, data: () => null }), set: async () => { } }; // the game already saves in this browser
  const LB = window.BOARDNAME || 'tanksout-board-v1', board = { // one line a player, kept by the relays; every line is checked by whoever reads it
    watch: f => relays().forEach(r => r.sub(LB + '/+', (id, m) => f(id, m))),
    post(id, s) { clearInterval(board.t); const left = new Set(relays()); let n = 0; const go = () => { for (const r of left) if (r.keep(`${LB}/${id}`, s)) left.delete(r); if (!left.size || ++n > 60) clearInterval(board.t); }; board.t = setInterval(go, 3000); go(); } };
  window.GAMEHOST = { board, use: async n => { if (n === 'user') return { id: async () => 'here', isOwner: () => own }; if (n === 'db') return { doc: () => store }; if (n !== 'room' || typeof WebSocket === 'undefined') return null; lobby ||= Object.assign(open('lobby', false), { join: async id => open(String(id), true) }); return lobby; }, net: () => ({ relays: (R || []).map(r => r.on), lag: (R || []).map(r => Math.round(r.slow)), rooms: [...rooms].map(r => [r.peers().length, r.direct()]) }) };

  /* new versions: every open copy looks for one and reloads itself as soon as its player is back in the menu */
  const B = window.BUILD | 0; let next = 0, busy = false;
  const free = () => { const el = id => document.getElementById(id), up = id => el(id) && !el(id).hidden; return (typeof G === 'undefined' || !G || G.menu) && !el('boot') && !['vs', 'queue', 'res', 'got', 'pull', 'friend'].some(up) && !el('menu')?.classList.contains('busy') && document.activeElement?.tagName !== 'INPUT'; };
  const turn = () => { if (!next || !free()) return; let n = 0; try { const k = 'tanksout-up-' + next; n = +(sessionStorage.getItem(k) || 0); if (n > 2) return; sessionStorage.setItem(k, n + 1); } catch { } const t = document.createElement('div'); t.setAttribute('role', 'status'); t.textContent = 'Updating TanksOut!'; t.style.cssText = 'position:fixed;inset:0;z-index:99;display:grid;place-items:center;background:#12150ef5;color:#f3ead2;font:400 34px "Saira Stencil One",Impact,sans-serif'; document.body.append(t); const v = next; next = 0; setTimeout(() => location.replace(location.pathname + '?v=' + v + (NODIRECT ? '&relay' : '')), 900); };
  const look = async () => { if (!B || busy || next || document.hidden) return; busy = true; try { const r = await fetch('version.json?' + Date.now(), { cache: 'no-store' }); if (r.ok) { const v = (await r.json()).v | 0; if (v > B) next = v; } } catch { } busy = false; turn(); };
  if (/[?&]v=\d+/.test(location.search)) history.replaceState(null, '', location.pathname + (NODIRECT ? '?relay' : '') + location.hash);
  setInterval(look, 40000); setInterval(turn, 2000); setTimeout(look, 4000); document.addEventListener('visibilitychange', look);
  // hearing from someone on a newer version is a hint to look straight away
  const hint = setInterval(() => { if (!lobby) return; clearInterval(hint); if (B) lobby.presence({ v: B }).catch(() => { }); let at = 0; lobby.onPeers(e => { if (Date.now() - at > 8000 && e.peers.some(p => !p.sameTab && (p.presence.v | 0) > B)) { at = Date.now(); look(); } }); }, 1500);
}
