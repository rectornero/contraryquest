/* TZERØ Art Desk · drawing guides and construction templates. They are drawn over the canvas on screen only:
   never saved into a layer, never exported. Proportions are standard drawing-class conventions, written as numbers. */
(function (root) {
  const AD = root.AD = root.AD || {};

  const TEMPLATES = {
    none: { label: "None" },
    figure: { label: "Figure", opts: { heads: [2.5, 4, 5.7, 7, 8], view: ["front", "three-quarter", "side"] },
      tips: ["Block the big shapes first: head, rib cage, hips. Details come last.", "The heads number is how many head heights fit in the body. MV map sprites are about 2.5; your 5.7 matches the story figures.",
        "Wrists sit near the crotch line, elbows near the waist.", "Draw the far side of the body a little narrower in three-quarter view."] },
    face: { label: "Face", opts: { view: ["front", "three-quarter", "side"], style: ["anime", "natural"] },
      tips: ["The face splits in three: hairline to brows, brows to nose, nose to chin.", "Eyes sit on the eye line; the gap between them is about one eye wide.",
        "Ears go between the brow line and the nose line.", "Anime style: eyes lower and bigger, chin smaller, nose a tiny mark."] },
    mvface: { label: "MV face frame", opts: {},
      tips: ["MV shows faces at 144 x 144 next to the message box.", "Keep the eyes near the line shown here so faces line up when characters talk.",
        "Leave a little air above the hair: the frame crops hard."] },
    sprite: { label: "Walk sheet cells", opts: {},
      tips: ["One character is 3 frames x 4 directions of 48 x 48: rows down, left, right, up.", "The middle column is the standing pose; MV plays 1, 2, 3, 2.",
        "Keep the feet on the red line in every frame so the character doesn't bob."] },
    battler: { label: "Battler cells", opts: {},
      tips: ["MV side-view battlers: 64 x 64 cells, 9 across and 6 down (576 x 384).", "Each motion is 3 frames; the labels show which motion goes where.", "Face left: the party stands on the right of the screen."] },
    expr: { label: "Expressions", opts: { layout: ["one face", "all 16"], mood: [] },
      tips: t => {
        const M = moods(), m = M.find(x => x.label === t.mood) || M[0];
        return (t.layout === "all 16" ? ["All 16 moods in the order the character maker and StoryWeave use. Draw each face over its guide on its own layer.",
          "The face stays the same; only brows, lids, mouth and the small extras move. Keep the hair and jaw identical in every cell."]
          : [`${m.label}: ${m.how}`, "Words StoryWeave reads as this mood: " + m.words.join(", ") + "."]).concat(
          ["Brows carry most of the feeling: inner ends up = worried or sad, inner ends down = cross.", "Change as few lines as you can between moods; small changes read better at 144 px."]);
      } },
    facesheet: { label: "Face sheet cells", opts: { sheet: ["1 (Name.png, moods 1-8)", "2 (Name_2.png, moods 9-16)"] },
      tips: ["MV face sheets are 576 x 288: 4 faces across, 2 down, 144 x 144 each. In a message, face 1 is the top left.",
        "Sheet 1 holds the 8 most used moods; sheet 2 the other 8. Same order as the character maker's export.",
        "Keep the eye line and chin at the same height in every cell so faces don't jump when the mood changes."] },
    creature: { label: "Creature", opts: { kind: ["four legs", "winged", "blob"] },
      tips: ["Start with the body mass, then where the legs plant.", "Give the silhouette one shape nobody else has: it reads before any colour.", "A creature's head is often bigger than real anatomy at small sizes."] }
  };

  /* Figure landmarks in head units from the top (h = one head). */
  function figure(N) {
    const crotch = N >= 5 ? N / 2 : 1 + (N - 1) * 0.5;
    const knees = crotch + (N - crotch) * 0.52;
    const chibi = N < 4.5;
    return { N, chin: 1, shoulders: chibi ? 1.12 : 1.35, chest: chibi ? 1.4 : 2, waist: chibi ? crotch - 0.35 : (N >= 7 ? 3 : crotch - 0.75),
      crotch, knees, feet: N, headW: N <= 3 ? 1.05 : N <= 4.5 ? 0.88 : 0.74, shoulderHalf: chibi ? 0.62 : N >= 7 ? 1.0 : 0.9, hipHalf: chibi ? 0.5 : N >= 7 ? 0.72 : 0.68 };
  }

  function draw(g, V, doc, G, T) {
    const X = x => V.ox + x * V.z, Y = y => V.oy + y * V.z;
    g.save(); g.lineCap = "round"; g.lineJoin = "round";
    if (G.grid && G.grid.on) {
      const n = Math.max(2, G.grid.size | 0);
      g.strokeStyle = "rgba(35,48,90,.16)"; g.lineWidth = 1; g.beginPath();
      for (let x = n; x < doc.w; x += n) { g.moveTo(Math.round(X(x)) + 0.5, Y(0)); g.lineTo(Math.round(X(x)) + 0.5, Y(doc.h)); }
      for (let y = n; y < doc.h; y += n) { g.moveTo(X(0), Math.round(Y(y)) + 0.5); g.lineTo(X(doc.w), Math.round(Y(y)) + 0.5); }
      g.stroke();
    }
    if (G.thirds && G.thirds.on) {
      g.strokeStyle = "rgba(217,154,30,.6)"; g.setLineDash([6, 5]); g.beginPath();
      for (const f of [1 / 3, 2 / 3]) { g.moveTo(X(doc.w * f), Y(0)); g.lineTo(X(doc.w * f), Y(doc.h)); g.moveTo(X(0), Y(doc.h * f)); g.lineTo(X(doc.w), Y(doc.h * f)); }
      g.stroke(); g.setLineDash([]);
    }
    if (G.persp && G.persp.on) {
      const P = G.persp; g.strokeStyle = "rgba(122,78,134,.35)"; g.lineWidth = 1;
      g.beginPath(); g.moveTo(X(-doc.w), Y(P.horizon)); g.lineTo(X(doc.w * 2), Y(P.horizon)); g.stroke();
      const vps = P.mode === 2 ? [P.vp1, P.vp2] : [P.vp1];
      g.beginPath();
      for (const vx of vps) for (let a = 0; a < 360; a += P.mode === 2 ? 7.5 : 10) {
        const r = Math.max(doc.w, doc.h) * 3, rad = a * Math.PI / 180;
        g.moveTo(X(vx), Y(P.horizon)); g.lineTo(X(vx + Math.cos(rad) * r), Y(P.horizon + Math.sin(rad) * r));
      }
      g.stroke();
      g.fillStyle = "#7A4E86"; for (const vx of vps) { g.beginPath(); g.arc(X(vx), Y(P.horizon), 5, 0, 7); g.fill(); }
    }
    if (G.sym && G.sym.on) {
      g.strokeStyle = "rgba(176,58,46,.65)"; g.lineWidth = 1.5; g.setLineDash([10, 4, 2, 4]);
      g.beginPath(); g.moveTo(X(G.sym.x), Y(0)); g.lineTo(X(G.sym.x), Y(doc.h)); g.stroke(); g.setLineDash([]);
    }
    if (T && T.id && T.id !== "none") template(g, V, doc, T);
    g.restore();
  }

  const moods = () => (root.AD && root.AD.face ? root.AD.face.MOODS : [{ id: "neutral", label: "Neutral", words: ["neutral"], how: "", e: { open: 1, tilt: 0, brow: [0, 0], look: [0, 0], mouth: "line" } }]);
  TEMPLATES.expr.opts.mood = moods().map(m => m.label);

  /* One expression guide: face oval, brows, eyes, mouth and extras from a mood's expression values (72 px face units). */
  function exprGuide(g, X, Y, S, cx, top, H, m, ink, soft) {
    const e = m.e, k = H / 72, P = (x, y) => [X(cx + (x - 36) * k), Y(top + y * k)];
    const path = (pts, close) => { g.beginPath(); pts.forEach(([x, y], i) => { const [a, b] = P(x, y); i ? g.lineTo(a, b) : g.moveTo(a, b); }); if (close) g.closePath(); g.stroke(); };
    const curve = (a, c, b) => { g.beginPath(); g.moveTo(...P(...a)); g.quadraticCurveTo(...P(...c), ...P(...b)); g.stroke(); };
    const ov = (x, y, rx, ry) => { g.beginPath(); g.ellipse(...P(x, y), Math.max(0.5, S(rx * k)), Math.max(0.5, S(ry * k)), 0, 0, 7); g.stroke(); };
    g.save(); g.strokeStyle = soft; g.setLineDash([4, 3]);
    g.beginPath(); g.ellipse(...P(36, 38), S(25 * k), S(29 * k), 0, 0, 7); g.stroke();
    path([[4, 34], [10, 34]]); path([[62, 34], [68, 34]]); path([[36, 4], [36, 22]]); path([[36, 60], [36, 70]]);
    g.restore();
    const ey = 34, gap = 11;
    for (const s of [-1, 1]) {
      const x0 = 36 + s * gap, br = s > 0 && e.browR ? e.browR : e.brow;
      g.save(); g.lineWidth *= 1.7; path([[x0 - s * 4.5, ey - 9 - br[0]], [x0 + s * 0.5, ey - 10.2 - (br[0] + br[1]) / 2], [x0 + s * 5.5, ey - 9 - br[1]]]); g.restore();
      const closed = (s > 0 && e.wink) || e.closed;
      if (closed === "happy") curve([x0 - 5, ey + 1], [x0, ey - 5], [x0 + 5, ey + 1]);
      else if (closed) curve([x0 - 5, ey - 1], [x0, ey + 4], [x0 + 5, ey - 1]);
      else {
        const ry = 3.6 * (e.open || 1), inn = [x0 - s * 4.5, ey], out = [x0 + s * 5, ey - 0.5 + (e.tilt || 0) * 2.4];
        g.save(); g.lineWidth *= 1.4; curve(inn, [x0, ey - ry * 1.9], out); g.restore();
        curve(inn, [x0, ey + ry * 1.3], out);
        const look = e.look || [0, 0]; g.save(); g.fillStyle = soft; g.beginPath(); g.arc(...P(x0 + look[0] * 0.8, ey + look[1] * 0.6), S(Math.min(2.8 * (e.iris || 1), ry) * k), 0, 7); g.fill(); g.restore();
      }
    }
    const my = 52, mt = e.mouth || "line";
    const shapes = {
      line: () => path([[32, my], [40, my]]), small: () => path([[34, my], [38, my]]),
      smile: () => curve([30.5, my - 1], [36, my + 3.5], [41.5, my - 1]), frown: () => curve([31, my + 1.5], [36, my - 2], [41, my + 1.5]),
      tight: () => path([[31, my], [41, my]]), firm: () => path([[30.5, my + 0.5], [36, my - 0.3], [41.5, my + 0.5]]),
      o: () => ov(36, my + 0.5, 2.2, 2.8), open: () => ov(36, my + 1, 3.2, 2.6),
      wavy: () => path([[31, my], [33.5, my - 1.2], [36, my], [38.5, my - 1.2], [41, my]]), side: () => path([[36, my], [41, my - 1.5]]),
      grin: () => { path([[29.5, my - 1.5], [42.5, my - 1.5]]); curve([29.5, my - 1.5], [36, my + 6.5], [42.5, my - 1.5]); },
      wail: () => { g.beginPath(); g.ellipse(...P(36, my + 1.5), S(4.5 * k), S(4 * k), 0, 0, 7); g.stroke(); },
      smirk: () => curve([31.5, my + 0.5], [37, my + 1], [41.5, my - 2]), pout: () => curve([33.5, my + 0.5], [36, my - 1.8], [38.5, my + 0.5])
    };
    (shapes[mt] || shapes.line)();
    g.save(); g.strokeStyle = soft;
    if (e.blush || e.puff) for (const s of [-1, 1]) e.puff ? ov(36 + s * 13.4, 42, 3.2, 3) : [0, 2, 4].forEach(d => path([[36 + s * (10 + d) - 1, 43.5], [36 + s * (10 + d) + 1, 41.5]]));
    if (e.tear) path([[48, 38], [47, 42], [48, 44], [49, 42], [48, 38]]);
    if (e.tears) for (const s of [-1, 1]) path([[36 + s * gap, ey + 4], [36 + s * (gap + 0.5), ey + 11.5]]);
    if (e.sweat) path([[56, 18], [54, 23], [56, 25], [58, 23], [56, 18]]);
    if (e.sparkle) { path([[53.5, 19], [53.5, 26]]); path([[50, 22.5], [57, 22.5]]); }
    g.restore();
    g.textAlign = "center"; g.fillText(m.label, ...P(36, 77));
  }

  function template(g, V, doc, T) {
    const X = x => V.ox + x * V.z, Y = y => V.oy + y * V.z, S = d => d * V.z;
    const ink = `rgba(61,111,168,${T.opacity == null ? 0.75 : T.opacity})`, soft = `rgba(61,111,168,${(T.opacity == null ? 0.75 : T.opacity) * 0.45})`;
    g.strokeStyle = ink; g.fillStyle = ink; g.lineWidth = Math.max(1, Math.min(2.2, S(T.size) / 260));
    g.font = `600 ${Math.max(10, Math.min(13, S(T.size) / 40))}px "Alegreya Sans", sans-serif`;
    const line = (a, b, c, d) => { g.beginPath(); g.moveTo(X(a), Y(b)); g.lineTo(X(c), Y(d)); g.stroke(); };
    const ell = (cx, cy, rx, ry, rot = 0) => { g.beginPath(); g.ellipse(X(cx), Y(cy), Math.abs(S(rx)), Math.abs(S(ry)), rot, 0, Math.PI * 2); g.stroke(); };
    const dot = (x, y, r = 3) => { g.beginPath(); g.arc(X(x), Y(y), Math.max(2, r), 0, 7); g.fill(); };
    const label = (t, x, y, align = "left") => { g.textAlign = align; g.fillText(t, X(x), Y(y) + 4); };
    const { x: cx, y: top, size: H } = T;

    if (T.id === "figure") {
      const F = figure(+T.heads || 5.7), h = H / F.N, yy = u => top + u * h, view = T.view || "front";
      const sk = view === "front" ? 1 : view === "three-quarter" ? 0.78 : 0.42, shift = view === "three-quarter" ? h * 0.12 : view === "side" ? h * 0.1 : 0;
      g.save(); g.strokeStyle = soft; g.setLineDash([4, 4]);
      for (let i = 0; i <= Math.ceil(F.N); i++) { const u = Math.min(i, F.N); line(cx - h * 1.6, yy(u), cx + h * 1.6, yy(u)); label(String(u === F.N && F.N % 1 ? F.N : i), cx + h * 1.7, yy(u)); }
      g.restore();
      for (const [k, name] of [["shoulders", "shoulders"], ["waist", "waist"], ["crotch", "crotch"], ["knees", "knees"]]) label(name, cx - h * 1.7, yy(F[k]), "right");
      ell(cx + shift * 0.6, yy(0.5), h * F.headW / 2 * (view === "side" ? 0.95 : 1), h / 2);
      if (view !== "side") { g.beginPath(); g.ellipse(X(cx + shift * 0.6 + (view === "front" ? 0 : h * 0.12)), Y(yy(0.5)), S(h * F.headW / 2 * (view === "front" ? 0.02 : 0.55)), S(h / 2), 0, -Math.PI / 2, Math.PI / 2, view !== "front"); g.stroke(); }
      line(cx - h * F.headW * 0.5 * sk, yy(0.55), cx + h * F.headW * 0.5 * sk + shift, yy(0.55));
      const sh = F.shoulderHalf * h * sk, hp = F.hipHalf * h * sk, sY = yy(F.shoulders), cY = yy(F.crotch), kY = yy(F.knees), fY = yy(F.feet), wY = yy(F.waist);
      const spineTop = [cx + shift * 0.4, yy(F.chin)], pelvis = [cx + shift * (view === "side" ? -0.3 : 0.4), cY - h * 0.15];
      g.beginPath(); g.moveTo(X(spineTop[0]), Y(spineTop[1])); g.quadraticCurveTo(X(cx + (view === "side" ? h * 0.25 : shift)), Y(wY), X(pelvis[0]), Y(pelvis[1])); g.stroke();
      ell(cx + shift * 0.4, (sY + wY) / 2 + h * 0.05, sh * 0.95, (wY - sY) / 2 + h * 0.08);
      ell(pelvis[0], cY - h * 0.25, hp, h * 0.32);
      const limbs = side => {
        const s = side, far = view !== "front" && s > 0, k = far ? 0.85 : 1;
        const sx = cx + shift * 0.4 + s * sh * (far ? 0.7 : 1), hx = pelvis[0] + s * hp * 0.6 * (far ? 0.7 : 1);
        const elbow = [sx + s * h * 0.15 * k, wY], wrist = [sx + s * h * 0.22 * k, cY];
        const knee = [hx + s * h * 0.04, kY], foot = [hx + s * h * 0.06, fY];
        g.save(); if (far) g.strokeStyle = soft;
        line(sx, sY, elbow[0], elbow[1]); line(elbow[0], elbow[1], wrist[0], wrist[1]);
        line(hx, cY - h * 0.1, knee[0], knee[1]); line(knee[0], knee[1], foot[0], foot[1]);
        line(foot[0], foot[1], foot[0] + (view === "side" ? -h * 0.35 : s * h * 0.18), foot[1]);
        for (const p of [[sx, sY], elbow, wrist, knee, foot]) dot(p[0], p[1], S(h) * 0.04);
        ell(wrist[0] + s * h * 0.04, wrist[1] + h * 0.14, h * 0.09, h * 0.15);
        g.restore();
      };
      if (view === "side") limbs(-1); else { limbs(1); limbs(-1); }
      line(cx - sh + shift * 0.4, sY, cx + sh + shift * 0.4, sY); line(pelvis[0] - hp, cY - h * 0.1, pelvis[0] + hp, cY - h * 0.1);
    } else if (T.id === "face") {
      const r = H / 2.6, cy = top + r, view = T.view || "front", anime = (T.style || "anime") === "anime";
      const brow = cy + r * 0.05, nose = cy + r * 0.67, chin = cy + r * (anime ? 1.18 : 1.33), hair = cy - r * 0.62;
      const eye = anime ? cy + r * 0.38 : cy + r * 0.22, mouth = nose + (chin - nose) * (anime ? 0.42 : 0.36);
      const sq = view === "front" ? 1 : view === "three-quarter" ? 0.86 : 0.8;
      ell(cx, cy, r * sq, r);
      g.save(); g.strokeStyle = soft; g.setLineDash([5, 4]);
      for (const [y, n] of [[hair, "hairline"], [brow, "brows"], [eye, "eyes"], [nose, "nose"], [mouth, "mouth"], [chin, "chin"]]) { line(cx - r * 1.35, y, cx + r * 1.35, y); label(n, cx + r * 1.4, y); }
      g.restore();
      if (view === "front") {
        g.beginPath(); g.moveTo(X(cx - r * 0.92), Y(cy + r * 0.2)); g.quadraticCurveTo(X(cx - r * 0.85), Y(chin - r * 0.35), X(cx), Y(chin)); g.quadraticCurveTo(X(cx + r * 0.85), Y(chin - r * 0.35), X(cx + r * 0.92), Y(cy + r * 0.2)); g.stroke();
        line(cx, hair - r * 0.3, cx, chin);
        const ew = r * 2 * sq / 5 * (anime ? 1.15 : 1);
        for (const s of [-1, 1]) { ell(cx + s * ew, eye, ew / 2, anime ? ew * 0.55 : ew * 0.28); ell(cx + s * r * 0.98, (brow + nose) / 2 + r * 0.05, r * 0.12, (nose - brow) / 2); }
        line(cx - r * 0.18, nose, cx + r * 0.18, nose); line(cx - r * 0.25, mouth, cx + r * 0.25, mouth);
      } else if (view === "three-quarter") {
        const off = r * 0.35;
        g.beginPath(); g.moveTo(X(cx + off), Y(hair - r * 0.3)); g.quadraticCurveTo(X(cx + off * 1.35), Y(cy), X(cx + off * 0.9), Y(chin)); g.stroke();
        g.beginPath(); g.moveTo(X(cx - r * 0.82), Y(cy + r * 0.25)); g.quadraticCurveTo(X(cx - r * 0.6), Y(chin - r * 0.2), X(cx + off * 0.9), Y(chin)); g.quadraticCurveTo(X(cx + r * 0.95), Y(chin - r * 0.45), X(cx + r * 0.86), Y(cy + r * 0.2)); g.stroke();
        const ew = r * 0.34 * (anime ? 1.1 : 1);
        ell(cx + off - ew * 1.1, eye, ew * 0.55, anime ? ew * 0.55 : ew * 0.28); ell(cx + off + ew * 0.95, eye, ew * 0.4, anime ? ew * 0.5 : ew * 0.26);
        ell(cx - r * 0.6, (brow + nose) / 2 + r * 0.05, r * 0.11, (nose - brow) / 2);
        line(cx + off + r * 0.25, nose, cx + off + r * 0.02, nose); line(cx + off - r * 0.12, mouth, cx + off + r * 0.25, mouth);
      } else {
        g.beginPath(); g.moveTo(X(cx - r * 0.78), Y(cy - r * 0.3)); g.lineTo(X(cx - r * 0.92), Y(brow)); g.lineTo(X(cx - r * (anime ? 0.98 : 1.08)), Y(nose)); g.lineTo(X(cx - r * 0.86), Y(nose + r * 0.04));
        g.quadraticCurveTo(X(cx - r * 0.9), Y(mouth), X(cx - r * 0.72), Y(chin)); g.quadraticCurveTo(X(cx - r * 0.1), Y(chin + r * 0.05), X(cx + r * 0.35), Y(cy + r * 0.55)); g.stroke();
        ell(cx + r * 0.1, (brow + nose) / 2 + r * 0.05, r * 0.14, (nose - brow) / 2);
        ell(cx - r * 0.66, eye, r * 0.1, anime ? r * 0.2 : r * 0.1);
        line(cx + r * 0.3, cy + r * 0.55, cx + r * 0.45, cy + r * 1.6); line(cx - r * 0.55, chin - r * 0.1, cx - r * 0.45, cy + r * 1.6);
      }
    } else if (T.id === "mvface") {
      const s = H / 144, x0 = cx - 72 * s;
      g.strokeRect(X(x0), Y(top), S(144 * s), S(144 * s));
      g.save(); g.strokeStyle = soft; g.setLineDash([5, 4]);
      g.strokeRect(X(x0 + 6 * s), Y(top + 6 * s), S(132 * s), S(132 * s));
      for (const [y, n] of [[60, "eye line"], [104, "chin"], [16, "hair top"]]) { line(x0, top + y * s, x0 + 144 * s, top + y * s); label(n, x0 + 146 * s, top + y * s); }
      line(cx, top, cx, top + 144 * s);
      g.restore();
      ell(cx, top + 66 * s, 40 * s, 46 * s);
    } else if (T.id === "expr") {
      const M = moods();
      if (T.layout === "all 16") {
        const c = H / 4, x0 = cx - 2 * c;
        M.slice(0, 16).forEach((m, i) => {
          const gx = x0 + (i % 4) * c, gy = top + (i / 4 | 0) * c;
          g.save(); g.strokeStyle = soft; g.strokeRect(X(gx), Y(gy), S(c), S(c)); g.restore();
          exprGuide(g, X, Y, S, gx + c / 2, gy + c * 0.02, c * 0.86, m, ink, soft);
        });
      } else exprGuide(g, X, Y, S, cx, top, H * 0.92, M.find(x => x.label === T.mood) || M[0], ink, soft);
    } else if (T.id === "facesheet") {
      const s = H / 288, x0 = cx - 288 * s, page = String(T.sheet || "1").startsWith("2") ? 1 : 0, M = moods();
      for (let i = 0; i < 8; i++) {
        const gx = x0 + (i % 4) * 144 * s, gy = top + (i / 4 | 0) * 144 * s, m = M[page * 8 + i];
        g.strokeStyle = ink; g.strokeRect(X(gx), Y(gy), S(144 * s), S(144 * s));
        g.save(); g.strokeStyle = soft; g.setLineDash([5, 4]);
        line(gx, gy + 60 * s, gx + 144 * s, gy + 60 * s); line(gx, gy + 104 * s, gx + 144 * s, gy + 104 * s); line(gx + 72 * s, gy, gx + 72 * s, gy + 144 * s);
        g.restore();
        label(`${page * 8 + i + 1}. ${m ? m.label : ""}`, gx + 5 * s, gy + 9 * s);
      }
    } else if (T.id === "sprite") {
      const s = H / 192, x0 = cx - 72 * s;
      for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) {
        const gx = x0 + c * 48 * s, gy = top + r * 48 * s;
        g.strokeStyle = ink; g.strokeRect(X(gx), Y(gy), S(48 * s), S(48 * s));
        g.save(); g.strokeStyle = "rgba(176,58,46,.6)"; line(gx + 2 * s, gy + 45.5 * s, gx + 46 * s, gy + 45.5 * s); g.restore();
        g.save(); g.strokeStyle = soft; ell(gx + 24 * s, gy + 14.5 * s, 10.5 * s, 10 * s); line(gx + 24 * s, gy + 3 * s, gx + 24 * s, gy + 46 * s); g.restore();
      }
      ["down", "left", "right", "up"].forEach((n, r) => label(n, x0 + 146 * s, top + (r * 48 + 24) * s));
    } else if (T.id === "battler") {
      const s = H / 384, x0 = cx - 288 * s;
      const motions = [["walk", "wait", "chant"], ["guard", "damage", "evade"], ["thrust", "swing", "missile"], ["skill", "spell", "item"], ["escape", "victory", "dying"], ["abnormal", "sleep", "dead"]];
      for (let r = 0; r < 6; r++) for (let c = 0; c < 9; c++) {
        g.save(); g.strokeStyle = c % 3 === 0 ? ink : soft; g.strokeRect(X(x0 + c * 64 * s), Y(top + r * 64 * s), S(64 * s), S(64 * s)); g.restore();
        if (c % 3 === 0) label(motions[r][c / 3], x0 + c * 64 * s + 3 * s, top + r * 64 * s + 6 * s);
      }
    } else if (T.id === "creature") {
      const k = T.kind || "four legs", u = H / 4;
      if (k === "four legs") {
        ell(cx, top + u * 1.6, u * 1.25, u * 0.6); ell(cx - u * 1.45, top + u * 0.75, u * 0.45, u * 0.42);
        line(cx - u * 0.95, top + u * 1.35, cx - u * 1.25, top + u * 0.95);
        for (const [hx, far] of [[-0.8, 0], [-0.55, 1], [0.75, 0], [1.0, 1]]) {
          g.save(); if (far) g.strokeStyle = soft;
          const x = cx + hx * u, k1 = [x + (hx > 0 ? 0.15 : -0.05) * u, top + u * 2.75], f = [x, top + u * 3.7];
          line(x, top + u * 1.9, k1[0], k1[1]); line(k1[0], k1[1], f[0], f[1]); dot(k1[0], k1[1], S(u) * 0.06); g.restore();
        }
        g.beginPath(); g.moveTo(X(cx + u * 1.2), Y(top + u * 1.4)); g.quadraticCurveTo(X(cx + u * 1.9), Y(top + u * 0.9), X(cx + u * 1.75), Y(top + u * 0.3)); g.stroke();
      } else if (k === "winged") {
        ell(cx, top + u * 2, u * 0.55, u * 0.85); ell(cx, top + u * 0.9, u * 0.42, u * 0.4);
        for (const s of [-1, 1]) { g.beginPath(); g.moveTo(X(cx + s * u * 0.4), Y(top + u * 1.7)); g.quadraticCurveTo(X(cx + s * u * 1.6), Y(top + u * 0.6), X(cx + s * u * 1.9), Y(top + u * 1.3)); g.quadraticCurveTo(X(cx + s * u * 1.3), Y(top + u * 1.6), X(cx + s * u * 0.5), Y(top + u * 2.3)); g.stroke(); }
        line(cx - u * 0.2, top + u * 2.8, cx - u * 0.25, top + u * 3.6); line(cx + u * 0.2, top + u * 2.8, cx + u * 0.25, top + u * 3.6);
      } else {
        g.beginPath(); g.moveTo(X(cx - u * 1.3), Y(top + u * 3.7)); g.quadraticCurveTo(X(cx - u * 1.5), Y(top + u * 1.2), X(cx), Y(top + u * 1)); g.quadraticCurveTo(X(cx + u * 1.5), Y(top + u * 1.2), X(cx + u * 1.3), Y(top + u * 3.7)); g.closePath(); g.stroke();
        g.save(); g.strokeStyle = soft; line(cx - u * 1.5, top + u * 2.2, cx + u * 1.5, top + u * 2.2); label("eye line", cx + u * 1.55, top + u * 2.2); g.restore();
      }
      g.save(); g.strokeStyle = "rgba(176,58,46,.5)"; line(cx - u * 2, top + u * 3.7, cx + u * 2, top + u * 3.7); g.restore();
    }
    g.save(); g.fillStyle = "rgba(61,111,168,.9)"; dot(cx, top, 4); g.restore();
  }

  /* Default placement and size for a template on a document. */
  function place(id, doc) {
    const fit = (aspectW) => { const H = Math.min(doc.h * 0.9, doc.w * 0.9 / aspectW); return { x: doc.w / 2, y: (doc.h - H) / 2, size: H }; };
    if (id === "mvface") return doc.w >= 144 && doc.h >= 144 && doc.w < 200 ? { x: doc.w / 2, y: 0, size: Math.min(doc.w, doc.h) } : fit(1);
    if (id === "sprite") return doc.w === 144 && doc.h === 192 ? { x: 72, y: 0, size: 192 } : fit(0.75);
    if (id === "battler") return doc.w === 576 && doc.h === 384 ? { x: 288, y: 0, size: 384 } : fit(1.5);
    if (id === "face") return fit(1.1);
    if (id === "expr") return fit(1);
    if (id === "facesheet") return doc.w === 576 && doc.h === 288 ? { x: 288, y: 0, size: 288 } : fit(2);
    if (id === "creature") return fit(1.1);
    return fit(0.45);
  }

  AD.guides = { TEMPLATES, figure, draw, place };
})(typeof window !== "undefined" ? window : globalThis);
