/* RPG Weaver · Checks (our own studio code, 31 Dec 2026; plan part 6, replaces Route on the menu).
   One list of things to look at, in words: names, places, music, foes and items the game doesn't know (with "did you
   mean" and one click to fix), scenes that lead nowhere, choices that never come back, and the game's own loose
   threads (flags never read, steps with no hint). Lines left as "..." are listed apart: they are for Claude to draft
   in Nero's tone (W-2a), not problems. Nothing here changes the game. */
(function () {
  const SW = window.SW, S = SW.state, K = SW.kit, W = SW.wtext, { h } = SW.dom;
  const ic = n => h("i", { class: "ic", html: SW.iconSvg(n) });
  const KIND = { name: ["people", "Name"], place: ["place", "Place"], music: ["music", "Music"], after: ["threads", "Order"], go: ["go", "Leads to"], fight: ["foe", "Fight"], item: ["items", "Item"], choice: ["fork", "Choice"], draft: ["draft", "Draft"] };
  let sec, cache = null, show = SW.store.get("checks:show", "all");

  /* other screens report here; the top tab shows the count */
  const sets = {};
  SW.checks = { set(k, list) { sets[k] = list || []; cache = null; }, count() { return all().filter(n => n.kind !== "draft").length; }, all };

  function ctx() { return { cast: K.castNames(), maps: K.mapNames(), music: K.musicNames(), foes: K.foeNames(), items: K.itemNames() }; }
  function all() {
    if (cache) return cache; const p = S.project; if (!p || !SW.views.write || !SW.views.write.episode) return [];
    const c = ctx(); cache = [];
    ((SW.CQ && SW.CQ.episodes) || []).forEach(e => { const ep = SW.views.write.episode(e.key); if (!ep || !ep.scenes.length || (ep.scenes.length === 1 && !ep.scenes[0].place && !ep.scenes[0].body.some(b => b.text || b.t !== "act"))) return;
      W.check(ep, c).forEach(n => cache.push(Object.assign({ ep: e.key, epName: e.name }, n))); });
    return cache;
  }

  SW.module({ name: "checks", label: "Checks", key: "z", icon: "checks", title: "Checks: things to look at, in words", shape: "4px",
    init(s) { sec = s; sec.classList.add("ck"); SW.on(w => { if (w === "project" || w === "maps" || w === "write") cache = null; if (S.view === "checks" && (w === "project" || w === "write")) paint(); }); },
    show() { cache = null; paint(); } });

  function paint() {
    const p = S.project; if (!p) return; const list = all(), probs = list.filter(n => n.kind !== "draft"), drafts = list.filter(n => n.kind === "draft");
    const game = p.notes || [], gameN = game.reduce((n, x) => n + x.items.length, 0);
    const byEp = {}; probs.forEach(n => (byEp[n.epName] = byEp[n.epName] || []).push(n));
    sec.replaceChildren(
      h("div", { class: "ck-top" }, h("h1", null, "Checks"),
        h("span", { class: "muted" }, probs.length + " in your writing · " + drafts.length + " lines for Claude to draft · " + gameN + " in the game"),
        h("div", { class: "ck-f" }, ...[["all", "Everything"], ["write", "Your writing"], ["game", "The game"]].map(([k, l]) => h("button", { class: show === k ? "on" : "", onclick: () => { show = k; SW.store.set("checks:show", k); paint(); } }, l)))),
      h("div", { class: "ck-cols" + (show === "all" ? "" : " one") },
        show !== "game" ? h("section", { class: "ck-col" }, h("h2", null, ic("write"), "In your writing"),
          probs.length ? Object.keys(byEp).map(en => h("div", { class: "ck-ep" }, h("div", { class: "sh" }, en), ...byEp[en].map(row))) : h("p", { class: "ok" }, ic("ok"), " Every name, place, piece of music, foe and item in your scenes is in the game, and every scene leads on."),
          h("h2", { class: "mt" }, ic("draft"), "Lines for Claude to draft"),
          drafts.length ? h("div", null, h("p", { class: "muted small" }, "Lines you left as “...”. Say “draft the lines in " + drafts[0].epName + "” in the chat and Claude writes them in your tone, marked as drafts for you to keep or change."),
            ...drafts.map(n => h("div", { class: "ck-row dr", onclick: () => SW.views.write.openScene(n.ep, n.sceneName) }, ic("draft"), h("b", null, n.sceneName), h("span", null, n.text)))) : h("p", { class: "muted" }, "None: no “...” lines waiting.")) : null,
        show !== "write" ? h("section", { class: "ck-col" }, h("h2", null, ic("place"), "In the game"),
          game.length ? game.map(g => h("div", { class: "ck-ep" }, h("div", { class: "sh" }, g.title + " · " + g.items.length), h("p", { class: "muted small" }, g.why),
            ...g.items.slice(0, 40).map(it => h("div", { class: "ck-row", onclick: () => it.ref && it.ref.mapId && SW.go({ mapId: it.ref.mapId, eventId: it.ref.eventId, page: it.ref.page }) },
              h("b", null, it.label), h("span", null, (it.detail || "") + (it.ref && it.ref.mapName ? " · " + it.ref.mapName : "")), it.ref && it.ref.mapId ? h("span", { class: "go" }, "on the map ▸") : null)),
            g.items.length > 40 ? h("p", { class: "muted small" }, "…and " + (g.items.length - 40) + " more") : null))
            : h("p", { class: "ok" }, ic("ok"), " No loose threads in the game's events.")) : null));
  }
  function row(n) { const k = KIND[n.kind] || ["warn", n.kind];
    return h("div", { class: "ck-row k-" + n.kind }, ic(k[0]), h("b", { onclick: () => SW.views.write.openScene(n.ep, n.sceneName), class: "lnk", title: "Open the scene in Write" }, n.sceneName), h("span", null, n.text),
      n.fix ? h("button", { class: "btn small solid", onclick: () => { SW.views.write.fix(n.ep, n); cache = null; SW.toast("Changed to " + n.fix + " in " + n.sceneName); } }, "Use " + n.fix) : null,
      h("button", { class: "btn small", onclick: () => SW.views.write.openScene(n.ep, n.sceneName) }, "Open")); }
})();
