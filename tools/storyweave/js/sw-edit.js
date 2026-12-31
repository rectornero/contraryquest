/* TZERØ StoryWeave · the edit layer (our own studio code, 30 Dec 2026).
   Every tool that changes game data (battles, database, maps, events) goes through SW.edit. Changes are kept aside in
   this browser, shown everywhere as if they were real, listed in "Changes", and only reach the RPG Maker project when
   Nero presses "Write to a game copy". That step writes into a COPY of the project that Nero picks (it refuses the
   folder open as the project), first saving every file it will overwrite into backup-<date-time>/ inside that copy.
   Nothing else in StoryWeave writes game files. Writing into the real project folder waits for Nero's own OK.

   Files are MV's own: "Troops", "Enemies", "Items", "Weapons", "Armors", "Skills", "Classes", "Actors", "States",
   "CommonEvents", "System" (id 0 = the whole object) and "Map" (id = map id; the value is the fields to replace in
   MapXXX.json, for example { encounterList, encounterStep } or { data } or { events }).

     SW.edit.get("Troops", 3)          the troop as it is now (with Nero's change if he made one)
     SW.edit.list("Enemies")           the whole list with changes laid over it ([null, {...}, ...] like MV)
     SW.edit.put("Troops", 3, troop, "Moved the slimes")   keep a change (whole object; for "Map", only the fields)
     SW.edit.revert("Troops", 3)       drop a change
     SW.edit.changes()                 [{file, id, label, when}]
     SW.edit.undo() / redo()           step back / forward through puts and reverts (also Ctrl Z / Ctrl Y)
     SW.edit.batch(() => { ...puts })  many puts as one undo step (a paint stroke)
     SW.on((what, d) => what === "edit" && ...)   d = { file, id }                                         */
