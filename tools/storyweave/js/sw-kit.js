/* RPG Weaver · story kit (our own studio code, 31 Dec 2026): what the game knows (people, places, music, foes, items),
   shared by Write, Cast & props, the reader and the weave. Faces where a character has one, the map sprite where not
   (Nero 31 Dec). Music plays from the game's own audio folder, in this browser only. */
(function () {
  const SW = window.SW, S = SW.state, { h } = SW.dom;
  const ic = n => h("i", { class: "ic", html: SW.iconSvg(n) });
  let player = null, playing = "";
  /* ---------- what the game knows: people, places, music, foes, items ---------- */
  /* The cast picker (Nero 1 Jan): the party from the database plus the Fourleaves people of the Prologue, not every
     event with a sprite. Nero can add or take out names in Cast & props; "face off" keeps a character on their map
     sprite (Agata: no AI-made faces). allNames() is everyone the game knows, for reading text and checks. */
  const FOURLEAVES = ["Agata", "Marco", "Lena", "Chiara", "Nina", "Ottilie", "Pina", "Bice", "Bruna", "Lia", "Greta", "Fabio", "Pietro",
    "Rosa", "Tommaso", "Old Bepi", "Old Gino", "Father Anselmo", "Sister Clara"];
  const SPRITE_ONLY = ["Agata"];
  /* the same person under two names (guesses Nero confirms in Cast & props → Who is who) */
  const ALIAS = { mirta: "Aria", "mirta (aria)": "Aria", "innkeeper pina": "Pina", "agata (wake-up)": "Agata" };
  /* MV's own sample actors, left in the database from the new-project template */
  const MV_SAMPLE = ["harold", "therese", "marsha", "lucius"];
  /* Bust_ pictures are the old AI-made "Storybook ink" busts (LIC-009) or stand-ins: never shown (Nero 1 Jan) */
  const isBust = n => /^bust_/i.test(String(n || ""));
  const RTP = /^(actor\d|people\d|evil|monster|nature|sf_)/i;
  function alias(who) { const k = String(who || "").toLowerCase().trim(), o = pick().alias || {}; return o[k] || ALIAS[k] || who; }
  /* a face that belongs to this character: not a bust, and either the pack's own face file or the same RTP set as the sprite */
  function faceOk(faceName, faceIndex, chr, chrIndex) { if (!faceName || isBust(faceName)) return false; if (!RTP.test(faceName)) return true; return faceName === chr && (faceIndex | 0) === (chrIndex | 0); }
  /* where a character's map sprite comes from: the database actor, else the events that carry the name (most used wins) */
  function spriteOf(who) { const p = S.project; if (!p) return null; const name = alias(who), n = String(name || "").toLowerCase(), c = pick();
    if (c.spriteOf && c.spriteOf[n]) { const [cn, ci] = c.spriteOf[n].split(":"); return { characterName: cn, characterIndex: +ci, from: "your pick", n: 0 }; }
    const pk = SW.pack && SW.pack.inGame(p) ? SW.pack.spriteOf(name) : null; if (pk) return Object.assign({ n: 0 }, pk);
    const a = p.actorByName[n]; if (a && a.characterName) return { characterName: a.characterName, characterIndex: a.characterIndex | 0, from: "the database", n: 0 };
    const base = e => String(e || "").toLowerCase().replace(/\s*\(.*\)\s*$/, "").trim(), cnt = {}, maps = {};
    p.maps.forEach(m => m.events.forEach(e => { const en = base(e.name), full = String(e.name || "").toLowerCase();
      if (!(en === n || ALIAS[full] === name || ALIAS[en] === name || (en.endsWith(" " + n) && en.split(" ").length === 2))) return;
      e.pages.forEach(pg => { const im = pg.image; if (!im || !im.characterName || /^[!$]/.test(im.characterName) && /^\$/.test(im.characterName) === false && /^!/.test(im.characterName)) return;
        const k = im.characterName + ":" + (im.characterIndex | 0); cnt[k] = (cnt[k] || 0) + 1; (maps[k] = maps[k] || new Set()).add(m.name); }); }));
    const best = Object.keys(cnt).sort((x, y) => cnt[y] - cnt[x])[0]; if (!best) return null;
    const [cn, ci] = best.split(":"); return { characterName: cn, characterIndex: +ci, from: cnt[best] + " event page" + (cnt[best] === 1 ? "" : "s") + " on " + [...maps[best]].join(", "), n: cnt[best], others: Object.keys(cnt).filter(k => k !== best) }; }
  /* the Weaver's guess for one character: sprite, face (or none), the busts it won't use */
  function whoIs(who) { const p = S.project, name = alias(who), n = String(name || "").toLowerCase(), c = pick(), sp = spriteOf(name), a = p && p.actorByName[n];
    let face = null;
    if (c.faceOf && c.faceOf[n]) { const [fn, fi] = c.faceOf[n].split(":"); face = { sheet: fn, index: +fi, from: "your pick" }; }
    else if (SW.pack && SW.pack.inGame(p) && SW.pack.faceOf(name)) { const f = SW.pack.faceOf(name); face = { sheet: f.sheet, index: f.index, from: f.pack + " · " + f.job, pack: f.pack, job: f.job }; }
    else if (a && faceOk(a.faceName, a.faceIndex, a.characterName, a.characterIndex)) face = { sheet: a.faceName, index: a.faceIndex | 0, from: RTP.test(a.faceName) ? "the database (same set as the sprite)" : "the database (pack face)" };
    else { const cc = SW.cast && SW.cast.get(name); if (cc && cc.sheet && !isBust(cc.sheet)) face = { sheet: cc.sheet, index: cc.index | 0, from: "the faces its lines use" }; }
    const busts = p && p.faceFiles ? p.faceFiles.filter(f => isBust(f) && f.toLowerCase().replace(/^bust_/, "").replace(/(_(blush|happy|pout|sad|surprised))?\[bust\]$/, "") === n.replace(/\s+/g, "")) : [];
    const spriteOnly = low(c.sprite).includes(n) && !low(c.face).includes(n);
    return { name, asked: who, sprite: sp, face: spriteOnly ? null : face, faceGuess: face, spriteOnly, busts, ok: (c.ok || []).includes(n), sample: MV_SAMPLE.includes(n) }; }
  const pickKey = () => "cast:pick:" + (S.project ? S.project.title : "");
  function pick() { return Object.assign({ add: [], remove: [], sprite: SPRITE_ONLY.slice(), face: [] }, SW.store.get(pickKey(), {})); }
  function setPick(f) { const c = pick(); f(c); SW.store.set(pickKey(), c); SW.emit("cast"); }
  const low = a => a.map(x => x.toLowerCase());
  function allNames() { const p = S.project; if (!p) return [];
    const n = new Set(); (SW.cast ? SW.cast.list() : []).forEach(c => n.add(c.name)); (p.files.Actors || []).forEach(a => { if (a && a.name) n.add(a.name); });
    const foes = new Set((p.files.Enemies || []).filter(Boolean).map(x => (x.name || '').toLowerCase()));
    p.maps.forEach(m => m.events.forEach(e => { if (e.name && !foes.has(e.name.toLowerCase()) && /^[A-ZÀ-Þ]/.test(e.name) && !/^(EV\d+|MB foe)/i.test(e.name) && e.pages.some(pg => pg.image && pg.image.characterName)) n.add(e.name); }));
    castNames().forEach(x => n.add(x)); return [...n]; }
  function castNames() { const p = S.project; if (!p) return []; const c = pick(), out = [], seen = new Set(), rm = new Set(low(c.remove));
    const put = x => { const k = x.toLowerCase(); if (!x || seen.has(k) || rm.has(k)) return; seen.add(k); out.push(x); };
    if (SW.pack) SW.pack.names(p).forEach(put);
    (p.files.Actors || []).forEach(a => { if (a && a.name && !/^(actor|test|dummy)\b/i.test(a.name) && !(MV_SAMPLE.includes(a.name.toLowerCase()) && RTP.test(a.characterName || ""))) put(a.name); }); FOURLEAVES.filter(x => spriteOf(x) || p.actorByName[x.toLowerCase()]).forEach(put); c.add.forEach(put); return out; }
  /* true when this character shows their map sprite, not a face */
  function noFace(who) { const w = whoIs(who); return !w.face; }
  function spriteBox(who, size) {
    const p = S.project, sp = p && spriteOf(who); if (!sp) return null;
    const box = h("div", { class: "face sprite", title: alias(who) + " · map sprite" }), cv = h("canvas", { width: size, height: size }); box.appendChild(cv);
    p.image("img/characters/" + sp.characterName + ".png").then(img => { if (img) SW.tiles.drawCharacter(cv.getContext("2d"), img, { characterName: sp.characterName, characterIndex: sp.characterIndex, direction: 2, pattern: 1 }, 0, size * .06, size * .88); });
    return box; }
  /* a drag handle that resizes the panel next to it; the width is kept (Nero 1 Jan: "make the columns resizeable") */
  function splitter(panel, o) { const el = h("div", { class: "splitter", title: "Drag to resize · double-click to reset" });
    el.addEventListener("pointerdown", e => { const p = panel(); if (!p) return; e.preventDefault(); el.setPointerCapture(e.pointerId); el.classList.add("on");
      const x0 = e.clientX, w0 = p.getBoundingClientRect().width;
      const mv = ev => { const w = Math.max(o.min || 160, Math.min(o.max || 800, w0 + (o.right ? x0 - ev.clientX : ev.clientX - x0))); p.style.width = w + "px"; p.style.flex = "none"; };
      const up = () => { el.classList.remove("on"); el.onpointermove = null; el.onpointerup = null; SW.store.set(o.key, Math.round(p.getBoundingClientRect().width)); };
      el.onpointermove = mv; el.onpointerup = up; });
    el.addEventListener("dblclick", () => { const p = panel(); if (p) { p.style.width = ""; SW.store.set(o.key, 0); } });
    return el; }
  function mapNames() { const p = S.project; return p ? p.maps.map(m => m.name).concat(p.maps.map(m => m.displayName).filter(Boolean)) : []; }
  function mapByName(name) { const p = S.project, n = String(name || "").toLowerCase().trim(); return p && n ? p.maps.find(m => m.name.toLowerCase() === n || (m.displayName || "").toLowerCase() === n) : null; }
  function musicNames() { const p = S.project, n = new Set(); if (!p) return [];
    p.maps.forEach(m => { if (m.bgm && m.bgm.name) n.add(m.bgm.name); }); const sys = p.files.System || {}; ["titleBgm", "battleBgm"].forEach(k => { if (sys[k] && sys[k].name) n.add(sys[k].name); });
    if (window.SW_MUSIC) (window.SW_MUSIC.catalog.tracks || []).forEach(t => { if (t.kind === "bgm" && (t.file || t.name)) n.add(String(t.file || t.name).replace(/\.(ogg|m4a)$/i, "")); });
    return [...n].sort((a, b) => a.localeCompare(b)); }
  const foeNames = () => ((S.project && S.project.files.Enemies) || []).filter(e => e && e.name).map(e => e.name);
  const itemNames = () => { const f = S.project ? S.project.files : {}; return [].concat(f.Items || [], f.Weapons || [], f.Armors || []).filter(x => x && x.name).map(x => x.name); };
  const foeByName = n => { n = String(n || "").toLowerCase(); return ((S.project && S.project.files.Enemies) || []).find(e => e && e.name && (e.name.toLowerCase() === n || e.name.toLowerCase() === n.replace(/s$/, ""))); };

  /* a face where the character has one, the map sprite where not (Nero 31 Dec), else an initial */
  function avatar(who, mood, size) {
    const c = SW.cast && SW.cast.get(who);
    if (noFace(who)) { const sb = spriteBox(who, size); if (sb) return sb; }
    if (c && c.sheet) return SW.render.faceFor(who, size, mood);
    const p = S.project, n = String(who || "").toLowerCase();
    let ev = null; if (p) for (const m of p.maps) { ev = m.events.find(e => (e.name || "").toLowerCase() === n && e.pages.some(pg => pg.image && (pg.image.characterName || pg.image.tileId))); if (ev) break; }
    if (ev) { const box = h("div", { class: "face sprite", title: who + " · map sprite" }); box.appendChild(SW.render.sprite(ev, ev.pages.find(pg => pg.image && (pg.image.characterName || pg.image.tileId)), size)); return box; }
    const a = p && p.actorByName[n]; if (a && a.characterName) { const box = h("div", { class: "face sprite", title: who + " · map sprite" }), cv = h("canvas", { width: size, height: size }); box.appendChild(cv);
      p.image("img/characters/" + a.characterName + ".png").then(img => { if (img) SW.tiles.drawCharacter(cv.getContext("2d"), img, { characterName: a.characterName, characterIndex: a.characterIndex, direction: 2, pattern: 1 }, 0, size * .06, size * .88); }); return box; }
    return SW.render.face("", 0, who, size);
  }
  function foePic(name, size) {
    const e = foeByName(name), box = h("span", { class: "foepic" }); if (!e || !e.battlerName || !S.project) { box.appendChild(ic("foe")); return box; }
    S.project.image("img/enemies/" + e.battlerName + ".png").then(img => { if (!img) { box.appendChild(ic("foe")); return; }
      const c = h("canvas", { width: size * 1.5, height: size }), g = c.getContext("2d"), r = Math.min(c.width / img.width, c.height / img.height);
      g.imageSmoothingEnabled = false; g.drawImage(img, (c.width - img.width * r) / 2, (c.height - img.height * r) / 2, img.width * r, img.height * r); box.appendChild(c); });
    return box;
  }

  /* ---------- one music player for the whole Weaver (Nero 1 Jan): whoever plays takes it over, the top bar controls it ---------- */
  const audio = { el: null, name: "", stop: null };
  SW.audio = {
    claim(el, name, stop) { if (audio.el && audio.el !== el) { const s0 = audio.stop; audio.el = null; if (s0) s0(); } audio.el = el; audio.name = name; audio.stop = stop || null; SW.emit("music", name); },
    release(el) { if (audio.el === el) { audio.el = null; audio.name = ""; audio.stop = null; SW.emit("music", ""); } },
    now() { return audio.el ? { name: audio.name, paused: audio.el.paused, el: audio.el } : null; },
    toggle() { if (!audio.el) return; audio.el.paused ? audio.el.play().catch(() => {}) : audio.el.pause(); SW.emit("music", audio.name); },
    stop() { if (audio.stop) audio.stop(); else if (audio.el) { audio.el.pause(); SW.audio.release(audio.el); } },
    volume(v) { SW.store.set("music:vol", v); if (audio.el) audio.el.volume = v / 100; }
  };
  /* ---------- music: play from the game's audio folder, in this browser only ---------- */
  async function playMusic(name) {
    stopMusic(); if (!name) { SW.toast("No music to play here."); return; }
    const p = S.project; let file = null;
    const tryDir = async (dir, path) => { try { let d = dir; const parts = path.split("/"); for (const x of parts.slice(0, -1)) d = await d.getDirectoryHandle(x); return await (await d.getFileHandle(parts[parts.length - 1])).getFile(); } catch (e) { return null; } };
    if (p && p.src.handle) for (const ext of [".ogg", ".m4a"]) { file = await tryDir(p.src.handle, "audio/bgm/" + name + ext); if (file) break; }
    if (!file) { SW.toast(p && p.src.kind === "demo" ? "The demo village has no music files. On your game, ▶ plays the piece." : "Couldn't find " + name + " in the game's audio/bgm folder."); return; }
    player = new Audio(URL.createObjectURL(file)); player.loop = true; player.volume = SW.store.get("music:vol", 60) / 100; player.play().catch(() => {}); playing = name;
    SW.audio.claim(player, name, stopMusic);
  }
  function stopMusic() { const el = player; if (player) { player.pause(); URL.revokeObjectURL(player.src); player = null; } if (playing) { playing = ""; } if (el) SW.audio.release(el); }
  /* where a scene's people stand on its map: the event with their name, if any */
  function eventNamed(map, name) { const n = String(name || "").toLowerCase(); return map ? map.events.find(e => (e.name || "").toLowerCase() === n) : null; }
  /* named spots on a map: events with a real name (not EV001, not foes) */
  function spots(map) { return map ? map.events.filter(e => e.name && !/^(EV\d+|MB foe)/i.test(e.name)) : []; }
  SW.kit = { splitter, castNames, allNames, pick, setPick, noFace, spriteBox, FOURLEAVES, alias, whoIs, spriteOf, isBust, faceOk, mapNames, mapByName, musicNames, foeNames, itemNames, foeByName, avatar, foePic, playMusic, stopMusic, playing: () => (SW.audio.now() ? SW.audio.now().name : ""), eventNamed, spots };
})();
