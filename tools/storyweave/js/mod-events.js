/* TZERØ StoryWeave · Map event editor (our own studio code, 30 Dec 2026).
   Nero's ask: script the events that live on a map, from our own interface, so they go into RPG Maker. Pick an event
   on the map (or add one, or a door), drag it to move it, and edit each page with plain forms: when it is awake, how
   it looks, how it starts and moves, and what happens, as blocks (lines with faces, choices with branches, checks with
   an "otherwise", fights, moves, camera, sounds...). Commands StoryWeave has no form for stay exactly as RPG Maker
   wrote them. Every change goes to SW.edit (Ctrl Z undoes) and reaches the game only through "Write to a game copy". */
(function () {
  const SW = window.SW, { h, $ } = SW.dom, S = SW.state, K = SW.mapkit, UI = SW.mapui, T = 48;
  let sec, side, stageHost, card, st, toolsBar;
  let mapId = null, evId = null, pageIx = 0, work = null, blocks = null, open = new Set(), selfPut = false, placing = null, moving = null, hoverT = null, q = "";
  const COLORS = { text: "#3D6FA8", choice: "#7A4E86", if: "#D99A1E", loop: "#6E7590", battle: "#B03A2E", route: "#7C8C22", comment: "#A89A78", script: "#6E7590", scroll: "#3D6FA8" };
  const GROUP_COLOR = { Story: "#D99A1E", Party: "#7C8C22", Move: "#7C8C22", Camera: "#4E8C86", Flow: "#6E7590", Sound: "#7A4E86", Advanced: "#6E7590" };
  const WHEN = ["#3D6FA8", "#B03A2E", "#7C8C22", "#7A4E86", "#D99A1E", "#4E8C86"];

  const M = {
    name: "events", label: "Events", key: "v", title: "Map event editor: script the events on a map", shape: "50% 14px 50% 14px",
    init(section) {
      sec = section; sec.classList.add("mk-editor");
      side = h("aside", { class: "side mk-side" });
      stageHost = h("div", { style: { flex: 1, display: "flex", position: "relative", minWidth: 0 } });
      card = h("aside", { class: "mk-evcard" });
      sec.append(side, stageHost, card);
      st = UI.stage(stageHost, { pad: 30, onDown: down, onDrag: drag, onUp: up, onDouble: dbl, onHover: t => { hoverT = t; if (placing) st.drawOver(); }, overlay,
        coordText: t => { const e = st.eventAt(t); return e ? " · " + e.name : ""; } });
      toolsBar = h("div", { class: "tools mk-ui" }); stageHost.appendChild(toolsBar);
      SW.on((what, d) => {
        if (what === "project") { mapId = null; evId = null; }
        if (what === "edit" && mapId && (!d.file || (d.file === "Map" && d.id === mapId))) { if (selfPut) return; st.reload(); reread(); paintSide(); paintCard(); }
        if (what === "escape" && S.view === "events") { if (placing) { placing = null; paintTools(); st.drawOver(); } }
        if (what === "step" && S.view === "events" && st.raw && st.step != null) { st.step = S.step; st.drawOver(); }
      });
    },
    show() { if (!mapId) openMap((UI.mapIds().find(id => (UI.raw(id) || {}).events && UI.raw(id).events.filter(Boolean).length)) || UI.mapIds()[0]); else { st.reload(); reread(); paintSide(); paintCard(); } },
    /* other tools: SW.views.events.open(mapId, eventId, page) */
    async open(mid, eid, page) { SW.setView("events"); await openMap(mid); if (eid != null) select(eid, (page || 1) - 1); }
  };
  SW.module(M);

  async function openMap(id) { if (!id) return; mapId = id; evId = null; work = null; await st.setMap(id); paintTools(); paintSide(); paintCard(); }
  function reread() { if (evId == null) return; const ev = st.raw.events[evId]; if (!ev) { evId = null; work = null; return; } work = K.clone(ev); if (pageIx >= work.pages.length) pageIx = 0; blocks = K.parse(work.pages[pageIx].list); }
  function select(id, page) { evId = id; pageIx = page || 0; open = new Set(); reread(); paintSide(); paintCard(); st.drawOver(); const ev = st.raw.events[id]; if (ev) st.center(ev.x, ev.y, Math.max(st.cam.z, .8)); }

  /* save the working event into the map's events (one undo step) */
  function commit(label) {
    if (!work) return; work.pages[pageIx].list = K.serialize(blocks);
    const events = K.setEvent(st.raw.events, work); selfPut = true;
    try { SW.edit.put("Map", mapId, { events }, (label || "Event") + ": " + work.name + " (" + UI.mapName(mapId) + ")"); } finally { selfPut = false; }
    st.raw = UI.raw(mapId); st.drawOver(); paintSide();
  }
  function putEvents(events, label) { selfPut = true; try { SW.edit.put("Map", mapId, { events }, label + " (" + UI.mapName(mapId) + ")"); } finally { selfPut = false; } st.raw = UI.raw(mapId); st.drawOver(); }

  /* ---------- left: the map's events ---------- */
  function paintSide() {
    if (!st.raw) return; const evs = (st.raw.events || []).filter(Boolean).filter(e => !q || e.name.toLowerCase().includes(q));
    const read = UI.read(mapId), kindOf = id => { const e = read && read.events.find(x => x.id === id); return e ? e.kind : ""; };
    const KIND = { story: "story", gab: "talk", door: "door", fight: "fight", system: "other", prop: "thing" };
    side.replaceChildren(h("div", { class: "head" }, h("h2", null, "Events"),
      h("select", { class: "field", style: { width: "100%", marginTop: "8px" }, onchange: e => openMap(+e.target.value) }, ...UI.mapIds().map(id => h("option", { value: id, selected: id === mapId }, UI.mapName(id) + (SW.edit.has("Map", id) ? " ✎" : "")))),
      h("div", { style: { display: "flex", gap: "6px", marginTop: "8px" } }, h("button", { class: "btn small solid", onclick: () => setPlacing("event") }, "+ Event"), h("button", { class: "btn small", onclick: () => setPlacing("door") }, "+ Door")),
      h("input", { class: "field", placeholder: "Filter events", value: q, style: { width: "100%", marginTop: "8px" }, oninput: e => { q = e.target.value.toLowerCase(); paintSide(); const i = side.querySelector("input.field"); i.focus(); } })),
      h("div", { class: "mk-evlist" }, ...evs.map(e => { const r = read && read.events.find(x => x.id === e.id);
        return h("div", { class: "mk-evi" + (e.id === evId ? " on" : ""), onclick: () => select(e.id) }, r ? SW.render.sprite(r, null, 32) : null, h("span", null, h("b", null, e.name), h("span", { class: "muted" }, " · " + e.x + ", " + e.y + (e.pages.length > 1 ? " · " + e.pages.length + " pages" : ""))), h("span", { class: "k" }, KIND[kindOf(e.id)] || "")); }),
        evs.length ? null : h("div", { class: "empty" }, "No events on this map yet. “+ Event” then click a tile.")));
    const inp = side.querySelector("input.field"); if (inp && q) { inp.setSelectionRange(q.length, q.length); }
  }
  function setPlacing(kind) { placing = kind; paintTools(); st.drawOver(); SW.toast(kind === "door" ? "Click the tile for the door, then pick where it leads" : "Click a free tile for the new event"); }

  /* ---------- the stage ---------- */
  function paintTools() {
    toolsBar.replaceChildren(...[
      placing ? h("div", { class: "grp" }, h("button", { class: "on" }, placing === "door" ? "Click where the door goes" : "Click where the event goes"), h("button", { onclick: () => { placing = null; paintTools(); st.drawOver(); } }, "Cancel")) : null,
      h("div", { class: "grp" }, h("button", { class: st.step == null ? "" : "on", title: "Show the pages awake at the story step", onclick: () => { st.step = st.step == null ? S.step : null; st.drawOver(); paintTools(); } }, "As at step " + S.step)),
      h("div", { class: "grp" }, h("button", { title: "Undo (Ctrl Z)", onclick: () => SW.edit.undo() }, "↶"), h("button", { title: "Redo (Ctrl Y)", onclick: () => SW.edit.redo() }, "↷")),
      h("div", { class: "grp" }, h("button", { onclick: () => st.zoomAt(st.host.clientWidth / 2, st.host.clientHeight / 2, 1 / 1.25) }, "−"), h("button", { onclick: () => st.fit() }, "Fit"), h("button", { onclick: () => st.zoomAt(st.host.clientWidth / 2, st.host.clientHeight / 2, 1.25) }, "+"))].filter(Boolean));
  }
  function down(t) {
    if (!t) return;
    if (placing) { const kind = placing; placing = null; paintTools(); if (st.eventAt(t)) { SW.toast("That tile already has an event."); return; } addAt(kind, t); return; }
    const e = st.eventAt(t); if (e) { if (e.id !== evId) select(e.id); moving = { id: e.id, from: { x: e.x, y: e.y }, to: t }; }
  }
  function drag(t) { if (moving && t) { moving.to = t; st.drawOver(); } }
  function up(t) {
    if (!moving) return; const m = moving; moving = null;
    if (!t || (t.x === m.from.x && t.y === m.from.y)) { st.drawOver(); return; }
    if (st.eventAt(t)) { SW.toast("Another event is there."); st.drawOver(); return; }
    const ev = K.clone(st.raw.events[m.id]); ev.x = t.x; ev.y = t.y; putEvents(K.setEvent(st.raw.events, ev), "Moved " + ev.name); reread(); paintCard();
  }
  function dbl(t) { if (t && !st.eventAt(t)) addAt("event", t); }
  function addAt(kind, t) {
    const id = Math.max(K.nextEventId(st.raw.events), ...reservedIds());
    if (kind === "door") { UI.pickTile("Where does this door lead?", { mapId }, dest => { const ev = K.newDoor(id, t.x, t.y, dest.mapId, dest.x, dest.y, "Door to " + UI.mapName(dest.mapId)); putEvents(K.setEvent(st.raw.events, ev), "New door"); select(id); }); return; }
    const ev = K.newEvent(id, t.x, t.y); putEvents(K.setEvent(st.raw.events, ev), "New event"); select(id); open.add("look");
  }
  function reservedIds() { return [1]; }
  function overlay(g) {
    const r = st.raw;
    (r.events || []).forEach(e => { if (!e) return; (e.pages || []).forEach(pg => (pg.list || []).forEach(c => { if (c.code === 201 && c.parameters[0] === 0) { g.fillStyle = "rgba(124,140,34,.85)"; g.font = "700 13px 'Alegreya Sans'"; g.fillText("➜ " + UI.mapName(c.parameters[1]), e.x * T + 2, e.y * T + T + 13); } })); });
    if (evId != null && r.events[evId]) { const e = r.events[evId]; g.strokeStyle = "#D99A1E"; g.lineWidth = 5; g.strokeRect(e.x * T - 2, e.y * T - 2, T + 4, T + 4); }
    if (moving && moving.to) { const e = r.events[moving.id]; g.globalAlpha = .7; st.drawEvent(g, e, { x: moving.to.x, y: moving.to.y, dir: 2 }); g.globalAlpha = 1; g.strokeStyle = "#D99A1E"; g.setLineDash([6, 4]); g.lineWidth = 3; g.strokeRect(moving.to.x * T + 2, moving.to.y * T + 2, T - 4, T - 4); g.setLineDash([]); }
    if (placing && hoverT) { g.fillStyle = "rgba(217,154,30,.3)"; g.fillRect(hoverT.x * T, hoverT.y * T, T, T); g.strokeStyle = "#D99A1E"; g.lineWidth = 3; g.strokeRect(hoverT.x * T + 1.5, hoverT.y * T + 1.5, T - 3, T - 3); }
  }

  /* ---------- right: the event card ---------- */
  function paintCard() {
    if (!work) { card.replaceChildren(h("div", { class: "top" }, h("h2", null, UI.mapName(mapId))), h("div", { class: "body" },
      h("p", { class: "muted" }, "Pick an event on the map or in the list. Drag an event to move it. Double-click a free tile, or “+ Event”, to add one; “+ Door” makes a door that takes the player to another map."),
      h("p", { class: "muted" }, "Changes are kept aside (Ctrl Z undoes them) and reach the game only through “Write to a game copy” in the Changes chip."))); return; }
    if (/<MB (foe|group):/i.test(work.note || "")) { /* a map battle foe: owned by the Battles tool */
      card.replaceChildren(h("div", { class: "top" }, h("h2", null, work.name), h("div", { class: "muted" }, "#" + work.id + " · " + work.x + ", " + work.y)),
        h("div", { class: "body" }, h("div", { class: "mk-warn" }, "This is a foe for a fight on the map. Its pages are built by the Battles tool, so they are edited there. You can still drag it to move it here."),
          SW.views.battles && SW.views.battles.openFoes ? h("button", { class: "btn small solid", onclick: () => SW.views.battles.openFoes(mapId) }, "Open the fights on this map") : null,
          h("div", { class: "sideh" }, "What it does"), SW.render.script(UI.read(mapId).events.find(e => e.id === evId).pages[0], { face: 32 }))); return; }
    const pg = work.pages[pageIx], c = pg.conditions;
    const name = h("input", { class: "field", value: work.name, style: { font: "800 20px Alegreya", flex: 1 }, onchange: e => { work.name = e.target.value || work.name; commit("Renamed"); } });
    card.replaceChildren(
      h("div", { class: "top" }, h("div", { class: "mk-row" }, name, h("span", { class: "muted" }, "#" + work.id + " · " + work.x + ", " + work.y)),
        h("div", { class: "mk-pages" }, h("span", { class: "muted", style: { fontSize: "13px" } }, "Pages"), ...work.pages.map((p, i) => h("button", { class: i === pageIx ? "on" : "", title: "MV runs the highest page whose conditions all hold", onclick: () => { pageIx = i; blocks = K.parse(work.pages[i].list); paintCard(); } }, String(i + 1))),
          h("button", { title: "New page", onclick: () => { work.pages.push(K.newPage()); work.pages[work.pages.length - 1].image = K.clone(pg.image); pageIx = work.pages.length - 1; blocks = []; commit("New page"); paintCard(); } }, "+"),
          h("button", { title: "Copy this page", onclick: () => { work.pages.splice(pageIx + 1, 0, K.clone(pg)); pageIx++; blocks = K.parse(work.pages[pageIx].list); commit("Copied page"); paintCard(); } }, "⧉"),
          work.pages.length > 1 ? h("button", { title: "Delete this page", onclick: () => SW.modal("Delete page " + (pageIx + 1) + "?", "Ctrl Z brings it back.", [{ label: "Delete page", run: ov => { ov.classList.add("hidden"); work.pages.splice(pageIx, 1); pageIx = Math.max(0, pageIx - 1); blocks = K.parse(work.pages[pageIx].list); commit("Deleted a page"); paintCard(); } }]) }, "✕") : null)),
      h("div", { class: "body" },
        sect("when", "When it's awake", condSummary(c), condForm(pg)),
        sect("look", "How it looks", lookSummary(pg), lookForm(pg)),
        sect("start", "How it starts and moves", startSummary(pg), startForm(pg)),
        h("div", { class: "sideh", style: { display: "flex", gap: "8px", alignItems: "center" } }, "What happens", h("span", { class: "muted", style: { textTransform: "none", letterSpacing: 0, fontWeight: 400 } }, "click a block to edit it"),
          SW.views.cutscene ? h("button", { class: "btn small", style: { marginLeft: "auto" }, onclick: () => SW.views.cutscene.open(mapId, evId, pageIx + 1) }, "Stage it (moves, camera)") : null),
        blockList(blocks, "top"),
        h("div", { class: "sideh" }, "Notes"), h("textarea", { class: "field", style: { width: "100%", minHeight: "44px" }, placeholder: "A note for this event (not shown in the game)", onchange: e => { work.note = e.target.value; commit("Event note"); } }, work.note || ""),
        h("div", { style: { display: "flex", gap: "8px", marginTop: "14px", flexWrap: "wrap" } },
          h("button", { class: "btn small", onclick: () => SW.go({ mapId, eventId: evId, page: pageIx + 1 }) }, "See it in the Map view"),
          SW.views.explorer ? h("button", { class: "btn small", onclick: () => SW.views.explorer.openNode(mapId, evId, pageIx + 1) }, "In the explorer") : null,
          h("button", { class: "btn small ghost", style: { marginLeft: "auto", color: "#B03A2E" }, onclick: () => SW.modal("Delete “" + work.name + "”?", "The event leaves this map. Ctrl Z brings it back.", [{ label: "Delete event", run: ov => { ov.classList.add("hidden"); const n = work.name; putEvents(K.removeEvent(st.raw.events, evId), "Deleted " + n); evId = null; work = null; paintSide(); paintCard(); } }]) }, "Delete event"))));
  }
  function sect(key, title, summary, body) {
    const d = h("details", { class: "mk-sect", open: open.has(key) }, h("summary", null, title, h("span", { class: "muted" }, summary)), h("div", null, body));
    d.addEventListener("toggle", () => { if (d.open) open.add(key); else open.delete(key); }); return d;
  }

  /* ----- conditions ----- */
  function condSummary(c) {
    const out = [];
    if (c.switch1Valid) out.push(UI.swName(c.switch1Id) + " on"); if (c.switch2Valid) out.push(UI.swName(c.switch2Id) + " on");
    if (c.variableValid) out.push(UI.varName(c.variableId) + " ≥ " + c.variableValue); if (c.selfSwitchValid) out.push("self flag " + c.selfSwitchCh);
    if (c.itemValid) out.push("has " + UI.listName("Items", c.itemId)); if (c.actorValid) out.push(UI.listName("Actors", c.actorId) + " in party");
    return out.length ? out.join(" · ") : "always";
  }
  function condForm(pg) {
    const c = pg.conditions, set = (k, v, label) => { c[k] = v; commit(label || "Page conditions"); paintCard(); };
    const row = (valid, label, ...rest) => h("div", { class: "mk-row" }, h("label", { style: { minWidth: "150px" } }, h("input", { type: "checkbox", checked: !!c[valid], onchange: e => set(valid, e.target.checked) }), " " + label), ...(c[valid] ? rest : []));
    return h("div", null,
      row("variableValid", "Story step (or a number) at least", pick("var", c.variableId, v => set("variableId", v)), h("input", { type: "number", class: "field", value: c.variableValue, onchange: e => set("variableValue", +e.target.value || 0) })),
      row("switch1Valid", "A flag is on", pick("switch", c.switch1Id, v => set("switch1Id", v))),
      row("switch2Valid", "Another flag is on", pick("switch", c.switch2Id, v => set("switch2Id", v))),
      row("selfSwitchValid", "This event's own flag is on", sel([["A", "A"], ["B", "B"], ["C", "C"], ["D", "D"]], c.selfSwitchCh, v => set("selfSwitchCh", v))),
      row("itemValid", "The party has an item", pick("item", c.itemId, v => set("itemId", v))),
      row("actorValid", "Someone is in the party", pick("actor", c.actorId, v => set("actorId", v))),
      h("div", { class: "mk-hint" }, "With several pages, RPG Maker runs the highest page whose ticks all hold."));
  }
  /* ----- looks ----- */
  function lookSummary(pg) { const im = pg.image; return im.tileId > 0 ? "a tile" : im.characterName ? im.characterName + " #" + im.characterIndex + ", facing " + UI.dirName(im.direction) : "no picture"; }
  function lookForm(pg) {
    const im = pg.image, box = h("div", { class: "mk-sprites" }), set = () => { commit("Picture"); paintCard(); };
    const sheetSel = h("select", { class: "field", onchange: e => { im.characterName = e.target.value; im.tileId = 0; im.characterIndex = 0; set(); } }, h("option", { value: "" }, "(no picture)"), im.characterName ? h("option", { value: im.characterName, selected: true }, im.characterName) : null);
    UI.listFolder("img/characters").then(n => n.forEach(x => { if (x !== im.characterName) sheetSel.appendChild(h("option", { value: x }, x)); }));
    if (im.characterName) UI.charImage(im.characterName).then(img => { if (!img) return; const big = /^[!]?\$/.test(im.characterName), n = big ? 1 : 8;
      for (let i = 0; i < n; i++) { const c = h("canvas", { width: 48, height: 48, class: i === im.characterIndex ? "on" : "", title: "Character " + (i + 1) });
        SW.tiles.drawCharacter(c.getContext("2d"), img, { characterName: im.characterName, characterIndex: i, direction: im.direction || 2, pattern: 1 }, 0, 0, 48);
        c.addEventListener("click", () => { im.characterIndex = i; set(); }); box.appendChild(c); } });
    return h("div", null, h("div", { class: "mk-row" }, h("label", null, "Picture"), sheetSel), box,
      h("div", { class: "mk-row" }, h("label", null, "Facing"), sel([[2, "down"], [4, "left"], [6, "right"], [8, "up"]], im.direction || 2, v => { im.direction = v; set(); })),
      im.tileId > 0 ? h("div", { class: "mk-hint" }, "This event shows tile " + im.tileId + " from the tileset. Pick a picture to change it.") : null);
  }
  /* ----- start and move ----- */
  function startSummary(pg) { return ["when talked to", "when the player touches it", "when it touches the player", "by itself (autorun)", "in the background (parallel)"][pg.trigger] + " · " + ["stays", "wanders", "walks to the player", "follows its route"][pg.moveType]; }
  function startForm(pg) {
    const set = (k, v) => { pg[k] = v; commit("How it starts"); paintCard(); };
    return h("div", null,
      h("div", { class: "mk-row" }, h("label", null, "Starts"), sel([[0, "when the player talks to it"], [1, "when the player touches it"], [2, "when it touches the player"], [3, "by itself, once awake (autorun)"], [4, "in the background (parallel)"]], pg.trigger, v => set("trigger", v))),
      h("div", { class: "mk-row" }, h("label", null, "Stands"), sel([[0, "below people (floor things)"], [1, "level with people"], [2, "above people"]], pg.priorityType, v => set("priorityType", v))),
      h("div", { class: "mk-row" }, h("label", null, "Moves"), sel([[0, "stays where it is"], [1, "wanders"], [2, "walks to the player"], [3, "follows its own route"]], pg.moveType, v => set("moveType", v))),
      pg.moveType === 3 ? h("div", { class: "mk-hint" }, "Its route: " + UI.routeSummary(pg.moveRoute.list) + ". Draw it in the cutscene mover.") : null,
      h("div", { class: "mk-row" }, h("label", null, "Speed"), sel([[1, "slowest"], [2, "slower"], [3, "slow"], [4, "normal"], [5, "fast"], [6, "fastest"]], pg.moveSpeed, v => set("moveSpeed", v)),
        h("label", { style: { minWidth: 0 } }, "How often"), sel([[1, "rarely"], [2, "now and then"], [3, "normal"], [4, "often"], [5, "always"]], pg.moveFrequency, v => set("moveFrequency", v))),
      h("div", { class: "mk-row" }, ...[["walkAnime", "steps when walking"], ["stepAnime", "steps in place"], ["directionFix", "keeps facing"], ["through", "walks through things"]].map(([k, l]) => h("label", { style: { minWidth: 0, marginRight: "10px" } }, h("input", { type: "checkbox", checked: !!pg[k], onchange: e => set(k, e.target.checked) }), " " + l))));
  }

  /* ---------- the blocks ---------- */
  function blockList(list, path) {
    const out = h("div", { class: "mk-blocks" });
    list.forEach((b, i) => out.appendChild(block(b, list, i, path + "." + i)));
    out.appendChild(h("button", { class: "mk-add", onclick: e => addMenu(e, list) }, "+ Add"));
    return out;
  }
  function restructure(label) { commit(label); paintCard(); }
  function block(b, list, i, path) {
    const C = b.type === "cmd" ? K.CMD[b.code] : null, isOpen = open.has(path);
    const color = COLORS[b.type] || (C ? GROUP_COLOR[C.group] : "#A89A78");
    const icon = { text: "❝", choice: "⑂", if: "⟡", loop: "↻", battle: "⚔", route: "➹", comment: "✎", script: "⚙", scroll: "☰" }[b.type] || (C ? C.icon : "·");
    const el = h("div", { class: "mk-blk" + (isOpen ? " sel" : ""), style: { "--bc": color } },
      h("div", { class: "bh" }, h("span", { class: "ic" }, icon), h("span", { class: "t", onclick: () => { if (isOpen) open.delete(path); else open.add(path); paintCard(); } }, UI.blockText(b, st.raw) || "(empty)"),
        h("button", { title: "Up", onclick: () => { if (i > 0) { list.splice(i - 1, 0, list.splice(i, 1)[0]); restructure("Moved a block"); } } }, "↑"),
        h("button", { title: "Down", onclick: () => { if (i < list.length - 1) { list.splice(i + 1, 0, list.splice(i, 1)[0]); restructure("Moved a block"); } } }, "↓"),
        h("button", { title: "Copy", onclick: () => { list.splice(i + 1, 0, K.clone(b)); restructure("Copied a block"); } }, "⧉"),
        h("button", { title: "Remove", onclick: () => { list.splice(i, 1); restructure("Removed a block"); } }, "✕")));
    if (isOpen) el.appendChild(h("div", { class: "bb" }, form(b)));
    /* branches are always visible */
    if (b.type === "choice") { const opts = b.params[0] || []; b.branches.forEach((br, k) => el.appendChild(branch("“" + (opts[k] || br.label || "") + "”", WHEN[k % WHEN.length], br.blocks, path + ".b" + k)));
      if (b.cancel) el.appendChild(branch("If the player cancels", "#6E7590", b.cancel.blocks, path + ".c")); }
    if (b.type === "if") { el.appendChild(branch("Then", "#D99A1E", b.then, path + ".t")); if (b.else) el.appendChild(branch("Otherwise", "#6E7590", b.else, path + ".e")); }
    if (b.type === "loop") el.appendChild(branch("Repeat this", "#6E7590", b.blocks, path + ".l"));
    if (b.type === "battle") { if (b.win) el.appendChild(branch("If they win", "#7C8C22", b.win, path + ".w")); if (b.escape) el.appendChild(branch("If they run away", "#D99A1E", b.escape, path + ".r")); if (b.lose) el.appendChild(branch("If they lose", "#B03A2E", b.lose, path + ".x")); }
    return el;
  }
  function branch(label, color, list, path) { return h("div", { class: "mk-branch", style: { "--wc": color } }, h("div", { class: "lab" }, label), blockList(list, path)); }

  function addMenu(e, list) {
    document.querySelectorAll(".mk-menu").forEach(x => x.remove());
    const add = b => { list.push(b); menu.remove(); open.add("__new"); restructure("Added " + (UI.blockText(b, st.raw) || "a block").slice(0, 30)); };
    const groups = { Talk: [["❝ A line (face, name, words)", () => K.NEW.text()], ["⑂ A choice", () => K.NEW.choice()], ["☰ Scrolling text", () => ({ type: "scroll", params: [2, false], lines: [""] })]],
      Story: [["⟡ Check something (if / otherwise)", () => K.NEW.if()]], Fights: [["⚔ A battle", () => K.NEW.battle()]], Move: [["➹ A move route (draw it in the cutscene mover)", () => K.NEW.route(0)]] };
    Object.keys(K.CMD).forEach(code => { const C = K.CMD[code]; (groups[C.group] = groups[C.group] || []).push([C.icon + " " + C.name, () => K.NEW.cmd(+code)]); });
    (groups.Advanced = groups.Advanced || []).push(["✎ A note (not shown in the game)", () => K.NEW.comment()], ["⚙ Script", () => K.NEW.script()], ["↻ Repeat (loop)", () => K.NEW.loop()]);
    const menu = h("div", { class: "mk-menu" }, ...Object.keys(groups).flatMap(g => [h("div", { class: "g" }, g), ...groups[g].map(([l, f]) => h("button", { onclick: () => add(f()) }, l))]));
    document.body.appendChild(menu); const r = e.target.getBoundingClientRect(), mh = Math.min(menu.offsetHeight, innerHeight * .7);
    menu.style.left = Math.max(8, Math.min(innerWidth - menu.offsetWidth - 8, r.left - menu.offsetWidth + r.width)) + "px"; menu.style.top = Math.max(8, Math.min(innerHeight - mh - 8, r.bottom + 4)) + "px";
    setTimeout(() => document.addEventListener("pointerdown", function off(ev) { if (!menu.contains(ev.target)) { menu.remove(); document.removeEventListener("pointerdown", off); } }), 0);
  }

  /* ----- one block's form ----- */
  function form(b) {
    const p = b.params, save = label => { commit(label || "Edited a block"); }, redraw = label => { commit(label || "Edited a block"); paintCard(); };
    if (b.type === "text") {
      const faceBox = h("div", { class: "mk-face-pick" }), sheet = h("select", { class: "field", onchange: e => { p[0] = e.target.value; p[1] = 0; redraw("Face"); } }, h("option", { value: "" }, "(no face)"), p[0] ? h("option", { value: p[0], selected: true }, p[0]) : null);
      UI.listFolder("img/faces").then(n => n.forEach(x => { if (x !== p[0]) sheet.appendChild(h("option", { value: x }, x)); }));
      if (p[0]) S.project.image("img/faces/" + p[0] + ".png").then(img => { if (!img) return; for (let i = 0; i < 8; i++) { const c = h("canvas", { width: 96, height: 96, class: i === p[1] ? "on" : "" }); SW.tiles.drawFace(c.getContext("2d"), img, i, 0, 0, 96); c.addEventListener("click", () => { p[1] = i; redraw("Face"); }); faceBox.appendChild(c); } });
      const lines = h("textarea", { class: "field", placeholder: "The words (up to 4 lines per window)", onchange: e => { b.lines = e.target.value.split("\n"); save("Line"); paintCard(); } }, (b.lines || []).join("\n"));
      return h("div", null, h("div", { class: "mk-row" }, h("label", null, "Face"), sheet), faceBox,
        h("div", { class: "mk-row" }, h("label", null, "Name box"), h("input", { class: "field", value: p[4] || "", placeholder: "(none: the face's actor is shown in StoryWeave)", onchange: e => { if (e.target.value) p[4] = e.target.value; else p.length = Math.min(p.length, 4); redraw("Name box"); } })),
        lines, (b.lines || []).length > 4 ? h("div", { class: "mk-warn" }, "More than 4 lines: MV shows only 4 per window. Split it into two lines blocks.") : null,
        h("div", { class: "mk-row" }, h("label", null, "Window"), sel([[0, "normal"], [1, "dim"], [2, "see-through"]], p[2] | 0, v => { p[2] = v; save("Window"); }), sel([[2, "at the bottom"], [1, "in the middle"], [0, "at the top"]], p[3] == null ? 2 : p[3], v => { p[3] = v; save("Window"); })));
    }
    if (b.type === "choice") {
      const opts = p[0];
      return h("div", null, ...opts.map((o, k) => h("div", { class: "mk-row" }, h("label", { style: { color: WHEN[k % WHEN.length] } }, "Option " + (k + 1)), h("input", { class: "field", value: o, onchange: e => { opts[k] = e.target.value; b.branches[k].label = e.target.value; redraw("Choice"); } }),
          opts.length > 1 ? h("button", { class: "btn small ghost", title: "Remove this option and its branch", onclick: () => { opts.splice(k, 1); b.branches.splice(k, 1); redraw("Removed an option"); } }, "✕") : null)),
        opts.length < 6 ? h("button", { class: "mk-add", onclick: () => { opts.push("Option " + (opts.length + 1)); b.branches.push({ index: opts.length - 1, label: opts[opts.length - 1], blocks: [] }); redraw("Added an option"); } }, "+ Option") : null,
        h("div", { class: "mk-row" }, h("label", null, "Cancel key"), sel([[-1, "does nothing"], [-2, "has its own branch"]].concat(opts.map((o, k) => [k, "picks “" + o + "”"])), p[1], v => { p[1] = v; if (v === -2 && !b.cancel) b.cancel = { params: [6, null], blocks: [] }; if (v !== -2) b.cancel = null; redraw("Cancel key"); })));
    }
    if (b.type === "if") return ifForm(b, redraw);
    if (b.type === "battle") return h("div", null,
      h("div", { class: "mk-row" }, h("label", null, "Fight"), sel([[0, "a troop"], [2, "this map's random fights"]], p[0] === 2 ? 2 : 0, v => { p[0] = v; redraw("Battle"); }), p[0] === 0 ? pick("troop", p[1], v => { p[1] = v; redraw("Battle"); }) : null,
        SW.views.battles && SW.views.battles.openTroop && p[0] === 0 ? h("button", { class: "btn small", onclick: () => SW.views.battles.openTroop(p[1]) }, "Open the troop") : null),
      h("div", { class: "mk-row" }, h("label", null, h("input", { type: "checkbox", checked: !!p[2], onchange: e => { p[2] = e.target.checked; b.escape = p[2] ? (b.escape || []) : null; if (p[2] || p[3]) b.win = b.win || []; else b.win = null; redraw("Battle"); } }), " can run away"),
        h("label", null, h("input", { type: "checkbox", checked: !!p[3], onchange: e => { p[3] = e.target.checked; b.lose = p[3] ? (b.lose || []) : null; if (p[2] || p[3]) b.win = b.win || []; else b.win = null; redraw("Battle"); } }), " losing doesn't end the game")),
      h("div", { class: "mk-hint" }, "With either box ticked, each ending gets its own branch below."));
    if (b.type === "route") { const r = p[1];
      return h("div", null, h("div", { class: "mk-row" }, h("label", null, "Who"), who(p[0], v => { p[0] = v; redraw("Move route"); })),
        h("div", { class: "mk-row" }, ...[["wait", "wait until it's done"], ["repeat", "repeat"], ["skippable", "skip if blocked"]].map(([k, l]) => h("label", { style: { minWidth: 0 } }, h("input", { type: "checkbox", checked: !!r[k], onchange: e => { r[k] = e.target.checked; save("Move route"); } }), " " + l))),
        h("div", { class: "mk-hint" }, UI.routeSummary(r.list)), SW.views.cutscene ? h("button", { class: "btn small", onclick: () => SW.views.cutscene.open(mapId, evId, pageIx + 1) }, "Draw it in the cutscene mover") : null); }
    if (b.type === "comment" || b.type === "script" || b.type === "scroll") return h("textarea", { class: "field", onchange: e => { b.lines = e.target.value.split("\n"); redraw(); } }, (b.lines || []).join("\n"));
    if (b.type === "loop") return h("div", { class: "mk-hint" }, "Repeats the blocks inside until a “Stop this event” or a jump out. Add blocks in the branch below.");
    const C = K.CMD[b.code];
    if (!C) return h("div", { class: "mk-hint" }, "StoryWeave has no form for this one yet, so it stays exactly as RPG Maker wrote it.");
    if (!C.fields.length) return h("div", { class: "mk-hint" }, C.name + ". Nothing to set.");
    return h("div", null, ...C.fields.filter(f => !f.when || f.when(p)).map(f => field(f, p, b)));
  }
  function field(f, p, b) {
    const C = K.CMD[b.code], done = label => { if (C.fix) C.fix(p); commit(label || C.name); paintCard(); };
    const lab = f.label ? h("label", null, f.label) : null;
    switch (f.kind) {
      case "num": return h("div", { class: "mk-row" }, lab, h("input", { type: "number", class: "field", value: p[f.k], min: f.min, max: f.max, onchange: e => { p[f.k] = +e.target.value || 0; done(); } }));
      case "text": return h("div", { class: "mk-row" }, lab, h("input", { class: "field", value: p[f.k] || "", onchange: e => { p[f.k] = e.target.value; done(); } }));
      case "bool": return h("div", { class: "mk-row" }, h("label", null, h("input", { type: "checkbox", checked: !!p[f.k], onchange: e => { p[f.k] = e.target.checked; done(); } }), " " + f.label));
      case "sel": return h("div", { class: "mk-row" }, lab, sel(f.opts, p[f.k], v => { p[f.k] = v; done(); }));
      case "who": return h("div", { class: "mk-row" }, lab, who(p[f.k], v => { p[f.k] = v; done(); }, f.noPlayer));
      case "map": return h("div", { class: "mk-row" }, lab, h("button", { class: "btn small", onclick: () => UI.pickTile("Where does it go?", { mapId: p[1], x: p[2], y: p[3] }, d => { p[0] = 0; p[1] = d.mapId; p[2] = d.x; p[3] = d.y; done("Go to a map"); }) }, p[1] ? UI.mapName(p[1]) + " · " + p[2] + ", " + p[3] : "Pick a map and tile"));
      case "tile": return h("div", { class: "mk-row" }, lab, h("button", { class: "btn small", onclick: () => UI.pickTile("Where?", { mapId, x: p[f.k], y: p[f.k + 1], lockMap: true }, d => { p[f.k] = d.x; p[f.k + 1] = d.y; done(); }) }, p[f.k] + ", " + p[f.k + 1]));
      case "sound": { const v = p[f.k] = p[f.k] || { name: "", volume: 90, pitch: 100, pan: 0 }, s = h("select", { class: "field", onchange: e => { v.name = e.target.value; done(); } }, h("option", { value: "" }, "(none)"), v.name ? h("option", { value: v.name, selected: true }, v.name) : null);
        UI.listFolder("audio/" + f.folder).then(n => n.forEach(x => { if (x !== v.name) s.appendChild(h("option", { value: x }, x)); }));
        return h("div", null, h("div", { class: "mk-row" }, lab, s), h("div", { class: "mk-row" }, h("label", null, "Volume"), h("input", { type: "range", min: 0, max: 100, value: v.volume, oninput: e => { v.volume = +e.target.value; }, onchange: () => done() }), h("label", { style: { minWidth: 0 } }, "Pitch"), h("input", { type: "number", class: "field", value: v.pitch, min: 50, max: 150, onchange: e => { v.pitch = +e.target.value || 100; done(); } }))); }
      case "tone": case "color": { const v = p[f.k] = p[f.k] || [0, 0, 0, 0]; const names = f.kind === "tone" ? ["red", "green", "blue", "grey"] : ["red", "green", "blue", "strength"];
        return h("div", null, ...v.map((x, i) => h("div", { class: "mk-row" }, h("label", null, names[i]), h("input", { type: "range", min: f.kind === "tone" && i < 3 ? -255 : 0, max: 255, value: x, oninput: e => { v[i] = +e.target.value; }, onchange: () => done() }), h("span", { class: "muted" }, String(x))))); }
      default: { const file = { switch: "switch", var: "var", item: "item", weapon: "weapon", armor: "armor", actor: "actor", troop: "troop", common: "common" }[f.kind];
        return h("div", { class: "mk-row" }, lab, pick(file, p[f.k], v => { p[f.k] = v; done(); })); }
    }
  }
  function ifForm(b, redraw) {
    const p = b.params, kind = h("select", { class: "field", onchange: e => { const k = +e.target.value; const init = { 0: [0, 1, 0], 1: [1, SW.CQ.stepVar, 0, 0, 1], 2: [2, "A", 0], 4: [4, 1, 0], 7: [7, 0, 0], 8: [8, 1], 12: [12, ""] }[k]; b.params = init; redraw("Check"); } },
      ...K.IF_KINDS.map(([k, l]) => h("option", { value: k, selected: k === p[0] }, l)), K.IF_KINDS.some(x => x[0] === p[0]) ? null : h("option", { value: p[0], selected: true }, "(RPG Maker check, kept as is)"));
    const rows = [];
    if (p[0] === 0) rows.push(pick("switch", p[1], v => { p[1] = v; redraw(); }), sel([[0, "on"], [1, "off"]], p[2], v => { p[2] = v; redraw(); }));
    if (p[0] === 1) { rows.push(pick("var", p[1], v => { p[1] = v; redraw(); }), sel([[0, "="], [1, "≥"], [2, "≤"], [3, ">"], [4, "<"], [5, "≠"]], p[4] | 0, v => { p[4] = v; redraw(); })); if (p[2] === 0) rows.push(h("input", { type: "number", class: "field", value: p[3], onchange: e => { p[3] = +e.target.value || 0; redraw(); } })); }
    if (p[0] === 2) rows.push(sel([["A", "A"], ["B", "B"], ["C", "C"], ["D", "D"]], p[1], v => { p[1] = v; redraw(); }), sel([[0, "on"], [1, "off"]], p[2], v => { p[2] = v; redraw(); }));
    if (p[0] === 4) rows.push(pick("actor", p[1], v => { p[1] = v; p[2] = 0; redraw(); }));
    if (p[0] === 7) rows.push(sel([[0, "≥"], [1, "≤"], [2, "<"]], p[2], v => { p[2] = v; redraw(); }), h("input", { type: "number", class: "field", value: p[1], onchange: e => { p[1] = +e.target.value || 0; redraw(); } }));
    if (p[0] === 8) rows.push(pick("item", p[1], v => { p[1] = v; redraw(); }));
    if (p[0] === 12) rows.push(h("input", { class: "field", value: p[1] || "", onchange: e => { p[1] = e.target.value; redraw(); } }));
    return h("div", null, h("div", { class: "mk-row" }, h("label", null, "If"), kind), h("div", { class: "mk-row" }, h("label", null, ""), ...rows),
      h("div", { class: "mk-row" }, h("label", null, h("input", { type: "checkbox", checked: !!b.else, onchange: e => { b.else = e.target.checked ? (b.else || []) : null; redraw("Otherwise branch"); } }), " an “otherwise” branch")));
  }

  /* ----- small pickers ----- */
  function sel(opts, value, done) { return h("select", { class: "field", onchange: e => { const o = opts.find(x => String(x[0]) === e.target.value); done(o ? o[0] : e.target.value); } }, ...opts.map(([v, l]) => h("option", { value: v, selected: String(v) === String(value) }, l))); }
  function who(value, done, noPlayer) {
    const opts = (noPlayer ? [] : [[-1, "the player"]]).concat([[0, "this event"]], (st.raw.events || []).filter(e => e && e.id !== evId).map(e => [e.id, e.name + " (#" + e.id + ")"]));
    return sel(opts, value, done);
  }
  function pick(kind, value, done) {
    let opts = [];
    const sys = SW.edit.get("System", 0) || {};
    if (kind === "switch") opts = (sys.switches || []).map((n, i) => i ? [i, i + " · " + (n || "(no name)")] : null).filter(Boolean);
    else if (kind === "var") opts = (sys.variables || []).map((n, i) => i ? [i, i + " · " + (i === SW.CQ.stepVar ? "Story step" : n || "(no name)")] : null).filter(Boolean);
    else { const file = { item: "Items", weapon: "Weapons", armor: "Armors", actor: "Actors", troop: "Troops", common: "CommonEvents" }[kind]; opts = SW.edit.list(file).map((x, i) => x ? [i, i + " · " + (x.name || "(no name)")] : null).filter(Boolean); }
    if (!opts.some(o => o[0] === value)) opts.unshift([value, value + " · (not in the list)"]);
    const s = sel(opts, value, done); s.style.maxWidth = "240px"; return s;
  }
})();
