/* TZERØ StoryWeave · app shell (our own studio code, 30 Dec 2026).
   Loads a project (demo, or Nero's MV project folder read-only), keeps the shared state, runs the top bar, the step
   slider, the find palette, shortcuts and the welcome screen. Views live in sw-view-*.js and register on SW.views. */
(function () {
  const SW = window.SW;
  const $ = (s, el) => (el || document).querySelector(s), $$ = (s, el) => [...(el || document).querySelectorAll(s)];
  const h = (tag, attrs, ...kids) => { const el = document.createElement(tag);
    if (attrs) for (const k in attrs) { const v = attrs[k]; if (v == null || v === false) continue;
      if (k === "class") el.className = v; else if (k === "style" && typeof v === "object") { for (const s in v) { if (v[s] == null) continue; if (s.startsWith("--")) el.style.setProperty(s, v[s]); else el.style[s] = v[s]; } }
      else if (k.startsWith("on")) el.addEventListener(k.slice(2), v); else if (k === "html") el.innerHTML = v; else el.setAttribute(k, v === true ? "" : v); }
    kids.flat(9).forEach(c => { if (c == null || c === false) return; el.appendChild(typeof c === "object" ? c : document.createTextNode(String(c))); });
    return el; };
  SW.dom = { $, $$, h };
  SW.views = SW.views || {};
  const store = {
    get(k, d) { try { const v = localStorage.getItem("storyweave:" + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem("storyweave:" + k, JSON.stringify(v)); } catch (e) { /* full or blocked */ } }
  };
  SW.store = store;
  /* rail icons: Lucide SVGs from js/sw-icons.js (no ChatGPT, Nero 30 Dec); a name without an icon keeps the drawn shape */
  function railIcon(b) { const svg = SW.iconSvg && SW.iconSvg(b.dataset.icon), i = b.querySelector("i"); if (!svg || !i) return; i.removeAttribute("style"); i.innerHTML = svg; b.classList.add("has-svg"); }
  function railIcons() { document.querySelectorAll("#rail [data-icon]").forEach(railIcon); }
  if (typeof document !== "undefined") document.addEventListener("DOMContentLoaded", railIcons);

  /* ---------- state ---------- */
  const S = SW.state = { project: null, view: store.get("view", "map"), step: 0, listeners: [] };
  SW.on = fn => S.listeners.push(fn);
  SW.emit = (what, data) => S.listeners.forEach(fn => { try { fn(what, data); } catch (e) { console.error(e); } });

  /* ---------- sources: where files come from ---------- */
  function demoSource() {
    const files = SW.demo.files(); let imgs = null;
    return { kind: "demo", name: "Demo village (sample lines, placeholder art)",
      async json(path) { const m = path.match(/^data\/(\w+)\.json$/); if (!m) return null; const k = m[1];
        if (/^Map\d+$/.test(k)) return files.maps[+k.slice(3)] || null; return files[k] || null; },
      async image(path) { imgs = imgs || SW.demo.images(); return imgs[path] || null; } };
  }
  async function walk(dir, path) {
    const parts = path.split("/"); let d = dir;
    for (let i = 0; i < parts.length - 1; i++) d = await d.getDirectoryHandle(parts[i]);
    return d.getFileHandle(parts[parts.length - 1]);
  }
  function handleSource(dir) {
    return { kind: "folder", name: dir.name, handle: dir,
      async json(path) { try { const f = await (await walk(dir, path)).getFile(); return JSON.parse(await f.text()); } catch (e) { return null; } },
      async image(path) { try { const f = await (await walk(dir, path)).getFile(); return await createImageBitmap(f); } catch (e) { return null; } } };
  }
  function fileListSource(list) {
    const map = {}; let root = "";
    [...list].forEach(f => { const p = f.webkitRelativePath || f.name; const parts = p.split("/"); root = parts[0]; map[parts.slice(1).join("/")] = f; });
    return { kind: "folder", name: root,
      async json(path) { const f = map[path]; if (!f) return null; try { return JSON.parse(await f.text()); } catch (e) { return null; } },
      async image(path) { const f = map[path]; if (!f) return null; try { return await createImageBitmap(f); } catch (e) { return null; } } };
  }

  /* ---------- loading ---------- */
  async function load(src, onProgress) {
    const names = ["System", "MapInfos", "Actors", "Classes", "Skills", "Items", "Weapons", "Armors", "Enemies", "Troops", "States", "CommonEvents", "Tilesets"];
    const files = {};
    for (const n of names) files[n] = await src.json("data/" + n + ".json");
    files.CQ_MapBattle = await src.json("data/CQ_MapBattle.json"); // the on-map battle plugin's settings, when the game has it
    if (!files.System || !files.MapInfos) throw new Error("This folder has no data/System.json or data/MapInfos.json. Pick the folder that holds Game.rpgproject.");
    const db = SW.mv.makeDb(files);
    const ids = files.MapInfos.filter(Boolean).map(m => m.id);
    const maps = [];
    for (let i = 0; i < ids.length; i++) {
      const raw = await src.json("data/Map" + String(ids[i]).padStart(3, "0") + ".json");
      if (raw) { const m = SW.mv.readMap(ids[i], raw, db); Object.defineProperty(m, "raw", { value: raw, enumerable: false }); maps.push(m); }
      if (onProgress) onProgress((i + 1) / ids.length, files.MapInfos[ids[i]].name);
    }
    const ix = SW.mv.buildIndex(maps, db);
    const notes = SW.check(maps, ix, db);
    const tree = files.MapInfos.filter(Boolean).slice().sort((a, b) => a.order - b.order);
    const proposals = (SW.samples || []).map(s => ({ file: s.file, source: "test", story: SW.rw.parse(s.text), text: s.text }))
      .concat(((SW.drafts && SW.drafts.takes) || []).map(s => ({ file: s.file, source: "claude", story: SW.rw.parse(s.text), text: s.text })));
    /* keep views in step with edits: an edited map is read again (raw stays the original), new maps from MapInfos join the tree */
    SW.on((what, d) => { if (what !== "edit" || S.project !== p) return;
      if (!d.file || d.file === "MapInfos") { p.tree = SW.edit.list("MapInfos").filter(Boolean).slice().sort((a, b) => a.order - b.order); }
      const ids = !d.file ? Object.keys(Object.assign({}, p.byId, ...SW.edit.changes().filter(c => c.file === "Map").map(c => ({ [c.id]: 1 })))).map(Number) : d.file === "Map" ? [d.id] : [];
      let any = false;
      ids.forEach(id => { const old = p.byId[id], rawMap = SW.edit.get("Map", id);
        if (!rawMap || !rawMap.data) { if (old && !old.raw) { p.maps.splice(p.maps.indexOf(old), 1); delete p.byId[id]; any = true; } return; }
        const m = SW.mv.readMap(id, rawMap, p.db); Object.defineProperty(m, "raw", { value: old ? old.raw : null, enumerable: false });
        const i = p.maps.indexOf(old); if (i >= 0) p.maps[i] = m; else p.maps.push(m); p.byId[id] = m; any = true; });
      if (any) { p.ix = SW.mv.buildIndex(p.maps, p.db); paintProject(); SW.emit("maps", { ids }); } });
    const p = { src, db, files, maps, byId: Object.fromEntries(maps.map(m => [m.id, m])), ix, notes, tree, proposals,
      title: (files.System.gameTitle || src.name), images: {} };
    p.image = path => { const pk = /^img\/[\w]+\/pack:(.+)$/.exec(path); return (p.images[path] = p.images[path] || (pk ? (SW.pack ? SW.pack.image(pk[1]) : Promise.resolve(null)) : src.image(path))); };
    p.actorByName = {}; (files.Actors || []).forEach(a => { if (a && a.name) p.actorByName[a.name.toLowerCase()] = a; });
    return p;
  }
  SW.load = load;

  async function open(src) {
    const ov = $("#welcome"), bar = $("#welcome .progress i"), msg = $("#welcome .status");
    $("#welcome .progress").classList.remove("hidden");
    try {
      const p = await load(src, (f, name) => { bar.style.width = Math.round(f * 100) + "%"; msg.textContent = "Reading " + name + "…"; });
      S.project = p; S.step = store.get("step:" + p.title, p.ix.steps.length ? p.ix.steps[0] : 0);
      ov.classList.add("hidden"); paintProject(); SW.emit("project", p);
      const last = store.get("where:" + p.title, null);
      setView(store.get("view", "map"), true);
      if (last && last.mapId && p.byId[last.mapId]) { SW.go({ mapId: last.mapId, eventId: last.eventId, page: last.page, quiet: true }); toast("Back where you left: " + p.byId[last.mapId].name + (last.eventName ? ", " + last.eventName : "") + ", step " + S.step); }
      else if (p.maps.length) SW.go({ mapId: (p.maps.find(m => m.events.length) || p.maps[0]).id, quiet: true });
    } catch (e) { msg.textContent = e.message || String(e); console.error(e); }
  }
  SW.open = open;

  /* folder handles survive a reload in IndexedDB, so "Reopen" is one click */
  const idb = { db: null,
    async open() { if (this.db) return this.db; return (this.db = await new Promise((res, rej) => { const r = indexedDB.open("storyweave", 1); r.onupgradeneeded = () => r.result.createObjectStore("h"); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); })); },
    async put(k, v) { const d = await this.open(); return new Promise(res => { const t = d.transaction("h", "readwrite"); t.objectStore("h").put(v, k); t.oncomplete = res; t.onerror = res; }); },
    async get(k) { const d = await this.open(); return new Promise(res => { const t = d.transaction("h").objectStore("h").get(k); t.onsuccess = () => res(t.result); t.onerror = () => res(null); }); } };
  SW.idb = idb;

  async function pickProject() {
    if (window.showDirectoryPicker) {
      try { const dir = await showDirectoryPicker({ id: "storyweave-mv", mode: "read" }); await idb.put("project", dir).catch(() => {}); open(handleSource(dir)); }
      catch (e) { if (e.name !== "AbortError") toast(e.message); }
    } else $("#folderInput").click();
  }
  async function reopen() {
    if (SW.http && SW.http.on) return open(handleSource(SW.http.roots.project));
    const dir = await idb.get("project").catch(() => null); if (!dir) return pickProject();
    const ok = (await dir.queryPermission({ mode: "read" })) === "granted" || (await dir.requestPermission({ mode: "read" })) === "granted";
    if (ok) open(handleSource(dir)); else toast("Permission not given. Pick the folder again.");
  }
  /* story folder: where StoryWeave writes (drafts, notes). Never the MV project. */
  SW.storyFolder = async function (ask) {
    let dir = S.storyDir || (SW.http && SW.http.roots.story) || await idb.get("story").catch(() => null);
    if (dir && (await dir.queryPermission({ mode: "readwrite" })) !== "granted") { if (!ask || (await dir.requestPermission({ mode: "readwrite" })) !== "granted") dir = null; }
    if (!dir && ask && window.showDirectoryPicker) { try { dir = await showDirectoryPicker({ id: "storyweave-story", mode: "readwrite" }); await idb.put("story", dir); } catch (e) { dir = null; } }
    S.storyDir = dir || null; return S.storyDir;
  };
  SW.writeStoryFile = async function (path, text) {
    const dir = await SW.storyFolder(true);
    if (!dir) { const a = h("a", { href: URL.createObjectURL(new Blob([text], { type: "text/plain" })), download: path.split("/").pop() }); a.click(); return "downloaded"; }
    const parts = path.split("/"); let d = dir; for (let i = 0; i < parts.length - 1; i++) d = await d.getDirectoryHandle(parts[i], { create: true });
    const fh = await d.getFileHandle(parts[parts.length - 1], { create: true }); const w = await fh.createWritable(); await w.write(text); await w.close();
    return dir.name + "/" + path;
  };

  /* ---------- notes Nero pins on events (kept in this browser) ---------- */
  SW.notes = {
    key: () => "notes:" + (S.project ? S.project.title : ""),
    all() { return store.get(this.key(), {}); },
    get(mapId, eventId) { return this.all()[mapId + ":" + eventId] || ""; },
    set(mapId, eventId, text) { const a = this.all(); if (text.trim()) a[mapId + ":" + eventId] = text; else delete a[mapId + ":" + eventId]; store.set(this.key(), a); SW.emit("notes"); }
  };

  /* ---------- colours ---------- */
  const COLORS = { madder: "#B03A2E", saffron: "#D99A1E", woad: "#3D6FA8", weld: "#7C8C22", plum: "#7A4E86", none: "#6E7590" };
  SW.colors = COLORS;
  SW.epOf = key => SW.CQ.episodes.find(e => e.key === key);
  SW.epColor = key => { const e = SW.epOf(key); return e ? COLORS[e.color] : COLORS.none; };
  SW.epForStep = st => SW.CQ.episodes.find(e => st >= e.steps[0] && st <= e.steps[1]);

  /* ---------- top bar ---------- */
  function paintProject() {
    const p = S.project;
    $("#proj").replaceChildren(h("span", { class: "badge" + (p.src.kind === "demo" ? "" : " real") }, p.src.kind === "demo" ? "Demo" : "Your project"), h("b", { title: p.title }, p.title),
      h("span", null, p.maps.length + " maps · " + p.maps.reduce((n, m) => n + m.events.length, 0) + " events"));
    const nn = p.notes.reduce((n, x) => n + x.items.length, 0);
    const c = $("#rail [data-view=notes] .count"); c.textContent = nn; c.classList.toggle("hidden", !nn);
    paintTrack();
  }
  function stepRange() { const st = S.project ? S.project.ix.steps : []; const max = Math.max(1000, ...(st.length ? st : [0])); return { min: 0, max: Math.ceil(max * 1.05 / 100) * 100 }; }
  function paintTrack() {
    const t = $("#track"), r = stepRange(), p = S.project; if (!p) return;
    const pos = v => (Math.min(r.max, Math.max(r.min, v)) - r.min) / (r.max - r.min) * 100;
    const bands = h("div", { class: "bands" });
    const eps = SW.CQ.episodes.filter(e => e.steps[0] <= r.max);
    let prev = 0;
    eps.forEach(e => { const a = pos(e.steps[0]), b = pos(Math.min(e.steps[1] + 1, r.max)); if (a > prev) bands.appendChild(h("i", { style: { width: (a - prev) + "%" } })); bands.appendChild(h("i", { class: S.step >= e.steps[0] ? "past" : "", style: { width: (b - a) + "%", background: COLORS[e.color] }, title: e.name })); prev = b; });
    t.replaceChildren(bands, ...p.ix.steps.map(v => h("i", { class: "tick", style: { left: pos(v) + "%" }, title: "step " + v })), h("div", { class: "knob", style: { left: pos(S.step) + "%" } }));
    $("#stepnum").value = S.step;
    const here = p.ix.stepSets.filter(s => s.to === S.step), ep = SW.epForStep(S.step);
    $("#steplabel").textContent = (ep ? ep.name : "") + (here.length ? " · after " + here[0].eventName + " (" + here[0].mapName + ")" : "");
  }
  SW.setStep = function (v, quiet) {
    v = Math.max(0, Math.round(+v || 0)); if (v === S.step && !quiet) return; S.step = v;
    if (S.project) store.set("step:" + S.project.title, v); paintTrack(); SW.emit("step", v);
  };
  function nudge(dir) { const st = S.project ? S.project.ix.steps : []; if (!st.length) return;
    const next = dir > 0 ? st.find(v => v > S.step) : [...st].reverse().find(v => v < S.step);
    SW.setStep(next != null ? next : (dir > 0 ? st[st.length - 1] : 0)); }
  function trackPick(e) { const t = $("#track").getBoundingClientRect(), r = stepRange(); let v = r.min + (e.clientX - t.left) / t.width * (r.max - r.min);
    const st = S.project ? S.project.ix.steps : []; const snap = st.reduce((b, s) => Math.abs(s - v) < Math.abs(b - v) ? s : b, Infinity);
    if (Math.abs(snap - v) < (r.max - r.min) * .02) v = snap; SW.setStep(v); }

  /* ---------- views ---------- */
  function setView(v, force) {
    if (!SW.views[v]) v = "map"; if (S.view === v && !force) return;
    S.view = v; store.set("view", v);
    $$("#rail .ri").forEach(b => b.classList.toggle("on", b.dataset.view === v));
    $$(".view").forEach(el => el.classList.toggle("on", el.id === "v-" + v));
    if (S.project) SW.views[v].show && SW.views[v].show();
  }
  SW.setView = setView;
  /* ---------- modules: a tool registers itself with one call, no edits to index.html or this file needed ----------
     SW.module({ name: "battles", label: "Battles", key: "b", title: "Battle editor", shape: "50% 8px", init(root) {}, show() {} })
     makes the rail button, the <section id="v-battles"> passed to init, the shortcut and a Find entry. See MODULES.md. */
  const modules = [];
  SW.modules = modules;
  SW.module = function (m) {
    if (!m || !m.name || SW.views[m.name]) throw new Error("SW.module needs a new name");
    modules.push(m); SW.views[m.name] = m;
    if (document.readyState !== "loading" && SW.state.booted) mount(m);
  };
  function mount(m) {
    if (m._mounted) return; m._mounted = true;
    const gap = $("#rail .rail-gap"), btn = h("button", { class: "ri mod", "data-view": m.name, "data-icon": m.icon || m.name, title: (m.title || m.label) + (m.key ? " (" + m.key.toUpperCase() + ")" : "") },
      h("i", { style: m.shape ? { borderRadius: m.shape } : null }), m.label || m.name);
    btn.addEventListener("click", () => setView(m.name)); gap.parentNode.insertBefore(btn, gap); railIcon(btn);
    const sec = h("section", { class: "view", id: "v-" + m.name }); $("main").appendChild(sec);
    if (m.init) m.init(sec);
  }
  /* go anywhere: a map, an event, a page. Opens the map view unless told to stay. */
  SW.go = function (ref) {
    if (!ref || !S.project) return;
    if (!ref.stay) setView("map");
    SW.views.map.focus(ref);
    const ev = ref.eventId != null && S.project.byId[ref.mapId] ? S.project.byId[ref.mapId].events.find(e => e.id === ref.eventId) : null;
    store.set("where:" + S.project.title, { mapId: ref.mapId, eventId: ref.eventId, page: ref.page, eventName: ev ? ev.name : "" });
  };

  /* ---------- find palette (Ctrl+K) ---------- */
  let palSel = 0, palItems = [];
  function palette(open) {
    const ov = $("#palette"); if (!open) { ov.classList.add("hidden"); return; }
    if (!S.project) return; ov.classList.remove("hidden"); const inp = $("#palette input"); inp.value = ""; palRun(""); inp.focus();
  }
  function palRun(q) {
    const p = S.project, ql = q.trim().toLowerCase(), res = [];
    const cmds = [["Map view", () => setView("map"), "M"], ["Weave view", () => setView("weave"), "W"], ["Story in order", () => setView("story"), "S"], ["Proposals", () => setView("props"), "P"], ["Notes", () => setView("notes"), "N"],
      ["Open my MV project folder", pickProject, ""], ["Try the demo village", () => open(demoSource()), ""], ["Shortcuts", () => help(true), "?"]];
    cmds.forEach(c => { if (!ql || c[0].toLowerCase().includes(ql)) res.push({ k: "Do", t: c[0], w: c[2], run: c[1] }); });
    p.maps.forEach(m => { if (!ql || m.name.toLowerCase().includes(ql) || (m.displayName || "").toLowerCase().includes(ql)) res.push({ k: "Map", t: m.name, w: m.events.length + " events", run: () => SW.go({ mapId: m.id }) }); });
    if (ql.length >= 2) {
      Object.values(p.ix.switches).forEach(s => { if (s.name.toLowerCase().includes(ql)) res.push({ k: "Flag", t: s.name, w: s.set.length + " set · " + s.read.length + " read", run: () => { setView("weave"); SW.views.weave.highlightSwitch(s.id); } }); });
      const m = ql.match(/^(?:step\s*)?(\d{1,5})$/); if (m) res.unshift({ k: "Step", t: "Go to step " + m[1], w: "", run: () => SW.setStep(+m[1]) });
      SW.mv.search(p.maps, ql).slice(0, 80).forEach(x => res.push({ k: ({ event: "Event", say: "Line", choice: "Choice", act: "Action", narr: "Text", note: "Comment", when: "Choice", if: "Check" })[x.t] || "Text", t: x.text.replace(/^Event name: /, ""), w: x.map.name + " · " + x.ev.name, run: () => SW.go({ mapId: x.map.id, eventId: x.ev.id, page: x.page }) }));
      p.proposals.forEach((pr, i) => pr.story.order.forEach(c => { const n = pr.story.nodes[c]; const hit = n.body.find(b => b.text && b.text.toLowerCase().includes(ql)); if (hit) res.push({ k: "Proposal", t: (hit.who ? hit.who + ": " : "") + hit.text, w: pr.story.title + " · " + c, run: () => { setView("props"); SW.views.props.openAt(i, c); } }); }));
    }
    palItems = res.slice(0, 120); palSel = 0; paintPal();
  }
  function paintPal() {
    $("#palette .res").replaceChildren(...(palItems.length ? palItems.map((r, i) => h("div", { class: "r" + (i === palSel ? " on" : ""), onmousemove: () => { if (palSel !== i) { palSel = i; paintPal(); } }, onclick: () => { palette(false); r.run(); } },
      h("span", { class: "k" }, r.k), h("span", { class: "t" }, r.t), h("span", { class: "w" }, r.w))) : [h("div", { class: "empty" }, "Nothing found. Try a name, a line, a flag or a step number.")]));
    const on = $("#palette .r.on"); if (on) on.scrollIntoView({ block: "nearest" });
  }
  function help(open) { $("#help").classList.toggle("hidden", !open); }
  let toastT = 0;
  function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 3200); }
  SW.toast = toast;
  SW.modal = function (title, text, actions) {
    const ov = $("#modal"); $("#modal h2").textContent = title; $("#modal pre").textContent = text;
    $("#modal .row").replaceChildren(...(actions || []).map(a => h("button", { class: "btn" + (a.solid ? " solid" : ""), onclick: () => a.run(ov) }, a.label)), h("button", { class: "btn ghost", onclick: () => ov.classList.add("hidden") }, "Close"));
    ov.classList.remove("hidden");
  };

  /* ---------- boot ---------- */
  function boot() {
    $$("#rail .ri[data-view]").forEach(b => b.addEventListener("click", () => setView(b.dataset.view)));
    $("#rail .open").addEventListener("click", () => { $("#welcome").classList.remove("hidden"); $("#welcome .progress").classList.add("hidden"); $("#welcome .status").textContent = ""; });
    $("#rail .helpb").addEventListener("click", () => help(true));
    $("#find").addEventListener("click", () => palette(true));
    $("#prevstep").addEventListener("click", () => nudge(-1)); $("#nextstep").addEventListener("click", () => nudge(1));
    $("#stepnum").addEventListener("change", e => SW.setStep(e.target.value));
    let dragging = false; const t = $("#track");
    t.addEventListener("pointerdown", e => { dragging = true; t.setPointerCapture(e.pointerId); trackPick(e); });
    t.addEventListener("pointermove", e => { if (dragging) trackPick(e); }); t.addEventListener("pointerup", () => { dragging = false; });
    $("#palette input").addEventListener("input", e => palRun(e.target.value));
    $("#palette input").addEventListener("keydown", e => {
      if (e.key === "ArrowDown") { palSel = Math.min(palItems.length - 1, palSel + 1); paintPal(); e.preventDefault(); }
      else if (e.key === "ArrowUp") { palSel = Math.max(0, palSel - 1); paintPal(); e.preventDefault(); }
      else if (e.key === "Enter") { const r = palItems[palSel]; if (r) { palette(false); r.run(); } }
      else if (e.key === "Escape") palette(false); });
    $("#palette").addEventListener("click", e => { if (e.target.id === "palette") palette(false); });
    $("#help").addEventListener("click", e => { if (e.target.id === "help" || e.target.closest(".closeh")) help(false); });
    $("#modal").addEventListener("click", e => { if (e.target.id === "modal") $("#modal").classList.add("hidden"); });
    $("#w-demo").addEventListener("click", () => open(demoSource()));
    $("#w-open").addEventListener("click", pickProject);
    $("#folderInput").addEventListener("change", e => { if (e.target.files.length) open(fileListSource(e.target.files)); });
    idb.get("project").then(dir => { if (dir) { const b = $("#w-reopen"); b.classList.remove("hidden"); $("b", b).textContent = "Reopen " + dir.name; b.addEventListener("click", reopen); } }).catch(() => {});
    if (!window.showDirectoryPicker) $("#w-open span").textContent = "Your browser will ask to upload the folder: nothing leaves this computer. Chrome or Edge make this smoother.";
    document.addEventListener("keydown", e => {
      const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || document.activeElement.isContentEditable;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); palette(true); return; }
      if (e.key === "Escape") { palette(false); help(false); $("#modal").classList.add("hidden"); SW.emit("escape"); return; }
      if (typing || !S.project || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === "/") { e.preventDefault(); palette(true); }
      else if (k === "m") setView("map"); else if (k === "w") setView("weave"); else if (k === "s") setView("story"); else if (k === "p") setView("props"); else if (k === "n") setView("notes"); else if (k === "e") setView("scenes"); else if (k === "c") setView("cast");
      else if (e.key === "[" || e.key === ",") nudge(-1); else if (e.key === "]" || e.key === ".") nudge(1);
      else if (e.key === "?") help(true);
      else if (modules.some(m => m.key === k)) setView(modules.find(m => m.key === k).name);
      else SW.emit("key", e);
    });
    Object.values(SW.views).forEach(v => { if (!modules.includes(v) && v.init) v.init(); });
    modules.forEach(mount); S.booted = true; railIcons();
    const q = new URLSearchParams(location.search);
    if (q.has("demo")) { open(demoSource()).then(() => { if (q.get("view")) setView(q.get("view"), true); }); }
    else if (SW.http) SW.http.ready.then(on => { /* started from "PLAY RPG Weaver.bat": no folder to pick */
      if (on) { $("#w-open span").textContent = "Opening " + SW.http.roots.project.name + "…"; open(handleSource(SW.http.roots.project)); }
      else if (SW.http.config && SW.http.config.roots && SW.http.config.roots.project && !SW.http.config.roots.project.ok)
        toast("The game folder in weaver-folders.ini isn't there. Fix the path and start RPG Weaver again, or pick the folder."); });
  }
  SW.demoSource = demoSource;
  document.addEventListener("DOMContentLoaded", boot);
})();
