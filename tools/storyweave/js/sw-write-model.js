/* RPG Weaver · Write: the story as plain text (our own studio code, 31 Dec 2026).
   Nero writes; this reads and writes his text. One file per episode (W-3 a), readable in Notepad:

     EPISODE: Prologue
     SCENE: Marco's bridge
     AFTER: Lena's counter
     PLACE: Riverside, by the bridge
     TIME: afternoon
     MUSIC: Riverside Breeze          (leave it out and the map's own music plays)
     WHO: Nero, Agata, Marco

     [Marco kneels by the broken bridge.]     what happens: plain prose, brackets optional
     Marco (cheerful): Planks! Easy.          a line: Name (mood): text. The mood is any word.
     Marco: ...                               "write this one for me": Claude drafts it in his tone, marked as a draft
     CHOICE: What does Nero do?               a choice ("? question" works too)
       A) Help Marco hammer
          FIGHT: Reed crabs x3, hard but fair, once
       B) "Let's find a better plank."
          GO: The fallen oak
     GIVE: Warm loaf      TAKE: Planks      NOTE: a note to self, never in the game

   Only SCENE and PLACE are needed. Pure data, no DOM: tested in Node (tests/write-model.test.mjs). */
(function (root) {
  const SW = root.SW = root.SW || {};
  const HEAD = ["EPISODE", "SCENE", "AFTER", "STORYLINE", "PLACE", "TIME", "MUSIC", "WHO"];
  const ITEM = ["FIGHT", "GO", "GIVE", "TAKE", "NOTE"];
  const FEELS = ["too easy", "easy", "light", "hard but fair", "fair", "hard", "very hard", "too hard"];
  let uid = 0; const nid = () => "w" + (++uid).toString(36);

  /* "Marco (cheerful): text" -> { who, mood, text }. A name is one to three words starting with a capital. */
  const SAY = /^([A-ZÀ-ÞØ][\wÀ-ÿØø'’.\-]*(?: [A-ZÀ-ÞØ0-9][\wÀ-ÿØø'’.\-]*){0,2})\s*(?:\(([^()]{0,30})\))?\s*:\s?(.*)$/;
  /* With a cast list, a name of two or three words must be in it ("Old Pino: hi" yes, "Then Marco: said" no). */
  function sayOf(s, cast) {
    const m = String(s).match(SAY); if (!m) return null;
    const up = m[1].toUpperCase(); if (HEAD.includes(up) || ITEM.includes(up) || up === "CHOICE") return null;
    if (cast && /\s/.test(m[1].trim()) && !cast.some(c => c.toLowerCase() === m[1].trim().toLowerCase())) return null;
    return { who: m[1].trim(), mood: (m[2] || "").trim(), text: m[3] || "" };
  }
  const isDraft = t => /^\s*(\.\.\.|…)\s*$/.test(t || "");

  /* one line of the body -> an item (null for a blank line) */
  function item(s, cast) {
    s = s.trim(); if (!s) return null;
    let m = s.match(/^(FIGHT|GO|GIVE|TAKE|NOTE)\s*:\s*(.*)$/i);
    if (m) { const k = m[1].toLowerCase(), v = m[2].trim();
      if (k === "fight") return Object.assign({ id: nid(), t: "fight", text: v }, fightOf(v));
      if (k === "go") return { id: nid(), t: "go", to: v };
      if (k === "note") return { id: nid(), t: "note", text: v };
      return { id: nid(), t: k, what: v }; }
    m = s.match(/^CHOICE\s*:\s*(.*)$/i) || s.match(/^\?\s*(.*)$/);
    if (m) return { id: nid(), t: "choice", q: m[1].trim(), options: [] };
    const say = sayOf(s, cast);
    if (say) return { id: nid(), t: "say", who: say.who, mood: say.mood, text: say.text, draft: isDraft(say.text) };
    m = s.match(/^\[(.*)\]$/);
    return { id: nid(), t: "act", text: m ? m[1].trim() : s };
  }
  /* "Reed crabs x3, hard but fair, once" -> foe, count, feel, once (the text stays the truth) */
  function fightOf(text) {
    const parts = String(text || "").split(",").map(x => x.trim()).filter(Boolean);
    let foe = parts[0] || "", count = 1, feel = "", once = false;
    const c = foe.match(/^(.*?)\s*[x×]\s*(\d+)$/i) || foe.match(/^(\d+)\s+(.*)$/);
    if (c) { if (/^\d+$/.test(c[1])) { count = +c[1]; foe = c[2]; } else { foe = c[1]; count = +c[2]; } }
    parts.slice(1).forEach(p => { const l = p.toLowerCase(); if (/^once\b|gone for good|only once/.test(l)) once = true; else if (FEELS.includes(l)) feel = l; else if (!feel && FEELS.some(f => l.includes(f))) feel = FEELS.filter(f => l.includes(f)).sort((a, b) => b.length - a.length)[0]; });
    return { foe: foe.trim(), count, feel, once };
  }

  function blankScene(name) { return { id: nid(), name: name || "New scene", after: "", storyline: "", place: "", time: "", music: "", who: [], body: [] }; }

  /* text -> { title, scenes } */
  function parse(text, opts) {
    const cast = opts && opts.cast;
    const ep = { title: "", scenes: [], lead: [] };
    let sc = null, frames = null;
    const lines = String(text || "").replace(/\r/g, "").replace(/\t/g, "    ").split("\n");
    for (const raw of lines) {
      const s = raw.trim(); if (!s || /^#/.test(s)) continue;
      const ind = raw.match(/^ */)[0].length;
      const hm = ind === 0 || !frames || frames.length === 1 ? s.match(/^(EPISODE|SCENE|AFTER|STORYLINE|PLACE|TIME|MUSIC|WHO)\s*:\s*(.*)$/i) : null;
      if (hm) { const k = hm[1].toUpperCase(); let v = hm[2].replace(/\s{2,}\(leave (it )?out[^)]*\)\s*$/i, "").trim();
        if (k === "EPISODE") { ep.title = v; continue; }
        if (k === "SCENE") { sc = blankScene(v); ep.scenes.push(sc); frames = [{ kind: "root", list: sc.body, th: -1 }]; continue; }
        if (!sc) { sc = blankScene(""); ep.scenes.push(sc); frames = [{ kind: "root", list: sc.body, th: -1 }]; }
        if (k === "WHO") sc.who = v.split(",").map(x => x.trim()).filter(Boolean); else sc[k.toLowerCase()] = v;
        continue; }
      if (!sc) { sc = blankScene(""); ep.scenes.push(sc); frames = [{ kind: "root", list: sc.body, th: -1 }]; }
      while (frames.length > 1 && frames[frames.length - 1].th >= ind) frames.pop();
      let top = frames[frames.length - 1];
      if (top.kind === "choice") {
        const om = s.match(/^([A-Za-z])\)\s*(.*)$/) || s.match(/^-\s+(.*)$/);
        if (om) { const o = { id: nid(), key: om.length > 2 ? om[1].toUpperCase() : String.fromCharCode(65 + top.choice.options.length), label: (om[2] != null ? om[2] : om[1]).trim(), body: [] };
          top.choice.options.push(o); frames.push({ kind: "opt", list: o.body, th: ind }); continue; }
        if (!top.choice.options.length) top.choice.options.push({ id: nid(), key: "A", label: "", body: [] });
        const o = top.choice.options[top.choice.options.length - 1]; frames.push({ kind: "opt", list: o.body, th: ind - 1 }); top = frames[frames.length - 1];
      }
      const it = item(s, cast); if (!it) continue;
      top.list.push(it);
      if (it.t === "choice") frames.push({ kind: "choice", choice: it, th: ind });
    }
    if (!ep.title && ep.scenes.length && !ep.scenes[0].name) ep.scenes[0].name = "Opening";
    return ep;
  }

  /* { title, scenes } -> text */
  function serialize(ep) {
    const out = [];
    if (ep.title) out.push("EPISODE: " + ep.title, "");
    (ep.scenes || []).forEach((sc, i) => {
      if (i) out.push("", "");
      out.push("SCENE: " + one(sc.name || "Untitled scene"));
      ["after", "storyline", "place", "time", "music"].forEach(k => { if (sc[k]) out.push(k.toUpperCase() + ": " + one(sc[k])); });
      if (sc.who && sc.who.length) out.push("WHO: " + sc.who.join(", "));
      out.push("");
      body(sc.body || [], 0, out);
    });
    return out.join("\n").replace(/\n{3,}$/, "\n") + "\n";
  }
  function body(list, ind, out) {
    const pad = " ".repeat(ind);
    list.forEach(b => {
      if (b.t === "say") out.push(pad + one(b.who) + (b.mood ? " (" + one(b.mood) + ")" : "") + ": " + (b.draft && !b.text ? "..." : one(b.text)));
      else if (b.t === "act") { if (one(b.text)) out.push(pad + "[" + one(b.text) + "]"); }
      else if (b.t === "fight") out.push(pad + "FIGHT: " + one(b.text));
      else if (b.t === "go") out.push(pad + "GO: " + one(b.to));
      else if (b.t === "give" || b.t === "take") out.push(pad + b.t.toUpperCase() + ": " + one(b.what));
      else if (b.t === "note") out.push(pad + "NOTE: " + one(b.text));
      else if (b.t === "choice") {
        out.push(pad + "CHOICE: " + one(b.q));
        (b.options || []).forEach((o, k) => { out.push(pad + "  " + (o.key || String.fromCharCode(65 + k)) + ") " + one(o.label)); body(o.body || [], ind + 5, out); });
      }
    });
  }
  const one = s => String(s == null ? "" : s).replace(/\s*\n\s*/g, " ").trim();

  /* every item, depth first, with where it sits */
  function walk(list, fn, depth, opt) { (list || []).forEach(b => { fn(b, depth || 0, opt || null); if (b.t === "choice") b.options.forEach(o => walk(o.body, fn, (depth || 0) + 1, o)); }); }
  function speakers(sc) { const w = []; walk(sc.body, b => { if (b.t === "say" && b.who && !w.includes(b.who)) w.push(b.who); }); return w; }
  /* who is in the scene: WHO first, then everyone who speaks */
  function cast(sc) { const w = (sc.who || []).slice(); speakers(sc).forEach(n => { if (!w.some(x => x.toLowerCase() === n.toLowerCase())) w.push(n); }); return w; }
  function stats(sc) { const s = { lines: 0, words: 0, drafts: 0, choices: 0, fights: 0 };
    walk(sc.body, b => { if (b.t === "say") { s.lines++; if (b.draft) s.drafts++; } if (b.t === "say" || b.t === "act") s.words += String(b.text || "").split(/\s+/).filter(Boolean).length;
      if (b.t === "choice") s.choices++; if (b.t === "fight") s.fights++; }); return s; }
  /* "Riverside, by the bridge" -> map and spot */
  function placeOf(s) { const i = String(s || "").indexOf(","); return i < 0 ? { map: String(s || "").trim(), spot: "" } : { map: s.slice(0, i).trim(), spot: s.slice(i + 1).trim() }; }

  /* a line typed in the writer: what it turns into (the name and colon hide at once) */
  function typed(s, cast) {
    const t = String(s || "");
    let m = t.match(/^\?\s+(.*)$/) || t.match(/^\?$/); if (m) return { t: "choice", q: m[1] || "" };
    m = t.match(/^(fight|go|give|take|note)\s*:\s?(.*)$/i); if (m) return { t: m[1].toLowerCase(), rest: m[2] };
    const say = sayOf(t, cast || []); if (say && /:\s?/.test(t)) return { t: "say", who: say.who, mood: say.mood, text: say.text };
    return null;
  }

  /* checks: plain-word notes beside each scene (plan part 6) */
  function dist(a, b) { a = a.toLowerCase(); b = b.toLowerCase(); const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length]; }
  function closest(name, list) { let best = null, bd = 99; (list || []).forEach(x => { const v = dist(name, x); if (v < bd) { bd = v; best = x; } });
    return best && bd <= Math.max(1, Math.floor(name.length / 3)) ? best : null; }
  const has = (list, x) => (list || []).some(y => y.toLowerCase() === String(x).toLowerCase());
  /* ctx: { cast: [names], maps: [names], music: [names], foes: [names], items: [names], scenes: [names of scenes in other episodes] } */
  function check(ep, ctx) {
    ctx = ctx || {}; const out = [], names = (ep.scenes || []).map(s => s.name).concat(ctx.scenes || []);
    (ep.scenes || []).forEach(sc => {
      const note = (kind, text, fix, at) => out.push({ scene: sc.id, sceneName: sc.name, kind, text, fix: fix || null, at: at || null });
      if (!sc.place) note("place", "No PLACE yet: where does it happen?");
      else if (ctx.maps && !has(ctx.maps, placeOf(sc.place).map)) { const c = closest(placeOf(sc.place).map, ctx.maps); note("place", "No map called “" + placeOf(sc.place).map + "”" + (c ? ": did you mean " + c + "?" : "."), c); }
      if (sc.music && ctx.music && !has(ctx.music, sc.music)) { const c = closest(sc.music, ctx.music); note("music", "No music called “" + sc.music + "”" + (c ? ": did you mean " + c + "?" : "."), c); }
      if (sc.after && !has(names, sc.after)) note("after", "AFTER names “" + sc.after + "”, which isn't a scene yet.");
      const seen = {};
      walk(sc.body, b => {
        if (b.t === "say" && ctx.cast && !has(ctx.cast, b.who) && !seen[b.who]) { seen[b.who] = 1; const c = closest(b.who, ctx.cast); note("name", "“" + b.who + "” isn't in the game" + (c ? ": did you mean " + c + "?" : "."), c, b.id); }
        if (b.t === "go" && b.to && !has(names, b.to) && !(ctx.maps && has(ctx.maps, placeOf(b.to).map))) { const c = closest(b.to, names) || (ctx.maps ? closest(placeOf(b.to).map, ctx.maps) : null);
          note("go", "GO leads to “" + b.to + "”, which isn't a scene or a map yet" + (c ? ": did you mean " + c + "?" : "."), c, b.id); }
        if (b.t === "fight" && ctx.foes && b.foe && !has(ctx.foes, b.foe) && !has(ctx.foes, b.foe.replace(/s$/, ""))) { const c = closest(b.foe, ctx.foes) || closest(b.foe.replace(/s$/, ""), ctx.foes); note("fight", "No foe called “" + b.foe + "”" + (c ? ": did you mean " + c + "?" : "."), c, b.id); }
        if ((b.t === "give" || b.t === "take") && ctx.items && b.what && !has(ctx.items, b.what)) { const c = closest(b.what, ctx.items); note("item", "No item called “" + b.what + "”" + (c ? ": did you mean " + c + "?" : "."), c, b.id); }
        if (b.t === "choice" && b.options.length < 2) note("choice", "This choice has " + (b.options.length ? "one option" : "no options") + " so far.", null, b.id);
      });
      const st = stats(sc); if (st.drafts) note("draft", st.drafts + (st.drafts === 1 ? " line is" : " lines are") + " left as … for Claude to draft in your tone.");
    });
    return out;
  }

  /* a scene played like the game: lines in order, a choice waits for a pick (the reader uses this) */
  /* GO: a scene ends this scene and jumps there; GO: a place (a map, then a spot) moves everyone there and the scene goes on */
  function goesToScene(b, sceneNames) { return b.t === "go" && (!sceneNames || has(sceneNames, b.to)); }
  function steps(sc, picks, sceneNames) {
    const out = []; picks = picks || {};
    let stop = false;
    const run = list => { for (const b of list || []) { if (stop) return; out.push(b);
      if (b.t === "go" && goesToScene(b, sceneNames)) { stop = true; return; }
      if (b.t === "choice") { const o = b.options[picks[b.id]]; if (!o) { stop = true; return; } run(o.body); } } };
    run(sc.body); return out;
  }

  /* a sample episode for the demo village and the mockups */
  const SAMPLE = [
    "EPISODE: Prologue", "",
    "SCENE: Agata wakes Nero", "PLACE: Fourleaves Square, Nero's house", "TIME: morning", "WHO: Nero, Agata", "",
    "[Morning light through the shutters. Agata is already dressed.]",
    "Agata (stern): Up. The bread won't fetch itself.",
    "Nero (sleepy): Five more minutes.",
    "Agata (cross): You said that an hour ago.",
    "GO: The bread morning", "", "",
    "SCENE: The bread morning", "AFTER: Agata wakes Nero", "PLACE: Fourleaves Square", "TIME: morning", "",
    "[Nero walks out into the square. The bakery chimney smokes.]",
    "Lena (happy): There you are! The loaf is still warm.",
    "GIVE: Warm Loaf",
    "Nero: ...", "", "",
    "SCENE: Marco's bridge", "AFTER: The bread morning", "PLACE: Riverside, by the bridge", "TIME: afternoon", "WHO: Nero, Agata, Marco", "",
    "[Marco kneels by the broken bridge. Planks float off downstream, one by one.]",
    "Marco (cheerful): Planks! Easy. You hold, I hammer.",
    "Nero (doubtful): How hard can it be?",
    "Agata (worried): The river keeps taking your planks, Marco.",
    "CHOICE: What does Nero do?",
    "  A) Help Marco hammer",
    "     [The hammering wakes something in the reeds.]",
    "     FIGHT: Reed crab x3, hard but fair, once",
    "     Marco (sheepish): Okay, okay. Maybe not that easy.",
    "  B) \"Let's find a better plank.\"",
    "     Marco (pouting): Fine. Go look at your tree.",
    "     GO: The fallen oak",
    "NOTE: Marco is overconfident but likeable. Keep it to 6 to 10 lines.", "", "",
    "SCENE: The fallen oak", "AFTER: Marco's bridge", "PLACE: Riverside, the fallen oak", "", "Nero: ...", "", "",
    "SCENE: Marco owes you", "AFTER: Marco's bridge", "STORYLINE: Marco — help him or not; he remembers", "PLACE: Fourleaves Square", "TIME: evening", "",
    "Marco (happy): You held the plank. I owe you one, and I don't forget.",
    "NOTE: Comes back in Episode 1 at Marco's workshop.", "", "",
    "SCENE: The long way", "AFTER: The bread morning", "STORYLINE: Hidden ways — skips you can find", "PLACE: Fourleaves Square", "",
    "[A deer path behind the bakery. It skips the bridge altogether.]",
    "GO: Riverside",
    "Nero (thinking): Nobody said I had to use the bridge.",
    "TAKE: Warm Loaf",
    "GO: The fallen oak", ""
  ].join("\n");

  SW.wtext = { parse, serialize, item, typed, sayOf, fightOf, blankScene, walk, speakers, cast, stats, placeOf, check, closest, steps, goesToScene, newId: nid, FEELS, SAMPLE };
})(typeof window !== "undefined" ? window : globalThis);
