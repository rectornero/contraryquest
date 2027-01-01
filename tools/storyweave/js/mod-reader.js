/* RPG Weaver · Story reader (our own studio code, 31 Dec 2026; plan part 3, mockup F).
   Play the story from any point on the real map, as if playing: the map of the scene with its people in place, the
   game's message window with faces, choices to pick, and a thread at the bottom that says where you are. Two sources:
   "Your writing" (the scenes in Write) and "In the game now" (the story pages of the game's events, in step order,
   each played at its own story step). "The player, at this point" sums up what came before. Read only. */
(function () {
  const SW = window.SW, S = SW.state, K = SW.kit, W = SW.wtext, { h, $ } = SW.dom;
  const ic = n => h("i", { class: "ic", html: SW.iconSvg(n) });
  const TS = 48;
  let sec, src = SW.store.get("reader:src", "write"), epKey = SW.store.get("reader:ep", "P"), at = 0, pos = 0, details = false, auto = null;
  let nodes = [], picks = new Map(), flat = [], visitMap = null, mapCache = {};

  SW.module({ name: "reader", label: "Story reader", key: "y", icon: "reader", title: "Story reader: play the story from any point, on the map", shape: "4px",
    init(s) { sec = s; sec.classList.add("rd");
      SW.on((w, e) => {
        if (w === "project") { mapCache = {}; nodes = []; visitMap = null; }
        if (w === "maps") mapCache = {};
        if (w === "key" && S.view === "reader" && e) { const k = e.key;
          if (k === "Enter" || k === " " || k === "ArrowRight") { e.preventDefault(); next(); } else if (k === "ArrowLeft") { e.preventDefault(); back(); } }
      }); },
    show() { if (!nodes.length) load(); paint(); },
    hide() { stopAuto(); } });

  /* ---------- the thread: what can be played ---------- */
  const EPS = () => (SW.CQ && SW.CQ.episodes) || [];
  function writtenEp(k) { const ep = SW.views.write && SW.views.write.episode ? SW.views.write.episode(k) : null;
    return ep && !(ep.scenes.length === 1 && !ep.scenes[0].place && !ep.scenes[0].body.some(b => b.text || b.t !== "act")) ? ep : null; }
  function load() {
    const p = S.project; if (!p) return;
    if (src === "write") { const ep = writtenEp(epKey);
      nodes = ep ? ep.scenes.map(sc => ({ kind: "scene", sc, name: sc.name, place: W.placeOf(sc.place), beats: conv(sc.body),
        fight: firstOf(sc.body, "fight"), fork: sc.body.some(b => b.t === "choice"), draft: hasDraft(sc.body) })) : []; }
    else nodes = gamePages(epKey);
    picks = new Map(); at = Math.min(at, Math.max(0, nodes.length - 1)); pos = 0; rebuild();
  }
  /* go: to a map (not a scene): the scene moves there and goes on */
  function isPlaceGo(to) { if (!to) return false; const ep = SW.views.write && SW.views.write.episode ? SW.views.write.episode(epKey) : null;
    if (ep && ep.scenes.some(s => s.name.toLowerCase() === String(to).toLowerCase())) return false; return !!K.mapByName(W.placeOf(to).map); }
  function firstOf(list, t) { let f = null; W.walk(list, b => { if (!f && b.t === t) f = b; }); return f; }
  function hasDraft(list) { let d = false; W.walk(list, b => { if (b.t === "say" && b.draft) d = true; }); return d; }
  /* w = the item's place in its scene (the order W.walk visits), so an edit here finds it in Write */
  function conv(list, c) { c = c || { n: 0 }; return (list || []).map(b => { const w = c.n++;
    if (b.t === "say") return { kind: "line", who: b.who, mood: b.mood, text: b.text, draft: b.draft, w };
    if (b.t === "act") return { kind: "act", text: b.text, w };
    if (b.t === "choice") return { kind: "choice", q: b.q, w, options: b.options.map(o => ({ label: o.label, body: conv(o.body, c) })) };
    if (b.t === "fight") return { kind: "fight", foe: b.foe, count: b.count || 1, feel: b.feel, once: b.once };
    if (b.t === "go") return { kind: "go", to: b.to, place: isPlaceGo(b.to) };
    if (b.t === "give" || b.t === "take") return { kind: b.t, item: b.what };
    return { kind: "note", text: b.text || "" }; }); }

  /* the game's story pages for an episode, in the order the story step wakes them */
  function gamePages(k) {
    const p = S.project, ep = EPS().find(e => e.key === k), rows = [];
    p.maps.forEach(m => m.events.forEach(ev => { if (ev.kind !== "story") return;
      ev.pages.forEach(pg => { if (!pg.lineCount) return; const need = (pg.conds.find(c => c.kind === "step") || {}).value;
        const n = need == null ? -1 : need; if (ep && !(n >= ep.steps[0] && n <= ep.steps[1])) return; if (!ep && n >= 0) return;
        rows.push({ kind: "page", m, ev, pg, need: n, name: ev.name || "Event " + ev.id, place: { map: m.name, spot: ev.name }, beats: gameBeats(pg.steps)[0] }); }); }));
    rows.sort((a, b) => a.need - b.need || a.m.id - b.m.id || a.ev.id - b.ev.id || a.pg.index - b.pg.index);
    rows.forEach(r => { r.fork = r.beats.some(b => b.kind === "choice"); r.fight = r.pg.steps.find(s => s.t === "act" && s.kind === "battle") || null; });
    return rows;
  }
  function gameBeats(list, i, d) { i = i || 0; d = d || 0; const out = [];
    while (i < list.length && list[i].depth >= d) { const s = list[i];
      if (s.t === "choice" && s.depth === d) { const opts = s.options.map(l => ({ label: l, body: [] })); i++; let k = 0;
        while (i < list.length && list[i].depth === d && list[i].t === "when") { let ix = opts.findIndex(o => o.label === list[i].text); if (ix < 0) ix = k; i++;
          const r = gameBeats(list, i, d + 1); if (opts[ix]) opts[ix].body = r[0]; i = r[1]; k++; }
        out.push({ kind: "choice", q: "", options: opts }); continue; }
      if (s.t === "say") out.push({ kind: "line", who: s.who, face: s.face ? { sheet: s.face, index: s.faceIndex } : null, text: s.lines.join(" ") });
      else if (s.t === "narr") out.push({ kind: "act", text: s.text });
      else if (s.t === "act" && s.kind === "item") out.push({ kind: /^gives/.test(s.text) ? "give" : "take", item: s.text.replace(/^(gives|takes) /, "") });
      else if (s.t === "act" && s.kind === "go") out.push({ kind: "go", text: s.text });
      else if (s.t === "act" || s.t === "if" || s.t === "else") out.push({ kind: "detail", text: s.t === "else" ? "otherwise" : s.text });
      i++; }
    return [out, i]; }

  /* ---------- playback ---------- */
  function shows(b) { return b.kind !== "note" && (b.kind !== "detail" || details); }
  function rebuild() { flat = []; const n = nodes[at]; if (!n) return;
    const run = list => { for (const b of list) { if (shows(b)) flat.push(b); if (b.kind === "go" && !b.place) return true;
      if (b.kind === "choice") { const k = picks.get(b); if (k == null) return true; if (run(b.options[k].body)) return true; } } return false; };
    run(n.beats); pos = Math.min(pos, Math.max(0, flat.length)); }
  function cur() { return flat[pos] || null; }
  function next() { const b = cur();
    if (b && b.kind === "choice" && picks.get(b) == null) return SW.toast("Pick an option first.");
    if (pos < flat.length) { pos++; return paintPlay(); }
    const last = flat[flat.length - 1];
    if (last && last.kind === "go" && last.to && !last.place) { const i = nodes.findIndex(x => x.name.toLowerCase() === last.to.toLowerCase()); if (i >= 0) return playAt(i); }
    if (at < nodes.length - 1) playAt(at + 1); else { stopAuto(); SW.toast("That is the end of " + epName() + "."); } }
  function back() { if (pos > 0) { pos--; paintPlay(); } else if (at > 0) { playAt(at - 1); pos = Math.max(0, flat.length - 1); paintPlay(); } }
  function pick(b, k) { picks.set(b, k); rebuild(); pos = flat.indexOf(b) + 1; paintPlay(); }
  function playAt(i) { at = i; pos = 0; visitMap = null; const n = nodes[i]; if (n && n.kind === "page" && n.need >= 0 && SW.setStep) SW.setStep(n.need); rebuild(); paint(); }
  function toggleAuto() { if (auto) return stopAuto(); auto = setInterval(() => { const b = cur(); if (S.view !== "reader" || (b && b.kind === "choice" && picks.get(b) == null)) return stopAuto(); next(); }, 2400); paint(); }
  function stopAuto() { if (auto) { clearInterval(auto); auto = null; const a = sec && sec.querySelector(".rd-auto"); if (a) a.classList.remove("on"); } }
  function epName() { const e = EPS().find(x => x.key === epKey); return e ? e.name : "the story"; }

  /* ---------- public: Write's "Play from here", Cast & props' "Visit" ---------- */
  SW.views.reader = Object.assign(SW.views.reader || {}, {
    playScene(k, name) { src = "write"; epKey = k; SW.store.set("reader:src", src); SW.store.set("reader:ep", k); load(); const i = nodes.findIndex(n => n.name === name); playAt(i < 0 ? 0 : i); },
    visit(mapId) { visitMap = mapId; stopAuto(); if (S.view === "reader") paint(); }
  });

  /* ---------- screen ---------- */
  function paint() {
    const p = S.project; if (!p || !sec) return; if (!nodes.length && !visitMap) load();
    sec.replaceChildren(h("div", { class: "rd-main" }, stage(), side()), thread());
  }
  function paintPlay() { if (S.view !== "reader") return; const st = sec.querySelector(".rd-stage"); if (!st) return paint();
    st.replaceWith(stage()); sec.querySelector(".rd-side").replaceWith(side()); markThread(); }

  function nodeMap(n) { const p = S.project; if (visitMap) return p.byId[visitMap]; if (!n) return null; if (n.m) return n.m; return K.mapByName(n.place.map); }
  const STOP = new Set(["by", "the", "at", "a", "an", "of", "in", "on", "near", "spot", "s"]);
  const words = t => String(t || "").toLowerCase().replace(/[’']/g, " ").split(/[^a-zà-ÿ0-9]+/).filter(w => w && !STOP.has(w));
  /* the event a PLACE spot means: same name, or the one sharing most words ("by the bridge" finds "Bridge spot") */
  function spotEvent(m, spot) { if (!spot) return null; const e = K.eventNamed(m, spot); if (e) return e; const want = words(spot); let best = null, sc = 0;
    K.spots(m).forEach(ev => { const n = words(ev.name).filter(w => want.includes(w)).length; if (n > sc) { sc = n; best = ev; } }); return best; }
  function blocked(m, raw, x, y) { if (x < 0 || y < 0 || x >= raw.width || y >= raw.height) return true; const p = S.project, ts = (p.files.Tilesets || [])[raw.tilesetId], fl = ts && ts.flags, d = raw.data || [], w = raw.width, hh = raw.height;
    for (let z = 3; z >= 0; z--) { const id = d[(z * hh + y) * w + x]; if (!id) continue;
      if (fl && fl.length) { const f = fl[id] || 0; if (f & 0x10) continue; return (f & 0x0f) === 0x0f; }
      return z <= 1 && id >= SW.tiles.ID.A1 && id < SW.tiles.ID.A2; }
    return false; }
  function spotXY(m, n) { if (n && n.ev) return { x: n.ev.x, y: n.ev.y }; const e = n && n.place.spot ? spotEvent(m, n.place.spot) : null;
    if (e) return { x: e.x, y: e.y }; const raw = m.raw || {}; return { x: Math.floor((raw.width || 17) / 2), y: Math.floor((raw.height || 13) / 2) }; }

  /* where the scene stands now: its PLACE, or the last "go: map, spot" already played */
  function moved(n) { if (!n || visitMap) return null; for (let i = Math.min(pos, flat.length - 1); i >= 0; i--) { const x = flat[i]; if (x && x.kind === "go" && x.place) { const pl = W.placeOf(x.to), m = K.mapByName(pl.map); if (m) return { m, spot: pl.spot }; } } return null; }
  function stage() {
    const n0 = visitMap ? null : nodes[at], mv = moved(n0), n = mv ? Object.assign({}, n0, { m: mv.m, ev: null, place: { map: mv.m.name, spot: mv.spot } }) : n0, m = nodeMap(n), b = n ? cur() : null;
    const box = h("div", { class: "rd-stage" });
    if (!m) { box.appendChild(h("div", { class: "rd-empty" }, n ? h("p", null, "This scene has no place on a map yet. Add a PLACE line in Write, for example “PLACE: Riverside, by the bridge”.") : emptyText()));
      if (n) box.appendChild(win(b)); box.appendChild(bar(n, m)); return box; }
    const raw = (SW.edit && SW.edit.get("Map", m.id)) || m.raw, inner = h("div", { class: "rd-inner" }), full = h("canvas", { width: raw.width * TS, height: raw.height * TS }), over = h("canvas", { width: raw.width * TS, height: raw.height * TS });
    inner.append(full, over); box.appendChild(inner);
    const sp = spotXY(m, n), people = n && n.kind === "scene" ? W.cast(n.sc) : [];
    drawFull(full, m, raw).then(() => drawPeople(over, inner, m, raw, sp, people, b, n));
    requestAnimationFrame(() => fit(box, inner, raw, sp));
    box.appendChild(bar(n, m)); if (n) box.appendChild(win(b)); else box.appendChild(h("div", { class: "rd-win visit" }, h("div", { class: "tx" }, "Visiting " + m.name + ". Click someone to play their story page at this story step.")));
    return box;
  }
  function emptyText() { return src === "write" ? h("div", null, h("h3", null, "Nothing written for " + epName() + " yet"), h("p", null, "Write scenes in Write and they play here. Or switch to “In the game now” to play the story pages already in the game."),
    h("button", { class: "btn small solid", onclick: () => { src = "game"; SW.store.set("reader:src", src); load(); paint(); } }, "Play what is in the game now"))
    : h("div", null, h("h3", null, "No story pages in " + epName()), h("p", null, "Pick another episode below.")); }
  function fit(box, inner, raw, sp) { const W0 = box.clientWidth, H0 = box.clientHeight; if (!W0) return;
    const mw = raw.width * TS, mh = raw.height * TS, s = Math.min(W0 / Math.min(mw, 19 * TS), H0 / Math.min(mh, 13 * TS));
    let x = W0 / 2 - (sp.x + .5) * TS * s, y = H0 / 2 - (sp.y + .5) * TS * s;
    x = mw * s <= W0 ? (W0 - mw * s) / 2 : Math.min(0, Math.max(W0 - mw * s, x)); y = mh * s <= H0 ? (H0 - mh * s) / 2 : Math.min(0, Math.max(H0 - mh * s, y));
    inner.style.transform = "translate(" + x + "px," + y + "px) scale(" + s + ")"; }
  async function drawFull(cv, m, raw) { const p = S.project, key = m.id + ":" + S.step, g = cv.getContext("2d");
    if (mapCache[key]) { g.drawImage(mapCache[key], 0, 0); return; }
    const sh = await SW.render.sheetsFor(p, m); try { SW.tiles.drawMap(g, raw, sh, TS, {}); } catch (e) { return; }
    const draws = []; m.events.forEach(ev => { const lp = SW.mv.livePage(ev, S.step, p.ix.known); if (!lp) return; const im = ev.pages[lp - 1].image; if (!im) return;
      if (im.tileId > 0) SW.tiles.drawTile(g, sh, im.tileId, ev.x * TS, ev.y * TS, TS);
      else if (im.characterName) draws.push(p.image("img/characters/" + im.characterName + ".png").then(img => { if (img) SW.tiles.drawCharacter(g, img, im, ev.x * TS, ev.y * TS, TS); })); });
    await Promise.all(draws); const c = h("canvas", { width: cv.width, height: cv.height }); c.getContext("2d").drawImage(cv, 0, 0); mapCache[key] = c; }
  /* people of a written scene: where an event of that name stands on this map, else around the spot */
  async function drawPeople(cv, inner, m, raw, sp, people, b, n) { const p = S.project, g = cv.getContext("2d"), ring = [[0, 1], [-1, 1], [1, 1], [-1, 0], [1, 0], [0, -1], [-2, 1], [2, 1]];
    const where = {}, taken = new Set(m.events.filter(e => SW.mv.livePage(e, S.step, p.ix.known)).map(e => e.x + "," + e.y));
    const free = []; for (let d = 1; d <= 4 && free.length < 12; d++) for (let dy = -d; dy <= d; dy++) for (let dx = -d; dx <= d; dx++) { if (Math.max(Math.abs(dx), Math.abs(dy)) !== d) continue;
      const x = sp.x + dx, y = sp.y + dy; if (!blocked(m, raw, x, y) && !taken.has(x + "," + y)) free.push({ x, y, k: Math.abs(dy) * 1.5 + Math.abs(dx) - (dy > 0 ? .5 : 0) }); }
    free.sort((a, b) => a.k - b.k); let r = 0;
    for (const who of people) { const ev = K.eventNamed(m, who); if (ev && SW.mv.livePage(ev, S.step, p.ix.known)) { where[who] = { x: ev.x, y: ev.y }; continue; }
      let c = free[r++]; while (c && Object.values(where).some(o => Math.abs(o.x - c.x) + Math.abs(o.y - c.y) < 2)) c = free[r++]; c = c || { x: sp.x + r, y: sp.y + 1 };
      const x = c.x, y = c.y; where[who] = { x, y };
      const im = spriteOf(who); let ok = false; if (im) { const img = await p.image("img/characters/" + im.characterName + ".png"); if (img) ok = SW.tiles.drawCharacter(g, img, Object.assign({ direction: 2, pattern: 1 }, im), x * TS, y * TS, TS); }
      if (!ok) { const a = K.avatar(who, "", 40); a.classList.add("rd-stand"); a.style.left = (x * TS + 4) + "px"; a.style.top = (y * TS + 4) + "px"; inner.appendChild(a); } }
    if (n && n.ev) where[n.ev.name] = { x: n.ev.x, y: n.ev.y };
    if (visitMap) m.events.filter(e => e.kind === "story" || e.kind === "gab").forEach(e => { const lp = SW.mv.livePage(e, S.step, p.ix.known); if (!lp || !e.pages[lp - 1].lineCount) return;
      inner.appendChild(h("button", { class: "rd-tag", style: { left: (e.x * TS + TS / 2) + "px", top: (e.y * TS - 4) + "px" }, onclick: () => playEvent(m, e, lp) }, e.name)); });
    const who = b && b.kind === "line" ? (n && n.ev && !b.who ? n.ev.name : b.who) : null, at0 = who && (where[who] || (n && n.ev ? { x: n.ev.x, y: n.ev.y } : null));
    if (at0) inner.appendChild(h("div", { class: "rd-hi", style: { left: (at0.x * TS - 6) + "px", top: (at0.y * TS - 6) + "px", width: (TS + 12) + "px", height: (TS + 12) + "px" } }));
    Object.keys(where).forEach((w, i) => { if (people.includes(w)) inner.appendChild(h("div", { class: "rd-name" + (i % 2 ? " up" : ""), style: { left: (where[w].x * TS + TS / 2) + "px", top: (i % 2 ? where[w].y * TS - 22 : where[w].y * TS + TS + 2) + "px" } }, w)); }); }
  function spriteOf(who) { const p = S.project, n = who.toLowerCase();
    for (const m of p.maps) { const ev = m.events.find(e => (e.name || "").toLowerCase() === n); const pg = ev && ev.pages.find(x => x.image && x.image.characterName); if (pg) return pg.image; }
    const a = p.actorByName[n]; return a && a.characterName ? { characterName: a.characterName, characterIndex: a.characterIndex } : null; }
  function playEvent(m, ev, lp) { const pg = ev.pages[lp - 1]; nodes = [{ kind: "page", m, ev, pg, need: S.step, name: ev.name, place: { map: m.name, spot: ev.name }, beats: gameBeats(pg.steps)[0] }];
    visitMap = null; at = 0; pos = 0; picks = new Map(); rebuild(); paint(); }

  function bar(n, m) {
    return h("div", { class: "rd-bar" },
      h("div", { class: "rd-place" }, h("b", null, m ? m.name : "No place"), n && n.place.spot ? h("span", null, " · " + n.place.spot) : null, n && n.sc && n.sc.time ? h("span", null, " · " + n.sc.time) : null),
      h("div", { class: "rd-ctl" },
        m && SW.views.mapedit ? h("button", { class: "tbtn", title: "Open " + m.name + " in the map editor", onclick: () => SW.views.mapedit.open(m.id) }, ic("mapedit"), "Edit map") : null,
        n && n.kind === "scene" ? h("button", { class: "tbtn", title: "Open this scene in Write", onclick: () => SW.views.write.openScene(epKey, n.name) }, ic("write"), "Edit scene") : null,
        h("button", { class: "tbtn", title: "Play this scene again from the start", onclick: () => { pos = 0; picks = new Map(); rebuild(); paintPlay(); } }, ic("undo"), "This scene"),
        h("button", { class: "tbtn", title: "Back one line (←)", onclick: back }, "◀"),
        h("button", { class: "tbtn gold", title: "Next (Enter, Space or →)", onclick: next }, ic("play"), "Next"),
        h("button", { class: "tbtn rd-auto" + (auto ? " on" : ""), title: "Play on by itself, one line every 2 seconds", onclick: toggleAuto }, "Auto"),
        h("label", { class: "tbtn", title: "Show switches, variables and other game details between the lines" }, h("input", { type: "checkbox", checked: details, onchange: e => { details = e.target.checked; rebuild(); paintPlay(); } }), "game details")));
  }
  function win(b) {
    const n = nodes[at];
    if (!b) { const last = flat[flat.length - 1], to = last && last.kind === "go" && !last.place ? (last.to || last.text) : (nodes[at + 1] ? nodes[at + 1].name : null);
      return h("div", { class: "rd-win end", onclick: next }, h("div", { class: "tx" }, "End of “" + (n ? n.name : "") + "”" + (to ? ". Next: " + to + (nodes[at + 1] && nodes[at + 1].kind === "page" && !(last && last.kind === "go") ? " (" + nodes[at + 1].m.name + ")" : "") : ". That is the end of " + epName() + ".")), h("div", { class: "pause" }, to ? "▼ click or Enter" : "")); }
    if (b.kind === "line") { const who = b.who, face = b.face && !K.noFace(b.who) ? SW.render.face(b.face.sheet, b.face.index, b.who, 132) : (b.who ? K.avatar(b.who, b.mood || "", 132) : null);
      const tx = h("div", { class: "tx" + (b.draft ? " draft" : "") }, b.draft && b.text === "..." ? "(a line for Claude to draft in your tone)" : b.text);
      return h("div", { class: "rd-win", onclick: e => { if (!tx.isContentEditable) next(); } }, who ? h("div", { class: "nm" }, who) : null, face ? h("div", { class: "fc" }, face) : null,
        tx, editBtn(b, tx, "text"), h("div", { class: "pause" }, "▼ click or Enter")); }
    if (b.kind === "choice") { const k = picks.get(b);
      return h("div", { class: "rd-win ch" }, h("div", { class: "tx" }, b.q || "The player picks:"), h("div", { class: "opts" }, ...b.options.map((o, i) => h("button", { class: "opt" + (k === i ? " on" : ""), onclick: e => { e.stopPropagation(); pick(b, i); } }, String.fromCharCode(65 + i) + ") " + (o.label || "option"))))); }
    if (b.kind === "fight") return h("div", { class: "rd-win fight", onclick: next }, h("div", { class: "fc" }, K.foePic(b.foe, 96)),
      h("div", { class: "tx" }, h("b", null, "Fight on the map: " + b.foe + (b.count > 1 ? " ×" + b.count : "")), h("div", { class: "sub" }, "You want it to feel " + (b.feel || "hard but fair") + (b.once ? ", once only" : "") + ".")),
      b.sim ? simView(b) : null, h("div", { class: "fbtn" }, h("button", { class: "btn small solid", onclick: e => { e.stopPropagation(); playItYourself(b); } }, ic("swords"), "Play it"), h("button", { class: "btn small", onclick: e => { e.stopPropagation(); simulate(b); } }, b.sim ? "Simulate again" : "Simulate with the party at this point")), h("div", { class: "pause" }, "▼ click or Enter to go on"));
    const t = b.kind === "give" ? "Received: " + b.item : b.kind === "take" ? "Handed over: " + b.item : b.kind === "go" ? "→ " + (b.to || b.text) : b.text;
    const tx = h("div", { class: "tx" }, t);
    return h("div", { class: "rd-win act" + (b.kind === "detail" ? " det" : ""), onclick: () => { if (!tx.isContentEditable) next(); } }, tx, b.kind === "act" ? editBtn(b, tx, "text") : null, h("div", { class: "pause" }, "▼"));
  }
  /* ✎ on a written line: change the words right here; they go back into Write (Nero 1 Jan: "make the map and text editable from there") */
  function editBtn(b, tx, field) {
    const n = nodes[at]; if (src !== "write" || !n || n.kind !== "scene" || b.w == null || !(SW.views.write && SW.views.write.setLine)) return null;
    const start = e => { e.stopPropagation(); stopAuto(); tx.contentEditable = "true"; tx.classList.add("editing"); if (b.draft) tx.textContent = ""; tx.focus();
      const r = document.createRange(); r.selectNodeContents(tx); r.collapse(false); const sl = getSelection(); sl.removeAllRanges(); sl.addRange(r); btn.textContent = "Done"; };
    const done = save => { if (!tx.isContentEditable) return; tx.contentEditable = "false"; tx.classList.remove("editing"); btn.replaceChildren(ic("pencil"), "Edit");
      const v = tx.textContent.replace(/\u00a0/g, " ").trim(); if (!save || v === b.text) { tx.textContent = b.text; return; }
      if (SW.views.write.setLine(epKey, n.name, b.w, { [field]: v })) { b.text = v; b.draft = false; SW.toast("Saved in Write"); const sd = sec.querySelector(".rd-side"); if (sd) sd.replaceWith(side()); } };
    tx.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); e.stopPropagation(); done(true); } else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); done(false); } });
    tx.addEventListener("blur", () => done(true)); tx.addEventListener("click", e => { if (tx.isContentEditable) e.stopPropagation(); });
    const btn = h("button", { class: "rd-edit", title: "Change the words here; they are saved in Write", onclick: e => tx.isContentEditable ? (e.stopPropagation(), done(true)) : start(e) }, ic("pencil"), "Edit");
    return btn;
  }
  /* ---------- battles on the thread: simulate a FIGHT with the party at this point ---------- */
  const FEEL = [["easy", /too easy|easy|trivial/], ["light", /light|gentle/], ["wall", /too hard|wall|impossible/], ["hard", /very hard|boss|tough/], ["fair", /fair|hard/]];
  function feelKey(t) { t = String(t || "hard but fair").toLowerCase(); const f = FEEL.find(([, re]) => re.test(t)); return f ? f[0] : "fair"; }
  function partyNow() { const p = S.project, B = SW.battle, E = SW.edit, A = (p.files.Actors || []), set = SW.store.get("battles:party:" + p.title, null);
    const ids = set && set.ids && set.ids.length ? set.ids : A.filter(a => a && a.name).slice(0, 4).map(a => a.id), lv = set && set.level ? set.level : (A.find(a => a && a.id === ids[0]) || {}).initialLevel || 5;
    const C = E ? E.list("Classes") : p.files.Classes || [], SK = E ? E.list("Skills") : p.files.Skills || [];
    return { lv, members: ids.map(id => A[id]).filter(Boolean).map(a => { const c = C[a.classId]; return { name: a.name, level: lv, params: B.actorParams(a, c, lv), skills: B.actorSkills(c, lv, SK), actor: a }; }), skills: SK }; }
  function simulate(b) { const B = SW.battle; if (!B) return SW.toast("The fight simulator is not loaded.");
    const en = (SW.edit ? SW.edit.list("Enemies") : S.project.files.Enemies || []).find(e => e && e.name && e.name.toLowerCase() === String(b.foe).toLowerCase());
    if (!en) { b.sim = { err: "No monster called “" + b.foe + "” in the game. Check the name in Monsters." }; return paintPlay(); }
    const P = partyNow(), foes = n => Array.from({ length: n }, () => ({ name: en.name, enemy: en, params: en.params.slice() }));
    const run = n => B.simulate({ party: P.members, foes: foes(n), skills: P.skills, runs: 200, seed: 7 });
    const r = run(b.count), want = feelKey(b.feel), alt = [b.count - 1, b.count + 1].filter(n => n >= 1 && n <= 8).map(n => ({ n, r: run(n) }));
    b.sim = { r, want, alt, party: P.members.map(m => m.name), lv: P.lv }; paintPlay(); }
  /* play the fight yourself, with the party as it is at this point of the story */
  function playItYourself(b) { const en = (SW.edit ? SW.edit.list("Enemies") : S.project.files.Enemies || []).find(e => e && e.name && e.name.toLowerCase() === String(b.foe).toLowerCase());
    if (!en) return SW.toast("No monster called “" + b.foe + "” in the game."); if (!SW.battlePlay) return; const P = partyNow(); stopAuto();
    SW.battlePlay.open({ title: b.foe + (b.count > 1 ? " ×" + b.count : "") + " · " + (nodes[at] ? nodes[at].name : ""), party: P.members, foes: Array.from({ length: b.count || 1 }, () => ({ name: en.name, enemy: en, params: en.params.slice() })), skills: P.skills }); }
  function simView(b) { const S0 = b.sim; if (S0.err) return h("div", { class: "sim" }, S0.err);
    const v = S0.r.verdict, ok = v.key === S0.want, better = !ok && S0.alt.find(a => a.r.verdict.key === S0.want);
    return h("div", { class: "sim" + (ok ? " ok" : " off") },
      h("div", null, h("b", null, v.label), " · wins " + Math.round(S0.r.winRate * 100) + "% of 200 tries, " + Math.round(S0.r.avgTurns) + " turns, " + Math.round(S0.r.avgHpLeft * 100) + "% HP left"),
      h("div", { class: "sub" }, (ok ? "✓ It feels the way you wrote it." : "You wrote “" + (b.feel || "hard but fair") + "”." + (better ? " With " + better.n + " it would be " + better.r.verdict.label.toLowerCase() + ": change the FIGHT line to x" + better.n + "." : " Tune the monster in Battles.")) +
        " Party: " + S0.party.join(", ") + " at level " + S0.lv + " (set it in Battles)."),
      h("div", { class: "row" }, h("button", { class: "btn small", onclick: e => { e.stopPropagation(); SW.setView("battles"); } }, "Tune in Battles"),
        nodes[at] && nodes[at].kind === "scene" ? h("button", { class: "btn small", onclick: e => { e.stopPropagation(); SW.setView("write"); SW.views.write.openScene(epKey, nodes[at].name); } }, "Change it in Write") : null)); }

  /* ---------- side panel: the scene as a script, and the player at this point ---------- */
  function side() {
    const n = nodes[at]; if (!n || visitMap) return h("aside", { class: "rd-side" }, h("h2", null, "Story reader"), h("p", { class: "muted" }, visitMap ? "Click a name on the map to hear that person's page." : "Pick a point on the thread below."), srcPick());
    const st = state();
    const rows = []; const add = (list, depth) => list.forEach(b => { if (!shows(b) && b.kind !== "note") return; const i = flat.indexOf(b);
      const cls = "sl d" + Math.min(depth, 3) + (i === pos ? " now" : "") + (i < 0 ? " off" : ""), go = i >= 0 ? () => { pos = i; paintPlay(); } : null;
      if (b.kind === "line") rows.push(h("div", { class: cls, onclick: go }, b.who ? K.avatar(b.who, b.mood || "", 26) : null, h("b", null, b.who || ""), h("span", { class: b.draft ? "draft" : "" }, b.text)));
      else if (b.kind === "choice") { const k = picks.get(b); rows.push(h("div", { class: cls + " cq", onclick: go }, ic("fork"), "The player picks: " + b.options.map(o => o.label).join(" / ")));
        b.options.forEach((o, j) => { rows.push(h("div", { class: "sl d" + Math.min(depth + 1, 3) + " sopt" + (k === j ? " on" : ""), onclick: () => pick(b, j) }, String.fromCharCode(65 + j) + " → " + o.label)); if (k === j) add(o.body, depth + 2); }); }
      else if (b.kind === "fight") rows.push(h("div", { class: cls + " fi", onclick: go }, ic("foe"), b.foe + (b.count > 1 ? " ×" + b.count : "") + " · " + (b.feel || "fight")));
      else if (b.kind === "note") rows.push(h("div", { class: "sl d" + Math.min(depth, 3) + " nt" }, "Note: " + b.text));
      else rows.push(h("div", { class: cls + " ac", onclick: go }, b.kind === "give" ? "Gets " + b.item : b.kind === "take" ? "Gives away " + b.item : b.kind === "go" ? "→ " + (b.to || b.text) : b.text)); });
    add(n.beats, 0);
    return h("aside", { class: "rd-side" },
      h("div", { class: "rd-head" }, h("h2", null, "Story reader"), srcPick()),
      h("div", { class: "rd-now" }, h("b", null, n.name), h("span", null, n.kind === "page" ? n.m.name + " · story step " + (n.need >= 0 ? n.need : "any") : (n.place.map || "no place") + (n.place.spot ? ", " + n.place.spot : ""))),
      h("div", { class: "rd-script" }, ...rows),
      h("div", { class: "rd-acts" }, n.kind === "scene" ? h("button", { class: "btn small", onclick: () => { SW.setView("write"); SW.views.write.openScene(epKey, n.name); } }, ic("write"), "Edit in Write")
        : h("button", { class: "btn small", onclick: () => SW.go({ mapId: n.m.id, eventId: n.ev.id, page: n.pg.index }) }, ic("place"), "Open the event on the map")),
      h("div", { class: "rd-player" }, h("div", { class: "sh" }, "The player, at this point"),
        h("div", { class: "chips" }, ...st.chips.map(c => h("span", { class: "pc" }, c))),
        h("p", { class: "muted small" }, "Pick another point on the thread and this follows, as if you had played up to there" + (src === "write" ? ", taking option A where you haven't picked." : "."))));
  }
  function srcPick() { return h("div", { class: "rd-src" }, ...[["write", "Your writing"], ["game", "In the game now"]].map(([k, l]) =>
    h("button", { class: src === k ? "on" : "", onclick: () => { src = k; SW.store.set("reader:src", k); at = 0; load(); paint(); } }, l))); }
  /* what the player has when they reach this point */
  function state() {
    const items = new Set(), chose = [], fights = [], party = new Set(), p = S.project;
    const walk = (list, live) => { for (const b of list) { if (live) { const fi = flat.indexOf(b); if (fi < 0 || fi >= pos) continue; } if (b.kind === "give") items.add(b.item); if (b.kind === "take") items.delete(b.item);
      if (b.kind === "fight") fights.push(b.foe); if (b.kind === "line" && b.who && p.actorByName[b.who.toLowerCase()]) party.add(b.who);
      if (b.kind === "choice") { const k = live && picks.has(b) ? picks.get(b) : 0; const o = b.options[k]; if (o) { chose.push(o.label); walk(o.body, live); } } } };
    nodes.slice(0, at).forEach(nd => walk(nd.beats, false)); if (nodes[at]) walk(nodes[at].beats, true);
    const lv = (p.files.Actors || []).filter(Boolean).find(a => a.name && party.has(a.name)), chips = [];
    if (src === "game" || (nodes[at] && nodes[at].kind === "page")) chips.push("story step " + S.step);
    items.forEach(i => chips.push("has " + i)); chose.slice(-3).forEach(c => chips.push("chose “" + c + "”")); fights.slice(-2).forEach(f => chips.push("fought " + f));
    if (party.size) chips.push([...party].slice(0, 4).join(" · ")); if (lv) chips.push("party level " + (lv.initialLevel || 1));
    if (!chips.length) chips.push("the very start");
    return { items: [...items], chose, fights, party: [...party], level: lv ? lv.initialLevel || 1 : 1, chips };
  }

  /* ---------- the thread at the bottom ---------- */
  function thread() {
    const e = EPS().find(x => x.key === epKey), col = e ? e.color : "madder";
    const dots = nodes.map((n, i) => h("button", { class: "tn" + (i === at && !visitMap ? " now" : "") + (n.draft ? " draft" : ""), onclick: () => playAt(i), ondblclick: () => n.kind === "scene" && (SW.setView("write"), SW.views.write.openScene(epKey, n.name)),
        title: n.name + (n.kind === "scene" ? " · double-click to edit" : "") },
      n.fork ? h("span", { class: "fork" }) : null, h("span", { class: "dot" }), h("b", null, n.name), h("small", null, n.kind === "page" ? (n.need >= 0 ? "step " + n.need + " · " : "") + n.m.name : (n.place.map || "no place")),
      null)).flatMap((el, i) => { const n = nodes[i], f = n.kind === "scene" ? fightBeat(n) : null; if (!f) return [el];
        return [el, h("button", { class: "tn fn", title: "Fight on the map: " + f.foe + " · click to play up to it", onclick: () => playFight(i, f) }, h("span", { class: "dia" }, ic("foe")), h("b", null, f.foe + (f.count > 1 ? " ×" + f.count : "")), h("small", null, f.feel || "fight"))]; });
    return h("div", { class: "rd-thread c-" + col },
      h("div", { class: "th" }, h("span", { class: "sh" }, "The story"),
        h("select", { class: "field", onchange: ev => { epKey = ev.target.value; SW.store.set("reader:ep", epKey); at = 0; load(); paint(); } }, ...EPS().map(x => h("option", { value: x.key, selected: x.key === epKey }, x.name)), src === "game" ? h("option", { value: "any", selected: epKey === "any" }, "Any time") : null),
        h("span", { class: "muted small" }, nodes.length ? nodes.length + (src === "write" ? " scenes" : " story pages") + " · click a point to play from there, with the story up to it" : "")),
      h("div", { class: "line" }, ...dots, src === "write" ? h("span", { class: "tn more" }, h("span", { class: "dot" }), h("b", null, "Next episode →")) : null));
  }
  function fightBeat(n) { let f = null; const w = l => l.forEach(b => { if (!f && b.kind === "fight") f = b; if (b.kind === "choice") b.options.forEach(o => w(o.body)); }); w(n.beats); return f; }
  /* play a scene up to its fight, picking the options that lead there */
  function playFight(i, f) { playAt(i); const path = (l, acc) => { for (const b of l) { if (b === f) return acc; if (b.kind === "choice") for (let k = 0; k < b.options.length; k++) { const r = path(b.options[k].body, acc.concat([[b, k]])); if (r) return r; } } return null; };
    (path(nodes[i].beats, []) || []).forEach(([b, k]) => picks.set(b, k)); rebuild(); pos = Math.max(0, flat.indexOf(f)); paintPlay(); }
  function markThread() { const ln = sec.querySelector(".rd-thread .line"); if (!ln) return; [...ln.querySelectorAll(".tn:not(.fn):not(.more)")].forEach((c, i) => c.classList.toggle("now", i === at && !visitMap));
    const now = ln.querySelector(".now"); if (now) now.scrollIntoView({ block: "nearest", inline: "center" }); }
})();
