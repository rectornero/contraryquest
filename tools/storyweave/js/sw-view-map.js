/* TZERØ StoryWeave · Map view (our own studio code, 30 Dec 2026).
   The real map drawn from the project's tiles, every event as a pin coloured by its storyline, live or asleep at the
   current story step, and a card that reads the event like a script. Read-only. */
(function () {
  const SW = window.SW, { $, $$, h } = SW.dom, S = SW.state;
  const V = SW.views.map = {};
  let map = null, sel = null, selPage = 0, cam = { z: 1, x: 0, y: 0 }, ts = 48, filt = SW.store.get("mapfilter", { story: true, gab: true, door: true, other: true, labels: false, regions: false, live: false, scenes: true });
  let root, list, stage, world, base, spr, card, hover, coord, title, tray, banner, placing = null, marking = null;

  V.init = function () {
    root = $("#v-map");
    root.append(
      h("aside", { class: "side" }, h("div", { class: "head" }, h("h2", null, "Maps"), h("input", { class: "field", id: "mapq", placeholder: "Filter maps", style: { width: "100%", marginTop: "8px" }, oninput: paintList })), list = h("div", { class: "scroll" })),
      stage = h("div", { class: "stage" },
        h("div", { class: "tools" },
          h("div", { class: "grp" }, ...[["story", "Story", "madder"], ["gab", "Talk", "woad"], ["door", "Doors", "weld"], ["fight", "Fights", "fight"], ["other", "Other", "none"]].map(([k, l, c]) => h("button", { "data-f": k, onclick: () => toggle(k) }, h("span", { class: "dot c-" + c }), l))),
          h("div", { class: "grp" }, h("button", { "data-f": "live", onclick: () => toggle("live"), title: "Hide events asleep at this step" }, "Only awake"), h("button", { "data-f": "labels", onclick: () => toggle("labels") }, "Names"), h("button", { "data-f": "regions", onclick: () => toggle("regions") }, "Regions")),
          h("div", { class: "grp layersgrp" }, h("button", { "data-f": "scenes", onclick: () => toggle("scenes"), title: "Your scenes placed on this map" }, "✎ Scenes"),
            ...Object.keys(SW.layers.KINDS).map(k => h("button", { "data-l": k, onclick: () => SW.layers.toggle(k), title: "Show " + SW.layers.KINDS[k].label.toLowerCase() + "s" }, h("span", { class: "lk", style: { background: SW.layers.KINDS[k].color } }, SW.layers.KINDS[k].icon), SW.layers.KINDS[k].label.replace(" spot", "")))),
          h("div", { class: "grp" }, h("button", { class: "markbtn", onclick: () => setMarking(marking ? null : "hint"), title: "Click the map to add a skip, glitch spot or hint" }, "+ Marker")),
          h("div", { class: "grp" }, h("button", { onclick: () => zoomBy(1 / 1.25), title: "Zoom out (−)" }, "−"), h("button", { onclick: fit, title: "Fit (F)" }, "Fit"), h("button", { onclick: () => zoomBy(1.25), title: "Zoom in (+)" }, "+"))),
        world = h("div", { class: "world" }, base = h("canvas"), spr = h("canvas", { style: { position: "absolute", left: 0, top: 0, boxShadow: "none", pointerEvents: "none" } })),
        title = h("div", { class: "maptitle panel" }), banner = h("div", { class: "placebanner hidden" }), tray = h("div", { class: "scenetray hidden" }), coord = h("div", { class: "coord hidden" }), hover = h("div", { class: "hovercard panel hidden" })),
      card = h("aside", { class: "card" }));
    paintCard();
    let drag = null;
    stage.addEventListener("pointerdown", e => { if (e.target.closest(".pin,.tools,.maptitle,.scenetray,.mkpop,.placebanner")) return; drag = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, moved: false }; stage.setPointerCapture(e.pointerId); stage.classList.add("drag"); });
    stage.addEventListener("pointermove", e => {
      if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true; cam.x = drag.cx + dx; cam.y = drag.cy + dy; apply(); }
      if (map) { const r = stage.getBoundingClientRect(), mx = Math.floor((e.clientX - r.left - cam.x) / cam.z / ts), my = Math.floor((e.clientY - r.top - cam.y) / cam.z / ts);
        coord.classList.toggle("hidden", !(mx >= 0 && my >= 0 && mx < map.width && my < map.height)); coord.textContent = "x " + mx + " · y " + my; } });
    stage.addEventListener("pointerup", e => { if (drag && !drag.moved && (placing || marking) && !e.target.closest(".tools,.maptitle,.scenetray,.mkpop")) { const t = tileAt(e); if (t) { if (placing) placeAt(placing, t); else addMarker(t); } } drag = null; stage.classList.remove("drag"); });
    stage.addEventListener("dragover", e => { if (e.dataTransfer.types.includes("text/x-scene")) { e.preventDefault(); const t = tileAt(e); coord.classList.toggle("hidden", !t); if (t) coord.textContent = "drop at x " + t.x + " · y " + t.y + (eventAt(t) ? " · " + eventAt(t).name : ""); } });
    stage.addEventListener("drop", e => { const slug = e.dataTransfer.getData("text/x-scene"); if (!slug) return; e.preventDefault(); const t = tileAt(e); if (t) placeAt(slug, t); });
    stage.addEventListener("wheel", e => { e.preventDefault(); const r = stage.getBoundingClientRect(); zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * .0015)); }, { passive: false });
    window.addEventListener("resize", () => { if (map && S.view === "map") apply(); });
    SW.on((what, d) => {
      if (what === "project") { map = null; sel = null; paintList(); }
      if (what === "maps") { paintList(); if (map && d.ids.includes(map.id) && S.project.byId[map.id] !== map) { const sid = sel && sel.id; map = S.project.byId[map.id]; sel = sid != null ? map.events.find(e => e.id === sid) || null : null; drawBase(); paintPins(); paintSprites(); paintCard(); paintTitle(); } }
      if (what === "step" && map) { paintPins(); paintSprites(); if (sel) { selPage = 0; paintCard(); } }
      if (what === "escape" && S.view === "map" && (placing || marking)) { setPlacing(null); setMarking(null); $$(".mkpop").forEach(x => x.remove()); return; }
      if (what === "escape" && S.view === "map" && sel) { sel = null; paintPins(); paintCard(); }
      if (what === "key" && S.view === "map") { const k = d.key; if (k === "f" || k === "F") fit(); else if (k === "+" || k === "=") zoomBy(1.25); else if (k === "-") zoomBy(1 / 1.25);
        else if (k === "ArrowDown" || k === "ArrowUp") { moveMap(k === "ArrowDown" ? 1 : -1); d.preventDefault(); }
        else if (k === "Tab") { cycleEvent(d.shiftKey ? -1 : 1); d.preventDefault(); } }
      if (what === "notes" && sel) paintPins();
      if ((what === "scenes" || what === "layers") && map) { paintPins(); paintTray(); paintFilters(); }
    });
    paintFilters();
  };
  V.show = function () { if (map) apply(); else if (S.project && S.project.maps.length) V.focus({ mapId: S.project.maps[0].id }); };

  /* ---------- map list ---------- */
  function epKeyOf(m) { const e = m.events.find(x => x.episode); const byId = SW.CQ.episodes.find(e => m.id >= e.maps[0] && m.id <= e.maps[1]); return byId ? byId.key : e ? e.episode : ""; }
  function paintList() {
    const p = S.project; if (!p) return; const q = ($("#mapq").value || "").toLowerCase();
    const info = p.files.MapInfos; const depth = id => { let d = 0, x = info[id]; while (x && x.parentId && info[x.parentId] && d < 6) { d++; x = info[x.parentId]; } return d; };
    const groups = {}; p.tree.forEach(t => { const m = p.byId[t.id]; if (!m) return; if (q && !m.name.toLowerCase().includes(q) && !(m.displayName || "").toLowerCase().includes(q)) return; const k = epKeyOf(m); (groups[k] = groups[k] || []).push(m); });
    const out = [];
    SW.CQ.episodes.map(e => e.key).concat([""]).forEach(k => { const ms = groups[k]; if (!ms) return; const ep = SW.epOf(k);
      out.push(h("div", { class: "ep" }, h("span", { class: "dot c-" + (ep ? ep.color : "none") }), ep ? ep.name : "Other maps"));
      ms.forEach(m => { const story = m.events.filter(e => e.kind === "story").length;
        out.push(h("div", { class: "mi" + (map && map.id === m.id ? " on" : "") + (depth(m.id) ? " child" : "") + (m.events.length ? "" : " dim"), style: depth(m.id) > 1 ? { paddingLeft: (10 + depth(m.id) * 14) + "px" } : null, onclick: () => V.focus({ mapId: m.id }), title: m.displayName || m.name },
          h("span", { class: "nm" }, m.name), h("span", { class: "n" }, story ? story + " ★" : m.events.length || ""))); }); });
    list.replaceChildren(...(out.length ? out : [h("div", { class: "empty" }, "No map matches.")]));
    const on = $(".mi.on", list); if (on) on.scrollIntoView({ block: "nearest" });
  }
  function moveMap(dir) { const p = S.project, ids = p.tree.map(t => t.id).filter(id => p.byId[id]); const i = ids.indexOf(map ? map.id : ids[0]); const n = ids[(i + dir + ids.length) % ids.length]; V.focus({ mapId: n }); }

  /* ---------- focus a map / event ---------- */
  V.focus = function (ref) {
    const p = S.project; const m = p.byId[ref.mapId]; if (!m) return;
    const changed = !map || map.id !== m.id; map = m;
    if (changed) { sel = null; drawBase(); paintList(); }
    if (ref.eventId != null) { sel = m.events.find(e => e.id === ref.eventId) || null; selPage = ref.page || 0; }
    paintPins(); paintSprites(); paintCard(); paintTitle();
    if (changed) fit(); else if (sel && !ref.quiet) centerOn(sel);
    if (sel && changed) setTimeout(() => centerOn(sel, true), 0);
  };
  function paintTitle() { const ep = SW.epOf(epKeyOf(map));
    title.replaceChildren(h("span", { class: "dot c-" + (ep ? ep.color : "none") }), h("h2", null, map.name), map.displayName && map.displayName !== map.name ? h("span", { class: "muted" }, "“" + map.displayName + "”") : "",
      h("span", { class: "muted" }, map.width + "×" + map.height + " · " + map.events.length + " events")); }
  function drawBase() {
    ts = map.width * map.height > 4000 ? 24 : 48;
    base.width = spr.width = map.width * ts; base.height = spr.height = map.height * ts;
    const g = base.getContext("2d"); g.fillStyle = "#CFC4A8"; g.fillRect(0, 0, base.width, base.height);
    const id = map.id;
    SW.render.sheetsFor(S.project, map).then(sh => { if (!map || map.id !== id) return; g.clearRect(0, 0, base.width, base.height); g.fillStyle = "#1C2647"; g.fillRect(0, 0, base.width, base.height);
      SW.tiles.drawMap(g, map, sh, ts, { regions: filt.regions });
      if (!sh.some(Boolean)) { g.fillStyle = "#CFC4A8"; g.fillRect(0, 0, base.width, base.height); g.fillStyle = "#6E7590"; g.font = "16px Alegreya Sans"; g.fillText("Tileset pictures not found in img/tilesets", 12, 24); } });
  }
  function shown(ev) { if (ev.kind === "fight") return filt.fight !== false; const k = ev.kind === "story" ? "story" : ev.kind === "gab" ? "gab" : ev.kind === "door" ? "door" : "other"; return filt[k]; }
  function liveOf(ev) { return SW.mv.livePage(ev, S.step, S.project.ix.known); }
  function beatNow() { const st = S.project.ix.steps.filter(v => v <= S.step); return st.length ? st[st.length - 1] : -1; }
  function paintPins() {
    $$(".pin", world).forEach(x => x.remove()); if (!map) return;
    const p = S.project, beat = beatNow(), notes = SW.notes.all();
    map.events.forEach(ev => {
      if (!shown(ev)) return; const lp = liveOf(ev); if (filt.live && !lp) return;
      const page = ev.pages[(lp || 1) - 1]; const isNew = lp && page && page.conds.some(c => c.kind === "step" && c.value === beat);
      const door = page && page.acc.exits[0] ? p.byId[page.acc.exits[0]] : null;
      const label = ev.name + (door ? " → " + door.name : "") + (notes[map.id + ":" + ev.id] ? " ✎" : "");
      const pin = h("div", { class: "pin k-" + ev.kind + (lp ? "" : " off") + (sel === ev ? " sel" : ""), style: { left: ev.x * ts + "px", top: ev.y * ts + "px", width: ts + "px", height: ts + "px", "--th": ev.kind === "door" ? "#7C8C22" : ev.kind === "gab" ? "#3D6FA8" : ev.kind === "story" ? SW.epColor(ev.episode) : ev.kind === "fight" ? "#8C2F39" : "#6E7590" },
        onclick: e => { e.stopPropagation(); if (placing) return placeAt(placing, { x: ev.x, y: ev.y }); if (marking) return addMarker({ x: ev.x, y: ev.y }); sel = ev; selPage = 0; paintPins(); paintCard(); SW.go({ mapId: map.id, eventId: ev.id, quiet: true, stay: true }); },
        ondblclick: () => { if (door) V.focus({ mapId: door.id }); },
        onmouseenter: e => showHover(ev, lp, pin), onmouseleave: () => hover.classList.add("hidden") },
        h("div", { class: "ring" }), h("div", { class: "tag" }, label), isNew ? h("div", { class: "live", title: "Changes at this step" }) : null);
      world.appendChild(pin);
    });
    paintStoryPins(); paintTray();
    stage.classList.toggle("labels", !!filt.labels); apply();
  }
  function paintSprites() {
    const g = spr.getContext("2d"); g.clearRect(0, 0, spr.width, spr.height); if (!map) return;
    const p = S.project, id = map.id;
    map.events.forEach(ev => { const lp = liveOf(ev); if (!lp) return; const im = ev.pages[lp - 1].image; if (!im) return;
      if (im.tileId > 0) SW.render.sheetsFor(p, map).then(sh => { if (map.id === id) SW.tiles.drawTile(g, sh, im.tileId, ev.x * ts, ev.y * ts, ts); });
      else if (im.characterName) p.image("img/characters/" + im.characterName + ".png").then(img => { if (img && map.id === id) SW.tiles.drawCharacter(g, img, im, ev.x * ts, ev.y * ts, ts); }); });
  }
  function showHover(ev, lp, pin) {
    const page = ev.pages[(lp || 1) - 1] || ev.pages[0]; if (!page) return;
    hover.replaceChildren(h("b", null, ev.name), h("div", { class: "muted" }, (lp ? "Awake, page " + lp : "Asleep at step " + S.step) + " · " + ev.kind + " · x" + ev.x + " y" + ev.y),
      page.firstLine ? h("div", { style: { marginTop: "4px" } }, (page.speakers[0] ? page.speakers[0] + ": " : "") + "“" + page.firstLine.slice(0, 140) + "”") : null);
    const r = pin.getBoundingClientRect(), sr = stage.getBoundingClientRect();
    let x = r.right - sr.left + 10, y = r.top - sr.top - 6; if (x + 290 > sr.width) x = r.left - sr.left - 290; hover.style.left = x + "px"; hover.style.top = Math.max(8, y) + "px"; hover.classList.remove("hidden");
  }
  function cycleEvent(dir) { if (!map) return; const evs = map.events.filter(e => shown(e) && (!filt.live || liveOf(e))).sort((a, b) => a.y - b.y || a.x - b.x); if (!evs.length) return;
    const i = evs.indexOf(sel); sel = evs[(i + dir + evs.length) % evs.length]; selPage = 0; paintPins(); paintCard(); centerOn(sel); }

  /* ---------- camera ---------- */
  function apply() { world.style.transform = "translate(" + cam.x + "px," + cam.y + "px) scale(" + cam.z + ")"; world.style.setProperty("--ps", Math.min(3, Math.max(1, 1 / cam.z))); }
  function fit() { if (!map) return; const r = stage.getBoundingClientRect(); const W = map.width * ts, H = map.height * ts;
    cam.z = Math.min((r.width - 60) / W, (r.height - 120) / H, 2); cam.x = (r.width - W * cam.z) / 2; cam.y = (r.height - H * cam.z) / 2 + 20; apply(); }
  function zoomAt(px, py, f) { const z = Math.min(4, Math.max(.15, cam.z * f)); cam.x = px - (px - cam.x) * z / cam.z; cam.y = py - (py - cam.y) * z / cam.z; cam.z = z; apply(); }
  function zoomBy(f) { const r = stage.getBoundingClientRect(); zoomAt(r.width / 2, r.height / 2, f); }
  function centerOn(ev, soft) { const r = stage.getBoundingClientRect(); if (cam.z < .6 && !soft) cam.z = .9; cam.x = r.width / 2 - (ev.x + .5) * ts * cam.z; cam.y = r.height / 2 - (ev.y + .5) * ts * cam.z; apply(); }
  function toggle(k) { filt[k] = !filt[k]; SW.store.set("mapfilter", filt); paintFilters(); if (k === "regions") drawBase(); paintPins(); }
  function paintFilters() { $$(".tools [data-f]", root).forEach(b => b.classList.toggle("on", !!filt[b.dataset.f])); const sh = SW.layers.shown(); $$(".tools [data-l]", root).forEach(b => b.classList.toggle("on", !!sh[b.dataset.l]));
    const mb = $(".markbtn", root); if (mb) mb.classList.toggle("on", !!marking); }
  /* ---------- scenes and markers on the map ---------- */
  function tileAt(e) { if (!map) return null; const r = stage.getBoundingClientRect(), x = Math.floor((e.clientX - r.left - cam.x) / cam.z / ts), y = Math.floor((e.clientY - r.top - cam.y) / cam.z / ts);
    return x >= 0 && y >= 0 && x < map.width && y < map.height ? { x, y } : null; }
  function eventAt(t) { return map.events.find(ev => ev.x === t.x && ev.y === t.y) || null; }
  function placeAt(slug, t) { const ev = eventAt(t); SW.scenes.place(slug, map.id, t.x, t.y, ev ? ev.name : ""); const sc = SW.scenes.get(slug);
    SW.toast("“" + (sc ? sc.meta.title : slug) + "” placed at x " + t.x + " y " + t.y + (ev ? ", on " + ev.name : "")); setPlacing(null); }
  function setPlacing(slug) { placing = slug; marking = null; const sc = slug ? SW.scenes.get(slug) : null;
    banner.classList.toggle("hidden", !slug); stage.classList.toggle("picking", !!slug);
    if (slug) banner.replaceChildren(h("span", null, "Click a spot on the map for “" + (sc ? sc.meta.title : slug) + "”. On an event, the scene takes its name."), h("button", { class: "btn small", onclick: () => setPlacing(null) }, "Cancel")); paintFilters(); }
  function setMarking(kind) { marking = kind; placing = null; stage.classList.toggle("picking", !!kind); banner.classList.toggle("hidden", !kind);
    if (kind) banner.replaceChildren(h("span", null, "Click the map to add a marker. Then pick if it is a hidden skip, a glitch spot or a hint."), h("button", { class: "btn small", onclick: () => setMarking(null) }, "Done")); paintFilters(); }
  V.place = function (slug) { SW.setView("map"); const sc = SW.scenes.get(slug); const at = sc && sc.meta.map ? String(sc.meta.map).split(/\s+/).map(Number) : null;
    if (at && S.project.byId[at[0]] && (!map || map.id !== at[0])) V.focus({ mapId: at[0] }); setPlacing(slug); paintTray(); };
  function addMarker(t) { const m = { kind: marking || "hint", mapId: map.id, x: t.x, y: t.y, step: S.step || 0, text: "" }; SW.layers.put(m); const all = SW.layers.on(map.id); editMarker(all[all.length - 1]); }
  function editMarker(m) {
    $$(".mkpop").forEach(x => x.remove()); if (!m) return;
    const K = SW.layers.KINDS, pop = h("div", { class: "mkpop panel", style: { left: (m.x + 1) * ts + "px", top: m.y * ts + "px" } },
      h("div", { class: "fphead" }, h("b", null, "Marker at x " + m.x + " y " + m.y), h("button", { class: "x", onclick: () => pop.remove() }, "×")),
      h("div", { class: "mkkinds" }, ...Object.keys(K).map(k => h("button", { class: "btn small" + (m.kind === k ? " solid" : ""), onclick: () => { m.kind = k; SW.layers.put(m); editMarker(m); } }, K[k].icon + " " + K[k].label))),
      h("label", { class: "muted" }, "For story step ", h("input", { class: "field", type: "number", value: m.step, style: { width: "90px" }, onchange: e => { m.step = +e.target.value || 0; SW.layers.put(m); } })),
      h("textarea", { class: "field", rows: 3, placeholder: m.kind === "skip" ? "What it skips and how the player finds it" : m.kind === "glitch" ? "What breaks here, and the lore reason" : "What the hint says", oninput: e => { m.text = e.target.value; clearTimeout(m._t); m._t = setTimeout(() => SW.layers.put(m), 300); } }, m.text || ""),
      h("div", { style: { display: "flex", justifyContent: "space-between" } }, h("button", { class: "btn small ghost", onclick: () => { SW.layers.remove(m.id); pop.remove(); } }, "Remove"), h("button", { class: "btn small solid", onclick: () => { SW.layers.put(m); pop.remove(); } }, "Done")));
    pop.addEventListener("pointerdown", e => e.stopPropagation()); pop.addEventListener("wheel", e => e.stopPropagation());
    world.appendChild(pop);
  }
  function paintTray() {
    if (!S.project) return; const all = SW.scenes.all(); tray.classList.toggle("hidden", !all.length || !filt.scenes);
    tray.replaceChildren(h("b", null, "Scenes · drag one onto a spot"), ...all.map(sc => {
      const on = sc.meta.map ? +String(sc.meta.map).split(/\s+/)[0] : 0, here = map && on === map.id;
      return h("div", { class: "trayitem" + (here ? " here" : "") + (placing === sc.meta.scene ? " on" : ""), draggable: "true", title: on ? "Placed on " + ((S.project.byId[on] || {}).name || "map " + on) : "Not placed yet",
        ondragstart: e => { e.dataTransfer.setData("text/x-scene", sc.meta.scene); e.dataTransfer.effectAllowed = "move"; }, onclick: () => setPlacing(placing === sc.meta.scene ? null : sc.meta.scene) },
        h("span", null, on ? (here ? "📍" : "↗") : "○"), sc.meta.title); }));
  }
  function paintStoryPins() {
    if (filt.scenes) SW.scenes.on(map.id).forEach(sc => { const [, x, y] = String(sc.meta.map).split(/\s+/).map(Number);
      world.appendChild(h("div", { class: "pin scenepin", title: sc.meta.title + (sc.meta.step ? " · step " + sc.meta.step : ""), style: { left: x * ts + "px", top: y * ts + "px", width: ts + "px", height: ts + "px" },
        onclick: e => { e.stopPropagation(); SW.views.scenes.open(sc.meta.scene); } }, h("div", { class: "sring" }, "✎"), h("div", { class: "tag" }, sc.meta.title))); });
    const sh = SW.layers.shown(), K = SW.layers.KINDS;
    SW.layers.on(map.id).forEach(m => { if (!sh[m.kind]) return; const k = K[m.kind] || K.hint;
      world.appendChild(h("div", { class: "pin markpin", title: k.label + (m.step ? " · step " + m.step : "") + (m.text ? ": " + m.text : ""), style: { left: m.x * ts + "px", top: m.y * ts + "px", width: ts + "px", height: ts + "px", "--mk": k.color },
        onclick: e => { e.stopPropagation(); editMarker(m); } }, h("div", { class: "mring" }, k.icon), h("div", { class: "tag" }, k.label + (m.text ? ": " + m.text.slice(0, 40) : "")))); });
  }

  /* ---------- event card ---------- */
  function paintCard() {
    const p = S.project;
    if (!sel || !map) {
      const evs = map ? map.events : []; const story = evs.filter(e => e.kind === "story");
      card.replaceChildren(h("div", { class: "top" }, h("div", null, h("h2", null, map ? map.name : "No map yet"), h("div", { class: "meta" }, map ? story.length + " story events · " + evs.filter(e => e.kind === "gab").length + " talkers · " + evs.filter(e => e.kind === "door").length + " doors" : ""))),
        h("div", { class: "body", style: { borderTop: "0" } },
          map ? h("div", null, h("p", { class: "muted" }, "Click a pin to read its event. Awake events are solid; asleep ones are faint at step " + S.step + ". A saffron dot means it changes at this step."),
            ...evs.filter(e => e.kind !== "prop").sort((a, b) => (a.kind === "story" ? 0 : 1) - (b.kind === "story" ? 0 : 1) || a.name.localeCompare(b.name)).map(e => {
              const lp = liveOf(e), pg = e.pages[(lp || 1) - 1];
              return h("div", { class: "nrow", onclick: () => { sel = e; selPage = 0; paintPins(); paintCard(); centerOn(e); } }, SW.render.sprite(e, pg, 32), h("b", null, e.name), h("span", { class: "muted" }, e.kind), h("span", { class: "w" }, lp ? (pg.firstLine || "").slice(0, 40) : "asleep"));
            }), ...mapStory(map), ...mapDoors(map), ...mapFights(map)) : null));
      return;
    }
    function mapFights(m) {
      if (!SW.views.battles) return [];
      const raw = SW.edit.get("Map", m.id) || {}, list = raw.encounterList || [], T = SW.edit.list("Troops"), foes = SW.battle ? SW.battle.foesOn(raw.events).length : 0, touch = m.events.filter(e => e.kind === "fight" && !e.mbFoe).length;
      const evb = m.events.filter(e => e.kind !== "fight" && e.pages.some(pg => pg.acc.battles.length)).length;
      return [h("h3", { class: "sideh" }, "Fights here"),
        h("div", { class: "mrow", style: { cursor: "pointer" }, onclick: () => SW.views.battles.openFoes(m.id) },
          h("span", { class: "w" }, foes ? foes + " foe" + (foes === 1 ? "" : "s") + " on the map" : "No foes on the map"), h("button", { class: "btn small" }, "Place foes")),
        h("div", { class: "mrow", style: { cursor: "pointer" }, onclick: () => SW.views.battles.openMap(m.id) },
          h("span", { class: "w" }, list.length ? "Battle screen: " + list.map(e => (T[e.troopId] || {}).name || "troop " + e.troopId).join(", ") + " · about every " + (raw.encounterStep || 30) + " steps" : "No random battle-screen fights"),
          h("span", { class: "muted" }, (touch ? touch + " visible" : "") + (touch && evb ? " · " : "") + (evb ? evb + " in events" : "")), h("button", { class: "btn small ghost" }, "Random fights"))];
    }
    function mapStory(m) {
      const rows = [];
      m.events.forEach(e => e.pages.forEach(pg => { const need = (pg.conds.find(c => c.kind === "step") || {}).value;
        const to = (pg.acc.sets.find(x => x.kind === "step" && x.value != null) || {}).value;
        if (need == null && to == null) return; rows.push({ e, pg, need: need == null ? 0 : need, to }); }));
      if (!rows.length) return [];
      rows.sort((a, b) => a.need - b.need || a.e.id - b.e.id);
      const nowNeed = Math.max(-1, ...rows.filter(r => r.need <= S.step).map(r => r.need));
      return [h("h3", { class: "sideh" }, "This map through the story"),
        h("div", { class: "mtl" }, ...rows.map(r => h("div", { class: "mrow" + (r.need === nowNeed ? " now" : r.need > S.step ? " later" : ""), onclick: () => { sel = r.e; selPage = r.pg.index; paintPins(); paintCard(); centerOn(r.e); } },
          h("button", { class: "stp", title: "Slide to step " + r.need, onclick: ev => { ev.stopPropagation(); SW.setStep(r.need); } }, r.need ? String(r.need) : "start"),
          SW.render.sprite(r.e, r.pg, 26), h("div", null, h("b", null, r.e.name + (r.e.pages.length > 1 ? " · " + r.pg.index : "")), h("small", null, (r.pg.firstLine || "(no lines)").slice(0, 70))),
          r.to != null ? h("span", { class: "w", title: "Moves the story to step " + r.to }, "★ " + r.to) : null)))];
    }
    function mapDoors(m) {
      const seen = {}; m.events.forEach(e => e.pages.forEach(pg => pg.acc.exits.forEach(id => { (seen[id] = seen[id] || []).push(e); })));
      const ids = Object.keys(seen).map(Number); if (!ids.length) return [];
      return [h("h3", { class: "sideh" }, "Doors lead to"),
        ...ids.map(id => { const to = p.byId[id]; return h("div", { class: "nrow", onclick: () => to && SW.go({ mapId: id }) }, h("span", { style: { color: "var(--ink3)" } }, "➜"),
          h("b", null, to ? to.name : "map " + id), h("span", { class: "w" }, [...new Set(seen[id].map(e => e.name))].join(", ").slice(0, 40))); })];
    }
    const ev = sel, lp = liveOf(ev), cur = selPage || lp || 1, page = ev.pages[cur - 1];
    const ep = SW.epOf(ev.episode);
    const note = SW.notes.get(map.id, ev.id);
    const ix = p.ix;
    const setsSw = [...new Set(page.acc.sets.filter(s => s.kind === "switch").map(s => s.id))], readsSw = [...new Set(page.acc.reads.filter(s => s.kind === "switch").map(s => s.id))];
    const swChip = id => { const s = ix.switches[id]; const others = s ? s.read.length + s.set.length - 1 : 0;
      return h("button", { class: "chip switch", title: "See this flag's thread in the weave", onclick: () => { SW.setView("weave"); SW.views.weave.highlightSwitch(id); } }, "⚑ " + (s ? s.name : "switch " + id), others > 0 ? h("span", { class: "muted" }, "+" + others) : null); };
    const steps = page.acc.sets.filter(s => s.kind === "step" && s.value != null).map(s => s.value);
    const nextAt = steps.length ? ix.stepNeeds.filter(n => steps.includes(n.need) && !(n.mapId === map.id && n.eventId === ev.id)) : [];
    const exits = page.acc.exits.map(id => p.byId[id]).filter(Boolean);
    card.replaceChildren(
      h("div", { class: "top" }, SW.render.sprite(ev, page, 56),
        h("div", { style: { minWidth: 0 } }, h("h2", null, ev.name), h("div", { class: "meta" }, h("span", { class: "dot c-" + (ep ? ep.color : "none") }), (ep ? ep.name : "No episode") + " · " + ev.kind, h("span", null, map.name + " x" + ev.x + " y" + ev.y)),
          h("div", { class: "meta" }, lp ? h("span", null, "Awake at step " + S.step + ": page " + lp) : h("span", null, "Asleep at step " + S.step), " · ", page.trigger === "talk" ? "starts when you talk" : page.trigger === "touch" ? "starts on touch" : page.trigger === "autorun" ? "runs by itself" : "runs in the background")),
        h("button", { class: "x", title: "Close (Esc)", onclick: () => { sel = null; paintPins(); paintCard(); } }, "×")),
      h("div", { class: "tabs" }, ...ev.pages.map(pg => h("button", { class: "tab" + (pg.index === cur ? " on" : "") + (pg.index === lp ? " live" : ""), title: pg.conds.map(c => c.text).join(", ") || "always on", onclick: () => { selPage = pg.index; paintCard(); } }, "Page " + pg.index))),
      h("div", { class: "body" },
        h("div", { class: "conds" }, h("span", null, "When:"), ...SW.render.condChips(page)),
        SW.render.script(page, { skipMoves: true }),
        h("div", { class: "links" },
          steps.length ? h("div", { class: "row" }, h("span", { class: "lab" }, "Moves to"), ...steps.map(v => h("button", { class: "chip step", onclick: () => SW.setStep(v) }, "★ step " + v))) : null,
          nextAt.length ? h("div", { class: "row" }, h("span", { class: "lab" }, "Then"), ...nextAt.slice(0, 8).map(n => h("button", { class: "chip", onclick: () => SW.go({ mapId: n.mapId, eventId: n.eventId, page: n.page }) }, n.eventName + " · " + n.mapName))) : null,
          setsSw.length ? h("div", { class: "row" }, h("span", { class: "lab" }, "Turns on"), ...setsSw.map(swChip)) : null,
          readsSw.length ? h("div", { class: "row" }, h("span", { class: "lab" }, "Checks"), ...readsSw.map(swChip)) : null,
          page.acc.battles.length && SW.views.battles ? h("div", { class: "row" }, h("span", { class: "lab" }, "Fights"), ...page.acc.battles.map(b => b.troopId > 0 ? h("button", { class: "chip", onclick: () => SW.views.battles.openTroop(b.troopId) }, "⚔ " + ((SW.edit.list("Troops")[b.troopId] || {}).name || "troop " + b.troopId)) : h("span", { class: "chip" }, b.troopId === -1 ? "⚔ from random fights" : "⚔ troop from a variable"))) : null,
          exits.length ? h("div", { class: "row" }, h("span", { class: "lab" }, "Goes to"), ...exits.map(m => h("button", { class: "chip", onclick: () => V.focus({ mapId: m.id }) }, "➜ " + m.name))) : null,
          ev.note ? h("div", { class: "row" }, h("span", { class: "lab" }, "MV note"), h("span", { class: "muted" }, ev.note)) : null),
        h("div", { class: "mynote" }, h("label", null, "My note on this event"),
          h("textarea", { placeholder: "Ideas, fixes, what should happen here…", oninput: e => SW.notes.set(map.id, ev.id, e.target.value) }, note))));
  }
})();
