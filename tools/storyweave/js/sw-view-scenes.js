/* TZERØ StoryWeave · Scenes: the visual scene editor and the in-game preview (our own studio code, 30 Dec 2026).
   Nero builds a scene from blocks with buttons (no code): a line (who, mood, words, with the face the mood picks),
   narration, a choice (every option opens its own branch) and actions. The preview plays it like the game: the map
   behind, the RPG Maker message window with the face and name, and the choice window. */
(function () {
  const SW = window.SW, { $, $$, h } = SW.dom, S = SW.state;
  const V = SW.views.scenes = {};
  let root, list, ed, pv, cur = null, play = null, shown = null, pend = [], dragging = null, saveT = 0;
  /* Nero 30 Dec 14:01: hide name and mood when the face already says who it is (editor), and the name box (preview) */
  const opt = () => SW.store.get("scenes:show", { names: true, namebox: true });
  const setOpt = (k, v) => { const o = opt(); o[k] = v; SW.store.set("scenes:show", o); };
  const BAR = ["#B03A2E", "#3D6FA8", "#7C8C22", "#7A4E86", "#D99A1E", "#4E8C86"];

  V.init = function () {
    root = $("#v-scenes");
    root.append(h("aside", { class: "side" }, h("div", { class: "head" }, h("h2", null, "Scenes"), h("p", { class: "muted", style: { margin: "4px 0 0", fontSize: "13px" } }, "Your scenes, built from blocks. They save in this browser as you go.")),
        list = h("div", { class: "scroll" })),
      ed = h("div", { class: "sced" }), pv = h("aside", { class: "scpv" }));
    SW.on(w => { if (w === "project") { cur = null; play = null; } if ((w === "scenes" || w === "cast") && S.view === "scenes") { paintList(); if (w === "cast" && cur) paintEditor(); } });
  };
  V.show = function () { if (!cur) { const all = SW.scenes.all(); if (all[0]) cur = all[0]; } paintList(); paintEditor(); restart(); };
  V.open = function (slug) { const sc = SW.scenes.get(slug); if (!sc) return; sc._was = slug; cur = sc; SW.setView("scenes"); paintList(); paintEditor(); restart(); };

  /* ---------- the list ---------- */
  function paintList() {
    const all = SW.scenes.all();
    list.replaceChildren(
      h("div", { style: { display: "flex", gap: "6px", flexWrap: "wrap", padding: "4px 4px 10px" } },
        h("button", { class: "btn small solid", onclick: newScene }, "+ New scene"),
        h("button", { class: "btn small", title: "Reads scenes/*.qs from your story folder", onclick: async () => { const n = await SW.scenes.loadFolder(); SW.toast(n < 0 ? "No story folder picked." : n + " scene" + (n === 1 ? "" : "s") + " loaded"); } }, "Load from my folder")),
      h("div", { class: "plist" }, ...(all.length ? all.map(sc => { const st = SW.scene.stats(sc), on = cur && cur.meta.scene === sc.meta.scene, ep = sc.meta.step ? SW.epForStep(+sc.meta.step) : null;
        return h("div", { class: "pi" + (on ? " on" : ""), onclick: () => V.open(sc.meta.scene) },
          h("b", null, h("i", { class: "epdot", style: { background: ep ? SW.colors[ep.color] : "var(--rule)" } }), sc.meta.title),
          h("small", null, (sc.meta.step ? "step " + sc.meta.step + " · " : "") + st.lines + " line" + (st.lines === 1 ? "" : "s") + " · " + st.choices + " choice" + (st.choices === 1 ? "" : "s") + (sc.meta.map ? " · placed" : "") + (sc.saved ? "" : " · not in folder yet"))); })
        : [h("div", { class: "empty", style: { padding: "20px 8px" } }, "No scenes yet. Start one here, or press ✎ on any option in Proposals.")])));
  }
  function newScene() {
    const sc = SW.scene.blank("New scene"); sc.meta.scene = SW.scenes.unique("new scene"); sc.meta.status = "nero";
    if (S.step) sc.meta.step = String(S.step);
    const c = SW.cast.list()[0]; sc.blocks.push({ id: SW.scene.newId(), t: "line", who: c ? c.name : "", mood: "", text: "" });
    SW.scenes.put(sc); V.open(sc.meta.scene);
  }

  /* ---------- the editor ---------- */
  function changed(structure) { if (!cur) return; clearTimeout(saveT); saveT = setTimeout(() => { SW.scenes.put(cur, true); paintList(); }, 250); if (structure) { paintEditor(); restart(); } }
  function paintEditor() {
    if (!cur) { ed.replaceChildren(h("div", { class: "empty", style: { margin: "auto" } }, h("h2", null, "No scene open"), h("p", null, "Press “+ New scene” to start one."))); pv.replaceChildren(); return; }
    const p = S.project, m = cur.meta, place = m.map ? String(m.map).split(/\s+/).map(Number) : null, pm = place ? p.byId[place[0]] : null;
    const steps = p.ix.steps.filter(v => v > 0);
    ed.replaceChildren(
      h("div", { class: "schead panel" },
        h("input", { class: "sctitle", value: m.title, placeholder: "Scene title", oninput: e => { m.title = e.target.value; changed(); } }),
        h("div", { class: "scmeta" },
          h("label", null, "Wakes at step ", h("input", { class: "field", type: "number", list: "sc-steps", value: m.step || "", style: { width: "92px" }, oninput: e => { m.step = e.target.value; changed(); } }),
            h("datalist", { id: "sc-steps" }, ...steps.map(v => h("option", { value: v })))),
          h("span", { class: "chip" + (pm ? "" : " ghostchip") }, pm ? "📍 " + pm.name + " · x " + place[1] + " y " + place[2] + (m.spot ? " · " + m.spot : "") : "Not on a map yet"),
          h("button", { class: "btn small", onclick: () => SW.views.map.place(m.scene) }, pm ? "Move on the map" : "Place on the map"),
          m.from ? h("span", { class: "muted", title: "Started from this proposal moment" }, "from " + m.from) : null),
        h("div", { class: "scact" },
          h("button", { class: "btn small solid", onclick: async () => { SW.scenes.put(cur); try { const w = await SW.scenes.saveFolder(cur); SW.toast(w === "downloaded" ? "Saved to your downloads" : "Saved: " + w); paintList(); } catch (e) { SW.toast("Could not save: " + e.message); } } }, "Save to my story folder"),
          h("button", { class: "btn small" + (opt().names ? "" : " solid"), title: "When a line shows a face, hide the speaker's name and mood (tap the face to change them)", onclick: () => { setOpt("names", !opt().names); paintEditor(); } }, opt().names ? "Hide names next to faces" : "Show names next to faces"),
          h("button", { class: "btn small ghost", onclick: () => SW.modal(m.title + " · as text", SW.scene.serialize(cur), []) }, "See as text"),
          h("button", { class: "btn small ghost", onclick: () => { SW.modal("Delete “" + m.title + "”?", "It is removed from this browser. A copy you saved in the story folder stays there.", [{ label: "Delete", run: ov => { SW.scenes.remove(m.scene); cur = null; ov.classList.add("hidden"); V.show(); } }]); } }, "Delete"))),
      h("div", { class: "blocks" }, renderList(cur.blocks, 0)));
  }
  function renderList(arr, depth) {
    const box = h("div", { class: "blist", style: depth ? { "--bar": BAR[(depth - 1) % BAR.length] } : null });
    arr.forEach((b, i) => box.appendChild(renderBlock(arr, b, i, depth)));
    box.appendChild(h("div", { class: "addrow", ondragover: e => { if (dragging) { e.preventDefault(); e.currentTarget.classList.add("over"); } }, ondragleave: e => e.currentTarget.classList.remove("over"),
        ondrop: e => { e.preventDefault(); drop(arr, arr.length); } },
      h("span", { class: "muted" }, depth ? "Add to this branch:" : "Add:"),
      h("button", { class: "btn small", onclick: () => add(arr, "line") }, "+ Line"), h("button", { class: "btn small", onclick: () => add(arr, "narr") }, "+ Narration"),
      h("button", { class: "btn small", onclick: () => add(arr, "choice") }, "+ Choice"), h("button", { class: "btn small", onclick: () => add(arr, "act") }, "+ Action")));
    return box;
  }
  function add(arr, t) {
    const last = [...arr].reverse().find(b => b.t === "line"), c = SW.cast.list();
    const who = last ? (c.find(x => x.name !== last.who) || {}).name || last.who : (c[0] || {}).name || "";
    const b = t === "line" ? { t, who, mood: "", text: "" } : t === "narr" ? { t, text: "" } : t === "choice" ? { t, options: [{ id: SW.scene.newId(), text: "", blocks: [] }, { id: SW.scene.newId(), text: "", blocks: [] }] } : { t, kind: "step", arg: "" };
    b.id = SW.scene.newId(); arr.push(b); changed(true);
    setTimeout(() => { const el = ed.querySelector('[data-b="' + b.id + '"] textarea, [data-b="' + b.id + '"] input.otext, [data-b="' + b.id + '"] input.arg'); if (el) { el.focus(); el.scrollIntoView({ block: "nearest" }); } }, 0);
  }
  function drop(arr, at) {
    if (!dragging) return; const { from, index } = dragging, b = from[index]; dragging = null;
    if (b.t === "choice" && SW.scene.find(b.options.flatMap(o => o.blocks), arr[0] ? arr[0].id : "__none")) return; // not into its own branch
    if (b.t === "choice" && b.options.some(o => o.blocks === arr)) return;
    from.splice(index, 1); if (from === arr && index < at) at--; arr.splice(at, 0, b); changed(true);
  }
  function renderBlock(arr, b, i, depth) {
    const tools = h("div", { class: "btools" },
      h("button", { title: "Play from here", onclick: () => restart(b.id) }, "▶"),
      h("button", { title: "Up", disabled: i === 0, onclick: () => { arr.splice(i - 1, 0, arr.splice(i, 1)[0]); changed(true); } }, "↑"),
      h("button", { title: "Down", disabled: i === arr.length - 1, onclick: () => { arr.splice(i + 1, 0, arr.splice(i, 1)[0]); changed(true); } }, "↓"),
      h("button", { title: "Remove", onclick: () => { arr.splice(i, 1); changed(true); } }, "✕"));
    const grip = h("span", { class: "grip", draggable: "true", title: "Drag to move", ondragstart: e => { dragging = { from: arr, index: i }; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", b.id); } }, "⋮⋮");
    const el = h("div", { class: "blk k-" + b.t, "data-b": b.id, ondragover: e => { if (dragging) { e.preventDefault(); el.classList.add("over"); } }, ondragleave: () => el.classList.remove("over"),
      ondrop: e => { e.preventDefault(); e.stopPropagation(); el.classList.remove("over"); drop(arr, i); } }, grip);
    if (b.t === "line") el.append(lineBlock(b), tools);
    else if (b.t === "narr") el.append(h("div", { class: "bbody" }, h("div", { class: "blab" }, "Narration"),
      area(b.text, "What the player reads, no speaker", v => { b.text = v; changed(); }, "narr")), tools);
    else if (b.t === "act") el.append(actBlock(b), tools);
    else if (b.t === "choice") el.append(choiceBlock(b, depth), tools);
    return el;
  }
  function area(value, ph, set, cls) { const t = h("textarea", { class: "barea " + (cls || ""), rows: 1, placeholder: ph, oninput: e => { set(e.target.value); fit(e.target); } }, value || ""); setTimeout(() => fit(t), 0); return t; }
  function fit(t) { t.style.height = "auto"; t.style.height = (t.scrollHeight + 2) + "px"; }

  /* a line: face (from the mood), who, mood, words */
  function lineBlock(b) {
    const c = SW.cast.list(), who = SW.cast.get(b.who), g = who ? SW.scene.guessFace(who, b.mood) : null;
    const compact = !opt().names && who && who.sheet;
    const faceBtn = h("button", { class: "facebtn", title: compact ? b.who + (b.mood ? " (" + b.mood + ")" : "") + " · tap to change who, mood or face" : "Pick the face for this mood", onclick: e => facePicker(b, e.currentTarget) }, SW.render.faceFor(b.who, 64, b.mood));
    if (compact) return h("div", { class: "bbody line compact" }, faceBtn, h("div", { class: "lcol" }, area(b.text, "What " + b.who + " says", v => { b.text = v; changed(); })));
    const hint = !b.mood ? "" : !g ? "" : g.how === "named" ? "face named “" + b.mood + "”" : g.how === "close" ? "close to “" + g.via + "”" : g.how === "set" ? "Art Desk face: " + g.via + (g.sheet.endsWith("_2") ? " (sheet 2)" : "") : "no face named yet: tap the face to pick one";
    const moods = who ? Object.keys(who.moods).concat(who.set ? SW.scene.STD.map(s => s.label.toLowerCase()) : []) : [];
    return h("div", { class: "bbody line" }, faceBtn,
      h("div", { class: "lcol" },
        h("div", { class: "lrow" },
          h("input", { class: "who", list: "sc-cast", value: b.who, placeholder: "Who", onchange: e => { b.who = e.target.value.trim(); changed(true); } }),
          h("datalist", { id: "sc-cast" }, ...c.map(x => h("option", { value: x.name }))),
          h("input", { class: "mood", list: "sc-moods-" + b.id, value: b.mood, placeholder: "mood (any word)", onchange: e => { b.mood = e.target.value.trim(); changed(true); } }),
          h("datalist", { id: "sc-moods-" + b.id }, ...moods.concat(["happy", "sad", "angry", "stern", "surprised", "worried", "calm", "sleepy", "embarrassed", "smug"]).filter((x, i, a) => a.indexOf(x) === i).map(x => h("option", { value: x }))),
          hint ? h("span", { class: "mhint" + (g && g.how === "usual" ? " warn" : "") }, hint) : null),
        area(b.text, "What " + (b.who || "they") + " says", v => { b.text = v; changed(); })));
  }
  /* pick a face from the speaker's sheets; with a mood, the pick is remembered for that word */
  function facePicker(b, anchor) {
    $$(".facepick").forEach(x => x.remove());
    const who = SW.cast.get(b.who); if (!who || !who.sheets.length) { SW.toast(b.who ? "No face sheet known for " + b.who + " yet" : "Pick who speaks first"); return; }
    const again = () => { changed(true); setTimeout(() => { const el = ed.querySelector('[data-b="' + b.id + '"] .facebtn'); if (el) facePicker(b, el); }, 0); };
    const pop = h("div", { class: "facepick panel" },
      h("div", { class: "fpwho" }, h("label", null, "Who ", h("select", { class: "field", onchange: e => { b.who = e.target.value; again(); } }, ...SW.cast.list().map(x => h("option", { value: x.name, selected: x.name === who.name }, x.name)))),
        h("label", null, "Mood ", h("input", { class: "field", value: b.mood || "", placeholder: "any word", list: "sc-moods-" + b.id, onchange: e => { b.mood = e.target.value.trim(); again(); } }))),
      h("div", { class: "fphead" }, h("b", null, b.mood ? "Which face is “" + b.mood + "” for " + who.name + "?" : "The usual face for " + who.name), h("button", { class: "x", onclick: () => pop.remove() }, "×")),
      h("p", { class: "muted", style: { margin: "0 0 8px", fontSize: "12px" } }, b.mood ? "Your pick is remembered: every “" + b.mood + "” line of " + who.name + " uses it, and words with the same feeling use it too." : "Type a mood first to name a face for it. Without one, this sets the face used when no mood matches."),
      ...who.sheets.map(sheet => h("div", { class: "fpsheet" }, h("small", null, sheet), h("div", { class: "fpgrid" }, ...[0, 1, 2, 3, 4, 5, 6, 7].map(k => {
        const val = sheet === who.sheet ? k : sheet + ":" + k, std = SW.scene.stdLabel(who, sheet, k), names = Object.keys(who.moods).filter(w => String(who.moods[w]) === String(val)).concat(std ? [std.toLowerCase()] : []);
        return h("button", { class: "fpface" + (sheet === who.sheet && k === who.index ? " usual" : ""), title: names.length ? names.join(", ") : "face " + (k + 1), onclick: () => {
          if (b.mood) SW.cast.setMood(who.name, b.mood, val); else SW.cast.setUsual(who.name, sheet, k); pop.remove(); changed(true); } },
          SW.render.face ? SW.render.face(sheet, k, who.name, 56) : null, names.length ? h("span", null, names[0]) : null); })))));
    document.body.appendChild(pop);
    const r = anchor.getBoundingClientRect(); pop.style.left = Math.min(window.innerWidth - 440, r.left) + "px"; pop.style.top = Math.min(window.innerHeight - pop.offsetHeight - 10, r.bottom + 6) + "px";
  }
  /* an action: kind + what, with the project's own names to pick from */
  function actBlock(b) {
    const p = S.project, A = SW.scene.ACTS, a = A[b.kind] || A.note;
    const opts = b.kind === "switch" ? p.db.switches.filter(Boolean).map(n => n + " on") : b.kind === "give" || b.kind === "take" ? (p.db.items || []).filter(Boolean).map(x => x.name)
      : b.kind === "step" ? p.ix.steps.map(String) : b.kind === "go" ? p.maps.map(m => m.id + " 0 0 (" + m.name + ")") : [];
    return h("div", { class: "bbody act" }, h("span", { class: "aicon" }, a.icon),
      h("select", { class: "field", onchange: e => { b.kind = e.target.value; changed(true); } }, ...Object.keys(A).map(k => h("option", { value: k, selected: k === b.kind }, A[k].label))),
      h("input", { class: "field arg", list: "sc-arg-" + b.id, value: b.arg, placeholder: a.arg, oninput: e => { b.arg = e.target.value.replace(/\s*\(.*\)$/, ""); changed(); } }),
      h("datalist", { id: "sc-arg-" + b.id }, ...opts.slice(0, 300).map(x => h("option", { value: x }))));
  }
  /* a choice: each option opens its own branch, drawn indented with its own colour */
  function choiceBlock(b, depth) {
    return h("div", { class: "bbody choice" }, h("div", { class: "blab" }, "Choice · the player picks one"),
      ...b.options.map((o, k) => h("div", { class: "opt-branch", style: { "--bar": BAR[(depth + k) % BAR.length] } },
        h("div", { class: "orow" }, h("span", { class: "onum" }, String.fromCharCode(65 + k)),
          h("input", { class: "otext", value: o.text, placeholder: "What the player can pick", oninput: e => { o.text = e.target.value; changed(); } }),
          h("button", { class: "btn small ghost", title: "Play this branch", onclick: () => { restart(); playUntil(b.id, k); } }, "▶"),
          b.options.length > 1 ? h("button", { class: "btn small ghost", title: "Remove this option", onclick: () => { b.options.splice(k, 1); changed(true); } }, "✕") : null),
        renderList(o.blocks, depth + 1))),
      h("button", { class: "btn small", style: { marginTop: "6px" }, onclick: () => { b.options.push({ id: SW.scene.newId(), text: "", blocks: [] }); changed(true); } }, "+ Option"));
  }

  /* ---------- the preview: like the game ---------- */
  function restart(fromId) { if (!cur) return; play = SW.scene.player(cur); if (fromId) play.from(fromId); pend = []; shown = null; step(); }
  function playUntil(choiceId, k) { let guard = 0; while (guard++ < 400) { step(); if (shown && shown.id === choiceId) { pick(k); return; } if (!shown) return; } }
  function step() {
    if (!play) return; let b; pend = [];
    while ((b = play.next())) { if (b.t === "act") { pend.push(b); continue; } break; }
    shown = b || null; paintPreview();
  }
  function pick(k) { if (!shown || shown.t !== "choice") return; play.pick(shown, k); step(); }
  function paintPreview() {
    if (!cur) { pv.replaceChildren(); return; }
    const p = S.project, place = cur.meta.map ? String(cur.meta.map).split(/\s+/).map(Number) : null, m = place ? p.byId[place[0]] : null;
    const stage = h("div", { class: "mvstage", onclick: e => { if (shown && shown.t !== "choice" && !e.target.closest(".mvchoice")) step(); } });
    const bg = h("canvas", { width: 816, height: 624, class: "mvbg" }); stage.appendChild(bg); drawBackdrop(bg, m, place);
    if (pend.length) stage.appendChild(h("div", { class: "mvacts" }, ...pend.map(a => h("div", null, (SW.scene.ACTS[a.kind] || {}).icon + " " + (SW.scene.ACTS[a.kind] || {}).label + (a.arg ? ": " + a.arg : "")))));
    if (shown && (shown.t === "line" || shown.t === "narr")) {
      const f = shown.t === "line" ? SW.cast.face(shown.who, shown.mood) : null;
      const win = h("div", { class: "mvwin" + (f && f.sheet ? " withface" : "") });
      if (f && f.sheet) win.appendChild(h("div", { class: "mvface" }, SW.render.face(f.sheet, f.index, shown.who, 144)));
      win.appendChild(h("div", { class: "mvtext" + (shown.t === "narr" ? " isnarr" : "") }, shown.text || "…"));
      win.appendChild(h("div", { class: "mvpause" }, "▼"));
      if (shown.t === "line" && shown.who && (opt().namebox || !(f && f.sheet))) stage.appendChild(h("div", { class: "mvname" }, shown.who));
      stage.appendChild(win);
    } else if (shown && shown.t === "choice") {
      stage.appendChild(h("div", { class: "mvchoice" }, ...shown.options.map((o, k) => h("div", { class: "mvopt", onclick: e => { e.stopPropagation(); pick(k); } }, o.text || "(option " + String.fromCharCode(65 + k) + ")"))));
    } else stage.appendChild(h("div", { class: "mvend" }, "End of the scene"));
    const wrap = h("div", { class: "mvwrap" }, stage);
    pv.replaceChildren(h("div", { class: "pvhead" }, h("b", null, "Preview, like the game"), h("span", { class: "muted" }, m ? m.name : "no map placed yet")), wrap,
      h("div", { class: "pvctl" }, h("button", { class: "btn small", onclick: () => restart() }, "↺ From the start"),
        h("button", { class: "btn small ghost", title: "Show or hide the name box when the face already shows who speaks", onclick: () => { setOpt("namebox", !opt().namebox); paintPreview(); } }, opt().namebox ? "Hide name box with faces" : "Show name box with faces"),
        h("button", { class: "btn small solid", disabled: !shown || shown.t === "choice", onclick: step }, "Next ▶")),
      h("p", { class: "muted", style: { fontSize: "12px", margin: "8px 2px" } }, "Click the picture or Next to go on. Actions (steps, flags, items) show at the top for the line after them; in the game they are silent. Faces follow the mood: name a face once by tapping it in a line."));
    requestAnimationFrame(() => { const s = Math.min(1, (wrap.clientWidth || 440) / 816); stage.style.transform = "scale(" + s + ")"; wrap.style.height = Math.round(624 * s) + "px"; });
  }
  /* the map around the scene's spot, at the game's own size (48 px tiles, 17 × 13 on screen) */
  function drawBackdrop(cv, m, place) {
    const g = cv.getContext("2d"); g.fillStyle = "#101833"; g.fillRect(0, 0, 816, 624);
    if (!m) { g.fillStyle = "#6E7590"; g.font = "28px Alegreya Sans"; g.textAlign = "center"; g.fillText("Place the scene on a map to see it here", 408, 260); return; }
    const p = S.project, ts = 48, full = h("canvas", { width: m.width * ts, height: m.height * ts });
    SW.render.sheetsFor(p, m).then(sh => { const fg = full.getContext("2d"); SW.tiles.drawMap(fg, m, sh, ts, {});
      const draws = [];
      m.events.forEach(ev => { const lp = SW.mv.livePage(ev, S.step, p.ix.known); if (!lp) return; const im = ev.pages[lp - 1].image; if (!im) return;
        if (im.tileId > 0) SW.tiles.drawTile(fg, sh, im.tileId, ev.x * ts, ev.y * ts, ts);
        else if (im.characterName) draws.push(p.image("img/characters/" + im.characterName + ".png").then(img => { if (img) SW.tiles.drawCharacter(fg, img, im, ev.x * ts, ev.y * ts, ts); })); });
      Promise.all(draws).then(() => {
        const cx = (place[1] + .5) * ts - 408, cy = (place[2] + .5) * ts - 312;
        const sx = Math.max(0, Math.min(full.width - 816, cx)), sy = Math.max(0, Math.min(full.height - 624, cy));
        g.drawImage(full, sx, sy, Math.min(816, full.width), Math.min(624, full.height), Math.max(0, (816 - full.width) / 2), Math.max(0, (624 - full.height) / 2), Math.min(816, full.width), Math.min(624, full.height));
        g.strokeStyle = "rgba(217,154,30,.9)"; g.lineWidth = 3; const px = place[1] * ts - sx + Math.max(0, (816 - full.width) / 2), py = place[2] * ts - sy + Math.max(0, (624 - full.height) / 2);
        g.setLineDash([6, 5]); g.strokeRect(px + 2, py + 2, ts - 4, ts - 4); g.setLineDash([]); }); });
  }
})();
