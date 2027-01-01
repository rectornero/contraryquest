/* TZERØ StoryWeave · Sound placer (our own studio code, 30 Dec 2026).
   The audio folder as a library you can hear; drag music onto a map to make it the map's music (kept aside in
   SW.edit until Write to the game); drag a background sound or a sound onto a tile to place an ambient spot with a
   reach and a story-step range (StoryWeave's own sounds.json for the story runner). Every sound the game already
   plays shows on the map and in one list, with gentle notes (missing files, silent maps, very loud). */
(function () {
  const SW = window.SW, { h } = SW.dom, S = SW.state, A = SW.soundm;
  let sec, side, main, right, tab = "bgm", q = "", mapId = null, sel = null, library = null, libSource = "", playing = null, tile = 32;
  const key = () => "sounds:" + (S.project ? S.project.title : "");
  const placed = () => SW.store.get(key(), []);
  const savePlaced = l => { SW.store.set(key(), l); paint(); };

  SW.module({ name: "sound", label: "Sound", key: "u", title: "Sound placer: music and sounds on maps", shape: "50% 50% 12px 50%",
    init(s) { sec = s; sec.classList.add("tk", "rwp", "rwp-snd"); sec.append(side = h("aside", { class: "side" }), main = h("div", { class: "tk-main" }), right = h("aside", { class: "tk-right" }));
      SW.on(w => { if (w === "project") { library = null; mapId = null; sel = null; stop(); } if ((w === "edit" || w === "step") && S.view === "sound") paint(); if (w === "escape") stop(); }); },
    show() { if (!library) loadLibrary().then(paint); else paint(); } });

  function mapsRaw() { return S.project.maps.map(m => ({ id: m.id, name: m.name, raw: SW.edit.get("Map", m.id) || m.raw || {} })); }
  function allCues() { const f = S.project.files; return A.cues(mapsRaw(), { System: SW.edit.get("System", 0) || f.System, CommonEvents: SW.edit.list("CommonEvents"), Troops: SW.edit.list("Troops") }); }

  /* the audio folder: real file names when the folder can be listed, the demo's names, else names found in the game */
  async function loadLibrary() {
    const p = S.project; library = null; libSource = "";
    if (p.src.kind === "demo") { library = JSON.parse(JSON.stringify(SW.demo.audio || {})); libSource = "demo"; return; }
    if (p.src.handle) { try { const audio = await p.src.handle.getDirectoryHandle("audio"); library = {};
      for (const k of Object.keys(A.KINDS)) { library[k] = []; try { const d = await audio.getDirectoryHandle(k); for await (const [name, hd] of d.entries()) if (hd.kind === "file" && /\.(ogg|m4a)$/i.test(name)) library[k].push(name.replace(/\.(ogg|m4a)$/i, "")); } catch (e) { /* no folder */ } library[k] = [...new Set(library[k])].sort(); }
      libSource = "folder"; return; } catch (e) { library = null; } }
    libSource = "game";
  }
  function libList(kind) { if (library) return library[kind] || []; const s = new Set(); allCues().forEach(c => { if (c.kind === kind && c.name) s.add(c.name); }); placed().forEach(c => { if (c.kind === kind) s.add(c.name); }); return [...s].sort(); }

  /* ---------- listening ---------- */
  function stop() { if (playing) { try { playing.stop(); } catch (e) { /* done */ } playing = null; document.querySelectorAll(".tk-play.on").forEach(b => { b.classList.remove("on"); b.textContent = "▶"; }); } }
  async function play(kind, name, volume, pitch, btn) {
    const same = playing && playing.id === kind + "/" + name; stop(); if (same) return;
    const p = S.project, vol = (volume == null ? 90 : volume) / 100, rate = (pitch == null ? 100 : pitch) / 100;
    if (p.src.handle) {
      for (const ext of [".ogg", ".m4a"]) { try { const fh = await walk(p.src.handle, "audio/" + kind + "/" + name + ext); const url = URL.createObjectURL(await fh.getFile()); const a = new Audio(url);
        a.volume = Math.min(1, vol); a.preservesPitch = false; a.playbackRate = rate; await a.play(); playing = { id: kind + "/" + name, stop: () => { a.pause(); URL.revokeObjectURL(url); } }; mark(btn); a.onended = () => stop(); return; } catch (e) { /* try the next */ } }
      SW.toast("Couldn't play " + name + " (no audio/" + kind + "/" + name + ".ogg or .m4a)"); return;
    }
    /* demo and file lists: a soft made-up tune so the button does something */
    const ctx = new (window.AudioContext || window.webkitAudioContext)(), g = ctx.createGain(); g.gain.value = 0.08 * vol; g.connect(ctx.destination);
    let n = 0; for (const c of name) n = (n * 31 + c.charCodeAt(0)) >>> 0; const scale = [0, 2, 4, 7, 9, 12, 14], base = kind === "se" ? 660 : kind === "me" ? 523 : 330;
    const len = kind === "se" ? 2 : kind === "me" ? 5 : 8, t0 = ctx.currentTime;
    for (let i = 0; i < len; i++) { const o = ctx.createOscillator(); o.type = kind === "bgs" ? "triangle" : "sine"; o.frequency.value = base * rate * Math.pow(2, scale[(n >> (i * 3)) % 7] / 12); o.connect(g); o.start(t0 + i * 0.22); o.stop(t0 + i * 0.22 + 0.2); }
    const tm = setTimeout(stop, len * 220 + 100); playing = { id: kind + "/" + name, stop: () => { clearTimeout(tm); ctx.close(); } }; mark(btn);
  }
  function mark(btn) { if (btn) { btn.classList.add("on"); btn.textContent = "■"; } }
  async function walk(dir, path) { const parts = path.split("/"); let d = dir; for (let i = 0; i < parts.length - 1; i++) d = await d.getDirectoryHandle(parts[i]); return d.getFileHandle(parts[parts.length - 1]); }
  const playBtn = (kind, name, vol, pitch) => { const b = h("button", { class: "tk-play", title: "Listen", onclick: e => { e.stopPropagation(); play(kind, name, vol, pitch, b); } }, "▶"); return b; };

  function paint() { if (!S.project) return; if (mapId == null || !S.project.byId[mapId]) mapId = (S.project.maps.find(m => m.events.length) || S.project.maps[0] || {}).id; paintSide(); paintMain(); paintRight(); }

  /* ---------- left: the library ---------- */
  function paintSide() {
    const use = A.usage(allCues(), placed(), library), list = libList(tab).filter(n => !q || n.toLowerCase().includes(q));
    side.replaceChildren(h("div", { class: "head" }, h("h2", null, "Sound"),
        h("p", { class: "muted", style: { margin: "4px 0 8px", fontSize: "13px" } }, "Drag music onto the map to make it the map's music. Drag a background sound or a sound onto a tile to place it there."),
        h("div", { class: "tk-tabs" }, ...Object.keys(A.KINDS).map(k => h("button", { class: "chip" + (k === tab ? " on" : ""), onclick: () => { tab = k; paintSide(); } }, A.KINDS[k].label, h("small", null, " " + libList(k).length)))),
        h("input", { class: "field", placeholder: "Find a sound…", value: q, style: { width: "100%" }, oninput: e => { q = e.target.value.toLowerCase(); paintSide(); } })),
      h("div", { class: "scroll" }, h("div", { class: "tk-lib" }, ...list.map(n => { const uses = use.uses[tab][n] || 0, miss = use.missing.some(m => m.kind === tab && m.name === n);
          return h("div", { class: "tk-snd", draggable: true, ondragstart: e => { e.dataTransfer.setData("text/sound", JSON.stringify({ kind: tab, name: n })); e.dataTransfer.effectAllowed = "copy"; } },
            playBtn(tab, n), h("div", { style: { flex: 1, minWidth: 0 } }, h("b", null, n), h("small", null, miss ? "not in the audio folder" : uses ? "used " + uses + "×" : "not used yet")), h("span", { class: "tk-grip" }, "⋮⋮")); }),
        !list.length ? h("p", { class: "muted" }, "No " + A.KINDS[tab].one + " files" + (q ? " match" : " here") + ".") : null),
        h("p", { class: "muted", style: { fontSize: "12px", margin: "10px 4px" } }, libSource === "folder" ? "From your project's audio folder." : libSource === "demo" ? "Demo names; ▶ plays a made-up tune." : "Names the game uses (open the folder with “Open” to list every file and to listen).")));
  }

  /* ---------- middle: map with music, sounds and placed spots ---------- */
  function paintMain() {
    const p = S.project, m = p.byId[mapId], raw = SW.edit.get("Map", mapId) || m.raw || {}, cues = allCues(), here = cues.filter(c => c.mapId === mapId && c.type === "event"), mine = placed().filter(x => x.mapId === mapId);
    const W = m.width, H = m.height; tile = Math.max(12, Math.min(40, Math.floor(Math.min(900 / W, 560 / H))));
    const cv = h("canvas", { width: W * tile, height: H * tile, class: "tk-map" });
    SW.render.sheetsFor(p, m).then(sh => { const g = cv.getContext("2d"); SW.tiles.drawMap(g, Object.assign({}, m, { data: raw.data || m.data }), sh, tile); });
    const layer = h("div", { class: "tk-maplayer", style: { width: W * tile + "px", height: H * tile + "px" } });
    mine.forEach(x => { const on = A.activeAt(x, S.step), r = x.radius * tile;
      layer.append(h("div", { class: "tk-spot k-" + x.kind + (sel === x.id ? " sel" : "") + (on ? "" : " off"), style: { left: (x.x + .5) * tile - r + "px", top: (x.y + .5) * tile - r + "px", width: r * 2 + "px", height: r * 2 + "px" }, title: x.name + (on ? "" : " (not at this step)"),
        onclick: e => { e.stopPropagation(); sel = x.id; paint(); } }, h("span", null, x.kind === "se" ? "♪" : "≈"))); });
    const byEv = {}; here.forEach(c => { (byEv[c.eventId] = byEv[c.eventId] || []).push(c); });
    Object.keys(byEv).forEach(id => { const c = byEv[id][0]; layer.append(h("div", { class: "tk-cuepin" + (sel === "ev" + id ? " sel" : ""), style: { left: (c.x + .5) * tile + "px", top: (c.y + .5) * tile + "px" }, title: c.eventName + ": " + byEv[id].map(x => x.why + (x.name ? " " + x.name : "")).join(", "),
      onclick: e => { e.stopPropagation(); sel = "ev" + id; paint(); } }, "♫", h("small", null, String(byEv[id].length)))); });
    const stage = h("div", { class: "tk-stage", ondragover: e => { e.preventDefault(); stage.classList.add("over"); }, ondragleave: () => stage.classList.remove("over"),
      ondrop: e => { e.preventDefault(); stage.classList.remove("over"); let d; try { d = JSON.parse(e.dataTransfer.getData("text/sound")); } catch (er) { return; }
        const r = cv.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / tile), y = Math.floor((e.clientY - r.top) / tile);
        if (d.kind === "bgm" || d.kind === "me") { setMapAudio("bgm", d.name); return; }
        if (x < 0 || y < 0 || x >= W || y >= H) return; const n = A.place(d.name, d.kind, mapId, x, y); n.from = S.step || null; const l = placed(); l.push(n); sel = n.id; savePlaced(l); SW.toast(d.name + " placed at x " + x + ", y " + y + " from step " + (n.from || 0)); } },
      h("div", { class: "tk-mapwrap" }, cv, layer));
    const rows = A.musicByStep(mapId, cues);
    main.replaceChildren(
      h("div", { class: "tk-row tk-maphead" }, h("button", { class: "btn small ghost", onclick: () => nextMap(-1) }, "◀"),
        h("select", { class: "field", onchange: e => { mapId = +e.target.value; sel = null; paint(); } }, ...p.maps.map(x => h("option", { value: x.id, selected: x.id === mapId }, x.name))),
        h("button", { class: "btn small ghost", onclick: () => nextMap(1) }, "▶"), h("span", { class: "muted" }, "Placed sounds show for story step " + S.step + "; faint ones belong to other steps.")),
      h("div", { class: "tk-row", style: { alignItems: "stretch" } }, audioCard("bgm", "Map music", raw), audioCard("bgs", "Map background sound", raw)),
      h("div", { class: "panel tk-group" }, stage),
      h("div", { class: "panel tk-group" }, h("h3", null, "Music on this map through the story"), rows.length ? h("div", null, ...rows.map(r => h("div", { class: "nrow", onclick: () => { if (r.cue.eventId) SW.go({ mapId, eventId: r.cue.eventId, page: r.cue.page }); } },
          h("span", { class: "chip" + (r.step >= 0 ? " step" : "") }, r.step < 0 ? "when you arrive" : "from step " + r.step), h("span", null, (r.cue.name ? (r.cue.kind === "bgs" ? "≈ " : "♫ ") + r.cue.name : r.cue.why)), h("span", { class: "w" }, r.cue.type === "event" ? r.cue.eventName + " · " + r.cue.why : r.cue.why))))
        : h("p", { class: "muted" }, "This map plays no music of its own and no event changes it.")));
  }
  function nextMap(d) { const l = S.project.maps, i = l.findIndex(m => m.id === mapId); mapId = l[(i + d + l.length) % l.length].id; sel = null; paint(); }
  /* map music / background: drop or pick, volume and pitch; kept aside in SW.edit */
  function setMapAudio(kind, name, vol, pitch) {
    const raw = SW.edit.get("Map", mapId) || {}, cur = raw[kind] || {}, m = S.project.byId[mapId];
    const v = { ["autoplay" + (kind === "bgm" ? "Bgm" : "Bgs")]: !!name, [kind]: A.audioObj(name == null ? cur.name : name, vol == null ? cur.volume : vol, pitch == null ? cur.pitch : pitch, cur.pan) };
    SW.edit.put("Map", mapId, v, (kind === "bgm" ? "Music" : "Background sound") + " of " + m.name + ": " + (v[kind].name || "none"));
  }
  function audioCard(kind, title, raw) {
    const on = kind === "bgm" ? raw.autoplayBgm : raw.autoplayBgs, a = raw[kind] || {}, name = on ? a.name : "";
    const card = h("div", { class: "panel tk-group tk-aud", style: { flex: 1 }, ondragover: e => { e.preventDefault(); card.classList.add("over"); }, ondragleave: () => card.classList.remove("over"),
      ondrop: e => { e.preventDefault(); e.stopPropagation(); card.classList.remove("over"); try { const d = JSON.parse(e.dataTransfer.getData("text/sound")); setMapAudio(kind, d.name); } catch (er) { /* not a sound */ } } },
      h("h3", null, title, SW.edit.has("Map", mapId) ? h("span", { class: "tk-dot", title: "Changed, not in the game yet" }) : null),
      h("div", { class: "tk-row" }, name ? playBtn(kind, name, a.volume, a.pitch) : null,
        h("select", { class: "field", style: { flex: 1 }, onchange: e => setMapAudio(kind, e.target.value) }, h("option", { value: "" }, "(none: keeps what was playing)"), ...libList(kind).map(n => h("option", { value: n, selected: n === name }, n)), name && !libList(kind).includes(name) ? h("option", { value: name, selected: true }, name) : null)),
      name ? h("div", { class: "tk-row", style: { marginTop: "6px" } }, h("span", { class: "muted" }, "Volume"), h("input", { type: "range", min: 0, max: 100, value: a.volume == null ? 90 : a.volume, onchange: e => setMapAudio(kind, name, +e.target.value) }), h("b", null, String(a.volume == null ? 90 : a.volume)),
        h("span", { class: "muted" }, "Pitch"), h("input", { type: "range", min: 50, max: 150, value: a.pitch == null ? 100 : a.pitch, onchange: e => setMapAudio(kind, name, null, +e.target.value) }), h("b", null, String(a.pitch == null ? 100 : a.pitch))) : h("p", { class: "muted", style: { margin: "6px 0 0", fontSize: "13px" } }, "Drop a " + A.KINDS[kind].one + " here."));
    return card;
  }

  /* ---------- right: the selected thing, the game's system sounds, notes ---------- */
  function paintRight() {
    const cues = allCues(), use = A.usage(cues, placed(), library), notes = A.checks(cues, mapsRaw(), use, placed()), sysC = cues.filter(c => c.type === "system" && c.kind !== "se");
    right.replaceChildren(...[selectedCard(cues),
      h("div", { class: "panel tk-group" }, h("h3", null, "Whole game"), ...sysC.map(c => h("div", { class: "nrow" }, playBtn(c.kind, c.name, c.volume, c.pitch), h("span", null, c.why), h("span", { class: "w" }, c.name))),
        h("div", { class: "muted", style: { fontSize: "13px", marginTop: "6px" } }, cues.filter(c => c.type === "system" && c.kind === "se").length + " system sounds (menus, hits, shops) · " + cues.filter(c => c.type === "event").length + " event sounds · " + cues.filter(c => c.type === "common").length + " in common events · " + cues.filter(c => c.type === "troop").length + " in fights")),
      notes.length ? h("div", { class: "panel tk-group" }, h("h3", null, "Gentle notes"), ...notes.map(n => h("div", { class: "tk-note" }, h("b", null, n.title + " (" + n.items.length + ")"), h("p", { class: "muted" }, n.why),
        ...n.items.slice(0, 20).map(it => h("div", { class: "nrow", onclick: () => { if (it.eventId) SW.go({ mapId: it.mapId, eventId: it.eventId, page: it.page }); else if (it.mapId) { mapId = it.mapId; sel = null; paint(); } } }, h("span", null, it.label), it.detail ? h("span", { class: "w" }, it.detail) : null))))) : null,
      h("div", { class: "tk-row", style: { padding: "0 4px" } }, h("button", { class: "btn small", onclick: async () => { try { const w = await SW.writeStoryFile("sounds/sounds.json", JSON.stringify(A.exportPlaced(placed()), null, 2)); SW.toast(w === "downloaded" ? "Saved to your downloads" : "Saved: " + w); } catch (e) { SW.toast("Could not save: " + e.message); } } }, "Save placed sounds"),
        h("span", { class: "muted", style: { fontSize: "12px" } }, placed().length + " placed in this browser")),
      h("p", { class: "muted tk-foot" }, "Map music changes wait in “N changes” for Write to the game. Placed sounds are StoryWeave's own (sounds/sounds.json) until the story runner plays them.")].filter(Boolean));
  }
  function selectedCard(cues) {
    if (!sel) return h("div", { class: "panel tk-group" }, h("h3", null, "Pick something"), h("p", { class: "muted" }, "Click a ♫ pin (sounds an event plays) or a placed spot on the map."));
    if (String(sel).startsWith("ev")) { const id = +String(sel).slice(2), list = cues.filter(c => c.mapId === mapId && c.eventId === id); if (!list.length) return null;
      return h("div", { class: "panel tk-group" }, h("h3", null, list[0].eventName), h("p", { class: "muted", style: { margin: "0 0 6px" } }, "Sounds this event plays (change them in the event editor)."),
        ...list.map(c => h("div", { class: "nrow" }, c.name ? playBtn(c.kind, c.name, c.volume, c.pitch) : null, h("span", null, c.why + (c.name ? ": " + c.name : "")), h("span", { class: "w" }, "page " + c.page + (c.step != null ? " · step " + c.step : "")))),
        h("button", { class: "btn small ghost", onclick: () => SW.go({ mapId, eventId: id, page: list[0].page }) }, "Open the event")); }
    const l = placed(), x = l.find(p => p.id === sel); if (!x) return null;
    const up = fn => { fn(x); savePlaced(l); };
    const n = (label, k, min, max) => h("label", { class: "tk-f" }, h("span", null, label + ": " + x[k]), h("input", { type: "range", min, max, value: x[k], onchange: e => up(x => { x[k] = +e.target.value; }) }));
    return h("div", { class: "panel tk-group" }, h("h3", null, (x.kind === "se" ? "♪ " : "≈ ") + x.name), h("div", { class: "tk-row" }, playBtn(x.kind, x.name, x.volume, x.pitch), h("span", { class: "muted" }, "placed at x " + x.x + ", y " + x.y)),
      h("div", { class: "tk-grid", style: { marginTop: "8px" } }, n("Reach (tiles)", "radius", 1, 20), n("Volume", "volume", 0, 100), n("Pitch", "pitch", 50, 150),
        h("label", { class: "tk-f" }, h("span", null, "From story step"), h("input", { class: "field", type: "number", value: x.from == null ? "" : x.from, placeholder: "always", onchange: e => up(x => { x.from = e.target.value === "" ? null : +e.target.value; }) })),
        h("label", { class: "tk-f" }, h("span", null, "Until story step"), h("input", { class: "field", type: "number", value: x.to == null ? "" : x.to, placeholder: "always", onchange: e => up(x => { x.to = e.target.value === "" ? null : +e.target.value; }) })),
        h("label", { class: "tk-f wide" }, h("span", null, "Note"), h("input", { class: "field", value: x.note || "", placeholder: "e.g. the river gets louder near the bridge", onchange: e => up(x => { x.note = e.target.value; }) }))),
      h("div", { class: "tk-row", style: { marginTop: "8px" } }, h("button", { class: "btn small ghost", onclick: () => { sel = null; savePlaced(l.filter(p => p.id !== x.id)); } }, "Remove")));
  }
})();
