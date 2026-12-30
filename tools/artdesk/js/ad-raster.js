/* TZERØ Art Desk · tiny raster core shared by the walk-sprite and face renderers.
   A picture is a material map (which colour family) plus a shade map (0 deep, 1 shadow, 2 base, 3 light).
   Colours are applied last, so every template recolours cleanly. Pure, no DOM. */
(function (root) {
  const AD = root.AD = root.AD || {};

  const M = { NONE: 0, SKIN: 1, HAIR: 2, EYEW: 3, IRIS: 4, A: 5, B: 6, C: 7, LEATHER: 8, METAL: 9, DARK: 10, MOUTH: 11, BLUSH: 12 };
  const MAT_NAMES = ["", "skin", "hair", "eye white", "eyes", "main cloth", "second cloth", "trim", "leather", "metal", "line", "mouth", "blush"];

  function pic(w, h) { return { w, h, mat: new Uint8Array(w * h), sh: new Uint8Array(w * h) }; }
  function layer(w, h) { const p = pic(w, h); p.on = new Uint8Array(w * h); return p; }

  /* Paint every pixel whose centre passes test(px, py). shade may be a number or fn(px, py). */
  function fill(L, box, test, mat, shade) {
    const x0 = Math.max(0, Math.floor(box[0])), y0 = Math.max(0, Math.floor(box[1]));
    const x1 = Math.min(L.w - 1, Math.ceil(box[2])), y1 = Math.min(L.h - 1, Math.ceil(box[3]));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x + 0.5, py = y + 0.5;
      if (!test(px, py, x, y)) continue;
      const i = y * L.w + x;
      L.on[i] = 1; L.mat[i] = mat;
      L.sh[i] = typeof shade === "function" ? shade(px, py, x, y) : (shade == null ? 2 : shade);
    }
  }
  function set(L, x, y, mat, shade = 2) {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= L.w || y >= L.h) return;
    const i = y * L.w + x; L.on[i] = 1; L.mat[i] = mat; L.sh[i] = shade;
  }
  /* Light comes from the top left. */
  function roundShade(cx, cy, rx, ry, hi = 0.5, lo = -0.5) {
    return (px, py) => {
      const d = -(0.55 * (px - cx) / rx + 0.8 * (py - cy) / ry);
      return d > hi ? 3 : d < lo ? 1 : 2;
    };
  }
  const inEllipse = (cx, cy, rx, ry) => (px, py) => ((px - cx) / rx) ** 2 + ((py - cy) / ry) ** 2 <= 1;
  function ellipse(L, cx, cy, rx, ry, mat, shade) {
    fill(L, [cx - rx - 1, cy - ry - 1, cx + rx + 1, cy + ry + 1], inEllipse(cx, cy, rx, ry), mat,
      shade == null ? roundShade(cx, cy, rx, ry) : shade);
  }
  function segDist(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy || 1e-6;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
    return { d: Math.hypot(px - (ax + t * dx), py - (ay + t * dy)), t, side: (px - ax) * dy - (py - ay) * dx };
  }
  /* A limb: a capsule from a to b, lit on its left. */
  function limb(L, ax, ay, bx, by, w, mat, opts = {}) {
    const r = w / 2, from = opts.from || 0, to = opts.to == null ? 1 : opts.to;
    fill(L, [Math.min(ax, bx) - r - 1, Math.min(ay, by) - r - 1, Math.max(ax, bx) + r + 1, Math.max(ay, by) + r + 1],
      (px, py) => { const s = segDist(px, py, ax, ay, bx, by); return s.d <= r && s.t >= from && s.t <= to; }, mat,
      (px, py) => {
        if (opts.shade != null) return opts.shade;
        const rel = (px - (ax + bx) / 2) / r;
        return rel < -0.55 ? 3 : rel > 0.4 ? 1 : 2;
      });
  }
  /* Polygon (array of [x, y]) by even-odd rule. */
  function inPoly(pts) {
    return (px, py) => {
      let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i], [xj, yj] = pts[j];
        if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) inside = !inside;
      }
      return inside;
    };
  }
  function poly(L, pts, mat, shade) {
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const box = [Math.min(...xs) - 1, Math.min(...ys) - 1, Math.max(...xs) + 1, Math.max(...ys) + 1];
    const cx = (box[0] + box[2]) / 2, w = (box[2] - box[0]) / 2 || 1;
    fill(L, box, inPoly(pts), mat, shade == null ? (px => { const r = (px - cx) / w; return r < -0.6 ? 3 : r > 0.5 ? 1 : 2; }) : shade);
  }

  /* Put a layer on the picture. With edge on, the layer's own border pixels that touch something already
     drawn turn deep: an inner outline in the part's own darkest colour. */
  function stamp(P, L, opts = {}) {
    const edge = opts.edge !== false, W = P.w, H = P.h, n = W * H;
    const dark = edge ? new Uint8Array(n) : null;
    if (edge) for (let i = 0; i < n; i++) {
      if (!L.on[i]) continue;
      const x = i % W, y = (i / W) | 0;
      const nb = [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1];
      for (const j of nb) if (j >= 0 && !L.on[j] && P.mat[j]) { dark[i] = 1; break; }
    }
    for (let i = 0; i < n; i++) {
      if (!L.on[i]) continue;
      if (opts.under && P.mat[i]) continue;
      P.mat[i] = L.mat[i];
      P.sh[i] = dark && dark[i] && L.mat[i] !== M.DARK ? 0 : L.sh[i];
    }
  }
  function mirrorX(P) {
    const Q = pic(P.w, P.h);
    for (let y = 0; y < P.h; y++) for (let x = 0; x < P.w; x++) {
      const a = y * P.w + x, b = y * P.w + (P.w - 1 - x);
      Q.mat[b] = P.mat[a]; Q.sh[b] = P.sh[a];
    }
    return Q;
  }

  /* ---------- colouring ---------- */
  const WHITE = ["#8E94AA", "#C9CDDA", "#EEF0F6", "#FFFFFF"];
  function ramps(colors, strength) {
    const C = AD.color, r = h => C.ramp(h, strength);
    const skin = r(colors.skin), outline = colors.outline || "#2A2233";
    const blushBase = C.oklchToHex({ l: Math.min(0.82, C.hexToOklch(colors.skin).l - 0.04), c: 0.11, h: 18 });
    const o = C.hexToOklch(outline);
    return {
      [M.SKIN]: skin, [M.HAIR]: r(colors.hair), [M.EYEW]: WHITE, [M.IRIS]: r(colors.eyes),
      [M.A]: r(colors.clothA), [M.B]: r(colors.clothB), [M.C]: r(colors.clothC),
      [M.LEATHER]: r(colors.leather), [M.METAL]: r(colors.metal),
      [M.DARK]: [outline, outline, outline, C.oklchToHex({ l: o.l + 0.12, c: o.c, h: o.h })],
      [M.MOUTH]: [skin[0], skin[0], skin[0], skin[1]],
      [M.BLUSH]: [blushBase, blushBase, blushBase, blushBase]
    };
  }
  /* Picture -> RGBA bytes. outline: "colour" (each part's darkest shade), "dark" (one line colour) or "none". */
  function colorize(P, colors, opts = {}) {
    const R = ramps(colors, opts.strength == null ? 1 : opts.strength), W = P.w, H = P.h, n = W * H;
    const out = new Uint8ClampedArray(n * 4), C = AD.color;
    const rgbCache = {};
    const rgb = h => rgbCache[h] || (rgbCache[h] = C.hexToRgb(h));
    for (let i = 0; i < n; i++) {
      const m = P.mat[i]; if (!m) continue;
      const [r, g, b] = rgb(R[m][P.sh[i]]);
      out[i * 4] = r; out[i * 4 + 1] = g; out[i * 4 + 2] = b; out[i * 4 + 3] = 255;
    }
    const mode = opts.outline || "colour";
    if (mode !== "none") {
      const lineRgb = rgb(colors.outline || "#2A2233"), deepCache = {};
      const deep = m => deepCache[m] || (deepCache[m] = (() => {
        const o = C.hexToOklch(R[m][0]);
        return rgb(C.oklchToHex({ l: Math.max(0.12, o.l * 0.55), c: o.c * 0.9, h: o.h }));
      })());
      for (let i = 0; i < n; i++) {
        if (P.mat[i]) continue;
        const x = i % W, y = (i / W) | 0;
        let src = 0;
        for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1])
          if (j >= 0 && P.mat[j]) { src = P.mat[j]; if (src === M.HAIR || src === M.SKIN) break; }
        if (!src) continue;
        const [r, g, b] = mode === "dark" || src === M.DARK ? lineRgb : deep(src);
        out[i * 4] = r; out[i * 4 + 1] = g; out[i * 4 + 2] = b; out[i * 4 + 3] = 255;
      }
    }
    return out;
  }

  /* Paste RGBA block into a bigger RGBA image. */
  function blit(dst, dw, src, sw, sh, dx, dy, scale = 1) {
    for (let y = 0; y < sh * scale; y++) for (let x = 0; x < sw * scale; x++) {
      const s = (((y / scale) | 0) * sw + ((x / scale) | 0)) * 4, d = ((dy + y) * dw + dx + x) * 4;
      dst[d] = src[s]; dst[d + 1] = src[s + 1]; dst[d + 2] = src[s + 2]; dst[d + 3] = src[s + 3];
    }
  }

  /* ---------- run-length packing for touch-up layers (mostly empty) ---------- */
  function packRle(bytes) {
    const u32 = new Uint32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
    const out = [];
    for (let i = 0; i < u32.length;) {
      let j = i + 1; while (j < u32.length && u32[j] === u32[i] && j - i < 65535) j++;
      out.push(j - i, u32[i]); i = j;
    }
    return out.join(",");
  }
  function unpackRle(str, n) {
    const u32 = new Uint32Array(n);
    if (str) { const a = str.split(",").map(Number); let k = 0; for (let i = 0; i < a.length; i += 2) { u32.fill(a[i + 1] >>> 0, k, k + a[i]); k += a[i]; } }
    return new Uint8ClampedArray(u32.buffer);
  }

  AD.raster = { M, MAT_NAMES, pic, layer, fill, set, ellipse, limb, poly, inPoly, inEllipse, roundShade, segDist, stamp, mirrorX,
    ramps, colorize, blit, packRle, unpackRle };
})(typeof window !== "undefined" ? window : globalThis);
