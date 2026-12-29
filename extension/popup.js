import { signIn, signOut, verify, syncSites } from "./api.js";
const $ = id => document.getElementById(id);

async function show(note = "") {
  const { session, left = 0, sites = [] } = await chrome.storage.local.get(["session", "left", "sites"]);
  $("form").hidden = !!session;
  $("go").hidden = $("out").hidden = !session;
  const status = `${sites.length} sites blocked. ${Math.ceil(left / 60000)} min of browsing time left.`;
  $("msg").textContent = session ? [status, note].join(" ") : note || "Sign in to Aello.";
}
// A stored session is not proof of being signed in, so ask the server every time the popup opens.
async function check() {
  let note = "";
  try { await verify(); await syncSites(); }
  catch (e) { note = e.message; }
  await chrome.runtime.sendMessage("tick");
  await show(note);
}
$("go").onclick = () => chrome.tabs.create({ url: chrome.runtime.getURL("block.html?start=1") });
$("out").onclick = async () => { await signOut(); await show(); };
$("in").onclick = async () => {
  $("in").disabled = true;
  try { await signIn($("email").value.trim(), $("pw").value); $("pw").value = ""; await check(); }
  catch (e) { $("msg").textContent = e.message; }
  finally { $("in").disabled = false; }
};
$("pw").onkeydown = e => { if (e.key === "Enter") $("in").click(); };
show().then(check);
