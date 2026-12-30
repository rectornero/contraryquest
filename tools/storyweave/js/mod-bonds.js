/* TZERØ StoryWeave · Bonds: the character bonding editor (our own studio code, 30 Dec 2026).
   A ladder of bond ranks for each character: what opens each rank (points, story step, flags), where it happens,
   the scene it plays (written in Scenes) and its reward; liked and disliked gifts; how the ladders spread over the
   story. Kept in this browser and saved to bonds/bonds.json in the story folder. Never writes to the MV project. */
(function () {
  const SW = window.SW, { h } = SW.dom, S = SW.state, B = SW.bondm;
  let sec, side, main, right, who = null, rank = 0, q = "";
  const key = () => "bonds:" + (S.project ? S.project.title : "");
  function data() { let d = SW.store.get(key(), null); if (!d) d = S.project && S.project.src.kind === "demo" ? B.demo() : B.blank(); return B.normalize(d); }
  function save(d, quiet) { SW.store.set(key(), d); if (!quiet) paint(); SW.emit("bonds"); }
  const itemNames = () => SW.edit.list("Items").filter(x => x && x.name).map(x => x.name);
  const flagNames = () => S.project.db.switches.map((n, i) => n ? n : null).filter(Boolean);

  SW.module({ name: "bonds", label: "Bonds", key: "b", title: "Bonds: the character bonding editor", shape: "50% 50% 50% 50% / 60% 60% 40% 40%",
    init(s) { sec = s; sec.classList.add("tk"); sec.append(side = h("aside", { class: "side" }), main = h("div", { class: "tk-main" }), right = h("aside", { class: "tk-right" }));
      SW.on(w => { if (w === "project") { who = null; rank = 0; } if ((w === "scenes" || w === "step") && S.view === "bonds") paint(); }); },
    show() { paint(); } });
  SW.views.bonds.open = function (name, i) { who = name; rank = i || 0; SW.setView("bonds"); };
  SW.bonds = { data, save };

  function people() {
    const d = data(), cast = SW.cast.list().map(c => c.name);
    return [...new Set(Object.keys(d.characters).concat(cast))].sort((a, b) => (d.characters[b] ? 1 : 0) - (d.characters[a] ? 1 : 0) || a.localeCompare(b));
  }
  function paint() { if (!S.project) return; const list = people(); if (!who || !list.includes(who)) who = list[0] || null; paintSide(list); paintMain(); paintRight(); }

  function paintSide(list) {
    const d = data();
    side.replaceChildren(h("div", { class: "head" }, h("h2", null, "Bonds"),
        h("p", { class: "muted", style: { margin: "4px 0 8px", fontSize: "13px" } }, "Each character's bond ladder: what opens every rank, where it happens, its scene and reward."),
        h("input", { class: "field", placeholder: "Find someone…", style: { width: "100%" }, value: q, oninput: e => { q = e.target.value.toLowerCase(); paintSide(people()); } })),
      h("div", { class: "scroll" }, h("div", { class: "plist" }, ...list.filter(n => !q || n.toLowerCase().includes(q)).map(n => { const c = d.characters[n], ranks = c ? c.ranks : [];
        return h("div", { class: "pi tk-pi" + (n === who ? " on" : ""), onclick: () => { who = n; rank = 0; paint(); } }, SW.render.faceFor(n, 38),
          h("div", { style: { flex: 1 } }, h("b", null, n), h("small", null, ranks.length ? ranks.length + " rank" + (ranks.length === 1 ? "" : "s") + " · " + ranks.filter(r => r.scene).length + " scene" + (ranks.filter(r => r.scene).length === 1 ? "" : "s") + " written" : "no ladder yet")),
          ranks.length ? h("span", { class: "tk-hearts" }, ...ranks.map(r => h("i", { class: r.scene ? "on" : "" }))) : null); })),
        h("div", { class: "tk-row", style: { padding: "10px 4px" } },
          h("button", { class: "btn small", onclick: async () => { try { const w = await SW.writeStoryFile("bonds/bonds.json", JSON.stringify(B.exportData(data()), null, 2)); SW.toast(w === "downloaded" ? "Saved to your downloads" : "Saved: " + w); } catch (e) { SW.toast("Could not save: " + e.message); } } }, "Save bonds.json"),
          h("button", { class: "btn small ghost", onclick: loadFolder }, "Load"))));
  }
  async function loadFolder() {
    try { const dir = await SW.storyFolder(true); if (!dir) return; const f = await (await (await dir.getDirectoryHandle("bonds")).getFileHandle("bonds.json")).getFile();
      save(B.importData(JSON.parse(await f.text()))); SW.toast("Bonds loaded from your story folder"); } catch (e) { SW.toast("No bonds/bonds.json in your story folder yet"); }
  }

  function paintMain() {
    if (!who) { main.replaceChildren(h("div", { class: "tk-empty" }, "Nobody with a face yet. Open your project, or add characters in Cast.")); return; }
    const d = data(), c = d.characters[who];
    if (!c) { main.replaceChildren(h("div", { class: "panel tk-group tk-start" }, SW.render.faceFor(who, 96), h("h2", null, who), h("p", { class: "muted" }, who + " has no bond ladder yet."),
      h("button", { class: "btn solid", onclick: () => { const nc = B.blankChar(who); nc.ranks.push(B.blankRank(1)); d.characters[who] = nc; save(d); } }, "Start " + who + "'s ladder"))); return; }
    rank = Math.min(rank, Math.max(0, c.ranks.length - 1));
    const set = fn => { fn(c); save(d); };
    main.replaceChildren(
      h("div", { class: "panel tk-head" }, SW.render.faceFor(who, 72), h("div", { style: { flex: 1 } }, h("h2", null, who + "'s bond"),
        h("div", { class: "tk-row muted", style: { marginTop: "4px" } }, "Points live in RPG Maker variable", varPick(c, set), h("span", null, "· a talk gives"), num(c.points.talk, v => set(c => { c.points.talk = v; }), 50), h("span", null, "point" + (c.points.talk === 1 ? "" : "s"))))),
      ladder(c, set), c.ranks[rank] ? rankCard(c, rank, set) : null, gifts(c, set));
  }
  function num(v, on, w) { return h("input", { class: "field", type: "number", value: v == null ? 0 : v, style: { width: (w || 80) + "px" }, onchange: e => on(+e.target.value || 0) }); }
  function varPick(c, set) { const vars = S.project.db.variables;
    return h("select", { class: "field", onchange: e => set(c => { c.variable = +e.target.value; }) }, h("option", { value: 0 }, "(pick one)"),
      ...vars.map((n, i) => i ? h("option", { value: i, selected: i === c.variable }, "#" + i + " " + (n || "(unnamed)")) : null).filter(Boolean),
      c.variable && !vars[c.variable] ? h("option", { value: c.variable, selected: true }, "#" + c.variable) : null); }

  /* the ladder: rank cards on a thread */
  function ladder(c, set) {
    const ix = S.project.ix;
    return h("div", { class: "panel tk-group" }, h("h3", null, "The ladder", h("small", { class: "muted" }, "  click a rank to edit it")),
      h("div", { class: "tk-ladder" }, ...c.ranks.map((r, i) => { const o = B.opensAt(c, i, ix);
        return h("div", { class: "tk-rung" + (i === rank ? " on" : "") + (o.blocked ? " blocked" : "") + (!o.blocked && o.at <= S.step ? " open" : ""), onclick: () => { rank = i; paintMain(); },
            draggable: true, ondragstart: e => e.dataTransfer.setData("text/rank", String(i)), ondragover: e => e.preventDefault(),
            ondrop: e => { e.preventDefault(); const from = +e.dataTransfer.getData("text/rank"); if (isNaN(from) || from === i) return; set(c => { const [m] = c.ranks.splice(from, 1); c.ranks.splice(i, 0, m); }); rank = i; } },
          h("div", { class: "tk-rn" }, String(i + 1)), h("b", null, r.title || "Rank " + (i + 1)),
          h("small", null, (+r.points || 0) + " points · " + (o.blocked ? "can't open" : "opens at step " + o.at)),
          h("span", { class: "tk-tag " + (r.scene ? "weld" : "saffron") }, r.scene ? "scene written" : "scene to write")); }),
        c.ranks.length < 12 ? h("button", { class: "tk-rung add", onclick: () => set(c => { c.ranks.push(B.blankRank(c.ranks.length + 1, c.ranks[c.ranks.length - 1])); rank = c.ranks.length - 1; }) }, h("div", { class: "tk-rn" }, "+"), h("b", null, "Add a rank")) : null),
      h("p", { class: "muted", style: { margin: "8px 0 0", fontSize: "13px" } }, "Solid ranks can already open at the story step on top (" + S.step + "). Drag a rank to reorder."));
  }

  function rankCard(c, i, set) {
    const r = c.ranks[i], o = B.opensAt(c, i, S.project.ix), p = S.project, scenes = SW.scenes.all();
    const up = fn => set(c => fn(c.ranks[i]));
    const mapSel = h("select", { class: "field", onchange: e => up(r => { const id = +e.target.value; r.spot = id ? { mapId: id, x: 0, y: 0, name: "" } : null; }) }, h("option", { value: 0 }, "(not placed)"),
      ...p.maps.map(m => h("option", { value: m.id, selected: r.spot && r.spot.mapId === m.id }, m.name)));
    const m = r.spot && p.byId[r.spot.mapId];
    const evSel = m ? h("select", { class: "field", onchange: e => up(r => { const ev = m.events.find(x => x.id === +e.target.value); if (ev) r.spot = { mapId: m.id, x: ev.x, y: ev.y, name: ev.name }; else r.spot = { mapId: m.id, x: r.spot.x, y: r.spot.y, name: "" }; }) },
      h("option", { value: 0 }, "a free spot (x " + (r.spot.x | 0) + ", y " + (r.spot.y | 0) + ")"), ...m.events.map(ev => h("option", { value: ev.id, selected: r.spot.name === ev.name }, ev.name + " (x " + ev.x + ", y " + ev.y + ")"))) : null;
    const sc = r.scene ? SW.scenes.get(r.scene) : null;
    return h("div", { class: "panel tk-group tk-rank" },
      h("div", { class: "tk-row", style: { justifyContent: "space-between" } }, h("h3", null, "Rank " + (i + 1)),
        h("div", { class: "tk-row" }, h("button", { class: "btn small ghost", disabled: i === 0, onclick: () => { set(c => { const [x] = c.ranks.splice(i, 1); c.ranks.splice(i - 1, 0, x); }); rank = i - 1; } }, "← Earlier"),
          h("button", { class: "btn small ghost", disabled: i === c.ranks.length - 1, onclick: () => { set(c => { const [x] = c.ranks.splice(i, 1); c.ranks.splice(i + 1, 0, x); }); rank = i + 1; } }, "Later →"),
          h("button", { class: "btn small ghost", onclick: () => SW.modal("Remove rank " + (i + 1) + "?", "“" + (r.title || "Rank " + (i + 1)) + "” leaves " + c.name + "'s ladder. Its scene stays in Scenes.", [{ label: "Remove", run: ov => { ov.classList.add("hidden"); set(c => { c.ranks.splice(i, 1); }); rank = Math.max(0, i - 1); } }]) }, "Remove"))),
      h("div", { class: "tk-grid" },
        h("label", { class: "tk-f wide" }, h("span", null, "Title"), h("input", { class: "field", value: r.title || "", onchange: e => up(r => { r.title = e.target.value; }) })),
        h("div", { class: "tk-f wide tk-opens" + (o.blocked ? " blocked" : "") }, o.blocked ? "Can't open yet: " + o.blocked + "." : "Opens at story step " + o.at + ", because of " + o.why + "."),
        h("label", { class: "tk-f" }, h("span", null, "Bond points needed"), num(r.points, v => up(r => { r.points = v; }), 120)),
        h("label", { class: "tk-f" }, h("span", null, "Not before story step"), h("div", { class: "tk-row" }, num(r.step, v => up(r => { r.step = v; }), 110), h("button", { class: "btn small ghost", title: "Use the step on top", onclick: () => up(r => { r.step = S.step; }) }, "now (" + S.step + ")"))),
        h("label", { class: "tk-f" }, h("span", null, "Needs the rank before"), h("label", { class: "tk-check" }, h("input", { type: "checkbox", checked: !!r.afterPrev, onchange: e => up(r => { r.afterPrev = e.target.checked; }) }), "yes")),
        h("div", { class: "tk-f wide" }, h("span", null, "Flags it needs"), h("div", { class: "tk-chips" }, ...(r.flags || []).map((f, k) => h("span", { class: "chip switch" }, "⚑ " + f, h("button", { class: "tk-x", onclick: () => up(r => { r.flags.splice(k, 1); }) }, "×"))),
          flagAdd(f => up(r => { if (!r.flags.includes(f)) r.flags.push(f); })))),
        h("label", { class: "tk-f" }, h("span", null, "Where (map)"), mapSel), evSel ? h("label", { class: "tk-f" }, h("span", null, "At"), evSel) : h("span"),
        m ? h("div", { class: "tk-f" }, h("span", null, " "), h("button", { class: "btn small ghost", onclick: () => SW.go({ mapId: m.id }) }, "See the map")) : h("span"),
        h("div", { class: "tk-f wide tk-scene" }, h("span", null, "Scene"),
          h("div", { class: "tk-row" }, h("select", { class: "field", style: { flex: 1 }, onchange: e => up(r => { r.scene = e.target.value; }) }, h("option", { value: "" }, "(none yet)"),
              ...scenes.map(s => h("option", { value: s.meta.scene, selected: s.meta.scene === r.scene }, s.meta.title + (s.meta.step ? " · step " + s.meta.step : ""))),
              r.scene && !sc ? h("option", { value: r.scene, selected: true }, r.scene + " (missing)") : null),
            sc ? h("button", { class: "btn small", onclick: () => SW.views.scenes.open(sc.meta.scene) }, "Open the scene")
              : h("button", { class: "btn small solid", onclick: () => { const s = SW.scene.parse(B.starterScene(c, r, i)); s.meta.scene = SW.scenes.unique(s.meta.title); const slug = SW.scenes.put(s); up(r => { r.scene = slug; }); SW.views.scenes.open(slug); } }, "Write this scene")),
          sc ? h("div", { class: "muted", style: { fontSize: "13px" } }, SW.scene.stats ? (() => { const st = SW.scene.stats(sc); return st.lines + " lines · " + st.choices + " choices"; })() : "") : null),
        h("div", { class: "tk-f wide" }, h("span", null, "Reward")),
        h("label", { class: "tk-f" }, h("span", null, "Gives an item"), pickName(itemNames(), r.reward.item, v => up(r => { r.reward.item = v; }))),
        h("label", { class: "tk-f" }, h("span", null, "Teaches a skill"), pickName(SW.edit.list("Skills").filter(x => x && x.name).map(x => x.name), r.reward.skill, v => up(r => { r.reward.skill = v; }))),
        h("label", { class: "tk-f" }, h("span", null, "Turns on a flag"), h("input", { class: "field", value: r.reward.flag || "", placeholder: "flag name", onchange: e => up(r => { r.reward.flag = e.target.value.trim(); }) })),
        h("label", { class: "tk-f wide" }, h("span", null, "Something else (in words)"), h("input", { class: "field", value: r.reward.text || "", placeholder: "e.g. a new outfit, a shortcut opens, a line in the camp", onchange: e => up(r => { r.reward.text = e.target.value; }) }))));
  }
  function pickName(list, v, on) { return h("select", { class: "field", onchange: e => on(e.target.value) }, h("option", { value: "" }, "(nothing)"), ...list.map(n => h("option", { value: n, selected: n === v }, n)), v && !list.includes(v) ? h("option", { value: v, selected: true }, v) : null); }
  function flagAdd(on) { const list = flagNames(), id = "tk-flags-" + Math.random().toString(36).slice(2, 7);
    return h("span", { class: "tk-row" }, h("input", { class: "field", list: id, placeholder: "+ flag", style: { width: "150px" }, onchange: e => { const v = e.target.value.trim(); if (v) on(v); } }), h("datalist", { id }, ...list.map(n => h("option", { value: n })))); }

  function gifts(c, set) {
    const items = itemNames();
    const row = (label, key, cls) => h("div", { class: "tk-f wide" }, h("span", null, label), h("div", { class: "tk-chips" },
      ...c[key].map((n, k) => h("span", { class: "chip " + cls }, n, h("button", { class: "tk-x", onclick: () => set(c => { c[key].splice(k, 1); }) }, "×"))),
      h("select", { class: "field", onchange: e => { const v = e.target.value; if (v) set(c => { c.likes = c.likes.filter(x => x !== v); c.dislikes = c.dislikes.filter(x => x !== v); c[key].push(v); }); } }, h("option", { value: "" }, "+ add an item"), ...items.filter(n => !c.likes.includes(n) && !c.dislikes.includes(n)).map(n => h("option", { value: n }, n)))));
    return h("div", { class: "panel tk-group" }, h("h3", null, "Gifts"), h("div", { class: "tk-grid" },
      row("Loves", "likes", "item"), row("Doesn't like", "dislikes", "self"),
      h("label", { class: "tk-f" }, h("span", null, "A loved gift gives"), num(c.points.liked, v => set(c => { c.points.liked = v; }))),
      h("label", { class: "tk-f" }, h("span", null, "Any other gift"), num(c.points.normal, v => set(c => { c.points.normal = v; }))),
      h("label", { class: "tk-f" }, h("span", null, "A gift they don't like"), num(c.points.disliked, v => set(c => { c.points.disliked = v; })))));
  }

  /* right: the ladders across the story, gentle notes, what the game already has */
  function paintRight() {
    const d = data(), ix = S.project.ix, rows = B.pacing(d, ix), steps = ix.steps.length ? ix.steps : [0, 1000];
    const lo = 0, hi = Math.max(steps[steps.length - 1], ...rows.flatMap(r => r.ranks.filter(x => !x.blocked).map(x => x.at))) || 1000;
    const X = v => 8 + (v - lo) / (hi - lo || 1) * 264;
    const svg = `<svg viewBox="0 0 280 ${rows.length * 30 + 30}" class="tk-pace">` + `<line x1="${X(S.step)}" x2="${X(S.step)}" y1="0" y2="${rows.length * 30 + 14}" class="now"/>` +
      rows.map((r, k) => `<text x="8" y="${k * 30 + 12}">${esc(r.name)}</text><line x1="8" x2="272" y1="${k * 30 + 20}" y2="${k * 30 + 20}" class="rail"/>` +
        r.ranks.filter(x => !x.blocked).map(x => `<circle cx="${X(x.at)}" cy="${k * 30 + 20}" r="6" class="${x.scene ? "w" : "t"}"><title>${esc(r.name)} rank ${x.i + 1} · step ${x.at}</title></circle><text x="${X(x.at)}" y="${k * 30 + 23.5}" class="n">${x.i + 1}</text>`).join("")).join("") +
      `<text x="8" y="${rows.length * 30 + 28}" class="ax">step ${lo}</text><text x="272" y="${rows.length * 30 + 28}" class="ax" text-anchor="end">${hi}</text></svg>`;
    const notes = B.checks(d, { ix, scenes: SW.scenes.all() }), found = B.scan(S.project.maps, S.project.db), crowd = B.crowded(d, ix);
    right.replaceChildren(...[
      h("div", { class: "panel tk-group" }, h("h3", null, "Across the story"), rows.length ? h("div", { html: svg }) : h("p", { class: "muted" }, "No ladders yet."),
        crowd.length ? h("p", { class: "muted", style: { fontSize: "13px" } }, "Busy steps: " + crowd.map(c => "step " + c.step + " opens " + c.ranks.length + " ranks").join("; ") + ".") : null,
        h("p", { class: "muted", style: { fontSize: "12px", margin: "4px 0 0" } }, "Green: scene written. Gold: still to write. The line is the step on top.")),
      notes.length ? h("div", { class: "panel tk-group" }, h("h3", null, "Gentle notes"), ...notes.map(n => h("div", { class: "tk-note" }, h("b", null, n.title + " (" + n.items.length + ")"), h("p", { class: "muted" }, n.why),
        ...n.items.slice(0, 20).map(it => h("div", { class: "nrow", onclick: () => { who = it.who; rank = Math.max(0, it.rank); paint(); } }, h("span", null, it.label), it.detail ? h("span", { class: "w" }, it.detail) : null))))) : null,
      h("div", { class: "panel tk-group" }, h("h3", null, "Already in your game"),
        h("p", { class: "muted", style: { fontSize: "13px" } }, "Bond-looking things StoryWeave found in the project (the old CQ_Bonds plugin's settings aren't readable here yet)."),
        found.vars.length ? h("div", null, h("h4", null, "Variables"), ...found.vars.map(v => h("div", { class: "nrow" }, h("span", null, "#" + v.id + " " + v.name)))) : null,
        found.flags.length ? h("div", null, h("h4", null, "Flags"), ...found.flags.map(v => h("div", { class: "nrow" }, h("span", null, "#" + v.id + " " + v.name)))) : null,
        found.plugins.length ? h("div", null, h("h4", null, "Plugin commands"), ...found.plugins.slice(0, 30).map(x => h("div", { class: "nrow", onclick: () => SW.go({ mapId: x.mapId, eventId: x.eventId, page: x.page }) }, h("span", null, x.text), h("span", { class: "w" }, x.mapName)))) : null,
        !found.vars.length && !found.flags.length && !found.plugins.length ? h("p", { class: "muted" }, "Nothing bond-like found.") : null)].filter(Boolean));
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]); }
})();
