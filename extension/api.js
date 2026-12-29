import "./config.js";
const { url, key } = globalThis.AELLO;
const SIGN_IN = "Sign in from the Aello extension icon.";
const ENDED = "Your session ended. Please sign in again.";

async function call(path, body, token) {
  const r = await fetch(url + path, { method: body ? "POST" : "GET",
    headers: { apikey: key, "Content-Type": "application/json", ...(token && { Authorization: "Bearer " + token }) },
    body: body && JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(d.error_description || d.msg || d.error || d.message || `Request failed (${r.status})`), { status: r.status });
  return d;
}
const read = async () => (await chrome.storage.local.get("session")).session;
const save = s => chrome.storage.local.set({ session: { access: s.access_token, refresh: s.refresh_token, expires: s.expires_at } });
const remove = () => chrome.storage.local.remove("session"); // blocked sites stay cached, so blocking continues
// Session changes run one at a time across the service worker and every extension page.
const locked = fn => navigator.locks.request("aello-session", fn);

export const signIn = (email, password) => locked(async () => save(await call("/auth/v1/token?grant_type=password", { email, password })));
export const signOut = () => locked(remove);

const refresh = used => locked(async () => {
  const current = await read();
  if (!current) throw new Error(SIGN_IN);
  if (current.refresh !== used) return current; // someone else already refreshed
  try {
    await save(await call("/auth/v1/token?grant_type=refresh_token", { refresh_token: used }));
  } catch (e) {
    if (![400, 401, 403].includes(e.status)) throw e; // offline or server trouble: keep the session
    await remove();
    throw new Error(ENDED);
  }
  return read();
});

export async function authed(path, body) {
  let session = await read();
  if (!session) throw new Error(SIGN_IN);
  if (Date.now() / 1000 > session.expires - 60) session = await refresh(session.refresh);
  try { return await call(path, body, session.access); }
  catch (e) {
    if (e.status !== 401) throw e;
    session = await refresh(session.refresh);
    return call(path, body, session.access);
  }
}

// Asks the auth server whether the session is still alive, and removes it if it was revoked.
export async function verify() {
  try { await authed("/auth/v1/user"); }
  catch (e) {
    if (e.status !== 401 && e.status !== 403) throw e;
    await signOut();
    throw new Error(ENDED);
  }
}

export async function syncSites() {
  const rows = await authed("/rest/v1/blocked_sites?select=domain");
  await chrome.storage.local.set({ sites: rows.map(r => r.domain) });
}
