/* TZERØ StoryWeave · Proposals lane (our own studio code, 30 Dec 2026).
   Rolewrite-style branching proposals beside the canon: a map of the branches, a player, how far each option strays
   from the expected route (0 expected … 3 way off), and "adopt" to turn a played path into an Office draft scene. */
(function () {
  const SW = window.SW, { $, h } = SW.dom, S = SW.state;
  const V = SW.views.props = {};
  const NS = "http://www.w3.org/2000/svg";
  const s = (tag, attrs, ...kids) => { const el = document.createElementNS(NS, tag); for (const k in attrs || {}) { if (k.startsWith("on")) el.addEventListener(k.slice(2), attrs[k]); else el.setAttribute(k, attrs[k]); } kids.flat().forEach(c => c != null && el.appendChild(typeof c === "object" ? c : document.createTextNode(c))); return el; };
  const OFF = ["Expected", "A little off", "Off route", "Way off"], OFFC = ["#7C8C22", "#D99A1E", "#C4604A", "#B03A2E"];
  const PART = ["#B03A2E", "#D99A1E", "#3D6FA8", "#7C8C22", "#7A4E86", "#4E8C86"];
  let root, listEl, mapEl, player, cur = 0, run = null;
  V.init = function () {
    root = $("#v-props");
    root.append(h("aside", { class: "side" }, h("div", { class: "head" }, h("h2", null, "Proposals"), h("p", { class: "muted", style: { margin: "4px 0 0", fontSize: "13px" } }, "Branching drafts to explore, never canon until you adopt them.")),
      listEl = h("div", { class: "scroll plist" })), mapEl = h("div", { class: "prop-map" }), player = h("aside", { class: "prop-player" }));
    SW.on(w => { if (w === "project") { cur = 0; run = null; } });
  };
  V.show = function () { if (!run) start(cur); paintList(); paintMap(); paintPlayer(); };
  V.openAt = function (i, code) { cur = i; start(i); if (code) { run.code = code; run.seen.add(code); } V.show(); };
  function props() { return S.project.proposals; }
  function start(i) { const pr = props()[i]; if (!pr) { run = null; return; } run = { code: pr.story.start, st: { vars: {}, mood: {}, used: {} }, path: [], seen: new Set([pr.story.start]), taken: new Set(), log: [] }; }
  // groups come from each scene's "#! group:" line; the Episodes 0–4 update proposals come first, then other test drafts, then my folder
  function groupOf(pr) { return pr.source === "folder" ? "My story folder" : (pr.story.meta.group || "Test drafts"); }
  function paintList() {
    const ps = props(), groups = [];
    ps.forEach((pr, i) => { const g = groupOf(pr); let row = groups.find(x => x.name === g); if (!row) groups.push(row = { name: g, items: [] }); row.items.push(i); });
    const shut = SW.store.get("propsShut", {});
    const out = [];
    groups.forEach(g => {
      const open = !shut[g.name];
      out.push(h("div", { class: "pgroup" + (open ? "" : " shut"), onclick: () => { shut[g.name] = open; SW.store.set("propsShut", shut); paintList(); } },
        h("span", null, (open ? "▾ " : "▸ ") + g.name), h("small", null, String(g.items.length))));
      if (open) g.items.forEach(i => { const pr = ps[i], st = SW.rw.stats(pr.story), ep = pr.story.meta.episode;
        out.push(h("div", { class: "pi" + (i === cur ? " on" : ""), onclick: () => { cur = i; start(i); V.show(); } },
          h("b", null, ep ? h("i", { class: "epdot", style: { background: SW.epColor ? SW.epColor(ep) : "var(--ink)" } }) : null, pr.story.title),
          h("small", null, (pr.source === "test" ? "Office draft · " : "My folder · ") + st.nodes + " moments · " + st.choices + " choices · " + st.ends + (st.ends === 1 ? " ending" : " endings")))); });
    });
    listEl.replaceChildren(...out,
      h("div", { style: { padding: "10px 4px" } }, h("button", { class: "btn small", onclick: loadFolder, title: "Reads proposals/*.txt from your story folder" }, "Load from my story folder")),
      h("p", { class: "muted", style: { fontSize: "12px", padding: "0 6px" } }, "Office drafts, never canon. The Episodes 0–4 updates show how each moment goes in the game today, then a few directions for the new theme. Write your own as .txt in the Rolewrite format and put them in proposals/ inside your story folder."));
  }
  async function loadFolder() {
    const dir = await SW.storyFolder(true); if (!dir) return SW.toast("No story folder picked.");
    let sub; try { sub = await dir.getDirectoryHandle("proposals", { create: true }); } catch (e) { return SW.toast("Could not open proposals/ in " + dir.name); }
    let n = 0; for await (const [name, fh] of sub.entries()) { if (!/\.txt$/i.test(name) || fh.kind !== "file") continue; const text = await (await fh.getFile()).text();
      const ps = props(); const i = ps.findIndex(x => x.file === name && x.source === "folder"); const item = { file: name, source: "folder", story: SW.rw.parse(text), text };
      if (i >= 0) ps[i] = item; else ps.push(item); n++; }
    SW.toast(n ? n + " proposal" + (n > 1 ? "s" : "") + " loaded from " + dir.name + "/proposals" : "No .txt proposals in " + dir.name + "/proposals yet"); paintList();
  }
  /* every moment with choices, side by side: how it goes today and where each option leads */
  function overview(pr) {
    const st = pr.story, cards = st.order.filter(c => st.nodes[c].options.length);
    if (!cards.length) return null;
    return h("div", { class: "pover" }, h("h3", { class: "sideh", style: { margin: "0 0 10px" } }, "Every choice in this proposal"),
      h("div", { class: "pcards" }, ...cards.map(c => { const n = st.nodes[c], picked = run && run.path.find(x => x.from === c);
        return h("div", { class: "pcard" + (run && run.code === c ? " on" : ""), onclick: () => { run.code = c; run.seen.add(c); paintMap(); paintPlayer(); } },
          h("div", { class: "pct" }, h("span", { class: "chip" }, c), h("b", null, n.title)),
          n.note ? h("p", { class: "today" }, /^TODAY:/i.test(n.note) ? h("b", null, "Today: ") : null, n.note.replace(/^TODAY:\s*/i, "").slice(0, 170)) : null,
          ...n.options.map(o => h("div", { class: "pco" + (picked && picked.text === o.text ? " picked" : "") }, offDots(o.off || 0), h("span", null, o.text.length > 96 ? o.text.slice(0, 95) + "…" : o.text),
            h("button", { class: "mine", title: "Write my version: open this branch as a scene", onclick: e => { e.stopPropagation(); writeMine(pr, c, o); } }, "✎")))); })));
  }
  /* "Write my version": picking an option opens that branch as a scene in the editor */
  function writeMine(pr, code, o) {
    let lines = []; try { lines = SW.rw.run(pr.story, code, { vars: {}, mood: {}, used: {} }).lines || []; } catch (e) { }
    const story = Object.assign({}, pr.story, { file: pr.file }); const sc = SW.scene.fromProposal(story, code, o, lines);
    sc.meta.scene = SW.scenes.unique(sc.meta.title); const slug = SW.scenes.put(sc); SW.toast("Scene started from " + code + ": write your version"); SW.views.scenes.open(slug);
  }
  function paintMap() {
    const pr = props()[cur]; if (!pr) { mapEl.replaceChildren(h("div", { class: "empty" }, "No proposals yet.")); return; }
    const L = SW.rw.layout(pr.story), CW = 200, RH = 78;
    // long chains wrap into bands that fit the width, so the map never hides off to the right
    const perRow = Math.max(2, Math.floor(((mapEl.clientWidth || 900) - 70) / CW)), bands = Math.ceil(L.cols / perRow), BANDH = L.rows * RH + 46;
    const Q = {}; Object.keys(L.pos).forEach(c => { const q = L.pos[c]; Q[c] = { col: q.col % perRow, row: q.row, band: Math.floor(q.col / perRow) }; });
    const W = 60 + Math.min(L.cols, perRow) * CW, H = 90 + bands * BANDH;
    const parts = (pr.story.meta.parts || "").split(";").map(x => x.trim()).filter(Boolean).map(x => x.split("="));
    const partIdx = l => Math.max(0, parts.findIndex(p => p[0] === l)) % PART.length;
    const svg = s("svg", { width: W, height: H });
    const P = c => { const q = Q[c]; return q ? { x: 40 + q.col * CW, y: 64 + q.band * BANDH + q.row * RH } : null; };
    L.edges.forEach(e => { const a = P(e.from), b = P(e.to); if (!a || !b) return; const tk = run && run.taken.has(e.from + ">" + e.to);
      const x1 = a.x + 150, y1 = a.y + 22, x2 = b.x, y2 = b.y + 22; let d;
      if (x2 > x1 && Q[e.from].band === Q[e.to].band) d = "M" + x1 + "," + y1 + " C" + (x1 + x2) / 2 + "," + y1 + " " + (x1 + x2) / 2 + "," + y2 + " " + x2 + "," + y2;
      else if (Q[e.to].band > Q[e.from].band) { const ax = a.x + 75, bx = b.x + 75, ay = a.y + 44, by = b.y; d = "M" + ax + "," + ay + " C" + ax + "," + (ay + 50) + " " + bx + "," + (by - 50) + " " + bx + "," + by; }
      else if (Q[e.from].col === Q[e.to].col) { const bx = a.x + 150; d = "M" + bx + "," + y1 + " C" + (bx + 34) + "," + y1 + " " + (bx + 34) + "," + y2 + " " + bx + "," + y2; }
      else { const lift = Math.min(a.y, b.y) - 14; d = "M" + (a.x + 75) + "," + a.y + " C" + (a.x + 75) + "," + lift + " " + (b.x + 75) + "," + lift + " " + (b.x + 75) + "," + b.y; }
      const pa = { d, class: "pedge" + (tk ? " taken" : "") }; if (!tk) pa.style = "stroke:" + (e.kind === "opt" ? OFFC[e.off || 0] : "#6E7590"); svg.appendChild(s("path", pa)); });
    pr.story.order.forEach(c => { const n = pr.story.nodes[c], q = P(c); const end = n.body.some(b => b.t === "end");
      const g = s("g", { class: "pnode" + (run && run.code === c ? " on" : run && run.seen.has(c) ? " seen" : ""), transform: "translate(" + q.x + "," + q.y + ")", onclick: () => { run.code = c; run.seen.add(c); paintMap(); paintPlayer(); } },
        s("title", null, c + " · " + n.title + (n.note ? "\n" + n.note : "")),
        s("rect", { width: 150, height: 44, rx: end ? 22 : 12 }), s("rect", { width: 6, height: 44, rx: 3, fill: PART[partIdx(n.part)], stroke: "none" }),
        s("text", { x: 14, y: 17, class: "code" }, c + (end ? " · ending" : "")), s("text", { x: 14, y: 34 }, n.title.length > 20 ? n.title.slice(0, 19) + "…" : n.title));
      svg.appendChild(g); });
    parts.forEach((p, i) => { svg.appendChild(s("rect", { x: 40 + i * 150, y: 22, width: 10, height: 10, rx: 5, fill: PART[i % PART.length] })); svg.appendChild(s("text", { x: 56 + i * 150, y: 31, style: "font:600 12px Alegreya Sans;fill:#4D5677" }, p[0] + " · " + (p[1] || ""))); });
    mapEl.replaceChildren(h("div", { class: "legendline" }, h("b", { style: { font: "800 20px Alegreya", color: "var(--ink)" } }, pr.story.title), h("span", null, pr.story.meta.sub || ""),
      h("span", { style: { marginLeft: "auto" } }, "Options: "), ...OFF.map((t, i) => h("span", { style: { display: "inline-flex", gap: "5px", alignItems: "center" } }, h("i", { style: { width: "18px", height: "0", borderTop: "2px dashed " + OFFC[i], display: "inline-block" } }), t)),
      h("span", { style: { display: "inline-flex", gap: "5px", alignItems: "center" } }, h("i", { style: { width: "18px", height: "0", borderTop: "3px solid #B03A2E", display: "inline-block" } }), "your path")), svg, overview(pr));
  }
  function offDots(n) { return h("span", { class: "off o" + n, title: OFF[n] }, ...[0, 1, 2].map(i => h("i", { class: i < n || (n === 0 && i === 0) ? "on" : "" }))); }
  function paintPlayer() {
    const pr = props()[cur]; if (!pr || !run) { player.replaceChildren(); return; }
    const r = SW.rw.run(pr.story, run.code, run.st), node = pr.story.nodes[run.code] || { title: "?", note: "" };
    const dr = SW.rw.drift(run.path), avg = run.path.length ? dr.sum / run.path.length : 0;
    const body = h("div", { class: "body" });
    if (node.note) { const today = /^TODAY:\s*/i.test(node.note);
      body.appendChild(h("div", { class: "note" + (today ? " today" : ""), style: { marginBottom: "10px" } }, h("b", null, today ? "In the game today: " : "Director's note: "), node.note.replace(/^TODAY:\s*/i, ""))); }
    r.lines.forEach(l => { if (l.t === "say") body.appendChild(h("div", { class: "ln", style: { marginBottom: "8px" } }, SW.render.faceFor(l.who, 44, l.mood), h("div", { class: "bubble" }, h("div", { class: "who" }, l.who, l.mood ? h("i", null, "(" + l.mood + ")") : null), h("p", null, l.text))));
      else if (l.t === "sys") body.appendChild(h("div", { class: "note", style: { margin: "6px 0" } }, l.who + " · " + l.text));
      else body.appendChild(h("div", { class: "narr", style: { margin: "6px 0" } }, l.text)); });
    if (r.end) body.appendChild(h("div", { class: "ending" }, "Ending: " + r.end));
    const opts = h("div", { class: "opts" });
    if (r.options && r.options.length) r.options.forEach(o => { const ok = o.open && !o.used;
      opts.appendChild(h("div", { class: "optwrap" }, h("button", { class: "opt", disabled: !ok, onclick: () => choose(pr, o) }, h("div", { class: "row" }, offDots(o.off || 0), h("span", { class: "offlab", style: { color: OFFC[o.off || 0] } }, OFF[o.off || 0]), h("b", { style: { marginLeft: "4px" } }, o.text)), o.why ? h("div", { class: "why" }, o.why) : null),
        h("button", { class: "btn small mineb", title: "Open this branch as a scene in the editor", onclick: () => writeMine(pr, run.code, o) }, "✎ Write my version"))); });
    else if (r.jump) opts.appendChild(h("button", { class: "btn solid", onclick: () => go(r.jump, null) }, "Continue ➜"));
    else if (r.game) opts.appendChild(h("div", { class: "row", style: { display: "flex", gap: "8px" } }, h("span", { class: "muted" }, "Minigame: " + r.game.prompt), h("button", { class: "btn small", onclick: () => go(r.game.win, null) }, "Win"), h("button", { class: "btn small", onclick: () => go(r.game.lose, null) }, "Lose")));
    if (r.end || !(r.options && r.options.length) && !r.jump && !r.game) opts.appendChild(h("div", { style: { display: "flex", gap: "8px", flexWrap: "wrap" } }, h("button", { class: "btn solid", onclick: () => adopt(pr) }, "Adopt this path as a draft"), h("button", { class: "btn", onclick: () => { start(cur); paintMap(); paintPlayer(); } }, "Play again")));
    player.replaceChildren(
      h("div", { class: "head" }, h("div", { style: { display: "flex", gap: "8px", alignItems: "baseline" } }, h("span", { class: "chip" }, run.code), h("h2", { style: { fontSize: "21px" } }, node.title)),
        h("div", { class: "drift" }, h("span", null, run.path.length ? run.path.length + " choice" + (run.path.length > 1 ? "s" : "") + " made" : "No choices yet"), h("div", { class: "bar", title: "How far this path strays from the expected route" }, h("i", { style: { left: (avg / 3 * 100) + "%" } })), h("span", null, run.path.length ? (avg < .5 ? "on route" : avg < 1.5 ? "wandering" : avg < 2.5 ? "off route" : "way off") : "")),
        h("div", { style: { display: "flex", gap: "6px", marginTop: "8px" } }, h("button", { class: "btn small", disabled: !run.path.length, onclick: back }, "↶ Back"), h("button", { class: "btn small ghost", onclick: () => { start(cur); paintMap(); paintPlayer(); } }, "Restart"),
          h("button", { class: "btn small ghost", onclick: () => SW.modal(pr.story.title + " · script", pr.text, []) }, "Read the script"))),
      body, opts);
  }
  function choose(pr, o) { const before = run.path.length; run.stPrev = JSON.parse(JSON.stringify(run.st)); SW.rw.pick(run.st, run.code, o); run.path.push({ from: run.code, text: o.text, off: o.off || 0, why: o.why, set: o.set }); go(o.go, before); }
  function go(code, before) { if (!code) return; run.log.push({ code: run.code, st: JSON.stringify(before == null ? run.st : run.stPrev), path: before == null ? run.path.length : before });
    run.code = code; run.seen.add(code); retake(); paintMap(); paintPlayer(); }
  function retake() { run.taken = new Set(); const codes = run.log.map(l => l.code).concat([run.code]); for (let i = 0; i + 1 < codes.length; i++) run.taken.add(codes[i] + ">" + codes[i + 1]); }
  function back() { const last = run.log.pop(); if (!last) return; run.code = last.code; run.st = JSON.parse(last.st); run.path.length = last.path; retake(); paintMap(); paintPlayer(); }
  /* the played path as a Quest Script draft, marked Office until Nero accepts it */
  function adopt(pr) {
    const story = pr.story, st = { vars: {}, mood: {}, used: {} }, lines = [], slug = (story.title || "scene").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const date = new Date().toISOString().slice(0, 10);
    lines.push("# " + story.title + " · OFFICE DRAFT adopted from the proposal " + pr.file + " on " + date);
    lines.push("# Path: " + [story.start].concat(run.path.map(p => p.text)).join(" > "));
    lines.push("# Nothing here is canon until Nero edits and accepts it. Format: Quest Script v2 draft (settles with the scene editor).");
    lines.push("@scene " + slug); lines.push("");
    let code = story.start, guard = 0, pi = 0;
    while (code && guard++ < 200) {
      const n = story.nodes[code]; if (!n) break; const r = SW.rw.run(story, code, st);
      lines.push("# " + code + " · " + n.title + (n.note ? "  (" + n.note + ")" : ""));
      r.lines.forEach(l => lines.push(l.t === "say" ? l.who + (l.mood ? " (" + l.mood + ")" : "") + ": " + l.text : l.t === "sys" ? "-- " + l.who + " · " + l.text : "-- " + l.text));
      if (r.end) { lines.push("! end " + r.end); break; }
      if (r.jump) { code = r.jump; lines.push(""); continue; }
      const p = run.path[pi++]; if (!p) break; const o = (r.options || []).find(x => x.text === p.text); if (!o) break;
      lines.push("? " + o.text + "    # off-route " + (o.off || 0) + (o.why ? ": " + o.why : ""));
      o.set.forEach(f => lines.push("  ! switch " + f + " on"));
      SW.rw.pick(st, code, o); code = o.go; lines.push("");
    }
    const text = lines.join("\n") + "\n", path = "drafts/" + slug + "-" + date + ".qs";
    SW.modal("Adopt as an Office draft", text, [
      { label: "Copy", run: () => navigator.clipboard.writeText(text).then(() => SW.toast("Copied")) },
      { label: "Save to my story folder", solid: true, run: async ov => { try { const where = await SW.writeStoryFile(path, text); SW.toast(where === "downloaded" ? "Saved to your downloads (no story folder picked)" : "Saved: " + where); ov.classList.add("hidden"); } catch (e) { SW.toast("Could not save: " + e.message); } } }]);
  }
})();
