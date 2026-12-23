// Optional: sign in with a Google account and keep the save in that person's own Google Drive, in a hidden folder only this game can open.
// It switches itself on once the Client ID from Google Cloud Console is filled in here. The ID is public by design; there is no secret in this file.
{
  const CLIENT_ID = window.GOOGLE_ID ?? '984072456557-81ktmrbe07vt0o9bc4bri2cq67kkmuk6.apps.googleusercontent.com', SCOPE = 'https://www.googleapis.com/auth/drive.appdata', API = 'https://www.googleapis.com/drive/v3/files', UP = 'https://www.googleapis.com/upload/drive/v3/files', FILE = 'tanksout-save.json', K = 'tanksout-google';
  const $g = id => document.getElementById(id); let token = '', till = 0, client = null, file = '', tm = 0, busy = false, sent = -1;
  const say = (t, b) => { $g('gst').textContent = t; if (b) $g('gin').lastElementChild.textContent = b; };
  const ask = async (url, o = {}) => { const r = await fetch(url, { ...o, headers: { Authorization: 'Bearer ' + token, ...(o.headers || {}) } }); if (!r.ok) throw Object.assign(new Error('drive'), { status: r.status }); return r; };
  // newest save wins; the counter v goes up with every change
  async function sync() {
    const q = await (await ask(`${API}?spaces=appDataFolder&fields=files(id)&q=${encodeURIComponent(`name='${FILE}'`)}`)).json(); file = q.files?.[0]?.id || ''; const far = file ? await (await ask(`${API}/${file}?alt=media`)).json().catch(() => null) : null, here = window.SAVE.get();
    if (far && typeof far.v === 'number' && far.v > here.v) window.SAVE.adopt(far); else await put(); sent = window.SAVE.get().v;
  }
  async function put() {
    const s = window.SAVE.get(), body = JSON.stringify(s); if (!file) { const r = await (await ask(API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: FILE, parents: ['appDataFolder'] }) })).json(); file = r.id; }
    await ask(`${UP}/${file}?uploadType=media`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body }); sent = s.v;
  }
  const later = () => { if (!token) return; clearTimeout(tm); tm = setTimeout(async () => { if (busy || Date.now() > till || window.SAVE.get().v === sent) return; busy = true; try { await put(); say('Saved to your Google account.'); } catch (e) { if (e.status === 401) token = ''; say('Could not save to Google. It is still saved on this device.', 'Sign in again'); } busy = false; }, 4000); };
  const WHY = { popup_failed_to_open: 'Your browser blocked the Google window. Allow pop-ups for this site, then try again.', popup_closed: 'The Google window closed before sign-in finished. Try again and press Continue at the end. If no window stayed open, use Chrome or Safari.', access_denied: 'Google was not given permission. Try again and press Continue at the end.' };
  const bad = c => say(WHY[c] || `Google could not sign you in (${String(c || 'unknown').slice(0, 40)}). Please try again.`, 'Sign in with Google');
  function start() {
    if (!CLIENT_ID || !window.SAVE || !$g('acc')) return; $g('acc').hidden = false; say('Keeps your progress safe and brings it to your other devices.', 'Sign in with Google'); window.SAVE.on = later;
    const s = document.createElement('script'); s.src = window.GSI || 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = () => { client = google.accounts.oauth2.initTokenClient({ client_id: CLIENT_ID, scope: SCOPE, callback: async r => { if (!r.access_token) return bad(r.error); if (!google.accounts.oauth2.hasGrantedAllScopes(r, SCOPE)) return say('Tick the box that lets TanksOut! keep its save in your Google Drive, then try again.', 'Sign in with Google'); token = r.access_token; till = Date.now() + (r.expires_in - 60) * 1000; say('Loading your save...'); try { await sync(); localStorage.setItem(K, '1'); say('Signed in. Your progress is saved to your Google account.', 'Sign out'); } catch (e) { token = ''; say(e.status === 403 ? 'Google Drive is not switched on for the game yet (403).' : `Google did not answer${e.status ? ` (${e.status})` : ''}. Please try again.`, 'Sign in with Google'); } }, error_callback: e => bad(e?.type) }); }; document.head.append(s);
    $g('gin').onclick = () => { if (token) { google.accounts.oauth2.revoke(token, () => { }); token = ''; localStorage.removeItem(K); say('Signed out. Your progress stays on this device.', 'Sign in with Google'); return; } if (client) client.requestAccessToken(); else say('Still loading, try again in a moment.'); };
  }
  start();
}
