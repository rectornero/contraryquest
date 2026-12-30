/* TZERØ StoryWeave · Route tester model (our own studio code, 30 Dec 2026).
   Walks the game the way a player could: from the start map, through doors, talking to every event that is awake,
   taking every choice, keeping flags, items, self switches and the story step exactly. It finds where the story
   can get stuck (dead ends), where a step can be jumped too easily (skips that aren't marked as hidden skips), and
   what is never reached. Works on the raw MV maps; pure data, no DOM, tested in Node.
   What it can't know: player skill (battles count as won), random numbers, scripts it can't read, party checks.
   Those are listed as guesses, never as faults. */
(function (root) {
  const SW = root.SW = root.SW || {};
  const MAX_PATHS = 24, CE_DEPTH = 4;

  /* ---------- state ---------- */
  function start(sys) { return { v: {}, sw: {}, self: {}, items: {}, gold: 0, map: sys && sys.startMapId || 0 }; }
  const clone = s => ({ v: Object.assign({}, s.v), sw: Object.assign({}, s.sw), self: Object.assign({}, s.self), items: Object.assign({}, s.items), gold: s.gold, map: s.map });
  const key = s => { const k = o => Object.keys(o).filter(x => o[x]).sort().map(x => x + "=" + (o[x] === true ? 1 : o[x])).join(","); return k(s.v) + "|" + k(s.sw) + "|" + k(s.self) + "|" + k(s.items); };
  const stepOf = (s, cfg) => s.v[cfg.stepVar] || 0;

  /* ---------- page conditions (exact, from the state) ---------- */
  function pageLive(ev, mapId, s) {
    const pages = ev.pages || [];
    for (let i = pages.length - 1; i >= 0; i--) {
      const c = pages[i].conditions || {};
      if (c.switch1Valid && !s.sw[c.switch1Id]) continue;
      if (c.switch2Valid && !s.sw[c.switch2Id]) continue;
      if (c.variableValid && (s.v[c.variableId] || 0) < c.variableValue) continue;
      if (c.selfSwitchValid && !s.self[mapId + ":" + ev.id + ":" + c.selfSwitchCh]) continue;
      if (c.itemValid && !(s.items[c.itemId] > 0)) continue;
      return i;
    }
    return -1;
  }

  /* ---------- running a command list: every path through choices and unknown checks ---------- */
  function scriptEffects(text, st, guesses) {
    let m, changed = false; const s = String(text || "");
    const sets = [[/CQ\.setSw\(\s*(\d+)\s*,\s*(true|false)/g, (a, b) => { st.sw[+a] = b === "true"; }], [/\$gameSwitches\.setValue\(\s*(\d+)\s*,\s*(true|false)/g, (a, b) => { st.sw[+a] = b === "true"; }],
      [/CQ\.setVar\(\s*(\d+)\s*,\s*(-?\d+)/g, (a, b) => { st.v[+a] = +b; }], [/\$gameVariables\.setValue\(\s*(\d+)\s*,\s*(-?\d+)/g, (a, b) => { st.v[+a] = +b; }]];
    sets.forEach(([re, fn]) => { re.lastIndex = 0; while ((m = re.exec(s))) { fn(m[1], m[2]); changed = true; } });
    if (!changed && /\$game(Switches|Variables|Party)|CQ\./.test(s)) guesses.add("script");
    return changed;
  }
  /* a conditional branch: true, false, or null when it can't be read */
  function cond(p, s, cfg, ctx) {
    switch (p[0]) {
      case 0: return !!s.sw[p[1]] === (p[2] === 0);
      case 1: { const a = s.v[p[1]] || 0, b = p[2] === 0 ? p[3] : (s.v[p[3]] || 0); return [a === b, a >= b, a <= b, a > b, a < b, a !== b][p[4]]; }
      case 2: return !!s.self[ctx.mapId + ":" + ctx.eventId + ":" + p[1]] === (p[2] === 0);
      case 7: return [s.gold >= p[1], s.gold <= p[1], s.gold < p[1]][p[2]];
      case 8: return (s.items[p[1]] || 0) > 0;
      case 12: { const t = String(p[1] || ""); let m = t.match(/^\s*!?\s*CQ\.getSw\(\s*(\d+)\s*\)\s*$/); if (m) return t.trim().startsWith("!") ? !s.sw[+m[1]] : !!s.sw[+m[1]];
        m = t.match(/^\s*CQ\.getVar\(\s*(\d+)\s*\)\s*(>=|<=|==|===|>|<|!=)\s*(-?\d+)\s*$/); if (m) { const a = s.v[+m[1]] || 0, b = +m[3]; return { ">=": a >= b, "<=": a <= b, "==": a === b, "===": a === b, ">": a > b, "<": a < b, "!=": a !== b }[m[2]]; } return null; }
      default: return null;
    }
  }
  /* index of the command closing a block that starts at i (same indent, one of the codes) */
  function findAt(list, i, codes) { const ind = list[i].indent; for (let j = i + 1; j < list.length; j++) { const c = list[j]; if (c.indent < ind) return -1; if (c.indent === ind && codes.includes(c.code)) return j; } return -1; }

  function run(list, st, ctx, depth) {
    const out = []; const guesses = ctx.guesses;
    function go(i, s, trail) {
      if (out.length >= MAX_PATHS) return;
      for (; i < (list || []).length; i++) {
        const c = list[i], p = c.parameters || [];
        switch (c.code) {
          case 102: { // choices: one path per option
            const branches = []; let j = i, end = findAt(list, i, [404]);
            while ((j = findAt(list, j, [402, 403, 404])) > 0 && list[j].code !== 404) { branches.push(j); }
            if (end < 0) end = list.length - 1;
            if (!branches.length) break;
            branches.forEach(b => { const label = list[b].code === 403 ? "(cancel)" : String((p[0] || [])[list[b].parameters[0]] || "option " + (list[b].parameters[0] + 1)).replace(/\\[A-Za-z]+\[[^\]]*\]/g, "");
              const sub = list.slice(b + 1, nextSibling(list, b)), res = run(sub, clone(s), ctx, depth);
              res.forEach(r => { if (r.stop) out.push(Object.assign(r, { trail: trail.concat(["“" + label + "”"], r.trail) })); else go(end + 1, r.state, trail.concat(["“" + label + "”"], r.trail)); }); });
            return; }
          case 111: { // conditional branch
            const els = findAt(list, i, [411, 412]), end = els > 0 && list[els].code === 411 ? findAt(list, els, [412]) : els;
            const thenL = list.slice(i + 1, els > 0 ? els : list.length), elseL = els > 0 && list[els].code === 411 ? list.slice(els + 1, end > 0 ? end : list.length) : [];
            const v = cond(p, s, ctx.cfg, ctx); const after = (end > 0 ? end : list.length - 1) + 1;
            const paths = v === null ? [[thenL, "if…"], [elseL, "otherwise…"]] : [[v ? thenL : elseL, null]];
            if (v === null) guesses.add("check");
            paths.forEach(([L, lab]) => run(L, clone(s), ctx, depth).forEach(r => { const t = trail.concat(lab ? [lab] : [], r.trail); if (r.stop) out.push(Object.assign(r, { trail: t })); else go(after, r.state, t); }));
            return; }
          case 301: { // battle: counts as won; with result branches, follow "win"
            ctx.battles.push(p[0] === 0 ? p[1] : 0);
            if (list[i + 1] && list[i + 1].code === 601) { const end = findAt(list, i + 1, [604]), lose = findAt(list, i + 1, [602, 603, 604]);
              run(list.slice(i + 2, lose > 0 ? lose : list.length), clone(s), ctx, depth).forEach(r => { if (r.stop) out.push(r); else go((end > 0 ? end : list.length - 1) + 1, r.state, trail.concat(r.trail)); });
              return; }
            break; }
          case 121: for (let k = p[0]; k <= p[1]; k++) s.sw[k] = p[2] === 0; break;
          case 122: { const op = p[2]; let val = null;
            for (let k = p[0]; k <= p[1]; k++) { if (p[3] === 0) val = p[4]; else if (p[3] === 1) val = s.v[p[4]] || 0; else if (p[3] === 2) { val = p[4]; guesses.add("random"); } else { guesses.add("game data"); continue; }
              const a = s.v[k] || 0; s.v[k] = [val, a + val, a - val, a * val, val ? Math.floor(a / val) : a, val ? a % val : a][op]; } break; }
          case 123: s.self[ctx.mapId + ":" + ctx.eventId + ":" + p[0]] = p[1] === 0; break;
          case 125: { const n = p[1] === 0 ? p[2] : (s.v[p[2]] || 0); s.gold = Math.max(0, s.gold + (p[0] === 0 ? n : -n)); break; }
          case 126: { const n = p[2] === 0 ? p[3] : (s.v[p[3]] || 0); s.items[p[0]] = Math.max(0, (s.items[p[0]] || 0) + (p[1] === 0 ? n : -n)); if (!s.items[p[0]]) delete s.items[p[0]]; break; }
          case 117: { const ce = ctx.commons && ctx.commons[p[0]]; if (ce && depth < CE_DEPTH) { const res = run(ce.list, s, ctx, depth + 1); if (res.length > 1) { res.forEach(r => { if (r.stop) out.push(r); else go(i + 1, r.state, trail.concat(r.trail)); }); return; } if (res[0]) { if (res[0].stop) { out.push(res[0]); return; } s = res[0].state; } } break; }
          case 201: if (p[0] === 0) { ctx.transfers.push(p[1]); s.map = p[1]; } break;
          case 355: case 655: scriptEffects(p[0], s, guesses); break;
          case 115: out.push({ state: s, trail, stop: true }); return;
          case 353: out.push({ state: s, trail: trail.concat(["game over"]), stop: true, end: true }); return;
          default: break;
        }
      }
      out.push({ state: s, trail });
    }
    go(0, st, []);
    return out;
  }
  function nextSibling(list, b) { const ind = list[b].indent; for (let j = b + 1; j < list.length; j++) if (list[j].indent <= ind) return j; return list.length; }

  /* doors: maps reachable from the start map through live pages that transfer */
  function reachable(maps, s, startMap) {
    const seen = new Set([startMap]), q = [startMap];
    while (q.length) { const id = q.shift(), m = maps[id]; if (!m) continue;
      (m.raw.events || []).forEach(ev => { if (!ev) return; const i = pageLive(ev, id, s); if (i < 0) return;
        (ev.pages[i].list || []).forEach(c => { if (c.code === 201 && c.parameters[0] === 0 && !seen.has(c.parameters[1])) { seen.add(c.parameters[1]); q.push(c.parameters[1]); } }); }); }
    return seen;
  }

  /* ---------- explore every state a player can reach ---------- */
  function explore(input, opt) {
    opt = opt || {}; const cfg = input.cfg || (SW.CQ || { stepVar: 1 }), maxStates = opt.maxStates || 2500;
    const maps = {}; (input.maps || []).forEach(m => { maps[m.id] = m; });
    const sys = input.System || {}, startMap = sys.startMapId || (input.maps[0] && input.maps[0].id);
    const s0 = start(sys); s0.map = startMap;
    const states = new Map(), edges = [], order = [];
    const add = (s, from, via) => { const k = key(s); let n = states.get(k); if (!n) { n = { key: k, state: s, step: stepOf(s, cfg), out: [], from, via, depth: from ? from.depth + 1 : 0 }; states.set(k, n); order.push(n); } return n; };
    /* only what some check reads can change what happens: other variables and items are left out of the search,
       and counts are kept up to 9, so repeating a giving event doesn't make endless new situations */
    const reads = readers(input); const prune = st => { Object.keys(st.v).forEach(k => { if (+k !== cfg.stepVar && !reads.v.has(+k)) delete st.v[k]; else if (+k !== cfg.stepVar) st.v[k] = Math.max(-999, Math.min(999, st.v[k])); });
      Object.keys(st.items).forEach(k => { if (!reads.items.has(+k)) delete st.items[k]; else st.items[k] = Math.min(9, st.items[k]); }); st.gold = reads.gold ? Math.min(st.gold, 99999) : 0; return st; };
    const root = add(s0, null, null); const seenPages = new Set(), seenMaps = new Set(), guesses = {};
    let truncated = false;
    for (let qi = 0; qi < order.length; qi++) {
      if (states.size >= maxStates) { truncated = true; break; }
      const n = order[qi], s = n.state; n.expanded = true;
      const reach = reachable(maps, s, startMap); reach.forEach(id => seenMaps.add(id));
      reach.forEach(id => { const m = maps[id]; if (!m) return;
        (m.raw.events || []).forEach(ev => { if (!ev) return; const pi = pageLive(ev, id, s); if (pi < 0) return;
          const pg = ev.pages[pi]; seenPages.add(id + ":" + ev.id + ":" + (pi + 1));
          const ctx = { cfg, mapId: id, eventId: ev.id, commons: input.CommonEvents, guesses: new Set(), battles: [], transfers: [] };
          const res = run(pg.list, clone(s), ctx, 0);
          res.forEach(r => { prune(r.state); const k = key(r.state); if (k === n.key) return;
            ctx.guesses.forEach(g => { guesses[g] = (guesses[g] || 0) + 1; });
            const t = add(r.state, n, null);
            const e = { from: n, to: t, mapId: id, mapName: m.name, eventId: ev.id, eventName: ev.name || "EV" + ev.id, page: pi + 1, x: ev.x, y: ev.y, trigger: ["talk", "touch", "touch", "autorun", "parallel"][pg.trigger] || "talk",
              trail: r.trail, battles: ctx.battles.slice(), guess: [...ctx.guesses], fromStep: n.step, toStep: t.step };
            if (!t.via) t.via = e; n.out.push(e); edges.push(e); }); }); });
    }
    /* can each state still move the story forward? (fixpoint; unexplored states count as yes) */
    const maxStep = Math.max(0, ...(input.storySteps || []), ...order.map(n => n.step));
    order.forEach(n => { n.good = !n.expanded || n.step >= maxStep; });
    let changed = true; while (changed) { changed = false; order.forEach(n => { if (n.good) return; if (n.out.some(e => e.to.step > n.step || (e.to.step >= n.step && e.to.good))) { n.good = true; changed = true; } }); }
    return { states, order, edges, root, maxStep, truncated, seenPages, seenMaps, guesses, startMap, cfg };
  }
  /* which variables, items and gold any check reads (page conditions, conditional branches, item takes, scripts) */
  function readers(input) {
    const v = new Set(), items = new Set(); let gold = false;
    const scan = list => (list || []).forEach(c => { const p = c.parameters || [];
      if (c.code === 111) { if (p[0] === 1) { v.add(p[1]); if (p[2] === 1) v.add(p[3]); } if (p[0] === 8) items.add(p[1]); if (p[0] === 7) gold = true; if (p[0] === 12) { let m; const re = /CQ\.getVar\(\s*(\d+)/g; while ((m = re.exec(String(p[1])))) v.add(+m[1]); } }
      if (c.code === 122 && p[3] === 1) v.add(p[4]);
      if (c.code === 126 && p[1] === 1) items.add(p[0]); });
    (input.maps || []).forEach(m => (m.raw.events || []).forEach(ev => ev && (ev.pages || []).forEach(pg => { const c = pg.conditions || {}; if (c.variableValid) v.add(c.variableId); if (c.itemValid) items.add(c.itemId); scan(pg.list); })));
    (input.CommonEvents || []).forEach(ce => ce && scan(ce.list));
    return { v, items, gold };
  }
  const pathTo = n => { const p = []; while (n && n.via) { p.unshift(n.via); n = n.via.from; } return p; };

  /* ---------- findings ---------- */
  function deadEnds(g) {
    const by = {};
    g.order.filter(n => n.expanded && !n.good && n.step < g.maxStep).forEach(n => { const k = n.step; if (!by[k] || n.depth < by[k].depth) by[k] = n; });
    return Object.values(by).sort((a, b) => a.step - b.step).map(n => ({ step: n.step, path: pathTo(n), state: n.state, count: g.order.filter(m => m.expanded && !m.good && m.step === n.step).length,
      why: n.out.length ? "Things still happen here, but none of them moves the story past step " + n.step + "." : "Nothing awake changes anything any more." }));
  }
  /* jumps over story beats: from step a to b while the story also uses steps between them */
  function skips(g, storySteps, markers) {
    const beats = [...new Set(storySteps || [])].sort((a, b) => a - b), seen = {}, out = [];
    g.edges.forEach(e => { if (e.toStep <= e.fromStep) return; const over = beats.filter(v => v > e.fromStep && v < e.toStep); if (!over.length) return;
      const k = e.mapId + ":" + e.eventId + ":" + e.page + ":" + e.fromStep + ">" + e.toStep; if (seen[k]) return; seen[k] = 1;
      const mk = (markers || []).find(m => m.kind === "skip" && m.mapId === e.mapId && Math.abs(m.x - e.x) <= 2 && Math.abs(m.y - e.y) <= 2);
      out.push({ edge: e, from: e.fromStep, to: e.toStep, over, marked: !!mk, marker: mk || null, earliest: e.from.depth }); });
    return out.sort((a, b) => (a.marked - b.marked) || (b.over.length - a.over.length));
  }
  /* skip markers on the map with no real skip near them yet */
  function idleMarkers(found, markers) { return (markers || []).filter(m => m.kind === "skip" && !found.some(f => f.marker && f.marker.id === m.id)); }
  /* story pages never awake in any state the walk reached, and maps never reached */
  function unreached(g, maps, storyOnly) {
    const pages = [], mapsOut = [];
    (maps || []).forEach(m => { if (!g.seenMaps.has(m.id) && (m.raw.events || []).some(Boolean)) mapsOut.push({ mapId: m.id, mapName: m.name });
      (m.raw.events || []).forEach(ev => { if (!ev) return; (ev.pages || []).forEach((pg, i) => { const c = pg.conditions || {}; const story = c.variableValid || c.switch1Valid || c.switch2Valid || c.itemValid;
        const talks = (pg.list || []).some(x => x.code === 401 || x.code === 101); if (storyOnly && !story) return; if (!talks && !story) return;
        if (!g.seenPages.has(m.id + ":" + ev.id + ":" + (i + 1))) pages.push({ mapId: m.id, mapName: m.name, eventId: ev.id, eventName: ev.name, page: i + 1, needs: c.variableValid ? "step " + c.variableValue : "" }); }); }); });
    return { pages, maps: mapsOut };
  }

  /* the expected route: from the start, always the smallest step forward; picks let Nero take another way */
  function walk(g, picks) {
    picks = picks || {}; const out = []; let n = g.root; const been = new Set([n.key]);
    for (let k = 0; k < 400 && n; k++) {
      const fwd = n.out.filter(e => e.toStep > n.step).sort((a, b) => a.toStep - b.toStep || a.mapId - b.mapId || a.eventId - b.eventId);
      const side = n.out.filter(e => e.toStep === n.step && e.to.good && !been.has(e.to.key));
      const options = fwd.concat(side);
      if (!options.length || n.step >= g.maxStep && !fwd.length) { out.push({ node: n, edge: null, options: [] }); break; }
      let e = picks[n.key] != null && options[picks[n.key]] ? options[picks[n.key]] : (fwd.find(x => x.to.good || x.toStep >= g.maxStep) || fwd[0] || side[0]);
      out.push({ node: n, edge: e, options, picked: options.indexOf(e) });
      n = e.to; if (been.has(n.key)) { out.push({ node: n, edge: null, options: [], loop: true }); break; } been.add(n.key);
    }
    return out;
  }

  /* what the state means in words (flags on, items held) */
  function describe(state, db) {
    const sw = Object.keys(state.sw).filter(k => state.sw[k]).map(k => (db.switches && db.switches[k]) || "switch " + k);
    const items = Object.keys(state.items).map(k => ((db.items && db.items[k] && db.items[k].name) || "item " + k) + (state.items[k] > 1 ? " ×" + state.items[k] : ""));
    return { flags: sw, items };
  }

  SW.routem = { explore, deadEnds, skips, idleMarkers, unreached, walk, describe, pathTo, run, pageLive, reachable, start, key };
})(typeof window !== "undefined" ? window : globalThis);
