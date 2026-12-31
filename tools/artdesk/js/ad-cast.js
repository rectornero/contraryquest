/* TZERØ Art Desk · the cast: characters, their touch-up layers, saving, and MV sheet layouts. Pure, no DOM.
   A touch-up layer is RGBA over the template: alpha 0 = keep the template pixel, alpha 1 = erase it, alpha >= 2 = this colour. */
(function (root) {
  const AD = root.AD = root.AD || {};
  const KINDS = { walk: { w: 144, h: 192 }, face: { w: 288, h: 288 } };
  const ERASE = 1;

  let seq = 0;
  const newId = () => "c" + Date.now().toString(36) + (seq++).toString(36);
  function blankTouch(kind) { const k = KINDS[kind]; return new Uint8ClampedArray(k.w * k.h * 4); }
  function create(name, look) {
    const l = look || {};
    return { id: newId(), name: name || "New character",
      params: Object.assign({}, AD.sprite.DEFAULT_PARAMS, l.params), colors: Object.assign({}, AD.sprite.DEFAULT_COLORS, l.colors),
      touch: { walk: blankTouch("walk"), face: blankTouch("face") }, base: { walk: true, face: true }, expr: JSON.parse(JSON.stringify(l.expr || {})) };
  }
  function clone(ch) {
    const c = create(ch.name + " copy", { params: ch.params, colors: ch.colors, expr: ch.expr });
    c.touch.walk.set(ch.touch.walk); c.touch.face.set(ch.touch.face); c.base = Object.assign({}, ch.base);
    return c;
  }

  /* Template picture, cached by look. */
  const cache = new Map();
  function baseImage(ch, kind) {
    const key = kind + JSON.stringify(ch.params) + JSON.stringify(ch.colors) + (kind === "face" ? JSON.stringify(ch.expr || {}) : "");
    if (cache.has(key)) return cache.get(key);
    const img = kind === "walk" ? AD.sprite.renderWalk(ch.params, ch.colors) : AD.face.renderFaceGrid(ch.params, ch.colors, ch.expr);
    if (cache.size > 40) cache.delete(cache.keys().next().value);
    cache.set(key, img);
    return img;
  }
  function compose(ch, kind, opts = {}) {
    const showBase = opts.base == null ? (ch.base ? ch.base[kind] !== false : true) : opts.base;
    const base = baseImage(ch, kind), t = ch.touch[kind], out = new Uint8ClampedArray(base.length);
    for (let i = 0; i < base.length; i += 4) {
      const a = t[i + 3];
      if (a >= 2) { out[i] = t[i]; out[i + 1] = t[i + 1]; out[i + 2] = t[i + 2]; out[i + 3] = 255; }
      else if (a === 0 && showBase) { out[i] = base[i]; out[i + 1] = base[i + 1]; out[i + 2] = base[i + 2]; out[i + 3] = base[i + 3]; }
    }
    return out;
  }
  /* Copy everything into touch-ups: later template changes no longer show. */
  function freeze(ch, kind) {
    const img = compose(ch, kind), t = ch.touch[kind];
    for (let i = 0; i < img.length; i += 4) {
      if (img[i + 3]) { t[i] = img[i]; t[i + 1] = img[i + 1]; t[i + 2] = img[i + 2]; t[i + 3] = 255; }
      else { t[i] = t[i + 1] = t[i + 2] = 0; t[i + 3] = ERASE; }
    }
  }
  /* Bring an outside PNG (RGBA) in as touch-ups. Walk: a 144 x 192 sheet, or slot 0-7 of a 576 x 384 sheet. */
  function importWalk(ch, rgba, w, h, slot = 0) {
    let sx = 0, sy = 0;
    if (w === 576 && h === 384) { sx = (slot % 4) * 144; sy = ((slot / 4) | 0) * 192; }
    else if (!(w === 144 && h === 192)) throw new Error(`A walk sheet is 144 x 192 (one character) or 576 x 384 (eight). This picture is ${w} x ${h}.`);
    const t = ch.touch.walk;
    for (let y = 0; y < 192; y++) for (let x = 0; x < 144; x++) {
      const s = ((sy + y) * w + sx + x) * 4, d = (y * 144 + x) * 4;
      if (rgba[s + 3] >= 128) { t[d] = rgba[s]; t[d + 1] = rgba[s + 1]; t[d + 2] = rgba[s + 2]; t[d + 3] = 255; }
      else { t[d] = t[d + 1] = t[d + 2] = 0; t[d + 3] = ERASE; }
    }
  }
  const touchCount = (ch, kind) => { let n = 0; const t = ch.touch[kind]; for (let i = 3; i < t.length; i += 4) if (t[i]) n++; return n; };

  /* ---------- MV layouts ---------- */
  function upscale(rgba, w, h, s) {
    const out = new Uint8ClampedArray(w * s * h * s * 4);
    AD.raster.blit(out, w * s, rgba, w, h, 0, 0, s);
    return out;
  }
  /* Face sheet of one character: page 0 = moods 1-8 (Name.png), page 1 = moods 9-16 (Name_2.png); 576 x 288 each. */
  function faceSheet(ch, page = 0) {
    const full = compose(ch, "face"), half = full.subarray(page * 288 * 144 * 4, (page + 1) * 288 * 144 * 4);
    return { w: 576, h: 288, data: upscale(half, 288, 144, 2) };
  }
  function walkSheet(ch) { return { w: 144, h: 192, data: compose(ch, "walk") }; }
  /* 8-slot sheet. slots: array of up to 8 { ch, mood } or null. kind walk -> 576 x 384, face -> 576 x 288. */
  function eightSheet(slots, kind) {
    if (kind === "walk") {
      const out = new Uint8ClampedArray(576 * 384 * 4);
      slots.slice(0, 8).forEach((s, i) => { if (s && s.ch) AD.raster.blit(out, 576, compose(s.ch, "walk"), 144, 192, (i % 4) * 144, ((i / 4) | 0) * 192); });
      return { w: 576, h: 384, data: out };
    }
    const out = new Uint8ClampedArray(576 * 288 * 4);
    slots.slice(0, 8).forEach((s, i) => {
      if (!s || !s.ch) return;
      const m = Math.max(0, AD.face.MOODS.findIndex(x => x.id === (s.mood || "neutral")));
      const full = compose(s.ch, "face"), one = new Uint8ClampedArray(72 * 72 * 4);
      const ox = (m % 4) * 72, oy = ((m / 4) | 0) * 72;
      for (let y = 0; y < 72; y++) one.set(full.subarray(((oy + y) * 288 + ox) * 4, ((oy + y) * 288 + ox + 72) * 4), y * 72 * 4); // 4 moods per row
      AD.raster.blit(out, 576, one, 72, 72, (i % 4) * 144, ((i / 4) | 0) * 144, 2);
    });
    return { w: 576, h: 288, data: out };
  }
  /* MV file names: "$" marks a single-character sheet. Keep names safe for Windows. */
  function safeName(n) { return String(n || "Character").replace(/[\\/:*?"<>|]+/g, "").replace(/\s+/g, "_").slice(0, 40) || "Character"; }

  /* ---------- saving ---------- */
  function serialize(cast, extra = {}) {
    return JSON.stringify(Object.assign({ app: "tzero-artdesk", v: 2, saved: new Date().toISOString(),
      cast: cast.map(c => ({ id: c.id, name: c.name, params: c.params, colors: c.colors, base: c.base, expr: c.expr || {},
        walk: AD.raster.packRle(c.touch.walk), face: AD.raster.packRle(c.touch.face) })) }, extra));
  }
  function deserialize(text) {
    const d = typeof text === "string" ? JSON.parse(text) : text;
    if (!d || d.app !== "tzero-artdesk" || !Array.isArray(d.cast)) throw new Error("This file is not an Art Desk cast file.");
    return d.cast.map(c => {
      const ch = create(c.name, { params: c.params, colors: c.colors, expr: c.expr });
      ch.id = c.id || ch.id; ch.base = Object.assign({ walk: true, face: true }, c.base);
      ch.touch.walk = AD.raster.unpackRle(c.walk, 144 * 192); 
      // v1 files held 8 faces (288 x 144); they become the top half of the 16-face grid.
      const old = !(d.v >= 2), f = AD.raster.unpackRle(c.face, 288 * (old ? 144 : 288));
      ch.touch.face.set(f.subarray(0, Math.min(f.length, ch.touch.face.length)));
      return ch;
    });
  }

  AD.cast = { KINDS, ERASE, create, clone, compose, baseImage, freeze, importWalk, touchCount, faceSheet, walkSheet, eightSheet, upscale, safeName, serialize, deserialize };
})(typeof window !== "undefined" ? window : globalThis);
