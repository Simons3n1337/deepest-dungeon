// The menu on Escape: settings, keys, your character. What a control does is decided in main.js and here; how it looks is only in skin.css.
import "./skin.css"; import "./menu.css";
const KEYS = [["Moving", [["W, S", "forward and back"], ["A, D", "sidestep"], ["Right mouse, drag", "turn yourself"], ["Left mouse, drag", "look around"], ["Both mouse buttons", "run forward"], ["Mouse wheel", "nearer or farther"], ["Space", "jump"], ["R", "keep running"], ["Z", "walk or run"]]],
  ["Fighting", [["Left click", "choose someone"], ["Right click", "attack an enemy"], ["Tab", "next enemy"], ["1", "attack, or stop"], ["2 to 5", "abilities"], ["Q", "parry with a small shield, then strike back"], ["F", "search a body"], ["C", "your character"], ["B", "bag"], ["N", "skills"], ["M", "map"]]],
  ["Other players", [["Right click", "whisper, invite, look at their gear"], ["Click a name in the chat", "whisper to them"], ["Click the map", "show your group that spot"]]],
  ["Talking", [["Enter", "to those nearby"], ["/all words", "to everybody"], ["/w name words", "to one person"], ["/r words", "answer a whisper"], ["/p words", "to your group"]]],
  ["Groups", [["/invite name", "ask somebody to join"], ["/leave", "leave your group"], ["/lead name", "let somebody else lead"], ["/kick name", "put somebody out"]]]];
const slider = (id, text, min, max, step) => `<div class="row" id="${id}l"><label for="${id}">${text}</label><input id="${id}" class="t-range" type="range" min="${min}" max="${max}" step="${step}"><output id="${id}v" for="${id}"></output></div>`;

export function menu({ back, online, saved, keep }) {
  const root = document.createElement("div"); root.id = "menu"; root.className = "win"; root.hidden = true; root.setAttribute("role", "dialog"); root.setAttribute("aria-label", "Menu");
  root.innerHTML = `<header><h2>Menu</h2><button type="button" class="shut" aria-label="Close" tabindex="-1"></button></header><nav role="tablist">${[["settings", "Settings"], ["keys", "Keys"], ["you", "Character"]].map(([id, text]) => `<button type="button" class="t-btn" role="tab" id="tab-${id}" aria-controls="page-${id}">${text}</button>`).join("")}<button type="button" class="t-btn back">Back to the game</button></nav>
<section id="page-settings" role="tabpanel" aria-labelledby="tab-settings">${slider("sound", "Sound", 0, 1, .05)}${slider("mouse", "Mouse speed", .3, 2.5, .05)}${slider("dist", "Camera distance", 0, 14, .1)}${slider("moon", "Moonlight", .5, 3, .05)}${online ? "" : slider("crowd", "People around", 0, 250, 1)}<div class="row tick"><label for="showstats">Show connection and pictures per second</label><input id="showstats" class="t-check" type="checkbox"></div></section>
<section id="page-keys" role="tabpanel" aria-labelledby="tab-keys">${KEYS.map(([t, l]) => `<h3>${t}</h3><dl>${l.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl>`).join("")}</section>
<section id="page-you" role="tabpanel" aria-labelledby="tab-you"><div class="stack">${online ? `<label for="name">Name</label><input id="name" class="t-field" type="text" maxlength="16" autocomplete="off" spellcheck="false">` : ""}<button id="swap" class="t-btn" type="button">Switch man and woman</button>${online ? `<button id="place" class="t-btn" type="button">Go to your own empty place</button>` : ""}</div></section>`;
  const stats = document.createElement("div"); stats.id = "stats"; stats.innerHTML = `<div id="here"></div><div id="fps"></div>`; document.body.append(root, stats);
  const tabs = [...root.querySelectorAll("[role=tab]")], pages = [...root.querySelectorAll("section")], tick = root.querySelector("#showstats"); let at = 0;
  const page = i => { at = (i + tabs.length) % tabs.length; tabs.forEach((t, k) => { t.setAttribute("aria-selected", k === at); t.tabIndex = k === at ? 0 : -1; pages[k].hidden = k !== at; }); }; page(0); tabs.forEach((t, i) => t.addEventListener("click", () => page(i)));
  const show = () => { if (document.pointerLockElement) document.exitPointerLock(); root.hidden = false; tabs[at].focus({ preventScroll: true }); }, hide = () => { if (root.contains(document.activeElement)) document.activeElement.blur(); root.hidden = true; back(); }; for (const b of root.querySelectorAll(".back,.shut")) b.addEventListener("click", hide);
  // the menu keeps the keys it needs itself; everything else (running on, for example) goes through to the game
  root.addEventListener("keydown", e => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); hide(); return; } const i = tabs.indexOf(e.target); if (i >= 0 && (e.key === "ArrowDown" || e.key === "ArrowUp")) { e.preventDefault(); page(i + (e.key === "ArrowDown" ? 1 : -1)); tabs[at].focus(); } if (["Tab", "Enter", " ", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) e.stopPropagation(); });
  tick.checked = saved("stats") === "1"; stats.hidden = !tick.checked; tick.addEventListener("change", () => { stats.hidden = !tick.checked; keep("stats", tick.checked ? "1" : "0"); });
  return { root, show, hide, page, get open() { return !root.hidden; },
    slide(id, value, set, text = v => `${Math.round(v*100)} %`) { const el = root.querySelector("#" + id), out = root.querySelector(`#${id}v`), say = () => { out.textContent = text(+el.value); el.style.setProperty("--v", (el.value - el.min)/(el.max - el.min)); }; if (!el) return;
      const sync = v => { el.value = v; say(); };
      sync(value);
      el.addEventListener("input", () => { set(+el.value); keep(id, el.value); say(); });
      return sync; } };
}
