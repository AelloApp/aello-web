import { signIn } from "./api.js";
const $ = id => document.getElementById(id);
async function show() {
  const { session, left = 0, sites = [] } = await chrome.storage.local.get(["session", "left", "sites"]);
  $("form").hidden = !!session;
  $("go").hidden = !session;
  if (session) $("msg").textContent = `${sites.length} sites blocked. ${Math.ceil(left / 60000)} min of browsing time left.`;
}
$("go").onclick = () => chrome.tabs.create({ url: chrome.runtime.getURL("block.html?start=1") });
$("in").onclick = async () => {
  try { await signIn($("email").value, $("pw").value); await chrome.runtime.sendMessage("sync"); show(); }
  catch (e) { $("msg").textContent = e.message; }
};
chrome.runtime.sendMessage("sync").then(show);
