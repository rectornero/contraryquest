/* Artache StoryWeave · proposals core. Rolewrite parser and runner (our own studio code), copied 30 Dec 2026 from
   tools/rolewrite/play.js (21 Dec), unchanged apart from the namespace and the layout helper at the end.
   Original header:
   Rolewrite core (copied 21 Dec 2026 from the Starchasers Dex module gs-play.js, parser and runner only).
   A branching scene played as a game of choice, from a plain script file (codex/play/*.txt).
   Nero's standing rules, shown on every option: how far it goes off route (0 expected .. 3 way off) and why.
   Every node has a code (A01, B10...). Nero asks in the thread for a new choice at a code; the script is edited and
   republished. Progress and endings found stay in this browser only.
   Nero's own lines (Nero 1 Dec, "for minor edits that don't change the direction"): the ✎ beside any line saves his
   version in codex/_play { edits: [{ code, orig, text, at, by }] }; it shows at once in his teal ink, and the Office folds
   it into the script on its next pass (then the edit is removed from the list).

   Script format (one node per "=== CODE | Title | type" header):
     note: director's note          -- narration          -- SUMMON TERMINAL · system line
     Name (mood): dialogue           [bg key]              [set a, b]   [add var n]   [mood who +n]
     [if cond] .. [else] .. [/if]    -> CODE (jump)        [end Ending title]
     [game kind | prompt | WIN | LOSE]   kinds: timing hold sequence balance wires sum
     > Option text {go CODE; off N; why: text; set a,b; add v n; mood who +n; need cond; once}
   cond: flag, !flag, var>=n (also <= == > <), joined with & (and) and | (or); & binds first. */
