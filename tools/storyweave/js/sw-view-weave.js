/* TZERØ StoryWeave · Weave view (our own studio code, 30 Dec 2026).
   Story steps run left to right, maps are lanes, every story page is a bead, and threads join the page that moves the
   story to a step with the pages that wake up at it. Pick a flag to see its own thread from where it is set to where
   it is checked. */
(function () {
  const SW = window.SW, { $, $$, h } = SW.dom, S = SW.state;
  const V = SW.views.weave = {};
  const NS = "http://www.w3.org/2000/svg";
  const s = (tag, attrs, ...kids) => { const el = document.createElementNS(NS, tag); for (const k in attrs || {}) { if (k.startsWith("on")) el.addEventListener(k.slice(2), attrs[k]); else el.setAttribute(k, attrs[k]); } kids.flat().forEach(c => c != null && el.appendChild(typeof c === "object" ? c : document.createTextNode(c))); return el; };
  let root, wrap, strip, side, model = null, selBead = null, hlSwitch = null, flagQ = "";
  const COLW = 168, GUT = 210, BEADH = 30, BEADW = 150, HEAD = 56;

  V.init = function () {
    root = $("#v-weave");
    root.append(h("div", { class: "weave-main" }, wrap = h("div", { class: "weave-wrap" }), strip = h("div", { class: "weave-strip" })), side = h("aside", { class: "card weave-side" }));
    SW.on(what => { if (what === "project") { model = null; selBead = null; hlSwitch = null; } if (what === "step" && model && S.view === "weave") { paintNow(); paintStrip(); if (!selBead) paintSide(); } });
  };
  V.show = function () { if (!model) build(); paint(); paintSide(); paintStrip(); scrollToNow(); };
  /* what happens at the step on the slider: every page that wakes there, read at a glance */
  function paintStrip() {
    if (!model) return; const m = model, i = m.colOf(S.step), c = m.cols[i], ep = SW.epForStep(c);
    const here = m.beads.filter(b => b.col === i).sort((a, b) => a.map.id - b.map.id || a.ev.id - b.ev.id);
    const setter = S.project.ix.stepSets.find(x => x.to === c), next = m.cols[i + 1], prev = m.cols[i - 1];
    strip.replaceChildren(h("div", { class: "wsh" }, h("span", { class: "dot c-" + (ep ? ep.color : "none"), style: { width: "12px", height: "12px" } }),
        h("b", null, i === 0 ? "At the start" : "At step " + c), h("span", { class: "muted" }, (setter ? "after " + setter.eventName + " · " : "") + here.length + " page" + (here.length === 1 ? "" : "s") + " wake here"),
        h("span", { style: { marginLeft: "auto", display: "flex", gap: "6px" } },
          prev != null ? h("button", { class: "btn small", onclick: () => SW.setStep(prev) }, "◀ step " + prev) : null,
          next != null ? h("button", { class: "btn small", onclick: () => SW.setStep(next) }, "step " + next + " ▶") : null)),
      h("div", { class: "wcards" }, ...(here.length ? here.map(b => { const says = b.page.steps.filter(x => x.t === "say" || x.t === "narr").slice(0, 3);
        return h("div", { class: "wcard" + (selBead === b ? " sel" : ""), onclick: () => { selBead = b; hlSwitch = null; paint(); paintSide(); scrollTo(b); } },
          h("div", { class: "wct" }, SW.render.sprite(b.ev, b.page, 30), h("div", null, h("b", null, b.ev.name), h("small", null, b.map.name + " · page " + b.page.index)),
            b.page.acc.sets.some(x => x.kind === "step") ? h("span", { class: "w", style: { color: "#D99A1E" } }, "★") : null),
          ...says.map(x => h("p", null, x.t === "say" ? h("b", null, (x.who || "…") + ": ") : null, (x.lines ? x.lines.join(" ") : x.text).slice(0, 120)))); })
        : [h("div", { class: "muted" }, "Nothing new wakes at this step.")])));
  }
  V.highlightSwitch = function (id) { if (!model) build(); hlSwitch = id; selBead = null; paint(); paintSide(); const b = model.beads.find(b => b.page.acc.sets.some(x => x.kind === "switch" && x.id === id)); if (b) scrollTo(b); };

  function build() {
    const p = S.project, ix = p.ix, cols = [0].concat(ix.steps.filter(v => v > 0)), colOf = v => { let i = 0; cols.forEach((c, j) => { if (v >= c) i = j; }); return i; };
    const beads = [], key = {};
    p.maps.forEach(m => m.events.forEach(ev => ev.pages.forEach(pg => {
      const need = (pg.conds.find(c => c.kind === "step") || {}).value;
      const setsStep = pg.acc.sets.some(x => x.kind === "step" && x.value != null);
      const sw = pg.acc.sets.some(x => x.kind === "switch") || pg.acc.reads.some(x => x.kind === "switch");
      if (need == null && !setsStep && !(sw && ev.kind === "story")) return;
      const b = { id: m.id + ":" + ev.id + ":" + pg.index, map: m, ev, page: pg, col: colOf(need || 0), need: need || 0 };
      beads.push(b); key[b.id] = b;
    })));
    const laneIds = p.tree.map(t => t.id).filter(id => beads.some(b => b.map.id === id));
    const lanes = laneIds.map(id => ({ map: p.byId[id], cells: {} }));
    const laneOf = {}; lanes.forEach((l, i) => { laneOf[l.map.id] = i; });
    beads.forEach(b => { const l = lanes[laneOf[b.map.id]]; (l.cells[b.col] = l.cells[b.col] || []).push(b); });
    let y = HEAD + 10; lanes.forEach(l => { const depth = Math.max(1, ...Object.values(l.cells).map(c => c.length)); l.y = y; l.h = depth * (BEADH + 6) + 18; y += l.h;
      Object.values(l.cells).forEach(c => c.forEach((b, i) => { b.x = GUT + b.col * COLW + (COLW - BEADW) / 2; b.y = l.y + 10 + i * (BEADH + 6); })); });
    const threads = ix.spine.map(t => ({ from: key[t.from.mapId + ":" + t.from.eventId + ":" + t.from.page], to: key[t.to.mapId + ":" + t.to.eventId + ":" + t.to.page], step: t.step })).filter(t => t.from && t.to);
    model = { cols, colOf, beads, lanes, threads, W: GUT + cols.length * COLW + 40, H: y + 30 };
  }
  function curve(a, b) { const x1 = a.x + BEADW, y1 = a.y + BEADH / 2, x2 = b.x, y2 = b.y + BEADH / 2;
    if (x2 > x1 + 10) { const mx = (x1 + x2) / 2; return "M" + x1 + "," + y1 + " C" + mx + "," + y1 + " " + mx + "," + y2 + " " + x2 + "," + y2; }
    const bx = a.x + BEADW / 2, by = a.y + BEADH, cx = b.x + BEADW / 2, cy = b.y; return "M" + bx + "," + by + " C" + bx + "," + (by + 40) + " " + cx + "," + (cy - 40) + " " + cx + "," + cy; }
  function paint() {
    if (!model) return; const m = model, p = S.project;
    const svg = s("svg", { width: m.W, height: m.H, viewBox: "0 0 " + m.W + " " + m.H });
    // episode bands + column heads
    m.cols.forEach((c, i) => { const ep = SW.epForStep(c); const x = GUT + i * COLW;
      svg.appendChild(s("rect", { x, y: 0, width: COLW, height: m.H, fill: i % 2 ? "rgba(35,48,90,.025)" : "transparent" }));
      svg.appendChild(s("rect", { x: x + 2, y: 8, width: COLW - 4, height: 6, rx: 3, fill: ep ? SW.colors[ep.color] : SW.colors.none, opacity: .8 }));
      svg.appendChild(s("text", { x: x + COLW / 2, y: 34, "text-anchor": "middle", class: "wv-col" }, i === 0 ? "start" : "step " + c));
      const setter = p.ix.stepSets.find(x => x.to === c); if (setter) svg.appendChild(s("text", { x: x + COLW / 2, y: 48, "text-anchor": "middle", class: "wv-sub" }, "after " + trim(setter.eventName, 20))); });
    // lanes
    m.lanes.forEach((l, i) => { const ep = SW.epOf(l.map.events.find(e => e.episode) ? l.map.events.find(e => e.episode).episode : "");
      svg.appendChild(s("line", { x1: 0, x2: m.W, y1: l.y, y2: l.y, stroke: "#DCCFB3", "stroke-dasharray": "4 4" }));
      svg.appendChild(s("rect", { x: 12, y: l.y + 12, width: 4, height: 30, rx: 2, fill: ep ? SW.colors[ep.color] : SW.colors.none }));
      const t = s("text", { x: 24, y: l.y + 26, class: "wv-lane", style: "cursor:pointer" }, trim(l.map.name, 22)); t.addEventListener("click", () => SW.go({ mapId: l.map.id })); svg.appendChild(t);
      svg.appendChild(s("text", { x: 24, y: l.y + 42, class: "wv-sub" }, Object.values(l.cells).reduce((n, c) => n + c.length, 0) + " story pages")); });
    // threads
    const swSet = hlSwitch != null ? beadsFor(hlSwitch, "set") : null, swRead = hlSwitch != null ? beadsFor(hlSwitch, "read") : null;
    const g = s("g");
    m.threads.forEach(t => { const on = selBead && (t.from === selBead || t.to === selBead); const ep = SW.epForStep(t.step);
      g.appendChild(s("path", { d: curve(t.from, t.to), class: "thread" + (on ? " hl" : (selBead || hlSwitch != null) ? " fade" : ""), stroke: ep ? SW.colors[ep.color] : SW.colors.none })); });
    if (swSet) swSet.forEach(a => swRead.forEach(b => { if (a !== b) g.appendChild(s("path", { d: curve(a, b), class: "thread hl", stroke: SW.colors.woad, "stroke-dasharray": "7 5" })); }));
    svg.appendChild(g);
    // beads
    m.beads.forEach(b => { const ep = SW.epOf(b.ev.episode); const inSw = swSet && (swSet.includes(b) || swRead.includes(b));
      const fade = (hlSwitch != null && !inSw) || (selBead && selBead !== b && !m.threads.some(t => (t.from === selBead && t.to === b) || (t.to === selBead && t.from === b)));
      const el = s("g", { class: "bead" + (selBead === b ? " sel" : "") + (fade ? " fade" : ""), transform: "translate(" + b.x + "," + b.y + ")", onclick: () => { selBead = selBead === b ? null : b; hlSwitch = null; paint(); paintSide(); } },
        s("title", null, b.ev.name + " · " + b.map.name + " · page " + b.page.index + (b.page.firstLine ? "\n“" + b.page.firstLine.slice(0, 120) + "”" : "")),
        s("rect", { width: BEADW, height: BEADH, rx: 15 }),
        s("rect", { x: 0, y: 0, width: 8, height: BEADH, rx: 4, fill: ep ? SW.colors[ep.color] : SW.colors.none, stroke: "none" }),
        s("text", { x: 16, y: 19 }, trim(b.ev.name, 15) + (b.ev.pages.length > 1 ? " ·" + b.page.index : "")));
      if (b.page.acc.sets.some(x => x.kind === "step")) el.appendChild(s("text", { x: BEADW - 14, y: 19, style: "fill:#D99A1E;font-weight:700" }, "★"));
      if (b.page.acc.sets.some(x => x.kind === "switch")) el.appendChild(s("text", { x: BEADW - 28, y: 19, style: "fill:#3D6FA8" }, "⚑"));
      svg.appendChild(el); });
    svg.appendChild(s("g", { id: "wv-now" }));
    wrap.replaceChildren(svg); paintNow();
  }
  function paintNow() { const g = $("#wv-now", wrap); if (!g) return; const m = model; g.replaceChildren();
    const i = m.colOf(S.step), x = GUT + i * COLW + COLW - 6;
    g.appendChild(s("line", { x1: x, x2: x, y1: 18, y2: m.H, stroke: "#D99A1E", "stroke-width": 3, opacity: .9 }));
    const lab = "now · step " + S.step; g.appendChild(s("rect", { x: x - 2, y: 2, width: lab.length * 6.6 + 14, height: 18, rx: 9, fill: "#D99A1E" }));
    g.appendChild(s("text", { x: x + 5, y: 15, style: "font:700 12px Alegreya Sans;fill:#1C2647" }, lab)); }
  function beadsFor(id, kind) { return model.beads.filter(b => kind === "set" ? b.page.acc.sets.some(x => x.kind === "switch" && x.id === id) : b.page.acc.reads.some(x => x.kind === "switch" && x.id === id)); }
  function trim(t, n) { t = String(t || ""); return t.length > n ? t.slice(0, n - 1) + "…" : t; }
  function scrollTo(b) { wrap.scrollTo({ left: Math.max(0, b.x - wrap.clientWidth / 2), top: Math.max(0, b.y - wrap.clientHeight / 2), behavior: "smooth" }); }
  function scrollToNow() { if (!model) return; const x = GUT + model.colOf(S.step) * COLW; if (x > wrap.clientWidth - 100) wrap.scrollLeft = x - wrap.clientWidth / 2; }

  function paintSide() {
    const p = S.project; if (!p) return;
    if (selBead) { const b = selBead;
      side.replaceChildren(h("div", { class: "top" }, SW.render.sprite(b.ev, b.page, 52), h("div", null, h("h2", null, b.ev.name), h("div", { class: "meta" }, b.map.name + " · page " + b.page.index + (b.need ? " · from step " + b.need : ""))),
        h("button", { class: "x", onclick: () => { selBead = null; paint(); paintSide(); } }, "×")),
        h("div", { class: "body" }, h("div", { class: "conds" }, h("span", null, "When:"), ...SW.render.condChips(b.page)), SW.render.script(b.page, { skipMoves: true }),
          h("div", { class: "links" }, h("div", { class: "row" }, h("button", { class: "btn solid small", onclick: () => SW.go({ mapId: b.map.id, eventId: b.ev.id, page: b.page.index }) }, "Open on the map"), b.need ? h("button", { class: "btn small", onclick: () => SW.setStep(b.need) }, "Slide to step " + b.need) : null))));
      return; }
    const flags = Object.values(p.ix.switches).filter(x => !flagQ || x.name.toLowerCase().includes(flagQ)).sort((a, b) => a.id - b.id);
    side.replaceChildren(h("div", { class: "top" }, h("div", { style: { flex: 1 } }, h("h2", null, "The weave"), h("div", { class: "meta" }, model.beads.length + " story pages on " + model.lanes.length + " maps · " + model.threads.length + " step threads"))),
      h("div", { class: "body", style: { borderTop: 0 } },
        h("p", { class: "muted", style: { marginTop: 0 } }, "Each thread joins the page that moves the story to a step (★) with the pages that wake up at that step. Click a bead to follow its threads. Pick a flag (⚑) to see where it is turned on and where it is checked."),
        hlSwitch != null ? h("div", { class: "row", style: { display: "flex", gap: "8px", alignItems: "center", margin: "8px 0" } }, h("span", { class: "chip switch" }, "⚑ " + (p.ix.switches[hlSwitch] || { name: "switch " + hlSwitch }).name), h("button", { class: "btn small ghost", onclick: () => { hlSwitch = null; paint(); paintSide(); } }, "Clear")) : null,
        h("input", { class: "field", placeholder: "Find a flag", value: flagQ, style: { width: "100%", margin: "6px 0 8px" }, oninput: e => { flagQ = e.target.value.toLowerCase(); paintSide(); const i = side.querySelector("input"); i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }),
        ...flags.map(f => h("div", { class: "nrow", style: hlSwitch === f.id ? { background: "#E6EEF7" } : null, onclick: () => V.highlightSwitch(f.id) },
          h("span", { style: { color: "#3D6FA8" } }, "⚑"), h("span", null, f.name), h("span", { class: "w" }, f.set.length + " on · " + f.read.length + " checks"))),
        h("h3", { class: "sideh" }, "Story steps"),
        ...model.cols.map((c, i) => { const st = p.ix.stepSets.find(x => x.to === c), n = model.beads.filter(b => b.col === i).length, ep = SW.epForStep(c), on = model.colOf(S.step) === i;
          return h("div", { class: "nrow" + (on ? " on" : ""), onclick: () => SW.setStep(c) }, h("span", { class: "dot c-" + (ep ? ep.color : "none") }), h("b", null, i === 0 ? "start" : "step " + c),
            h("span", { class: "muted" }, st ? "after " + trim(st.eventName, 22) : ""), h("span", { class: "w" }, n + " page" + (n === 1 ? "" : "s"))); })));
  }
})();
