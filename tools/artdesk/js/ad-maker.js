/* TZERØ Art Desk · Character maker page: templates, colours, pixel touch-ups, MV exports. */
(function () {
  const AD = window.AD, A = AD.app, { $, el } = A;
  const C = AD.color, CAST = AD.cast;
  const KEY = "artdesk.cast.v1";
  const COLOR_KEYS = [["skin", "Skin"], ["hair", "Hair"], ["eyes", "Eyes"], ["clothA", "Main cloth"], ["clothB", "Second cloth"],
    ["clothC", "Trim"], ["leather", "Leather"], ["metal", "Metal"], ["outline", "Line"]];
  const ZOOM = { walk: 10, face: 6 }, CELL = { walk: 48, face: 72 };

  const S = { cast: [], cur: 0, kind: "walk", d: 0, f: 1, mood: 0, tool: "pencil", color: "#2A2233", tab: "hair",
    locks: {}, prevDir: 0, undo: [], redo: [], line: null, hover: null };
  const ch = () => S.cast[S.cur];

  /* ---------- load / save ---------- */
  function load() {
    try { const t = localStorage.getItem(KEY); if (t) { const d = JSON.parse(t); S.cast = CAST.deserialize(d); S.cur = Math.min(d.cur || 0, S.cast.length - 1); } } catch (e) { console.warn(e); }
    if (!S.cast.length) S.cast = [CAST.create("Hero", AD.sprite.roll(7)), CAST.create("Friend", AD.sprite.roll(42))];
    S.cast[0].name = S.cast[0].name || "Hero";
  }
  let saveTimer = 0;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try { localStorage.setItem(KEY, CAST.serialize(S.cast, { cur: S.cur })); setSaved("Saved in this browser"); }
      catch (e) { setSaved("Too big for the browser: use Save cast"); }
    }, 500);
  }
  function setSaved(t) { const s = document.querySelector("#filebar .saved"); if (s) s.textContent = t; }

  /* ---------- helpers ---------- */
  const cellOrigin = () => S.kind === "walk" ? [S.f * 48, S.d * 48] : [(S.mood % 4) * 72, ((S.mood / 4) | 0) * 72];
  const sheetW = () => CAST.KINDS[S.kind].w, sheetH = () => CAST.KINDS[S.kind].h;
  function thumbCanvas(rgba, w, h, cssW) { const c = A.rgbaToCanvas(rgba, w, h); if (cssW) c.style.width = cssW + "px"; return c; }
  function crop(rgba, sw, x0, y0, w, h) {
    const out = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) out.set(rgba.subarray(((y0 + y) * sw + x0) * 4, ((y0 + y) * sw + x0 + w) * 4), y * w * 4);
    return out;
  }
  function changed(what) {
    save();
    if (what !== "pixels") { renderTiles(); renderColors(); }
    renderCast(); renderEditor(); renderNav(); renderPreview();
  }

  /* ---------- cast list ---------- */
  function renderCast() {
    const box = $("#castList"); box.innerHTML = "";
    S.cast.forEach((c, i) => {
      const img = crop(CAST.compose(c, "walk"), 144, 48, 0, 48, 48);
      box.append(el("button", { class: i === S.cur ? "on" : "", title: c.name, onclick: () => { S.cur = i; S.undo = []; S.redo = []; changed(); } },
        thumbCanvas(img, 48, 48), el("span", {}, c.name)));
    });
    $("#charName").value = ch().name;
  }

  /* ---------- template tiles ---------- */
  function renderTiles() {
    const cat = AD.sprite.catalog(), tabs = $("#partTabs"); tabs.innerHTML = "";
    for (const [k, v] of Object.entries(cat)) {
      const lock = el("span", { class: "lock" + (S.locks[k] ? " locked" : ""), title: S.locks[k] ? "Locked: Roll keeps it" : "Lock so Roll keeps it",
        onclick: e => { e.stopPropagation(); S.locks[k] = !S.locks[k]; renderTiles(); } }, S.locks[k] ? "🔒" : "🔓");
      tabs.append(el("button", { class: S.tab === k ? "on" : "", onclick: () => { S.tab = k; renderTiles(); } }, v.label, lock));
    }
    if (S.kind === "face") tabs.append(el("button", { class: S.tab === "expr" ? "on" : "", title: "Pick a mood and shape its expression", onclick: () => { S.tab = "expr"; renderTiles(); } }, "Expressions ✦"));
    tabs.append(el("button", { title: "Lock colours so Roll keeps them", onclick: () => { S.locks.colors = !S.locks.colors; renderTiles(); } },
      "Colours", el("span", { class: "lock" + (S.locks.colors ? " locked" : "") }, S.locks.colors ? "🔒" : "🔓")));
    const grid = $("#partGrid"); grid.innerHTML = "";
    const c = ch(), useFace = S.kind === "face" || S.tab === "eyes";
    if (S.tab === "expr" && S.kind !== "face") S.tab = "hair";
    renderExpr(); grid.classList.toggle("moods", S.tab === "expr");
    if (S.tab === "expr") {
      AD.face.MOODS.forEach((m, i) => grid.append(el("button", { class: "tile mood" + (i === S.mood ? " on" : ""), title: m.how,
        onclick: () => { S.mood = i; $("#moodSel").value = i; renderTiles(); renderEditor(); renderNav(); renderPreview(); } },
        thumbCanvas(AD.face.renderFaceRGBA(c.params, c.colors, m.id, c.expr), 72, 72), el("span", {}, `${i + 1} ${m.label}`))));
    }
    else for (const [id, label] of Object.entries(cat[S.tab].items)) {
      const params = Object.assign({}, c.params, { [S.tab]: id });
      let cv;
      if (useFace) cv = thumbCanvas(AD.face.renderFaceRGBA(params, c.colors, S.kind === "face" ? AD.face.MOODS[S.mood].id : "neutral", c.expr), 72, 72);
      else cv = thumbCanvas(AD.raster.colorize(AD.sprite.renderFrame(params, 0, 1), c.colors, { outline: params.outline, strength: params.shading }), 48, 48);
      grid.append(el("button", { class: "tile" + (c.params[S.tab] === id ? " on" : ""), title: label,
        onclick: () => { c.params[S.tab] = id; changed(); } }, cv, el("span", {}, label)));
    }
    const ex = $("#extras"); ex.innerHTML = "";
    for (const [k, label] of Object.entries(AD.sprite.TOGGLES))
      ex.append(el("button", { class: c.params[k] ? "on" : "", onclick: () => { c.params[k] = !c.params[k]; changed(); } }, label));
    ex.append(el("button", { title: "Lock extras so Roll keeps them", onclick: () => { S.locks.extras = !S.locks.extras; renderTiles(); } },
      "Extras", el("span", { class: "lock" + (S.locks.extras ? " locked" : "") }, S.locks.extras ? "🔒" : "🔓")));
  }

  /* ---------- expression editor (per character, per mood) ---------- */
  function renderExpr() {
    const box = $("#exprBox"); box.innerHTML = "";
    if (S.kind !== "face" || S.tab !== "expr") return;
    const c = ch(), m = AD.face.MOODS[S.mood], e = AD.face.exprFor(m.id, c.expr), tweaked = !!(c.expr && c.expr[m.id]);
    const set = (k, v, full) => { c.expr = c.expr || {}; c.expr[m.id] = Object.assign(AD.face.exprFor(m.id, c.expr), { [k]: v }); if (full) changed(); else exprRefresh(); };
    const rng = (label, get, put, min, max, step, title) => {
      const v = el("span", { class: "v" }, (+get()).toFixed(step < 1 ? 1 : 0)), inp = el("input", { type: "range", min, max, step, value: get(), title: title || "" });
      inp.addEventListener("input", () => { put(+inp.value); v.textContent = (+inp.value).toFixed(step < 1 ? 1 : 0); });
      return el("div", { class: "xrow" }, el("span", {}, label), inp, v);
    };
    const pair = (k, i) => () => (e[k] || e.brow)[i];
    const putPair = (k, i) => v => { const a = (e[k] || e.brow).slice(); a[i] = v; e[k] = a; set(k, a); };
    const look = i => () => (e.look || [0, 0])[i], putLook = i => v => { const a = (e.look || [0, 0]).slice(); a[i] = v; e.look = a; set("look", a); };
    const sel = (label, val, opts, put) => { const s = el("select", {}, Object.entries(opts).map(([k, n]) => el("option", { value: k }, n))); s.value = val; s.onchange = () => put(s.value); return el("div", { class: "xrow" }, el("span", {}, label), s, el("span")); };
    box.append(el("h4", {}, `Mood ${S.mood + 1}: ${m.label}` + (tweaked ? " (tweaked)" : "")),
      el("div", { class: "how" }, m.how), el("div", { class: "words" }, "StoryWeave words: " + m.words.join(", ")),
      el("div", { class: "words" }, `In the game: ${S.mood < 8 ? "Name.png" : "Name_2.png"}, face ${S.mood % 8 + 1} of 8`),
      el("div", { class: "xsec" }, "Eyes"),
      sel("Shape", e.closed || "", { "": "Open", happy: "Closed, smiling arch", rest: "Closed, resting" }, v => set("closed", v || null, true)),
      rng("Opening", () => e.open, v => set("open", v), 0.2, 1.4, 0.05, "How wide the lids open"),
      rng("Outer corners", () => e.tilt, v => set("tilt", v), -1, 1, 0.05, "Up = sharp and cross, down = soft and sad"),
      rng("Look across", look(0), putLook(0), -3, 3, 0.5), rng("Look up/down", look(1), putLook(1), -2, 2, 0.5),
      el("div", { class: "chips toggles" }, el("button", { class: e.wink ? "on" : "", onclick: () => set("wink", e.wink ? null : "happy", true) }, "Wink (right eye)")),
      el("div", { class: "xsec" }, "Brows"),
      rng("Inner ends", pair("brow", 0), putPair("brow", 0), -3, 4, 0.5, "Up = worried or sad, down = cross"),
      rng("Outer ends", pair("brow", 1), putPair("brow", 1), -3, 4, 0.5),
      el("div", { class: "chips toggles" }, el("button", { class: e.browR ? "on" : "", onclick: () => set("browR", e.browR ? null : e.brow.slice(), true) }, "Right brow different")),
      e.browR ? rng("Right inner", pair("browR", 0), putPair("browR", 0), -3, 4, 0.5) : "",
      e.browR ? rng("Right outer", pair("browR", 1), putPair("browR", 1), -3, 4, 0.5) : "",
      el("div", { class: "xsec" }, "Mouth and extras"),
      sel("Mouth", e.mouth, AD.face.MOUTHS, v => set("mouth", v, true)),
      el("div", { class: "chips toggles" }, [["blush", "Blush"], ["tear", "Tear"], ["tears", "Tears"], ["sweat", "Sweat drop"], ["sparkle", "Sparkle"], ["puff", "Puffed cheeks"]]
        .map(([k, n]) => el("button", { class: e[k] ? "on" : "", onclick: () => set(k, !e[k], true) }, n))),
      el("div", { class: "row wrap" },
        el("button", { class: "btn small", disabled: !tweaked, onclick: () => { delete c.expr[m.id]; changed(); } }, "Back to the template"),
        el("button", { class: "btn small ghost", title: "Use this character's version of this mood for everyone in the cast", onclick: () => { S.cast.forEach(o => { if (o !== c) { o.expr = o.expr || {}; o.expr[m.id] = Object.assign({}, e); } }); changed(); A.toast(`${m.label} copied to the whole cast`); } }, "Give it to the whole cast")));
  }
  let exprTimer = 0;
  function exprRefresh() { save(); clearTimeout(exprTimer); exprTimer = setTimeout(() => { renderEditor(); renderNav(); renderPreview(); const keep = document.activeElement; renderTilesKeepFocus(keep); }, 80); }
  function renderTilesKeepFocus() {
    // redraw tile pictures without rebuilding the editor (keeps the slider being dragged)
    const c = ch(), tiles = document.querySelectorAll("#partGrid .tile.mood canvas");
    tiles.forEach((cv, i) => cv.getContext("2d").putImageData(new ImageData(AD.face.renderFaceRGBA(c.params, c.colors, AD.face.MOODS[i].id, c.expr), 72, 72), 0, 0));
    const h = document.querySelector("#exprBox h4"); if (h) h.textContent = `Mood ${S.mood + 1}: ${AD.face.MOODS[S.mood].label} (tweaked)`;
  }

  /* ---------- colours ---------- */
  function suggestions(key, colors) {
    const h = C.harmonies(colors.clothA).flatMap(x => x.colors);
    return { skin: C.SKIN, hair: C.HAIR, eyes: C.EYES, clothA: C.SETS.map(s => s.A), clothB: [...C.harmonies(colors.clothA).flatMap(x => x.colors), ...C.SETS.slice(0, 4).map(s => s.B)],
      clothC: [...h.slice(0, 6), ...C.METAL.slice(0, 3)], leather: C.LEATHER, metal: C.METAL, outline: ["#2A2233", "#1C2647", "#3A2E2A", "#24302A", "#000000"] }[key] || [];
  }
  function renderColors() {
    const c = ch(), box = $("#colorRows"); box.innerHTML = "";
    for (const [k, label] of COLOR_KEYS) {
      const inp = el("input", { type: "color", value: c.colors[k].toLowerCase(), title: label });
      inp.addEventListener("input", () => { c.colors[k] = inp.value.toUpperCase(); quickColorRefresh(); });
      inp.addEventListener("change", () => changed());
      const ramp = el("div", { class: "ramp", title: "Shadow, shadow, base, light" }, (k === "outline" ? [c.colors.outline] : C.ramp(c.colors[k], c.params.shading)).map(h => el("i", { style: `background:${h}` })));
      const sugg = el("div", { class: "sugg" }, suggestions(k, c.colors).map(h => el("button", { style: `background:${h}`, title: h, onclick: () => { c.colors[k] = C.normHex(h); changed(); } })));
      box.append(el("div", { class: "crow" }, el("span", {}, label), inp, ramp, sugg));
    }
    const sel = $("#setSel"); sel.innerHTML = "";
    sel.append(el("option", { value: "" }, "Outfit sets…"), ...C.SETS.map((s, i) => el("option", { value: i }, s.name)));
    const notes = C.readability(c.colors), nb = $("#readNotes"); nb.innerHTML = "";
    notes.forEach(n => nb.append(el("div", { class: "note" }, n.text)));
    document.querySelectorAll("#outlineSeg button").forEach(b => b.classList.toggle("on", b.dataset.o === c.params.outline));
    $("#shadeRange").value = c.params.shading;
    renderPxPalette();
  }
  let qcTimer = 0;
  function quickColorRefresh() { clearTimeout(qcTimer); qcTimer = setTimeout(() => { renderEditor(); renderPreview(); renderNav(); }, 60); }

  function renderPxPalette() {
    const c = ch(), box = $("#pxPalette"); box.innerHTML = "";
    const R = AD.raster.ramps(c.colors, c.params.shading), M = AD.raster.M;
    for (const [m, label] of [[M.SKIN, "skin"], [M.HAIR, "hair"], [M.A, "main cloth"], [M.B, "second cloth"], [M.C, "trim"], [M.LEATHER, "leather"], [M.METAL, "metal"], [M.IRIS, "eyes"]]) {
      box.append(el("span", { class: "lab" }, label));
      R[m].forEach(h => box.append(el("button", { style: `background:${h}`, title: h, class: h.toUpperCase() === S.color.toUpperCase() ? "on" : "", onclick: () => setColor(h) })));
    }
    box.append(el("span", { class: "lab" }, "line and white"));
    [c.colors.outline, "#FFFFFF", "#EEF0F6", "#000000"].forEach(h => box.append(el("button", { style: `background:${h}`, title: h, onclick: () => setColor(h) })));
  }
  function setColor(h) { S.color = C.normHex(h); $("#pxColor").value = S.color.toLowerCase(); $("#pxHex").textContent = S.color; renderPxPalette(); }

  /* ---------- pixel editor ---------- */
  function renderEditor() {
    const cv = $("#pxCanvas"), z = ZOOM[S.kind], n = CELL[S.kind], g = cv.getContext("2d");
    if (cv.width !== n * z) { cv.width = cv.height = n * z; }
    g.imageSmoothingEnabled = false; g.clearRect(0, 0, cv.width, cv.height);
    const full = CAST.compose(ch(), S.kind), [ox, oy] = cellOrigin();
    if ($("#optOnion").checked && S.kind === "walk") {
      const nf = S.f === 1 ? 0 : 1, on = A.rgbaToCanvas(crop(full, 144, nf * 48, S.d * 48, 48, 48), 48, 48);
      g.globalAlpha = 0.22; g.drawImage(on, 0, 0, cv.width, cv.height); g.globalAlpha = 1;
    }
    g.drawImage(A.rgbaToCanvas(crop(full, sheetW(), ox, oy, n, n), n, n), 0, 0, cv.width, cv.height);
    if (S.line) { g.fillStyle = S.color; for (const [x, y] of lineCells(S.line.a, S.line.b)) g.fillRect(x * z, y * z, z, z); }
    if ($("#optGrid").checked) {
      g.strokeStyle = "rgba(35,48,90,.10)"; g.lineWidth = 1; g.beginPath();
      for (let i = 1; i < n; i++) { g.moveTo(i * z + 0.5, 0); g.lineTo(i * z + 0.5, cv.height); g.moveTo(0, i * z + 0.5); g.lineTo(cv.width, i * z + 0.5); }
      g.stroke();
      g.strokeStyle = "rgba(176,58,46,.28)"; g.beginPath(); g.moveTo(n / 2 * z + 0.5, 0); g.lineTo(n / 2 * z + 0.5, cv.height); g.stroke();
    }
    if (S.hover) { g.strokeStyle = "rgba(35,48,90,.8)"; g.strokeRect(S.hover[0] * z + 0.5, S.hover[1] * z + 0.5, z - 1, z - 1); }
    const mirrorOk = S.kind === "face" || S.d === 0 || S.d === 3;
    $("#optMirror").disabled = !mirrorOk;
    $("#optAllWrap").classList.toggle("hidden", S.kind !== "walk"); $("#optOnionWrap").classList.toggle("hidden", S.kind !== "walk");
    $("#optBase").checked = ch().base[S.kind] !== false;
    document.querySelectorAll("#sheetKind button").forEach(b => b.classList.toggle("on", b.dataset.kind === S.kind));
    document.querySelectorAll("#pxTools button").forEach(b => b.classList.toggle("on", b.dataset.tool === S.tool));
  }
  function renderNav() {
    const box = $("#frameNav"); box.innerHTML = "";
    const full = CAST.compose(ch(), S.kind), w = sheetW(), h = sheetH(), s = S.kind === "walk" ? 3 : 2;
    const cv = document.createElement("canvas"); cv.width = w * s; cv.height = h * s;
    cv.style.width = "216px";
    const g = cv.getContext("2d"); g.imageSmoothingEnabled = false; g.drawImage(A.rgbaToCanvas(full, w, h), 0, 0, w * s, h * s);
    const n = CELL[S.kind], [ox, oy] = cellOrigin();
    g.strokeStyle = "rgba(35,48,90,.15)";
    for (let x = n; x < w; x += n) { g.beginPath(); g.moveTo(x * s + 0.5, 0); g.lineTo(x * s + 0.5, h * s); g.stroke(); }
    for (let y = n; y < h; y += n) { g.beginPath(); g.moveTo(0, y * s + 0.5); g.lineTo(w * s, y * s + 0.5); g.stroke(); }
    g.strokeStyle = "#D99A1E"; g.lineWidth = 3; g.strokeRect(ox * s + 1.5, oy * s + 1.5, n * s - 3, n * s - 3);
    cv.addEventListener("click", e => {
      const r = cv.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * w / n), y = Math.floor((e.clientY - r.top) / r.height * h / n);
      if (S.kind === "walk") { S.f = x; S.d = y; } else { S.mood = y * 4 + x; $("#moodSel").value = S.mood; if (S.tab === "expr") renderTiles(); }
      renderEditor(); renderNav(); renderPreview();
    });
    const label = S.kind === "walk" ? `${["Down", "Left", "Right", "Up"][S.d]} · ${["step A", "standing", "step B"][S.f]}` : `Mood ${S.mood + 1}: ${AD.face.MOODS[S.mood].label} · ${S.mood < 8 ? "sheet 1" : "sheet 2"}`;
    box.append(el("div", { class: "mini-title" }, label), cv);
  }

  function lineCells(a, b) {
    const out = []; let [x0, y0] = a; const [x1, y1] = b;
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let err = dx + dy;
    for (;;) { out.push([x0, y0]); if (x0 === x1 && y0 === y1) break; const e2 = 2 * err; if (e2 >= dy) { err += dy; x0 += sx; } if (e2 <= dx) { err += dx; y0 += sy; } }
    return out;
  }
  function pushUndo() { S.undo.push({ kind: S.kind, id: ch().id, data: ch().touch[S.kind].slice() }); if (S.undo.length > 60) S.undo.shift(); S.redo = []; }
  function undo(redo) {
    const from = redo ? S.redo : S.undo, to = redo ? S.undo : S.redo, step = from.pop(); if (!step) return;
    const c = S.cast.find(x => x.id === step.id); if (!c) return;
    to.push({ kind: step.kind, id: step.id, data: c.touch[step.kind].slice() }); c.touch[step.kind].set(step.data);
    changed("pixels");
  }
  /* Apply a cell-space pixel action with mirror and all-frames options. */
  function targets(x, y) {
    const n = CELL[S.kind], [ox, oy] = cellOrigin(), out = [[ox + x, oy + y]];
    const mirror = $("#optMirror").checked && (S.kind === "face" || S.d === 0 || S.d === 3);
    if (mirror && n - 1 - x !== x) out.push([ox + n - 1 - x, oy + y]);
    if (S.kind === "walk" && $("#optAll").checked) for (const f of [0, 1, 2]) if (f !== S.f) out.slice(0, mirror ? 2 : 1).forEach(([px, py]) => out.push([px - ox + f * 48, py]));
    return out;
  }
  function paintCell(x, y, mode) {
    const t = ch().touch[S.kind], w = sheetW(), [r, g, b] = C.hexToRgb(S.color);
    for (const [px, py] of targets(x, y)) {
      const i = (py * w + px) * 4;
      if (mode === "pencil") { t[i] = r; t[i + 1] = g; t[i + 2] = b; t[i + 3] = 255; }
      else if (mode === "eraser") { t[i] = t[i + 1] = t[i + 2] = 0; t[i + 3] = CAST.ERASE; }
      else if (mode === "restore") { t[i] = t[i + 1] = t[i + 2] = t[i + 3] = 0; }
    }
  }
  function floodFill(x, y) {
    const n = CELL[S.kind], [ox, oy] = cellOrigin(), w = sheetW(), full = CAST.compose(ch(), S.kind);
    const at = (cx, cy) => { const i = ((oy + cy) * w + ox + cx) * 4; return full[i + 3] ? (full[i] << 16 | full[i + 1] << 8 | full[i + 2]) : -1; };
    const want = at(x, y), seen = new Uint8Array(n * n), stack = [[x, y]];
    while (stack.length) {
      const [cx, cy] = stack.pop(); if (cx < 0 || cy < 0 || cx >= n || cy >= n || seen[cy * n + cx] || at(cx, cy) !== want) continue;
      seen[cy * n + cx] = 1; paintCell(cx, cy, "pencil");
      stack.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
    }
  }
  function cellFromEvent(e) {
    const cv = $("#pxCanvas"), r = cv.getBoundingClientRect(), n = CELL[S.kind];
    const x = Math.floor((e.clientX - r.left) / r.width * n), y = Math.floor((e.clientY - r.top) / r.height * n);
    return x >= 0 && y >= 0 && x < n && y < n ? [x, y] : null;
  }
  function bindEditor() {
    const cv = $("#pxCanvas"); let down = false, last = null;
    cv.addEventListener("pointerdown", e => {
      const p = cellFromEvent(e); if (!p) return; cv.setPointerCapture(e.pointerId);
      const tool = e.button === 2 ? "eraser" : S.tool;
      if (tool === "picker") { const full = CAST.compose(ch(), S.kind), [ox, oy] = cellOrigin(), i = ((oy + p[1]) * sheetW() + ox + p[0]) * 4;
        if (full[i + 3]) { setColor(C.rgbToHex([full[i], full[i + 1], full[i + 2]])); S.tool = "pencil"; renderEditor(); } return; }
      pushUndo();
      if (tool === "fill") { floodFill(p[0], p[1]); changed("pixels"); return; }
      if (tool === "line") { S.line = { a: p, b: p }; down = true; renderEditor(); return; }
      down = tool; last = p; paintCell(p[0], p[1], tool); renderEditor();
    });
    cv.addEventListener("pointermove", e => {
      const p = cellFromEvent(e); S.hover = p;
      if (S.line && p) S.line.b = p;
      else if (down && p && last) { for (const [x, y] of lineCells(last, p)) paintCell(x, y, down); last = p; }
      renderEditor();
    });
    const up = () => {
      if (S.line) { for (const [x, y] of lineCells(S.line.a, S.line.b)) paintCell(x, y, "pencil"); S.line = null; }
      if (down) { down = false; last = null; changed("pixels"); }
    };
    cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
    cv.addEventListener("pointerleave", () => { S.hover = null; renderEditor(); });
    cv.addEventListener("contextmenu", e => e.preventDefault());
  }

  /* ---------- previews ---------- */
  let animT = 0, animF = 0;
  function renderPreview() {
    const full = CAST.compose(ch(), "walk"), cv = $("#walkPrev"), g = cv.getContext("2d"); g.imageSmoothingEnabled = false;
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 2 ? "#B9C99A" : "#C6D4A6"; g.fillRect(x * 48, y * 48, 48, 48); }
    const seq = [0, 1, 2, 1][animF % 4];
    g.drawImage(A.rgbaToCanvas(crop(full, 144, seq * 48, S.prevDir * 48, 48, 48), 48, 48), 24, 24, 144, 144);
    const fc = $("#facePrev"), fg = fc.getContext("2d"); fg.imageSmoothingEnabled = false; fg.clearRect(0, 0, 144, 144);
    const ff = CAST.compose(ch(), "face"), m = +$("#moodSel").value || 0;
    fg.drawImage(A.rgbaToCanvas(crop(ff, 288, (m % 4) * 72, ((m / 4) | 0) * 72, 72, 72), 72, 72), 0, 0, 144, 144);
  }
  function tick(t) { if (t - animT > 190) { animT = t; animF++; if (document.getElementById("maker").classList.contains("on")) renderPreview(); } requestAnimationFrame(tick); }

  /* ---------- exports ---------- */
  async function buildSheet() {
    const res = await A.dialog("Build an 8-slot sheet", body => {
      const kind = el("select", {}, el("option", { value: "walk" }, "Walk sheet, 576 x 384 (img/characters)"), el("option", { value: "face" }, "Face sheet, 576 x 288 (img/faces)"));
      const name = el("input", { value: "Actor_Cast", spellcheck: "false" });
      body.append(el("p", { class: "hint" }, "Pick who goes in each slot. Slot numbers match MV's character index (1 = top left, 5 = bottom left)."),
        el("div", { class: "row" }, kind, el("label", { class: "field" }, el("span", {}, "File name"), name)));
      const slots = el("div", { class: "slots" }), rows = [];
      for (let i = 0; i < 8; i++) {
        const who = el("select", {}, el("option", { value: "" }, "(empty)"), ...S.cast.map((c, j) => el("option", { value: j, selected: j === i }, c.name)));
        const mood = el("select", {}, ...AD.face.MOODS.map(m => el("option", { value: m.id }, m.label)));
        rows.push({ who, mood }); slots.append(el("label", {}, `Slot ${i + 1}`, who, mood));
      }
      const sync = () => rows.forEach(r => r.mood.classList.toggle("hidden", kind.value !== "face")); kind.addEventListener("change", sync); sync();
      body.append(slots);
      return { kind, name, rows };
    }, [["Cancel", ""], ["Download", "ok"]]);
    if (res.value !== "ok") return;
    const { kind, name, rows } = res.ctx;
    const img = CAST.eightSheet(rows.map(r => r.who.value === "" ? null : { ch: S.cast[+r.who.value], mood: r.mood.value }), kind.value);
    A.downloadRGBA(img, CAST.safeName(name.value) + ".png");
  }
  async function importPng() {
    const f = await A.pickFile("image/png"); if (!f) return;
    try {
      const img = A.imageToRGBA(await A.readImage(f)); let slot = 0;
      if (img.w === 576 && img.h === 384) {
        const r = await A.dialog("Which character?", body => { const s = el("select", {}, ...[...Array(8)].map((_, i) => el("option", { value: i }, `Slot ${i + 1}`))); body.append(el("p", { class: "hint" }, "This sheet holds eight characters."), s); return s; }, [["Cancel", ""], ["Open", "ok"]]);
        if (r.value !== "ok") return; slot = +r.ctx.value;
      }
      const c = CAST.create(f.name.replace(/\.png$/i, "").replace(/^\$/, ""));
      CAST.importWalk(c, img.data, img.w, img.h, slot);
      c.base.walk = false;
      S.cast.push(c); S.cur = S.cast.length - 1; S.kind = "walk"; changed();
      A.toast("Opened as touch-ups. The template base is hidden; turn it on to draw over a template.");
    } catch (e) { A.toast(e.message, 5000); }
  }

  /* ---------- wiring ---------- */
  function bind() {
    $("#castAdd").onclick = () => { S.cast.push(CAST.create("Character " + (S.cast.length + 1), AD.sprite.roll(Date.now() & 0xffff))); S.cur = S.cast.length - 1; changed(); };
    $("#castDup").onclick = () => { S.cast.splice(S.cur + 1, 0, CAST.clone(ch())); S.cur++; changed(); };
    $("#castDel").onclick = async () => {
      if (S.cast.length < 2) return A.toast("Keep at least one character.");
      const r = await A.dialog(`Remove ${ch().name}?`, b => b.append(el("p", {}, "Their touch-ups go too. Save the cast to a file first if you might want them back.")), [["Keep", ""], ["Remove", "ok"]]);
      if (r.value === "ok") { S.cast.splice(S.cur, 1); S.cur = Math.max(0, S.cur - 1); changed(); }
    };
    $("#charName").addEventListener("input", e => { ch().name = e.target.value; save(); renderCast(); $("#charName").focus(); });
    $("#rollBtn").onclick = () => { const r = AD.sprite.roll((Math.random() * 1e9) | 0, S.locks, ch()); ch().params = r.params; ch().colors = r.colors; changed(); };
    document.querySelectorAll("#sheetKind button").forEach(b => b.onclick = () => { S.kind = b.dataset.kind; if (S.kind === "face") S.tab = "expr"; changed(); });
    document.querySelectorAll("#pxTools button").forEach(b => b.onclick = () => { S.tool = b.dataset.tool; renderEditor(); });
    ["#optOnion", "#optGrid"].forEach(s => $(s).addEventListener("change", renderEditor));
    $("#optBase").addEventListener("change", e => { ch().base[S.kind] = e.target.checked; changed("pixels"); });
    $("#pxColor").addEventListener("input", e => setColor(e.target.value));
    $("#clearFrame").onclick = () => { pushUndo(); const t = ch().touch[S.kind], w = sheetW(), n = CELL[S.kind], [ox, oy] = cellOrigin();
      for (let y = 0; y < n; y++) t.fill(0, ((oy + y) * w + ox) * 4, ((oy + y) * w + ox + n) * 4); changed("pixels"); };
    $("#clearAll").onclick = () => { pushUndo(); ch().touch[S.kind].fill(0); ch().base[S.kind] = true; changed("pixels"); };
    $("#freezeBtn").onclick = () => { pushUndo(); CAST.freeze(ch(), S.kind); changed("pixels"); A.toast("Frozen: this sheet now ignores template changes. Clear sheet to undo it."); };
    document.querySelectorAll("#prevDir button").forEach(b => b.onclick = () => { S.prevDir = +b.dataset.d; document.querySelectorAll("#prevDir button").forEach(x => x.classList.toggle("on", x === b)); renderPreview(); });
    const ms = $("#moodSel"); AD.face.MOODS.forEach((m, i) => ms.append(el("option", { value: i }, `${i + 1}. ${m.label}`)));
    ms.addEventListener("change", () => { S.mood = +ms.value; if (S.kind === "face") { renderEditor(); renderNav(); renderTiles(); } renderPreview(); });
    $("#setSel").addEventListener("change", e => { const s = C.SETS[+e.target.value]; if (!s) return; Object.assign(ch().colors, { clothA: s.A, clothB: s.B, clothC: s.C, leather: s.leather, metal: s.metal }); changed(); });
    document.querySelectorAll("#outlineSeg button").forEach(b => b.onclick = () => { ch().params.outline = b.dataset.o; changed(); });
    $("#shadeRange").addEventListener("change", e => { ch().params.shading = +e.target.value; changed(); });
    $("#expSingle").onclick = () => A.downloadRGBA(CAST.walkSheet(ch()), "$" + CAST.safeName(ch().name) + ".png");
    $("#expFaces").onclick = () => A.downloadRGBA(CAST.faceSheet(ch(), 0), CAST.safeName(ch().name) + ".png");
    $("#expFaces2").onclick = () => A.downloadRGBA(CAST.faceSheet(ch(), 1), CAST.safeName(ch().name) + "_2.png");
    $("#expSheet").onclick = buildSheet;
    $("#impSheet").onclick = importPng;
    document.addEventListener("keydown", e => {
      if (!$("#maker").classList.contains("on") || e.target.matches("input,select,textarea")) return;
      const k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && k === "z") { e.preventDefault(); undo(e.shiftKey); return; }
      if ((e.ctrlKey || e.metaKey) && k === "y") { e.preventDefault(); undo(true); return; }
      const tools = { b: "pencil", e: "eraser", g: "fill", l: "line", i: "picker" };
      if (tools[k]) { S.tool = tools[k]; renderEditor(); }
      if (S.kind === "walk" && e.key.startsWith("Arrow")) {
        e.preventDefault();
        if (e.key === "ArrowLeft") S.f = (S.f + 2) % 3; if (e.key === "ArrowRight") S.f = (S.f + 1) % 3;
        if (e.key === "ArrowUp") S.d = (S.d + 3) % 4; if (e.key === "ArrowDown") S.d = (S.d + 1) % 4;
        renderEditor(); renderNav();
      }
    });
  }
  function filebar(fb) {
    fb.append(el("span", { class: "saved" }, "Saved in this browser"),
      el("button", { class: "btn small", onclick: async () => {
        const r = await A.dialog("Start a new cast?", b => b.append(el("p", {}, "The current cast leaves this browser. Save it to a file first if you want to keep it.")), [["Cancel", ""], ["New cast", "ok"]]);
        if (r.value === "ok") { S.cast = [CAST.create("Hero", AD.sprite.roll(7))]; S.cur = 0; changed(); }
      } }, "New cast"),
      el("button", { class: "btn small", onclick: async () => {
        const f = await A.pickFile(".json,application/json"); if (!f) return;
        try { S.cast = CAST.deserialize(await f.text()); S.cur = 0; changed(); A.toast(`Opened ${f.name}`); } catch (e) { A.toast(e.message, 5000); }
      } }, "Open cast…"),
      el("button", { class: "btn small", onclick: () => A.downloadText(CAST.serialize(S.cast), "artdesk-cast.json") }, "Save cast"));
  }

  load(); bind(); bindEditor(); setColor(S.color);
  changed(); requestAnimationFrame(tick);
  A.registerRoom("maker", { filebar, shown: () => renderEditor() });
  AD.maker = { state: S, changed };
})();