(function (root) {
  const SW = root.SW = root.SW || {};
  const KEYS = ["go", "off", "why", "set", "add", "mood", "need", "once"];
  function parse(text) {
    const nodes = {}, order = [], meta = {}; let cur = null, title = "";
    String(text).split(/\r?\n/).forEach((raw, i) => {
      const line = raw.trim(); if (!line) return;
      if (line.startsWith("#!")) { const mm = line.match(/^#!\s*(\w+)\s*:\s*(.*)$/); if (mm) meta[mm[1].toLowerCase()] = mm[2].trim(); return; }
      if (line.startsWith("#")) { if (!title) { const m = line.match(/^#\s*([A-Z][A-Z' ]{3,}?)\s*·/); if (m) title = m[1].trim(); } return; }
      let m = line.match(/^===\s*([A-Z]\d+[A-Z]?)\s*\|\s*(.*?)\s*\|\s*(\w+)\s*$/);
      if (m) { cur = { code: m[1], title: m[2], type: m[3], note: "", body: [], options: [], part: m[1][0], line: i + 1 }; nodes[cur.code] = cur; order.push(cur.code); return; }
      if (!cur) return;
      if (/^note:/i.test(line)) { cur.note += (cur.note ? " " : "") + line.replace(/^note:\s*/i, ""); return; }
      if (line.startsWith(">")) { const o = parseOpt(line); if (o) cur.options.push(o); return; }
      if (line.startsWith("->")) { cur.body.push({ t: "jump", to: line.slice(2).trim() }); return; }
      m = line.match(/^\[(\/?\w+)\s*(.*?)\]$/);
      if (m) {
        const k = m[1], a = m[2];
        if (k === "if") cur.body.push({ t: "if", cond: a });
        else if (k === "else") cur.body.push({ t: "else" });
        else if (k === "/if") cur.body.push({ t: "endif" });
        else if (k === "set") cur.body.push({ t: "set", flags: a.split(/[,\s]+/).filter(Boolean) });
        else if (k === "add") { const p = a.split(/\s+/); cur.body.push({ t: "add", v: p[0], n: +p[1] || 0 }); }
        else if (k === "mood") { const p = a.split(/\s+/); cur.body.push({ t: "mood", who: p[0], n: +p[1] || 0 }); }
        else if (k === "bg") cur.body.push({ t: "bg", key: a });
        else if (k === "end") cur.body.push({ t: "end", title: a });
        else if (k === "game") { const p = a.split("|").map(s => s.trim()); cur.body.push({ t: "game", kind: p[0], prompt: p[1] || "", win: p[2], lose: p[3] }); }
        else cur.body.push({ t: "narr", text: line });
        return;
      }
      if (line.startsWith("--")) {
        const s = line.replace(/^--\s*/, ""), sm = s.match(/^([A-Z][A-Z .'-]+?)\s*·\s*(.*)$/);
        cur.body.push(sm ? { t: "sys", who: sm[1], text: sm[2] } : { t: "narr", text: s }); return;
      }
      m = line.match(/^([A-Z][\w.'-]*(?: [A-Z][\w.'-]*)*)\s*(?:\(([^)]*)\))?:\s*(.*)$/);
      if (m) { cur.body.push({ t: "say", who: m[1], mood: m[2] || "", text: m[3] }); return; }
      cur.body.push({ t: "narr", text: line });
    });
    return { nodes, order, title: meta.title || title || "Scene", start: order[0], meta };
  }
  function parseOpt(line) {
    const m = line.match(/^>\s*(.*?)\s*\{([^{}]*)\}\s*$/); if (!m) return { text: line.slice(1).trim(), off: 0, why: "" };
    const o = { text: m[1], go: "", off: 0, why: "", set: [], add: [], mood: [], need: "", once: false };
    const segs = []; m[2].split(";").forEach(s => { const t = s.trim(), k = (t.match(/^(\w+)/) || [])[1]; if (KEYS.includes(k) || !segs.length) segs.push(t); else segs[segs.length - 1] += "; " + t; });
    segs.forEach(s => { const k = (s.match(/^(\w+)/) || [])[1], v = s.slice(k ? k.length : 0).replace(/^\s*:?\s*/, "").trim();
      if (k === "go") o.go = v; else if (k === "off") o.off = +v || 0; else if (k === "why") o.why = v;
      else if (k === "set") o.set = v.split(/[,\s]+/).filter(Boolean);
      else if (k === "add") { const p = v.split(/\s+/); o.add.push({ v: p[0], n: +p[1] || 0 }); }
      else if (k === "mood") { const p = v.split(/\s+/); o.mood.push({ who: p[0], n: +p[1] || 0 }); }
      else if (k === "need") o.need = v; else if (k === "once") o.once = true; });
    return o;
  }
  function test(cond, vars) {
    if (!cond) return true;
    return cond.split("|").some(any => any.split("&").every(a => {
      const m = a.trim().match(/^(!)?\s*(\w+)\s*(>=|<=|==|>|<)?\s*(-?\d+)?$/); if (!m) return false;
      const v = +(vars[m[2]] || 0); let r;
      if (m[3]) { const n = +m[4]; r = m[3] === ">=" ? v >= n : m[3] === "<=" ? v <= n : m[3] === "==" ? v === n : m[3] === ">" ? v > n : v < n; }
      else r = !!vars[m[2]];
      return m[1] ? !r : r;
    }));
  }
  const interp = (s, vars) => String(s).replace(/\{(\w+)\}/g, (_, k) => String(vars[k] || 0));
  /* run a node: lines shown, then what comes next (options, a game, a jump or an ending). Effects change vars as they run. */
  function run(story, code, st) {
    const node = story.nodes[code]; if (!node) return { lines: [{ t: "narr", text: "Missing node " + code + "." }], missing: true };
    const out = [], stack = [];
    for (const s of node.body) {
      const live = stack.every(x => x.on);
      if (s.t === "if") { const ok = live && test(s.cond, st.vars); stack.push({ on: ok, was: ok, up: live }); continue; }
      if (s.t === "else") { const top = stack[stack.length - 1]; if (top) top.on = top.up && !top.was; continue; }
      if (s.t === "endif") { stack.pop(); continue; }
      if (!live) continue;
      if (s.t === "narr" || s.t === "sys" || s.t === "say") out.push(Object.assign({}, s, { raw: s.text, text: interp(s.text, st.vars) }));
      else if (s.t === "set") s.flags.forEach(f => { st.vars[f] = 1; });
      else if (s.t === "add") st.vars[s.v] = (+st.vars[s.v] || 0) + s.n;
      else if (s.t === "mood") { st.mood[s.who] = (st.mood[s.who] || 0) + s.n; }
      else if (s.t === "jump") return { lines: out, jump: s.to };
      else if (s.t === "end") return { lines: out, end: s.title };
      else if (s.t === "game") return { lines: out, game: s };
    }
    return { lines: out, options: node.options.map((o, i) => Object.assign({ i, key: code + ":" + i, open: test(o.need, st.vars), used: !!(o.once && st.used[code + ":" + i]) }, o)) };
  }
  function pick(st, code, o) {
    if (o.once) st.used[code + ":" + o.i] = 1;
    o.set.forEach(f => { st.vars[f] = 1; });
    o.add.forEach(a => { st.vars[a.v] = (+st.vars[a.v] || 0) + a.n; });
    o.mood.forEach(a => { st.mood[a.who] = (st.mood[a.who] || 0) + a.n; });
  }
  function edges(story) {
    const E = [];
    story.order.forEach(c => { const n = story.nodes[c];
      n.body.forEach(s => { if (s.t === "jump") E.push({ from: c, to: s.to, kind: "jump" }); if (s.t === "game") { E.push({ from: c, to: s.win, kind: "win" }); E.push({ from: c, to: s.lose, kind: "lose" }); } });
      n.options.forEach(o => o.go && E.push({ from: c, to: o.go, kind: "opt", off: o.off })); });
    return E;
  }
  function stats(story) {
    let words = 0, choices = 0, opts = 0, games = 0, ends = 0; const wc = s => (String(s).match(/[A-Za-z0-9'’]+/g) || []).length;
    story.order.forEach(c => { const n = story.nodes[c];
      n.body.forEach(s => { if (s.text) words += wc(s.text); if (s.t === "game") { games++; words += wc(s.prompt); } if (s.t === "end") ends++; });
      n.options.forEach(o => { words += wc(o.text); }); opts += n.options.length; if (n.options.length > 1) choices++; });
    return { nodes: story.order.length, words, choices, opts, games, ends };
  }
  /* columns by first reach (breadth first from the start), rows in script order; used by the proposals map */
  function layout(story) {
    const col = {}, E = edges(story), q = [story.start]; col[story.start] = 0;
    while (q.length) { const c = q.shift(); E.filter(e => e.from === c).forEach(e => { if (story.nodes[e.to] && col[e.to] == null) { col[e.to] = col[c] + 1; q.push(e.to); } }); }
    let maxc = 0; Object.values(col).forEach(v => { maxc = Math.max(maxc, v); });
    story.order.forEach(c => { if (col[c] == null) col[c] = ++maxc; });
    const rows = {}, pos = {};
    story.order.forEach(c => { const k = col[c]; rows[k] = (rows[k] || 0); pos[c] = { col: k, row: rows[k]++ }; });
    return { pos, cols: maxc + 1, rows: Math.max(1, ...Object.values(rows)), edges: E };
  }
  /* how far a path strays: the sum and the largest off-route step taken */
  function drift(path) { let sum = 0, max = 0; path.forEach(p => { sum += p.off || 0; max = Math.max(max, p.off || 0); }); return { sum, max, steps: path.length }; }
  SW.rw = { parse, run, pick, test, edges, stats, layout, drift };
})(typeof window !== "undefined" ? window : globalThis);
