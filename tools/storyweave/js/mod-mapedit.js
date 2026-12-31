/* TZERØ StoryWeave · Map editor (our own studio code, 30 Dec 2026).
   Nero's ask: edit RPG Maker maps from our own interface. Paint with the project's own tiles (autotiles join up by
   themselves, like in MV), rectangles, fill, eraser, picker, regions and shadows, stamps of several tiles, layers on
   Auto or by hand, size, tileset, name shown in game, music. Every stroke is one change kept aside by SW.edit (Ctrl Z
   undoes it) and reaches the game only through "Write to a game copy". Tiles are drawn from Nero's project in this
   browser only. */
(function () {
  const SW = window.SW, { h, $ } = SW.dom, S = SW.state, K = SW.mapkit, UI = SW.mapui, T = 48;
  let sec, list, pal, sheetsBar, cur, props, stageHost, st, toolsBar;
  let mapId = null, sheet = "A2", brush = { w: 1, h: 1, ids: [[0]] }, tool = "pen", layer = "auto", region = 1;
  let stroke = null, hoverT = null, rectFrom = null, palSel = null;
  const SHEETS = ["A1", "A2", "A3", "A4", "A5", "B", "C", "D", "E"];
  const TICON = { pen: "pencil", rect: "square", fill: "paint-bucket", erase: "eraser", pick: "pipette", region: "hash", shadow: "contrast" };
  const ic = name => h("span", { class: "rwp-ic", html: SW.iconSvg ? SW.iconSvg(name) : "" });
  const TOOLS = [["pen", "✎", "Pen: paint tiles (drag)"], ["rect", "▭", "Rectangle: drag a box"], ["fill", "◪", "Fill: the whole area of that tile"], ["erase", "⌫", "Eraser: the top object, or the chosen layer"], ["pick", "◉", "Picker: take the tile under the cursor (or hold Alt)"], ["region", "R", "Regions: paint region numbers"], ["shadow", "◩", "Shadows: click a quarter of a tile"]];

  const M = {
    name: "mapedit", label: "Map editor", key: "g", title: "Map editor: paint maps with your tiles", shape: "4px 4px 14px 4px",
    init(section) {
      sec = section; sec.classList.add("mk-editor", "rwp", "rwp-me");
      list = h("div", { class: "mk-maplist" });
      sheetsBar = h("div", { class: "mk-sheets" }); pal = h("div", { class: "mk-pal" }); cur = h("div", { class: "mk-cur" });
      const side = h("aside", { class: "side mk-side" }, h("div", { class: "head" }, h("h2", null, "Map editor"), list), sheetsBar, pal, cur);
      stageHost = h("div", { class: "stage-wrap", style: { flex: 1, display: "flex", position: "relative", minWidth: 0 } });
      props = h("aside", { class: "mk-props" });
      sec.append(side, stageHost, props);
      st = UI.stage(stageHost, { pad: 30, onDown: down, onDrag: drag, onUp: up, onHover: t => { hoverT = t; st.drawOver(); }, onDouble: dbl, overlay,
        coordText: t => { const d = st.raw.data, w = st.raw.width, hh = st.raw.height, ids = [0, 1, 2, 3].map(z => d[(z * hh + t.y) * w + t.x] || 0); const r = d[(5 * hh + t.y) * w + t.x] || 0; return " · tiles " + ids.join(" ") + (r ? " · region " + r : ""); } });
      toolsBar = h("div", { class: "tools mk-ui" }); stageHost.appendChild(toolsBar);
      SW.on((what, d) => {
        if (what === "project") { mapId = null; }
        if (what === "edit" && mapId && (!d.file || (d.file === "Map" && d.id === mapId)) && !stroke) { if (!UI.raw(mapId)) { mapId = null; if (S.view === "mapedit") M.show(); return; } st.reload(); paintProps(); }
        if (what === "edit" && d.file === "MapInfos" && S.view === "mapedit") { paintList(); if (mapId) paintProps(); }
        if (what === "maps" && S.view === "mapedit") paintList();
        if (what === "key" && S.view === "mapedit") { if (d.key === "Alt") d.preventDefault(); }
      });
    },
    show() { paintList(); if (!mapId) open((UI.mapIds().find(id => (UI.raw(id) || {}).width > 1)) || UI.mapIds()[0]); else { st.reload(); paintTools(); } },
    open(id) { SW.setView("mapedit"); open(id); }
  };
  SW.module(M);

  async function open(id) {
    if (!id) return; mapId = id; st.step = null; await st.setMap(id); paintList(); paintSheets(); paintPalette(); paintTools(); paintProps(); paintCur();
  }
  function paintList() {
    const ids = UI.mapIds(), sel = h("select", { class: "field", style: { width: "100%", marginTop: "8px" }, onchange: e => open(+e.target.value) },
      ...ids.map(id => h("option", { value: id, selected: id === mapId }, UI.mapName(id) + (SW.edit.has("Map", id) ? " ✎" : ""))));
    list.replaceChildren(sel, h("div", { class: "row", style: { gap: "6px", marginTop: "6px" } },
      h("button", { class: "btn small", title: "Make a new map (kept aside like every change until “Write to a game copy”)", onclick: () => newMapDialog(false) }, "+ New map"),
      mapId ? h("button", { class: "btn small ghost", title: "Make a new map that starts as a copy of this one", onclick: () => newMapDialog(true) }, "Copy this map") : null),
      h("div", { class: "mk-hint" }, "✎ = changed here, not in the game yet."));
  }

  /* ---------- new maps: one Map put + one MapInfos put (plus the entries whose order moves), all one undo ---------- */
  function parentOptions(selected, skip) {
    const infos = SW.edit.list("MapInfos"), depth = id => { let d = 0, x = infos[id]; while (x && x.parentId && infos[x.parentId] && d < 8) { d++; x = infos[x.parentId]; } return d; };
    const under = id => { let x = infos[id]; while (x) { if (x.id === skip) return true; x = infos[x.parentId]; } return false; };
    return [h("option", { value: 0, selected: !selected }, "(top of the list)"), ...S.project.tree.filter(t => !skip || !under(t.id)).map(t => h("option", { value: t.id, selected: t.id === selected }, "\u00a0\u00a0".repeat(depth(t.id)) + UI.mapName(t.id)))];
  }
  function newMapDialog(copy) {
    const r = copy && st.raw, ts = SW.edit.list("Tilesets"), id = SW.edit.nextId("MapInfos");
    const one = brush.w === 1 && brush.h === 1 ? brush.ids[0][0] : 0, ground = one && one >= K.ID.A5 && one < K.ID.MAX ? one : 0;
    const name = h("input", { class: "field", value: copy ? UI.mapName(mapId) + " (copy)" : "MAP" + String(id).padStart(3, "0") });
    const w = h("input", { type: "number", class: "field", min: 1, max: 256, value: r ? r.width : 17 }), hh = h("input", { type: "number", class: "field", min: 1, max: 256, value: r ? r.height : 13 });
    const tsSel = h("select", { class: "field" }, ...ts.map((t, i) => t ? h("option", { value: i, selected: i === (r ? r.tilesetId : st.raw ? st.raw.tilesetId : 1) }, i + " · " + (t.name || "Tileset " + i)) : null).filter(Boolean));
    const parent = h("select", { class: "field" }, ...parentOptions(mapId ? (SW.edit.get("MapInfos", mapId) || {}).parentId || 0 : 0));
    const fill = h("input", { type: "checkbox", checked: !!ground && !copy });
    const ov = h("div", { class: "overlay mk-pick" });
    const make = () => {
      const nw = Math.max(1, Math.min(256, +w.value || 17)), nh = Math.max(1, Math.min(256, +hh.value || 13)), tid = +tsSel.value || 1;
      let map;
      if (copy) { map = K.clone(SW.edit.get("Map", mapId)); if (nw !== map.width || nh !== map.height) { const res = K.resize(map, nw, nh, 0, 0); Object.assign(map, { width: res.width, height: res.height, data: res.data, events: res.events }); } map.tilesetId = tid; }
      else map = K.newMap(nw, nh, tid, fill.checked ? ground : 0);
      const { info, moved } = K.newMapInfo(SW.edit.list("MapInfos"), id, name.value.trim(), +parent.value);
      SW.edit.batch(() => { SW.edit.put("Map", id, map, (copy ? "Copy of " + UI.mapName(mapId) : "New map") + " · " + info.name);
        moved.forEach(m => SW.edit.put("MapInfos", m.id, m, "Map list order")); SW.edit.put("MapInfos", id, info, "New map " + info.name); });
      ov.remove(); SW.toast("Map " + id + " “" + info.name + "” made. It reaches the game only with “Write to a game copy”."); open(id);
    };
    ov.appendChild(h("div", { class: "panel mk-newmap" }, h("h2", null, copy ? "Copy " + UI.mapName(mapId) : "New map"),
      h("div", { class: "mk-row" }, h("label", null, "Name in the editor"), name),
      h("div", { class: "mk-row" }, h("label", null, "Width"), w, h("label", { style: { minWidth: 0 } }, "Height"), hh),
      h("div", { class: "mk-row" }, h("label", null, "Tileset"), tsSel),
      h("div", { class: "mk-row" }, h("label", null, "Inside"), parent),
      copy ? h("div", { class: "mk-hint" }, "Tiles and events come along; doors still lead where they led.") :
        ground ? h("div", { class: "mk-row" }, h("label", null, "Ground"), h("label", { style: { minWidth: 0 } }, fill, " cover it with the tile I picked")) : h("div", { class: "mk-hint" }, "Pick a ground tile first if you want the new map covered with it."),
      h("div", { class: "mk-hint" }, "New map number: " + id + "."),
      h("div", { class: "row" }, h("button", { class: "btn ghost", onclick: () => ov.remove() }, "Cancel"), h("button", { class: "btn solid", onclick: make }, copy ? "Make the copy" : "Make the map"))));
    document.body.appendChild(ov); name.focus(); name.select();
  }

  /* ---------- palette ---------- */
  function tsNames() { const r = st.raw, ts = r && SW.edit.list("Tilesets")[r.tilesetId]; return ts ? ts.tilesetNames : []; }
  function paintSheets() {
    const names = tsNames(), has = s => !!names[SHEETS.indexOf(s)];
    if (!has(sheet)) sheet = SHEETS.find(has) || "A2";
    sheetsBar.replaceChildren(...SHEETS.filter(has).map(s => h("button", { class: s === sheet ? "on" : "", title: { A1: "Water and animated", A2: "Ground", A3: "Building walls and roofs", A4: "Walls", A5: "Plain ground", B: "Objects", C: "Objects", D: "Objects", E: "Objects" }[s], onclick: () => { sheet = s; paintSheets(); paintPalette(); } }, s)));
  }
  const PS = 40;
  function palIds() { return K.paletteOf(tsNames()).filter(t => t.sheet === sheet).map(t => t.id); }
  function paintPalette() {
    const ids = palIds(), cols = 8, rows = Math.ceil(ids.length / cols), c = h("canvas", { width: cols * PS, height: rows * PS }), g = c.getContext("2d");
    g.imageSmoothingEnabled = false;
    ids.forEach((id, i) => { const x = (i % cols) * PS, y = Math.floor(i / cols) * PS; if (id === 0) { g.strokeStyle = "#B03A2E"; g.lineWidth = 2; g.beginPath(); g.moveTo(x + 10, y + 10); g.lineTo(x + 30, y + 30); g.stroke(); return; } SW.tiles.drawTile(g, st.sheets, K.swatchId(id), x, y, PS); });
    const sel = h("div", { class: "mk-palsel", style: { position: "absolute", border: "3px solid #D99A1E", borderRadius: "4px", pointerEvents: "none", boxShadow: "0 0 0 2px #fff" } });
    const wrap = h("div", { style: { position: "relative", width: cols * PS + "px" } }, c, sel);
    const cell = e => { const r = c.getBoundingClientRect(); return { x: Math.max(0, Math.min(cols - 1, Math.floor((e.clientX - r.left) / PS))), y: Math.max(0, Math.min(rows - 1, Math.floor((e.clientY - r.top) / PS))) }; };
    const showSel = () => { const b = palSel && palSel.sheet === sheet ? palSel : null; sel.style.display = b ? "block" : "none"; if (b) Object.assign(sel.style, { left: Math.min(b.x0, b.x1) * PS - 2 + "px", top: Math.min(b.y0, b.y1) * PS - 2 + "px", width: (Math.abs(b.x1 - b.x0) + 1) * PS + "px", height: (Math.abs(b.y1 - b.y0) + 1) * PS + "px" }); };
    let dragging = false;
    c.addEventListener("pointerdown", e => { const p = cell(e); dragging = true; c.setPointerCapture(e.pointerId); palSel = { sheet, x0: p.x, y0: p.y, x1: p.x, y1: p.y }; showSel(); });
    c.addEventListener("pointermove", e => { if (!dragging) return; const p = cell(e); const auto = K.isAuto(ids[palSel.y0 * cols + palSel.x0]); if (!auto) { palSel.x1 = p.x; palSel.y1 = p.y; } showSel(); });
    c.addEventListener("pointerup", () => { dragging = false; const b = palSel, x0 = Math.min(b.x0, b.x1), y0 = Math.min(b.y0, b.y1), w = Math.abs(b.x1 - b.x0) + 1, hh = Math.abs(b.y1 - b.y0) + 1;
      const grid = []; for (let y = 0; y < hh; y++) { grid.push([]); for (let x = 0; x < w; x++) grid[y].push(ids[(y0 + y) * cols + x0 + x] || 0); }
      brush = { w, h: hh, ids: grid }; if (tool === "erase" || tool === "pick" || tool === "region" || tool === "shadow") tool = "pen"; paintTools(); paintCur(); });
    pal.replaceChildren(wrap); showSel();
  }
  function paintCur() {
    const c = h("canvas", { width: 48, height: 48 }), g = c.getContext("2d"); const id = brush.ids[0][0];
    if (id) SW.tiles.drawTile(g, st.sheets, K.swatchId(id), 0, 0, 48);
    const kind = K.isAuto(id) ? (K.tableOf(id) === "floor" ? "joins up with its neighbours" : "wall piece, joins up") : brush.w * brush.h > 1 ? "stamp of " + brush.w + " × " + brush.h + " tiles" : id ? "tile " + id : "nothing (eraser)";
    cur.replaceChildren(c, h("div", null, h("b", null, K.sheetOf(id) || "—"), h("div", { class: "muted" }, kind)));
  }

  /* ---------- tools bar ---------- */
  function paintTools() {
    const lay = [["auto", "Auto"], [0, "1"], [1, "2"], [2, "3"], [3, "4"]];
    toolsBar.replaceChildren(...[
      h("div", { class: "grp" }, ...TOOLS.map(([k, , tip]) => h("button", { class: tool === k ? "on" : "", title: tip, onclick: () => { tool = k; paintTools(); st.drawOver(); } }, ic(TICON[k]), ({ pen: "Pen", rect: "Box", fill: "Fill", erase: "Erase", pick: "Pick", region: "Region", shadow: "Shadow" })[k]))),
      h("div", { class: "grp", title: "Layer. Auto: ground on layer 1, objects on 3, or 4 when 3 is taken" }, h("button", { disabled: true, style: { opacity: .7 } }, ic("layers"), "Layer"), ...lay.map(([k, l]) => h("button", { class: layer === k ? "on" : "", onclick: () => { layer = k; paintTools(); } }, l))),
      tool === "region" ? h("div", { class: "grp" }, h("button", { disabled: true }, "Region"), h("input", { type: "number", min: 0, max: 255, value: region, class: "field", style: { width: "64px", border: 0 }, oninput: e => { region = Math.max(0, Math.min(255, +e.target.value || 0)); } })) : null,
      h("div", { class: "grp" }, ...[["grid", "Grid", "grid"], ["passage", "Passage", "footprints"], ["regions", "Regions", "hash"]].map(([k, l, i]) => h("button", { class: st[k] ? "on" : "", onclick: () => { st[k] = !st[k]; st.drawBase(); paintTools(); } }, ic(i), l)),
        h("button", { class: st.showEvents === false ? "" : "on", title: "Show events", onclick: () => { st.showEvents = st.showEvents === false; st.drawOver(); paintTools(); } }, ic("users"), "Events")),
      h("div", { class: "grp" }, h("button", { title: "Undo (Ctrl Z)", onclick: () => SW.edit.undo() }, ic("undo")), h("button", { title: "Redo (Ctrl Y)", onclick: () => SW.edit.redo() }, ic("redo"))),
      h("div", { class: "grp" }, h("button", { title: "Zoom out", onclick: () => st.zoomAt(st.host.clientWidth / 2, st.host.clientHeight / 2, 1 / 1.25) }, ic("zoom-out")), h("button", { title: "Fit the map", onclick: () => st.fit() }, ic("maximize"), "Fit"), h("button", { title: "Zoom in", onclick: () => st.zoomAt(st.host.clientWidth / 2, st.host.clientHeight / 2, 1.25) }, ic("zoom-in")))].filter(Boolean));
    stageHost.title = "Middle or right button, or Space + drag: move the map. Wheel: zoom.";
  }

  /* ---------- painting ---------- */
  function begin() { const r = st.raw; stroke = { data: r.data.slice(), cells: [], n: 0 }; st.raw = Object.assign({}, r, { data: stroke.data }); }
  function apply(t, e) {
    if (!t) return; const r = st.raw, d = stroke.data, w = r.width, hh = r.height; let changed = false;
    if (tool === "pen") { for (let y = 0; y < brush.h; y++) for (let x = 0; x < brush.w; x++) { const id = brush.ids[y][x]; if (id || brush.w * brush.h > 1) changed = (id ? K.paint(d, w, hh, layer, t.x + x, t.y + y, id) : K.erase(d, w, hh, layer === "auto" ? 2 : layer, t.x + x, t.y + y)) || changed; } }
    else if (tool === "erase") changed = K.erase(d, w, hh, layer, t.x, t.y);
    else if (tool === "region") changed = K.setRegion(d, w, hh, t.x, t.y, region);
    else if (tool === "shadow") { if (!stroke.seen) stroke.seen = {}; const k = t.x + "," + t.y + "," + t.qx + t.qy; if (!stroke.seen[k]) { stroke.seen[k] = 1; changed = K.toggleShadow(d, w, hh, t.x, t.y, t.qy * 2 + t.qx); } }
    if (changed) { stroke.n++; const cells = []; for (let y = 0; y < brush.h; y++) for (let x = 0; x < brush.w; x++) cells.push([t.x + x, t.y + y]); st.drawCells(tool === "pen" ? cells : [[t.x, t.y]]); }
  }
  function down(t, e) {
    if (!t || !st.raw) return;
    if (tool === "pick" || e.altKey) return pickAt(t);
    if (tool === "fill") { begin(); const id = brush.ids[0][0]; const n = K.fill(stroke.data, st.raw.width, st.raw.height, layer, t.x, t.y, id); if (n) { st.drawBase(); finish("Filled " + n + " tiles"); } else stroke = null; return; }
    if (tool === "rect") { rectFrom = t; begin(); return; }
    begin(); apply(t, e);
  }
  function drag(t, e) { hoverT = t; if (!stroke) return; if (tool === "rect") { st.drawOver(); return; } apply(t, e); st.drawOver(); }
  function up(t) {
    if (!stroke) return;
    if (tool === "rect" && rectFrom && t) { const id = tool === "rect" ? brush.ids[0][0] : 0; const n = K.rect(stroke.data, st.raw.width, st.raw.height, layer, rectFrom.x, rectFrom.y, t.x, t.y, id); rectFrom = null; if (n) { st.drawBase(); finish((id ? "Painted a box of " : "Cleared a box of ") + n + " tiles"); } else { stroke = null; st.reload(); } return; }
    if (stroke.n) finish({ pen: "Painted tiles", erase: "Erased tiles", region: "Painted regions", shadow: "Shadows" }[tool] || "Map tiles"); else { stroke = null; st.reload(); }
  }
  function finish(label) { const data = stroke.data; stroke = null; SW.edit.put("Map", mapId, { data }, label + " on " + UI.mapName(mapId)); }
  function pickAt(t) {
    const r = st.raw, w = r.width, hh = r.height, z = layer === "auto" ? [3, 2, 1, 0].find(l => r.data[(l * hh + t.y) * w + t.x]) : layer;
    const id = z == null ? 0 : r.data[(z * hh + t.y) * w + t.x]; brush = { w: 1, h: 1, ids: [[K.isAuto(id) ? K.autoBase(id) : id]] };
    if (id) { sheet = K.sheetOf(id) || sheet; palSel = null; paintSheets(); paintPalette(); }
    if (tool === "pick") tool = "pen"; paintTools(); paintCur(); SW.toast(id ? "Picked " + K.sheetOf(id) + " tile from layer " + (z + 1) : "Nothing there on that layer");
  }
  function dbl(t) { const ev = st.eventAt(t); if (ev && SW.views.events) SW.views.events.open(mapId, ev.id); }

  /* overlay: the brush under the cursor, the box being drawn */
  function overlay(g) {
    if (st.showEvents === false) { g.clearRect(0, 0, st.over.width, st.over.height); }
    if (tool === "rect" && rectFrom && hoverT) { const x0 = Math.min(rectFrom.x, hoverT.x), y0 = Math.min(rectFrom.y, hoverT.y), w = Math.abs(hoverT.x - rectFrom.x) + 1, hh = Math.abs(hoverT.y - rectFrom.y) + 1;
      g.fillStyle = "rgba(217,154,30,.25)"; g.fillRect(x0 * T, y0 * T, w * T, hh * T); g.strokeStyle = "#D99A1E"; g.lineWidth = 4; g.strokeRect(x0 * T + 2, y0 * T + 2, w * T - 4, hh * T - 4); return; }
    if (!hoverT) return;
    if (tool === "pen") { g.globalAlpha = .6; for (let y = 0; y < brush.h; y++) for (let x = 0; x < brush.w; x++) { const id = brush.ids[y][x]; if (id) SW.tiles.drawTile(g, st.sheets, K.swatchId(id), (hoverT.x + x) * T, (hoverT.y + y) * T, T); } g.globalAlpha = 1; }
    g.strokeStyle = tool === "erase" ? "#B03A2E" : "#D99A1E"; g.lineWidth = 3;
    const bw = tool === "pen" ? brush.w : 1, bh = tool === "pen" ? brush.h : 1;
    if (tool === "shadow") g.strokeRect(hoverT.x * T + hoverT.qx * 24 + 1, hoverT.y * T + hoverT.qy * 24 + 1, 22, 22); else g.strokeRect(hoverT.x * T + 1.5, hoverT.y * T + 1.5, bw * T - 3, bh * T - 3);
  }

  /* ---------- map settings ---------- */
  function paintProps() {
    const r = st.raw; if (!r) return; const p = S.project, ts = SW.edit.list("Tilesets");
    const put = (fields, label) => SW.edit.put("Map", mapId, fields, label + " on " + UI.mapName(mapId));
    let nw = r.width, nh = r.height, ax = 0, ay = 0;
    const anchor = h("div", { class: "mk-anchor", title: "Where the old map stays when the size changes" }, ...[0, .5, 1].flatMap(y => [0, .5, 1].map(x => h("button", { class: x === ax && y === ay ? "on" : "", onclick: e => { ax = x; ay = y; [...anchor.children].forEach(b => b.classList.remove("on")); e.target.classList.add("on"); } }, ""))));
    const evs = (r.events || []).filter(Boolean);
    props.replaceChildren(...[
      h("h3", null, UI.mapName(mapId)), h("div", { class: "muted", style: { fontSize: "13px" } }, "Map " + mapId + " · " + r.width + " × " + r.height + " · " + evs.length + " events"),
      SW.edit.has("Map", mapId) ? h("div", { class: "mk-warn" }, "Changed here, not in the game yet. Ctrl Z undoes, the Changes chip at the top lists everything, “Write to a game copy” saves it.") : null,
      h("div", { class: "sideh" }, "In the map list"),
      h("div", { class: "mk-row" }, h("label", null, "Name"), h("input", { class: "field", value: UI.mapName(mapId), onchange: e => { const i = SW.edit.get("MapInfos", mapId); if (i && e.target.value.trim()) SW.edit.put("MapInfos", mapId, Object.assign({}, i, { name: e.target.value.trim() }), "Rename map " + mapId); } })),
      h("div", { class: "mk-row" }, h("label", null, "Inside"), h("select", { class: "field", onchange: e => { const i = SW.edit.get("MapInfos", mapId); if (i) SW.edit.put("MapInfos", mapId, Object.assign({}, i, { parentId: +e.target.value }), "Move " + UI.mapName(mapId) + " in the list"); } }, ...parentOptions((SW.edit.get("MapInfos", mapId) || {}).parentId || 0, mapId))),
      h("div", { class: "sideh" }, "Shown in the game"),
      h("div", { class: "mk-row" }, h("label", null, "Place name"), h("input", { class: "field", value: r.displayName || "", placeholder: "(none)", onchange: e => put({ displayName: e.target.value }, "Place name") })),
      h("div", { class: "sideh" }, "Tiles"),
      h("div", { class: "mk-row" }, h("label", null, "Tileset"), h("select", { class: "field", onchange: e => put({ tilesetId: +e.target.value }, "Tileset") }, ...ts.map((t, i) => t ? h("option", { value: i, selected: i === r.tilesetId }, i + " · " + (t.name || "Tileset " + i)) : null))),
      h("div", { class: "sideh" }, "Size"),
      h("div", { class: "mk-row" }, h("label", null, "Width"), h("input", { type: "number", class: "field", min: 1, max: 256, value: r.width, oninput: e => { nw = Math.max(1, Math.min(256, +e.target.value || 1)); } }),
        h("label", { style: { minWidth: 0 } }, "Height"), h("input", { type: "number", class: "field", min: 1, max: 256, value: r.height, oninput: e => { nh = Math.max(1, Math.min(256, +e.target.value || 1)); } })),
      h("div", { class: "mk-row" }, h("label", null, "Keep at"), anchor, h("button", { class: "btn small", onclick: () => { if (nw === r.width && nh === r.height) return SW.toast("Same size, nothing to change.");
        const res = K.resize(st.raw, nw, nh, ax, ay); put({ width: res.width, height: res.height, data: res.data, events: res.events }, "Size " + nw + " × " + nh);
        SW.toast("Now " + nw + " × " + nh + (res.outside.length ? ". Moved inside the edge: " + res.outside.join(", ") : "")); } }, "Change size")),
      h("div", { class: "sideh" }, "Music"),
      h("div", { class: "mk-row" }, h("label", null, "Plays here"), soundSelect("audio/bgm", r.autoplayBgm && r.bgm ? r.bgm.name : "", name => put({ autoplayBgm: !!name, bgm: Object.assign({ volume: 90, pitch: 100, pan: 0 }, r.bgm || {}, { name }) }, "Music"))),
      h("div", { class: "mk-row" }, h("label", null, "Running"), h("label", { style: { minWidth: 0 } }, h("input", { type: "checkbox", checked: !r.disableDashing, onchange: e => put({ disableDashing: !e.target.checked }, "Running") }), " allowed")),
      h("div", { class: "sideh" }, "Fights"),
      h("div", { class: "mk-hint" }, (r.encounterList || []).length ? (r.encounterList.length + " kinds of random fight, one about every " + (r.encounterStep || 30) + " steps.") : "No random fights here."),
      SW.views.battles ? h("button", { class: "btn small", onclick: () => { SW.setView("battles"); SW.views.battles.openMap && SW.views.battles.openMap(mapId); } }, "Edit fights in Battles") : null,
      h("div", { class: "sideh" }, "Note"),
      h("textarea", { class: "field", style: { width: "100%", minHeight: "60px" }, value: r.note || "", onchange: e => put({ note: e.target.value }, "Map note") }),
      h("div", { class: "sideh" }, "Events"),
      h("div", { class: "mk-hint" }, "Double-click an event on the map to edit it. "), SW.views.events ? h("button", { class: "btn small", onclick: () => SW.views.events.open(mapId) }, "Open the event editor") : null,
      h("div", { class: "sideh" }, "How to"),
      h("div", { class: "mk-hint" }, "Pick a tile on the left (drag across objects for a stamp). Left button paints; middle or right button, or Space + drag, moves the map; wheel zooms. Alt + click picks the tile under the cursor.")].filter(Boolean));
    props.querySelectorAll("textarea").forEach(t => { t.value = r.note || ""; });
  }
  function soundSelect(folder, value, done) {
    const s = h("select", { class: "field", onchange: e => done(e.target.value) }, h("option", { value: "" }, "(none)"), value ? h("option", { value, selected: true }, value) : null);
    UI.listFolder(folder).then(names => names.forEach(n => { if (n !== value) s.appendChild(h("option", { value: n }, n)); }));
    return s;
  }
})();
