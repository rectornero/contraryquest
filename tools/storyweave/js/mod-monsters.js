/* RPG Weaver · Monsters, the Bestiary (our own studio code; shelf 31 Dec 2026, Bestiary and sheets 1 Jan 2027).
   Every monster picture in the project (and in the dlc folder, if Nero adds it), sorted into Bestiary kinds. A click
   opens the monster's sheet: its picture at full sharpness, its stats in the game (editable, through SW.edit), code
   motion for stills and the skeleton for rigged ones. Nero 1 Jan: "we need better categories, like a Bestiary. When I
   click on the monster, I should go to its sheet ... the ones you use are blurred".
   Pictures are read from Nero's folders at runtime and shown in this browser only: nothing is copied, uploaded or
   generated. Thumbnails are the original files scaled by the browser (never a small copy blown up), so they stay sharp. */
(function () {
  const SW = window.SW, { h } = SW.dom, S = SW.state, M = SW.monsters, MM = window.CQMotionMath;
  let sec, side, main, cat = null, input = null, scanning = false, scanMsg = "", f = { show: "all", q: "", size: "", group: "", element: "" }, sel = null, shown = 120, sort = "kind";
  let dlcDir = null, tab = "picture", stage = null, player = null, io = null, shelfTop = 0, picSide = "front";
  const urls = new Map();
  const title = () => (S.project ? S.project.title : "");
  const fixes = () => SW.store.get("monsters:fix:" + title(), {});
  const motions = () => SW.store.get("monsters:motion:" + title(), {});
  const moved = () => SW.store.get("monsters:kind:" + title(), {});
  const DLC_SETS = [
    ["BaseResource/img/enemies", "RPG Maker MV RTP"], ["RPGMakerFES_RES/enemies", "RPG Maker FES"], ["DS Resource Pack/Battlers", "DS Resource Pack"],
    ["Popular Fantasy Character Pack/enemies", "Popular Fantasy Character Pack"], ["RPG Maker Freebies/RPG Maker MV Free Resources/Graphics/enemies", "RPG Maker MV Free Resources"],
    ["Magic_and_SFPack(for_v1.6)/Sample_Project/img/enemies", "Magic and SF Pack sample"], ["parallax_Resource_Pack/sample_project/img/enemies", "Parallax Resource Pack sample"],
    ["KadokawaPlugins_New/samples/Gacha Sample/img/enemies", "Kadokawa Gacha sample"]];

  SW.module({ name: "monsters", label: "Monsters", key: "o", title: "Monsters: the Bestiary, every monster picture, rigs and code motion", shape: "50% 50% 40% 40%",
    init(s) { sec = s; sec.classList.add("mo");
      sec.append(side = h("aside", { class: "side mo-side" }), main = h("div", { class: "mo-main" }));
      SW.on(w => {
        if (w === "project") { cat = null; input = null; sel = null; stopAll(); clearUrls(); }
        if (w === "edit" && cat) { M.refreshUse(cat, SW.edit.list("Enemies")); if (S.view === "monsters") { paintSide(); status(); if (sel) paintSheetInfo(); else paintMain(); } }
        if (w === "escape" && S.view === "monsters" && sel) closeSheet(); });
      document.addEventListener("keydown", e => { if (S.view !== "monsters" || !sel || e.ctrlKey || e.metaKey || e.altKey) return;
        const a = document.activeElement; if (/INPUT|TEXTAREA|SELECT/.test(a.tagName) || a.isContentEditable) return;
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); step(e.key === "ArrowRight" ? 1 : -1); } });
      document.addEventListener("visibilitychange", () => { if (document.hidden) stopStage(); }); },
    show() { if (!cat && !scanning) start(); else paint(); status(); } });

  /* ---------- reading the folders (names, sizes and skeleton text only) ---------- */
  async function walk(dir, path) { const parts = path.split("/").filter(Boolean); let d = dir; for (let i = 0; i < parts.length - 1; i++) d = await d.getDirectoryHandle(parts[i]); return d.getFileHandle(parts[parts.length - 1]); }
  async function dirAt(dir, path) { let d = dir; for (const p of path.split("/").filter(Boolean)) d = await d.getDirectoryHandle(p); return d; }
  async function names(dir, path, re) { const out = []; try { const d = await dirAt(dir, path); for await (const [n, hd] of d.entries()) if (hd.kind === "file" && re.test(n)) out.push([n, hd]); } catch (e) { /* no folder */ } return out.sort((a, b) => a[0].localeCompare(b[0])); }
  async function pool(items, n, fn, prog) { let i = 0, done = 0; const out = new Array(items.length);
    await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]); done++; if (prog && done % 40 === 0) prog(done, items.length); } })); return out; }
  async function pngs(dir, path, prefix, prog) {
    const list = await names(dir, path, /\.png$/i);
    return pool(list, 12, async ([n, hd]) => { const file = await hd.getFile(), size = M.pngSize(new Uint8Array(await file.slice(0, 24).arrayBuffer())) || {};
      return { name: n.replace(/\.png$/i, ""), path: prefix + n, bytes: file.size, w: size.w || null, h: size.h || null }; }, prog);
  }
  async function signature(dir) { const parts = [];
    for (const p of ["img/enemies", "img/sv_enemies", "img/faces", "img/pictures", "dragonbones_assets"]) { const l = await names(dir, p, /./); parts.push(p + ":" + l.length + ":" + l.map(x => x[0]).join("|").length); }
    return parts.join(";"); }

  async function readProject(dir) {
    const sig = await signature(dir), cacheKey = "monsters:" + title(), cached = await SW.idb.get(cacheKey).catch(() => null);
    if (cached && cached.sig === sig) return cached.input;
    const stepMsg = (what, a, b) => { scanMsg = what + " " + a + " / " + b; paintSide(); };
    const input = { enemies: await pngs(dir, "img/enemies", "img/enemies/", (a, b) => stepMsg("Front pictures", a, b)),
      sv: await pngs(dir, "img/sv_enemies", "img/sv_enemies/", (a, b) => stepMsg("Side-view pictures", a, b)),
      faces: await pngs(dir, "img/faces", "img/faces/"), pictures: await pngs(dir, "img/pictures", "img/pictures/"), rigs: {} };
    const skes = await names(dir, "dragonbones_assets", /_ske\.json$/i);
    await pool(skes, 6, async ([n, hd]) => { const key = n.replace(/_ske\.json$/i, "");
      try { const ske = JSON.parse(await (await hd.getFile()).text()); let tex = null;
        try { tex = JSON.parse(await (await (await walk(dir, "dragonbones_assets/" + key + "_tex.json")).getFile()).text()); } catch (e) { /* no atlas json */ }
        input.rigs[key] = M.readRig(key, ske, tex); } catch (e) { input.rigs[key] = { key, kind: "DragonBones", error: String(e.message || e), armatures: [] }; } },
      (a, b) => stepMsg("Skeletons", a, b));
    await SW.idb.put(cacheKey, { sig, input }).catch(() => {});
    return input;
  }
  async function readDlc(dir) {
    const out = [];
    for (const [rel, pack] of DLC_SETS) { const files = await pngs(dir, rel, "dlc:" + rel + "/"); if (files.length) out.push({ pack, root: rel, files }); }
    return out;
  }
  function demoInput() {
    const pic = (n, w, hh) => ({ name: n, path: "img/enemies/" + n + ".png", bytes: 0, w, h: hh });
    return { enemies: [pic("DemoBlob", 96, 72), pic("DemoRat", 96, 72), pic("DemoCrab", 96, 72), pic("DemoWisp", 96, 72)], sv: [], faces: [], pictures: [],
      rigs: { DemoWisp: { key: "DemoWisp", kind: "DragonBones", demo: true, version: "5.0", armatures: [{ name: "DemoWisp", aabb: [96, 72], bones: 9, slots: 6, meshes: 2, animations: [{ name: "Idle", frames: 40 }, { name: "Attack A", frames: 30 }, { name: "Damage", frames: 12 }] }], parts: 6 } } };
  }

  async function start() {
    const p = S.project; if (!p) return; scanning = true; scanMsg = "Looking at your folders…"; paint();
    try {
      if (p.src.kind === "demo") input = demoInput();
      else if (p.src.handle) input = await readProject(p.src.handle);
      else { input = null; scanMsg = "This view needs the project opened with “Open” in Chrome or Edge (a folder it can list)."; }
      if (input) { dlcDir = dlcDir || window.__devDlc || (SW.http && SW.http.roots.dlc) || await SW.idb.get("monster-dlc").catch(() => null);
        if (dlcDir && (await dlcDir.queryPermission({ mode: "read" })) === "granted") input.dlc = await readDlc(dlcDir); }
    } catch (e) { console.error(e); scanMsg = "Couldn't read the folders: " + (e.message || e); }
    scanning = false; rebuild(); paint(); status();
  }
  function rebuild() {
    if (!input) { cat = null; return; }
    cat = M.bestiary(M.build(Object.assign({}, input, { enemiesData: SW.edit.list("Enemies"), fixes: fixes() })), moved());
    if (sel && !cat.byKey[sel]) sel = null;
  }
  async function addDlc() {
    if (!window.showDirectoryPicker) return SW.toast("Your browser can't open a second folder. Chrome or Edge can.");
    try { dlcDir = await showDirectoryPicker({ id: "storyweave-dlc", mode: "read" }); await SW.idb.put("monster-dlc", dlcDir).catch(() => {}); }
    catch (e) { return; }
    scanning = true; scanMsg = "Reading the dlc folder…"; paintSide();
    input.dlc = await readDlc(dlcDir); scanning = false;
    if (!input.dlc.length) SW.toast("No monster folders found there. Pick the folder named dlc (the one that holds BaseResource, RPGMakerFES_RES…).");
    rebuild(); paint(); status();
  }
  async function rescan() { await SW.idb.put("monsters:" + title(), null).catch(() => {}); cat = null; input = null; clearUrls(); start(); }
  function status() { if (!SW.chrome || S.view !== "monsters" || !cat) return; const c = cat.counts;
    SW.chrome.status([{ text: c.project.toLocaleString() + " monsters" }, { text: c.rigged + " rigged", cls: "good" }, { text: c.used + " in the game" }, c.dlc ? { text: c.dlc + " from the dlc folder" } : null].filter(Boolean)); }

  /* ---------- pictures: the original files, shown by the browser at their own sharpness ---------- */
  const enc = p => p.split("/").filter(Boolean).map(encodeURIComponent).join("/");
  function httpUrl(dir, path) { return dir && dir.http && dir.root ? "/fs/" + dir.root + (dir.path ? "/" + enc(dir.path) : "") + "/" + enc(path) : null; }
  async function fileFor(path) {
    if (path.startsWith("dlc:")) { if (!dlcDir) return null; return (await walk(dlcDir, path.slice(4))).getFile(); }
    return (await walk(S.project.src.handle, path)).getFile();
  }
  /* a URL the browser can show: served folders give one straight away, picked folders a blob of the file itself */
  async function urlFor(path) {
    if (urls.has(path)) return urls.get(path);
    const p = S.project; let u = null;
    if (p.src.kind === "demo") { const im = await p.image(path); if (im) { const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; c.getContext("2d").drawImage(im, 0, 0); u = c.toDataURL(); } }
    else { u = path.startsWith("dlc:") ? httpUrl(dlcDir, path.slice(4)) : httpUrl(p.src.handle, path);
      if (!u) { try { const file = await fileFor(path); if (file) u = URL.createObjectURL(file); } catch (e) { u = null; } } }
    if (u) urls.set(path, u); return u;
  }
  function clearUrls() { urls.forEach(u => { if (u.startsWith("blob:")) URL.revokeObjectURL(u); }); urls.clear(); }
  async function bitmap(path) {
    const p = S.project;
    if (p.src.kind === "demo") return p.image(path);
    try { const file = await fileFor(path); return file ? await createImageBitmap(file) : null; } catch (e) { return null; }
  }
  /* a thumbnail: the real picture, never enlarged past its own size */
  function thumb(pic, m, cls) {
    const box = h("span", { class: "mo-thumb " + (cls || "") });
    if (!pic) { box.append(h("span", { class: "mo-rigonly" }, h("b", null, "rig only"), h("small", null, "open it to see it move"))); return box; }
    box._load = async () => { if (box._done) return; box._done = true; const u = await urlFor(pic.path); if (!u) { box.classList.add("missing"); return; }
      const im = h("img", { alt: "", decoding: "async", draggable: "false" }); im.onload = () => box.classList.add("in"); im.src = u; box.append(im); };
    return box;
  }
  function observe(root) {
    if (io) io.disconnect();
    io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target._load && e.target._load(); io.unobserve(e.target); } }), { root, rootMargin: "400px" });
    root.querySelectorAll(".mo-thumb").forEach(c => c._load && io.observe(c));
  }

  /* ---------- paint ---------- */
  function paint() { if (!S.project) return; paintSide(); if (sel && cat && cat.byKey[sel]) paintSheet(); else paintMain(); }
  const groupCount = (id, all) => all.filter(m => m.group === id).length;

  function paintSide() {
    const c = cat ? cat.counts : null, all = cat ? cat.monsters : [];
    const base = cat ? M.filter(all, Object.assign({}, f, { group: "", q: "" })) : [];
    const pick = patch => { Object.assign(f, patch); shown = 120; shelfTop = 0; sel = null; stopAll(); paintSide(); paintMain(); };
    const opt = (k, label, hint, n) => h("button", { class: "mo-opt" + (f.show === k ? " on" : ""), onclick: () => pick({ show: k }) },
      h("b", null, label), hint ? h("small", null, hint) : null, h("span", { class: "n" }, String(n)));
    const kind = g => { const n = g ? groupCount(g.id, base) : base.length; if (g && !n && f.group !== g.id) return null;
      return h("button", { class: "mo-kind" + ((g ? g.id : "") === f.group ? " on" : ""), onclick: () => pick({ group: g ? g.id : "" }) },
        h("i", { class: "mo-kdot k-" + (g ? g.id : "all") }), h("span", null, g ? g.label : "Every kind"), h("span", { class: "n" }, n.toLocaleString())); };
    side.replaceChildren(
      h("div", { class: "head" }, h("h2", null, "Bestiary"),
        h("input", { class: "field", placeholder: "Find a monster, kind or pack…", value: f.q, style: { width: "100%" }, oninput: e => { f.q = e.target.value; shown = 120; if (sel) { sel = null; stopAll(); } paintMain(); } })),
      h("div", { class: "scroll" },
        scanning ? h("div", { class: "mo-scan" }, h("div", { class: "progress" }, h("i")), h("p", { class: "muted" }, scanMsg)) : null,
        !scanning && !cat ? h("p", { class: "empty" }, scanMsg || "Open a project to see its monsters.") : null,
        cat ? h("div", null,
          h("div", { class: "sideh" }, "Kinds"),
          h("div", { class: "mo-kinds" }, kind(null), ...M.GROUPS.map(kind)),
          h("div", { class: "sideh" }, "Element"),
          h("div", { class: "mo-sizes" }, h("button", { class: "chip" + (!f.element ? " on" : ""), onclick: () => pick({ element: "" }) }, "Any"),
            ...M.ELEMENTS.map(e => h("button", { class: "chip el-" + e.id + (f.element === e.id ? " on" : ""), onclick: () => pick({ element: f.element === e.id ? "" : e.id }) }, e.label))),
          h("div", { class: "sideh" }, "Show"),
          opt("all", "Everything", "", M.filter(all, { show: "all" }).length), opt("used", "In the game now", "used by your Enemies", M.filter(all, { show: "used" }).length),
          opt("rigged", "Rigged", "moves with its own skeleton", M.filter(all, { show: "rigged" }).length), opt("stills", "Stills", "moves with code", M.filter(all, { show: "stills" }).length),
          opt("bosses", "Bosses", "", M.filter(all, { show: "bosses" }).length), opt("check", "Rig to check", "the picture match is a guess", M.filter(all, { show: "check" }).length),
          input && input.dlc && input.dlc.length ? opt("dlc", "From the dlc folder", input.dlc.map(d => d.pack).slice(0, 2).join(", ") + (input.dlc.length > 2 ? "…" : ""), M.filter(all, { show: "dlc" }).length) : null,
          h("div", { class: "sideh" }, "Size"),
          h("div", { class: "mo-sizes" }, ...[["", "Any"], ["small", "Small"], ["medium", "Medium"], ["large", "Large"]].map(([k, l]) =>
            h("button", { class: "chip" + (f.size === k ? " on" : ""), onclick: () => pick({ size: k }) }, l))),
          h("div", { class: "sideh" }, "Your folders"),
          h("div", { class: "mo-facts" },
            h("p", null, h("b", null, c.project.toLocaleString()), " monsters in the project, ", h("b", null, String(c.rigged)), " with a skeleton. ", h("b", null, String(c.used)), " are in the game now."),
            c.dlc ? h("p", null, h("b", null, String(c.dlc)), " more in the dlc folder (other packs, not Aekashics).") : null,
            h("div", { class: "mo-row" }, S.project.src.kind !== "demo" ? h("button", { class: "btn small", onclick: addDlc }, input && input.dlc && input.dlc.length ? "Change the dlc folder" : "Add the dlc folder") : null,
              S.project.src.kind !== "demo" ? h("button", { class: "btn small ghost", onclick: rescan, title: "Read the folders again (new or removed pictures)" }, "Read again") : null))) : null));
  }

  function sorted(list) {
    if (sort === "size") return list.slice().sort((a, b) => ((b.pic ? b.pic.w * b.pic.h : 0) - (a.pic ? a.pic.w * a.pic.h : 0)));
    if (sort === "name") return list.slice().sort((a, b) => a.name.localeCompare(b.name));
    if (sort === "rig") return list.slice().sort((a, b) => (b.rigged - a.rigged) || a.no - b.no);
    return list; /* kind: the Bestiary order */
  }
  const current = () => cat ? sorted(M.filter(cat.monsters, f)) : [];
  function paintMain() {
    stopAll(); main.classList.remove("sheet");
    if (!cat) { main.replaceChildren(h("div", { class: "empty" }, scanning ? "Reading pictures… (only names and sizes; the first time takes a little while)" : "")); return; }
    const list = current(), page = list.slice(0, shown), cards = [];
    let last = null;
    page.forEach(m => { if (sort === "kind" && !f.group && m.group !== last) { last = m.group; cards.push(h("h4", { class: "mo-ghead" }, h("i", { class: "mo-kdot k-" + m.group }), M.groupLabel(m.group), h("small", null, groupCount(m.group, list).toLocaleString()))); } cards.push(card(m)); });
    const wrap = h("div", { class: "mo-gridwrap" }, h("div", { class: "mo-grid" }, ...cards),
      list.length > shown ? h("div", { class: "mo-more" }, h("button", { class: "btn", onclick: () => { shown += 240; shelfTop = wrap.scrollTop; paintMain(); } }, "Show more (" + (list.length - shown).toLocaleString() + " left)")) : null,
      !list.length ? h("p", { class: "empty" }, "No monster matches. Try fewer words or another kind.") : null);
    const g = f.group ? M.GROUPS.find(x => x.id === f.group) : null;
    main.replaceChildren(
      h("div", { class: "mo-top" }, h("h3", null, g ? g.label : "Every kind"), h("span", { class: "muted" }, list.length.toLocaleString() + " monster" + (list.length === 1 ? "" : "s") + " · click one to open its sheet"),
        h("label", { class: "mo-sort muted" }, "Order ", h("select", { class: "field", onchange: e => { sort = e.target.value; paintMain(); } },
          ...[["kind", "Bestiary order"], ["name", "by name"], ["rig", "rigged first"], ["size", "biggest first"]].map(([k, l]) => h("option", { value: k, selected: sort === k }, l))))),
      wrap);
    wrap.scrollTop = shelfTop;
    observe(wrap);
  }
  function card(m) {
    const used = m.usedBy[0], q = m.rig && (m.rig.confidence === "guess" || m.rig.confidence === "likely");
    return h("button", { class: "mo-card" + (m.rigged ? " rig" : "") + (used ? " used" : ""), title: m.name + (m.pic ? " · " + m.pic.w + "×" + m.pic.h + " px" : ""), onclick: () => openSheet(m.key) },
      h("span", { class: "mo-no" }, "No. " + String(m.no).padStart(4, "0")),
      thumb(m.pic, m),
      h("span", { class: "nm" }, m.name),
      h("span", { class: "bd" }, m.rigged ? h("i", { class: "b-rig" + (q ? " q" : "") }, q ? "rig?" : "rig") : null,
        used ? h("i", { class: "b-use", title: m.usedBy.map(u => u.label).join(", ") }, used.label.replace(/^#\d+ /, "")) : null,
        m.boss ? h("i", { class: "b-boss" }, "boss") : null, m.source === "dlc" ? h("i", { class: "b-dlc" }, m.pack) : null));
  }

  /* ---------- the sheet: one monster ---------- */
  function openSheet(key) { const wrap = main.querySelector(".mo-gridwrap"); if (wrap) shelfTop = wrap.scrollTop; sel = key; picSide = "front"; paintSheet(); }
  function closeSheet() { sel = null; stopAll(); paintMain(); }
  function step(d) { const list = current(), i = list.findIndex(m => m.key === sel); if (i < 0) return; const n = list[(i + d + list.length) % list.length]; if (n) { sel = n.key; picSide = "front"; paintSheet(); } }
  let info = null, stageCol = null;
  function paintSheet() {
    stopAll(); main.classList.add("sheet");
    const m = cat.byKey[sel], list = current(), i = list.findIndex(x => x.key === sel);
    const tabs = [["picture", "Picture"], ["motion", "Code motion"], m.rigged ? ["rig", "Skeleton"] : null, ["files", "Files"]].filter(Boolean);
    if (!tabs.some(t => t[0] === tab)) tab = "picture";
    stageCol = h("div", { class: "mo-scol" });
    info = h("div", { class: "mo-icol" });
    main.replaceChildren(
      h("div", { class: "mo-sbar" },
        h("button", { class: "btn small", onclick: closeSheet, title: "Back to the Bestiary (Esc)" }, "← Bestiary"),
        h("span", { class: "muted" }, i >= 0 ? (i + 1).toLocaleString() + " of " + list.length.toLocaleString() : ""),
        h("button", { class: "btn small ghost", onclick: () => step(-1), title: "Previous monster (←)" }, "‹ Previous"),
        h("button", { class: "btn small ghost", onclick: () => step(1), title: "Next monster (→)" }, "Next ›")),
      h("div", { class: "mo-sheet" },
        h("div", { class: "mo-left" },
          h("div", { class: "mo-tabs" }, ...tabs.map(([k, l]) => h("button", { class: "chip" + (tab === k ? " on" : ""), onclick: () => { tab = k; paintStage(m); } }, l))),
          stageCol),
        info));
    paintStage(m); paintSheetInfo();
  }
  function paintStage(m) {
    stopAll(); m = m || cat.byKey[sel];
    main.querySelectorAll(".mo-left .mo-tabs .chip").forEach(c => c.classList.toggle("on", c.textContent === ({ picture: "Picture", motion: "Code motion", rig: "Skeleton", files: "Files" })[tab]));
    stageCol.replaceChildren(tab === "motion" ? motionPanel(m) : tab === "rig" ? rigPanel(m) : tab === "files" ? filesPanel(m) : picturePanel(m));
  }

  /* right column: what it is, and what it is in the game */
  function paintSheetInfo() {
    const m = cat && sel ? cat.byKey[sel] : null; if (!m || !info) return;
    const kindSel = h("select", { class: "field mo-kindsel", title: "Move it to another kind" }, ...M.GROUPS.map(g => h("option", { value: g.id, selected: g.id === m.group }, g.label)));
    kindSel.addEventListener("change", () => { const mv = moved(); if (kindSel.value === m.kindGuess) delete mv[m.key]; else mv[m.key] = kindSel.value; SW.store.set("monsters:kind:" + title(), mv); rebuild(); paintSide(); paintSheetInfo(); SW.toast(m.name + " is now in " + M.groupLabel(kindSel.value)); });
    const tags = [h("span", { class: "rwp-tag" }, m.pack), m.pic ? h("span", { class: "rwp-tag" }, m.pic.w + " × " + m.pic.h + " px") : null,
      m.rigged ? h("span", { class: "rwp-tag woad" }, "rigged, " + m.rig.armatures.reduce((n, a) => n + a.animations.length, 0) + " moves") : h("span", { class: "rwp-tag" }, "still picture"),
      m.boss ? h("span", { class: "rwp-tag madder" }, "boss") : null, ...(m.elements || []).map(e => h("span", { class: "rwp-tag el el-" + e }, M.ELEMENTS.find(x => x.id === e).label))].filter(Boolean);
    info.replaceChildren(
      h("section", { class: "panel mo-head" },
        h("div", { class: "mo-no big" }, "No. " + String(m.no).padStart(4, "0")),
        h("h2", null, m.name),
        h("div", { class: "mo-kindrow" }, h("i", { class: "mo-kdot k-" + m.group }), kindSel, m.moved ? h("small", { class: "muted" }, "moved by you") : h("small", { class: "muted" }, "from its name")),
        h("div", { class: "rwp-tags" }, ...tags),
        m.note ? h("p", { class: "mo-note" }, m.note) : null),
      ...inGame(m));
  }

  /* stats of the game's enemies that use this picture, editable; or a button to make one */
  function inGame(m) {
    const ens = m.usedBy.filter(u => u.id).map(u => SW.edit.get("Enemies", u.id)).filter(Boolean);
    if (!ens.length) {
      if (m.source !== "project" || !(m.sv || m.front)) return [h("section", { class: "panel rwp-panel" }, h("header", null, h("h3", null, "In the game")),
        h("p", { class: "rwp-none" }, m.source === "dlc" ? "This picture is in the dlc folder, not in your game. Copy it into img/enemies and img/sv_enemies of a game copy to use it." : "No picture of its own to put in a battle."))];
      return [h("section", { class: "panel rwp-panel" }, h("header", null, h("h3", null, "In the game")),
        h("p", { class: "rwp-none" }, "Not in the game yet."),
        h("button", { class: "btn solid", onclick: () => makeEnemy(m) }, "Make it a game monster"),
        h("p", { class: "mo-fine muted" }, "Adds a new monster to your Enemies with this picture" + (m.rigged && sure(m) ? " and its skeleton tags" : " and a code motion") + ". Kept aside until Write to a game copy."))];
    }
    const D = SW.dbm, all = SW.edit.list("Enemies").filter(e => e && e.params), scale = D.PARAMS.map((_, i) => Math.max(1, ...all.map(e => Math.abs(e.params[i] || 0))) * 1.12);
    const COL = ["#B03A2E", "#3D6FA8", "#D99A1E", "#7C8C22", "#7A4E86", "#9A6BA6", "#4D5677", "#6E7590"];
    return ens.map(e => {
      const set = (path, v, what) => { const x = JSON.parse(JSON.stringify(SW.edit.get("Enemies", e.id))); if (path === "name") x.name = v; else if (path === "exp" || path === "gold") x[path] = v; else x.params[path] = v; SW.edit.put("Enemies", e.id, x, what + " · " + x.name); };
      const num = (v, onSet, label) => { const b = h("button", { class: "rwp-n", title: "Click to change " + label }, String(v));
        b.onclick = () => { const inp = h("input", { class: "field rwp-in mo-numin", type: "number", value: v });
          const done = ok => { if (!inp.isConnected) return; if (ok && +inp.value !== v) onSet(+inp.value); else inp.replaceWith(b); };
          inp.addEventListener("keydown", ev => { if (ev.key === "Enter") inp.blur(); if (ev.key === "Escape") { ev.stopPropagation(); done(false); } }); inp.addEventListener("blur", () => done(true));
          b.replaceWith(inp); inp.focus(); inp.select(); };
        return b; };
      const changed = SW.edit.has("Enemies", e.id);
      return h("section", { class: "panel rwp-panel mo-stats" },
        h("header", null, h("h3", null, "#" + e.id + " "), h("input", { class: "mo-ename", value: e.name || "", title: "Click to rename", onkeydown: ev => { if (ev.key === "Enter") ev.target.blur(); }, onchange: ev => set("name", ev.target.value, "Renamed") }),
          changed ? h("span", { class: "rwp-sub mo-changed" }, "changed here, not in the game yet") : h("span", { class: "rwp-sub" }, "in the game")),
        h("div", { class: "rwp-meters" }, ...D.PARAMS.map((label, i) => { const v = (e.params || [])[i] || 0;
          return h("div", { class: "rwp-meter" }, h("span", null, label), h("span", { class: "rwp-bar" }, h("i", { style: { width: Math.min(100, Math.round(100 * Math.abs(v) / scale[i])) + "%", background: COL[i] } })), num(v, nv => set(i, nv, label), label)); })),
        h("div", { class: "mo-eg" }, h("span", null, "EXP ", num(e.exp || 0, nv => set("exp", nv, "EXP"), "EXP")), h("span", null, "Gold ", num(e.gold || 0, nv => set("gold", nv, "Gold"), "Gold")),
          SW.views.database && SW.views.database.open ? h("button", { class: "btn small", onclick: () => SW.views.database.open("enemies", e.id) }, "Drops, actions, weak points…") : null),
        h("p", { class: "mo-fine muted" }, "Click a number to change it. Bars compare with every monster in your game."));
    });
  }
  const sure = m => m.rig && (m.rig.confidence === "sure" || m.rig.confidence === "set by you");
  function makeEnemy(m) {
    const pic = m.sv || m.front, D = SW.dbm; if (!pic || !D) return;
    const id = SW.edit.nextId("Enemies"), x = D.blank("enemies", id);
    x.name = m.family || m.name; x.battlerName = pic.name;
    x.traits = [{ code: 22, dataId: 0, value: 0.95 }, { code: 22, dataId: 1, value: 0.05 }, { code: 31, dataId: 1, value: 0 }];
    x.note = m.rigged && sure(m) ? M.dragonBoneTags(m.rig, pic.h) : specFor(m).map(MM.tag).join("\n");
    SW.edit.put("Enemies", id, x, "New monster: " + x.name);
    SW.toast("#" + id + " " + x.name + " added to your monsters (kept aside until Write to a game copy)" + (m.sv ? "" : ". It has no side-view picture: copy one into img/sv_enemies."));
  }

  /* picture: the file as it is, at its own size, front and side */
  function picturePanel(m) {
    const sides = [["front", "Front", m.front], ["sv", "Side view", m.sv], ["batch", "Batch", m.batch], ["batchFront", "Batch front", m.batchFront]].filter(x => x[2]);
    if (!sides.length) return h("div", { class: "mo-stagewrap mo-picbox" }, h("p", { class: "muted mo-rigph" }, "No still picture: this one is a rig only. See Skeleton."));
    if (!sides.some(s => s[0] === picSide)) picSide = sides[0][0];
    const pic = sides.find(s => s[0] === picSide)[2], box = h("div", { class: "mo-stagewrap mo-picbox" });
    const show = async () => { const u = await urlFor(pic.path); if (!u) { box.replaceChildren(h("p", { class: "muted mo-rigph" }, "Couldn't read the picture.")); return; }
      box.replaceChildren(h("img", { src: u, alt: m.name, class: "mo-full", draggable: "false" })); };
    show();
    return h("div", null, box,
      sides.length > 1 ? h("div", { class: "mo-row" }, ...sides.map(([k, l, p]) => h("button", { class: "chip" + (k === picSide ? " on" : ""), onclick: () => { picSide = k; paintStage(m); } }, l + " · " + p.w + "×" + p.h))) : null,
      h("p", { class: "muted mo-fine" }, "Shown at its own size, never enlarged. " + pic.path.replace(/^dlc:/, "dlc/")));
  }

  /* code motion: preview on the picture, sliders, the note tag */
  function specFor(m) { const saved = motions()[m.key]; return saved ? JSON.parse(JSON.stringify(saved)) : MM.suggest(m.name + " " + m.usedBy.map(u => u.label).join(" ")); }
  function saveSpec(m, spec) { const all = motions(); all[m.key] = spec; SW.store.set("monsters:motion:" + title(), all); }
  function motionPanel(m) {
    let spec = specFor(m), row3 = false, hitKind = "flinch";
    const cv = h("canvas", { class: "mo-stage" }), tags = h("textarea", { class: "field mo-tags", readonly: true, rows: 3 });
    const list = h("div", { class: "mo-motions" });
    const refresh = () => { tags.value = spec.map(MM.tag).join("\n") + (hitKind !== "flinch" ? "\n<CQ Hit: " + hitKind + ">" : ""); paintList(); saveSpec(m, spec); if (stage) stage.spec = spec; };
    const paintList = () => list.replaceChildren(...spec.map((o, i) => { const d = MM.KINDS[o.kind], fast = o.kind === "shiver";
      return h("div", { class: "mo-mo" },
        h("div", { class: "mo-row" }, h("b", null, d.label), h("span", { class: "muted" }, d.hint), h("button", { class: "btn small ghost", title: "Take this motion out", onclick: () => { spec.splice(i, 1); refresh(); } }, "✕")),
        h("label", { class: "mo-sl" }, h("span", null, "Speed"), h("input", { type: "range", min: fast ? 2 : 20, max: fast ? 20 : 400, value: o.speed, oninput: e => { o.speed = +e.target.value; e.target.nextSibling.textContent = secs(o.speed); refresh(); } }), h("small", null, secs(o.speed))),
        h("label", { class: "mo-sl" }, h("span", null, "Amount"), h("input", { type: "range", min: 0, max: 100, value: o.amount, oninput: e => { o.amount = +e.target.value; e.target.nextSibling.textContent = o.amount; refresh(); } }), h("small", null, String(o.amount)))); }));
    const add = h("select", { class: "field", onchange: e => { const k = e.target.value; if (!k) return; const d = MM.KINDS[k]; spec.push({ kind: k, speed: d.speed, amount: d.amount }); e.target.value = ""; refresh(); } },
      h("option", { value: "" }, "+ Add a motion…"), ...Object.keys(MM.KINDS).map(k => h("option", { value: k }, MM.KINDS[k].label + " · " + MM.KINDS[k].hint)));
    refresh();
    runStage(cv, m, () => spec, () => row3);
    const game = m.usedBy.filter(u => u.id);
    return h("div", null,
      h("div", { class: "mo-stagewrap" }, cv),
      h("div", { class: "mo-row" }, h("button", { class: "btn small", onclick: () => { if (stage) stage.hit = 1; } }, "Hit it"),
        h("select", { class: "field", title: "How it reacts to a hit", onchange: e => { hitKind = e.target.value; if (stage) stage.hitKind = hitKind; refresh(); } }, ...["flinch", "squash", "none"].map(k => h("option", { value: k }, "on hit: " + k))),
        h("label", { class: "muted" }, h("input", { type: "checkbox", onchange: e => { row3 = e.target.checked; } }), " three in a row"),
        h("button", { class: "btn small ghost", title: "A motion picked from the monster's name", onclick: () => { spec = MM.suggest(m.name); refresh(); } }, "Suggest")),
      list, add,
      h("div", { class: "sideh" }, "Note tag for the enemy"),
      tags,
      h("div", { class: "mo-row" }, h("button", { class: "btn small", onclick: () => copy(tags.value) }, "Copy"),
        ...game.map(u => h("button", { class: "btn small solid", title: "Kept aside until Write to a game copy", onclick: () => putTags(u.id, tags.value, /<CQ (Idle|Hit):[^>]*>\s*/gi, "Motion") }, "Put on " + u.label))),
      h("p", { class: "muted mo-fine" }, "Plays in the game with CQ_MonsterMotion.js (after Yanfly's battle plugins). It turns Yanfly's breathing off for the monsters it moves."));
  }
  const secs = fr => (fr / 60).toFixed(fr < 60 ? 2 : 1) + " s";

  /* the stage canvas is drawn at the screen's own pixel density, so the picture stays sharp */
  function fitCanvas(cv) { const r = cv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1, w = Math.max(200, Math.round(r.width || 480)), hh = Math.max(150, Math.round(r.height || w * 0.75));
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(hh * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(hh * dpr); } return { W: w, H: hh, dpr }; }
  function runStage(cv, m, getSpec, getRow) {
    const st = stage = { t: 0, hit: 0, hitKind: "flinch", spec: getSpec(), alive: true, img: null };
    const pic = m.pic; if (pic) bitmap(pic.path).then(b => { if (st.alive) st.img = b; else if (b && b.close) b.close(); });
    const g = cv.getContext("2d");
    const frame = () => { if (!st.alive) return; st.t++; if (st.hit > 0) st.hit = Math.max(0, st.hit - 1 / 18);
      const { W, H, dpr } = fitCanvas(cv); g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H); floor(g, W, H);
      if (st.img) { const n = getRow() ? 3 : 1; for (let i = 0; i < n; i++) drawPosed(g, st.img, W, H, st, i, n); }
      else { g.fillStyle = "#6E7590"; g.font = "14px 'Alegreya Sans'"; g.textAlign = "center"; g.fillText(pic ? "Loading the picture…" : "No still picture: see Skeleton", W / 2, H / 2); }
      st.raf = requestAnimationFrame(frame); };
    st.raf = requestAnimationFrame(frame);
  }
  function floor(g, W, H) { const y = H * 0.88, gr = g.createLinearGradient(0, y - 40, 0, H); gr.addColorStop(0, "rgba(35,48,90,0)"); gr.addColorStop(1, "rgba(35,48,90,.10)"); g.fillStyle = gr; g.fillRect(0, y - 40, W, H - y + 40);
    g.strokeStyle = "rgba(35,48,90,.18)"; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  function drawPosed(g, img, W, H, st, i, n) {
    const P = MM.pose(st.spec, st.t, (i * 0.37) % 1, st.hit, st.hitKind), floorY = H * 0.88;
    /* never bigger than the picture's own size: an enlarged picture is a blurred one */
    const cw = W / n, cx = cw * (i + 0.5), s = Math.min((cw * 0.86) / img.width, (H * 0.78) / img.height, 1);
    const lift = Math.max(0, -P.y * s); g.save(); g.globalAlpha = 0.18 * Math.max(0.3, 1 - lift / 120); g.fillStyle = "#23305A";
    g.beginPath(); g.ellipse(cx, floorY, img.width * s * 0.34 * Math.max(0.5, 1 - lift / 160), 6 * Math.max(0.5, 1 - lift / 160), 0, 0, Math.PI * 2); g.fill(); g.restore();
    g.save(); g.translate(cx + P.x * s, floorY + P.y * s); g.rotate(P.rot); g.transform(1, 0, Math.sin(P.skx), Math.cos(P.skx), 0, 0); g.scale(P.sx * s, P.sy * s);
    g.globalAlpha = Math.max(0, Math.min(1, P.alpha)); g.imageSmoothingQuality = "high";
    const iw = img.width, ih = img.height;
    if (P.bend) { const rows = 28, sh = ih / rows; for (let r = 0; r < rows; r++) { const y0 = r * sh, dx = MM.bendShift(P.bend, (y0 + sh / 2) / ih, st.t, iw); g.drawImage(img, 0, y0, iw, sh + 0.6, -iw / 2 + dx, -ih + y0, iw, sh + 0.6); } }
    else g.drawImage(img, -iw / 2, -ih, iw, ih);
    g.restore();
  }
  function stopStage() { if (stage) { stage.alive = false; cancelAnimationFrame(stage.raf); if (stage.img && stage.img.close) stage.img.close(); stage = null; } }
  function stopAll() { stopStage(); stopPlayer(); }

  /* ---------- the skeleton: info, matching, and a player using the game's own DragonBones library ---------- */
  function rigPanel(m) {
    const r = m.rig, a = r.armatures[0] || { animations: [] }, box = h("div", { class: "mo-stagewrap mo-rigbox" }, h("div", { class: "mo-rigph" }, h("button", { class: "btn solid", onclick: () => play(m, r, box, anims, a.animations[0] && (a.animations.find(x => /^idle$/i.test(x.name)) || a.animations[0]).name) }, "▶ Play the rig"),
      h("p", { class: "muted" }, "Uses the DragonBones player from your game's js/libs folder.")));
    const anims = h("div", { class: "mo-anims" });
    const tags = h("textarea", { class: "field mo-tags", readonly: true, rows: 6 }, M.dragonBoneTags(r, m.pic && m.pic.h));
    const others = m.rigs.slice(1);
    const caseOnly = r.nameMismatch && a.name && a.name.toLowerCase() === r.key.toLowerCase();
    const worry = [r.nameMismatch ? (caseOnly ? "The armature inside is spelled “" + a.name + "” and the files “" + r.key + "”. The tag below uses the armature's spelling, which works on Windows; for a web build, rename the three files in the game copy to match."
        : "The armature inside is named “" + a.name + "”, not “" + r.key + "”: the game's DragonBones plugin uses one name for both, so rename the three files in the game copy to " + a.name + "_ske.json, _tex.json, _tex.png first.") : null,
      r.newFormat ? "Saved as DragonBones " + r.version + "; the game's player is 5.0, so this one may not play." : null, r.error ? "Couldn't read it: " + r.error : null].filter(Boolean);
    setTimeout(() => { if (box.isConnected && !r.demo) play(m, r, box, anims); }, 0); /* plays on its own when the tab opens */
    return h("div", null, box, anims,
      h("div", { class: "mo-facts" },
        h("p", null, h("b", null, r.key), " · ", String(a.bones || 0), " bones, ", String(r.parts || a.slots || 0), " parts", a.meshes ? ", " + a.meshes + " soft meshes" : "", " · ", a.animations.length + " moves: ", a.animations.map(x => x.name).join(", ")),
        h("p", { class: "mo-conf c-" + (r.confidence || "").replace(/\s/g, "") }, "Match with the picture: ", h("b", null, r.confidence), r.fixed ? "" : " (from the names" + (r.match ? ", " + Math.min(100, Math.round(r.match * 100)) + "%" : "") + ")"),
        others.length ? h("p", null, "Also: ", others.map(o => o.key).join(", "), " (another form or a second rig).") : null,
        ...worry.map(w => h("p", { class: "mo-warn" }, w))),
      fixer(m, r),
      h("div", { class: "sideh" }, "Note tags for the enemy"), tags,
      h("div", { class: "mo-row" }, h("button", { class: "btn small", onclick: () => copy(tags.value) }, "Copy"),
        ...m.usedBy.filter(u => u.id).map(u => h("button", { class: "btn small solid", onclick: () => putTags(u.id, tags.value, /<DragonBone[^>]*>\s*/gi, "Skeleton") }, "Put on " + u.label))),
      h("p", { class: "muted mo-fine" }, "In this game KELYEP_DragonBones swaps the enemy's picture for the rig and loads rigs by itself, so these tags are all it needs. The size line makes the rig as tall as the picture."));
  }
  function fixer(m, r) {
    if (S.project.src.kind === "demo") return null;
    const names = cat.monsters.filter(x => x.source === "project" && !x.key.startsWith("[rig] ")).map(x => x.name);
    const sel2 = h("select", { class: "field", style: { flex: 1 } }, h("option", { value: "" }, r.fixed ? "Set by you. Change it…" : "Wrong picture? Pick the right one…"));
    let filled = false;
    const fill = () => { if (filled) return; filled = true; M.rankRig(r.key, names, 12).forEach(([n, s]) => sel2.append(h("option", { value: n }, n + " (" + Math.min(100, Math.round(s * 100)) + "%)"))); sel2.append(h("option", { value: "-" }, "None of these: keep it as a rig of its own")); };
    sel2.addEventListener("focus", fill); sel2.addEventListener("mousedown", fill);
    sel2.addEventListener("change", () => { const v = sel2.value; if (!v) return; const fx = fixes(); fx[r.key] = v === "-" ? "" : v; SW.store.set("monsters:fix:" + title(), fx); rebuild();
      sel = v === "-" ? "[rig] " + r.key : v; paint(); SW.toast("Saved: " + r.key + (v === "-" ? " stands on its own" : " belongs to " + v)); });
    return h("div", { class: "mo-row" }, sel2, r.fixed ? h("button", { class: "btn small ghost", onclick: () => { const fx = fixes(); delete fx[r.key]; SW.store.set("monsters:fix:" + title(), fx); rebuild(); paint(); } }, "Undo") : null);
  }

  let libs = null;
  async function loadLibs() {
    if (window.dragonBones && window.PIXI) return;
    if (libs) return libs;
    libs = (async () => { const dir = S.project.src.handle;
      for (const p of ["js/libs/pixi.js", "js/libs/dragonbones/dragonBones.js", "js/libs/dragonbones/dragonBonesPixi.js"]) {
        const url = URL.createObjectURL(await (await walk(dir, p)).getFile());
        await new Promise((res, rej) => { const s = document.createElement("script"); s.src = url; s.onload = res; s.onerror = () => rej(new Error("couldn't load " + p)); document.head.appendChild(s); });
        if (p.endsWith("pixi.js") && window.PIXI && PIXI.utils && PIXI.utils.skipHello) PIXI.utils.skipHello(); } })();
    try { await libs; } catch (e) { libs = null; throw e; }
  }
  async function play(m, r, box, anims, first) {
    if (r.demo) { SW.toast("The demo has no real rig to play. Open your project to play rigs."); return; }
    stopPlayer(); const rect = box.getBoundingClientRect(); box.replaceChildren(h("p", { class: "muted mo-rigph" }, "Loading the player and the rig…"));
    const me = player = { loading: true };
    try {
      await loadLibs();
      const read = async p => (await walk(S.project.src.handle, p)).getFile();
      const ske = JSON.parse(await (await read(r.ske)).text()), tex = JSON.parse(await (await read(r.texJson)).text());
      const im = new Image(), url = URL.createObjectURL(await read(r.texPng)); im.src = url; await im.decode();
      if (player !== me || !box.isConnected) { URL.revokeObjectURL(url); return; }
      const fac = dragonBones.PixiFactory.factory;
      if (!fac.getDragonBonesData(r.key)) { fac.parseDragonBonesData(ske, r.key); fac.parseTextureAtlasData(tex, new PIXI.BaseTexture(im), r.key); }
      const arm = ske.armature[0], W = Math.max(300, Math.round(rect.width || 480)), H = Math.round(W * 0.75);
      /* drawn at the screen's pixel density, and never bigger than the rig's own size */
      const app = new PIXI.Application({ width: W, height: H, transparent: true, antialias: true, resolution: window.devicePixelRatio || 1, autoResize: true });
      const disp = fac.buildArmatureDisplay(arm.name, r.key);
      if (!disp) throw new Error("the armature " + arm.name + " didn't build");
      const bx = arm.aabb || { x: -100, y: -200, width: 200, height: 200 }, s = Math.min(W * 0.86 / bx.width, H * 0.82 / bx.height, 1);
      disp.scale.set(s); disp.x = W / 2 - (bx.x + bx.width / 2) * s; disp.y = H * 0.9 - (bx.y + bx.height) * s;
      app.stage.addChild(disp); box.replaceChildren(app.view); app.view.classList.add("mo-rigview");
      Object.assign(me, { loading: false, app, disp, url });
      const names = (arm.animation || []).map(x => x.name), idle = names.find(n => /^idle$/i.test(n)) || names.find(n => /idle/i.test(n)) || names[0];
      /* idles loop; an attack or a hit plays once, then the monster goes back to its idle */
      const go = n => { disp.animation.play(n, /idle/i.test(n) ? 0 : 1); anims.querySelectorAll(".chip").forEach(c => c.classList.toggle("on", c.textContent === n)); };
      app.ticker.add(() => { if (!disp.animation.isPlaying && idle) go(idle); });
      anims.replaceChildren(...(arm.animation || []).map(x => h("button", { class: "chip", onclick: () => go(x.name) }, x.name)));
      go(first || idle);
    } catch (e) { console.error(e); if (player === me) player = null; box.replaceChildren(h("p", { class: "mo-warn mo-rigph" }, "This rig didn't play: " + (e.message || e) + ". It may be saved for a newer DragonBones.")); }
  }
  function stopPlayer() { if (!player) return; const p = player; player = null; if (p.loading) return; try { p.disp.dispose && p.disp.dispose(); p.app.destroy(true); } catch (e) { /* gone */ } URL.revokeObjectURL(p.url); }

  /* ---------- files ---------- */
  function filesPanel(m) {
    const row = (label, x) => x ? h("div", { class: "mo-file" }, thumb(x, m, "small"), h("div", null, h("b", null, label), h("small", null, x.path.replace(/^dlc:/, "dlc/")), h("small", { class: "muted" }, (x.w ? x.w + "×" + x.h + " px · " : "") + kb(x.bytes)))) : null;
    const rows = [row("Front view (img/enemies)", m.front), row("Side view (img/sv_enemies)", m.sv), row("Batch version", m.batch), row("Batch front", m.batchFront),
      ...m.faces.map(x => row("Face", x)), ...m.portraits.map(x => row("Portrait", x)),
      ...m.rigs.map(r => r.texPng ? h("div", { class: "mo-file" }, h("span", { class: "mo-rigicon" }, "⟡"), h("div", null, h("b", null, "Skeleton " + r.key), h("small", null, r.ske + ", " + r.texJson + ", " + r.texPng), h("small", { class: "muted" }, (r.atlas ? "parts sheet " + r.atlas.join("×") + " · " : "") + (r.parts || 0) + " parts"))) : null)].filter(Boolean);
    const wrap = h("div", { class: "mo-files" }, ...rows);
    setTimeout(() => wrap.querySelectorAll(".mo-thumb").forEach(c => c._load && c._load()), 0);
    return h("div", { class: "panel mo-filespanel" }, wrap, h("p", { class: "muted mo-fine" }, "Names and sizes come from your folders. Nothing is copied out of them."));
  }
  const kb = b => b ? (b > 1048576 ? (b / 1048576).toFixed(1) + " MB" : Math.round(b / 1024) + " KB") : "";

  /* ---------- helpers ---------- */
  function copy(text) { (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(() => SW.toast("Copied"), () => { const t = h("textarea", null, text); document.body.append(t); t.select(); document.execCommand("copy"); t.remove(); SW.toast("Copied"); }); }
  function putTags(id, tags, strip, what) {
    const e = SW.edit.get("Enemies", id); if (!e) return;
    const note = (e.note || "").replace(strip, "").replace(/\s+$/, ""), next = (note ? note + "\n" : "") + tags;
    SW.edit.put("Enemies", id, Object.assign({}, e, { note: next }), what + " for " + e.name);
    SW.toast(what + " put on #" + id + " " + e.name + " (kept aside until Write to a game copy)");
  }
})();
