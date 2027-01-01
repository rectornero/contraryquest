/* TZERØ StoryWeave · Story in order (our own studio code, 30 Dec 2026).
   Every story page in the order the story steps wake them, read like a script. The current step is marked. */
(function () {
  const SW = window.SW, { $, h } = SW.dom, S = SW.state;
  const V = SW.views.story = {};
  let root, body, rail, withTalk = SW.store.get("story:talk", false), open = {};
  V.init = function () { root = $("#v-story"); root.append(h("div", { class: "storywrap" }, body = h("div", { class: "storylist" }), rail = h("aside", { class: "storyrail" }))); SW.on(w => { if (w === "step" && S.view === "story") paint(true); if (w === "project") open = {}; }); };
  V.show = function () { paint(true); };
  function beats() {
    const p = S.project, rows = [];
    p.maps.forEach(m => m.events.forEach(ev => { if (!(ev.kind === "story" || (withTalk && ev.kind === "gab"))) return;
      ev.pages.forEach(pg => { if (!pg.lineCount && !pg.acc.sets.length) return; const need = (pg.conds.find(c => c.kind === "step") || {}).value; rows.push({ m, ev, pg, need: need == null ? -1 : need }); }); }));
    rows.sort((a, b) => a.need - b.need || a.m.id - b.m.id || a.ev.id - b.ev.id || a.pg.index - b.pg.index);
    return rows;
  }
  function paintRail(rows) {
    const eps = {}; rows.forEach(r => { const ep = r.need >= 0 ? SW.epForStep(r.need) : null; const k = ep ? ep.key : "none";
      const e = eps[k] = eps[k] || { ep, pages: 0, lines: 0, steps: new Set() }; e.pages++; e.lines += r.pg.lineCount || 0; if (r.need >= 0) e.steps.add(r.need); });
    const steps = [...new Set(rows.filter(r => r.need >= 0).map(r => r.need))];
    rail.replaceChildren(
      h("div", { class: "panel nbox" }, h("h3", null, "Chapters"),
        ...Object.keys(eps).map(k => { const e = eps[k];
          return h("div", { class: "nrow", onclick: () => { const el = document.getElementById("chap-" + k); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); } },
            h("span", { class: "dot c-" + (e.ep ? e.ep.color : "none"), style: { width: "12px", height: "12px" } }), h("b", null, e.ep ? e.ep.name : "Any time"),
            h("span", { class: "w" }, e.pages + " pages · " + e.lines + " lines")); })),
      h("div", { class: "panel nbox" }, h("h3", null, "Show"),
        h("label", { class: "nrow" }, h("input", { type: "checkbox", checked: withTalk, onchange: e => { withTalk = e.target.checked; SW.store.set("story:talk", withTalk); paint(); } }), "Include townsfolk talk"),
        h("div", { style: { display: "flex", gap: "6px", flexWrap: "wrap", marginTop: "6px" } },
          h("button", { class: "btn small", onclick: () => { rows.forEach(r => { open[key(r)] = true; }); paint(); } }, "Open all"), h("button", { class: "btn small", onclick: () => { open = {}; paint(); } }, "Close all")),
        h("button", { class: "btn small solid", style: { marginTop: "10px", width: "100%" }, onclick: saveText, title: "One Markdown file per episode in today/ inside your story folder. It stays on your PC." }, "Save the story as text"),
        h("p", { class: "why" }, "One file per episode in today/ in your story folder, to read beside the proposals.")),
      h("div", { class: "panel nbox steps" }, h("h3", null, "Steps", h("span", { class: "ncount" }, steps.length)),
        h("div", { class: "stepgrid" }, ...steps.map(v => h("button", { class: "stp" + (v <= S.step && !steps.some(x => x > v && x <= S.step) ? " now" : ""), title: "Slide to step " + v, onclick: () => SW.setStep(v) }, String(v))))));
  }
  async function saveText() {
    const date = new Date().toISOString().slice(0, 10), parts = SW.mv.storyText(S.project.maps, { talk: withTalk, date });
    if (!parts.length) return SW.toast("No story pages to save.");
    try { let where = ""; for (const p of parts) where = await SW.writeStoryFile("today/" + p.key + "-" + p.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") + ".md", p.text);
      SW.toast(where === "downloaded" ? parts.length + " files saved to your downloads" : parts.length + " episode files saved in " + where.split("/")[0] + "/today"); }
    catch (e) { SW.toast("Could not save: " + e.message); }
  }
  function paint(scroll) {
    const p = S.project; if (!p) return; const rows = beats(); const out = [];
    out.push(h("div", { style: { display: "flex", gap: "12px", alignItems: "baseline", flexWrap: "wrap" } }, h("h1", { style: { fontSize: "30px" } }, "The story in order"),
      h("span", { class: "muted" }, rows.length + " pages, sorted by the step that wakes them")));
    paintRail(rows);
    let lastEp = null, lastNeed = null, nowEl = null;
    rows.forEach(r => {
      const ep = r.need >= 0 ? SW.epForStep(r.need) : null; const ek = ep ? ep.key : "none";
      if (ek !== lastEp) { out.push(h("div", { class: "chap", id: "chap-" + ek }, h("span", { class: "dot c-" + (ep ? ep.color : "none"), style: { width: "14px", height: "14px" } }), h("h2", null, ep ? ep.name : "Any time (no step condition)"))); lastEp = ek; }
      const k = key(r), isNow = r.need >= 0 && r.need <= S.step && !rows.some(x => x.need > r.need && x.need <= S.step);
      const says = r.pg.steps.filter(x => x.t === "say").slice(0, 2);
      const el = h("div", { class: "sbeat" + (open[k] ? "" : " collapsed") },
        h("div", { class: "st" + (isNow ? " now" : "") }, r.need !== lastNeed ? (r.need >= 0 ? "step " + r.need : "—") : "", isNow && r.need !== lastNeed ? h("div", null, "◀ now") : null),
        h("div", null,
          h("h3", null, SW.render.sprite(r.ev, r.pg, 28), h("span", { style: { cursor: "pointer" }, onclick: () => { open[k] = !open[k]; paint(); } }, r.ev.name), h("span", { class: "muted", style: { fontWeight: 400, fontSize: "14px" } }, r.m.name + (r.ev.pages.length > 1 ? " · page " + r.pg.index : "")),
            h("button", { class: "btn small ghost", onclick: () => SW.go({ mapId: r.m.id, eventId: r.ev.id, page: r.pg.index }) }, "on the map ➜"),
            r.need >= 0 ? h("button", { class: "btn small ghost", onclick: () => SW.setStep(r.need) }, "slide here") : null),
          !open[k] ? h("div", { class: "muted", style: { cursor: "pointer", marginTop: "2px" }, onclick: () => { open[k] = true; paint(); } }, says.map(x => (x.who ? x.who + ": " : "") + x.lines.join(" ")).join("  ·  ").slice(0, 220) || "(no lines)") : null,
          h("div", { class: "lines" }, open[k] ? SW.render.script(r.pg, { skipMoves: true, face: 40 }) : null)));
      if (isNow && r.need !== lastNeed) nowEl = el;
      lastNeed = r.need; out.push(el);
    });
    if (!rows.length) out.push(h("div", { class: "empty" }, "No story pages found yet."));
    body.replaceChildren(...out);
    if (scroll && nowEl) nowEl.scrollIntoView({ block: "center" });
  }
  const key = r => r.m.id + ":" + r.ev.id + ":" + r.pg.index;
})();
