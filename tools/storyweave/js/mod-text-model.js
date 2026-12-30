/* TZERØ StoryWeave · Text sheet model (our own studio code, 30 Dec 2026).
   Every piece of text the player reads, with a stable key: lines, choices and scrolling text on maps, in common
   events and fights; names, descriptions and messages in the database; the system words. Translations per language
   (kept in this browser and saved to text/<code>.json in the story folder), with gentle checks: too long for the
   message window, codes missing, glossary words, the game text changed since it was translated.
   Pure data, no DOM: tested in Node. */
(function (root) {
  const SW = root.SW = root.SW || {};
  const pad = (n, k) => String(n).padStart(k || 3, "0");
  const LANGS = [["it", "Italiano"], ["en", "English"], ["es", "Español"], ["fr", "Français"], ["de", "Deutsch"], ["pt", "Português"], ["ja", "日本語"]];

  function hash(s) { let n = 2166136261; for (const c of String(s)) { n ^= c.charCodeAt(0); n = Math.imul(n, 16777619) >>> 0; } return n.toString(36); }

  /* messages, choices and scrolling text in a command list */
  function fromList(list, base, where, db, out) {
    for (let i = 0; i < (list || []).length; i++) {
      const c = list[i], p = c.parameters || [];
      if (c.code === 101) { const lines = []; let j = i + 1; while (list[j] && list[j].code === 401) { lines.push(String(list[j].parameters[0] || "")); j++; }
        const face = p[0] || "", nameBox = (lines[0] || "").match(/\\n<([^>]*)>/i);
        const who = p[4] || (nameBox ? nameBox[1] : "") || (db && db.faceActor ? (db.faceActor[face + "#" + (p[1] | 0)] || db.faceActor[face] || "") : "");
        out.push(Object.assign({ key: base + ".c" + i, kind: "line", who, face, faceIndex: p[1] | 0, text: lines.join("\n"), cmd: i, count: lines.length }, where)); i = j - 1; continue; }
      if (c.code === 102) { (p[0] || []).forEach((o, k) => out.push(Object.assign({ key: base + ".c" + i + ".o" + (k + 1), kind: "choice", who: "", text: String(o || ""), cmd: i, option: k }, where))); continue; }
      if (c.code === 105) { const lines = []; let j = i + 1; while (list[j] && list[j].code === 405) { lines.push(String(list[j].parameters[0] || "")); j++; }
        out.push(Object.assign({ key: base + ".c" + i, kind: "scroll", who: "", text: lines.join("\n"), cmd: i, count: lines.length }, where)); i = j - 1; continue; }
      if (c.code === 320 || c.code === 324) out.push(Object.assign({ key: base + ".c" + i, kind: c.code === 320 ? "name" : "nickname", who: "", text: String(p[1] || ""), cmd: i }, where));
    }
  }

  const DBF = { Items: ["name", "description"], Weapons: ["name", "description"], Armors: ["name", "description"], Skills: ["name", "description", "message1", "message2"],
    States: ["name", "message1", "message2", "message3", "message4"], Enemies: ["name"], Classes: ["name"], Actors: ["name", "nickname", "profile"] };
  const DBLABEL = { Items: "Item", Weapons: "Weapon", Armors: "Armor", Skills: "Skill", States: "State", Enemies: "Monster", Classes: "Class", Actors: "Party" };

  /* files: the MV database lists + System + CommonEvents + Troops; maps: [{id, name, raw}]; db: SW.mv db (faces) */
  function extract(files, maps, db) {
    const out = [];
    (maps || []).forEach(m => { const r = m.raw || {}; const place = m.name;
      if (r.displayName) out.push({ key: "M" + pad(m.id) + ".displayName", kind: "map name", group: "maps", place, text: r.displayName, file: "Map", id: m.id, path: "displayName", mapId: m.id });
      (r.events || []).forEach(ev => ev && (ev.pages || []).forEach((pg, k) => fromList(pg.list, "M" + pad(m.id) + ".E" + pad(ev.id) + ".P" + (k + 1), { group: "maps", place: place + " · " + (ev.name || "EV" + ev.id), mapId: m.id, eventId: ev.id, page: k + 1, file: "Map", id: m.id }, db, out))); });
    (files.CommonEvents || []).forEach(ce => ce && fromList(ce.list, "CE" + pad(ce.id), { group: "common", place: "Common event · " + (ce.name || ce.id), file: "CommonEvents", id: ce.id }, db, out));
    (files.Troops || []).forEach(t => t && (t.pages || []).forEach((pg, k) => fromList(pg.list, "T" + pad(t.id) + ".P" + (k + 1), { group: "fights", place: "Fight · " + (t.name || t.id), file: "Troops", id: t.id, page: k + 1 }, db, out)));
    Object.keys(DBF).forEach(f => (files[f] || []).forEach(x => { if (!x || !(x.name || "").trim()) return; DBF[f].forEach(k => { if (x[k] != null && String(x[k]).trim() !== "") out.push({ key: f + "." + x.id + "." + k, kind: k === "name" ? "name" : k.startsWith("message") ? "battle message" : k, group: "database", place: DBLABEL[f] + " · " + x.name, text: String(x[k]), file: f, id: x.id, path: k }); }); }));
    const sys = files.System || {}, t = sys.terms || {};
    const sysAdd = (path, text, label) => { if (text != null && String(text).trim() !== "") out.push({ key: "System." + path, kind: "system", group: "system", place: "System · " + label, text: String(text), file: "System", id: 0, path }); };
    sysAdd("gameTitle", sys.gameTitle, "game title"); sysAdd("currencyUnit", sys.currencyUnit, "money");
    ["basic", "commands", "params"].forEach(k => (t[k] || []).forEach((v, i) => sysAdd("terms." + k + "." + i, v, k === "basic" ? "word" : k === "commands" ? "menu command" : "stat")));
    Object.keys(t.messages || {}).forEach(k => sysAdd("terms.messages." + k, t.messages[k], "message"));
    ["elements", "skillTypes", "weaponTypes", "armorTypes", "equipTypes"].forEach(k => (sys[k] || []).forEach((v, i) => { if (i) sysAdd(k + "." + i, v, { elements: "element", skillTypes: "skill type", weaponTypes: "weapon type", armorTypes: "armor type", equipTypes: "slot" }[k]); }));
    out.forEach(e => { e.h = hash(e.text); });
    return out;
  }

  /* MV codes inside text: they must survive translation */
  const CODE = /\\[A-Za-z]+\[[^\]]*\]|\\[A-Za-z]+<[^>]*>|\\[{}.|!><^$]|\\G|%\d/g;
  const codes = s => (String(s || "").match(CODE) || []).map(c => c.replace(/^\\n</i, "\\n<").toUpperCase()).sort();
  const visible = s => String(s || "").replace(/\\n<[^>]*>/gi, "").replace(/\\[NP]\[(\d+)\]/gi, "Name").replace(/\\V\[(\d+)\]/gi, "000").replace(/\\G/g, "G").replace(CODE, "");

  /* width of a line in the message window: measure(text) gives pixels at MV's 28px font, else an estimate */
  const WIDTH = { full: 780, face: 600 };
  function lineWidth(s, measure) { const t = visible(s); return measure ? measure(t) : t.length * 13.2; }

  function issues(e, tr, opt) {
    opt = opt || {}; const out = [], t = tr && tr.text != null ? tr.text : "", src = e.text;
    if (!t.trim()) { out.push({ k: "todo", text: "not translated yet" }); return out; }
    if (tr.h && tr.h !== e.h) out.push({ k: "changed", text: "the game text changed since this was translated" });
    if (t.trim() === src.trim() && visible(src).trim().length > 3) out.push({ k: "same", text: "same as the game text" });
    const a = codes(src).join(" "), b = codes(t).join(" ");
    if (a !== b) out.push({ k: "codes", text: "codes differ: " + (codes(src).filter(c => !codes(t).includes(c)).join(" ") || "extra " + codes(t).filter(c => !codes(src).includes(c)).join(" ")) });
    if (e.kind === "line" || e.kind === "scroll") { const lines = t.split("\n"), max = e.face ? WIDTH.face : WIDTH.full;
      if (e.kind === "line" && lines.length > 4) out.push({ k: "long", text: lines.length + " lines: the window shows 4" });
      const wide = lines.map((l, i) => [i + 1, Math.round(lineWidth(l, opt.measure))]).filter(([, w]) => w > max);
      if (wide.length) out.push({ k: "long", text: "line " + wide.map(w => w[0]).join(", ") + " may not fit the window" }); }
    if (/\s$|^\s/.test(t) && !/\s$|^\s/.test(src)) out.push({ k: "space", text: "space at the start or end" });
    if (/ {2,}/.test(t) && !/ {2,}/.test(src)) out.push({ k: "space", text: "double space" });
    (opt.glossary || []).forEach(g => { if (g.term && g.translation && new RegExp("\\b" + g.term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b", "i").test(visible(src)) && !t.toLowerCase().includes(g.translation.toLowerCase())) out.push({ k: "glossary", text: "“" + g.term + "” is usually “" + g.translation + "”" }); });
    return out;
  }

  /* progress per group */
  function progress(entries, trs) {
    const by = {}; entries.forEach(e => { const g = by[e.group] = by[e.group] || { total: 0, done: 0, words: 0 }; g.total++; g.words += visible(e.text).split(/\s+/).filter(Boolean).length; const t = trs[e.key]; if (t && t.text && t.text.trim() && (!t.h || t.h === e.h)) g.done++; });
    return by;
  }

  /* CSV (spreadsheet) out and in */
  const csvCell = v => { const s = String(v == null ? "" : v); return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  function toCSV(entries, trs, langName) {
    const rows = [["key", "where", "who", "game text", langName || "translation", "status", "note"]];
    entries.forEach(e => { const t = trs[e.key] || {}; rows.push([e.key, e.place, e.who || "", e.text, t.text || "", t.status || (t.text ? "draft" : ""), t.note || ""]); });
    return "\ufeff" + rows.map(r => r.map(csvCell).join(",")).join("\r\n");
  }
  function parseCSV(text) {
    const rows = []; let row = [], cell = "", q = false; text = String(text || "").replace(/^\ufeff/, "");
    for (let i = 0; i < text.length; i++) { const ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
      else if (ch === '"') q = true; else if (ch === ",") { row.push(cell); cell = ""; } else if (ch === "\n" || ch === "\r") { if (ch === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; } else cell += ch; }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows;
  }
  /* merge a CSV back: rows matched by key; returns how many changed */
  function fromCSV(text, entries, trs) {
    const rows = parseCSV(text), head = rows.shift() || [], ki = head.indexOf("key"), ti = head.length > 4 ? 4 : -1, si = head.indexOf("status"), ni = head.indexOf("note");
    const byKey = {}; entries.forEach(e => { byKey[e.key] = e; }); let n = 0, unknown = 0;
    rows.forEach(r => { const k = r[ki], e = byKey[k]; if (!k) return; if (!e) { unknown++; return; } const t = r[ti] || ""; const cur = trs[k] || {};
      if (t !== (cur.text || "") || (si >= 0 && r[si] && r[si] !== cur.status)) { trs[k] = { text: t, h: e.h, status: (si >= 0 && r[si]) || (t ? "draft" : ""), note: ni >= 0 ? r[ni] || "" : cur.note || "" }; n++; } });
    return { changed: n, unknown };
  }
  /* the file a translation plugin reads: key -> text, only finished or drafted lines */
  function exportLang(entries, trs, lang) { const out = { format: "tzero-storyweave-text/1", lang, texts: {} }; entries.forEach(e => { const t = trs[e.key]; if (t && t.text && t.text.trim()) out.texts[e.key] = t.text; }); return out; }

  /* fixing the game text itself (typos): the new command list for a line or choice, the field for database/system */
  function applySource(list, e, text) {
    const L = list.slice(), i = e.cmd;
    if (e.kind === "line" || e.kind === "scroll") { const code = e.kind === "line" ? 401 : 405, ind = (L[i] && L[i].indent) || 0;
      let j = i + 1; while (L[j] && L[j].code === code) j++;
      L.splice(i + 1, j - i - 1, ...String(text).split("\n").map(s => ({ code, indent: ind, parameters: [s] }))); return L; }
    if (e.kind === "choice") { const c = JSON.parse(JSON.stringify(L[i])); c.parameters[0][e.option] = text; L[i] = c;
      for (let j = i + 1; j < L.length && L[j].indent >= c.indent; j++) if (L[j].code === 402 && L[j].indent === c.indent && L[j].parameters[0] === e.option) { const w = JSON.parse(JSON.stringify(L[j])); w.parameters[1] = text; L[j] = w; }
      return L; }
    if (e.kind === "name" || e.kind === "nickname") { const c = JSON.parse(JSON.stringify(L[i])); c.parameters[1] = text; L[i] = c; return L; }
    return L;
  }

  SW.textm = { LANGS, hash, extract, issues, progress, toCSV, parseCSV, fromCSV, exportLang, applySource, codes, visible, lineWidth, WIDTH };
})(typeof window !== "undefined" ? window : globalThis);
