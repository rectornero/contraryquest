/* TZERØ StoryWeave · Game explorer (our own studio code, 30 Dec 2026).
   Nero's ask: click a story moment and the explorer moves to the right map and people; click an event on a map and it
   brings up that story content; maps linked through the game's own teleports, one click to walk through.
   Left: the story in step order (or everyone in it). Middle: the world (maps joined by their doors) over the map.
   Right: the moment as a script, who is there, what comes before and after, and where each door leads. Read-only. */
(function () {
  const SW = window.SW, { h, $ } = SW.dom, S = SW.state, K = SW.mapkit, UI = SW.mapui, T = 48;
  let sec, side, graphBox, mapBox, card, st, world = null, nodes = [], sel = null, mapId = null, arrive = null, tab = "story", who = null, q = "", built = false;
  const store = k => "explorer:" + k + ":" + (S.project ? S.project.title : "");

  const M = {
    name: "explorer", label: "Explorer", key: "x", title: "Game explorer: story ↔ maps, doors in one click", shape: "50% 50% 50% 4px",
    init(section) {
      sec = section; sec.classList.add("mk-explorer");
      side = h("aside", { class: "side" });
      graphBox = h("div", { class: "mk-graph" }); mapBox = h("div", { class: "mk-mapbox" });
      card = h("aside", { class: "card mk-card" });
      sec.append(side, h("div", { class: "mk-mid" }, graphBox, mapBox), card);
      st = UI.stage(mapBox, { pad: 24, onClick: clickTile, overlay, coordText: t => { const d = doorAt(t); const e = st.eventAt(t); return d ? " · door to " + UI.mapName(d.to) : e ? " · " + e.name : ""; } });
      mapBox.appendChild(h("div", { class: "mk-ui mk-maphead" }, h("b", { class: "nm" }), h("span", { class: "muted ds" }), h("button", { class: "btn small", onclick: () => mapId && SW.go({ mapId }) }, "Open in Map view")));
      SW.on((what, d) => {
        if (what === "project") { built = false; sel = null; mapId = null; world = null; }
        if (what === "step" && S.view === "explorer" && st.raw) { st.step = S.step; st.drawOver(); paintSide(); paintCard(); }
        if (what === "edit" && (!d.file || d.file === "Map")) { built = false; if (S.view === "explorer") M.show(); }
        if (what === "escape" && S.view === "explorer" && sel) { sel = null; paintSide(); paintCard(); st.drawOver(); }
      });
    },
    show() { if (!built) build(); paintSide(); paintGraph(); if (!mapId) { const first = nodes[0] || null; openMap(first ? first.mapId : UI.mapIds()[0]); } else { st.step = S.step; st.reload(); paintCard(); } },
    /* other tools can send Nero here: SW.views.explorer.openNode(mapId, eventId, page) */
    openNode(mid, eid, page) { SW.setView("explorer"); const n = nodes.find(x => x.mapId === mid && x.eventId === eid && (!page || x.page === page)); if (n) pick(n); else openMap(mid, { eventId: eid }); }
  };
  SW.module(M);

  /* ---------- data: every map as it is now, the doors, the story moments ---------- */
  function build() {
    const p = S.project; if (!p) return;
    const maps = UI.mapIds().map(id => UI.read(id)).filter(Boolean);
    const links = K.teleports(maps), graph = K.worldGraph(maps, links);
    world = { maps, byId: Object.fromEntries(maps.map(m => [m.id, m])), links, graph };
    nodes = [];
    maps.forEach(m => m.events.forEach(ev => { if (ev.kind !== "story" && ev.kind !== "gab") return;
      ev.pages.forEach(pg => { if (!pg.lineCount && !pg.acc.sets.length) return;
        const need = (pg.conds.find(c => c.kind === "step") || {}).value, moved = pg.acc.sets.filter(s => s.kind === "step" && s.value != null).map(s => s.value);
        nodes.push({ key: m.id + ":" + ev.id + ":" + pg.index, mapId: m.id, mapName: m.name, eventId: ev.id, eventName: ev.name, page: pg.index, kind: ev.kind,
          need: need == null ? -1 : need, after: moved.length ? Math.min(...moved) : null, speakers: pg.speakers, faces: pg.faces, line: pg.firstLine, ev, pg }); }); }));
    nodes.sort((a, b) => a.need - b.need || (a.kind === b.kind ? 0 : a.kind === "story" ? -1 : 1) || a.mapId - b.mapId || a.eventId - b.eventId || a.page - b.page);
    built = true;
  }
  const doorsFrom = id => world ? world.links.filter(l => l.from === id && l.to != null) : [];
  const doorsInto = id => world ? world.links.filter(l => l.to === id) : [];
  const doorAt = t => t && world ? world.links.find(l => l.from === mapId && l.x === t.x && l.y === t.y && l.to != null) : null;

  /* ---------- left: story moments or people ---------- */
  function paintSide() {
    if (!S.project) return;
    const people = {}; nodes.forEach(n => n.speakers.forEach(s => { (people[s] = people[s] || []).push(n); }));
    const list = tab === "story" ? nodes.filter(n => (!who || n.speakers.includes(who)) && (!q || (n.eventName + " " + n.mapName + " " + n.line + " " + n.speakers.join(" ")).toLowerCase().includes(q))) : [];
    const out = [];
    if (tab === "story") {
      if (who) out.push(h("div", { class: "mk-filter" }, "Only ", h("b", null, who), h("button", { class: "x", onclick: () => { who = null; paintSide(); } }, "×")));
      let ep = null;
      list.forEach(n => { const e = n.need >= 0 ? SW.epForStep(n.need) : null, ek = e ? e.key : "any";
        if (ek !== ep) { ep = ek; out.push(h("div", { class: "ep" }, h("span", { class: "dot c-" + (e ? e.color : "none") }), e ? e.name : "Any step")); }
        const now = n.need >= 0 && n.need <= S.step && (n.after == null || n.after > S.step || n.after === n.need);
        out.push(h("div", { class: "mk-node" + (sel && sel.key === n.key ? " on" : "") + (n.kind === "gab" ? " gab" : "") + (now ? " now" : ""), onclick: () => pick(n), title: n.line },
          h("span", { class: "st" }, n.need >= 0 ? n.need : "·"),
          h("span", { class: "tx" }, h("b", null, n.eventName), h("span", { class: "muted" }, " · " + n.mapName), h("span", { class: "ln" }, n.line || (n.after != null ? "moves the story to " + n.after : ""))),
          n.after != null ? h("span", { class: "to", title: "moves the story to " + n.after }, "→ " + n.after) : null)); });
      if (!list.length) out.push(h("div", { class: "empty" }, nodes.length ? "Nothing matches." : "No story events with lines yet."));
    } else {
      Object.keys(people).sort((a, b) => people[b].length - people[a].length).forEach(name => { const n0 = people[name][0], f = n0.faces.find(x => x.who === name);
        out.push(h("div", { class: "mk-person", onclick: () => { who = name; tab = "story"; paintSide(); pick(people[name][0]); } },
          SW.render.faceFor ? SW.render.faceFor(name, 40) : SW.render.face(f ? f.face : "", f ? f.index : 0, name, 40),
          h("span", null, h("b", null, name), h("span", { class: "muted" }, people[name].length + " moment" + (people[name].length === 1 ? "" : "s") + " · " + [...new Set(people[name].map(x => x.mapName))].slice(0, 3).join(", "))))); });
    }
    const box = h("div", { class: "scroll" }, ...out);
    side.replaceChildren(h("div", { class: "head" }, h("h2", null, "Explorer"),
      h("div", { class: "mk-tabs" }, h("button", { class: tab === "story" ? "on" : "", onclick: () => { tab = "story"; paintSide(); } }, "Story"), h("button", { class: tab === "people" ? "on" : "", onclick: () => { tab = "people"; paintSide(); } }, "People")),
      tab === "story" ? h("input", { class: "field", placeholder: "Filter: name, place, line", value: q, style: { width: "100%", marginTop: "8px" }, oninput: e => { q = e.target.value.toLowerCase(); const pos = e.target.selectionStart; paintSide(); const i = side.querySelector("input"); i.focus(); i.setSelectionRange(pos, pos); } }) : null), box);
    const on = box.querySelector(".mk-node.on"); if (on) on.scrollIntoView({ block: "nearest" });
  }

  /* ---------- pick a story moment: its map, its step, its event ---------- */
  function pick(n) {
    sel = n; if (n.need >= 0 && n.need !== S.step) SW.setStep(n.need);
    openMap(n.mapId, { eventId: n.eventId });
    paintSide(); paintCard();
  }
  async function openMap(id, focus) {
    if (!id) return; const changed = id !== mapId; mapId = id; st.step = S.step;
    if (changed) await st.setMap(id); else st.drawOver();
    const m = world && world.byId[id];
    $(".mk-maphead .nm", mapBox).textContent = UI.mapName(id);
    $(".mk-maphead .ds", mapBox).textContent = m ? (m.displayName && m.displayName !== m.name ? "“" + m.displayName + "” · " : "") + doorsFrom(id).length + " doors out · " + m.events.filter(e => e.kind === "story").length + " story events" : "";
    if (focus && focus.eventId != null) { const ev = st.raw.events[focus.eventId]; if (ev) st.center(ev.x, ev.y, Math.max(st.cam.z, .9)); }
    else if (focus && focus.x != null) st.center(focus.x, focus.y, Math.max(st.cam.z, .9));
    if (!focus || focus.eventId == null) { if (sel && sel.mapId !== id) sel = null; }
    paintGraph(); paintCard();
  }
  function clickTile(t) {
    if (!t) return;
    const d = doorAt(t);
    if (d) { arrive = { mapId: d.to, x: d.tx, y: d.ty, from: mapId, t: performance.now() }; sel = null; openMap(d.to, { x: d.tx, y: d.ty }).then(() => { pulse(); paintSide(); }); return; }
    const e = st.eventAt(t); if (!e) { sel = null; paintSide(); paintCard(); st.drawOver(); return; }
    /* the moment for this event: the page live at this step, else its first story page */
    const mine = nodes.filter(n => n.mapId === mapId && n.eventId === e.id), pg = st.pageOf(e), idx = pg ? e.pages.indexOf(pg) + 1 : 0;
    sel = mine.find(n => n.page === idx) || mine[0] || { key: mapId + ":" + e.id + ":" + (idx || 1), mapId, mapName: UI.mapName(mapId), eventId: e.id, eventName: e.name, page: idx || 1, need: -1, after: null, speakers: [], faces: [], line: "", other: true };
    paintSide(); paintCard(); st.drawOver();
  }
  function pulse() { const t0 = performance.now(); const tick = () => { st.drawOver(); if (performance.now() - t0 < 1600 && S.view === "explorer") requestAnimationFrame(tick); else { arrive = null; st.drawOver(); } }; tick(); }

  /* map overlay: doors (with where they go), the picked event, the arrival tile */
  function overlay(g) {
    doorsFrom(mapId).forEach(d => {
      g.fillStyle = "rgba(124,140,34,.28)"; g.fillRect(d.x * T, d.y * T, T, T);
      g.strokeStyle = "#7C8C22"; g.lineWidth = 4; g.setLineDash([7, 5]); g.strokeRect(d.x * T + 3, d.y * T + 3, T - 6, T - 6); g.setLineDash([]);
      const label = "➜ " + UI.mapName(d.to); g.font = "700 15px 'Alegreya Sans'"; const w = g.measureText(label).width + 14;
      const lx = Math.max(2, Math.min(st.raw.width * T - w - 2, d.x * T + T / 2 - w / 2)), ly = d.y * T - 24 < 2 ? d.y * T + T + 4 : d.y * T - 24;
      g.fillStyle = "rgba(28,38,71,.9)"; round(g, lx, ly, w, 21, 10); g.fill(); g.fillStyle = "#F4EEDF"; g.fillText(label, lx + 7, ly + 15);
    });
    if (sel && sel.mapId === mapId) { const ev = st.raw.events[sel.eventId]; if (ev) { g.strokeStyle = "#D99A1E"; g.lineWidth = 5; g.strokeRect(ev.x * T - 2, ev.y * T - 2, T + 4, T + 4); g.strokeStyle = "rgba(217,154,30,.4)"; g.lineWidth = 10; g.strokeRect(ev.x * T - 9, ev.y * T - 9, T + 18, T + 18); } }
    if (arrive && arrive.mapId === mapId) { const k = ((performance.now() - arrive.t) / 1600) % 1, r = 12 + k * 40;
      g.strokeStyle = "rgba(217,154,30," + (1 - k) + ")"; g.lineWidth = 5; g.beginPath(); g.arc(arrive.x * T + 24, arrive.y * T + 24, r, 0, 7); g.stroke();
      g.fillStyle = "rgba(217,154,30,.35)"; g.fillRect(arrive.x * T, arrive.y * T, T, T); }
  }
  function round(g, x, y, w, hh, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + hh, r); g.arcTo(x + w, y + hh, x, y + hh, r); g.arcTo(x, y + hh, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

  /* ---------- the world: maps joined by doors ---------- */
  let gcam = null;
  function paintGraph() {
    if (!world) return; const W = 1400, H = 820;
    let pos = SW.store.get(store("pos"), null);
    if (!pos || world.graph.nodes.some(n => !pos[n.id])) { const auto = K.layout(world.graph, { w: W, h: H, iterations: 260 }); pos = Object.assign(auto, pos || {}); SW.store.set(store("pos"), pos); }
    const svgNS = "http://www.w3.org/2000/svg", svg = document.createElementNS(svgNS, "svg"); svg.setAttribute("width", W); svg.setAttribute("height", H); svg.setAttribute("class", "mk-edges");
    world.graph.edges.forEach(e => { const A = pos[e.a], B = pos[e.b]; const l = document.createElementNS(svgNS, "path");
      const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2 - 18; l.setAttribute("d", "M" + A.x + " " + A.y + " Q" + mx + " " + my + " " + B.x + " " + B.y);
      const lit = e.a === mapId || e.b === mapId; l.setAttribute("class", "e" + (lit ? " lit" : "")); svg.appendChild(l);
      if (e.doors.length > 1) { const t = document.createElementNS(svgNS, "text"); t.setAttribute("x", mx); t.setAttribute("y", my + 5); t.setAttribute("class", "n"); t.textContent = e.doors.length; svg.appendChild(t); } });
    const plane = h("div", { class: "mk-plane", style: { width: W + "px", height: H + "px" } }, svg);
    world.graph.nodes.forEach(n => { const P = pos[n.id], m = world.byId[n.id], ep = SW.epOf((SW.CQ.episodes.find(e => n.id >= e.maps[0] && n.id <= e.maps[1]) || {}).key);
      const here = sel ? nodes.filter(x => x.mapId === n.id).length : 0;
      const el = h("div", { class: "mk-gnode" + (n.id === mapId ? " on" : "") + (doorsFrom(mapId).some(d => d.to === n.id) ? " next" : ""), style: { left: P.x + "px", top: P.y + "px", "--th": ep ? SW.colors[ep.color] : SW.colors.none }, title: n.name + " · " + n.doors + " doors" },
        thumb(m), h("b", null, n.name), n.story ? h("i", { class: "badge" }, n.story + " ★") : null);
      el.addEventListener("pointerdown", ev => { ev.stopPropagation(); const sx = ev.clientX, sy = ev.clientY, ox = P.x, oy = P.y; let moved = false; el.setPointerCapture(ev.pointerId);
        const mv = e2 => { const dx = (e2.clientX - sx) / gcam.z, dy = (e2.clientY - sy) / gcam.z; if (Math.abs(dx) + Math.abs(dy) > 4) moved = true; if (moved) { P.x = ox + dx; P.y = oy + dy; el.style.left = P.x + "px"; el.style.top = P.y + "px"; } };
        const upf = () => { el.removeEventListener("pointermove", mv); el.removeEventListener("pointerup", upf); if (moved) { SW.store.set(store("pos"), pos); paintGraph(); } else openMap(n.id); };
        el.addEventListener("pointermove", mv); el.addEventListener("pointerup", upf); });
      plane.appendChild(el); void here; });
    graphBox.replaceChildren(plane, h("div", { class: "mk-ui mk-ghead" }, h("b", null, "World"), h("span", { class: "muted" }, world.graph.nodes.length + " maps · " + world.links.filter(l => l.to != null).length + " doors · drag a map to move it"),
      h("button", { class: "btn small ghost", onclick: () => { SW.store.set(store("pos"), null); paintGraph(); fitGraph(true); } }, "Tidy up")));
    if (!gcam) { gcam = { z: 1, x: 0, y: 0 }; requestAnimationFrame(() => fitGraph(true)); } else applyG(plane);
    let drag = null;
    graphBox.onpointerdown = e => { if (e.target.closest(".mk-gnode,.mk-ui")) return; drag = { x: e.clientX, y: e.clientY, cx: gcam.x, cy: gcam.y }; graphBox.setPointerCapture(e.pointerId); };
    graphBox.onpointermove = e => { if (!drag) return; gcam.x = drag.cx + e.clientX - drag.x; gcam.y = drag.cy + e.clientY - drag.y; applyG(); };
    graphBox.onpointerup = () => { drag = null; };
    graphBox.onwheel = e => { e.preventDefault(); const r = graphBox.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top, z = Math.max(.2, Math.min(2.5, gcam.z * Math.exp(-e.deltaY * .0015)));
      gcam.x = px - (px - gcam.x) * z / gcam.z; gcam.y = py - (py - gcam.y) * z / gcam.z; gcam.z = z; applyG(); };
  }
  function applyG(plane) { plane = plane || graphBox.querySelector(".mk-plane"); if (plane) plane.style.transform = "translate(" + gcam.x + "px," + gcam.y + "px) scale(" + gcam.z + ")"; }
  function fitGraph() { const pos = SW.store.get(store("pos"), null); if (!pos || !world) return; const ids = world.graph.nodes.map(n => n.id), xs = ids.map(i => pos[i].x), ys = ids.map(i => pos[i].y);
    const r = graphBox.getBoundingClientRect(), x0 = Math.min(...xs) - 90, x1 = Math.max(...xs) + 90, y0 = Math.min(...ys) - 70, y1 = Math.max(...ys) + 80;
    gcam.z = Math.max(.2, Math.min(1.4, r.width / (x1 - x0), r.height / (y1 - y0))); gcam.x = (r.width - (x1 - x0) * gcam.z) / 2 - x0 * gcam.z; gcam.y = (r.height - (y1 - y0) * gcam.z) / 2 - y0 * gcam.z; applyG(); }
  const thumbs = {};
  function thumb(m) {
    const c = h("canvas", { class: "th" }); if (!m) return c; const s = Math.max(1, Math.min(110 / m.width, 70 / m.height)); c.width = Math.round(m.width * s); c.height = Math.round(m.height * s);
    const key = m.id + ":" + SW.edit.has("Map", m.id) + ":" + (SW.edit.changes().length);
    if (thumbs[m.id] && thumbs[m.id].key === key) { c.getContext("2d").drawImage(thumbs[m.id].c, 0, 0); return c; }
    SW.render.sheetsFor(S.project, m.raw).then(sh => { const g = c.getContext("2d"); SW.tiles.drawMap(g, m.raw, sh, s); const keep = h("canvas", { width: c.width, height: c.height }); keep.getContext("2d").drawImage(c, 0, 0); thumbs[m.id] = { key, c: keep }; });
    return c;
  }

  /* ---------- right: the moment ---------- */
  function paintCard() {
    if (!S.project) return;
    if (!sel) {
      const outs = doorsFrom(mapId), ins = doorsInto(mapId), here = nodes.filter(n => n.mapId === mapId);
      card.replaceChildren(h("div", { class: "top" }, h("div", null, h("h2", null, UI.mapName(mapId)), h("div", { class: "muted" }, "Click a story moment on the left, an event on the map, or a door to walk through it."))),
        h("div", { class: "body" },
          h("div", { class: "sideh" }, "Doors out"), outs.length ? h("div", { class: "mk-doors" }, ...outs.map(d => doorRow(d, true))) : h("div", { class: "muted" }, "No doors out of this map."),
          h("div", { class: "sideh" }, "Doors in"), ins.length ? h("div", { class: "mk-doors" }, ...ins.map(d => doorRow(d, false))) : h("div", { class: "muted" }, "Nothing leads here yet."),
          h("div", { class: "sideh" }, "Story moments here"), here.length ? h("div", null, ...here.slice(0, 30).map(n => h("div", { class: "mk-node small", onclick: () => pick(n) }, h("span", { class: "st" }, n.need >= 0 ? n.need : "·"), h("span", { class: "tx" }, h("b", null, n.eventName), h("span", { class: "ln" }, n.line))))) : h("div", { class: "muted" }, "None on this map.")));
      return;
    }
    const m = world.byId[sel.mapId], ev = m && m.events.find(e => e.id === sel.eventId), pg = ev && ev.pages[sel.page - 1];
    const i = nodes.findIndex(n => n.key === sel.key), prev = i > 0 ? nodes[i - 1] : null, next = i >= 0 && i < nodes.length - 1 ? nodes[i + 1] : null;
    const waking = sel.after != null ? nodes.filter(n => n.need === sel.after && n.key !== sel.key) : [];
    const present = st.raw ? (st.raw.events || []).filter(e => e && e.pages.some(p => p.image && p.image.characterName) && st.pageOf(e) && st.pageOf(e).image.characterName) : [];
    card.replaceChildren(
      h("div", { class: "top" }, ev ? SW.render.sprite(ev, pg, 56) : null, h("div", { style: { minWidth: 0 } }, h("h2", null, sel.eventName), h("div", { class: "muted" }, sel.mapName + (ev && ev.pages.length > 1 ? " · page " + sel.page + " of " + ev.pages.length : "") + (sel.need >= 0 ? " · step " + sel.need + " and up" : "")),
        h("div", { class: "mk-btns" }, h("button", { class: "btn small", onclick: () => SW.go({ mapId: sel.mapId, eventId: sel.eventId, page: sel.page }) }, "Map view"),
          SW.views.events ? h("button", { class: "btn small", onclick: () => SW.views.events.open(sel.mapId, sel.eventId, sel.page) }, "Edit event") : null,
          SW.views.cutscene ? h("button", { class: "btn small", onclick: () => SW.views.cutscene.open(sel.mapId, sel.eventId, sel.page) }, "Stage it") : null))),
      h("div", { class: "body" },
        pg ? h("div", { class: "conds" }, ...SW.render.condChips(pg)) : null,
        sel.speakers.length ? h("div", { class: "sideh" }, "Who speaks") : null,
        sel.speakers.length ? h("div", { class: "mk-faces" }, ...sel.speakers.map(s => h("button", { class: "mk-face", title: "Show only " + s + "'s moments", onclick: () => { who = s; tab = "story"; paintSide(); } }, SW.render.faceFor(s, 44), h("span", null, s)))) : null,
        present.length ? h("div", { class: "sideh" }, "On this map now (step " + S.step + ")") : null,
        present.length ? h("div", { class: "mk-present" }, ...present.slice(0, 16).map(e => { const c = SW.render.sprite(UI.read(mapId).events.find(x => x.id === e.id), null, 36); return h("button", { title: e.name, onclick: () => { st.center(e.x, e.y); clickTile({ x: e.x, y: e.y }); } }, c, h("span", null, e.name)); })) : null,
        pg ? h("div", { class: "sideh" }, "What happens") : null, pg ? SW.render.script(pg, { face: 38, skipMoves: true }) : null,
        h("div", { class: "sideh" }, "Before and after"),
        h("div", { class: "mk-flow" }, prev ? flow("Before", prev) : null, waking.length ? h("div", { class: "muted", style: { margin: "4px 0" } }, "Wakes up at step " + sel.after + ":") : null, ...waking.slice(0, 6).map(n => flow("Then", n)), !waking.length && next ? flow("Next", next) : null),
        h("div", { class: "sideh" }, "Doors on " + UI.mapName(mapId)), h("div", { class: "mk-doors" }, ...doorsFrom(mapId).map(d => doorRow(d, true)))));
  }
  function flow(label, n) { return h("div", { class: "mk-node small", onclick: () => pick(n) }, h("span", { class: "st" }, label), h("span", { class: "tx" }, h("b", null, n.eventName), h("span", { class: "muted" }, " · " + n.mapName + (n.need >= 0 ? " · " + n.need : "")), h("span", { class: "ln" }, n.line))); }
  function doorRow(d, out) {
    return h("button", { class: "mk-door", onclick: () => { if (out) { arrive = { mapId: d.to, x: d.tx, y: d.ty, t: performance.now() }; sel = null; openMap(d.to, { x: d.tx, y: d.ty }).then(pulse); } else { sel = null; openMap(d.from, { x: d.x, y: d.y }); } } },
      h("span", { class: "ar" }, out ? "➜" : "⇠"), h("b", null, out ? UI.mapName(d.to) : UI.mapName(d.from)), h("span", { class: "muted" }, (out ? "from " : "via ") + d.eventName + " (" + d.x + ", " + d.y + ")" + (out ? " → " + d.tx + ", " + d.ty : "")));
  }
})();
