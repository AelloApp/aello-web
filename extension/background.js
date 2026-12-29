import { syncSites } from "./api.js";
const BLOCK = chrome.runtime.getURL("block.html");
const blocked = (u, sites) => { try { const x = new URL(u);
  return x.protocol.startsWith("http") && sites.some(d => x.hostname === d || x.hostname.endsWith("." + d)); } catch { return false; } };

// The toolbar icon is either the logo or the minutes left, as chosen in the popup.
async function paint(left) {
  const { showCountdown } = await chrome.storage.local.get("showCountdown");
  const minutes = Math.ceil(left / 60000);
  await chrome.action.setTitle({ title: `Aello Focus: ${minutes} min left` });
  if (!showCountdown) return chrome.action.setIcon({ path: { 16: "/icons/16.png", 32: "/icons/32.png" } });
  const imageData = {};
  for (const size of [16, 32]) {
    const g = new OffscreenCanvas(size, size).getContext("2d");
    g.fillStyle = "#E2C47A"; g.beginPath(); g.roundRect(0, 0, size, size, size / 5); g.fill();
    g.fillStyle = "#0E0E0E"; g.font = `bold ${size * 0.75}px sans-serif`;
    g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(String(minutes), size / 2, size * 0.55);
    imageData[size] = g.getImageData(0, 0, size, size);
  }
  await chrome.action.setIcon({ imageData });
}

// One shared pool of milliseconds. It drains only while a blocked tab is active in the focused window.
async function tick() {
  let { left = 0, since = null, sites = [] } = await chrome.storage.local.get(["left", "since", "sites"]);
  const now = Date.now();
  if (since) left = Math.max(0, left - Math.min(now - since, 60000)); // cap covers sleep or a closed browser
  const win = await chrome.windows.getLastFocused().catch(() => null);
  const [tab] = win?.focused ? await chrome.tabs.query({ active: true, windowId: win.id }) : [];
  const on = !!tab && blocked(tab.url, sites);
  await chrome.storage.local.set({ left, since: on && left > 0 ? now : null });
  await paint(left);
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
chrome.runtime.onStartup.addListener(() => { run(() => chrome.storage.local.set({ since: null })); run(syncSites); run(tick); });
chrome.runtime.onInstalled.addListener(() => run(tick));
chrome.runtime.onMessage.addListener((m, _, reply) => {
  run(async () => {
    if (m === "unlock") await chrome.storage.local.set({ left: 15 * 60000, since: null });
    if (m === "sync") await syncSites();
    await tick();
  }).then(() => reply(true));
  return true;
});
