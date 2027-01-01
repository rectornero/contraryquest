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
  const FOURLEAVES = ["Agata", "Marco", "Lena", "Ottilie", "Mirta", "Nina", "Pina", "Chiara"];
  const SPRITE_ONLY = ["Agata"];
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
    (p.files.Actors || []).forEach(a => { if (a && a.name && !/^(actor|test|dummy)\b/i.test(a.name)) put(a.name); }); FOURLEAVES.forEach(put); c.add.forEach(put); return out; }
  /* true when this character shows their map sprite, not a face */
  function noFace(who) { const c = pick(), k = String(who || "").toLowerCase(); return low(c.sprite).includes(k) && !low(c.face).includes(k); }
  function spriteBox(who, size) {
    const p = S.project, n = String(who || "").toLowerCase();
    let ev = null; if (p) for (const m of p.maps) { ev = m.events.find(e => (e.name || "").toLowerCase() === n && e.pages.some(pg => pg.image && (pg.image.characterName || pg.image.tileId))); if (ev) break; }
    if (ev) { const box = h("div", { class: "face sprite", title: who + " · map sprite" }); box.appendChild(SW.render.sprite(ev, ev.pages.find(pg => pg.image && (pg.image.characterName || pg.image.tileId)), size)); return box; }
    const a = p && p.actorByName[n]; if (a && a.characterName) { const box = h("div", { class: "face sprite", title: who + " · map sprite" }), cv = h("canvas", { width: size, height: size }); box.appendChild(cv);
      p.image("img/characters/" + a.characterName + ".png").then(img => { if (img) SW.tiles.drawCharacter(cv.getContext("2d"), img, { characterName: a.characterName, characterIndex: a.characterIndex, direction: 2, pattern: 1 }, 0, size * .06, size * .88); }); return box; }
    return null; }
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
  SW.kit = { castNames, allNames, pick, setPick, noFace, spriteBox, FOURLEAVES, mapNames, mapByName, musicNames, foeNames, itemNames, foeByName, avatar, foePic, playMusic, stopMusic, playing: () => (SW.audio.now() ? SW.audio.now().name : ""), eventNamed, spots };
})();
