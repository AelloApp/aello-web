import { authed } from "./api.js";
const el = (tag, props) => Object.assign(document.createElement(tag), props);

// A fresh chat each time: nothing is saved, and the warning count starts at zero.
export function openExplain(q, choice) {
  const root = document.getElementById("chat"), history = [];
  let warnings = 0, open = true;
  const close = note => { open = false; root.hidden = true; root.replaceChildren(); document.body.classList.remove("chatting");
    if (note) document.getElementById("msg").textContent = note; };
  const log = el("div", { className: "log" });
  const input = el("input", { placeholder: "Ask about this question…", maxLength: 1000 });
  input.setAttribute("aria-label", "Your question");
  const send = el("button", { textContent: "Send" });
  const say = (who, text) => { const b = el("div", { className: "bubble " + who, textContent: text }); log.append(b); b.scrollIntoView({ block: "end" }); return b; };
  const submit = async () => {
    const message = input.value.trim();
    if (!message || send.disabled) return;
    input.value = ""; send.disabled = true; say("you", message);
    const wait = say("ai", "Thinking…");
    try {
      const r = await authed("/functions/v1/explain", { question_id: q.id, choice, message, history });
      if (!open) return;
      if (r.offTopic) {
        warnings++;
        if (warnings >= 3) return close("Explain closed after 3 off-topic messages.");
        wait.className = "bubble warn"; wait.textContent = `Warning ${warnings} of 3: keep your questions about the study material.`;
      } else {
        wait.textContent = r.answer;
        if (r.image) wait.append(el("img", { src: r.image, alt: "Illustration for this answer" }));
        if (r.note) wait.append(el("small", { textContent: r.note }));
        history.push({ role: "you", text: message }, { role: "ai", text: r.answer });
      }
      wait.scrollIntoView({ block: "nearest" });
    } catch (e) { wait.className = "bubble warn"; wait.textContent = e.message; input.value = message; }
    send.disabled = false; input.focus();
  };
  send.onclick = submit;
  input.onkeydown = e => { if (e.key === "Enter") submit(); };
  const bar = el("div", { className: "bar" }); bar.append(input, send);
  root.replaceChildren(el("button", { textContent: "← Back to questions", onclick: () => close() }),
    el("p", { className: "about", textContent: `${q.question} (Answer: ${q.options[q.answer]})` }), log, bar);
  root.hidden = false; document.body.classList.add("chatting"); input.focus();
}
