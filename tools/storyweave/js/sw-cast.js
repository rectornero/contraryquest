/* TZERØ StoryWeave · cast, scenes and map layers kept in this browser (our own studio code, 30 Dec 2026).
   Everything here also saves to the story folder Nero picks (cast.json, scenes/*.qs, layers.json), never to the MV
   project. */
(function () {
  const SW = window.SW, S = SW.state, store = SW.store;
  const key = k => k + ":" + (S.project ? S.project.title : "");

  let memo = null; SW.on(w => { if (w === "cast" || w === "project" || w === "edit" || w === "maps") memo = null; });
  /* ---------- cast: every character with a face, their face sheets and the moods Nero named ---------- */
  SW.cast = {
    own() { return store.get(key("cast"), {}); },
    saveOwn(c) { store.set(key("cast"), c); SW.emit("cast"); },
    /* built from the project: actors with faces, plus every speaker the maps give a face */
    list() {
      const p = S.project; if (!p) return [];
      if (memo && memo.p === p) return memo.v; const v = this._list(); memo = { p, v }; return v; },
    _list() {
      const p = S.project; if (!p) return [];
      const by = {}, own = this.own(), two = p.faceSets || {};
      /* Bust_ pictures are never used (old AI-made busts and stand-ins, Nero 1 Jan); Mirta and Aria are one person */
      const K = SW.kit, al = n => (K && K.alias ? K.alias(n) : n), bust = n => /^bust_/i.test(n || "");
      const get = name0 => { const name = al(name0); return by[name.toLowerCase()] = by[name.toLowerCase()] || { name, sheets: {}, uses: {}, lines: 0, actor: null }; };
      (p.files.Actors || []).forEach(a => { if (!a || !a.name) return; const c = get(a.name); c.actor = a; if (a.faceName && (!K || K.faceOk(a.faceName, a.faceIndex, a.characterName, a.characterIndex))) { c.sheets[a.faceName] = true; c.uses[a.faceName + ":" + (a.faceIndex | 0)] = (c.uses[a.faceName + ":" + (a.faceIndex | 0)] || 0) + 1000; } });
      if (SW.pack) SW.pack.names(p).forEach(n => get(n));
      p.maps.forEach(m => m.events.forEach(ev => ev.pages.forEach(pg => pg.steps.forEach(s => { if (s.t !== "say" || !s.who) return;
        const c = get(s.who); c.lines += s.lines.length; if (s.face && !bust(s.face)) { c.sheets[s.face] = true; const k = s.face + ":" + s.faceIndex; c.uses[k] = (c.uses[k] || 0) + 1; } }))));
      return Object.values(by).map(c => {
        const best = Object.keys(c.uses).sort((a, b) => c.uses[b] - c.uses[a])[0] || "";
        const [sheet, index] = best ? [best.replace(/:\d+$/, ""), +best.split(":").pop()] : ["", 0];
        const o = own[c.name] || {}, pk = K ? K.pick() : {}, fo = pk.faceOf && pk.faceOf[c.name.toLowerCase()];
        if (fo) { const [fs, fi] = fo.split(":"); o.sheet = o.sheet || fs; if (o.index == null) o.index = +fi; }
        const sheets = Object.keys(c.sheets).concat(o.extraSheets || []).filter((x, i, a) => a.indexOf(x) === i);
        /* an Art Desk face set: Name.png + Name_2.png (16 moods); the second sheet joins the picker and the mood guess */
        const set = sheets.map(s => s.replace(/_2$/, "")).find(s => two[s]) || null;
        if (set) { if (!sheets.includes(set)) sheets.unshift(set); if (!sheets.includes(set + "_2")) sheets.splice(sheets.indexOf(set) + 1, 0, set + "_2"); }
        const pf = !fo && !o.sheet && SW.pack && SW.pack.inGame(p) ? SW.pack.faceOf(c.name) : null;
        if (pf) return { name: c.name, sheet: pf.sheet, index: pf.index, moods: Object.assign({}, pf.moods, o.moods || {}), sheets: pf.sheets.concat(sheets.filter(x => !pf.sheets.includes(x))), set: null, lines: c.lines, actor: c.actor, pack: pf.pack, job: pf.job };
        return { name: c.name, sheet: o.sheet || sheet, index: o.index != null ? o.index : index, moods: o.moods || {}, sheets, set, lines: c.lines, actor: c.actor };
      }).filter(c => c.sheet || c.lines).sort((a, b) => (b.actor ? 1 : 0) - (a.actor ? 1 : 0) || b.lines - a.lines || a.name.localeCompare(b.name));
    },
    /* find which face sheets have a second sheet Name_2.png in img/faces (looked up once per project) */
    async probeSets() { const p = S.project; if (!p || p._probing) return; p._probing = true; const names = new Set();
      (p.files.Actors || []).forEach(a => { if (a && a.faceName) names.add(a.faceName); });
      p.maps.forEach(m => m.events.forEach(ev => ev.pages.forEach(pg => pg.steps.forEach(s => { if (s.t === "say" && s.face) names.add(s.face); }))));
      const found = {}; for (const n of names) { if (/_2$/.test(n)) { found[n.slice(0, -2)] = true; continue; } if (await p.image("img/faces/" + n + "_2.png")) found[n] = true; }
      p.faceSets = found; if (Object.keys(found).length) SW.emit("cast"); },
    get(name) { if (!name) return null; const n = String(SW.kit && SW.kit.alias ? SW.kit.alias(name) : name).toLowerCase(); return this.list().find(c => c.name.toLowerCase() === n) || null; },
    face(name, mood) { const c = this.get(name); return c && c.sheet ? SW.scene.guessFace(c, mood) : null; },
    setMood(name, word, value) { const own = this.own(), o = own[name] = own[name] || {}; o.moods = o.moods || {};
      String(word || "").toLowerCase().split(/[,;]+/).map(w => w.trim()).filter(Boolean).forEach(w => { if (value == null) delete o.moods[w]; else o.moods[w] = value; }); this.saveOwn(own); },
    setMoodsFor(name, value, words) { const own = this.own(), o = own[name] = own[name] || {}; o.moods = o.moods || {};
      Object.keys(o.moods).forEach(w => { if (String(o.moods[w]) === String(value)) delete o.moods[w]; });
      String(words || "").toLowerCase().split(/[,;]+/).map(w => w.trim()).filter(Boolean).forEach(w => { o.moods[w] = value; }); this.saveOwn(own); },
    setUsual(name, sheet, index) { const own = this.own(), o = own[name] = own[name] || {}; o.sheet = sheet; o.index = index; this.saveOwn(own); },
    async saveFolder() { return SW.writeStoryFile("cast.json", JSON.stringify(this.own(), null, 2)); },
    async loadFolder() { const dir = await SW.storyFolder(true); if (!dir) return 0;
      try { const fh = await dir.getFileHandle("cast.json"); const own = JSON.parse(await (await fh.getFile()).text()); this.saveOwn(own); return Object.keys(own).length; } catch (e) { return 0; } }
  };

  SW.on(what => { if (what === "project" && S.project) SW.cast.probeSets(); });

  /* ---------- scenes: kept here as text (autosaved), saved to scenes/<id>.qs in the story folder ---------- */
  SW.scenes = {
    raw() { return store.get(key("scenes"), {}); },
    all() { const r = this.raw(); return Object.keys(r).map(k => { const sc = SW.scene.parse(r[k].text); sc.saved = r[k].saved || ""; sc.changed = r[k].changed || ""; return sc; })
      .sort((a, b) => (parseInt(a.meta.step, 10) || 0) - (parseInt(b.meta.step, 10) || 0) || a.meta.title.localeCompare(b.meta.title)); },
    get(slug) { const r = this.raw()[slug]; if (!r) return null; const sc = SW.scene.parse(r.text); sc.saved = r.saved || ""; return sc; },
    put(sc, quiet) { const r = this.raw(); let slug = sc.meta.scene || SW.scene.slugify(sc.meta.title);
      if (sc._was && sc._was !== slug) delete r[sc._was];
      sc.meta.scene = slug; sc._was = slug; r[slug] = { text: SW.scene.serialize(sc), saved: (r[slug] && r[slug].saved) || "", changed: new Date().toISOString() };
      store.set(key("scenes"), r); if (!quiet) SW.emit("scenes"); return slug; },
    unique(title) { const r = this.raw(); let s = SW.scene.slugify(title), n = 2; const base = s; while (r[s]) s = base + "-" + n++; return s; },
    remove(slug) { const r = this.raw(); delete r[slug]; store.set(key("scenes"), r); SW.emit("scenes"); },
    async saveFolder(sc) { const where = await SW.writeStoryFile("scenes/" + sc.meta.scene + ".qs", SW.scene.serialize(sc));
      const r = this.raw(); if (r[sc.meta.scene]) { r[sc.meta.scene].saved = new Date().toISOString(); store.set(key("scenes"), r); } return where; },
    async loadFolder() { const dir = await SW.storyFolder(true); if (!dir) return -1; let sub; try { sub = await dir.getDirectoryHandle("scenes", { create: true }); } catch (e) { return -1; }
      const r = this.raw(); let n = 0;
      for await (const [name, fh] of sub.entries()) { if (fh.kind !== "file" || !/\.qs$/i.test(name)) continue; const text = await (await fh.getFile()).text(); const sc = SW.scene.parse(text);
        r[sc.meta.scene] = { text, saved: new Date().toISOString(), changed: "" }; n++; }
      store.set(key("scenes"), r); SW.emit("scenes"); return n; },
    on(mapId) { return this.all().filter(sc => sc.meta.map && +String(sc.meta.map).split(/\s+/)[0] === mapId); },
    place(slug, mapId, x, y, spot) { const sc = this.get(slug); if (!sc) return; sc._was = slug; sc.meta.map = mapId + " " + x + " " + y; sc.meta.spot = spot || ""; this.put(sc); }
  };

  /* ---------- map layers: hidden skips, glitch spots, hints ---------- */
  SW.layers = {
    KINDS: { skip: { label: "Hidden skip", icon: "⤳", color: "#7C8C22" }, glitch: { label: "Glitch spot", icon: "⌁", color: "#7A4E86" }, hint: { label: "Hint", icon: "?", color: "#D99A1E" } },
    all() { return store.get(key("layers"), []); },
    on(mapId) { return this.all().filter(m => m.mapId === mapId); },
    put(m) { const a = this.all(); const i = a.findIndex(x => x.id === m.id); if (i >= 0) a[i] = m; else a.push(Object.assign({ id: "m" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5) }, m)); store.set(key("layers"), a); SW.emit("layers"); },
    remove(id) { store.set(key("layers"), this.all().filter(m => m.id !== id)); SW.emit("layers"); },
    shown() { return store.get("layersShown", { skip: true, glitch: true, hint: true }); },
    toggle(k) { const s = this.shown(); s[k] = !s[k]; store.set("layersShown", s); SW.emit("layers"); },
    async saveFolder() { return SW.writeStoryFile("layers.json", JSON.stringify(this.all(), null, 2)); }
  };
})();
