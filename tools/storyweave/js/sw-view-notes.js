/* Artache StoryWeave · Notes (our own studio code, 30 Dec 2026).
   Gentle notes about loose threads across the project, plus every note Nero pinned on an event. */
(function () {
  const SW = window.SW, { $, h } = SW.dom, S = SW.state;
  const V = SW.views.notes = {};
  let root, body;
  V.init = function () { root = $("#v-notes"); root.append(body = h("div", { class: "notes" })); SW.on(w => { if ((w === "notes" || w === "project") && S.view === "notes") V.show(); }); };
  V.show = function () {
    const p = S.project; if (!p) return; const out = [];
    const mine = SW.notes.all(), keys = Object.keys(mine);
    out.push(h("div", { class: "panel nbox", style: { gridColumn: "1/-1", background: "#FFF8E1", borderColor: "#EAD9A6" } }, h("h3", null, "✎ My notes", h("span", { class: "ncount" }, keys.length)),
      h("p", { class: "why" }, "Notes you pin on events from their card. They stay in this browser on this PC."),
      ...(keys.length ? keys.map(k => { const [mid, eid] = k.split(":").map(Number); const m = p.byId[mid]; const ev = m && m.events.find(e => e.id === eid);
        return h("div", { class: "nrow", onclick: () => SW.go({ mapId: mid, eventId: eid }) }, h("b", null, ev ? ev.name : "event " + eid), h("span", null, mine[k].slice(0, 140)), h("span", { class: "w" }, m ? m.name : "map " + mid)); })
        : [h("div", { class: "muted", style: { fontSize: "14px" } }, "None yet. Open any event on the map and write in “My note on this event”.")]),
      keys.length ? h("div", { style: { marginTop: "8px" } }, h("button", { class: "btn small", onclick: exportNotes }, "Save my notes to the story folder")) : null));
    p.notes.forEach(n => out.push(h("div", { class: "panel nbox" }, h("h3", null, n.title, h("span", { class: "ncount" }, n.items.length)), h("p", { class: "why" }, n.why),
      ...n.items.slice(0, 60).map(it => h("div", { class: "nrow", onclick: () => it.ref && it.ref.mapId && SW.go({ mapId: it.ref.mapId, eventId: it.ref.eventId, page: it.ref.page }) }, h("span", null, it.label), h("span", { class: "w" }, it.detail + (it.ref && it.ref.mapName ? " · " + it.ref.mapName : "")))),
      n.items.length > 60 ? h("div", { class: "muted" }, "…and " + (n.items.length - 60) + " more") : null)));
    if (!p.notes.length) out.push(h("div", { class: "panel nbox" }, h("h3", null, "No loose threads found"), h("p", { class: "why" }, "Every flag that is turned on is also checked somewhere, and every step leads on.")));
    body.replaceChildren(...out);
  };
  async function exportNotes() {
    const p = S.project, mine = SW.notes.all();
    const lines = ["# StoryWeave notes · " + p.title + " · " + new Date().toISOString().slice(0, 10), ""];
    Object.keys(mine).forEach(k => { const [mid, eid] = k.split(":").map(Number); const m = p.byId[mid]; const ev = m && m.events.find(e => e.id === eid);
      lines.push("## " + (m ? m.name : "map " + mid) + " · " + (ev ? ev.name : "event " + eid) + (ev ? " (x" + ev.x + " y" + ev.y + ")" : ""), mine[k], ""); });
    try { const where = await SW.writeStoryFile("notes/storyweave-notes.md", lines.join("\n")); SW.toast(where === "downloaded" ? "Saved to your downloads" : "Saved: " + where); } catch (e) { SW.toast("Could not save: " + e.message); }
  }
})();
