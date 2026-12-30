/* TZERØ StoryWeave · the edit layer (our own studio code, 30 Dec 2026).
   Every tool that changes game data (battles, database, maps, events) goes through SW.edit. Changes are kept aside in
   this browser, shown everywhere as if they were real, listed in "Changes", and only reach the RPG Maker project when
   Nero presses "Write to the game". That step first copies every file it will touch into the story folder
   (backups/data-<date-time>/), then writes. Nothing else in StoryWeave writes into the MV project.

   Files are MV's own: "Troops", "Enemies", "Items", "Weapons", "Armors", "Skills", "Classes", "Actors", "States",
   "CommonEvents", "System" (id 0 = the whole object) and "Map" (id = map id; the value is the fields to replace in
   MapXXX.json, for example { encounterList, encounterStep } or { data } or { events }).

     SW.edit.get("Troops", 3)          the troop as it is now (with Nero's change if he made one)
     SW.edit.list("Enemies")           the whole list with changes laid over it ([null, {...}, ...] like MV)
     SW.edit.put("Troops", 3, troop, "Moved the slimes")   keep a change (whole object; for "Map", only the fields)
     SW.edit.revert("Troops", 3)       drop a change
     SW.edit.changes()                 [{file, id, label, when}]
     SW.on((what, d) => what === "edit" && ...)   d = { file, id }                                         */
