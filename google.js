// Optional: sign in with a Google account and keep the save in that person's own Google Drive, in a hidden folder only this game can open.
// It switches itself on once the Client ID from Google Cloud Console is filled in here. The ID is public by design; there is no secret in this file.
{
  const CLIENT_ID = window.GOOGLE_ID ?? '984072456557-81ktmrbe07vt0o9bc4bri2cq67kkmuk6.apps.googleusercontent.com', FULL = (matchMedia('(display-mode:standalone)').matches || navigator.standalone === true) /* the installed app cannot open pop-ups */, SCOPE = 'https://www.googleapis.com/auth/drive.appdata', API = 'https://www.googleapis.com/drive/v3/files', UP = 'https://www.googleapis.com/upload/drive/v3/files', FILE = 'tanksout-save.json', K = 'tanksout-google';
  const $g = id => document.getElementById(id); let gone = false, auto = false, token = '', till = 0, client = null, file = '', tm = 0, busy = false, sent = -1;
  const say = (t, b) => { $g('gst').textContent = t; if (b) $g('gin').lastElementChild.textContent = b; };
  const ask = async (url, o = {}) => { const r = await fetch(url, { ...o, headers: { Authorization: 'Bearer ' + token, ...(o.headers || {}) } }); if (!r.ok) throw Object.assign(new Error('drive'), { status: r.status }); return r; };
  // the sign-in lasts an hour and is kept for that long, so a reload stays signed in; after that the game asks Google again by itself
  // the whole page goes to Google and comes straight back. Nothing is loaded from Google and no window opens, so ad blockers and pop-up blockers have nothing to stop
  const HOME = location.origin + location.pathname.replace(/index\.html$/, ''), away = () => { const st = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join(''); try { localStorage.setItem(K + '-s', st); } catch { } say('Opening Google...'); location.assign('https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: CLIENT_ID, redirect_uri: HOME, response_type: 'token', scope: SCOPE, state: st, prompt: 'select_account' })); };
  let came = null; if (/[#&](access_token|error)=/.test(location.hash) && /[#&]state=/.test(location.hash)) { const q = new URLSearchParams(location.hash.slice(1)); history.replaceState(null, '', location.pathname + location.search); let st = ''; try { st = localStorage.getItem(K + '-s'); localStorage.removeItem(K + '-s'); } catch { } if (st && q.get('state') === st) came = q; }
  const hold = () => { try { token ? localStorage.setItem(K + '-t', JSON.stringify([token, till])) : localStorage.removeItem(K + '-t'); } catch { } };
  // the save here and the one in Drive are joined, so neither can wipe the other
  async function sync() {
    const q = await (await ask(`${API}?spaces=appDataFolder&fields=files(id)&q=${encodeURIComponent(`name='${FILE}'`)}`)).json(); file = q.files?.[0]?.id || ''; const far = file ? await (await ask(`${API}/${file}?alt=media`)).json().catch(() => null) : null, here = window.SAVE.get();
    if (far && typeof far.v === 'number' && far.own) { const j = window.SAVE.join(here, far), same = o => JSON.stringify({ ...o, v: 0 }); if (same(j) !== same(here)) { j.v++; window.SAVE.adopt(j); } if (same(j) !== same(far)) await put(); } else await put(); sent = window.SAVE.get().v;
  }
  async function put() {
    const s = window.SAVE.get(), body = JSON.stringify(s); if (!file) { const r = await (await ask(API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: FILE, parents: ['appDataFolder'] }) })).json(); file = r.id; }
    await ask(`${UP}/${file}?uploadType=media`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body }); sent = s.v;
  }
  const later = () => { if (token && Date.now() > till) { token = ''; hold(); idle(); } if (!token) return; clearTimeout(tm); tm = setTimeout(async () => { if (busy || Date.now() > till || window.SAVE.get().v === sent) return; busy = true; try { await put(); say('Saved to your Google account.'); } catch (e) { if (e.status === 401) { token = ''; hold(); } say('Could not save to Google. It is still saved on this device.', 'Sign in again'); } busy = false; }, 4000); };
  const WHY = { popup_failed_to_open: 'Your browser blocked the Google window. Allow pop-ups for this site, then try again.', popup_closed: 'The Google window closed before sign-in finished. Try again and press Continue at the end. If no window stayed open, use Chrome or Safari.', access_denied: 'Google was not given permission. Try again and press Continue at the end.' };
  const bad = c => say(WHY[c] || `Google could not sign you in (${String(c || 'unknown').slice(0, 40)}). Please try again.`, 'Sign in with Google');
  function start() {
    if (!CLIENT_ID || !window.SAVE || !$g('acc')) return; $g('acc').hidden = false; say('Keeps your progress safe and brings it to your other devices.', 'Sign in with Google'); window.SAVE.on = later;
    const s = document.createElement('script'); s.src = window.GSI || 'https://accounts.google.com/gsi/client'; s.async = true; s.onerror = () => { gone = true; }; setTimeout(() => { if (!client) gone = true; }, 5000); s.onload = () => { client = google.accounts.oauth2.initTokenClient({ client_id: CLIENT_ID, scope: SCOPE, callback: async r => { if (!r.access_token) return auto ? idle() : bad(r.error); if (!google.accounts.oauth2.hasGrantedAllScopes(r, SCOPE)) return say('Tick the box that lets TanksOut! keep its save in your Google Drive, then try again.', 'Sign in with Google'); token = r.access_token; till = Date.now() + (r.expires_in - 60) * 1000; hold(); await enter(); }, error_callback: e => auto ? idle() : e?.type === 'popup_failed_to_open' ? away() : bad(e?.type) }); if (!token && localStorage.getItem(K)) idle(); }; document.head.append(s);
    $g('gin').onclick = () => { auto = false; if (token && Date.now() < till) { google.accounts?.oauth2.revoke(token, () => { }); token = ''; hold(); localStorage.removeItem(K); say('Signed out. Your progress stays on this device.', 'Sign in with Google'); return; } if (FULL || gone || !client) away(); else client.requestAccessToken(); };
    if (came) { if (came.get('access_token')) { if (!(came.get('scope') || '').includes(SCOPE)) say('Tick the box that lets TanksOut! keep its save in your Google Drive, then try again.', 'Sign in with Google'); else { token = came.get('access_token'); till = Date.now() + ((+came.get('expires_in') || 3600) - 60) * 1000; hold(); enter(); } } else bad(came.get('error')); return; }
    try { const [t, u] = JSON.parse(localStorage.getItem(K + '-t')) || []; if (t && u > Date.now()) { token = t; till = u; enter(); } } catch { }
    // signed in before, but the hour is over: ask Google again with the click that starts the game
    if (!token && localStorage.getItem(K) && !matchMedia('(pointer:coarse)').matches) $g('title')?.addEventListener('click', () => { if (!token && client && !gone) { auto = true; client.requestAccessToken({ prompt: '' }); } }, { once: true });
  }
  const idle = () => say('Signed out by Google after an hour. Your progress is still saved on this device.', 'Sign in again');
  async function enter() { say('Loading your save...'); try { await sync(); localStorage.setItem(K, '1'); say('Signed in. Your progress is saved to your Google account.', 'Sign out'); } catch (e) { token = ''; hold(); say(e.status === 403 ? 'Google Drive is not switched on for the game yet (403).' : `Google did not answer${e.status ? ` (${e.status})` : ''}. Please try again.`, 'Sign in with Google'); } 
  }
  start();
}
