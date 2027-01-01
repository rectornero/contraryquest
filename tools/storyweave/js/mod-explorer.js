/* RPG Weaver · Explorer: the whole game as one map (our own studio code; redone 1 Jan 2027 on Nero's notes).
   Nero 1 Jan: "I need a way to see the entire game map, and, inside, maps, routes, etc."
   Every map is drawn with the game's own tiles on one big world. Maps whose doors sit on facing edges are joined so the
   ground runs on; houses and caves hang beside the place you enter them from; areas (episodes) get a frame each.
   Zoom from the whole game down to single tiles: close up the people stand where they are at the story step. On top:
   doors, the story route in step order, story moments, fights. Click a map, a door or a moment to see it on the right;
   a door takes you through in one click. Read-only: it changes nothing in the game. */
(function () {
  const SW = window.SW, { h, $ } = SW.dom, S = SW.state, K = SW.mapkit, UI = SW.mapui, T = 48, LO = 8, HI_PX = 15, HI_MAX = 8;
  let sec, side, host, plane, svg, marks, labels, mini, card, bar;
  let atlas = null, world = null, nodes = [], sel = null, tab = "places", who = null, q = "", built = false;
  const cam = { z: .1, x: 0, y: 0 };
  const show = { doors: true, route: true, moments: true, fights: true, names: true };
  const los = {}, his = new Map();
  const store = k => "explorer:" + k + ":" + (S.project ? S.project.title : "");
  const ic = n => h("i", { class: "ic", html: SW.iconSvg(n) || "" });
  const SVGNS = "http://www.w3.org/2000/svg";
  const sv = (tag, attrs) => { const e = document.createElementNS(SVGNS, tag); Object.keys(attrs || {}).forEach(k => e.setAttribute(k, attrs[k])); return e; };

  const M = {
    name: "explorer", label: "Explorer", key: "x", title: "Explorer: the whole game as one map, with its places, doors and story route", shape: "50% 50% 50% 4px",
    init(section) {
      sec = section; sec.classList.add("mk-explorer", "mk-atlas", "rwp");
      side = h("aside", { class: "side mk-aside" });
      host = h("div", { class: "mk-ahost" });
      plane = h("div", { class: "mk-aplane" }); labels = h("div", { class: "mk-alabels" }); marks = h("div", { class: "mk-amarks" });
      svg = sv("svg", { class: "mk-alinks" });
      plane.append(svg, labels, marks); host.appendChild(plane);
      bar = h("div", { class: "tools mk-ui mk-abar" }); host.appendChild(bar);
      mini = h("canvas", { class: "mk-ui mk-amini", width: 220, height: 150, title: "The whole game. Click or drag to move there." }); host.appendChild(mini);
      card = h("aside", { class: "card mk-card" });
      sec.append(side, host, card);
      wire();
      SW.on((what, d) => {
        if (what === "project") { built = false; sel = null; atlas = null; Object.keys(los).forEach(k => delete los[k]); his.clear(); }
        if (what === "step" && S.view === "explorer" && atlas) { his.forEach(x => { x.step = -1; }); paintMarks(); upgrade(); paintSide(); paintCard(); }
        if (what === "edit" && (!d.file || d.file === "Map" || d.file === "MapInfos")) { built = false; if (d.file === "Map") { delete los[d.id]; his.delete(d.id); } else if (!d.file) { Object.keys(los).forEach(k => delete los[k]); his.clear(); } if (S.view === "explorer") M.show(); }
        if (what === "escape" && S.view === "explorer" && sel) { sel = null; paintAll(); }
      });
    },
    show() {
      const first = !atlas; if (!built) build(); paintBar(); paintAll();
      if (first) requestAnimationFrame(() => { const saved = SW.store.get(store("cam"), null); if (saved && saved.z) { Object.assign(cam, saved); apply(); } else fitAll(); });
    },
    /* other tools can send Nero here: SW.views.explorer.openNode(mapId, eventId, page) */
    openNode(mid, eid, page) { SW.setView("explorer"); const n = nodes.find(x => x.mapId === mid && x.eventId === eid && (!page || x.page === page)); if (n) pick(n); else if (eid != null) pickEvent(mid, eid); else pickMap(mid, true); },
    openMap(mid) { SW.setView("explorer"); pickMap(mid, true); }
  };
  SW.module(M);

  /* ---------- data: every map as it is now, its area, its doors, the story moments, the layout ---------- */
  function areaOf(id) {
    const ep = SW.CQ.episodes.find(e => id >= e.maps[0] && id <= e.maps[1]); if (ep) return { key: ep.key, name: ep.name, color: ep.color };
    let i = SW.edit.get("MapInfos", id), top = i, g = 0; while (i && i.parentId && g++ < 20) { i = SW.edit.get("MapInfos", i.parentId); if (i) top = i; }
    return top && top.id !== id ? { key: "t" + top.id, name: top.name, color: "none" } : { key: "other", name: "Other places", color: "none" };
  }
  function build() {
    const p = S.project; if (!p) return;
    const maps = UI.mapIds().map(id => UI.read(id)).filter(m => m && m.width * m.height > 4);
    const links = K.teleports(maps);
    const areaInfo = {};
    const input = maps.map(m => { const a = areaOf(m.id); areaInfo[a.key] = a; return { id: m.id, width: m.width, height: m.height, area: a.key, areaName: a.name }; });
    atlas = K.atlasLayout(input, links, { offsets: SW.store.get(store("offsets"), {}) });
    atlas.areaInfo = areaInfo;
    world = { maps, byId: Object.fromEntries(maps.map(m => [m.id, m])), links };
    nodes = [];
    maps.forEach(m => m.events.forEach(ev => { if (ev.kind !== "story" && ev.kind !== "gab") return;
      ev.pages.forEach(pg => { if (!pg.lineCount && !pg.acc.sets.length) return;
        const need = (pg.conds.find(c => c.kind === "step") || {}).value, moved = pg.acc.sets.filter(s => s.kind === "step" && s.value != null).map(s => s.value);
        nodes.push({ key: m.id + ":" + ev.id + ":" + pg.index, mapId: m.id, mapName: m.name, eventId: ev.id, eventName: ev.name, page: pg.index, kind: ev.kind,
          need: need == null ? -1 : need, after: moved.length ? Math.min(...moved) : null, speakers: pg.speakers, faces: pg.faces, line: pg.firstLine, ev, pg }); }); }));
    nodes.sort((a, b) => a.need - b.need || (a.kind === b.kind ? 0 : a.kind === "story" ? -1 : 1) || a.mapId - b.mapId || a.eventId - b.eventId || a.page - b.page);
    built = true;
    paintWorld();
  }
  const doorsFrom = id => world ? world.links.filter(l => l.from === id && l.to != null && world.byId[l.to]) : [];
  const doorsInto = id => world ? world.links.filter(l => l.to === id && world.byId[l.from]) : [];
  const livePage = (m, ev) => { if (!ev) return null; const i = SW.mv.livePage(ev, S.step, S.project.ix.known); return i ? ev.pages[i - 1] : null; };
  const isFoe = ev => !!(ev.mbFoe || ev.mbGroup || ev.kind === "fight");
  const wx = (id, x) => (atlas.pos[id].x + x + .5) * T, wy = (id, y) => (atlas.pos[id].y + y + .5) * T;

  /* ---------- the world: areas, maps (cheap picture far away, full tiles and people up close), labels ---------- */
  function paintWorld() {
    if (!atlas) return; const b = atlas.bounds, W = (b.x1 - b.x + 40) * T, H = (b.y1 - b.y + 40) * T;
    [...plane.querySelectorAll(".mk-aarea,.mk-amap")].forEach(e => e.remove());
    svg.setAttribute("width", W); svg.setAttribute("height", H);
    atlas.areas.forEach(a => { const info = atlas.areaInfo[a.key] || {}, col = SW.colors[info.color] || SW.colors.none;
      plane.insertBefore(h("div", { class: "mk-aarea", style: { left: a.x * T + "px", top: a.y * T + "px", width: a.w * T + "px", height: a.h * T + "px", "--th": col } }), svg); });
    world.maps.forEach(m => { const P = atlas.pos[m.id]; if (!P) return;
      const box = h("div", { class: "mk-amap", "data-id": m.id, style: { left: P.x * T + "px", top: P.y * T + "px", width: P.w * T + "px", height: P.h * T + "px" } }, loCanvas(m));
      plane.insertBefore(box, svg); });
    his.forEach((x, id) => { const box = plane.querySelector('.mk-amap[data-id="' + id + '"]'); if (box) box.appendChild(x.c); else his.delete(id); });
    paintLabels(); paintLinks(); paintMarks(); paintMini();
  }
  function loCanvas(m) {
    const key = m.id + ":" + SW.edit.changes().filter(c => c.file === "Map" && c.id === m.id).map(c => c.when).join();
    if (los[m.id] && los[m.id].key === key) return los[m.id].c;
    const c = h("canvas", { class: "lo", width: m.width * LO, height: m.height * LO }); los[m.id] = { key, c };
    SW.render.sheetsFor(S.project, m.raw).then(sh => { SW.tiles.drawMap(c.getContext("2d"), m.raw, sh, LO); paintMini(); });
    return c;
  }
  /* up close: the map at full size with the people where they stand at this story step (at most HI_MAX at once) */
  function upgrade() {
    if (!atlas || !host.clientWidth) return;
    const px = cam.z * T; if (px < HI_PX) { his.forEach(x => x.c.remove()); his.clear(); return; }
    const r = host.getBoundingClientRect(), vx0 = -cam.x / cam.z / T, vy0 = -cam.y / cam.z / T, vx1 = vx0 + r.width / cam.z / T, vy1 = vy0 + r.height / cam.z / T;
    const vis = world.maps.filter(m => { const P = atlas.pos[m.id]; return P && P.x < vx1 && P.x + P.w > vx0 && P.y < vy1 && P.y + P.h > vy0; })
      .sort((a, b) => a.width * a.height - b.width * b.height).slice(0, HI_MAX);
    his.forEach((x, id) => { if (!vis.some(m => m.id === id)) { x.c.remove(); his.delete(id); } });
    vis.forEach(m => { let x = his.get(m.id);
      if (!x) { x = { c: h("canvas", { class: "hi", width: m.width * T, height: m.height * T }), step: -1 }; his.set(m.id, x); const box = plane.querySelector('.mk-amap[data-id="' + m.id + '"]'); if (box) box.appendChild(x.c); }
      if (x.step !== S.step) { x.step = S.step; drawHi(m, x.c); } });
  }
  async function drawHi(m, c) {
    const sh = await SW.render.sheetsFor(S.project, m.raw), g = c.getContext("2d");
    g.clearRect(0, 0, c.width, c.height); SW.tiles.drawMap(g, m.raw, sh, T);
    for (const ev of m.events) { const pg = livePage(m, ev) || null, raw = m.raw.events[ev.id]; if (!raw) continue;
      const rp = pg ? raw.pages[pg.index - 1] : null, im = rp && rp.image; if (!im) continue;
      if (im.tileId > 0) { SW.tiles.drawTile(g, sh, im.tileId, ev.x * T, ev.y * T, T); continue; }
      if (!im.characterName) continue; const img = await S.project.image("img/characters/" + im.characterName + ".png"); if (img) SW.tiles.drawCharacter(g, img, im, ev.x * T, ev.y * T, T); }
  }
  /* map names over each map; drag a name to move that group of places (kept for this project) */
  function paintLabels() {
    labels.replaceChildren(...atlas.areas.map(a => h("div", { class: "mk-aname area", style: { left: (a.x + 1) * T + "px", top: (a.y + 1) * T + "px" } }, (atlas.areaInfo[a.key] || {}).name || a.name)),
      ...world.maps.map(m => { const P = atlas.pos[m.id]; if (!P) return null; const blk = atlas.blocks.find(b => b.ids.includes(m.id)), isRoot = blk && blk.root === m.id;
        const el = h("div", { class: "mk-aname" + (sel && sel.mapId === m.id ? " on" : "") + (isRoot ? " root" : ""), "data-id": m.id, style: { left: P.x * T + "px", top: P.y * T + "px" },
          title: isRoot ? "Drag to move " + (blk.ids.length > 1 ? "this group of places" : "this place") + "; click to open it" : "Click to open it" },
          isRoot && blk.ids.length > 1 ? ic("map") : null, UI.mapName(m.id));
        el.addEventListener("pointerdown", e => dragBlock(e, m.id, blk, isRoot)); return el; }).filter(Boolean));
  }
  function dragBlock(e, id, blk, isRoot) {
    e.stopPropagation(); const sx = e.clientX, sy = e.clientY; let moved = false; const el = e.currentTarget; el.setPointerCapture(e.pointerId);
    const boxes = blk ? blk.ids.map(i => plane.querySelector('.mk-amap[data-id="' + i + '"]')).filter(Boolean) : [];
    const mv = e2 => { if (!isRoot) return; const dx = (e2.clientX - sx) / cam.z, dy = (e2.clientY - sy) / cam.z; if (Math.abs(dx) + Math.abs(dy) > 6) moved = true; if (moved) boxes.forEach(b => { b.style.translate = dx + "px " + dy + "px"; }); };
    const up = e2 => { el.removeEventListener("pointermove", mv); el.removeEventListener("pointerup", up);
      if (moved) { const dx = Math.round((e2.clientX - sx) / cam.z / T), dy = Math.round((e2.clientY - sy) / cam.z / T), off = SW.store.get(store("offsets"), {}), o = off[blk.root] || { dx: 0, dy: 0 };
        off[blk.root] = { dx: o.dx + dx, dy: o.dy + dy }; SW.store.set(store("offsets"), off); built = false; build(); paintBar(); }
      else pickMap(id, false); };
    el.addEventListener("pointermove", mv); el.addEventListener("pointerup", up);
  }

  /* ---------- lines: doors between places (joined edges get a small seam mark) and the story route ---------- */
  function routePoints() {
    const pts = []; nodes.forEach(n => { if (n.need < 0 || n.kind !== "story" || !atlas.pos[n.mapId]) return; const last = pts[pts.length - 1];
      if (last && last.mapId === n.mapId && last.eventId === n.eventId) return; pts.push({ x: wx(n.mapId, n.ev.x), y: wy(n.mapId, n.ev.y), need: n.need, mapId: n.mapId, eventId: n.eventId, n }); });
    return pts;
  }
  function paintLinks() {
    svg.replaceChildren(); if (!atlas) return;
    const selMap = sel && sel.mapId;
    if (show.doors) {
      const joined = new Set(atlas.joints.map(j => j.link));
      const seen = {};
      world.links.forEach(l => { if (l.to == null || !atlas.pos[l.from] || !atlas.pos[l.to]) return;
        const x1 = wx(l.from, l.x), y1 = wy(l.from, l.y), x2 = wx(l.to, l.tx), y2 = wy(l.to, l.ty), lit = selMap === l.from || selMap === l.to;
        if (joined.has(l) || Math.hypot(x2 - x1, y2 - y1) < T * 2.5) { const k = [l.from, l.to].sort().join("-") + Math.round((x1 + x2) / 2 / T) + "," + Math.round((y1 + y2) / 2 / T); if (seen[k]) return; seen[k] = 1;
          svg.appendChild(sv("circle", { cx: (x1 + x2) / 2, cy: (y1 + y2) / 2, r: T * .55, class: "seam" + (lit ? " lit" : "") })); return; }
        const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1, bend = Math.min(len * .25, T * 14);
        const cx = mx - dy / len * bend, cy = my + dx / len * bend;
        svg.appendChild(sv("path", { d: "M" + x1 + " " + y1 + " Q" + cx + " " + cy + " " + x2 + " " + y2, class: "door" + (lit ? " lit" : ""), "marker-end": "" })); });
    }
    if (show.route) {
      const pts = routePoints();
      for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], ep = SW.epForStep(b.need), col = ep ? SW.colors[ep.color] : SW.colors.none, done = b.need <= S.step;
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2 - Math.min(T * 6, Math.hypot(b.x - a.x, b.y - a.y) * .18);
        svg.appendChild(sv("path", { d: "M" + a.x + " " + a.y + " Q" + mx + " " + my + " " + b.x + " " + b.y, class: "route" + (done ? " done" : ""), style: "stroke:" + col })); }
    }
  }
  /* markers stay the same size on screen whatever the zoom */
  function paintMarks() {
    if (!atlas) return; const out = [];
    if (show.moments) {
      const byEv = {}; nodes.forEach(n => { const k = n.mapId + ":" + n.eventId; (byEv[k] = byEv[k] || []).push(n); });
      Object.keys(byEv).forEach(k => { const list = byEv[k], n0 = list[0]; if (!atlas.pos[n0.mapId]) return;
        const live = list.find(n => n.need >= 0 && n.need <= S.step && (n.after == null || n.after > S.step || n.after === n.need));
        const story = list.some(n => n.kind === "story"), on = sel && sel.mapId === n0.mapId && sel.eventId === n0.eventId, steps = list.filter(n => n.need >= 0).map(n => n.need);
        out.push(mark(n0.mapId, n0.ev.x, n0.ev.y, "mom" + (story ? "" : " gab") + (live ? " now" : "") + (on ? " on" : ""), story ? ic("star") : ic("message-square"),
          n0.eventName + (steps.length ? " · step " + steps.join(", ") : "") + (n0.line ? "\n" + n0.line : ""), () => pick(live || n0), steps.length ? Math.min(...steps) : ""));
      });
    }
    if (show.fights) world.maps.forEach(m => m.events.forEach(ev => { if (!isFoe(ev)) return; out.push(mark(m.id, ev.x, ev.y, "foe" + (sel && sel.mapId === m.id && sel.eventId === ev.id ? " on" : ""), ic("sword"), ev.name + " · a fight on the map", () => pickEvent(m.id, ev.id))); }));
    if (show.doors) world.links.forEach(l => { if (l.to == null || !atlas.pos[l.from] || !atlas.pos[l.to]) return;
      out.push(mark(l.from, l.x, l.y, "door", ic("chevron-right"), l.eventName + " → " + UI.mapName(l.to) + "\nClick to go through", () => walk(l))); });
    marks.replaceChildren(...out);
  }
  function mark(mapId, x, y, cls, icon, tip, onclick, num) {
    const el = h("button", { class: "mk-amark " + cls, title: tip, style: { left: wx(mapId, x) + "px", top: wy(mapId, y) + "px" } }, icon, num !== undefined && num !== "" ? h("span", { class: "n" }, num) : null);
    el.addEventListener("pointerdown", e => e.stopPropagation()); el.addEventListener("click", e => { e.stopPropagation(); onclick(); }); return el;
  }

  /* ---------- camera ---------- */
  function apply() {
    plane.style.transform = "translate(" + cam.x + "px," + cam.y + "px) scale(" + cam.z + ")";
    host.style.setProperty("--iz", 1 / cam.z); host.classList.toggle("close", cam.z * T >= HI_PX); host.classList.toggle("far", cam.z * T < 4);
    upgrade(); paintMiniView();
    clearTimeout(apply.t); apply.t = setTimeout(() => SW.store.set(store("cam"), { z: cam.z, x: cam.x, y: cam.y }), 400);
  }
  function zoomAt(px, py, f) { const z = Math.max(.012, Math.min(2.5, cam.z * f)); cam.x = px - (px - cam.x) * z / cam.z; cam.y = py - (py - cam.y) * z / cam.z; cam.z = z; apply(); }
  function frame(x0, y0, x1, y1, maxZ) { const r = host.getBoundingClientRect(), pad = 60, W = (x1 - x0) * T, H = (y1 - y0) * T;
    const z = Math.max(.012, Math.min(maxZ || 1.2, (r.width - pad * 2) / W, (r.height - pad * 2) / H)); return { z, x: (r.width - W * z) / 2 - x0 * T * z, y: (r.height - H * z) / 2 - y0 * T * z }; }
  function fly(to) { const from = { z: cam.z, x: cam.x, y: cam.y }, t0 = performance.now(), dur = 420;
    const step = t => { const k = Math.min(1, (t - t0) / dur), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      const lz = Math.log(from.z) + (Math.log(to.z) - Math.log(from.z)) * e; cam.z = Math.exp(lz);
      cam.x = from.x + (to.x - from.x) * e; cam.y = from.y + (to.y - from.y) * e; apply(); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step); }
  function fitAll() { if (!atlas) return; const b = atlas.bounds; Object.assign(cam, frame(b.x, b.y, b.x1, b.y1, .6)); apply(); }
  function flyToMap(id) { const P = atlas && atlas.pos[id]; if (P) fly(frame(P.x - 1, P.y - 2, P.x + P.w + 1, P.y + P.h + 1, .9)); }
  function flyToTile(id, x, y, minZ) { const P = atlas && atlas.pos[id]; if (!P) return; const r = host.getBoundingClientRect(), z = Math.max(cam.z, minZ || .55);
    fly({ z, x: r.width / 2 - (P.x + x + .5) * T * z, y: r.height / 2 - (P.y + y + .5) * T * z }); }
  function mapAt(e) { const r = host.getBoundingClientRect(), fx = (e.clientX - r.left - cam.x) / cam.z / T, fy = (e.clientY - r.top - cam.y) / cam.z / T;
    for (const m of world.maps) { const P = atlas.pos[m.id]; if (P && fx >= P.x && fy >= P.y && fx < P.x + P.w && fy < P.y + P.h) return { id: m.id, x: Math.floor(fx - P.x), y: Math.floor(fy - P.y) }; } return null; }

  function wire() {
    let drag = null;
    host.addEventListener("pointerdown", e => { if (e.target.closest(".mk-ui")) return; drag = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, moved: false }; host.setPointerCapture(e.pointerId); host.classList.add("drag"); });
    host.addEventListener("pointermove", e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true; cam.x = drag.cx + dx; cam.y = drag.cy + dy; apply(); });
    const up = e => { if (!drag) return; const d = drag; drag = null; host.classList.remove("drag"); if (d.moved || e.button !== 0 || !atlas) return;
      const at = mapAt(e); if (!at) { if (sel) { sel = null; paintAll(); } return; }
      const m = world.byId[at.id], ev = cam.z * T >= HI_PX ? m.events.find(x => x.x === at.x && x.y === at.y) : null;
      if (ev) { const d2 = doorsFrom(at.id).find(l => l.x === ev.x && l.y === ev.y); if (d2 && !nodes.some(n => n.mapId === at.id && n.eventId === ev.id)) walk(d2); else pickEvent(at.id, ev.id); }
      else pickMap(at.id, false); };
    host.addEventListener("pointerup", up); host.addEventListener("pointercancel", () => { drag = null; host.classList.remove("drag"); });
    host.addEventListener("dblclick", e => { if (e.target.closest(".mk-ui") || !atlas) return; const at = mapAt(e); if (at) flyToMap(at.id); });
    host.addEventListener("wheel", e => { e.preventDefault(); const r = host.getBoundingClientRect(); zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * .0016)); }, { passive: false });
    host.addEventListener("contextmenu", e => e.preventDefault());
    let md = false; const miniGo = e => { if (!atlas) return; const r = mini.getBoundingClientRect(), b = atlas.bounds, s = mini._s; if (!s) return;
      const fx = b.x + (e.clientX - r.left - mini._ox) / s, fy = b.y + (e.clientY - r.top - mini._oy) / s, hr = host.getBoundingClientRect();
      cam.x = hr.width / 2 - fx * T * cam.z; cam.y = hr.height / 2 - fy * T * cam.z; apply(); };
    mini.addEventListener("pointerdown", e => { e.stopPropagation(); md = true; mini.setPointerCapture(e.pointerId); miniGo(e); });
    mini.addEventListener("pointermove", e => { if (md) miniGo(e); }); mini.addEventListener("pointerup", () => { md = false; });
    window.addEventListener("resize", () => { if (S.view === "explorer" && atlas) apply(); });
  }

  /* ---------- the little whole-game map in the corner ---------- */
  function paintMini() {
    if (!atlas) return; const g = mini.getContext("2d"), b = atlas.bounds, W = mini.width, H = mini.height, s = Math.min((W - 12) / (b.x1 - b.x || 1), (H - 12) / (b.y1 - b.y || 1));
    mini._s = s; mini._ox = (W - (b.x1 - b.x) * s) / 2; mini._oy = (H - (b.y1 - b.y) * s) / 2;
    const c = document.createElement("canvas"); c.width = W; c.height = H; const cg = c.getContext("2d"); cg.imageSmoothingEnabled = true;
    cg.fillStyle = "#F4EEDF"; cg.fillRect(0, 0, W, H);
    atlas.areas.forEach(a => { cg.strokeStyle = "rgba(28,38,71,.25)"; cg.lineWidth = 1; cg.strokeRect(mini._ox + (a.x - b.x) * s + .5, mini._oy + (a.y - b.y) * s + .5, a.w * s, a.h * s); });
    world.maps.forEach(m => { const P = atlas.pos[m.id]; if (!P) return; const x = mini._ox + (P.x - b.x) * s, y = mini._oy + (P.y - b.y) * s;
      if (los[m.id]) cg.drawImage(los[m.id].c, x, y, P.w * s, P.h * s); else { cg.fillStyle = "#C9BFA6"; cg.fillRect(x, y, P.w * s, P.h * s); }
      if (sel && sel.mapId === m.id) { cg.strokeStyle = "#D99A1E"; cg.lineWidth = 2; cg.strokeRect(x, y, P.w * s, P.h * s); } });
    mini._bg = c; paintMiniView();
  }
  function paintMiniView() {
    if (!atlas || !mini._bg) return; const g = mini.getContext("2d"), b = atlas.bounds, s = mini._s, r = host.getBoundingClientRect();
    g.drawImage(mini._bg, 0, 0);
    const x0 = -cam.x / cam.z / T, y0 = -cam.y / cam.z / T, w = r.width / cam.z / T, hh = r.height / cam.z / T;
    g.save(); g.beginPath(); g.rect(1, 1, mini.width - 2, mini.height - 2); g.clip(); g.strokeStyle = "#1C2647"; g.lineWidth = 2; g.strokeRect(mini._ox + (x0 - b.x) * s, mini._oy + (y0 - b.y) * s, w * s, hh * s); g.restore();
  }

  /* ---------- toolbar: layers, zoom, tidy ---------- */
  function paintBar() {
    const L = [["doors", "Doors", "chevron-right", "Doors and where they lead"], ["route", "Story route", "route", "The story in step order, from place to place"], ["moments", "Story moments", "star", "Events with story lines"], ["fights", "Fights", "sword", "Foes standing on the map"], ["names", "Names", "file-text", "Place names"]];
    const moved = Object.keys(SW.store.get(store("offsets"), {})).length;
    bar.replaceChildren(
      h("div", { class: "grp" }, ...L.map(([k, l, i, tip]) => h("button", { class: show[k] ? "on" : "", title: tip, onclick: () => { show[k] = !show[k]; host.classList.toggle("nonames", !show.names); paintBar(); paintLinks(); paintMarks(); } }, ic(i), l))),
      h("div", { class: "grp" }, h("button", { title: "Zoom out", onclick: () => zoomAt(host.clientWidth / 2, host.clientHeight / 2, 1 / 1.4) }, ic("zoom-out")),
        h("button", { title: "See the whole game", onclick: () => { const b = atlas.bounds; fly(frame(b.x, b.y, b.x1, b.y1, .6)); } }, ic("maximize"), "Whole game"),
        h("button", { title: "Zoom in", onclick: () => zoomAt(host.clientWidth / 2, host.clientHeight / 2, 1.4) }, ic("zoom-in"))),
      moved ? h("div", { class: "grp" }, h("button", { title: "Put every place back where the doors say", onclick: () => { SW.store.set(store("offsets"), {}); built = false; build(); paintBar(); } }, ic("undo"), "Tidy up")) : "");
    host.classList.toggle("nonames", !show.names);
  }

  /* ---------- picking ---------- */
  function pick(n) { sel = n; if (n.need >= 0 && n.need !== S.step) SW.setStep(n.need); paintAll(); flyToTile(n.mapId, n.ev.x, n.ev.y, .45); }
  function pickEvent(mapId, eventId) {
    const m = world.byId[mapId], ev = m && m.events.find(e => e.id === eventId); if (!ev) return pickMap(mapId, true);
    const mine = nodes.filter(n => n.mapId === mapId && n.eventId === eventId), pg = livePage(m, ev);
    sel = mine.find(n => pg && n.page === pg.index) || mine[0] || { key: mapId + ":" + eventId, mapId, mapName: m.name, eventId, eventName: ev.name, page: pg ? pg.index : 1, need: -1, after: null, speakers: [], faces: [], line: "", ev, other: true };
    paintAll(); flyToTile(mapId, ev.x, ev.y, .45);
  }
  function pickMap(id, flyTo) { if (!world || !world.byId[id]) return; sel = { mapId: id, mapOnly: true }; paintAll(); if (flyTo) flyToMap(id); }
  function walk(l) { sel = { mapId: l.to, mapOnly: true, arrive: { x: l.tx, y: l.ty } }; paintAll(); flyToTile(l.to, l.tx, l.ty, Math.max(cam.z, .5)); ping(l.to, l.tx, l.ty); }
  function ping(id, x, y) { const el = h("div", { class: "mk-aping", style: { left: wx(id, x) + "px", top: wy(id, y) + "px" } }); marks.appendChild(el); setTimeout(() => el.remove(), 1900); }
  function paintAll() { paintLabels(); paintLinks(); paintMarks(); paintSide(); paintCard(); paintMini(); }

  /* ---------- left: places, story moments, people ---------- */
  function paintSide() {
    if (!S.project || !world) return; const out = [];
    const match = s => !q || String(s).toLowerCase().includes(q);
    if (tab === "places") {
      const tree = (S.project.tree || []).filter(t => world.byId[t.id] || (SW.edit.get("MapInfos", t.id)));
      const depth = id => { let d = 0, x = SW.edit.get("MapInfos", id); while (x && x.parentId && d < 8) { d++; x = SW.edit.get("MapInfos", x.parentId); } return d; };
      let area = null;
      tree.forEach(t => { const m = world.byId[t.id]; const a = areaOf(t.id); if (!m && !tree.some(c => c.parentId === t.id)) return;
        if (q && !match(UI.mapName(t.id) + " " + (m && m.displayName || ""))) return;
        if (a.key !== area && m) { area = a.key; out.push(h("div", { class: "ep" }, h("span", { class: "dot c-" + (a.color || "none") }), a.name)); }
        if (!m) { out.push(h("div", { class: "mk-place folder", style: { paddingLeft: 8 + depth(t.id) * 14 + "px" } }, ic("folder-open"), h("span", null, UI.mapName(t.id)))); return; }
        const st = nodes.filter(n => n.mapId === t.id && n.kind === "story").length, fo = m.events.filter(isFoe).length;
        out.push(h("div", { class: "mk-place" + (sel && sel.mapId === t.id ? " on" : ""), style: { paddingLeft: 8 + depth(t.id) * 14 + "px" }, onclick: () => pickMap(t.id, true), title: "Show " + UI.mapName(t.id) + " on the world" },
          ic(doorsInto(t.id).some(l => atlas.doors.includes(l)) && !atlas.joints.some(j => j.a === t.id || j.b === t.id) ? "look" : "map"),
          h("span", { class: "nm" }, UI.mapName(t.id)), h("span", { class: "cnt" }, st ? h("span", { title: st + " story events" }, ic("star"), st) : null, fo ? h("span", { title: fo + " foes on the map" }, ic("sword"), fo) : null))); });
      if (!out.length) out.push(h("div", { class: "empty" }, "Nothing matches."));
    } else if (tab === "story") {
      if (who) out.push(h("div", { class: "mk-filter" }, "Only ", h("b", null, who), h("button", { class: "x", onclick: () => { who = null; paintSide(); } }, "×")));
      let ep = null;
      nodes.filter(n => (!who || n.speakers.includes(who)) && match(n.eventName + " " + n.mapName + " " + n.line + " " + n.speakers.join(" "))).forEach(n => {
        const e = n.need >= 0 ? SW.epForStep(n.need) : null, ek = e ? e.key : "any";
        if (ek !== ep) { ep = ek; out.push(h("div", { class: "ep" }, h("span", { class: "dot c-" + (e ? e.color : "none") }), e ? e.name : "Any step")); }
        const now = n.need >= 0 && n.need <= S.step && (n.after == null || n.after > S.step || n.after === n.need);
        out.push(h("div", { class: "mk-node" + (sel && sel.key === n.key ? " on" : "") + (n.kind === "gab" ? " gab" : "") + (now ? " now" : ""), onclick: () => pick(n), title: n.line },
          h("span", { class: "st" }, n.need >= 0 ? n.need : "·"),
          h("span", { class: "tx" }, h("b", null, n.eventName), h("span", { class: "muted" }, " · " + n.mapName), h("span", { class: "ln" }, n.line || (n.after != null ? "moves the story to " + n.after : ""))),
          n.after != null ? h("span", { class: "to", title: "moves the story to " + n.after }, "→ " + n.after) : null)); });
      if (out.length <= (who ? 1 : 0)) out.push(h("div", { class: "empty" }, nodes.length ? "Nothing matches." : "No story events with lines yet."));
    } else {
      const people = {}; nodes.forEach(n => n.speakers.forEach(s => { (people[s] = people[s] || []).push(n); }));
      Object.keys(people).filter(match).sort((a, b) => people[b].length - people[a].length).forEach(name => out.push(h("div", { class: "mk-person", onclick: () => { who = name; tab = "story"; q = ""; paintSide(); pick(people[name][0]); } },
        SW.kit ? SW.kit.avatar(name, "", 40) : SW.render.faceFor(name, 40),
        h("span", null, h("b", null, name), h("span", { class: "muted" }, people[name].length + " moment" + (people[name].length === 1 ? "" : "s") + " · " + [...new Set(people[name].map(x => x.mapName))].slice(0, 3).join(", "))))));
    }
    const input = h("input", { class: "field", placeholder: tab === "places" ? "Find a place" : tab === "story" ? "Find a name, place, line" : "Find someone", value: q,
      oninput: e => { q = e.target.value.toLowerCase(); const pos = e.target.selectionStart; paintSide(); const i = side.querySelector("input"); i.focus(); i.setSelectionRange(pos, pos); } });
    const box = h("div", { class: "scroll" }, ...out);
    side.replaceChildren(h("div", { class: "head" }, h("h2", null, "Explorer"),
      h("div", { class: "mk-tabs" }, ...[["places", "Places"], ["story", "Story"], ["people", "People"]].map(([k, l]) => h("button", { class: tab === k ? "on" : "", onclick: () => { tab = k; q = ""; paintSide(); } }, l))), input), box);
    const on = box.querySelector(".on"); if (on) on.scrollIntoView({ block: "nearest" });
  }

  /* ---------- right: the whole game, a place, or a moment ---------- */
  function paintCard() {
    if (!S.project || !world) return;
    if (!sel) {
      const areas = atlas.areas.map(a => ({ a, info: atlas.areaInfo[a.key] || {}, maps: atlas.blocks.filter(b => b.area === a.key).reduce((n, b) => n + b.ids.length, 0) }));
      card.replaceChildren(h("div", { class: "top" }, h("div", null, h("h2", null, S.project.title || "The game"), h("div", { class: "muted" }, world.maps.length + " places · " + world.links.filter(l => l.to != null).length + " doors · " + nodes.filter(n => n.kind === "story").length + " story moments"))),
        h("div", { class: "body" },
          h("div", { class: "sideh" }, "Areas"), h("div", { class: "mk-doors" }, ...areas.map(x => h("button", { class: "mk-door", onclick: () => fly(frame(x.a.x, x.a.y, x.a.x + x.a.w, x.a.y + x.a.h, .8)) }, h("span", { class: "dot c-" + (x.info.color || "none") }), h("b", null, x.info.name || x.a.name), h("span", { class: "muted" }, x.maps + " place" + (x.maps === 1 ? "" : "s"))))),
          h("div", { class: "sideh" }, "How to read it"),
          h("div", { class: "mk-legend" },
            h("div", null, h("span", { class: "mk-amark mom sample" }, ic("star")), "A story moment. Gold: it's live at step " + S.step + "."),
            h("div", null, h("span", { class: "mk-amark door sample" }, ic("chevron-right")), "A door. Click it to go through."),
            h("div", null, h("span", { class: "mk-amark foe sample" }, ic("sword")), "A foe standing on the map."),
            h("div", null, h("span", { class: "mk-lg route" }), "The story route, in step order. Solid up to the story step, dashed after."),
            h("div", null, h("span", { class: "mk-lg door" }), "A door that leads somewhere else: a house, a cave, another area."),
            h("div", null, h("span", { class: "mk-lg seam" }), "Places joined edge to edge: the ground runs on.")),
          h("div", { class: "mk-hint" }, "Wheel zooms, drag moves. Zoom in close and the people stand where they are at the story step. Drag a place's name to move it; double-click a place to fit it.")));
      return;
    }
    if (sel.mapOnly) return mapCard(sel.mapId);
    const m = world.byId[sel.mapId], ev = m && m.events.find(e => e.id === sel.eventId), pg = ev && ev.pages[(sel.page || 1) - 1];
    const i = nodes.findIndex(n => n.key === sel.key), prev = i > 0 ? nodes[i - 1] : null, next = i >= 0 && i < nodes.length - 1 ? nodes[i + 1] : null;
    const waking = sel.after != null ? nodes.filter(n => n.need === sel.after && n.key !== sel.key) : [];
    const foe = ev && isFoe(ev);
    card.replaceChildren(
      h("div", { class: "top" }, ev ? SW.render.sprite(ev, pg, 56) : null, h("div", { style: { minWidth: 0 } }, h("h2", null, sel.eventName),
        h("div", { class: "muted" }, h("a", { href: "#", onclick: e => { e.preventDefault(); pickMap(sel.mapId, true); } }, UI.mapName(sel.mapId)), (ev && ev.pages.length > 1 ? " · page " + sel.page + " of " + ev.pages.length : "") + (sel.need >= 0 ? " · step " + sel.need + " and up" : "")),
        h("div", { class: "mk-btns" },
          h("button", { class: "btn small", onclick: () => SW.go({ mapId: sel.mapId, eventId: sel.eventId, page: sel.page }) }, ic("reader"), "In the story"),
          foe && SW.views.battles && SW.views.battles.openFoes ? h("button", { class: "btn small", onclick: () => SW.views.battles.openFoes(sel.mapId) }, ic("sword"), "Fights here") : null,
          !foe && SW.views.events ? h("button", { class: "btn small ghost", onclick: () => SW.views.events.open(sel.mapId, sel.eventId, sel.page) }, "Edit event") : null,
          SW.views.mapedit ? h("button", { class: "btn small ghost", onclick: () => SW.views.mapedit.open(sel.mapId) }, "Map editor") : null))),
      h("div", { class: "body" },
        pg ? h("div", { class: "conds" }, ...SW.render.condChips(pg)) : null,
        sel.speakers && sel.speakers.length ? h("div", { class: "sideh" }, "Who speaks") : null,
        sel.speakers && sel.speakers.length ? h("div", { class: "mk-faces" }, ...sel.speakers.map(s => h("button", { class: "mk-face", title: "Show only " + s + "'s moments", onclick: () => { who = s; tab = "story"; q = ""; paintSide(); } }, SW.kit ? SW.kit.avatar(s, "", 44) : SW.render.faceFor(s, 44), h("span", null, s)))) : null,
        presentBox(sel.mapId),
        pg ? h("div", { class: "sideh" }, "What happens") : null, pg ? SW.render.script(pg, { face: 38, skipMoves: true }) : null,
        !sel.other ? h("div", { class: "sideh" }, "Before and after") : null,
        !sel.other ? h("div", { class: "mk-flow" }, prev ? flow("Before", prev) : null, waking.length ? h("div", { class: "muted", style: { margin: "4px 0" } }, "Wakes up at step " + sel.after + ":") : null, ...waking.slice(0, 6).map(n => flow("Then", n)), !waking.length && next ? flow("Next", next) : null) : null,
        h("div", { class: "sideh" }, "Doors on " + UI.mapName(sel.mapId)), doorsFrom(sel.mapId).length ? h("div", { class: "mk-doors" }, ...doorsFrom(sel.mapId).map(d => doorRow(d, true))) : h("div", { class: "muted" }, "No doors out.")));
  }
  function mapCard(id) {
    const m = world.byId[id], outs = doorsFrom(id), ins = doorsInto(id), here = nodes.filter(n => n.mapId === id), foes = m.events.filter(isFoe), raw = m.raw, a = areaOf(id);
    const enc = (raw.encounterList || []).length;
    card.replaceChildren(h("div", { class: "top" }, h("div", { style: { minWidth: 0 } }, h("h2", null, UI.mapName(id)),
        h("div", { class: "muted" }, [a.name, m.displayName && m.displayName !== m.name ? "“" + m.displayName + "” in game" : "", m.width + " × " + m.height + " tiles", raw.bgm && raw.autoplayBgm && raw.bgm.name ? "♪ " + raw.bgm.name : ""].filter(Boolean).join(" · ")),
        h("div", { class: "mk-btns" },
          h("button", { class: "btn small", onclick: () => SW.go({ mapId: id }) }, ic("reader"), "In the story"),
          SW.views.mapedit ? h("button", { class: "btn small ghost", onclick: () => SW.views.mapedit.open(id) }, ic("mapedit"), "Map editor") : null,
          SW.views.events ? h("button", { class: "btn small ghost", onclick: () => SW.views.events.open(id) }, "Events") : null,
          h("button", { class: "btn small ghost", title: "Fit this place on screen", onclick: () => flyToMap(id) }, ic("maximize"))))),
      h("div", { class: "body" },
        h("div", { class: "sideh" }, "Doors out"), outs.length ? h("div", { class: "mk-doors" }, ...outs.map(d => doorRow(d, true))) : h("div", { class: "muted" }, "No doors out of this place."),
        h("div", { class: "sideh" }, "Doors in"), ins.length ? h("div", { class: "mk-doors" }, ...ins.map(d => doorRow(d, false))) : h("div", { class: "muted" }, "Nothing leads here yet."),
        presentBox(id),
        h("div", { class: "sideh" }, "Story moments here"), here.length ? h("div", null, ...here.slice(0, 40).map(n => h("div", { class: "mk-node small", onclick: () => pick(n) }, h("span", { class: "st" }, n.need >= 0 ? n.need : "·"), h("span", { class: "tx" }, h("b", null, n.eventName), h("span", { class: "ln" }, n.line))))) : h("div", { class: "muted" }, "No story events here."),
        h("div", { class: "sideh" }, "Fights"),
        foes.length || enc ? h("div", { class: "mk-doors" },
          ...foes.map(ev => h("button", { class: "mk-door", onclick: () => pickEvent(id, ev.id) }, ic("sword"), h("b", null, ev.name), h("span", { class: "muted" }, "(" + ev.x + ", " + ev.y + ")"))),
          enc ? h("div", { class: "muted" }, enc + " kinds of random fight, about every " + (raw.encounterStep || 30) + " steps.") : null,
          SW.views.battles && SW.views.battles.openFoes ? h("button", { class: "btn small", onclick: () => SW.views.battles.openFoes(id) }, "Open the fights on this place") : null) : h("div", { class: "muted" }, "No fights here.")));
  }
  /* who stands on this map at the story step (live page with a character) */
  function presentBox(id) {
    const m = world.byId[id]; if (!m) return null;
    const present = m.events.filter(e => { if (isFoe(e)) return false; const pg = livePage(m, e), raw = m.raw.events[e.id], rp = pg && raw && raw.pages[pg.index - 1]; return rp && rp.image && rp.image.characterName && e.name && !/^EV\d+$/.test(e.name); });
    if (!present.length) return null;
    return h("div", null, h("div", { class: "sideh" }, "Here at step " + S.step),
      h("div", { class: "mk-present" }, ...present.slice(0, 18).map(e => h("button", { title: e.name, onclick: () => pickEvent(id, e.id) }, SW.render.sprite(e, livePage(m, e), 36), h("span", null, e.name)))));
  }
  function flow(label, n) { return h("div", { class: "mk-node small", onclick: () => pick(n) }, h("span", { class: "st" }, label), h("span", { class: "tx" }, h("b", null, n.eventName), h("span", { class: "muted" }, " · " + n.mapName + (n.need >= 0 ? " · " + n.need : "")), h("span", { class: "ln" }, n.line))); }
  function doorRow(d, out) {
    return h("button", { class: "mk-door", onclick: () => { if (out) walk(d); else { sel = { mapId: d.from, mapOnly: true }; paintAll(); flyToTile(d.from, d.x, d.y, Math.max(cam.z, .5)); ping(d.from, d.x, d.y); } } },
      h("span", { class: "ar" }, out ? "➜" : "⇠"), h("b", null, out ? UI.mapName(d.to) : UI.mapName(d.from)), h("span", { class: "muted" }, (out ? "from " : "via ") + d.eventName + " (" + d.x + ", " + d.y + ")" + (out ? " → " + d.tx + ", " + d.ty : "")));
  }
})();
