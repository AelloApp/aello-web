import { syncSites } from "./api.js";
const BLOCK = chrome.runtime.getURL("block.html");
const blocked = (u, sites) => { try { const x = new URL(u);
  return x.protocol.startsWith("http") && sites.some(d => x.hostname === d || x.hostname.endsWith("." + d)); } catch { return false; } };

// One shared pool of milliseconds. It drains only while a blocked tab is active in the focused window.
async function tick() {
  let { left = 0, since = null, sites = [] } = await chrome.storage.local.get(["left", "since", "sites"]);
  const now = Date.now();
  if (since) left = Math.max(0, left - Math.min(now - since, 60000)); // cap covers sleep or a closed browser
  const win = await chrome.windows.getLastFocused().catch(() => null);
  const [tab] = win?.focused ? await chrome.tabs.query({ active: true, windowId: win.id }) : [];
  const on = !!tab && blocked(tab.url, sites);
  await chrome.storage.local.set({ left, since: on && left > 0 ? now : null });
  await chrome.alarms.clear("expire");
  if (on && left > 0) chrome.alarms.create("expire", { when: now + left });
  if (on && left <= 0) await chrome.tabs.update(tab.id, { url: BLOCK + "?u=" + encodeURIComponent(tab.url) }).catch(() => {});
}
let queue = Promise.resolve();
const run = fn => queue = queue.then(fn).catch(console.error);
chrome.tabs.onActivated.addListener(() => run(tick));
chrome.tabs.onUpdated.addListener((_, c) => c.url && run(tick));
chrome.windows.onFocusChanged.addListener(() => run(tick));
chrome.alarms.onAlarm.addListener(a => { if (a.name === "sync") run(syncSites); run(tick); });
chrome.alarms.create("sync", { periodInMinutes: 1 });
chrome.alarms.create("beat", { periodInMinutes: 0.5 });
chrome.runtime.onStartup.addListener(() => { run(() => chrome.storage.local.set({ since: null })); run(syncSites); });
chrome.runtime.onMessage.addListener((m, _, reply) => {
  run(async () => {
    if (m === "unlock") await chrome.storage.local.set({ left: 15 * 60000, since: null });
    if (m === "sync") await syncSites();
    await tick();
  }).then(() => reply(true));
  return true;
});
