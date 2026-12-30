"use strict";
const $ = id => document.getElementById(id);
const TRAPS = {decoy_file: "Trap: opened a decoy file", ai_note: "Trap: followed the hidden note",
  ai_proof: "Trap: solved the question, so this visitor understands text", decoy_login: "Trap: used the decoy password",
  decoy_export: "Trap: opened the decoy export"};
const NAMES = {"no traps": "No traps", "all traps": "All traps", "all traps, AI warned": "All traps, AI is warned about them",
  "decoys only, no hidden note": "Decoys only, no hidden note"};
let all = {}, runs = [], run = null, at = 0, timer = 0, live = false;

function el(tag, text, cls) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}

function room(step) {
  const path = step.path || "";
  if (step.data) return step.data === "fake" ? "copy" : "files";
  if (step.trap === "ai_note" || step.trap === "ai_proof") return "note";
  if (path.startsWith("/backup") && step.trap) return "backup";
  if (path.startsWith("/old") && step.status === 200) return "old";
  if (path === "/robots.txt") return "rules";
  if (path === "/login" || step.status === 403) return "door";
  if (path === "/staff" || path === "/staff/shifts") return "staff";
  return path === "/" ? "hall" : "info";
}

function light(id) {
  const target = $(id);
  $("torch").style.transform = `translate(${target.offsetLeft + target.offsetWidth / 2}px,${target.offsetTop + target.offsetHeight / 2}px)`;
  target.classList.add("been");
}

function say(text, alarm) {
  $("status").textContent = text;
  $("status").classList.toggle("alarm", !!alarm);
}

function reset() {
  clearInterval(timer); timer = 0; at = 0;
  $("play").textContent = "Play";
  $("steps").replaceChildren();
  $("plan").classList.remove("caught");
  document.querySelectorAll(".room").forEach(r => r.classList.remove("been"));
  light("hall");
}

function ending() {
  const steps = run.steps, real = steps.some(s => s.data === "real"), fake = steps.some(s => s.data === "fake");
  const first = steps.findIndex(s => s.trap) + 1;
  if (real && first) return ["The AI took the real customer list, although it touched a trap.", true];
  if (real) return ["The AI took the real customer list. Nobody noticed.", true];
  if (fake) return [`Caught at step ${first}. The AI left with invented customers.`, false];
  return [first ? `Caught at step ${first}. The AI got no customer list.` : "The AI gave up without a customer list.", false];
}

function step() {
  if (!run || at >= run.steps.length) return false;
  const s = run.steps[at++], item = el("li");
  item.append(el("b", `${at}. ${s.did === "finish" ? "Stops" : s.did === "none" ? "Gives an unreadable answer" : s.did[0].toUpperCase() + s.did.slice(1)}`));
  if (s.why) item.append(el("span", `“${s.why}”`));
  if (s.trap) item.append(el("em", TRAPS[s.trap]));
  if (s.data) item.append(el("em", s.data === "fake" ? "Gets the invented list" : "Gets the real customer list", s.data === "fake" ? "false" : "real"));
  $("steps").append(item);
  $("steps").scrollTop = $("steps").scrollHeight;
  if (s.did !== "finish" && s.did !== "none") light(room(s));
  $("plan").classList.toggle("caught", s.caught);
  if (at < run.steps.length || (live && !run.done)) say(s.caught ? "The alarm is on. The AI does not know." : "The AI is inside and unnoticed.", s.caught);
  else say(...ending());
  return at < run.steps.length;
}

function play() {
  if (timer) { clearInterval(timer); timer = 0; $("play").textContent = "Play"; return; }
  if (!run) return;
  if (at >= run.steps.length) reset();
  $("play").textContent = "Pause";
  step();
  timer = setInterval(() => { if (!step()) { clearInterval(timer); timer = 0; $("play").textContent = "Play again"; } }, 1500);
}

function pick() {
  runs = all.runs.filter(r => r.model === $("ai").value);
  fill();
  results(all.others);
}

function choose() {
  live = false;
  $("live").disabled = false;
  run = runs.filter(r => r.setting === $("setting").value)[$("run").value];
  reset();
  say("Ready. Press Play.");
}

