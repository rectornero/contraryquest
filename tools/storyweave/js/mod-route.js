/* TZERØ StoryWeave · Route tester (our own studio code, 30 Dec 2026).
   Walks the game like a player who tries everything: every door, every awake event, every choice. Shows the expected
   route step by step (pick another way at any beat), and gently lists dead ends, steps that can be skipped too easily
   (not marked as hidden skips), skip markers that skip nothing yet, and what is never reached. Read-only. */
(function () {
  const SW = window.SW, { h } = SW.dom, S = SW.state, R = SW.routem;
  let sec, side, main, right, g = null, picks = {}, maxStates = 2500, busy = false, stale = true, open = { dead: true, skip: true, idle: true, pages: false, maps: true };

  SW.module({ name: "route", label: "Route", key: "r", title: "Route tester: dead ends, skips, never reached", shape: "50% 8px 50% 8px",
    init(s) { sec = s; sec.classList.add("tk"); sec.append(side = h("aside", { class: "side" }), main = h("div", { class: "tk-main" }), right = h("aside", { class: "tk-right" }));
      SW.on(w => { if (w === "project") { g = null; picks = {}; stale = true; } if (w === "edit" || w === "layers") stale = true; }); },
    show() { if (!g) walkNow(); else paint(); } });

  function input() {
    const p = S.project, f = p.files;
    const maps = p.maps.map(m => ({ id: m.id, name: m.name, raw: SW.edit.get("Map", m.id) || m.raw || { events: [] } }));
    return { System: SW.edit.get("System", 0) || f.System, CommonEvents: SW.edit.list("CommonEvents"), maps, cfg: SW.CQ, storySteps: p.ix.steps };
  }
  function walkNow() {
    if (busy || !S.project) return; busy = true; paintBusy();
    setTimeout(() => { const t0 = performance.now();
      try { g = R.explore(input(), { maxStates }); g.ms = Math.round(performance.now() - t0); stale = false; } catch (e) { console.error(e); SW.toast("The walk stopped: " + e.message); }
      busy = false; paint(); }, 30);
  }
  function paintBusy() { main.replaceChildren(h("div", { class: "tk-empty" }, h("h3", null, "Walking the game…"), h("p", null, "Trying every door, event and choice from the start map."))); }

  function paint() {
    if (!g) return paintBusy();
    const p = S.project, inp = input(), markers = SW.layers.all(), dead = R.deadEnds(g), sk = R.skips(g, p.ix.steps, markers), idle = R.idleMarkers(sk, markers), un = R.unreached(g, inp.maps, false), route = R.walk(g, picks);
    const reached = Math.max(...g.order.map(n => n.step)), start = p.byId[g.startMap];
    side.replaceChildren(h("div", { class: "head" }, h("h2", null, "Route tester"),
        h("p", { class: "muted", style: { margin: "4px 0 10px", fontSize: "13px" } }, "Plays the game like someone who tries everything: every door, every awake event, every choice. Battles count as won.")),
      h("div", { class: "scroll" },
        h("div", { class: "tk-sum" },
          sumRow("Starts on", start ? start.name : "map " + g.startMap),
          sumRow("Situations tried", g.order.length + (g.truncated ? " (stopped at the limit)" : "")),
          sumRow("Story reaches", "step " + reached + " of " + g.maxStep, reached >= g.maxStep ? "weld" : "madder"),
          sumRow("Dead ends", dead.length, dead.length ? "madder" : "weld"),
          sumRow("Skips not marked", sk.filter(s => !s.marked).length, sk.some(s => !s.marked) ? "saffron" : "weld"),
          sumRow("Hidden skips found", sk.filter(s => s.marked).length),
          sumRow("Never awake", un.pages.length + " pages"),
          sumRow("Maps never reached", un.maps.length)),
        h("div", { class: "tk-f", style: { margin: "14px 4px" } }, h("span", null, "How far to look: " + maxStates + " situations"),
          h("input", { type: "range", min: 500, max: 20000, step: 500, value: maxStates, oninput: e => { maxStates = +e.target.value; e.target.previousSibling.textContent = "How far to look: " + maxStates + " situations"; } })),
        h("div", { class: "tk-row", style: { padding: "0 4px" } }, h("button", { class: "btn small solid", onclick: () => { picks = {}; walkNow(); } }, stale ? "Walk again (things changed)" : "Walk again"),
          Object.keys(picks).length ? h("button", { class: "btn small ghost", onclick: () => { picks = {}; paint(); } }, "Back to the usual way") : null),
        h("p", { class: "muted", style: { fontSize: "12px", margin: "12px 4px" } }, "Walked in " + g.ms + " ms. " + guessText(g.guesses)),
        h("div", { class: "tk-row", style: { padding: "0 4px" } }, h("button", { class: "btn small ghost", onclick: () => saveReport(dead, sk, idle, un, route) }, "Save the report"))));
    main.replaceChildren(h("div", { class: "panel tk-group" }, h("h3", null, "The expected route", h("small", { class: "muted" }, "  always the smallest step forward; “other ways” lets you take another one")),
      h("div", { class: "tk-route" }, ...route.map((b, i) => beat(b, i)))));
    const sec2 = (k, title, why, items, render, tag) => h("div", { class: "panel tk-group" }, h("h3", { class: "tk-fold", onclick: () => { open[k] = !open[k]; paint(); } }, (open[k] ? "▾ " : "▸ ") + title + " ", h("span", { class: "tk-tag " + (items.length ? tag : "weld") }, String(items.length))),
      open[k] ? h("p", { class: "muted", style: { margin: "0 0 6px", fontSize: "13px" } }, why) : null, open[k] ? h("div", null, ...items.slice(0, 60).map(render)) : null);
    right.replaceChildren(
      sec2("dead", "Dead ends", "Places where the story can't move on any more. Each shows one way to get there.", dead, d => h("div", { class: "tk-find" }, h("b", null, "Stuck at step " + d.step + (d.count > 1 ? " (" + d.count + " ways)" : "")), h("p", null, d.why), h("div", { class: "tk-trail" }, ...trailOf(d.path))), "madder"),
      sec2("skip", "Skips", "A step jumps over story beats. Marked ones are your hidden skips; unmarked ones may be too easy.", sk, s => h("div", { class: "tk-find", onclick: () => SW.go({ mapId: s.edge.mapId, eventId: s.edge.eventId, page: s.edge.page }) },
        h("b", null, s.edge.eventName + " · " + s.edge.mapName), h("p", null, "Step " + s.from + " → " + s.to + ", over " + s.over.join(", ") + (s.edge.trail.length ? " · " + s.edge.trail.join(" ") : "")),
        h("span", { class: "tk-tag " + (s.marked ? "weld" : "saffron") }, s.marked ? "hidden skip (marked)" : "too easy? not marked"), s.earliest <= 2 ? h("span", { class: "tk-tag madder", style: { marginLeft: "6px" } }, "right at the start") : null), "saffron"),
      sec2("idle", "Skip markers that skip nothing yet", "A Hidden skip marker on the map with no event near it that really jumps the story.", idle, m => h("div", { class: "nrow", onclick: () => SW.go({ mapId: m.mapId }) }, h("span", null, (m.note || m.text || "skip marker") + " · x " + m.x + ", y " + m.y), h("span", { class: "w" }, (S.project.byId[m.mapId] || {}).name || "")), "saffron"),
      sec2("maps", "Maps never reached", "No door the walk could use leads there.", un.maps, m => h("div", { class: "nrow", onclick: () => SW.go({ mapId: m.mapId }) }, h("span", null, m.mapName)), "saffron"),
      sec2("pages", "Never awake", "Event pages with lines or story checks that never woke up during the walk.", un.pages, x => h("div", { class: "nrow", onclick: () => SW.go({ mapId: x.mapId, eventId: x.eventId, page: x.page }) }, h("span", null, x.eventName + (x.page > 1 ? " p" + x.page : "")), h("span", { class: "w" }, x.mapName + (x.needs ? " · " + x.needs : ""))), "plum"));
  }
  function sumRow(a, b, tag) { return h("div", { class: "tk-sumrow" }, h("span", null, a), tag ? h("span", { class: "tk-tag " + tag }, String(b)) : h("b", null, String(b))); }
  function guessText(gs) { const k = Object.keys(gs); if (!k.length) return "Every check was read exactly."; return "Guessed where it couldn't read: " + k.map(x => ({ check: "some checks (tried both ways)", script: "some scripts", random: "random numbers (lowest value)", "game data": "game-data variables" })[x] || x).join(", ") + "."; }
  function trailOf(path) {
    return path.slice(-6).map(e => h("span", { class: "chip", onclick: ev => { ev.stopPropagation(); SW.go({ mapId: e.mapId, eventId: e.eventId, page: e.page }); }, title: e.mapName }, e.eventName + (e.trail.length ? " " + e.trail.join(" ") : "") + (e.toStep !== e.fromStep ? " → " + e.toStep : "")))
      .concat(path.length > 6 ? [h("span", { class: "muted" }, "(" + (path.length - 6) + " earlier)")] : []);
  }
  function beat(b, i) {
    const n = b.node, d = R.describe(n.state, S.project.db), e = b.edge;
    if (!e) return h("div", { class: "tk-beat end" }, h("div", { class: "tk-bstep" }, String(n.step)), h("div", null, h("b", null, b.loop ? "Back where it was: the way loops here." : n.step >= g.maxStep ? "The end of the story so far." : "Nothing moves the story on from here."),
      h("div", { class: "muted" }, statusLine(d))));
    const fwd = e.toStep > e.fromStep;
    return h("div", { class: "tk-beat" + (fwd ? "" : " side") + (S.step >= e.fromStep && S.step < Math.max(e.toStep, e.fromStep + 1) ? " now" : "") },
      h("div", { class: "tk-bstep", title: "Story step" }, String(e.fromStep)),
      h("div", { style: { flex: 1, minWidth: 0 } },
        h("div", { class: "tk-row" }, h("b", { class: "tk-link", onclick: () => { SW.setStep(e.fromStep); SW.go({ mapId: e.mapId, eventId: e.eventId, page: e.page }); } }, e.eventName),
          h("span", { class: "muted" }, e.mapName + " · " + e.trigger), ...e.trail.map(t => h("span", { class: "chip" }, t)), ...e.battles.map(t => h("span", { class: "chip", style: { background: "#F5DED9" } }, "fight" + (t ? " #" + t : ""))),
          fwd ? h("span", { class: "chip step" }, "★ step " + e.toStep) : h("span", { class: "chip switch" }, "changes something")),
        b.options.length > 1 ? h("div", { class: "tk-row", style: { marginTop: "4px" } }, h("span", { class: "muted", style: { fontSize: "13px" } }, "Other ways from here:"),
          h("select", { class: "field", style: { fontSize: "13px", maxWidth: "460px" }, onchange: ev => { picks[n.key] = +ev.target.value; paint(); } },
            ...b.options.map((o, k) => h("option", { value: k, selected: k === b.picked }, o.eventName + " (" + o.mapName + ")" + (o.trail.length ? " " + o.trail.join(" ") : "") + (o.toStep > o.fromStep ? " → step " + o.toStep : " · same step")))) ) : null));
  }
  function statusLine(d) { return (d.flags.length ? "Flags on: " + d.flags.join(", ") + ". " : "") + (d.items.length ? "Holding: " + d.items.join(", ") + "." : ""); }

  async function saveReport(dead, sk, idle, un, route) {
    const L = ["# Route test · " + S.project.title + " · " + new Date().toISOString().slice(0, 10), "", "Situations tried: " + g.order.length + (g.truncated ? " (limit reached)" : "") + ". Story reaches step " + Math.max(...g.order.map(n => n.step)) + " of " + g.maxStep + ".", "",
      "## The expected route", ...route.map(b => b.edge ? "- step " + b.edge.fromStep + ": " + b.edge.eventName + " (" + b.edge.mapName + ")" + (b.edge.trail.length ? " " + b.edge.trail.join(" ") : "") + (b.edge.toStep > b.edge.fromStep ? " → step " + b.edge.toStep : "") : "- " + (b.node.step >= g.maxStep ? "the end so far" : "stops at step " + b.node.step)), "",
      "## Dead ends (" + dead.length + ")", ...dead.map(d => "- step " + d.step + ": " + d.why + " Way there: " + d.path.map(e => e.eventName + (e.trail.length ? " " + e.trail.join(" ") : "")).join(" → ")), "",
      "## Skips (" + sk.length + ")", ...sk.map(s => "- " + (s.marked ? "[hidden skip] " : "[not marked] ") + s.edge.eventName + " (" + s.edge.mapName + "): step " + s.from + " → " + s.to + ", over " + s.over.join(", ")), "",
      "## Skip markers that skip nothing yet (" + idle.length + ")", ...idle.map(m => "- " + ((S.project.byId[m.mapId] || {}).name || m.mapId) + " x " + m.x + ", y " + m.y), "",
      "## Maps never reached (" + un.maps.length + ")", ...un.maps.map(m => "- " + m.mapName), "", "## Never awake (" + un.pages.length + ")", ...un.pages.map(x => "- " + x.mapName + " · " + x.eventName + " page " + x.page + (x.needs ? " (" + x.needs + ")" : ""))];
    try { const w = await SW.writeStoryFile("reports/route-test-" + new Date().toISOString().slice(0, 10) + ".md", L.join("\n")); SW.toast(w === "downloaded" ? "Saved to your downloads" : "Saved: " + w); } catch (e) { SW.toast("Could not save: " + e.message); }
  }
})();
