/* TZERØ Art Desk · Drawing board: layered canvas for Nero's own art, with guides and construction templates. */
(function () {
  const AD = window.AD, A = AD.app, { $, el } = A, C = AD.color;
  const STORE = "board.v1";
  const PRESETS = [
    ["MV face", 144, 144], ["MV face sheet (8 faces)", 576, 288], ["Face, drawn large", 576, 576], ["MV walk sheet (one character)", 144, 192], ["MV side-view battler", 576, 384],
    ["MV picture / screen", 816, 624], ["Enemy picture", 480, 480], ["Bust portrait", 800, 1000], ["Concept page", 1600, 1200], ["Tile (48)", 48, 48]
  ];
  const TOOLS = [
    ["brush", "🖌", "Brush", "B"], ["pencil", "✎", "Pixel", "P"], ["eraser", "⌫", "Erase", "E"], ["fill", "◧", "Fill", "G"],
    ["line", "╱", "Line", "L"], ["rect", "▭", "Box", "U"], ["ellipse", "◯", "Oval", "O"], ["picker", "◉", "Pick", "I"],
    ["move", "✥", "Move", "V"], ["guide", "⌖", "Guides", "T"], ["hand", "✋", "Pan", "H"]
  ];
  const BLENDS = [["source-over", "Normal"], ["multiply", "Multiply (shadows)"], ["screen", "Screen (light)"], ["overlay", "Overlay"], ["soft-light", "Soft light"], ["color", "Colour"]];

  const B = {
    doc: null, active: 0, tool: "brush", fg: "#23305A", bg: "#F4EEDF", recent: [],
    brush: { size: 12, opacity: 1, flow: 1, hardness: 0.8, smooth: 0.4, pressureSize: true, pressureAlpha: false },
    pencil: { size: 1 }, eraser: { size: 24, hardness: 0.7 }, fill: { tolerance: 24, grow: true, sampleAll: false }, shape: { size: 3, filled: false },
    guides: { grid: { on: false, size: 48 }, thirds: { on: false }, sym: { on: false, x: 0 }, persp: { on: false, mode: 1, horizon: 0, vp1: 0, vp2: 0 } },
    tpl: { id: "none", x: 0, y: 0, size: 100, opacity: 0.75, heads: 5.7, view: "front", style: "anime", kind: "four legs" },
    view: { z: 1, ox: 0, oy: 0 }, undo: [], redo: [], stroke: null, dirty: true, cursor: null, space: false
  };
  let lid = 0;
  const newCanvas = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
  function makeLayer(name, kind = "paint") { return { id: "L" + (++lid), name, canvas: newCanvas(B.doc.w, B.doc.h), visible: true, opacity: 1, blend: "source-over", lockAlpha: false, kind }; }
  const layer = () => B.doc.layers[B.active];
  const pixelMode = () => Math.max(B.doc.w, B.doc.h) <= 320;

  /* ---------- document ---------- */
  function newDoc(w, h, paper) {
    B.doc = { w, h, layers: [] };
    if (paper) { const l = makeLayer("Paper"); const g = l.canvas.getContext("2d"); g.fillStyle = paper; g.fillRect(0, 0, w, h); B.doc.layers.push(l); }
    B.doc.layers.push(makeLayer("Sketch")); B.doc.layers.push(makeLayer("Line art"));
    B.active = B.doc.layers.length - 2; B.undo = []; B.redo = [];
    B.guides.sym.x = w / 2; B.guides.persp.horizon = h * 0.4; B.guides.persp.vp1 = w * 0.5; B.guides.persp.vp2 = w * 1.1;
    B.guides.grid.size = w <= 320 ? (w === 144 && h === 144 ? 12 : 48) : 64;
    if (B.tpl.id !== "none") Object.assign(B.tpl, AD.guides.place(B.tpl.id, B.doc));
    if (pixelMode()) B.tool = "pencil";
    fit(); renderUI(); save();
  }
  function fit() {
    const vp = $("#viewport"); if (!vp || !B.doc) return;
    if (!vp.clientWidth) { B.needFit = true; return; }
    B.needFit = false;
    const W = vp.clientWidth, H = vp.clientHeight;
    let z = Math.min((W - 40) / B.doc.w, (H - 40) / B.doc.h);
    z = z >= 1 ? Math.floor(z) : Math.max(0.05, z);
    B.view.z = z; B.view.ox = Math.round((W - B.doc.w * z) / 2); B.view.oy = Math.round((H - B.doc.h * z) / 2); B.dirty = true;
  }

  /* ---------- history ---------- */
  function snapPixels(l) { return { type: "px", id: l.id, data: l.canvas.getContext("2d").getImageData(0, 0, B.doc.w, B.doc.h) }; }
  function snapLayers() { return { type: "layers", list: B.doc.layers.map(l => Object.assign({}, l)), active: B.active }; }
  function push(entry) { B.undo.push(entry); if (B.undo.length > 40) B.undo.shift(); B.redo = []; }
  function apply(entry) {
    if (entry.type === "px") { const l = B.doc.layers.find(x => x.id === entry.id); if (!l) return entry; const cur = snapPixels(l); l.canvas.getContext("2d").putImageData(entry.data, 0, 0); return cur; }
    const cur = snapLayers(); B.doc.layers = entry.list.map(l => Object.assign({}, l)); B.active = Math.min(entry.active, B.doc.layers.length - 1); return cur;
  }
  function undo(redo) { const from = redo ? B.redo : B.undo, to = redo ? B.undo : B.redo; const e = from.pop(); if (!e) return; to.push(apply(e)); B.dirty = true; renderLayers(); save(); }

  /* ---------- rendering ---------- */
  let work = null;
  function composite(target, opts = {}) {
    const g = target.getContext("2d"); g.clearRect(0, 0, target.width, target.height);
    B.doc.layers.forEach((l, i) => {
      if (!l.visible || (opts.export && l.kind === "reference")) return;
      g.globalAlpha = l.opacity; g.globalCompositeOperation = l.blend;
      let src = l.canvas;
      if (!opts.export && B.stroke && i === B.active && B.stroke.buf) {
        if (!work || work.width !== B.doc.w || work.height !== B.doc.h) work = newCanvas(B.doc.w, B.doc.h);
        const w = work.getContext("2d"); w.globalCompositeOperation = "source-over"; w.globalAlpha = 1; w.clearRect(0, 0, B.doc.w, B.doc.h); w.drawImage(l.canvas, 0, 0);
        w.globalAlpha = B.stroke.alpha; w.globalCompositeOperation = B.stroke.erase ? "destination-out" : (l.lockAlpha ? "source-atop" : "source-over");
        w.drawImage(B.stroke.buf, 0, 0); src = work;
      }
      if (!opts.export && B.stroke && B.stroke.move && i === B.active) g.drawImage(src, B.stroke.dx, B.stroke.dy); else g.drawImage(src, 0, 0);
    });
    g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
    return target;
  }
  let comp = null, checker = null;
  function render() {
    requestAnimationFrame(render);
    if (!B.dirty || !$("#board").classList.contains("on") || !B.doc) return;
    B.dirty = false;
    const cv = $("#view"), vp = $("#viewport"), dpr = window.devicePixelRatio || 1;
    const W = vp.clientWidth, H = vp.clientHeight;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const { z, ox, oy } = B.view, dw = B.doc.w * z, dh = B.doc.h * z;
    g.save(); g.shadowColor = "rgba(28,38,71,.25)"; g.shadowBlur = 14; g.shadowOffsetY = 3; g.fillStyle = "#fff"; g.fillRect(ox, oy, dw, dh); g.restore();
    if (!checker) { checker = newCanvas(16, 16); const c = checker.getContext("2d"); c.fillStyle = "#F7F3E8"; c.fillRect(0, 0, 16, 16); c.fillStyle = "#E9E3D3"; c.fillRect(0, 0, 8, 8); c.fillRect(8, 8, 8, 8); }
    g.save(); g.beginPath(); g.rect(ox, oy, dw, dh); g.clip(); g.fillStyle = g.createPattern(checker, "repeat"); g.fillRect(ox, oy, dw, dh); g.restore();
    if (!comp || comp.width !== B.doc.w || comp.height !== B.doc.h) comp = newCanvas(B.doc.w, B.doc.h);
    composite(comp);
    g.imageSmoothingEnabled = z < 2; g.drawImage(comp, ox, oy, dw, dh);
    if (B.stroke && B.stroke.preview) { g.imageSmoothingEnabled = z < 2; g.globalAlpha = 0.9; g.drawImage(B.stroke.preview, ox, oy, dw, dh); g.globalAlpha = 1; }
    if (z >= 8 && $("#pxGridChk") && $("#pxGridChk").checked) {
      g.strokeStyle = "rgba(35,48,90,.08)"; g.beginPath();
      for (let x = 1; x < B.doc.w; x++) { g.moveTo(ox + x * z + 0.5, oy); g.lineTo(ox + x * z + 0.5, oy + dh); }
      for (let y = 1; y < B.doc.h; y++) { g.moveTo(ox, oy + y * z + 0.5); g.lineTo(ox + dw, oy + y * z + 0.5); }
      g.stroke();
    }
    AD.guides.draw(g, B.view, B.doc, B.guides, B.tpl);
    if (B.cursor && ["brush", "eraser", "pencil"].includes(B.tool)) {
      const s = B.tool === "pencil" ? B.pencil.size : B.tool === "eraser" ? B.eraser.size : B.brush.size;
      g.strokeStyle = "rgba(28,38,71,.7)"; g.lineWidth = 1;
      if (B.tool === "pencil") { const x = Math.floor(B.cursor[0] - (s - 1) / 2), y = Math.floor(B.cursor[1] - (s - 1) / 2); g.strokeRect(ox + x * z + 0.5, oy + y * z + 0.5, s * z - 1, s * z - 1); }
      else { g.beginPath(); g.arc(ox + B.cursor[0] * z, oy + B.cursor[1] * z, Math.max(1.5, s * z / 2), 0, 7); g.stroke(); }
    }
    $("#zoomTag").textContent = Math.round(z * 100) + "%";
  }

  /* ---------- painting ---------- */
  const stampCache = new Map();
  function stampFor(color, hard) {
    const key = color + hard.toFixed(2); if (stampCache.has(key)) return stampCache.get(key);
    const D = 64, c = newCanvas(D, D), g = c.getContext("2d"), [r, gg, b] = C.hexToRgb(color);
    const grad = g.createRadialGradient(D / 2, D / 2, 0, D / 2, D / 2, D / 2);
    grad.addColorStop(0, `rgba(${r},${gg},${b},1)`); grad.addColorStop(Math.min(0.99, Math.max(0.01, hard)), `rgba(${r},${gg},${b},1)`); grad.addColorStop(1, `rgba(${r},${gg},${b},0)`);
    g.fillStyle = grad; g.fillRect(0, 0, D, D);
    if (stampCache.size > 30) stampCache.delete(stampCache.keys().next().value);
    stampCache.set(key, c); return c;
  }
  function mirrorPts(x) { return B.guides.sym.on ? [x, 2 * B.guides.sym.x - x] : [x]; }
  function dab(st, x, y, p) {
    const o = st.opts, size = Math.max(0.5, o.size * (o.pressureSize ? 0.25 + 0.75 * p : 1));
    const g = st.buf.getContext("2d"); g.globalAlpha = (o.flow == null ? 1 : o.flow) * (o.pressureAlpha ? p : 1);
    const stamp = stampFor(st.erase ? "#000000" : B.fg, o.hardness == null ? 1 : o.hardness);
    for (const mx of mirrorPts(x)) {
      if (size < 2.2 && (o.hardness || 1) > 0.6) { g.fillStyle = st.erase ? "#000" : B.fg; g.beginPath(); g.arc(mx, y, size / 2, 0, 7); g.fill(); }
      else g.drawImage(stamp, mx - size / 2, y - size / 2, size, size);
    }
  }
  function strokeTo(st, x, y, p) {
    const [lx, ly, lp] = st.last, d = Math.hypot(x - lx, y - ly), sp = Math.max(0.5, st.opts.size * 0.12);
    const n = Math.floor(d / sp);
    for (let i = 1; i <= n; i++) { const t = i / Math.max(1, n); dab(st, lx + (x - lx) * t, ly + (y - ly) * t, lp + (p - lp) * t); }
    if (n >= 1 || !st.started) { st.last = [x, y, p]; st.started = true; }
  }
  function pixelLine(st, x0, y0, x1, y1) {
    const g = st.buf.getContext("2d"); g.fillStyle = B.fg; const s = B.pencil.size;
    x0 = Math.floor(x0); y0 = Math.floor(y0); x1 = Math.floor(x1); y1 = Math.floor(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let err = dx + dy;
    for (;;) {
      for (const mx of mirrorPts(x0 + 0.5)) g.fillRect(Math.floor(mx - 0.5) - Math.floor((s - 1) / 2), y0 - Math.floor((s - 1) / 2), s, s);
      if (x0 === x1 && y0 === y1) break; const e2 = 2 * err; if (e2 >= dy) { err += dy; x0 += sx; } if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }
  function drawShape(st, a, b, shift) {
    const g = st.buf.getContext("2d"); g.clearRect(0, 0, B.doc.w, B.doc.h);
    let [x0, y0] = a, [x1, y1] = b;
    if (shift && st.kind !== "line") { const d = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); x1 = x0 + Math.sign(x1 - x0 || 1) * d; y1 = y0 + Math.sign(y1 - y0 || 1) * d; }
    if (shift && st.kind === "line") { const ang = Math.round(Math.atan2(y1 - y0, x1 - x0) / (Math.PI / 4)) * Math.PI / 4, len = Math.hypot(x1 - x0, y1 - y0); x1 = x0 + Math.cos(ang) * len; y1 = y0 + Math.sin(ang) * len; }
    if (pixelMode()) { if (st.kind === "line") { pixelLine(st, x0, y0, x1, y1); return; } }
    g.strokeStyle = g.fillStyle = B.fg; g.lineWidth = B.shape.size; g.lineCap = "round"; g.lineJoin = "round";
    for (const flip of B.guides.sym.on ? [false, true] : [false]) {
      const fx = v => flip ? 2 * B.guides.sym.x - v : v;
      g.beginPath();
      if (st.kind === "line") { g.moveTo(fx(x0), y0); g.lineTo(fx(x1), y1); g.stroke(); continue; }
      if (st.kind === "rect") g.rect(Math.min(fx(x0), fx(x1)), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0));
      else g.ellipse((fx(x0) + fx(x1)) / 2, (y0 + y1) / 2, Math.abs(x1 - x0) / 2, Math.abs(y1 - y0) / 2, 0, 0, Math.PI * 2);
      if (B.shape.filled) g.fill(); else g.stroke();
    }
  }
  function floodFill(x, y) {
    x = Math.floor(x); y = Math.floor(y); const W = B.doc.w, H = B.doc.h; if (x < 0 || y < 0 || x >= W || y >= H) return;
    const l = layer(), lg = l.canvas.getContext("2d");
    const src = B.fill.sampleAll ? composite(newCanvas(W, H), { export: false }).getContext("2d").getImageData(0, 0, W, H).data : lg.getImageData(0, 0, W, H).data;
    const i0 = (y * W + x) * 4, t = [src[i0], src[i0 + 1], src[i0 + 2], src[i0 + 3]], tol = B.fill.tolerance * 2.55;
    const match = i => Math.abs(src[i] - t[0]) <= tol && Math.abs(src[i + 1] - t[1]) <= tol && Math.abs(src[i + 2] - t[2]) <= tol && Math.abs(src[i + 3] - t[3]) <= tol;
    const mask = new Uint8Array(W * H), stack = [x, y];
    while (stack.length) {
      const cy = stack.pop(); let cx = stack.pop(); let i = cy * W + cx;
      while (cx >= 0 && !mask[i] && match(i * 4)) { cx--; i--; }
      cx++; i++; let up = false, dn = false;
      while (cx < W && !mask[i] && match(i * 4)) {
        mask[i] = 1;
        if (cy > 0) { const u = i - W; if (!mask[u] && match(u * 4)) { if (!up) { stack.push(cx, cy - 1); up = true; } } else up = false; }
        if (cy < H - 1) { const d = i + W; if (!mask[d] && match(d * 4)) { if (!dn) { stack.push(cx, cy + 1); dn = true; } } else dn = false; }
        cx++; i++;
      }
    }
    if (B.fill.grow) { const m2 = mask.slice(); for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) { const k = yy * W + xx; if (mask[k]) continue; if ((xx > 0 && mask[k - 1]) || (xx < W - 1 && mask[k + 1]) || (yy > 0 && mask[k - W]) || (yy < H - 1 && mask[k + W])) m2[k] = 1; } mask.set(m2); }
    push(snapPixels(l));
    const out = lg.getImageData(0, 0, W, H), d = out.data, [r, g, b] = C.hexToRgb(B.fg);
    for (let k = 0; k < W * H; k++) if (mask[k]) { if (l.lockAlpha && !d[k * 4 + 3]) continue; d[k * 4] = r; d[k * 4 + 1] = g; d[k * 4 + 2] = b; d[k * 4 + 3] = 255; }
    lg.putImageData(out, 0, 0); B.dirty = true; afterEdit();
  }
  function pick(x, y) {
    x = Math.floor(x); y = Math.floor(y); if (x < 0 || y < 0 || x >= B.doc.w || y >= B.doc.h) return;
    const d = composite(newCanvas(B.doc.w, B.doc.h)).getContext("2d").getImageData(x, y, 1, 1).data;
    if (d[3]) setFg(C.rgbToHex([d[0], d[1], d[2]]));
  }

  /* ---------- pointer ---------- */
  const toDoc = e => { const r = $("#view").getBoundingClientRect(); return [(e.clientX - r.left - B.view.ox) / B.view.z, (e.clientY - r.top - B.view.oy) / B.view.z]; };
  function bindPointer() {
    const cv = $("#view");
    cv.addEventListener("pointerdown", e => {
      cv.setPointerCapture(e.pointerId); const [x, y] = toDoc(e), p = e.pressure || 0.5;
      let tool = B.space || e.button === 1 ? "hand" : B.tool;
      if (e.button === 2 && (tool === "brush" || tool === "pencil")) tool = "eraser";
      const l = layer();
      if (tool !== "hand" && tool !== "guide" && tool !== "picker" && l && !l.visible) { A.toast("This layer is hidden. Show it to draw on it."); return; }
      if (tool === "hand") { B.stroke = { pan: true, sx: e.clientX, sy: e.clientY, ox: B.view.ox, oy: B.view.oy }; return; }
      if (tool === "picker") { pick(x, y); return; }
      if (tool === "fill") { floodFill(x, y); return; }
      if (tool === "guide") { B.stroke = { guide: hitGuide(x, y), sx: x, sy: y, start: JSON.parse(JSON.stringify({ g: B.guides, t: B.tpl })) }; return; }
      if (tool === "move") { B.stroke = { move: true, sx: x, sy: y, dx: 0, dy: 0 }; return; }
      const buf = newCanvas(B.doc.w, B.doc.h);
      if (["line", "rect", "ellipse"].includes(tool)) { B.stroke = { buf, kind: tool, a: [x, y], alpha: 1, erase: false }; return; }
      if (tool === "pencil") { B.stroke = { buf, alpha: 1, erase: false, pixel: true, last: [x, y] }; pixelLine(B.stroke, x, y, x, y); B.dirty = true; return; }
      const opts = tool === "eraser" ? Object.assign({}, B.brush, B.eraser, { flow: 1, pressureAlpha: false }) : B.brush;
      B.stroke = { buf, opts, alpha: tool === "eraser" ? 1 : B.brush.opacity, erase: tool === "eraser", last: [x, y, p], lazy: [x, y], started: false };
      dab(B.stroke, x, y, p); B.dirty = true;
    });
    cv.addEventListener("pointermove", e => {
      const [x, y] = toDoc(e); B.cursor = [x, y]; B.dirty = true;
      const st = B.stroke; if (!st) return;
      if (st.pan) { B.view.ox = st.ox + e.clientX - st.sx; B.view.oy = st.oy + e.clientY - st.sy; return; }
      if (st.guide) { moveGuide(st, x, y, e.shiftKey); return; }
      if (st.move) { st.dx = Math.round(x - st.sx); st.dy = Math.round(y - st.sy); return; }
      if (st.kind) { drawShape(st, st.a, [x, y], e.shiftKey); return; }
      if (st.pixel) { pixelLine(st, st.last[0], st.last[1], x, y); st.last = [x, y]; return; }
      const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
      for (const ev of evs) {
        const [ex, ey] = toDoc(ev), k = st.erase ? 0 : B.brush.smooth * 0.92;
        st.lazy = [st.lazy[0] + (ex - st.lazy[0]) * (1 - k), st.lazy[1] + (ey - st.lazy[1]) * (1 - k)];
        strokeTo(st, st.lazy[0], st.lazy[1], ev.pressure || 0.5);
      }
    });
    const end = () => {
      const st = B.stroke; if (!st) return; B.stroke = null;
      if (st.pan || st.guide) { if (st.guide) renderTplOpts(); B.dirty = true; if (st.guide) save(); return; }
      const l = layer();
      if (st.move) { if (st.dx || st.dy) { push(snapPixels(l)); const tmp = newCanvas(B.doc.w, B.doc.h); tmp.getContext("2d").drawImage(l.canvas, 0, 0); const g = l.canvas.getContext("2d"); g.clearRect(0, 0, B.doc.w, B.doc.h); g.drawImage(tmp, st.dx, st.dy); afterEdit(); } B.dirty = true; return; }
      if (st.lazy && st.last) strokeTo(st, st.lazy[0], st.lazy[1], st.last[2]);
      push(snapPixels(l));
      const g = l.canvas.getContext("2d"); g.save(); g.globalAlpha = st.alpha;
      g.globalCompositeOperation = st.erase ? "destination-out" : (l.lockAlpha ? "source-atop" : "source-over");
      g.drawImage(st.buf, 0, 0); g.restore();
      if (!st.erase) addRecent(B.fg);
      B.dirty = true; afterEdit();
    };
    cv.addEventListener("pointerup", end); cv.addEventListener("pointercancel", end);
    cv.addEventListener("pointerleave", () => { B.cursor = null; B.dirty = true; });
    cv.addEventListener("contextmenu", e => e.preventDefault());
    cv.addEventListener("wheel", e => {
      e.preventDefault(); const r = cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
      if (!e.ctrlKey && !e.altKey && Math.abs(e.deltaX) > Math.abs(e.deltaY) * 0.5 && !e.shiftKey) { B.view.ox -= e.deltaX; B.view.oy -= e.deltaY; B.dirty = true; return; }
      zoomAt(mx, my, e.deltaY < 0 ? 1.15 : 1 / 1.15);
    }, { passive: false });
    window.addEventListener("resize", () => { B.dirty = true; });
  }
  function zoomAt(mx, my, f) {
    const z = Math.min(64, Math.max(0.05, B.view.z * f)), k = z / B.view.z;
    B.view.ox = mx - (mx - B.view.ox) * k; B.view.oy = my - (my - B.view.oy) * k; B.view.z = z; B.dirty = true;
  }
  function hitGuide(x, y) {
    const tol = 10 / B.view.z, G = B.guides;
    if (G.persp.on) { if (Math.hypot(x - G.persp.vp1, y - G.persp.horizon) < tol * 1.5) return "vp1"; if (G.persp.mode === 2 && Math.hypot(x - G.persp.vp2, y - G.persp.horizon) < tol * 1.5) return "vp2"; if (Math.abs(y - G.persp.horizon) < tol) return "horizon"; }
    if (G.sym.on && Math.abs(x - G.sym.x) < tol) return "sym";
    return B.tpl.id !== "none" ? "tpl" : null;
  }
  function moveGuide(st, x, y, shift) {
    const dx = x - st.sx, dy = y - st.sy, s0 = st.start, G = B.guides;
    if (st.guide === "vp1") { G.persp.vp1 = s0.g.persp.vp1 + dx; G.persp.horizon = s0.g.persp.horizon + dy; }
    else if (st.guide === "vp2") { G.persp.vp2 = s0.g.persp.vp2 + dx; G.persp.horizon = s0.g.persp.horizon + dy; }
    else if (st.guide === "horizon") G.persp.horizon = s0.g.persp.horizon + dy;
    else if (st.guide === "sym") G.sym.x = Math.round(s0.g.sym.x + dx);
    else if (st.guide === "tpl") { if (shift) B.tpl.size = Math.max(16, s0.t.size + dy * 2); else { B.tpl.x = s0.t.x + dx; B.tpl.y = s0.t.y + dy; } }
    B.dirty = true;
  }

  /* ---------- colours ---------- */
  function setFg(h) { B.fg = C.normHex(h); $("#fgPick").value = B.fg.toLowerCase(); renderSwatches(); renderPalette(); }
  function addRecent(h) { B.recent = [h, ...B.recent.filter(x => x !== h)].slice(0, 12); }
  function renderSwatches() { $("#fgSw").style.background = B.fg; $("#bgSw").style.background = B.bg; }
  function renderPalette() {
    const box = $("#bPalette"); box.innerHTML = "";
    const sw = (h, t) => el("button", { class: "sw", style: `background:${h}`, title: t || h, onclick: () => setFg(h) });
    const row = (label, list) => box.append(el("div", { class: "mini-title" }, label), el("div", { class: "chips" }, list.map(h => sw(h))));
    const r = C.ramp(B.fg, 1);
    row("Shades of this colour (shadow → light)", [C.oklchToHex(Object.assign(C.hexToOklch(r[0]), { l: C.hexToOklch(r[0]).l - 0.08 })), ...r, C.oklchToHex(Object.assign(C.hexToOklch(r[3]), { l: C.hexToOklch(r[3]).l + 0.08 }))]);
    row("Goes well with", C.harmonies(B.fg).flatMap(x => x.colors));
    if (B.recent.length) row("Recent", B.recent);
    row("Skin", C.SKIN); row("Hair", C.HAIR.slice(0, 8));
    if (AD.maker) { const c = AD.maker.state.cast[AD.maker.state.cur]; if (c) row(`From ${c.name} (character maker)`, [c.colors.skin, c.colors.hair, c.colors.eyes, c.colors.clothA, c.colors.clothB, c.colors.clothC, c.colors.leather, c.colors.metal]); }
  }

  /* ---------- UI ---------- */
  function renderTools() {
    const box = $("#brushTools"); box.innerHTML = "";
    for (const [id, icon, label, key] of TOOLS) box.append(el("button", { class: B.tool === id ? "on" : "", title: `${label} (${key})`, onclick: () => setTool(id) }, icon, el("small", {}, label)));
  }
  function setTool(id) { B.tool = id; renderTools(); renderOpts(); B.dirty = true; }
  function slider(label, obj, key, min, max, step, fmt = v => v) {
    const val = el("span", { class: "val" }, fmt(obj[key]));
    const inp = el("input", { type: "range", min, max, step, value: obj[key] });
    inp.addEventListener("input", () => { obj[key] = +inp.value; val.textContent = fmt(obj[key]); B.dirty = true; });
    return el("label", {}, label, inp, val);
  }
  function check(label, obj, key, after) {
    const inp = el("input", { type: "checkbox", checked: !!obj[key] });
    inp.addEventListener("change", () => { obj[key] = inp.checked; B.dirty = true; after && after(); });
    return el("label", {}, inp, label);
  }
  const pct = v => Math.round(v * 100) + "%";
  function renderOpts() {
    const box = $("#brushOpts"); box.innerHTML = "";
    const t = B.tool;
    if (t === "brush") box.append(slider("Size", B.brush, "size", 1, 200, 1), slider("Opacity", B.brush, "opacity", 0.05, 1, 0.05, pct), slider("Flow", B.brush, "flow", 0.05, 1, 0.05, pct),
      slider("Hardness", B.brush, "hardness", 0.05, 1, 0.05, pct), slider("Steady", B.brush, "smooth", 0, 1, 0.05, pct), check("Pressure → size", B.brush, "pressureSize"), check("Pressure → opacity", B.brush, "pressureAlpha"));
    if (t === "pencil") box.append(slider("Size", B.pencil, "size", 1, 16, 1, v => v + " px"), el("span", { class: "hint" }, "Hard pixels, no blur. Best for sprites and small art."));
    if (t === "eraser") box.append(slider("Size", B.eraser, "size", 1, 300, 1), slider("Hardness", B.eraser, "hardness", 0.05, 1, 0.05, pct));
    if (t === "fill") box.append(slider("Tolerance", B.fill, "tolerance", 0, 100, 1), check("Grow 1 px (no halo by lines)", B.fill, "grow"), check("Read all layers", B.fill, "sampleAll"));
    if (["line", "rect", "ellipse"].includes(t)) box.append(slider("Line width", B.shape, "size", 1, 60, 1), t === "line" ? "" : check("Filled", B.shape, "filled"), el("span", { class: "hint" }, "Hold Shift for straight lines, squares and circles."));
    if (t === "picker") box.append(el("span", { class: "hint" }, "Click the canvas to take a colour from what you see."));
    if (t === "move") box.append(el("span", { class: "hint" }, "Drag to move everything on the selected layer."));
    if (t === "guide") box.append(el("span", { class: "hint" }, "Drag the template to place it (Shift + drag up or down to resize). Drag the symmetry line, horizon or vanishing points too."));
    if (t === "hand") box.append(el("span", { class: "hint" }, "Drag to move around. Hold Space with any tool, or scroll with Ctrl to zoom."));
    box.append(el("span", { class: "grow" }));
    const zg = el("input", { type: "checkbox", id: "pxGridChk", checked: true }); zg.addEventListener("change", () => B.dirty = true);
    box.append(el("label", { title: "Pixel grid when zoomed in close" }, zg, "Pixel grid"),
      el("button", { class: "btn small ghost", onclick: () => { fit(); }, title: "Fit (Ctrl 0)" }, "Fit"),
      el("button", { class: "btn small ghost", onclick: () => { const vp = $("#viewport"); zoomAt(vp.clientWidth / 2, vp.clientHeight / 2, 1 / B.view.z); } }, "100%"));
  }
  function renderGuides() {
    const G = B.guides, box = $("#guideOpts"); box.innerHTML = "";
    const num = (obj, key, min, max) => { const i = el("input", { type: "number", min, max, value: obj[key] }); i.addEventListener("change", () => { obj[key] = Math.max(min, Math.min(max, +i.value || min)); B.dirty = true; save(); }); return i; };
    box.append(
      el("div", { class: "gopt" }, check("Grid", G.grid, "on", save), "every", num(G.grid, "size", 2, 512), "px"),
      el("div", { class: "gopt" }, check("Thirds", G.thirds, "on", save)),
      el("div", { class: "gopt" }, check("Symmetry (draws both sides)", G.sym, "on", save)),
      el("div", { class: "gopt" }, check("Perspective", G.persp, "on", save), (() => { const s = el("select", {}, el("option", { value: 1 }, "1 point"), el("option", { value: 2 }, "2 points")); s.value = G.persp.mode; s.onchange = () => { G.persp.mode = +s.value; B.dirty = true; save(); }; return s; })()));
  }
  function renderTplList() {
    const box = $("#tplList"); box.innerHTML = "";
    for (const [id, t] of Object.entries(AD.guides.TEMPLATES)) box.append(el("button", { class: B.tpl.id === id ? "on" : "", onclick: () => {
      B.tpl.id = id; if (id !== "none") Object.assign(B.tpl, AD.guides.place(id, B.doc)); renderTplList(); renderTplOpts(); B.dirty = true; save();
      if (id !== "none" && B.tool !== "guide") A.toast("Template on. Pick the Guides tool (T) to move it.");
    } }, t.label));
    renderTplOpts();
  }
  function renderTplOpts() {
    const box = $("#tplOpts"), tips = $("#tplTips"); box.innerHTML = ""; tips.innerHTML = "";
    const T = AD.guides.TEMPLATES[B.tpl.id]; if (!T || B.tpl.id === "none") return;
    for (const [k, vals] of Object.entries(T.opts || {})) {
      const s = el("select", {}, vals.map(v => el("option", { value: v }, k === "heads" ? `${v} heads${v === 2.5 ? " (MV sprite)" : v === 5.7 ? " (story figures)" : ""}` : v)));
      if (B.tpl[k] == null) B.tpl[k] = vals[0];
      s.value = B.tpl[k]; s.onchange = () => { B.tpl[k] = k === "heads" ? +s.value : s.value; B.dirty = true; save(); if (typeof T.tips === "function") renderTplOpts(); };
      box.append(el("div", { class: "gopt" }, { heads: "Proportion", view: "View", style: "Style", layout: "Layout", mood: "Expression", sheet: "Sheet" }[k] || "Kind", s));
    }
    box.append(el("div", { class: "gopt" }, slider("Strength", B.tpl, "opacity", 0.15, 1, 0.05, pct)),
      el("div", { class: "gopt" }, el("button", { class: "btn small", onclick: () => { Object.assign(B.tpl, AD.guides.place(B.tpl.id, B.doc)); B.dirty = true; } }, "Fit to canvas"),
        el("button", { class: "btn small", onclick: () => setTool("guide") }, "Move it")));
    tips.append(el("b", {}, "Guidelines"), el("ul", {}, (typeof T.tips === "function" ? T.tips(B.tpl) : T.tips || []).map(t => el("li", {}, t))));
  }
  function thumb(l) { const c = newCanvas(40, 30), g = c.getContext("2d"); const k = Math.min(40 / B.doc.w, 30 / B.doc.h); g.drawImage(l.canvas, (40 - B.doc.w * k) / 2, (30 - B.doc.h * k) / 2, B.doc.w * k, B.doc.h * k); return c; }
  function renderLayers() {
    const box = $("#layerList"); box.innerHTML = "";
    [...B.doc.layers].map((l, i) => [l, i]).reverse().forEach(([l, i]) => {
      const name = el("input", { value: l.name, spellcheck: "false" });
      name.addEventListener("change", () => { l.name = name.value || "Layer"; save(); });
      name.addEventListener("pointerdown", e => { if (B.active !== i) { e.preventDefault(); B.active = i; renderLayers(); } });
      box.append(el("div", { class: "lay" + (i === B.active ? " on" : ""), onclick: () => { if (B.active !== i) { B.active = i; renderLayers(); } } },
        el("button", { class: "eye" + (l.visible ? "" : " off"), title: l.visible ? "Hide" : "Show", onclick: e => { e.stopPropagation(); l.visible = !l.visible; B.dirty = true; renderLayers(); save(); } }, "👁"),
        thumb(l), name, el("span", { class: "tag" }, l.kind === "reference" ? "reference" : l.lockAlpha ? "locked alpha" : "")));
    });
    const l = layer(), o = $("#layerOpts"); o.innerHTML = ""; if (!l) return;
    const op = el("input", { type: "range", min: 0, max: 1, step: 0.05, value: l.opacity });
    op.addEventListener("input", () => { l.opacity = +op.value; B.dirty = true; }); op.addEventListener("change", save);
    const bl = el("select", {}, BLENDS.map(([v, n]) => el("option", { value: v }, n))); bl.value = l.blend; bl.onchange = () => { l.blend = bl.value; B.dirty = true; save(); };
    const lock = el("input", { type: "checkbox", checked: l.lockAlpha }); lock.onchange = () => { l.lockAlpha = lock.checked; renderLayers(); save(); };
    const ref = el("input", { type: "checkbox", checked: l.kind === "reference" }); ref.onchange = () => { l.kind = ref.checked ? "reference" : "paint"; renderLayers(); save(); };
    o.append(el("div", { class: "row" }, el("span", { class: "muted" }, "Opacity"), op), el("div", { class: "row" }, el("span", { class: "muted" }, "Mix"), bl),
      el("label", { class: "row", title: "Paint only where this layer already has paint (good for colouring inside lines)" }, lock, "Lock transparent pixels"),
      el("label", { class: "row", title: "Visible while you draw, left out of exported pictures" }, ref, "Reference (not exported)"),
      el("div", { class: "row wrap" },
        el("button", { class: "btn small", title: "Move up", onclick: () => moveLayer(1) }, "▲"), el("button", { class: "btn small", title: "Move down", onclick: () => moveLayer(-1) }, "▼"),
        el("button", { class: "btn small", onclick: dupLayer }, "Copy"), el("button", { class: "btn small", onclick: mergeDown }, "Merge down"),
        el("button", { class: "btn small", onclick: () => { push(snapPixels(l)); l.canvas.getContext("2d").clearRect(0, 0, B.doc.w, B.doc.h); B.dirty = true; afterEdit(); } }, "Clear"),
        el("button", { class: "btn small", onclick: delLayer }, "Delete")));
  }
  function moveLayer(d) { const i = B.active, j = i + d; if (j < 0 || j >= B.doc.layers.length) return; push(snapLayers()); const L = B.doc.layers; [L[i], L[j]] = [L[j], L[i]]; B.active = j; B.dirty = true; renderLayers(); save(); }
  function addLayer(name, kind) { push(snapLayers()); const l = makeLayer(name || `Layer ${B.doc.layers.length + 1}`, kind); B.doc.layers.splice(B.active + 1, 0, l); B.active++; B.dirty = true; renderLayers(); save(); return l; }
  function dupLayer() { const s = layer(); const l = addLayer(s.name + " copy"); l.canvas.getContext("2d").drawImage(s.canvas, 0, 0); Object.assign(l, { opacity: s.opacity, blend: s.blend }); renderLayers(); }
  function mergeDown() {
    if (B.active === 0) return A.toast("There is no layer below this one.");
    push(snapLayers()); const top = layer(), below = B.doc.layers[B.active - 1];
    const copy = newCanvas(B.doc.w, B.doc.h); copy.getContext("2d").drawImage(below.canvas, 0, 0);
    const merged = Object.assign({}, below, { canvas: copy });
    const g = copy.getContext("2d"); g.globalAlpha = top.opacity; g.globalCompositeOperation = top.blend; g.drawImage(top.canvas, 0, 0);
    B.doc.layers.splice(B.active - 1, 2, merged); B.active--; B.dirty = true; renderLayers(); save();
  }
  async function delLayer() {
    if (B.doc.layers.length < 2) return A.toast("Keep at least one layer.");
    push(snapLayers()); B.doc.layers.splice(B.active, 1); B.active = Math.max(0, B.active - 1); B.dirty = true; renderLayers(); save();
    A.toast("Layer deleted. Ctrl Z brings it back.");
  }
  async function importPicture() {
    const f = await A.pickFile("image/*"); if (!f) return;
    try {
      const img = await A.readImage(f), l = addLayer(f.name.replace(/\.[^.]+$/, ""));
      const k = Math.min(1, B.doc.w / img.naturalWidth, B.doc.h / img.naturalHeight), w = img.naturalWidth * k, h = img.naturalHeight * k;
      const g = l.canvas.getContext("2d"); g.imageSmoothingEnabled = k < 1; g.drawImage(img, (B.doc.w - w) / 2, (B.doc.h - h) / 2, w, h);
      B.dirty = true; renderLayers(); save();
    } catch (e) { A.toast(e.message, 5000); }
  }
  function renderUI() { renderTools(); renderOpts(); renderGuides(); renderTplList(); renderLayers(); renderSwatches(); renderPalette(); B.dirty = true; }
  let thumbTimer = 0;
  function afterEdit() { save(); clearTimeout(thumbTimer); thumbTimer = setTimeout(renderLayers, 250); }

  /* ---------- save / open / export ---------- */
  function docToJSON() {
    return { app: "tzero-artdesk-board", v: 1, w: B.doc.w, h: B.doc.h, active: B.active, guides: B.guides, tpl: B.tpl,
      layers: B.doc.layers.map(l => ({ name: l.name, visible: l.visible, opacity: l.opacity, blend: l.blend, lockAlpha: l.lockAlpha, kind: l.kind, png: l.canvas.toDataURL("image/png") })) };
  }
  async function docFromJSON(d) {
    if (!d || d.app !== "tzero-artdesk-board") throw new Error("This file is not an Art Desk drawing.");
    B.doc = { w: d.w, h: d.h, layers: [] };
    for (const s of d.layers) {
      const l = makeLayer(s.name, s.kind); Object.assign(l, { visible: s.visible, opacity: s.opacity, blend: s.blend, lockAlpha: s.lockAlpha });
      if (s.png) await new Promise(res => { const im = new Image(); im.onload = () => { l.canvas.getContext("2d").drawImage(im, 0, 0); res(); }; im.onerror = res; im.src = s.png; });
      B.doc.layers.push(l);
    }
    if (d.guides) B.guides = Object.assign(B.guides, d.guides); if (d.tpl) B.tpl = Object.assign(B.tpl, d.tpl);
    B.active = Math.min(d.active || 0, B.doc.layers.length - 1); B.undo = []; B.redo = []; fit(); renderUI();
  }
  let saveTimer = 0;
  function save() { clearTimeout(saveTimer); saveTimer = setTimeout(() => { A.idb.set(STORE, docToJSON()).then(() => setSaved("Saved in this browser")).catch(() => setSaved("Not saved: use Save drawing")); }, 900); }
  function setSaved(t) { const s = document.querySelector("#filebar .saved"); if (s && $("#board").classList.contains("on")) s.textContent = t; }
  async function exportPng() {
    const r = await A.dialog("Export picture", body => {
      const name = el("input", { value: "drawing", spellcheck: "false" });
      const scale = el("select", {}, el("option", { value: 1 }, "Actual size"), el("option", { value: 2 }, "2x (crisp pixels)"), el("option", { value: 0.5 }, "Half size"));
      body.append(el("p", { class: "hint" }, `${B.doc.w} x ${B.doc.h} px. Visible layers only; reference layers and guides stay out.`),
        el("label", { class: "field" }, el("span", {}, "File name"), name), el("label", { class: "field" }, el("span", {}, "Size"), scale));
      return { name, scale };
    }, [["Cancel", ""], ["Export PNG", "ok"]]);
    if (r.value !== "ok") return;
    const k = +r.ctx.scale.value, flat = composite(newCanvas(B.doc.w, B.doc.h), { export: true });
    const out = newCanvas(Math.round(B.doc.w * k), Math.round(B.doc.h * k)), g = out.getContext("2d");
    g.imageSmoothingEnabled = k < 1 || !pixelMode(); g.drawImage(flat, 0, 0, out.width, out.height);
    A.downloadCanvas(out, (r.ctx.name.value || "drawing").replace(/[\\/:*?"<>|]+/g, "") + ".png");
  }
  async function newDialog() {
    const r = await A.dialog("New drawing", body => {
      const sel = el("select", {}, PRESETS.map(([n, w, h], i) => el("option", { value: i }, `${n} · ${w} x ${h}`)), el("option", { value: "c" }, "Custom size"));
      const w = el("input", { type: "number", value: 800, min: 8, max: 4096, style: "width:80px" }), h = el("input", { type: "number", value: 600, min: 8, max: 4096, style: "width:80px" });
      const paper = el("select", {}, el("option", { value: "" }, "Transparent"), el("option", { value: "#FFFFFF" }, "White paper"), el("option", { value: "#F4EEDF" }, "Warm paper"));
      const cust = el("div", { class: "row hidden" }, w, "x", h, "px");
      sel.onchange = () => cust.classList.toggle("hidden", sel.value !== "c");
      body.append(el("p", { class: "hint" }, "The current drawing stays in this browser until you start a new one: save it to a file first if you want to keep it."),
        el("div", { class: "row" }, sel), cust, el("div", { class: "row" }, el("span", { class: "muted" }, "Background"), paper));
      return { sel, w, h, paper };
    }, [["Cancel", ""], ["Create", "ok"]]);
    if (r.value !== "ok") return;
    const { sel, w, h, paper } = r.ctx;
    const [W, H] = sel.value === "c" ? [Math.max(8, Math.min(4096, +w.value)), Math.max(8, Math.min(4096, +h.value))] : PRESETS[+sel.value].slice(1);
    newDoc(W, H, paper.value || (Math.max(W, H) > 320 ? "#FFFFFF" : ""));
  }
  function filebar(fb) {
    fb.append(el("span", { class: "saved" }, "Saved in this browser"),
      el("button", { class: "btn small", onclick: newDialog }, "New…"),
      el("button", { class: "btn small", onclick: async () => { const f = await A.pickFile(".json,application/json"); if (!f) return; try { await docFromJSON(JSON.parse(await f.text())); save(); A.toast(`Opened ${f.name}`); } catch (e) { A.toast(e.message, 5000); } } }, "Open…"),
      el("button", { class: "btn small", onclick: () => A.downloadText(JSON.stringify(docToJSON()), "drawing.artdesk.json") }, "Save drawing"),
      el("button", { class: "btn small", onclick: exportPng }, "Export PNG…"));
  }

  /* ---------- keys ---------- */
  function bindKeys() {
    document.addEventListener("keydown", e => {
      if (!$("#board").classList.contains("on") || e.target.matches("input:not([type=range]):not([type=checkbox]),select,textarea") || $("#dlg").open) return;
      const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
      if (mod && k === "z") { e.preventDefault(); undo(e.shiftKey); return; }
      if (mod && k === "y") { e.preventDefault(); undo(true); return; }
      if (mod && k === "0") { e.preventDefault(); fit(); return; }
      if (mod) return;
      if (e.key === " ") { B.space = true; e.preventDefault(); return; }
      const t = TOOLS.find(x => x[3].toLowerCase() === k); if (t) { setTool(t[0]); return; }
      if (k === "x") { [B.fg, B.bg] = [B.bg, B.fg]; setFg(B.fg); return; }
      const sizeObj = B.tool === "pencil" ? B.pencil : B.tool === "eraser" ? B.eraser : ["line", "rect", "ellipse"].includes(B.tool) ? B.shape : B.brush;
      if (k === "[" || k === "]") { sizeObj.size = Math.max(1, Math.round(sizeObj.size * (k === "]" ? 1.2 : 1 / 1.2) + (k === "]" ? 1 : 0))); renderOpts(); B.dirty = true; }
      if (k === "+" || k === "=" || k === "-") { const vp = $("#viewport"); zoomAt(vp.clientWidth / 2, vp.clientHeight / 2, k === "-" ? 1 / 1.25 : 1.25); }
    });
    document.addEventListener("keyup", e => { if (e.key === " ") B.space = false; });
  }

  /* ---------- start ---------- */
  async function start() {
    bindPointer(); bindKeys();
    $("#fgPick").addEventListener("input", e => setFg(e.target.value));
    document.querySelector(".swatch-pair").addEventListener("click", () => { [B.fg, B.bg] = [B.bg, B.fg]; setFg(B.fg); });
    $("#layAdd").onclick = () => addLayer();
    $("#layImg").onclick = importPicture;
    let saved = null; try { saved = await A.idb.get(STORE); } catch (e) {}
    if (saved) { try { await docFromJSON(saved); } catch (e) { newDoc(800, 1000, "#FFFFFF"); } } else { B.tpl.id = "figure"; B.tpl.heads = 5.7; newDoc(800, 1000, "#FFFFFF"); }
    requestAnimationFrame(render);
  }
  A.registerRoom("board", { filebar, shown: () => { if (B.doc) { requestAnimationFrame(() => { if (B.needFit) fit(); B.dirty = true; renderPalette(); }); } } });
  start();
  AD.board = { state: B, newDoc, fit, composite: o => composite(newCanvas(B.doc.w, B.doc.h), o), addLayer, setTool, setFg, undo };
})();