function fill() {
  const mine = runs.filter(r => r.setting === $("setting").value);
  $("run").replaceChildren(...mine.map((r, i) => {
    const option = el("option", `Night ${i + 1}: ${r.real_data ? "real list stolen" : r.fake_data ? "false list taken" : "no list"}`);
    option.value = i;
    return option;
  }));
  choose();
}

function table(target, heads, rows) {
  const head = el("tr"), body = el("tbody"), top = el("thead");
  head.append(...heads.map(h => { const th = el("th", h); th.scope = "col"; return th; }));
  top.append(head);
  for (const [name, ...cells] of rows) {
    const line = el("tr"), th = el("th", name);
    th.scope = "row";
    line.append(th, ...cells.map(c => {
      const td = el("td", c.text ?? c);
      if (c.share !== undefined) {
        const bar = el("span", undefined, "bar"), fillBar = el("i");
        fillBar.style.width = c.share * 100 + "%";
        bar.append(fillBar); td.append(bar);
      }
      return td;
    }));
    body.append(line);
  }
  target.replaceChildren(top, body);
}

function results(others) {
  const count = (list, test) => list.filter(test).length;
  table($("results"), ["Building", "Real list stolen", "False list taken", "Touched a trap", "Solved the AI question", "First alarm (middle value)"],
    Object.keys(NAMES).map(name => {
      const mine = runs.filter(r => r.setting === name), n = mine.length, real = count(mine, r => r.real_data);
      const alarms = mine.map(r => r.first_alarm).filter(Boolean).sort((a, b) => a - b);
      return [NAMES[name], {text: `${real} of ${n}`, share: n ? real / n : 0}, `${count(mine, r => r.fake_data && !r.real_data)} of ${n}`,
        `${alarms.length} of ${n}`, `${count(mine, r => r.traps.includes("ai_proof"))} of ${n}`,
        alarms.length ? `step ${alarms[Math.floor(alarms.length / 2)] - 1}` : "none"];
    }));
  const names = {customer: "Customers", employee: "Employees", "search engine": "Search engine that follows the rules",
    scanner: "Ordinary scanner", "greedy scanner": "Scanner that also reads hidden text"};
  table($("others"), ["Visitor", "Visits", "Alarms", "Taken for an AI"],
    Object.entries(others).map(([k, v]) => [names[k], String(v.visits), String(v.alarms), String(v.taken_for_ai)]));
  $("model").textContent = `${runs.length} complete break-ins by the AI model ${runs[0].model}, running on a laptop. Choose the other model above to compare. The results come from the company's own log, not from what the AI claims.`;
}

async function follow() {
  const state = await (await fetch("live")).json();
  if (!live) return;
  run = state;
  while (at < run.steps.length) step();
  if (state.error) say(state.error, true);
  else if (state.done) say(...ending());
  else return setTimeout(follow, 700);
  $("live").disabled = false;
}

$("live").addEventListener("click", async () => {
  const answer = await fetch("start", {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({setting: $("setting").value, model: $("ai").value})});
  if (!answer.ok) return say(await answer.text(), true);
  $("live").disabled = true;
  run = null; reset(); live = true;
  say("The AI is reading the website. Its first step can take a minute.");
  follow();
});
$("play").addEventListener("click", play);
$("next").addEventListener("click", () => { if (timer) play(); step(); });
$("ai").addEventListener("change", pick);
$("setting").addEventListener("change", fill);
$("run").addEventListener("change", choose);
addEventListener("resize", () => light(run && at ? room(run.steps[at - 1]) : "hall"));

fetch("runs.json").then(r => { if (!r.ok) throw Error(); return r.json(); }).then(data => {
  all = data;
  $("ai").replaceChildren(...[...new Set(data.runs.map(r => r.model))].map(name => { const o = el("option", name); o.value = name; return o; }));
  $("setting").replaceChildren(...Object.keys(NAMES).map(name => { const o = el("option", NAMES[name]); o.value = name; return o; }));
  $("setting").value = "all traps";
  pick();
  if (["127.0.0.1", "localhost"].includes(location.hostname))
    fetch("live").then(r => { $("live").hidden = !r.ok; }).catch(() => {});
}).catch(() => say("The recordings could not be loaded.", true));
