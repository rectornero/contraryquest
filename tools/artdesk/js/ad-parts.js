/* TZERØ Art Desk · Parts doll: hand-drawn parts on a 48 x 72 walk frame, stacked into MV walk sheets. Pure, no DOM.
   People draw every pixel. The code only does the chores: it stacks parts in order, recolours them through colour
   slots, fills right-facing frames by mirroring left-facing ones, fills step frames from the standing frame (shifted
   by the walk bob), and exports the sheet. Nothing here draws a body part by itself.

   Sheet: 3 columns (step A, standing, step B) x 4 rows (down, left, right, up) of 48 x 72 = 144 x 288.
   MV reads a "$Name.png" sheet as one character and takes the frame size from the picture (144 / 3, 288 / 4).
   A part pixel is a colour slot (AD.raster.M: skin, hair, eyes, cloth...) plus a shade (0 deep, 1 shadow, 2 base,
   3 light), so a part drawn once recolours for every doll. */
(function (root) {
  const AD = root.AD = root.AD || {};
  const M = () => AD.raster.M;
  const FW = 48, FH = 72, COLS = 3, ROWS = 4, SW = FW * COLS, SH = FH * ROWS, N = SW * SH;
  const DIRS = ["down", "left", "right", "up"];
  const STEPS = ["step A", "standing", "step B"];

  /* Layers from back to front. anchor = which walk bob the auto step frames follow.
     flip = layers that change place when the character faces up: a cape or long hair then covers the body
     (frontZ sits over the top, under the head), a held item goes behind it. A part can override with upFront. */
  const LAYERS = [
    { id: "back", label: "Behind the body", hint: "Cape, long hair behind, back of a coat", z: 10, anchor: "torso", flip: { front: true, frontZ: 48, behindZ: 10 } },
    { id: "body", label: "Base body", hint: "Drawn once; everything else sits on it", z: 20, anchor: "torso" },
    { id: "legs", label: "Legs", hint: "Trousers, skirt, leggings", z: 30, anchor: "legs" },
    { id: "feet", label: "Feet", hint: "Boots, shoes, sandals", z: 35, anchor: "legs" },
    { id: "top", label: "Top", hint: "Shirt, tunic, armour, dress", z: 40, anchor: "torso" },
    { id: "over", label: "Over the top", hint: "Belt, scarf, apron, vest", z: 45, anchor: "torso" },
    { id: "head", label: "Head and face", hint: "Face, eyes, ears", z: 50, anchor: "head" },
    { id: "hair", label: "Hair", hint: "Hair in front of the head", z: 60, anchor: "head" },
    { id: "hat", label: "Headwear", hint: "Hats, hoods, circlets", z: 70, anchor: "head" },
    { id: "prop", label: "Held item", hint: "Staff, lantern, basket", z: 80, anchor: "torso", flip: { front: false, frontZ: 80, behindZ: 15 } }
  ];
  const LAYER = Object.fromEntries(LAYERS.map(l => [l.id, l]));
  /* Walk bob in pixels for each column (step A, standing, step B); + = lower. Steps are the contact poses, so
     the upper body dips one pixel; legs are not shifted (they need drawing in each step anyway). */
  const DEFAULT_BOB = { head: [1, 0, 1], torso: [1, 0, 1], legs: [0, 0, 0] };

  /* Body stretch, the same as CQ_MapLook's "Tall actors" (Nero 1 Jan: "the version we want for the game should be
     the stretch we use in the maker"): the top head rows of a 48 px RTP-size cell stay as drawn, the rows under
     them are spread over head + extra rows. Default = MapLook's Head rows 31, extra 11 (a 43 px person -> 54 px). */
  const DEFAULT_STRETCH = { head: 31, extra: 11 };
  function rowMap(ph, head, extra) {
    const out = [], body = ph - head, nb = body + extra;
    for (let r = 0; r < head; r++) out.push(r);
    for (let k = 0; k < nb; k++) out.push(head + Math.min(body - 1, Math.floor((k + 0.5) * body / nb)));
    return out;
  }
  /* Proportion guide lines for a 48 x 72 frame (lines only, never exported). Feet stand on the frame's bottom row,
     like MV's own sprites. guide "stretch" = the in-game MapLook look (RTP top of head row 5, chin row 29, then the
     stretch); a number = a fully hand-drawn person 64 px tall, that many heads. */
  function guides(guide = "stretch", stretch = DEFAULT_STRETCH) {
    const ground = FH - 1;
    if (guide === "stretch") {
      const off = FH - (48 + stretch.extra), map = rowMap(48, stretch.head, stretch.extra);
      const at = srcRow => off + Math.max(0, map.findIndex(r => r >= srcRow));
      return [
        { y: at(5), label: "top of head" },
        { y: at(29), label: "chin" },
        { y: off + stretch.head, label: "stretch starts" },
        { y: at(38), label: "waist" },
        { y: at(43), label: "knees" },
        { y: ground, label: "ground" }
      ];
    }
    const heads = +guide || 3.5, top = ground - 64, head = 64 / heads;
    const chin = Math.round(top + head), rest = ground - chin;
    return [
      { y: top, label: "top of head" },
      { y: chin, label: "chin" },
      { y: Math.round(chin + rest * 0.08), label: "shoulders" },
      { y: Math.round(chin + rest * 0.36), label: "waist" },
      { y: Math.round(chin + rest * 0.5), label: "hips" },
      { y: Math.round(chin + rest * 0.75), label: "knees" },
      { y: ground, label: "ground" }
    ];
  }

  let seq = 0;
  const newId = p => p + Date.now().toString(36) + (seq++).toString(36);
  const fi = (row, col) => row * COLS + col;

  function createPart(name, layer) {
    return { id: newId("p"), name: name || "New part", layer: LAYER[layer] ? layer : "top",
      mat: new Uint8Array(N), sh: new Uint8Array(N), own: new Array(ROWS * COLS).fill(false),
      mirrorRight: true, autoSteps: true, upFront: null, learn: null, rev: 0 };
  }
  function clonePart(p) {
    const c = createPart(p.name + " copy", p.layer);
    c.mat.set(p.mat); c.sh.set(p.sh); c.own = p.own.slice(); c.mirrorRight = p.mirrorRight; c.autoSteps = p.autoSteps; c.upFront = p.upFront; c.learn = p.learn;
    return c;
  }
  function createDoll(name, kit) {
    const pick = {};
    if (kit) { const body = kit.parts.find(p => p.layer === "body"); if (body) pick.body = body.id; }
    return { id: newId("d"), name: name || "New doll", pick,
      colors: Object.assign({}, AD.sprite.DEFAULT_COLORS), outline: "none", shading: 1 };
  }
  function createKit() {
    const kit = { app: "tzero-artdesk-parts", v: 1, frame: { w: FW, h: FH }, bob: JSON.parse(JSON.stringify(DEFAULT_BOB)),
      guide: "stretch", stretch: Object.assign({}, DEFAULT_STRETCH), preview: Object.assign({}, AD.sprite.DEFAULT_COLORS), parts: [], dolls: [] };
    kit.parts.push(createPart("Base body", "body"));
    kit.dolls.push(createDoll("First doll", kit));
    return kit;
  }

  /* ---------- one frame of one part ---------- */
  function hasPixels(mat, row, col) {
    for (let y = 0; y < FH; y++) { const o = (row * FH + y) * SW + col * FW; for (let x = 0; x < FW; x++) if (mat[o + x]) return true; }
    return false;
  }
  function copyFrame(src, dst, sr, sc, dr, dc, opts = {}) {
    const dy = opts.dy || 0, flip = !!opts.flip;
    for (let y = 0; y < FH; y++) {
      const ty = y + dy; if (ty < 0 || ty >= FH) continue;
      const so = (sr * FH + y) * SW + sc * FW, to = (dr * FH + ty) * SW + dc * FW;
      for (let x = 0; x < FW; x++) {
        const s = so + x, m = src.mat[s]; if (!m) continue;
        const t = to + (flip ? FW - 1 - x : x);
        dst.mat[t] = m; dst.sh[t] = src.sh[s];
      }
    }
  }
  /* Where a frame's pixels come from: "drawn" (by hand), "mirror" (right row from left), "step" (from this row's
     standing frame), or "empty". */
  function frameSource(part, row, col) {
    if (part.own[fi(row, col)]) return "drawn";
    if (col !== 1 && part.autoSteps !== false && part.own[fi(row, 1)]) return "step";
    if (row === 2 && part.mirrorRight !== false && frameSource(part, 1, col) !== "empty") return "mirror";
    return "empty";
  }
  /* The part with every auto frame filled in: { mat, sh } for the whole 144 x 288 sheet. */
  const resolvedCache = new WeakMap();
  function resolve(part, kit) {
    const bob = (kit && kit.bob) || DEFAULT_BOB, anchor = (LAYER[part.layer] || LAYER.top).anchor, b = bob[anchor] || [0, 0, 0];
    const key = part.rev + "|" + b.join(",") + "|" + part.mirrorRight + part.autoSteps + part.own.join("");
    const hit = resolvedCache.get(part); if (hit && hit.key === key) return hit.out;
    const out = { mat: new Uint8Array(N), sh: new Uint8Array(N) };
    const src = { mat: part.mat, sh: part.sh };
    const solve = row => {
      for (let col = 0; col < COLS; col++) {
        const s = frameSource(part, row, col);
        if (s === "drawn") copyFrame(src, out, row, col, row, col);
        else if (s === "step") copyFrame(src, out, row, 1, row, col, { dy: b[col] - b[1] });
        else if (s === "mirror") copyFrame(out, out, 1, col, 2, col, { flip: true });
      }
    };
    solve(0); solve(1); solve(3); solve(2);
    resolvedCache.set(part, { key, out });
    return out;
  }
  /* Before drawing on an auto frame: make it hand-drawn, starting from what it showed. */
  function adopt(part, kit, row, col) {
    if (part.own[fi(row, col)]) return false;
    const r = resolve(part, kit);
    copyFrame(r, part, row, col, row, col);
    part.own[fi(row, col)] = true; part.rev++;
    return true;
  }
  /* Give a frame back to the auto fill (its hand-drawn pixels go). */
  function release(part, row, col) {
    clearFrame(part, row, col); part.own[fi(row, col)] = false; part.rev++;
  }
  function clearFrame(part, row, col) {
    for (let y = 0; y < FH; y++) { const o = (row * FH + y) * SW + col * FW; part.mat.fill(0, o, o + FW); part.sh.fill(0, o, o + FW); }
    part.rev++;
  }
  function setPixel(part, row, col, x, y, mat, shade) {
    if (x < 0 || y < 0 || x >= FW || y >= FH) return;
    const i = (row * FH + y) * SW + col * FW + x;
    part.mat[i] = mat; part.sh[i] = mat ? shade : 0; part.rev++;
  }
  const frameStatus = part => DIRS.map((_, row) => STEPS.map((__, col) => frameSource(part, row, col)));

  /* ---------- dolls ---------- */
  function zFor(part, row) {
    const L = LAYER[part.layer] || LAYER.top;
    if (row !== 3 || !L.flip) return L.z;
    const front = part.upFront == null ? L.flip.front : part.upFront;
    return front ? L.flip.frontZ : L.flip.behindZ;
  }
  function dollParts(doll, kit) {
    return LAYERS.map(l => doll.pick[l.id] && kit.parts.find(p => p.id === doll.pick[l.id])).filter(Boolean);
  }
  /* Stack a list of parts into one slot picture per frame (later layers cover earlier ones). */
  function stack(parts, kit) {
    const P = { w: SW, h: SH, mat: new Uint8Array(N), sh: new Uint8Array(N) };
    const res = parts.map(p => ({ p, r: resolve(p, kit) }));
    for (let row = 0; row < ROWS; row++) {
      const order = res.slice().sort((a, b) => zFor(a.p, row) - zFor(b.p, row));
      for (const { r } of order) for (let col = 0; col < COLS; col++) copyFrame(r, P, row, col, row, col);
    }
    return P;
  }
  /* Slot picture -> RGBA, frame by frame so an outline never leaks into the next cell. */
  function colorSheet(P, colors, opts = {}) {
    const out = new Uint8ClampedArray(N * 4);
    for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++) {
      const F = AD.raster.pic(FW, FH);
      for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) {
        const s = (row * FH + y) * SW + col * FW + x; F.mat[y * FW + x] = P.mat[s]; F.sh[y * FW + x] = P.sh[s];
      }
      const rgba = AD.raster.colorize(F, colors, { outline: opts.outline || "none", strength: opts.shading == null ? 1 : opts.shading });
      AD.raster.blit(out, SW, rgba, FW, FH, col * FW, row * FH);
    }
    return out;
  }
  function renderDoll(doll, kit) {
    return { w: SW, h: SH, data: colorSheet(stack(dollParts(doll, kit), kit), doll.colors, { outline: doll.outline, shading: doll.shading }) };
  }
  function renderPart(part, kit, colors) {
    return { w: SW, h: SH, data: colorSheet(stack([part], kit), colors || kit.preview, { outline: "none" }) };
  }
  function crop(rgba, sw, x0, y0, w, h) {
    const out = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) out.set(rgba.subarray(((y0 + y) * sw + x0) * 4, ((y0 + y) * sw + x0 + w) * 4), y * w * 4);
    return out;
  }
  const frameOf = (img, row, col) => crop(img.data, img.w, col * FW, row * FH, FW, FH);
  /* 8-slot sheet, 576 x 576: MV cuts it into 4 x 2 characters of 3 x 4 frames, so each frame is 48 x 72. */
  function eightSheet(dolls, kit) {
    const out = new Uint8ClampedArray(SW * 4 * SH * 2 * 4);
    dolls.slice(0, 8).forEach((d, i) => { if (d) AD.raster.blit(out, SW * 4, renderDoll(d, kit).data, SW, SH, (i % 4) * SW, ((i / 4) | 0) * SH); });
    return { w: SW * 4, h: SH * 2, data: out };
  }

  /* ---------- pictures from other editors ----------
     A 144 x 288 PNG (drawn in any pixel editor) comes in as a part: each colour snaps to the nearest slot shade of
     the given colours, so draw it with the Drawing colours (Export part PNG gives a sheet that already uses them). */
  const SNAP_MATS = () => { const m = M(); return [m.SKIN, m.HAIR, m.EYEW, m.IRIS, m.A, m.B, m.C, m.LEATHER, m.METAL, m.DARK]; };
  function snapTable(colors, shading = 1) {
    const R = AD.raster.ramps(colors, shading), C = AD.color, t = [];
    for (const m of SNAP_MATS()) R[m].forEach((hex, s) => {
      if (m === M().DARK && s > 0 && s < 3) return; // the line slot has one colour plus a light step
      const rgb = C.hexToRgb(hex); t.push({ m, s, rgb });
    });
    return t;
  }
  function importPart(part, rgba, w, h, colors) {
    if (!(w === SW && h === SH)) throw new Error(`A parts sheet is ${SW} x ${SH} (3 x 4 frames of ${FW} x ${FH}). This picture is ${w} x ${h}.`);
    const table = snapTable(colors), cache = new Map();
    let pixels = 0, off = 0;
    part.mat.fill(0); part.sh.fill(0);
    for (let i = 0; i < N; i++) {
      const a = rgba[i * 4 + 3]; if (a < 128) continue;
      const key = (rgba[i * 4] << 16) | (rgba[i * 4 + 1] << 8) | rgba[i * 4 + 2];
      let best = cache.get(key);
      if (!best) {
        best = { d: Infinity };
        for (const e of table) {
          const d = (e.rgb[0] - rgba[i * 4]) ** 2 + (e.rgb[1] - rgba[i * 4 + 1]) ** 2 + (e.rgb[2] - rgba[i * 4 + 2]) ** 2;
          if (d < best.d) best = { d, m: e.m, s: e.s };
        }
        cache.set(key, best);
      }
      part.mat[i] = best.m; part.sh[i] = best.s; pixels++; if (best.d > 12) off++;
    }
    for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++) part.own[fi(row, col)] = hasPixels(part.mat, row, col);
    part.rev++;
    return { pixels, snapped: off };
  }


  /* ---------- RPG Maker MV Character Generator parts (for learning) ----------
     A generator walk part is TV_<Kind>_pNN.png (144 x 192, coloured) plus TV_<Kind>_pNN_c.png, whose colours say which
     region each pixel belongs to. Each region becomes one colour slot, its colours become the four shades, and every
     frame gets the body stretch, standing on the bottom row of the 48 x 72 frame. Use only inside MV games: the
     generator's terms allow editing for MV games and forbid sharing or selling the parts. */
  const GEN_KEYS = [
    { rgb: [249, 193, 157], slot: "SKIN" }, { rgb: [44, 128, 203], slot: "IRIS" }, { rgb: [79, 65, 60], slot: "HAIR" }
  ];
  const GEN_LAYER = { Body: "body", FrontHair: "hair", RearHair: "back", Clothing: "top", Clothing1: "top", Clothing2: "top",
    Cloak: "back", AccA: "over", AccB: "hat", Glasses: "head", Beard: "head", Ears: "head", Tail: "back", Wing: "back" };
  function generatorInfo(fileName) {
    const m = /^TV_([A-Za-z]+?)(\d*)_p(\d+)(_c)?\.png$/i.exec(String(fileName || ""));
    if (!m) return null;
    const kind = m[1] + m[2];
    return { kind, num: m[3], key: !!m[4], layer: GEN_LAYER[kind] || GEN_LAYER[m[1]] || "over" };
  }
  function importGenerator(part, main, key, stretch = DEFAULT_STRETCH) {
    if (main.w !== 144 || main.h !== 192) throw new Error(`A generator walk part is 144 x 192. This one is ${main.w} x ${main.h}.`);
    if (!key || key.w !== 144 || key.h !== 192) throw new Error("The colour key (the _c.png next to it) is missing or not 144 x 192.");
    const m = M(), C = AD.color, n = 144 * 192, slotOf = new Uint8Array(n), keyName = i => key.data[i * 4 + 3] ? (key.data[i * 4] << 16 | key.data[i * 4 + 1] << 8 | key.data[i * 4 + 2]) : -1;
    /* regions by size: known keys keep their meaning, the others become main cloth, second cloth, trim, leather, metal */
    const count = new Map();
    for (let i = 0; i < n; i++) { if (!main.data[i * 4 + 3]) continue; const k = keyName(i); if (k >= 0 && k !== 0xFFFFFF) count.set(k, (count.get(k) || 0) + 1); }
    const known = new Map(GEN_KEYS.map(g => [g.rgb[0] << 16 | g.rgb[1] << 8 | g.rgb[2], m[g.slot]]));
    const rest = [m.A, m.B, m.C, m.LEATHER, m.METAL], slotFor = new Map();
    [...count.entries()].sort((a, b) => b[1] - a[1]).forEach(([k]) => slotFor.set(k, known.get(k) || rest.shift() || m.METAL));
    const L = (i) => C.hexToOklch(C.rgbToHex([main.data[i * 4], main.data[i * 4 + 1], main.data[i * 4 + 2]])).l;
    for (let i = 0; i < n; i++) {
      if (!main.data[i * 4 + 3]) continue;
      const k = keyName(i);
      if (slotFor.has(k)) slotOf[i] = slotFor.get(k);
      else { const l = L(i); slotOf[i] = l < 0.3 ? m.DARK : l > 0.88 ? m.EYEW : m.METAL; }
    }
    /* shades per slot: the most used colour is the base, lighter ones the light, darker ones shadow and deep */
    const shadeOf = new Uint8Array(n), bySlot = new Map();
    for (let i = 0; i < n; i++) if (slotOf[i]) {
      const c = main.data[i * 4] << 16 | main.data[i * 4 + 1] << 8 | main.data[i * 4 + 2];
      if (!bySlot.has(slotOf[i])) bySlot.set(slotOf[i], new Map());
      const mm = bySlot.get(slotOf[i]); mm.set(c, (mm.get(c) || 0) + 1);
    }
    const shadeMap = new Map();
    for (const [slot, cols] of bySlot) {
      const list = [...cols.entries()].map(([c, k]) => ({ c, k, l: C.hexToOklch(C.rgbToHex([c >> 16 & 255, c >> 8 & 255, c & 255])).l })).sort((a, b) => a.l - b.l);
      const map = new Map();
      if (slot === m.DARK) list.forEach(e => map.set(e.c, 0));
      else {
        const base = list.reduce((a, b) => (b.k > a.k ? b : a)), bi = list.indexOf(base);
        list.forEach((e, j) => map.set(e.c, j === bi ? 2 : j > bi ? 3 : (bi - j <= Math.ceil(bi / 2) ? 1 : 0)));
      }
      shadeMap.set(slot, map);
    }
    for (let i = 0; i < n; i++) if (slotOf[i]) shadeOf[i] = shadeMap.get(slotOf[i]).get(main.data[i * 4] << 16 | main.data[i * 4 + 1] << 8 | main.data[i * 4 + 2]);
    /* stretch each frame and stand it on the bottom row */
    const extra = Math.max(0, Math.min(FH - 48, stretch.extra | 0)), map = rowMap(48, Math.min(48, stretch.head | 0), extra), off = FH - map.length;
    part.mat.fill(0); part.sh.fill(0);
    for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++) {
      for (let r = 0; r < map.length; r++) {
        const sy = row * 48 + map[r], ty = row * FH + off + r;
        for (let x = 0; x < FW; x++) {
          const si = sy * 144 + col * 48 + x, ti = ty * SW + col * FW + x;
          part.mat[ti] = slotOf[si]; part.sh[ti] = slotOf[si] ? shadeOf[si] : 0;
        }
      }
      part.own[fi(row, col)] = hasPixels(part.mat, row, col);
    }
    part.rev++;
    return { regions: slotFor.size };
  }

  /* ---------- files ---------- */
  function packPart(p) {
    const out = []; let i = 0;
    while (i < N) {
      const v = p.mat[i] ? (p.mat[i] << 2) | (p.sh[i] & 3) : 0; let j = i + 1;
      while (j < N && (p.mat[j] ? (p.mat[j] << 2) | (p.sh[j] & 3) : 0) === v) j++;
      out.push(j - i, v); i = j;
    }
    return out.join(",");
  }
  function unpackPart(p, str) {
    p.mat.fill(0); p.sh.fill(0);
    if (!str) return;
    const a = String(str).split(",").map(Number); let k = 0;
    for (let i = 0; i + 1 < a.length; i += 2) {
      const n = a[i], v = a[i + 1];
      if (v) { p.mat.fill(v >> 2, k, k + n); p.sh.fill(v & 3, k, k + n); }
      k += n;
    }
  }
  function serialize(kit) {
    return JSON.stringify({ app: kit.app, v: 1, saved: new Date().toISOString(), frame: kit.frame, bob: kit.bob, guide: kit.guide, stretch: kit.stretch,
      preview: kit.preview,
      parts: kit.parts.map(p => ({ id: p.id, name: p.name, layer: p.layer, own: p.own.map(Number).join(""), mirrorRight: p.mirrorRight,
        autoSteps: p.autoSteps, upFront: p.upFront, learn: p.learn || undefined, px: packPart(p) })),
      dolls: kit.dolls.map(d => ({ id: d.id, name: d.name, pick: d.pick, colors: d.colors, outline: d.outline, shading: d.shading })) });
  }
  function deserialize(text) {
    const d = typeof text === "string" ? JSON.parse(text) : text;
    if (!d || d.app !== "tzero-artdesk-parts" || !Array.isArray(d.parts)) throw new Error("This file is not an Art Desk parts kit.");
    if (d.frame && (d.frame.w !== FW || d.frame.h !== FH)) throw new Error(`This kit uses ${d.frame.w} x ${d.frame.h} frames; this Art Desk draws ${FW} x ${FH}.`);
    const kit = createKit(); kit.parts = []; kit.dolls = [];
    kit.bob = Object.assign(JSON.parse(JSON.stringify(DEFAULT_BOB)), d.bob || {});
    kit.guide = d.guide || (d.heads ? d.heads : "stretch");
    kit.stretch = Object.assign({}, DEFAULT_STRETCH, d.stretch);
    kit.preview = Object.assign({}, AD.sprite.DEFAULT_COLORS, d.preview);
    for (const s of d.parts) {
      const p = createPart(s.name, s.layer); p.id = s.id || p.id;
      p.own = String(s.own || "").padEnd(ROWS * COLS, "0").split("").slice(0, ROWS * COLS).map(c => c === "1");
      p.mirrorRight = s.mirrorRight !== false; p.autoSteps = s.autoSteps !== false; p.upFront = s.upFront == null ? null : !!s.upFront; p.learn = s.learn || null;
      unpackPart(p, s.px); kit.parts.push(p);
    }
    for (const s of d.dolls || []) {
      const doll = createDoll(s.name); doll.id = s.id || doll.id;
      doll.pick = Object.assign({}, s.pick); doll.colors = Object.assign({}, AD.sprite.DEFAULT_COLORS, s.colors);
      doll.outline = s.outline || "none"; doll.shading = s.shading == null ? 1 : s.shading;
      kit.dolls.push(doll);
    }
    if (!kit.dolls.length) kit.dolls.push(createDoll("First doll", kit));
    return kit;
  }
  /* How much of a part is drawn by hand: for the parts list. */
  function drawnCount(part) { return part.own.filter(Boolean).length; }

  AD.parts = { FW, FH, COLS, ROWS, SW, SH, DIRS, STEPS, LAYERS, LAYER, DEFAULT_BOB, DEFAULT_STRETCH, rowMap, guides, fi,
    generatorInfo, importGenerator,
    createPart, clonePart, createDoll, createKit, resolve, adopt, release, clearFrame, setPixel, frameSource, frameStatus, hasPixels,
    zFor, dollParts, stack, colorSheet, renderDoll, renderPart, frameOf, crop, eightSheet, importPart, snapTable,
    serialize, deserialize, drawnCount };
})(typeof window !== "undefined" ? window : globalThis);
