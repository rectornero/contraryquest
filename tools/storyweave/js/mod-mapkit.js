/* TZERØ StoryWeave · shared map stage for the explorer, map editor, event editor and cutscene mover
   (our own studio code, 30 Dec 2026). A map drawn from Nero's own tiles with Nero's changes laid over it
   (SW.edit.get("Map", id)), pan and zoom, events drawn with their sprites, and a few helpers the editors share
   (map and tile picker, readable names for characters, items, flags). Tiles and sprites are drawn in this browser
   only and never copied anywhere. */
(function () {
  const SW = window.SW, { h } = SW.dom, S = SW.state, K = SW.mapkit, T = 48;
  const UI = SW.mapui = {};

  /* the map as it is now: raw MV map with Nero's changes, and a readable copy (events as scripts) */
  UI.raw = id => SW.edit.get("Map", id);
  UI.read = id => { const p = S.project, r = UI.raw(id); if (!r) return null; const m = SW.mv.readMap(id, r, p.db); Object.defineProperty(m, "raw", { value: r, enumerable: false }); return m; };
  UI.mapName = id => { const i = S.project && SW.edit.get("MapInfos", id); return i ? i.name : "Map " + id; };
  UI.mapIds = () => { const p = S.project; return p ? p.tree.map(t => t.id).filter(id => UI.raw(id)) : []; };
  UI.who = (code, mapRaw) => code === -1 ? "the player" : code === 0 ? "this event" : ((mapRaw && mapRaw.events[code]) ? mapRaw.events[code].name : "event " + code);
  UI.listName = (file, id) => { const l = SW.edit.list(file), x = l[id]; return x && x.name ? x.name : (file.replace(/s$/, "") + " " + id); };
  UI.swName = id => { const s = SW.edit.get("System", 0) || {}; return (s.switches && s.switches[id]) || ("flag " + id); };
  UI.varName = id => { const s = SW.edit.get("System", 0) || {}; return id === SW.CQ.stepVar ? "Story step" : (s.variables && s.variables[id]) || ("number " + id); };
  UI.dirName = d => ({ 2: "down", 4: "left", 6: "right", 8: "up" })[d] || "as before";

  /* character images for a sprite (cached by the project loader) */
  UI.charImage = name => name ? S.project.image("img/characters/" + name + ".png") : Promise.resolve(null);
  /* files in an img folder: real folder via its handle; the demo knows its own pictures; else none (type a name) */
  UI.listFolder = async function (folder) {
    const p = S.project; if (!p) return [];
    if (p.src.kind === "demo") return Object.keys(SW.demo.images()).filter(k => k.startsWith(folder + "/")).map(k => k.slice(folder.length + 1).replace(/\.png$/, ""));
    if (!p.src.handle) return [];
    try { let d = p.src.handle; for (const part of folder.split("/")) d = await d.getDirectoryHandle(part); const out = [];
      for await (const [name, hd] of d.entries()) if (hd.kind === "file" && /\.(png|ogg|m4a)$/i.test(name)) out.push(name.replace(/\.(png|ogg|m4a)$/i, ""));
      return [...new Set(out)].sort(); } catch (e) { return []; }
  };

  /* ---------- the stage ---------- */
  UI.stage = function (host, opt) {
    opt = opt || {};
    const st = { id: null, raw: null, sheets: [], cam: { z: 1, x: 0, y: 0 }, step: null };
    const world = h("div", { class: "world" }), base = h("canvas"), over = h("canvas", { class: "over" });
    world.append(base, over); host.classList.add("mk-stage"); host.appendChild(world);
    const coord = h("div", { class: "coord hidden" }); host.appendChild(coord); st.host = host; st.base = base; st.over = over;
    const apply = () => { world.style.transform = "translate(" + st.cam.x + "px," + st.cam.y + "px) scale(" + st.cam.z + ")"; };
    st.apply = apply;
    st.fit = function () { if (!st.raw) return; const r = host.getBoundingClientRect(), W = st.raw.width * T, H = st.raw.height * T, pad = opt.pad == null ? 40 : opt.pad;
      const z = Math.min((r.width - pad * 2) / W, (r.height - pad * 2) / H, 2); st.cam.z = Math.max(.08, z); st.cam.x = (r.width - W * st.cam.z) / 2; st.cam.y = (r.height - H * st.cam.z) / 2; apply(); };
    st.center = function (x, y, z) { const r = host.getBoundingClientRect(); if (z) st.cam.z = z; st.cam.x = r.width / 2 - (x + .5) * T * st.cam.z; st.cam.y = r.height / 2 - (y + .5) * T * st.cam.z; apply(); };
    st.zoomAt = function (px, py, f) { const z = Math.max(.08, Math.min(4, st.cam.z * f)); st.cam.x = px - (px - st.cam.x) * z / st.cam.z; st.cam.y = py - (py - st.cam.y) * z / st.cam.z; st.cam.z = z; apply(); };
    st.tileAt = function (e) { if (!st.raw) return null; const r = host.getBoundingClientRect(), fx = (e.clientX - r.left - st.cam.x) / st.cam.z / T, fy = (e.clientY - r.top - st.cam.y) / st.cam.z / T;
      const x = Math.floor(fx), y = Math.floor(fy); return x >= 0 && y >= 0 && x < st.raw.width && y < st.raw.height ? { x, y, qx: fx - x < .5 ? 0 : 1, qy: fy - y < .5 ? 0 : 1 } : null; };
    st.eventAt = t => t && st.raw ? (st.raw.events || []).find(e => e && e.x === t.x && e.y === t.y) || null : null;

    /* load a map (raw with Nero's changes) and draw it */
    st.setMap = async function (id, keepCam) {
      const p = S.project; st.id = id; st.raw = UI.raw(id); if (!st.raw) return;
      st.sheets = await SW.render.sheetsFor(p, st.raw); base.width = over.width = st.raw.width * T; base.height = over.height = st.raw.height * T;
      st.drawBase(); if (!keepCam) st.fit(); st.drawOver();
    };
    /* the map changed (an edit): take the new raw, redraw all or only some cells */
    st.reload = function (cells) {
      const r = UI.raw(st.id); if (!r) return; const sized = r.width !== st.raw.width || r.height !== st.raw.height || r.tilesetId !== st.raw.tilesetId; st.raw = r;
      if (sized) return st.setMap(st.id, true);
      if (cells) st.drawCells(cells); else st.drawBase(); st.drawOver();
    };
    st.drawBase = function () { const g = base.getContext("2d"); g.clearRect(0, 0, base.width, base.height); SW.tiles.drawMap(g, st.raw, st.sheets, T, { regions: !!st.regions }); if (st.grid) grid(g); if (st.passage) passage(g); };
    st.drawCells = function (cells) {
      const g = base.getContext("2d"), r = st.raw, w = r.width, hh = r.height, seen = {};
      cells.forEach(([cx, cy]) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const x = cx + dx, y = cy + dy; if (x < 0 || y < 0 || x >= w || y >= hh || seen[x + "," + y]) continue; seen[x + "," + y] = 1;
        g.clearRect(x * T, y * T, T, T);
        for (let z = 0; z < 4; z++) { const id = r.data[(z * hh + y) * w + x] || 0; if (z >= 2 && !id) continue; SW.tiles.drawTile(g, st.sheets, id, x * T, y * T, T); }
        const b = r.data[(4 * hh + y) * w + x] || 0; if (b) { g.fillStyle = "rgba(0,0,0,.45)"; for (let i = 0; i < 4; i++) if (b & (1 << i)) g.fillRect(x * T + (i % 2) * 24, y * T + Math.floor(i / 2) * 24, 24, 24); }
        if (st.regions) { const rg = r.data[(5 * hh + y) * w + x] || 0; if (rg) { g.fillStyle = "rgba(35,48,90,.35)"; g.fillRect(x * T, y * T, T, T); g.fillStyle = "#fff"; g.font = "19px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(rg, x * T + 24, y * T + 24); } }
        if (st.grid) { g.strokeStyle = "rgba(28,38,71,.18)"; g.lineWidth = 1; g.strokeRect(x * T + .5, y * T + .5, T - 1, T - 1); }
        if (st.passage) passCell(g, x, y); } });
    };
    function grid(g) { g.strokeStyle = "rgba(28,38,71,.18)"; g.lineWidth = 1; g.beginPath(); for (let x = 0; x <= st.raw.width; x++) { g.moveTo(x * T + .5, 0); g.lineTo(x * T + .5, st.raw.height * T); } for (let y = 0; y <= st.raw.height; y++) { g.moveTo(0, y * T + .5); g.lineTo(st.raw.width * T, y * T + .5); } g.stroke(); }
    function passCell(g, x, y) { const ts = S.project.files.Tilesets[st.raw.tilesetId]; if (!ts) return; const b = K.blocked(ts.flags, st.raw.data, st.raw.width, st.raw.height, x, y);
      g.strokeStyle = b ? "rgba(176,58,46,.85)" : "rgba(124,140,34,.7)"; g.lineWidth = 3; g.beginPath();
      if (b) { g.moveTo(x * T + 16, y * T + 16); g.lineTo(x * T + 32, y * T + 32); g.moveTo(x * T + 32, y * T + 16); g.lineTo(x * T + 16, y * T + 32); } else g.arc(x * T + 24, y * T + 24, 7, 0, 7); g.stroke(); }
    function passage(g) { for (let y = 0; y < st.raw.height; y++) for (let x = 0; x < st.raw.width; x++) passCell(g, x, y); }

    /* overlay: events (sprite of the page that is live at the story step, else page 1), then the caller's drawing */
    st.drawOver = function () {
      const g = over.getContext("2d"); g.clearRect(0, 0, over.width, over.height); if (!st.raw) return;
      if (opt.events !== false) (st.raw.events || []).forEach(ev => { if (!ev) return; drawEvent(g, ev); });
      if (opt.overlay) opt.overlay(g, st);
    };
    st.pageOf = function (ev) {
      if (st.step == null) return ev.pages[0];
      const m = SW.mv.readMap(st.id, { width: 1, height: 1, data: [], events: [null, Object.assign({}, ev, { id: 1 })] }, S.project.db);
      const e1 = m.events[0]; const live = e1 ? SW.mv.livePage(e1, st.step, S.project.ix.known) : 1; return live ? ev.pages[live - 1] : null;
    };
    function drawEvent(g, ev, pose) {
      const pg = st.pageOf(ev), x = pose ? pose.x : ev.x, y = pose ? pose.y : ev.y, im = pg && pg.image;
      const asleep = !pg; g.globalAlpha = asleep ? .35 : 1;
      if (im && im.tileId > 0) SW.tiles.drawTile(g, st.sheets, im.tileId, x * T, y * T, T);
      else if (im && im.characterName) { const img = cache[im.characterName]; if (img) SW.tiles.drawCharacter(g, img, Object.assign({}, im, pose ? { direction: pose.dir, pattern: pose.pattern == null ? 1 : pose.pattern } : {}), x * T, y * T, T); else if (img === undefined) { cache[im.characterName] = null; UI.charImage(im.characterName).then(i => { cache[im.characterName] = i || false; st.drawOver(); }); } }
      if (opt.marks !== false) { g.strokeStyle = asleep ? "rgba(35,48,90,.5)" : "rgba(251,247,236,.9)"; g.setLineDash(asleep ? [4, 4] : []); g.lineWidth = 2; g.strokeRect(x * T + 3, y * T + 3, T - 6, T - 6); g.setLineDash([]); }
      g.globalAlpha = 1;
    }
    const cache = {};
    st.drawEvent = drawEvent;
    st.drawSprite = function (g, image, x, y, dir, pattern) { if (!image) return; if (image.tileId > 0) return SW.tiles.drawTile(g, st.sheets, image.tileId, x * T, y * T, T);
      const img = cache[image.characterName]; if (img) SW.tiles.drawCharacter(g, img, Object.assign({}, image, { direction: dir || image.direction, pattern: pattern == null ? 1 : pattern }), x * T, y * T, T);
      else if (img === undefined && image.characterName) { cache[image.characterName] = null; UI.charImage(image.characterName).then(i => { cache[image.characterName] = i || false; st.drawOver(); }); } };

    /* pan with the middle/right button or space (left button belongs to the tool), wheel to zoom */
    let drag = null, space = false;
    host.addEventListener("pointerdown", e => {
      if (e.target.closest(".mk-ui")) return;
      const t = st.tileAt(e);
      if (e.button === 1 || e.button === 2 || space || opt.panLeft || (!opt.onDown && e.button === 0)) { drag = { x: e.clientX, y: e.clientY, cx: st.cam.x, cy: st.cam.y, moved: false, tool: false, t }; host.setPointerCapture(e.pointerId); host.classList.add("drag"); e.preventDefault(); return; }
      if (opt.onDown) { drag = { tool: true }; host.setPointerCapture(e.pointerId); opt.onDown(t, e); }
    });
    host.addEventListener("pointermove", e => {
      const t = st.tileAt(e); coord.classList.toggle("hidden", !t); if (t) coord.textContent = "x " + t.x + " · y " + t.y + (opt.coordText ? opt.coordText(t) : "");
      if (drag && !drag.tool) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true; st.cam.x = drag.cx + dx; st.cam.y = drag.cy + dy; apply(); return; }
      if (drag && drag.tool && opt.onDrag) opt.onDrag(t, e); else if (opt.onHover) opt.onHover(t, e);
    });
    const up = e => { if (!drag) return; const d = drag; drag = null; host.classList.remove("drag");
      if (d.tool) { opt.onUp && opt.onUp(st.tileAt(e), e); } else if (!d.moved && opt.onClick && e.button === 0) opt.onClick(d.t, e); };
    host.addEventListener("pointerup", up); host.addEventListener("pointercancel", up);
    host.addEventListener("dblclick", e => { if (opt.onDouble) opt.onDouble(st.tileAt(e), e); });
    host.addEventListener("contextmenu", e => e.preventDefault());
    host.addEventListener("wheel", e => { e.preventDefault(); const r = host.getBoundingClientRect(); st.zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * .0015)); }, { passive: false });
    window.addEventListener("keydown", e => { if (e.code === "Space" && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { space = true; host.classList.add("panning"); } });
    window.addEventListener("keyup", e => { if (e.code === "Space") { space = false; host.classList.remove("panning"); } });
    window.addEventListener("resize", () => { if (st.raw && host.offsetParent) apply(); });
    return st;
  };

  /* ---------- a small map + tile picker (for "Go to a map" and "Place a character") ---------- */
  UI.pickTile = function (title, start, done) {
    const p = S.project; let mapId = start && start.mapId || UI.mapIds()[0], sel = start && start.x != null ? { x: start.x, y: start.y } : null, lockMap = start && start.lockMap;
    const ov = h("div", { class: "overlay mk-pick" }), host = h("div", { class: "mk-pickstage" });
    const list = h("div", { class: "mk-picklist" }), info = h("div", { class: "muted" });
    const st = UI.stage(host, { pad: 16, onClick: t => { if (!t) return; sel = t; st.drawOver(); info.textContent = UI.mapName(mapId) + " · x " + t.x + ", y " + t.y; ok.disabled = false; },
      overlay: g => { if (sel) { g.strokeStyle = "#D99A1E"; g.lineWidth = 5; g.strokeRect(sel.x * T + 2, sel.y * T + 2, T - 4, T - 4); g.fillStyle = "rgba(217,154,30,.25)"; g.fillRect(sel.x * T, sel.y * T, T, T); } } });
    const paintList = () => list.replaceChildren(...UI.mapIds().filter(id => !lockMap || id === mapId).map(id => h("div", { class: "pi" + (id === mapId ? " on" : ""), onclick: () => { mapId = id; sel = null; ok.disabled = true; info.textContent = "Click a tile on " + UI.mapName(id); st.setMap(id); paintList(); } }, h("b", null, UI.mapName(id)), h("span", { class: "muted" }, " #" + id))));
    const ok = h("button", { class: "btn solid", disabled: !sel, onclick: () => { ov.remove(); done({ mapId, x: sel.x, y: sel.y }); } }, "Use this tile");
    ov.appendChild(h("div", { class: "panel mk-pickpanel" }, h("div", { class: "mk-pickhead" }, h("h2", null, title), info),
      h("div", { class: "mk-pickbody" }, list, host), h("div", { class: "row" }, h("button", { class: "btn ghost", onclick: () => ov.remove() }, "Cancel"), ok)));
    document.body.appendChild(ov); paintList(); info.textContent = sel ? UI.mapName(mapId) + " · x " + sel.x + ", y " + sel.y : "Click a tile";
    requestAnimationFrame(() => st.setMap(mapId).then(() => { if (sel) st.drawOver(); }));
  };

  /* ---------- readable one-line text for a command block (lists, timelines) ---------- */
  UI.blockText = function (b, mapRaw) {
    const p = b.params || [], C = K.CMD[b.code];
    switch (b.type) {
      case "text": return (p[4] || SW.state.project.db.faceActor[p[0] + "#" + (p[1] | 0)] || SW.state.project.db.faceActor[p[0]] || "") + (p[4] || p[0] ? ": " : "") + (b.lines || []).join(" ");
      case "choice": return "Choice: " + (p[0] || []).join(" / ");
      case "if": return "If " + UI.condText(p);
      case "loop": return "Repeat";
      case "battle": return "Battle: " + (p[0] === 0 ? UI.listName("Troops", p[1]) : p[0] === 2 ? "from this map's encounters" : "troop from a number") + (p[2] ? " · can run" : "") + (p[3] ? " · can lose" : "");
      case "route": { const r = p[1] || { list: [] }, n = (r.list || []).filter(m => m.code).length; return "Move " + UI.who(p[0], mapRaw) + ": " + routeSummary(r.list) + (r.wait ? "" : " (no wait)") + (n ? "" : " (empty)"); }
      case "comment": return "✎ " + b.lines.join(" ");
      case "script": return "Script: " + b.lines.join(" ").slice(0, 60);
      case "scroll": return "Scrolling text: " + (b.lines || []).join(" ").slice(0, 60);
    }
    if (!C) { const r = SW.mv.readList([{ code: b.code, indent: 0, parameters: p }], SW.state.project.db, SW.CQ, { sets: [], reads: [], items: [], exits: [], commons: [], plugins: [], battles: [] })[0];
      return r ? (r.text || r.t) : "Command " + b.code + " (kept as RPG Maker wrote it)"; }
    switch (b.code) {
      case 121: return "Flag " + UI.swName(p[0]) + (p[2] === 0 ? " on" : " off");
      case 122: return UI.varName(p[0]) + " " + ["becomes", "plus", "minus", "times", "divided by", "remainder"][p[2] | 0] + " " + (p[3] === 0 ? p[4] : "(" + ["", "a number", "random", "game data", "script"][p[3]] + ")");
      case 123: return "Self flag " + p[0] + (p[1] === 0 ? " on" : " off");
      case 125: return (p[0] === 0 ? "Give " : "Take ") + (p[1] === 0 ? p[2] : "some") + " gold";
      case 126: case 127: case 128: return (p[1] === 0 ? "Give " : "Take ") + UI.listName({ 126: "Items", 127: "Weapons", 128: "Armors" }[b.code], p[0]) + (p[3] > 1 ? " ×" + p[3] : "");
      case 129: return UI.listName("Actors", p[0]) + (p[1] === 0 ? " joins" : " leaves");
      case 201: return p[0] === 0 ? "Go to " + UI.mapName(p[1]) + " (" + p[2] + ", " + p[3] + ")" : "Go to a map from numbers";
      case 203: return "Place " + UI.who(p[0], mapRaw) + (p[1] === 0 ? " at " + p[2] + ", " + p[3] : "");
      case 204: return "Camera " + p[1] + " tiles " + UI.dirName(p[0]);
      case 230: return "Wait " + (p[0] / 60).toFixed(p[0] % 60 ? 1 : 0) + " s";
      case 212: return "Animation " + p[1] + " on " + UI.who(p[0], mapRaw);
      case 213: return "Balloon on " + UI.who(p[0], mapRaw);
      case 241: case 250: return C.name + ": " + ((p[0] && p[0].name) || "none");
      case 117: return "Common event: " + UI.listName("CommonEvents", p[0]);
      case 356: return "Plugin: " + p[0];
    }
    return C.name;
  };
  UI.condText = function (p) {
    switch (p[0]) {
      case 0: return "flag " + UI.swName(p[1]) + " is " + (p[2] === 0 ? "on" : "off");
      case 1: return UI.varName(p[1]) + " " + ["=", "≥", "≤", ">", "<", "≠"][p[4] | 0] + " " + (p[2] === 0 ? p[3] : UI.varName(p[3]));
      case 2: return "self flag " + p[1] + " is " + (p[2] === 0 ? "on" : "off");
      case 4: return UI.listName("Actors", p[1]) + " is in the party";
      case 7: return "gold " + ["≥", "≤", "<"][p[2] | 0] + " " + p[1];
      case 8: return "the party has " + UI.listName("Items", p[1]);
      case 12: return "script: " + String(p[1] || "").slice(0, 50);
    }
    return "a condition RPG Maker wrote (kept as is)";
  };
  function routeSummary(list) {
    const out = []; let last = null, n = 0;
    (list || []).forEach(m => { if (!m.code) return; const nm = K.ROUTE_NAMES[m.code] || "step"; const k = m.code <= 8 ? nm : null;
      if (k && k === last) { n++; out[out.length - 1] = n + "× " + k.replace("step ", ""); } else { last = k; n = 1; out.push(k ? k.replace("step ", "1× ") : nm + (m.code === 15 ? " " + m.parameters[0] : m.code === 29 ? " " + m.parameters[0] : "")); } });
    return out.slice(0, 6).join(", ") + (out.length > 6 ? "…" : "") || "no steps";
  }
  UI.routeSummary = routeSummary;
})();
