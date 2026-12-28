import "./config.js";
const { url, key } = globalThis.AELLO;
async function call(path, body, token) {
  const r = await fetch(url + path, { method: body ? "POST" : "GET",
    headers: { apikey: key, "Content-Type": "application/json", ...(token && { Authorization: "Bearer " + token }) },
    body: body && JSON.stringify(body) });
  const d = await r.json();
  if (!r.ok) throw new Error(d.error_description || d.msg || d.error || d.message);
  return d;
}
const save = s => chrome.storage.local.set({ session: { access: s.access_token, refresh: s.refresh_token, expires: s.expires_at } });
export async function signIn(email, password) { await save(await call("/auth/v1/token?grant_type=password", { email, password })); }
export async function authed(path, body) {
  let { session } = await chrome.storage.local.get("session");
  if (!session) throw new Error("Sign in from the Aello extension icon.");
  if (Date.now() / 1000 > session.expires - 60) {
    await save(await call("/auth/v1/token?grant_type=refresh_token", { refresh_token: session.refresh }));
    ({ session } = await chrome.storage.local.get("session"));
  }
  return call(path, body, session.access);
}
export async function syncSites() {
  const rows = await authed("/rest/v1/blocked_sites?select=domain");
  await chrome.storage.local.set({ sites: rows.map(r => r.domain) });
}
