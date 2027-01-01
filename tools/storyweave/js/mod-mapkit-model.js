/* TZERØ StoryWeave · map and event model (our own studio code, 30 Dec 2026).
   Pure data for the game explorer, map editor, map event editor and cutscene mover: no DOM, tested in Node.
   - tiles: autotile shapes from neighbours (the same quarter rules MV's own drawing uses), painting, fill, resize
   - commands: an MV event command list <-> a tree of blocks (text, choice, condition, battle, move route...) and back,
     unchanged when nothing was edited, so editing never loses what RPG Maker wrote
   - teleports: every "Transfer Player" in a project, for the world graph and one-click doors
   - routes: move routes from a drawn path, and a timeline of a cutscene for the preview
   Nothing here touches files: modules hand the result to SW.edit, which keeps it aside until Nero writes a game copy. */
(function (root) {
  const SW = root.SW = root.SW || {};
  const ID = { A5: 1536, A1: 2048, A2: 2816, A3: 4352, A4: 5888, MAX: 8192 };
  const clone = o => o == null ? o : JSON.parse(JSON.stringify(o));

  /* ================= tiles ================= */
  const isAuto = id => id >= ID.A1 && id < ID.MAX;
  const kindOf = id => isAuto(id) ? Math.floor((id - ID.A1) / 48) : -1;
  const autoBase = id => isAuto(id) ? ID.A1 + kindOf(id) * 48 : id;
  const sheetOf = id => !id ? "" : id < 256 ? "B" : id < 512 ? "C" : id < 768 ? "D" : id < 1024 ? "E" : id < ID.A5 ? "" : id < ID.A1 ? "A5" : id < ID.A2 ? "A1" : id < ID.A3 ? "A2" : id < ID.A4 ? "A3" : id < ID.MAX ? "A4" : "";
  function tableOf(id) {
    const kind = kindOf(id), ty = Math.floor(kind / 8);
    if (id < ID.A2) return kind >= 4 && kind % 2 === 1 ? "fall" : "floor";
    if (id < ID.A3) return "floor";
    if (id < ID.A4) return "wall";
    return ty % 2 === 1 ? "wall" : "floor";
  }
  /* which quarter picture each corner needs: H = same kind beside it, V = above/below it, D = on the diagonal */
  const FQ = [ // [inside, inner corner, side edge, top/bottom edge, outer corner] for TL, TR, BL, BR
    [[2, 4], [2, 0], [0, 4], [2, 2], [0, 2]], [[1, 4], [3, 0], [3, 4], [1, 2], [3, 2]],
    [[2, 3], [2, 1], [0, 3], [2, 5], [0, 5]], [[1, 3], [3, 1], [3, 3], [1, 5], [3, 5]]];
  const CORNERS = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
  const eq = (a, b) => a[0] === b[0] && a[1] === b[1];
  function quarters(table, same) {
    return CORNERS.map(([dx, dy], i) => {
      const H = same(dx, 0), V = same(0, dy), D = same(dx, dy);
      if (table === "wall") return [dx < 0 ? (H ? 2 : 0) : (H ? 1 : 3), dy < 0 ? (V ? 2 : 0) : (V ? 1 : 3)];
      if (table === "fall") return [dx < 0 ? (H ? 2 : 0) : (H ? 1 : 3), dy < 0 ? 0 : 1];
      const q = FQ[i]; return H && V ? (D ? q[0] : q[1]) : V ? q[2] : H ? q[3] : q[4];
    });
  }
  /* shape number (0-47) for an autotile, given same(dx, dy) -> true when that neighbour is the same kind */
  function shapeFor(table, same) {
    const want = quarters(table, same), T = SW.tiles || {};
    const list = table === "wall" ? T.WALL : table === "fall" ? FALL : T.FLOOR;
    if (!list) return 0;
    for (let s = 0; s < list.length; s++) if (list[s].every((q, i) => eq(q, want[i]))) return s;
    let best = 0, bn = -1; list.forEach((l, s) => { const n = l.filter((q, i) => eq(q, want[i])).length; if (n > bn) { bn = n; best = s; } });
    return best;
  }
  const FALL = [[[2, 0], [1, 0], [2, 1], [1, 1]], [[0, 0], [1, 0], [0, 1], [1, 1]], [[2, 0], [3, 0], [2, 1], [3, 1]], [[0, 0], [3, 0], [0, 1], [3, 1]]];

  const at = (w, h, z, x, y) => (z * h + y) * w + x;
  /* recompute the autotile shape at x,y on layer z (edges of the map count as the same kind, like MV) */
  function refresh(data, w, h, z, x, y) {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const i = at(w, h, z, x, y), id = data[i]; if (!isAuto(id)) return;
    const k = kindOf(id);
    const same = (dx, dy) => { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) return true; return kindOf(data[at(w, h, z, xx, yy)]) === k; };
    data[i] = autoBase(id) + shapeFor(tableOf(id), same);
  }
  function refreshAround(data, w, h, z, x, y) { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) refresh(data, w, h, z, x + dx, y + dy); }

  /* which layer a tile goes on when Nero leaves the layer on "Auto": ground (A) on layer 1, objects (B-E) on 3, or 4 when
     3 already holds another object there. Returns the layer index 0..3. */
  function autoLayer(data, w, h, x, y, id) {
    if (!id || id >= ID.A5) return 0;
    const l3 = data[at(w, h, 2, x, y)];
    return l3 && l3 !== id ? 3 : 2;
  }
  /* paint one cell; returns true when something changed. layer = 0..3 or "auto". */
  function paint(data, w, h, layer, x, y, id) {
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    const z = layer === "auto" ? autoLayer(data, w, h, x, y, id) : layer;
    const i = at(w, h, z, x, y), before = data[i];
    data[i] = isAuto(id) ? autoBase(id) : id;
    let changed = before !== data[i];
    if (layer === "auto" && z === 0 && id) { const j = at(w, h, 1, x, y); if (data[j]) { data[j] = 0; changed = true; refreshAround(data, w, h, 1, x, y); } }
    refreshAround(data, w, h, z, x, y);
    return changed || before !== data[i];
  }
  /* erase: on "auto" the top-most object (layer 4, then 3, then 2); else that layer */
  function erase(data, w, h, layer, x, y) {
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    let z = layer;
    if (layer === "auto") { z = [3, 2, 1].find(l => data[at(w, h, l, x, y)]); if (z == null) return false; }
    const i = at(w, h, z, x, y); if (!data[i]) return false;
    data[i] = 0; refreshAround(data, w, h, z, x, y); return true;
  }
  /* flood fill the area of the same tile (same kind for autotiles) */
  function fill(data, w, h, layer, x, y, id) {
    const z = layer === "auto" ? (id && id < ID.A5 ? 2 : 0) : layer;
    const start = data[at(w, h, z, x, y)], key = t => isAuto(t) ? "k" + kindOf(t) : "t" + t, k0 = key(start);
    if (key(isAuto(id) ? autoBase(id) : id) === k0) return 0;
    const seen = new Uint8Array(w * h), stack = [[x, y]], cells = [];
    while (stack.length) { const [cx, cy] = stack.pop(); if (cx < 0 || cy < 0 || cx >= w || cy >= h) continue; const n = cy * w + cx; if (seen[n]) continue; seen[n] = 1;
      if (key(data[at(w, h, z, cx, cy)]) !== k0) continue; cells.push([cx, cy]); stack.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]); }
    cells.forEach(([cx, cy]) => { data[at(w, h, z, cx, cy)] = isAuto(id) ? autoBase(id) : id; });
    cells.forEach(([cx, cy]) => refreshAround(data, w, h, z, cx, cy));
    return cells.length;
  }
  function rect(data, w, h, layer, x0, y0, x1, y1, id) {
    let n = 0; const [ax, bx] = [Math.min(x0, x1), Math.max(x0, x1)], [ay, by] = [Math.min(y0, y1), Math.max(y0, y1)];
    for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) if (id ? paint(data, w, h, layer, x, y, id) : erase(data, w, h, layer, x, y)) n++;
    return n;
  }
  function setRegion(data, w, h, x, y, r) { if (x < 0 || y < 0 || x >= w || y >= h) return false; const i = at(w, h, 5, x, y); if (data[i] === r) return false; data[i] = r; return true; }
  /* shadow quarters: q = 0 TL, 1 TR, 2 BL, 3 BR */
  function toggleShadow(data, w, h, x, y, q) { const i = at(w, h, 4, x, y); data[i] = (data[i] || 0) ^ (1 << q); return true; }
  /* resize: keep the picture where the anchor says (ax, ay in 0, 0.5, 1), move the events with it */
  function resize(raw, nw, nh, ax, ay) {
    const w = raw.width, h = raw.height, ox = Math.round((nw - w) * (ax || 0)), oy = Math.round((nh - h) * (ay || 0));
    const d = raw.data || [], nd = new Array(nw * nh * 6).fill(0);
    for (let z = 0; z < 6; z++) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = x + ox, Y = y + oy; if (X >= 0 && Y >= 0 && X < nw && Y < nh) nd[(z * nh + Y) * nw + X] = d[(z * h + y) * w + x] || 0; }
    const moved = [], outside = [];
    const events = (raw.events || []).map(ev => { if (!ev) return ev; const e = clone(ev); e.x += ox; e.y += oy;
      if (e.x < 0 || e.y < 0 || e.x >= nw || e.y >= nh) { outside.push(e.name); e.x = Math.max(0, Math.min(nw - 1, e.x)); e.y = Math.max(0, Math.min(nh - 1, e.y)); }
      if (ox || oy) moved.push(e.id); return e; });
    for (let z = 0; z < 4; z++) for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) refresh(nd, nw, nh, z, x, y);
    return { width: nw, height: nh, data: nd, events, outside, offset: [ox, oy] };
  }
  /* every tile id a palette can offer for a tileset (names of its 9 pictures; "" = no picture) */
  function paletteOf(names) {
    const out = [], has = i => names && names[i];
    if (has(0)) for (let k = 0; k < 16; k++) out.push({ sheet: "A1", id: ID.A1 + k * 48 });
    if (has(1)) for (let k = 0; k < 32; k++) out.push({ sheet: "A2", id: ID.A2 + k * 48 });
    if (has(2)) for (let k = 0; k < 32; k++) out.push({ sheet: "A3", id: ID.A3 + k * 48 });
    if (has(3)) for (let k = 0; k < 48; k++) out.push({ sheet: "A4", id: ID.A4 + k * 48 });
    if (has(4)) for (let i = 0; i < 128; i++) out.push({ sheet: "A5", id: ID.A5 + i });
    ["B", "C", "D", "E"].forEach((s, n) => { if (has(5 + n)) for (let i = 0; i < 256; i++) out.push({ sheet: s, id: n * 256 + i }); });
    return out;
  }
  /* shape to draw a palette swatch with: the corner picture for floors, a closed piece for walls and falls */
  const swatchId = id => !isAuto(id) ? id : autoBase(id) + (tableOf(id) === "floor" ? 47 : tableOf(id) === "wall" ? 15 : 3);
  /* passage from the tileset flags: true = blocked (all four directions closed) */
  function blocked(flags, data, w, h, x, y) {
    if (!flags || !flags.length) return false;
    for (let z = 3; z >= 0; z--) { const id = data[at(w, h, z, x, y)]; if (!id) continue; const f = flags[id] || 0; if (f & 0x10) continue; return (f & 0x0f) === 0x0f; }
    return false;
  }

  /* ================= event commands ================= */
  /* MV writes a page as a flat list with indents. We read it into blocks:
       text {face, faceIndex, bg, pos, name, lines}    choice {params, branches[{label, blocks}], cancel}
       if {params, then, else}   loop {blocks}   battle {params, win, escape, lose}   route {params:[who, route]}
       comment {lines}   script {lines}   scroll {params, lines}   cmd {code, params} (everything else, kept as is) */
  const LINES = { 101: 401, 105: 405, 108: 408, 355: 655 };
  function parse(list) { const st = { list: list || [], i: 0 }; const out = readBlocks(st, 0, true); while (st.i < st.list.length) out.push(readBlock(st)); return out; }
  function readBlocks(st, indent, top) {
    const out = [];
    while (st.i < st.list.length) {
      const c = st.list[st.i], ci = c.indent | 0;
      if (ci < indent) break;
      if (c.code === 0 && ci === indent) { st.i++; if (top) continue; break; }
      out.push(readBlock(st));
    }
    return out;
  }
  function readBlock(st) {
    const L = st.list, c = L[st.i++], p = clone(c.parameters || []), ci = c.indent | 0;
    const next = code => st.i < L.length && L[st.i].code === code && (L[st.i].indent | 0) === ci;
    const lines = code => { const out = []; while (next(code)) out.push(String((L[st.i++].parameters || [])[0] == null ? "" : L[st.i - 1].parameters[0])); return out; };
    switch (c.code) {
      case 101: return { type: "text", params: p, lines: lines(401) };
      case 105: return { type: "scroll", params: p, lines: lines(405) };
      case 108: return { type: "comment", lines: [String(p[0] || "")].concat(lines(408)) };
      case 355: return { type: "script", lines: [String(p[0] || "")].concat(lines(655)) };
      case 102: { const b = { type: "choice", params: p, branches: [], cancel: null };
        while (st.i < L.length && (L[st.i].indent | 0) === ci) { const d = L[st.i];
          if (d.code === 402) { st.i++; b.branches.push({ index: (d.parameters || [])[0], label: (d.parameters || [])[1], blocks: readBlocks(st, ci + 1) }); }
          else if (d.code === 403) { st.i++; b.cancel = { params: clone(d.parameters || []), blocks: readBlocks(st, ci + 1) }; }
          else if (d.code === 404) { st.i++; break; } else break; }
        return b; }
      case 111: { const b = { type: "if", params: p, then: readBlocks(st, ci + 1), else: null };
        if (next(411)) { st.i++; b.else = readBlocks(st, ci + 1); }
        if (next(412)) st.i++;
        return b; }
      case 112: { const b = { type: "loop", blocks: readBlocks(st, ci + 1) }; if (next(413)) st.i++; return b; }
      case 301: { const b = { type: "battle", params: p, win: null, escape: null, lose: null };
        while (st.i < L.length && (L[st.i].indent | 0) === ci && L[st.i].code >= 601 && L[st.i].code <= 604) { const d = L[st.i++];
          if (d.code === 601) b.win = readBlocks(st, ci + 1); else if (d.code === 602) b.escape = readBlocks(st, ci + 1); else if (d.code === 603) b.lose = readBlocks(st, ci + 1); else break; }
        return b; }
      case 205: { while (next(505)) st.i++; return { type: "route", params: p }; }
      default: return { type: "cmd", code: c.code, params: p };
    }
  }
  function serialize(blocks) { const out = []; emitList(blocks || [], 0, out); return out; }
  function emitList(blocks, ind, out) { blocks.forEach(b => emit(b, ind, out)); out.push({ code: 0, indent: ind, parameters: [] }); }
  function emit(b, ind, out) {
    const push = (code, parameters) => out.push({ code, indent: ind, parameters: parameters || [] });
    switch (b.type) {
      case "text": push(101, clone(b.params)); (b.lines || []).forEach(l => push(401, [l])); break;
      case "scroll": push(105, clone(b.params)); (b.lines || []).forEach(l => push(405, [l])); break;
      case "comment": (b.lines.length ? b.lines : [""]).forEach((l, i) => push(i ? 408 : 108, [l])); break;
      case "script": (b.lines.length ? b.lines : [""]).forEach((l, i) => push(i ? 655 : 355, [l])); break;
      case "choice": { const opts = b.params[0] = (b.params[0] || []).slice(0, Math.max(1, b.branches.length));
        push(102, clone(b.params));
        b.branches.forEach((br, i) => { push(402, [i, opts[i] != null ? opts[i] : br.label]); emitList(br.blocks || [], ind + 1, out); });
        if (b.cancel) { push(403, clone(b.cancel.params && b.cancel.params.length ? b.cancel.params : [6, null])); emitList(b.cancel.blocks || [], ind + 1, out); }
        push(404, []); break; }
      case "if": push(111, clone(b.params)); emitList(b.then || [], ind + 1, out); if (b.else) { push(411, []); emitList(b.else, ind + 1, out); } push(412, []); break;
      case "loop": push(112, []); emitList(b.blocks || [], ind + 1, out); push(413, []); break;
      case "battle": push(301, clone(b.params));
        if (b.win || b.escape || b.lose) { push(601, []); emitList(b.win || [], ind + 1, out); if (b.escape) { push(602, []); emitList(b.escape, ind + 1, out); } if (b.lose) { push(603, []); emitList(b.lose, ind + 1, out); } push(604, []); }
        break;
      case "route": { push(205, clone(b.params)); const r = b.params[1] || { list: [] }; (r.list || []).forEach(m => { if (m.code !== 0) push(505, [clone(m)]); }); break; }
      default: push(b.code, clone(b.params));
    }
  }
  /* walk every block (with branch children) */
  function walk(blocks, fn, depth) { (blocks || []).forEach(b => { fn(b, depth || 0); kids(b).forEach(k => walk(k, fn, (depth || 0) + 1)); }); }
  function kids(b) {
    if (b.type === "choice") return b.branches.map(x => x.blocks).concat(b.cancel ? [b.cancel.blocks] : []);
    if (b.type === "if") return [b.then].concat(b.else ? [b.else] : []);
    if (b.type === "loop") return [b.blocks];
    if (b.type === "battle") return [b.win, b.escape, b.lose].filter(Boolean);
    return [];
  }

  /* new blocks with sensible defaults (MV's own parameter layout) */
  const NEW = {
    text: () => ({ type: "text", params: ["", 0, 0, 2], lines: [""] }),
    choice: () => ({ type: "choice", params: [["Yes", "No"], 1, 0, 2, 0], branches: [{ index: 0, label: "Yes", blocks: [] }, { index: 1, label: "No", blocks: [] }], cancel: null }),
    if: () => ({ type: "if", params: [0, 1, 0], then: [], else: null }),
    loop: () => ({ type: "loop", blocks: [] }),
    battle: () => ({ type: "battle", params: [0, 1, false, false], win: null, escape: null, lose: null }),
    route: (who) => ({ type: "route", params: [who == null ? 0 : who, { list: [{ code: 0, parameters: [] }], repeat: false, skippable: true, wait: true }] }),
    comment: () => ({ type: "comment", lines: [""] }),
    script: () => ({ type: "script", lines: [""] }),
    cmd: (code, params) => ({ type: "cmd", code, params: params || clone((CMD[code] || {}).init || []) })
  };
  /* the commands the event editor offers as plain forms. Field kinds: switch, var, num, sel, text, item, weapon,
     armor, actor, troop, common, map, who (character), sound, color. k = parameter index. */
  const CMD = {
    121: { name: "Flag on or off", icon: "⚑", group: "Story", init: [1, 1, 0], fields: [{ k: 0, kind: "switch", label: "Flag" }, { k: 2, kind: "sel", opts: [[0, "on"], [1, "off"]] }], fix: p => { p[1] = p[0]; } },
    122: { name: "Story step or number", icon: "★", group: "Story", init: [1, 1, 0, 0, 0], fields: [{ k: 0, kind: "var", label: "Number" }, { k: 2, kind: "sel", opts: [[0, "becomes"], [1, "plus"], [2, "minus"], [3, "times"], [4, "divided by"], [5, "remainder"]] }, { k: 4, kind: "num", label: "", when: p => p[3] === 0 }], fix: p => { p[1] = p[0]; } },
    123: { name: "This event's own flag", icon: "◐", group: "Story", init: ["A", 0], fields: [{ k: 0, kind: "sel", label: "Self flag", opts: [["A", "A"], ["B", "B"], ["C", "C"], ["D", "D"]] }, { k: 1, kind: "sel", opts: [[0, "on"], [1, "off"]] }] },
    126: { name: "Give or take an item", icon: "✚", group: "Party", init: [1, 0, 0, 1], fields: [{ k: 1, kind: "sel", opts: [[0, "give"], [1, "take"]] }, { k: 0, kind: "item", label: "" }, { k: 3, kind: "num", label: "×", min: 1, when: p => p[2] === 0 }] },
    127: { name: "Give or take a weapon", icon: "⚔", group: "Party", init: [1, 0, 0, 1, false], fields: [{ k: 1, kind: "sel", opts: [[0, "give"], [1, "take"]] }, { k: 0, kind: "weapon", label: "" }, { k: 3, kind: "num", label: "×", min: 1, when: p => p[2] === 0 }] },
    128: { name: "Give or take armour", icon: "⛨", group: "Party", init: [1, 0, 0, 1, false], fields: [{ k: 1, kind: "sel", opts: [[0, "give"], [1, "take"]] }, { k: 0, kind: "armor", label: "" }, { k: 3, kind: "num", label: "×", min: 1, when: p => p[2] === 0 }] },
    125: { name: "Gold", icon: "●", group: "Party", init: [0, 0, 100], fields: [{ k: 0, kind: "sel", opts: [[0, "give"], [1, "take"]] }, { k: 2, kind: "num", label: "gold", min: 0, when: p => p[1] === 0 }] },
    129: { name: "Someone joins or leaves", icon: "☺", group: "Party", init: [1, 0, 0], fields: [{ k: 0, kind: "actor", label: "" }, { k: 1, kind: "sel", opts: [[0, "joins the party"], [1, "leaves the party"]] }] },
    201: { name: "Go to a map (transfer)", icon: "➜", group: "Move", init: [0, 1, 0, 0, 0, 0], fields: [{ k: 1, kind: "map", label: "Map", when: p => p[0] === 0 }, { k: 4, kind: "sel", label: "Facing", opts: [[0, "as before"], [2, "down"], [4, "left"], [6, "right"], [8, "up"]] }, { k: 5, kind: "sel", label: "Fade", opts: [[0, "black"], [1, "white"], [2, "none"]] }] },
    203: { name: "Place a character", icon: "⌖", group: "Move", init: [0, 0, 0, 0, 0], fields: [{ k: 0, kind: "who", label: "Who", noPlayer: true }, { k: 2, kind: "tile", label: "At", when: p => p[1] === 0 }, { k: 4, kind: "sel", label: "Facing", opts: [[0, "as before"], [2, "down"], [4, "left"], [6, "right"], [8, "up"]] }] },
    204: { name: "Move the camera", icon: "⇲", group: "Camera", init: [2, 3, 4], fields: [{ k: 0, kind: "sel", label: "Towards", opts: [[2, "down"], [4, "left"], [6, "right"], [8, "up"]] }, { k: 1, kind: "num", label: "tiles", min: 1 }, { k: 2, kind: "sel", label: "Speed", opts: [[1, "slowest"], [2, "slower"], [3, "slow"], [4, "normal"], [5, "fast"], [6, "fastest"]] }] },
    221: { name: "Fade to black", icon: "◑", group: "Camera", init: [], fields: [] },
    222: { name: "Fade back in", icon: "◐", group: "Camera", init: [], fields: [] },
    223: { name: "Tint the screen", icon: "▨", group: "Camera", init: [[0, 0, 0, 0], 60, true], fields: [{ k: 0, kind: "tone", label: "Tone" }, { k: 1, kind: "num", label: "frames", min: 1 }, { k: 2, kind: "bool", label: "wait" }] },
    224: { name: "Flash", icon: "✺", group: "Camera", init: [[255, 255, 255, 170], 60, true], fields: [{ k: 0, kind: "color", label: "Colour" }, { k: 1, kind: "num", label: "frames", min: 1 }, { k: 2, kind: "bool", label: "wait" }] },
    225: { name: "Shake", icon: "≋", group: "Camera", init: [5, 5, 60, true], fields: [{ k: 0, kind: "num", label: "power", min: 1, max: 9 }, { k: 1, kind: "num", label: "speed", min: 1, max: 9 }, { k: 2, kind: "num", label: "frames", min: 1 }, { k: 3, kind: "bool", label: "wait" }] },
    230: { name: "Wait", icon: "⧗", group: "Camera", init: [60], fields: [{ k: 0, kind: "num", label: "frames (60 = 1 second)", min: 1 }] },
    212: { name: "Animation on someone", icon: "✧", group: "Camera", init: [0, 1, true], fields: [{ k: 0, kind: "who", label: "On" }, { k: 1, kind: "num", label: "animation", min: 1 }, { k: 2, kind: "bool", label: "wait" }] },
    213: { name: "Speech balloon", icon: "❢", group: "Camera", init: [0, 1, true], fields: [{ k: 0, kind: "who", label: "On" }, { k: 1, kind: "sel", label: "", opts: [[1, "! surprise"], [2, "? question"], [3, "♪ music"], [4, "♥ heart"], [5, "anger"], [6, "sweat"], [7, "frustration"], [8, "… silence"], [9, "light bulb"], [10, "Zzz"]] }, { k: 2, kind: "bool", label: "wait" }] },
    211: { name: "See-through on or off", icon: "◌", group: "Camera", init: [0], fields: [{ k: 0, kind: "sel", opts: [[0, "player hidden"], [1, "player shown"]] }] },
    214: { name: "Remove this event for now", icon: "⌫", group: "Flow", init: [], fields: [] },
    115: { name: "Stop this event here", icon: "■", group: "Flow", init: [], fields: [] },
    117: { name: "Run a common event", icon: "⟳", group: "Flow", init: [1], fields: [{ k: 0, kind: "common", label: "" }] },
    241: { name: "Music", icon: "♫", group: "Sound", init: [{ name: "", volume: 90, pitch: 100, pan: 0 }], fields: [{ k: 0, kind: "sound", label: "", folder: "bgm" }] },
    242: { name: "Fade the music out", icon: "♫", group: "Sound", init: [3], fields: [{ k: 0, kind: "num", label: "seconds", min: 1 }] },
    250: { name: "Sound effect", icon: "♪", group: "Sound", init: [{ name: "", volume: 90, pitch: 100, pan: 0 }], fields: [{ k: 0, kind: "sound", label: "", folder: "se" }] },
    352: { name: "Open the save screen", icon: "✦", group: "Flow", init: [], fields: [] },
    353: { name: "Game over", icon: "☠", group: "Flow", init: [], fields: [] },
    356: { name: "Plugin command", icon: "⚙", group: "Advanced", init: [""], fields: [{ k: 0, kind: "text", label: "" }] }
  };
  /* condition kinds the editor can show as words (MV Conditional Branch, code 111) */
  const IF_KINDS = [[0, "a flag is"], [1, "a number (story step)"], [2, "this event's own flag is"], [8, "the party has an item"], [7, "gold is"], [4, "someone is in the party"], [12, "a script says yes"]];

  /* ================= teleports ================= */
  /* all Transfer Player commands: { from, eventId, eventName, x, y, page, trigger, to, tx, ty, dir } */
  function teleports(maps) {
    const out = [];
    (maps || []).forEach(m => { const raw = m.raw || m; (raw.events || []).forEach(ev => { if (!ev) return;
      (ev.pages || []).forEach((pg, pi) => (pg.list || []).forEach(c => { if (c.code !== 201) return; const p = c.parameters || [];
        out.push({ from: m.id, eventId: ev.id, eventName: ev.name, x: ev.x, y: ev.y, page: pi + 1, trigger: pg.trigger | 0,
          to: p[0] === 0 ? p[1] : null, tx: p[0] === 0 ? p[2] : null, ty: p[0] === 0 ? p[3] : null, dir: p[4] | 0 }); })); }); });
    return out;
  }
  /* the world graph: one node per map, one edge per pair of linked maps (with every door between them) */
  function worldGraph(maps, links) {
    const nodes = maps.map(m => ({ id: m.id, name: m.name, w: m.width, h: m.height, doors: 0, story: m.events ? m.events.filter(e => e.kind === "story").length : 0 }));
    const byId = Object.fromEntries(nodes.map(n => [n.id, n])), edges = {};
    links.forEach(l => { if (l.to == null || !byId[l.to] || !byId[l.from]) return; byId[l.from].doors++;
      const a = Math.min(l.from, l.to), b = Math.max(l.from, l.to), k = a + "-" + b; if (a === b) return;
      const e = edges[k] = edges[k] || { a, b, doors: [] }; e.doors.push(l); });
    return { nodes, edges: Object.values(edges) };
  }
  /* a calm, repeatable layout: start from the map tree order on a circle, then springs along doors */
  function layout(graph, opt) {
    opt = opt || {}; const W = opt.w || 1000, H = opt.h || 700, n = graph.nodes.length, pos = {};
    graph.nodes.forEach((nd, i) => { const a = i / Math.max(1, n) * Math.PI * 2; pos[nd.id] = { x: W / 2 + Math.cos(a) * W * .35, y: H / 2 + Math.sin(a) * H * .35 }; });
    const ideal = Math.max(90, Math.min(W, H) / Math.sqrt(Math.max(1, n)) * .9);
    for (let it = 0; it < (opt.iterations || 300); it++) {
      const f = {}; graph.nodes.forEach(a => { f[a.id] = { x: 0, y: 0 }; });
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const A = pos[graph.nodes[i].id], B = pos[graph.nodes[j].id];
        let dx = A.x - B.x, dy = A.y - B.y, d = Math.hypot(dx, dy) || .01; const rep = ideal * ideal / d / d * 2;
        f[graph.nodes[i].id].x += dx / d * rep; f[graph.nodes[i].id].y += dy / d * rep; f[graph.nodes[j].id].x -= dx / d * rep; f[graph.nodes[j].id].y -= dy / d * rep; }
      graph.edges.forEach(e => { const A = pos[e.a], B = pos[e.b]; const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || .01, s = (d - ideal) / d * .08;
        f[e.a].x += dx * s; f[e.a].y += dy * s; f[e.b].x -= dx * s; f[e.b].y -= dy * s; });
      const t = 1 - it / (opt.iterations || 300);
      graph.nodes.forEach(nd => { const p = pos[nd.id], v = f[nd.id], m = Math.hypot(v.x, v.y) || 1, step = Math.min(m, 20 * t + 1);
        p.x = Math.max(60, Math.min(W - 60, p.x + v.x / m * step + (W / 2 - p.x) * .002)); p.y = Math.max(50, Math.min(H - 50, p.y + v.y / m * step + (H / 2 - p.y) * .002)); });
    }
    return pos;
  }

  /* ================= move routes and the cutscene timeline ================= */
  const MOVE = { 1: [0, 1, 2], 2: [-1, 0, 4], 3: [1, 0, 6], 4: [0, -1, 8], 5: [-1, 1, 2], 6: [1, 1, 2], 7: [-1, -1, 8], 8: [1, -1, 8] };
  const ROUTE_NAMES = { 1: "step down", 2: "step left", 3: "step right", 4: "step up", 5: "step down-left", 6: "step down-right", 7: "step up-left", 8: "step up-right",
    9: "random step", 10: "step towards the player", 11: "step away from the player", 12: "step forward", 13: "step back", 14: "jump", 15: "wait",
    16: "face down", 17: "face left", 18: "face right", 19: "face up", 20: "turn right", 21: "turn left", 22: "turn around", 23: "turn either way", 24: "face a random way",
    25: "face the player", 26: "face away from the player", 27: "flag on", 28: "flag off", 29: "speed", 30: "how often", 31: "walking steps on", 32: "walking steps off",
    33: "stepping in place on", 34: "stepping in place off", 35: "keep facing on", 36: "keep facing off", 37: "walk through on", 38: "walk through off",
    39: "hidden on", 40: "hidden off", 41: "change picture", 42: "opacity", 43: "blend", 44: "sound", 45: "script" };
  const framesPerTile = speed => 256 / Math.pow(2, Math.max(1, Math.min(6, speed || 4)));
  const DIR_CODE = { 2: 16, 4: 17, 6: 18, 8: 19 };
  /* a drawn path (list of tiles) -> route commands; tiles that are not side by side become a jump */
  function pathToRoute(path, opt) {
    opt = opt || {}; const list = [];
    if (opt.speed) list.push({ code: 29, parameters: [opt.speed] });
    if (opt.through) list.push({ code: 37, parameters: [] });
    for (let i = 1; i < path.length; i++) { const dx = path[i].x - path[i - 1].x, dy = path[i].y - path[i - 1].y;
      const code = Object.keys(MOVE).find(k => MOVE[k][0] === dx && MOVE[k][1] === dy);
      if (code && (opt.diagonal || +code <= 4)) list.push({ code: +code, parameters: [] });
      else if (Math.abs(dx) + Math.abs(dy) === 2 && !opt.diagonal && Math.abs(dx) === 1) { list.push({ code: dx > 0 ? 3 : 2, parameters: [] }, { code: dy > 0 ? 1 : 4, parameters: [] }); }
      else if (dx || dy) list.push({ code: 14, parameters: [dx, dy] }); }
    if (opt.face) list.push({ code: DIR_CODE[opt.face], parameters: [] });
    if (opt.through) list.push({ code: 38, parameters: [] });
    list.push({ code: 0, parameters: [] });
    return list;
  }
  /* play a route from a start; returns keyframes [{f, x, y, dir, jump}] (f = frame) and the frame it ends */
  function playRoute(list, start, speed0) {
    let x = start.x, y = start.y, dir = start.dir || 2, f = 0, speed = speed0 || 4; const keys = [{ f: 0, x, y, dir }];
    const turn = { 20: { 2: 4, 4: 8, 8: 6, 6: 2 }, 21: { 2: 6, 6: 8, 8: 4, 4: 2 }, 22: { 2: 8, 8: 2, 4: 6, 6: 4 } };
    (list || []).forEach(m => { const c = m.code, p = m.parameters || [];
      if (MOVE[c]) { x += MOVE[c][0]; y += MOVE[c][1]; if (c <= 4) dir = MOVE[c][2]; f += framesPerTile(speed) * (c > 4 ? 1.41 : 1); keys.push({ f, x, y, dir }); }
      else if (c === 12 || c === 13) { const v = { 2: [0, 1], 4: [-1, 0], 6: [1, 0], 8: [0, -1] }[dir], s = c === 12 ? 1 : -1; x += v[0] * s; y += v[1] * s; f += framesPerTile(speed); keys.push({ f, x, y, dir }); }
      else if (c === 14) { const dist = Math.round(Math.hypot(p[0] | 0, p[1] | 0)); x += p[0] | 0; y += p[1] | 0; f += (10 + dist - speed) * 2; keys.push({ f, x, y, dir, jump: true }); }
      else if (c === 15) { f += p[0] | 0; keys.push({ f, x, y, dir }); }
      else if (c >= 16 && c <= 19) { dir = [2, 4, 6, 8][c - 16]; keys.push({ f, x, y, dir }); }
      else if (turn[c]) { dir = turn[c][dir] || dir; keys.push({ f, x, y, dir }); }
      else if (c === 29) speed = p[0] || speed; });
    return { keys, end: f, x, y, dir };
  }
  /* where a character is at frame f, between keyframes */
  function poseAt(keys, f) {
    if (!keys.length) return null; if (f <= keys[0].f) return Object.assign({}, keys[0]);
    for (let i = 1; i < keys.length; i++) if (f < keys[i].f) { const a = keys[i - 1], b = keys[i], t = (f - a.f) / Math.max(1, b.f - a.f);
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t - (b.jump ? Math.sin(t * Math.PI) * .8 : 0), dir: b.dir, moving: a.x !== b.x || a.y !== b.y }; }
    return Object.assign({}, keys[keys.length - 1]);
  }
  /* the top-level blocks of a page as a timeline. who: -1 player, 0 this event, n event n. Positions start from
     ctx.where(who) -> {x, y, dir, speed}. Returns { items:[{i, block, start, end, who, keys}], end, actors:{who:[keys...]}, camera, screen } */
  function timeline(blocks, ctx) {
    let f = 0; const items = [], actors = {}, last = {}, cam = [{ f: 0, dx: 0, dy: 0 }], screen = [];
    const place = who => { if (!last[who]) { const s = ctx.where(who) || { x: 0, y: 0, dir: 2, speed: 4 }; last[who] = { x: s.x, y: s.y, dir: s.dir || 2, speed: s.speed || 4, f: 0 }; actors[who] = [{ f: 0, x: s.x, y: s.y, dir: s.dir || 2 }]; } return last[who]; };
    let cx = 0, cy = 0, fade = 0;
    (blocks || []).forEach((b, i) => {
      const it = { i, block: b, start: f, end: f };
      if (b.type === "route") { const who = b.params[0], r = b.params[1] || {}; const s = place(who); const begin = Math.max(f, s.f);
        const run = playRoute(r.list, s, s.speed); const keys = run.keys.map(k => Object.assign({}, k, { f: k.f + begin }));
        actors[who].push(...keys.slice(1)); Object.assign(s, { x: run.x, y: run.y, dir: run.dir, f: begin + run.end });
        r.list.forEach(m => { if (m.code === 29) s.speed = m.parameters[0]; });
        it.who = who; it.start = begin; it.end = begin + run.end; it.keys = keys; if (r.wait) f = it.end; }
      else if (b.type === "text") { it.end = f + 90; it.text = true; f = it.end; }
      else if (b.type === "choice") { it.end = f + 120; f = it.end; }
      else if (b.type === "cmd") { const p = b.params || [];
        switch (b.code) {
          case 230: it.end = f + (p[0] | 0); f = it.end; break;
          case 221: it.end = f + 24; screen.push({ f, to: 1, len: 24 }); fade = 1; f = it.end; break;
          case 222: it.end = f + 24; screen.push({ f, to: 0, len: 24 }); fade = 0; f = it.end; break;
          case 204: { const v = { 2: [0, 1], 4: [-1, 0], 6: [1, 0], 8: [0, -1] }[p[0]] || [0, 0], len = (p[1] | 0) * framesPerTile(p[2]);
            cam.push({ f, dx: cx, dy: cy }); cx += v[0] * (p[1] | 0); cy += v[1] * (p[1] | 0); cam.push({ f: f + len, dx: cx, dy: cy }); it.end = f + len; f = it.end; break; }
          case 223: case 224: it.end = f + (p[1] | 0); it.tone = p[0]; if (p[2]) f = it.end; break;
          case 225: it.end = f + (p[2] | 0); if (p[3]) f = it.end; break;
          case 213: it.end = f + 64; it.who = p[0]; it.balloon = p[1]; if (p[2]) f = it.end; break;
          case 212: it.end = f + 60; it.who = p[0]; if (p[2]) f = it.end; break;
          case 203: { const who = p[0]; place(who); if (p[1] === 0) { const s = last[who]; s.x = p[2]; s.y = p[3]; if (p[4]) s.dir = p[4]; s.f = Math.max(s.f, f); actors[who].push({ f, x: p[2], y: p[3], dir: s.dir, warp: true }); } it.who = who; break; }
          default: break; }
      }
      items.push(it);
    });
    const end = Math.max(f, ...items.map(x => x.end), 0);
    return { items, end, actors, camera: cam, screen, fadeAtEnd: fade };
  }
  function cameraAt(cam, f) { let a = cam[0]; for (let i = 1; i < cam.length; i++) { const b = cam[i]; if (f < b.f) { const t = (f - a.f) / Math.max(1, b.f - a.f); return { dx: a.dx + (b.dx - a.dx) * t, dy: a.dy + (b.dy - a.dy) * t }; } a = b; } return { dx: a.dx, dy: a.dy }; }
  function fadeAt(screen, f) { let v = 0; screen.forEach(s => { if (f >= s.f + s.len) v = s.to; else if (f >= s.f) { const t = (f - s.f) / s.len; v = s.to ? t : 1 - t; } }); return v; }

  /* ================= events and pages ================= */
  function newPage() {
    return { conditions: { actorId: 1, actorValid: false, itemId: 1, itemValid: false, selfSwitchCh: "A", selfSwitchValid: false, switch1Id: 1, switch1Valid: false, switch2Id: 1, switch2Valid: false, variableId: 1, variableValid: false, variableValue: 0 },
      directionFix: false, image: { tileId: 0, characterName: "", direction: 2, pattern: 1, characterIndex: 0 }, list: [{ code: 0, indent: 0, parameters: [] }],
      moveFrequency: 3, moveRoute: { list: [{ code: 0, parameters: [] }], repeat: true, skippable: false, wait: false }, moveSpeed: 3, moveType: 0, priorityType: 1, stepAnime: false, through: false, trigger: 0, walkAnime: true };
  }
  function newEvent(id, x, y, name) { return { id, name: name || "EV" + String(id).padStart(3, "0"), note: "", pages: [newPage()], x, y }; }
  function nextEventId(events) { let n = 1; (events || []).forEach(e => { if (e && e.id >= n) n = e.id + 1; }); return n; }
  /* put an event into an MV events array at its id (MV keeps events[id] = event, with nulls between) */
  function setEvent(events, ev) { const out = (events || [null]).slice(); while (out.length <= ev.id) out.push(null); out[ev.id] = ev; return out; }
  function removeEvent(events, id) { const out = (events || []).slice(); if (out[id]) out[id] = null; while (out.length > 1 && out[out.length - 1] == null) out.pop(); return out; }
  /* a door: a touch event that transfers to map/x/y (MV-style, no picture) */
  function newDoor(id, x, y, to, tx, ty, name) { const e = newEvent(id, x, y, name || "Door"); const pg = e.pages[0]; pg.trigger = 1; pg.priorityType = 0;
    pg.list = [{ code: 250, indent: 0, parameters: [{ name: "Move1", volume: 90, pitch: 100, pan: 0 }] }, { code: 201, indent: 0, parameters: [0, to, tx, ty, 0, 0] }, { code: 0, indent: 0, parameters: [] }]; return e; }

  /* ================= new maps ================= */
  /* a blank MV map (MV's own defaults), optionally covered with one ground tile on layer 1 */
  function newMap(w, h, tilesetId, ground) {
    const data = new Array(w * h * 6).fill(0);
    if (ground) { const g = isAuto(ground) ? autoBase(ground) : ground; for (let i = 0; i < w * h; i++) data[i] = g; if (isAuto(g)) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) refresh(data, w, h, 0, x, y); }
    const snd = () => ({ name: "", pan: 0, pitch: 100, volume: 90 });
    return { autoplayBgm: false, autoplayBgs: false, battleback1Name: "", battleback2Name: "", bgm: snd(), bgs: snd(), disableDashing: false, displayName: "",
      encounterList: [], encounterStep: 30, height: h, note: "", parallaxLoopX: false, parallaxLoopY: false, parallaxName: "", parallaxShow: true, parallaxSx: 0, parallaxSy: 0,
      scrollType: 0, specifyBattleback: false, tilesetId: tilesetId || 1, width: w, data, events: [null] };
  }
  /* the MapInfos entry for a new map: placed under parentId, after its last child (MV orders the whole tree by "order") */
  function newMapInfo(infos, id, name, parentId) {
    const list = (infos || []).filter(Boolean), kids = id => list.filter(i => i.parentId === id);
    let last = parentId ? list.find(i => i.id === parentId) : null, k;
    while (last && (k = kids(last.id)).length) last = k.sort((a, b) => b.order - a.order)[0];
    if (!parentId && list.length) last = list.slice().sort((a, b) => b.order - a.order)[0];
    const order = last ? last.order + 1 : 1;
    const moved = list.filter(i => i.order >= order).map(i => Object.assign({}, i, { order: i.order + 1 }));
    return { info: { id, expanded: false, name: name || "MAP" + String(id).padStart(3, "0"), order, parentId: parentId || 0, scrollX: 0, scrollY: 0 }, moved };
  }


  /* ================= the atlas: every map laid out as one world =================
     Maps whose doors sit on facing edges (a door on the bottom row that lands on the top row of the next map) are
     placed side by side so the ground runs on, like one big map. Maps entered through a door in the middle (houses,
     shops, caves) sit in a column beside the place you enter them from. Places are grouped into areas (episodes, or the
     top of the map list), each area packed in rows. Units are tiles. Pure, so tests can check it. */
  const OPP = { left: "right", right: "left", top: "bottom", bottom: "top" };
  function edgeSide(x, y, w, h) { const d = { left: x, right: w - 1 - x, top: y, bottom: h - 1 - y }; let best = null, bv = 2;
    Object.keys(d).forEach(k => { if (d[k] < bv) { bv = d[k]; best = k; } }); return best; }
  const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  function shelf(items, gap, limit) { /* items {w,h}; sets .x .y; returns {w,h} */
    let x = 0, y = 0, rowH = 0, W = 0;
    items.forEach(it => { if (x > 0 && x + it.w > limit) { x = 0; y += rowH + gap; rowH = 0; } it.x = x; it.y = y; x += it.w + gap; rowH = Math.max(rowH, it.h); W = Math.max(W, it.x + it.w); });
    return { w: W, h: y + rowH };
  }
  function atlasLayout(maps, links, opt) {
    opt = opt || {}; const GAP_IN = opt.gapIn || 4, GAP_BLOCK = opt.gapBlock || 10, GAP_AREA = opt.gapArea || 18, PAD = opt.pad || 4, HEAD = opt.head || 5;
    const list = (maps || []).filter(m => m && m.width * m.height > 4), byId = {}; list.forEach((m, i) => { byId[m.id] = { id: m.id, w: m.width, h: m.height, area: m.area || "", areaName: m.areaName || m.area || "", order: i }; });
    const joints = [], doors = [], adj = {};
    (links || []).forEach(l => { const A = byId[l.from], B = byId[l.to]; if (!A || !B || A === B || l.tx == null) return;
      const sa = edgeSide(l.x, l.y, A.w, A.h), sb = edgeSide(l.tx, l.ty, B.w, B.h);
      if (sa && sb === OPP[sa] && A.area === B.area) { let dx = 0, dy = 0;
        if (sa === "right") { dx = A.w; dy = l.y - l.ty; } else if (sa === "left") { dx = -B.w; dy = l.y - l.ty; } else if (sa === "bottom") { dy = A.h; dx = l.x - l.tx; } else { dy = -B.h; dx = l.x - l.tx; }
        (adj[A.id] = adj[A.id] || []).push({ to: B.id, dx, dy, link: l }); (adj[B.id] = adj[B.id] || []).push({ to: A.id, dx: -dx, dy: -dy, link: l }); }
      else doors.push(l); });
    /* outdoor groups: joined maps, placed by their doors (a joint that would overlap is kept as a plain door) */
    const comp = {}, comps = [];
    list.forEach(m0 => { if (comp[m0.id] != null) return; const c = { ids: [], rel: {} }; comps.push(c); comp[m0.id] = comps.length - 1; c.ids.push(m0.id); c.rel[m0.id] = { x: 0, y: 0 };
      const queue = [m0.id];
      while (queue.length) { const a = queue.shift(); (adj[a] || []).forEach(j => { const B = byId[j.to];
        if (comp[j.to] != null) { if (comp[j.to] === comps.indexOf(c) && c.rel[j.to].x === c.rel[a].x + j.dx && c.rel[j.to].y === c.rel[a].y + j.dy && !joints.some(x => x.link === j.link)) joints.push({ a, b: j.to, link: j.link }); return; }
        const r = { x: c.rel[a].x + j.dx, y: c.rel[a].y + j.dy, w: B.w, h: B.h };
        if (c.ids.some(id => overlaps(r, Object.assign({ w: byId[id].w, h: byId[id].h }, c.rel[id])))) { if (!doors.includes(j.link)) doors.push(j.link); return; }
        c.rel[j.to] = { x: r.x, y: r.y }; c.ids.push(j.to); comp[j.to] = comps.indexOf(c); joints.push({ a, b: j.to, link: j.link }); queue.push(j.to); }); } });
    /* rooms: single maps with no joint hang beside the group you enter them from (rooms inside rooms follow their host) */
    const host = {};
    for (let pass = 0; pass < 4; pass++) doors.forEach(l => { const ca = comp[l.from], cb = comp[l.to]; if (ca == null || cb == null || ca === cb) return;
      const B = comps[cb]; if (B.ids.length !== 1 || host[cb] != null || comps[ca].ids.length === 0) return; if (byId[l.to].area !== byId[l.from].area) return;
      let top = ca, guard = 0; while (host[top] != null && guard++ < 20) top = host[top]; if (top === cb) return; host[cb] = top; B.door = l; });
    const blocks = [];
    comps.forEach((c, i) => { if (host[i] != null) return;
      const xs = c.ids.map(id => c.rel[id].x), ys = c.ids.map(id => c.rel[id].y), x0 = Math.min(...xs), y0 = Math.min(...ys);
      c.ids.forEach(id => { c.rel[id].x -= x0; c.rel[id].y -= y0; });
      const W = Math.max(...c.ids.map(id => c.rel[id].x + byId[id].w)), H = Math.max(...c.ids.map(id => c.rel[id].y + byId[id].h));
      const rooms = []; const collect = k => comps.forEach((d, j) => { if (host[j] === k) { rooms.push(d.ids[0]); } });
      collect(i); for (let r = 0; r < rooms.length; r++) { const j = comp[rooms[r]]; comps.forEach((d, jj) => { if (host[jj] === j && !rooms.includes(d.ids[0])) rooms.push(d.ids[0]); }); }
      /* rooms in columns to the right, in the order of the doors that lead to them (top to bottom) */
      const doorY = id => { const d = comps[comp[id]].door; if (!d) return 0; const f = c.rel[d.from]; return f ? f.y + d.y : 1e6 + byId[d.from].order; };
      rooms.sort((a, b) => doorY(a) - doorY(b) || byId[a].order - byId[b].order);
      const colMax = Math.max(H, 24); let cx = W + GAP_IN * 2, cy = 0, colW = 0;
      rooms.forEach(id => { const m = byId[id]; if (cy > 0 && cy + m.h > colMax) { cx += colW + GAP_IN; cy = 0; colW = 0; } c.rel[id] = { x: cx, y: cy }; cy += m.h + GAP_IN; colW = Math.max(colW, m.w); });
      const ids = c.ids.concat(rooms);
      blocks.push({ root: c.ids[0], ids, rooms, rel: c.rel, area: byId[c.ids[0]].area, areaName: byId[c.ids[0]].areaName, w: Math.max(...ids.map(id => c.rel[id].x + byId[id].w)), h: Math.max(...ids.map(id => c.rel[id].y + byId[id].h)), order: byId[c.ids[0]].order }); });
    /* areas, each packed in rows; then the areas themselves */
    const areaKeys = []; blocks.forEach(b => { if (!areaKeys.includes(b.area)) areaKeys.push(b.area); });
    const areas = areaKeys.map(k => { const bs = blocks.filter(b => b.area === k).sort((a, b) => a.order - b.order);
      const total = bs.reduce((n, b) => n + b.w * b.h, 0), limit = Math.max(Math.max(...bs.map(b => b.w)), Math.sqrt(total) * 1.8);
      const sz = shelf(bs, GAP_BLOCK, limit); return { key: k, name: bs[0].areaName, blocks: bs, w: sz.w + PAD * 2, h: sz.h + PAD * 2 + HEAD }; });
    const all = areas.reduce((n, a) => n + a.w * a.h, 0);
    shelf(areas, GAP_AREA, Math.max(Math.max(0, ...areas.map(a => a.w)), Math.sqrt(all) * 1.6));
    const pos = {}, off = opt.offsets || {};
    areas.forEach(a => a.blocks.forEach(b => { const o = off[b.root] || { dx: 0, dy: 0 }; b.x = a.x + PAD + b.x + o.dx; b.y = a.y + PAD + HEAD + b.y + o.dy;
      b.ids.forEach(id => { pos[id] = { x: b.x + b.rel[id].x, y: b.y + b.rel[id].y, w: byId[id].w, h: byId[id].h }; }); }));
    /* areas grow to hold blocks Nero dragged */
    areas.forEach(a => { const x0 = Math.min(...a.blocks.map(b => b.x)) - PAD, y0 = Math.min(...a.blocks.map(b => b.y)) - PAD - HEAD, x1 = Math.max(...a.blocks.map(b => b.x + b.w)) + PAD, y1 = Math.max(...a.blocks.map(b => b.y + b.h)) + PAD;
      a.x = x0; a.y = y0; a.w = x1 - x0; a.h = y1 - y0; });
    const ws = Object.values(pos), bounds = ws.length ? { x: Math.min(...areas.map(a => a.x)), y: Math.min(...areas.map(a => a.y)), x1: Math.max(...areas.map(a => a.x + a.w)), y1: Math.max(...areas.map(a => a.y + a.h)) } : { x: 0, y: 0, x1: 0, y1: 0 };
    return { pos, joints, doors, blocks: blocks.map(b => ({ root: b.root, ids: b.ids, rooms: b.rooms, area: b.area, x: b.x, y: b.y, w: b.w, h: b.h })), areas: areas.map(a => ({ key: a.key, name: a.name, x: a.x, y: a.y, w: a.w, h: a.h })), bounds };
  }


  /* ================= copy, cut, paste and replace: whole areas of a map =================
     A clip holds a box of tiles (all four layers with shadows and regions, or one layer) and, if asked, the events
     standing in it. Pasting puts the box back anywhere, on any map; autotiles on the edge of the box join up with what
     is around them. Pure: they work on a data array and return a new one. */
  function copyRegion(raw, x0, y0, w, h, opt) {
    opt = opt || {}; const W = raw.width, H = raw.height, d = raw.data || [], layer = opt.layer == null || opt.layer === "auto" ? "all" : opt.layer;
    const zs = layer === "all" ? [0, 1, 2, 3, 4, 5] : [layer], tiles = {};
    zs.forEach(z => { const a = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const xx = x0 + x, yy = y0 + y; a.push(xx >= 0 && yy >= 0 && xx < W && yy < H ? d[(z * H + yy) * W + xx] || 0 : 0); } tiles[z] = a; });
    const events = opt.events ? (raw.events || []).filter(e => e && e.x >= x0 && e.y >= y0 && e.x < x0 + w && e.y < y0 + h).map(e => Object.assign(clone(e), { x: e.x - x0, y: e.y - y0 })) : [];
    return { w, h, layer, tiles, events };
  }
  function ringRefresh(data, W, H, x0, y0, w, h) {
    for (let z = 0; z < 4; z++) for (let y = y0 - 1; y <= y0 + h; y++) for (let x = x0 - 1; x <= x0 + w; x++) {
      if (y > y0 && y < y0 + h - 1 && x > x0 && x < x0 + w - 1) continue; refresh(data, W, H, z, x, y); }
  }
  /* paste a clip with its top-left at x0,y0; returns { data, events, n } (n = cells changed) */
  function pasteRegion(raw, clip, x0, y0, opt) {
    opt = opt || {}; const W = raw.width, H = raw.height, data = (raw.data || []).slice(); let n = 0;
    Object.keys(clip.tiles).forEach(zk => { const z = +zk, a = clip.tiles[zk];
      const to = clip.layer !== "all" && opt.layer != null && opt.layer !== "auto" ? opt.layer : z;
      for (let y = 0; y < clip.h; y++) for (let x = 0; x < clip.w; x++) { const xx = x0 + x, yy = y0 + y; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
        const i = (to * H + yy) * W + xx, v = a[y * clip.w + x] || 0; if (data[i] !== v) { data[i] = v; n++; } } });
    ringRefresh(data, W, H, x0, y0, clip.w, clip.h);
    let events = raw.events || [null];
    if (clip.events && clip.events.length && opt.events !== false) { let id = nextEventId(events);
      clip.events.forEach(e => { const x = x0 + e.x, y = y0 + e.y; if (x < 0 || y < 0 || x >= W || y >= H) return;
        if (events.some(o => o && o.x === x && o.y === y)) return; events = setEvent(events, Object.assign(clone(e), { id, x, y })); id++; n++; }); }
    return { data, events, n };
  }
  /* clear a box: tiles and shadows on every layer (or one layer); with events: the events in it go too */
  function clearRegion(raw, x0, y0, w, h, opt) {
    opt = opt || {}; const W = raw.width, H = raw.height, data = (raw.data || []).slice(), layer = opt.layer == null || opt.layer === "auto" ? "all" : opt.layer;
    const zs = layer === "all" ? [0, 1, 2, 3, 4] : [layer]; let n = 0;
    zs.forEach(z => { for (let y = Math.max(0, y0); y < Math.min(H, y0 + h); y++) for (let x = Math.max(0, x0); x < Math.min(W, x0 + w); x++) { const i = (z * H + y) * W + x; if (data[i]) { data[i] = 0; n++; } } });
    ringRefresh(data, W, H, x0, y0, w, h);
    let events = raw.events || [null];
    if (opt.events) (raw.events || []).forEach(e => { if (e && e.x >= x0 && e.y >= y0 && e.x < x0 + w && e.y < y0 + h) { events = removeEvent(events, e.id); n++; } });
    return { data, events, n };
  }
  /* every tile like `from` on a layer (an autotile counts by its kind) becomes `to`; inside a box when one is given */
  function replaceAll(data, W, H, layer, from, to, box) {
    const out = data.slice(), same = id => isAuto(from) ? isAuto(id) && kindOf(id) === kindOf(from) : id === from; let n = 0;
    const zs = layer === "auto" || layer == null ? [0, 1, 2, 3] : [layer], b = box || { x: 0, y: 0, w: W, h: H }, cells = [];
    zs.forEach(z => { for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) { const i = (z * H + y) * W + x; if (from && same(out[i])) { out[i] = to ? (isAuto(to) ? autoBase(to) : to) : 0; n++; cells.push([z, x, y]); } } });
    cells.forEach(([z, x, y]) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) refresh(out, W, H, z, x + dx, y + dy); });
    return { data: out, n };
  }
  /* a straight line of tiles between two points (for Shift + click with the pen) */
  function lineCells(x0, y0, x1, y1) { const out = [], dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let err = dx - dy, x = x0, y = y0;
    for (let g = 0; g < 1000; g++) { out.push([x, y]); if (x === x1 && y === y1) break; const e2 = 2 * err; if (e2 > -dy) { err -= dy; x += sx; } if (e2 < dx) { err += dx; y += sy; } } return out; }

  SW.mapkit = { ID, newMap, newMapInfo, atlasLayout, edgeSide, copyRegion, pasteRegion, clearRegion, replaceAll, lineCells, isAuto, kindOf, autoBase, sheetOf, tableOf, shapeFor, quarters, refresh, refreshAround, autoLayer, paint, erase, fill, rect, setRegion, toggleShadow, resize,
    paletteOf, swatchId, blocked, FALL,
    parse, serialize, walk, kids, NEW, CMD, IF_KINDS, LINES,
    teleports, worldGraph, layout,
    MOVE, ROUTE_NAMES, framesPerTile, pathToRoute, playRoute, poseAt, timeline, cameraAt, fadeAt,
    newPage, newEvent, nextEventId, setEvent, removeEvent, newDoor, clone };
})(typeof window !== "undefined" ? window : globalThis);
