/* TZERØ StoryWeave · Monsters, the model (our own studio code, 31 Dec 2026).
   Builds the monster catalog from file names, byte sizes, PNG header sizes and DragonBones skeleton text only.
   No pictures are decoded here. No DOM: runs in the browser and in Node (tests). */
(function (root) {
  const SW = root.SW = root.SW || {};
  const M = SW.monsters = {};
  M.motion = root.CQMotionMath || null; /* js/mod-monsters-motion.js, the same file as the game plugin CQ_MonsterMotion.js */

  /* ---------- words ---------- */
  const norm = s => String(s).toLowerCase().replace(/[^a-z0-9]/g, "");
  function tokens(s) {
    s = String(s).replace(/\(.*?\)/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").replace(/([A-Za-z])(\d)/g, "$1 $2");
    return s.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  }
  const VARIANT = /^(.*?)\s+([A-Z]|\d{1,2})$/;
  function splitVariant(name) { const m = VARIANT.exec(name); return m ? [m[1].trim(), m[2]] : [name, ""]; }
  function familyOf(name) { return splitVariant(name)[0].replace(/^Boss\s+/, ""); }
  const BATCH = /^(.*?)\s*\(batch\)\s*$/i;
  M.norm = norm; M.tokens = tokens; M.splitVariant = splitVariant; M.familyOf = familyOf;

  /* ---------- PNG size from the first 24 bytes ---------- */
  M.pngSize = function (bytes) {
    const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    if (b.length < 24 || b[0] !== 0x89 || b[1] !== 0x50 || b[12] !== 0x49 || b[13] !== 0x48) return null;
    const u = i => ((b[i] << 24) >>> 0) + (b[i + 1] << 16) + (b[i + 2] << 8) + b[i + 3];
    return { w: u(16), h: u(20) };
  };

  /* ---------- DragonBones skeleton summary ---------- */
  M.readRig = function (key, ske, tex) {
    const rig = { key, kind: "DragonBones", ske: "dragonbones_assets/" + key + "_ske.json", texJson: "dragonbones_assets/" + key + "_tex.json",
      texPng: "dragonbones_assets/" + key + "_tex.png", version: ske && ske.version, frameRate: ske && ske.frameRate, armatures: [] };
    ((ske && ske.armature) || []).forEach(a => {
      const box = a.aabb || {};
      let meshes = 0; (a.skin || []).forEach(s => (s.slot || []).forEach(sl => (sl.display || []).forEach(d => { if (d.type === "mesh") meshes++; })));
      rig.armatures.push({ name: a.name, aabb: box.height ? [Math.round(box.width), Math.round(box.height)] : null,
        bones: (a.bone || []).length, slots: (a.slot || []).length, meshes,
        animations: (a.animation || []).map(an => ({ name: an.name, frames: an.duration })) });
    });
    if (tex) { rig.parts = (tex.SubTexture || []).length; rig.atlas = [tex.width, tex.height]; }
    /* the DragonBones plugin looks the armature up by the file name: flag rigs whose armature is named otherwise */
    rig.nameMismatch = !!rig.armatures.length && !rig.armatures.some(a => a.name === key);
    rig.newFormat = !!(rig.version && parseFloat(rig.version) > 5.0);
    return rig;
  };

  /* ---------- matching a rig key ('LKAnsellus', 'MantisOrchid') to a picture name ---------- */
  function abbrevScore(rn, nt) {
    const memo = new Map();
    function best(i, j) {
      if (i === rn.length) return 0;
      if (j === nt.length) return null;
      const k = i * 64 + j; if (memo.has(k)) return memo.get(k);
      let out = null; const skip = best(i, j + 1); if (skip !== null) out = skip - 0.04;
      const t = nt[j];
      for (let L = Math.min(t.length, rn.length - i); L > 0; L--) if (rn.substr(i, L) === t.slice(0, L)) {
        const rest = best(i + L, j + 1); if (rest !== null) out = Math.max(out === null ? -9 : out, rest + (L === t.length ? L : L * 0.55) / rn.length); }
      for (let L = Math.min(t.length, rn.length - i); L > 3; L--) if (rn.substr(i, L) === t.slice(-L)) {
        const rest = best(i + L, j + 1); if (rest !== null) out = Math.max(out === null ? -9 : out, rest + L * 0.8 / rn.length); }
      memo.set(k, out); return out;
    }
    const s = best(0, 0); return s === null ? 0 : Math.max(0, s);
  }
  M.abbrevScore = abbrevScore;
  M.wordFreq = function (names) { const f = {}; names.forEach(n => new Set(tokens(n)).forEach(t => { f[t] = (f[t] || 0) + 1; })); return f; };
  function aspectClose(rig, pic) {
    const a = rig && rig.armatures && rig.armatures[0] && rig.armatures[0].aabb; if (!a || !pic || !pic.w || !pic.h) return null;
    const ra = a[0] / a[1], pa = pic.w / pic.h; return Math.min(ra, pa) / Math.max(ra, pa);
  }
  M.matchRig = function (key, names, pics, rig, freq) {
    const rt = tokens(key), rn = norm(key); let best = null, bestScore = 0;
    for (const n of names) {
      const clean = n.replace(/\(.*?\)/g, ""), nt = tokens(clean), nn = norm(clean), nb = nt.filter(t => t !== "boss");
      let score = 0;
      if (nn === rn || nb.join("") === rn) score = 1;
      else if (nn.endsWith(rn) && rn.length >= 4) score = 0.93;
      else if (rt.length && rt.every(t => nt.includes(t))) score = 0.88 - 0.015 * (nb.length - rt.length);
      else {
        const a = abbrevScore(rn, nb);
        if (a >= 0.5) score = 0.45 + 0.4 * a;
        else if (nn.includes(rn) && rn.length >= 5) score = 0.6;
        else if (freq && rt.length) {
          const kt = rt.slice().sort((x, y) => ((freq[x] || 999) - (freq[y] || 999)) || (y.length - x.length))[0];
          if (kt.length >= 3 && nt.includes(kt) && (freq[kt] || 0) <= 3 && rt.filter(t => nt.includes(t)).length * 2 >= rt.length) score = 0.58;
        }
      }
      if (score && pics && rig && pics[n]) { const ac = aspectClose(rig, pics[n]); if (ac !== null) score += 0.06 * (ac - 0.7); }
      if (score > bestScore) { best = n; bestScore = score; }
    }
    return [best, Math.round(bestScore * 1000) / 1000];
  };
  /* the n best pictures for a rig, for "wrong match? pick the right one" */
  M.rankRig = function (key, names, n) {
    const freq = M.wordFreq(names);
    return names.map(x => [x, M.matchRig(key, [x], null, null, freq)[1]]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, n || 8);
  };
  M.confidence = s => s >= 0.85 ? "sure" : s >= 0.65 ? "likely" : s >= 0.55 ? "guess" : "none";

  /* ---------- build the catalog ----------
     input: { enemies:[{name,path,bytes,w,h}], sv:[...], faces:[...], pictures:[...], rigs:{key: rig}, enemiesData:[MV Enemies.json],
              dlc:[{pack, files:[...]}], fixes:{rigKey: monsterName | "" } } */
  const CAST = n => /^(Bust_|BG_)/.test(n) || /^(Actor\d|People\d|\d\d_)/.test(n) || ["Evil", "Monster", "Nature", "FacesetSet"].includes(n);
  const CLEAN = n => n.replace(/face ?set|resize|portrait|crop|bust pic|picture|bust/gi, " ").trim() || n;

  M.build = function (input) {
    const mons = {}, list = [];
    const get = name => { if (!mons[name]) { const [, v] = splitVariant(name);
      mons[name] = { key: name, name, family: familyOf(name), variant: v, boss: /\bboss\b/i.test(name), source: "project", pack: "Aekashics",
        front: null, sv: null, batch: null, batchFront: null, rigs: [], rig: null, faces: [], portraits: [], usedBy: [] }; list.push(mons[name]); }
      return mons[name]; };
    (input.enemies || []).forEach(f => { const b = BATCH.exec(f.name); if (b) get(b[1].trim()).batchFront = f; else get(f.name).front = f; });
    list.forEach(m => { if (!m.front && m.batchFront) { m.front = m.batchFront; m.batchFront = null; } });
    (input.sv || []).forEach(f => { const b = BATCH.exec(f.name); if (b) get(b[1].trim()).batch = f; else get(f.name).sv = f; });

    /* game use: battlerName and note tags in Enemies.json */
    const use = {}, rigUse = {};
    (input.enemiesData || []).forEach(e => { if (!e) return; const label = "#" + e.id + " " + (e.name || "");
      if (e.battlerName) (use[e.battlerName] = use[e.battlerName] || []).push({ id: e.id, label, hue: e.battlerHue || 0 });
      const note = e.note || ""; let r; const re = /<DragonBone(?: Battler)?:\s*([^>]+)>/gi;
      while ((r = re.exec(note))) (rigUse[r[1].trim()] = rigUse[r[1].trim()] || []).push({ id: e.id, label });
      const sv = /<Sideview Battler:\s*([^>]+)>/i.exec(note); if (sv) (use[sv[1].trim()] = use[sv[1].trim()] || []).push({ id: e.id, label: label + " (sideview)" });
      const idle = /<CQ Idle:/i.test(note); if (idle && e.battlerName) (use[e.battlerName] || []).forEach(u => { if (u.id === e.id) u.motion = true; }); });
    list.forEach(m => { m.usedBy = use[m.name] || []; if (/^(Actor\d|SF_|People|Evil|Monster\d?)/.test(m.name)) m.pack = "RPG Maker actor battler"; });

    /* rigs */
    const names = list.map(m => m.name), freq = M.wordFreq(names), fixes = input.fixes || {}, orphan = [];
    const pics = {}; list.forEach(m => { const p = m.front || m.sv || m.batch; if (p) pics[m.name] = p; });
    Object.keys(input.rigs || {}).sort().forEach(key => {
      const rig = input.rigs[key]; rig.usedBy = rigUse[key] || [];
      let best, sc;
      if (Object.prototype.hasOwnProperty.call(fixes, key)) { best = fixes[key] || null; sc = best ? 1 : 0; rig.fixed = true; }
      else [best, sc] = M.matchRig(key, names, pics, rig, freq);
      rig.match = sc; rig.confidence = rig.fixed ? "set by you" : M.confidence(sc);
      if (best && mons[best] && (sc >= 0.55 || rig.fixed)) mons[best].rigs.push(rig); else orphan.push(rig);
    });
    list.forEach(m => { m.rigs.sort((a, b) => b.match - a.match); m.rig = m.rigs[0] || null; });
    const looseF = (input.faces || []).filter(f => !CAST(f.name)), looseP = (input.pictures || []).filter(f => !CAST(f.name));
    orphan.forEach(r => { const m = get("[rig] " + r.key); Object.assign(m, { name: r.key, family: r.key, pack: "Aekashics DragonBones (rig only)", rigs: [r], rig: r,
      note: "No picture with a matching name: the rig carries its own art." }); });

    /* faces and portraits */
    const allNames = list.filter(m => !m.key.startsWith("[rig] ")).map(m => m.name);
    [[looseF, "faces"], [looseP, "portraits"]].forEach(([pool, slot]) => pool.slice().forEach(f => {
      const [best, sc] = M.matchRig(CLEAN(f.name), allNames);
      if (best && sc >= 0.7) { mons[best][slot].push(Object.assign({}, f, { match: sc })); pool.splice(pool.indexOf(f), 1); return; }
      const r = orphan.find(o => M.matchRig(o.key, [CLEAN(f.name)])[1] >= 0.6);
      if (r) { mons["[rig] " + r.key][slot].push(Object.assign({}, f, { match: 0.6 })); pool.splice(pool.indexOf(f), 1); }
    }));

    /* dlc packs */
    (input.dlc || []).forEach(set => set.files.forEach(f => {
      const key = "[dlc] " + set.pack + " / " + f.name, m = get(key);
      Object.assign(m, { name: f.name, family: /FES/.test(set.pack) ? f.name.replace(/_\d+$/, "") : f.name, variant: "", source: "dlc", pack: set.pack, front: f, dlcRoot: set.root });
    }));

    list.forEach(m => { m.rigged = !!m.rig; m.tier = m.rigged ? "rig" : "still"; m.pic = m.front || m.sv || m.batch || null; });
    list.sort((a, b) => (a.source !== "project") - (b.source !== "project") || a.family.toLowerCase().localeCompare(b.family.toLowerCase()) || a.variant.localeCompare(b.variant));
    const proj = list.filter(m => m.source === "project");
    return { monsters: list, byKey: mons, loose: { faces: looseF, portraits: looseP },
      counts: { project: proj.length, rigged: proj.filter(m => m.rigged).length, rigs: Object.keys(input.rigs || {}).length, rigOnly: orphan.length,
        stills: proj.filter(m => !m.rigged).length, used: proj.filter(m => m.usedBy.length).length, bosses: proj.filter(m => m.boss).length,
        dlc: list.length - proj.length, faces: proj.reduce((n, m) => n + m.faces.length, 0), portraits: proj.reduce((n, m) => n + m.portraits.length, 0),
        guesses: proj.filter(m => m.rig && (m.rig.confidence === "guess" || m.rig.confidence === "likely")).length } };
  };

  /* ---------- filtering ---------- */
  M.filter = function (list, f) {
    const q = (f.q || "").toLowerCase().trim(), words = q ? q.split(/\s+/) : [];
    return list.filter(m => {
      if (f.show === "rigged" && !m.rigged) return false;
      if (f.show === "stills" && (m.rigged || m.source !== "project")) return false;
      if (f.show === "used" && !m.usedBy.length) return false;
      if (f.show === "bosses" && !m.boss) return false;
      if (f.show === "dlc" && m.source !== "dlc") return false;
      if (f.show === "project" && m.source !== "project") return false;
      if (f.show === "check" && !(m.rig && (m.rig.confidence === "guess" || m.rig.confidence === "likely"))) return false;
      if (f.size && m.pic) { const big = Math.max(m.pic.w || 0, m.pic.h || 0); if (f.size === "small" && big > 200) return false; if (f.size === "medium" && (big <= 200 || big > 450)) return false; if (f.size === "large" && big <= 450) return false; }
      if (words.length) { const hay = (m.name + " " + m.pack + " " + (m.rig ? m.rig.key + " rigged " + m.rig.armatures.map(a => a.animations.map(x => x.name).join(" ")).join(" ") : "") + " " + m.usedBy.map(u => u.label).join(" ")).toLowerCase();
        if (!words.every(w => hay.includes(w))) return false; }
      return true;
    });
  };

  /* ---------- note tags to put on an enemy ---------- */
  /* picH: height of the enemy's picture. The rig is then scaled to stand as tall as the picture it replaces
     (the plugin's own default is half size). Tried in a copy of the game with KELYEP_DragonBones. */
  M.dragonBoneTags = function (rig, picH) {
    if (!rig) return "";
    const a = rig.armatures[0] || { animations: [] }, names = a.animations.map(x => x.name), pick = re => names.find(n => re.test(n));
    /* the plugin uses one name for the files and the armature: when they differ only in capitals, the armature's
       spelling works on Windows (file names ignore case there) */
    const nm = a.name && a.name.toLowerCase() === rig.key.toLowerCase() ? a.name : rig.key;
    const lines = ["<DragonBone: " + nm + ">"], idle = pick(/^idle$/i) || pick(/idle/i), dmg = pick(/damage/i), atk = pick(/^attack( a)?$/i) || pick(/attack/i), dead = pick(/dead/i), weak = pick(/idle ?weak|weak ?idle/i);
    if (picH && a.aabb && a.aabb[1]) { const s = Math.round(picH / a.aabb[1] * 100) / 100; lines.push("<DragonBone ScaleX: " + s + ">", "<DragonBone ScaleY: " + s + ">"); }
    /* the plugin plays "walk" when a battle starts, so it gets the idle too, or the rig stands still */
    if (idle) lines.push("<DragonBone Ani Wait: " + idle + ">", "<DragonBone Ani Walk: " + idle + ">");
    if (atk) lines.push("<DragonBone Ani Attack: " + atk + ">");
    if (dmg) lines.push("<DragonBone Ani Damage: " + dmg + ">");
    if (weak) lines.push("<DragonBone Ani Dying: " + weak + ">");
    if (dead) lines.push("<DragonBone Ani Dead: " + dead + ">");
    return lines.join("\n");
  };
})(typeof window !== "undefined" ? window : globalThis);
