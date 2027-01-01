/* TZERØ StoryWeave · Bonds model (our own studio code, 30 Dec 2026).
   The character bonding system as data Nero edits with buttons: for each character a ladder of bond ranks; each rank
   opens with bond points, a story step, flags and the rank before; it plays a scene at a spot and gives a reward.
   Gifts the character likes or dislikes add points. The old CQ_Bonds plugin's source is not in this project, so the
   ladder lives in StoryWeave's own file (bonds/bonds.json in the story folder) until the runner reads it.
   Pure data, no DOM: tested in Node. */
(function (root) {
  const SW = root.SW = root.SW || {};
  let n = 0; const rid = () => "r" + Date.now().toString(36) + (++n).toString(36);

  function blankRank(k, prev) { return { id: rid(), title: "Rank " + k, points: prev ? (prev.points || 0) + 10 : 0, step: prev ? prev.step || 0 : 0, flags: [], afterPrev: true, scene: "", spot: null, reward: { text: "", item: "", skill: "", flag: "" } }; }
  function blankChar(name) { return { name, variable: 0, likes: [], dislikes: [], points: { liked: 3, normal: 1, disliked: 0, talk: 1 }, ranks: [] }; }
  function blank() { return { version: 1, name: "Bonds", maxRanks: 5, characters: {} }; }
  function normalize(d) {
    d = d && typeof d === "object" ? d : blank(); d.version = 1; d.characters = d.characters || {}; d.maxRanks = d.maxRanks || 5; d.name = d.name || "Bonds";
    Object.keys(d.characters).forEach(k => { const c = d.characters[k] = Object.assign(blankChar(k), d.characters[k]); c.points = Object.assign({ liked: 3, normal: 1, disliked: 0, talk: 1 }, c.points);
      c.ranks = (c.ranks || []).map((r, i) => Object.assign(blankRank(i + 1), r, { reward: Object.assign({ text: "", item: "", skill: "", flag: "" }, r.reward) })); });
    return d;
  }

  /* the earliest story step a rank can open: its own step, the step each needed flag is first turned on, the rank before */
  function opensAt(c, i, ix) {
    const r = c.ranks[i]; if (!r) return null;
    let at = +r.step || 0, why = r.step ? "story step " + r.step : "", blocked = "";
    (r.flags || []).forEach(f => { const sw = ix && Object.values(ix.switches || {}).find(s => s.name === f); const on = sw && ix.onBy ? ix.onBy[sw.id] : null;
      if (on == null || on === Infinity) blocked = blocked || "flag “" + f + "” is never turned on in the game"; else if (on > at) { at = on; why = "flag “" + f + "” (step " + on + ")"; } });
    if (r.afterPrev && i > 0) { const p = opensAt(c, i - 1, ix); if (p.blocked) blocked = blocked || "the rank before can't open"; else if (p.at > at) { at = p.at; why = "the rank before (step " + p.at + ")"; } }
    return { at, why: why || "from the start", blocked };
  }

  /* gentle notes */
  function checks(d, ctx) {
    ctx = ctx || {}; const out = [], last = ctx.ix && ctx.ix.steps && ctx.ix.steps.length ? ctx.ix.steps[ctx.ix.steps.length - 1] : null;
    const scenes = new Set((ctx.scenes || []).map(s => s.meta.scene));
    const add = (key, title, why, items) => { if (items.length) out.push({ key, title, why, items }); };
    const each = fn => { const r = []; Object.values(d.characters).forEach(c => c.ranks.forEach((k, i) => { const x = fn(c, k, i); if (x) r.push(Object.assign({ who: c.name, rank: i, label: c.name + " · " + (k.title || "rank " + (i + 1)) }, typeof x === "object" ? x : {})); })); return r; };
    add("bond-no-scene", "Ranks without a scene yet", "Each rank plays a scene. Press “Write this scene” on the rank.", each((c, k) => !k.scene));
    add("bond-scene-missing", "Scenes that aren't in Scenes", "The rank points at a scene that was renamed or removed.", each((c, k) => k.scene && ctx.scenes && !scenes.has(k.scene) ? { detail: k.scene } : null));
    add("bond-blocked", "Ranks that can't open", "Something they need never happens in the game.", each((c, k, i) => { const o = opensAt(c, i, ctx.ix); return o.blocked ? { detail: o.blocked } : null; }));
    add("bond-late", "Ranks after the story's last step", "They open after the last step the game uses" + (last != null ? " (" + last + ")" : "") + ".", each((c, k, i) => { const o = opensAt(c, i, ctx.ix); return last != null && !o.blocked && o.at > last ? { detail: "step " + o.at } : null; }));
    add("bond-points", "Points that go down", "A rank needs fewer points than the one before.", each((c, k, i) => i > 0 && (+k.points || 0) < (+c.ranks[i - 1].points || 0) ? { detail: k.points + " < " + c.ranks[i - 1].points } : null));
    add("bond-no-spot", "Ranks with no place", "Pick where the scene happens, so the map can show it.", each((c, k) => !k.spot || !k.spot.mapId));
    add("bond-no-var", "Characters with no points variable", "Bond points need an RPG Maker variable to live in.", Object.values(d.characters).filter(c => c.ranks.length && !c.variable).map(c => ({ who: c.name, rank: -1, label: c.name })));
    return out;
  }

  /* how the ladders spread over the story: one row per character, a dot where each rank can first open */
  function pacing(d, ix) {
    return Object.values(d.characters).filter(c => c.ranks.length).map(c => ({ name: c.name, ranks: c.ranks.map((r, i) => Object.assign({ i, title: r.title, scene: !!r.scene }, opensAt(c, i, ix))) }));
  }
  /* bunching: two or more ranks of different characters opening at the very same step */
  function crowded(d, ix) {
    const by = {}; pacing(d, ix).forEach(row => row.ranks.forEach(r => { if (!r.blocked) (by[r.at] = by[r.at] || []).push(row.name + " " + (r.i + 1)); }));
    return Object.keys(by).filter(k => by[k].length > 2).map(k => ({ step: +k, ranks: by[k] }));
  }

  /* what the game already has that looks like bonds: plugin commands, variables and flags with bond-ish names */
  const BONDY = /bond|heart|affin|friend|trust|amic|legam|cuor/i;
  function scan(maps, db) {
    const plugins = [], vars = [], flags = [];
    (maps || []).forEach(m => m.events.forEach(ev => ev.pages.forEach(p => {
      (p.acc.plugins || []).forEach(s => { if (/bond/i.test(s)) plugins.push({ text: s, mapId: m.id, mapName: m.name, eventId: ev.id, eventName: ev.name, page: p.index }); });
      p.steps.forEach(s => { if (s.t === "act" && s.kind === "script" && /bond/i.test(s.text)) plugins.push({ text: s.text, mapId: m.id, mapName: m.name, eventId: ev.id, eventName: ev.name, page: p.index }); });
    })));
    (db.variables || []).forEach((nm, id) => { if (nm && BONDY.test(nm)) vars.push({ id, name: nm }); });
    (db.switches || []).forEach((nm, id) => { if (nm && BONDY.test(nm)) flags.push({ id, name: nm }); });
    return { plugins, vars, flags };
  }

  /* the file a future runner plugin reads (and Nero can keep in the story folder) */
  function exportData(d) {
    return { format: "tzero-storyweave-bonds/1", name: d.name, maxRanks: d.maxRanks,
      characters: Object.values(d.characters).filter(c => c.ranks.length).map(c => ({ name: c.name, variable: c.variable, likes: c.likes, dislikes: c.dislikes, points: c.points,
        ranks: c.ranks.map((r, i) => ({ rank: i + 1, title: r.title, points: +r.points || 0, step: +r.step || 0, flags: r.flags, afterPrev: !!r.afterPrev, scene: r.scene, spot: r.spot, reward: r.reward })) })) };
  }
  function importData(j) {
    if (!j) return blank();
    if (j.format !== "tzero-storyweave-bonds/1") return normalize(j);
    const d = blank(); d.name = j.name || d.name; d.maxRanks = j.maxRanks || 5;
    (j.characters || []).forEach(c => { d.characters[c.name] = Object.assign(blankChar(c.name), c, { ranks: (c.ranks || []).map(r => Object.assign(blankRank(r.rank), r)) }); });
    return normalize(d);
  }
  /* points a gift gives */
  function giftPoints(c, item) { if (!c || !item) return 0; if (c.likes.includes(item)) return c.points.liked; if (c.dislikes.includes(item)) return c.points.disliked; return c.points.normal; }

  /* a starter scene for a rank: title, step, spot, a first line, and the reward as actions */
  function starterScene(c, r, i) {
    const lines = ["@title " + c.name + " · " + (r.title || "Bond " + (i + 1)), "@step " + (+r.step || 0)];
    if (r.spot && r.spot.mapId) lines.push("@map " + r.spot.mapId + " " + (r.spot.x | 0) + " " + (r.spot.y | 0));
    if (r.spot && r.spot.name) lines.push("@spot " + r.spot.name);
    lines.push("@status draft", "-- Bond scene " + (i + 1) + " with " + c.name + ".", c.name + ": …");
    if (r.reward.item) lines.push("! give " + r.reward.item);
    if (r.reward.flag) lines.push("! switch " + r.reward.flag + " on");
    if (r.reward.text) lines.push("! note Reward: " + r.reward.text);
    lines.push("! end bond rank " + (i + 1));
    return lines.join("\n");
  }

  /* sample ladders for the demo village (not canon) */
  function demo() {
    const d = blank();
    const lad = (name, variable, likes, dislikes, ranks) => { const c = blankChar(name); c.variable = variable; c.likes = likes; c.dislikes = dislikes;
      c.ranks = ranks.map((r, i) => Object.assign(blankRank(i + 1), r)); d.characters[name] = c; };
    lad("Agata", 31, ["Honey Bun", "Barley Tea"], ["Spare Button"], [
      { title: "Up before the bread", points: 0, step: 1100, scene: "", spot: { mapId: 2, x: 10, y: 7, name: "Agata" }, reward: { text: "Agata saves you a crust", item: "Honey Bun", skill: "", flag: "" } },
      { title: "The ladle story", points: 10, step: 1300, flags: ["bread_done"], spot: { mapId: 3, x: 6, y: 6, name: "" }, reward: { text: "", item: "Soup Ladle", skill: "", flag: "" } },
      { title: "Why she gets up early", points: 25, step: 2000, spot: null, reward: { text: "", item: "", skill: "", flag: "agata_bond_3" } }]);
    lad("Lena", 32, ["Lantern Wick"], [], [
      { title: "Flour everywhere", points: 0, step: 1050, spot: { mapId: 3, x: 7, y: 3, name: "Lena" }, reward: { text: "", item: "", skill: "", flag: "" } },
      { title: "The secret oven", points: 12, step: 1600, spot: null, reward: { text: "", item: "Flour Apron", skill: "", flag: "" } }]);
    lad("Marco", 0, ["Planks (probably wood)"], ["Honey Bun"], [
      { title: "Bridge talk", points: 0, step: 1300, spot: { mapId: 2, x: 20, y: 11, name: "Marco" }, reward: { text: "", item: "", skill: "", flag: "" } },
      { title: "A bridge, mostly", points: 15, step: 2000, flags: ["festival_ready"], spot: null, reward: { text: "", item: "", skill: "", flag: "" } }]);
    return normalize(d);
  }

  SW.bondm = { blank, blankChar, blankRank, normalize, opensAt, checks, pacing, crowded, scan, exportData, importData, giftPoints, starterScene, demo };
})(typeof window !== "undefined" ? window : globalThis);
