/* TZERØ StoryWeave · Text and translation sheet (our own studio code, 30 Dec 2026).
   Every line, choice, name and menu word in one sheet. Translate into any language beside the game text, see each
   line in the message window, and get gentle checks (too long, codes missing, glossary words, game text changed).
   Translations stay in this browser and go to text/<code>.json and .csv in the story folder. Fixing a typo in the
   game text itself goes through SW.edit like every other change (Write to the game, backup first). */
(function () {
  const SW = window.SW, { h } = SW.dom, S = SW.state, T = SW.textm;
  let sec, main, right, cache = null, filter = "all", group = "all", q = "", page = 0, selKey = null, measureCtx = null;
  const PER = 120;
  const key = () => "text:" + (S.project ? S.project.title : "");
  function st() { const d = SW.store.get(key(), null) || {}; d.langs = d.langs || []; d.tr = d.tr || {}; d.glossary = d.glossary || {}; if (!d.cur && d.langs[0]) d.cur = d.langs[0].code; return d; }
  function setSt(d, repaint) { SW.store.set(key(), d); if (repaint !== false) paint(); }
  const lang = d => d.langs.find(l => l.code === d.cur);
  const measure = t => { if (!measureCtx) { measureCtx = document.createElement("canvas").getContext("2d"); measureCtx.font = "28px 'M+ 1m', 'Alegreya Sans', sans-serif"; } return measureCtx.measureText(t).width; };

  SW.module({ name: "text", label: "Text", key: "t", title: "Text and translation sheet", shape: "4px 4px 14px 4px",
    init(s) { sec = s; sec.classList.add("tk", "rwp", "rwp-txt"); sec.append(main = h("div", { class: "tk-main tk-textmain" }), right = h("aside", { class: "tk-right tk-textright" }));
      SW.on(w => { if (w === "project") { cache = null; selKey = null; page = 0; } if (w === "edit") { cache = null; if (S.view === "text") paint(); } }); },
    show() { paint(); } });

  function entries() {
    if (cache) return cache;
    const p = S.project, f = {}; ["Actors", "Classes", "Skills", "Items", "Weapons", "Armors", "Enemies", "Troops", "States", "CommonEvents"].forEach(k => { f[k] = SW.edit.list(k); });
    f.System = SW.edit.get("System", 0) || p.files.System || {};
    return (cache = T.extract(f, p.maps.map(m => ({ id: m.id, name: m.name, raw: SW.edit.get("Map", m.id) || m.raw || {} })), p.db));
  }

  function paint() {
    if (!S.project) return;
    const d = st(), L = lang(d), all = entries(), trs = (L && d.tr[L.code]) || {}, glossary = (L && d.glossary[L.code]) || [];
    const iss = e => L ? T.issues(e, trs[e.key], { measure, glossary }) : [];
    const groups = { all: "Everything", maps: "Maps", common: "Common events", fights: "Fights", database: "Database", system: "System" };
    const filters = L ? { all: "All", todo: "To translate", changed: "Game text changed", problems: "Worth a look", done: "Done" } : { all: "All" };
    const ql = q.toLowerCase();
    let list = all.filter(e => (group === "all" || e.group === group) && (!ql || e.text.toLowerCase().includes(ql) || (e.who || "").toLowerCase().includes(ql) || e.place.toLowerCase().includes(ql) || ((trs[e.key] || {}).text || "").toLowerCase().includes(ql)));
    if (filter !== "all") list = list.filter(e => { const i = iss(e).map(x => x.k), t = trs[e.key];
      if (filter === "todo") return i.includes("todo"); if (filter === "changed") return i.includes("changed"); if (filter === "done") return t && t.status === "done";
      return i.some(k => k !== "todo"); });
    const pr = T.progress(all, trs), tot = Object.values(pr).reduce((a, g) => ({ total: a.total + g.total, done: a.done + g.done, words: a.words + g.words }), { total: 0, done: 0, words: 0 });
    page = Math.min(page, Math.max(0, Math.ceil(list.length / PER) - 1));
    if (!selKey || !all.find(e => e.key === selKey)) selKey = list[0] ? list[0].key : null;
    const head = h("div", { class: "panel tk-group tk-texthead" },
      h("div", { class: "tk-row", style: { justifyContent: "space-between" } }, h("h2", null, "Text"),
        h("div", { class: "tk-row" }, h("span", { class: "muted" }, "Translate into"),
          h("select", { class: "field", onchange: e => { const v = e.target.value; if (v === "+") return addLang(); const d2 = st(); d2.cur = v; setSt(d2); } },
            ...(d.langs.length ? d.langs.map(l => h("option", { value: l.code, selected: l.code === d.cur }, l.name)) : [h("option", { value: "" }, "(no language yet)")]), h("option", { value: "+" }, "+ Add a language…")),
          L ? h("span", { class: "tk-prog", title: tot.done + " of " + tot.total + " done" }, h("i", { style: { width: Math.round(100 * tot.done / (tot.total || 1)) + "%" } })) : null,
          L ? h("b", null, Math.round(100 * tot.done / (tot.total || 1)) + "%") : null)),
      h("div", { class: "tk-row", style: { marginTop: "8px" } },
        h("div", { class: "tk-chips" }, ...Object.keys(groups).map(k => h("button", { class: "chip" + (k === group ? " on" : ""), onclick: () => { group = k; page = 0; paint(); } }, groups[k], h("small", null, " " + (k === "all" ? all.length : (pr[k] ? pr[k].total : 0)))))),
        h("span", { style: { flex: 1 } }),
        h("input", { class: "field", placeholder: "Find words, a name, a place…", value: q, style: { width: "260px" }, oninput: e => { q = e.target.value; page = 0; clearTimeout(paint.t); paint.t = setTimeout(paint, 180); } })),
      L ? h("div", { class: "tk-chips", style: { marginTop: "8px" } }, ...Object.keys(filters).map(k => h("button", { class: "chip" + (k === filter ? " on" : ""), onclick: () => { filter = k; page = 0; paint(); } }, filters[k]))) : null);
    const rows = list.slice(page * PER, page * PER + PER).map(e => row(e, trs[e.key], L ? iss(e) : [], L));
    const pager = list.length > PER ? h("div", { class: "tk-row", style: { justifyContent: "center", margin: "8px" } }, h("button", { class: "btn small ghost", disabled: page === 0, onclick: () => { page--; paint(); main.scrollTop = 0; } }, "← Earlier"),
      h("span", { class: "muted" }, (page * PER + 1) + "–" + Math.min(list.length, page * PER + PER) + " of " + list.length), h("button", { class: "btn small ghost", disabled: (page + 1) * PER >= list.length, onclick: () => { page++; paint(); main.scrollTop = 0; } }, "Later →")) : null;
    main.replaceChildren(...[head, !L ? h("div", { class: "panel tk-group tk-hello" }, h("b", null, "Reading the game text."), " Add a language at the top to translate beside it. Click a row to see it in the message window and to fix a typo in the game text.") : null,
      h("div", { class: "panel tk-sheetwrap" }, h("table", { class: "tk-sheet tk-tsheet" }, h("thead", null, h("tr", null, h("th", null, "Where"), h("th", null, "Game text"), L ? h("th", null, L.name) : null, L ? h("th", null, "") : null)), h("tbody", null, ...rows))),
      !list.length ? h("p", { class: "muted", style: { textAlign: "center" } }, "Nothing matches.") : null, pager].filter(Boolean));
    paintRight(d, L, all, trs, glossary, pr);
  }

  function row(e, t, is, L) {
    const sel = e.key === selKey;
    const tr = h("tr", { class: "tk-trow" + (sel ? " sel" : ""), onclick: ev => { if (ev.target.tagName === "TEXTAREA" || ev.target.tagName === "SELECT") { if (selKey !== e.key) { selKey = e.key; document.querySelectorAll(".tk-trow.sel").forEach(r => r.classList.remove("sel")); tr.classList.add("sel"); paintPreviewOnly(); } return; } selKey = e.key; paint(); } },
      h("td", { class: "tk-where" }, h("small", null, e.place), e.who ? h("div", { class: "tk-who" }, SW.render.faceFor(e.who, 22), h("b", null, e.who)) : h("span", { class: "tk-tag" }, e.kind)),
      h("td", { class: "tk-src" }, h("div", { html: codeHtml(e.text) })),
      L ? h("td", { class: "tk-trc" }, h("textarea", { class: "tk-tr", rows: Math.max(1, Math.min(5, (e.text.match(/\n/g) || []).length + 1)), placeholder: "…", value: t ? t.text : "",
        oninput: ev => saveTr(e, ev.target.value, null, false), onchange: () => refreshRow(tr, e) }, t ? t.text || "" : "")) : null,
      L ? h("td", { class: "tk-st" }, h("select", { class: "tk-status s-" + ((t && t.status) || "none"), title: "Status", onchange: ev => { saveTr(e, null, ev.target.value, true); } },
          ...[["", "·"], ["draft", "draft"], ["check", "to check"], ["done", "done"]].map(([v, l]) => h("option", { value: v, selected: ((t && t.status) || "") === v }, l))),
        is.length ? h("div", { class: "tk-iss" }, ...is.filter(x => x.k !== "todo").map(x => h("span", { class: "tk-tag " + (x.k === "changed" || x.k === "codes" ? "madder" : "saffron"), title: x.text }, x.k === "long" ? "long" : x.k === "codes" ? "codes" : x.k === "changed" ? "changed" : x.k === "glossary" ? "glossary" : x.k === "same" ? "same" : "space"))) : null) : null);
    return tr;
  }
  /* after typing: only this row's notes change, so focus stays where Nero is (Tab to the next line keeps working) */
  function refreshRow(tr, e) {
    const d = st(), L = lang(d); if (!L) return; const t = (d.tr[L.code] || {})[e.key], is = T.issues(e, t, { measure, glossary: d.glossary[L.code] || [] });
    const cell = tr.querySelector(".tk-st"); if (!cell) return; const old = cell.querySelector(".tk-iss"); if (old) old.remove();
    const sel = cell.querySelector("select"); if (sel && t && t.status && sel.value !== t.status) sel.value = t.status;
    const tags = is.filter(x => x.k !== "todo"); if (tags.length) cell.appendChild(h("div", { class: "tk-iss" }, ...tags.map(x => h("span", { class: "tk-tag " + (x.k === "changed" || x.k === "codes" ? "madder" : "saffron"), title: x.text }, x.k))));
  }
  function saveTr(e, text, status, repaint) {
    const d = st(), L = lang(d); if (!L) return; const m = d.tr[L.code] = d.tr[L.code] || {}, cur = m[e.key] || {};
    const n = Object.assign({}, cur, { h: text != null ? e.h : (cur.h || e.h) }); if (text != null) { n.text = text; if (!cur.status && text) n.status = "draft"; } if (status != null) n.status = status;
    if (!n.text && !n.status && !n.note) delete m[e.key]; else m[e.key] = n; setSt(d, repaint); if (!repaint && e.key === selKey) paintPreviewOnly();
  }
  function codeHtml(s) { return esc(s).replace(/\n/g, "<br>").replace(/(\\[A-Za-z]+\[[^\]]*\]|\\[A-Za-z]+&lt;[^&]*&gt;|\\[{}.|!&gt;&lt;^$]|\\G|%\d)/g, '<code>$1</code>'); }
  function addLang() {
    const d = st(), have = new Set(d.langs.map(l => l.code));
    SW.modal("Add a language", "Pick the language to translate into. You can add more later.", T.LANGS.filter(l => !have.has(l[0])).map(([code, name]) => ({ label: name, solid: code === "it", run: ov => { ov.classList.add("hidden"); const d2 = st(); d2.langs.push({ code, name }); d2.cur = code; setSt(d2); } })));
  }

  /* ---------- right: message window preview, fix the game text, glossary, files ---------- */
  function paintPreviewOnly() { const d = st(), L = lang(d); const box = right.querySelector(".tk-pvbox"); if (!box) return; const e = entries().find(x => x.key === selKey); if (e) box.replaceWith(preview(e, L, L ? (d.tr[L.code] || {})[e.key] : null, (L && d.glossary[L.code]) || [])); }
  function preview(e, L, t, glossary) {
    const text = L && t && t.text ? t.text : e.text, is = L ? T.issues(e, t, { measure, glossary }) : [];
    const win = h("div", { class: "tk-mvwin" + (e.kind === "line" ? "" : " plain") }, e.kind === "line" && e.face ? SW.render.face(e.face, e.faceIndex, e.who, 72) : null,
      h("div", { class: "tk-mvtext" }, ...T.visible(text.replace(/\\n<([^>]*)>/i, "")).split("\n").map((l, i) => { const w = T.lineWidth(l, measure), max = e.face ? T.WIDTH.face : T.WIDTH.full;
        return h("div", { class: (w > max ? "over" : "") + (i >= 4 && e.kind === "line" ? " hide" : "") }, l || " "); })));
    return h("div", { class: "panel tk-group tk-pvbox" }, h("h3", null, e.place), h("div", { class: "muted", style: { fontSize: "12px", margin: "-6px 0 8px" } }, e.key),
      e.who ? h("div", { class: "tk-mvname" }, e.who) : null, win,
      is.filter(x => x.k !== "todo").length ? h("div", { class: "tk-isslist" }, ...is.filter(x => x.k !== "todo").map(x => h("div", null, "• " + x.text))) : null,
      L && t && t.h && t.h !== e.h ? h("button", { class: "btn small ghost", onclick: () => saveTr(e, t.text, null, true) }, "I checked it: the translation still fits") : null,
      L ? h("label", { class: "tk-f", style: { marginTop: "8px" } }, h("span", null, "Note for this line"), h("input", { class: "field", value: (t && t.note) || "", placeholder: "context, a joke to keep, a name…", onchange: ev => { const d = st(), m = d.tr[L.code] = d.tr[L.code] || {}; m[e.key] = Object.assign({ h: e.h }, m[e.key], { note: ev.target.value }); setSt(d, false); } })) : null,
      h("details", { class: "tk-shape" }, h("summary", null, "Fix the game text (a typo, a better word)"),
        h("textarea", { class: "field", rows: 3, style: { width: "100%", marginTop: "6px" } }, e.text),
        h("div", { class: "tk-row", style: { marginTop: "6px" } }, h("button", { class: "btn small solid", onclick: ev => { const v = ev.target.closest("details").querySelector("textarea").value; fixSource(e, v); } }, "Keep this change"),
          h("span", { class: "muted", style: { fontSize: "12px" } }, "Waits in “N changes” for Write to the game."))),
      e.mapId && e.eventId ? h("button", { class: "btn small ghost", style: { marginTop: "8px" }, onclick: () => SW.go({ mapId: e.mapId, eventId: e.eventId, page: e.page }) }, "Open the event") : null);
  }
  function fixSource(e, text) {
    if (text === e.text) return SW.toast("No change.");
    const clone = o => JSON.parse(JSON.stringify(o)), label = "Text: " + T.visible(text).slice(0, 40);
    try {
      if (e.file === "Map" && e.path === "displayName") SW.edit.put("Map", e.id, { displayName: text }, label);
      else if (e.file === "Map") { const raw = clone(SW.edit.get("Map", e.id)), pg = raw.events[e.eventId].pages[e.page - 1]; pg.list = T.applySource(pg.list, e, text); SW.edit.put("Map", e.id, { events: raw.events }, label); }
      else if (e.file === "CommonEvents") { const ce = clone(SW.edit.get("CommonEvents", e.id)); ce.list = T.applySource(ce.list, e, text); SW.edit.put("CommonEvents", e.id, ce, label); }
      else if (e.file === "Troops") { const t = clone(SW.edit.get("Troops", e.id)); t.pages[e.page - 1].list = T.applySource(t.pages[e.page - 1].list, e, text); SW.edit.put("Troops", e.id, t, label); }
      else if (e.file === "System") { const s = clone(SW.edit.get("System", 0)); SW.dbm.setPath(s, e.path, text); SW.edit.put("System", 0, s, label); }
      else { const x = clone(SW.edit.get(e.file, e.id)); x[e.path] = text; SW.edit.put(e.file, e.id, x, label); }
      SW.toast("Kept aside: it reaches the game with Write to the game.");
    } catch (er) { SW.toast("Couldn't change it: " + er.message); }
  }
  function paintRight(d, L, all, trs, glossary, pr) {
    const e = all.find(x => x.key === selKey);
    const names = { maps: "Maps", common: "Common events", fights: "Fights", database: "Database", system: "System" };
    right.replaceChildren(...[e ? preview(e, L, L ? trs[e.key] : null, glossary) : null,
      h("div", { class: "panel tk-group" }, h("h3", null, L ? L.name + " so far" : "The game's text"),
        ...Object.keys(names).filter(k => pr[k]).map(k => h("div", { class: "tk-prow" }, h("span", null, names[k]), L ? h("span", { class: "tk-prog" }, h("i", { style: { width: Math.round(100 * pr[k].done / pr[k].total) + "%" } })) : null,
          h("span", { class: "w" }, (L ? pr[k].done + "/" : "") + pr[k].total + " · " + pr[k].words + " words")))),
      L ? h("div", { class: "panel tk-group" }, h("h3", null, "Glossary"), h("p", { class: "muted", style: { margin: "0 0 6px", fontSize: "13px" } }, "Names and words that always translate the same way. Rows that miss them get a note."),
        ...glossary.map((g, i) => h("div", { class: "tk-row tk-gl" }, h("input", { class: "field", value: g.term, onchange: ev => { const d2 = st(); d2.glossary[L.code][i].term = ev.target.value; setSt(d2); } }), h("span", null, "→"),
          h("input", { class: "field", value: g.translation, onchange: ev => { const d2 = st(); d2.glossary[L.code][i].translation = ev.target.value; setSt(d2); } }), h("button", { class: "tk-x", onclick: () => { const d2 = st(); d2.glossary[L.code].splice(i, 1); setSt(d2); } }, "×"))),
        h("button", { class: "btn small", onclick: () => { const d2 = st(); (d2.glossary[L.code] = d2.glossary[L.code] || []).push({ term: "", translation: "" }); setSt(d2); } }, "+ Add a word")) : null,
      h("div", { class: "panel tk-group" }, h("h3", null, "Files"),
        h("div", { class: "tk-row" }, h("button", { class: "btn small", disabled: !L, onclick: () => saveFiles(L, all, trs) }, "Save to my story folder"),
          h("button", { class: "btn small ghost", disabled: !L, onclick: () => importCSV(L, all) }, "Bring back a .csv")),
        h("p", { class: "muted", style: { fontSize: "12px", margin: "6px 0 0" } }, L ? "Writes text/" + L.code + ".json (for the game later) and text/" + L.code + ".csv (open it in a spreadsheet or give it to a translator; bring it back here)." : "Add a language first."))].filter(Boolean));
  }
  async function saveFiles(L, all, trs) {
    try { await SW.writeStoryFile("text/" + L.code + ".csv", T.toCSV(all, trs, L.name)); const w = await SW.writeStoryFile("text/" + L.code + ".json", JSON.stringify(T.exportLang(all, trs, L.code), null, 1)); SW.toast(w === "downloaded" ? "Saved to your downloads" : "Saved text/" + L.code + ".json and .csv"); }
    catch (e) { SW.toast("Could not save: " + e.message); }
  }
  function importCSV(L, all) {
    const inp = h("input", { type: "file", accept: ".csv,text/csv", onchange: async () => { const f = inp.files[0]; if (!f) return; const d = st(), m = d.tr[L.code] = d.tr[L.code] || {};
      const r = T.fromCSV(await f.text(), all, m); setSt(d); SW.toast(r.changed + " line" + (r.changed === 1 ? "" : "s") + " brought back" + (r.unknown ? ", " + r.unknown + " not found in the game any more" : "")); } });
    inp.click();
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]); }
})();
