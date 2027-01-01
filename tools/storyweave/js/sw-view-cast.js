/* TZERØ StoryWeave · Cast: every character with a face, the mood words named for each face, and where they speak
   (our own studio code, 30 Dec 2026). Faces come from Nero's own project and are drawn only in his browser. */
(function () {
  const SW = window.SW, { $, h } = SW.dom, S = SW.state;
  const V = SW.views.cast = {};
  let root, list, main, sel = null, q = "";

  V.init = function () {
    root = $("#v-cast");
    root.append(h("aside", { class: "side" }, h("div", { class: "head" }, h("h2", null, "Cast"),
        h("p", { class: "muted", style: { margin: "4px 0 8px", fontSize: "13px" } }, "Everyone with a face in the game, from the actors and from who speaks on the maps."),
        h("input", { class: "field", placeholder: "Find someone…", style: { width: "100%" }, oninput: e => { q = e.target.value.toLowerCase(); paintList(); } })),
      list = h("div", { class: "scroll" })), main = h("div", { class: "castmain" }));
    SW.on(w => { if (w === "project") sel = null; if ((w === "cast" || w === "scenes") && S.view === "cast") { paintList(); paintMain(); } });
  };
  V.show = function () { paintList(); paintMain(); };

  function sceneUse(name) { const n = name.toLowerCase(); let scenes = 0, lines = 0;
    SW.scenes.all().forEach(sc => { let k = 0; SW.scene.walk(sc.blocks, b => { if (b.t === "line" && (b.who || "").toLowerCase() === n) k++; }); if (k) { scenes++; lines += k; } }); return { scenes, lines }; }

  function paintList() {
    const all = SW.cast.list().filter(c => !q || c.name.toLowerCase().includes(q));
    if (!sel && all[0]) sel = all[0].name;
    list.replaceChildren(h("div", { class: "plist" }, ...all.map(c => h("div", { class: "pi castpi" + (c.name === sel ? " on" : ""), onclick: () => { sel = c.name; paintList(); paintMain(); } },
      SW.render.face(c.sheet, c.index, c.name, 40), h("div", null, h("b", null, c.name), h("small", null, (c.actor ? "party · " : "") + c.lines + " lines on maps · " + Object.keys(c.moods).length + " moods named"))))),
      h("div", { style: { display: "flex", gap: "6px", flexWrap: "wrap", padding: "10px 4px" } },
        h("button", { class: "btn small", onclick: async () => { try { const w = await SW.cast.saveFolder(); SW.toast("Saved: " + w); } catch (e) { SW.toast("Could not save: " + e.message); } } }, "Save cast.json"),
        h("button", { class: "btn small ghost", onclick: async () => { const n = await SW.cast.loadFolder(); SW.toast(n ? "Moods loaded for " + n : "No cast.json in your story folder"); } }, "Load cast.json")));
  }

  function paintMain() {
    const c = sel ? SW.cast.get(sel) : null;
    if (!c) { main.replaceChildren(h("div", { class: "empty", style: { margin: "auto" } }, "Nobody here yet.")); return; }
    const use = sceneUse(c.name), feel = SW.scene.FEEL || {};
    main.replaceChildren(
      h("div", { class: "casthead panel" }, SW.render.face(c.sheet, c.index, c.name, 120),
        h("div", null, h("h2", null, c.name), h("div", { class: "meta" }, c.actor ? h("span", { class: "chip" }, "Party member") : null,
            h("span", { class: "chip" }, c.lines + " lines on the maps"), h("span", { class: "chip" }, use.lines + " lines in " + use.scenes + " scene" + (use.scenes === 1 ? "" : "s"))),
          h("p", { class: "muted", style: { margin: "8px 0 0" } }, "Write any mood word next to a face. In scenes, a line with that word shows that face; words with the same feeling (glad, cheerful, joyful…) find it too. The ring marks the usual face, used when no word matches."))),
      ...c.sheets.map(sheet => h("div", { class: "castsheet panel" }, h("h3", null, sheet, sheet === c.sheet ? h("small", { class: "muted" }, "  usual sheet") : null),
        h("div", { class: "castgrid" }, ...[0, 1, 2, 3, 4, 5, 6, 7].map(k => {
          const val = sheet === c.sheet ? k : sheet + ":" + k, words = Object.keys(c.moods).filter(w => String(c.moods[w]) === String(val));
          const usual = sheet === c.sheet && k === c.index;
          return h("div", { class: "castface" + (usual ? " usual" : "") }, SW.render.face(sheet, k, c.name, 96),
            h("input", { class: "field", value: words.join(", "), placeholder: "mood words", title: "Mood words for this face, split by commas",
              onchange: e => SW.cast.setMoodsFor(c.name, val, e.target.value) }),
            h("button", { class: "btn small ghost", disabled: usual, onclick: () => SW.cast.setUsual(c.name, sheet, k) }, usual ? "usual face" : "make usual"));
        })))),
      h("div", { class: "castsheet panel" }, h("h3", null, "Try a mood"),
        h("div", { style: { display: "flex", gap: "12px", alignItems: "center" } },
          h("input", { class: "field", placeholder: "type a word, like cheerful or furious", style: { width: "300px" }, oninput: e => {
            const g = SW.scene.guessFace(c, e.target.value), out = $("#casttry"); out.replaceChildren(SW.render.face(g.sheet, g.index, c.name, 72),
              h("span", { class: "muted" }, !e.target.value ? "" : g.how === "named" ? "named face" : g.how === "close" ? "same feeling as “" + g.via + "”" : "no face named for this feeling yet: the usual face")); } }),
          h("div", { id: "casttry", style: { display: "flex", gap: "10px", alignItems: "center" } }))),
      Object.keys(feel).length ? h("p", { class: "muted", style: { fontSize: "12px", margin: "0 4px 20px" } }, "Feelings the tool knows: " + Object.keys(feel).join(", ") + ".") : null);
  }
})();