(function () {
  const SW = window.SW, S = SW.state, store = SW.store;
  const key = () => "edits:" + (S.project ? S.project.title : "");
  const clone = o => o == null ? o : JSON.parse(JSON.stringify(o));
  const FILES = ["Actors", "Classes", "Skills", "Items", "Weapons", "Armors", "Enemies", "Troops", "States", "CommonEvents", "System", "Map"];

  function raw() { return store.get(key(), {}); }
  function save(r) { store.set(key(), r); }
  function original(file, id) {
    const p = S.project; if (!p) return null;
    if (file === "Map") { const m = p.byId[id]; return m && m.raw ? m.raw : null; }
    if (file === "System") return p.files.System || null;
    const arr = p.files[file]; return arr ? arr[id] || null : null;
  }

  SW.edit = {
    FILES,
    has(file, id) { const r = raw(); return !!(r[file] && r[file][id]); },
    get(file, id) {
      const r = raw(), e = r[file] && r[file][id];
      if (!e) return original(file, id);
      if (file === "Map") return Object.assign({}, original(file, id) || {}, e.value);
      return e.value;
    },
    list(file) { const p = S.project; if (!p) return [];
      const base = (p.files[file] || []).slice(), r = raw()[file] || {};
      Object.keys(r).forEach(id => { base[+id] = r[id].value; }); return base; },
    nextId(file) { const l = this.list(file); return Math.max(0, l.length - 1, ...l.map((x, i) => x ? i : 0)) + 1; },
    put(file, id, value, label) {
      if (!FILES.includes(file)) throw new Error("SW.edit: unknown file " + file);
      const r = raw(); r[file] = r[file] || {};
      const prev = r[file][id]; let v = clone(value);
      if (file === "Map" && prev) v = Object.assign({}, prev.value, v);
      if (file !== "Map" && v && typeof v === "object" && "id" in v) v.id = +id;
      r[file][id] = { value: v, label: label || (prev && prev.label) || "", when: new Date().toISOString() };
      save(r); SW.emit("edit", { file, id: +id });
    },
    revert(file, id) { const r = raw(); if (r[file]) { delete r[file][id]; if (!Object.keys(r[file]).length) delete r[file]; save(r); SW.emit("edit", { file, id: +id }); } },
    revertAll() { save({}); SW.emit("edit", {}); },
    changes() { const r = raw(), out = [];
      Object.keys(r).forEach(f => Object.keys(r[f]).forEach(id => out.push({ file: f, id: +id, label: r[f][id].label, when: r[f][id].when })));
      return out.sort((a, b) => (a.when < b.when ? 1 : -1)); },
    count() { return this.changes().length; },
    fileName(file, id) { return file === "Map" ? "data/Map" + String(id).padStart(3, "0") + ".json" : "data/" + file + ".json"; },
    nameOf(file, id) { const v = this.get(file, id); if (file === "Map") { const m = S.project.byId[id]; return m ? m.name : "Map " + id; } return v && v.name ? v.name : file + " " + id; },

    /* the only door into the MV project: backup first, then write; MV's own compact JSON */
    async writeToGame() {
      const p = S.project, list = this.changes();
      if (!list.length) { SW.toast("Nothing to write: no changes yet."); return false; }
      if (!p || !p.src || !p.src.handle) { SW.toast("Open your project folder with “Open” to write to it (the demo and file lists are read-only)."); return false; }
      const dir = p.src.handle;
      if ((await dir.requestPermission({ mode: "readwrite" })) !== "granted") { SW.toast("Writing was not allowed, nothing changed."); return false; }
      const story = await SW.storyFolder(true); if (!story) { SW.toast("Pick your story folder first: the backup goes there."); return false; }
      const files = [...new Set(list.map(c => this.fileName(c.file, c.id)))];
      const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
      const bdir = await (await (await story.getDirectoryHandle("backups", { create: true })).getDirectoryHandle("data-" + stamp, { create: true }));
      const walk = async path => { const parts = path.split("/"); let d = dir; for (let i = 0; i < parts.length - 1; i++) d = await d.getDirectoryHandle(parts[i]); return d.getFileHandle(parts[parts.length - 1]); };
      const read = async path => JSON.parse(await (await (await walk(path)).getFile()).text());
      // 1. backup every file we will touch, as it is on disk now
      for (const f of files) { const text = await (await (await walk(f)).getFile()).text(); const w = await (await bdir.getFileHandle(f.split("/").pop(), { create: true })).createWritable(); await w.write(text); await w.close(); }
      // 2. write: read the file fresh from disk, lay the changes over it, write it back
      const r = raw();
      for (const f of files) {
        let data = await read(f); const m = f.match(/Map(\d+)\.json$/);
        if (m) Object.assign(data, r.Map[+m[1]].value);
        else { const name = f.match(/data\/(\w+)\.json/)[1], ch = r[name] || {};
          if (name === "System") data = Object.assign(data, ch[0].value); else Object.keys(ch).forEach(id => { while (data.length <= +id) data.push(null); data[+id] = ch[id].value; }); }
        const w = await (await walk(f)).createWritable(); await w.write(JSON.stringify(data)); await w.close();
      }
      SW.logWrite && SW.logWrite(files, "backups/data-" + stamp);
      save({}); SW.emit("edit", {});
      SW.modal("Written to the game", files.length + " file" + (files.length === 1 ? "" : "s") + " written:\n" + files.join("\n") + "\n\nBackup of the old files: backups/data-" + stamp + " in your story folder.\n\nIf RPG Maker MV has the project open, it still shows the old data until it reloads the project; saving there before that would write the old data back.", []);
      return true;
    }
  };

  /* the Changes panel: a chip in the top bar with the count, opens a list with revert and Write to the game */
  function chip() {
    const bar = document.querySelector("header") || document.body; let c = document.getElementById("changes");
    if (!c) { c = SW.dom.h("button", { id: "changes", class: "changes hidden", title: "Changes kept aside, not in the game yet", onclick: panel }); const find = document.getElementById("find"); find && find.parentNode ? find.parentNode.insertBefore(c, find.nextSibling) : bar.appendChild(c); }
    const n = S.project ? SW.edit.count() : 0; c.textContent = n + " change" + (n === 1 ? "" : "s"); c.classList.toggle("hidden", !n);
  }
  function panel() {
    const { h } = SW.dom, list = SW.edit.changes(), old = document.getElementById("changespanel"); if (old) { old.remove(); return; }
    const box = h("div", { id: "changespanel", class: "panel" },
      h("div", { class: "fphead" }, h("b", null, "Changes, not in the game yet"), h("button", { class: "x", onclick: () => box.remove() }, "×")),
      h("p", { class: "muted", style: { margin: "0 0 8px", fontSize: "13px" } }, "They show everywhere in StoryWeave. “Write to the game” copies the old files to your story folder first, then writes."),
      ...list.map(c => h("div", { class: "chrow" }, h("span", { class: "chip" }, c.file === "Map" ? "Map" : c.file.replace(/s$/, "")), h("b", null, SW.edit.nameOf(c.file, c.id)), h("span", { class: "muted" }, c.label || ""),
        h("button", { class: "btn small ghost", onclick: () => { SW.edit.revert(c.file, c.id); box.remove(); panel(); } }, "Undo"))),
      h("div", { style: { display: "flex", gap: "8px", justifyContent: "space-between", marginTop: "10px" } },
        h("button", { class: "btn small ghost", onclick: () => SW.modal("Undo every change?", "All " + list.length + " changes kept aside are dropped. The game files are not touched.", [{ label: "Undo all", run: ov => { SW.edit.revertAll(); ov.classList.add("hidden"); box.remove(); } }]) }, "Undo all"),
        h("button", { class: "btn small solid", onclick: () => SW.modal("Write " + list.length + " change" + (list.length === 1 ? "" : "s") + " to the game?", "These files in your MV project will change:\n" + [...new Set(list.map(c => SW.edit.fileName(c.file, c.id)))].join("\n") + "\n\nThe old files are copied to backups/ in your story folder first.", [{ label: "Write to the game", solid: true, run: async ov => { ov.classList.add("hidden"); box.remove(); try { await SW.edit.writeToGame(); } catch (e) { SW.toast("Stopped, nothing more written: " + e.message); } } }]) }, "Write to the game")));
    document.body.appendChild(box);
  }
  SW.on(w => { if (w === "edit" || w === "project") chip(); });
})();
