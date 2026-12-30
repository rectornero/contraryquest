/* TZERØ Art Desk · face templates for RPG Maker MV message faces.
   Each face is drawn on a 72 x 72 pixel grid and exported at 2x, so it fills MV's 144 x 144 face cell with crisp pixels.
   One face sheet = 8 moods of one character (576 x 288, 4 x 2), in the order of MOODS below. Our own maths, no traced art. */
(function (root) {
  const AD = root.AD = root.AD || {};
  const S = 72;

  /* The 16 moods. Moods 1-8 are the core set most face packs ship (neutral, smile, sad, angry, surprised, worried,
     thinking, shy); 9-16 are the next most common in larger sets. Order = index across two MV face sheets:
     sheet 1 holds 1-8, sheet 2 holds 9-16, each 4 x 2. StoryWeave keeps a copy of this order and these words
     (SW.scene.STD in tools/storyweave): if you change the order, ids or words here, update that table too.
     Expression fields: open (lid opening), tilt (+ lowers the outer lid corner), brow [inner, outer] lift in px,
     browR (right brow, if different), look [x, y] iris shift, mouth, closed ("happy" arch | "rest" U, both eyes),
     wink ("happy" on the right eye only), iris (size), blush, tear, tears, sweat, sparkle, puff. how: drawing notes. */
  const MOODS = [
    { id: "neutral", label: "Neutral", words: ["calm", "plain", "normal", "default", "listening"],
      e: { open: 1, tilt: 0, brow: [0, 0], look: [0, 0], mouth: "line" },
      how: "Relaxed brows, eyes fully open and level, mouth a short soft line." },
    { id: "happy", label: "Happy", words: ["glad", "joy", "smile", "pleased", "warm", "cheerful"],
      e: { open: 1, tilt: 0, brow: [1, 1], look: [0, 0], mouth: "smile", closed: "happy" },
      how: "Brows lift a little, eyes curve up into arches, mouth corners rise." },
    { id: "sad", label: "Sad", words: ["down", "hurt", "low", "sorry", "gloomy"],
      e: { open: 0.8, tilt: 0.5, brow: [2.5, -1], look: [0, 1], mouth: "frown", tear: true },
      how: "Inner brow ends lift, outer lids droop, eyes look down, mouth corners drop." },
    { id: "angry", label: "Cross", words: ["angry", "mad", "annoyed", "cross", "stern", "fed up", "grumpy"],
      e: { open: 0.85, tilt: -0.75, brow: [-2.5, 1], look: [0, 0], mouth: "tight" },
      how: "Inner brow ends press down toward the nose, lids slant in, mouth tight and flat." },
    { id: "surprised", label: "Surprised", words: ["shock", "gasp", "wow", "startled", "amazed"],
      e: { open: 1.25, tilt: 0, brow: [3, 3], look: [0, 0], mouth: "o", iris: 0.8 },
      how: "Brows high and round, eyes wide with small irises, mouth a small O." },
    { id: "worried", label: "Worried", words: ["nervous", "anxious", "unsure", "uneasy", "scared", "afraid"],
      e: { open: 1, tilt: 0.35, brow: [3, -0.5], look: [0, 0], mouth: "wavy", sweat: true },
      how: "Inner brows up and pinched, eyes open, wobbly mouth, a sweat drop." },
    { id: "thinking", label: "Thinking", words: ["hmm", "curious", "wonder", "puzzled", "considering"],
      e: { open: 0.85, tilt: 0, brow: [0, 0], browR: [2, 2.5], look: [2, -1], mouth: "side" },
      how: "One brow raised, eyes glance up and aside, mouth pulled to one side." },
    { id: "shy", label: "Shy", words: ["blush", "embarrassed", "flustered", "bashful", "touched"],
      e: { open: 0.85, tilt: 0.25, brow: [1.5, 0], look: [-1, 1.5], mouth: "small", blush: true },
      how: "Soft raised inner brows, eyes look down and away, tiny smile, blush." },
    { id: "laugh", label: "Laughing", words: ["laugh", "giggle", "haha", "delighted", "beaming"],
      e: { open: 1, tilt: 0, brow: [2, 2], look: [0, 0], mouth: "grin", closed: "happy", blush: true },
      how: "Brows high, eyes squeezed into arches, mouth wide open, cheeks push up." },
    { id: "cry", label: "Crying", words: ["cry", "crying", "sob", "tears", "weep", "heartbroken"],
      e: { open: 1, tilt: 0.5, brow: [3, -1.5], look: [0, 0], mouth: "wail", closed: "rest", tears: true },
      how: "Inner brows very high, eyes shut tight, tears running, mouth open and turned down." },
    { id: "smug", label: "Smug", words: ["smug", "sly", "proud", "teasing", "cocky", "plotting"],
      e: { open: 0.55, tilt: 0.1, brow: [-0.5, 0.5], browR: [1.5, 2.5], look: [2, 0], mouth: "smirk" },
      how: "Half-closed lids, one brow up, eyes slide to the side, one mouth corner up." },
    { id: "pout", label: "Pouting", words: ["pout", "sulk", "huff", "hmph", "petty", "miffed"],
      e: { open: 0.8, tilt: -0.3, brow: [-1.5, 0.5], look: [-2, 0], mouth: "pout", blush: true, puff: true },
      how: "Brows dip in, eyes look away, lips pushed into a small knot, cheeks puffed." },
    { id: "determined", label: "Determined", words: ["determined", "ready", "focused", "serious", "resolute", "brave"],
      e: { open: 0.9, tilt: -0.45, brow: [-2, 0.5], look: [0, 0], mouth: "firm", sparkle: true },
      how: "Brows low and straight, eyes steady and a bit narrow, mouth set firm." },
    { id: "confused", label: "Confused", words: ["confused", "huh", "lost", "baffled", "what"],
      e: { open: 1, tilt: 0, brow: [2.5, 2], browR: [-1, -1], look: [-1, -1], mouth: "wavy", sweat: true },
      how: "One brow up, one down, eyes drift, wobbly mouth, maybe a sweat drop." },
    { id: "sleepy", label: "Sleepy", words: ["sleepy", "tired", "drowsy", "yawn", "bored", "weary"],
      e: { open: 0.35, tilt: 0.2, brow: [0.5, -0.5], look: [0, 1], mouth: "open", iris: 0.9 },
      how: "Heavy lids nearly shut, brows slack, mouth slightly open." },
    { id: "wink", label: "Wink", words: ["wink", "playful", "cheeky", "joking", "secret"],
      e: { open: 1, tilt: 0, brow: [1, 1], browR: [0, -0.5], look: [0, 0], mouth: "smile", wink: "happy", sparkle: true },
      how: "One eye closes in an arch, the other stays open, a bright smile." }
  ];
  const EXPR = Object.fromEntries(MOODS.map(m => [m.id, m.e]));
  function moodIndex(word) {
    const w = String(word || "").toLowerCase().trim();
    if (!w) return 0;
    const i = MOODS.findIndex(m => m.id === w || m.label.toLowerCase() === w);
    if (i >= 0) return i;
    const j = MOODS.findIndex(m => m.words.some(x => w === x));
    if (j >= 0) return j;
    const k = MOODS.findIndex(m => m.words.some(x => w.includes(x) || (w.length > 3 && x.includes(w))));
    return k >= 0 ? k : 0;
  }
  /* Which file and face index a mood lives at: sheet 0 = Name.png, sheet 1 = Name_2.png. */
  const moodFace = word => { const i = moodIndex(word); return { sheet: i < 8 ? 0 : 1, index: i % 8, mood: MOODS[i].id }; };
  /* A character may tweak any mood: overrides sit in ch.expr[moodId]. */
  const exprFor = (moodId, overrides) => Object.assign({}, EXPR[moodId] || EXPR.neutral, overrides && overrides[moodId]);

  const EYE_SIZE = { round: [8, 8, 5.4, 6.2], big: [9, 10, 6.4, 7.6], sharp: [9, 6, 5, 5.2], sleepy: [8, 8, 5.2, 6], calm: [8, 8, 5.2, 6], dot: [3, 4, 0, 0] };

  function drawEye(L, ex, ey, side, style, ex_) {
    const M = AD.raster.M, Rs = AD.raster;
    const [ew, ehBase, iw, ih] = EYE_SIZE[style] || EYE_SIZE.round;
    let open = ex_.open * (style === "sleepy" ? 0.6 : 1);
    const closed = (side > 0 && ex_.wink) || ex_.closed || (style === "calm" && ex_.open <= 1.05 ? "rest" : null);
    const rx = ew / 2, ry = ehBase / 2;
    const toLocal = px => (px - ex) * side; // +x = outward
    if (style === "dot" && !closed) {
      Rs.fill(L, [ex - 3, ey - 4, ex + 3, ey + 4], (px, py) => ((px - ex) / 1.6) ** 2 + ((py - ey) / (2.2 * Math.min(1.2, open))) ** 2 <= 1, M.DARK, 2);
      return;
    }
    if (closed) {
      const R = rx + 0.5, a = closed === "happy" ? R * 0.55 : -R * 0.35;
      Rs.fill(L, [ex - R - 2, ey - R - 2, ex + R + 2, ey + R + 2], (px, py) => {
        const x = toLocal(px), y = py - ey, d = Math.hypot(x, y - a);
        return Math.abs(d - R) < 0.85 && (closed === "happy" ? y < a - R * 0.35 : y > a + R * 0.35);
      }, M.DARK, 2);
      return;
    }
    const ryo = ry * open;
    const lid = x => -ryo + ex_.tilt * (x / rx) * 2 + (style === "sharp" ? -0.8 + x / rx * 1.2 : 0);
    const inEye = (px, py) => { const x = toLocal(px), y = py - ey; return (x / rx) ** 2 + (y / ryo) ** 2 <= 1 && y > lid(x); };
    const icx = ex + (ex_.look[0] || 0), icy = ey + 0.6 + (ex_.look[1] || 0);
    const k = ex_.iris || 1, irx = iw / 2 * k, iry = ih / 2 * k;
    Rs.fill(L, [ex - rx - 1, ey - ryo - 3, ex + rx + 1, ey + ryo + 1], inEye, M.EYEW, (px, py) => py - ey < lid(toLocal(px)) + 1.2 ? 1 : 2);
    Rs.fill(L, [ex - rx - 1, ey - ryo - 3, ex + rx + 1, ey + ryo + 1], (px, py) => inEye(px, py) && ((px - icx) / irx) ** 2 + ((py - icy) / iry) ** 2 <= 1, M.IRIS,
      (px, py) => { const y = (py - icy) / iry; return py - ey < lid(toLocal(px)) + 1.6 || y < -0.35 ? 1 : y > 0.4 ? 3 : 2; });
    Rs.fill(L, [icx - 2, icy - 2, icx + 2, icy + 2], (px, py) => inEye(px, py) && ((px - icx) / (irx * 0.42)) ** 2 + ((py - icy) / (iry * 0.45)) ** 2 <= 1, M.DARK, 2);
    const hx = icx - irx * 0.42, hy = icy - iry * 0.42;
    Rs.fill(L, [hx - 1.5, hy - 1.5, hx + 1.5, hy + 1.5], (px, py) => inEye(px, py) && Math.abs(px - hx) <= 1 && Math.abs(py - hy) <= 1, M.EYEW, 3);
    // upper lash line, a little thicker toward the outer corner, with a flick
    Rs.fill(L, [ex - rx - 2, ey - ryo - 4, ex + rx + 2, ey + ryo], (px, py) => {
      const x = toLocal(px), y = py - ey, l = lid(x), within = Math.abs(x) <= rx + (x > 0 ? 1.2 : 0.2);
      const th = 1.1 + (x > 0 ? 0.9 * x / rx : 0);
      return within && y <= l + 0.4 && y > l - th && ((x / (rx + 1.2)) ** 2 + (y / (ryo + 1.6)) ** 2 <= 1.15 || x > rx * 0.6);
    }, M.DARK, 2);
    Rs.fill(L, [ex - rx, ey, ex + rx, ey + ryo + 1.5], (px, py) => {
      const x = toLocal(px), y = py - ey;
      return x > rx * 0.15 && x < rx * 0.95 && Math.abs(y - Math.sqrt(Math.max(0, 1 - (x / rx) ** 2)) * ryo - 0.3) < 0.55;
    }, M.DARK, 3);
  }

  function drawBrow(L, ex, ey, side, lift, sizeW) {
    const M = AD.raster.M, w = sizeW / 2 + 1;
    const yIn = ey - 7.5 - lift[0], yOut = ey - 7.5 - lift[1];
    const inner = [ex - side * w * 0.9, yIn], outer = [ex + side * w, yOut];
    AD.raster.limb(L, inner[0], inner[1], outer[0], outer[1], 1.9, M.HAIR, { shade: 0 });
  }

  function drawMouth(L, kind, mx, my) {
    const M = AD.raster.M, Rs = AD.raster;
    const arc = (r, a, up, half, mat = M.DARK, shade = 2) => Rs.fill(L, [mx - r - 2, my - r - 2, mx + r + 2, my + r + 2], (px, py) => {
      const d = Math.hypot(px - mx, py - (my + a)); return Math.abs(d - r) < 0.75 && (up ? py < my + a - r * half : py > my + a + r * half);
    }, mat, shade);
    if (kind === "line") Rs.fill(L, [mx - 3, my, mx + 3, my + 1], (px, py) => Math.abs(px - mx) < 2.6 && py > my && py < my + 1, M.MOUTH, 0);
    else if (kind === "smile") {
      Rs.fill(L, [mx - 5, my - 1, mx + 5, my + 5], (px, py) => { const y = py - my, x = px - mx; return y > 0 && y < 3.8 - (x * x) / 6.5 && Math.abs(x) < 4.6; }, M.MOUTH, 0);
      Rs.fill(L, [mx - 3, my + 1, mx + 3, my + 4], (px, py) => { const y = py - my, x = px - mx; return y > 2.2 && y < 3.6 - (x * x) / 6.5; }, M.BLUSH, 2);
      Rs.fill(L, [mx - 5, my - 1, mx + 5, my + 1], (px, py) => Math.abs(py - my - 0.2) < 0.6 && Math.abs(px - mx) < 4.8, M.DARK, 2);
    }
    else if (kind === "frown") arc(3.4, 3.6, true, 0.35, M.MOUTH, 0);
    else if (kind === "tight") { Rs.fill(L, [mx - 3, my, mx + 3, my + 1], (px, py) => Math.abs(px - mx) < 2.8 && py > my && py < my + 1, M.MOUTH, 0); Rs.set(L, mx - 3, my + 1, M.MOUTH, 0); Rs.set(L, mx + 2, my + 1, M.MOUTH, 0); }
    else if (kind === "o") Rs.fill(L, [mx - 3, my - 2, mx + 3, my + 4], (px, py) => ((px - mx) / 1.8) ** 2 + ((py - my - 1.2) / 2.4) ** 2 <= 1, M.MOUTH, 0);
    else if (kind === "wavy") for (let x = -3; x <= 2; x++) Rs.set(L, mx + x, my + (Math.abs(x) % 2 === 0 ? 0 : 1), M.MOUTH, 0);
    else if (kind === "side") { for (let x = 0; x <= 3; x++) Rs.set(L, mx + x, my + (x === 3 ? -1 : 0), M.MOUTH, 0); }
    else if (kind === "small") arc(2.4, -1.6, false, 0.45, M.MOUTH, 0);
    else if (kind === "grin" || kind === "wail") {
      const up = kind === "grin";
      Rs.fill(L, [mx - 6, my - 3, mx + 6, my + 7], (px, py) => {
        const x = px - mx, y = py - my;
        return up ? (y > -0.5 && y < 5.6 - (x * x) / 5 && Math.abs(x) < 5.4) : (y > 0 && y < 5 && Math.abs(x) < 2.2 + (y < 2.5 ? y * 0.6 : (5 - y) * 0.7));
      }, M.MOUTH, 0);
      Rs.fill(L, [mx - 4, my + 1, mx + 4, my + 6], (px, py) => { const x = px - mx, y = py - my; return up ? (y > 3.2 && y < 5.4 - (x * x) / 5) : (y > 3 && y < 4.6 && Math.abs(x) < 1.6); }, M.BLUSH, 2);
      if (up) Rs.fill(L, [mx - 5, my - 1, mx + 5, my + 2], (px, py) => py - my > -0.3 && py - my < 1 && Math.abs(px - mx) < 4.2, M.EYEW, 3);
    }
    else if (kind === "smirk") { for (let x = -3; x <= 2; x++) Rs.set(L, mx + x, my + (x >= 1 ? -(x) + 1 : 0), M.MOUTH, 0); Rs.set(L, mx + 3, my - 2, M.MOUTH, 0); }
    else if (kind === "pout") { Rs.fill(L, [mx - 3, my - 2, mx + 3, my + 3], (px, py) => ((px - mx - 0.5) / 1.7) ** 2 + ((py - my - 0.5) / 1.3) ** 2 <= 1, M.MOUTH, 0);
      Rs.fill(L, [mx - 2, my - 1, mx + 2, my + 2], (px, py) => ((px - mx - 0.5) / 0.8) ** 2 + ((py - my - 0.4) / 0.6) ** 2 <= 1, M.BLUSH, 2); }
    else if (kind === "firm") { Rs.fill(L, [mx - 4, my, mx + 4, my + 1], (px, py) => Math.abs(px - mx) < 3.6 && py > my && py < my + 1, M.MOUTH, 0); Rs.set(L, mx - 4, my - 1, M.MOUTH, 0); Rs.set(L, mx + 3, my - 1, M.MOUTH, 0); }
    else if (kind === "open") Rs.fill(L, [mx - 3, my - 1, mx + 3, my + 3], (px, py) => ((px - mx) / 2.2) ** 2 + ((py - my - 1) / 1.4) ** 2 <= 1, M.MOUTH, 0);
  }
  const MOUTHS = { line: "Soft line", smile: "Smile", grin: "Big laugh", small: "Small smile", smirk: "Smirk", frown: "Frown", tight: "Tight",
    firm: "Firm", o: "O", open: "Slightly open", wail: "Crying open", wavy: "Wobbly", side: "To one side", pout: "Pout" };

  /* mood: a mood id, or an expression object (missing fields fall back to neutral). */
  function renderFace(params, mood) {
    const p = Object.assign({}, AD.sprite.DEFAULT_PARAMS, params);
    const ex_ = typeof mood === "object" && mood ? Object.assign({}, EXPR.neutral, mood) : (EXPR[mood] || EXPR.neutral), Rs = AD.raster, M = Rs.M;
    const P = Rs.pic(S, S), L = () => Rs.layer(S, S), put = (fn, o) => { const l = L(); fn(l); Rs.stamp(P, l, o); };
    const head = { cx: 36, cy: 31, rx: 17.5, ry: 18.5 };
    const hb = L(), hf = L(), hat = L(), hatB = L();
    AD.hair.drawHair(hb, hf, p.hair, head, "front");
    AD.hair.drawHat(hat, hatB, p.hat, head, "front");
    const Z = { tunic: M.A, shirtvest: M.B, robe: M.A, armor: M.METAL, dress: M.A, coat: M.B, tank: M.A }[p.top] || M.A;
    const dw = p.build === "slim" ? -2 : p.build === "sturdy" ? 3 : 0;
    const body = [[12 - dw, 73], [16 - dw, 62], [24, 56.5], [36, 55.5], [48, 56.5], [56 + dw, 62], [60 + dw, 73]];
    const bodyShade = px => px < 22 ? 3 : px > 50 ? 1 : 2;

    if (p.cape) put(l => Rs.poly(l, [[8 - dw, 73], [12 - dw, 59], [36, 53], [60 + dw, 59], [64 + dw, 73]], M.C, 1));
    Rs.stamp(P, hb); Rs.stamp(P, hatB);
    put(l => {
      Rs.poly(l, body, Z, bodyShade);
      if (p.top === "tank") { Rs.poly(l, body, M.SKIN, bodyShade); Rs.fill(l, [0, 55, 72, 72], (px, py) => l.on[(py | 0) * S + (px | 0)] && py > 63, M.A, bodyShade);
        for (const x of [26, 44]) Rs.fill(l, [x - 2, 56, x + 2, 64], (px, py) => Math.abs(px - x) < 1.6 && py > 56, M.A, 2); }
      if (p.top === "dress") { Rs.fill(l, [20, 55, 52, 66], (px, py) => l.on[(py | 0) * S + (px | 0)] && py < 62 - Math.abs(px - 36) * 0.12, M.SKIN, 2);
        for (const x of [25, 47]) Rs.fill(l, [x - 2, 56, x + 2, 64], (px, py) => Math.abs(px - x) < 1.5 && py > 56, M.A, 3); }
      if (p.top === "tunic") Rs.fill(l, [30, 55, 42, 64], (px, py) => py > 55 && py < 63 - Math.abs(px - 36) * 1.4, M.SKIN, 1);
      if (p.top === "shirtvest" || p.top === "coat") {
        Rs.fill(l, [10, 55, 62, 73], (px, py) => l.on[(py | 0) * S + (px | 0)] && Math.abs(px - 36) > (p.top === "coat" ? 4 + (py - 56) * 0.35 : 5), M.A, bodyShade);
        if (p.top === "shirtvest") Rs.fill(l, [28, 54, 44, 61], (px, py) => py > 55 && py < 60 && Math.abs(px - 36) > (py - 55) * 0.9 && Math.abs(px - 36) < 7, M.C, 3);
        else for (const y of [64, 69]) Rs.set(l, 31, y, M.C, 3);
      }
      if (p.top === "robe") { Rs.fill(l, [10, 55, 62, 73], (px, py) => l.on[(py | 0) * S + (px | 0)] && Math.abs(Math.abs(px - 36) - (py - 55) * 0.55 - 2) < 1.3, M.C, 3);
        Rs.fill(l, [30, 55, 42, 64], (px, py) => py > 55 && py < 62 - Math.abs(px - 36) * 1.7, M.SKIN, 1); }
      if (p.top === "armor") { Rs.fill(l, [10, 55, 62, 73], (px, py) => l.on[(py | 0) * S + (px | 0)] && py > 69, M.A, 1);
        Rs.fill(l, [30, 54, 42, 60], (px, py) => py > 55 && py < 59 && Math.abs(px - 36) < 6, M.A, 2); }
    });
    if (p.top === "armor") put(l => { for (const x of [16 - dw, 56 + dw]) Rs.ellipse(l, x, 63, 7.5, 5.5, M.METAL); });
    if (p.backpack) put(l => { for (const x of [23, 49]) Rs.fill(l, [x - 2, 57, x + 2, 73], (px, py) => Math.abs(px - x) < 1.6 && py > 58 - (x < 36 ? 0 : 0), M.LEATHER, 1); });
    put(l => Rs.fill(l, [30, 42, 42, 58], (px, py) => Math.abs(px - 36) < 5.2 - Math.max(0, py - 54) * 0.0 && py > 42 && py < 57.5, M.SKIN, (px, py) => py < 50 ? 1 : px < 33 ? 2 : 1));
    if (p.scarf) put(l => { Rs.fill(l, [24, 50, 48, 60], (px, py) => Math.abs(px - 36) < 10 && py > 51 && py < 58.5 - Math.abs(px - 36) * 0.15, M.C, (px, py) => py < 53 ? 3 : px > 41 ? 1 : 2);
      Rs.poly(l, [[38, 56], [43, 56], [44, 66], [39, 66]], M.C, 1); });
    put(l => { for (const s of [-1, 1]) Rs.ellipse(l, 36 + s * 17.6, 33, 2.6, 4, M.SKIN, s < 0 ? 2 : 1); });
    put(l => Rs.fill(l, [18, 12, 54, 51], (px, py) => {
      const u = (px - head.cx) / head.rx, v = (py - head.cy) / head.ry;
      const jaw = v > 0.25 ? 1 - 0.2 * (v - 0.25) / 0.75 : 1;
      return v >= -1 && v <= 1 && Math.abs(u) <= Math.sqrt(Math.max(0, 1 - v * v)) * jaw;
    }, M.SKIN, Rs.roundShade(head.cx, head.cy, head.rx, head.ry, 0.62, -0.82)));
    if (ex_.puff) put(l => { for (const sx of [-1, 1]) Rs.ellipse(l, 36 + sx * 13.4, 42, 3.2, 3, M.SKIN, sx < 0 ? 2 : 1); });
    const ey = 35.5, gap = 7.3, esz = EYE_SIZE[p.eyes] || EYE_SIZE.round;
    put(l => {
      Rs.set(l, 36, 41, M.SKIN, 1); Rs.set(l, 35, 40, M.SKIN, 3);
      drawMouth(l, ex_.mouth, 36, 46);
      if (p.blush || ex_.blush) for (const s of [-1, 1]) Rs.fill(l, [36 + s * 11 - 4, 40, 36 + s * 11 + 4, 44], (px, py) => ((px - (36 + s * 11)) / 3.4) ** 2 + ((py - 42) / 1.4) ** 2 <= 1 && (((px | 0) + (py | 0)) % 2 === 0 || ex_.blush), M.BLUSH, 2);
    }, { edge: false });
    put(l => { for (const s of [-1, 1]) drawEye(l, 36 + s * gap, ey, s, p.eyes, ex_); }, { edge: false });
    put(l => { for (const s of [-1, 1]) drawBrow(l, 36 + s * gap, ey - (esz[1] - 8) / 2, s, s > 0 && ex_.browR ? ex_.browR : ex_.brow, esz[0]); }, { edge: false });
    if (p.glasses) put(l => {
      for (const s of [-1, 1]) { const cx = 36 + s * gap; Rs.fill(l, [cx - 7, ey - 6, cx + 7, ey + 6], (px, py) => { const x = Math.abs(px - cx), y = Math.abs(py - ey - 0.5); return (x <= 5.6 && y <= 4.6) && (x > 4.6 || y > 3.6); }, M.METAL, 3); }
      Rs.fill(l, [33, ey - 2, 39, ey], (px, py) => Math.abs(px - 36) < 1.8 && Math.abs(py - ey + 1) < 0.6, M.METAL, 2);
    }, { edge: false });
    Rs.stamp(P, hf); Rs.stamp(P, hat);
    if (ex_.tear) put(l => Rs.fill(l, [24, 39, 30, 46], (px, py) => { const x = px - 27.5, y = py - 43.5; return y > -2.5 && y < 1.6 && Math.abs(x) < 1.4 * Math.min(1, (y + 2.5) / 2) + (y > 0 ? 0 : 0); }, M.EYEW, 3), { edge: false });
    if (ex_.tears) put(l => { for (const sx of [-1, 1]) Rs.fill(l, [36 + sx * gap - 4, ey, 36 + sx * gap + 4, 52], (px, py) => {
      const x = (px - (36 + sx * gap)) * sx, y = py - ey; return y > 2 && y < 11.5 && Math.abs(x - (3 + y * 0.12)) < (y > 9 ? 1.4 : 0.9); }, M.EYEW, (px) => (px < 36 ? 3 : 2)); }, { edge: false });
    if (ex_.sparkle) put(l => { const cx = 53.5, cy = 22.5; Rs.fill(l, [cx - 4, cy - 4, cx + 4, cy + 4], (px, py) => { const x = Math.abs(px - cx), y = Math.abs(py - cy); return (x < 0.6 && y < 3.6) || (y < 0.6 && x < 3.6) || (x < 1.2 && y < 1.2); }, M.EYEW, 3); }, { edge: false });
    if (ex_.sweat) put(l => Rs.fill(l, [49, 18, 56, 28], (px, py) => { const x = px - 52.5, y = py - 24; return (x * x) / 4 + (y * y) / 9 <= 1 && (y > -1 || Math.abs(x) < (y + 3) * 0.8); }, M.EYEW, (px, py) => px < 52 ? 3 : 2));
    return P;
  }

  /* 72 x 72 RGBA (exported at 2x = 144). overrides: the character's own mood tweaks (ch.expr). */
  function renderFaceRGBA(params, colors, moodId, overrides) {
    const p = Object.assign({}, AD.sprite.DEFAULT_PARAMS, params), c = Object.assign({}, AD.sprite.DEFAULT_COLORS, colors);
    return AD.raster.colorize(renderFace(p, exprFor(moodId, overrides)), c, { outline: p.outline, strength: p.shading });
  }
  /* All 16 moods on a 72 grid, 4 across x 4 down (288 x 288). Rows 1-2 = face sheet 1, rows 3-4 = face sheet 2. */
  const GRID_W = 288, GRID_H = 288;
  function renderFaceGrid(params, colors, overrides) {
    const out = new Uint8ClampedArray(GRID_W * GRID_H * 4);
    MOODS.forEach((m, i) => AD.raster.blit(out, GRID_W, renderFaceRGBA(params, colors, m.id, overrides), S, S, (i % 4) * S, ((i / 4) | 0) * S));
    return out;
  }

  AD.face = { S, MOODS, EXPR, MOUTHS, GRID_W, GRID_H, moodIndex, moodFace, exprFor, renderFace, renderFaceRGBA, renderFaceGrid };
})(typeof window !== "undefined" ? window : globalThis);
