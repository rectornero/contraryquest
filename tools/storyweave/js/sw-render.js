/* TZERØ StoryWeave · shared drawing of scripts, faces and sprites (our own studio code, 30 Dec 2026).
   Faces and sprites come from the project's own img/ folder, drawn in this browser only. */
(function () {
  const SW = window.SW, { h } = SW.dom;
  const WHEN = ["#3D6FA8", "#B03A2E", "#7C8C22", "#7A4E86", "#D99A1E", "#4E8C86"];
  const initials = s => (String(s || "?").trim().match(/[A-Za-zÀ-ÿ0-9]/g) || ["?"]).slice(0, 1).join("").toUpperCase();
  const tint = s => { let n = 0; for (const c of String(s || "")) n = (n * 31 + c.charCodeAt(0)) >>> 0; return ["#B03A2E", "#D99A1E", "#3D6FA8", "#7C8C22", "#7A4E86", "#4E8C86", "#23305A"][n % 7]; };

  /* a face box: the real face when the project has one, else a coloured initial */
  /* A face sheet is 4 × 2 faces (576 × 288 in MV). A file with another shape (a single face, a "$" file or a Bust_
     portrait) is drawn whole, its top square for tall pictures. A face slot that turns out empty falls back to the next
     choice (the character's usual face, then their map sprite), so a face never draws blank. */
  function drawFaceAny(g, img, name, index) {
    const r = img.width / img.height, grid = !/^\$/.test(name) && !/^bust_/i.test(name) && Math.abs(r - 2) < .15;
    g.clearRect(0, 0, 144, 144); g.imageSmoothingEnabled = true;
    if (grid) { SW.tiles.drawFace(g, img, index | 0, 0, 0, 144); return; }
    const sq = Math.min(img.width, img.height), sx = (img.width - sq) / 2;
    g.drawImage(img, sx, 0, sq, sq, 0, 0, 144, 144);
  }
  function empty(g) { try { const d = g.getImageData(0, 0, 144, 144).data; for (let i = 3; i < d.length; i += 16) if (d[i] > 8) return false; return true; } catch (e) { return false; } }
  function face(faceName, index, who, size, more) {
    const p = SW.state.project, box = h("div", { class: "face", title: who || faceName || "" });
    if (size) Object.assign(box.style, { width: size + "px", height: size + "px", fontSize: Math.round(size * .38) + "px" });
    box.style.background = tint(who || faceName); box.textContent = initials(who || faceName);
    if (!p) return box;
    /* never a Bust_ picture (old AI-made busts and stand-ins); a character without a face of their own shows their sprite */
    const K = SW.kit, nb = t => t && t[0] && !/^bust_/i.test(t[0]);
    if (who && K && K.whoIs) { const w = K.whoIs(who); if (!w.face) { faceName = ""; more = []; } }
    const tries = [[faceName, index | 0]].concat(more || []).filter((t, i, a) => nb(t) && a.findIndex(x => x[0] === t[0] && x[1] === t[1]) === i);
    const c = h("canvas", { width: 144, height: 144 }), g = c.getContext("2d");
    const next = k => { if (k >= tries.length) return spriteFallback(); const [n, ix] = tries[k];
      p.image("img/faces/" + n + ".png").then(img => { if (!img) return next(k + 1); drawFaceAny(g, img, n, ix); if (empty(g)) return next(k + 1);
        box.textContent = ""; box.style.background = "#EFE7D3"; box.appendChild(c); }, () => next(k + 1)); };
    const spriteFallback = () => { const n = String(who || "").toLowerCase(), a0 = who && p.actorByName ? p.actorByName[n] : null;
      let im = K && K.spriteOf && who ? K.spriteOf(who) : null;
      if (!im) im = a0 && a0.characterName ? { characterName: a0.characterName, characterIndex: a0.characterIndex } : null;
      if (!im && who) for (const m of p.maps) { const ev = m.events.find(e => (e.name || "").toLowerCase() === n), pg = ev && ev.pages.find(x => x.image && x.image.characterName); if (pg) { im = pg.image; break; } }
      if (!im) return; const a = im;
      p.image("img/characters/" + a.characterName + ".png").then(img => { if (!img) return; g.clearRect(0, 0, 144, 144);
        SW.tiles.drawCharacter(g, img, { characterName: a.characterName, characterIndex: a.characterIndex, direction: 2, pattern: 1 }, 0, 10, 124); if (empty(g)) return;
        box.textContent = ""; box.style.background = "#EFE7D3"; box.classList.add("sprite"); box.title = (who || "") + " · map sprite"; box.appendChild(c); }); };
    next(0);
    return box;
  }
  /* face for a speaker name (proposals): the actor with that name, if any */
  function faceFor(who0, size, mood) {
    const who = SW.kit && SW.kit.alias ? SW.kit.alias(who0) : who0;
    if (SW.kit && SW.kit.noFace(who)) { const sb = SW.kit.spriteBox(who, size); if (sb) return sb; }
    const f = SW.cast && who ? SW.cast.face(who, mood) : null;
    const c0 = SW.cast && who ? SW.cast.get(who) : null, a0 = SW.state.project && who ? SW.state.project.actorByName[String(who).toLowerCase()] : null;
    const more = [c0 && c0.sheet ? [c0.sheet, c0.index | 0] : null, a0 && a0.faceName ? [a0.faceName, a0.faceIndex | 0] : null].filter(Boolean);
    if (f && f.sheet) { const box = face(f.sheet, f.index, who, size, more); if (mood) box.title = who + " (" + mood + ")" + (f.how === "named" ? "" : f.how === "close" ? " · like " + f.via : " · usual face"); return box; }
    const p = SW.state.project, a = p && who ? p.actorByName[String(who).toLowerCase()] : null;
    return a && a.faceName ? face(a.faceName, a.faceIndex, who, size, more) : face("", 0, who, size, more);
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
