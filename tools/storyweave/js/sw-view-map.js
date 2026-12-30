/* TZERØ StoryWeave · Map view (our own studio code, 30 Dec 2026).
   The real map drawn from the project's tiles, every event as a pin coloured by its storyline, live or asleep at the
   current story step, and a card that reads the event like a script. Read-only. */
(function () {
  const SW = window.SW, { $, $$, h } = SW.dom, S = SW.state;
  const V = SW.views.map = {};
  let map = null, sel = null, selPage = 0, cam = { z: 1, x: 0, y: 0 }, ts = 48, filt = SW.store.get("mapfilter", { story: true, gab: true, door: true, other: true, labels: false, regions: false, live: false });
  let root, list, stage, world, base, spr, card, hover, coord, title;

  V.init = function () {
    root = $("#v-map");
    root.append(
      h("aside", { class: "side" }, h("div", { class: "head" }, h("h2", null, "Maps"), h("input", { class: "field", id: "mapq", placeholder: "Filter maps", style: { width: "100%", marginTop: "8px" }, oninput: paintList })), list = h("div", { class: "scroll" })),
      stage = h("div", { class: "stage" },
        h("div", { class: "tools" },
          h("div", { class: "grp" }, ...[["story", "Story", "madder"], ["gab", "Talk", "woad"], ["door", "Doors", "weld"], ["other", "Other", "none"]].map(([k, l, c]) => h("button", { "data-f": k, onclick: () => toggle(k) }, h("span", { class: "dot c-" + c }), l))),
          h("div", { class: "grp" }, h("button", { "data-f": "live", onclick: () => toggle("live"), title: "Hide events asleep at this step" }, "Only awake"), h("button", { "data-f": "labels", onclick: () => toggle("labels") }, "Names"), h("button", { "data-f": "regions", onclick: () => toggle("regions") }, "Regions")),
          h("div", { class: "grp" }, h("button", { onclick: () => zoomBy(1 / 1.25), title: "Zoom out (−)" }, "−"), h("button", { onclick: fit, title: "Fit (F)" }, "Fit"), h("button", { onclick: () => zoomBy(1.25), title: "Zoom in (+)" }, "+"))),
        world = h("div", { class: "world" }, base = h("canvas"), spr = h("canvas", { style: { position: "absolute", left: 0, top: 0, boxShadow: "none", pointerEvents: "none" } })),
        title = h("div", { class: "maptitle panel" }), coord = h("div", { class: "coord hidden" }), hover = h("div", { class: "hovercard panel hidden" })),
      card = h("aside", { class: "card" }));
    paintCard();
    let drag = null;
    stage.addEventListener("pointerdown", e => { if (e.target.closest(".pin,.tools,.maptitle")) return; drag = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, moved: false }; stage.setPointerCapture(e.pointerId); stage.classList.add("drag"); });
    stage.addEventListener("pointermove", e => {
      if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true; cam.x = drag.cx + dx; cam.y = drag.cy + dy; apply(); }
      if (map) { const r = stage.getBoundingClientRect(), mx = Math.floor((e.clientX - r.left - cam.x) / cam.z / ts), my = Math.floor((e.clientY - r.top - cam.y) / cam.z / ts);
        coord.classList.toggle("hidden", !(mx >= 0 && my >= 0 && mx < map.width && my < map.height)); coord.textContent = "x " + mx + " · y " + my; } });
    stage.addEventListener("pointerup", () => { if (drag && !drag.moved && sel) { /* click on empty map keeps the card */ } drag = null; stage.classList.remove("drag"); });
    stage.addEventListener("wheel", e => { e.preventDefault(); const r = stage.getBoundingClientRect(); zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * .0015)); }, { passive: false });
    window.addEventListener("resize", () => { if (map && S.view === "map") apply(); });
    SW.on((what, d) => {
      if (what === "project") { map = null; sel = null; paintList(); }
      if (what === "step" && map) { paintPins(); paintSprites(); if (sel) { selPage = 0; paintCard(); } }
      if (what === "escape" && S.view === "map" && sel) { sel = null; paintPins(); paintCard(); }
      if (what === "key" && S.view === "map") { const k = d.key; if (k === "f" || k === "F") fit(); else if (k === "+" || k === "=") zoomBy(1.25); else if (k === "-") zoomBy(1 / 1.25);
        else if (k === "ArrowDown" || k === "ArrowUp") { moveMap(k === "ArrowDown" ? 1 : -1); d.preventDefault(); }
        else if (k === "Tab") { cycleEvent(d.shiftKey ? -1 : 1); d.preventDefault(); } }
      if (what === "notes" && sel) paintPins();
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
    title.replaceChildren(h("span", { class: "dot c-" + (ep ? ep.color : "none") }), h("h2", null, map.name), map.displayName && map.displayName !== map.name ? h("span", { class: "muted" }, "“" + map.displayName + "”") : null,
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
  function shown(ev) { const k = ev.kind === "story" ? "story" : ev.kind === "gab" ? "gab" : ev.kind === "door" ? "door" : "other"; return filt[k]; }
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
      const pin = h("div", { class: "pin k-" + ev.kind + (lp ? "" : " off") + (sel === ev ? " sel" : ""), style: { left: ev.x * ts + "px", top: ev.y * ts + "px", width: ts + "px", height: ts + "px", "--th": ev.kind === "door" ? "#7C8C22" : ev.kind === "gab" ? "#3D6FA8" : ev.kind === "story" ? SW.epColor(ev.episode) : "#6E7590" },
        onclick: e => { e.stopPropagation(); sel = ev; selPage = 0; paintPins(); paintCard(); SW.go({ mapId: map.id, eventId: ev.id, quiet: true, stay: true }); },
        ondblclick: () => { if (door) V.focus({ mapId: door.id }); },
        onmouseenter: e => showHover(ev, lp, pin), onmouseleave: () => hover.classList.add("hidden") },
        h("div", { class: "ring" }), h("div", { class: "tag" }, label), isNew ? h("div", { class: "live", title: "Changes at this step" }) : null);
      world.appendChild(pin);
    });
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
  function paintFilters() { $$(".tools [data-f]", root).forEach(b => b.classList.toggle("on", !!filt[b.dataset.f])); }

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
            }), ...mapStory(map), ...mapDoors(map)) : null));
      return;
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
          exits.length ? h("div", { class: "row" }, h("span", { class: "lab" }, "Goes to"), ...exits.map(m => h("button", { class: "chip", onclick: () => V.focus({ mapId: m.id }) }, "➜ " + m.name))) : null,
          ev.note ? h("div", { class: "row" }, h("span", { class: "lab" }, "MV note"), h("span", { class: "muted" }, ev.note)) : null),
        h("div", { class: "mynote" }, h("label", null, "My note on this event"),
          h("textarea", { placeholder: "Ideas, fixes, what should happen here…", oninput: e => SW.notes.set(map.id, ev.id, e.target.value) }, note))));
  }
})();
