/* TZERØ StoryWeave · Battles: the battle editor and the map fights tuner (our own studio code, 30 Dec 2026).
   Nero 30 Dec: "battles should always be editable by simple drag drop and tune tools", and "battles happen on the RPG
   Maker tiled map, not on the battle screen. The battle screen is used if a duel needs a focus, or if an rpg old style
   battle takes place." So the first page is "On the map": foes for the on-map battle plugin (CQ_MapBattle, PR 5) are
   dragged onto map tiles in groups and tuned there. "Battle screen" keeps troops for duels and old-style fights:
   troops are laid out by dragging monsters onto the battle screen; monsters are tuned with sliders; a quick simulator says how hard the fight is for
   the party at a level; every map's random fights, visible touch encounters and event battles are in one place.
   All changes go through SW.edit (kept aside until "Write to a game copy"). */
(function () {
  const SW = window.SW, { $, $$, h } = SW.dom, S = SW.state, B = SW.battle, E = () => SW.edit;
  let sec, side, main, right, mode = "onmap", grp = "", selFoe = 0, otab = "foe", mcam = { z: 1 }, troopId = 0, mapId = 0, selMember = -1, tab = "test", q = "", simT = 0;
  const party = () => SW.store.get("battles:party:" + S.project.title, { ids: defaultParty(), level: 5 });
  const setParty = v => SW.store.set("battles:party:" + S.project.title, v);
  function defaultParty() { return (S.project.files.Actors || []).filter(a => a && a.classId).slice(0, 4).map(a => a.id); }
  const troops = () => E().list("Troops"), enemies = () => E().list("Enemies"), skills = () => E().list("Skills");
  const enemyImg = en => S.project.image((S.project.files.System && S.project.files.System.optSideView ? "img/sv_enemies/" : "img/enemies/") + en.battlerName + ".png");

  SW.module({ name: "battles", label: "Battles", key: "f", title: "Battle editor: troops, monsters, map fights", shape: "50% 50% 8px 8px",
    init(s) { sec = s; sec.append(side = h("aside", { class: "side bside" }), SW.kit.splitter(() => side, { key: "battles:side", min: 200, max: 520 }), main = h("div", { class: "bmain" }),
        SW.kit.splitter(() => right, { key: "battles:right", min: 280, max: 720, right: true }), right = h("aside", { class: "bright" }));
      const ws = SW.store.get("battles:side", 0), wr = SW.store.get("battles:right", 0); if (ws) side.style.width = ws + "px"; if (wr) right.style.width = wr + "px";
      SW.on((w, d) => { if (S.view !== "battles") return; if (w === "edit" && d && (d.file === "Troops" || d.file === "Enemies" || d.file === "Map" || d.file === "CQ_MapBattle" || !d.file)) paint(); if (w === "project") { troopId = 0; mapId = 0; } }); },
    show() { if (!troopId) { const t = troops().find(Boolean); troopId = t ? t.id : 0; } if (!mapId) { const m = S.project.maps.find(m => m.events.some(e => e.mbFoe)) || S.project.maps.find(m => m.encounterList.length) || S.project.maps[0]; mapId = m ? m.id : 0; } paint(); },
    openFoes(id) { mode = "onmap"; mapId = id; SW.setView("battles"); paint(); },
    openTroop(id) { mode = "troop"; troopId = id; selMember = -1; SW.setView("battles"); paint(); },
    openMap(id) { mode = "maps"; mapId = id; SW.setView("battles"); paint(); }
  });
  SW.views.map && (SW.battlesFor = mid => { const m = E().get("Map", mid) || {}; return { list: m.encounterList || [], step: m.encounterStep || 30 }; });

  function paint() { paintSide(); if (mode === "onmap") { paintOnMap(); paintOnMapRight(); } else if (mode === "troop") { paintTroop(); paintRight(); } else { paintMapFights(); paintMapRight(); } }

  /* ---------- where a troop fights ---------- */
  function whereTroop(id) {
    const out = [];
    S.project.maps.forEach(m => { const list = (E().get("Map", m.id) || {}).encounterList || []; list.forEach(e => { if (e.troopId === id) out.push({ kind: "random", map: m, weight: e.weight }); });
      m.events.forEach(ev => ev.pages.forEach(pg => pg.acc.battles.forEach(b => { if (b.troopId === id) out.push({ kind: pg.trigger === "touch" ? "touch" : "event", map: m, ev, page: pg.index }); }))); });
    return out;
  }

  /* ---------- side: troops or maps ---------- */
  function paintSide() {
    const tabs = h("div", { class: "btabs" }, ...[["onmap", "On the map"], ["troop", "Battle screen"], ["maps", "Random"]].map(([k, l]) => h("button", { class: mode === k ? "on" : "", onclick: () => { mode = k; paint(); } }, l)));
    if (mode === "onmap") { side.replaceChildren(h("div", { class: "head" }, tabs, h("p", { class: "muted", style: { margin: "8px 0 0", fontSize: "13px" } }, "Fights happen on the map: drag monsters onto tiles. Foes in the same group fight together.")), mapList()); return; }
    if (mode === "troop") {
      const list = troops().filter(t => t && (!q || t.name.toLowerCase().includes(q)));
      side.replaceChildren(h("div", { class: "head" }, tabs, h("input", { class: "field", placeholder: "Find a troop…", value: q, style: { width: "100%", marginTop: "8px" }, oninput: e => { q = e.target.value.toLowerCase(); paintSide(); } }),
          h("button", { class: "btn small solid", style: { marginTop: "8px" }, onclick: newTroop }, "+ New troop")),
        h("div", { class: "scroll" }, h("div", { class: "plist" }, ...list.map(t => { const w = whereTroop(t.id), en = enemies();
          return h("div", { class: "pi" + (t.id === troopId ? " on" : ""), draggable: "true", ondragstart: e => e.dataTransfer.setData("text/x-troop", String(t.id)), onclick: () => { troopId = t.id; selMember = -1; paint(); } },
            h("b", null, t.name || "Troop " + t.id, E().has("Troops", t.id) ? h("i", { class: "edited", title: "Changed, not in the game yet" }, " ●") : null),
            h("small", null, t.members.map(m => (en[m.enemyId] || {}).name || "?").join(", ") || "empty", " · ", w.length ? w.length + " place" + (w.length === 1 ? "" : "s") : "not used yet")); }))));
    } else side.replaceChildren(h("div", { class: "head" }, tabs, h("p", { class: "muted", style: { margin: "8px 0 0", fontSize: "13px" } }, "Random fights, visible encounters and event battles of each map.")), mapList());
  }
  /* every map with its fights counted by kind (Nero 1 Jan: "the list of battles per map clearer"); maps with none fold away */
  let showEmpty = false, mq = "";
  function fightsOf(m) { const raw = E().get("Map", m.id) || {}, foes = B.foesOn(raw.events), g = Object.keys(B.groups(foes)).length;
    return { foes: foes.length, groups: g, random: (raw.encounterList || []).length, touch: m.events.filter(e => e.kind === "fight" && !e.mbFoe).length, inEv: m.events.filter(e => e.kind !== "fight" && !e.mbFoe && e.pages.some(p => p.acc.battles.length)).length }; }
  function mapList() {
    const maps = S.project.tree.map(t => ({ m: S.project.byId[t.id] })).filter(x => x.m && (!mq || x.m.name.toLowerCase().includes(mq)));
    const rows = maps.map(x => Object.assign(x, { f: fightsOf(x.m) })), has = r => r.f.foes + r.f.random + r.f.touch + r.f.inEv > 0;
    const full = rows.filter(has), empty = rows.filter(r => !has(r)), tot = full.reduce((s, r) => s + r.f.foes + r.f.random + r.f.touch + r.f.inEv, 0);
    const chip = (n, cls, label, title) => n ? h("span", { class: "fk " + cls, title }, String(n), " ", label) : null;
    const row = r => h("div", { class: "pi fm" + (r.m.id === mapId ? " on" : "") + (has(r) ? "" : " dim"), onclick: () => { mapId = r.m.id; selFoe = 0; grp = ""; paint(); } },
      h("b", null, r.m.name, E().has("Map", r.m.id) ? h("i", { class: "edited", title: "Changed, not in the game yet" }, " ●") : null),
      has(r) ? h("div", { class: "fks" }, chip(r.f.foes, "onmap", "on the map", r.f.groups + " group" + (r.f.groups === 1 ? "" : "s") + " of foes standing on tiles"), chip(r.f.random, "rnd", "random", "random fights while walking"),
        chip(r.f.touch, "vis", "visible", "monster events: the fight starts on touch"), chip(r.f.inEv, "ev", "in events", "battles started by story events")) : h("small", null, "no fights"));
    return h("div", { class: "scroll" },
      h("div", { class: "fmhead" }, h("input", { class: "field", placeholder: "Find a map…", value: mq, oninput: e => { mq = e.target.value.toLowerCase(); paintSide(); const f = side.querySelector(".fmhead input"); f.focus(); f.setSelectionRange(f.value.length, f.value.length); } }),
        h("small", { class: "muted" }, full.length + " maps with fights · " + tot + " in all")),
      h("div", { class: "plist" }, ...full.map(row)),
      empty.length ? h("button", { class: "fmore", onclick: () => { showEmpty = !showEmpty; paintSide(); } }, (showEmpty ? "▾ " : "▸ ") + "Maps with no fights (" + empty.length + ")") : null,
      showEmpty ? h("div", { class: "plist" }, ...empty.map(row)) : null);
  }
  function newTroop() { const id = E().nextId("Troops"); E().put("Troops", id, { id, name: "New troop", members: [], pages: [{ conditions: { actorHp: 50, actorId: 1, actorValid: false, enemyHp: 50, enemyIndex: 0, enemyValid: false, switchId: 1, switchValid: false, turnA: 0, turnB: 0, turnEnding: false, turnValid: false }, list: [{ code: 0, indent: 0, parameters: [] }], span: 0 }] }, "New troop"); troopId = id; mode = "troop"; paint(); }

  /* ---------- the troop: the battle screen, drag and drop ---------- */
  function paintTroop() {
    const t = E().get("Troops", troopId);
    if (!t) { main.replaceChildren(h("div", { class: "empty", style: { margin: "auto" } }, "No troops yet. Press “+ New troop”.")); return; }
    const save = (nt, label) => E().put("Troops", t.id, nt, label);
    const copy = () => JSON.parse(JSON.stringify(t));
    const bbMap = SW.store.get("battles:bb", 0), bm = bbMap ? E().get("Map", bbMap) : null;
    const stage = h("div", { class: "bstage" }), bg = h("canvas", { width: 816, height: 624, class: "bbg" }); stage.appendChild(bg); drawBack(bg, bm);
    const wrap = h("div", { class: "bwrap", ondragover: e => { if (e.dataTransfer.types.includes("text/x-enemy")) e.preventDefault(); },
      ondrop: e => { const id = +e.dataTransfer.getData("text/x-enemy"); if (!id) return; e.preventDefault(); const pt = toStage(e); const nt = copy(); if (nt.members.length >= 8) { SW.toast("MV allows 8 monsters in a troop."); return; }
        nt.members.push({ enemyId: id, x: pt.x, y: pt.y, hidden: false }); save(nt, "Added " + enemies()[id].name); } }, stage);
    function toStage(e) { const r = stage.getBoundingClientRect(), s = r.width / 816; return { x: Math.round(Math.max(0, Math.min(816, (e.clientX - r.left) / s))), y: Math.round(Math.max(0, Math.min(624, (e.clientY - r.top) / s))) }; }
    t.members.forEach((m, k) => { const en = enemies()[m.enemyId]; if (!en) return;
      const el = h("div", { class: "bmem" + (k === selMember ? " sel" : "") + (m.hidden ? " hid" : ""), style: { left: m.x + "px", top: m.y + "px" }, title: en.name + (m.hidden ? " (appears later)" : "") });
      const cvs = h("canvas", { width: 10, height: 10 }); el.append(cvs, h("span", { class: "bname" }, en.name), h("button", { class: "bx", title: "Take out", onclick: ev => { ev.stopPropagation(); const nt = copy(); nt.members.splice(k, 1); selMember = -1; save(nt, "Removed " + en.name); } }, "✕"));
      enemyImg(en).then(img => { if (img) { cvs.width = img.width; cvs.height = img.height; cvs.getContext("2d").drawImage(img, 0, 0); } else { cvs.width = 120; cvs.height = 100; const g = cvs.getContext("2d"); g.fillStyle = "#6E7590"; g.beginPath(); g.ellipse(60, 60, 55, 36, 0, 0, 7); g.fill(); } });
      let drag = null;
      el.addEventListener("pointerdown", e => { if (e.target.closest(".bx")) return; e.preventDefault(); selMember = k; tab = "tune"; $$(".bmem.sel", stage).forEach(x => x.classList.remove("sel")); el.classList.add("sel"); paintRight();
        drag = { sx: e.clientX, sy: e.clientY, x: m.x, y: m.y, s: stage.getBoundingClientRect().width / 816 }; el.setPointerCapture(e.pointerId); });
      el.addEventListener("pointermove", e => { if (!drag) return; m.x = Math.round(Math.max(0, Math.min(816, drag.x + (e.clientX - drag.sx) / drag.s))); m.y = Math.round(Math.max(40, Math.min(624, drag.y + (e.clientY - drag.sy) / drag.s))); el.style.left = m.x + "px"; el.style.top = m.y + "px"; });
      el.addEventListener("pointerup", () => { if (!drag) return; const moved = drag.x !== m.x || drag.y !== m.y; drag = null; if (moved) { const nt = copy(); nt.members[k] = Object.assign({}, nt.members[k], { x: m.x, y: m.y }); save(nt, "Moved " + en.name); } });
      el.addEventListener("dblclick", () => { const nt = copy(); nt.members[k].hidden = !nt.members[k].hidden; save(nt, nt.members[k].hidden ? en.name + " appears later" : en.name + " from the start"); });
      stage.appendChild(el); });
    const maps = S.project.maps;
    main.replaceChildren(
      h("div", { class: "bhead panel" },
        h("input", { class: "sctitle", value: t.name, onchange: e => { const nt = copy(); nt.name = e.target.value; save(nt, "Renamed"); } }),
        h("div", { class: "scmeta" },
          h("button", { class: "btn small", onclick: () => { const nt = copy(), pos = B.arrange(nt.members.length); nt.members.forEach((m, i) => Object.assign(m, pos[i])); save(nt, "Lined up"); } }, "Line up"),
          h("button", { class: "btn small", onclick: () => { const nt = copy(); nt.members = B.mirror(nt.members); save(nt, "Mirrored"); } }, "Mirror"),
          h("label", { class: "muted" }, "Background: ", h("select", { class: "field", onchange: e => { SW.store.set("battles:bb", +e.target.value); paintTroop(); } },
            h("option", { value: 0 }, "plain"), ...maps.filter(m => (E().get("Map", m.id) || {}).battleback1Name).map(m => h("option", { value: m.id, selected: m.id === bbMap }, m.name)))),
          E().has("Troops", t.id) ? h("button", { class: "btn small ghost", onclick: () => E().revert("Troops", t.id) }, "Undo my changes") : null),
        h("p", { class: "muted", style: { margin: 0, fontSize: "13px" } }, "Drag monsters from the shelf onto the screen, drag them to move, ✕ to take one out. Double-click: appears later in the fight (hidden at start).")),
      h("div", { class: "bwrapbox" }, wrap),
      h("div", { class: "bshelf panel" }, h("div", { class: "sideh", style: { margin: "0 0 6px" } }, "Monsters · drag onto the screen"),
        h("div", { class: "bshelfrow" }, ...enemies().filter(Boolean).map(en => { const c = h("canvas", { width: 64, height: 64 });
          enemyImg(en).then(img => { const g = c.getContext("2d"); if (!img) return; const s = Math.min(64 / img.width, 64 / img.height); g.drawImage(img, (64 - img.width * s) / 2, (64 - img.height * s) / 2, img.width * s, img.height * s); });
          return h("div", { class: "bcard", draggable: "true", ondragstart: e => e.dataTransfer.setData("text/x-enemy", String(en.id)), title: "HP " + en.params[0] + " · ATK " + en.params[2] + " · DEF " + en.params[3],
            onclick: () => { const nt = copy(); if (nt.members.length >= 8) return SW.toast("MV allows 8 monsters in a troop."); const pos = B.arrange(nt.members.length + 1); nt.members.push({ enemyId: en.id, x: pos[pos.length - 1].x, y: pos[pos.length - 1].y, hidden: false }); save(nt, "Added " + en.name); } },
            c, h("b", null, en.name), h("small", null, "HP " + en.params[0])); }))));
    requestAnimationFrame(() => { const W = wrap.parentNode.clientWidth, s = Math.min(1, W / 816, (window.innerHeight - 420) / 624); stage.style.transform = "scale(" + s + ")"; wrap.style.width = Math.round(816 * s) + "px"; wrap.style.height = Math.round(624 * s) + "px"; });
  }
  function drawBack(cv, m) {
    const g = cv.getContext("2d"), gr = g.createLinearGradient(0, 0, 0, 624); gr.addColorStop(0, "#9DB8D9"); gr.addColorStop(.55, "#DCE6EE"); gr.addColorStop(.56, "#B9C58E"); gr.addColorStop(1, "#7E9150");
    g.fillStyle = gr; g.fillRect(0, 0, 816, 624);
    if (m && m.battleback1Name) Promise.all([S.project.image("img/battlebacks1/" + m.battleback1Name + ".png"), m.battleback2Name ? S.project.image("img/battlebacks2/" + m.battleback2Name + ".png") : null])
      .then(([a, b]) => { [a, b].forEach(img => { if (img) g.drawImage(img, (816 - img.width) / 2, (624 - img.height) / 2); }); });
  }

  /* ---------- right: test fight, tune, where ---------- */
  function paintRight() {
    const t = E().get("Troops", troopId); if (!t) { right.replaceChildren(); return; }
    const tabs = h("div", { class: "btabs" }, ...[["test", "Test fight"], ["tune", "Tune monsters"], ["where", "Where it fights"]].map(([k, l]) => h("button", { class: tab === k ? "on" : "", onclick: () => { tab = k; paintRight(); } }, l)));
    right.replaceChildren(tabs, tab === "test" ? testPanel(t) : tab === "tune" ? tunePanel(t) : wherePanel(t));
  }
  function partyMembers(lv) {
    const A = S.project.files.Actors || [], C = E().list("Classes"), SK = skills();
    return party().ids.map(id => A[id]).filter(Boolean).map(a => { const c = C[a.classId]; return { name: a.name, level: lv, params: B.actorParams(a, c, lv), skills: B.actorSkills(c, lv, SK), actor: a }; });
  }
  function foesOf(t) { const en = enemies(); return t.members.filter(m => !m.hidden && en[m.enemyId]).map(m => ({ name: en[m.enemyId].name, enemy: en[m.enemyId], params: en[m.enemyId].params.slice() })); }
  function testPanel(t) {
    const P = party(), A = (S.project.files.Actors || []).filter(a => a && a.name), box = h("div", { class: "bpanel" });
    const res = h("div", { class: "bres" }, h("div", { class: "muted" }, "Running…"));
    box.append(h("div", { class: "sideh" }, "Party"),
      h("div", { class: "bparty" }, ...A.map(a => h("button", { class: "chip" + (P.ids.includes(a.id) ? " on" : ""), onclick: () => { const ids = P.ids.includes(a.id) ? P.ids.filter(x => x !== a.id) : P.ids.concat(a.id).slice(-4); setParty({ ids, level: P.level }); paintRight(); } },
        SW.render.face(a.faceName, a.faceIndex, a.name, 22), a.name))),
      h("div", { class: "sideh" }, "Level ", h("b", { class: "lvnum" }, String(P.level))),
      h("input", { type: "range", min: 1, max: 99, value: P.level, class: "brange", oninput: e => { $(".lvnum", box).textContent = e.target.value; clearTimeout(simT); simT = setTimeout(() => { setParty({ ids: P.ids, level: +e.target.value }); paintRight(); }, 150); } }),
      h("button", { class: "btn solid bplay", onclick: () => { const foes = foesOf(t), mem = partyMembers(P.level); if (!foes.length || !mem.length) return SW.toast(!foes.length ? "Put a monster on the screen first." : "Pick at least one party member.");
        SW.battlePlay.open({ title: (t.name || "Test fight") + " · party level " + P.level, party: mem, foes, skills: skills() }); } }, h("i", { class: "ic", html: SW.iconSvg("swords") }), "Play this fight yourself"),
      res);
    setTimeout(() => runSim(t, res, P), 10);
    return box;
  }
  function runSim(t, res, P) {
    const foes = foesOf(t), mem = partyMembers(P.level);
    if (!foes.length || !mem.length) { res.replaceChildren(h("p", { class: "muted" }, !foes.length ? "Put a monster on the screen first." : "Pick at least one party member (actors need a class).")); return; }
    const r = B.simulate({ party: mem, foes, skills: skills(), runs: 200, seed: 7 }), near = [-5, 5].map(d => { const lv = Math.max(1, Math.min(99, P.level + d)); return { lv, r: B.simulate({ party: partyMembers(lv), foes, skills: skills(), runs: 120, seed: 9 }) }; });
    const bar = (label, v, txt) => h("div", { class: "bbar" }, h("span", null, label), h("i", null, h("b", { style: { width: Math.round(v * 100) + "%" } })), h("em", null, txt));
    const tot = r.dealt.reduce((s, x) => s + x, 0) || 1;
    res.replaceChildren(h("div", { class: "bverdict v-" + r.verdict.key }, h("b", null, r.verdict.label), h("span", null, r.verdict.tip)),
      bar("Won", r.winRate, Math.round(r.winRate * 100) + "% of 200"), bar("HP left", r.avgHpLeft, Math.round(r.avgHpLeft * 100) + "% when won"),
      bar("Turns", Math.min(1, r.avgTurns / 20), r.avgTurns.toFixed(1) + " on average"), bar("Down", Math.min(1, r.avgDowned / mem.length), r.avgDowned.toFixed(1) + " of " + mem.length + " fall"),
      h("div", { class: "sideh" }, "Who hurts the party"), ...foes.map((f, k) => bar(f.name, r.dealt[k] / tot, Math.round(r.dealt[k]) + " a fight")),
      h("div", { class: "sideh" }, "Same fight at other levels"), h("div", { class: "bnear" }, ...near.map(n => h("button", { class: "chip v-" + n.r.verdict.key, onclick: () => { setParty({ ids: P.ids, level: n.lv }); paintRight(); } }, "Lv " + n.lv + ": " + n.r.verdict.label))),
      h("p", { class: "muted", style: { fontSize: "12px" } }, "An estimate with the database's own formulas and MV's turn order. Plugins, states, elements and items are not simulated; the party uses its best attack and heals below 35% HP."));
  }
  function tunePanel(t, forced) {
    const en = enemies(), ids = [...new Set(t.members.map(m => m.enemyId))].filter(id => en[id]);
    if (!ids.length) return h("div", { class: "bpanel" }, h("p", { class: "muted" }, "Put a monster on the screen, then tune it here."));
    const pick = forced || (selMember >= 0 && t.members[selMember] ? t.members[selMember].enemyId : ids[0]), e0 = en[pick], e = JSON.parse(JSON.stringify(e0));
    const usedIn = troops().filter(x => x && x.members.some(m => m.enemyId === pick)).length;
    const put = label => E().put("Enemies", pick, e, label);
    const MAX = [999, 100, 80, 80, 80, 80, 80, 80].map((m, i) => Math.max(m, Math.ceil(e0.params[i] * 2.5 / 10) * 10));
    const SK = skills();
    return h("div", { class: "bpanel" },
      forced ? null : h("div", { class: "bparty" }, ...ids.map(id => h("button", { class: "chip" + (id === pick ? " on" : ""), onclick: () => { selMember = t.members.findIndex(m => m.enemyId === id); paintRight(); } }, en[id].name))),
      h("input", { class: "sctitle", style: { fontSize: "20px" }, value: e.name, onchange: ev => { e.name = ev.target.value; put("Renamed monster"); } }),
      usedIn > 1 ? h("p", { class: "muted", style: { fontSize: "12px", margin: "2px 0 8px" } }, "Used in " + usedIn + " troops: tuning it changes all of them.") : null,
      h("div", { class: "bquick" }, h("button", { class: "btn small", onclick: () => { e.params = e.params.map((v, i) => i === 1 ? v : Math.round(v * 0.9)); put("All stats −10%"); } }, "All −10%"),
        h("button", { class: "btn small", onclick: () => { e.params = e.params.map((v, i) => i === 1 ? v : Math.round(v * 1.1)); put("All stats +10%"); } }, "All +10%"),
        E().has("Enemies", pick) ? h("button", { class: "btn small ghost", onclick: () => E().revert("Enemies", pick) }, "Undo my changes") : null),
      ...B.PARAMS.map((name, i) => h("div", { class: "bslide" }, h("span", null, name),
        h("input", { type: "range", min: 0, max: MAX[i], value: e.params[i], oninput: ev => { ev.target.nextSibling.value = ev.target.value; }, onchange: ev => { e.params[i] = +ev.target.value; put(name + " " + e.params[i]); } }),
        h("input", { class: "field", type: "number", value: e.params[i], onchange: ev => { e.params[i] = Math.max(0, +ev.target.value); put(name + " " + e.params[i]); } }))),
      h("div", { class: "bslide" }, h("span", null, "EXP"), h("span"), h("input", { class: "field", type: "number", value: e.exp, onchange: ev => { e.exp = +ev.target.value; put("EXP"); } })),
      h("div", { class: "bslide" }, h("span", null, "Gold"), h("span"), h("input", { class: "field", type: "number", value: e.gold, onchange: ev => { e.gold = +ev.target.value; put("Gold"); } })),
      h("div", { class: "sideh" }, "What it does in a fight"),
      ...e.actions.map((a, k) => h("div", { class: "bact" }, h("select", { class: "field", onchange: ev => { a.skillId = +ev.target.value; put("Action"); } }, ...SK.filter(Boolean).map(s => h("option", { value: s.id, selected: s.id === a.skillId }, s.name))),
        h("label", { class: "muted", title: "MV rating 1–9: higher is picked more; actions more than 2 below the best are never picked" }, "how often ", h("input", { type: "range", min: 1, max: 9, value: a.rating, onchange: ev => { a.rating = +ev.target.value; put("Action rating"); } }), " " + a.rating),
        h("button", { class: "btn small ghost", onclick: () => { e.actions.splice(k, 1); put("Removed action"); } }, "✕"))),
      h("button", { class: "btn small", onclick: () => { e.actions.push({ skillId: 1, rating: 5, conditionType: 0, conditionParam1: 0, conditionParam2: 0 }); put("Added action"); } }, "+ Action"));
  }
  function wherePanel(t) {
    const w = whereTroop(t.id), K = { random: "Random fight", touch: "Visible encounter", event: "In an event" };
    return h("div", { class: "bpanel" }, w.length ? null : h("p", { class: "muted" }, "Not used on any map yet. Open “Map fights” and drag it into a map's random fights."),
      ...w.map(x => h("div", { class: "nrow", onclick: () => x.kind === "random" ? SW.views.battles.openMap(x.map.id) : SW.go({ mapId: x.map.id, eventId: x.ev.id, page: x.page }) },
        h("span", { class: "chip" }, K[x.kind]), h("b", null, x.map.name), h("span", { class: "w" }, x.kind === "random" ? "weight " + x.weight : x.ev.name))));
  }

  /* ---------- on the map: foes for CQ_MapBattle on the real tiles ---------- */
  const GCOL = ["#B03A2E", "#3D6FA8", "#7C8C22", "#7A4E86", "#D99A1E", "#4E8C86", "#8C2F39"];
  const gcol = (name, all) => GCOL[Math.max(0, all.indexOf(name)) % GCOL.length];
  const cfg = () => E().get("CQ_MapBattle", 0) || { version: 1, fightRadius: 6, enemies: {}, defaults: { foeMove: 3, foeRange: 1, foeSize: 1.5, foeFx: "impact" } };
  function mapEvents(m) { return (E().get("Map", m.id) || {}).events || [null]; }
  function saveFoe(m, f, label) { const r = B.setFoe(mapEvents(m), f); E().put("Map", m.id, { events: r.events }, label + " · " + m.name); return r.id; }
  function paintOnMap() {
    const m = S.project.byId[mapId]; if (!m) { main.replaceChildren(h("div", { class: "empty", style: { margin: "auto" } }, "Pick a map.")); return; }
    const foes = B.foesOn(mapEvents(m)), G = B.groups(foes), names = Object.keys(G), en = enemies(), C = cfg();
    if (!grp || !names.includes(grp)) grp = names[0] || "group 1";
    const ts = 48, W = m.width * ts, H = m.height * ts;
    const world = h("div", { class: "mbworld", style: { width: W + "px", height: H + "px" } }), base = h("canvas", { width: W, height: H });
    world.appendChild(base);
    SW.render.sheetsFor(S.project, m).then(sh => SW.tiles.drawMap(base.getContext("2d"), m, sh, ts, {}));
    m.events.filter(ev => !ev.mbFoe).forEach(ev => world.appendChild(h("div", { class: "mbother k-" + ev.kind, title: ev.name, style: { left: ev.x * ts + "px", top: ev.y * ts + "px", width: ts + "px", height: ts + "px" } })));
    const sel = foes.find(f => f.id === selFoe);
    if (sel) { const gr = G[sel.group || "#" + sel.id], cx = gr.reduce((s, f) => s + f.x + .5, 0) / gr.length, cy = gr.reduce((s, f) => s + f.y + .5, 0) / gr.length, r = (C.fightRadius || 6) * ts;
      world.appendChild(h("div", { class: "mbreach", title: "Fight reach: the board around this group (fightRadius " + (C.fightRadius || 6) + ")", style: { left: (cx * ts - r) + "px", top: (cy * ts - r) + "px", width: 2 * r + "px", height: 2 * r + "px", borderColor: gcol(sel.group, names) } })); }
    const view = h("div", { class: "mbview" });
    const tileAt = e => { const rc = world.getBoundingClientRect(), s = rc.width / W; const x = Math.floor((e.clientX - rc.left) / s / ts), y = Math.floor((e.clientY - rc.top) / s / ts); return x >= 0 && y >= 0 && x < m.width && y < m.height ? { x, y } : null; };
    const taken = (x, y, except) => foes.some(f => f.x === x && f.y === y && f.id !== except) || m.events.some(ev => !ev.mbFoe && ev.x === x && ev.y === y);
    view.addEventListener("dragover", e => { if (e.dataTransfer.types.includes("text/x-enemy")) e.preventDefault(); });
    view.addEventListener("drop", e => { const id = +e.dataTransfer.getData("text/x-enemy"); const tl = tileAt(e); if (!id || !tl) return; e.preventDefault();
      if (taken(tl.x, tl.y)) return SW.toast("Something already stands on that tile.");
      selFoe = saveFoe(m, { enemy: id, x: tl.x, y: tl.y, group: grp }, "Placed " + en[id].name); otab = "foe"; });
    foes.forEach(f => { const e0 = en[f.enemy] || { name: "enemy " + f.enemy, battlerName: "" }, sp = B.mbSpec(C, f.enemy), box = Math.round(ts * Math.max(.8, sp.size));
      const cvs = h("canvas", { width: box, height: box }), col = gcol(f.group, names);
      const el = h("div", { class: "mbfoe" + (f.id === selFoe ? " sel" : "") + (f.still ? " still" : "") + (f.once ? " once" : ""), style: { left: (f.x * ts + ts / 2) + "px", top: (f.y * ts + ts) + "px", "--g": col }, title: e0.name + (f.group ? " · group " + f.group : "") + (f.still ? " · stands still" : " · wanders") },
        h("div", { class: "mbring" }), cvs, h("span", { class: "mbname" }, e0.name));
      if (e0.battlerName) enemyImg(e0).then(img => { if (!img) return; const g = cvs.getContext("2d"), s = Math.min(box / img.width, box / img.height); g.drawImage(img, (box - img.width * s) / 2, box - img.height * s, img.width * s, img.height * s); });
      let drag = null;
      el.addEventListener("pointerdown", e => { e.preventDefault(); e.stopPropagation(); selFoe = f.id; grp = f.group || grp; otab = "foe"; drag = { moved: false }; el.setPointerCapture(e.pointerId); $$(".mbfoe.sel", world).forEach(x => x.classList.remove("sel")); el.classList.add("sel"); paintOnMapRight(); });
      el.addEventListener("pointermove", e => { if (!drag) return; const tl = tileAt(e); if (!tl) return; if (tl.x !== f.x || tl.y !== f.y) drag.moved = true; el.style.left = (tl.x * ts + ts / 2) + "px"; el.style.top = (tl.y * ts + ts) + "px"; drag.to = tl; });
      el.addEventListener("pointerup", () => { const d = drag; drag = null; if (d && d.moved && d.to) { if (taken(d.to.x, d.to.y, f.id)) { SW.toast("Something already stands on that tile."); paintOnMap(); return; } saveFoe(m, Object.assign({}, f, d.to), "Moved " + e0.name); } else paintOnMap(); });
      world.appendChild(el); });
    view.appendChild(world);
    main.replaceChildren(
      h("div", { class: "bhead panel" }, h("h2", null, m.name), h("div", { class: "scmeta" },
          h("span", { class: "muted" }, "New foes join"), ...names.map(n => h("button", { class: "chip gchip" + (n === grp ? " on" : ""), style: { "--g": gcol(n, names) }, onclick: () => { grp = n; paintOnMap(); } }, (n.startsWith("#") ? "alone" : n) + " · " + G[n].length)),
          h("button", { class: "btn small", onclick: () => { let k = names.length + 1; while (names.includes("group " + k)) k++; grp = "group " + k; paintOnMap(); SW.toast("New foes now start “" + grp + "”"); } }, "+ New group"),
          !names.includes(grp) && foes.length ? h("span", { class: "chip gchip on", style: { "--g": "#6E7590" } }, grp + " (new)") : null,
          h("button", { class: "btn small ghost", onclick: () => { SW.setView("map"); SW.views.map.focus({ mapId: m.id }); } }, "Open on the map"),
          E().has("Map", m.id) ? h("button", { class: "btn small ghost", onclick: () => E().revert("Map", m.id) }, "Undo my changes") : null),
        h("p", { class: "muted", style: { margin: 0, fontSize: "13px" } }, "Drag a monster from the shelf onto a tile. Drag foes to move them. Walking into a foe starts the fight with its whole group, right there on the map (the circle shows the board).")),
      h("div", { class: "mbbox" }, view),
      h("div", { class: "bshelf panel" }, h("div", { class: "sideh", style: { margin: "0 0 6px" } }, "Monsters · drag onto a tile"),
        h("div", { class: "bshelfrow" }, ...enemies().filter(Boolean).map(e1 => { const c = h("canvas", { width: 64, height: 64 });
          enemyImg(e1).then(img => { const g = c.getContext("2d"); if (!img) return; const s = Math.min(64 / img.width, 64 / img.height); g.drawImage(img, (64 - img.width * s) / 2, (64 - img.height * s) / 2, img.width * s, img.height * s); });
          return h("div", { class: "bcard", draggable: "true", ondragstart: e => e.dataTransfer.setData("text/x-enemy", String(e1.id)), title: "HP " + e1.params[0] + " · ATK " + e1.params[2] + " · DEF " + e1.params[3] }, c, h("b", null, e1.name), h("small", null, "HP " + e1.params[0])); }))));
    requestAnimationFrame(() => { const bw = view.clientWidth || 800, bh = Math.max(260, window.innerHeight - 420), s = Math.min(1.25, bw / W, bh / H); world.style.transform = "scale(" + s + ")"; view.style.height = Math.round(H * s) + "px"; world.style.marginLeft = Math.max(0, Math.round((bw - W * s) / 2)) + "px"; });
  }
  function paintOnMapRight() {
    const m = S.project.byId[mapId]; if (!m) { right.replaceChildren(); return; }
    const foes = B.foesOn(mapEvents(m)), G = B.groups(foes), f = foes.find(x => x.id === selFoe);
    const tabs = h("div", { class: "btabs" }, ...[["foe", "Foe"], ["test", "Test fight"], ["map", "This map"]].map(([k, l]) => h("button", { class: otab === k ? "on" : "", onclick: () => { otab = k; paintOnMapRight(); } }, l)));
    let body;
    if (otab === "map") body = thisMapPanel(m, foes, G);
    else if (!f) body = h("div", { class: "bpanel" }, h("p", { class: "muted" }, foes.length ? "Click a foe on the map." : "No foes on this map yet: drag a monster onto a tile."));
    else if (otab === "test") { const gr = G[f.group || "#" + f.id], t = { members: gr.map(x => ({ enemyId: x.enemy, hidden: false })) }; body = testPanel(t);
      body.prepend(h("p", { class: "muted", style: { margin: "0 0 4px", fontSize: "12px" } }, "The whole group " + (f.group ? "“" + f.group + "”" : "") + " (" + gr.length + " foe" + (gr.length === 1 ? "" : "s") + ") against your party. Moves and reach on the board are not simulated yet.")); }
    else body = foePanel(m, f, G);
    right.replaceChildren(tabs, body);
  }
  function foePanel(m, f, G) {
    const en = enemies(), e0 = en[f.enemy] || { name: "enemy " + f.enemy }, C = JSON.parse(JSON.stringify(cfg())), sp = B.mbSpec(C, f.enemy);
    const names = Object.keys(G).filter(n => !n.startsWith("#"));
    const putCfg = (k, v, label) => { C.enemies = C.enemies || {}; C.enemies[f.enemy] = Object.assign({}, C.enemies[f.enemy] || {}, { [k]: v }); E().put("CQ_MapBattle", 0, C, label + " · " + e0.name); };
    const t = { members: [{ enemyId: f.enemy }] };
    return h("div", { class: "bpanel" },
      h("div", { class: "bfoe" },
        h("label", null, "Monster ", h("select", { class: "field", onchange: e => saveFoe(m, Object.assign({}, f, { enemy: +e.target.value }), "Changed monster") }, ...en.filter(Boolean).map(x => h("option", { value: x.id, selected: x.id === f.enemy }, x.name)))),
        h("label", null, "Group ", h("input", { class: "field", list: "mb-groups", value: f.group, placeholder: "joins foes nearby", title: "Foes with the same group fight together. Without a group, the fight takes every foe within " + (cfg().fightRadius || 6) + " steps.", style: { width: "130px" }, onchange: e => { grp = e.target.value.trim(); saveFoe(m, Object.assign({}, f, { group: grp }), "Group"); } }),
          h("datalist", { id: "mb-groups" }, ...names.map(n => h("option", { value: n })))),
        h("label", { title: "Beaten once, gone for good (otherwise it is back when the map reloads)" }, h("input", { type: "checkbox", checked: f.once, onchange: e => saveFoe(m, Object.assign({}, f, { once: e.target.checked }), e.target.checked ? "Gone for good once beaten" : "Comes back") }), " gone for good once beaten"),
        h("label", null, h("input", { type: "checkbox", checked: f.still, onchange: e => saveFoe(m, Object.assign({}, f, { still: e.target.checked }), e.target.checked ? "Stands still" : "Wanders") }), " stands still"),
        h("button", { class: "btn small ghost", onclick: () => { E().put("Map", m.id, { events: B.removeFoe(mapEvents(m), f.id) }, "Removed " + e0.name + " · " + m.name); selFoe = 0; } }, "Remove from the map")),
      h("div", { class: "sideh" }, "On the map board (all " + e0.name + "s)"),
      h("div", { class: "bslide" }, h("span", null, "Moves"), h("input", { type: "range", min: 0, max: 8, value: sp.move, onchange: e => putCfg("move", +e.target.value, "Moves " + e.target.value) }), h("em", null, sp.move + " tiles")),
      h("div", { class: "bslide" }, h("span", null, "Reach"), h("input", { type: "range", min: 1, max: 8, value: sp.range, onchange: e => putCfg("range", +e.target.value, "Reach " + e.target.value) }), h("em", null, sp.range + (sp.range === 1 ? " tile" : " tiles"))),
      h("div", { class: "bslide" }, h("span", null, "Size"), h("input", { type: "range", min: 0.6, max: 3, step: 0.1, value: sp.size, onchange: e => putCfg("size", +e.target.value, "Size " + e.target.value) }), h("em", null, "× " + sp.size)),
      h("div", { class: "bfoe" }, ...[["magic", "Magic"], ["shot", "Shoots from afar"], ["boss", "Boss"]].map(([k, l]) => h("label", null, h("input", { type: "checkbox", checked: sp[k], onchange: e => putCfg(k, e.target.checked, l + (e.target.checked ? " on" : " off")) }), " " + l))),
      E().has("CQ_MapBattle", 0) ? h("p", { class: "muted", style: { fontSize: "12px", margin: 0 } }, "Board settings go to data/CQ_MapBattle.json in the game copy.") : null,
      h("div", { class: "sideh" }, "Stats (all " + e0.name + "s, everywhere)"), tunePanel(t, f.enemy));
  }
  function thisMapPanel(m, foes, G) {
    const P = party(), mem = partyMembers(P.level), box = h("div", { class: "bpanel" }, h("div", { class: "sideh" }, "Foe groups at level " + P.level));
    if (!foes.length) box.append(h("p", { class: "muted" }, "No foes on this map yet."));
    else if (!mem.length) box.append(h("p", { class: "muted" }, "Pick a party in a foe's Test fight."));
    else Object.keys(G).forEach(n => { const gr = G[n], r = B.simulate({ party: mem, foes: gr.map(f => ({ name: (enemies()[f.enemy] || {}).name, enemy: enemies()[f.enemy], params: enemies()[f.enemy].params.slice() })).filter(x => x.enemy), skills: skills(), runs: 120, seed: 5 });
      box.append(h("div", { class: "nrow", onclick: () => { selFoe = gr[0].id; otab = "test"; paintOnMap(); paintOnMapRight(); } }, h("span", { class: "chip v-" + r.verdict.key }, r.verdict.label), h("b", null, n.startsWith("#") ? (enemies()[gr[0].enemy] || {}).name + " alone" : n), h("span", { class: "w" }, gr.length + " foe" + (gr.length === 1 ? "" : "s")))); });
    const raw = E().get("Map", m.id) || {}, rnd = (raw.encounterList || []).length, evb = m.events.filter(e => !e.mbFoe && e.pages.some(p => p.acc.battles.length)).length;
    box.append(h("div", { class: "sideh" }, "Battle screen fights here"),
      h("div", { class: "nrow", onclick: () => SW.views.battles.openMap(m.id) }, h("b", null, rnd ? rnd + " random fight" + (rnd === 1 ? "" : "s") : "No random fights"), h("span", { class: "w" }, evb ? evb + " event battle" + (evb === 1 ? "" : "s") : "")),
      h("p", { class: "muted", style: { fontSize: "12px" } }, "The battle screen is for focused duels and old-style fights: troops in “Battle screen”, random fights in “Random”."));
    return box;
  }

  /* ---------- map fights ---------- */
  function paintMapFights() {
    const m = S.project.byId[mapId]; if (!m) { main.replaceChildren(h("div", { class: "empty", style: { margin: "auto" } }, "Pick a map.")); return; }
    const raw = E().get("Map", m.id) || {}, list = (raw.encounterList || []).map(e => ({ troopId: e.troopId, weight: e.weight, regionSet: (e.regionSet || []).slice() })), step = raw.encounterStep || 30, T = troops();
    const save = (patch, label) => E().put("Map", m.id, patch, label + " · " + m.name);
    const tot = list.reduce((s, e) => s + (e.weight || 0), 0) || 1;
    const touch = m.events.filter(e => e.kind === "fight" && !e.mbFoe), inEv = m.events.filter(e => e.kind !== "fight" && !e.mbFoe && e.pages.some(p => p.acc.battles.length));
    main.replaceChildren(
      h("div", { class: "bhead panel" }, h("h2", null, m.name), h("div", { class: "scmeta" }, h("button", { class: "btn small", onclick: () => { SW.setView("map"); SW.views.map.focus({ mapId: m.id }); } }, "Open on the map"),
        E().has("Map", m.id) ? h("button", { class: "btn small ghost", onclick: () => E().revert("Map", m.id) }, "Undo my changes") : null)),
      h("div", { class: "panel bsec" }, h("h3", null, "Random fights"),
        h("div", { class: "bslide wide" }, h("span", null, "Steps between fights"), h("input", { type: "range", min: 5, max: 120, value: step, oninput: ev => { ev.target.parentNode.querySelector("em").textContent = "about every " + ev.target.value + " steps"; }, onchange: ev => save({ encounterStep: +ev.target.value }, "Fight rate") }), h("em", null, "about every " + step + " steps")),
        h("div", { class: "bdrop", ondragover: e => { if (e.dataTransfer.types.includes("text/x-troop")) { e.preventDefault(); e.currentTarget.classList.add("over"); } }, ondragleave: e => e.currentTarget.classList.remove("over"),
            ondrop: e => { e.preventDefault(); const id = +e.dataTransfer.getData("text/x-troop"); if (!id) return; list.push({ troopId: id, weight: 5, regionSet: [] }); save({ encounterList: list }, "Added " + (T[id] || {}).name); } },
          list.length ? null : h("p", { class: "muted" }, "No random fights here. Drag a troop from the shelf below."),
          ...list.map((e, k) => h("div", { class: "brow" }, h("button", { class: "chip", onclick: () => SW.views.battles.openTroop(e.troopId) }, (T[e.troopId] || {}).name || "troop " + e.troopId),
            h("label", { class: "muted" }, "how often ", h("input", { type: "range", min: 1, max: 100, value: e.weight, onchange: ev => { list[k].weight = +ev.target.value; save({ encounterList: list }, "Weight"); } })),
            h("b", { class: "share" }, Math.round(e.weight / tot * 100) + "%"),
            h("input", { class: "field", placeholder: "all regions", title: "Region numbers, split by commas (empty = everywhere)", value: e.regionSet.join(", "), style: { width: "110px" }, onchange: ev => { list[k].regionSet = ev.target.value.split(/[,\s]+/).map(Number).filter(x => x > 0 && x < 256); save({ encounterList: list }, "Regions"); } }),
            h("button", { class: "btn small ghost", onclick: () => { list.splice(k, 1); save({ encounterList: list }, "Removed fight"); } }, "✕")))),
        h("div", { class: "bshelfrow troops" }, ...T.filter(Boolean).map(t => h("div", { class: "trayitem", draggable: "true", ondragstart: e => e.dataTransfer.setData("text/x-troop", String(t.id)), title: "Drag into the random fights", onclick: () => { list.push({ troopId: t.id, weight: 5, regionSet: [] }); save({ encounterList: list }, "Added " + t.name); } }, t.name)))),
      h("div", { class: "panel bsec" }, h("h3", null, "Visible encounters", h("small", { class: "muted" }, "  monsters on the map, the fight starts on touch")),
        touch.length ? null : h("p", { class: "muted" }, "None on this map."),
        ...touch.map(ev => evRow(m, ev))),
      h("div", { class: "panel bsec" }, h("h3", null, "Battles inside events"), inEv.length ? null : h("p", { class: "muted" }, "None on this map."), ...inEv.map(ev => evRow(m, ev))));
  }
  function evRow(m, ev) {
    const T = troops(), b = []; ev.pages.forEach(p => p.acc.battles.forEach(x => b.push(Object.assign({ page: p.index }, x))));
    return h("div", { class: "brow" }, SW.render.sprite(ev, ev.pages[0], 32), h("b", { style: { cursor: "pointer" }, onclick: () => SW.go({ mapId: m.id, eventId: ev.id }) }, ev.name), h("span", { class: "muted" }, "x " + ev.x + " y " + ev.y),
      ...b.map(x => x.troopId > 0 ? h("button", { class: "chip", onclick: () => SW.views.battles.openTroop(x.troopId) }, (T[x.troopId] || {}).name || "troop " + x.troopId) : h("span", { class: "chip" }, x.troopId === -1 ? "from random fights" : "troop from a variable")),
      b.some(x => x.escape) ? h("span", { class: "muted" }, "can run") : null, b.some(x => x.lose) ? h("span", { class: "muted" }, "can lose") : null);
  }
  function paintMapRight() {
    const m = S.project.byId[mapId]; if (!m) { right.replaceChildren(); return; }
    const raw = E().get("Map", m.id) || {}, odds = B.encounterOdds(raw.encounterList || [], 0), T = troops(), P = party(), mem = partyMembers(P.level);
    const box = h("div", { class: "bpanel" }, h("div", { class: "sideh" }, "This map's random fights at level " + P.level));
    if (!odds.length || !mem.length) { box.append(h("p", { class: "muted" }, !odds.length ? "No random fights everywhere on this map." : "Pick a party in a troop's Test fight.")); right.replaceChildren(box); return; }
    let win = 0, hp = 0;
    odds.forEach(o => { const t = T[o.troopId]; if (!t) return; const r = B.simulate({ party: mem, foes: foesOf(t), skills: skills(), runs: 120, seed: 5 }); win += r.winRate * o.share; hp += r.avgHpLeft * o.share;
      box.append(h("div", { class: "nrow", onclick: () => SW.views.battles.openTroop(t.id) }, h("span", { class: "chip v-" + r.verdict.key }, r.verdict.label), h("b", null, t.name), h("span", { class: "w" }, Math.round(o.share * 100) + "% of fights"))); });
    const v = B.verdict({ winRate: win, avgHpLeft: hp });
    box.prepend(h("div", { class: "bverdict v-" + v.key }, h("b", null, "Overall: " + v.label), h("span", null, "Won " + Math.round(win * 100) + "% · " + Math.round(hp * 100) + "% HP left. A fight about every " + (raw.encounterStep || 30) + " steps.")));
    right.replaceChildren(box);
  }
})();
