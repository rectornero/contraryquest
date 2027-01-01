/* RPG Weaver · Cast & props (our own studio code, 31 Dec 2026; plan part 5, mockup H).
   Everything Nero can use in a scene, each with the exact name the writer and the text use: people (a face where they
   have one, the map sprite where not, and their 16 moods), places (every map with its named spots), music (play and
   stop right here, and where it is used), then foes, items, sounds and pictures. Click a name to copy it. On his game
   these come from the game's own files, read in this browser only. */
(function () {
  const SW = window.SW, S = SW.state, K = SW.kit, W = SW.wtext, { h } = SW.dom;
  const ic = n => h("i", { class: "ic", html: SW.iconSvg(n) });
  let sec, person = null, mapId = null, low = "items", q = "", tab = SW.store.get("browse:tab", "people");
  const TABS = [["people", "People", "people"], ["who", "Who is who", "check"], ["places", "Places", "place"], ["music", "Music", "music"], ["items", "Items", "items"], ["foes", "Foes", "foe"], ["sounds", "Sounds", "sound"], ["pictures", "Pictures", "file"]];

  SW.module({ name: "browse", label: "Cast & props", key: "j", icon: "people", title: "Cast & props: people, places, music and more for your scenes", shape: "4px",
    init(s) { sec = s; sec.classList.add("br");
      SW.on(w => { if (w === "project") { person = null; mapId = null; } if ((w === "music" || w === "cast") && S.view === "browse") paint(); }); },
    show() { paint(); } });

  function copy(text) { (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(() => SW.toast("Copied " + text + " · paste it in your scene"), () => SW.toast(text)); }
  /* scenes in every episode, for "in 3 scenes" and "used in" */
  function allScenes() { const out = []; ((SW.CQ && SW.CQ.episodes) || []).forEach(e => { const ep = SW.views.write && SW.views.write.episode ? SW.views.write.episode(e.key) : null;
    if (ep) ep.scenes.forEach(sc => out.push({ ep: e.key, epName: e.name, sc })); }); return out; }

  function paint() {
    const p = S.project; if (!p) return; const scenes = allScenes(), f = p.files;
    const count = { people: K.castNames().length, who: K.castNames().length, places: p.maps.length, music: K.musicNames().length,
      items: [].concat(f.Items || [], f.Weapons || [], f.Armors || []).filter(x => x && x.name).length, foes: (f.Enemies || []).filter(e => e && e.name).length };
    const HELP = { people: "The people you write with. Click one for their moods and scenes; double-click copies “Name:”.",
      who: "My guess for each person: which map sprite and which face is theirs. Check them, fix the wrong ones, tick the right ones.",
      places: "Every map and its named spots. Click a spot to copy “PLACE: map, spot”.", music: "Play, stop, and copy “MUSIC: name”.",
      items: "Click to copy “GIVE: item”.", foes: "Click to copy a FIGHT line.", sounds: "Sound effects in the game folder.", pictures: "Pictures in the game folder." };
    let body;
    if (tab === "people") body = people(scenes); else if (tab === "who") body = whoTab(); else if (tab === "places") body = places(scenes); else if (tab === "music") body = music(scenes); else { low = tab; body = lower(); }
    sec.replaceChildren(
      h("div", { class: "br-tabs" }, ...TABS.map(([k, l, i]) => h("button", { class: tab === k ? "on" : "", onclick: () => { tab = k; SW.store.set("browse:tab", k); paint(); } }, ic(i), l, count[k] != null ? h("span", { class: "n" }, String(count[k])) : null)),
        h("input", { class: "field br-q", placeholder: "Find…", value: q, oninput: e => { q = e.target.value.toLowerCase(); paint(); setTimeout(() => { const f = sec.querySelector(".br-q"); f.focus(); f.setSelectionRange(f.value.length, f.value.length); }, 0); } })),
      h("div", { class: "br-help" }, HELP[tab]),
      h("div", { class: "br-body t-" + tab }, body));
  }
  const hit = s => !q || String(s).toLowerCase().includes(q);

  /* ---------- people ---------- */
  function people(scenes) {
    const names = K.castNames().filter(hit).sort((a, b) => a.localeCompare(b));
    const inScenes = n => scenes.filter(x => W.cast(x.sc).some(w => w.toLowerCase() === n.toLowerCase()));
    if (!person || !names.includes(person)) person = names[0] || null;
    const p = S.project, c = person && SW.cast.get(person), a = person && p.actorByName[person.toLowerCase()];
    const mine = person ? inScenes(person) : [];
    /* the real cast first (Popular Fantasy pack, then Dark Fantasy pack), then everyone else on their map sprite */
    const G = [["pfc", "Main cast", "Popular Fantasy Character Pack · 18 characters"], ["df", "Guards and strangers", "Dark Fantasy Character Pack"], ["", "Fourleaves and others", "map sprites; no portrait yet"]];
    const grp = n => SW.pack ? SW.pack.group(n) : "", order = n => SW.pack && SW.pack.CAST[n] ? Object.keys(SW.pack.CAST).indexOf(n) : SW.pack && SW.pack.DFC[n] ? Object.keys(SW.pack.DFC).indexOf(n) : 0;
    const card = n => { const w = K.whoIs(n), sc = inScenes(n).length;
      return h("button", { class: "pc" + (n === person ? " on" : ""), onclick: () => { person = n; paint(); }, ondblclick: () => copy(n + ":") }, K.avatar(n, "", 50), h("b", null, n),
        h("small", null, (w.face && w.face.job ? w.face.job : w.face ? "face" : "sprite") + (sc ? " · " + sc + (sc === 1 ? " scene" : " scenes") : ""))); };
    const groups = G.map(([k, title, sub]) => { const list = names.filter(n => grp(n) === k).sort((a, b) => order(a) - order(b) || a.localeCompare(b)); if (!list.length) return null;
      return h("div", { class: "br-grp" }, h("div", { class: "gh" }, h("b", null, title), h("small", null, list.length + " · " + sub)), h("div", { class: "br-people" }, ...list.map(card))); }).filter(Boolean);
    return h("section", { class: "br-col" }, h("h2", null, "People ", h("small", null, names.length + " · pack faces where the cast has one, the map sprite where not")),
      h("div", { class: "br-groups" }, ...groups),
      person ? h("div", { class: "br-person" },
        h("div", { class: "pt" }, K.avatar(person, "", 96), h("div", null, h("h3", null, person), h("p", { class: "muted" }, a ? (a.nickname ? a.nickname + " · " : "") + (a.profile || "").split("\n")[0] : mine.length ? "In " + mine.length + " scenes." : "Not in a scene yet."),
          K.whoIs(person).face && K.whoIs(person).face.pack ? h("p", { class: "muted small" }, K.whoIs(person).face.pack + " · " + K.whoIs(person).face.job + " (read from the dlc folder, shown only here)") : null,
          h("div", { class: "cp" }, h("button", { class: "chip4", onclick: () => copy(person + ":") }, person + ":"), h("button", { class: "chip4 g", onclick: () => copy(person + " (worried):") }, person + " (worried):"),
            a && SW.views.database ? h("button", { class: "btn small", onclick: () => SW.views.database.open("actors", a.id) }, "Characters & skills ▸") : null))),
        K.whoIs(person).face ? h("div", null, h("div", { class: "sh" }, "Moods · click one to copy the line start"), h("div", { class: "br-moods" }, ...SW.scene.STD.map(m => h("button", { class: "mo", onclick: () => copy(person + " (" + m.label.toLowerCase() + "):"), title: "Words that pick it: " + m.words.slice(0, 5).join(", ") },
          SW.render.faceFor(person, 46, m.label.toLowerCase()), h("small", null, m.label.toLowerCase()))))) : h("p", { class: "muted small" }, "No face for " + person + ": scenes show the map sprite. Any mood word still works in the text."),
        mine.length ? h("div", null, h("div", { class: "sh" }, "In these scenes"), ...mine.slice(0, 8).map(x => h("a", { class: "lk", onclick: () => SW.views.write.openScene(x.ep, x.sc.name) }, x.epName + " · " + x.sc.name))) : null,
        h("div", { class: "cp" }, h("button", { class: "btn small ghost", onclick: () => { const who = person; K.setPick(c2 => { c2.add = c2.add.filter(x => x.toLowerCase() !== who.toLowerCase()); if (!c2.remove.includes(who)) c2.remove.push(who); }); SW.toast(who + " is out of the picker. Add them back below."); person = null; } }, "Take out of the picker"),
          h("button", { class: "btn small ghost", onclick: () => { tab = "who"; SW.store.set("browse:tab", "who"); paint(); } }, "Check sprite and face ▸"))) : h("p", { class: "muted" }, "Nobody matches."),
      more());
  }
  /* people the game knows who aren't in the picker: add them, or bring back ones taken out */
  function more() { const inPick = new Set(K.castNames().map(x => x.toLowerCase())), c = K.pick();
    const rest = K.allNames().filter(n => !inPick.has(n.toLowerCase()) && hit(n) && K.spriteOf(n)).sort((a, b) => a.localeCompare(b));
    if (!rest.length) return null;
    return h("details", { class: "br-more" }, h("summary", null, "More people in the game (" + rest.length + ") · add one to the picker"),
      h("div", { class: "br-morelist" }, ...rest.map(n => h("button", { class: "lt", title: "Add " + n + " to the picker", onclick: () => K.setPick(c2 => { c2.remove = c2.remove.filter(x => x.toLowerCase() !== n.toLowerCase()); if (!c2.add.includes(n)) c2.add.push(n); }) },
        K.spriteBox(n, 26) || h("span"), h("b", null, n), c.remove.some(x => x.toLowerCase() === n.toLowerCase()) ? h("small", null, "taken out") : null, ic("plus")))));
  }

  /* ---------- who is who: the Weaver's guesses, for Nero to check ---------- */
  function whoTab() {
    const p = S.project, names = K.castNames().filter(hit);
    if (!p.faceFiles && !p._faceList) { p._faceList = true; listFiles("img/faces").then(l => { p.faceFiles = l; if (tab === "who" && S.view === "browse") paint(); }); }
    const c = K.pick(), nOk = names.filter(n => K.whoIs(n).ok).length;
    const rows = names.map(n => { const w = K.whoIs(n), k = w.name.toLowerCase(), sp = w.sprite;
      const spriteCell = h("div", { class: "wc" }, K.spriteBox(w.name, 56) || h("div", { class: "face none" }, "?"),
        h("small", null, sp ? sp.characterName + " #" + (sp.characterIndex + 1) : "no sprite found"), h("small", { class: "muted" }, sp ? "from " + sp.from : ""),
        sp && sp.others && sp.others.length ? h("select", { class: "field tiny", onchange: e => K.setPick(x => { x.spriteOf = x.spriteOf || {}; x.spriteOf[k] = e.target.value; }) }, h("option", { value: "" }, "Other sprites they use…"), ...sp.others.map(o => h("option", { value: o }, o.replace(":", " #")))) : null);
      const fg = w.faceGuess;
      const faceCell = h("div", { class: "wc" }, fg ? SW.render.face(fg.sheet, fg.index, "", 56) : h("div", { class: "face none" }, "—"),
        h("small", null, fg ? fg.sheet + " #" + (fg.index + 1) : "no face of their own"), h("small", { class: "muted" }, fg ? "from " + fg.from : "shows the map sprite"),
        fg ? h("label", { class: "sw" }, h("input", { type: "checkbox", checked: !w.spriteOnly, onchange: e => K.setPick(x => { const on = e.target.checked; x.sprite = x.sprite.filter(y => y.toLowerCase() !== k); x.face = x.face.filter(y => y.toLowerCase() !== k); (on ? x.face : x.sprite).push(w.name); }) }), "Use this face") : null);
      const moods = fg && !w.spriteOnly ? moodCells(w.name, fg) : h("div", { class: "muted small" }, "Moods come with a face. With the sprite, any mood word still works in the text.");
      return h("div", { class: "wrow" + (w.ok ? " ok" : "") },
        h("div", { class: "wn" }, h("b", null, w.name), w.asked !== w.name ? h("small", null, "also “" + w.asked + "”") : null,
          p.actorByName[k] ? h("small", { class: "muted" }, "in the database") : h("small", { class: "muted" }, "Fourleaves"),
          w.busts.length ? h("small", { class: "bust", title: w.busts.join("\n") }, w.busts.length + " Bust_ picture" + (w.busts.length === 1 ? "" : "s") + ": not used (AI-made or stand-in)") : null),
        spriteCell, faceCell, moods,
        h("div", { class: "wa" }, h("button", { class: "btn small" + (w.ok ? " solid" : ""), onclick: () => K.setPick(x => { x.ok = x.ok || []; x.ok = x.ok.includes(k) ? x.ok.filter(y => y !== k) : x.ok.concat(k); }) }, ic("ok"), w.ok ? "Right" : "Looks right")));
    });
    return h("div", { class: "br-who" },
      h("div", { class: "wtop" }, h("b", null, nOk + " of " + names.length + " checked"), h("span", { class: "muted" }, "Busts are never shown: the Bust_ pictures are the old AI-made ones or stand-ins. A face shows only when it belongs to the same pack as the sprite."),
        h("button", { class: "btn small", onclick: copyGuesses }, "Copy the list for the chat"),
        SW.http && SW.http.on ? h("button", { class: "btn small", onclick: () => SW.writeStoryFile("cast-who.json", JSON.stringify(K.pick(), null, 1)).then(() => SW.toast("Saved cast-who.json in the story folder"), () => SW.toast("Couldn't save")) }, "Save to the story folder") : null),
      h("div", { class: "whead" }, h("span", null, "Person"), h("span", null, "Map sprite"), h("span", null, "Face"), h("span", null, "Moods: type under a face the words that pick it (leave empty if the sheet holds other people)"), h("span")),
      ...rows);
  }
  /* the 8 faces of the sheet, each with the mood words Nero gives it */
  function moodCells(name, fg) { const cc = SW.cast.get(name), moods = (cc && cc.moods) || {};
    const words = ix => Object.keys(moods).filter(w => { const v = String(moods[w]); return v === String(ix) || v === fg.sheet + ":" + ix; });
    const GUESS = ["neutral", "happy", "cross", "sad", "surprised", "worried", "thinking", "shy"];
    return h("div", { class: "wm" }, ...[0, 1, 2, 3, 4, 5, 6, 7].map(ix => { const have = words(ix);
      return h("div", { class: "m" + (ix === fg.index ? " usual" : "") }, SW.render.face(fg.sheet, ix, "", 40),
        h("input", { class: "field tiny", value: have.join(", "), placeholder: GUESS[ix] + "?", title: "Words that pick this face, e.g. " + GUESS[ix], onchange: e => { SW.cast.setMoodsFor(name, ix, e.target.value); } })); })); }
  function copyGuesses() { const lines = ["WHO IS WHO (RPG Weaver guesses; ✓ = Nero checked)"];
    K.castNames().forEach(n => { const w = K.whoIs(n); lines.push((w.ok ? "✓ " : "? ") + w.name + (w.asked !== w.name ? " (= " + w.asked + ")" : "") + " · sprite " + (w.sprite ? w.sprite.characterName + " #" + (w.sprite.characterIndex + 1) : "none") + " · face " + (w.face ? w.face.sheet + " #" + (w.face.index + 1) : "sprite only")); });
    const t = lines.join("\n"); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => SW.toast("Copied. Paste it in the chat."), () => SW.modal("Copy this into the chat", t, [])); }

  /* ---------- places ---------- */
  function places(scenes) {
    const p = S.project, maps = p.maps.filter(m => hit(m.name) || hit(m.displayName || "") || K.spots(m).some(e => hit(e.name)));
    if (!mapId || !maps.some(m => m.id === mapId)) mapId = (maps.find(m => m.events.length) || maps[0] || {}).id;
    const mp = p.byId[mapId], big = h("canvas", { class: "big" });
    const box = h("div", { class: "br-map" }, big);
    if (mp) drawMap(big, box, mp);
    const used = mp ? scenes.filter(x => (W.placeOf(x.sc.place).map || "").toLowerCase() === mp.name.toLowerCase()) : [];
    return h("section", { class: "br-col" }, h("h2", null, "Places ", h("small", null, maps.length + " maps and the spots on them")),
      h("div", { class: "br-maps" }, ...maps.slice(0, 60).map(m => { const t = h("canvas", { width: 132, height: 64 }); thumb(t, m);
        return h("button", { class: "mt" + (m.id === mapId ? " on" : ""), onclick: () => { mapId = m.id; paint(); } }, t, h("b", null, m.name), h("small", null, K.spots(m).length + " spots")); })),
      mp ? h("div", null, box,
        h("div", { class: "cp" }, h("button", { class: "chip4", onclick: () => copy(mp.name) }, mp.name), h("button", { class: "chip4 g", onclick: () => copy("PLACE: " + mp.name + (K.spots(mp)[0] ? ", " + K.spots(mp)[0].name : "")) }, "PLACE: " + mp.name + (K.spots(mp)[0] ? ", " + K.spots(mp)[0].name : "")),
          h("span", { class: "grow" }), h("button", { class: "btn small solid", onclick: () => visit(mp) }, "Visit ▸")),
        h("p", { class: "muted small" }, "Visit opens it in the story reader: walk around and see who stands where at any point of the story."),
        h("div", { class: "sh" }, "Spots (events with a name)"), h("div", { class: "spots" }, ...K.spots(mp).slice(0, 30).map(e => h("button", { class: "chip4 s", onclick: () => copy("PLACE: " + mp.name + ", " + e.name) }, e.name))),
        used.length ? h("div", null, h("div", { class: "sh" }, "Scenes here"), ...used.map(x => h("a", { class: "lk", onclick: () => SW.views.write.openScene(x.ep, x.sc.name) }, x.epName + " · " + x.sc.name))) : null) : null);
  }
  function visit(mp) { if (SW.views.reader && SW.views.reader.visit) { SW.setView("reader"); SW.views.reader.visit(mp.id); } else SW.go({ mapId: mp.id }); }
  async function thumb(cv, m) { const p = S.project, raw = (SW.edit && SW.edit.get("Map", m.id)) || m.raw; if (!raw) return; const sheets = await SW.render.sheetsFor(p, m);
    const s = Math.max(1, Math.min(cv.width / raw.width, cv.height / raw.height)), full = h("canvas", { width: raw.width * s, height: raw.height * s }); try { SW.tiles.drawMap(full.getContext("2d"), raw, sheets, s); } catch (e) { return; }
    const g = cv.getContext("2d"); g.imageSmoothingEnabled = false; g.fillStyle = "#EFE7D3"; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(full, (cv.width - full.width) / 2, (cv.height - full.height) / 2); }
  async function drawMap(cv, box, m) { const p = S.project, raw = (SW.edit && SW.edit.get("Map", m.id)) || m.raw; if (!raw) return; const sheets = await SW.render.sheetsFor(p, m);
    const W0 = 520, s = Math.max(4, Math.min(24, Math.floor(W0 / raw.width))); cv.width = raw.width * s; cv.height = raw.height * s;
    try { SW.tiles.drawMap(cv.getContext("2d"), raw, sheets, s); } catch (e) { return; }
    K.spots(m).forEach(e => { const tag = h("button", { class: "tag", style: { left: ((e.x + .5) / raw.width * 100) + "%", top: ((e.y + .5) / raw.height * 100) + "%" }, onclick: () => copy("PLACE: " + m.name + ", " + e.name) }, e.name); box.appendChild(tag); }); }

  /* ---------- music ---------- */
  function music(scenes) {
    const p = S.project, names = K.musicNames().filter(hit), now = K.playing();
    const mapsOf = n => p.maps.filter(m => m.bgm && m.bgm.name === n);
    const scenesOf = n => scenes.filter(x => x.sc.music === n || (!x.sc.music && (K.mapByName(W.placeOf(x.sc.place).map) || {}).bgm && K.mapByName(W.placeOf(x.sc.place).map).bgm.name === n));
    return h("section", { class: "br-col" }, h("h2", null, "Music ", h("small", null, "play and stop · " + names.length + " pieces")),
      h("div", { class: "br-music" }, ...names.map(n => { const ms = mapsOf(n), ss = scenesOf(n);
        return h("div", { class: "mu" + (now === n ? " on" : "") }, h("button", { class: "pl", title: now === n ? "Stop" : "Play", onclick: () => now === n ? K.stopMusic() : K.playMusic(n) }, ic(now === n ? "stop" : "play")),
          h("div", { class: "mn" }, h("b", null, n), h("small", null, (ms.length ? "map music of " + ms.map(m => m.name).slice(0, 2).join(", ") + (ms.length > 2 ? " +" + (ms.length - 2) : "") : "no map uses it") + (ss.length ? " · in " + ss.map(x => x.sc.name).slice(0, 2).join(", ") : ""))),
          h("button", { class: "chip4", onclick: () => copy("MUSIC: " + n) }, "copy")); })));
  }

  /* ---------- foes, items, sounds, pictures ---------- */
  function lower() {
    const p = S.project, f = p.files;
    let body;
    if (low === "foes") body = (f.Enemies || []).filter(e => e && e.name && hit(e.name)).map(e => h("button", { class: "lt", onclick: () => copy("FIGHT: " + e.name + " x2, hard but fair") }, K.foePic(e.name, 28), h("b", null, e.name), h("small", null, "HP " + e.params[0])));
    else if (low === "items") body = [].concat(f.Items || [], f.Weapons || [], f.Armors || []).filter(x => x && x.name && hit(x.name)).map(x => h("button", { class: "lt", onclick: () => copy("GIVE: " + x.name) }, h("b", null, x.name), h("small", null, x.price ? x.price + " gold" : "")));
    else { body = [h("span", { class: "muted" }, "Reading the game's " + (low === "sounds" ? "audio/se" : "img/pictures") + " folder…")]; listFiles(low === "sounds" ? "audio/se" : "img/pictures").then(list => { const el = sec.querySelector(".br-low"); if (!el || low === "foes" || low === "items" || tab !== low) return;
      el.replaceChildren(...(list.length ? list.filter(hit).map(n => h("button", { class: "lt", onclick: () => copy(n) }, h("b", null, n))) : [h("span", { class: "muted" }, p.src.kind === "demo" ? "The demo village has no " + low + "." : "None found.")])); }); }
    return h("div", { class: "br-lower" }, h("div", { class: "br-low" }, ...(body.length ? body : [h("span", { class: "muted" }, "Nothing matches.")])));
  }
  async function listFiles(path) { const p = S.project; if (!p || !p.src.handle) return []; try { let d = p.src.handle; for (const x of path.split("/")) d = await d.getDirectoryHandle(x);
    const out = []; for await (const [name, fh] of d.entries()) if (fh.kind === "file") out.push(name.replace(/\.(ogg|m4a|png)$/i, "")); return [...new Set(out)].sort(); } catch (e) { return []; } }
})();
