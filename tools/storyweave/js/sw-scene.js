/* TZERØ StoryWeave · scenes (our own studio code, 30 Dec 2026).
   A scene is a list of blocks that Nero builds with buttons: lines, narration, choices (each option opens its own
   branch of blocks) and actions. It is saved as plain text (Quest Script v2 draft), so it can be read, compared and
   later played by the story runner. Pure data, tested in Node.

   The text, for the curious (Nero never has to type it):
     @scene bread-morning         a short id
     @title The bread morning
     @step 1000                   wakes at this story step
     @map 2 10 7                  placed on map 2 at x 10, y 7
     @spot Agata                  the named spot (usually an event's name)
     @from u0-prologue-fourleaves.txt A01
     Agata (stern): Up. The bread won't fetch itself.
     -- Morning in Fourleaves.
     ? I'll go.
       Agata: Take the long way.
       ! step 1000
     ? Five more minutes.
       ! switch snoozed on
     ?end                         only needed when another choice follows straight away
     ! hint Ask Lena about the bread.
*/
(function (root) {
  const SW = root.SW = root.SW || {};
  let uid = 0; const id = () => "b" + (++uid);
  const ACTS = {
    step: { label: "Story moves to step", icon: "★", arg: "step number" },
    switch: { label: "Flag", icon: "⚑", arg: "flag name, then on or off" },
    give: { label: "Give item", icon: "✚", arg: "item name" },
    take: { label: "Take item", icon: "✖", arg: "item name" },
    go: { label: "Go to map", icon: "➜", arg: "map id, x, y" },
    hint: { label: "Hint for this step", icon: "?", arg: "what the hint says" },
    note: { label: "Note to self", icon: "✎", arg: "a note (not shown in the game)" },
    end: { label: "End of scene", icon: "■", arg: "how it ends" }
  };

  function blank(title) { return { meta: { scene: slugify(title || "new scene"), title: title || "New scene" }, blocks: [] }; }
  function slugify(t) { return String(t || "scene").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48) || "scene"; }

  /* text -> scene */
  function parse(text) {
    const scene = { meta: {}, blocks: [] };
    const stack = [{ list: scene.blocks, level: 0 }];
    String(text || "").replace(/\r/g, "").split("\n").forEach(raw => {
      if (!raw.trim() || /^\s*#/.test(raw)) return;
      const level = Math.floor((raw.match(/^ */)[0].length) / 2), line = raw.trim();
      if (level === 0 && line.startsWith("@")) { const m = line.match(/^@(\w+)\s*(.*)$/); if (m) scene.meta[m[1]] = m[2].trim(); return; }
      while (stack.length > 1 && stack[stack.length - 1].level > level) stack.pop();
      const top = stack[stack.length - 1], list = top.list;
      if (line === "?end") { list.push({ t: "_close" }); return; }
      if (line.startsWith("?")) {
        let ch = list[list.length - 1];
        if (!ch || ch.t !== "choice") { ch = { id: id(), t: "choice", options: [] }; list.push(ch); }
        const opt = { id: id(), text: line.slice(1).trim(), blocks: [] }; ch.options.push(opt);
        stack.push({ list: opt.blocks, level: level + 1 }); return;
      }
      if (line.startsWith("!")) { const m = line.slice(1).trim().match(/^(\w+)\s*(.*)$/) || [null, "note", line.slice(1).trim()];
        list.push({ id: id(), t: "act", kind: ACTS[m[1]] ? m[1] : "note", arg: ACTS[m[1]] ? m[2].trim() : line.slice(1).trim() }); return; }
      if (line.startsWith("--")) { list.push({ id: id(), t: "narr", text: line.slice(2).trim() }); return; }
      const m = line.match(/^([^:()]{1,40}?)\s*(?:\(([^)]*)\))?\s*:\s*(.*)$/);
      if (m) list.push({ id: id(), t: "line", who: m[1].trim(), mood: (m[2] || "").trim(), text: m[3] });
      else list.push({ id: id(), t: "narr", text: line });
    });
    const clean = list => { for (let i = list.length - 1; i >= 0; i--) { if (list[i].t === "_close") list.splice(i, 1); else if (list[i].t === "choice") list[i].options.forEach(o => clean(o.blocks)); } };
    clean(scene.blocks);
    if (!scene.meta.scene) scene.meta.scene = slugify(scene.meta.title);
    if (!scene.meta.title) scene.meta.title = scene.meta.scene;
    return scene;
  }

  /* scene -> text */
  function serialize(scene) {
    const out = [], meta = scene.meta || {};
    out.push("# " + (meta.title || meta.scene) + " · made in TZERØ RPG Weaver. Office drafts stay drafts until Nero accepts them.");
    ["scene", "title", "step", "map", "spot", "from", "status"].forEach(k => { if (meta[k] != null && String(meta[k]).trim() !== "") out.push("@" + k + " " + String(meta[k]).trim()); });
    Object.keys(meta).forEach(k => { if (!["scene", "title", "step", "map", "spot", "from", "status"].includes(k) && String(meta[k]).trim() !== "") out.push("@" + k + " " + meta[k]); });
    out.push("");
    const write = (list, level) => { const pad = "  ".repeat(level);
      list.forEach((b, i) => {
        if (b.t === "line") out.push(pad + (b.who || "Someone") + (b.mood ? " (" + b.mood + ")" : "") + ": " + oneLine(b.text));
        else if (b.t === "narr") out.push(pad + "-- " + oneLine(b.text));
        else if (b.t === "act") out.push(pad + "! " + b.kind + (b.arg ? " " + oneLine(b.arg) : ""));
        else if (b.t === "choice") { b.options.forEach(o => { out.push(pad + "? " + oneLine(o.text)); write(o.blocks, level + 1); });
          const next = list[i + 1]; if (next && next.t === "choice") out.push(pad + "?end"); }
      }); };
    write(scene.blocks, 0);
    return out.join("\n") + "\n";
  }
  const oneLine = s => String(s || "").replace(/\s*\n\s*/g, " ").trim();

  /* walk a scene like the game would: lines one by one, choices wait for a pick */
  function player(scene) {
    const stack = [{ list: scene.blocks, i: 0 }];
    return {
      next() {
        while (stack.length) { const top = stack[stack.length - 1];
          if (top.i >= top.list.length) { stack.pop(); continue; }
          const b = top.list[top.i++]; return b; }
        return null;
      },
      pick(choice, k) { const o = choice.options[k]; if (o) stack.push({ list: o.blocks, i: 0 }); },
      from(blockId) { // start at a block, anywhere in the tree
        const path = find(scene.blocks, blockId); if (!path) return false;
        stack.length = 0; path.forEach(p => stack.push({ list: p.list, i: p.i }));
        const last = stack[stack.length - 1]; return !!last;
      }
    };
  }
  /* the chain of lists from the top down to a block, each with the index to play next */
  function find(list, blockId, trail) {
    trail = trail || [];
    for (let i = 0; i < list.length; i++) { const b = list[i];
      if (b.id === blockId) return trail.concat([{ list, i }]);
      if (b.t === "choice") for (const o of b.options) { const r = find(o.blocks, blockId, trail.concat([{ list, i: i + 1 }])); if (r) return r; } }
    return null;
  }
  /* every block in a scene, depth first */
  function walk(list, fn, depth) { depth = depth || 0; list.forEach(b => { fn(b, depth); if (b.t === "choice") b.options.forEach(o => walk(o.blocks, fn, depth + 1)); }); }
  function stats(scene) { const s = { lines: 0, choices: 0, acts: 0, who: {} }; walk(scene.blocks, b => {
    if (b.t === "line") { s.lines++; s.who[b.who] = (s.who[b.who] || 0) + 1; } else if (b.t === "narr") s.lines++; else if (b.t === "choice") s.choices++; else if (b.t === "act") s.acts++; }); return s; }

  /* moods: free words. A word Nero has named for a face wins; else a word of the same feeling; else the usual face. */
  const FEEL = {
    happy: "happy glad joy joyful smile smiling cheerful laugh laughing grin grinning excited delighted proud warm pleased",
    sad: "sad down tear tears crying cry hurt lonely gloomy upset sorry",
    angry: "angry mad annoyed furious cross irritated grumpy fuming",
    stern: "stern serious strict firm cold stubborn",
    surprised: "surprised shocked startled amazed gasp stunned wow",
    worried: "worried nervous anxious scared afraid uneasy concerned fearful",
    calm: "calm neutral normal plain quiet thoughtful gentle soft",
    tired: "sleepy tired lazy yawn yawning bored drowsy",
    shy: "embarrassed blush blushing shy flustered awkward",
    smug: "smug sly teasing cheeky mischievous playful wry ironic"
  };
  const FEEL_OF = {}; Object.keys(FEEL).forEach(k => FEEL[k].split(" ").forEach(w => { FEEL_OF[w] = k; }));
  function feelOf(word) { const w = String(word || "").toLowerCase().trim(); return FEEL_OF[w] || FEEL_OF[w.replace(/(ly|ed|ing)$/, "")] || null; }
  /* the 16 moods of a TZERØ Art Desk face set: Name.png holds 1-8, Name_2.png holds 9-16 (tools/artdesk/README.md) */
  const STD = [["neutral", "Neutral", "calm plain normal default listening neutral"], ["happy", "Happy", "glad joy smile smiling pleased warm cheerful happy"],
    ["sad", "Sad", "down hurt low sorry gloomy sad"], ["cross", "Cross", "angry mad annoyed cross stern grumpy furious"], ["surprised", "Surprised", "shock shocked gasp wow startled amazed surprised"],
    ["worried", "Worried", "nervous anxious unsure uneasy scared afraid worried"], ["thinking", "Thinking", "hmm curious wonder puzzled considering thinking thoughtful"],
    ["shy", "Shy", "blush blushing embarrassed flustered bashful touched shy"], ["laugh", "Laughing", "laugh laughing giggle haha delighted beaming"],
    ["cry", "Crying", "cry crying sob sobbing tears weep heartbroken"], ["smug", "Smug", "smug sly proud teasing cocky plotting"], ["pout", "Pouting", "pout pouting sulk sulking huff hmph petty miffed"],
    ["determined", "Determined", "determined ready focused serious resolute brave"], ["confused", "Confused", "confused huh lost baffled what"],
    ["sleepy", "Sleepy", "sleepy tired drowsy yawn yawning bored weary"], ["wink", "Wink", "wink winking playful cheeky joking secret"]]
    .map(([id, label, words], slot) => ({ id, label, slot, words: words.split(" ") }));
  const STD_FEEL = { happy: 1, sad: 2, angry: 3, stern: 3, surprised: 4, worried: 5, calm: 0, tired: 14, shy: 7, smug: 10 };
  function stdSlot(word) { const w = String(word || "").toLowerCase().trim(); if (!w) return null;
    const hit = x => STD.find(s => s.id === x || s.label.toLowerCase() === x || s.words.includes(x));
    const s = hit(w) || hit(w.replace(/(ly|ed|ing|s)$/, "")); if (s) return s;
    const f = feelOf(w); return f != null && STD_FEEL[f] != null ? STD[STD_FEEL[f]] : null; }
  /* who: { sheet, index, moods: { word: index or "sheet:index" }, set?: base name of an Art Desk face set (Name + Name_2) } */
  function guessFace(who, mood) {
    if (!who) return null; const w = String(mood || "").toLowerCase().trim(), moods = who.moods || {};
    const at = v => { const s = String(v); const m = s.match(/^(.*):(\d)$/); return m ? { sheet: m[1], index: +m[2] } : { sheet: who.sheet, index: +s }; };
    if (w && moods[w] != null) return Object.assign(at(moods[w]), { how: "named" });
    const f = feelOf(w);
    if (f) { const k = Object.keys(moods).find(x => feelOf(x) === f || x === f); if (k) return Object.assign(at(moods[k]), { how: "close", via: k }); }
    if (who.set && w) { const s = stdSlot(w); if (s) return { sheet: s.slot < 8 ? who.set : who.set + "_2", index: s.slot % 8, how: "set", via: s.label }; }
    return { sheet: who.sheet, index: who.index | 0, how: w ? "usual" : "plain" };
  }
  function stdLabel(who, sheet, k) { if (!who || !who.set) return ""; const s = sheet === who.set ? STD[k] : sheet === who.set + "_2" ? STD[8 + k] : null; return s ? s.label : ""; }

  /* steps that have a hint: from scenes (a hint action in a scene that wakes at a step) and hint markers on maps */
  function hintedSteps(scenes, markers) {
    const s = new Set();
    (scenes || []).forEach(sc => { const st = parseInt(sc.meta.step, 10); if (isNaN(st)) return; let has = false; walk(sc.blocks, b => { if (b.t === "act" && b.kind === "hint" && b.arg) has = true; }); if (has) s.add(st); });
    (markers || []).forEach(m => { if (m.kind === "hint" && m.step != null && m.step !== "") s.add(+m.step); });
    return s;
  }

  /* a proposal moment as the start of Nero's own scene: its lines, the chosen direction as a note, then where it leads */
  function fromProposal(story, code, option, runLines) {
    const n = story.nodes[code]; const short = s => s.length <= 44 ? s : s.slice(0, 44).replace(/\s+\S*$/, "") + "…";
    const sc = blank((n ? n.title : code) + (option ? " · " + short(option.text) : ""));
    sc.meta.from = (story.file || story.title) + " " + code; sc.meta.status = "nero";
    const add = l => { if (l.t === "say") sc.blocks.push({ id: id(), t: "line", who: l.who, mood: l.mood || "", text: l.text }); else sc.blocks.push({ id: id(), t: "narr", text: l.text }); };
    (runLines || []).forEach(add);
    if (option) { sc.blocks.push({ id: id(), t: "act", kind: "note", arg: "Chosen direction: " + option.text + (option.why ? " (" + option.why + ")" : "") });
      const next = story.nodes[option.go]; if (next && SW.rw) { const r = SW.rw.run(story, option.go, { vars: {}, mood: {}, used: {} }); r.lines.forEach(add); } }
    return sc;
  }

  SW.scene = { ACTS, FEEL, STD, stdSlot, stdLabel, blank, slugify, parse, serialize, player, find, walk, stats, feelOf, guessFace, hintedSteps, fromProposal, newId: id };
})(typeof window !== "undefined" ? window : globalThis);
