/* RPG Weaver · Cast & props (our own studio code, 31 Dec 2026; plan part 5, mockup H).
   Everything Nero can use in a scene, each with the exact name the writer and the text use: people (a face where they
   have one, the map sprite where not, and their 16 moods), places (every map with its named spots), music (play and
   stop right here, and where it is used), then foes, items, sounds and pictures. Click a name to copy it. On his game
   these come from the game's own files, read in this browser only. */
(function () {
  const SW = window.SW, S = SW.state, K = SW.kit, W = SW.wtext, { h } = SW.dom;
  const ic = n => h("i", { class: "ic", html: SW.iconSvg(n) });
  let sec, person = null, mapId = null, low = "items", q = "";

  SW.module({ name: "browse", label: "Cast & props", key: "j", icon: "people", title: "Cast & props: people, places, music and more for your scenes", shape: "4px",
    init(s) { sec = s; sec.classList.add("br");
      SW.on(w => { if (w === "project") { person = null; mapId = null; } if ((w === "music" || w === "cast") && S.view === "browse") paint(); }); },
    show() { paint(); } });

  function copy(text) { (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(() => SW.toast("Copied " + text + " · paste it in your scene"), () => SW.toast(text)); }
  /* scenes in every episode, for "in 3 scenes" and "used in" */
  function allScenes() { const out = []; ((SW.CQ && SW.CQ.episodes) || []).forEach(e => { const ep = SW.views.write && SW.views.write.episode ? SW.views.write.episode(e.key) : null;
    if (ep) ep.scenes.forEach(sc => out.push({ ep: e.key, epName: e.name, sc })); }); return out; }

  function paint() {
    const p = S.project; if (!p) return; const scenes = allScenes();
    sec.replaceChildren(
      h("div", { class: "br-top" }, h("span", null, "Everything you can use in a scene, with the exact name to write. Click a name to copy it."),
        h("input", { class: "field br-q", placeholder: "Find a person, place or piece…", value: q, oninput: e => { q = e.target.value.toLowerCase(); paint(); setTimeout(() => { const f = sec.querySelector(".br-q"); f.focus(); f.setSelectionRange(f.value.length, f.value.length); }, 0); } })),
      h("div", { class: "br-cols" }, people(scenes), places(scenes), music(scenes)),
      lower());
  }
  const hit = s => !q || String(s).toLowerCase().includes(q);

  /* ---------- people ---------- */
  function people(scenes) {
    const names = K.castNames().filter(hit).sort((a, b) => a.localeCompare(b));
    const inScenes = n => scenes.filter(x => W.cast(x.sc).some(w => w.toLowerCase() === n.toLowerCase()));
    if (!person || !names.includes(person)) person = names[0] || null;
    const p = S.project, c = person && SW.cast.get(person), a = person && p.actorByName[person.toLowerCase()];
    const mine = person ? inScenes(person) : [];
    return h("section", { class: "br-col" }, h("h2", null, "People ", h("small", null, names.length + " · a face where there is one, the map sprite where not")),
      h("div", { class: "br-people" }, ...names.map(n => h("button", { class: "pc" + (n === person ? " on" : ""), onclick: () => { person = n; paint(); }, ondblclick: () => copy(n + ":") }, K.avatar(n, "", 50), h("b", null, n),
        h("small", null, inScenes(n).length ? inScenes(n).length + " scenes" : (SW.cast.get(n) && SW.cast.get(n).sheet ? "face" : "sprite"))))),
      person ? h("div", { class: "br-person" },
        h("div", { class: "pt" }, K.avatar(person, "", 96), h("div", null, h("h3", null, person), h("p", { class: "muted" }, a ? (a.nickname ? a.nickname + " · " : "") + (a.profile || "").split("\n")[0] : mine.length ? "In " + mine.length + " scenes." : "Not in a scene yet."),
          h("div", { class: "cp" }, h("button", { class: "chip4", onclick: () => copy(person + ":") }, person + ":"), h("button", { class: "chip4 g", onclick: () => copy(person + " (worried):") }, person + " (worried):"),
            a && SW.views.database ? h("button", { class: "btn small", onclick: () => SW.views.database.open("actors", a.id) }, "Characters & skills ▸") : null))),
        c && c.sheet ? h("div", null, h("div", { class: "sh" }, "Moods · click one to copy the line start"), h("div", { class: "br-moods" }, ...SW.scene.STD.map(m => h("button", { class: "mo", onclick: () => copy(person + " (" + m.label.toLowerCase() + "):"), title: "Words that pick it: " + m.words.slice(0, 5).join(", ") },
          SW.render.faceFor(person, 46, m.label.toLowerCase()), h("small", null, m.label.toLowerCase()))))) : h("p", { class: "muted small" }, "No face for " + person + ": scenes show the map sprite. Any mood word still works in the text."),
        mine.length ? h("div", null, h("div", { class: "sh" }, "In these scenes"), ...mine.slice(0, 8).map(x => h("a", { class: "lk", onclick: () => SW.views.write.openScene(x.ep, x.sc.name) }, x.epName + " · " + x.sc.name))) : null) : h("p", { class: "muted" }, "Nobody matches."));
  }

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
    const tabs = h("div", { class: "br-ltabs" }, ...[["items", "Items"], ["foes", "Foes"], ["sounds", "Sounds"], ["pictures", "Pictures"]].map(([k, l]) => h("button", { class: low === k ? "on" : "", onclick: () => { low = k; paint(); } }, l)));
    let body;
    if (low === "foes") body = (f.Enemies || []).filter(e => e && e.name && hit(e.name)).map(e => h("button", { class: "lt", onclick: () => copy("FIGHT: " + e.name + " x2, hard but fair") }, K.foePic(e.name, 28), h("b", null, e.name), h("small", null, "HP " + e.params[0])));
    else if (low === "items") body = [].concat(f.Items || [], f.Weapons || [], f.Armors || []).filter(x => x && x.name && hit(x.name)).map(x => h("button", { class: "lt", onclick: () => copy("GIVE: " + x.name) }, h("b", null, x.name), h("small", null, x.price ? x.price + " gold" : "")));
    else { body = [h("span", { class: "muted" }, "Reading the game's " + (low === "sounds" ? "audio/se" : "img/pictures") + " folder…")]; listFiles(low === "sounds" ? "audio/se" : "img/pictures").then(list => { const el = sec.querySelector(".br-low"); if (!el || low === "foes" || low === "items") return;
      el.replaceChildren(...(list.length ? list.filter(hit).map(n => h("button", { class: "lt", onclick: () => copy(n) }, h("b", null, n))) : [h("span", { class: "muted" }, p.src.kind === "demo" ? "The demo village has no " + low + "." : "None found.")])); }); }
    return h("div", { class: "br-lower" }, tabs, h("div", { class: "br-low" }, ...(body.length ? body : [h("span", { class: "muted" }, "Nothing matches.")])));
  }
  async function listFiles(path) { const p = S.project; if (!p || !p.src.handle) return []; try { let d = p.src.handle; for (const x of path.split("/")) d = await d.getDirectoryHandle(x);
    const out = []; for await (const [name, fh] of d.entries()) if (fh.kind === "file") out.push(name.replace(/\.(ogg|m4a|png)$/i, "")); return [...new Set(out)].sort(); } catch (e) { return []; } }
})();
