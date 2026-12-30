/* TZERØ StoryWeave · Sound model (our own studio code, 30 Dec 2026).
   Every sound the game plays and where: map music and background sound, events (music, sounds, jingles, move-route
   sounds), common events, fights and the system sounds. Plus StoryWeave's own placed sounds (ambient spots on a map,
   with a reach and a story-step range) for the story runner. Pure data, no DOM: tested in Node. */
(function (root) {
  const SW = root.SW = root.SW || {};
  const KINDS = { bgm: { label: "Music", one: "music" }, bgs: { label: "Background", one: "background sound" }, me: { label: "Jingles", one: "jingle" }, se: { label: "Sounds", one: "sound" } };
  const CMD = { 241: "bgm", 245: "bgs", 249: "me", 250: "se", 132: "bgm", 133: "me", 139: "me", 140: "bgm" };
  const CMD_WHY = { 241: "plays music", 245: "plays a background sound", 249: "plays a jingle", 250: "plays a sound", 132: "sets the battle music", 133: "sets the victory jingle", 139: "sets the defeat jingle", 140: "sets a vehicle's music" };
  const SYS_SE = ["Cursor", "OK", "Cancel", "Buzzer", "Equip", "Save", "Load", "Battle start", "Escape", "Enemy attack", "Enemy damage", "Enemy collapse", "Boss collapse 1", "Boss collapse 2",
    "Actor damage", "Actor collapse", "Recovery", "Miss", "Evasion", "Magic evasion", "Magic reflection", "Shop", "Use item", "Use skill"];

  function scanList(list, where, out) {
    (list || []).forEach((c, i) => { const p = c.parameters || [];
      if (CMD[c.code] && p[0] && p[0].name) out.push(Object.assign({ kind: CMD[c.code], name: p[0].name, volume: p[0].volume, pitch: p[0].pitch, pan: p[0].pan, why: CMD_WHY[c.code], at: i }, where));
      if (c.code === 242 || c.code === 246) out.push(Object.assign({ kind: c.code === 242 ? "bgm" : "bgs", name: "", fade: p[0], why: c.code === 242 ? "fades the music out" : "fades the background out", at: i }, where));
      if (c.code === 205 && p[1] && p[1].list) p[1].list.forEach(m => { if (m.code === 44 && m.parameters && m.parameters[0] && m.parameters[0].name) out.push(Object.assign({ kind: "se", name: m.parameters[0].name, volume: m.parameters[0].volume, pitch: m.parameters[0].pitch, pan: m.parameters[0].pan, why: "a sound in a move route", at: i }, where)); });
    });
  }
  /* maps: [{id, name, raw}] ; files: System, CommonEvents, Troops */
  function cues(maps, files) {
    const out = [];
    (maps || []).forEach(m => { const r = m.raw || {};
      if (r.autoplayBgm && r.bgm && r.bgm.name) out.push({ kind: "bgm", name: r.bgm.name, volume: r.bgm.volume, pitch: r.bgm.pitch, pan: r.bgm.pan, type: "map", mapId: m.id, mapName: m.name, why: "map music" });
      if (r.autoplayBgs && r.bgs && r.bgs.name) out.push({ kind: "bgs", name: r.bgs.name, volume: r.bgs.volume, pitch: r.bgs.pitch, pan: r.bgs.pan, type: "map", mapId: m.id, mapName: m.name, why: "map background sound" });
      (r.events || []).forEach(ev => { if (!ev) return; (ev.pages || []).forEach((pg, k) => { const c = pg.conditions || {};
        scanList(pg.list, { type: "event", mapId: m.id, mapName: m.name, eventId: ev.id, eventName: ev.name || "EV" + ev.id, page: k + 1, x: ev.x, y: ev.y, step: c.variableValid && c.variableId === ((SW.CQ && SW.CQ.stepVar) || 1) ? c.variableValue : null }, out); }); }); });
    ((files && files.CommonEvents) || []).forEach(ce => ce && scanList(ce.list, { type: "common", commonId: ce.id, eventName: ce.name || "Common event " + ce.id, mapName: "Common event" }, out));
    ((files && files.Troops) || []).forEach(t => t && (t.pages || []).forEach((pg, k) => scanList(pg.list, { type: "troop", troopId: t.id, eventName: t.name, mapName: "Fight", page: k + 1 }, out)));
    const sys = (files && files.System) || {};
    [["titleBgm", "bgm", "title screen music"], ["battleBgm", "bgm", "battle music"], ["victoryMe", "me", "victory jingle"], ["defeatMe", "me", "defeat jingle"], ["gameoverMe", "me", "game over jingle"]]
      .forEach(([k, kind, why]) => { const a = sys[k]; if (a && a.name) out.push({ kind, name: a.name, volume: a.volume, pitch: a.pitch, pan: a.pan, type: "system", key: k, mapName: "System", why }); });
    (sys.sounds || []).forEach((a, i) => { if (a && a.name) out.push({ kind: "se", name: a.name, volume: a.volume, pitch: a.pitch, pan: a.pan, type: "system", key: "sounds." + i, mapName: "System", why: "system sound: " + (SYS_SE[i] || i) }); });
    return out;
  }

  /* how many times each file is used (cues and placed sounds); library = {bgm:[names], ...} or null when unknown */
  function usage(list, placed, library) {
    const u = {}; Object.keys(KINDS).forEach(k => { u[k] = {}; });
    list.forEach(c => { if (c.name) u[c.kind][c.name] = (u[c.kind][c.name] || 0) + 1; });
    (placed || []).forEach(p => { if (p.name && u[p.kind]) u[p.kind][p.name] = (u[p.kind][p.name] || 0) + 1; });
    const missing = [], unused = [];
    if (library) Object.keys(KINDS).forEach(k => { const have = new Set(library[k] || []);
      Object.keys(u[k]).forEach(n => { if (!have.has(n)) missing.push({ kind: k, name: n, uses: u[k][n] }); });
      (library[k] || []).forEach(n => { if (!u[k][n]) unused.push({ kind: k, name: n }); }); });
    return { uses: u, missing, unused };
  }

  /* music on one map through the story: the map's own, then every event page that changes it, by step */
  function musicByStep(mapId, list) {
    const rows = list.filter(c => c.mapId === mapId && (c.kind === "bgm" || c.kind === "bgs") && (c.type === "map" || c.type === "event"))
      .map(c => ({ step: c.type === "map" ? -1 : (c.step == null ? 0 : c.step), cue: c })).sort((a, b) => a.step - b.step);
    return rows;
  }

  /* gentle notes */
  function checks(list, maps, use, placed) {
    const out = []; const add = (key, title, why, items) => { if (items.length) out.push({ key, title, why, items }); };
    add("snd-missing", "Sounds the game asks for but the audio folder doesn't have", "They play nothing in the game. Maybe renamed or not copied.", use.missing.map(m => ({ label: m.name, detail: KINDS[m.kind].one + " · used " + m.uses + "×" })));
    add("snd-silent", "Maps without music", "Fine for quiet places; worth a look for towns and fields.", (maps || []).filter(m => (m.raw.events || []).some(Boolean) && !list.some(c => c.mapId === m.id && c.kind === "bgm" && c.name)).map(m => ({ label: m.name, mapId: m.id })));
    add("snd-loud", "Very loud", "Volume above 95. MV's default is 90.", list.filter(c => c.volume > 95).map(c => ({ label: c.name, detail: c.volume + " · " + (c.eventName || c.mapName), mapId: c.mapId, eventId: c.eventId, page: c.page })));
    add("snd-unused", "Audio files nothing uses", "In the audio folder but never played. Fine for spares.", use.unused.map(m => ({ label: m.name, detail: KINDS[m.kind].one })));
    add("snd-placed-nostep", "Placed sounds with no steps", "They play at every story step. Set a range if they belong to a moment.", (placed || []).filter(p => p.from == null && p.to == null).map(p => ({ label: p.name, detail: "placed", mapId: p.mapId })));
    return out;
  }

  /* our own placed sound: an ambient spot on a map */
  function place(name, kind, mapId, x, y) { return { id: "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), kind: kind || "bgs", name, mapId, x, y, radius: 4, volume: 80, pitch: 100, from: null, to: null, note: "" }; }
  function activeAt(p, step) { return (p.from == null || step >= p.from) && (p.to == null || step <= p.to); }
  /* how loud a placed sound is at a tile: full inside half the reach, fading to nothing at the edge */
  function loudnessAt(p, x, y) { const d = Math.hypot(x - p.x, y - p.y), r = Math.max(1, p.radius); if (d >= r) return 0; return Math.round(p.volume * (d <= r / 2 ? 1 : 1 - (d - r / 2) / (r / 2))); }
  function exportPlaced(placed) { return { format: "tzero-storyweave-sounds/1", sounds: placed.map(p => ({ kind: p.kind, name: p.name, mapId: p.mapId, x: p.x, y: p.y, radius: p.radius, volume: p.volume, pitch: p.pitch, from: p.from, to: p.to, note: p.note })) }; }
  function audioObj(name, volume, pitch, pan) { return { name: name || "", volume: volume == null ? 90 : volume, pitch: pitch == null ? 100 : pitch, pan: pan || 0 }; }

  SW.soundm = { KINDS, SYS_SE, cues, usage, musicByStep, checks, place, activeAt, loudnessAt, exportPlaced, audioObj };
})(typeof window !== "undefined" ? window : globalThis);
