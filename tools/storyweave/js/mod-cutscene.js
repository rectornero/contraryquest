/* TZERØ StoryWeave · Cutscene mover (our own studio code, 30 Dec 2026).
   Stage an event's page like a little film: draw where people walk by clicking tiles, move the camera, fade, wait,
   shake, tint, balloons, place someone, and play it back on the real map with a timeline (one lane per person, one for
   the camera and screen, one for words). It writes MV's own commands (Set Move Route, Scroll Map, Fade, Wait...) into
   the page through SW.edit, so Ctrl Z undoes and only "Write to a game copy" puts it in the game. Timing follows MV:
   a step at speed 4 takes 16 frames, a fade 24, and so on; lines show for 1.5 s in the preview. */
(function () {
  const SW = window.SW, { h, $ } = SW.dom, S = SW.state, K = SW.mapkit, UI = SW.mapui, T = 48;
  let sec, side, wrap, stageHost, tl, insp, st, msg, fadeEl, drawbar;
  let mapId = null, evId = null, pageIx = 0, blocks = [], sel = -1, frame = 0, playing = false, plan = null, draw = null, placeWho = null, playerStart = null, pxPerFrame = 2, autoZoom = true;
  const LANE_COLOR = { cam: "#4E8C86", words: "#3D6FA8" };

  const M = {
    name: "cutscene", label: "Cutscene", key: "k", title: "Cutscene mover: walks, camera, fades, waits", shape: "14px 50% 14px 50%",
    init(section) {
      sec = section; sec.classList.add("mk-editor");
      side = h("aside", { class: "side mk-side" });
      stageHost = h("div", { class: "mk-cutstage" }); tl = h("div", { class: "mk-timeline" });
      wrap = h("div", { class: "mk-cutwrap" }, stageHost, tl); insp = h("aside", { class: "mk-props" });
      sec.append(side, wrap, insp);
      st = UI.stage(stageHost, { pad: 24, events: false, onDown: down, onHover: t => { if (draw || placeWho != null) { hover = t; st.drawOver(); } }, overlay, coordText: t => { const e = st.eventAt(t); return e ? " · " + e.name : ""; } });
      msg = h("div", { class: "mk-msg hidden" }); fadeEl = h("div", { class: "mk-fade" }); drawbar = h("div", { class: "mk-ui mk-drawbar hidden" });
      stageHost.append(fadeEl, msg, drawbar);
      SW.on((what, d) => {
        if (what === "project") { mapId = null; evId = null; }
        if (what === "edit" && mapId && (!d.file || (d.file === "Map" && d.id === mapId)) && !self) { st.reload(); reread(); paintAll(); }
        if (what === "escape" && S.view === "cutscene") { if (draw || placeWho != null) { draw = null; placeWho = null; paintDrawbar(); st.drawOver(); } else stop(); }
        if (what === "key" && S.view === "cutscene" && d.key === "Backspace" && draw && draw.path.length > 1) { draw.path.pop(); st.drawOver(); d.preventDefault(); }
      });
    },
    show() { if (!mapId) { const p = firstScene(); if (p) M.open(p.mapId, p.eventId, p.page, true); else openMap(UI.mapIds()[0]); } else { st.reload(); reread(); paintAll(); } },
    async open(mid, eid, page, stay) { if (!stay) SW.setView("cutscene"); if (mid !== mapId) await openMap(mid); evId = eid; pageIx = (page || 1) - 1; sel = -1; frame = 0; playerStart = SW.store.get(pkey(), null); reread(); paintAll(); }
  };
  SW.module(M);
  let hover = null, self = false;
  const pkey = () => "cutscene:player:" + (S.project ? S.project.title : "") + ":" + mapId + ":" + evId;

  function firstScene() { /* an event with lines on a map with doors: a good first look */
    for (const id of UI.mapIds()) { const r = UI.raw(id); const ev = (r.events || []).find(e => e && e.pages.some(p => p.list.some(c => c.code === 101))); if (ev) return { mapId: id, eventId: ev.id, page: 1 }; }
    return null;
  }
  async function openMap(id) { mapId = id; evId = null; blocks = []; await st.setMap(id); st.step = null; paintAll(); }
  function reread() { const ev = evId != null && st.raw && st.raw.events[evId]; if (!ev) { blocks = []; plan = null; return; } if (pageIx >= ev.pages.length) pageIx = 0; blocks = K.parse(ev.pages[pageIx].list); replan(); }
  function commit(label) {
    const ev = K.clone(st.raw.events[evId]); ev.pages[pageIx].list = K.serialize(blocks); self = true;
    try { SW.edit.put("Map", mapId, { events: K.setEvent(st.raw.events, ev) }, (label || "Cutscene") + ": " + ev.name + " (" + UI.mapName(mapId) + ")"); } finally { self = false; }
    st.raw = UI.raw(mapId); replan(); paintAll();
  }

  /* where everyone starts: events where they stand; the player where Nero says, else just below the event */
  function where(who) {
    const ev = st.raw.events[evId];
    if (who === -1) { if (playerStart) return Object.assign({ speed: 4 }, playerStart); return { x: ev.x, y: Math.min(st.raw.height - 1, ev.y + 1), dir: 8, speed: 4 }; }
    const e = who === 0 ? ev : st.raw.events[who]; if (!e) return { x: 0, y: 0, dir: 2, speed: 4 };
    const pg = e.pages[who === 0 ? pageIx : 0] || e.pages[0]; return { x: e.x, y: e.y, dir: pg.image.direction || 2, speed: pg.moveSpeed || 3 };
  }
  function replan() { plan = evId == null ? null : K.timeline(blocks, { where }); if (plan) frame = Math.min(frame, plan.end); }
  /* where a person is just before block i (to start drawing a new path from there) */
  function poseBefore(who, i) { const t = K.timeline(blocks.slice(0, i), { where }); const keys = t.actors[who]; const s = where(who); if (!keys) return s; const k = keys[keys.length - 1]; return { x: k.x, y: k.y, dir: k.dir, speed: s.speed }; }

  function paintAll() { paintSide(); paintTimeline(); paintInsp(); paintDrawbar(); st.drawOver(); showFrame(); }

  /* ---------- left: which event and page ---------- */
  function paintSide() {
    if (!st.raw) return; const evs = (st.raw.events || []).filter(Boolean);
    side.replaceChildren(h("div", { class: "head" }, h("h2", null, "Cutscene"),
      h("select", { class: "field", style: { width: "100%", marginTop: "8px" }, onchange: e => openMap(+e.target.value) }, ...UI.mapIds().map(id => h("option", { value: id, selected: id === mapId }, UI.mapName(id)))),
      h("div", { class: "mk-hint" }, "Pick the event whose page you want to stage.")),
      h("div", { class: "mk-evlist" }, ...evs.map(e => h("div", { class: "mk-evi" + (e.id === evId ? " on" : ""), onclick: () => M.open(mapId, e.id, 1, true) },
        h("span", null, h("b", null, e.name), h("span", { class: "muted" }, " · " + e.pages.length + " page" + (e.pages.length > 1 ? "s" : ""))),
        e.id === evId && e.pages.length > 1 ? h("span", { class: "k" }, ...e.pages.map((p, i) => h("button", { class: "btn small" + (i === pageIx ? " solid" : ""), style: { padding: "0 7px", marginLeft: "2px" }, onclick: ev => { ev.stopPropagation(); pageIx = i; sel = -1; frame = 0; reread(); paintAll(); } }, String(i + 1)))) : null))));
  }

  /* ---------- the timeline ---------- */
  function laneOf(it) { const b = it.block; if (b.type === "route") return "w" + b.params[0]; if (b.type === "text" || b.type === "choice" || b.type === "scroll") return "words";
    if (b.type === "cmd" && (b.code === 213 || b.code === 212 || b.code === 203)) return "w" + b.params[0]; if (b.type === "cmd" && [204, 221, 222, 223, 224, 225, 230].includes(b.code)) return "cam"; return "other"; }
  function paintTimeline() {
    if (evId == null) { tl.replaceChildren(h("div", { class: "mk-tlhead" }, h("span", { class: "muted" }, "Pick an event on the left."))); return; }
    const lanes = { cam: [], words: [] }, names = { cam: "Camera and screen", words: "Words", other: "Other steps" };
    plan.items.forEach(it => { const l = laneOf(it); (lanes[l] = lanes[l] || []).push(it); if (l[0] === "w" && l !== "words") names[l] = UI.who(+l.slice(1), st.raw); });
    const end = Math.max(plan.end, 60);
    if (autoZoom) pxPerFrame = Math.max(.3, Math.min(8, ((tl.clientWidth || 1000) - 190) / end));
    const W = end * pxPerFrame + 40;
    const head = h("div", { class: "mk-tlhead" },
      h("button", { class: "btn small solid", onclick: () => playing ? stop() : play() }, playing ? "❚❚ Pause" : "▶ Play"),
      h("button", { class: "btn small", onclick: () => { stop(); frame = 0; showFrame(); } }, "⏮"),
      h("span", { class: "time" }, (frame / 60).toFixed(1) + " s / " + (plan.end / 60).toFixed(1) + " s"),
      h("span", { class: "muted", style: { fontSize: "12.5px" } }, "Add after the picked step:"),
      ...[["➹ Walk", () => startDraw()], ["⇲ Camera", () => insert(K.NEW.cmd(204))], ["◑ Fade out", () => insert(K.NEW.cmd(221))], ["◐ Fade in", () => insert(K.NEW.cmd(222))], ["⧗ Wait", () => insert(K.NEW.cmd(230, [30]))],
        ["❢ Balloon", () => insert(K.NEW.cmd(213))], ["≋ Shake", () => insert(K.NEW.cmd(225))], ["▨ Tint", () => insert(K.NEW.cmd(223))], ["⌖ Place", () => { placeWho = 0; paintDrawbar(); }]].map(([l, f]) => h("button", { class: "btn small", onclick: f }, l)),
      h("span", { style: { marginLeft: "auto" }, class: "muted" }, "Zoom"), h("input", { type: "range", min: .3, max: 8, step: .1, value: pxPerFrame, oninput: e => { autoZoom = false; pxPerFrame = +e.target.value; paintTimeline(); } }),
      h("button", { class: "btn small ghost", onclick: () => { autoZoom = true; paintTimeline(); } }, "Fit"));
    const body = h("div", { class: "mk-tlbody" });
    const order = ["cam", "words"].concat(Object.keys(lanes).filter(k => k[0] === "w" && k !== "words")).concat(lanes.other ? ["other"] : []);
    order.forEach(k => { const track = h("div", { class: "track", style: { width: W + "px" } });
      (lanes[k] || []).forEach(it => { const b = it.block, len = Math.max(it.end - it.start, 0);
        const bar = h("div", { class: "mk-bar" + (it.i === sel ? " sel" : ""), style: { left: it.start * pxPerFrame + "px", width: Math.max(len * pxPerFrame, 8) + "px", "--bc": k === "cam" ? LANE_COLOR.cam : k === "words" ? LANE_COLOR.words : b.type === "route" ? "#7C8C22" : "#7A4E86" }, title: UI.blockText(b, st.raw),
          onclick: e => { e.stopPropagation(); sel = it.i; frame = it.start; paintTimeline(); paintInsp(); showFrame(); } }, shortText(b));
        track.appendChild(bar); });
      track.addEventListener("click", e => { const r = track.getBoundingClientRect(); frame = Math.max(0, Math.min(plan.end, (e.clientX - r.left) / pxPerFrame)); stop(); showFrame(); });
      body.appendChild(h("div", { class: "mk-lane" }, h("span", { class: "who" }, names[k]), track)); });
    if (!plan.items.length) body.appendChild(h("div", { class: "empty" }, "This page does nothing yet. Add a walk, the camera, a fade…"));
    const ph = h("div", { class: "mk-playhead" }); body.appendChild(ph);
    tl.replaceChildren(head, body); placeHead();
  }
  function shortText(b) { const t = UI.blockText(b, st.raw); return b.type === "route" ? "➹ " + UI.routeSummary(b.params[1].list) : t; }
  function placeHead() { const ph = tl.querySelector(".mk-playhead"); if (ph) ph.style.left = (132 + frame * pxPerFrame) + "px"; const tm = tl.querySelector(".time"); if (tm && plan) tm.textContent = (frame / 60).toFixed(1) + " s / " + (plan.end / 60).toFixed(1) + " s"; }

  /* ---------- playback ---------- */
  let raf = 0, last = 0;
  function play() { if (!plan) return; if (frame >= plan.end) frame = 0; playing = true; last = performance.now(); paintTimeline(); const tick = now => { if (!playing) return; frame += (now - last) / (1000 / 60); last = now; if (frame >= plan.end) { frame = plan.end; playing = false; paintTimeline(); } showFrame(); if (playing) raf = requestAnimationFrame(tick); }; raf = requestAnimationFrame(tick); }
  function stop() { if (playing) { playing = false; cancelAnimationFrame(raf); paintTimeline(); } }
  function showFrame() {
    if (!plan) { msg.classList.add("hidden"); fadeEl.style.opacity = 0; st.drawOver(); return; }
    const cam = K.cameraAt(plan.camera, frame); st.apply(); const z = st.cam.z;
    st.host.querySelector(".world").style.transform = "translate(" + (st.cam.x - cam.dx * T * z + shakeAt(frame)) + "px," + (st.cam.y - cam.dy * T * z) + "px) scale(" + z + ")";
    fadeEl.style.opacity = K.fadeAt(plan.screen, frame);
    const words = plan.items.find(it => (it.block.type === "text" || it.block.type === "choice") && frame >= it.start && frame < it.end);
    if (words) { const b = words.block, who = b.type === "text" ? (b.params[4] || S.project.db.faceActor[b.params[0] + "#" + (b.params[1] | 0)] || S.project.db.faceActor[b.params[0]] || "") : "";
      msg.replaceChildren(who ? h("b", null, who) : "", b.type === "text" ? (b.lines || []).join(" ") : "▸ " + (b.params[0] || []).join("   ▸ ")); msg.classList.remove("hidden"); } else msg.classList.add("hidden");
    st.drawOver(); placeHead();
  }
  function shakeAt(f) { const it = plan.items.find(x => x.block.type === "cmd" && x.block.code === 225 && f >= x.start && f < x.end); if (!it) return 0; const p = it.block.params; return Math.sin(f * p[1] * .5) * p[0] * 2; }

  /* ---------- drawing on the stage ---------- */
  function overlay(g) {
    if (!st.raw) return; const r = st.raw;
    /* everyone, where they are at this frame */
    const leader = (S.project.files.Actors || [])[((S.project.files.System || {}).partyMembers || [1])[0] || 1];
    (r.events || []).forEach(e => { if (!e) return; const who = e.id === evId ? 0 : e.id; const keys = plan && plan.actors[who]; const pose = keys ? K.poseAt(keys, frame) : null;
      const pg = e.id === evId ? e.pages[pageIx] : e.pages[0]; const im = pg && pg.image; if (!im) return;
      if (!im.characterName && !(im.tileId > 0)) { if (e.id === evId) { g.strokeStyle = "rgba(217,154,30,.9)"; g.lineWidth = 3; g.strokeRect((pose ? pose.x : e.x) * T + 4, (pose ? pose.y : e.y) * T + 4, T - 8, T - 8); } return; }
      st.drawSprite(g, im, pose ? pose.x : e.x, pose ? pose.y : e.y, pose ? pose.dir : im.direction, pose && pose.moving ? (Math.floor(frame / 8) % 2 ? 0 : 2) : 1); });
    const pk = plan && plan.actors[-1]; const pp = pk ? K.poseAt(pk, frame) : (evId != null ? where(-1) : null);
    if (pp) { if (leader && leader.characterName) st.drawSprite(g, { characterName: leader.characterName, characterIndex: leader.characterIndex, direction: pp.dir, pattern: 1 }, pp.x, pp.y, pp.dir, pp.moving ? (Math.floor(frame / 8) % 2 ? 0 : 2) : 1);
      else { g.fillStyle = "rgba(61,111,168,.85)"; g.beginPath(); g.arc(pp.x * T + 24, pp.y * T + 24, 14, 0, 7); g.fill(); }
      g.fillStyle = "rgba(28,38,71,.85)"; g.font = "700 12px 'Alegreya Sans'"; g.fillText("player", pp.x * T + 6, pp.y * T - 3); }
    /* balloons */
    if (plan) plan.items.forEach(it => { if (it.balloon && frame >= it.start && frame < it.end) { const who = it.who, keys = plan.actors[who]; const ps = keys ? K.poseAt(keys, frame) : where(who);
      g.fillStyle = "#fff"; g.strokeStyle = "#23305A"; g.lineWidth = 2; g.beginPath(); g.ellipse(ps.x * T + 30, ps.y * T - 26, 16, 13, 0, 0, 7); g.fill(); g.stroke();
      g.fillStyle = "#B03A2E"; g.font = "800 18px Alegreya"; g.textAlign = "center"; g.fillText(({ 1: "!", 2: "?", 3: "♪", 4: "♥", 8: "…", 10: "z" })[it.balloon] || "•", ps.x * T + 30, ps.y * T - 20); g.textAlign = "start"; } });
    /* paths of the routes: faint, the picked one strong */
    if (plan) plan.items.forEach(it => { if (it.block.type !== "route" || !it.keys) return; const on = it.i === sel; g.strokeStyle = on ? "rgba(217,154,30,.95)" : "rgba(124,140,34,.55)"; g.lineWidth = on ? 6 : 3; g.setLineDash(on ? [] : [6, 6]); g.beginPath();
      it.keys.forEach((k, j) => { const x = k.x * T + 24, y = k.y * T + 24; if (j) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke(); g.setLineDash([]);
      const e = it.keys[it.keys.length - 1]; g.fillStyle = on ? "#D99A1E" : "#7C8C22"; g.beginPath(); g.arc(e.x * T + 24, e.y * T + 24, on ? 8 : 5, 0, 7); g.fill(); });
    /* path being drawn */
    if (draw) { g.strokeStyle = "#D99A1E"; g.lineWidth = 6; g.beginPath(); draw.path.forEach((p, j) => { const x = p.x * T + 24, y = p.y * T + 24; if (j) g.lineTo(x, y); else g.moveTo(x, y); });
      if (hover) { const tail = lshape(draw.path[draw.path.length - 1], hover); tail.forEach(p => g.lineTo(p.x * T + 24, p.y * T + 24)); } g.stroke();
      draw.path.forEach((p, j) => { g.fillStyle = j ? "#D99A1E" : "#23305A"; g.beginPath(); g.arc(p.x * T + 24, p.y * T + 24, j ? 5 : 9, 0, 7); g.fill(); }); }
    if (placeWho != null && hover) { g.fillStyle = "rgba(217,154,30,.3)"; g.fillRect(hover.x * T, hover.y * T, T, T); }
    const ev = evId != null && r.events[evId]; if (ev && !draw) { g.strokeStyle = "rgba(217,154,30,.6)"; g.lineWidth = 2; g.setLineDash([4, 4]); g.strokeRect(ev.x * T + 1, ev.y * T + 1, T - 2, T - 2); g.setLineDash([]); }
  }
  /* from a to b: straight if they share a row or column, else across then down (an L) */
  function lshape(a, b) { const out = []; let x = a.x, y = a.y; while (x !== b.x) { x += Math.sign(b.x - x); out.push({ x, y }); } while (y !== b.y) { y += Math.sign(b.y - y); out.push({ x, y }); } return out; }

  function down(t) {
    if (!t) return;
    if (draw) { const last = draw.path[draw.path.length - 1]; if (t.x === last.x && t.y === last.y) return; draw.path.push(...lshape(last, t)); st.drawOver(); paintDrawbar(); return; }
    if (placeWho != null) { const who = placeWho; placeWho = null; insert(K.NEW.cmd(203, [who, 0, t.x, t.y, 0])); return; }
    /* click a person: pick their last step on the timeline */
    if (plan) { const hit = plan.items.slice().reverse().find(it => it.block.type === "route" && it.keys && it.keys.some(k => Math.round(k.x) === t.x && Math.round(k.y) === t.y)); if (hit) { sel = hit.i; frame = hit.start; paintTimeline(); paintInsp(); showFrame(); } }
  }

  /* ---------- adding and changing steps ---------- */
  function insert(b) { const at = sel >= 0 ? sel + 1 : blocks.length; blocks.splice(at, 0, b); sel = at; commit("Added " + (UI.blockText(b, st.raw) || "a step").slice(0, 40)); frame = plan.items[sel] ? plan.items[sel].start : frame; showFrame(); }
  function startDraw(replace) {
    if (evId == null) return; stop();
    const who = replace != null ? blocks[replace].params[0] : (draw && draw.who != null ? draw.who : 0), at = replace != null ? replace : (sel >= 0 ? sel + 1 : blocks.length);
    const s = poseBefore(who, at); draw = { who, at, replace, path: [{ x: s.x, y: s.y }], speed: s.speed || 4, through: false, face: 0, wait: true };
    if (replace != null) { const r = blocks[replace].params[1]; draw.wait = !!r.wait; const sp = (r.list || []).find(m => m.code === 29); if (sp) draw.speed = sp.parameters[0]; draw.through = (r.list || []).some(m => m.code === 37); }
    placeWho = null; paintDrawbar(); st.drawOver();
  }
  function finishDraw() {
    const d = draw; draw = null; if (!d || d.path.length < 2) { paintDrawbar(); st.drawOver(); return SW.toast("Click at least one tile to walk to."); }
    const list = K.pathToRoute(d.path, { speed: d.speed, through: d.through, face: d.face || 0 });
    if (d.replace != null) { const b = blocks[d.replace]; b.params[0] = d.who; b.params[1].list = list; b.params[1].wait = d.wait; sel = d.replace; commit("Redrew a walk"); }
    else { const b = K.NEW.route(d.who); b.params[1].list = list; b.params[1].wait = d.wait; blocks.splice(d.at, 0, b); sel = d.at; commit("Walk for " + UI.who(d.who, st.raw)); }
    paintDrawbar();
  }
  function paintDrawbar() {
    if (draw) { const who = h("select", { class: "field", style: { background: "#fff", color: "#23305A", padding: "2px 6px" }, onchange: e => { const w = +e.target.value; const s = poseBefore(w, draw.at); draw.who = w; draw.path = [{ x: s.x, y: s.y }]; st.drawOver(); } },
        ...[[-1, "the player"], [0, "this event"]].concat((st.raw.events || []).filter(e => e && e.id !== evId).map(e => [e.id, e.name])).map(([v, l]) => h("option", { value: v, selected: v === draw.who }, l)));
      drawbar.replaceChildren(h("span", null, "Walk:"), who, h("span", null, "click tiles, Backspace undoes a step ·", " " + (draw.path.length - 1) + " steps"),
        h("select", { class: "field", style: { background: "#fff", color: "#23305A", padding: "2px 6px" }, onchange: e => { draw.speed = +e.target.value; } }, ...[[1, "slowest"], [2, "slower"], [3, "slow"], [4, "normal"], [5, "fast"], [6, "fastest"]].map(([v, l]) => h("option", { value: v, selected: v === draw.speed }, l))),
        h("select", { class: "field", style: { background: "#fff", color: "#23305A", padding: "2px 6px" }, title: "Face this way at the end", onchange: e => { draw.face = +e.target.value; } }, ...[[0, "ends facing the way it walked"], [2, "then faces down"], [4, "then faces left"], [6, "then faces right"], [8, "then faces up"]].map(([v, l]) => h("option", { value: v }, l))),
        h("label", null, h("input", { type: "checkbox", checked: draw.through, onchange: e => { draw.through = e.target.checked; } }), " through walls"),
        h("label", null, h("input", { type: "checkbox", checked: draw.wait, onchange: e => { draw.wait = e.target.checked; } }), " wait"),
        h("button", { class: "btn small solid", onclick: finishDraw }, "Done"), h("button", { class: "btn small", onclick: () => { draw = null; paintDrawbar(); st.drawOver(); } }, "Cancel"));
      drawbar.classList.remove("hidden"); return; }
    if (placeWho != null) { drawbar.replaceChildren(h("span", null, "Place"), h("select", { class: "field", style: { background: "#fff", color: "#23305A" }, onchange: e => { placeWho = +e.target.value; } }, ...[[0, "this event"]].concat((st.raw.events || []).filter(e => e && e.id !== evId).map(e => [e.id, e.name])).map(([v, l]) => h("option", { value: v, selected: v === placeWho }, l))),
      h("span", null, "then click a tile"), h("button", { class: "btn small", onclick: () => { placeWho = null; paintDrawbar(); } }, "Cancel")); drawbar.classList.remove("hidden"); return; }
    drawbar.classList.add("hidden");
  }

  /* ---------- right: the picked step ---------- */
  function paintInsp() {
    if (evId == null) { insp.replaceChildren(h("h3", null, "Cutscene mover"), h("p", { class: "mk-hint" }, "Pick an event on the left. Its page plays here on the real map, with a timeline below.")); return; }
    const ev = st.raw.events[evId], b = blocks[sel];
    const head = [h("h3", null, ev.name + (ev.pages.length > 1 ? " · page " + (pageIx + 1) : "")),
      h("div", { class: "mk-row" }, SW.views.events ? h("button", { class: "btn small", onclick: () => SW.views.events.open(mapId, evId, pageIx + 1) }, "Edit lines and choices") : null,
        h("button", { class: "btn small ghost", title: "Where the player stands when this starts (preview only)", onclick: () => UI.pickTile("Where is the player when this starts? (preview only)", { mapId, lockMap: true, x: where(-1).x, y: where(-1).y }, d => { playerStart = { x: d.x, y: d.y, dir: 8 }; SW.store.set(pkey(), playerStart); replan(); paintAll(); }) }, "Player starts at…"))];
    if (!b) { insp.replaceChildren(...head, h("div", { class: "sideh" }, "How to"), h("div", { class: "mk-hint" }, "▶ plays the page. Click a bar in the timeline to pick a step; new steps go right after it. “➹ Walk” then click tiles on the map to draw the path (it turns corners by itself). Steps that wait hold the next one back; a walk without “wait” runs alongside the next steps."),
      h("div", { class: "mk-hint" }, plan.items.length + " steps · " + (plan.end / 60).toFixed(1) + " s in all.")); return; }
    const p = b.params || [], save = l => commit(l || "Cutscene step"), num = (k, l, min, max) => h("div", { class: "mk-row" }, h("label", null, l), h("input", { type: "number", class: "field", value: p[k], min, max, onchange: e => { p[k] = Math.max(min || 0, +e.target.value || 0); save(); } }));
    const chk = (k, l) => h("div", { class: "mk-row" }, h("label", null, h("input", { type: "checkbox", checked: !!p[k], onchange: e => { p[k] = e.target.checked; save(); } }), " " + l));
    const selr = (k, l, opts) => h("div", { class: "mk-row" }, h("label", null, l), h("select", { class: "field", onchange: e => { const o = opts.find(x => String(x[0]) === e.target.value); p[k] = o[0]; save(); } }, ...opts.map(([v, t]) => h("option", { value: v, selected: v === p[k] }, t))));
    const whoOpts = [[-1, "the player"], [0, "this event"]].concat((st.raw.events || []).filter(e => e && e.id !== evId).map(e => [e.id, e.name]));
    const body = [];
    if (b.type === "route") { const r = p[1];
      body.push(selr(0, "Who", whoOpts), h("div", { class: "mk-hint" }, UI.routeSummary(r.list)),
        h("div", { class: "mk-row" }, h("button", { class: "btn small solid", onclick: () => startDraw(sel) }, "Redraw the path")),
        h("div", { class: "mk-row" }, ...[["wait", "wait until done"], ["skippable", "skip if blocked"], ["repeat", "repeat"]].map(([k, l]) => h("label", { style: { minWidth: 0 } }, h("input", { type: "checkbox", checked: !!r[k], onchange: e => { r[k] = e.target.checked; save(); } }), " " + l)))); }
    else if (b.type === "cmd" && b.code === 204) body.push(selr(0, "Towards", [[2, "down"], [4, "left"], [6, "right"], [8, "up"]]), num(1, "Tiles", 1, 100), selr(2, "Speed", [[1, "slowest"], [2, "slower"], [3, "slow"], [4, "normal"], [5, "fast"], [6, "fastest"]]), h("div", { class: "mk-hint" }, "Move the camera back the same way to return it."));
    else if (b.type === "cmd" && b.code === 230) body.push(num(0, "Frames", 1, 9999), h("div", { class: "mk-hint" }, "60 frames = 1 second."));
    else if (b.type === "cmd" && b.code === 225) body.push(num(0, "Power", 1, 9), num(1, "Speed", 1, 9), num(2, "Frames", 1, 999), chk(3, "wait"));
    else if (b.type === "cmd" && b.code === 213) body.push(selr(0, "On", whoOpts), selr(1, "Balloon", [[1, "! surprise"], [2, "? question"], [3, "♪ music"], [4, "♥ heart"], [5, "anger"], [6, "sweat"], [7, "frustration"], [8, "… silence"], [9, "light bulb"], [10, "Zzz"]]), chk(2, "wait"));
    else if (b.type === "cmd" && (b.code === 223 || b.code === 224)) body.push(num(1, "Frames", 1, 999), chk(2, "wait"), h("div", { class: "mk-hint" }, "Colours: edit them in the event editor."));
    else if (b.type === "cmd" && b.code === 203) body.push(selr(0, "Who", whoOpts.slice(1)), h("div", { class: "mk-row" }, h("label", null, "At"), h("button", { class: "btn small", onclick: () => UI.pickTile("Where?", { mapId, lockMap: true, x: p[2], y: p[3] }, d => { p[1] = 0; p[2] = d.x; p[3] = d.y; save(); }) }, p[2] + ", " + p[3])));
    else body.push(h("div", { class: "mk-hint" }, b.type === "text" || b.type === "choice" ? "Lines and choices are edited in the event editor; here they show in the preview for 1.5 s (2 s for a choice)." : "This step keeps its place in the order. Edit it in the event editor."));
    insp.replaceChildren(...head, h("div", { class: "sideh" }, "Step " + (sel + 1) + " of " + blocks.length), h("div", { class: "mk-blk", style: { "--bc": "#D99A1E" } }, h("div", { class: "bh" }, h("span", { class: "t" }, UI.blockText(b, st.raw)))), ...body,
      h("div", { class: "mk-row", style: { marginTop: "12px" } }, h("button", { class: "btn small", onclick: () => { if (sel > 0) { blocks.splice(sel - 1, 0, blocks.splice(sel, 1)[0]); sel--; commit("Moved a step earlier"); } } }, "↑ Earlier"),
        h("button", { class: "btn small", onclick: () => { if (sel < blocks.length - 1) { blocks.splice(sel + 1, 0, blocks.splice(sel, 1)[0]); sel++; commit("Moved a step later"); } } }, "↓ Later"),
        h("button", { class: "btn small ghost", style: { color: "#B03A2E" }, onclick: () => { blocks.splice(sel, 1); sel = Math.min(sel, blocks.length - 1); commit("Removed a step"); } }, "Remove")));
  }
})();
