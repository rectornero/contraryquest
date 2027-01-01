/* RPG Weaver · Write (our own studio code, 31 Dec 2026; plan part 1, mockup I).
   Nero writes the story like a document. A line that starts with a cast name and a colon ("Marco:") becomes that
   character's bubble right there and the "Marco:" hides; "?" starts a choice whose options draw as lanes; "fight:",
   "go:", "give:", "take:", "note:" make chips; "..." asks Claude to draft the line in his tone. Everything else is plain
   prose. Each scene has a place, music (the map's own unless he picks one) and a time. It saves as plain text, one
   file per episode, in the story folder (write/<episode>.txt), readable in Notepad. Text model: js/sw-write-model.js. */
(function () {
  const SW = window.SW, S = SW.state, W = SW.wtext, { h, $, $$ } = SW.dom, K = SW.kit;
  const { castNames, allNames, mapNames, mapByName, musicNames, foeNames, itemNames, foeByName, avatar, foePic } = K;
  const playMusic = n => K.playMusic(n), stopMusic = () => K.stopMusic();
  const playingNow = () => K.playing();
  const ic = (n, cls) => h("i", { class: "ic" + (cls ? " " + cls : ""), html: SW.iconSvg(n) });
  const CE = (() => { try { const d = document.createElement("div"); d.contentEditable = "plaintext-only"; return d.contentEditable === "plaintext-only" ? "plaintext-only" : "true"; } catch (e) { return "true"; } })();
  const TIMES = ["morning", "noon", "afternoon", "evening", "night", "dawn"];
  const MOODS = ["neutral", "happy", "sad", "cross", "surprised", "worried", "thinking", "shy", "laughing", "crying", "smug", "pouting", "determined", "confused", "sleepy", "wink"];
  let sec, bind, ed, doc, insp, dock, fmt, tabsEl;
  let epKey = null, ep = null, sceneId = null, open = [], itab = "scene", dtab = "thread", notes = [], ix = {};
  let saveT = 0, folderT = 0, savedAt = "", savedWhere = "", dirty = false, lastFocus = null, loadedFromFolder = {};

  SW.module({ name: "write", label: "Write", key: "i", icon: "write", title: "Write: names turn into bubbles, saves as plain text", shape: "4px",
    init(s) { sec = s; sec.classList.add("wr");
      sec.append(bind = h("aside", { class: "wr-bind" }), ed = h("div", { class: "wr-ed" }), insp = h("aside", { class: "wr-insp" }), dock = h("div", { class: "wr-dock" }));
      SW.on((w, d) => { if (w === "project") { ep = null; epKey = null; open = []; loadedFromFolder = {}; }
        if (w === "escape") stopMusic(); if (w === "music" && S.view === "write" && ep) { paintDoc(); paintInspector(); }
        if ((w === "cast" || w === "edit") && S.view === "write" && ep) paintAll(); }); },
    show() { if (!ep) loadEpisode(SW.store.get(key("ep"), "P")); else paintAll(); chromeTools(); }
  });

  /* ---------- episodes: one text per episode, kept in this browser and in the story folder ---------- */
  const key = k => "write:" + (S.project ? S.project.title : "") + ":" + k;
  const eps = () => (SW.CQ && SW.CQ.episodes) || [{ key: "P", name: "Prologue" }];
  const epName = k => (eps().find(e => e.key === k) || { name: k }).name;
  const fileOf = k => "write/" + epName(k).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + ".txt";
  function textOf(k) {
    const t = SW.store.get(key("text:" + k), null); if (t != null) return t;
    if (S.project && S.project.src.kind === "demo" && k === "P") return W.SAMPLE;
    return "EPISODE: " + epName(k) + "\n\nSCENE: First scene\nPLACE: \n\n";
  }
  /* the demo village gets one sample take so the dashed card can be tried (never on a real project) */
  const DEMO_TAKE = ["#! scene: Marco's bridge", "#! title: Marco's bridge, other ways", "# MARCO'S BRIDGE · demo take", "",
    "=== A01 | At the bridge | scene", "Marco (cheerful): Planks! Easy.", "> Ugo, how much for the raft? {go B01; off 2; why: a hidden skip past the fight, paid with the bread money}",
    "> Agata fixes it herself {go B02; off 1; why: Agata gets a moment; Marco learns to listen}", "> Marco falls in {go B03; off 3; why: slapstick, and the crabs get a name}",
    "=== B01 | The raft | scene", "Ugo (smug): Two loaves. Or one warm one.", "Nero (doubtful): That was breakfast.", "[end Over the river]",
    "=== B02 | Agata's way | scene", "Agata (determined): Hold this. No, the other end.", "[end Fixed]",
    "=== B03 | Splash | scene", "-- Marco steps on the one plank that isn't there.", "[end Wet]"].join("\n");
  function demoTake() { const p = S.project; if (!p || p.src.kind !== "demo" || p._demoTake || !SW.rw) return; p._demoTake = true;
    p.proposals.push({ file: "demo-take-marcos-bridge.txt", source: "demo", story: SW.rw.parse(DEMO_TAKE), text: DEMO_TAKE }); }
  function loadEpisode(k) {
    demoTake(); readTakes(); epKey = k; SW.store.set(key("ep"), k);
    ep = W.parse(textOf(k), { cast: allNames() }); if (!ep.title) ep.title = epName(k);
    if (!ep.scenes.length) ep.scenes.push(W.blankScene("First scene"));
    open = SW.store.get(key("open:" + k), []).filter(n => ep.scenes.some(s => s.name === n));
    const last = SW.store.get(key("scene:" + k), null), sc = ep.scenes.find(s => s.name === last) || ep.scenes[0];
    sceneId = sc.id; if (!open.includes(sc.name)) open.push(sc.name);
    paintAll();
    if (!loadedFromFolder[k]) { loadedFromFolder[k] = true; readFolder(k); }
  }
  /* the story folder's copy wins when it is newer than this browser's (Nero may edit it in Notepad) */
  async function readFolder(k) {
    try { const dir = await SW.storyFolder(false); if (!dir) return;
      const sub = await dir.getDirectoryHandle("write"); const fh = await sub.getFileHandle(fileOf(k).split("/")[1]); const f = await fh.getFile();
      const text = await f.text(), mine = SW.store.get(key("text:" + k), null), at = SW.store.get(key("at:" + k), 0);
      if (text && text !== mine && f.lastModified > at && epKey === k) { SW.store.set(key("text:" + k), text); SW.store.set(key("at:" + k), f.lastModified); ep = null; loadEpisode(k); SW.toast("Opened " + epName(k) + " from your story folder"); }
    } catch (e) { /* no file yet */ }
  }
  function changed(repaint) {
    dirty = true; const text = W.serialize(ep);
    SW.store.set(key("text:" + epKey), text); SW.store.set(key("at:" + epKey), Date.now());
    clearTimeout(saveT); saveT = setTimeout(() => { runChecks(); refreshNotes(); const st = W.stats(scene()), se = ed && ed.querySelector(".stats"); if (se) se.textContent = st.lines + " lines · " + st.words + " words · " + fileOf(epKey).split("/")[1]; paintSide(); paintInspector(); paintDock(); paintStatus(); }, 250);
    if (SW.http && SW.http.on) { clearTimeout(folderT); folderT = setTimeout(() => saveFolder(true), 1500); }
    if (repaint) paintDoc();
    paintStatus();
  }
  async function saveFolder(quiet) {
    try { const w = await SW.writeStoryFile(fileOf(epKey), W.serialize(ep)); dirty = false; savedAt = new Date().toTimeString().slice(0, 5); savedWhere = w;
      if (!quiet) SW.toast(w === "downloaded" ? "Saved to your downloads" : "Saved " + w); paintStatus(); }
    catch (e) { SW.toast("Not saved: " + e.message); }
  }

  function runChecks() { notes = ep ? W.check(ep, { cast: allNames(), maps: mapNames(), music: musicNames(), foes: foeNames(), items: itemNames() }) : []; if (SW.checks) SW.checks.set("write", notes); }

  /* ---------- painting ---------- */
  const scene = () => ep && (ep.scenes.find(s => s.id === sceneId) || ep.scenes[0]);
  function paintAll() { if (!ep) return; runChecks(); paintSide(); paintEditor(); paintInspector(); paintDock(); paintStatus(); chromeTools(); }
  function chromeTools() { if (S.view !== "write" || !SW.chrome) return;
    SW.chrome.tools(h("button", { class: "tbtn", title: "Play this scene in the story reader", onclick: () => playFrom() }, ic("play"), "Play from here"),
      h("button", { class: "tbtn gold", title: "Ask Claude to build this episode into a copy of the game (say “build " + epName(epKey) + "” in the chat)", onclick: buildAsk }, "Build " + epName(epKey) + " into a game copy")); }
  function buildAsk() { SW.modal("Build " + epName(epKey) + " into a game copy", "Say “build " + epName(epKey) + "” (or one scene: “build " + (scene() ? scene().name : "Marco's bridge") + "”) in the chat.\n\nClaude reads " + fileOf(epKey) + " from your story folder, makes the map events in a copy of the game (backed up first, never the open project) and tells you what changed. Save first so the file is up to date.",
    [{ label: "Save now", solid: true, run: ov => { ov.classList.add("hidden"); saveFolder(); } }]); }
  function playFrom() { const sc = scene(); if (SW.views.reader && SW.views.reader.playScene) { SW.setView("reader"); SW.views.reader.playScene(epKey, sc.name); } else SW.toast("The story reader comes next. For now the Story tab shows the map."); }

  function paintSide() {
    const sc = scene(), byScene = {}; notes.forEach(n => { byScene[n.scene] = (byScene[n.scene] || 0) + (n.kind === "draft" ? 0 : 1); });
    const epRows = eps().map(e => {
      const on = e.key === epKey, has = SW.store.get(key("text:" + e.key), null) != null || (on && ep.scenes.length);
      const head = h("div", { class: "bi epi" + (on ? " on" : ""), onclick: () => { if (!on) { stopMusic(); loadEpisode(e.key); } } }, h("span", { class: "car" }, on ? "▾" : "▸"), h("b", null, e.name), h("small", null, on ? ep.scenes.length + " scenes" : has ? "" : "empty"));
      if (!on) return head;
      return h("div", null, head, ...ep.scenes.map(s => { const st = W.stats(s);
        return h("div", { class: "bi sc" + (s.id === sc.id ? " on" : ""), draggable: "true", "data-id": s.id, onclick: () => openScene(s.id), title: s.place || "no place yet",
          ondragstart: e2 => e2.dataTransfer.setData("text/plain", s.id), ondragover: e2 => e2.preventDefault(), ondrop: e2 => { e2.preventDefault(); moveScene(e2.dataTransfer.getData("text/plain"), s.id); } },
          h("i", { class: "dot" + (st.fights ? " fight" : "") + (st.drafts ? " draft" : "") }), h("span", null, s.name || "Untitled"), byScene[s.id] ? h("small", { class: "warnc", title: "checks" }, byScene[s.id]) : h("small", null, st.lines || "")); }),
        h("button", { class: "bi add", onclick: () => newScene() }, ic("plus"), "New scene"),
        draftOf(e.key) ? h("button", { class: "bi draftb", title: "Claude's draft of this episode, from the canon. Never replaces your text without asking.", onclick: () => loadDraft(e.key) }, ic("rolewrite"), "Claude's draft", h("small", null, draftOf(e.key).scenes + " scenes")) : null);
    });
    const inEp = t => t.scene && ep.scenes.some(x => x.name.toLowerCase() === t.scene.toLowerCase()) ? 0 : 1;
    const takes = allTakes().sort((a, b) => inEp(a) - inEp(b) || a.i - b.i);
    bind.replaceChildren(
      h("div", { class: "bh" }, h("span", null, "Story"), h("button", { class: "ib", title: "Save to the story folder (Ctrl+S)", onclick: () => saveFolder() }, ic("save"))),
      h("div", { class: "bscroll" }, ...epRows,
        h("div", { class: "bh sub" }, h("span", null, "Rolewrite"), h("button", { class: "ib", title: "Ask Rolewrite for other takes on this scene", onclick: askTakes }, ic("rolewrite"))),
        takes.length ? takes.map(t => h("div", { class: "bi rw" + (t.scene && sc && t.scene.toLowerCase() === sc.name.toLowerCase() ? " on" : ""), onclick: () => { const s2 = t.scene && ep.scenes.find(x => x.name.toLowerCase() === t.scene.toLowerCase()); if (s2) openScene(s2.id); itab = "rw"; paintInspector(); } },
          ic("rolewrite"), h("span", null, t.title), h("small", { class: "pill" }, t.options + (t.options === 1 ? " take" : " takes")))) : h("p", { class: "muted small" }, "No takes yet. ✦ asks Claude for other ways a scene could go.")));
  }
  /* ---------- Claude's drafts: a whole episode (data/claude-drafts, built into js/sw-drafts.js) ---------- */
  const draftOf = k => SW.drafts && SW.drafts.episodes && SW.drafts.episodes[k];
  const isEmpty = () => ep.scenes.every(s => !s.body.some(b => (b.text || "").trim() || (b.options && b.options.length)));
  function loadDraft(k) {
    const d = draftOf(k); if (!d) return; if (k !== epKey) loadEpisode(k);
    const mine = W.serialize(ep), dr = W.parse(d.text, { cast: allNames() });
    const use = (scenes, msg) => { ep.scenes = scenes; if (!ep.title) ep.title = dr.title || epName(k); open = []; changed(true); openScene(ep.scenes[0].id); SW.toast(msg); };
    if (isEmpty()) return use(dr.scenes, "Claude's draft of " + epName(k) + " is in. Every line is yours to change.");
    const have = new Set(ep.scenes.map(s => s.name.toLowerCase())), add = dr.scenes.filter(s => !have.has(s.name.toLowerCase()));
    SW.modal("Claude's draft of " + epName(k), "You already have " + ep.scenes.length + " scene" + (ep.scenes.length > 1 ? "s" : "") + " here. Claude's draft has " + dr.scenes.length + ".\n\n"
      + "Add after mine: puts Claude's scenes after yours (" + add.length + " new; scenes with the same name as yours are skipped).\n"
      + "Replace mine: swaps in Claude's draft. Your text is saved first as a backup, in this browser and in write/backup/ in your story folder.", [
      { label: "Add after mine", solid: true, run: ov => { ov.classList.add("hidden"); if (!add.length) return SW.toast("Nothing new: you already have every scene"); use(ep.scenes.concat(add), add.length + " scenes added after yours"); } },
      { label: "Replace mine", run: async ov => { ov.classList.add("hidden"); const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
        SW.store.set(key("backup:" + k + ":" + stamp), mine);
        try { await SW.writeStoryFile("write/backup/" + fileOf(k).split("/")[1].replace(".txt", "-" + stamp + ".txt"), mine); } catch (e) { /* the browser copy stays */ }
        use(dr.scenes, "Claude's draft is in. Yours is kept as a backup (" + stamp + ")"); } }]);
  }
  /* takes Claude writes into rolewrite/ in the story folder show as dashed cards too (read once per project) */
  async function readTakes() {
    const p = S.project; if (!p || p._folderTakes || !SW.rw) return; p._folderTakes = true;
    try { const dir = await SW.storyFolder(false); if (!dir) return; const sub = await dir.getDirectoryHandle("rolewrite"); let n = 0;
      for await (const [name, fh] of sub.entries()) { if (fh.kind !== "file" || !/\.txt$/i.test(name)) continue;
        const text = await (await fh.getFile()).text(); if (!/^#!\s*scene:/mi.test(text)) continue;
        const i = p.proposals.findIndex(x => x.file === name), pr = { file: name, source: "folder", story: SW.rw.parse(text), text };
        if (i >= 0) p.proposals[i] = pr; else p.proposals.push(pr); n++; }
      if (n && S.view === "write" && ep) { paintSide(); paintInspector(); paintDoc(); }
    } catch (e) { /* no rolewrite/ folder yet */ }
  }
  function moveScene(fromId, toId) { if (fromId === toId) return; const a = ep.scenes.findIndex(s => s.id === fromId), b = ep.scenes.findIndex(s => s.id === toId); if (a < 0 || b < 0) return;
    const [s] = ep.scenes.splice(a, 1); ep.scenes.splice(b, 0, s); changed(); paintSide(); paintDock(); }
  function newScene() { const sc = scene(), s = W.blankScene("New scene"); s.after = sc ? sc.name : ""; s.place = sc ? sc.place : ""; const i = ep.scenes.indexOf(sc);
    ep.scenes.splice(i + 1, 0, s); changed(); openScene(s.id); setTimeout(() => { const t = $(".wr-title", doc); if (t) { t.focus(); t.select(); } }, 30); }
  function openScene(id) { const s = ep.scenes.find(x => x.id === id); if (!s) return; sceneId = id; if (!open.includes(s.name)) open.push(s.name); if (open.length > 6) open.shift();
    SW.store.set(key("open:" + epKey), open); SW.store.set(key("scene:" + epKey), s.name); paintSide(); paintEditor(); paintInspector(); paintDock(); paintStatus(); }

  function paintEditor() {
    const sc = scene(), st = W.stats(sc);
    tabsEl = h("div", { class: "wr-tabs" }, ...open.map(n => ep.scenes.find(s => s.name === n)).filter(Boolean).map(s => h("div", { class: "et" + (s.id === sc.id ? " on" : ""), onclick: () => openScene(s.id) }, ic("file"), s.name,
      h("span", { class: "x", title: "Close", onclick: e => { e.stopPropagation(); open = open.filter(n => n !== s.name); if (!open.length) open = [ep.scenes[0].name]; if (s.id === sceneId) sceneId = ep.scenes.find(x => x.name === open[open.length - 1]).id; SW.store.set(key("open:" + epKey), open); paintEditor(); } }, "×"))),
      ...allTakes().filter(t => t.scene && t.scene.toLowerCase() === sc.name.toLowerCase()).slice(0, 1).map(t => h("div", { class: "et rwt", onclick: () => { itab = "rw"; paintInspector(); } }, ic("rolewrite"), "Rolewrite · " + sc.name)));
    fmt = h("div", { class: "wr-fmt" }, h("span", { class: "lg" }, "Start a line with"), h("kbd", null, "Name:"), h("span", null, "speak"), h("kbd", null, "?"), h("span", null, "choice"),
      h("kbd", null, "fight:"), h("kbd", null, "go:"), h("span", null, "a scene or a place"), h("kbd", null, "..."), h("span", null, "write it for me"),
      h("button", { class: "rwb", onclick: askTakes }, ic("rolewrite"), "Ask Rolewrite for other takes"),
      h("span", { class: "grow" }), h("span", { class: "muted stats" }, st.lines + " lines · " + st.words + " words · " + fileOf(epKey).split("/")[1]));
    doc = h("div", { class: "wr-doc", oninput: onInput, onkeydown: onKey, onmousedown: onCardDown, onfocusin: e => { lastFocus = e.target.closest("[data-f]"); paintStatus(); }, onpaste: onPaste });
    ed.replaceChildren(tabsEl, fmt, h("div", { class: "wr-scroll", onmousedown: onBelow }, doc));
    paintDoc();
  }

  /* the scene as rows: header, then every item; line numbers on the left */
  let lineNo = 0;
  function paintDoc(focus) {
    const sc = scene(); if (!sc || !doc) return; ix = {}; lineNo = 0;
    const mp = mapByName(W.placeOf(sc.place).map), sceneNotes = notes.filter(n => n.scene === sc.id && !n.at);
    const headNo = ++lineNo;
    const who = W.cast(sc);
    const musicOpts = musicNames(); const mapMusic = mp && mp.bgm && mp.bgm.name;
    const head = h("div", { class: "wr-head" }, h("span", { class: "ln" }, headNo), h("div", { class: "hc" },
      h("input", { class: "wr-title", value: sc.name, placeholder: "Scene name", onchange: e => { const old = sc.name; sc.name = e.target.value.trim() || "Untitled scene"; renameRefs(old, sc.name); open = open.map(n => n === old ? sc.name : n); changed(); paintEditor(); paintSide(); } }),
      h("label", { class: "chip2 where", title: "Where it happens: a map, then a spot on it" }, ic("place"), h("span", { class: "k" }, "where"),
        h("select", { onchange: e => { const pl = W.placeOf(sc.place); sc.place = e.target.value + (pl.spot ? ", " + pl.spot : ""); changed(); paintDoc(); paintInspector(); } },
          h("option", { value: "" }, "pick a map"), ...[...new Set(S.project.maps.map(m => m.name))].map(n => h("option", { value: n, selected: mp && mp.name === n ? "" : null }, n)),
          !mp && sc.place ? h("option", { value: W.placeOf(sc.place).map, selected: "" }, W.placeOf(sc.place).map + " (not found)") : null),
        h("input", { class: "spot", value: W.placeOf(sc.place).spot, placeholder: "spot", size: 12, onchange: e => { const pl = W.placeOf(sc.place); sc.place = pl.map + (e.target.value.trim() ? ", " + e.target.value.trim() : ""); changed(); } })),
      h("label", { class: "chip2 music" + (sc.music ? "" : " def"), title: "Music for this scene. Leave it on the map's own music, or pick one." }, ic("music"),
        h("select", { onchange: e => { sc.music = e.target.value; changed(); paintDoc(); paintInspector(); } },
          h("option", { value: "" }, mapMusic ? mapMusic + " · map's music" : "map's own music"), ...musicOpts.map(n => h("option", { value: n, selected: sc.music === n ? "" : null }, n)),
          sc.music && !musicOpts.includes(sc.music) ? h("option", { value: sc.music, selected: "" }, sc.music + " (not found)") : null),
        h("button", { class: "pl", title: playingNow() ? "Stop" : "Listen", onclick: e => { e.preventDefault(); playingNow() ? stopMusic() : playMusic(sc.music || mapMusic); } }, ic(playingNow() ? "stop" : "play"))),
      h("label", { class: "chip2 time", title: "Time of day" }, ic("time"), h("span", { class: "k" }, "when"), h("input", { list: "wr-times", value: sc.time, placeholder: "any", size: 9, onchange: e => { sc.time = e.target.value.trim(); changed(); } }),
        h("datalist", { id: "wr-times" }, ...TIMES.map(t => h("option", { value: t })))),
      h("label", { class: "chip2 time", title: "Storyline: the thread this scene sits on in Storylines (leave empty for the main story)" }, ic("threads"), h("span", { class: "k" }, "line"),
        h("input", { list: "wr-lines", value: (sc.storyline || "").split(/\s+[—–-]\s+/)[0], placeholder: "main", size: 9, onchange: e => { const v = e.target.value.trim(), old = sc.storyline || "", rest = old.includes(" — ") ? old.slice(old.indexOf(" — ")) : "";
          const known = ep.scenes.map(x => x.storyline || "").find(x => x.split(" — ")[0] === v && x.includes(" — ")); sc.storyline = v ? (known || v + (v === old.split(" — ")[0] ? rest : "")) : ""; changed(); } }),
        h("datalist", { id: "wr-lines" }, ...[...new Set(ep.scenes.map(x => (x.storyline || "").split(" — ")[0]).filter(Boolean))].map(t => h("option", { value: t })))),
      h("div", { class: "who" }, ...who.map(n => h("span", { class: "wf", title: n + (sc.who.includes(n) ? "" : " (speaks)") }, avatar(n, "", 26))),
        h("button", { class: "add", title: "Add someone who is here but doesn't speak", onclick: e => addWho(e.currentTarget) }, ic("plus")))));
    const rows = [head, ...sceneNotes.filter(n => n.kind !== "draft").map(n => noteRow(n))];
    rows.push(...rowsOf(sc.body, { list: sc.body, depth: 0 }));
    rows.push(ghostRow(!sc.body.length));
    rows.push(...takeCards(sc));
    rows.push(h("div", { class: "wr-legend" }, h("b", null, "How to write: "), "a line that starts with a name and a colon becomes that person's bubble (", h("code", null, "Marco (cheerful): Planks!"), "). ",
      h("code", null, "?"), " starts a choice: Enter adds an option, Tab moves a line into it, Shift+Tab out. ", h("code", null, "fight:"), " ", h("code", null, "go:"), " (a scene to jump to, or a place like ", h("code", null, "go: Riverside, by the bridge"), " to walk there and go on) ", h("code", null, "give:"), " ", h("code", null, "take:"), " ", h("code", null, "note:"),
      " make chips. ", h("code", null, "..."), " asks Claude to draft the line in your tone. Everything else is plain prose."));
    doc.replaceChildren(...rows);
    if (focus) focusAt(focus.id, focus.f, focus.at);
  }
  /* the next, still empty line under the scene: click it (or below it) and write (Nero 1 Jan: "if I click the next line, a new line appears") */
  function ghostRow(first) { return h("div", { class: "wr-row t-act empty-hint ghost" }, h("span", { class: "ln" }, ++lineNo),
    h("div", { class: "tx", contenteditable: CE, "data-f": "new", "data-ph": first ? "Write what happens, or start a line with a name and a colon…" : "Next line…" })); }
  /* a click anywhere on a card (face, margin, chip) lands in its text, not only on the words */
  function onCardDown(e) {
    if (e.button !== 0 || e.target.closest("[data-f],input,select,textarea,button,a,label,.mood,.cmenu,.wr-head,.wr-note,.take")) return;
    const r = e.target.closest(".wr-row"); if (!r) return;
    const el = r.querySelector('[data-f="text"]') || r.querySelector("[data-f]"); if (!el) return;
    e.preventDefault(); if (r.dataset.id) focusAt(r.dataset.id, el.dataset.f, -1); else { el.focus(); }
  }
  /* a click in the empty space under the scene goes to the next line */
  function onBelow(e) { if (e.target !== e.currentTarget && !e.target.classList.contains("wr-doc")) return; const g = doc && doc.querySelector(".ghost [data-f]"); if (!g) return;
    const last = doc.querySelector(".ghost"); if (last && e.clientY < last.getBoundingClientRect().top) return; e.preventDefault(); g.focus(); }
  function renameRefs(old, nu) { if (!old || old === nu) return; ep.scenes.forEach(s => { if (s.after === old) s.after = nu; W.walk(s.body, b => { if (b.t === "go" && b.to === old) b.to = nu; }); }); }
  function addWho(btn) {
    const sc = scene(), have = W.cast(sc).map(n => n.toLowerCase()), list = castNames().filter(n => !have.includes(n.toLowerCase())).sort();
    const r = btn.getBoundingClientRect(), m = h("div", { class: "cmenu", style: { left: Math.min(r.left, innerWidth - 240) + "px", top: (r.bottom + 4) + "px", maxHeight: "50vh", overflow: "auto" } },
      ...list.map(n => h("button", { class: "cm", onclick: () => { sc.who.push(n); m.remove(); changed(); paintDoc(); paintInspector(); } }, avatar(n, "", 22), n)));
    if (!list.length) m.appendChild(h("div", { class: "muted", style: { padding: "8px" } }, "Everyone is already here."));
    document.body.appendChild(m); setTimeout(() => document.addEventListener("click", function off(e) { if (!m.contains(e.target)) { m.remove(); document.removeEventListener("click", off); } }), 0);
  }
  function noteRow(n) {
    return h("div", { class: "wr-note k-" + n.kind }, ic("warn"), h("span", null, n.text),
      n.fix ? h("button", { class: "btn small", onclick: () => applyFix(n) }, "Use " + n.fix) : null);
  }
  /* checks move with the text without repainting the rows (typing is never interrupted) */
  function refreshNotes() { if (!doc) return; const sc = scene(); doc.querySelectorAll(".wr-note").forEach(n => n.remove());
    const head = doc.querySelector(".wr-head"); let after = head;
    notes.filter(n => n.scene === sc.id && !n.at && n.kind !== "draft").forEach(n => { const el = noteRow(n); after.after(el); after = el; });
    notes.filter(n => n.scene === sc.id && n.at).forEach(n => { const r = doc.querySelector('[data-id="' + n.at + '"]'); if (r) r.after(noteRow(n)); }); }
  function applyFix(n) {
    const sc = ep.scenes.find(s => s.id === n.scene); if (!sc) return;
    if (n.kind === "place") { const pl = W.placeOf(sc.place); sc.place = n.fix + (pl.spot ? ", " + pl.spot : ""); }
    else if (n.kind === "music") sc.music = n.fix;
    else if (n.at) { const L = ix[n.at]; if (L) { const b = L.item; if (n.kind === "name") W.walk(sc.body, x => { if (x.t === "say" && x.who === b.who) x.who = n.fix; });
      else if (n.kind === "go") b.to = n.fix; else if (n.kind === "fight") { b.text = b.text.replace(b.foe, n.fix); Object.assign(b, W.fightOf(b.text)); } else if (n.kind === "item") b.what = n.fix; } }
    changed(); runChecks(); paintDoc(); paintInspector();
  }

  function rowsOf(list, ctx) {
    const out = [];
    list.forEach((b, i) => {
      ix[b.id] = { item: b, list, i, ctx };
      out.push(row(b, ctx));
      notes.filter(n => n.at === b.id).forEach(n => out.push(noteRow(n)));
    });
    return out;
  }
  const ed1 = (f, text, ph, cls) => h("div", { class: "tx" + (cls ? " " + cls : ""), contenteditable: CE, spellcheck: "true", "data-f": f, "data-ph": ph || "" }, text || "");
  function row(b, ctx) {
    const n = ++lineNo, base = { class: "wr-row t-" + b.t + (ctx.depth ? " in" : ""), "data-id": b.id };
    if (b.t === "say") {
      const st = SW.scene.stdSlot(b.mood);
      return h("div", base, h("span", { class: "ln" }, n), avatar(b.who, b.mood, 36),
        h("div", { class: "sb" }, h("div", { class: "who" }, h("b", null, b.who), h("span", { class: "mood", title: "How they feel: tap a mood under the bubble, or type any word" }, b.mood || "")),
          h("div", { class: "bub" + (b.draft ? " draft" : "") }, ed1("text", b.draft ? "" : b.text, b.draft ? "… Claude drafts this one in your tone" : "What " + b.who + " says")),
          h("div", { class: "moods" }, h("span", { class: "k" }, "mood"), ...MOODS.map(m => h("button", { class: "mo" + ((b.mood || "neutral").toLowerCase() === m || (st && st.label.toLowerCase() === m && b.mood) ? " on" : ""), tabindex: "-1", onmousedown: e => e.preventDefault(), onclick: () => setMood(b, m === "neutral" ? "" : m) }, m)),
            h("input", { class: "mo any", placeholder: "any word", value: b.mood && !MOODS.includes(b.mood.toLowerCase()) ? b.mood : "", size: 9, onchange: e => setMood(b, e.target.value.trim()) }),
            b.draft ? h("span", { class: "dr" }, ic("draft"), "draft for Claude") : null)));
    }
    if (b.t === "act") return h("div", base, h("span", { class: "ln" }, n), ed1("text", b.text, "What happens…", "pr"));
    if (b.t === "fight") {
      const e = foeByName(b.foe);
      return h("div", base, h("span", { class: "ln" }, n), h("div", { class: "chip3 fight" + (e ? "" : " unknown") }, foePic(b.foe, 24), h("span", { class: "k" }, "fight"), ed1("text", b.text, "Foe ×3, hard but fair, once"),
        h("button", { class: "btn small ghost", tabindex: "-1", title: "Place the foes on the map and simulate the fight", onclick: () => openFight(b) }, "On the map")));
    }
    if (b.t === "go") { const toScene = ep.scenes.find(s => s.name.toLowerCase() === String(b.to || "").toLowerCase()), gm = !toScene && b.to ? mapByName(W.placeOf(b.to).map) : null;
      return h("div", base, h("span", { class: "ln" }, n), h("div", { class: "chip3 go" + (gm ? " place" : ""), title: gm ? "Everyone moves to " + gm.name + " and the scene goes on there" : "The scene ends and the story jumps to this scene" },
        ic(gm ? "place" : "go"), h("span", { class: "k" }, gm ? "go to" : "go"), ed1("to", b.to, "A scene, or a place: map, spot"),
        toScene ? h("button", { class: "btn small ghost", tabindex: "-1", onclick: () => openScene(toScene.id) }, "Open") : null,
        gm ? h("button", { class: "btn small ghost", tabindex: "-1", onclick: () => SW.go({ mapId: gm.id }) }, "See the map") : null)); }
    if (b.t === "give" || b.t === "take") return h("div", base, h("span", { class: "ln" }, n), h("div", { class: "chip3 " + b.t }, ic("items"), h("span", { class: "k" }, b.t), ed1("what", b.what, "Item")));
    if (b.t === "note") return h("div", base, h("span", { class: "ln" }, n), h("div", { class: "chip3 note" }, h("span", { class: "k" }, "note to self"), ed1("text", b.text, "Never shown in the game")));
    if (b.t === "choice") {
      const el = h("div", base, h("span", { class: "ln" }, n), h("div", { class: "cq" }, h("span", { class: "qm" }, "?"), h("span", { class: "k" }, "The player chooses:"), ed1("q", b.q, "What does the player choose?")));
      const lanes = h("div", { class: "lanes", style: { gridTemplateColumns: "repeat(" + Math.max(1, b.options.length) + ",minmax(0,1fr))" } },
        ...b.options.map((o, k) => { ix[o.id] = { item: o, opt: true, choice: b, k, ctx };
          const body = rowsOf(o.body, { list: o.body, depth: ctx.depth + 1, opt: o, choice: b, parent: ctx });
          return h("div", { class: "lane", "data-id": o.id }, h("div", { class: "lh" }, h("span", { class: "lk" }, o.key || String.fromCharCode(65 + k)), ed1("label", o.label, "Option " + String.fromCharCode(65 + k)),
            h("button", { class: "x", tabindex: "-1", title: "Remove this option", onclick: () => { b.options.splice(k, 1); relabel(b); changed(true); } }, "×")),
            h("div", { class: "lb" }, ...body, !o.body.length ? h("button", { class: "lane-add", tabindex: "-1", onclick: () => { const it = { id: W.newId(), t: "act", text: "" }; o.body.push(it); changed(true); focusAt(it.id, "text", 0); } }, "+ what happens") : null)); }),
        h("button", { class: "lane-new", title: "Add an option", onclick: () => { b.options.push({ id: W.newId(), key: "", label: "", body: [] }); relabel(b); changed(true); focusAt(b.options[b.options.length - 1].id, "label", 0); } }, "+"));
      el.appendChild(lanes); return el;
    }
    return h("div", base, h("span", { class: "ln" }, n), JSON.stringify(b));
  }
  function relabel(ch) { ch.options.forEach((o, k) => { o.key = String.fromCharCode(65 + k); }); }
  function setMood(b, m) { b.mood = m; changed(); paintDoc({ id: b.id, f: "text", at: -1 }); }

  /* ---------- typing ---------- */
  function locate(el) { const r = el && el.closest("[data-id]"); return r ? { L: ix[r.dataset.id], id: r.dataset.id, f: el.dataset.f } : null; }
  function onInput(e) {
    const el = e.target.closest("[data-f]"); if (!el) return; const sc = scene(), txt = el.textContent.replace(/\u00a0/g, " ");
    if (el.dataset.f === "new") { const t = { id: W.newId(), t: "act", text: "" }; sc.body.push(t); ix[t.id] = { item: t, list: sc.body, i: sc.body.length - 1, ctx: { list: sc.body, depth: 0 } };
      el.dataset.f = "text"; el.dataset.ph = "What happens…"; const r = el.closest(".wr-row"); r.dataset.id = t.id; r.classList.remove("empty-hint", "ghost");
      const g = ghostRow(false); g.querySelector(".ln").textContent = (+r.querySelector(".ln").textContent || 0) + 1; r.after(g);
      return convertOrSet(t, "text", txt); }
    const at = locate(el); if (!at || !at.L) return;
    convertOrSet(at.L.item, at.f, txt);
  }
  function convertOrSet(b, f, txt) {
    if (b.t === "act" && f === "text") {
      const t = W.typed(txt, allNames());
      if (t) { const L = ix[b.id], list = L.list, i = list.indexOf(b); let nb;
        if (t.t === "say") nb = { id: b.id, t: "say", who: canon(t.who), mood: t.mood, text: t.text, draft: /^\s*(\.\.\.|…)\s*$/.test(t.text) };
        else if (t.t === "choice") nb = { id: b.id, t: "choice", q: t.q, options: [{ id: W.newId(), key: "A", label: "", body: [] }] };
        else if (t.t === "fight") nb = Object.assign({ id: b.id, t: "fight", text: t.rest }, W.fightOf(t.rest));
        else if (t.t === "go") nb = { id: b.id, t: "go", to: t.rest };
        else if (t.t === "note") nb = { id: b.id, t: "note", text: t.rest };
        else nb = { id: b.id, t: t.t, what: t.rest };
        list[i] = nb; changed(); paintDoc({ id: nb.id, f: nb.t === "say" || nb.t === "note" || nb.t === "fight" ? "text" : nb.t === "choice" ? "q" : nb.t === "go" ? "to" : "what", at: -1 }); return; }
    }
    /* the space typed after "Marco:" or "go:" belongs to the colon, not to the text */
    const was = f === "label" ? b.label : b[f];
    if (!was && /^\s/.test(txt) && txt.trim()) { const el = doc.querySelector('[data-id="' + b.id + '"] [data-f="' + f + '"]'); txt = txt.replace(/^\s+/, ""); if (el) { el.textContent = txt; focusAt(b.id, f, -1); } }
    if (b.t === "say" && f === "text") {
      b.text = txt; b.draft = /^\s*(\.\.\.|…)\s*$/.test(txt); }
    else if (b.t === "fight" && f === "text") { b.text = txt; Object.assign(b, W.fightOf(txt)); }
    else if (f === "label") b.label = txt; else b[f] = txt;
    changed();
  }
  /* "marco:" with the cast's spelling once it is known */
  function canon(n) { const c = allNames().find(x => x.toLowerCase() === n.toLowerCase()); return c || n; }
  function onPaste(e) { /* plain text only; several lines paste as several rows */
    const t = (e.clipboardData || window.clipboardData).getData("text/plain"); if (!t) return; e.preventDefault();
    if (!/\n/.test(t)) { document.execCommand("insertText", false, t); return; }
    const el = e.target.closest("[data-f]"), at = locate(el), sc = scene(); const part = W.parse("SCENE: x\n\n" + t, { cast: allNames() }).scenes[0].body;
    const L = at && at.L && !at.L.opt ? at.L : { list: sc.body, i: sc.body.length - 1 }; L.list.splice(L.list.indexOf(L.item) + 1, 0, ...part);
    if (L.item && L.item.t === "act" && !L.item.text) L.list.splice(L.list.indexOf(L.item), 1);
    changed(true);
  }
  function caret(el) { const s = getSelection(); if (!s.rangeCount || !el.contains(s.anchorNode)) return 0; const r = s.getRangeAt(0).cloneRange(); r.selectNodeContents(el); r.setEnd(s.anchorNode, s.anchorOffset); return r.toString().length; }
  /* focus at once (not later): fast typing must land in the new field, not the one that was just replaced */
  function focusAt(id, f, at) { const r = doc.querySelector('[data-id="' + id + '"]'); if (!r) return; const el = r.querySelector('[data-f="' + f + '"]') || r.querySelector("[data-f]"); if (!el) return;
    el.focus(); const len = el.textContent.length, pos = at == null || at < 0 ? len : Math.min(at, len);
    const node = el.firstChild || el; const rg = document.createRange(); try { rg.setStart(node, node.nodeType === 3 ? pos : 0); } catch (e) { rg.selectNodeContents(el); rg.collapse(false); } rg.collapse(true);
    const s = getSelection(); s.removeAllRanges(); s.addRange(rg); lastFocus = el; }
  function rowEls() { return [...doc.querySelectorAll("[data-f]")]; }
  function onKey(e) {
    const el = e.target.closest("[data-f]"); if (!el) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); saveFolder(); return; }
    const at = locate(el); if (!at || !at.L) return; const L = at.L, b = L.item, pos = caret(el), len = el.textContent.length;
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (L.opt) { const o = b; if (!o.body.length) o.body.push({ id: W.newId(), t: "act", text: "" }); changed(true); focusAt(o.body[0].id, "text", 0); return; }
      if (b.t === "choice" && at.f === "q") { const o = { id: W.newId(), key: "", label: "", body: [] }; if (b.options.length === 1 && !b.options[0].label) { focusAt(b.options[0].id, "label", 0); return; } b.options.push(o); relabel(b); changed(true); focusAt(o.id, "label", 0); return; }
      const inLane = L.ctx && L.ctx.opt, txt = el.textContent;
      if (inLane && !txt.trim() && L.list[L.list.length - 1] === b) { /* empty last line in a lane: leave the choice */
        L.list.pop(); const P = L.ctx.parent, chIdx = P.list.indexOf(L.ctx.choice); const nb = { id: W.newId(), t: "act", text: "" }; P.list.splice(chIdx + 1, 0, nb); changed(true); focusAt(nb.id, "text", 0); return; }
      const rest = txt.slice(pos), keep = txt.slice(0, pos);
      if (b.t === "act" || b.t === "say") { b.text = keep; if (b.t === "say") b.draft = /^\s*(\.\.\.|…)\s*$/.test(keep); }
      const nb = { id: W.newId(), t: "act", text: b.t === "act" || b.t === "say" ? rest : "" };
      L.list.splice(L.list.indexOf(b) + 1, 0, nb); changed(true); focusAt(nb.id, "text", 0); return;
    }
    if (e.key === "Backspace" && pos === 0 && !getSelection().toString()) {
      if (L.opt) { if (!el.textContent && !b.body.length) { const ch = L.choice; ch.options.splice(ch.options.indexOf(b), 1); relabel(ch); e.preventDefault(); changed(true); const prev = ch.options[ch.options.length - 1]; if (prev) focusAt(prev.id, "label"); else focusAt(ch.id, "q"); } return; }
      if (b.t === "say") { e.preventDefault(); const txt = b.who + (b.mood ? " (" + b.mood + ")" : "") + ": "; L.list[L.list.indexOf(b)] = { id: b.id, t: "act", text: txt + (b.draft ? "..." : b.text) }; changed(); paintDoc({ id: b.id, f: "text", at: txt.length - 1 }); return; }
      if (b.t !== "act" && b.t !== "choice" && !el.textContent) { e.preventDefault(); const i = L.list.indexOf(b); L.list[i] = { id: b.id, t: "act", text: "" }; changed(true); focusAt(b.id, "text", 0); return; }
      if (b.t === "choice" && at.f === "q" && !el.textContent && b.options.every(o => !o.label && !o.body.length)) { e.preventDefault(); L.list[L.list.indexOf(b)] = { id: b.id, t: "act", text: "" }; changed(true); focusAt(b.id, "text", 0); return; }
      if (b.t === "act") { const i = L.list.indexOf(b), prev = L.list[i - 1];
        if (!el.textContent) { e.preventDefault(); if (L.list.length > 1 || L.ctx.depth) { L.list.splice(i, 1); changed(true); const els = rowEls(); const me = els.indexOf(el); const p = els[me - 1]; if (p) { const pl = locate(p); if (pl) focusAt(pl.id, pl.f, -1); } } return; }
        if (prev && (prev.t === "act" || prev.t === "say")) { e.preventDefault(); const j = (prev.text || "").length; prev.text = (prev.text || "") + b.text; L.list.splice(i, 1); changed(true); focusAt(prev.id, "text", j); return; } }
      return;
    }
    if (e.key === "Tab") {
      e.preventDefault(); if (L.opt) return;
      const i = L.list.indexOf(b);
      if (!e.shiftKey) { const prev = L.list[i - 1]; if (prev && prev.t === "choice" && prev.options.length) { L.list.splice(i, 1); prev.options[prev.options.length - 1].body.push(b); changed(true); focusAt(b.id, at.f, pos); } return; }
      if (L.ctx && L.ctx.opt) { const P = L.ctx.parent, ch = L.ctx.choice; const moved = L.list.splice(i); P.list.splice(P.list.indexOf(ch) + 1, 0, ...moved); changed(true); focusAt(b.id, at.f, pos); }
      return;
    }
    if ((e.key === "ArrowUp" && pos === 0) || (e.key === "ArrowDown" && pos === len)) {
      const els = rowEls(), me = els.indexOf(el), nx = els[me + (e.key === "ArrowUp" ? -1 : 1)];
      if (nx) { e.preventDefault(); const nl = locate(nx); if (nl) focusAt(nl.id, nl.f, e.key === "ArrowUp" ? -1 : 0); else nx.focus(); }
    }
  }

  /* ---------- Rolewrite takes: other ways a scene could go, as dashed cards (plan: Rolewrite lives in the writer) ---------- */
  function allTakes() {
    const p = S.project; if (!p) return [];
    return (p.proposals || []).map((pr, i) => { const st = pr.story, start = st.nodes[st.start || st.order[0]];
      return { i, title: (st.meta && st.meta.title) || st.title || pr.file, scene: (st.meta && st.meta.scene) || "", story: st, file: pr.file, options: start ? start.options.length : 0, start }; });
  }
  function takeCards(sc) {
    return allTakes().filter(t => t.scene && t.scene.toLowerCase() === sc.name.toLowerCase()).map(t => h("div", { class: "rwc" },
      h("div", { class: "rh" }, ic("rolewrite"), h("b", null, "Rolewrite · " + t.title), h("span", { class: "muted" }, t.options + " takes")),
      ...(t.start ? t.start.options : []).map((o, k) => h("div", { class: "ro" },
        h("div", { class: "rt" }, h("b", null, String.fromCharCode(65 + k) + ") "), o.text),
        h("div", { class: "rm" }, h("span", { class: "off o" + (o.off | 0) }, "off route " + "●".repeat(o.off | 0) + "○".repeat(3 - (o.off | 0))), o.why ? h("span", null, "why: " + o.why) : null),
        h("div", { class: "bs" }, h("button", { class: "btn small solid", onclick: () => playTake(t, o) }, ic("play"), "Play it"), h("button", { class: "btn small", onclick: () => takeIt(sc, t, o) }, "Take it"),
          h("button", { class: "btn small", onclick: () => steer(sc, t, o) }, "Steer"))))));
  }
  function playTake(t, o) { if (SW.views.props && SW.views.props.openAt) { SW.setView("props"); SW.views.props.openAt(t.i, o.go || null); } }
  function takeIt(sc, t, o) {
    const r = o.go && SW.rw ? SW.rw.run(t.story, o.go, { vars: {}, mood: {}, used: {} }) : { lines: [] };
    sc.body.push({ id: W.newId(), t: "note", text: "From Rolewrite (" + t.title + "): " + o.text + ". Draft until you OK it." });
    (r.lines || []).forEach(l => sc.body.push(l.t === "say" ? { id: W.newId(), t: "say", who: l.who, mood: l.mood || "", text: l.text, draft: false } : { id: W.newId(), t: "act", text: l.text }));
    changed(true); SW.toast("Added to " + sc.name + " with a note, as a draft");
  }
  function steer(sc, t, o) { askTakes(null, "Steer “" + o.text + "” (" + t.title + "): "); }
  async function askTakes(ev, prefix) {
    const sc = scene(); const txt = "REQUEST: other takes for the scene “" + sc.name + "” in " + epName(epKey) + "\n" + (prefix ? prefix + "\n" : "") + "\n" + W.serialize({ title: ep.title, scenes: [sc] });
    try { const w = await SW.writeStoryFile("rolewrite/requests/" + sc.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") + ".txt", txt);
      SW.modal("Ask Rolewrite for other takes", "Rolewrite is Claude writing other ways this scene could go. The Weaver can't reach Claude by itself, so it takes one line from you in the chat.\n\n"
      + "1. Say in the chat:  takes for " + sc.name + "\n"
      + "2. Claude reads the scene (saved" + (w === "downloaded" ? " to your downloads" : " in " + w) + ") and writes 2 or 3 takes, each with how far it goes off route and why.\n"
      + "3. They land in rolewrite/ in your story folder and show here as dashed cards under the scene: Play it, Take it (copies it in as a draft) or Steer (ask for a change).\n\n"
      + "Nothing changes in your text until you press Take it.", [
      { label: "Copy the chat line", solid: true, run: ov => { try { navigator.clipboard.writeText("takes for " + sc.name); SW.toast("Copied: takes for " + sc.name); } catch (e) { SW.toast("Say: takes for " + sc.name); } ov.classList.add("hidden"); } }]); }
    catch (e) { SW.toast("Not saved: " + e.message); }
  }

  /* ---------- the inspector: place, music, who is here, the fight, the saved text ---------- */
  function paintInspector() {
    if (!insp || !ep) return; const sc = scene(), mine = notes.filter(n => n.scene === sc.id && n.kind !== "draft"), tk = allTakes().filter(t => t.scene && t.scene.toLowerCase() === sc.name.toLowerCase());
    const tabs = h("div", { class: "itabs" }, ...[["scene", "Scene"], ["rw", "Rolewrite", tk.reduce((n, t) => n + t.options, 0)], ["checks", "Checks", mine.length]].map(([k, l, c]) =>
      h("button", { class: itab === k ? "on" : "", onclick: () => { itab = k; paintInspector(); } }, l, c ? h("span", { class: "cnt" }, c) : null)));
    const body = h("div", { class: "iscroll" });
    if (itab === "scene") {
      const pl = W.placeOf(sc.place), mp = mapByName(pl.map), mm = mp && mp.bgm && mp.bgm.name;
      const mini = h("canvas", { class: "mini", width: 300, height: 160 });
      if (mp) drawMini(mini, mp, pl.spot);
      const cnt = {}; W.walk(sc.body, b => { if (b.t === "say") cnt[b.who] = (cnt[b.who] || 0) + 1; });
      const fights = []; W.walk(sc.body, b => { if (b.t === "fight") fights.push(b); });
      body.append(...[
        sect("Place", mp ? h("a", { class: "lnk", onclick: () => SW.go({ mapId: mp.id }) }, "Visit ▸") : null, mp ? mini : h("p", { class: "muted" }, sc.place ? "No map called “" + pl.map + "” yet." : "Pick a map in the scene's “where”."),
          h("dl", null, h("dt", null, "map"), h("dd", null, pl.map || "–"), h("dt", null, "spot"), h("dd", null, pl.spot || "–"))),
        sect("Music", null, h("div", { class: "mus" }, h("button", { class: "pl", onclick: () => playingNow() ? stopMusic() : playMusic(sc.music || mm) }, ic(playingNow() ? "stop" : "play")),
          h("div", null, h("b", null, sc.music || mm || "No music"), h("small", { class: "muted" }, sc.music ? "picked for this scene" : mm ? "the map's own music" : "the map has none")), !sc.music && mm ? h("span", { class: "tag" }, "default") : null)),
        sect("In this scene", h("a", { class: "lnk", onclick: e => addWho(e.currentTarget) }, "+ Add"), ...W.cast(sc).map(n => h("div", { class: "pe" }, avatar(n, "", 28), h("b", null, n),
          h("small", null, cnt[n] ? cnt[n] + (cnt[n] === 1 ? " line" : " lines") : "here, silent"), sc.who.includes(n) && !cnt[n] ? h("button", { class: "x", title: "Not in this scene", onclick: () => { sc.who = sc.who.filter(x => x !== n); changed(); paintDoc(); paintInspector(); } }, "×") : null))),
        fights.length ? sect("Fight in this scene", h("a", { class: "lnk", onclick: () => openFight(fights[0]) }, "Open in Battles ▸"), ...fights.map(f => h("div", { class: "fi" }, foePic(f.foe, 30),
          h("div", null, h("b", null, f.foe + (f.count > 1 ? " ×" + f.count : "")), h("small", { class: "muted" }, f.feel ? "you wrote “" + f.feel + "”" : "no feel written yet"), f.once ? h("small", { class: "muted" }, " · once") : null)))) : null,
        fold("Saved as plain text", fileOf(epKey).split("/")[1], h("pre", { class: "plain" }, W.serialize({ title: "", scenes: [sc] }))),
        fold("Game details", "hidden", h("dl", null, h("dt", null, "map id"), h("dd", null, mp ? mp.id : "–"), h("dt", null, "file"), h("dd", null, fileOf(epKey)), h("dt", null, "after"), h("dd", null, sc.after || "–")))].filter(Boolean));
    } else if (itab === "rw") {
      body.append(h("button", { class: "btn solid wide", onclick: askTakes }, ic("rolewrite"), "Ask Rolewrite for other takes"),
        ...(tk.length ? tk.map(t => h("div", { class: "rwi" }, h("b", null, t.title), ...(t.start ? t.start.options : []).map((o, k) => h("div", { class: "ro2" }, h("span", null, String.fromCharCode(65 + k) + ") " + o.text), h("small", { class: "muted" }, "off route " + (o.off | 0) + (o.why ? " · " + o.why : "")))))) :
          [h("p", { class: "muted" }, "No takes for this scene yet. Ask, then say “takes for " + sc.name + "” in the chat.")]));
    } else {
      body.append(...(mine.length ? mine.map(n => noteRow(n)) : [h("p", { class: "muted" }, "Every name, place and music in this scene is found in the game.")]));
    }
    [...body.childNodes].forEach(n => { if (n.nodeType === 3 && n.textContent === "null") n.remove(); });
    insp.replaceChildren(tabs, body);
  }
  const sect = (title, act, ...kids) => h("div", { class: "isec" }, h("div", { class: "ih" }, h("span", null, title), act || null), ...kids.filter(Boolean));
  const fold = (title, right, kid) => { const d = h("details", { class: "isec fold" }, h("summary", { class: "ih" }, h("span", null, "▸ " + title), h("small", null, right)), kid); return d; };
  async function drawMini(cv, mp, spot) {
    const p = S.project, g = cv.getContext("2d"); const sheets = await SW.render.sheetsFor(p, mp); const raw = SW.edit ? SW.edit.get("Map", mp.id) || mp.raw : mp.raw; if (!raw) return;
    const s = Math.max(4, Math.min(cv.width / raw.width, cv.height / raw.height)); const full = h("canvas", { width: raw.width * s, height: raw.height * s });
    try { SW.tiles.drawMap(full.getContext("2d"), raw, sheets, s); } catch (e) { return; }
    let cx = full.width / 2, cy = full.height / 2;
    const ev = spot && mp.events.find(e => (e.name || "").toLowerCase().includes(spot.toLowerCase().replace(/^(by|at|near) the /, "")));
    if (ev) { cx = (ev.x + .5) * s; cy = (ev.y + .5) * s; }
    const sx = Math.max(0, Math.min(full.width - cv.width, cx - cv.width / 2)), sy = Math.max(0, Math.min(full.height - cv.height, cy - cv.height / 2));
    g.imageSmoothingEnabled = false; g.fillStyle = "#EFE7D3"; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(full, sx, sy, cv.width, cv.height, 0, 0, cv.width, cv.height);
    if (ev) { g.strokeStyle = "#D99A1E"; g.lineWidth = 2.5; g.strokeRect(cx - sx - s * .7, cy - sy - s * .7, s * 1.4, s * 1.4); }
  }
  function openFight(f) { if (SW.views.battles) { SW.setView("battles"); SW.toast("Battles: place the " + f.foe + " on " + (W.placeOf(scene().place).map || "the map") + " and simulate"); } }

  /* ---------- the dock: the episode's story thread (click a scene to open it) ---------- */
  function paintDock() {
    if (!dock || !ep) return; const sc = scene();
    const tabs = h("div", { class: "dtabs" }, ...[["thread", "Story thread"], ["checks", "Checks (" + notes.filter(n => n.kind !== "draft").length + ")"]].map(([k, l]) => h("button", { class: dtab === k ? "on" : "", onclick: () => { dtab = k; paintDock(); } }, l)),
      h("span", { class: "grow" }), h("span", { class: "muted" }, epName(epKey) + " · click a scene to open it, double-click to play from it"));
    let body;
    if (dtab === "thread") {
      const n = ep.scenes.length, W0 = Math.max(n * 150, 600);
      body = h("div", { class: "thread" }, h("div", { class: "tl", style: { width: W0 + "px" } }, h("i", { class: "line" }),
        ...ep.scenes.map((s, k) => { const st = W.stats(s), x = (k + .5) / n * 100;
          return h("div", { class: "tp" + (s.id === sc.id ? " on" : "") + (st.fights ? " fight" : "") + (st.drafts || !st.lines ? " draft" : ""), style: { left: x + "%" }, onclick: () => openScene(s.id), ondblclick: () => { openScene(s.id); playFrom(); } },
            h("i", { class: "pt" }), h("b", null, s.name), h("small", null, (W.placeOf(s.place).map || "no place") + (st.fights ? " · fight" : ""))); })));
    } else body = h("div", { class: "dchecks" }, ...(notes.filter(n => n.kind !== "draft").length ? notes.filter(n => n.kind !== "draft").map(n => h("div", { class: "dc", onclick: () => openScene(n.scene) }, h("b", null, n.sceneName), " ", n.text)) : [h("p", { class: "muted" }, "Nothing to look at in " + epName(epKey) + ".")]));
    dock.replaceChildren(tabs, body);
  }

  function paintStatus() {
    if (!SW.chrome || S.view !== "write" || !ep) return; const bad = notes.filter(n => n.kind === "name").length, sc = scene();
    let ln = "", f = lastFocus && doc && doc.contains(lastFocus) ? lastFocus : null; if (f) { const r = f.closest(".wr-row,.lane"); const l = r && r.querySelector(".ln"); ln = l ? "Ln " + l.textContent : ""; }
    SW.chrome.status([{ text: ln }, bad ? { text: "⚠ " + bad + (bad === 1 ? " name" : " names") + " not found", cls: "warn" } : { text: "✓ every name found in the game", cls: "good" },
      { text: "♪ " + (sc.music || ((mapByName(W.placeOf(sc.place).map) || {}).bgm || {}).name || "no music") + (sc.music ? "" : " (map's music)") },
      { text: savedAt ? "Saved " + savedAt + (dirty ? " · changed since" : "") : dirty ? "Kept in this browser · Ctrl+S saves to the story folder" : "" }]);
  }


  SW.views.write.openScene = (k, name) => { if (k && k !== epKey) loadEpisode(k); const s = ep && ep.scenes.find(x => x.name === name); SW.setView("write"); if (s) openScene(s.id); };
  /* the Checks screen's "Use …" button: open the scene and apply the same fix as the note under the row */
  SW.views.write.fix = (k, n) => { SW.views.write.openScene(k, n.sceneName); runChecks(); const m = notes.find(x => x.sceneName === n.sceneName && x.kind === n.kind && x.text === n.text); if (m && m.fix) applyFix(m); };
  /* the story reader edits a line in place: scene by name, item by its place in the scene (W.walk order) */
  SW.views.write.setLine = (k, sceneName, n, patch) => {
    const e = k === epKey && ep ? ep : W.parse(textOf(k), { cast: allNames() }), sc = e.scenes.find(s => s.name === sceneName); if (!sc) return false;
    let i = 0, hit = null; W.walk(sc.body, b => { if (i++ === n) hit = b; }); if (!hit) return false;
    Object.assign(hit, patch); if (hit.t === "say") hit.draft = /^\s*(\.\.\.|…)\s*$/.test(hit.text || "");
    if (e === ep) { changed(); if (S.view === "write") paintDoc(); }
    else { const t = W.serialize(e); SW.store.set(key("text:" + k), t); SW.store.set(key("at:" + k), Date.now()); if (SW.http && SW.http.on) SW.writeStoryFile(fileOf(k), t).catch(() => {}); }
    return true; };
  SW.views.write.episode = k => { const t = textOf(k || epKey); return W.parse(t, { cast: allNames() }); };
})();