(function () {
  const SW = window.SW, S = SW.state, store = SW.store;
  const key = () => "edits:" + (S.project ? S.project.title : "");
  const clone = o => o == null ? o : JSON.parse(JSON.stringify(o));
  const FILES = ["Actors", "Classes", "Skills", "Items", "Weapons", "Armors", "Enemies", "Troops", "States", "CommonEvents", "System", "MapInfos", "Map", "CQ_MapBattle"];
  const WHOLE = ["System", "CQ_MapBattle"]; // one object per file, id 0 (CQ_MapBattle = the on-map battle plugin's data/CQ_MapBattle.json)

  function raw() { return store.get(key(), {}); }
  function save(r) { store.set(key(), r); }
  /* undo history: snapshots of the touched entries, in memory for this session */
  let past = [], future = [], open = null;
  function snap(file, id) { const r = raw(); return { file, id: +id, before: r[file] && r[file][id] ? clone(r[file][id]) : null }; }
  function record(entries) { if (open) { entries.forEach(e => { if (!open.some(x => x.file === e.file && x.id === e.id)) open.push(e); }); return; } past.push(entries); if (past.length > 200) past.shift(); future = []; }
  function restore(entries) { const r = raw(), back = entries.map(e => snap(e.file, e.id));
    entries.forEach(e => { r[e.file] = r[e.file] || {}; if (e.before) r[e.file][e.id] = e.before; else delete r[e.file][e.id]; if (!Object.keys(r[e.file]).length) delete r[e.file]; });
    save(r); entries.forEach(e => SW.emit("edit", { file: e.file, id: e.id })); return back; }
  function original(file, id) {
    const p = S.project; if (!p) return null;
    if (file === "Map") { const m = p.byId[id]; return m && m.raw ? m.raw : null; }
    if (WHOLE.includes(file)) return p.files[file] || null;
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
      record([snap(file, id)]);
      const r = raw(); r[file] = r[file] || {};
      const prev = r[file][id]; let v = clone(value);
      if (file === "Map" && prev) v = Object.assign({}, prev.value, v);
      if (file !== "Map" && v && typeof v === "object" && "id" in v) v.id = +id;
      r[file][id] = { value: v, label: label || (prev && prev.label) || "", when: new Date().toISOString() };
      save(r); SW.emit("edit", { file, id: +id });
    },
    revert(file, id) { const r = raw(); if (r[file] && r[file][id]) record([snap(file, id)]); if (r[file]) { delete r[file][id]; if (!Object.keys(r[file]).length) delete r[file]; save(r); SW.emit("edit", { file, id: +id }); } },
    revertAll() { const r = raw(), all = []; Object.keys(r).forEach(f => Object.keys(r[f]).forEach(id => all.push(snap(f, id)))); if (all.length) record(all); save({}); SW.emit("edit", {}); },
    undo() { const e = past.pop(); if (!e) return false; future.push(restore(e)); return true; },
    redo() { const e = future.pop(); if (!e) return false; past.push(restore(e)); return true; },
    batch(fn) { const outer = !open; if (outer) open = []; try { fn(); } finally { if (outer) { const e = open; open = null; if (e.length) record(e); } } },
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
      let dir = null;
      if (SW.http && SW.http.on) { /* served by weaver_server.py: the copies folder, no picking; the server refuses the project */
        const list = await SW.http.copies();
        if (!list.length) { SW.modal("No game copy yet", "Copy the game folder into\n" + "Desktop\\Claude\\ContraryQuest\\weaver-copies\\\n(or the copies folder in weaver-folders.ini), then press Write again.\n\nRPG Weaver never writes into the game itself.", []); return false; }
        dir = list.length === 1 ? list[0] : await new Promise(res => SW.modal("Write into which copy?", list.map(d => d.name).join("\n"), list.map(d => ({ label: d.name, run: ov => { ov.classList.add("hidden"); res(d); } }))));
        if (!dir) return false;
      } else {
        if (!window.showDirectoryPicker) { SW.toast("This browser can't write folders: use Chrome or Edge."); return false; }
        try { dir = await window.showDirectoryPicker({ id: "sw-testcopy", mode: "readwrite" }); } catch (e) { return false; }
      }
      if (p.src && p.src.handle && !p.src.handle.http && await dir.isSameEntry(p.src.handle)) { SW.toast("That is the project folder itself. Pick a copy of it (for now RPG Weaver writes only into copies)."); return false; }
      try { await dir.getFileHandle("Game.rpgproject"); } catch (e) { try { await (await dir.getDirectoryHandle("data")).getFileHandle("System.json"); } catch (e2) { SW.toast("That folder is not an RPG Maker MV project copy (no Game.rpgproject or data/System.json)."); return false; } }
      const files = [...new Set(list.map(c => this.fileName(c.file, c.id)))];
      const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
      const bdir = await dir.getDirectoryHandle("backup-" + stamp, { create: true });
      const walk = async path => { const parts = path.split("/"); let d = dir; for (let i = 0; i < parts.length - 1; i++) d = await d.getDirectoryHandle(parts[i]); return d.getFileHandle(parts[parts.length - 1]); };
      const read = async path => JSON.parse(await (await (await walk(path)).getFile()).text());
      // 1. backup every file we will touch, as it is on disk now
      for (const f of files) { let text; try { text = await (await (await walk(f)).getFile()).text(); } catch (e) { continue; } const w = await (await bdir.getFileHandle(f.split("/").pop(), { create: true })).createWritable(); await w.write(text); await w.close(); }
      // 2. write: read the file fresh from disk, lay the changes over it, write it back
      const r = raw();
      for (const f of files) {
        let data; const isNew = /CQ_MapBattle|Map\d+\.json$/.test(f); try { data = await read(f); } catch (e) { data = isNew ? {} : null; } if (data == null) throw new Error(f + " is missing in the copy");
        const m = f.match(/Map(\d+)\.json$/);
        if (m) Object.assign(data, r.Map[+m[1]].value);
        else { const name = f.match(/data\/(\w+)\.json/)[1], ch = r[name] || {};
          if (WHOLE.includes(name)) data = Object.assign(data, ch[0].value); else Object.keys(ch).forEach(id => { while (data.length <= +id) data.push(null); data[+id] = ch[id].value; }); }
        const fh = isNew ? await (await dir.getDirectoryHandle("data")).getFileHandle(f.split("/").pop(), { create: true }) : await walk(f); const w = await fh.createWritable(); await w.write(JSON.stringify(data)); await w.close();
      }
      const log = new Date().toISOString() + "  wrote " + files.join(", ") + "  backup backup-" + stamp + "\n";
      try { const lf = await dir.getFileHandle("storyweave-writes.log", { create: true }), old = await (await lf.getFile()).text(), w = await lf.createWritable(); await w.write(old + log); await w.close(); } catch (e) { }
      past = []; future = []; save({}); SW.emit("edit", {});
      SW.modal("Written to the copy “" + dir.name + "”", files.length + " file" + (files.length === 1 ? "" : "s") + " written:\n" + files.join("\n") + "\n\nThe old files are in backup-" + stamp + " inside that folder, and storyweave-writes.log lists every write.\n\nOpen the copy in RPG Maker MV to try it.", []);
      return true;
    }
  };

  /* the Changes panel: a chip in the top bar with the count, opens a list with undo and Write to a game copy */
  function chip() {
    const bar = document.querySelector("header") || document.body; let c = document.getElementById("changes");
    if (!c) { c = SW.dom.h("button", { id: "changes", class: "changes hidden", title: "Changes kept aside, not in the game yet", onclick: panel }); const find = document.getElementById("find"); find && find.parentNode ? find.parentNode.insertBefore(c, find.nextSibling) : bar.appendChild(c); }
    const n = S.project ? SW.edit.count() : 0; c.textContent = n + " change" + (n === 1 ? "" : "s"); c.classList.toggle("hidden", !n);
  }
  function panel() {
    const { h } = SW.dom, list = SW.edit.changes(), old = document.getElementById("changespanel"); if (old) { old.remove(); return; }
    const box = h("div", { id: "changespanel", class: "panel" },
      h("div", { class: "fphead" }, h("b", null, "Changes, not in the game yet"), h("button", { class: "x", onclick: () => box.remove() }, "×")),
      h("p", { class: "muted", style: { margin: "0 0 8px", fontSize: "13px" } }, "They show everywhere in RPG Weaver. “Write to a game copy” asks for a copy of your project folder, saves the old files there in backup-<date>, then writes. Your real project is never touched."),
      ...list.map(c => h("div", { class: "chrow" }, h("span", { class: "chip" }, c.file === "Map" ? "Map" : c.file.replace(/s$/, "")), h("b", null, SW.edit.nameOf(c.file, c.id)), h("span", { class: "muted" }, c.label || ""),
        h("button", { class: "btn small ghost", onclick: () => { SW.edit.revert(c.file, c.id); box.remove(); panel(); } }, "Undo"))),
      h("div", { style: { display: "flex", gap: "8px", justifyContent: "space-between", marginTop: "10px" } },
        h("button", { class: "btn small ghost", onclick: () => SW.modal("Undo every change?", "All " + list.length + " changes kept aside are dropped. The game files are not touched.", [{ label: "Undo all", run: ov => { SW.edit.revertAll(); ov.classList.add("hidden"); box.remove(); } }]) }, "Undo all"),
        h("button", { class: "btn small solid", onclick: () => SW.modal("Write " + list.length + " change" + (list.length === 1 ? "" : "s") + " to a game copy?", "These files will change in the copy:\n" + [...new Set(list.map(c => SW.edit.fileName(c.file, c.id)))].join("\n") + "\n\nNext you pick a COPY of your project folder. The old files are saved in backup-<date> inside it first.", [{ label: "Pick the copy and write", solid: true, run: async ov => { ov.classList.add("hidden"); box.remove(); try { await SW.edit.writeToGame(); } catch (e) { SW.toast("Stopped, nothing more written: " + e.message); } } }]) }, "Write to a game copy")));
    document.body.appendChild(box);
  }
  SW.on((w, e) => { if (w === "edit" || w === "project") chip();
    if (w === "project") { past = []; future = []; } });
  document.addEventListener("keydown", e => { if (!(e.ctrlKey || e.metaKey) || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || !S.project) return;
    const k = e.key.toLowerCase(); if (k === "z" && !e.shiftKey) { if (SW.edit.undo()) { SW.toast("Undone"); e.preventDefault(); } } else if (k === "y" || (k === "z" && e.shiftKey)) { if (SW.edit.redo()) { SW.toast("Redone"); e.preventDefault(); } } });
})();
