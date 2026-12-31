import { authed } from "./api.js";
import { openExplain } from "./explain.js";
const $ = id => document.getElementById(id), fn = body => authed("/functions/v1/microsession", body);
const button = (text, onclick) => Object.assign(document.createElement("button"), { textContent: text, onclick, style: "display:block;width:100%;text-align:left" });
const params = new URLSearchParams(location.search), target = params.get("u");
const seen = new Set(); // every question this page has received, so none arrives twice
let queue = [], correct = 0, started = false, loading = null, saving = Promise.resolve();

const lock = '<svg class="lock" viewBox="0 0 40 50" aria-hidden="true"><path class="shackle" d="M10 22V14a10 10 0 0 1 20 0v8"/><rect class="body" x="4" y="22" width="32" height="26" rx="4"/><path class="keyhole" d="M20 32v6"/></svg>';
$("locks").innerHTML = lock.repeat(3);
function setLocks() {
  [...$("locks").children].forEach((el, i) => el.classList.toggle("open", i < correct));
  $("locks").setAttribute("aria-label", `${Math.min(correct, 3)} of 3 locks open`);
}
function react(mood) {
  const m = $("mascot");
  m.classList.remove("happy", "sad");
  void m.offsetWidth; // restarts the animation when the same mood repeats
  m.classList.add(mood);
}

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const UNLOCK_HOLD = 1500; // let the final bolt, lock and colour fade-in finish before leaving
const flash = (el, result) => el.classList.add("graded", result); // fades in, stays until the next question

const closeTab = async () => chrome.tabs.remove((await chrome.tabs.getCurrent()).id);

// One request at a time. The server generates a new batch when it has nothing we don't already hold.
function load() {
  loading ??= fn({ action: "next", have: [...seen] }).then(r => {
    if (!seen.size) { correct = r.correct; setLocks(); }
    for (const q of r.questions) if (!seen.has(q.id)) { seen.add(q.id); queue.push(q); }
  }).finally(() => { loading = null; });
  return loading;
}
const topUp = () => load().catch(() => {}); // a failure is shown later, if the questions run out

async function next() {
  $("start").hidden = true; $("next").hidden = $("explainBtn").hidden = $("finish").hidden = true;
  try {
    if (!queue.length) {
      $("quiz").hidden = true; $("msg").textContent = "Loading questions…";
      await saving;
      await load();
    }
    if (!started) { started = true; if (queue.length <= 8) topUp(); }
    const q = queue.shift();
    if (!q) throw new Error("No new questions yet. Try again.");
    const p = document.createElement("p"); p.textContent = q.question;
    const opts = q.options.map((o, i) => button(o, () => answer(q, i, opts)));
    $("quiz").replaceChildren(p, ...opts); $("quiz").hidden = false; $("msg").textContent = "";
  } catch (e) { fail(e); }
}
function answer(q, choice, opts) {
  opts.forEach(b => b.disabled = true);
  const right = choice === q.answer;
  if (right) { correct++; setLocks(); }
  react(right ? "happy" : "sad");
  flash(opts[choice], right ? "right" : "wrong");
  if (!right) flash(opts[q.answer], "right");
  $("msg").textContent = right ? "Correct." : `Not quite. Answer: ${opts[q.answer].textContent}.`;
  $("explainBtn").onclick = () => openExplain(q, choice);
  $("explainBtn").hidden = false;
  const offerNext = () => { $("next").hidden = false; };
  // Saves run one after another so two quick answers cannot overwrite each other's count.
  saving = saving.then(() => fn({ action: "answer", id: q.id, choice })).then(async r => {
    if (!r.unlocked) return false;
    await chrome.runtime.sendMessage("unlock");
    $("finish").hidden = false; // the tab stays open so the answer can still be explained
    return true;
  });
  if (correct < 3) {
    saving.catch(() => {});
    offerNext();
    if (queue.length <= 8) topUp();
  } else saving.then(unlocked => unlocked || offerNext(), fail);
}
function fail(e) {
  queue = []; seen.clear(); saving = Promise.resolve();
  $("next").hidden = true;
  $("msg").textContent = e.message; $("start").hidden = false; $("start").textContent = "Try again";
}
$("close").onclick = closeTab;
// Came from a blocked site: go back to it. Otherwise close the tab.
$("finish").onclick = () => /^https?:/.test(target) ? location.replace(target) : closeTab();
$("start").onclick = next;
$("next").onclick = next;
if (params.has("start")) next(); else topUp(); // fetch early so Start responds at once
