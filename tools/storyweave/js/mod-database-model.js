/* TZERØ StoryWeave · Database model (our own studio code, 30 Dec 2026).
   Items, gear, skills, classes (stat curves), monsters and states from the MV database, in plain words: what each
   field means, where each entry is used (maps, shops, drops, fights, classes), a damage check, and gentle notes.
   Pure data, no DOM: tested in Node. Reads lists given to it; changes go through SW.edit in the view. */
(function (root) {
  const SW = root.SW = root.SW || {};

  const PARAMS = ["Max HP", "Max MP", "Attack", "Defense", "M. Attack", "M. Defense", "Agility", "Luck"];
  const PKEYS = ["mhp", "mmp", "atk", "def", "mat", "mdf", "agi", "luk"];
  const SCOPES = ["None", "One enemy", "All enemies", "One random enemy", "2 random enemies", "3 random enemies", "4 random enemies",
    "One ally", "All allies", "One ally (knocked out)", "All allies (knocked out)", "The user"];
  const OCCASIONS = ["Always", "In battle", "On the menu", "Never"];
  const DAMAGE = ["None", "HP damage", "MP damage", "HP recover", "MP recover", "HP drain", "MP drain"];
  const ITYPES = ["", "Regular item", "Key item", "Hidden item A", "Hidden item B"];
  const HIT = ["Certain hit", "Physical", "Magical"];
  const EFFECTS = { 11: "Recover HP", 12: "Recover MP", 13: "Gain TP", 21: "Add state", 22: "Remove state", 31: "Add buff", 32: "Add debuff",
    33: "Remove buff", 34: "Remove debuff", 41: "Special effect", 42: "Grow", 43: "Learn skill", 44: "Common event" };
  const TRAITS = { 11: "Element rate", 12: "Debuff rate", 13: "State rate", 14: "State resist", 21: "Parameter", 22: "Ex-parameter",
    23: "Sp-parameter", 31: "Attack element", 32: "Attack state", 33: "Attack speed", 34: "Attack times +", 41: "Add skill type",
    42: "Seal skill type", 43: "Add skill", 44: "Seal skill", 51: "Equip weapon", 52: "Equip armor", 53: "Lock equip",
    54: "Seal equip", 55: "Slot type", 61: "Action times +", 62: "Special flag", 63: "Collapse effect", 64: "Party ability" };
  const XPARAMS = ["Hit", "Evasion", "Critical", "Critical evasion", "Magic evasion", "Magic reflect", "Counter", "HP regen", "MP regen", "TP regen"];

  /* the tabs: which MV file, what to call it */
  const KINDS = {
    items: { file: "Items", label: "Items", one: "item" },
    weapons: { file: "Weapons", label: "Weapons", one: "weapon" },
    armors: { file: "Armors", label: "Armor", one: "armor" },
    skills: { file: "Skills", label: "Skills", one: "skill" },
    classes: { file: "Classes", label: "Classes & stats", one: "class" },
    enemies: { file: "Enemies", label: "Monsters", one: "monster" },
    states: { file: "States", label: "States", one: "state" },
    actors: { file: "Actors", label: "Party", one: "party member" }
  };

  const nm = (list, id, fb) => { const x = list && list[id]; return (x && x.name) || (fb + " " + id); };
  const terms = (sys, k, i, fb) => { const t = sys && sys.terms && sys.terms[k]; return (t && t[i]) || fb; };
  const typeName = (sys, list, i, fb) => { const t = sys && sys[list]; return (t && t[i]) || (fb + " " + i); };

  /* a class's stat at a level (MV: params[paramId][level]) */
  function classParam(cls, pid, level) { const row = cls && cls.params && cls.params[pid]; if (!row) return 0; return row[Math.max(1, Math.min(row.length - 1, level | 0))] || 0; }
  /* MV's EXP for a level: basis, extra, acceleration A, acceleration B */
  function expForLevel(cls, level) {
    const p = (cls && cls.expParams) || [30, 20, 30, 30], basis = p[0], extra = p[1], accA = p[2], accB = p[3];
    return Math.round(basis * (Math.pow(level - 1, 0.9 + accA / 250)) * level * (level + 1) / (6 + Math.pow(level, 2) / 50 / accB) + (level - 1) * extra);
  }

  /* the trait list in words */
  function traitText(t, f) {
    const sys = f.System || {}, label = TRAITS[t.code] || "Trait " + t.code;
    switch (t.code) {
      case 11: return label + ": " + typeName(sys, "elements", t.dataId, "element") + " ×" + Math.round(t.value * 100) + "%";
      case 13: return label + ": " + nm(f.States, t.dataId, "state") + " ×" + Math.round(t.value * 100) + "%";
      case 14: return label + ": " + nm(f.States, t.dataId, "state");
      case 21: return (PARAMS[t.dataId] || "stat") + " ×" + Math.round(t.value * 100) + "%";
      case 22: return (XPARAMS[t.dataId] || "ex-param") + " " + (t.value >= 0 ? "+" : "") + Math.round(t.value * 100) + "%";
      case 31: return label + ": " + typeName(sys, "elements", t.dataId, "element");
      case 32: return label + ": " + nm(f.States, t.dataId, "state") + " " + Math.round(t.value * 100) + "%";
      case 41: case 42: return label + ": " + typeName(sys, "skillTypes", t.dataId, "type");
      case 43: case 44: return label + ": " + nm(f.Skills, t.dataId, "skill");
      case 51: return label + ": " + typeName(sys, "weaponTypes", t.dataId, "weapon type");
      case 52: return label + ": " + typeName(sys, "armorTypes", t.dataId, "armor type");
      default: return label + (t.dataId ? " " + t.dataId : "") + (t.value != null && t.value !== 0 ? " " + t.value : "");
    }
  }
  function effectText(e, f) {
    const label = EFFECTS[e.code] || "Effect " + e.code;
    switch (e.code) {
      case 11: case 12: return label + (e.value1 ? " " + Math.round(e.value1 * 100) + "%" : "") + (e.value2 ? " +" + e.value2 : "");
      case 13: return label + " " + e.value1;
      case 21: case 22: return label + ": " + (e.dataId === 0 ? "normal attack's state" : nm(f.States, e.dataId, "state")) + " " + Math.round((e.value1 || 0) * 100) + "%";
      case 31: case 32: case 33: case 34: return label + ": " + (PARAMS[e.dataId] || "stat") + (e.value1 ? " for " + e.value1 + " turns" : "");
      case 42: return label + ": " + (PARAMS[e.dataId] || "stat") + " +" + e.value1;
      case 43: return label + ": " + nm(f.Skills, e.dataId, "skill");
      case 44: return label + ": " + nm(f.CommonEvents, e.dataId, "common event");
      default: return label;
    }
  }

  /* a short line under each entry in the list */
  function summary(kind, x, f) {
    if (!x) return "";
    const sys = f.System || {};
    switch (kind) {
      case "items": return [ITYPES[x.itypeId] || "", x.price ? x.price + " gold" : "not sold", x.consumable === false ? "keeps" : "", (x.effects || []).slice(0, 2).map(e => effectText(e, f)).join(", ")].filter(Boolean).join(" · ");
      case "weapons": return [typeName(sys, "weaponTypes", x.wtypeId, "type"), statLine(x.params), x.price ? x.price + " gold" : ""].filter(Boolean).join(" · ");
      case "armors": return [typeName(sys, "armorTypes", x.atypeId, "type"), typeName(sys, "equipTypes", x.etypeId, "slot"), statLine(x.params)].filter(Boolean).join(" · ");
      case "skills": return [x.stypeId ? typeName(sys, "skillTypes", x.stypeId, "type") : "", x.mpCost ? x.mpCost + " MP" : "", x.tpCost ? x.tpCost + " TP" : "", SCOPES[x.scope] || "", x.damage && x.damage.type ? DAMAGE[x.damage.type] : ""].filter(Boolean).join(" · ");
      case "classes": return "Lv 1 → 99 · HP " + classParam(x, 0, 1) + " → " + classParam(x, 0, 99) + " · " + (x.learnings || []).length + ((x.learnings || []).length === 1 ? " skill" : " skills");
      case "enemies": return "HP " + (x.params ? x.params[0] : 0) + " · ATK " + (x.params ? x.params[2] : 0) + " · " + (x.exp || 0) + " EXP · " + (x.gold || 0) + " gold";
      case "states": return [x.restriction ? ["", "attacks enemies", "attacks anyone", "attacks allies", "can't move"][x.restriction] : "", x.autoRemovalTiming ? "lasts " + x.minTurns + "–" + x.maxTurns + " turns" : "", x.removeAtBattleEnd ? "ends after battle" : ""].filter(Boolean).join(" · ");
      case "actors": return [nm(f.Classes, x.classId, "class"), "starts at Lv " + (x.initialLevel || 1), x.nickname || ""].filter(Boolean).join(" · ");
    }
    return "";
  }
  function statLine(params) { if (!params) return ""; return params.map((v, i) => v ? PKEYS[i].toUpperCase() + (v > 0 ? "+" : "") + v : "").filter(Boolean).join(" "); }

  /* where every entry is used: maps (gives, takes, shops, battles), drops, troops, classes, actors, other skills */
  function usage(f, maps) {
    const u = {}; const add = (kind, id, what) => { const k = kind + ":" + id; (u[k] = u[k] || []).push(what); };
    const list = { 126: "items", 127: "weapons", 128: "armors" };
    const scan = (cmds, where) => (cmds || []).forEach(c => { const p = c.parameters || [];
      if (list[c.code]) add(list[c.code], p[0], Object.assign({ how: p[1] === 0 ? "given" : "taken" }, where));
      if (c.code === 302 || c.code === 605) { const kind = ["items", "weapons", "armors"][p[0]]; if (kind) add(kind, p[1], Object.assign({ how: "sold" }, where)); }
      if (c.code === 301 && p[0] === 0) add("troops", p[1], Object.assign({ how: "fight" }, where));
      if (c.code === 117) add("common", p[0], Object.assign({ how: "runs" }, where));
      if (c.code === 111 && p[0] === 8) add("items", p[1], Object.assign({ how: "checked" }, where));
      if (c.code === 111 && p[0] === 9) add("weapons", p[1], Object.assign({ how: "checked" }, where));
      if (c.code === 111 && p[0] === 10) add("armors", p[1], Object.assign({ how: "checked" }, where)); });
    (maps || []).forEach(m => { const raw = m.raw || m;
      (raw.events || []).forEach(ev => { if (!ev) return; (ev.pages || []).forEach((pg, i) => { const c = pg.conditions || {};
        const where = { mapId: m.id, mapName: m.name, eventId: ev.id, eventName: ev.name, page: i + 1 };
        if (c.itemValid) add("items", c.itemId, Object.assign({ how: "needed" }, where));
        scan(pg.list, where); }); });
      (raw.encounterList || []).forEach(e => add("troops", e.troopId, { how: "roams", mapId: m.id, mapName: m.name })); });
    (f.CommonEvents || []).forEach(ce => ce && scan(ce.list, { commonId: ce.id, mapName: "Common event", eventName: ce.name }));
    (f.Troops || []).forEach(t => { if (!t) return; (t.members || []).forEach(mb => add("enemies", mb.enemyId, { how: "in fight", troopId: t.id, troopName: t.name }));
      (t.pages || []).forEach(pg => scan(pg.list, { troopId: t.id, troopName: t.name, mapName: "Fight", eventName: t.name })); });
    (f.Enemies || []).forEach(e => { if (!e) return;
      (e.dropItems || []).forEach(d => { const kind = ["", "items", "weapons", "armors"][d.kind]; if (kind && d.dataId) add(kind, d.dataId, { how: "dropped", enemyId: e.id, enemyName: e.name, chance: d.denominator ? 1 / d.denominator : 0 }); });
      (e.actions || []).forEach(a => add("skills", a.skillId, { how: "used by", enemyId: e.id, enemyName: e.name })); });
    (f.Classes || []).forEach(c => { if (!c) return; (c.learnings || []).forEach(l => add("skills", l.skillId, { how: "learned", classId: c.id, className: c.name, level: l.level })); });
    // Who speaks where: a message with an actor's face (or, in MV 1.6+, their name in the speaker box) counts as a line of theirs.
    const byFace = {}, byName = {};
    (f.Actors || []).forEach(a => { if (!a) return; if (a.faceName) byFace[a.faceName + "#" + (a.faceIndex | 0)] = a.id; if (a.name) byName[a.name.toLowerCase()] = a.id; });
    const talk = (cmds, where) => { const seen = new Set(); (cmds || []).forEach(c => { if (c.code !== 101) return; const p = c.parameters || [];
      const id = (p[0] && byFace[p[0] + "#" + (p[1] | 0)]) || (p[4] && byName[String(p[4]).toLowerCase()]); if (!id || seen.has(id)) return; seen.add(id);
      add("actors", id, Object.assign({ how: "speaks" }, where)); }); };
    (maps || []).forEach(m => ((m.raw || m).events || []).forEach(ev => ev && (ev.pages || []).forEach((pg, i) => talk(pg.list, { mapId: m.id, mapName: m.name, eventId: ev.id, eventName: ev.name, page: i + 1 }))));
    (f.CommonEvents || []).forEach(ce => ce && talk(ce.list, { commonId: ce.id, mapName: "Common event", eventName: ce.name }));
    (f.Actors || []).forEach(a => { if (!a) return; add("classes", a.classId, { how: "class of", actorId: a.id, actorName: a.name });
      (a.equips || []).forEach((eq, slot) => { if (eq) add(slot === 0 ? "weapons" : "armors", eq, { how: "starts with", actorId: a.id, actorName: a.name }); }); });
    [...(f.Items || []), ...(f.Skills || [])].forEach(x => x && (x.effects || []).forEach(e => { if (e.code === 43) add("skills", e.dataId, { how: "taught by", fromName: x.name }); if (e.code === 21) add("states", e.dataId, { how: "added by", fromName: x.name }); }));
    return u;
  }
  function usedText(w) {
    switch (w.how) {
      case "dropped": return "Dropped by " + w.enemyName + " (" + Math.round(w.chance * 100) + "%)";
      case "in fight": return "In the fight " + (w.troopName || "#" + w.troopId);
      case "used by": return "Used by " + w.enemyName;
      case "learned": return w.className + " learns it at Lv " + w.level;
      case "class of": return "Class of " + w.actorName;
      case "starts with": return w.actorName + " starts with it";
      case "taught by": case "added by": return (w.how === "taught by" ? "Taught by " : "Added by ") + w.fromName;
      case "roams": return "Roams " + w.mapName;
      case "speaks": return (w.eventName || "Someone") + ", " + (w.mapName || "");
      default: return w.how[0].toUpperCase() + w.how.slice(1) + " · " + (w.mapName || "") + (w.eventName ? " · " + w.eventName : "");
    }
  }

  /* MV damage formula with sample fighters. Only plain maths and a./b. stats are allowed; anything else is not run. */
  const SAFE = /^[\sa-z0-9_.+\-*/%()<>=!?:&|,]*$/i;
  function fighter(stats, level) {
    const o = { level: level || 1, hp: stats[0], mp: stats[1], tp: 0 };
    PKEYS.forEach((k, i) => { o[k] = stats[i] || 0; });
    o.isStateAffected = () => false; o.isActor = () => true;
    return o;
  }
  function damage(formula, a, b, v) {
    const f = String(formula || "0");
    if (!SAFE.test(f) || /\b(window|document|this|constructor|prototype|function|=>|eval|new|import|fetch)\b/.test(f)) return { ok: false, why: "uses words a damage check can't run" };
    try { const fn = new Function("a", "b", "v", "Math", "return (" + f + ");"); const val = Number(fn(a, b, v || {}, Math)); return isFinite(val) ? { ok: true, value: Math.max(0, Math.round(val)) } : { ok: false, why: "no number" }; }
    catch (e) { return { ok: false, why: "formula doesn't read: " + e.message }; }
  }
  /* who hits whom: a party member (class at a level, plus starting gear) against a monster */
  function actorStats(f, actor, level) {
    const cls = f.Classes && f.Classes[actor.classId]; const s = PARAMS.map((_, i) => classParam(cls, i, level));
    (actor.equips || []).forEach((eq, slot) => { const g = slot === 0 ? f.Weapons && f.Weapons[eq] : f.Armors && f.Armors[eq]; if (g && g.params) g.params.forEach((v, i) => { s[i] += v; }); });
    return s;
  }
  function duel(f, actor, level, enemy, skill) {
    skill = skill || (f.Skills && f.Skills[1]);
    const as = actorStats(f, actor, level), es = enemy.params || [1, 0, 0, 0, 0, 0, 0, 0];
    const A = fighter(as, level), B = fighter(es, 1);
    const hit = skill && skill.damage ? damage(skill.damage.formula, A, B) : { ok: false, why: "no skill" };
    const enemySkill = (enemy.actions && enemy.actions[0] && f.Skills && f.Skills[enemy.actions[0].skillId]) || (f.Skills && f.Skills[1]);
    const back = enemySkill && enemySkill.damage ? damage(enemySkill.damage.formula, B, A) : { ok: false };
    return { actorStats: as, enemyStats: es, hit, back, skill, enemySkill,
      hitsToWin: hit.ok && hit.value > 0 ? Math.ceil(es[0] / hit.value) : Infinity,
      hitsToLose: back.ok && back.value > 0 ? Math.ceil(as[0] / back.value) : Infinity };
  }

  /* gentle notes: never errors */
  function checks(f, u) {
    const out = [];
    const note = (key, title, why, items) => { if (items.length) out.push({ key, title, why, items }); };
    const has = (kind, id, hows) => (u[kind + ":" + id] || []).some(w => !hows || hows.includes(w.how));
    const live = l => (l || []).filter(x => x && x.name && x.name.trim());
    note("db-no-desc", "No description", "Players read these in menus and shops.", [
      ...live(f.Items).filter(x => !x.description).map(x => ({ kind: "items", id: x.id, label: x.name })),
      ...live(f.Weapons).filter(x => !x.description).map(x => ({ kind: "weapons", id: x.id, label: x.name })),
      ...live(f.Armors).filter(x => !x.description).map(x => ({ kind: "armors", id: x.id, label: x.name })),
      ...live(f.Skills).filter(x => !x.description && x.id > 2).map(x => ({ kind: "skills", id: x.id, label: x.name }))]);
    note("db-unreachable", "Nobody can get these", "Never given, sold or dropped anywhere, and no one starts with them. Fine for cut or future things.", [
      ...live(f.Items).filter(x => !has("items", x.id, ["given", "sold", "dropped"])).map(x => ({ kind: "items", id: x.id, label: x.name })),
      ...live(f.Weapons).filter(x => !has("weapons", x.id, ["given", "sold", "dropped", "starts with"])).map(x => ({ kind: "weapons", id: x.id, label: x.name })),
      ...live(f.Armors).filter(x => !has("armors", x.id, ["given", "sold", "dropped", "starts with"])).map(x => ({ kind: "armors", id: x.id, label: x.name }))]);
    note("db-skill-unused", "Skills nobody has", "No class learns them, no monster uses them, nothing teaches them.",
      live(f.Skills).filter(x => x.id > 2 && !has("skills", x.id)).map(x => ({ kind: "skills", id: x.id, label: x.name })));
    note("db-enemy-unused", "Monsters in no fight", "No troop holds them, so they never appear.",
      live(f.Enemies).filter(x => !has("enemies", x.id)).map(x => ({ kind: "enemies", id: x.id, label: x.name })));
    note("db-no-drops", "Monsters that drop nothing", "Fine on purpose; worth a look if the fight should feel rewarding.",
      live(f.Enemies).filter(x => !(x.dropItems || []).some(d => d.kind)).map(x => ({ kind: "enemies", id: x.id, label: x.name })));
    note("db-formula", "Damage formulas the check can't read", "They may still work in the game; the check only reads plain maths with a. and b.",
      live(f.Skills).filter(x => x.damage && x.damage.type && !damage(x.damage.formula, fighter([100, 50, 20, 20, 20, 20, 20, 20]), fighter([100, 50, 20, 20, 20, 20, 20, 20])).ok).map(x => ({ kind: "skills", id: x.id, label: x.name, detail: x.damage.formula })));
    return out;
  }

  /* the sheet: columns per kind (path into the object, label, number or text) */
  const COLUMNS = {
    items: [["name", "Name"], ["price", "Price", "n"], ["itypeId", "Kind", "n"], ["consumable", "Used up", "b"], ["description", "Description"]],
    weapons: [["name", "Name"], ["price", "Price", "n"], ["params.2", "ATK", "n"], ["params.3", "DEF", "n"], ["params.4", "M.ATK", "n"], ["params.6", "AGI", "n"], ["description", "Description"]],
    armors: [["name", "Name"], ["price", "Price", "n"], ["params.3", "DEF", "n"], ["params.5", "M.DEF", "n"], ["params.0", "HP", "n"], ["params.6", "AGI", "n"], ["description", "Description"]],
    skills: [["name", "Name"], ["mpCost", "MP", "n"], ["tpCost", "TP", "n"], ["damage.formula", "Damage formula"], ["damage.variance", "Spread %", "n"], ["description", "Description"]],
    classes: [["name", "Name"], ["expParams.0", "EXP base", "n"], ["expParams.1", "EXP extra", "n"]],
    enemies: [["name", "Name"], ["params.0", "HP", "n"], ["params.1", "MP", "n"], ["params.2", "ATK", "n"], ["params.3", "DEF", "n"], ["params.4", "M.ATK", "n"], ["params.5", "M.DEF", "n"], ["params.6", "AGI", "n"], ["params.7", "LUK", "n"], ["exp", "EXP", "n"], ["gold", "Gold", "n"]],
    states: [["name", "Name"], ["priority", "Priority", "n"], ["minTurns", "Min turns", "n"], ["maxTurns", "Max turns", "n"], ["message1", "Message (party)"]],
    actors: [["name", "Name"], ["nickname", "Nickname"], ["initialLevel", "Start Lv", "n"], ["maxLevel", "Max Lv", "n"]]
  };
  function getPath(o, path) { return path.split(".").reduce((v, k) => v == null ? v : v[k], o); }
  function setPath(o, path, val) { const ks = path.split("."); let x = o; for (let i = 0; i < ks.length - 1; i++) { if (x[ks[i]] == null) x[ks[i]] = /^\d+$/.test(ks[i + 1]) ? [] : {}; x = x[ks[i]]; } x[ks[ks.length - 1]] = val; return o; }

  /* a new blank entry in MV's shape */
  function blank(kind, id) {
    const base = { id, name: "", note: "" };
    switch (kind) {
      case "items": return Object.assign(base, { animationId: 0, consumable: true, damage: { critical: false, elementId: 0, formula: "0", type: 0, variance: 20 }, description: "", effects: [], hitType: 0, iconIndex: 0, itypeId: 1, occasion: 0, price: 0, repeats: 1, scope: 7, speed: 0, successRate: 100, tpGain: 0 });
      case "weapons": return Object.assign(base, { animationId: 1, description: "", etypeId: 1, traits: [], iconIndex: 0, params: [0, 0, 0, 0, 0, 0, 0, 0], price: 0, wtypeId: 1 });
      case "armors": return Object.assign(base, { atypeId: 1, description: "", etypeId: 2, traits: [], iconIndex: 0, params: [0, 0, 0, 0, 0, 0, 0, 0], price: 0 });
      case "skills": return Object.assign(base, { animationId: -1, damage: { critical: false, elementId: -1, formula: "a.atk * 4 - b.def * 2", type: 1, variance: 20 }, description: "", effects: [], hitType: 1, iconIndex: 0, message1: "", message2: "", mpCost: 0, occasion: 1, repeats: 1, requiredWtypeId1: 0, requiredWtypeId2: 0, scope: 1, speed: 0, stypeId: 1, successRate: 100, tpCost: 0, tpGain: 0 });
      case "enemies": return Object.assign(base, { actions: [{ conditionParam1: 0, conditionParam2: 0, conditionType: 0, rating: 5, skillId: 1 }], battlerHue: 0, battlerName: "", dropItems: [{ dataId: 1, denominator: 1, kind: 0 }, { dataId: 1, denominator: 1, kind: 0 }, { dataId: 1, denominator: 1, kind: 0 }], exp: 0, traits: [], gold: 0, params: [100, 0, 10, 10, 10, 10, 10, 10] });
      case "states": return Object.assign(base, { autoRemovalTiming: 0, chanceByDamage: 100, iconIndex: 0, maxTurns: 1, minTurns: 1, motion: 0, overlay: 0, priority: 50, releaseByDamage: false, removeAtBattleEnd: false, removeByDamage: false, removeByRestriction: false, removeByWalking: false, restriction: 0, stepsToRemove: 100, traits: [], message1: "", message2: "", message3: "", message4: "" });
      case "classes": { const params = PARAMS.map((_, i) => { const row = [0]; for (let lv = 1; lv <= 99; lv++) row.push(Math.round([400, 80, 15, 15, 15, 15, 15, 15][i] * (1 + (lv - 1) * (i < 2 ? 0.12 : 0.06)))); return row; });
        return Object.assign(base, { expParams: [30, 20, 30, 30], traits: [], learnings: [], params }); }
    }
    return base;
  }

  /* reshape a class curve: a start and end value with a bend (0 straight, + early growth, - late growth) */
  function curve(start, end, bend) {
    const row = [0]; const k = Math.max(-0.9, Math.min(0.9, bend || 0));
    for (let lv = 1; lv <= 99; lv++) { const t = (lv - 1) / 98; const s = k >= 0 ? 1 - Math.pow(1 - t, 1 + k * 3) : Math.pow(t, 1 - k * 3); row.push(Math.round(start + (end - start) * s)); }
    return row;
  }

  /* ---------- the in-game character sheet (CQ_CharSheet on the menu-test branch) in the same words ----------
     Notetags it reads from an actor's note: <CQ Sheet Picture: name>, <CQ Sheet Title: text>, <CQ Sheet Trait: text>,
     <CQ Deck: 3,5,8,10>. Meters are measured against the class's level-99 value; the gear part is what the gear adds. */
  const tagRe = key => new RegExp("<" + key.trim().split(/\s+/).join("\\s+") + "\\s*:\\s*([^>]*)>", "i");
  function noteTag(note, key) { const m = String(note || "").match(tagRe(key)); return m ? m[1].trim() : ""; }
  function setNoteTag(note, key, value) {
    note = String(note || ""); const v = String(value == null ? "" : value).replace(/[<>\r\n]+/g, " ").replace(/\s+/g, " ").trim(), re = tagRe(key);
    if (!v) return note.replace(new RegExp("[ \\t]*" + re.source + "[ \\t]*\\r?\\n?", "i"), "").replace(/\s+$/, "");
    const tag = "<" + key + ": " + v + ">";
    return re.test(note) ? note.replace(re, tag) : (note.trim() ? note.replace(/\s+$/, "") + "\n" : "") + tag;
  }
  const gearOf = (f, actor) => (actor.equips || []).map((eq, slot) => eq ? (slot === 0 ? f.Weapons && f.Weapons[eq] : f.Armors && f.Armors[eq]) : null);
  /* the skills a party member knows at a level: their class's learnings up to it, in level order, no repeats */
  function learnedSkills(f, actor, level) {
    const c = f.Classes && f.Classes[actor.classId], seen = new Set();
    return ((c && c.learnings) || []).filter(l => l.level <= level).sort((a, b) => a.level - b.level)
      .map(l => f.Skills && f.Skills[l.skillId]).filter(s => s && s.name && !seen.has(s.id) && seen.add(s.id));
  }
  /* the four cards on the sheet: <CQ Deck> when it is set, else the first skills they know (as the game does) */
  function deckOf(f, actor, level, size) {
    size = size || 4; const ids = noteTag(actor.note, "CQ Deck");
    if (ids) return ids.split(",").map(s => f.Skills && f.Skills[+s]).filter(s => s && s.name).slice(0, size);
    return learnedSkills(f, actor, level == null ? 99 : level).slice(0, size);
  }
  /* each stat as the sheet shows it: the class part, what gear adds (and from which piece), and the meter's length */
  function sheetStats(f, actor, level) {
    const c = f.Classes && f.Classes[actor.classId], gear = gearOf(f, actor);
    return PARAMS.map((label, i) => {
      const base = classParam(c, i, level), src = gear.filter(g => g && g.params && g.params[i]).map(g => ({ name: g.name, value: g.params[i] }));
      const add = src.reduce((s, g) => s + g.value, 0), row = c && c.params && c.params[i];
      const top = row ? row[Math.min(99, row.length - 1)] || row[row.length - 1] || 0 : 0;
      return { i, label, base, gear: add, total: base + add, cap: Math.max(1, top, (base + add) * 1.1), top, src };
    });
  }
  /* critical chance in %: the class's traits plus the gear's (MV ex-parameter 2) */
  function sheetCrit(f, actor) {
    const c = f.Classes && f.Classes[actor.classId], sum = list => (list || []).filter(t => t.code === 22 && t.dataId === 2).reduce((s, t) => s + (t.value || 0), 0);
    const base = Math.round(100 * sum(c && c.traits)), total = base + Math.round(100 * gearOf(f, actor).reduce((s, g) => s + (g ? sum(g.traits) : 0), 0));
    return { base, gear: total - base, total };
  }
  /* what a gear piece would change if it went in a slot now (the in-game Change gear page) */
  function gearSwap(f, actor, slot, itemId) {
    const pool = slot === 0 ? f.Weapons : f.Armors, now = gearOf(f, actor)[slot], next = itemId ? pool && pool[itemId] : null;
    return PARAMS.map((_, i) => ((next && next.params && next.params[i]) || 0) - ((now && now.params && now.params[i]) || 0));
  }
  /* what can go in a slot: slot 0 takes weapons, the others armor of that equip type (equipTypes[slot + 1]) */
  function slotPool(f, slot) { return slot === 0 ? (f.Weapons || []).filter(x => x && x.name) : (f.Armors || []).filter(x => x && x.name && x.etypeId === slot + 1); }
  /* a class stat row scaled so that its value at one level becomes a new value (the sheet's number edit) */
  function scaleRow(row, level, value) {
    row = (row || []).slice(); const now = row[Math.max(1, Math.min(row.length - 1, level))] || 0;
    if (!now) { const d = value; return row.map((v, i) => i ? Math.max(0, Math.round((v || 0) + d)) : v); }
    const k = value / now; return row.map((v, i) => i ? Math.max(0, Math.round((v || 0) * k)) : v);
  }
  function skillKind(s) { const t = s && s.damage ? s.damage.type : 0; if (t === 3 || t === 4) return "Recovery"; if (t === 1 || t === 2) return s.hitType === 2 ? "Spell" : "Strike"; if (t === 5 || t === 6) return "Drain"; return "Support"; }
  function skillCost(s) { const p = []; if (s && s.mpCost) p.push(s.mpCost + " MP"); if (s && s.tpCost) p.push(s.tpCost + " TP"); return p.join(" · ") || "free"; }
  function skillScope(s) { const x = s ? s.scope : 0; return x === 1 ? "one foe" : x === 2 ? "all foes" : x >= 3 && x <= 6 ? (x === 3 ? "a random foe" : (x - 2) + " random foes") : x === 7 || x === 9 ? "one friend" : x === 8 || x === 10 ? "all friends" : x === 11 ? "themselves" : "no one"; }
  /* a damage formula in words: "a.atk * 4 - b.def * 2" -> "4 × Attack − 2 × their Defense" */
  function formulaWords(fm) {
    const name = { mhp: "Max HP", mmp: "Max MP", hp: "HP", mp: "MP", tp: "TP", atk: "Attack", def: "Defense", mat: "M. Attack", mdf: "M. Defense", agi: "Agility", luk: "Luck", level: "level" };
    let s = String(fm || "").trim(); if (!s) return "";
    s = s.replace(/\b([ab])\.(mhp|mmp|hp|mp|tp|atk|def|mat|mdf|agi|luk|level)\b\s*\*\s*(\d+(?:\.\d+)?)/g, "$3 * $1.$2");
    s = s.replace(/\b([ab])\.(mhp|mmp|hp|mp|tp|atk|def|mat|mdf|agi|luk|level)\b/g, (_, w, k) => (w === "b" ? "their " : "") + name[k]);
    return s.replace(/\s*\*\s*/g, " × ").replace(/\s*\/\s*/g, " ÷ ").replace(/(\S)\s*-\s*/g, "$1 − ").replace(/(\S)\s*\+\s*/g, "$1 + ").replace(/\s+/g, " ").trim();
  }
  /* the Items family split the way a player thinks of it: things to use, key items, then gear by slot */
  function itemTabs(f) {
    const sys = f.System || {}, et = sys.equipTypes || ["", "Weapon", "Shield", "Head", "Body", "Accessory"];
    const tabs = [{ id: "use", kind: "items", label: "To use", icon: "flask", test: x => x.itypeId !== 2 }, { id: "key", kind: "items", label: "Key items", icon: "gem", test: x => x.itypeId === 2 },
      { id: "weapons", kind: "weapons", label: "Weapons", icon: "sword", test: () => true }];
    et.forEach((name, e) => { if (e < 2 || !name) return; tabs.push({ id: "slot" + e, kind: "armors", label: name, icon: "shield", etypeId: e, test: x => x.etypeId === e }); });
    const loose = (f.Armors || []).some(x => x && x.name && !(x.etypeId >= 2 && et[x.etypeId]));
    if (loose) tabs.push({ id: "slot0", kind: "armors", label: "Other armor", icon: "shield", test: x => !(x.etypeId >= 2 && et[x.etypeId]) });
    return tabs;
  }

  SW.dbm = { PARAMS, PKEYS, SCOPES, OCCASIONS, DAMAGE, ITYPES, HIT, EFFECTS, TRAITS, XPARAMS, KINDS, COLUMNS,
    classParam, expForLevel, traitText, effectText, summary, statLine, usage, usedText, damage, fighter, actorStats, duel, checks,
    getPath, setPath, blank, curve, typeName,
    noteTag, setNoteTag, learnedSkills, deckOf, sheetStats, sheetCrit, gearSwap, slotPool, scaleRow, skillKind, skillCost, skillScope, formulaWords, itemTabs };
})(typeof window !== "undefined" ? window : globalThis);
