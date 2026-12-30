/* TZERØ StoryWeave · MV reader (our own studio code, 30 Dec 2026).
   Reads an RPG Maker MV project's data files (plain JSON) and turns map events into readable story pieces.
   Pure data: no DOM, so tests can run it in Node. Read-only: nothing here ever writes to the MV project. */
(function (root) {
  const SW = root.SW = root.SW || {};

  /* Contrary Quest settings (from the project notes). A storyweave.json in the story folder can override them. */
  SW.CQ = {
    stepVar: 1,
    episodes: [
      { key: "P", name: "Prologue", steps: [0, 4999], maps: [2, 19], color: "madder" },
      { key: "E1", name: "Episode 1", steps: [5000, 5999], maps: [20, 37], color: "saffron" },
      { key: "E2", name: "Episode 2", steps: [6000, 6999], maps: [38, 51], color: "woad" },
      { key: "E3", name: "Episode 3", steps: [7000, 7999], maps: [52, 60], color: "weld" },
      { key: "E4", name: "Episode 4", steps: [8000, 8999], maps: [61, 76], color: "plum" }
    ]
  };

  const COND_OPS = [">=", "<=", "==", ">", "<", "!="];
  const VAR_OPS = ["=", ">=", "<=", ">", "<", "!="];
  const SET_OPS = ["=", "+=", "-=", "*=", "/=", "%="];
  const TRIGGERS = ["talk", "touch", "touch", "autorun", "parallel"];

  function nameOf(list, id, fallback) { const n = list && list[id]; const s = n && (n.name !== undefined ? n.name : n); return (s && String(s).trim()) || (fallback + " " + id); }

  /* Message text: turn MV/Yanfly codes into readable words. */
  function cleanText(s, db) {
    let speaker = "";
    s = String(s || "");
    s = s.replace(/\\n<([^>]*)>/gi, (_, n) => { speaker = speaker || n; return ""; });       // YEP name box
    s = s.replace(/\\N\[(\d+)\]/g, (_, n) => nameOf(db.actors, +n, "Actor"));
    s = s.replace(/\\P\[(\d+)\]/g, (_, n) => "party member " + n);
    s = s.replace(/\\V\[(\d+)\]/gi, (_, n) => "{" + nameOf(db.variables, +n, "var") + "}");
    s = s.replace(/\\G/g, "gold");
    s = s.replace(/\\[A-Za-z]+\[[^\]]*\]/g, "").replace(/\\[A-Za-z]+<[^>]*>/g, "").replace(/\\[{}.|!><^$]/g, "").replace(/\\\\/g, "\\");
    return { text: s.replace(/\s+/g, " ").trim(), speaker };
  }

  function faceKey(name, index) { return name ? name + "#" + (index | 0) : ""; }

  /* Index the database once: names for switches, variables, items, actors; face -> actor. */
  function makeDb(files) {
    const sys = files.System || {};
    const db = {
      switches: (sys.switches || []).map(n => n || ""), variables: (sys.variables || []).map(n => n || ""),
      actors: files.Actors || [], items: files.Items || [], weapons: files.Weapons || [], armors: files.Armors || [],
      troops: files.Troops || [], commonEvents: files.CommonEvents || [], mapInfos: files.MapInfos || [],
      tilesets: files.Tilesets || [], title: sys.gameTitle || "", faceActor: {}
    };
    db.actors.forEach(a => { if (a && a.faceName) { db.faceActor[faceKey(a.faceName, a.faceIndex)] = a.name; db.faceActor[a.faceName] = db.faceActor[a.faceName] || a.name; } });
    return db;
  }
  const swName = (db, id) => { const n = db.switches[id]; return n ? n : "switch " + id; };
  const varName = (db, id) => { const n = db.variables[id]; return n ? n : "variable " + id; };

  function pageConditions(c, db, cfg) {
    const out = [];
    if (!c) return out;
    if (c.switch1Valid) out.push({ kind: "switch", id: c.switch1Id, text: swName(db, c.switch1Id) + " is on" });
    if (c.switch2Valid) out.push({ kind: "switch", id: c.switch2Id, text: swName(db, c.switch2Id) + " is on" });
    if (c.variableValid) {
      const step = c.variableId === cfg.stepVar;
      out.push({ kind: step ? "step" : "variable", id: c.variableId, value: c.variableValue,
        text: step ? "step " + c.variableValue + " and up" : varName(db, c.variableId) + " ≥ " + c.variableValue });
    }
    if (c.selfSwitchValid) out.push({ kind: "self", id: c.selfSwitchCh, text: "self switch " + c.selfSwitchCh + " is on" });
    if (c.itemValid) out.push({ kind: "item", id: c.itemId, text: "has " + nameOf(db.items, c.itemId, "item") });
    if (c.actorValid) out.push({ kind: "actor", id: c.actorId, text: nameOf(db.actors, c.actorId, "actor") + " in party" });
    return out;
  }

  /* Event command list -> readable steps. Each step: {t, depth, ...}. Also collects sets/reads for the weave. */
  function readList(list, db, cfg, acc) {
    const out = []; let msg = null; let depth = 0;
    const flush = () => { if (msg) { out.push(msg); msg = null; } };
    for (let i = 0; i < (list || []).length; i++) {
      const cmd = list[i], p = cmd.parameters || [], code = cmd.code; depth = cmd.indent || 0;
      if (code !== 401) flush();
      switch (code) {
        case 101: msg = { t: "say", depth, face: p[0] || "", faceIndex: p[1] | 0, who: (p[4] || db.faceActor[faceKey(p[0], p[1])] || db.faceActor[p[0]] || ""), lines: [] }; break;
        case 401: { if (!msg) msg = { t: "say", depth, face: "", faceIndex: 0, who: "", lines: [] };
          const c = cleanText(p[0], db); if (c.speaker && !msg.lines.length) msg.who = c.speaker; if (c.text) msg.lines.push(c.text); break; }
        case 102: out.push({ t: "choice", depth, options: (p[0] || []).map(s => cleanText(s, db).text) }); break;
        case 402: out.push({ t: "when", depth, text: cleanText(p[1], db).text }); break;
        case 403: out.push({ t: "when", depth, text: "(cancel)" }); break;
        case 105: out.push({ t: "narr", depth, text: "Scrolling text" }); break;
        case 405: { const c = cleanText(p[0], db).text; if (c) out.push({ t: "narr", depth, text: c }); break; }
        case 108: case 408: { const c = String(p[0] || "").trim(); if (c) out.push({ t: "note", depth, text: c }); break; }
        case 111: { const r = branchText(p, db, cfg, acc); out.push({ t: "if", depth, text: r }); break; }
        case 411: out.push({ t: "else", depth }); break;
        case 117: { out.push({ t: "act", depth, kind: "common", text: "runs common event " + nameOf(db.commonEvents, p[0], "#") }); acc.commons.push(p[0]); break; }
        case 121: { const on = p[2] === 0; for (let s = p[0]; s <= p[1]; s++) { out.push({ t: "act", depth, kind: "switch", id: s, text: (on ? "turns on " : "turns off ") + swName(db, s) }); acc.sets.push({ kind: "switch", id: s, on }); } break; }
        case 122: { const op = SET_OPS[p[2]] || "="; let val = p[4];
          if (p[3] === 1) val = varName(db, p[4]); else if (p[3] === 2) val = "random " + p[4] + "–" + p[5]; else if (p[3] === 3) val = "game data"; else if (p[3] === 4) val = "script";
          for (let v = p[0]; v <= p[1]; v++) {
            const step = v === cfg.stepVar;
            out.push({ t: "act", depth, kind: step ? "step" : "variable", id: v, value: (p[3] === 0 ? p[4] : null), op,
              text: step && op === "=" && p[3] === 0 ? "step → " + p[4] : varName(db, v) + " " + op + " " + val });
            acc.sets.push({ kind: step ? "step" : "variable", id: v, op, value: p[3] === 0 ? p[4] : null });
          } break; }
        case 123: out.push({ t: "act", depth, kind: "self", text: "self switch " + p[0] + (p[1] === 0 ? " on" : " off") }); break;
        case 125: out.push({ t: "act", depth, kind: "gold", text: (p[0] === 0 ? "gives " : "takes ") + (p[1] === 0 ? p[2] : "some") + " gold" }); break;
        case 126: case 127: case 128: { const L = code === 126 ? db.items : code === 127 ? db.weapons : db.armors;
          const give = p[1] === 0; const n = p[2] === 0 ? p[3] : "some";
          out.push({ t: "act", depth, kind: "item", id: p[0], text: (give ? "gives " : "takes ") + nameOf(L, p[0], "item") + (n !== 1 ? " ×" + n : "") });
          acc.items.push({ id: p[0], give, list: code }); break; }
        case 129: out.push({ t: "act", depth, kind: "party", text: nameOf(db.actors, p[0], "actor") + (p[1] === 0 ? " joins the party" : " leaves the party") }); break;
        case 201: { const mapId = p[0] === 0 ? p[1] : null;
          out.push({ t: "act", depth, kind: "go", mapId, text: "goes to " + (mapId ? nameOf(db.mapInfos, mapId, "map") : "a map from variables") }); if (mapId) acc.exits.push(mapId); break; }
        case 205: out.push({ t: "act", depth, kind: "move", text: "move route" }); break;
        case 212: out.push({ t: "act", depth, kind: "fx", text: "animation" }); break;
        case 213: out.push({ t: "act", depth, kind: "fx", text: "balloon" }); break;
        case 230: break;
        case 241: case 245: case 249: case 250: break;
        case 301: { const troopId = p[0] === 0 ? p[1] : p[0] === 2 ? -1 : null;
          out.push({ t: "act", depth, kind: "battle", troopId, text: "battle: " + (p[0] === 0 ? nameOf(db.troops, p[1], "troop") : p[0] === 2 ? "a troop from this map's encounters" : "troop from variable") + (p[2] ? " · can run" : "") + (p[3] ? " · can lose" : "") });
          (acc.battles = acc.battles || []).push({ troopId, escape: !!p[2], lose: !!p[3] }); break; }
        case 302: out.push({ t: "act", depth, kind: "shop", text: "opens a shop" }); break;
        case 352: out.push({ t: "act", depth, kind: "save", text: "save screen" }); break;
        case 353: out.push({ t: "act", depth, kind: "end", text: "game over" }); break;
        case 355: case 655: { const s = String(p[0] || "").trim(); if (s) out.push({ t: "act", depth, kind: "script", text: "script: " + s.slice(0, 80) });
          scanScript(s, acc, cfg); break; }
        case 356: { const s = String(p[0] || "").trim(); out.push({ t: "act", depth, kind: "plugin", text: "plugin: " + s }); acc.plugins.push(s); break; }
        default: break;
      }
    }
    flush();
    return out;
  }

  /* CQ.setVar / CQ.setSw / CQ.getVar in scripts (switches beyond the database list, per the CQ notes). */
  function scanScript(s, acc, cfg) {
    let m; const re1 = /CQ\.setSw\(\s*(\d+)\s*,\s*(true|false)/g, re2 = /CQ\.setVar\(\s*(\d+)\s*,\s*(-?\d+)/g, re3 = /CQ\.getSw\(\s*(\d+)/g, re4 = /CQ\.getVar\(\s*(\d+)/g;
    while ((m = re1.exec(s))) acc.sets.push({ kind: "switch", id: +m[1], on: m[2] === "true" });
    while ((m = re2.exec(s))) acc.sets.push({ kind: +m[1] === cfg.stepVar ? "step" : "variable", id: +m[1], op: "=", value: +m[2] });
    while ((m = re3.exec(s))) acc.reads.push({ kind: "switch", id: +m[1] });
    while ((m = re4.exec(s))) acc.reads.push({ kind: +m[1] === cfg.stepVar ? "step" : "variable", id: +m[1] });
  }

  function branchText(p, db, cfg, acc) {
    switch (p[0]) {
      case 0: acc.reads.push({ kind: "switch", id: p[1] }); return "if " + swName(db, p[1]) + (p[2] === 0 ? " is on" : " is off");
      case 1: { const step = p[1] === cfg.stepVar; acc.reads.push({ kind: step ? "step" : "variable", id: p[1], value: p[2] === 0 ? p[3] : null });
        return "if " + (step ? "step" : varName(db, p[1])) + " " + (VAR_OPS[p[4]] || "=") + " " + (p[2] === 0 ? p[3] : varName(db, p[3])); }
      case 2: return "if self switch " + p[1] + (p[2] === 0 ? " is on" : " is off");
      case 4: return "if " + nameOf(db.actors, p[1], "actor") + " (actor check)";
      case 7: return "if gold " + (p[2] === 0 ? "≥ " : p[2] === 1 ? "≤ " : "< ") + p[1];
      case 8: acc.reads.push({ kind: "item", id: p[1] }); return "if has " + nameOf(db.items, p[1], "item");
      case 12: scanScript(String(p[1] || ""), acc, cfg); return "if script: " + String(p[1] || "").slice(0, 60);
      default: return "if (condition)";
    }
  }

  /* One map's events as readable pieces. */
  function readMap(mapId, map, db, cfg) {
    cfg = cfg || SW.CQ;
    const events = [];
    (map.events || []).forEach(ev => {
      if (!ev) return;
      const pages = (ev.pages || []).map((pg, i) => {
        const acc = { sets: [], reads: [], items: [], exits: [], commons: [], plugins: [], battles: [] };
        const conds = pageConditions(pg.conditions, db, cfg);
        conds.forEach(c => { if (c.kind === "switch") acc.reads.push({ kind: "switch", id: c.id }); if (c.kind === "step" || c.kind === "variable") acc.reads.push({ kind: c.kind, id: c.id, value: c.value }); if (c.kind === "item") acc.reads.push({ kind: "item", id: c.id }); });
        const steps = readList(pg.list, db, cfg, acc);
        const says = steps.filter(s => s.t === "say");
        return { index: i + 1, conds, steps, trigger: TRIGGERS[pg.trigger] || "talk", image: pg.image || {}, acc,
          lineCount: says.reduce((n, s) => n + s.lines.length, 0), firstLine: says.length ? says[0].lines.join(" ") : "",
          speakers: [...new Set(says.map(s => s.who).filter(Boolean))], faces: says.filter(s => s.face).map(s => ({ face: s.face, index: s.faceIndex, who: s.who })) };
      });
      const mbf = /<MB foe:\s*(\d+)\s*>/i.exec(ev.note || ""), mbg = /<MB group:\s*([^>]+?)\s*>/i.exec(ev.note || "");
      const kind = mbf ? "fight" : classify(ev, pages);
      events.push({ id: ev.id, name: ev.name || ("EV" + ev.id), note: ev.note || "", x: ev.x, y: ev.y, pages, kind, mapId,
        mbFoe: mbf ? +mbf[1] : 0, mbGroup: mbg ? mbg[1] : "",
        episode: episodeOf(cfg, mapId, pages) });
    });
    return { id: mapId, name: (db.mapInfos[mapId] && db.mapInfos[mapId].name) || ("Map " + mapId), displayName: map.displayName || "",
      width: map.width, height: map.height, tilesetId: map.tilesetId, data: map.data, events, note: map.note || "", parallaxName: map.parallaxName || "",
      encounterList: (map.encounterList || []).map(e => ({ troopId: e.troopId, weight: e.weight, regionSet: (e.regionSet || []).slice() })), encounterStep: map.encounterStep || 30,
      battleback1Name: map.battleback1Name || "", battleback2Name: map.battleback2Name || "", specifyBattleback: !!map.specifyBattleback,
      bgm: map.bgm || null, bgs: map.bgs || null, autoplayBgm: !!map.autoplayBgm, autoplayBgs: !!map.autoplayBgs, disableDashing: !!map.disableDashing };
  }

  /* story: changes the story step or switches and speaks; gab: only talks; door: only moves you; system: the rest. */
  function classify(ev, pages) {
    let talks = false, story = false, door = false, other = false;
    pages.forEach(p => { if (p.lineCount) talks = true;
      if (p.acc.sets.some(s => s.kind === "step" || s.kind === "switch") || p.conds.some(c => c.kind === "step" || c.kind === "switch")) story = true;
      if (p.acc.exits.length) door = true;
      if (p.steps.some(s => s.t === "act" && ["shop", "save", "battle", "plugin", "common"].includes(s.kind))) other = true; });
    if (pages.some(p => p.acc.battles.length && p.trigger === "touch") && !story) return "fight";
    if (talks && story) return "story";
    if (talks) return "gab";
    if (door) return "door";
    if (story) return "story";
    return other ? "system" : "prop";
  }

  function episodeOf(cfg, mapId, pages) {
    let ep = cfg.episodes.find(e => mapId >= e.maps[0] && mapId <= e.maps[1]);
    if (!ep) { const st = []; pages.forEach(p => p.conds.forEach(c => c.kind === "step" && st.push(c.value)));
      if (st.length) ep = cfg.episodes.find(e => st[0] >= e.steps[0] && st[0] <= e.steps[1]); }
    return ep ? ep.key : "";
  }

  /* Which page is live at a story step? MV runs the highest page whose conditions all hold. We only know the step,
     so a switch counts as on (and an item as held) once the page that sets it has run by that step: the step that page
     moves the story to, else the step it needs. A best guess, shown as such. */
  function livePage(ev, step, known) {
    for (let i = ev.pages.length - 1; i >= 0; i--) {
      const p = ev.pages[i];
      const ok = p.conds.every(c => {
        if (c.kind === "step") return step >= c.value;
        if (c.kind === "switch") return known.switchOnBy(c.id, step);
        if (c.kind === "item") return known.itemBy ? known.itemBy(c.id, step) : true;
        if (c.kind === "variable" || c.kind === "actor") return true;
        return c.kind !== "self";
      });
      if (ok) return p.index;
    }
    return 0;
  }

  /* Whole-project index for the weave: who sets / reads every switch and variable, and the story-step spine. */
  function buildIndex(maps, db, cfg) {
    cfg = cfg || SW.CQ;
    const switches = {}, variables = {}, items = {}, stepSets = [], stepNeeds = [];
    const ref = (o, id) => (o[id] = o[id] || { id, set: [], read: [] });
    maps.forEach(m => m.events.forEach(ev => ev.pages.forEach(p => {
      const where = { mapId: m.id, mapName: m.name, eventId: ev.id, eventName: ev.name, page: p.index, kind: ev.kind, x: ev.x, y: ev.y,
        step: (p.conds.find(c => c.kind === "step") || {}).value, line: p.firstLine };
      /* the step the story is at once this page has run: the step it moves to, else the step it needs */
      const moved = p.acc.sets.filter(x => x.kind === "step" && x.value != null).map(x => x.value);
      where.after = moved.length ? Math.min(...moved) : (where.step || 0);
      p.acc.sets.forEach(s => {
        if (s.kind === "switch") ref(switches, s.id).set.push(Object.assign({ on: s.on }, where));
        else if (s.kind === "step") { if (s.value != null) stepSets.push(Object.assign({ to: s.value }, where)); }
        else ref(variables, s.id).set.push(where);
      });
      p.acc.reads.forEach(r => {
        if (r.kind === "switch") ref(switches, r.id).read.push(where);
        else if (r.kind === "step") { if (r.value != null) stepNeeds.push(Object.assign({ need: r.value }, where)); }
        else if (r.kind === "variable") ref(variables, r.id).read.push(where);
        else if (r.kind === "item") ref(items, r.id).read.push(where);
      });
      p.acc.items.forEach(it => { if (it.list === 126 && it.give) ref(items, it.id).set.push(where); });
    })));
    Object.values(switches).forEach(s => { s.name = swName(db, s.id); });
    Object.values(variables).forEach(v => { v.name = varName(db, v.id); });
    Object.values(items).forEach(v => { v.name = nameOf(db.items, v.id, "item"); });
    /* earliest step at which a switch gets turned on: the step condition of the page that sets it */
    const onBy = {}, hasBy = {};
    Object.values(switches).forEach(s => s.set.forEach(w => { if (w.on) onBy[s.id] = Math.min(onBy[s.id] == null ? Infinity : onBy[s.id], w.after); }));
    Object.values(items).forEach(it => it.set.forEach(w => { hasBy[it.id] = Math.min(hasBy[it.id] == null ? Infinity : hasBy[it.id], w.after); }));
    const known = { switchOnBy: (id, step) => onBy[id] != null && onBy[id] <= step, itemBy: (id, step) => hasBy[id] != null && hasBy[id] <= step };
    /* spine: step N is set at A, needed at B -> thread A -> B */
    const spine = [];
    stepSets.forEach(a => stepNeeds.forEach(b => { if (b.need === a.to && !(b.mapId === a.mapId && b.eventId === a.eventId && b.page === a.page)) spine.push({ from: a, to: b, step: a.to }); }));
    const steps = [...new Set(stepSets.map(s => s.to).concat(stepNeeds.map(s => s.need)))].sort((a, b) => a - b);
    return { switches, variables, items, stepSets, stepNeeds, spine, steps, known, onBy, hasBy };
  }

  /* Search across all maps: names, lines, notes, choice text. */
  function search(maps, q) {
    q = String(q || "").trim().toLowerCase(); if (q.length < 2) return [];
    const hits = [];
    maps.forEach(m => m.events.forEach(ev => {
      if (ev.name.toLowerCase().includes(q)) hits.push({ map: m, ev, page: 1, t: "event", text: "Event name: " + ev.name });
      ev.pages.forEach(p => p.steps.forEach(s => {
        const txt = s.t === "say" ? (s.who ? s.who + ": " : "") + s.lines.join(" ") : s.t === "choice" ? "Choice: " + s.options.join(" / ") : s.text || "";
        if (txt.toLowerCase().includes(q)) hits.push({ map: m, ev, page: p.index, t: s.t, text: txt });
      }));
    }));
    return hits;
  }

  /* The story as it is in the project today, as Markdown: one text per episode, every story page in step order with its
     lines, choices and actions. Saved to the story folder (it stays on the PC), so proposals can be read beside it. */
  function storyText(maps, opts) {
    opts = opts || {}; const eps = SW.CQ.episodes, rows = [];
    maps.forEach(m => m.events.forEach(ev => { if (!(ev.kind === "story" || (opts.talk && ev.kind === "gab"))) return;
      ev.pages.forEach(pg => { if (!pg.lineCount && !pg.acc.sets.length) return;
        const need = (pg.conds.find(c => c.kind === "step") || {}).value; rows.push({ m, ev, pg, need: need == null ? -1 : need }); }); }));
    rows.sort((a, b) => a.need - b.need || a.m.id - b.m.id || a.ev.id - b.ev.id || a.pg.index - b.pg.index);
    const epOf = r => { const e = r.need >= 0 ? eps.find(e => r.need >= e.steps[0] && r.need <= e.steps[1]) : null;
      return e || eps.find(e => r.m.id >= e.maps[0] && r.m.id <= e.maps[1]) || { key: "other", name: "Other maps" }; };
    const out = {};
    rows.forEach(r => { const e = epOf(r); const o = out[e.key] = out[e.key] || { name: e.name, lines: ["# " + e.name + " · the story in the game today", "",
        "Read from the RPG Maker project by TZERØ StoryWeave" + (opts.date ? " on " + opts.date : "") + ". Story pages in the order the story step wakes them.", ""], pages: 0 };
      o.pages++; const L = o.lines;
      L.push("## " + (r.need >= 0 ? "Step " + r.need : "Any step") + " · " + r.ev.name + " (" + r.m.name + (r.ev.pages.length > 1 ? ", page " + r.pg.index : "") + ")");
      const conds = r.pg.conds.filter(c => c.kind !== "step").map(c => c.text); if (conds.length) L.push("_Needs: " + conds.join(", ") + "_");
      L.push("");
      r.pg.steps.forEach(s => { const pad = "  ".repeat(Math.min(5, s.depth || 0));
        if (s.t === "say") L.push(pad + (s.who ? "**" + s.who + "**: " : "") + s.lines.join(" "));
        else if (s.t === "narr") L.push(pad + "_" + s.text + "_");
        else if (s.t === "choice") L.push(pad + "> Choice: " + s.options.join(" / "));
        else if (s.t === "when") L.push(pad + "- If \u201c" + s.text + "\u201d:");
        else if (s.t === "if") L.push(pad + "- If " + s.text + ":");
        else if (s.t === "else") L.push(pad + "- Otherwise:");
        else if (s.t === "note") L.push(pad + "<!-- " + s.text + " -->");
        else if (s.t === "act" && s.kind !== "move" && s.kind !== "fx") L.push(pad + "[" + s.text + "]"); });
      L.push(""); });
    return Object.keys(out).map(k => ({ key: k, name: out[k].name, pages: out[k].pages, text: out[k].lines.join("\n") }));
  }
  SW.mv = { storyText, cleanText, makeDb, readMap, readList, pageConditions, buildIndex, livePage, search, classify, faceKey };
})(typeof window !== "undefined" ? window : globalThis);
