/* TZERØ StoryWeave · gentle notes (our own studio code, 30 Dec 2026).
   Looks over the whole project for loose threads. Pure data, testable in Node. Notes, never errors: some are on purpose. */
(function (root) {
  const SW = root.SW = root.SW || {};
  function check(maps, ix, db) {
    const out = [];
    const add = (key, title, why, items) => { kinds.push({ key, title, n: items.length }); if (items.length) out.push({ key, title, why, items }); };
    const kinds = []; out.kinds = kinds;
    const sw = Object.values(ix.switches);
    add("sw-never-read", "Flags turned on, never checked", "Something turns these on, but no page or branch looks at them yet. Fine if a later episode will.",
      sw.filter(s => s.set.some(w => w.on) && !s.read.length).map(s => ({ label: s.name, ref: s.set[0], detail: s.set.length + " place" + (s.set.length > 1 ? "s" : "") + " set it" })));
    add("sw-never-set", "Flags checked, never turned on", "A page waits for these, but nothing in the maps turns them on (a common event or plugin might).",
      sw.filter(s => s.read.length && !s.set.some(w => w.on)).map(s => ({ label: s.name, ref: s.read[0], detail: s.read.length + " page" + (s.read.length > 1 ? "s" : "") + " wait" })));
    const setSteps = new Set(ix.stepSets.map(s => s.to)), needSteps = new Set(ix.stepNeeds.map(s => s.need));
    add("step-never-set", "Story steps nobody reaches", "A page waits for this step, but no event moves the story there.",
      ix.stepNeeds.filter(n => n.need > 0 && !setSteps.has(n.need) && !ix.stepSets.some(s => s.to > n.need)).map(n => ({ label: "step " + n.need, ref: n, detail: n.eventName })));
    add("step-dead-end", "Story steps nothing waits for", "The story moves to this step, but no page starts at it. Fine if an exact-step page or a later step takes over.",
      ix.stepSets.filter(s => !needSteps.has(s.to)).map(s => ({ label: "step " + s.to, ref: s, detail: s.eventName })));
    const ids = new Set(maps.map(m => m.id)), known = new Set(Object.keys(db.mapInfos || {}).filter(k => db.mapInfos[k]).map(Number));
    const doors = [];
    maps.forEach(m => m.events.forEach(ev => ev.pages.forEach(p => p.acc.exits.forEach(t => { if (!known.has(t)) doors.push({ label: ev.name + " → map " + t, ref: where(m, ev, p), detail: m.name }); }))));
    add("door-missing", "Doors to maps that aren't there", "A transfer points at a map id that isn't in the map list.", doors);
    const quiet = [];
    maps.forEach(m => m.events.forEach(ev => { if (ev.kind !== "story") return;
      const reach = ev.pages.some(p => p.conds.every(c => c.kind !== "step" || setSteps.has(c.value) || [...setSteps].some(v => v >= c.value) || c.value === 0));
      if (!reach) quiet.push({ label: ev.name, ref: where(m, ev, ev.pages[0]), detail: m.name }); }));
    add("never-live", "Story events that never wake up", "Every page needs a step the story never reaches.", quiet);
    const mute = [];
    maps.forEach(m => m.events.forEach(ev => ev.pages.forEach(p => { if (p.steps.some(s => s.t === "choice") && !p.steps.some(s => s.t === "act" && (s.kind === "switch" || s.kind === "step" || s.kind === "variable" || s.kind === "self")))
      mute.push({ label: ev.name + " · page " + p.index, ref: where(m, ev, p), detail: "choice not remembered" }); })));
    add("choice-forgotten", "Choices nobody remembers", "The player picks, but no flag or step records it. Every remembered choice should come back later.", mute);
    return out;
  }
  function where(m, ev, p) { return { mapId: m.id, mapName: m.name, eventId: ev.id, eventName: ev.name, page: p ? p.index : 1 }; }
  SW.check = check;
})(typeof window !== "undefined" ? window : globalThis);
