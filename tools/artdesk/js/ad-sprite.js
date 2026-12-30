/* TZERØ Art Desk · walk-sprite templates for RPG Maker MV.
   One character = 3 frames x 4 directions of 48 x 48 px (sheet 144 x 192). Rows: down, left, right, up.
   Columns: step A, stand, step B (MV plays 0,1,2,1). Every part is drawn by our own maths from a simple rig. */
(function (root) {
  const AD = root.AD = root.AD || {};
  const FW = 48, FH = 48;
  const DIRS = ["down", "left", "right", "up"];

  const CATALOG = {
    build: { label: "Build", items: { slim: "Slim", regular: "Regular", sturdy: "Sturdy" } },
    hair: { label: "Hair", items: null }, // filled from AD.hair.STYLES
    hat: { label: "Headwear", items: null },
    eyes: { label: "Eyes", items: { round: "Round", big: "Big", sharp: "Sharp", sleepy: "Sleepy", calm: "Closed", dot: "Dot" } },
    top: { label: "Top", items: { tunic: "Tunic", shirtvest: "Shirt and vest", robe: "Robe", armor: "Armour", dress: "Dress", coat: "Long coat", tank: "Sleeveless" } },
    bottom: { label: "Legs", items: { pants: "Trousers", shorts: "Shorts", skirt: "Skirt", leggings: "Leggings" } },
    shoes: { label: "Feet", items: { boots: "Boots", shoes: "Shoes", sandals: "Sandals", bare: "Bare feet" } }
  };
  const TOGGLES = { cape: "Cape", scarf: "Scarf", glasses: "Glasses", backpack: "Backpack", blush: "Blush", mouth: "Mouth" };

  const DEFAULT_PARAMS = { build: "regular", hair: "short", hat: "none", eyes: "round", top: "tunic", bottom: "pants", shoes: "boots",
    cape: false, scarf: false, glasses: false, backpack: false, blush: false, mouth: true, outline: "colour", shading: 1 };
  const DEFAULT_COLORS = { skin: "#F6D2B4", hair: "#7A4F2E", eyes: "#3B5FA0", clothA: "#4F7A3A", clothB: "#8A6A44", clothC: "#C9A84E",
    leather: "#5A3E28", metal: "#9AA3AE", outline: "#2A2233" };

  function catalog() {
    if (!CATALOG.hair.items) {
      CATALOG.hair.items = Object.fromEntries(Object.entries(AD.hair.STYLES).map(([k, v]) => [k, v.label]));
      CATALOG.hat.items = Object.fromEntries(Object.entries(AD.hair.HATS).map(([k, v]) => [k, v.label]));
    }
    return CATALOG;
  }

  /* ---------- rig: where the body parts sit for one direction and frame ---------- */
  function rig(view, frame, build) {
    const bob = frame === 1 ? 0 : -1;
    const dw = build === "slim" ? -0.6 : build === "sturdy" ? 0.9 : 0;
    const lw = build === "slim" ? -0.4 : build === "sturdy" ? 0.5 : 0;
    if (view !== "side") {
      const aL = view === "up" ? (frame === 2 ? -1 : 0) : (frame === 0 ? -1 : 0);
      const aR = view === "up" ? (frame === 0 ? -1 : 0) : (frame === 2 ? -1 : 0);
      const liftL = frame === 0 ? 2 : 0, liftR = frame === 2 ? 2 : 0;
      return {
        view, bob, dw, head: { cx: 24, cy: 14.5 + bob, rx: 10.6, ry: 10.2 },
        torso: [[17 - dw, 23.5 + bob], [31 + dw, 23.5 + bob], [30 + dw, 35 + bob], [18 - dw, 35 + bob]],
        top: 23.5 + bob, waist: 31.5 + bob, hip: 35 + bob, half: 6.5 + dw,
        arms: [
          { a: [16.3 - dw, 25.8 + bob], b: [15.6 - dw, 33.2 + bob + aL], w: 3.3 + lw, near: true },
          { a: [31.7 + dw, 25.8 + bob], b: [32.4 + dw, 33.2 + bob + aR], w: 3.3 + lw, near: true }
        ],
        legs: [
          { a: [20.6 - dw * 0.5, 34.5 + bob], b: [20.6 - dw * 0.5, 43.5 - liftL], w: 4.2 + lw, near: true },
          { a: [27.4 + dw * 0.5, 34.5 + bob], b: [27.4 + dw * 0.5, 43.5 - liftR], w: 4.2 + lw, near: true }
        ]
      };
    }
    const nearA = frame === 0 ? [19.5, 43] : frame === 2 ? [28.5, 43.5] : [23, 43.5];
    const farA = frame === 0 ? [28.5, 43.5] : frame === 2 ? [19.5, 43] : [25.4, 43.5];
    const nearH = frame === 0 ? [27.6, 32.6] : frame === 2 ? [20.8, 32.6] : [24.4, 33.5];
    const farH = frame === 0 ? [20.8, 32.6] : frame === 2 ? [27.6, 32.6] : [25, 33.5];
    return {
      view, bob, dw, head: { cx: 23.2, cy: 14.5 + bob, rx: 10.2, ry: 10.2 },
      torso: [[19 - dw * 0.5, 23.5 + bob], [29 + dw * 0.5, 23.5 + bob], [29 + dw * 0.5, 35 + bob], [19.5 - dw * 0.5, 35 + bob]],
      top: 23.5 + bob, waist: 31.5 + bob, hip: 35 + bob, half: 5 + dw * 0.5,
      arms: [
        { a: [24.8, 26 + bob], b: [farH[0], farH[1] + bob], w: 3.1 + lw, near: false },
        { a: [24.2, 26 + bob], b: [nearH[0], nearH[1] + bob], w: 3.2 + lw, near: true }
      ],
      legs: [
        { a: [25, 34.5 + bob], b: farA, w: 4 + lw, near: false },
        { a: [23.6, 34.5 + bob], b: nearA, w: 4.1 + lw, near: true }
      ]
    };
  }

  /* ---------- outfit rules: which colour family covers which zone ---------- */
  function zones(p) {
    const M = AD.raster.M;
    const sleeve = { tunic: [M.A, 1], shirtvest: [M.B, 1], robe: [M.A, 1], armor: [M.A, 1], dress: [M.A, 0.42], coat: [M.A, 1], tank: [M.SKIN, 0] }[p.top] || [M.A, 1];
    const torso = { tunic: M.A, shirtvest: M.B, robe: M.A, armor: M.A, dress: M.A, coat: M.B, tank: M.A }[p.top] || M.A;
    const covered = p.top === "robe";
    const leg = p.top === "dress" ? [M.SKIN, 0] : { pants: [M.B, 1], shorts: [M.B, 0.45], skirt: [M.SKIN, 0], leggings: [M.C, 1] }[p.bottom] || [M.B, 1];
    return { sleeve, torso, leg, covered };
  }

  /* ---------- eyes: tiny pixel grids for the left eye (k line, w white, i iris, j iris shadow) ---------- */
  const EYES = {
    round:  { w: 2, rows: ["kk", "wi", "ij"], dy: 0 },
    big:    { w: 3, rows: ["kkk", "kwi", "kij", ".jj"], dy: -1 },
    sharp:  { w: 3, rows: ["kkk", ".wi", ".ij"], dy: 0 },
    sleepy: { w: 2, rows: ["kk", "ij"], dy: 1 },
    calm:   { w: 3, rows: [".k.", "k.k"], dy: 1 },
    dot:    { w: 1, rows: ["k", "k"], dy: 1 }
  };
  function drawEyes(L, p, r) {
    const M = AD.raster.M, e = EYES[p.eyes] || EYES.round;
    const top = Math.round(r.head.cy + 0.15 * r.head.ry) + e.dy - 1;
    const map = { k: [M.DARK, 2], w: [M.EYEW, 3], i: [M.IRIS, 2], j: [M.IRIS, 1] };
    const put = (x0, mirror, maxW) => e.rows.forEach((row, dy) => [...row].forEach((ch, dx) => {
      if (ch === "." || dx >= maxW) return;
      const x = mirror ? x0 - dx : x0 + dx, [m, s] = map[ch];
      AD.raster.set(L, x, top + dy, m, s);
    }));
    if (r.view === "down") {
      const x0 = 20 - e.w + (e.w === 1 ? 0 : e.w === 3 ? 1 : 0);
      put(x0, false, 9); put(47 - x0, true, 9);
      if (p.mouth) { AD.raster.set(L, 23, top + 4, M.MOUTH, 0); AD.raster.set(L, 24, top + 4, M.MOUTH, 0); }
      if (p.blush) for (const x of [16, 17, 30, 31]) AD.raster.set(L, x, top + 3, M.BLUSH, 2);
    } else if (r.view === "side") {
      put(15, false, Math.min(2, e.w));
      if (p.mouth) AD.raster.set(L, 14, top + 4, M.MOUTH, 0);
      if (p.blush) for (const x of [16, 17]) AD.raster.set(L, x, top + 3, M.BLUSH, 2);
    }
    if (p.glasses && r.view !== "up") {
      const gy = top - 1;
      if (r.view === "down") {
        for (const x of [17, 18, 19, 20, 27, 28, 29, 30]) AD.raster.set(L, x, gy, M.METAL, 3);
        for (const x of [21, 22, 25, 26]) AD.raster.set(L, x, gy + 1, M.METAL, 2);
        for (const x of [16, 31]) AD.raster.set(L, x, gy + 1, M.METAL, 1);
      } else { for (const x of [14, 15, 16, 17]) AD.raster.set(L, x, gy, M.METAL, 3); for (const x of [18, 19, 20, 21]) AD.raster.set(L, x, gy + 1, M.METAL, 1); }
    }
  }

  /* ---------- one frame ---------- */
  function renderFrame(params, dirIndex, frame) {
    const p = Object.assign({}, DEFAULT_PARAMS, params);
    const Rs = AD.raster, M = Rs.M, view = DIRS[dirIndex] === "left" || DIRS[dirIndex] === "right" ? "side" : DIRS[dirIndex];
    const r = rig(view === "side" ? "side" : view, frame, p.build);
    const P = Rs.pic(FW, FH), Z = zones(p);
    const L = () => Rs.layer(FW, FH);
    const put = (fn, opts) => { const l = L(); fn(l); Rs.stamp(P, l, opts); };
    const hairView = view === "down" ? "front" : view === "up" ? "back" : "side";
    const hb = L(), hf = L(), hatL = L(), hatBehind = L();
    AD.hair.drawHair(hb, hf, p.hair, r.head, hairView);
    AD.hair.drawHat(hatL, hatBehind, p.hat, r.head, hairView);

    const drawLeg = (l, g, far) => {
      const sh = far ? 1 : null;
      Rs.limb(l, g.a[0], g.a[1], g.b[0], g.b[1], g.w, M.SKIN, { shade: sh });
      if (Z.leg[1] > 0) Rs.limb(l, g.a[0], g.a[1], g.b[0], g.b[1], g.w, Z.leg[0], { to: Z.leg[1], shade: sh });
      if (p.shoes === "boots") Rs.limb(l, g.a[0], g.a[1], g.b[0], g.b[1], g.w + 0.4, M.LEATHER, { from: 0.66, shade: sh });
      const fx = g.b[0], fy = g.b[1];
      const box = view === "side" ? [fx - 3.2, fy - 0.5, fx + 1.6, fy + 2.5] : [fx - 2.4, fy - 0.5, fx + 2.4, fy + 2.5];
      const footMat = p.shoes === "bare" || p.shoes === "sandals" ? M.SKIN : M.LEATHER;
      Rs.fill(l, box, (px, py) => px >= box[0] && px <= box[2] && py >= box[1] && py <= box[3], footMat,
        (px, py) => far ? 1 : (py > box[3] - 1 ? 1 : px < box[0] + 1.2 ? 3 : 2));
      if (p.shoes === "sandals") Rs.fill(l, box, (px, py) => py > box[3] - 1 && px >= box[0] && px <= box[2], M.LEATHER, 1);
    };
    const drawArm = (l, g, far) => {
      const sh = far ? 1 : null;
      Rs.limb(l, g.a[0], g.a[1], g.b[0], g.b[1], g.w, M.SKIN, { shade: sh });
      if (Z.sleeve[1] > 0) Rs.limb(l, g.a[0], g.a[1], g.b[0], g.b[1], g.w + (p.top === "robe" ? 0.6 : 0.2), Z.sleeve[0], { to: Z.sleeve[1] * 0.86, shade: sh });
      Rs.ellipse(l, g.b[0], g.b[1] + 0.6, 1.55, 1.45, M.SKIN, far ? 1 : null);
    };
    const drawTorso = l => {
      const xs = r.torso.map(q => q[0]), x0 = Math.min(...xs), x1 = Math.max(...xs);
      Rs.poly(l, r.torso, Z.torso, (px, py) => {
        const rel = (px - x0) / (x1 - x0 || 1);
        return py > r.hip - 1 ? 1 : rel < 0.16 ? 3 : rel > 0.8 ? 1 : 2;
      });
      if (p.top === "armor") Rs.fill(l, [x0, r.top, x1, r.waist - 1], (px, py) => l.on[Math.floor(py) * FW + Math.floor(px)] && py < r.waist - 1.5, M.METAL,
        (px, py) => { const rel = (px - x0) / (x1 - x0 || 1); return rel < 0.3 && py < r.top + 4 ? 3 : rel > 0.75 ? 1 : 2; });
      if ((p.top === "shirtvest" || p.top === "coat") && view !== "up") {
        const mid = view === "side" ? (x0 + 2.5) : 24, half = view === "side" ? 1.6 : 2;
        Rs.fill(l, [x0, r.top, x1, r.hip], (px, py) => l.on[Math.floor(py) * FW + Math.floor(px)] && Math.abs(px - mid) > half, M.A,
          (px) => { const rel = (px - x0) / (x1 - x0 || 1); return rel < 0.16 ? 3 : rel > 0.8 ? 1 : 2; });
      }
      if (p.top === "shirtvest" && view === "up") Rs.fill(l, [x0, r.top, x1, r.hip], (px, py) => l.on[Math.floor(py) * FW + Math.floor(px)], M.A,
        (px) => { const rel = (px - x0) / (x1 - x0 || 1); return rel < 0.16 ? 3 : rel > 0.8 ? 1 : 2; });
      if (view === "down" && (p.top === "tunic" || p.top === "dress" || p.top === "tank"))
        for (const x of [23, 24]) Rs.set(l, x, Math.ceil(r.top), M.SKIN, 1);
      if (view === "down" && p.top === "robe") Rs.fill(l, [23, r.top, 25, r.hip], (px, py) => px > 23 && px < 25 && py > r.top + 1, M.C, (px) => px < 24 ? 3 : 2);
      if (p.top === "coat" && view === "down") for (const y of [r.top + 3, r.top + 6]) Rs.set(l, 21, y, M.C, 3);
      const belt = { tunic: M.LEATHER, armor: M.LEATHER, shirtvest: M.LEATHER, tank: M.LEATHER, robe: M.C }[p.top];
      if (belt) {
        Rs.fill(l, [x0, r.waist - 1, x1, r.waist + 1], (px, py) => l.on[Math.floor(py) * FW + Math.floor(px)] && py > r.waist - 0.5 && py < r.waist + 0.5, belt, 1);
        if (view === "down" && belt === M.LEATHER) { Rs.set(l, 23, r.waist, M.METAL, 3); Rs.set(l, 24, r.waist, M.METAL, 2); }
        if (view === "side" && belt === M.LEATHER) Rs.set(l, x0 + 1, r.waist, M.METAL, 3);
      }
    };
    const drawLower = l => {
      const t = r.torso, bl = t[3], br = t[2];
      const skirt = (bottomY, flare, mat, trim) => {
        const pts = view === "side"
          ? [[bl[0], r.waist], [br[0], r.waist], [br[0] + flare * 0.9, bottomY], [bl[0] - flare * 0.5, bottomY]]
          : [[bl[0], r.waist], [br[0], r.waist], [br[0] + flare, bottomY], [bl[0] - flare, bottomY]];
        Rs.poly(l, pts, mat);
        if (trim) Rs.fill(l, [bl[0] - flare - 1, bottomY - 1.2, br[0] + flare + 1, bottomY], (px, py) => l.on[Math.floor(py) * FW + Math.floor(px)] && py > bottomY - 1, M.C, 2);
      };
      if (p.top === "robe") skirt(43.5, 3, M.A, true);
      else if (p.top === "dress") skirt(40.5, 2.6, M.A, true);
      else if (p.top === "tunic") skirt(r.hip + 2.5, 0.7, M.A, true);
      else if (p.top === "coat") {
        if (view === "side") Rs.poly(l, [[t[1][0] - 4, r.waist], [t[1][0] + 0.5, r.waist], [t[1][0] + 2.6, 41], [t[1][0] - 3, 41]], M.A);
        else for (const s of [-1, 1]) { const xo = 24 + s * (r.half - 0.6); Rs.poly(l, [[xo - 2.4, r.waist], [xo + 2.4, r.waist], [xo + 2.4 + s * 1.4, 41], [xo - 2.4 + s * 1.4, 41]], M.A); }
      }
      if (p.top !== "robe" && p.top !== "dress" && p.bottom === "skirt") skirt(39.5, 2, M.B, false);
    };
    const drawCape = l => {
      const t = r.top + 0.5;
      const pts = view === "side" ? [[22, t], [28.5, t], [33.5 + (frame === 1 ? 0 : 1), 42], [25, 42]]
        : view === "up" ? [[16.5, t], [31.5, t], [34, 42.5], [14, 42.5]] : [[17, t + 1], [31, t + 1], [34.5, 42], [13.5, 42]];
      Rs.poly(l, pts, M.C, view === "up" ? null : 1);
    };
    const drawBackpack = l => {
      if (view === "up") { Rs.fill(l, [17.5, r.top + 1, 30.5, r.top + 11], (px, py) => px > 18 && px < 30 && py > r.top + 1.5 && py < r.top + 11, M.LEATHER, (px, py) => py < r.top + 5 ? 3 : 2);
        Rs.fill(l, [18, r.top + 1, 30, r.top + 5], (px, py) => px > 18 && px < 30 && py > r.top + 1.5 && py < r.top + 5, M.B, 2); }
      else if (view === "side") Rs.fill(l, [27, r.top, 33, r.top + 10], (px, py) => px > 27.5 && px < 32.5 && py > r.top + 0.5 && py < r.top + 10, M.LEATHER, (px) => px > 31 ? 1 : 2);
      else for (const x of [19, 28]) Rs.fill(l, [x, r.top, x + 1, r.top + 7], (px, py) => px > x && px < x + 1 && py > r.top && py < r.top + 7, M.LEATHER, 1);
    };
    const drawScarf = l => {
      const y = r.top - 0.5;
      if (view === "side") { Rs.fill(l, [19, y, 29, y + 2.5], (px, py) => px > 19.5 && px < 28.5 && py > y && py < y + 2.5, M.C, (px, py) => py < y + 1 ? 3 : 2);
        Rs.poly(l, [[26.5, y + 1], [28.5, y + 1], [31.5, y + 6], [29.5, y + 6.5]], M.C, 1); }
      else { Rs.fill(l, [17, y, 31, y + 2.5], (px, py) => px > 17.5 && px < 30.5 && py > y && py < y + 2.5, M.C, (px, py) => py < y + 1 ? 3 : 2);
        if (view === "down") Rs.fill(l, [26, y + 2, 29, y + 8], (px, py) => px > 26.5 && px < 28.5 && py > y + 2 && py < y + 8, M.C, 1); }
    };
    const drawPads = l => {
      if (p.top !== "armor") return;
      if (view === "side") Rs.ellipse(l, 24.5, r.top + 2.2, 2.9, 2.1, M.METAL);
      else for (const x of [16.6 - r.dw, 31.4 + r.dw]) Rs.ellipse(l, x, r.top + 2.2, 2.7, 2, M.METAL);
    };
    const head = l => Rs.ellipse(l, r.head.cx, r.head.cy, r.head.rx, r.head.ry, M.SKIN,
      Rs.roundShade(r.head.cx, r.head.cy, r.head.rx, r.head.ry, 0.55, -0.8));
    const ear = l => { if (view === "side") Rs.ellipse(l, r.head.cx + 1.6, r.head.cy + 1.8, 1.4, 1.9, M.SKIN, 2); };

    if (view === "down") {
      if (p.cape) put(drawCape);
      Rs.stamp(P, hb); Rs.stamp(P, hatBehind);
      put(l => r.legs.forEach(g => drawLeg(l, g)));
      put(drawLower);
      put(drawTorso);
      if (p.backpack) put(drawBackpack);
      put(l => r.arms.forEach(g => drawArm(l, g)));
      put(drawPads);
      if (p.scarf) put(drawScarf);
      put(head);
      put(l => drawEyes(l, p, r), { edge: false });
      Rs.stamp(P, hf); Rs.stamp(P, hatL);
    } else if (view === "up") {
      put(l => r.legs.forEach(g => drawLeg(l, g)));
      put(drawLower);
      put(drawTorso);
      put(l => r.arms.forEach(g => drawArm(l, g)));
      put(drawPads);
      if (p.cape) put(drawCape);
      if (p.backpack) put(drawBackpack);
      if (p.scarf) put(drawScarf);
      put(head);
      Rs.stamp(P, hb); Rs.stamp(P, hatBehind); Rs.stamp(P, hf); Rs.stamp(P, hatL);
    } else {
      put(l => { drawArm(l, r.arms[0], true); drawLeg(l, r.legs[0], true); });
      if (p.cape) put(drawCape);
      put(l => drawLeg(l, r.legs[1]));
      put(drawLower);
      put(drawTorso);
      if (p.backpack) put(drawBackpack);
      Rs.stamp(P, hb); Rs.stamp(P, hatBehind);
      put(l => drawArm(l, r.arms[1]));
      put(drawPads);
      if (p.scarf) put(drawScarf);
      put(head); put(ear);
      put(l => drawEyes(l, p, r), { edge: false });
      Rs.stamp(P, hf); Rs.stamp(P, hatL);
    }
    return DIRS[dirIndex] === "right" ? Rs.mirrorX(P) : P;
  }

  /* ---------- full sheet ---------- */
  function renderWalk(params, colors) {
    const p = Object.assign({}, DEFAULT_PARAMS, params), c = Object.assign({}, DEFAULT_COLORS, colors);
    const out = new Uint8ClampedArray(144 * 192 * 4);
    for (let d = 0; d < 4; d++) for (let f = 0; f < 3; f++) {
      const rgba = AD.raster.colorize(renderFrame(p, d, f), c, { outline: p.outline, strength: p.shading });
      AD.raster.blit(out, 144, rgba, FW, FH, f * FW, d * FH);
    }
    return out;
  }

  /* Seeded dice so "Roll" can be repeated and tested. */
  function rng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  function roll(seed, locks = {}, base = {}) {
    const R = rng(seed), pick = a => a[Math.floor(R() * a.length)], cat = catalog();
    const params = Object.assign({}, DEFAULT_PARAMS, base.params), colors = Object.assign({}, DEFAULT_COLORS, base.colors);
    for (const k of Object.keys(cat)) if (!locks[k]) params[k] = pick(Object.keys(cat[k].items));
    if (!locks.hat && R() < 0.55) params.hat = "none";
    if (!locks.extras) for (const k of ["cape", "scarf", "glasses", "backpack", "blush"]) params[k] = R() < (k === "blush" ? 0.35 : 0.2);
    const C = AD.color;
    if (!locks.colors) {
      const set = pick(C.SETS);
      Object.assign(colors, { skin: pick(C.SKIN), hair: pick(C.HAIR), eyes: pick(C.EYES), clothA: set.A, clothB: set.B, clothC: set.C, leather: set.leather, metal: set.metal });
    }
    return { params, colors };
  }

  AD.sprite = { FW, FH, DIRS, catalog, TOGGLES, DEFAULT_PARAMS, DEFAULT_COLORS, rig, renderFrame, renderWalk, roll, rng, EYES };
})(typeof window !== "undefined" ? window : globalThis);
