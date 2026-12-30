/* TZERØ StoryWeave · shared drawing of scripts, faces and sprites (our own studio code, 30 Dec 2026).
   Faces and sprites come from the project's own img/ folder, drawn in this browser only. */
(function () {
  const SW = window.SW, { h } = SW.dom;
  const WHEN = ["#3D6FA8", "#B03A2E", "#7C8C22", "#7A4E86", "#D99A1E", "#4E8C86"];
  const initials = s => (String(s || "?").trim().match(/[A-Za-zÀ-ÿ0-9]/g) || ["?"]).slice(0, 1).join("").toUpperCase();
  const tint = s => { let n = 0; for (const c of String(s || "")) n = (n * 31 + c.charCodeAt(0)) >>> 0; return ["#B03A2E", "#D99A1E", "#3D6FA8", "#7C8C22", "#7A4E86", "#4E8C86", "#23305A"][n % 7]; };

  /* a face box: the real face when the project has one, else a coloured initial */
  function face(faceName, index, who, size) {
    const p = SW.state.project, box = h("div", { class: "face", title: who || faceName || "" });
    if (size) Object.assign(box.style, { width: size + "px", height: size + "px", fontSize: Math.round(size * .38) + "px" });
    box.style.background = tint(who || faceName); box.textContent = initials(who || faceName);
    if (p && faceName) p.image("img/faces/" + faceName + ".png").then(img => { if (!img) return;
      const c = h("canvas", { width: 144, height: 144 }); SW.tiles.drawFace(c.getContext("2d"), img, index | 0, 0, 0, 144); box.textContent = ""; box.style.background = "#EFE7D3"; box.appendChild(c); });
    return box;
  }
  /* face for a speaker name (proposals): the actor with that name, if any */
  function faceFor(who, size, mood) {
    const f = SW.cast && who ? SW.cast.face(who, mood) : null;
    if (f && f.sheet) { const box = face(f.sheet, f.index, who, size); if (mood) box.title = who + " (" + mood + ")" + (f.how === "named" ? "" : f.how === "close" ? " · like " + f.via : " · usual face"); return box; }
    const p = SW.state.project, a = p && who ? p.actorByName[String(who).toLowerCase()] : null;
    return a && a.faceName ? face(a.faceName, a.faceIndex, who, size) : face("", 0, who, size);
  }
  /* an event's sprite (page image), drawn from img/characters or the tileset */
  function sprite(ev, page, size) {
    const p = SW.state.project, c = h("canvas", { width: size, height: size });
    const pg = page || ev.pages[0]; const im = pg && pg.image;
    const g = c.getContext("2d");
    const blank = () => { g.fillStyle = SW.epColor(ev.episode); g.globalAlpha = .25; g.beginPath(); g.arc(size / 2, size / 2, size * .3, 0, 7); g.fill(); g.globalAlpha = 1;
      g.fillStyle = "#23305A"; g.font = "700 " + Math.round(size * .34) + "px Alegreya"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(ev.kind === "door" ? "⇥" : initials(ev.name), size / 2, size / 2 + 1); };
    if (!p || !im || (!im.characterName && !(im.tileId > 0))) { blank(); return c; }
    if (im.tileId > 0) { sheetsFor(p, p.byId[ev.mapId]).then(sh => SW.tiles.drawTile(g, sh, im.tileId, 0, 0, size)); return c; }
    p.image("img/characters/" + im.characterName + ".png").then(img => { if (!img) return blank(); SW.tiles.drawCharacter(g, img, Object.assign({}, im, { pattern: 1 }), 0, size * .06, size * .88); });
    return c;
  }
  /* tileset pictures for a map, cached per tileset */
  const sheetCache = {};
  function sheetsFor(p, map) {
    const ts = p.files.Tilesets && p.files.Tilesets[map.tilesetId]; if (!ts) return Promise.resolve([]);
    const key = p.title + ":" + map.tilesetId; if (sheetCache[key]) return sheetCache[key];
    return (sheetCache[key] = Promise.all(ts.tilesetNames.map(n => n ? p.image("img/tilesets/" + n + ".png") : Promise.resolve(null))));
  }
  /* a page's steps as a readable script */
  function script(page, opts) {
    opts = opts || {}; const out = h("div", { class: "script" }); let whenN = 0;
    page.steps.forEach(s => {
      const d = "d" + Math.min(5, s.depth || 0);
      if (s.t === "say") out.appendChild(h("div", { class: "ln " + d }, face(s.face, s.faceIndex, s.who, opts.face || 44),
        h("div", { class: "bubble" }, s.who ? h("div", { class: "who" }, s.who) : null, ...s.lines.map(l => h("p", null, l)))));
      else if (s.t === "choice") { whenN = 0; out.appendChild(h("div", { class: "fork " + d }, h("b", null, "Choice"), s.options.join("  ·  "))); }
      else if (s.t === "when") out.appendChild(h("div", { class: "when " + d, style: { "--wc": WHEN[whenN++ % WHEN.length] } }, "“" + s.text + "”"));
      else if (s.t === "narr") out.appendChild(h("div", { class: "narr " + d }, s.text));
      else if (s.t === "note") out.appendChild(h("div", { class: "note " + d }, "✎ " + s.text));
      else if (s.t === "if") out.appendChild(h("div", { class: "ifl " + d }, "⟡ " + s.text));
      else if (s.t === "else") out.appendChild(h("div", { class: "ifl " + d }, "⟡ otherwise"));
      else if (s.t === "act") {
        const icon = { step: "★", switch: "⚑", item: "✚", go: "➜", battle: "⚔", save: "✦", party: "☺", common: "⟳", plugin: "⚙", script: "⚙", shop: "◎", gold: "●" }[s.kind] || "·";
        const el = h("div", { class: "act k-" + s.kind + " " + d }, icon + " " + s.text);
        if (s.kind === "go" && s.mapId) { el.title = "Open that map"; el.addEventListener("click", () => SW.go({ mapId: s.mapId })); }
        if (s.kind === "step" && s.value != null) { el.style.cursor = "pointer"; el.title = "Move the slider to this step"; el.addEventListener("click", () => SW.setStep(s.value)); }
        if (opts.skipMoves && (s.kind === "move" || s.kind === "fx")) return;
        out.appendChild(el);
      }
    });
    if (!out.children.length) out.appendChild(h("div", { class: "muted" }, "This page does nothing you can read (it may only move, wait or show an effect)."));
    return out;
  }
  function condChips(page) {
    if (!page.conds.length) return [h("span", null, "Always on")];
    return page.conds.map(c => { const el = h("button", { class: "chip " + c.kind }, c.text);
      if (c.kind === "step") el.addEventListener("click", () => SW.setStep(c.value));
      if (c.kind === "switch") el.addEventListener("click", () => { SW.setView("weave"); SW.views.weave.highlightSwitch(c.id); });
      return el; });
  }
  SW.render = { face, faceFor, sprite, sheetsFor, script, condChips, initials, tint };
})();
