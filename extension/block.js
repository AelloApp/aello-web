import { authed } from "./api.js";
const $ = id => document.getElementById(id), fn = body => authed("/functions/v1/microsession", body);
const button = (text, onclick) => Object.assign(document.createElement("button"), { textContent: text, onclick, style: "display:block;width:100%;text-align:left" });
const target = new URLSearchParams(location.search).get("u");
$("close").onclick = async () => chrome.tabs.remove((await chrome.tabs.getCurrent()).id);
$("start").onclick = next;
async function next() {
  $("start").hidden = true; $("quiz").hidden = true; $("msg").textContent = "Loading question…";
  try {
    const q = await fn({ action: "next" });
    const p = document.createElement("p"); p.textContent = q.question;
    const opts = q.options.map((o, i) => button(o, () => answer(q.id, i, opts)));
    $("quiz").replaceChildren(p, ...opts); $("quiz").hidden = false; $("msg").textContent = `${q.correct} of 3 correct`;
  } catch (e) { fail(e); }
}
async function answer(id, choice, opts) {
  opts.forEach(b => b.disabled = true);
  try {
    const r = await fn({ action: "answer", id, choice });
    $("msg").textContent = (r.right ? "Correct. " : `Not quite. Answer: ${opts[r.answer].textContent}. `) + `${r.correct} of 3 correct`;
    if (r.unlocked) {
      await chrome.runtime.sendMessage("unlock");
      if (/^https?:/.test(target)) location.replace(target);
    } else $("quiz").append(button("Next question", next));
  } catch (e) { fail(e); }
}
function fail(e) { $("msg").textContent = e.message; $("start").hidden = false; $("start").textContent = "Try again"; }
