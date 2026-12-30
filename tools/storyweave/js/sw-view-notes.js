/* TZERØ StoryWeave · Notes (our own studio code, 30 Dec 2026).
   Gentle notes about loose threads across the project, plus every note Nero pinned on an event. */
(function () {
  const SW = window.SW, { $, h } = SW.dom, S = SW.state;
  const V = SW.views.notes = {};
  let root, body;
  V.init = function () { root = $("#v-notes"); root.append(body = h("div", { class: "notes" })); SW.on(w => { if ((w === "notes" || w === "project" || w === "scenes" || w === "layers") && S.view === "notes") V.show(); }); };
  V.show = function () {
    const p = S.project; if (!p) return; const out = [];
    hintCheck(p);
    out.push(glance(p), health(p));
    const mine = SW.notes.all(), keys = Object.keys(mine);
    out.push(h("div", { class: "panel nbox", style: { background: "#FFF8E1", borderColor: "#EAD9A6" } }, h("h3", null, "✎ My notes", h("span", { class: "ncount" }, keys.length)),
      h("p", { class: "why" }, "Notes you pin on events from their card. They stay in this browser on this PC."),
      ...(keys.length ? keys.map(k => { const [mid, eid] = k.split(":").map(Number); const m = p.byId[mid]; const ev = m && m.events.find(e => e.id === eid);
        return h("div", { class: "nrow", onclick: () => SW.go({ mapId: mid, eventId: eid }) }, h("b", null, ev ? ev.name : "event " + eid), h("span", null, mine[k].slice(0, 140)), h("span", { class: "w" }, m ? m.name : "map " + mid)); })
        : [h("div", { class: "muted", style: { fontSize: "14px" } }, "None yet. Open any event on the map and write in “My note on this event”.")]),
      keys.length ? h("div", { style: { marginTop: "8px" } }, h("button", { class: "btn small", onclick: exportNotes }, "Save my notes to the story folder")) : null));
    p.notes.forEach(n => out.push(h("div", { class: "panel nbox", id: "note-" + n.key }, h("h3", null, n.title, h("span", { class: "ncount" }, n.items.length)), h("p", { class: "why" }, n.why),
      ...n.items.slice(0, 60).map(it => h("div", { class: "nrow", onclick: () => it.ref && it.ref.mapId && SW.go({ mapId: it.ref.mapId, eventId: it.ref.eventId, page: it.ref.page }) }, h("span", null, it.label), h("span", { class: "w" }, it.detail + (it.ref && it.ref.mapName ? " · " + it.ref.mapName : "")))),
      n.items.length > 60 ? h("div", { class: "muted" }, "…and " + (n.items.length - 60) + " more") : null)));
    if (!p.notes.length) out.push(h("div", { class: "panel nbox" }, h("h3", null, "No loose threads found"), h("p", { class: "why" }, "Every flag that is turned on is also checked somewhere, and every step leads on.")));
    body.replaceChildren(...out);
  };
  /* the whole project in numbers, by episode */
  /* Nero's SW-7 pick: every story step should have a hint somewhere (a hint action in a scene, or a hint marker on a map) */
  function hintCheck(p) {
    const hinted = SW.scene.hintedSteps(SW.scenes.all(), SW.layers.all());
    const items = p.ix.steps.filter(v => v > 0 && !hinted.has(v)).map(v => { const need = p.ix.stepNeeds.find(n => n.need === v), set = p.ix.stepSets.find(s => s.to === v), ref = need || set;
      return { label: "step " + v, ref, detail: ref ? ref.eventName : "" }; });
    const n = { key: "no-hint", title: "Story steps without a hint", why: "Hard is fine, lost is not: give each step a hint, with a Hint action in a scene for that step or a Hint marker on the map.", items };
    p.notes = p.notes.filter(x => x.key !== "no-hint"); const kinds = (p.notes.kinds || []).filter(x => x.key !== "no-hint");
    if (items.length) p.notes.push(n); kinds.push({ key: "no-hint", title: n.title, n: items.length }); p.notes.kinds = kinds;
  }
  function glance(p) {
    const eps = SW.CQ.episodes.map(e => ({ e, maps: 0, story: 0, lines: 0, choices: 0 })), other = { maps: 0, story: 0, lines: 0, choices: 0 };
    let events = 0, pages = 0;
    p.maps.forEach(m => { const row = eps.find(r => m.id >= r.e.maps[0] && m.id <= r.e.maps[1]) || other; row.maps++;
      m.events.forEach(ev => { events++; if (ev.kind === "story") row.story++;
        ev.pages.forEach(pg => { pages++; row.lines += pg.lineCount || 0; row.choices += pg.steps.filter(s => s.t === "choice").length; }); }); });
    const most = Math.max(1, ...eps.map(r => r.lines));
    return h("div", { class: "panel nbox glance" }, h("h3", null, "The project at a glance"),
      h("div", { class: "nums" }, ...[[p.maps.length, "maps"], [events, "events"], [pages, "event pages"], [p.ix.steps.length, "story steps"], [Object.keys(p.ix.switches).length, "flags"], [p.proposals.length, "proposals"]]
        .map(([n, l]) => h("div", null, h("b", null, String(n)), h("span", null, l)))),
      h("div", { class: "eprows" }, ...eps.map(r => h("div", { class: "eprow", onclick: () => { const m = p.maps.find(m => m.id >= r.e.maps[0] && m.id <= r.e.maps[1]); if (m) SW.go({ mapId: m.id }); } },
        h("i", { style: { background: SW.colors[r.e.color] } }), h("b", null, r.e.name),
        h("span", { class: "bar" }, h("span", { style: { width: Math.round(100 * r.lines / most) + "%", background: SW.colors[r.e.color] } })),
        h("span", { class: "w" }, r.maps + " maps · " + r.story + " story events · " + r.lines + " lines · " + r.choices + " choices")))));
  }
  /* every check, also the ones with nothing to say */
  function health(p) {
    const kinds = p.notes.kinds || [];
    return h("div", { class: "panel nbox health" }, h("h3", null, "Loose threads"),
      h("p", { class: "why" }, "Gentle notes, never errors: some threads are loose on purpose."),
      ...kinds.map(k => h("div", { class: "nrow" + (k.n ? "" : " clear"), onclick: () => { const el = document.getElementById("note-" + k.key); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); } },
        h("span", { class: "hdot" }, k.n ? "•" : "✓"), h("span", null, k.title), h("span", { class: "w" }, k.n ? k.n + " to look at" : "all clear"))));
  }
  async function exportNotes() {
    const p = S.project, mine = SW.notes.all();
    const lines = ["# StoryWeave notes · " + p.title + " · " + new Date().toISOString().slice(0, 10), ""];
    Object.keys(mine).forEach(k => { const [mid, eid] = k.split(":").map(Number); const m = p.byId[mid]; const ev = m && m.events.find(e => e.id === eid);
      lines.push("## " + (m ? m.name : "map " + mid) + " · " + (ev ? ev.name : "event " + eid) + (ev ? " (x" + ev.x + " y" + ev.y + ")" : ""), mine[k], ""); });
    try { const where = await SW.writeStoryFile("notes/storyweave-notes.md", lines.join("\n")); SW.toast(where === "downloaded" ? "Saved to your downloads" : "Saved: " + where); } catch (e) { SW.toast("Could not save: " + e.message); }
  }
})();
