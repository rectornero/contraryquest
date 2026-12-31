/* RPG Weaver · Storylines (our own studio code, 31 Dec 2026; plan part 4, mockup J). Replaces the old Weave on the menu.
   The scenes you wrote, on named storylines (the STORYLINE line of a scene; none = the main story), left to right in
   story order. Ties are said in words: "after …", "if you pick …", "needs: Warm Loaf", "goes to …". Choices hang
   under their scene with the fights they lead to. Pick a scene to see what it needs, what it opens and what comes back
   later; play it in the story reader from there. Read only: change the story in Write. */
(function () {
  const SW = window.SW, S = SW.state, K = SW.kit, W = SW.wtext, { h } = SW.dom;
  const ic = n => h("i", { class: "ic", html: SW.iconSvg(n) });
  const COLORS = ["madder", "woad", "saffron", "plum", "weld"], CW = 210, X0 = 250, LH = 130, OH = 36;
  let sec, epKey = SW.store.get("weave2:ep", "P"), sel = null;

  SW.module({ name: "weave2", label: "Storylines", key: "q", icon: "threads", title: "Storylines: the scenes you wrote on named threads, ties in words", shape: "4px",
    init(s) { sec = s; sec.classList.add("wv"); SW.on(w => { if (w === "project") sel = null; }); },
    show() { paint(); } });
  SW.views.weave2 = Object.assign(SW.views.weave2 || {}, { open(k, name) { epKey = k; sel = name || null; SW.setView("weave2"); } });

  const esc = t => String(t == null ? "" : t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const cut = (t, n) => { t = String(t || ""); return t.length > n ? t.slice(0, n - 1) + "…" : t; };
  const lineName = sc => (sc.storyline || "").split(/\s+[—–]\s+/)[0].trim();
  const lineDesc = sc => { const m = (sc.storyline || "").split(/\s+[—–]\s+/); return m.length > 1 ? m.slice(1).join(" — ") : ""; };
  const EPS = () => (SW.CQ && SW.CQ.episodes) || [];
  function written(k) { const ep = SW.views.write && SW.views.write.episode ? SW.views.write.episode(k) : null;
    return ep && !(ep.scenes.length === 1 && !ep.scenes[0].place && !ep.scenes[0].body.some(b => b.text || b.t !== "act")) ? ep : null; }

  /* ---------- layout: lanes, columns, choices, ties ---------- */
  function layout(ep) {
    const scenes = ep.scenes, by = {}; scenes.forEach(s => { by[s.name.toLowerCase()] = s; });
    const lanes = []; const laneOf = sc => { const n = lineName(sc) || ""; let L = lanes.find(l => l.name === n);
      if (!L) { L = { name: n, label: n || "The main story", desc: n ? lineDesc(sc) : ep.title || "", color: COLORS[lanes.length % COLORS.length], scenes: [], opts: 0 }; lanes.push(L); }
      if (!L.desc && lineDesc(sc)) L.desc = lineDesc(sc); return L; };
    laneOf({ storyline: "" });
    const col = {}, taken = {}, items = [];
    scenes.forEach((sc, i) => { const L = laneOf(sc); const a = sc.after && by[sc.after.toLowerCase()];
      let c = a && col[a.name] != null ? col[a.name] + 1 : (i ? Math.max(...Object.values(col)) + 1 : 0);
      if (!a && L.scenes.length) c = Math.max(c, col[L.scenes[L.scenes.length - 1].name] + 1);
      while (taken[L.name + ":" + c]) c++; taken[L.name + ":" + c] = 1; col[sc.name] = c; L.scenes.push(sc);
      const ch = sc.body.find(b => b.t === "choice"); if (ch) L.opts = Math.max(L.opts, ch.options.length); });
    let y = 0; lanes.forEach(L => { L.y = y + 58; L.h = LH + L.opts * OH; y += L.h; });
    const pos = {}; lanes.forEach(L => L.scenes.forEach(sc => { pos[sc.name] = { x: X0 + col[sc.name] * CW + CW / 2, y: L.y, L }; }));
    /* items: who gives what, and who needs it later */
    const gives = {}, needs = [];
    scenes.forEach(sc => W.walk(sc.body, b => { if (b.t === "give" && b.what) (gives[b.what.toLowerCase()] = gives[b.what.toLowerCase()] || []).push(sc);
      if (b.t === "take" && b.what) needs.push({ sc, item: b.what }); }));
    needs.forEach(n => { const g = (gives[n.item.toLowerCase()] || []).find(s => s !== n.sc); if (g) items.push({ from: g, to: n.sc, item: n.item }); });
    const maxCol = Math.max(0, ...Object.values(col));
    return { lanes, pos, col, by, items, width: X0 + (maxCol + 1) * CW + 160, height: y + 20 };
  }

  function svg(ep, Lo) {
    const out = [], labels = [], P = Lo.pos, curve = (a, b, cls, label, color, at) => {
      at = at == null ? .5 : at; const my = (a.y + b.y) / 2, d = "M" + a.x + "," + a.y + " C" + a.x + "," + my + " " + b.x + "," + my + " " + b.x + "," + b.y;
      out.push('<path class="tie ' + cls + '" d="' + d + '" style="stroke:var(--' + color + ')"/>');
      if (label) { const t = at, u = 1 - t, lx = u * u * u * a.x + 3 * u * u * t * a.x + 3 * u * t * t * b.x + t * t * t * b.x, ly = u * u * u * a.y + 3 * u * t * my + t * t * t * b.y; labels.push('<g class="tl"><rect x="' + (lx - label.length * 3.4 - 8) + '" y="' + (ly - 11) + '" width="' + (label.length * 6.8 + 16) + '" height="22" rx="3" style="stroke:var(--' + color + ')"/><text x="' + lx + '" y="' + (ly + 4) + '" style="fill:var(--' + color + ')">' + esc(label) + "</text></g>"); } };
    /* lane rails and main lines */
    Lo.lanes.forEach(L => { const xs = L.scenes.map(s => P[s.name].x); if (xs.length > 1) out.push('<line class="rail" x1="' + Math.min(...xs) + '" x2="' + Math.max(...xs) + '" y1="' + L.y + '" y2="' + L.y + '" style="stroke:var(--' + L.color + ')"/>'); });
    /* ties between lanes: after */
    ep.scenes.forEach(sc => { const a = sc.after && Lo.by[sc.after.toLowerCase()]; if (!a || !P[a.name]) return; const A = P[a.name], B = P[sc.name];
      if (A.L !== B.L && !Lo.items.some(i => i.from === a && i.to === sc)) curve({ x: A.x, y: A.y + 12 }, { x: B.x, y: B.y - 12 }, "after", Lo.col[sc.name] - Lo.col[a.name] > 1 ? "after " + cut(a.name, 20) : "", B.L.color); });
    /* gos at the top level that don't just lead to the next scene */
    ep.scenes.forEach(sc => sc.body.forEach(b => { if (b.t !== "go" || !b.to) return; const t = Lo.by[b.to.toLowerCase()]; if (!t || !P[t.name]) return; const A = P[sc.name], B = P[t.name];
      if (A.L === B.L && Lo.col[t.name] === Lo.col[sc.name] + 1) return; curve({ x: A.x, y: A.y + 12 }, { x: B.x, y: B.y + (B.y > A.y ? -12 : 12) }, "go", "goes to " + cut(t.name, 18), A.L.color, .7); }));
    Lo.items.forEach(it => curve(P[it.from.name], P[it.to.name], "item", "needs: " + cut(it.item, 18), "saffron", .35));
    /* choices under their scene */
    ep.scenes.forEach(sc => { const ch = sc.body.find(b => b.t === "choice"); if (!ch) return; const A = P[sc.name];
      ch.options.forEach((o, k) => { const ox = A.x + 26, oy = A.y + 58 + k * OH, key = String.fromCharCode(65 + k);
        out.push('<path class="tie opt" d="M' + A.x + "," + (A.y + 12) + " C" + A.x + "," + oy + " " + A.x + "," + oy + " " + (ox - 8) + "," + oy + '" style="stroke:var(--' + A.L.color + ')"/>');
        out.push('<g class="onode" data-scene="' + esc(sc.name) + '"><circle cx="' + ox + '" cy="' + oy + '" r="7" style="fill:var(--paper);stroke:var(--' + A.L.color + ')"/><text class="ol" x="' + (ox + 14) + '" y="' + (oy + 5) + '">' + key + ") " + esc(cut(o.label, 26)) + "</text></g>");
        let f = null, g = null; W.walk(o.body, b => { if (!f && b.t === "fight") f = b; if (!g && b.t === "go") g = b; });
        const gt = g && g.to && Lo.by[g.to.toLowerCase()], same = gt && P[gt.name] && P[gt.name].L === A.L;
        if (same) out.push('<text class="og" x="' + (ox + 14 + Math.min(26, o.label.length + 3) * 7.2 + 6) + '" y="' + (oy + 5) + '">→ ' + esc(cut(g.to, 22)) + "</text>");
        if (f) { const fx = ox + 14 + Math.min(26, o.label.length + 3) * 7.2 + 18; out.push('<g class="fnode" data-scene="' + esc(sc.name) + '" data-fight="1"><rect x="' + (fx - 8) + '" y="' + (oy - 8) + '" width="16" height="16" transform="rotate(45 ' + fx + " " + oy + ')"/><text x="' + (fx + 16) + '" y="' + (oy + 5) + '">' + esc(f.foe + (f.count > 1 ? " ×" + f.count : "")) + (f.feel ? " · " + esc(f.feel) : "") + "</text></g>"); }
        if (gt && !same && P[gt.name]) { const B = P[gt.name]; curve({ x: ox, y: oy + 6 }, { x: B.x, y: B.y + 12 }, "go", "if " + key + ": goes to " + cut(g.to, 14), A.L.color); }
      }); });
    out.push(...labels);
    /* scene nodes */
    Lo.lanes.forEach(L => L.scenes.forEach(sc => { const A = P[sc.name], st = W.stats(sc), draft = st.drafts || !st.lines, on = sel === sc.name;
      out.push('<g class="snode' + (on ? " on" : "") + (draft ? " draft" : "") + '" data-scene="' + esc(sc.name) + '">' + (on ? '<circle cx="' + A.x + '" cy="' + A.y + '" r="19" class="ring"/>' : "") +
        '<circle cx="' + A.x + '" cy="' + A.y + '" r="12" style="fill:' + (draft ? "var(--paper)" : "var(--" + L.color + ")") + ";stroke:var(--" + L.color + ')"/>' +
        '<text class="sn" x="' + A.x + '" y="' + (A.y - 22) + '">' + esc(cut(sc.name, 24)) + '</text><text class="sp" x="' + A.x + '" y="' + (A.y + 32) + '">' + esc(cut(W.placeOf(sc.place).map || "no place yet", 26)) + (draft ? " · drafts" : "") + "</text></g>"); }));
    return '<svg class="wv-svg" width="' + Lo.width + '" height="' + Lo.height + '" viewBox="0 0 ' + Lo.width + " " + Lo.height + '">' + out.join("") + "</svg>";
  }

  /* ---------- screen ---------- */
  function paint() {
    const p = S.project; if (!p || !sec) return; const ep = written(epKey);
    const Lo = ep ? layout(ep) : null;
    if (ep && (!sel || !ep.scenes.some(s => s.name === sel))) sel = ep.scenes[0] ? ep.scenes[0].name : null;
    const canvas = h("div", { class: "wv-canvas" });
    if (Lo) { canvas.innerHTML = svg(ep, Lo);
      canvas.querySelectorAll("[data-scene]").forEach(g => { g.addEventListener("click", () => { sel = g.dataset.scene; paint(); });
        g.addEventListener("dblclick", () => { if (SW.views.reader && SW.views.reader.playScene) { SW.setView("reader"); SW.views.reader.playScene(epKey, g.dataset.scene); } }); }); }
    const lanes = Lo ? h("div", { class: "wv-lanes" }, ...Lo.lanes.map(L => h("div", { class: "ln c-" + L.color, style: { top: (L.y - 26) + "px" } }, h("b", null, L.label), h("small", null, L.desc || (L.name ? "" : "")), h("small", { class: "n" }, L.scenes.length + (L.scenes.length === 1 ? " scene" : " scenes"))))) : null;
    const nScenes = ep ? ep.scenes.length : 0;
    sec.replaceChildren(
      h("div", { class: "wv-main" },
        h("div", { class: "wv-left" },
          h("div", { class: "wv-top" }, h("h1", null, "Storylines"), h("span", { class: "muted" }, ep ? epName() + " · " + nScenes + " scenes on " + Lo.lanes.filter(l => l.scenes.length).length + " storylines" : ""),
            h("div", { class: "wv-eps" }, ...EPS().map(e => h("button", { class: e.key === epKey ? "on" : "", onclick: () => { epKey = e.key; SW.store.set("weave2:ep", epKey); sel = null; paint(); } }, e.name.replace("Episode ", "Ep "))))),
          ep ? h("div", { class: "wv-scroll" }, h("div", { class: "wv-board", style: { width: Lo.width + "px", height: Lo.height + "px" } }, lanes, canvas))
            : h("div", { class: "wv-empty" }, h("h3", null, "Nothing written for " + epName() + " yet"), h("p", null, "Scenes you write in Write show up here on their storylines. Give a scene a storyline with a line like “STORYLINE: Marco — help him or not”, or the “line” box at the top of the scene."),
              h("button", { class: "btn small solid", onclick: () => { SW.views.write.openScene(epKey, ""); } }, ic("write"), "Write " + epName()))),
        side(ep, Lo)),
      bottom());
  }
  function epName() { const e = EPS().find(x => x.key === epKey); return e ? e.name : "this episode"; }

  function side(ep, Lo) {
    const sc = ep && sel && ep.scenes.find(s => s.name === sel); if (!sc) return h("aside", { class: "wv-side" }, h("p", { class: "muted" }, "Pick a scene."));
    const L = Lo.pos[sc.name].L, first = sc.body.find(b => b.t === "say" && b.text && b.text !== "...");
    const opens = [], later = [], gets = [];
    const ch = sc.body.find(b => b.t === "choice");
    if (ch) ch.options.forEach((o, k) => { let f = null, g = null; W.walk(o.body, b => { if (!f && b.t === "fight") f = b; if (!g && b.t === "go") g = b; });
      opens.push(String.fromCharCode(65 + k) + ") " + o.label + (f ? " → fight " + f.foe : "") + (g ? " → " + g.to : "")); });
    sc.body.forEach(b => { if (b.t === "go" && b.to) opens.push("→ " + b.to); });
    ep.scenes.filter(s => s.after && s.after.toLowerCase() === sc.name.toLowerCase()).forEach(s => opens.push(s.name + (lineName(s) ? " (" + lineName(s) + ")" : "")));
    W.walk(sc.body, b => { if (b.t === "give" && b.what) gets.push(b.what); });
    Lo.items.filter(i => i.from === sc).forEach(i => later.push("“" + i.item + "” is needed in " + i.to.name));
    sc.body.forEach(b => { if (b.t === "note" && /later|comes back|remember|episode/i.test(b.text)) later.push(b.text); });
    const needs = [sc.after ? "comes after " + sc.after : "the start of " + epName()].concat(Lo.items.filter(i => i.to === sc).map(i => "needs " + i.item + " (from " + i.from.name + ")"));
    const mp = K.mapByName(W.placeOf(sc.place).map);
    const box = (title, list, color) => list.length ? h("div", { class: "sb" }, h("div", { class: "sh" }, title), ...list.map(t => h("div", { class: "it" }, h("span", { class: "dot", style: { background: "var(--" + (color || L.color) + ")" } }), t))) : null;
    return h("aside", { class: "wv-side" },
      h("div", { class: "sh" }, "Scene"), h("h2", null, sc.name),
      h("p", { class: "muted" }, [sc.place || "no place yet", L.label].join(" · ")),
      first ? h("div", { class: "q" }, K.avatar(first.who, first.mood || "", 52), h("span", null, "“" + first.text + "”")) : null,
      box("Needs before it", needs), box("Opens", opens), box("Gets", gets, "saffron"), box("Remembered later", later, "woad"),
      h("div", { class: "grow" }),
      h("div", { class: "acts" },
        h("button", { class: "btn solid", onclick: () => { SW.setView("reader"); SW.views.reader.playScene(epKey, sc.name); } }, ic("play"), "Play from here"),
        h("button", { class: "btn", onclick: () => SW.views.write.openScene(epKey, sc.name) }, ic("write"), "Write"),
        mp ? h("button", { class: "btn ghost", onclick: () => { SW.setView("reader"); SW.views.reader.visit(mp.id); } }, ic("place"), "On the map") : null));
  }
  function bottom() {
    return h("div", { class: "wv-bottom" }, h("span", { class: "sh" }, "The whole game"), h("span", { class: "muted small" }, "click an episode to see its storylines"),
      h("div", { class: "cards" }, ...EPS().map(e => { const ep = written(e.key), n = ep ? ep.scenes.length : 0;
        return h("button", { class: "card2 c-" + e.color + (e.key === epKey ? " on" : "") + (n ? "" : " empty"), onclick: () => { epKey = e.key; SW.store.set("weave2:ep", epKey); sel = null; paint(); } },
          h("b", null, e.name), h("small", null, n ? n + " scenes written" : "not written yet")); })));
  }
})();
