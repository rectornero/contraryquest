/* TZERØ Art Desk · hair and hat templates, written in head units so one template fits both the 48 px walk
   sprite and the 144 px face. u runs across the head (-1 left edge, +1 right edge), v down it (-1 top, +1 chin).
   In side view the face looks toward -u. All shapes are our own maths; nothing is traced from any art. */
(function (root) {
  const AD = root.AD = root.AD || {};
  const R = () => AD.raster;
  const saw = t => Math.abs(((t % 2) + 2) % 2 - 1);

  const STYLES = {
    short:     { label: "Short",      bang: u => -0.28 + 0.12 * saw(u * 3.2), side: [0.8, 0.25] },
    messy:     { label: "Messy",      bang: u => -0.22 + 0.2 * saw(u * 4.1 + 0.3), side: [0.74, 0.45], spikes: 0.13 },
    bob:       { label: "Bob",        bang: u => -0.3 + 0.05 * saw(u * 5), side: [0.68, 0.8], back: { len: 0.85, w: 1.15 } },
    long:      { label: "Long",       bang: u => -0.2 - 0.28 * Math.max(0, 1 - Math.abs(u) * 1.7), side: [0.66, 1.0], back: { len: 1.8, w: 1.04 } },
    sidepart:  { label: "Side part",  bang: u => -0.52 + 0.4 * (u + 1) / 2 + 0.05 * saw(u * 4), side: [0.7, 0.55], back: { len: 0.6, w: 1.1 } },
    ponytail:  { label: "Ponytail",   bang: u => -0.3 + 0.08 * saw(u * 4), side: [0.8, 0.3], extra: "ponytail" },
    twintails: { label: "Twin tails", bang: u => -0.3 + 0.04 * saw(u * 6), side: [0.78, 0.35], extra: "twintails" },
    bun:       { label: "Bun",        bang: u => -0.3 + 0.06 * saw(u * 5), side: [0.8, 0.3], extra: "bun" },
    braid:     { label: "Braid",      bang: u => -0.2 - 0.24 * Math.max(0, 1 - Math.abs(u) * 1.8), side: [0.74, 0.4], extra: "braid" },
    spiky:     { label: "Spiky",      bang: u => -0.34 + 0.24 * saw(u * 3.5), side: [0.8, 0.2], spikes: 0.2 },
    cropped:   { label: "Cropped",    bang: u => -0.6 + 0.04 * saw(u * 6), side: [0.95, -0.15], cap: 1.04 }
  };
  const HATS = {
    none: { label: "None" }, hood: { label: "Hood" }, wizard: { label: "Wizard hat" }, headband: { label: "Headband" },
    circlet: { label: "Circlet" }, helmet: { label: "Helmet" }, cap: { label: "Cap" }, bandana: { label: "Bandana" }
  };

  /* Shared helpers: wrap a head-unit test into a pixel test over the right box. */
  function region(L, head, box, test, mat, shade) {
    const { cx, cy, rx, ry } = head;
    R().fill(L, [cx + box[0] * rx, cy + box[1] * ry, cx + box[2] * rx, cy + box[3] * ry],
      (px, py) => test((px - cx) / rx, (py - cy) / ry), mat,
      typeof shade === "function" ? (px, py) => shade((px - cx) / rx, (py - cy) / ry) : shade);
  }
  function capsule(L, head, a, b, w, mat, shadeFn) {
    const { cx, cy, rx, ry } = head;
    const ax = cx + a[0] * rx, ay = cy + a[1] * ry, bx = cx + b[0] * rx, by = cy + b[1] * ry, r = w * rx / 2;
    R().fill(L, [Math.min(ax, bx) - r - 1, Math.min(ay, by) - r - 1, Math.max(ax, bx) + r + 1, Math.max(ay, by) + r + 1],
      (px, py) => R().segDist(px, py, ax, ay, bx, by).d <= r, mat,
      shadeFn || ((px, py) => { const s = R().segDist(px, py, ax, ay, bx, by); const rel = s.side / (Math.hypot(bx - ax, by - ay) || 1) / r; return rel > 0.45 ? 3 : rel < -0.4 ? 1 : 2; }));
  }
  /* Hanging mass: narrows toward the tips, rounded ends, a few strand lines. */
  const massTest = (B, v0) => (u, v) => {
    if (v <= v0 || v >= B.len) return false;
    const t = Math.max(0, (v - 0.4) / Math.max(0.1, B.len - 0.4));
    const w = B.w * (1 - 0.22 * t);
    const tip = B.len - 0.32 * (1 - Math.sqrt(Math.max(0, 1 - (u / w) ** 2)));
    return Math.abs(u) <= w && v < B.len - (B.len - tip) * 0.0 - Math.max(0, Math.abs(u) / w - 0.55) * 0.55;
  };
  const massShade = B => (u, v) => {
    if (v > B.len - 0.22) return 1;
    if (v > 0.25 && saw(u * 3.1 + 0.5) > 0.86) return 1;
    return u > 0.55 ? 1 : u < -0.6 ? 3 : 2;
  };
  const hairShade = (u, v) => {
    if (v > -0.66 && v < -0.5 && u > -0.62 && u < 0.18) return 3;
    const d = -(0.5 * u + 0.75 * v);
    return d > 0.62 ? 3 : d < -0.42 || v > 0.75 ? 1 : 2;
  };

  /* Draw hair into two layers: back (hangs behind the head) and front (cap, fringe, locks).
     view: "front" | "back" | "side" (side = facing left). */
  function drawHair(back, front, styleId, head, view) {
    const st = STYLES[styleId] || STYLES.short, H = AD.raster.M.HAIR;
    const capR = st.cap || 1.1, spikes = st.spikes || 0;
    const inCap = (u, v) => {
      const r = Math.sqrt((u * u) / (capR * capR) + ((v + 0.05) ** 2) / ((capR + 0.02) ** 2));
      if (r <= 1) return true;
      if (spikes && v < -0.25) { const th = Math.atan2(v, u); return r <= 1 + spikes * Math.min(1, (-0.25 - v) * 2.5) * saw(th * 2.3 + 0.4); }
      return false;
    };
    const box = [-1.6, -1.6, 1.6, 1.2];
    const B = st.back;
    if (view === "front") {
      region(front, head, box, (u, v) => inCap(u, v) && (v < st.bang(u) || (Math.abs(u) > st.side[0] && v < st.side[1])), H, hairShade);
      if (B) region(back, head, [-1.4, -0.4, 1.4, B.len + 0.1], massTest(B, -0.3), H, massShade(B));
    } else if (view === "back") {
      const nape = Math.max(0.55, st.side[1] + 0.1);
      region(front, head, box, (u, v) => inCap(u, v) && v < nape, H, hairShade);
      if (B) region(front, head, [-1.4, -0.4, 1.4, B.len + 0.1], massTest(B, 0), H, massShade(B));
    } else {
      const fb = Math.min(-0.26, st.bang(-0.6));
      region(front, head, box, (u, v) => {
        const uu = u - 0.06;
        if (!inCap(uu, v)) return false;
        if (v < (uu < -0.2 ? fb : uu < 0.05 ? Math.min(fb + 0.1, -0.12) : 9)) return true;
        const nape = B ? 1.2 : Math.max(0.5, st.side[1] + 0.22);
        if (uu > 0.05 + 0.28 * Math.max(0, v) && v < nape) return true;
        return uu > -0.15 && v < st.side[1] - 0.1 && st.side[1] > 0.3;
      }, H, hairShade);
      if (B) region(back, head, [-0.2, -0.4, B.w + 0.4, B.len + 0.1],
        (u, v) => { const t = Math.max(0, (v - 0.4) / Math.max(0.1, B.len - 0.4)); return u > -0.05 + 0.15 * t && u <= B.w + 0.1 - 0.25 * t && v > -0.3 && v < B.len - Math.max(0, u - B.w + 0.4) * 0.9; }, H,
        (u, v) => v > B.len - 0.22 ? 1 : v > 0.3 && saw(v * 2.4) > 0.9 ? 1 : 2);
    }
    extras(back, front, st.extra, head, view);
  }

  function extras(back, front, kind, head, view) {
    const H = AD.raster.M.HAIR;
    if (!kind) return;
    if (kind === "ponytail") {
      if (view === "front") capsule(back, head, [0.82, -0.62], [1.12, 0.75], 0.34, H);
      else if (view === "back") { capsule(front, head, [0, -0.6], [0.02, 0.1], 0.36, H); capsule(front, head, [0.02, 0.1], [0.08, 1.7], 0.44, H); }
      else capsule(back, head, [0.95, -0.5], [1.38, 1.1], 0.42, H);
    } else if (kind === "twintails") {
      for (const s of [-1, 1]) {
        const tgt = view === "side" ? (s < 0 ? null : back) : view === "back" ? front : back;
        if (!tgt) continue;
        if (view === "side") capsule(tgt, head, [0.72, -0.35], [1.02, 1.5], 0.44, H);
        else capsule(tgt, head, [s * 0.98, -0.38], [s * 1.24, 1.5], 0.44, H);
      }
    } else if (kind === "bun") {
      const c = view === "side" ? [0.55, -0.98] : [0, -1.05];
      region(view === "front" ? back : front, head, [c[0] - 0.5, c[1] - 0.5, c[0] + 0.5, c[1] + 0.5],
        (u, v) => (u - c[0]) ** 2 + (v - c[1]) ** 2 <= 0.38 ** 2, H, (u, v) => (v < c[1] - 0.1 && u < c[0]) ? 3 : (u > c[0] + 0.15 ? 1 : 2));
    } else if (kind === "braid") {
      const knot = (u, v, a, b) => { const t = (v - a[1]) / (b[1] - a[1]); return saw(t * 7) > 0.5 ? 1 : 2; };
      if (view === "front") { const a = [-0.86, 0.45], b = [-0.98, 1.75]; capsule(front, head, a, b, 0.32, H, (px, py) => knot(0, (py - head.cy) / head.ry, a, b)); }
      else if (view === "back") { const a = [0, 0.3], b = [0.02, 1.95]; capsule(front, head, a, b, 0.32, H, (px, py) => knot(0, (py - head.cy) / head.ry, a, b)); }
      else { const a = [0.78, 0.3], b = [0.9, 1.8]; capsule(back, head, a, b, 0.32, H, (px, py) => knot(0, (py - head.cy) / head.ry, a, b)); }
    }
  }

  /* Hats sit over the hair. mat: the colour family to use (trim by default). */
  function drawHat(L, behind, hatId, head, view) {
    const M = AD.raster.M, C = M.C;
    if (!hatId || hatId === "none") return;
    const round = (u, v) => { const d = -(0.5 * u + 0.75 * v); return d > 0.6 ? 3 : d < -0.45 ? 1 : 2; };
    if (hatId === "hood") {
      const outer = (u, v) => (u * u) / 1.2 ** 2 + ((v + 0.04) ** 2) / 1.16 ** 2 <= 1;
      const open = view === "front" ? (u, v) => (u * u) / 0.8 ** 2 + ((v - 0.2) ** 2) / 0.9 ** 2 < 1
        : view === "side" ? (u, v) => ((u + 0.3) ** 2) / 0.66 ** 2 + ((v - 0.18) ** 2) / 0.86 ** 2 < 1 : () => false;
      region(L, head, [-1.5, -1.5, 1.5, 1.6], (u, v) => (outer(u, v) && !open(u, v)) ||
        (v > 0.6 && v < 1.18 && Math.abs(u) < 1.16 - (v - 0.6) * 0.2 && !(view !== "back" && open(u, v))), C, round);
      if (view === "back") region(L, head, [-0.4, 1, 0.4, 2], (u, v) => v >= 1.1 && v < 1.55 && Math.abs(u) < 0.32 * (1.55 - v) / 0.45, C, 1);
    } else if (hatId === "wizard") {
      const tip = view === "side" ? [1.1, -1.5] : [0.78, -1.5];
      const base = view === "side" ? [[-0.66, -0.56], [0.8, -0.56]] : [[-0.74, -0.56], [0.74, -0.56]];
      region(L, head, [-1.6, -1.7, 1.6, -0.2], (u, v) => {
        const brim = (u * u) / (view === "side" ? 1.45 : 1.32) ** 2 + ((v + 0.5) ** 2) / 0.19 ** 2 <= 1;
        return brim || AD.raster.inPoly([base[0], base[1], [tip[0] - 0.05, tip[1] + 0.25], tip, [tip[0] - 0.35, tip[1] + 0.2]])(u, v);
      }, C, (u, v) => v > -0.62 && v < -0.5 && Math.abs(u) < 0.78 ? 1 : round(u, v));
      region(L, head, [-1, -0.8, 1, -0.4], (u, v) => v > -0.72 && v < -0.6 && Math.abs(u - (view === "side" ? 0.07 : 0)) < 0.7, M.B, 2);
    } else if (hatId === "headband" || hatId === "circlet") {
      const metal = hatId === "circlet", top = metal ? -0.5 : -0.54, bot = metal ? -0.4 : -0.36;
      region(L, head, [-1.3, -0.7, 1.3, -0.2], (u, v) => v > top && v < bot && (u * u) / 1.12 ** 2 + ((v + 0.05) ** 2) / 1.14 ** 2 <= 1 &&
        (view !== "side" || u > -1.05), metal ? M.METAL : C, (u, v) => (v < (top + bot) / 2 ? 3 : 2));
      if (metal && view !== "back") { const gu = view === "side" ? -0.88 : 0; region(L, head, [gu - 0.3, -0.7, gu + 0.3, -0.2], (u, v) => Math.abs(u - gu) < 0.13 && v > -0.6 && v < -0.32, C, 3); }
      if (!metal) {
        const tgt = view === "front" ? behind : L;
        if (view === "side") capsule(tgt, head, [1.05, -0.45], [1.38, 0.05], 0.15, C);
        else capsule(tgt, head, [view === "back" ? 0.1 : 0.95, -0.45], [view === "back" ? 0.3 : 1.25, 0.1], 0.15, C);
      }
    } else if (hatId === "helmet") {
      region(L, head, [-1.3, -1.3, 1.3, 0.7], (u, v) => {
        const dome = (u * u) / 1.17 ** 2 + ((v + 0.02) ** 2) / 1.17 ** 2 <= 1 && v < -0.08;
        const guard = view !== "front" && u > (view === "side" ? 0.35 : -1.2) && v < 0.5 && (u * u) / 1.2 ** 2 + (v ** 2) / 1.18 ** 2 <= 1 && view !== "front";
        return dome || (view === "back" && v < 0.45 && (u * u) / 1.17 ** 2 + (v ** 2) / 1.17 ** 2 <= 1) || (view === "side" && guard);
      }, M.METAL, (u, v) => v > -0.22 && v < -0.08 ? 3 : round(u, v));
      if (view === "front") region(L, head, [-0.2, -0.3, 0.2, 0.3], (u, v) => Math.abs(u) < 0.08 && v > -0.12 && v < 0.2, M.METAL, 2);
    } else if (hatId === "cap") {
      region(L, head, [-1.3, -1.3, 1.3, -0.1], (u, v) => (u * u) / 1.14 ** 2 + ((v + 0.05) ** 2) / 1.12 ** 2 <= 1 && v < -0.32, M.B, round);
      if (view === "front") region(L, head, [-1.2, -0.5, 1.2, -0.1], (u, v) => v >= -0.36 && v < -0.22 && Math.abs(u) < 0.98, M.B, 1);
      if (view === "side") region(L, head, [-1.6, -0.6, -0.4, -0.1], (u, v) => ((u + 1.0) ** 2) / 0.5 ** 2 + ((v + 0.32) ** 2) / 0.11 ** 2 <= 1, M.B, 1);
    } else if (hatId === "bandana") {
      region(L, head, [-1.3, -1.3, 1.3, -0.2], (u, v) => (u * u) / 1.13 ** 2 + ((v + 0.05) ** 2) / 1.12 ** 2 <= 1 && v < -0.36 + (view === "side" ? Math.max(0, u) * 0.25 : 0), C, round);
      const tgt = view === "front" ? behind : L;
      if (view === "side") { capsule(tgt, head, [1.02, -0.35], [1.35, 0.15], 0.17, C); capsule(tgt, head, [1.02, -0.35], [1.42, -0.1], 0.15, C); }
      else capsule(tgt, head, [view === "back" ? 0 : 0.98, -0.35], [view === "back" ? 0.1 : 1.24, 0.2], 0.17, C);
    }
  }

  AD.hair = { STYLES, HATS, drawHair, drawHat, region, capsule };
})(typeof window !== "undefined" ? window : globalThis);
