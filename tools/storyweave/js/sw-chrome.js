/* RPG Weaver · the pro shell (our own studio code, 31 Dec 2026; Nero OK'd the redesign plan).
   Top tabs with small icons replace the 22-button side rail: Story, Write, Cast & props, Battles, Characters & skills,
   Monsters, Items, Checks, and More for the rest. Squared, dense, a status bar at the bottom.
   A tab names the screen it opens and fallbacks while a new screen isn't there yet. Old screens that have a new home
   (Scenes, Proposals, Events, Cutscene, Route, old Weave) leave the menu but keep working (W-5 a): Ctrl+K and their
   shortcuts still open them. */
(function () {
  const SW = window.SW, S = SW.state, { h, $, $$ } = SW.dom;
  const TABS = [
    { id: "story", label: "Story", icon: "reader", views: ["reader", "map"], title: "Read and play the story on the map" },
    { id: "write", label: "Write", icon: "write", views: ["write", "scenes"], title: "Write scenes: names turn into bubbles" },
    { id: "props", label: "Cast & props", icon: "people", views: ["browse", "cast"], title: "People, places, music and more to use in scenes" },
    { id: "battles", label: "Battles", icon: "battles", views: ["battles"], title: "Fights on the map, and how hard they are" },
    { id: "chars", label: "Characters & skills", icon: "database", views: ["database"], open: () => dbOpen("characters", "actors"), title: "Characters, classes and skills" },
    { id: "monsters", label: "Monsters", icon: "monsters", views: ["monsters"], title: "Every monster picture and its moves" },
    { id: "items", label: "Items", icon: "items", views: ["database"], open: () => dbOpen("items", "items"), title: "Items, weapons and armour" },
    { id: "checks", label: "Checks", icon: "checks", views: ["checks", "notes"], title: "Things to look at: names not found, dead ends, steps with no hint" },
    { id: "desk", label: "Desk", icon: "desk", views: ["desk"], title: "The Guild Master's Desk: writs to seal, work to judge" }
  ];
  /* views each tab lights up for (so a tab stays lit inside its screen) */
  const OWN = { story: ["reader", "map", "weave2"], write: ["write"], props: ["browse"], battles: ["battles"], chars: [], monsters: ["monsters"], items: [], checks: ["checks"], desk: ["desk"] };
  const MORE = [["Map", "map"], ["Storylines", "weave2"], ["Map editor", "mapedit"], ["Explorer", "explorer"], ["Music", "music"], ["Sound", "sound"], ["Text and translation", "text"], ["Bonds", "bonds"], ["Database (all)", "database"]];
  const REPLACED = { scenes: "write", props: "write", events: "reader", cutscene: "reader", route: "checks", weave: "weave2" };
  let bar, status, menu;
  /* W-5a: the old one-letter shortcuts open the screens that replaced them (old code kept, still in More where useful) */
  const KEYS = { s: "reader", w: "weave2", e: "write", p: "write" };
  document.addEventListener("keydown", e => { const a = document.activeElement, typing = /INPUT|TEXTAREA|SELECT/.test(a.tagName) || a.isContentEditable;
    if (typing || e.ctrlKey || e.metaKey || e.altKey || !S.project) return; const v = KEYS[e.key]; if (v && SW.views[v]) { e.preventDefault(); e.stopImmediatePropagation(); SW.setView(v); } }, true);
  /* database tabs open the readable page family when the pages thread's openGroup is there */
  function dbOpen(g, kind) { const D = SW.views.database; if (!D) return; if (D.openGroup) D.openGroup(g); else if (D.open) D.open(kind); }

  function first(views) { return views.find(v => SW.views[v]) || views[views.length - 1]; }
  function go(t) {
    hideMenu();
    const v = first(t.views); SW.setView(v);
    if (t.open) { t.open(); }
    lit = t.id; paint();
  }
  let lit = null;
  function which() {
    const v = S.view;
    if (v === "database") return lit === "items" ? "items" : "chars";
    const t = TABS.find(t => (OWN[t.id] || []).includes(v)) || TABS.find(t => first(t.views) === v); return t ? t.id : null;
  }
  /* the music player in the tab bar (Nero 1 Jan): pause or stop from any screen, or start a piece from the list */
  function paintMini() { const el = $("#mini"); if (!el || !SW.audio) return; const n = SW.audio.now(), ic = k => h("i", { class: "ic", html: SW.iconSvg(k) });
    el.classList.toggle("on", !!n);
    el.replaceChildren(...[
      h("button", { class: "mb", title: n ? (n.paused ? "Play" : "Pause") : "Pick a piece to play", onclick: e => { e.stopPropagation(); n ? SW.audio.toggle() : musicMenu(e.currentTarget); } }, ic(n && !n.paused ? "pause" : "play")),
      h("button", { class: "mn", title: "Pick another piece", onclick: e => { e.stopPropagation(); musicMenu(e.currentTarget); } }, ic("music"), h("span", null, n ? n.name : "No music"), ic("more")),
      n ? h("button", { class: "mb", title: "Stop", onclick: () => SW.audio.stop() }, ic("stop")) : null,
      h("input", { type: "range", min: 0, max: 100, value: SW.store.get("music:vol", 60), title: "Volume", oninput: e => SW.audio.volume(+e.target.value) })].filter(Boolean)); }
  function musicMenu(anchor) { hideMenu(); const list = SW.kit ? SW.kit.musicNames() : [], now = SW.audio.now();
    menu = h("div", { class: "cmenu mus" }, ...(list.length ? list : ["(no music found)"]).map(n => h("button", { class: "cm" + (now && now.name === n ? " on" : ""), onclick: () => { hideMenu(); SW.kit.playMusic(n); } }, h("i", { class: "ic", html: SW.iconSvg("music") }), n)));
    document.body.appendChild(menu); const r = anchor.getBoundingClientRect(); menu.style.left = Math.min(r.left, innerWidth - 280) + "px"; menu.style.top = (r.bottom + 2) + "px"; }
  function paint() {
    if (!bar) return; const tt = $("#tabtools"); if (tt && tt.dataset.view && tt.dataset.view !== S.view) { tt.replaceChildren(); tt.dataset.view = ""; } const on = which() || lit;
    $$(".ct", bar).forEach(b => b.classList.toggle("on", b.dataset.tab === on));
    const m = $(".ct.more", bar); if (m) m.classList.toggle("on", !on);
    const nn = S.project ? S.project.notes.reduce((n, x) => n + x.items.length, 0) + (SW.checks ? SW.checks.count() : 0) : 0;
    const c = $(".ct[data-tab=checks] .cnt", bar); if (c) { c.textContent = nn; c.classList.toggle("hidden", !nn); }
    const dn = SW.desk ? SW.desk.count() : 0, dc = $(".ct[data-tab=desk] .cnt", bar); if (dc) { dc.textContent = dn; dc.classList.toggle("hidden", !dn); }
    paintStatus();
  }
  function hideMenu() { if (menu) { menu.remove(); menu = null; } }
  function showMenu(btn) {
    if (menu) return hideMenu();
    const r = btn.getBoundingClientRect();
    menu = h("div", { class: "cmenu", style: { left: Math.min(r.left, innerWidth - 260) + "px", top: (r.bottom + 2) + "px" } },
      ...MORE.filter(([, v]) => SW.views[v]).map(([label, v]) => h("button", { class: "cm" + (S.view === v ? " on" : ""), onclick: () => { hideMenu(); SW.setView(v); lit = null; paint(); } },
        h("i", { class: "ic", html: SW.iconSvg(v) || SW.iconSvg("file") }), label)),
      h("div", { class: "csep" }),
      h("button", { class: "cm", onclick: () => { hideMenu(); $("#rail .open").click(); } }, h("i", { class: "ic", html: SW.iconSvg("open") }), "Open another project"),
      h("button", { class: "cm", onclick: () => { hideMenu(); $("#rail .helpb").click(); } }, h("i", { class: "ic", html: SW.iconSvg("help") }), "Shortcuts"));
    document.body.appendChild(menu);
  }
  function paintStatus() {
    if (!status) return; const p = S.project;
    const left = status.querySelector(".l"), right = status.querySelector(".r");
    const t = TABS.find(t => t.id === which());
    left.replaceChildren(h("span", null, t ? t.label : (MORE.find(m => m[1] === S.view) || [S.view])[0]), ...(SW.chrome.extra || []).map(x => h("span", { class: x.cls || "" }, x.text)));
    const story = S.storyDir ? S.storyDir.name : (SW.http && SW.http.on ? "…\\ContraryQuest\\story" : "not picked yet");
    right.replaceChildren(p ? h("span", null, p.src.kind === "demo" ? "Demo village" : "Game: " + (p.src.name || p.title) + " · read only") : null, h("span", null, "Story folder: " + story));
  }

  function build() {
    document.body.classList.add("pro");
    bar = h("nav", { id: "tabs" },
      ...TABS.map(t => h("button", { class: "ct", "data-tab": t.id, title: t.title, onclick: () => go(t) }, h("i", { class: "ic", html: SW.iconSvg(t.icon) }), t.label, t.id === "checks" || t.id === "desk" ? h("span", { class: "cnt hidden" }) : null)),
      h("button", { class: "ct more", title: "Maps, music, text, sound and more", onclick: e => { e.stopPropagation(); showMenu(e.currentTarget); } }, "More", h("i", { class: "ic", html: SW.iconSvg("more") })),
      h("div", { class: "grow" }),
      h("div", { id: "mini", title: "Music: always here, whichever screen plays it" }),
      h("div", { id: "tabtools" }));
    $("#loom").after(bar);
    status = h("footer", { id: "statusbar" }, h("div", { class: "l" }), h("div", { class: "r" }));
    $("#app").appendChild(status);
    document.addEventListener("click", e => { if (menu && !menu.contains(e.target)) hideMenu(); });
    new MutationObserver(paint).observe($("main"), { subtree: false, childList: false, attributes: true, attributeFilter: ["class"] });
    $$("main > .view").forEach(v => new MutationObserver(paint).observe(v, { attributes: true, attributeFilter: ["class"] }));
    SW.on(what => { if (what === "project" || what === "notes" || what === "checks" || what === "step" || what === "desk") paint(); if (what === "music" || what === "project") paintMini(); });
    paintMini();
    paint();
  }
  /* screens added later (modules) get watched too */
  const watchNew = () => $$("main > .view").forEach(v => { if (v._cw) return; v._cw = 1; new MutationObserver(paint).observe(v, { attributes: true, attributeFilter: ["class"] }); });

  SW.chrome = {
    TABS, REPLACED, extra: [],
    /* a screen puts its own bits in the status bar (Ln 7, Col 28 · every name found) */
    status(items) { this.extra = items || []; paintStatus(); },
    /* a screen puts its buttons at the right end of the tab bar (Play from here, Build into a game copy) */
    tools(...els) { const t = $("#tabtools"); if (t) { t.replaceChildren(...els.flat().filter(Boolean)); t.dataset.view = S.view || ""; } },
    paint() { watchNew(); paint(); }
  };
  document.addEventListener("DOMContentLoaded", () => setTimeout(() => { build(); watchNew(); }, 0));
})();
