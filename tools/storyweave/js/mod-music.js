/* RPG Weaver · Music library (our own studio code, 31 Dec 2026).
   Every music piece Nero may use (Steam DLC packs, the MV RTP, the game's own audio folder, packs bought elsewhere) in
   one list he can hear, name and give meaning to. The catalogue (names, packs, lengths, loop points, licences) and the
   first round of analysis come from data/music-data.js (metadata only, no audio). Audio is read at runtime from the
   RPGMaker folder Nero picks; nothing is copied or uploaded. Tempo, key, energy and tag suggestions are worked out in
   parallel Web Workers (js/mod-music-analyze.js). Suggestions are only suggestions: Nero's own names, meanings and tags
   live in this browser and in music/music-library.json in his story folder. */
(function () {
  const SW = window.SW, { h } = SW.dom, S = SW.state;
  const KINDS = { bgm: { label: "Music", one: "piece" }, me: { label: "Jingles", one: "jingle" }, bgs: { label: "Ambient", one: "loop" } };
  const LIB = "music:library", AN = "music:analysis", ROOT_KEY = "music-root";
  let sec, side, main, right, D = null, byId = {}, sel = null, q = "", tab = "bgm", packs = new Set(), tags = new Set(), status = "all", sort = "pack";
  let root = null, base = null, run = null, player = null, listEl = null, metaEl = null;
  /* rail icon: Lucide "music" (ISC, same set and licence as js/sw-icons.js) */
  if (SW.icons && !SW.icons.music) SW.icons.music = '<svg class="lucide lucide-music" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <path d="M9 18V5l12-2v13"/> <circle cx="6" cy="18" r="3"/> <circle cx="18" cy="16" r="3"/>';

  SW.module({ name: "music", label: "Music", key: "l", icon: "music", title: "Music library: listen, name and tag every piece", shape: "50% 50% 50% 8px",
    init(s) { sec = s; sec.classList.add("tk", "mu", "rwp", "rwp-mu");
      sec.append(side = h("aside", { class: "side" }), main = h("div", { class: "tk-main mu-main" }), right = h("aside", { class: "tk-right mu-right" }));
      SW.on((w, e) => { if (w === "escape") stop(); if (w === "key" && S.view === "music") onKey(e); if (w === "project" && S.view === "music") paintRight(); }); },
    show() { (D ? Promise.resolve() : boot()).then(paint); } });

  /* ---------- data ---------- */
  function loadScript(src) { return new Promise(res => { const s = h("script", { src }); s.onload = () => res(true); s.onerror = () => res(false); document.head.append(s); }); }
  async function boot() {
    if (!window.SW_MUSIC) await loadScript("data/music-data.js");
    const M = window.SW_MUSIC || { catalog: { packs: [], tracks: [] }, licences: { packs: {} }, analysis: {} };
    D = { packs: M.catalog.packs || [], tracks: M.catalog.tracks || [], licences: (M.licences && M.licences.packs) || {}, seed: M.analysis || {}, generated: M.catalog.generated };
    byId = Object.fromEntries(D.tracks.map(t => [t.id, t]));
    const kinds = Object.keys(KINDS).filter(k => D.tracks.some(t => t.kind === k)); if (kinds.length && !kinds.includes(tab)) tab = kinds[0];
    const served = SW.http && await SW.http.ready && SW.http.roots.rpgmaker;
    const saved = served || await SW.idb.get(ROOT_KEY).catch(() => null); if (saved) root = saved;
    if (/^https?:$/.test(location.protocol)) base = new URL(SW.store.get("music:base", "../../RPGMaker/"), location.href).href;
  }
  const lib = () => SW.store.get(LIB, {});
  const entry = id => lib()[id] || {};
  function setEntry(id, fn) { const l = lib(), e = l[id] || {}; fn(e); e.updated = new Date().toISOString(); l[id] = e; SW.store.set(LIB, l); }
  const analysisAll = () => SW.store.get(AN, {});
  function analysis(id) { const a = analysisAll()[id]; return a || D.seed[id] || null; }
  const packOf = id => D.packs.find(p => p.id === id) || { id, name: id };
  const shownName = t => (entry(t.id).name || "").trim();
  function tagsOf(t) { const e = entry(t.id), a = analysis(t.id), own = e.tags || [], drop = new Set(e.dropped || []);
    const sug = ((a && a.suggestion && a.suggestion.tags) || []).concat((a && a.suggestion && a.suggestion.mood) || []).filter((x, i, l) => l.indexOf(x) === i && !own.includes(x) && !drop.has(x));
    return { own, sug, why: (a && a.suggestion && a.suggestion.why) || {} }; }
  const unclear = t => { const l = D.licences[t.pack]; return !l || l.commercialUse !== "yes"; };
  const fmt = s => s == null ? "–" : Math.floor(s / 60) + ":" + String(Math.round(s % 60)).padStart(2, "0");

  /* ---------- reading audio: the RPGMaker folder Nero picked, or the local server while testing ---------- */
  let fileMap = null; /* browsers without folder handles: the folder's files, keyed by path inside it */
  function pickByInput() { return new Promise(res => { const inp = h("input", { type: "file", webkitdirectory: true, multiple: true, onchange: () => {
    const l = [...inp.files].filter(f => /\.(ogg|m4a|wav)$/i.test(f.name)); if (!l.length) return res(false);
    fileMap = {}; l.forEach(f => { const p = (f.webkitRelativePath || f.name).split("/"); fileMap[p.slice(1).join("/")] = f; fileMap["@" + p.join("/")] = f; });
    SW.toast("Music folder: " + l.length + " audio files (pick it again after a reload)"); paint(); res(true); } }); inp.click(); }); }
  async function pickRoot() {
    if (!window.showDirectoryPicker) return pickByInput();
    try { const d = await showDirectoryPicker({ id: "rpgweaver-music", mode: "read" }); root = d; await SW.idb.put(ROOT_KEY, d); SW.toast("Music folder: " + d.name); paint(); return true; }
    catch (e) { if (e.name !== "AbortError") SW.toast(e.message); return false; }
  }
  async function rootOk(ask) { if (!root) return false; if ((await root.queryPermission({ mode: "read" })) === "granted") return true; return ask && (await root.requestPermission({ mode: "read" })) === "granted"; }
  async function fileOf(rel) { /* rel is relative to the RPGMaker folder; tolerate Nero picking dlc/ itself or the folder above */
    const parts = rel.split("/"); let tries = [parts]; if (root && root.name === parts[0]) tries.unshift(parts.slice(1));
    if (root && root.name !== "RPGMaker") tries.push(["RPGMaker"].concat(parts));
    for (const p of tries) { try { let d = root; for (let i = 0; i < p.length - 1; i++) d = await d.getDirectoryHandle(p[i]); return await (await d.getFileHandle(p[p.length - 1])).getFile(); } catch (e) { /* next */ } }
    return null;
  }
  async function blobOf(t, ask) {
    const files = (t.files || []).filter(f => /\.(ogg|m4a|wav)$/i.test(f));
    if (fileMap) for (const f of files) { const b = fileMap[f] || fileMap["@" + f] || fileMap[f.split("/").slice(1).join("/")] || fileMap["@RPGMaker/" + f]; if (b) return b; }
    if (await rootOk(ask)) for (const f of files) { const b = await fileOf(f); if (b) return b; }
    if (base) for (const f of files) { try { const r = await fetch(base + f.split("/").map(encodeURIComponent).join("/")); if (r.ok) return await r.blob(); } catch (e) { /* next */ } }
    return null;
  }

  /* ---------- listening: loops like the game does (jumps back to the loop start) ---------- */
  function stop() { if (!player) return; const el = player.audio; el.pause(); cancelAnimationFrame(player.raf); URL.revokeObjectURL(player.url); player = null; if (SW.audio) SW.audio.release(el); paintPlaying(); }
  async function play(t, at) {
    if (player && player.id === t.id && at == null) { player.audio.paused ? player.audio.play() : player.audio.pause(); paintPlaying(); return; }
    stop(); const b = await blobOf(t, true);
    if (!b) { SW.toast(root || base || fileMap ? "Couldn't find " + t.name + " in the music folder." : "Pick your RPGMaker folder first, so I can play the music."); if (!root && !base && !fileMap) pickRoot(); return; }
    const url = URL.createObjectURL(b), a = new Audio(url); a.volume = SW.store.get("music:vol", 70) / 100;
    player = { id: t.id, audio: a, url, raf: 0, loops: 0 };
    a.onended = () => { if (player && player.id === t.id && t.loop) { a.currentTime = t.loop.start; a.play(); } else stop(); };
    a.onloadedmetadata = () => { if (at != null) a.currentTime = Math.max(0, Math.min(at, a.duration - 0.2)); };
    try { await a.play(); } catch (e) { SW.toast("Couldn't play " + t.name + ": " + e.message); stop(); return; }
    if (SW.audio) { SW.audio.claim(a, t.name, stop); a.onpause = a.onplay = () => { SW.emit("music", t.name); paintPlaying(); }; }
    const tick = () => { if (!player || player.audio !== a) return;
      if (t.loop && t.loop.length > 1 && a.currentTime >= t.loop.start + t.loop.length) { a.currentTime = t.loop.start + (a.currentTime - t.loop.start - t.loop.length); player.loops++; }
      paintScrub(); player.raf = requestAnimationFrame(tick); };
    player.raf = requestAnimationFrame(tick); paintPlaying();
  }
  const playing = id => player && player.id === id && !player.audio.paused;
  function paintPlaying() { document.querySelectorAll(".mu-play").forEach(b => { const on = playing(b.dataset.id); b.classList.toggle("on", on); b.textContent = on ? "❚❚" : "▶"; }); paintScrub(); }
  function paintScrub() { const bar = right && right.querySelector(".mu-scrub"); if (!bar) return; const t = byId[bar.dataset.id], dur = t.duration || 1;
    const cur = player && player.id === t.id ? player.audio.currentTime : 0; bar.querySelector(".mu-head").style.left = (cur / dur * 100) + "%";
    const lbl = right.querySelector(".mu-time"); if (lbl) lbl.textContent = fmt(cur) + " / " + fmt(dur) + (player && player.id === t.id && player.loops ? " · looped " + player.loops + "×" : ""); }
  const playBtn = t => h("button", { class: "mu-play" + (playing(t.id) ? " on" : ""), "data-id": t.id, title: "Listen (Space)", onclick: e => { e.stopPropagation(); select(t.id, true); play(t); } }, playing(t.id) ? "❚❚" : "▶");

  /* ---------- analysing: decode here, number-crunch in parallel workers ---------- */
  function workers() { const A = SW.musicAnalyze; if (!A) return null; const n = Math.max(1, Math.min(8, (navigator.hardwareConcurrency || 4) - 1));
    const url = URL.createObjectURL(new Blob([A.workerSource()], { type: "text/javascript" })); return Array.from({ length: n }, () => new Worker(url)); }
  async function analyseAll(ids) {
    if (run) { run.cancel = true; return; }
    if (!SW.musicAnalyze) { SW.toast("The analysis part is missing (js/mod-music-analyze.js)."); return; }
    if (!fileMap && !(await rootOk(true)) && !base) { if (!(await pickRoot())) return; }
    const todo = (ids || D.tracks.filter(t => !analysisAll()[t.id] && !D.seed[t.id]).map(t => t.id)).slice();
    if (!todo.length) { SW.toast("Everything is analysed already. Shift-click to analyse again."); return; }
    const pool = workers(), total = todo.length, ctx = new OfflineAudioContext(1, 1, 22050), pending = new Map();
    run = { done: 0, total, threads: pool.length, cancel: false, failed: 0 }; paintMeta();
    pool.forEach(w => w.onmessage = ev => { const m = ev.data, p = pending.get(m.id); if (!p) return; pending.delete(m.id); p(m); });
    let seq = 0; const job = (w, msg) => new Promise(res => { const id = msg.id = ++seq + ":" + msg.track; pending.set(id, res); w.postMessage(msg, [msg.samples.buffer]); });
    async function lane(w) {
      while (todo.length && !run.cancel) { const t = byId[todo.shift()];
        try { const b = await blobOf(t); if (!b) throw new Error("file not found");
          const buf = await ctx.decodeAudioData(await b.arrayBuffer()), sr = buf.sampleRate, from = t.loop && t.loop.length > 8 ? t.loop.start : 0;
          const len = Math.min(buf.length - Math.floor(from * sr), Math.floor(90 * sr)), mono = new Float32Array(Math.max(0, len));
          for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c), o = Math.floor(from * sr); for (let i = 0; i < len; i++) mono[i] += d[o + i] / buf.numberOfChannels; }
          const m = await job(w, { track: t.id, samples: mono, sampleRate: sr, kind: t.kind, loop: t.loop, track: { name: t.name, kind: t.kind, fileTags: t.fileTags || {}, aliases: t.aliases || [] } });
          if (m.error) throw new Error(m.error);
          const all = analysisAll(); all[t.id] = { features: m.features, suggestion: m.suggestion, at: Date.now() }; SW.store.set(AN, all);
        } catch (e) { run.failed++; console.warn("music analysis", t.id, e); }
        run.done++; if (run.done % 4 === 0 || !todo.length) { paintMeta(); paintList(); }
      }
    }
    await Promise.all(pool.map(lane)); pool.forEach(w => w.terminate());
    const r = run; run = null; paint(); SW.toast(r.cancel ? "Stopped after " + r.done + " pieces." : "Analysed " + (r.done - r.failed) + " pieces with " + r.threads + " threads" + (r.failed ? " (" + r.failed + " failed)" : "") + ".");
  }

  /* ---------- filtering ---------- */
  function visible() {
    const ql = q.trim().toLowerCase();
    let l = D.tracks.filter(t => t.kind === tab && (!packs.size || packs.has(t.pack)));
    if (status === "unnamed") l = l.filter(t => !shownName(t)); else if (status === "named") l = l.filter(t => shownName(t));
    else if (status === "starred") l = l.filter(t => entry(t.id).star); else if (status === "ingame") l = l.filter(t => t.inGame); else if (status === "unclear") l = l.filter(t => unclear(t));
    if (tags.size) l = l.filter(t => { const g = tagsOf(t); return [...tags].every(x => g.own.includes(x) || g.sug.includes(x)); });
    if (ql) l = l.filter(t => { const e = entry(t.id), g = tagsOf(t), a = analysis(t.id);
      return [t.name, e.name, e.meaning, e.theme, packOf(t.pack).name, a && a.features && a.features.key].concat(g.own, g.sug).some(x => x && String(x).toLowerCase().includes(ql)); });
    const f = (t, k) => { const a = analysis(t.id); return a && a.features ? a.features[k] || 0 : 0; };
    const by = { pack: (a, b) => (a.pack + a.name).localeCompare(b.pack + b.name), name: (a, b) => (shownName(a) || "~" + a.name).localeCompare(shownName(b) || "~" + b.name),
      length: (a, b) => (b.duration || 0) - (a.duration || 0), tempo: (a, b) => f(b, "bpm") - f(a, "bpm"), energy: (a, b) => f(b, "energy") - f(a, "energy"),
      recent: (a, b) => (entry(b.id).updated || "").localeCompare(entry(a.id).updated || "") }[sort];
    return l.sort(by);
  }

  function paint() { if (!D) return; paintSide(); paintMain(); paintRight(); }

  /* ---------- left: what to show ---------- */
  function paintSide() {
    const inTab = D.tracks.filter(t => t.kind === tab), count = {}; inTab.forEach(t => { count[t.pack] = (count[t.pack] || 0) + 1; });
    const tagCount = {}; inTab.forEach(t => { const g = tagsOf(t); g.own.concat(g.sug).forEach(x => { tagCount[x] = (tagCount[x] || 0) + 1; }); });
    const named = inTab.filter(t => shownName(t)).length;
    side.replaceChildren(h("div", { class: "head" }, h("h2", null, "Music library"),
        h("p", { class: "muted", style: { margin: "4px 0 8px", fontSize: "13px" } }, named + " of " + inTab.length + " " + KINDS[tab].label.toLowerCase() + " named. Give each piece your own name and what it means for the story."),
        h("div", { class: "tk-tabs" }, ...Object.keys(KINDS).map(k => h("button", { class: "chip" + (k === tab ? " on" : ""), onclick: () => { tab = k; packs.clear(); tags.clear(); paint(); } }, KINDS[k].label, h("small", null, " " + D.tracks.filter(t => t.kind === k).length)))),
        h("input", { class: "field mu-q", placeholder: "Find a name, meaning, tag, key…", value: q, style: { width: "100%" }, oninput: e => { q = e.target.value; paintList(); } })),
      h("div", { class: "scroll" },
        h("div", { class: "sideh" }, "Show"),
        h("div", { class: "tk-chips" }, ...[["all", "All"], ["unnamed", "Not named yet"], ["named", "Named"], ["starred", "★ Starred"], ["ingame", "In the game"], ["unclear", "Licence unclear"]].map(([k, l]) => h("button", { class: "chip" + (status === k ? " on" : ""), onclick: () => { status = k; paint(); } }, l))),
        h("div", { class: "sideh" }, "Packs"),
        h("div", { class: "mu-packs" }, ...D.packs.filter(p => count[p.id]).map(p => { const lic = D.licences[p.id];
          return h("label", { class: "mu-pack" + (packs.has(p.id) ? " on" : ""), title: lic ? lic.summary : "Licence not recorded yet" },
            h("input", { type: "checkbox", checked: packs.has(p.id), onchange: e => { e.target.checked ? packs.add(p.id) : packs.delete(p.id); paint(); } }),
            h("span", null, p.name), h("small", null, String(count[p.id]))); })),
        h("div", { class: "sideh" }, "Tags"),
        Object.keys(tagCount).length ? h("div", { class: "tk-chips" }, ...Object.keys(tagCount).sort((a, b) => tagCount[b] - tagCount[a] || a.localeCompare(b)).slice(0, 60).map(x =>
          h("button", { class: "chip mu-tag" + (tags.has(x) ? " on" : ""), onclick: () => { tags.has(x) ? tags.delete(x) : tags.add(x); paint(); } }, x, h("small", null, " " + tagCount[x]))))
          : h("p", { class: "muted", style: { fontSize: "13px" } }, "No tags yet. Run “Analyse” for suggestions, or add your own on a piece."),
        packs.size || tags.size || status !== "all" || q ? h("button", { class: "btn small ghost", style: { marginTop: "12px" }, onclick: () => { packs.clear(); tags.clear(); status = "all"; q = ""; paint(); } }, "Clear filters") : null));
  }

  /* ---------- middle: the list ---------- */
  function paintMain() {
    main.replaceChildren(metaEl = h("div", { class: "panel mu-bar" }), listEl = h("div", { class: "mu-list" }));
    paintMeta(); paintList();
  }
  function paintMeta() { if (!metaEl) return;
    const done = D.tracks.filter(t => analysis(t.id)).length, srcTxt = root ? "Music folder: " + root.name : fileMap ? "Music folder picked" : base ? "Playing from the local test server" : "No music folder picked yet";
    metaEl.replaceChildren(
      h("div", { class: "tk-row", style: { flex: 1 } },
        h("button", { class: "btn small" + (root || base || fileMap ? " ghost" : " solid"), onclick: pickRoot, title: "Pick C:\\Users\\danie\\Desktop\\Claude\\RPGMaker (or the folder that holds dlc). Only read, never changed." }, root ? "Change music folder" : "Pick music folder"),
        h("span", { class: "muted" }, srcTxt),
        h("span", { class: "mu-grow" }),
        run ? h("span", { class: "mu-run" }, h("i", { style: { width: Math.round(run.done / run.total * 100) + "%" } }), h("b", null, "Analysing " + run.done + " / " + run.total + " · " + run.threads + " threads")) : h("span", { class: "muted" }, done + " of " + D.tracks.length + " analysed"),
        h("button", { class: "btn small", onclick: e => analyseAll(e.shiftKey ? visible().map(t => t.id) : null), title: "Work out tempo, key, energy and tag ideas for pieces not done yet. Shift-click: redo the pieces in the list." }, run ? "Stop" : "Analyse"),
        h("select", { class: "field", title: "Sort", onchange: e => { sort = e.target.value; paintList(); } }, ...[["pack", "Pack, then file"], ["name", "My name"], ["length", "Longest first"], ["tempo", "Fastest first"], ["energy", "Most energetic first"], ["recent", "Recently edited"]].map(([v, l]) => h("option", { value: v, selected: sort === v }, l))),
        h("button", { class: "btn small ghost", onclick: saveLib, title: "Write your names, meanings and tags to music/music-library.json in your story folder" }, "Save"),
        h("button", { class: "btn small ghost", onclick: loadLib, title: "Read a music-library.json back in (merges, newer edits win)" }, "Load")));
  }
  function arcBars(a) { const arc = a && a.features && a.features.arc; if (!arc) return h("span", { class: "mu-arc empty" }); return h("span", { class: "mu-arc" }, ...arc.map(v => h("i", { style: { height: Math.max(8, Math.round(v * 100)) + "%" } }))); }
  function paintList() { if (!listEl) return;
    const l = visible();
    listEl.replaceChildren(...l.map(t => { const e = entry(t.id), a = analysis(t.id), f = a && a.features, g = tagsOf(t), nm = shownName(t);
      return h("div", { class: "mu-row" + (sel === t.id ? " sel" : ""), "data-id": t.id, onclick: () => select(t.id) },
        playBtn(t), arcBars(a),
        h("div", { class: "mu-names" }, h("b", { class: nm ? "" : "unnamed" }, nm || t.name), h("small", null, (nm ? t.name + " · " : "") + packOf(t.pack).name + (t.inGame ? " · in the game" : "")),
          e.meaning ? h("span", { class: "mu-mean" }, e.meaning) : null),
        h("div", { class: "mu-facts" }, unclear(t) ? h("span", { class: "mu-warn", title: "The licence for this piece is unclear: see Where it comes from" }, "licence?") : null, h("span", null, fmt(t.duration)), t.loop ? h("span", { class: "mu-loop", title: "Loops from " + fmt(t.loop.start) }, "↻") : null,
          f && f.bpm ? h("span", null, Math.round(f.bpm) + " bpm") : null, f && f.key ? h("span", null, f.key) : null),
        h("div", { class: "mu-tags" }, e.star ? h("span", { class: "mu-star" }, "★") : null, ...g.own.slice(0, 5).map(x => h("span", { class: "chip own" }, x)), ...g.sug.slice(0, Math.max(0, 4 - g.own.length)).map(x => h("span", { class: "chip sug", title: "Suggested: " + (g.why[x] || "") }, x)))); }),
      !l.length ? h("p", { class: "empty" }, D.tracks.length ? "Nothing matches. Clear a filter on the left." : "No catalogue yet: data/music-data.js is missing. Run tools/music_scan.py.") : null);
  }
  function select(id, quiet) { sel = id; listEl && listEl.querySelectorAll(".mu-row").forEach(r => r.classList.toggle("sel", r.dataset.id === id)); paintRight(); if (!quiet) { const r = listEl && listEl.querySelector(".mu-row.sel"); if (r) r.scrollIntoView({ block: "nearest" }); } }

  /* ---------- right: one piece, Nero's words ---------- */
  function paintRight() {
    const t = byId[sel];
    if (!t) { right.replaceChildren(h("div", { class: "panel tk-group" }, h("h3", null, "Pick a piece"), h("p", { class: "muted" }, "Click a row to name it, write what it means and sort its tags. ▶ plays it, looping where the game would."),
      h("p", { class: "muted", style: { fontSize: "13px" } }, "Space plays or pauses, ↑ ↓ move through the list."))); return; }
    const e = entry(t.id), a = analysis(t.id), f = a && a.features, g = tagsOf(t), lic = D.licences[t.pack], p = packOf(t.pack), dur = t.duration || 1;
    const save = (k, v) => { setEntry(t.id, x => { x[k] = v; }); paintSide(); paintList(); };
    const actors = S.project ? (S.project.files.Actors || []).filter(x => x && x.name).map(x => x.name) : [], maps = S.project ? S.project.maps.map(m => m.name) : [];
    const scrub = h("div", { class: "mu-scrub", "data-id": t.id, onclick: ev => { const r = scrub.getBoundingClientRect(); play(t, (ev.clientX - r.left) / r.width * dur); } },
      t.loop ? h("i", { class: "mu-loopband", style: { left: (t.loop.start / dur * 100) + "%", width: (t.loop.length / dur * 100) + "%" }, title: "The part that repeats" }) : null,
      f && f.arc ? h("span", { class: "mu-wave" }, ...f.arc.map(v => h("i", { style: { height: Math.max(6, Math.round(v * 100)) + "%" } }))) : null, h("b", { class: "mu-head" }));
    const addTag = inp => { const v = inp.value.trim().toLowerCase(); if (!v) return; setEntry(t.id, x => { x.tags = (x.tags || []).filter(y => y !== v).concat(v); x.dropped = (x.dropped || []).filter(y => y !== v); }); inp.value = ""; paint(); };
    right.replaceChildren(
      h("div", { class: "panel tk-group mu-card" },
        h("div", { class: "tk-row" }, playBtn(t), h("span", { class: "mu-time muted" }, fmt(0) + " / " + fmt(dur)), h("span", { class: "mu-grow" }),
          h("button", { class: "mu-starb" + (e.star ? " on" : ""), title: "Star it", onclick: () => { save("star", !e.star); paintRight(); } }, e.star ? "★" : "☆")),
        scrub,
        t.loop ? h("div", { class: "tk-row", style: { marginTop: "6px" } }, h("button", { class: "btn small ghost", onclick: () => play(t, t.loop.start + t.loop.length - 4), title: "Plays the last 4 seconds before it loops, so you hear the seam" }, "Hear the loop point"),
          h("span", { class: "muted", style: { fontSize: "12px" } }, "repeats " + fmt(t.loop.start) + " to " + fmt(t.loop.start + t.loop.length))) : h("p", { class: "muted", style: { fontSize: "12px", margin: "6px 0 0" } }, t.kind === "me" ? "A jingle: plays once." : "No loop points in the file: the game repeats it from the start."),
        h("label", { class: "tk-f", style: { marginTop: "12px" } }, h("span", null, "My name for it"), h("input", { class: "field mu-name", value: e.name || "", placeholder: "Name it…", onchange: ev => save("name", ev.target.value) })),
        h("label", { class: "tk-f", style: { marginTop: "8px" } }, h("span", null, "What it means"), h("textarea", { class: "field mu-meaning", rows: 4, placeholder: "e.g. Leaves of the Four-Leaf village: home, before anything breaks", onchange: ev => save("meaning", ev.target.value) }, e.meaning || "")),
        h("label", { class: "tk-f", style: { marginTop: "8px" } }, h("span", null, "Theme of (a character, place or story beat)"), h("input", { class: "field", list: "mu-themes", value: e.theme || "", placeholder: actors[0] ? "e.g. " + actors[0] : "e.g. the gacha machine", onchange: ev => save("theme", ev.target.value) }),
          h("datalist", { id: "mu-themes" }, ...actors.concat(maps).map(x => h("option", { value: x }))))),
      h("div", { class: "panel tk-group" }, h("h3", null, "Tags"),
        g.own.length ? h("div", { class: "tk-chips" }, ...g.own.map(x => h("span", { class: "chip own" }, x, h("button", { class: "tk-x", title: "Remove", onclick: () => { setEntry(t.id, y => { y.tags = (y.tags || []).filter(z => z !== x); }); paint(); } }, "×")))) : h("p", { class: "muted", style: { fontSize: "13px", margin: 0 } }, "None of your own yet."),
        g.sug.length ? h("div", null, h("h4", null, "Suggested"), h("div", { class: "tk-chips" }, ...g.sug.map(x => h("span", { class: "chip sug", title: g.why[x] || "" }, h("button", { class: "mu-acc", title: "Keep: " + (g.why[x] || ""), onclick: () => { setEntry(t.id, y => { y.tags = (y.tags || []).concat(x); }); paint(); } }, "+ " + x),
            h("button", { class: "tk-x", title: "Not this one", onclick: () => { setEntry(t.id, y => { y.dropped = (y.dropped || []).concat(x); }); paint(); } }, "×")))),
          h("button", { class: "btn small ghost", style: { marginTop: "6px" }, onclick: () => { setEntry(t.id, y => { y.tags = (y.tags || []).concat(g.sug); }); paint(); } }, "Keep all suggestions")) : null,
        h("div", { class: "tk-row", style: { marginTop: "8px" } }, h("input", { class: "field", style: { flex: 1 }, placeholder: "Add a tag…", list: "mu-alltags", onkeydown: ev => { if (ev.key === "Enter") addTag(ev.target); } }),
          h("datalist", { id: "mu-alltags" }, ...allOwnTags().map(x => h("option", { value: x }))))),
      h("div", { class: "panel tk-group" }, h("h3", null, "What the analysis heard"),
        f ? h("div", { class: "mu-facts2" }, fact("Tempo", f.bpm ? Math.round(f.bpm) + " bpm" + (f.bpmConfidence < .35 ? " (unsure)" : "") : "no steady beat"), fact("Key", f.key ? f.key + (f.keyConfidence < .2 ? " (unsure)" : "") : "–"),
            meter("Energy", f.energy), meter("Brightness", f.brightness), meter("Busy", f.density), meter("Swells", f.dynamics), fact("Loudness", f.loudness != null ? Math.round(f.loudness) + " dB" : "–"))
          : h("p", { class: "muted", style: { margin: 0 } }, "Not analysed yet. Press “Analyse” above."),
        f ? h("button", { class: "btn small ghost", style: { marginTop: "6px" }, onclick: () => analyseAll([t.id]) }, "Analyse again") : null),
      h("div", { class: "panel tk-group" }, h("h3", null, "Where it comes from"),
        fact("Pack", p.name), fact("File", t.name + (t.files && t.files[0] ? "." + t.files[0].split(".").pop() : "")), fact("Length", fmt(t.duration)),
        t.alsoIn && t.alsoIn.length ? fact("Also in", t.alsoIn.map(x => packOf(x).name).join(", ")) : null, t.inGame ? fact("In the game", "yes, in Contrary Quest's audio folder") : null,
        t.fileTags && (t.fileTags.title || t.fileTags.artist) ? fact("File says", [t.fileTags.title, t.fileTags.artist].filter(Boolean).join(" · ")) : null,
        h("h4", null, "Licence"), lic ? h("div", { class: "mu-lic" }, h("p", null, lic.summary), h("div", { class: "tk-chips" },
            h("span", { class: "chip" }, "Commercial: " + lic.commercialUse), lic.credit ? h("span", { class: "chip", title: lic.credit }, "Credit: " + (/^required/i.test(lic.credit) ? "required" : /not required/i.test(lic.credit) ? "not needed" : "see terms")) : null),
            lic.engines ? h("p", { class: "muted", style: { fontSize: "12px" } }, "Engines: " + lic.engines) : null, (lic.eulaFiles || []).length ? h("p", { class: "muted", style: { fontSize: "12px" } }, "Terms: RPGMaker/" + lic.eulaFiles[0]) : null)
          : h("p", { class: "muted", style: { fontSize: "13px" } }, "Not recorded for this pack yet.")));
    paintScrub();
  }
  const fact = (k, v) => h("div", { class: "mu-fact" }, h("span", null, k), h("b", null, v));
  const meter = (k, v) => h("div", { class: "mu-fact" }, h("span", null, k), h("span", { class: "tk-bar mu-meter" }, h("i", { style: { width: Math.round((v || 0) * 100) + "%" } })));
  function allOwnTags() { const s = new Set(); Object.values(lib()).forEach(e => (e.tags || []).forEach(x => s.add(x))); return [...s].sort(); }

  /* ---------- keys ---------- */
  function onKey(e) { if (!D) return; const l = visible(), i = l.findIndex(t => t.id === sel);
    if (e.key === " ") { e.preventDefault(); const t = byId[sel] || l[0]; if (t) { if (!sel) select(t.id); play(t); } }
    else if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); const n = l[Math.max(0, Math.min(l.length - 1, i + (e.key === "ArrowDown" ? 1 : -1)))]; if (n) { select(n.id); if (player) play(n); } } }

  /* ---------- Nero's library file ---------- */
  async function saveLib() {
    const out = { version: 1, saved: new Date().toISOString(), note: "RPG Weaver music library: Nero's names, meanings and tags. Track ids are <pack>/<kind>/<file name>.", tracks: lib() };
    try { const w = await SW.writeStoryFile("music/music-library.json", JSON.stringify(out, null, 2)); SW.toast(w === "downloaded" ? "Saved to your downloads" : "Saved: " + w); } catch (e) { SW.toast("Could not save: " + e.message); }
  }
  function loadLib() {
    const inp = h("input", { type: "file", accept: ".json,application/json", onchange: async () => { const f = inp.files[0]; if (!f) return;
      try { const j = JSON.parse(await f.text()), inc = j.tracks || j, l = lib(); let n = 0;
        Object.keys(inc).forEach(id => { const a = l[id], b = inc[id]; if (!a || (b.updated || "") > (a.updated || "")) { l[id] = b; n++; } });
        SW.store.set(LIB, l); paint(); SW.toast("Read " + n + " pieces from " + f.name); } catch (e) { SW.toast("That file isn't a music library: " + e.message); } } });
    inp.click();
  }
  SW.music = { tracks: () => D ? D.tracks : [], entry, analysis, play: id => byId[id] && play(byId[id]), stop };
})();
