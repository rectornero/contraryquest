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

  function gameUse(enemiesData) {
    const use = {}, rigUse = {};
    (enemiesData || []).forEach(e => { if (!e) return; const label = "#" + e.id + " " + (e.name || "");
      if (e.battlerName) (use[e.battlerName] = use[e.battlerName] || []).push({ id: e.id, label, hue: e.battlerHue || 0 });
      const note = e.note || ""; let r; const re = /<DragonBone(?: Battler)?:\s*([^>]+)>/gi;
      while ((r = re.exec(note))) (rigUse[r[1].trim()] = rigUse[r[1].trim()] || []).push({ id: e.id, label });
      const sv = /<Sideview Battler:\s*([^>]+)>/i.exec(note); if (sv) (use[sv[1].trim()] = use[sv[1].trim()] || []).push({ id: e.id, label: label + " (sideview)" });
      const idle = /<CQ Idle:/i.test(note); if (idle && e.battlerName) (use[e.battlerName] || []).forEach(u => { if (u.id === e.id) u.motion = true; }); });
    return { use, rigUse };
  }
  /* after an edit to Enemies: who uses which picture, without matching every rig again */
  M.refreshUse = function (cat, enemiesData) {
    const { use, rigUse } = gameUse(enemiesData);
    cat.monsters.forEach(m => { if (m.source === "project" && !m.key.startsWith("[rig] ")) m.usedBy = use[m.name] || []; m.rigs.forEach(r => { r.usedBy = rigUse[r.key] || []; }); });
    cat.counts.used = cat.monsters.filter(m => m.source === "project" && m.usedBy.length).length;
    return cat;
  };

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
    const { use, rigUse } = gameUse(input.enemiesData);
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

  /* ---------- the Bestiary: kinds and elements from the words in a monster's name ----------
     First kind whose words match wins, so "Skeleton Knight" is undead and "Sea Dragon" a dragon. Nero can move any
     monster to another kind (kept per project). A word matches whole, or with a plural s/es. */
  const W = s => s.split(" ");
  M.GROUPS = [
    { id: "slimes", label: "Slimes & oozes", words: W("slime slimei slimeii slimeiii ooze blob jelly gel pudding toxicube bacteria amoeba") },
    { id: "undead", label: "Undead & ghosts", words: W("skeleton undead zombie ghost ghoul lich mummy reaper wraith banshee vampire vampiric jiangshi bone bonemask skull corpse death soulless shade wisp willowisp whisp specter spectre phantom revenant dullahan hollow breathless golgotha necromancer poltergeist thanatos nuckelavee scythe") },
    { id: "demons", label: "Demons & fiends", words: W("demon devil imp succubus incubus archfiend fiend hell darklord oni asmodeus belzebub beelzebub baphomet hellspawn inferni lucifer sins horsemen devilimp") },
    { id: "divine", label: "Angels & gods", words: W("angel archangel god goddess valkyrie seraph michael gabriel uriel celestial heaven sacred holy divine zodiac aries taurus gemini cancer leo virgo libra scorpio saggitarius sagittarius capricorn aquarius pisces athena poseidon hades hercules virtue raijin fujin ascended radiance sovereign fallenangel godess khronos artemis odin shiva nephilim evilgod time") },
    { id: "eldritch", label: "Eldritch horrors", words: W("eldritch abomination tentacle gazer yoggoth azathoth nyarlathotep horror void cosmic corruption corrupted amalgamate monstrosity overmind alien xoer devourer nightmare conglomerate shaccad cthulhu oculus harbinger originator") },
    { id: "dragons", label: "Dragons & reptiles", words: W("dragon drake wyvern wyrm hydra serpent snake naga lizard salamander raptor rex crocodile turtle tortoise cobra boa constrictor tiamat quetzalcoatl brachiosaur brachiosaurus basilisk reptile dragorian dino dinosaur frog toad lamia medusa gorgon jormungandr midgardsormr titanoboa dragoon") },
    { id: "insects", label: "Insects & crawlers", words: W("insect spider ant bee hornet wasp mantis scorpion worm caterpillar butterfly butterflies beetle bug dragonfly drider snail swarm crawlies fly centipede larva moth locust cricket grasshopper widow") },
    { id: "sea", label: "Sea creatures", words: W("sea shark fish crab crababoon octopus jellyfish mermaid lobster orca underwater kraken squid eel karkinos whale urchin hammerhead undeen sahuagin") },
    { id: "birds", label: "Birds & bats", words: W("bird owl crow raven hawk eagle roc phoenix harpy cockatrice chicken parrot dodo duck avian feathered pegasus garuda griffin gryphon tengu bat penguin flightless zhu griphon griffon vulture peacock toucan") },
    { id: "beasts", label: "Beasts", words: W("beast wolf fox tiger bear lion lioness boar bull rat bunny rabbit deer fawn horse ape gorilla panda squirrel cat dog hound goat sheep monkey feral critter animal jaguar yeti behemoth chimera cerberus hellhound garm werewolf mole stag elk unicorn alicorn kitsune carbuncle cow pig baboon hyena mammoth rhino elephant beef sphinx manticore predator predatory nue kirin manticora jackalope cupacabra chupacabra sabretooth warthog panther bighorn") },
    { id: "plants", label: "Plants & fungi", words: W("plant tree flower mushroom shroom dryad cactus mandrake bush root thorn rose vegetable pumpkin maneater carnivorous treant vine moss fungus sakura jubokkin seed leaf weed sprout spora willow") },
    { id: "elementals", label: "Elementals & spirits", words: W("elemental spirit spiritual fairy faerie fae pixie yokai orb ignis aquos ventoss sylph undine spawn kindred summon ifrit crystal flame snowman snowball snobros") },
    { id: "constructs", label: "Constructs & machines", words: W("golem clockwork automaton automated mecha robot machine machinery cyber cyborg turret tank doll puppet mimic object toy armor armour gargoyle chest drill steampunk voidoll dynamo cannon assembling gemstone statue living possessed book library chess mimik weapon enchanted mech machina cookie gingerbread") },
    { id: "giants", label: "Giants & titans", words: W("titan giant colossal colossus ogre troll cyclops goliath juggernaut gigas") },
    { id: "beastfolk", label: "Goblins & beastfolk", words: W("goblin orc kobold gnoll minotaur gunblin lizardman ratman homnid centaur") },
    { id: "people", label: "People & fighters", words: W("knight knightess warrior soldier mage magus archer bandit rogue assassin assasin samurai shogun daimyo priestess priest cultist hunter villager hero princess prince maiden pirate witch warlock sorceress thief mercenary guard guardsmen gunner fighter healer cleric paladin king queen emperor empress elf elves elven dwarf dwarves berserker people actor girl man maids merchant scholar alchemist summoner spellcaster caster shaman monk ninja swordsman hoplite gladius general captain commander lord master mistress dancer seer chronomancer drummer bomber rider scout grunt combatant lolita pawn bishop defender shielder slayer striker champion conqueror herald disciple exiled human tribe roman fencer fanatic sensei genji gawain valhalla prophet pharaoh claus godkiller") },
    { id: "other", label: "Not sorted yet", words: [] }];
  M.ELEMENTS = [
    { id: "fire", label: "Fire", words: W("fire flame lava magma inferni ignis volcanic blaze inferno burning ember") },
    { id: "ice", label: "Ice", words: W("ice frost snow glacier frostbitten winter blizzard frozen snowman") },
    { id: "water", label: "Water", words: W("water aqua aquos tide undeen sea ocean") },
    { id: "wind", label: "Wind", words: W("wind storm ventoss sky aerial gale") },
    { id: "earth", label: "Earth", words: W("earth rock stone sand desert mountain pumice obsidian crystal gemstone diamond terran") },
    { id: "thunder", label: "Thunder", words: W("thunder lightning static dynamo raijin volt") },
    { id: "light", label: "Light", words: W("light holy sacred radiance sun celestial heaven golden angel") },
    { id: "dark", label: "Dark", words: W("dark darkness shadow void night black darklord abyss evil cursed doom") },
    { id: "poison", label: "Poison", words: W("toxic poison plague venom miasma toxicube") },
    { id: "nature", label: "Forest", words: W("forest nature jungle wood wooden leaf") }];
  const wordSets = list => list.map(g => Object.assign(g, { set: new Set(g.words) }));
  wordSets(M.GROUPS); wordSets(M.ELEMENTS);
  const hits = (toks, set) => toks.some(t => set.has(t) || (t.length > 3 && t.endsWith("s") && set.has(t.slice(0, -1))) || (t.length > 4 && t.endsWith("es") && set.has(t.slice(0, -2))));
  /* joined names ("Earthspirit", "Gigagazer") get a second look: a kind word of 5+ letters inside one word */
  const SHORT_OK = new Set(W("fish bear wolf moth bird worm crab frog toad"));
  const inside = (toks, words) => toks.some(t => words.some(w => (w.length >= 5 || SHORT_OK.has(w)) && t.length > w.length && t.includes(w)));
  M.kindOf = function (name) { const t = tokens(name);
    const g = M.GROUPS.find(g => g.words.length && hits(t, g.set)) || M.GROUPS.find(g => g.words.length && inside(t, g.words)); return g ? g.id : "other"; };
  M.elementsOf = function (name) { const t = tokens(name); return M.ELEMENTS.filter(e => hits(t, e.set)).map(e => e.id); };
  M.groupLabel = id => (M.GROUPS.find(g => g.id === id) || M.GROUPS[M.GROUPS.length - 1]).label;
  /* sorts the list the Bestiary way and numbers it: kind, then name. moved: {monsterKey: kindId} from Nero */
  M.bestiary = function (cat, moved) {
    moved = moved || {}; const order = {}; M.GROUPS.forEach((g, i) => { order[g.id] = i; });
    cat.monsters.forEach(m => { const guess = M.kindOf(m.name + " " + (m.rig ? m.rig.key : ""));
      m.kindGuess = guess; m.group = moved[m.key] && order[moved[m.key]] != null ? moved[m.key] : guess; m.moved = !!moved[m.key]; m.elements = M.elementsOf(m.name); });
    cat.monsters.sort((a, b) => (a.source !== "project") - (b.source !== "project") || order[a.group] - order[b.group] || a.family.toLowerCase().localeCompare(b.family.toLowerCase()) || a.variant.localeCompare(b.variant));
    cat.monsters.forEach((m, i) => { m.no = i + 1; });
    return cat;
  };

  /* ---------- filtering ---------- */
  M.filter = function (list, f) {
    const q = (f.q || "").toLowerCase().trim(), words = q ? q.split(/\s+/) : [];
    return list.filter(m => {
      if (f.group && m.group !== f.group) return false;
      if (f.element && !(m.elements || []).includes(f.element)) return false;
      if (f.show === "rigged" && !m.rigged) return false;
      if (f.show === "stills" && (m.rigged || m.source !== "project")) return false;
      if (f.show === "used" && !m.usedBy.length) return false;
      if (f.show === "bosses" && !m.boss) return false;
      if (f.show === "dlc" && m.source !== "dlc") return false;
      if (f.show === "project" && m.source !== "project") return false;
      if (f.show === "check" && !(m.rig && (m.rig.confidence === "guess" || m.rig.confidence === "likely"))) return false;
      if (f.size && m.pic) { const big = Math.max(m.pic.w || 0, m.pic.h || 0); if (f.size === "small" && big > 200) return false; if (f.size === "medium" && (big <= 200 || big > 450)) return false; if (f.size === "large" && big <= 450) return false; }
      if (words.length) { const hay = (m.name + " " + m.pack + " " + (m.group ? M.groupLabel(m.group) : "") + " " + (m.rig ? m.rig.key + " rigged " + m.rig.armatures.map(a => a.animations.map(x => x.name).join(" ")).join(" ") : "") + " " + m.usedBy.map(u => u.label).join(" ")).toLowerCase();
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
