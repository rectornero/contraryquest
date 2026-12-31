/* RPG Weaver · Database pages (our own studio code; built 30 Dec 2026, made readable 31 Dec 2026).
   Party, classes, skills, items, gear, monsters and states in our own pages instead of RPG Maker's.
   Read first, edit on click: values show as text, meters and lists, and a click turns one into a field
   (Nero 31 Dec: "the database pages are the good ones ... they aren't very readable"). Every change goes through
   SW.edit (kept aside; "Write to a game copy" makes a backup first). Icons, faces, sprites and monster pictures come
   from Nero's project and are drawn only in this browser. */
(function () {
  const SW = window.SW, { h } = SW.dom, S = SW.state, M = SW.dbm;
  const clone = o => JSON.parse(JSON.stringify(o));
  let sec, side, main, kind = "actors", sel = null, q = "", sheet = false, sortCol = null, sortDir = 1, cache = null;
  let duelActor = 1, duelLevel = 5, curveParam = 0, curveLevel = 20, editKey = null, addSkill = null;
  const shownLevel = {}; // per party member: the level the page shows (slider), starts at their starting level

  /* the three families of pages; top tabs elsewhere can open one with SW.views.database.openGroup(name) */
  const GROUPS = [
    { name: "characters", label: "Characters & skills", short: "Characters", icon: "users", kinds: ["actors", "classes", "skills"] },
    { name: "items", label: "Items", short: "Items", icon: "backpack", kinds: ["items", "weapons", "armors"] },
    { name: "battle", label: "Monsters & states", short: "Monsters", icon: "skull", kinds: ["enemies", "states"] }];
  const KICON = { actors: "user", classes: "classes", skills: "sparkles", items: "package", weapons: "sword", armors: "shield", enemies: "skull", states: "zap" };
  const KLABEL = { actors: "Party", classes: "Classes", skills: "Skills", items: "Items", weapons: "Weapons", armors: "Armor", enemies: "Monsters", states: "States" };
  const PCOL = ["#B03A2E", "#3D6FA8", "#D99A1E", "#7C8C22", "#7A4E86", "#9A6BA6", "#4D5677", "#6E7590"];
  const groupOf = k => GROUPS.find(g => g.kinds.includes(k)) || GROUPS[0];
  const icon = (name, cls) => h("span", { class: "rwp-ic" + (cls ? " " + cls : ""), html: SW.iconSvg ? SW.iconSvg(name) : "" });

  function files() {
    if (cache) return cache;
    const f = {}; ["Actors", "Classes", "Skills", "Items", "Weapons", "Armors", "Enemies", "Troops", "States", "CommonEvents"].forEach(k => { f[k] = SW.edit.list(k); });
    f.System = SW.edit.get("System", 0) || S.project.files.System || {};
    const maps = S.project.maps.map(m => ({ id: m.id, name: m.name, raw: SW.edit.get("Map", m.id) || m.raw || {} }));
    cache = { f, used: M.usage(f, maps) }; cache.notes = M.checks(f, cache.used);
    return cache;
  }
  const K = () => M.KINDS[kind];
  const cur = () => sel != null ? SW.edit.get(K().file, sel) : null;
  const rows = k => { k = k || kind; const file = M.KINDS[k].file; return (files().f[file] || []).filter(x => x && (x.name || "").trim() !== "" || (x && SW.edit.has(file, x.id))); };

  SW.module({ name: "database", label: "Database", key: "d", icon: "database", title: "Database: party, skills, items, gear, monsters", shape: "6px",
    init(s) { sec = s; sec.classList.add("tk", "rwp", "rwp-db");
      sec.append(side = h("aside", { class: "side rwp-side" }), main = h("div", { class: "tk-main rwp-main" }));
      SW.on((w) => { if (w === "project") { cache = null; sel = null; } if (w === "edit") { cache = null; editKey = null; if (S.view === "database") paint(); } }); },
    show() { cache = null; paint(); } });
  SW.views.database.open = function (k, id) { kind = k; sel = id; sheet = false; editKey = null; SW.setView("database"); paint(); };
  SW.views.database.openGroup = function (g) { const G = GROUPS.find(x => x.name === g) || GROUPS[0]; if (!G.kinds.includes(kind)) { kind = G.kinds[0]; sel = null; } sheet = false; SW.setView("database"); paint(); };
  SW.views.database.groups = GROUPS.map(g => ({ name: g.name, label: g.label, kinds: g.kinds.slice() }));

  function paint() { if (!S.project) return; paintSide(); sheet ? paintSheet() : paintPage(); }
  const go = (k, id) => { kind = k; sel = id; sheet = false; editKey = null; addSkill = null; paint(); main.scrollTop = 0; };

  /* ---------- left: family, page tabs, find, list ---------- */
  function paintSide() {
    const { f } = files(), G = groupOf(kind);
    const list = rows().filter(x => !q || (x.name || "").toLowerCase().includes(q) || String(x.id) === q);
    if (sel == null || !list.find(x => x.id === sel)) sel = list[0] ? list[0].id : null;
    const count = k => (f[M.KINDS[k].file] || []).filter(x => x && x.name).length;
    side.replaceChildren(
      h("div", { class: "rwp-fam", role: "tablist" }, ...GROUPS.map(g => h("button", { class: "rwp-famb" + (g === G ? " on" : ""), title: g.label, onclick: () => { if (g !== G) { kind = g.kinds[0]; sel = null; q = ""; sheet = false; paint(); } } }, icon(g.icon), h("span", null, g.short)))),
      h("div", { class: "rwp-tabs" }, ...G.kinds.map(k => h("button", { class: "rwp-tab" + (k === kind ? " on" : ""), onclick: () => { kind = k; sel = null; q = ""; editKey = null; paint(); } }, icon(KICON[k]), KLABEL[k], h("small", null, String(count(k)))))),
      h("div", { class: "rwp-tools" },
        h("label", { class: "rwp-find" }, icon("search"), h("input", { placeholder: "Find a " + K().one + "…", value: q, oninput: e => { q = e.target.value.toLowerCase(); paintSide(); } })),
        h("button", { class: "rwp-ib" + (sheet ? " on" : ""), title: sheet ? "Back to the page" : "See every " + K().one + " in one sheet", onclick: () => { sheet = !sheet; paint(); } }, icon(sheet ? "cards" : "sheet")),
        kind !== "actors" ? h("button", { class: "rwp-ib", title: "New " + K().one, onclick: addNew }, icon("plus")) : null,
        kind !== "actors" && sel != null ? h("button", { class: "rwp-ib", title: "Copy this " + K().one, onclick: copyOne }, icon("copy")) : null),
      h("div", { class: "scroll" }, h("div", { class: "rwp-list" }, ...list.map(x => h("button", { class: "rwp-li" + (x.id === sel ? " on" : ""), onclick: () => { sel = x.id; sheet = false; editKey = null; addSkill = null; paint(); main.scrollTop = 0; } },
          pic(x, 44, kind), h("span", { class: "rwp-lt" }, h("b", null, x.name || "(no name)", SW.edit.has(K().file, x.id) ? h("i", { class: "rwp-dot", title: "Changed here, not in the game yet" }) : null), h("small", null, listLine(x, f))))),
        !list.length ? h("p", { class: "rwp-none" }, q ? "Nothing with “" + q + "”." : "None yet.") : null)));
  }
  function listLine(x, f) {
    if (kind === "actors") { const c = f.Classes && f.Classes[x.classId]; return (c ? c.name : "No class") + " · level " + (x.initialLevel || 1); }
    return M.summary(kind, x, f);
  }
  function addNew() { const id = SW.edit.nextId(K().file), x = M.blank(kind, id); x.name = "New " + K().one; SW.edit.put(K().file, id, x, "New " + K().one); sel = id; q = ""; }
  function copyOne() { const x = cur(); if (!x) return; const id = SW.edit.nextId(K().file), c = clone(x); c.id = id; c.name = x.name + " (copy)"; SW.edit.put(K().file, id, c, "New " + K().one + ": " + c.name); sel = id; }

  /* picture: a face where a character has one, their map sprite where not; icons from the game's icon sheet;
     monster pictures; otherwise a tinted square with the page's icon. Drawn in this browser only. */
  function pic(x, size, k) {
    k = k || kind;
    const box = h("span", { class: "rwp-pic k-" + k, style: { width: size + "px", height: size + "px", background: SW.render.tint(x.name) } });
    box.innerHTML = SW.iconSvg ? SW.iconSvg(KICON[k]) : "";
    const p = S.project, canvas = () => { const c = h("canvas", { width: size * 2, height: size * 2 }); box.replaceChildren(c); box.style.background = ""; box.classList.add("drawn"); return c.getContext("2d"); };
    if (k === "actors" && x.faceName) { const fc = SW.render.face(x.faceName, x.faceIndex, x.name, size); box.replaceChildren(fc); box.style.background = ""; box.classList.add("face-in"); return box; }
    if (k === "actors" && x.characterName) { p.image("img/characters/" + x.characterName + ".png").then(img => { if (!img) return; const g = canvas(); box.classList.add("sprite");
      SW.tiles.drawCharacter(g, img, { characterName: x.characterName, characterIndex: x.characterIndex | 0, direction: 2, pattern: 1 }, size * .2, size * .1, size * 1.6); }); return box; }
    if (k === "enemies" && x.battlerName) { p.image("img/enemies/" + x.battlerName + ".png").then(img => img || p.image("img/sv_enemies/" + x.battlerName + ".png")).then(img => { if (!img) return; const g = canvas(), s = size * 2, r = Math.min(s / img.width, s / img.height) * .92;
      box.classList.add("monster"); g.drawImage(img, (s - img.width * r) / 2, (s - img.height * r) / 2, img.width * r, img.height * r); }); return box; }
    if (x.iconIndex) p.image("img/system/IconSet.png").then(img => { if (!img) return; const g = canvas(); g.imageSmoothingEnabled = false; const i = x.iconIndex; g.drawImage(img, (i % 16) * 32, Math.floor(i / 16) * 32, 32, 32, 0, 0, size * 2, size * 2); });
    return box;
  }

  /* ---------- changes: every change is one SW.edit.put ---------- */
  function change(path, val, what, file, id) {
    file = file || K().file; id = id == null ? sel : id;
    const x = clone(SW.edit.get(file, id)); M.setPath(x, path, val);
    SW.edit.put(file, id, x, (what || "Changed") + " · " + (x.name || K().one));
  }
  const norm = list => (list || []).map((o, i) => o == null || (o === "" && i > 0) ? null : Array.isArray(o) ? o : [i, o || "(none)"]).filter(Boolean);
  const opts = (list, none) => (list || []).map((x, i) => i === 0 ? [0, none || "(none)"] : x ? [i, x.name || x || "#" + i] : null).filter(Boolean);
  const types = (arr, none) => (arr || [""]).map((t, i) => [i, i ? t || "#" + i : none || "(none)"]);

  /* read first, edit on click: one label and its value. Click the value to change it; Enter or leaving the box keeps
     it, Esc puts it back. Yes/no values switch with one click. */
  function kv(label, path, type, o) {
    const x = cur(), v = M.getPath(x, path), wide = type === "area" || (o && o.wide);
    const row = h("div", { class: "rwp-kv" + (wide ? " wide" : "") }, h("span", { class: "rwp-k" }, label));
    if (type === "bool") { row.append(h("button", { class: "rwp-v rwp-tog" + (v ? " on" : ""), title: "Click to switch", onclick: () => change(path, !v, label) }, h("i"), v ? (o && o.text) || "yes" : (o && o.off) || "no")); return row; }
    let text = v == null ? "" : String(v);
    if (type === "select") { const hit = norm(o).find(p => p[0] === v); text = hit ? hit[1] : "(none)"; }
    if (type === "num" && (v == null || v === "")) text = "0";
    const empty = text.trim() === "";
    const val = h("button", { class: "rwp-v" + (empty ? " empty" : "") + (type === "area" ? " para" : "") + (type === "num" ? " num" : ""), title: "Click to change", onclick: () => edit() }, empty ? "nothing yet" : text, o && o.unit && !empty ? h("small", null, " " + o.unit) : null);
    row.append(val);
    function edit() {
      let input, closed = false; const done = () => { if (closed || !input.isConnected) return; closed = true; const now = type === "num" ? +input.value : type === "select" ? +input.value : input.value; if (String(now) !== String(v == null ? "" : v)) change(path, now, label); else input.replaceWith(val); };
      if (type === "area") input = h("textarea", { class: "field rwp-in", rows: 3 }, v || "");
      else if (type === "select") input = h("select", { class: "field rwp-in" }, ...norm(o).map(p => h("option", { value: p[0], selected: p[0] === v }, p[1])));
      else input = h("input", { class: "field rwp-in", type: type === "num" ? "number" : "text", value: v == null ? (type === "num" ? 0 : "") : v, step: o && o.step || 1 });
      input.addEventListener("keydown", e => { if (e.key === "Escape") { e.stopPropagation(); closed = true; input.replaceWith(val); } else if (e.key === "Enter" && type !== "area") input.blur(); });
      input.addEventListener(type === "select" ? "change" : "blur", done);
      if (type === "select") input.addEventListener("blur", () => { if (!closed && input.isConnected) { closed = true; input.replaceWith(val); } });
      val.replaceWith(input); input.focus(); if (input.select && type !== "select") input.select();
    }
    return row;
  }
  function panel(title, sub, ...kids) { return h("section", { class: "panel rwp-panel" }, h("header", null, h("h3", null, title), sub ? h("span", { class: "rwp-sub" }, sub) : null), ...kids.filter(Boolean)); }
  const kvs = (...kids) => h("div", { class: "rwp-kvs" }, ...kids.filter(Boolean));
  const foot = (...kids) => h("p", { class: "rwp-foot" }, ...kids);
  const link = (text, fn) => h("button", { class: "rwp-link", onclick: fn }, text);

  /* stat meters: a coloured bar per stat and its number; click a number to change it (when it can be changed) */
  function meters(vals, scale, onSet, keyBase) {
    return h("div", { class: "rwp-meters" }, ...M.PARAMS.map((label, i) => { const v = vals[i] || 0, k = keyBase + ":" + i;
      const num = onSet ? (editKey === k ? h("input", { class: "field rwp-in rwp-numin", type: "number", value: v, onkeydown: e => { if (e.key === "Enter") e.target.blur(); if (e.key === "Escape") { editKey = null; paintPage(); } },
          onblur: e => { editKey = null; if (+e.target.value !== v) onSet(i, +e.target.value, label); else paintPage(); } })
        : h("button", { class: "rwp-n", title: "Click to change " + label, onclick: () => { editKey = k; paintPage(); const el = main.querySelector(".rwp-numin"); if (el) { el.focus(); el.select(); } } }, String(v)))
        : h("b", { class: "rwp-n ro" }, String(v));
      return h("div", { class: "rwp-meter" }, h("span", null, label), h("span", { class: "rwp-bar" }, h("i", { style: { width: Math.min(100, Math.round(100 * Math.abs(v) / Math.max(1, scale[i]))) + "%", background: v < 0 ? "var(--madder)" : PCOL[i] } })), num); }));
  }
  const scaleOf = lists => M.PARAMS.map((_, i) => Math.max(1, ...lists.map(p => Math.abs((p || [])[i] || 0))) * 1.12);

  /* ---------- the page ---------- */
  function paintPage() {
    const x = cur();
    if (!x) { main.replaceChildren(h("div", { class: "rwp-emptypage" }, icon(KICON[kind], "big"), h("p", null, "No " + K().label.toLowerCase() + " yet."), kind !== "actors" ? h("button", { class: "btn solid", onclick: addNew }, icon("plus"), "New " + K().one) : null)); return; }
    const { f } = files(), body = [];
    if (kind === "actors") body.push(...actorPage(x, f));
    if (kind === "classes") body.push(...classPage(x, f));
    if (kind === "skills") body.push(...skillPage(x, f));
    if (kind === "items") body.push(...itemPage(x, f));
    if (kind === "weapons" || kind === "armors") body.push(...gearPage(x, f));
    if (kind === "enemies") body.push(...enemyPage(x, f));
    if (kind === "states") body.push(...statePage(x, f));
    body.push(usedPanel(x), notesPanel(), detailsPanel(x));
    main.replaceChildren(head(x, f), h("div", { class: "rwp-grid" }, ...body.filter(Boolean)));
  }

  /* header: big picture, name (click to rename), a line in their voice, tags, and the level slider where it matters */
  function head(x, f) {
    const tags = [], sys = f.System, used = files().used;
    let quote = x.description || "", lvl = null;
    if (kind === "actors") { const c = f.Classes && f.Classes[x.classId], scenes = new Set((used["actors:" + x.id] || []).map(w => w.mapId + ":" + w.eventId)).size;
      quote = x.profile || ""; if (c) tags.push(tagBtn(c.name, () => go("classes", c.id), "classes"));
      if (x.nickname) tags.push(h("span", { class: "rwp-tag" }, x.nickname));
      tags.push(h("span", { class: "rwp-tag" }, scenes ? "In " + scenes + " scene" + (scenes === 1 ? "" : "s") : "No scenes yet"));
      const L = levelOf(x); lvl = levelBox("Shown at level", L, x.maxLevel || 99, v => { shownLevel[x.id] = v; paintPage(); }, "slide to see them at any level"); }
    if (kind === "classes") lvl = levelBox("Shown at level", curveLevel, 99, v => { curveLevel = v; paintPage(); }, "stats below follow the slider");
    if (kind === "items") tags.push(h("span", { class: "rwp-tag" }, M.ITYPES[x.itypeId] || "Item"), h("span", { class: "rwp-tag" }, (x.price || 0) + " gold"), x.consumable ? h("span", { class: "rwp-tag" }, "gone after use") : null);
    if (kind === "weapons") tags.push(h("span", { class: "rwp-tag" }, M.typeName(sys, "weaponTypes", x.wtypeId, "Type")), h("span", { class: "rwp-tag" }, (x.price || 0) + " gold"));
    if (kind === "armors") tags.push(h("span", { class: "rwp-tag" }, M.typeName(sys, "equipTypes", x.etypeId, "Slot")), h("span", { class: "rwp-tag" }, M.typeName(sys, "armorTypes", x.atypeId, "Type")), h("span", { class: "rwp-tag" }, (x.price || 0) + " gold"));
    if (kind === "skills") { tags.push(h("span", { class: "rwp-tag" }, x.stypeId ? M.typeName(sys, "skillTypes", x.stypeId, "Type") : "Basic")); if (x.mpCost) tags.push(h("span", { class: "rwp-tag woad" }, x.mpCost + " MP")); if (x.tpCost) tags.push(h("span", { class: "rwp-tag" }, x.tpCost + " TP")); }
    if (kind === "enemies") { quote = ""; tags.push(h("span", { class: "rwp-tag" }, (x.exp || 0) + " EXP"), h("span", { class: "rwp-tag saffron" }, (x.gold || 0) + " gold")); }
    if (kind === "states") { quote = (x.message2 ? "“" + x.name + x.message2 + "”" : ""); if (x.restriction === 4) tags.push(h("span", { class: "rwp-tag madder" }, "can't move")); tags.push(h("span", { class: "rwp-tag" }, x.minTurns === x.maxTurns ? (x.maxTurns || 0) + " turns" : (x.minTurns || 0) + " to " + (x.maxTurns || 0) + " turns")); }
    const changed = SW.edit.has(K().file, x.id);
    return h("section", { class: "panel rwp-head" }, pic(x, 112, kind),
      h("div", { class: "rwp-hmain" },
        h("input", { class: "rwp-name", value: x.name || "", placeholder: "Name", title: "Click to rename", onkeydown: e => { if (e.key === "Enter") e.target.blur(); }, onchange: e => change("name", e.target.value, "Renamed") }),
        quote ? h("div", { class: "rwp-quote" }, kind === "actors" ? "“" + quote + "”" : quote) : null,
        h("div", { class: "rwp-tags" }, ...tags.filter(Boolean)),
        changed ? h("div", { class: "rwp-changed" }, icon("pencil"), "Changed here, not in the game yet.", h("button", { class: "btn small ghost", onclick: () => SW.edit.revert(K().file, x.id) }, icon("undo"), "Undo my changes")) : null),
      lvl);
  }
  const tagBtn = (text, fn, ic) => h("button", { class: "rwp-tag link", onclick: fn, title: "Open " + text }, ic ? icon(KICON[ic]) : null, text);
  function levelBox(label, v, max, set, hint) {
    return h("div", { class: "rwp-level" }, h("span", null, label), h("b", null, String(v)),
      h("input", { type: "range", min: 1, max, value: v, oninput: e => { e.target.previousSibling.textContent = e.target.value; }, onchange: e => set(+e.target.value) }), h("small", null, hint));
  }
  const levelOf = x => Math.max(1, Math.min(x.maxLevel || 99, shownLevel[x.id] || x.initialLevel || 1));

  /* --- party member --- */
  function actorPage(x, f) {
    const L = levelOf(x), c = f.Classes && f.Classes[x.classId], sys = f.System;
    const party = rows("actors"), scale = scaleOf(party.map(a => M.actorStats(f, a, L)));
    const stats = panel("Stats", "at level " + L + ", with starting gear", meters(M.actorStats(f, x, L), scale, null, "a"),
      foot("Numbers grow with the class" + (c ? " " + c.name + ": " : ". "), c ? link("open it to change them", () => go("classes", c.id)) : null, "."));
    const learn = c ? (c.learnings || []).slice().sort((a, b) => a.level - b.level) : [];
    const skills = panel("Skills", "what they learn, by level",
      learn.length ? h("div", { class: "rwp-skills" }, ...learn.map(l => skillRow(f, l, L))) : h("p", { class: "rwp-none" }, c ? "The class " + c.name + " learns nothing yet." : "No class yet, so no skills."),
      c ? addSkillRow(c, f) : null);
    const slots = (x.equips || []).map((eq, slot) => { const name = slot === 0 ? "weapons" : "armors", pool = slot === 0 ? f.Weapons : f.Armors, k = "eq:" + slot, g = eq && pool && pool[eq];
      const label = (sys.equipTypes || [])[slot + 1] || (slot === 0 ? "Weapon" : "Slot " + (slot + 1));
      if (editKey === k) return h("div", { class: "rwp-slot on" }, h("small", null, label), h("select", { class: "field rwp-in", onchange: e => change("equips." + slot, +e.target.value, "Starting gear"), onblur: () => { editKey = null; paintPage(); } }, ...opts(pool, "nothing").map(o => h("option", { value: o[0], selected: o[0] === eq }, o[1]))));
      return h("button", { class: "rwp-slot", title: "Click to change", onclick: () => { editKey = k; paintPage(); const s = main.querySelector(".rwp-slot select"); if (s) s.focus(); } }, h("small", null, label),
        g ? h("span", { class: "rwp-slotv" }, pic(g, 28, name), h("b", null, g.name)) : h("em", null, "nothing yet")); });
    const gear = panel("Gear they start with", null, h("div", { class: "rwp-slots" }, ...slots), foot("Click a slot to change it."));
    const story = [...new Map((files().used["actors:" + x.id] || []).map(w => [w.mapId + ":" + w.eventId, w])).values()];
    const inStory = panel("In the story", null, story.length ? h("ul", { class: "rwp-story" }, ...story.map(w => h("li", null, h("button", { class: "rwp-link strong", onclick: () => w.mapId ? SW.go({ mapId: w.mapId, eventId: w.eventId, page: w.page }) : null }, w.eventName || "An event"), ", " + (w.mapName || ""))))
      : h("p", { class: "rwp-none" }, "No lines with their face yet."), story.length ? foot("Click one to open it on the map.") : null);
    const about = panel("About", null, kvs(kv("Nickname", "nickname", "text"), kv("Class", "classId", "select", opts(f.Classes)), kv("Starts at level", "initialLevel", "num"), kv("Highest level", "maxLevel", "num"), kv("Profile", "profile", "area")));
    return [stats, skills, gear, inStory, about];
  }
  function skillRow(f, l, L, onEdit) {
    const s = f.Skills && f.Skills[l.skillId]; if (!s) return null;
    return h("div", { class: "rwp-skill" + (L != null && l.level > L ? " later" : "") }, pic(s, 40, "skills"),
      h("div", null, h("button", { class: "rwp-link strong big", onclick: () => go("skills", s.id) }, s.name), h("p", null, s.description || M.summary("skills", s, f))),
      h("span", { class: "rwp-when" }, l.level <= 1 ? "from the start" : "level " + l.level), onEdit || null);
  }
  function addSkillRow(c, f) {
    if (addSkill !== c.id) return h("button", { class: "rwp-add", onclick: () => { addSkill = c.id; paintPage(); } }, icon("plus"), "Add a skill at a level");
    let sid = (opts(f.Skills)[1] || [1])[0], lv = Math.min(99, levelOf(cur()) + 1);
    return h("div", { class: "rwp-addrow" }, h("select", { class: "field rwp-in", onchange: e => { sid = +e.target.value; } }, ...opts(f.Skills).slice(1).map(o => h("option", { value: o[0] }, o[1]))),
      h("span", null, "at level"), h("input", { class: "field rwp-in", type: "number", min: 1, max: 99, value: lv, style: { width: "70px" }, oninput: e => { lv = +e.target.value || 1; } }),
      h("button", { class: "btn small solid", onclick: () => { addSkill = null; change("learnings", (c.learnings || []).concat([{ level: lv, skillId: sid, note: "" }]), "Learns a skill", "Classes", c.id); } }, "Add"),
      h("button", { class: "btn small ghost", onclick: () => { addSkill = null; paintPage(); } }, "Cancel"),
      h("small", { class: "rwp-hint" }, "It goes on the class " + c.name + ", so everyone in that class learns it."));
  }

  /* --- class --- */
  function classPage(x, f) {
    const list = (x.learnings || []).map((l, i) => ({ l, i })).sort((a, b) => a.l.level - b.l.level), set = l => change("learnings", l, "Changed skills learned");
    const learnRows = list.map(({ l, i }) => { const k = "learn:" + i;
      if (editKey === k) return h("div", { class: "rwp-editrow" }, h("span", null, "Level"),
        h("input", { class: "field rwp-in", type: "number", min: 1, max: 99, value: l.level, style: { width: "70px" }, onchange: e => { const n = (x.learnings || []).slice(); n[i] = Object.assign({}, l, { level: +e.target.value }); set(n); } }),
        h("select", { class: "field rwp-in", style: { flex: 1 }, onchange: e => { const n = (x.learnings || []).slice(); n[i] = Object.assign({}, l, { skillId: +e.target.value }); set(n); } }, ...opts(f.Skills).slice(1).map(o => h("option", { value: o[0], selected: o[0] === l.skillId }, o[1]))),
        h("button", { class: "rwp-ib", title: "Remove", onclick: () => { const n = (x.learnings || []).slice(); n.splice(i, 1); set(n); } }, icon("x")),
        h("button", { class: "btn small ghost", onclick: () => { editKey = null; paintPage(); } }, "Done"));
      return skillRow(f, l, curveLevel, h("button", { class: "rwp-ib", title: "Change", onclick: () => { editKey = k; paintPage(); } }, icon("pencil"))); });
    const learned = panel("Skills learned", "by level", learnRows.length ? h("div", { class: "rwp-skills" }, ...learnRows) : h("p", { class: "rwp-none" }, "Nothing yet."),
      h("button", { class: "rwp-add", onclick: () => set((x.learnings || []).concat([{ level: Math.min(99, (list.length ? list[list.length - 1].l.level : 0) + 5), skillId: 1, note: "" }])) }, icon("plus"), "Learn a skill"));
    const who = rows("actors").filter(a => a.classId === x.id);
    const members = panel("Who has this class", null, who.length ? h("div", { class: "rwp-people" }, ...who.map(a => h("button", { class: "rwp-person", onclick: () => go("actors", a.id) }, pic(a, 40, "actors"), h("b", null, a.name)))) : h("p", { class: "rwp-none" }, "Nobody yet."));
    const exp = panel("EXP to level up", null, kvs(kv("Base", "expParams.0", "num"), kv("Extra", "expParams.1", "num"), kv("Speed-up A", "expParams.2", "num"), kv("Speed-up B", "expParams.3", "num")),
      h("div", { class: "rwp-expline" }, ...[10, 30, 50, 99].map(lv => h("span", null, h("small", null, "Level " + lv), h("b", null, M.expForLevel(x, lv).toLocaleString("en")), h("small", null, "EXP")))));
    return [classCurves(x, f), learned, members, exp];
  }
  function classCurves(x, f) {
    const W = 1000, H = 250, classes = rows("classes"), all = classes.map(c => (c.params || [])[curveParam] || []);
    const max = Math.max(1, ...all.flat()), X = lv => 44 + (lv - 1) / 98 * (W - 64), Y = v => H - 24 - v / max * (H - 40);
    const path = row => row.slice(1).map((v, i) => (i ? "L" : "M") + X(i + 1).toFixed(1) + " " + Y(v).toFixed(1)).join(" ");
    const svg = `<svg viewBox="0 0 ${W} ${H}" class="tk-chart rwp-chart">` + [0, .25, .5, .75, 1].map(t => `<line x1="38" x2="${W - 12}" y1="${Y(max * t)}" y2="${Y(max * t)}" class="g"/><text x="34" y="${Y(max * t) + 4}" text-anchor="end">${Math.round(max * t)}</text>`).join("") +
      [1, 20, 40, 60, 80, 99].map(lv => `<text x="${X(lv)}" y="${H - 6}" text-anchor="middle">Lv ${lv}</text>`).join("") +
      classes.filter(c => c.id !== x.id).map(c => `<path d="${path((c.params || [])[curveParam] || [0])}" class="o"><title>${esc(c.name)}</title></path>`).join("") +
      `<path d="${path((x.params || [])[curveParam] || [0])}" class="m" style="stroke:${PCOL[curveParam]}"/><line x1="${X(curveLevel)}" x2="${X(curveLevel)}" y1="10" y2="${H - 24}" class="lv"/></svg>`;
    const row = (x.params || [])[curveParam] || [0, 0];
    let start = row[1] || 0, end = row[99] || row[row.length - 1] || 0, bend = 0;
    return h("section", { class: "panel rwp-panel span2" }, h("header", null, h("h3", null, "Stats by level"), h("span", { class: "rwp-sub" }, "pick a stat; faint lines are the other classes")),
      h("div", { class: "rwp-statpick" }, ...M.PARAMS.map((p, i) => h("button", { class: "rwp-sp" + (i === curveParam ? " on" : ""), style: { "--c": PCOL[i] }, onclick: () => { curveParam = i; paintPage(); } }, h("small", null, p), h("b", null, String(M.classParam(x, i, curveLevel)))))),
      h("div", { html: svg }),
      h("details", { class: "rwp-fold" }, h("summary", null, "Reshape " + M.PARAMS[curveParam] + " for this class"),
        h("div", { class: "rwp-editrow" }, h("label", null, "Level 1 ", h("input", { class: "field rwp-in", type: "number", value: start, style: { width: "90px" }, oninput: e => { start = +e.target.value; } })),
          h("label", null, "Level 99 ", h("input", { class: "field rwp-in", type: "number", value: end, style: { width: "90px" }, oninput: e => { end = +e.target.value; } })),
          h("label", { title: "Left: grows late. Right: grows early." }, "Grows late ", h("input", { type: "range", min: -0.9, max: 0.9, step: 0.1, value: 0, oninput: e => { bend = +e.target.value; } }), " early"),
          h("button", { class: "btn small solid", onclick: () => change("params." + curveParam, M.curve(start, end, bend), "Reshaped " + M.PARAMS[curveParam]) }, "Apply"))));
  }

  /* --- skill --- */
  function skillPage(x, f) {
    const sys = f.System;
    const about = panel("About", null, kvs(kv("Description", "description", "area"), kv("Skill type", "stypeId", "select", types(sys.skillTypes, "Basic")), kv("MP cost", "mpCost", "num"), kv("TP cost", "tpCost", "num"),
      kv("On whom", "scope", "select", M.SCOPES), kv("Can be used", "occasion", "select", M.OCCASIONS), kv("Battle message", "message1", "text", { wide: true })));
    const dmg = x.damage || {};
    const damage = panel("Damage", null, kvs(kv("Kind", "damage.type", "select", M.DAMAGE), dmg.type ? kv("Spread", "damage.variance", "num", { unit: "%" }) : null, dmg.type ? kv("Can be critical", "damage.critical", "bool") : null, dmg.type ? kv("Formula", "damage.formula", "text", { wide: true }) : null),
      formulaCheck(x, f));
    return [about, damage, panel("Extra effects", null, effects(x, f))];
  }
  /* --- item --- */
  function itemPage(x, f) {
    return [panel("About", null, kvs(kv("Description", "description", "area"), kv("Kind", "itypeId", "select", M.ITYPES.map((t, i) => i ? [i, t] : null).filter(Boolean)), kv("Price", "price", "num", { unit: "gold" }),
      kv("Used up", "consumable", "bool", { text: "gone after use", off: "kept" }), kv("Can be used", "occasion", "select", M.OCCASIONS), kv("On whom", "scope", "select", M.SCOPES))),
      panel("What it does", null, effects(x, f))];
  }
  /* --- weapon or armor --- */
  function gearPage(x, f) {
    const sys = f.System, scale = scaleOf(rows().map(r => r.params));
    return [panel("About", null, kvs(kv("Description", "description", "area"), kind === "weapons" ? kv("Weapon type", "wtypeId", "select", types(sys.weaponTypes)) : kv("Armor type", "atypeId", "select", types(sys.armorTypes)),
        kind === "armors" ? kv("Slot", "etypeId", "select", types(sys.equipTypes)) : null, kv("Price", "price", "num", { unit: "gold" }))),
      panel("Stats it adds", "bars compare with the other " + K().label.toLowerCase(), meters(x.params || [], scale, (i, v, label) => change("params." + i, v, label), "g"), foot("Click a number to change it.")),
      traits(x, f)];
  }
  /* --- monster --- */
  function enemyPage(x, f) {
    const scale = scaleOf(rows().map(r => r.params));
    const stats = panel("Stats", "bars compare with the other monsters", meters(x.params || [], scale, (i, v, label) => change("params." + i, v, label), "e"),
      kvs(kv("EXP", "exp", "num"), kv("Gold", "gold", "num")), foot("Click a number to change it."));
    return [stats, drops(x, f), actions(x, f), duel(x, f), onMap(x), traits(x, f)];
  }
  /* --- state --- */
  function statePage(x, f) {
    return [panel("What it does", null, kvs(kv("Stops them", "restriction", "select", ["Nothing", "Attacks foes on its own", "Attacks anyone", "Attacks friends", "Can't move"]), kv("Ends by itself", "autoRemovalTiming", "select", ["Never", "After their action", "At the end of the turn"]),
        kv("Fewest turns", "minTurns", "num"), kv("Most turns", "maxTurns", "num"), kv("Ends after battle", "removeAtBattleEnd", "bool"), kv("Priority", "priority", "num"))),
      panel("Messages", "the name goes in front", kvs(kv("Starts (party)", "message1", "text", { wide: true }), kv("Starts (foes)", "message2", "text", { wide: true }), kv("Each turn", "message3", "text", { wide: true }), kv("Ends", "message4", "text", { wide: true }))),
      traits(x, f)];
  }

  function effects(x, f) {
    const list = x.effects || [];
    return h("div", { class: "rwp-effects" }, list.length ? h("div", { class: "rwp-chips" }, ...list.map((e, i) => h("span", { class: "rwp-chip" }, M.effectText(e, f), h("button", { class: "rwp-x", title: "Remove", onclick: () => { const l = list.slice(); l.splice(i, 1); change("effects", l, "Removed an effect"); } }, icon("x")))))
      : h("p", { class: "rwp-none" }, "Nothing extra."),
      h("select", { class: "field rwp-in rwp-addsel", onchange: e => { const c = +e.target.value; if (!c) return; const l = list.slice(); l.push({ code: c, dataId: c === 21 || c === 22 ? 1 : 0, value1: c === 11 || c === 12 ? 0 : c === 21 ? 1 : c === 13 ? 10 : 0, value2: c === 11 ? 50 : c === 12 ? 20 : 0 }); change("effects", l, "Added an effect"); } },
        h("option", { value: 0 }, "+ Add an effect…"), ...Object.keys(M.EFFECTS).map(c => h("option", { value: c }, M.EFFECTS[c]))));
  }
  function traits(x, f) {
    const list = x.traits || []; if (!list.length) return null;
    return panel("Traits", null, h("div", { class: "rwp-chips" }, ...list.map(t => h("span", { class: "rwp-chip" }, M.traitText(t, f)))), foot("Shown here; traits are changed in Battles for now."));
  }

  /* skill damage check against monsters, with a party member at a level */
  function formulaCheck(x, f) {
    if (!x.damage || !x.damage.type) return null;
    const actors = rows("actors"), enemies = rows("enemies");
    const a = actors.find(a => a.id === duelActor) || actors[0]; if (!a || !enemies.length) return null;
    const st = M.actorStats(f, a, duelLevel);
    return h("div", { class: "rwp-try" }, h("div", { class: "rwp-editrow" }, h("b", null, "Try it with"), actorPick(actors, a), h("span", null, "at level"), levelPick()),
      ...enemies.slice(0, 6).map(e => { const r = M.damage(x.damage.formula, M.fighter(st, duelLevel), M.fighter(e.params, 1));
        return h("div", { class: "rwp-tryrow" }, pic(e, 28, "enemies"), h("b", null, e.name), r.ok ? h("span", null, "about " + r.value + (x.damage.type >= 3 && x.damage.type <= 4 ? " back" : " damage") + (x.damage.type === 1 && r.value ? " · " + Math.ceil(e.params[0] / r.value) + " hits to win" : "")) : h("span", { class: "rwp-none" }, r.why)); }));
  }
  function actorPick(actors, a) { return h("select", { class: "field rwp-in", onchange: e => { duelActor = +e.target.value; paintPage(); } }, ...actors.map(x => h("option", { value: x.id, selected: x.id === a.id }, x.name))); }
  function levelPick() { return h("input", { class: "field rwp-in", type: "number", min: 1, max: 99, value: duelLevel, style: { width: "70px" }, onchange: e => { duelLevel = Math.max(1, Math.min(99, +e.target.value || 1)); paintPage(); } }); }

  function drops(x, f) {
    const list = (x.dropItems || []).slice(); while (list.length < 3) list.push({ kind: 0, dataId: 1, denominator: 1 });
    const pools = { 1: f.Items, 2: f.Weapons, 3: f.Armors }, pk = { 1: "items", 2: "weapons", 3: "armors" };
    const set = (i, d) => { const n = list.slice(); n[i] = Object.assign({}, n[i], d); change("dropItems", n, "Changed drops"); };
    const rowsOut = list.map((d, i) => { const k = "drop:" + i, it = d.kind && pools[d.kind] && pools[d.kind][d.dataId];
      if (editKey === k) return h("div", { class: "rwp-editrow" },
        h("select", { class: "field rwp-in", onchange: e => set(i, { kind: +e.target.value, dataId: 1 }) }, ...["Nothing", "Item", "Weapon", "Armor"].map((t, n) => h("option", { value: n, selected: n === d.kind }, t))),
        d.kind ? h("select", { class: "field rwp-in", style: { flex: 1 }, onchange: e => set(i, { dataId: +e.target.value }) }, ...opts(pools[d.kind]).slice(1).map(o => h("option", { value: o[0], selected: o[0] === d.dataId }, o[1]))) : h("span", { style: { flex: 1 } }),
        d.kind ? h("span", null, "1 in") : null, d.kind ? h("input", { class: "field rwp-in", type: "number", min: 1, value: d.denominator || 1, style: { width: "64px" }, onchange: e => set(i, { denominator: Math.max(1, +e.target.value || 1) }) }) : null,
        h("button", { class: "btn small ghost", onclick: () => { editKey = null; paintPage(); } }, "Done"));
      return h("button", { class: "rwp-row" + (it ? "" : " empty"), title: "Click to change", onclick: () => { editKey = k; paintPage(); } },
        it ? pic(it, 32, pk[d.kind]) : h("span", { class: "rwp-slotdot" }), h("b", null, it ? it.name : "No drop"), it ? h("span", { class: "rwp-when" }, "1 in " + (d.denominator || 1) + " · " + Math.round(100 / (d.denominator || 1)) + "%") : null); });
    return panel("Drops", "click one to change it", h("div", { class: "rwp-rows" }, ...rowsOut));
  }
  function actions(x, f) {
    const list = (x.actions || []).slice(), set = l => change("actions", l, "Changed what it does"), total = list.reduce((s, a) => s + (a.rating || 0), 0) || 1;
    const out = list.map((a, i) => { const k = "act:" + i, s = f.Skills && f.Skills[a.skillId];
      if (editKey === k) return h("div", { class: "rwp-editrow" },
        h("select", { class: "field rwp-in", style: { flex: 1 }, onchange: e => { const n = list.slice(); n[i] = Object.assign({}, a, { skillId: +e.target.value }); set(n); } }, ...opts(f.Skills).slice(1).map(o => h("option", { value: o[0], selected: o[0] === a.skillId }, o[1]))),
        h("span", null, "how often"), h("input", { type: "range", min: 1, max: 9, value: a.rating, onchange: e => { const n = list.slice(); n[i] = Object.assign({}, a, { rating: +e.target.value }); set(n); } }),
        h("button", { class: "rwp-ib", title: "Remove", onclick: () => { const n = list.slice(); n.splice(i, 1); set(n); } }, icon("x")),
        h("button", { class: "btn small ghost", onclick: () => { editKey = null; paintPage(); } }, "Done"));
      return h("button", { class: "rwp-row", title: "Click to change", onclick: () => { editKey = k; paintPage(); } }, s ? pic(s, 32, "skills") : null, h("b", null, s ? s.name : "Skill " + a.skillId),
        h("span", { class: "rwp-pips", title: "How often: " + a.rating + " of 9" }, ...Array.from({ length: 9 }, (_, n) => h("i", { class: n < a.rating ? "on" : "" }))),
        h("span", { class: "rwp-when" }, "about " + Math.round(100 * (a.rating || 0) / total) + "% of turns")); });
    return panel("What it does in a fight", "more pips = picked more often", h("div", { class: "rwp-rows" }, ...out),
      h("button", { class: "rwp-add", onclick: () => set(list.concat([{ skillId: 1, rating: 5, conditionType: 0, conditionParam1: 0, conditionParam2: 0 }])) }, icon("plus"), "Add a move"));
  }
  // On-map habits come from the battles module (CQ_MapBattle); shown here, edited there.
  function onMap(x) {
    const B = SW.battle; if (!B || !B.mbSpec) return null;
    const cfg = SW.edit.get("CQ_MapBattle", 0) || {}, sp = B.mbSpec(cfg, x.id);
    const maps = S.project.maps.filter(m => B.foesOn(((SW.edit.get("Map", m.id) || m.raw || {}).events) || m.events).some(fo => fo.enemy === x.id));
    const tags = [sp.boss && "boss", sp.magic && "magic", sp.shot && "shoots"].filter(Boolean);
    return panel("On the map", null, h("div", { class: "rwp-expline" }, h("span", null, h("small", null, "Moves"), h("b", null, String(sp.move))), h("span", null, h("small", null, "Reach"), h("b", null, String(sp.range))), h("span", null, h("small", null, "Size"), h("b", null, String(sp.size))),
        tags.length ? h("span", null, h("small", null, "Habits"), h("b", null, tags.join(", "))) : null),
      maps.length ? h("div", { class: "rwp-chips" }, ...maps.map(m => h("button", { class: "btn small", onclick: () => SW.views.battles.openFoes(m.id) }, icon("map-pin"), m.name || "Map " + m.id))) : h("p", { class: "rwp-none" }, "Not standing on any map yet."),
      foot("These are changed in Battles."));
  }
  function duel(x, f) {
    const actors = rows("actors"); if (!actors.length) return null;
    const a = actors.find(a => a.id === duelActor) || actors[0], r = M.duel(f, a, duelLevel, x);
    const n = v => v === Infinity ? "never" : v + " hit" + (v === 1 ? "" : "s");
    return panel("One-on-one check", null, h("div", { class: "rwp-editrow" }, actorPick(actors, a), h("span", null, "at level"), levelPick(), h("span", null, "with their starting gear")),
      h("div", { class: "rwp-duel" },
        h("div", null, h("small", null, a.name + " · " + (r.skill ? r.skill.name : "attack")), h("b", null, r.hit.ok ? "about " + r.hit.value : "?"), h("span", null, "wins in " + n(r.hitsToWin))),
        h("div", null, h("small", null, x.name + " · " + (r.enemySkill ? r.enemySkill.name : "attack")), h("b", null, r.back.ok ? "about " + r.back.value : "?"), h("span", null, a.name + " lasts " + n(r.hitsToLose)))),
      foot("Plain numbers from the formulas, before spread, guarding, states and luck. A quick feel, not the whole fight."));
  }

  /* where it's used, gentle notes, and the RPG Maker details tucked away */
  function usedPanel(x) {
    if (kind === "actors" || kind === "classes") return null;
    const { used } = files(), uk = kind + ":" + x.id;
    const once = ws => { const seen = new Map(); ws.forEach(w => { const t = M.usedText(w), o = seen.get(t); o ? o.n++ : seen.set(t, { w, n: 1 }); }); return [...seen.entries()].map(([t, o]) => Object.assign({}, o.w, { _t: t + (o.n > 1 ? " ×" + o.n : "") })); };
    const list = once(used[uk] || []);
    const troopUse = kind === "enemies" ? once([...new Set((used["enemies:" + x.id] || []).map(w => w.troopId))].flatMap(t => used["troops:" + t] || [])) : [];
    const goTo = w => { if (w.how === "roams" && SW.views.battles && SW.views.battles.openMap) SW.views.battles.openMap(w.mapId); else if (w.mapId && w.eventId) SW.go({ mapId: w.mapId, eventId: w.eventId, page: w.page }); else if (w.mapId) SW.go({ mapId: w.mapId });
      else if (w.enemyId) go("enemies", w.enemyId); else if (w.classId) go("classes", w.classId); else if (w.actorId) go("actors", w.actorId);
      else if (w.troopId && SW.views.battles && SW.views.battles.openTroop) SW.views.battles.openTroop(w.troopId); };
    const line = w => h("button", { class: "rwp-use", onclick: () => goTo(w) }, icon(w.mapId ? "map-pin" : w.enemyId ? "skull" : w.classId ? "classes" : w.actorId ? "user" : "chevron-right"), h("span", null, w._t));
    return panel("Where it's used", null, list.length ? h("div", { class: "rwp-uses" }, ...list.map(line)) : h("p", { class: "rwp-none" }, "Nowhere yet."),
      troopUse.length ? h("h4", { class: "rwp-h4" }, "Where those fights happen") : null, troopUse.length ? h("div", { class: "rwp-uses" }, ...troopUse.map(line)) : null);
  }
  function notesPanel() {
    const mine = files().notes.map(n => ({ n, items: n.items.filter(i => i.kind === kind) })).filter(x => x.items.length);
    if (!mine.length) return null;
    return panel("Gentle notes", "about all the " + K().label.toLowerCase(), ...mine.map(x => h("div", { class: "rwp-note" }, h("b", null, icon("lightbulb"), x.n.title + " (" + x.items.length + ")"), h("p", null, x.n.why),
      h("div", { class: "rwp-chips" }, ...x.items.slice(0, 30).map(i => h("button", { class: "rwp-chip link" + (i.id === sel ? " on" : ""), onclick: () => go(kind, i.id) }, i.label, i.detail ? h("small", null, " " + i.detail) : null))))));
  }
  function detailsPanel(x) {
    return h("details", { class: "panel rwp-panel rwp-details span2" }, h("summary", null, icon("chevron-right"), "Game details", h("small", null, "RPG Maker's own fields: number, notes for plugins")),
      kvs(h("div", { class: "rwp-kv" }, h("span", { class: "rwp-k" }, "Number in RPG Maker"), h("span", { class: "rwp-v ro" }, K().label.replace(/s$/, "") + " #" + x.id)), kv("Notes for plugins", "note", "area")),
      foot("Changes wait in “N changes” at the top until you write them to a game copy; the old files are backed up first."));
  }

  /* ---------- sheet: every entry in one table, edit in place, sort by a column ---------- */
  function paintSheet() {
    const cols = M.COLUMNS[kind] || [["name", "Name"]], list = rows().filter(x => !q || (x.name || "").toLowerCase().includes(q));
    if (sortCol != null && cols[sortCol]) list.sort((a, b) => { const va = M.getPath(a, cols[sortCol][0]), vb = M.getPath(b, cols[sortCol][0]); return (typeof va === "number" && typeof vb === "number" ? va - vb : String(va || "").localeCompare(String(vb || ""))) * sortDir; });
    const put = (x, path, val, label) => { const c = clone(SW.edit.get(K().file, x.id)); M.setPath(c, path, val); SW.edit.put(K().file, x.id, c, label + " · " + (c.name || "")); };
    main.replaceChildren(h("section", { class: "panel rwp-panel rwp-sheetp" }, h("header", null, h("h3", null, "All " + K().label.toLowerCase()), h("span", { class: "rwp-sub" }, "click a column to sort · click a name's picture to open its page")),
      h("div", { class: "tk-sheetwrap" }, h("table", { class: "tk-sheet rwp-sheet" },
        h("thead", null, h("tr", null, h("th", null, ""), ...cols.map((c, i) => h("th", { class: sortCol === i ? "on" : "", onclick: () => { sortDir = sortCol === i ? -sortDir : 1; sortCol = i; paintSheet(); } }, c[1], sortCol === i ? (sortDir > 0 ? " ▲" : " ▼") : "")))),
        h("tbody", null, ...list.map(x => h("tr", { class: SW.edit.has(K().file, x.id) ? "ch" : "" }, h("td", { class: "rwp-sheetpic", onclick: () => { sel = x.id; sheet = false; paint(); }, title: "Open the page" }, pic(x, 28, kind)),
          ...cols.map(c => { const v = M.getPath(x, c[0]);
            return h("td", null, c[2] === "b" ? h("input", { type: "checkbox", checked: !!v, onchange: e => put(x, c[0], e.target.checked, c[1]) })
              : h("input", { class: "cell" + (c[2] === "n" ? " n" : ""), value: v == null ? "" : v, type: c[2] === "n" ? "number" : "text", onchange: e => put(x, c[0], c[2] === "n" ? +e.target.value : e.target.value, c[1]) })); }))))))));
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]); }
})();
