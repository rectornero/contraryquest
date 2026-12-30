/* TZERØ StoryWeave · Database (our own studio code, 30 Dec 2026).
   Items, gear, skills, classes and their stat curves, monsters, states and the party, in our own screens instead of
   RPG Maker's. Every change goes through SW.edit (kept aside, "Write to the game" makes a backup first).
   Icons and monster pictures come from Nero's project and are drawn only in this browser. */
(function () {
  const SW = window.SW, { h } = SW.dom, S = SW.state, M = SW.dbm;
  const clone = o => JSON.parse(JSON.stringify(o));
  let sec, side, main, right, kind = "items", sel = null, q = "", sheet = false, sortCol = null, sortDir = 1, cache = null, duelActor = 1, duelLevel = 5, curveParam = 0, curveLevel = 20;

  function files() {
    if (cache) return cache;
    const f = {}; ["Actors", "Classes", "Skills", "Items", "Weapons", "Armors", "Enemies", "Troops", "States", "CommonEvents"].forEach(k => { f[k] = SW.edit.list(k); });
    f.System = SW.edit.get("System", 0) || S.project.files.System || {};
    const maps = S.project.maps.map(m => ({ id: m.id, name: m.name, raw: SW.edit.get("Map", m.id) || m.raw || {} }));
    cache = { f, used: M.usage(f, maps) }; cache.notes = M.checks(f, cache.used);
    return cache;
  }
  const K = () => M.KINDS[kind];
  const rows = () => (files().f[K().file] || []).filter(x => x && (x.name || "").trim() !== "" || (x && SW.edit.has(K().file, x.id)));

  SW.module({ name: "database", label: "Database", key: "d", title: "Database: items, gear, skills, stats, monsters", shape: "6px",
    init(s) { sec = s; sec.classList.add("tk");
      sec.append(side = h("aside", { class: "side" }), main = h("div", { class: "tk-main" }), right = h("aside", { class: "tk-right" }));
      SW.on((w, d) => { if (w === "project") { cache = null; sel = null; } if (w === "edit") { cache = null; if (S.view === "database") paint(); } }); },
    show() { cache = null; paint(); } });
  SW.views.database.open = function (k, id) { kind = k; sel = id; sheet = false; SW.setView("database"); paint(); };

  function paint() { if (!S.project) return; paintSide(); sheet ? paintSheet() : paintCard(); paintRight(); }

  /* ---------- left: tabs, search, list ---------- */
  function paintSide() {
    const { f } = files(), list = rows().filter(x => !q || (x.name || "").toLowerCase().includes(q) || String(x.id) === q);
    if (sel == null || !list.find(x => x.id === sel)) sel = list[0] ? list[0].id : null;
    side.replaceChildren(h("div", { class: "head" }, h("h2", null, "Database"),
        h("div", { class: "tk-tabs" }, ...Object.keys(M.KINDS).map(k => h("button", { class: "chip" + (k === kind ? " on" : ""), onclick: () => { kind = k; sel = null; q = ""; paint(); } }, M.KINDS[k].label, h("small", null, " " + (f[M.KINDS[k].file] || []).filter(x => x && x.name).length)))),
        h("div", { class: "tk-row" }, h("input", { class: "field", placeholder: "Find a " + K().one + "…", value: q, style: { flex: 1 }, oninput: e => { q = e.target.value.toLowerCase(); paintSide(); } }),
          h("button", { class: "btn small" + (sheet ? " solid" : ""), title: "See every " + K().one + " in one sheet", onclick: () => { sheet = !sheet; paint(); } }, sheet ? "Cards" : "Sheet"))),
      h("div", { class: "scroll" }, h("div", { class: "plist" }, ...list.map(x => h("div", { class: "pi tk-pi" + (x.id === sel ? " on" : ""), onclick: () => { sel = x.id; if (sheet) sheet = false; paint(); } },
          pic(x, 34), h("div", null, h("b", null, x.name || "(no name)", SW.edit.has(K().file, x.id) ? h("span", { class: "tk-dot", title: "Changed, not in the game yet" }) : null), h("small", null, M.summary(kind, x, f)))))),
        kind !== "actors" ? h("div", { class: "tk-row", style: { padding: "10px 4px" } },
          h("button", { class: "btn small", onclick: addNew }, "+ New " + K().one),
          sel != null ? h("button", { class: "btn small ghost", onclick: () => { const x = SW.edit.get(K().file, sel); if (!x) return; const id = SW.edit.nextId(K().file), c = clone(x); c.id = id; c.name = x.name + " (copy)"; SW.edit.put(K().file, id, c, "New " + K().one + ": " + c.name); sel = id; } }, "Copy") : null) : null));
  }
  function addNew() { const id = SW.edit.nextId(K().file), x = M.blank(kind, id); x.name = "New " + K().one; SW.edit.put(K().file, id, x, "New " + K().one); sel = id; q = ""; }

  /* icon from the project's IconSet (drawn in this browser), monster picture, or a stand-in */
  function pic(x, size) {
    const c = h("canvas", { width: size, height: size, class: "tk-pic" }), g = c.getContext("2d");
    const stand = () => { g.fillStyle = SW.render.tint(x.name); g.globalAlpha = .18; g.beginPath(); g.roundRect ? g.roundRect(1, 1, size - 2, size - 2, 7) : g.rect(1, 1, size - 2, size - 2); g.fill(); g.globalAlpha = 1;
      g.fillStyle = SW.render.tint(x.name); g.font = "700 " + Math.round(size * .45) + "px Alegreya"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(SW.render.initials(x.name), size / 2, size / 2 + 1); };
    stand();
    const p = S.project;
    if (kind === "enemies" && x.battlerName) { p.image("img/enemies/" + x.battlerName + ".png").then(img => img || p.image("img/sv_enemies/" + x.battlerName + ".png")).then(img => { if (!img) return; g.clearRect(0, 0, size, size); const k = Math.min(size / img.width, size / img.height); g.drawImage(img, (size - img.width * k) / 2, (size - img.height * k) / 2, img.width * k, img.height * k); }); }
    else if (x.iconIndex) p.image("img/system/IconSet.png").then(img => { if (!img) return; g.clearRect(0, 0, size, size); g.imageSmoothingEnabled = false; const i = x.iconIndex; g.drawImage(img, (i % 16) * 32, Math.floor(i / 16) * 32, 32, 32, 0, 0, size, size); });
    else if (kind === "actors" && x.faceName) { const fc = SW.render.face(x.faceName, x.faceIndex, x.name, size); fc.classList.add("tk-pic"); return fc; }
    return c;
  }

  /* ---------- fields: every change is one SW.edit.put ---------- */
  function change(path, val, what) {
    const file = K().file, x = clone(SW.edit.get(file, sel)); M.setPath(x, path, val);
    SW.edit.put(file, sel, x, (what || "Changed") + " · " + (x.name || K().one));
  }
  function field(label, path, type, opts) {
    const x = SW.edit.get(K().file, sel), v = M.getPath(x, path); let input;
    if (type === "area") input = h("textarea", { class: "field", rows: 2, onchange: e => change(path, e.target.value, label) }, v || "");
    else if (type === "num") input = h("input", { class: "field", type: "number", value: v == null ? 0 : v, step: opts && opts.step || 1, onchange: e => change(path, +e.target.value, label) });
    else if (type === "bool") input = h("label", { class: "tk-check" }, h("input", { type: "checkbox", checked: !!v, onchange: e => change(path, e.target.checked, label) }), opts && opts.text || "yes");
    else if (type === "select") input = h("select", { class: "field", onchange: e => change(path, +e.target.value, label) }, ...opts.map((o, i) => o == null || o === "" && i > 0 ? null : h("option", { value: Array.isArray(o) ? o[0] : i, selected: (Array.isArray(o) ? o[0] : i) === v }, Array.isArray(o) ? o[1] : (o || "(none)"))));
    else input = h("input", { class: "field", value: v || "", onchange: e => change(path, e.target.value, label) });
    return h("label", { class: "tk-f" + (type === "area" ? " wide" : "") }, h("span", null, label), input);
  }
  const opts = (list, none) => (list || []).map((x, i) => i === 0 ? [0, none || "(none)"] : x ? [i, x.name || x || "#" + i] : null).filter(Boolean);
  const types = (arr, none) => (arr || [""]).map((t, i) => [i, i ? t || "#" + i : none || "(none)"]);

  /* ---------- the card ---------- */
  function paintCard() {
    const x = sel != null ? SW.edit.get(K().file, sel) : null;
    if (!x) { main.replaceChildren(h("div", { class: "empty", style: { margin: "auto" } }, "Nothing here yet. Press + New to add one.")); return; }
    const { f } = files(), sys = f.System;
    const head = h("div", { class: "panel tk-head" }, pic(x, 72), h("div", { style: { flex: 1 } },
      h("input", { class: "tk-title", value: x.name || "", placeholder: "Name", onchange: e => change("name", e.target.value, "Renamed") }),
      h("div", { class: "muted" }, K().label.replace(/s$/, "") + " #" + x.id + " · " + M.summary(kind, x, f)),
      SW.edit.has(K().file, x.id) ? h("div", { class: "tk-changed" }, "Changed here, not in the game yet. ", h("button", { class: "btn small ghost", onclick: () => SW.edit.revert(K().file, x.id) }, "Undo my changes")) : null));
    const body = [];
    if (kind === "items") body.push(group("About", field("Description", "description", "area"), field("Kind", "itypeId", "select", M.ITYPES.map((t, i) => i ? [i, t] : null).filter(Boolean)), field("Price (gold)", "price", "num"), field("Used up", "consumable", "bool", { text: "gone after use" }), field("Can be used", "occasion", "select", M.OCCASIONS), field("On whom", "scope", "select", M.SCOPES)),
      group("What it does", effects(x, f)));
    if (kind === "weapons" || kind === "armors") body.push(group("About", field("Description", "description", "area"), kind === "weapons" ? field("Weapon type", "wtypeId", "select", types(sys.weaponTypes)) : field("Armor type", "atypeId", "select", types(sys.armorTypes)),
        kind === "armors" ? field("Slot", "etypeId", "select", types(sys.equipTypes)) : null, field("Price (gold)", "price", "num")),
      group("Stats it adds", statEditor(x)), traits(x, f));
    if (kind === "skills") body.push(group("About", field("Description", "description", "area"), field("Skill type", "stypeId", "select", types(sys.skillTypes, "Basic")), field("MP cost", "mpCost", "num"), field("TP cost", "tpCost", "num"), field("On whom", "scope", "select", M.SCOPES), field("Can be used", "occasion", "select", M.OCCASIONS),
        field("Battle message", "message1", "text")),
      group("Damage", field("Kind", "damage.type", "select", M.DAMAGE), field("Formula", "damage.formula", "text"), field("Spread ±%", "damage.variance", "num"), field("Can be critical", "damage.critical", "bool"), formulaCheck(x, f)),
      group("Extra effects", effects(x, f)));
    if (kind === "classes") body.push(classCurves(x, f), learnings(x, f), group("EXP to level up", field("Base", "expParams.0", "num"), field("Extra", "expParams.1", "num"), field("Speed-up A", "expParams.2", "num"), field("Speed-up B", "expParams.3", "num"),
      h("div", { class: "tk-f wide muted" }, "Lv 10 needs " + M.expForLevel(x, 10) + " EXP · Lv 30 " + M.expForLevel(x, 30) + " · Lv 50 " + M.expForLevel(x, 50) + " · Lv 99 " + M.expForLevel(x, 99))));
    if (kind === "enemies") body.push(group("Stats", statEditor(x, true), field("EXP", "exp", "num"), field("Gold", "gold", "num")), drops(x, f), actions(x, f), duel(x, f), onMap(x), traits(x, f));
    if (kind === "states") body.push(group("About", field("When it starts (party)", "message1", "text"), field("When it starts (foes)", "message2", "text"), field("Each turn", "message3", "text"), field("When it ends", "message4", "text"),
      field("Stops them", "restriction", "select", ["Nothing", "Attacks foes on its own", "Attacks anyone", "Attacks friends", "Can't move"]), field("Ends by itself", "autoRemovalTiming", "select", ["Never", "After their action", "At the end of the turn"]),
      field("Fewest turns", "minTurns", "num"), field("Most turns", "maxTurns", "num"), field("Ends after battle", "removeAtBattleEnd", "bool"), field("Priority", "priority", "num")), traits(x, f));
    if (kind === "actors") body.push(group("About", field("Nickname", "nickname", "text"), field("Class", "classId", "select", opts(f.Classes)), field("Starts at level", "initialLevel", "num"), field("Highest level", "maxLevel", "num"), field("Profile", "profile", "area")),
      group("Starting gear", ...(x.equips || []).map((eq, slot) => field(slot === 0 ? "Weapon" : ((sys.equipTypes || [])[slot + 1] || "Slot " + (slot + 1)), "equips." + slot, "select", slot === 0 ? opts(f.Weapons) : opts(f.Armors)))),
      actorGrowth(x, f));
    body.push(group("Notes field (for plugins)", field("Note", "note", "area")));
    main.replaceChildren(head, ...body.filter(Boolean));
  }
  function group(title, ...kids) { return h("div", { class: "panel tk-group" }, h("h3", null, title), h("div", { class: "tk-grid" }, ...kids.filter(Boolean))); }

  function statEditor(x, enemy) {
    const all = rows().map(r => r.params || []), max = M.PARAMS.map((_, i) => Math.max(1, ...all.map(p => Math.abs(p[i] || 0))));
    return h("div", { class: "tk-stats wide" }, ...M.PARAMS.map((label, i) => { const v = (x.params || [])[i] || 0;
      return h("div", { class: "tk-stat" }, h("span", null, label), h("span", { class: "tk-bar" }, h("i", { style: { width: Math.round(100 * Math.abs(v) / max[i]) + "%", background: v < 0 ? "var(--madder)" : "var(--woad)" } })),
        h("input", { class: "field", type: "number", value: v, onchange: e => change("params." + i, +e.target.value, label) }),
        h("small", { class: "muted" }, enemy ? "max here " + max[i] : "")); }));
  }
  function effects(x, f) {
    const list = x.effects || [];
    return h("div", { class: "tk-f wide" }, list.length ? h("div", { class: "tk-chips" }, ...list.map((e, i) => h("span", { class: "chip" }, M.effectText(e, f), h("button", { class: "tk-x", title: "Remove", onclick: () => { const l = list.slice(); l.splice(i, 1); change("effects", l, "Removed an effect"); } }, "×"))))
      : h("span", { class: "muted" }, "No extra effects."),
      h("div", { class: "tk-row" }, h("select", { class: "field", onchange: e => { const c = +e.target.value; if (!c) return; const l = list.slice(); l.push({ code: c, dataId: c === 21 || c === 22 ? 1 : 0, value1: c === 11 || c === 12 ? 0 : c === 21 ? 1 : c === 13 ? 10 : 0, value2: c === 11 ? 50 : c === 12 ? 20 : 0 }); change("effects", l, "Added an effect"); } },
        h("option", { value: 0 }, "+ add an effect…"), ...Object.keys(M.EFFECTS).map(c => h("option", { value: c }, M.EFFECTS[c])))));
  }
  function traits(x, f) {
    const list = x.traits || [];
    if (!list.length) return null;
    return group("Traits", h("div", { class: "tk-chips wide" }, ...list.map(t => h("span", { class: "chip" }, M.traitText(t, f)))), h("div", { class: "tk-f wide muted" }, "Traits are shown here; editing them comes with the battle tools."));
  }

  /* skill damage check against a monster, with a party member at a level */
  function formulaCheck(x, f) {
    if (!x.damage || !x.damage.type) return null;
    const actors = (f.Actors || []).filter(Boolean), enemies = (f.Enemies || []).filter(e => e && e.name);
    const a = actors.find(a => a.id === duelActor) || actors[0], e = enemies[0]; if (!a || !e) return null;
    const out = h("div", { class: "tk-f wide tk-check-box" });
    const run = (enemy) => { const st = M.actorStats(f, a, duelLevel), r = M.damage(x.damage.formula, M.fighter(st, duelLevel), M.fighter(enemy.params, 1));
      return h("div", { class: "tk-duelrow" }, h("b", null, enemy.name), r.ok ? h("span", null, "about " + r.value + (x.damage.type >= 3 && x.damage.type <= 4 ? " back" : " damage") + (x.damage.type === 1 && r.value ? " · " + Math.ceil(enemy.params[0] / r.value) + " hits to win" : "")) : h("span", { class: "muted" }, r.why)); };
    out.append(h("div", { class: "tk-row" }, h("span", { class: "muted" }, "Try it with"), actorPick(actors, a), h("span", { class: "muted" }, "at level"), levelPick()), ...enemies.slice(0, 6).map(run));
    return out;
  }
  function actorPick(actors, a) { return h("select", { class: "field", onchange: e => { duelActor = +e.target.value; paintCard(); } }, ...actors.map(x => h("option", { value: x.id, selected: x.id === a.id }, x.name))); }
  function levelPick() { return h("input", { class: "field", type: "number", min: 1, max: 99, value: duelLevel, style: { width: "70px" }, onchange: e => { duelLevel = Math.max(1, Math.min(99, +e.target.value || 1)); paintCard(); } }); }

  /* class stat curves: one big chart, other classes faint, level slider, reshape */
  function classCurves(x, f) {
    const W = 560, H = 220, classes = (f.Classes || []).filter(c => c && c.name), all = classes.map(c => (c.params || [])[curveParam] || []);
    const max = Math.max(1, ...all.flat()), X = lv => 36 + (lv - 1) / 98 * (W - 70), Y = v => H - 22 - v / max * (H - 36);
    const path = row => row.slice(1).map((v, i) => (i ? "L" : "M") + X(i + 1).toFixed(1) + " " + Y(v).toFixed(1)).join(" ");
    const svg = `<svg viewBox="0 0 ${W} ${H}" class="tk-chart">` + [0, .25, .5, .75, 1].map(t => `<line x1="30" x2="${W - 10}" y1="${Y(max * t)}" y2="${Y(max * t)}" class="g"/><text x="26" y="${Y(max * t) + 4}" text-anchor="end">${Math.round(max * t)}</text>`).join("") +
      [1, 20, 40, 60, 80, 99].map(lv => `<text x="${X(lv)}" y="${H - 6}" text-anchor="middle">Lv ${lv}</text>`).join("") +
      classes.filter(c => c.id !== x.id).map(c => `<path d="${path((c.params || [])[curveParam] || [0])}" class="o"><title>${esc(c.name)}</title></path>`).join("") +
      `<path d="${path((x.params || [])[curveParam] || [0])}" class="m"/><line x1="${X(curveLevel)}" x2="${X(curveLevel)}" y1="10" y2="${H - 22}" class="lv"/></svg>`;
    const row = (x.params || [])[curveParam] || [0, 0];
    const at = M.PARAMS.map((p, i) => h("div", { class: "tk-at" + (i === curveParam ? " on" : ""), onclick: () => { curveParam = i; paintCard(); } }, h("small", null, p), h("b", null, String(M.classParam(x, i, curveLevel)))));
    let start = row[1] || 0, end = row[99] || row[row.length - 1] || 0, bend = 0;
    return h("div", { class: "panel tk-group" }, h("h3", null, "Stats by level", h("small", { class: "muted" }, "  faint lines: the other classes")),
      h("div", { class: "tk-chips" }, ...M.PARAMS.map((p, i) => h("button", { class: "chip" + (i === curveParam ? " on" : ""), onclick: () => { curveParam = i; paintCard(); } }, p))),
      h("div", { html: svg }),
      h("div", { class: "tk-row" }, h("span", { class: "muted" }, "Level"), h("input", { type: "range", min: 1, max: 99, value: curveLevel, style: { flex: 1 }, oninput: e => { curveLevel = +e.target.value; paintCard(); } }), h("b", null, "Lv " + curveLevel)),
      h("div", { class: "tk-ats" }, ...at),
      h("details", { class: "tk-shape" }, h("summary", null, "Reshape " + M.PARAMS[curveParam] + " for this class"),
        h("div", { class: "tk-row" }, h("label", null, "Lv 1 ", h("input", { class: "field", type: "number", value: start, style: { width: "90px" }, oninput: e => { start = +e.target.value; } })),
          h("label", null, "Lv 99 ", h("input", { class: "field", type: "number", value: end, style: { width: "90px" }, oninput: e => { end = +e.target.value; } })),
          h("label", { title: "Left: grows late. Right: grows early." }, "Grows late ", h("input", { type: "range", min: -0.9, max: 0.9, step: 0.1, value: 0, oninput: e => { bend = +e.target.value; } }), " early"),
          h("button", { class: "btn small solid", onclick: () => change("params." + curveParam, M.curve(start, end, bend), "Reshaped " + M.PARAMS[curveParam]) }, "Apply"))));
  }
  function learnings(x, f) {
    const list = (x.learnings || []).slice().sort((a, b) => a.level - b.level), skills = opts(f.Skills);
    const set = l => change("learnings", l, "Changed skills learned");
    return h("div", { class: "panel tk-group" }, h("h3", null, "Skills learned"),
      h("div", { class: "tk-learn" }, ...list.map((l, i) => h("div", { class: "tk-row" }, h("span", { class: "muted" }, "Lv"),
        h("input", { class: "field", type: "number", min: 1, max: 99, value: l.level, style: { width: "70px" }, onchange: e => { const n = list.slice(); n[i] = Object.assign({}, l, { level: +e.target.value }); set(n); } }),
        h("select", { class: "field", style: { flex: 1 }, onchange: e => { const n = list.slice(); n[i] = Object.assign({}, l, { skillId: +e.target.value }); set(n); } }, ...skills.slice(1).map(o => h("option", { value: o[0], selected: o[0] === l.skillId }, o[1]))),
        h("button", { class: "btn small ghost", title: "Open the skill", onclick: () => SW.views.database.open("skills", l.skillId) }, "Open"),
        h("button", { class: "tk-x", onclick: () => { const n = list.slice(); n.splice(i, 1); set(n); } }, "×")))),
      h("button", { class: "btn small", onclick: () => set(list.concat([{ level: Math.min(99, (list.length ? list[list.length - 1].level : 0) + 5), skillId: 1, note: "" }])) }, "+ Learn a skill"));
  }
  function actorGrowth(x, f) {
    const c = f.Classes && f.Classes[x.classId]; if (!c) return null;
    return group("At their starting level (Lv " + (x.initialLevel || 1) + ", with starting gear)", h("div", { class: "tk-ats wide" }, ...M.actorStats(f, x, x.initialLevel || 1).map((v, i) => h("div", { class: "tk-at" }, h("small", null, M.PARAMS[i]), h("b", null, String(v))))),
      h("div", { class: "tk-f wide" }, h("button", { class: "btn small ghost", onclick: () => SW.views.database.open("classes", c.id) }, "Open the class " + c.name)));
  }
  function drops(x, f) {
    const list = (x.dropItems || []).slice(); while (list.length < 3) list.push({ kind: 0, dataId: 1, denominator: 1 });
    const pools = { 1: f.Items, 2: f.Weapons, 3: f.Armors };
    const set = (i, d) => { const n = list.slice(); n[i] = Object.assign({}, n[i], d); change("dropItems", n, "Changed drops"); };
    return h("div", { class: "panel tk-group" }, h("h3", null, "Drops"), h("div", { class: "tk-learn" }, ...list.map((d, i) => h("div", { class: "tk-row" },
      h("select", { class: "field", onchange: e => set(i, { kind: +e.target.value, dataId: 1 }) }, ...["Nothing", "Item", "Weapon", "Armor"].map((t, k) => h("option", { value: k, selected: k === d.kind }, t))),
      d.kind ? h("select", { class: "field", style: { flex: 1 }, onchange: e => set(i, { dataId: +e.target.value }) }, ...opts(pools[d.kind]).slice(1).map(o => h("option", { value: o[0], selected: o[0] === d.dataId }, o[1]))) : h("span", { style: { flex: 1 } }),
      d.kind ? h("span", { class: "muted" }, "1 in") : null, d.kind ? h("input", { class: "field", type: "number", min: 1, value: d.denominator || 1, style: { width: "64px" }, onchange: e => set(i, { denominator: Math.max(1, +e.target.value || 1) }) }) : null,
      d.kind ? h("b", null, Math.round(100 / (d.denominator || 1)) + "%") : null))));
  }
  function actions(x, f) {
    const list = (x.actions || []).slice(), set = l => change("actions", l, "Changed what it does");
    return h("div", { class: "panel tk-group" }, h("h3", null, "What it does in a fight", h("small", { class: "muted" }, "  higher number = picked more often")),
      h("div", { class: "tk-learn" }, ...list.map((a, i) => h("div", { class: "tk-row" },
        h("select", { class: "field", style: { flex: 1 }, onchange: e => { const n = list.slice(); n[i] = Object.assign({}, a, { skillId: +e.target.value }); set(n); } }, ...opts(f.Skills).slice(1).map(o => h("option", { value: o[0], selected: o[0] === a.skillId }, o[1]))),
        h("input", { type: "range", min: 1, max: 9, value: a.rating, onchange: e => { const n = list.slice(); n[i] = Object.assign({}, a, { rating: +e.target.value }); set(n); } }), h("b", null, String(a.rating)),
        h("button", { class: "tk-x", onclick: () => { const n = list.slice(); n.splice(i, 1); set(n); } }, "×")))),
      h("button", { class: "btn small", onclick: () => set(list.concat([{ skillId: 1, rating: 5, conditionType: 0, conditionParam1: 0, conditionParam2: 0 }])) }, "+ Add a move"));
  }
  // On-map habits come from the battles module (CQ_MapBattle); shown here, edited there.
  function onMap(x) {
    const B = SW.battle; if (!B || !B.mbSpec) return null;
    const cfg = SW.edit.get("CQ_MapBattle", 0) || {}, sp = B.mbSpec(cfg, x.id);
    const maps = S.project.maps.filter(m => B.foesOn(((SW.edit.get("Map", m.id) || m.raw || {}).events) || m.events).some(f => f.enemy === x.id));
    const tags = [sp.boss && "boss", sp.magic && "magic", sp.shot && "shoots"].filter(Boolean).join(", ");
    return h("div", { class: "panel tk-group" }, h("h3", null, "On the map"),
      h("p", { class: "tk-note" }, "Moves " + sp.move + " · reach " + sp.range + " · size " + sp.size + (tags ? " · " + tags : "") + ". Change these in Battles."),
      maps.length ? h("div", { class: "tk-chips" }, ...maps.map(m => h("button", { class: "btn small", onclick: () => SW.views.battles.openFoes(m.id) }, (m.name || "Map " + m.id) + " →")))
        : h("p", { class: "tk-note" }, "Not standing on any map yet."));
  }
  function duel(x, f) {
    const actors = (f.Actors || []).filter(Boolean); if (!actors.length) return null;
    const a = actors.find(a => a.id === duelActor) || actors[0], r = M.duel(f, a, duelLevel, x);
    const n = v => v === Infinity ? "never" : v + " hit" + (v === 1 ? "" : "s");
    return h("div", { class: "panel tk-group" }, h("h3", null, "One-on-one check"),
      h("div", { class: "tk-row" }, actorPick(actors, a), h("span", { class: "muted" }, "at level"), levelPick(), h("span", { class: "muted" }, "with their starting gear")),
      h("div", { class: "tk-duel" },
        h("div", null, h("small", null, a.name + " · " + (r.skill ? r.skill.name : "attack")), h("b", null, r.hit.ok ? "about " + r.hit.value : "?"), h("span", null, "wins in " + n(r.hitsToWin))),
        h("div", null, h("small", null, x.name + " · " + (r.enemySkill ? r.enemySkill.name : "attack")), h("b", null, r.back.ok ? "about " + r.back.value : "?"), h("span", null, a.name + " lasts " + n(r.hitsToLose)))),
      h("p", { class: "muted", style: { margin: "6px 0 0", fontSize: "13px" } }, "Plain numbers from the formulas, before spread, guarding, states and luck. A quick feel, not the whole fight."));
  }

  /* ---------- sheet: every entry in one table, edit in place, sort by a column ---------- */
  function paintSheet() {
    const cols = M.COLUMNS[kind] || [["name", "Name"]], list = rows().filter(x => !q || (x.name || "").toLowerCase().includes(q));
    if (sortCol != null) list.sort((a, b) => { const va = M.getPath(a, cols[sortCol][0]), vb = M.getPath(b, cols[sortCol][0]); return (typeof va === "number" && typeof vb === "number" ? va - vb : String(va || "").localeCompare(String(vb || ""))) * sortDir; });
    const put = (x, path, val, label) => { const c = clone(SW.edit.get(K().file, x.id)); M.setPath(c, path, val); SW.edit.put(K().file, x.id, c, label + " · " + (c.name || "")); };
    main.replaceChildren(h("div", { class: "panel tk-sheetwrap" }, h("table", { class: "tk-sheet" },
      h("thead", null, h("tr", null, h("th", null, "#"), ...cols.map((c, i) => h("th", { class: sortCol === i ? "on" : "", onclick: () => { sortDir = sortCol === i ? -sortDir : 1; sortCol = i; paintSheet(); } }, c[1], sortCol === i ? (sortDir > 0 ? " ▲" : " ▼") : "")))),
      h("tbody", null, ...list.map(x => h("tr", { class: SW.edit.has(K().file, x.id) ? "ch" : "" }, h("td", { class: "muted", onclick: () => { sel = x.id; sheet = false; paint(); }, title: "Open the card" }, String(x.id)),
        ...cols.map(c => { const v = M.getPath(x, c[0]);
          return h("td", null, c[2] === "b" ? h("input", { type: "checkbox", checked: !!v, onchange: e => put(x, c[0], e.target.checked, c[1]) })
            : h("input", { class: "cell" + (c[2] === "n" ? " n" : ""), value: v == null ? "" : v, type: c[2] === "n" ? "number" : "text", onchange: e => put(x, c[0], c[2] === "n" ? +e.target.value : e.target.value, c[1]) })); })))))),
      h("p", { class: "muted", style: { margin: "8px 4px" } }, "Click a column to sort. Changes are kept aside like everywhere else; the # opens the full card."));
  }

  /* ---------- right: where it's used, gentle notes ---------- */
  function paintRight() {
    const { used, notes } = files(), uk = kind === "actors" ? null : (kind === "classes" ? "classes" : kind) + ":" + sel;
    // Same line twice (three rats in one fight) shows once with a count.
    const once = ws => { const seen = new Map(); ws.forEach(w => { const t = M.usedText(w), o = seen.get(t); o ? o.n++ : seen.set(t, { w, n: 1 }); }); return [...seen.entries()].map(([t, o]) => Object.assign({}, o.w, { _t: t + (o.n > 1 ? " ×" + o.n : "") })); };
    const list = once(uk ? (used[uk] || []) : []);
    const troopUse = kind === "enemies" ? once([...new Set((used["enemies:" + sel] || []).map(w => w.troopId))].flatMap(t => used["troops:" + t] || [])) : [];
    const go = w => { if (w.how === "roams" && SW.views.battles && SW.views.battles.openMap) SW.views.battles.openMap(w.mapId); else if (w.mapId && w.eventId) SW.go({ mapId: w.mapId, eventId: w.eventId, page: w.page }); else if (w.mapId) SW.go({ mapId: w.mapId });
      else if (w.enemyId) SW.views.database.open("enemies", w.enemyId); else if (w.classId) SW.views.database.open("classes", w.classId); else if (w.actorId) SW.views.database.open("actors", w.actorId);
      else if (w.troopId && SW.views.battles && SW.views.battles.openTroop) SW.views.battles.openTroop(w.troopId); };
    const mine = notes.map(n => ({ n, items: n.items.filter(i => i.kind === kind) })).filter(x => x.items.length);
    right.replaceChildren(...[
      h("div", { class: "panel tk-group" }, h("h3", null, "Where it's used"), list.length ? h("div", { class: "tk-uses" }, ...list.map(w => h("div", { class: "nrow", onclick: () => go(w) }, h("span", null, w._t))))
        : h("p", { class: "muted" }, kind === "actors" ? "Party members show up in events and the party settings." : "Nowhere yet."),
        troopUse.length ? h("div", null, h("h4", null, "Where those fights happen"), ...troopUse.map(w => h("div", { class: "nrow", onclick: () => go(w) }, h("span", null, w._t)))) : null),
      mine.length ? h("div", { class: "panel tk-group" }, h("h3", null, "Gentle notes"), ...mine.map(x => h("div", { class: "tk-note" }, h("b", null, x.n.title + " (" + x.items.length + ")"), h("p", { class: "muted" }, x.n.why),
        ...x.items.slice(0, 30).map(i => h("div", { class: "nrow" + (i.id === sel ? " on" : ""), onclick: () => { sel = i.id; sheet = false; paint(); } }, h("span", null, i.label), i.detail ? h("span", { class: "w" }, i.detail) : null))))) : null,
      h("p", { class: "muted tk-foot" }, "Changes wait in “N changes” at the top until you press Write to the game; the old files are backed up to your story folder first.")].filter(Boolean));
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]); }
})();
