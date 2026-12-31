/* TZERØ StoryWeave · Monsters (our own studio code, 31 Dec 2026).
   Every monster picture in the project (and in the dlc folder, if Nero adds it) as a browsable shelf: the ones with
   a DragonBones skeleton are marked and can be played; the still ones get code motion (breathe, float, hop, bend...)
   previewed on the picture itself, with the note tag for CQ_MonsterMotion.js. Pictures are read from Nero's folders
   at runtime and drawn in this browser only: nothing is copied, uploaded or generated. */
(function () {
  const SW = window.SW, { h } = SW.dom, S = SW.state, M = SW.monsters, MM = window.CQMotionMath;
  let sec, side, main, right, cat = null, input = null, scanning = false, scanMsg = "", f = { show: "all", q: "", size: "" }, sel = null, shown = 120, sort = "name";
  let dlcDir = null, tab = "motion", stage = null, player = null, thumbsSeen = new Map(), io = null;
  const title = () => (S.project ? S.project.title : "");
  const fixes = () => SW.store.get("monsters:fix:" + title(), {});
  const motions = () => SW.store.get("monsters:motion:" + title(), {});
  const DLC_SETS = [
    ["BaseResource/img/enemies", "RPG Maker MV RTP"], ["RPGMakerFES_RES/enemies", "RPG Maker FES"], ["DS Resource Pack/Battlers", "DS Resource Pack"],
    ["Popular Fantasy Character Pack/enemies", "Popular Fantasy Character Pack"], ["RPG Maker Freebies/RPG Maker MV Free Resources/Graphics/enemies", "RPG Maker MV Free Resources"],
    ["Magic_and_SFPack(for_v1.6)/Sample_Project/img/enemies", "Magic and SF Pack sample"], ["parallax_Resource_Pack/sample_project/img/enemies", "Parallax Resource Pack sample"],
    ["KadokawaPlugins_New/samples/Gacha Sample/img/enemies", "Kadokawa Gacha sample"]];

  SW.module({ name: "monsters", label: "Monsters", key: "o", title: "Monsters: every monster picture, rigs and code motion", shape: "50% 50% 40% 40%",
    init(s) { sec = s; sec.classList.add("mo");
      sec.append(side = h("aside", { class: "side mo-side" }), main = h("div", { class: "mo-main" }), right = h("aside", { class: "mo-right" }));
      SW.on(w => { if (w === "project") { cat = null; input = null; sel = null; stopAll(); thumbsSeen.clear(); } if (w === "edit" && S.view === "monsters" && cat) paintRight(); if (w === "escape") stopAll(); });
      document.addEventListener("visibilitychange", () => { if (document.hidden) stopStage(); }); },
    show() { if (!cat && !scanning) start(); else paint(); } });

  /* ---------- reading the folders ---------- */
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
    const step = (what, a, b) => { scanMsg = what + " " + a + " / " + b; paintSide(); };
    const input = { enemies: await pngs(dir, "img/enemies", "img/enemies/", (a, b) => step("Front pictures", a, b)),
      sv: await pngs(dir, "img/sv_enemies", "img/sv_enemies/", (a, b) => step("Side-view pictures", a, b)),
      faces: await pngs(dir, "img/faces", "img/faces/"), pictures: await pngs(dir, "img/pictures", "img/pictures/"), rigs: {} };
    const skes = await names(dir, "dragonbones_assets", /_ske\.json$/i);
    await pool(skes, 6, async ([n, hd]) => { const key = n.replace(/_ske\.json$/i, "");
      try { const ske = JSON.parse(await (await hd.getFile()).text()); let tex = null;
        try { tex = JSON.parse(await (await (await walk(dir, "dragonbones_assets/" + key + "_tex.json")).getFile()).text()); } catch (e) { /* no atlas json */ }
        input.rigs[key] = M.readRig(key, ske, tex); } catch (e) { input.rigs[key] = { key, kind: "DragonBones", error: String(e.message || e), armatures: [] }; } },
      (a, b) => step("Skeletons", a, b));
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
    scanning = false; rebuild(); paint();
  }
  function rebuild() {
    if (!input) { cat = null; return; }
    cat = M.build(Object.assign({}, input, { enemiesData: SW.edit.list("Enemies"), fixes: fixes() }));
    if (sel && !cat.byKey[sel]) sel = null;
  }
  async function addDlc() {
    if (!window.showDirectoryPicker) return SW.toast("Your browser can't open a second folder. Chrome or Edge can.");
    try { dlcDir = await showDirectoryPicker({ id: "storyweave-dlc", mode: "read" }); await SW.idb.put("monster-dlc", dlcDir).catch(() => {}); }
    catch (e) { return; }
    scanning = true; scanMsg = "Reading the dlc folder…"; paintSide();
    input.dlc = await readDlc(dlcDir); scanning = false;
    if (!input.dlc.length) SW.toast("No monster folders found there. Pick the folder named dlc (the one that holds BaseResource, RPGMakerFES_RES…).");
    rebuild(); paint();
  }
  async function rescan() { await SW.idb.put("monsters:" + title(), null).catch(() => {}); cat = null; input = null; start(); }

  /* ---------- pictures: drawn from the folders, small copies kept for the shelf ---------- */
  async function fileFor(path) {
    const p = S.project;
    if (path.startsWith("dlc:")) { if (!dlcDir) return null; return (await walk(dlcDir, path.slice(4))).getFile(); }
    return (await walk(p.src.handle, path)).getFile();
  }
  async function bitmap(path, fitW, fitH, w, hh) {
    const p = S.project;
    if (p.src.kind === "demo") return p.image(path);
    try { const file = await fileFor(path); if (!file) return null;
      if (fitW && w && hh) { const k = Math.min(1, fitW / w, fitH / hh); if (k < 1) return await createImageBitmap(file, { resizeWidth: Math.max(1, Math.round(w * k)), resizeHeight: Math.max(1, Math.round(hh * k)), resizeQuality: "medium" }); }
      return await createImageBitmap(file); } catch (e) { return null; }
  }
  function thumbCanvas(m, size) {
    const cv = h("canvas", { width: size, height: size, class: "mo-thumb" });
    cv._load = async () => { if (cv._done) return; cv._done = true; const pic = m.pic; if (!pic) { drawRigMark(cv, m); return; }
      let bmp = thumbsSeen.get(pic.path); if (!bmp) { bmp = await bitmap(pic.path, size * 2, size * 2, pic.w, pic.h); if (bmp) { thumbsSeen.set(pic.path, bmp); if (thumbsSeen.size > 500) { const k = thumbsSeen.keys().next().value; const old = thumbsSeen.get(k); thumbsSeen.delete(k); if (old && old.close) old.close(); } } }
      if (!bmp) return; const g = cv.getContext("2d"), k = Math.min(size / bmp.width, size / bmp.height, 2), w = bmp.width * k, hh = bmp.height * k;
      g.imageSmoothingQuality = "high"; g.drawImage(bmp, (size - w) / 2, size - hh - 2, w, hh); };
    return cv;
  }
  function drawRigMark(cv, m) { const g = cv.getContext("2d"), s = cv.width; g.strokeStyle = "#3D6FA8"; g.lineWidth = 2; g.setLineDash([4, 4]); g.strokeRect(8, 8, s - 16, s - 16);
    g.setLineDash([]); g.fillStyle = "#3D6FA8"; g.font = "600 12px 'Alegreya Sans'"; g.textAlign = "center"; g.fillText("rig only", s / 2, s / 2 - 4); g.fillText("press ▶ to see it", s / 2, s / 2 + 12); }
  function observe(root) {
    if (io) io.disconnect();
    io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target._load && e.target._load(); io.unobserve(e.target); } }), { root, rootMargin: "300px" });
    root.querySelectorAll("canvas.mo-thumb").forEach(c => io.observe(c));
  }

  /* ---------- paint ---------- */
  function paint() { if (!S.project) return; paintSide(); paintMain(); paintRight(); }

  function paintSide() {
    const c = cat ? cat.counts : null, all = cat ? cat.monsters : [];
    const n = show => cat ? M.filter(all, { show }).length : 0;
    const opt = (k, label, hint) => h("button", { class: "mo-opt" + (f.show === k ? " on" : ""), onclick: () => { f.show = k; shown = 120; paintSide(); paintMain(); } },
      h("b", null, label), h("small", null, hint), h("span", { class: "n" }, String(n(k))));
    side.replaceChildren(
      h("div", { class: "head" }, h("h2", null, "Monsters"),
        h("p", { class: "muted mo-intro" }, "Every monster picture in your project. Rigged ones can move with their own skeleton; still ones can breathe, float or hop with code. Pictures are drawn from your folders, in this browser only."),
        h("input", { class: "field", placeholder: "Find a monster, pack or game name…", value: f.q, style: { width: "100%" }, oninput: e => { f.q = e.target.value; shown = 120; paintMain(); } })),
      h("div", { class: "scroll" },
        scanning ? h("div", { class: "mo-scan" }, h("div", { class: "progress" }, h("i")), h("p", { class: "muted" }, scanMsg)) : null,
        !scanning && !cat ? h("p", { class: "empty" }, scanMsg || "Open a project to see its monsters.") : null,
        cat ? h("div", null,
          h("div", { class: "sideh" }, "Show"),
          opt("all", "Everything", "project and dlc"), opt("rigged", "Rigged", "ready to animate, DragonBones"), opt("stills", "Stills", "pictures only: code motion"),
          opt("used", "In the game now", "used by Enemies"), opt("bosses", "Bosses", "names that say Boss"), opt("check", "Rig to check", "the match is a guess"),
          input && input.dlc && input.dlc.length ? opt("dlc", "From the dlc folder", input.dlc.map(d => d.pack).slice(0, 3).join(", ") + (input.dlc.length > 3 ? "…" : "")) : null,
          h("div", { class: "sideh" }, "Size"),
          h("div", { class: "mo-sizes" }, ...[["", "Any"], ["small", "Small"], ["medium", "Medium"], ["large", "Large"]].map(([k, l]) =>
            h("button", { class: "chip" + (f.size === k ? " on" : ""), onclick: () => { f.size = k; shown = 120; paintSide(); paintMain(); } }, l))),
          h("div", { class: "sideh" }, "Your folders"),
          h("div", { class: "mo-facts" },
            h("p", null, h("b", null, c.project.toLocaleString()), " monsters in the project, ", h("b", null, String(c.rigged)), " with a skeleton (", String(c.rigs), " rigs", c.rigOnly ? ", " + c.rigOnly + " with no picture of their own" : "", ")."),
            h("p", null, h("b", null, String(c.used)), " are in the game now. ", String(c.faces), " monster faces, ", String(c.portraits), " portraits."),
            c.dlc ? h("p", null, h("b", null, String(c.dlc)), " more in the dlc folder (other packs, not Aekashics).") : null,
            h("div", { class: "mo-row" }, S.project.src.kind !== "demo" ? h("button", { class: "btn small", onclick: addDlc }, input && input.dlc && input.dlc.length ? "Change the dlc folder" : "Add the dlc folder") : null,
              S.project.src.kind !== "demo" ? h("button", { class: "btn small ghost", onclick: rescan, title: "Read the folders again (new or removed pictures)" }, "Read again") : null))) : null));
  }

  function sorted(list) {
    if (sort === "size") return list.slice().sort((a, b) => ((b.pic ? b.pic.w * b.pic.h : 0) - (a.pic ? a.pic.w * a.pic.h : 0)));
    if (sort === "rig") return list.slice().sort((a, b) => (b.rigged - a.rigged) || a.family.localeCompare(b.family));
    return list;
  }
  function paintMain() {
    if (!cat) { main.replaceChildren(h("div", { class: "empty" }, scanning ? "Reading pictures… (only names and sizes; the first time takes a little while)" : "")); return; }
    const list = sorted(M.filter(cat.monsters, f)), page = list.slice(0, shown);
    const grid = h("div", { class: "mo-grid" }, ...page.map(card));
    const wrap = h("div", { class: "mo-gridwrap" }, grid, list.length > shown ? h("div", { class: "mo-more" }, h("button", { class: "btn", onclick: () => { shown += 240; paintMain(); } }, "Show more (" + (list.length - shown).toLocaleString() + " left)")) : null,
      !list.length ? h("p", { class: "empty" }, "No monster matches. Try fewer words.") : null);
    main.replaceChildren(
      h("div", { class: "mo-top" }, h("h3", null, list.length.toLocaleString() + " monster" + (list.length === 1 ? "" : "s")),
        h("span", { class: "muted" }, f.show === "stills" ? "Stills move with code: pick one, then a motion." : f.show === "rigged" ? "Rigged: pick one, then ▶ Play the rig." : "Pick a monster to see it move."),
        h("label", { class: "mo-sort muted" }, "Order ", h("select", { class: "field", onchange: e => { sort = e.target.value; paintMain(); } },
          ...[["name", "by name"], ["rig", "rigged first"], ["size", "biggest first"]].map(([k, l]) => h("option", { value: k, selected: sort === k }, l))))),
      wrap);
    observe(wrap);
  }
  function card(m) {
    const used = m.usedBy[0];
    return h("button", { class: "mo-card" + (sel === m.key ? " sel" : "") + (m.rigged ? " rig" : ""), title: m.name + (m.pic ? " · " + m.pic.w + "×" + m.pic.h : ""), onclick: () => { sel = m.key; tab = m.rigged && tab === "files" ? "files" : (m.rigged ? "rig" : "motion"); markSel(); paintRight(); } },
      thumbCanvas(m, 112),
      h("span", { class: "nm" }, m.name),
      h("span", { class: "bd" }, m.rigged ? h("i", { class: "b-rig" + (m.rig.confidence === "guess" || m.rig.confidence === "likely" ? " q" : "") }, m.rig.confidence === "guess" || m.rig.confidence === "likely" ? "rig?" : "rig") : null,
        used ? h("i", { class: "b-use", title: m.usedBy.map(u => u.label).join(", ") }, used.label.replace(/^#\d+ /, "")) : null,
        m.boss ? h("i", { class: "b-boss" }, "boss") : null, m.source === "dlc" ? h("i", { class: "b-dlc" }, m.pack) : null));
  }
  function markSel() { main.querySelectorAll(".mo-card").forEach(c => c.classList.remove("sel")); const i = M.filter(cat.monsters, f).findIndex(m => m.key === sel); const c = main.querySelectorAll(".mo-card")[i]; if (c) c.classList.add("sel"); }

  /* ---------- right: one monster ---------- */
  function paintRight() {
    stopAll();
    const m = cat && sel ? cat.byKey[sel] : null;
    if (!m) { right.replaceChildren(h("div", { class: "panel mo-detail empty" }, cat ? "Pick a monster on the shelf." : "")); return; }
    const tabs = [["motion", "Code motion"], m.rigged ? ["rig", "Skeleton"] : null, ["files", "Files"]].filter(Boolean);
    if (!tabs.some(t => t[0] === tab)) tab = tabs[0][0];
    const body = tab === "motion" ? motionPanel(m) : tab === "rig" ? rigPanel(m) : filesPanel(m);
    right.replaceChildren(h("div", { class: "panel mo-detail" },
      h("h2", null, m.name),
      h("p", { class: "muted mo-sub" }, m.pack + (m.pic ? " · " + m.pic.w + "×" + m.pic.h + " px" : "") + (m.variant ? " · variant " + m.variant : "")),
      m.note ? h("p", { class: "mo-note" }, m.note) : null,
      m.usedBy.length ? h("p", { class: "mo-used" }, "In the game as ", ...m.usedBy.map((u, i) => h("span", null, i ? ", " : "", h("b", null, u.label)))) : null,
      h("div", { class: "mo-tabs" }, ...tabs.map(([k, l]) => h("button", { class: "chip" + (tab === k ? " on" : ""), onclick: () => { tab = k; paintRight(); } }, l))),
      body));
  }

  /* code motion: preview on the picture, sliders, the note tag */
  function specFor(m) { const saved = motions()[m.key]; return saved ? JSON.parse(JSON.stringify(saved)) : MM.suggest(m.name + " " + m.usedBy.map(u => u.label).join(" ")); }
  function saveSpec(m, spec) { const all = motions(); all[m.key] = spec; SW.store.set("monsters:motion:" + title(), all); }
  function motionPanel(m) {
    let spec = specFor(m), row3 = false, hitKind = "flinch";
    const cv = h("canvas", { class: "mo-stage", width: 400, height: 300 }), tags = h("textarea", { class: "field mo-tags", readonly: true, rows: 3 });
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
      h("p", { class: "muted mo-fine" }, "Plays in the game with CQ_MonsterMotion.js (in the plugin list, after Yanfly's battle plugins). Don't mix with Yanfly's <Breathing> or <Floating> on the same monster."));
  }
  const secs = fr => (fr / 60).toFixed(fr < 60 ? 2 : 1) + " s";

  function runStage(cv, m, getSpec, getRow) {
    const st = stage = { t: 0, hit: 0, hitKind: "flinch", spec: getSpec(), alive: true, img: null };
    const pic = m.pic; if (pic) bitmap(pic.path, 0, 0, pic.w, pic.h).then(b => { st.img = b; });
    const g = cv.getContext("2d"), W = cv.width, H = cv.height;
    const frame = () => { if (!st.alive) return; st.t++; if (st.hit > 0) st.hit = Math.max(0, st.hit - 1 / 18);
      g.clearRect(0, 0, W, H); floor(g, W, H);
      if (st.img) { const n = getRow() ? 3 : 1; for (let i = 0; i < n; i++) drawPosed(g, st.img, W, H, st, i, n); }
      else { g.fillStyle = "#6E7590"; g.font = "14px 'Alegreya Sans'"; g.textAlign = "center"; g.fillText(pic ? "Loading the picture…" : "No still picture: see Skeleton", W / 2, H / 2); }
      st.raf = requestAnimationFrame(frame); };
    st.raf = requestAnimationFrame(frame);
  }
  function floor(g, W, H) { const y = H * 0.86, gr = g.createLinearGradient(0, y - 40, 0, H); gr.addColorStop(0, "rgba(35,48,90,0)"); gr.addColorStop(1, "rgba(35,48,90,.10)"); g.fillStyle = gr; g.fillRect(0, y - 40, W, H - y + 40);
    g.strokeStyle = "rgba(35,48,90,.18)"; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  function drawPosed(g, img, W, H, st, i, n) {
    const P = MM.pose(st.spec, st.t, (i * 0.37) % 1, st.hit, st.hitKind), floorY = H * 0.86;
    const cw = W / n, cx = cw * (i + 0.5), s = Math.min((cw * 0.84) / img.width, (H * 0.74) / img.height, n > 1 ? 1.2 : 2);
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
    stopPlayer(); box.replaceChildren(h("p", { class: "muted mo-rigph" }, "Loading the player and the rig…"));
    try {
      await loadLibs();
      const read = async p => (await walk(S.project.src.handle, p)).getFile();
      const ske = JSON.parse(await (await read(r.ske)).text()), tex = JSON.parse(await (await read(r.texJson)).text());
      const im = new Image(), url = URL.createObjectURL(await read(r.texPng)); im.src = url; await im.decode();
      const fac = dragonBones.PixiFactory.factory;
      if (!fac.getDragonBonesData(r.key)) { fac.parseDragonBonesData(ske, r.key); fac.parseTextureAtlasData(tex, new PIXI.BaseTexture(im), r.key); }
      const arm = ske.armature[0], W = 400, H = 300;
      const app = new PIXI.Application({ width: W, height: H, transparent: true, antialias: true });
      const disp = fac.buildArmatureDisplay(arm.name, r.key);
      if (!disp) throw new Error("the armature " + arm.name + " didn't build");
      const bx = arm.aabb || { x: -100, y: -200, width: 200, height: 200 }, s = Math.min(W * 0.86 / bx.width, H * 0.82 / bx.height, 2);
      disp.scale.set(s); disp.x = W / 2 - (bx.x + bx.width / 2) * s; disp.y = H * 0.9 - (bx.y + bx.height) * s;
      app.stage.addChild(disp); box.replaceChildren(app.view); app.view.classList.add("mo-stage");
      player = { app, disp, url };
      const names = (arm.animation || []).map(x => x.name), idle = names.find(n => /^idle$/i.test(n)) || names.find(n => /idle/i.test(n)) || names[0];
      /* idles loop; an attack or a hit plays once, then the monster goes back to its idle */
      const go = n => { disp.animation.play(n, /idle/i.test(n) ? 0 : 1); anims.querySelectorAll(".chip").forEach(c => c.classList.toggle("on", c.textContent === n)); };
      app.ticker.add(() => { if (!disp.animation.isPlaying && idle) go(idle); });
      anims.replaceChildren(...(arm.animation || []).map(x => h("button", { class: "chip", onclick: () => go(x.name) }, x.name)));
      go(first || idle);
    } catch (e) { console.error(e); box.replaceChildren(h("p", { class: "mo-warn mo-rigph" }, "This rig didn't play: " + (e.message || e) + ". It may be saved for a newer DragonBones.")); }
  }
  function stopPlayer() { if (!player) return; try { player.disp.dispose && player.disp.dispose(); player.app.destroy(true); } catch (e) { /* gone */ } URL.revokeObjectURL(player.url); player = null; }

  /* ---------- files ---------- */
  function filesPanel(m) {
    const row = (label, x) => x ? h("div", { class: "mo-file" }, thumbCanvas({ pic: x }, 56), h("div", null, h("b", null, label), h("small", null, x.path.replace(/^dlc:/, "dlc/")), h("small", { class: "muted" }, (x.w ? x.w + "×" + x.h + " px · " : "") + kb(x.bytes)))) : null;
    const rows = [row("Front view (img/enemies)", m.front), row("Side view (img/sv_enemies)", m.sv), row("Batch version", m.batch), row("Batch front", m.batchFront),
      ...m.faces.map(x => row("Face", x)), ...m.portraits.map(x => row("Portrait", x)),
      ...m.rigs.map(r => r.texPng ? h("div", { class: "mo-file" }, h("span", { class: "mo-rigicon" }, "⟡"), h("div", null, h("b", null, "Skeleton " + r.key), h("small", null, r.ske + ", " + r.texJson + ", " + r.texPng), h("small", { class: "muted" }, (r.atlas ? "parts sheet " + r.atlas.join("×") + " · " : "") + (r.parts || 0) + " parts"))) : null)].filter(Boolean);
    const wrap = h("div", { class: "mo-files" }, ...rows);
    setTimeout(() => wrap.querySelectorAll("canvas.mo-thumb").forEach(c => c._load && c._load()), 0);
    return h("div", null, wrap, h("p", { class: "muted mo-fine" }, "Names and sizes come from your folders. Nothing is copied out of them."));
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
