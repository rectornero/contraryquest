/* TZERØ Art Desk · Parts doll page: draw parts by hand on the 48 x 72 frame, dress dolls from them, export MV sheets.
   The page never draws a body part itself: it only stacks, recolours, mirrors, copies step frames and exports. */
(function () {
  const AD = window.AD, A = AD.app, { $, el } = A;
  const C = AD.color, P = AD.parts, RM = AD.raster.M;
  const { FW, FH, SW, SH } = P;
  const Z = 8; // editor zoom: 48 x 72 -> 384 x 576
  const KEY = "parts.kit.v1";
  const COLOR_KEYS = [["skin", "Skin"], ["hair", "Hair"], ["eyes", "Eyes"], ["clothA", "Main cloth"], ["clothB", "Second cloth"],
    ["clothC", "Trim"], ["leather", "Leather"], ["metal", "Metal"], ["outline", "Line"]];
  const SLOTS = [[RM.SKIN, "skin"], [RM.HAIR, "hair"], [RM.IRIS, "eyes"], [RM.EYEW, "eye white"], [RM.A, "main cloth"], [RM.B, "second cloth"],
    [RM.C, "trim"], [RM.LEATHER, "leather"], [RM.METAL, "metal"], [RM.DARK, "line"]];

  const S = { kit: P.createKit(), mode: "parts", part: null, doll: null, row: 0, col: 1, tool: "pencil", paint: { m: RM.DARK, s: 0 },
    ghost: "body", undo: [], redo: [], line: null, hover: null, prevDir: 0, ref: null, mapPic: null, cmpPic: null, cmpIdx: 0, loaded: false };
  const kit = () => S.kit;
  const part = () => kit().parts.find(p => p.id === S.part) || kit().parts[0];
  const doll = () => kit().dolls.find(d => d.id === S.doll) || kit().dolls[0];
  const bodyPart = () => kit().parts.find(p => p.layer === "body");

  /* ---------- load / save ---------- */
  async function load() {
    try { const t = await A.idb.get(KEY); if (t) S.kit = P.deserialize(t); } catch (e) { console.warn(e); A.toast("The saved kit could not be opened; starting a new one."); }
    S.part = kit().parts[0] && kit().parts[0].id; S.doll = kit().dolls[0] && kit().dolls[0].id; S.loaded = true;
    refreshAll();
  }
  let saveTimer = 0;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      A.idb.set(KEY, P.serialize(kit())).then(() => setSaved("Saved in this browser")).catch(() => setSaved("Not saved: use Save kit"));
    }, 600);
  }
  function setSaved(t) { if (!$("#doll").classList.contains("on")) return; const s = document.querySelector("#filebar .saved"); if (s) s.textContent = t; }

  /* ---------- small helpers ---------- */
  const cv = (rgba, w, h) => A.rgbaToCanvas(rgba, w, h);
  function pixCanvas(w, h, cssScale) { const c = document.createElement("canvas"); c.width = w; c.height = h; if (cssScale) { c.style.width = w * cssScale + "px"; c.style.height = h * cssScale + "px"; } return c; }
  function previewColors() { return S.mode === "dolls" ? doll().colors : kit().preview; }
  /* Everything under the part being drawn: nothing, the base body, or a doll without this part's layer. */
  function ghostParts() {
    const p = part();
    if (S.ghost === "none") return [];
    if (S.ghost === "body") { const b = bodyPart(); return b && b !== p ? [b] : []; }
    const d = kit().dolls.find(x => x.id === S.ghost); if (!d) return [];
    return P.dollParts(d, kit()).filter(q => q.id !== p.id && q.layer !== p.layer);
  }
  function ghostColors() { const d = kit().dolls.find(x => x.id === S.ghost); return d ? d.colors : kit().preview; }
  /* Under + part in the right order for a preview (ghost faint is for the editor only). */
  function previewSheet() {
    const p = part(), under = ghostParts();
    return { w: SW, h: SH, data: P.colorSheet(P.stack([...under, p], kit()), S.ghost !== "none" && S.ghost !== "body" ? ghostColors() : kit().preview) };
  }
  function partThumb(p, colors, under) {
    const c = pixCanvas(FW, FH); const g = c.getContext("2d");
    if (under && under.length) { g.globalAlpha = 0.28; g.drawImage(cv(P.frameOf({ w: SW, h: SH, data: P.colorSheet(P.stack(under, kit()), colors) }, 0, 1), FW, FH), 0, 0); g.globalAlpha = 1; }
    g.drawImage(cv(P.frameOf(P.renderPart(p, kit(), colors), 0, 1), FW, FH), 0, 0);
    return c;
  }

  /* ---------- left column ---------- */
  function renderLeft() {
    document.querySelectorAll("#dlMode button").forEach(b => b.classList.toggle("on", b.dataset.m === S.mode));
    $("#dlModeHint").textContent = S.mode === "parts"
      ? "Draw each part by hand once. Standing frames first: step frames and right-facing frames fill in by themselves until you draw them."
      : "Pick one part per layer and colour the doll. Every doll is made only of hand-drawn parts.";
    const box = $("#dlLeft"); box.innerHTML = "";
    if (S.mode === "parts") renderPartList(box); else renderDollList(box);
  }
  function renderPartList(box) {
    const body = bodyPart(), empty = [];
    for (const L of P.LAYERS) {
      const list = kit().parts.filter(p => p.layer === L.id);
      if (!list.length) { empty.push(L); continue; }
      const head = el("div", { class: "bhead layhead" }, el("h4", { title: L.hint }, L.label), el("span", { class: "grow" }),
        el("button", { class: "btn small ghost", title: `New ${L.label.toLowerCase()} part`, onclick: () => addPart(L.id) }, "+ part"));
      const tiles = el("div", { class: "ptiles" });
      for (const p of list) {
        const n = P.drawnCount(p);
        tiles.append(el("button", { class: "ptile" + (p.id === part().id ? " on" : ""), title: `${p.name}: ${n} of 12 frames drawn by hand`,
          onclick: () => { S.part = p.id; S.undo = []; S.redo = []; refreshAll(); } },
          partThumb(p, kit().preview, body && p !== body ? [body] : []), el("span", {}, p.name), p.learn ? el("small", { class: "learn", title: p.learn }, "learning") : el("small", {}, n ? `${n}/12 drawn` : "empty")));
      }
      box.append(head, tiles);
    }
    if (empty.length) box.append(el("div", { class: "mini-title addtitle" }, "Start a part on another layer"),
      el("div", { class: "chips" }, empty.map(L => el("button", { title: L.hint, onclick: () => addPart(L.id) }, "+ " + L.label))));
  }
  function addPart(layer) {
    const L = P.LAYER[layer], n = kit().parts.filter(p => p.layer === layer).length + 1;
    const p = P.createPart(layer === "body" ? (n > 1 ? `Base body ${n}` : "Base body") : `${L.label} ${n}`, layer);
    kit().parts.push(p); S.part = p.id; S.row = 0; S.col = 1; S.undo = []; S.redo = []; changed();
  }
  function renderDollList(box) {
    const d = doll();
    const list = el("div", { class: "cast" });
    kit().dolls.forEach(x => {
      const img = P.frameOf(P.renderDoll(x, kit()), 0, 1);
      const c = cv(img, FW, FH); c.style.width = "48px"; c.style.height = "72px";
      list.append(el("button", { class: "dollbtn" + (x.id === d.id ? " on" : ""), title: x.name, onclick: () => { S.doll = x.id; refreshAll(); } }, c, el("span", {}, x.name)));
    });
    const name = el("input", { value: d.name, maxlength: 40, spellcheck: "false" });
    name.addEventListener("input", () => { d.name = name.value; save(); });
    name.addEventListener("change", () => renderLeft());
    box.append(el("div", { class: "bhead" }, el("h3", {}, "Dolls"), el("span", { class: "grow" }),
      el("button", { class: "btn small", onclick: () => { const n = P.createDoll("Doll " + (kit().dolls.length + 1), kit()); kit().dolls.push(n); S.doll = n.id; changed(); } }, "+ New"),
      el("button", { class: "btn small ghost", onclick: () => { const n = P.createDoll(d.name + " copy"); n.pick = Object.assign({}, d.pick); n.colors = Object.assign({}, d.colors); n.outline = d.outline; n.shading = d.shading; kit().dolls.push(n); S.doll = n.id; changed(); } }, "Copy"),
      el("button", { class: "btn small ghost", onclick: removeDoll }, "Remove")),
      list, el("label", { class: "field" }, el("span", {}, "Name"), name),
      el("p", { class: "hint" }, "Name it like the file you want: Export makes $Name.png."));
    for (const L of P.LAYERS) {
      const parts = kit().parts.filter(p => p.layer === L.id);
      if (!parts.length) continue;
      const row = el("div", { class: "ptiles small" });
      const under = P.dollParts(d, kit()).filter(q => q.layer !== L.id && P.LAYER[q.layer].z < P.LAYER[L.id].z);
      row.append(el("button", { class: "ptile none" + (!d.pick[L.id] ? " on" : ""), title: "No " + L.label.toLowerCase(), onclick: () => { delete d.pick[L.id]; changed(); } }, el("b", {}, "—"), el("span", {}, "None")));
      for (const p of parts) row.append(el("button", { class: "ptile" + (d.pick[L.id] === p.id ? " on" : ""), title: p.name, onclick: () => { d.pick[L.id] = p.id; changed(); } },
        partThumb(p, d.colors, under), el("span", {}, p.name)));
      box.append(el("div", { class: "bhead layhead" }, el("h4", { title: L.hint }, L.label)), row);
    }
    if (kit().parts.every(p => !P.drawnCount(p))) box.append(el("p", { class: "note" }, "No part has any drawing yet. Start in Draw parts with the base body."));
  }
  async function removeDoll() {
    if (kit().dolls.length < 2) return A.toast("Keep at least one doll.");
    const r = await A.dialog(`Remove ${doll().name}?`, b => b.append(el("p", {}, "Only the doll goes: its parts stay in the kit.")), [["Keep", ""], ["Remove", "ok"]]);
    if (r.value === "ok") { kit().dolls = kit().dolls.filter(x => x.id !== doll().id); S.doll = kit().dolls[0].id; changed(); }
  }

  /* ---------- part editor ---------- */
  function renderEditor() {
    const c = $("#dlCanvas"), g = c.getContext("2d"), p = part(), k = kit();
    g.imageSmoothingEnabled = false; g.clearRect(0, 0, c.width, c.height);
    const under = ghostParts();
    if (under.length && $("#dlGhostOn").checked) {
      const gs = { w: SW, h: SH, data: P.colorSheet(P.stack(under, k), ghostColors()) };
      g.globalAlpha = 0.33; g.drawImage(cv(P.frameOf(gs, S.row, S.col), FW, FH), 0, 0, c.width, c.height); g.globalAlpha = 1;
    }
    const img = P.renderPart(p, k);
    if ($("#dlOnion").checked) {
      const nc = S.col === 1 ? 0 : 1;
      g.globalAlpha = 0.2; g.drawImage(cv(P.frameOf(img, S.row, nc), FW, FH), 0, 0, c.width, c.height); g.globalAlpha = 1;
    }
    const src = P.frameSource(p, S.row, S.col);
    g.globalAlpha = src === "drawn" ? 1 : 0.55;
    g.drawImage(cv(P.frameOf(img, S.row, S.col), FW, FH), 0, 0, c.width, c.height); g.globalAlpha = 1;
    if (S.line) { g.fillStyle = slotHex(S.paint); for (const [x, y] of lineCells(S.line.a, S.line.b)) g.fillRect(x * Z, y * Z, Z, Z); }
    if ($("#dlGrid").checked) {
      g.strokeStyle = "rgba(35,48,90,.09)"; g.lineWidth = 1; g.beginPath();
      for (let i = 1; i < FW; i++) { g.moveTo(i * Z + 0.5, 0); g.lineTo(i * Z + 0.5, c.height); }
      for (let i = 1; i < FH; i++) { g.moveTo(0, i * Z + 0.5); g.lineTo(c.width, i * Z + 0.5); }
      g.stroke();
    }
    if ($("#dlGuides").checked) {
      g.strokeStyle = "rgba(176,58,46,.35)"; g.beginPath(); g.moveTo(FW / 2 * Z + 0.5, 0); g.lineTo(FW / 2 * Z + 0.5, c.height); g.stroke();
      g.font = "11px 'Alegreya Sans',sans-serif"; g.textAlign = "right";
      for (const gl of P.guides(k.guide, k.stretch)) {
        g.strokeStyle = gl.label === "ground" ? "rgba(124,140,34,.75)" : "rgba(61,111,168,.45)"; g.setLineDash(gl.label === "ground" ? [] : [6, 4]);
        g.beginPath(); g.moveTo(0, gl.y * Z + 0.5); g.lineTo(c.width, gl.y * Z + 0.5); g.stroke(); g.setLineDash([]);
        g.fillStyle = "rgba(35,48,90,.7)"; g.fillText(gl.label, c.width - 4, gl.y * Z - 3);
      }
    }
    if (src !== "drawn") {
      g.fillStyle = "rgba(28,38,71,.78)"; g.fillRect(0, 0, c.width, 22);
      g.fillStyle = "#F4EEDF"; g.font = "13px 'Alegreya Sans',sans-serif"; g.textAlign = "left";
      g.fillText(src === "empty" ? "Empty frame: draw here" : src === "mirror" ? "Auto: mirrored from facing left. Drawing here makes it yours." : "Auto: copied from standing. Drawing here makes it yours.", 8, 15);
    }
    if (S.hover) { g.strokeStyle = "rgba(35,48,90,.85)"; g.strokeRect(S.hover[0] * Z + 0.5, S.hover[1] * Z + 0.5, Z - 1, Z - 1); }
    document.querySelectorAll("#dlTools button").forEach(b => b.classList.toggle("on", b.dataset.tool === S.tool));
    $("#dlMirror").disabled = !(S.row === 0 || S.row === 3);
    $("#dlRelease").disabled = src !== "drawn";
    $("#dlAdopt").disabled = src === "drawn";
  }
  function renderFrames() {
    const box = $("#dlFrames"), p = part(), img = P.renderPart(p, kit()), st = P.frameStatus(p);
    box.innerHTML = "";
    const grid = el("div", { class: "fgrid" });
    const badge = { drawn: ["✎", "Drawn by hand"], step: ["↻", "Auto: copied from standing"], mirror: ["⇋", "Auto: mirrored from facing left"], empty: ["·", "Empty"] };
    for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) {
      const s = st[r][c], t = cv(P.frameOf(img, r, c), FW, FH);
      grid.append(el("button", { class: "fcell " + s + (r === S.row && c === S.col ? " on" : ""), title: `${P.DIRS[r]} · ${P.STEPS[c]}: ${badge[s][1]}`,
        onclick: () => { S.row = r; S.col = c; renderEditor(); renderFrames(); } }, t, el("i", {}, badge[s][0])));
    }
    box.append(el("div", { class: "mini-title" }, `${cap(P.DIRS[S.row])} · ${P.STEPS[S.col]}`), grid,
      el("div", { class: "legend" }, "✎ drawn · ↻ from standing · ⇋ mirrored · · empty"));
  }
  const cap = s => s[0].toUpperCase() + s.slice(1);
  function slotHex(v) { if (!v || !v.m) return "#ffffff"; return AD.raster.ramps(kit().preview, 1)[v.m][v.s]; }
  function renderSlots() {
    const box = $("#dlSlots"); box.innerHTML = "";
    const R = AD.raster.ramps(kit().preview, 1);
    for (const [m, label] of SLOTS) {
      const shades = m === RM.DARK ? [0, 3] : m === RM.EYEW ? [1, 2, 3] : [0, 1, 2, 3];
      box.append(el("span", { class: "lab" }, label),
        el("span", { class: "shades" }, shades.map(s => el("button", { style: `background:${R[m][s]}`, title: `${label}, ${["deep shadow", "shadow", "base", "light"][s]}`,
          class: S.paint.m === m && S.paint.s === s ? "on" : "", onclick: () => { S.paint = { m, s }; if (S.tool === "eraser" || S.tool === "picker") S.tool = "pencil"; renderSlots(); renderEditor(); } }))));
    }
  }
  function renderHint() {
    const b = bodyPart(), h = $("#dlHint");
    if (!b || !P.drawnCount(b)) h.innerHTML = "<b>Start here:</b> pick <b>Base body</b> and draw the four standing frames (middle column). The guides show a 64 px person, about 3.5 heads, which fits under the 74 px doors.";
    else if (part().layer === "body") h.textContent = "Draw the legs in each step frame yourself: auto steps only move the standing frame, they can't walk for you.";
    else h.textContent = "The faint figure under the part is only a guide: it is never saved into this part.";
  }

  /* ---------- painting ---------- */
  function lineCells(a, b) {
    const out = []; let [x0, y0] = a; const [x1, y1] = b;
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let err = dx + dy;
    for (;;) { out.push([x0, y0]); if (x0 === x1 && y0 === y1) break; const e2 = 2 * err; if (e2 >= dy) { err += dy; x0 += sx; } if (e2 <= dx) { err += dx; y0 += sy; } }
    return out;
  }
  function snapshot(p) { return { id: p.id, mat: p.mat.slice(), sh: p.sh.slice(), own: p.own.slice() }; }
  function pushUndo() { S.undo.push(snapshot(part())); if (S.undo.length > 80) S.undo.shift(); S.redo = []; }
  function undo(redo) {
    const from = redo ? S.redo : S.undo, to = redo ? S.undo : S.redo, step = from.pop(); if (!step) return;
    const p = kit().parts.find(x => x.id === step.id); if (!p) return;
    to.push(snapshot(p)); p.mat.set(step.mat); p.sh.set(step.sh); p.own = step.own.slice(); p.rev++;
    changed("pixels");
  }
  function beginStroke() { pushUndo(); P.adopt(part(), kit(), S.row, S.col); }
  function paint(x, y, erase) {
    const p = part(), v = erase ? { m: 0, s: 0 } : S.paint;
    P.setPixel(p, S.row, S.col, x, y, v.m, v.s);
    if ($("#dlMirror").checked && (S.row === 0 || S.row === 3) && FW - 1 - x !== x) P.setPixel(p, S.row, S.col, FW - 1 - x, y, v.m, v.s);
  }
  function at(x, y) { const p = part(), i = (S.row * FH + y) * SW + S.col * FW + x; return [p.mat[i], p.sh[i]]; }
  function flood(x, y) {
    const [wm, ws] = at(x, y), seen = new Uint8Array(FW * FH), stack = [[x, y]];
    if (wm === S.paint.m && ws === S.paint.s) return;
    while (stack.length) {
      const [cx, cy] = stack.pop(); if (cx < 0 || cy < 0 || cx >= FW || cy >= FH || seen[cy * FW + cx]) continue;
      const [m, s] = at(cx, cy); if (m !== wm || (m && s !== ws)) continue;
      seen[cy * FW + cx] = 1; paint(cx, cy, false);
      stack.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
    }
  }
  function pick(x, y) {
    const r = P.resolve(part(), kit()), i = (S.row * FH + y) * SW + S.col * FW + x;
    if (r.mat[i]) { S.paint = { m: r.mat[i], s: r.sh[i] }; return true; }
    const g = P.stack(ghostParts(), kit());
    if (g.mat[i]) { S.paint = { m: g.mat[i], s: g.sh[i] }; return true; }
    return false;
  }
  function cellFromEvent(e) {
    const c = $("#dlCanvas"), r = c.getBoundingClientRect();
    const x = Math.floor((e.clientX - r.left) / r.width * FW), y = Math.floor((e.clientY - r.top) / r.height * FH);
    return x >= 0 && y >= 0 && x < FW && y < FH ? [x, y] : null;
  }
  function bindEditor() {
    const c = $("#dlCanvas"); let down = null, last = null;
    c.addEventListener("pointerdown", e => {
      const p = cellFromEvent(e); if (!p) return; c.setPointerCapture(e.pointerId);
      const tool = e.button === 2 ? "eraser" : S.tool;
      if (tool === "picker") { if (pick(p[0], p[1])) { S.tool = "pencil"; renderSlots(); } renderEditor(); return; }
      beginStroke();
      if (tool === "fill") { flood(p[0], p[1]); changed("pixels"); return; }
      if (tool === "line") { S.line = { a: p, b: p }; down = "line"; renderEditor(); return; }
      down = tool; last = p; paint(p[0], p[1], tool === "eraser"); renderEditor();
    });
    c.addEventListener("pointermove", e => {
      const p = cellFromEvent(e); S.hover = p;
      if (S.line && p) S.line.b = p;
      else if (down && down !== "line" && p && last) { for (const [x, y] of lineCells(last, p)) paint(x, y, down === "eraser"); last = p; }
      renderEditor();
    });
    const up = () => {
      if (S.line) { for (const [x, y] of lineCells(S.line.a, S.line.b)) paint(x, y, false); S.line = null; }
      if (down) { down = null; last = null; changed("pixels"); }
    };
    c.addEventListener("pointerup", up); c.addEventListener("pointercancel", up);
    c.addEventListener("pointerleave", () => { S.hover = null; renderEditor(); });
    c.addEventListener("contextmenu", e => e.preventDefault());
  }

  /* ---------- right column: parts mode ---------- */
  function renderPartSide() {
    const p = part(), box = $("#dlPartSet"); box.innerHTML = "";
    const name = el("input", { value: p.name, maxlength: 40, spellcheck: "false" });
    name.addEventListener("input", () => { p.name = name.value; save(); });
    name.addEventListener("change", () => renderLeft());
    const layer = el("select", {}, P.LAYERS.map(L => el("option", { value: L.id, selected: L.id === p.layer }, L.label)));
    layer.onchange = () => { p.layer = layer.value; p.rev++; changed(); };
    const chk = (label, val, put, title) => { const i = el("input", { type: "checkbox" }); i.checked = !!val; i.onchange = () => { put(i.checked); p.rev++; changed(); }; return el("label", { class: "row", title: title || "" }, i, label); };
    const L = P.LAYER[p.layer];
    box.append(el("label", { class: "field" }, el("span", {}, "Name"), name), el("label", { class: "field" }, el("span", {}, "Layer"), layer),
      chk("Right = mirrored left", p.mirrorRight !== false, v => p.mirrorRight = v, "Right-facing frames copy the left-facing ones flipped, until you draw them"),
      chk("Step frames from standing", p.autoSteps !== false, v => p.autoSteps = v, "Step frames copy the standing frame with the walk bob, until you draw them"),
      L.flip ? chk("In front of the body when facing up", p.upFront == null ? L.flip.front : p.upFront, v => p.upFront = v) : "",
      el("div", { class: "row wrap" },
        el("button", { class: "btn small", onclick: () => { const c = P.clonePart(p); kit().parts.push(c); S.part = c.id; changed(); } }, "Copy part"),
        el("button", { class: "btn small ghost", onclick: removePart }, "Remove part")));
  }
  async function removePart() {
    const p = part(), used = kit().dolls.filter(d => Object.values(d.pick).includes(p.id));
    const r = await A.dialog(`Remove ${p.name}?`, b => b.append(el("p", {}, used.length ? `${used.length} doll(s) wear it: ${used.map(d => d.name).join(", ")}. They lose it.` : "No doll wears it."),
      el("p", { class: "hint" }, "Save the kit to a file first if you might want it back.")), [["Keep", ""], ["Remove", "ok"]]);
    if (r.value !== "ok") return;
    kit().parts = kit().parts.filter(x => x.id !== p.id);
    kit().dolls.forEach(d => { for (const k of Object.keys(d.pick)) if (d.pick[k] === p.id) delete d.pick[k]; });
    if (!kit().parts.length) kit().parts.push(P.createPart("Base body", "body"));
    S.part = kit().parts[0].id; S.undo = []; S.redo = []; changed();
  }
  function renderKitColors() {
    const box = $("#dlKitColors"); box.innerHTML = "";
    colorRows(box, kit().preview, () => { renderSlots(); renderEditor(); renderFrames(); renderPreview(); }, () => changed());
  }
  function renderKitSettings() {
    const box = $("#dlKitSet"); box.innerHTML = "";
    const heads = el("select", {}, el("option", { value: "stretch", selected: kit().guide === "stretch" }, "In-game stretch (CQ_MapLook)"),
      [3, 3.5, 4].map(h => el("option", { value: h, selected: +kit().guide === h }, `Hand-drawn, ${h} heads, 64 px`)));
    heads.onchange = () => { kit().guide = heads.value === "stretch" ? "stretch" : +heads.value; changed("pixels"); };
    const num = (label, key, min, max, title) => {
      const inp = el("input", { type: "number", min, max, step: 1, value: kit().stretch[key], title });
      inp.onchange = () => { kit().stretch[key] = Math.max(min, Math.min(max, Math.round(+inp.value || 0))); changed("pixels"); };
      return el("label", { class: "gopt", title }, label, inp);
    };
    const bobRow = anchor => {
      const inp = el("input", { type: "number", min: -2, max: 2, step: 1, value: kit().bob[anchor][0] });
      inp.onchange = () => { const v = Math.max(-2, Math.min(2, Math.round(+inp.value || 0))); kit().bob[anchor] = [v, 0, v]; changed(); };
      return el("label", { class: "gopt" }, `${cap(anchor)} dips`, inp, "px in steps");
    };
    box.append(el("label", { class: "field" }, el("span", {}, "Guides"), heads),
      el("div", { class: "row wrap" }, num("Head rows", "head", 0, 48, "Rows of a 48 px cell kept as drawn (CQ_MapLook: Head rows)"), num("Extra px", "extra", 0, 24, "How much taller the body gets (CQ_MapLook: Tall actors =N)")),
      el("p", { class: "hint" }, "Match CQ_MapLook's Head rows and Tall actors numbers. Used by the guides and by generator parts you open."),
      bobRow("head"), bobRow("torso"), bobRow("legs"),
      el("p", { class: "hint" }, "The dip only moves auto step frames. Frames you draw stay exactly as drawn."));
  }

  /* ---------- colours (shared by kit drawing colours and dolls) ---------- */
  function suggestions(key, colors) {
    const h = C.harmonies(colors.clothA).flatMap(x => x.colors);
    return { skin: C.SKIN, hair: C.HAIR, eyes: C.EYES, clothA: C.SETS.map(s => s.A), clothB: [...h.slice(0, 6), ...C.SETS.slice(0, 4).map(s => s.B)],
      clothC: [...h.slice(0, 6), ...C.METAL.slice(0, 3)], leather: C.LEATHER, metal: C.METAL, outline: ["#2A2233", "#1C2647", "#3A2E2A", "#24302A", "#000000"] }[key] || [];
  }
  function colorRows(box, colors, quick, done, strength = 1) {
    for (const [k, label] of COLOR_KEYS) {
      const inp = el("input", { type: "color", value: colors[k].toLowerCase(), title: label });
      inp.addEventListener("input", () => { colors[k] = inp.value.toUpperCase(); quick(); });
      inp.addEventListener("change", done);
      const ramp = el("div", { class: "ramp", title: "Deep shadow, shadow, base, light" }, (k === "outline" ? [colors.outline] : C.ramp(colors[k], strength)).map(h => el("i", { style: `background:${h}` })));
      const sugg = el("div", { class: "sugg" }, suggestions(k, colors).map(h => el("button", { style: `background:${h}`, title: h, onclick: () => { colors[k] = C.normHex(h); done(); } })));
      box.append(el("div", { class: "crow" }, el("span", {}, label), inp, ramp, sugg));
    }
  }

  /* ---------- right column: dolls mode ---------- */
  function renderDollSide() {
    const d = doll(), box = $("#dlDollColors"); box.innerHTML = "";
    const sets = el("select", { title: "Outfit colour sets" }, el("option", { value: "" }, "Outfit sets…"), ...C.SETS.map((s, i) => el("option", { value: i }, s.name)));
    sets.onchange = () => { const s = C.SETS[+sets.value]; if (!s) return; Object.assign(d.colors, { clothA: s.A, clothB: s.B, clothC: s.C, leather: s.leather, metal: s.metal }); changed(); };
    box.append(el("div", { class: "row" }, el("span", { class: "muted" }, "Colours of"), el("b", {}, d.name), el("span", { class: "grow" }), sets));
    colorRows(box, d.colors, () => { renderDollPreview(); }, () => changed(), d.shading);
    C.readability(d.colors).forEach(n => box.append(el("div", { class: "note" }, n.text)));
    const seg = el("div", { class: "seg small" }, [["none", "As drawn"], ["colour", "Coloured"], ["dark", "Dark"]].map(([o, t]) =>
      el("button", { class: d.outline === o ? "on" : "", title: o === "none" ? "Only the lines you drew" : "Add an outline around the whole doll", onclick: () => { d.outline = o; changed(); } }, t)));
    const shade = el("input", { type: "range", min: 0, max: 1.5, step: 0.05, value: d.shading });
    shade.onchange = () => { d.shading = +shade.value; changed(); };
    box.append(el("div", { class: "row" }, el("span", { class: "muted" }, "Outline"), seg),
      el("label", { class: "row", title: "How far shadows lean cool and lights lean warm" }, el("span", { class: "muted" }, "Hue shift"), shade));
  }

  /* ---------- previews ---------- */
  let animF = 0, animT = 0;
  function drawWalk(g, sheet, dir, x, y, s) {
    const seq = [0, 1, 2, 1][animF % 4];
    g.drawImage(cv(P.frameOf(sheet, dir, seq), FW, FH), x, y, FW * s, FH * s);
  }
  function renderPreview() {
    const c = $("#dlPrev"), g = c.getContext("2d"); g.imageSmoothingEnabled = false;
    for (let y = 0; y < 5; y++) for (let x = 0; x < 3; x++) { g.fillStyle = (x + y) % 2 ? "#B9C99A" : "#C6D4A6"; g.fillRect(x * 48, y * 48, 48, 48); }
    drawWalk(g, previewSheet(), S.prevDir, 0, 0, 3);
  }
  function renderDollPreview() {
    const sheet = P.renderDoll(doll(), kit());
    const c = $("#dlWalk4"), g = c.getContext("2d"); g.imageSmoothingEnabled = false; g.clearRect(0, 0, c.width, c.height);
    for (let d = 0; d < 4; d++) {
      const x = (d % 2) * FW * 2, y = ((d / 2) | 0) * FH * 2;
      g.fillStyle = (d === 0 || d === 3) ? "#B9C99A" : "#C6D4A6"; g.fillRect(x, y, FW * 2, FH * 2);
      drawWalk(g, sheet, d, x, y, 2);
    }
    renderDoor(sheet);
  }
  /* Door check: the doll as MV places it (6 px above the tile bottom) next to a 74 px door and, if opened, a
     48 x 48 walk sprite for comparison. Lines only; a map picture can go behind. */
  function bounds(rgba) {
    let top = -1, bot = -1;
    for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) if (rgba[(y * FW + x) * 4 + 3]) { if (top < 0) top = y; bot = y; }
    return top < 0 ? null : { top, bot, h: bot - top + 1 };
  }
  function renderDoor(sheet) {
    const c = $("#dlDoor"), g = c.getContext("2d"), W = c.width, H = c.height; g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, W, H);
    const floorY = 192; // bottom of the standing row of tiles
    if (S.mapPic) { g.drawImage(S.mapPic, Math.round((W - S.mapPic.width) / 2), Math.round((H - S.mapPic.height) / 2)); }
    else {
      for (let ty = 0; ty < H / 48; ty++) for (let tx = 0; tx < W / 48; tx++) { g.fillStyle = ty < 3 ? ((tx + ty) % 2 ? "#E3D9C2" : "#DDD2B8") : ((tx + ty) % 2 ? "#C6D4A6" : "#BCCB9C"); g.fillRect(tx * 48, ty * 48, 48, 48); }
    }
    const doorX = 24, doorTop = floorY - 6 - 74;
    g.strokeStyle = "#7A4A2C"; g.lineWidth = 2; g.strokeRect(doorX + 1, doorTop + 1, 46, 74 - 1);
    g.fillStyle = "rgba(122,74,44,.12)"; g.fillRect(doorX + 2, doorTop + 2, 44, 72);
    const frame = P.frameOf(sheet, 0, 1), b = bounds(frame);
    const dollX = 104, dollBottom = floorY - 6; // MV draws characters 6 px above the tile bottom
    g.drawImage(cv(frame, FW, FH), dollX, dollBottom - FH);
    if (S.cmpPic) {
      const p = S.cmpPic, big = p.w === 144 && p.h === 192, cells = big ? 1 : 8, i = S.cmpIdx % cells;
      const ox = big ? 0 : (i % 4) * 144, oy = big ? 0 : ((i / 4) | 0) * 192;
      const one = P.crop(p.data, p.w, ox + 48, oy, 48, 48);
      g.drawImage(cv(one, 48, 48), 168, dollBottom - 48);
    }
    g.setLineDash([4, 3]); g.strokeStyle = "rgba(124,140,34,.9)"; g.lineWidth = 1;
    g.beginPath(); g.moveTo(0, dollBottom + 0.5); g.lineTo(W, dollBottom + 0.5); g.stroke(); g.setLineDash([]);
    g.font = "10px 'Alegreya Sans',sans-serif"; g.fillStyle = "#23305A"; g.textAlign = "center";
    g.fillText("door 74", doorX + 24, doorTop - 4);
    const info = $("#dlDoorInfo");
    if (b) {
      g.fillText(`${b.h} px`, dollX + 24, dollBottom - FH + b.top - 4);
      info.textContent = `${doll().name}: ${b.h} px tall (frame 48 x 72). ${b.h <= 70 ? "Fits under the doors." : "Taller than the doors can take: keep the person near 64 px."}`;
    } else info.textContent = "This doll has no drawn pixels yet.";
  }
  function tick(t) {
    if (t - animT > 190) {
      animT = t; animF++;
      if ($("#doll").classList.contains("on")) { if (S.mode === "parts") renderPreview(); else renderDollPreview(); }
    }
    requestAnimationFrame(tick);
  }

  /* ---------- pictures in and out ---------- */
  async function openRef() {
    const f = await A.pickFile("image/*"); if (!f) return;
    try { const img = await A.readImage(f); S.ref = img; renderRef(); } catch (e) { A.toast(e.message, 5000); }
  }
  function renderRef() {
    const box = $("#dlRef"); box.innerHTML = "";
    box.append(el("div", { class: "mini-title" }, "Reference"),
      el("p", { class: "hint" }, "Beside the canvas, never under it. Only for looking: it is not saved in the kit."));
    if (S.ref) {
      const img = S.ref.cloneNode(); img.className = "refimg"; box.append(img,
        el("div", { class: "row" }, el("button", { class: "btn small", onclick: openRef }, "Another…"), el("button", { class: "btn small ghost", onclick: () => { S.ref = null; renderRef(); } }, "Close")));
    } else box.append(el("button", { class: "btn small", onclick: openRef }, "Open a reference picture…"));
  }
  async function importPartPng() {
    const f = await A.pickFile("image/png"); if (!f) return;
    try {
      const img = A.imageToRGBA(await A.readImage(f)), p = part();
      pushUndo();
      const r = P.importPart(p, img.data, img.w, img.h, kit().preview);
      changed();
      A.toast(`${r.pixels} pixels in${r.snapped ? `; ${r.snapped} moved to the nearest slot colour` : ""}.`, 4200);
    } catch (e) { A.toast(e.message, 5000); }
  }

  /* RPG Maker generator parts: pick TV_*.png files together with their _c.png keys (any number of pairs). */
  function pickFiles(accept) {
    return new Promise(res => {
      const inp = $("#fileIn"); inp.value = ""; inp.accept = accept || ""; inp.multiple = true;
      inp.onchange = () => { const f = [...inp.files]; inp.multiple = false; res(f); }; inp.click();
    });
  }
  async function importGeneratorParts() {
    const r = await A.dialog("Open RPG Maker generator parts (for learning)", b => b.append(
      el("p", {}, "Pick walk parts from a Generator\\TV folder: each TV_….png together with its TV_…_c.png. You can pick many pairs at once."),
      el("p", { class: "hint" }, `Every frame gets the body stretch (head rows ${kit().stretch.head}, ${kit().stretch.extra} px taller), the same as CQ_MapLook. The parts are marked "learning": the generator's terms allow editing them for MV games only, and never sharing or selling them, so keep kits that hold them on your PC.`)),
      [["Cancel", ""], ["Pick files…", "ok"]]);
    if (r.value !== "ok") return;
    const files = await pickFiles("image/png"); if (!files.length) return;
    const byName = new Map(files.map(f => [f.name, f]));
    let made = 0, skipped = [];
    for (const f of files) {
      const info = P.generatorInfo(f.name); if (!info || info.key) continue;
      const keyFile = byName.get(f.name.replace(/\.png$/i, "_c.png"));
      if (!keyFile) { skipped.push(f.name + " (no _c.png)"); continue; }
      try {
        const main = A.imageToRGBA(await A.readImage(f)), key = A.imageToRGBA(await A.readImage(keyFile));
        const p = P.createPart(`${info.kind} ${info.num}`, info.layer);
        P.importGenerator(p, main, key, kit().stretch);
        p.learn = "Learning part from RPG Maker MV's Character Generator (" + f.name + "). MV games only; never share or sell.";
        kit().parts.push(p); S.part = p.id; made++;
      } catch (e) { skipped.push(f.name + ": " + e.message); }
    }
    changed();
    A.toast(`${made} generator part${made === 1 ? "" : "s"} in` + (skipped.length ? `; skipped ${skipped.join(", ")}` : ""), 5000);
  }
  async function loadPic(kind) {
    const f = await A.pickFile("image/*"); if (!f) return;
    try {
      const img = await A.readImage(f);
      if (kind === "map") S.mapPic = img;
      else {
        const rgba = A.imageToRGBA(img);
        if (!((rgba.w === 144 && rgba.h === 192) || (rgba.w === 576 && rgba.h === 384))) throw new Error(`An MV walk sheet is 144 x 192 or 576 x 384. This one is ${rgba.w} x ${rgba.h}.`);
        S.cmpPic = rgba; S.cmpIdx = 0;
      }
      renderDollPreview();
    } catch (e) { A.toast(e.message, 5000); }
  }
  async function buildSheet() {
    const res = await A.dialog("Build an 8-slot sheet (576 x 576)", body => {
      const name = el("input", { value: "Actor_Dolls", spellcheck: "false" });
      body.append(el("p", { class: "hint" }, "Eight dolls on one sheet; MV cuts it into frames of 48 x 72. Slot 1 = top left, 5 = bottom left."),
        el("label", { class: "field" }, el("span", {}, "File name"), name));
      const slots = el("div", { class: "slots" }), rows = [];
      for (let i = 0; i < 8; i++) {
        const who = el("select", {}, el("option", { value: "" }, "(empty)"), ...kit().dolls.map((d, j) => el("option", { value: j, selected: j === i }, d.name)));
        rows.push(who); slots.append(el("label", {}, `Slot ${i + 1}`, who));
      }
      body.append(slots); return { name, rows };
    }, [["Cancel", ""], ["Download", "ok"]]);
    if (res.value !== "ok") return;
    const img = P.eightSheet(res.ctx.rows.map(r => r.value === "" ? null : kit().dolls[+r.value]), kit());
    A.downloadRGBA(img, AD.cast.safeName(res.ctx.name.value) + ".png");
  }

  /* ---------- page ---------- */
  function renderMode() {
    $("#dlPartsMid").classList.toggle("hidden", S.mode !== "parts"); $("#dlDollsMid").classList.toggle("hidden", S.mode !== "dolls");
    $("#dlPartsSide").classList.toggle("hidden", S.mode !== "parts"); $("#dlDollsSide").classList.toggle("hidden", S.mode !== "dolls");
    const gs = $("#dlGhost"), keep = S.ghost; gs.innerHTML = "";
    gs.append(el("option", { value: "body" }, "the base body"), ...kit().dolls.map(d => el("option", { value: d.id }, "doll: " + d.name)), el("option", { value: "none" }, "nothing"));
    gs.value = [...gs.options].some(o => o.value === keep) ? keep : "body"; S.ghost = gs.value;
  }
  function refreshAll() {
    if (!S.loaded) return;
    renderMode(); renderLeft();
    if (S.mode === "parts") { renderEditor(); renderFrames(); renderSlots(); renderHint(); renderPartSide(); renderKitColors(); renderKitSettings(); renderRef(); renderPreview(); }
    else { renderDollSide(); renderDollPreview(); }
  }
  function changed(what) {
    save();
    if (what === "pixels" && S.mode === "parts") { renderEditor(); renderFrames(); renderHint(); renderPreview(); renderLeft(); return; }
    refreshAll();
  }
  function bind() {
    document.querySelectorAll("#dlMode button").forEach(b => b.onclick = () => { S.mode = b.dataset.m; refreshAll(); });
    document.querySelectorAll("#dlTools button").forEach(b => b.onclick = () => { S.tool = b.dataset.tool; renderEditor(); });
    ["#dlOnion", "#dlGrid", "#dlGuides", "#dlGhostOn"].forEach(s => $(s).addEventListener("change", renderEditor));
    $("#dlGhost").addEventListener("change", e => { S.ghost = e.target.value; renderEditor(); renderPreview(); });
    $("#dlAdopt").onclick = () => { pushUndo(); P.adopt(part(), kit(), S.row, S.col); changed("pixels"); };
    $("#dlRelease").onclick = () => { pushUndo(); P.release(part(), S.row, S.col); changed("pixels"); };
    $("#dlClear").onclick = () => { pushUndo(); P.adopt(part(), kit(), S.row, S.col); P.clearFrame(part(), S.row, S.col); changed("pixels"); };
    document.querySelectorAll("#dlPrevDir button").forEach(b => b.onclick = () => { S.prevDir = +b.dataset.d; document.querySelectorAll("#dlPrevDir button").forEach(x => x.classList.toggle("on", x === b)); renderPreview(); });
    $("#dlImport").onclick = importPartPng;
    $("#dlGenerator").onclick = importGeneratorParts;
    $("#dlExportPart").onclick = () => A.downloadRGBA(P.renderPart(part(), kit()), "part-" + AD.cast.safeName(part().name) + ".png");
    $("#dlExport").onclick = () => {
      A.downloadRGBA(P.renderDoll(doll(), kit()), "$" + AD.cast.safeName(doll().name) + ".png");
      if (P.dollParts(doll(), kit()).some(p => p.learn)) setTimeout(() => A.toast("This doll wears learning parts from RPG Maker's generator: fine inside our MV game, never to share or sell.", 5200), 2500);
    };
    $("#dlExport8").onclick = buildSheet;
    $("#dlMapPic").onclick = () => loadPic("map");
    $("#dlCmpPic").onclick = () => loadPic("cmp");
    $("#dlCmpNext").onclick = () => { S.cmpIdx++; renderDollPreview(); };
    $("#dlClearPics").onclick = () => { S.mapPic = null; S.cmpPic = null; renderDollPreview(); };
    document.addEventListener("keydown", e => {
      if (!$("#doll").classList.contains("on") || S.mode !== "parts" || e.target.matches("input,select,textarea")) return;
      const k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && k === "z") { e.preventDefault(); undo(e.shiftKey); return; }
      if ((e.ctrlKey || e.metaKey) && k === "y") { e.preventDefault(); undo(true); return; }
      const tools = { b: "pencil", e: "eraser", g: "fill", l: "line", i: "picker" };
      if (tools[k]) { S.tool = tools[k]; renderEditor(); }
      if (e.key.startsWith("Arrow")) {
        e.preventDefault();
        if (e.key === "ArrowLeft") S.col = (S.col + 2) % 3; if (e.key === "ArrowRight") S.col = (S.col + 1) % 3;
        if (e.key === "ArrowUp") S.row = (S.row + 3) % 4; if (e.key === "ArrowDown") S.row = (S.row + 1) % 4;
        renderEditor(); renderFrames();
      }
    });
  }
  function filebar(fb) {
    fb.append(el("span", { class: "saved" }, "Saved in this browser"),
      el("button", { class: "btn small", onclick: async () => {
        const r = await A.dialog("Start a new parts kit?", b => b.append(el("p", {}, "The current kit leaves this browser. Save it to a file first if you want to keep it.")), [["Cancel", ""], ["New kit", "ok"]]);
        if (r.value === "ok") { S.kit = P.createKit(); S.part = kit().parts[0].id; S.doll = kit().dolls[0].id; S.undo = []; S.redo = []; changed(); }
      } }, "New kit"),
      el("button", { class: "btn small", onclick: async () => {
        const f = await A.pickFile(".json,application/json"); if (!f) return;
        try { S.kit = P.deserialize(await f.text()); S.part = kit().parts[0].id; S.doll = kit().dolls[0].id; S.undo = []; S.redo = []; changed(); A.toast(`Opened ${f.name}`); } catch (e) { A.toast(e.message, 5000); }
      } }, "Open kit…"),
      el("button", { class: "btn small", onclick: () => A.downloadText(P.serialize(kit()), "artdesk-parts-kit.json") }, "Save kit"));
  }

  bind(); bindEditor(); load(); requestAnimationFrame(tick);
  A.registerRoom("doll", { filebar, shown: () => refreshAll() });
  AD.doll = { state: S, changed, refreshAll };
})();
