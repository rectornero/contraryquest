/* TZERØ StoryWeave · extra demo data for the database, bonds, route, sound and text tools (our own studio code,
   30 Dec 2026). Adds missing keys and ids to SW.demo.files() and never changes what is there. Names and lines are
   SAMPLES for the demo, not canon. No pictures here: the tools draw stand-ins by code. */
(function (root) {
  const SW = root.SW = root.SW || {};
  if (!SW.demo || SW.demo._extra) return;
  const base = SW.demo.files;
  const fill = (list, extra) => { const out = (list || [null]).slice(); extra.forEach(x => { while (out.length <= x.id) out.push(null); out[x.id] = out[x.id] ? Object.assign({}, x, out[x.id]) : x; }); return out; }; // missing ids and missing fields only
  const P = (hp, mp, atk, def, mat, mdf, agi, luk) => [hp, mp, atk, def, mat, mdf, agi, luk];
  const eff = (code, dataId, v1, v2) => ({ code, dataId: dataId || 0, value1: v1 || 0, value2: v2 || 0 });
  const curve = (a, b) => { const r = [0]; for (let lv = 1; lv <= 99; lv++) r.push(Math.round(a + (b - a) * Math.pow((lv - 1) / 98, 0.9))); return r; };
  const cls = (id, name, hp, mp, atk, def, mat, mdf, agi, luk, learn) => ({ id, name, note: "", expParams: [30, 20, 30, 30], traits: [],
    learnings: learn.map(([level, skillId]) => ({ level, skillId, note: "" })),
    params: [curve(hp[0], hp[1]), curve(mp[0], mp[1]), curve(atk[0], atk[1]), curve(def[0], def[1]), curve(mat[0], mat[1]), curve(mdf[0], mdf[1]), curve(agi[0], agi[1]), curve(luk[0], luk[1])] });
  const dmg = (type, formula) => ({ critical: true, elementId: -1, formula, type, variance: 20 });
  const skill = (id, name, stypeId, mpCost, scope, damage, description, message1) => ({ id, name, stypeId, mpCost, tpCost: 0, scope, damage, description, message1: message1 || "", message2: "", effects: [], occasion: 1, hitType: 1, iconIndex: 64 + id, animationId: -1, repeats: 1, speed: 0, successRate: 100, tpGain: 5, requiredWtypeId1: 0, requiredWtypeId2: 0, note: "" });
  const drop = (kind, dataId, denominator) => ({ kind, dataId, denominator });

  SW.demo.files = function () {
    const f = base();
    const S = f.System = Object.assign({ startMapId: 2, startX: 11, startY: 9 }, f.System);
    S.terms = S.terms || { basic: ["Level", "Lv", "HP", "HP", "MP", "MP", "TP", "TP", "EXP", "EXP"], commands: ["Fight", "Run away", "Attack", "Guard", "Items", "Skills", "Gear", "Status", "Order", "Save", "Quit"],
      params: ["Max HP", "Max MP", "Attack", "Defense", "M. Attack", "M. Defense", "Agility", "Luck", "Hit", "Evasion"],
      messages: { victory: "%1 won!", defeat: "%1 needs a nap.", obtainExp: "%1 EXP received!", obtainGold: "%1\\G found!", obtainItem: "%1 found!", levelUp: "%1 is now %2 %3!", escapeStart: "%1 runs for it!" } };
    S.elements = S.elements || ["", "Physical", "Fire", "Water", "Leaf", "Wind"];
    S.skillTypes = S.skillTypes || ["", "Tricks", "Chores"];
    S.weaponTypes = S.weaponTypes || ["", "Ladle", "Broom", "Slingshot"];
    S.armorTypes = S.armorTypes || ["", "Apron", "Hat", "Boots"];
    S.equipTypes = S.equipTypes || ["", "Hand", "Body", "Head", "Feet"];
    S.titleBgm = S.titleBgm || { name: "Title_Lantern", volume: 90, pitch: 100, pan: 0 };
    S.battleBgm = S.battleBgm || { name: "Battle_Squabble", volume: 90, pitch: 100, pan: 0 };
    S.victoryMe = S.victoryMe || { name: "Victory_Nap", volume: 90, pitch: 100, pan: 0 };
    S.currencyUnit = S.currencyUnit || "G";

    f.Items = fill(f.Items, [
      { id: 1, name: "Warm Loaf", description: "Agata's bread. Still warm. Do not eat on the way.", itypeId: 2, price: 0, consumable: true, effects: [], scope: 0, occasion: 3, iconIndex: 176 },
      { id: 2, name: "Planks (probably wood)", description: "Three planks from a lazy oak.", itypeId: 2, price: 0, consumable: true, effects: [], scope: 0, occasion: 3, iconIndex: 177 },
      { id: 3, name: "Honey Bun", description: "Restores 60 HP. Sticky.", itypeId: 1, price: 30, consumable: true, effects: [eff(11, 0, 0, 60)], scope: 7, occasion: 0, iconIndex: 178, damage: dmg(0, "0") },
      { id: 4, name: "Barley Tea", description: "Restores 30 MP. Tastes like a nap.", itypeId: 1, price: 45, consumable: true, effects: [eff(12, 0, 0, 30)], scope: 7, occasion: 0, iconIndex: 179, damage: dmg(0, "0") },
      { id: 5, name: "Smelling Salts", description: "Wakes a friend who fell down.", itypeId: 1, price: 80, consumable: true, effects: [eff(22, 1, 1), eff(11, 0, 0.25)], scope: 9, occasion: 0, iconIndex: 180, damage: dmg(0, "0") },
      { id: 6, name: "Lantern Wick", description: "", itypeId: 1, price: 12, consumable: true, effects: [], scope: 0, occasion: 3, iconIndex: 181, damage: dmg(0, "0") },
      { id: 7, name: "Pigeon Feather", description: "A grey feather. Someone important dropped it.", itypeId: 1, price: 5, consumable: false, effects: [], scope: 0, occasion: 3, iconIndex: 182, damage: dmg(0, "0") },
      { id: 8, name: "Spare Button", description: "Nobody knows which coat it fell off.", itypeId: 1, price: 2, consumable: true, effects: [], scope: 0, occasion: 3, iconIndex: 183, damage: dmg(0, "0") }]);
    f.Weapons = fill(f.Weapons, [
      { id: 1, name: "Soup Ladle", description: "Agata says it's for soup.", wtypeId: 1, etypeId: 1, params: P(0, 0, 8, 0, 0, 0, 0, 0), price: 60, traits: [], iconIndex: 97, animationId: 1 },
      { id: 2, name: "Old Broom", description: "Sweeps floors and arguments.", wtypeId: 2, etypeId: 1, params: P(0, 0, 11, 2, 0, 0, -1, 0), price: 120, traits: [], iconIndex: 98, animationId: 1 },
      { id: 3, name: "Pebble Sling", description: "", wtypeId: 3, etypeId: 1, params: P(0, 0, 7, 0, 0, 0, 3, 2), price: 90, traits: [], iconIndex: 99, animationId: 1 },
      { id: 4, name: "Festival Ladle", description: "Shiny. Too nice for soup.", wtypeId: 1, etypeId: 1, params: P(0, 5, 16, 0, 4, 0, 0, 3), price: 0, traits: [], iconIndex: 100, animationId: 1 }]);
    f.Armors = fill(f.Armors, [
      { id: 1, name: "Flour Apron", description: "Dusty, warm, brave.", atypeId: 1, etypeId: 2, params: P(10, 0, 0, 6, 0, 2, 0, 0), price: 70, traits: [], iconIndex: 135 },
      { id: 2, name: "Sun Hat", description: "Keeps the sun and questions off.", atypeId: 2, etypeId: 3, params: P(0, 0, 0, 2, 0, 3, 0, 1), price: 40, traits: [], iconIndex: 136 },
      { id: 3, name: "Muddy Boots", description: "They know the way to the river.", atypeId: 3, etypeId: 4, params: P(0, 0, 0, 3, 0, 0, 2, 0), price: 55, traits: [], iconIndex: 137 },
      { id: 4, name: "Nap Blanket", description: "", atypeId: 1, etypeId: 2, params: P(20, 10, 0, 4, 0, 6, -2, 0), price: 150, traits: [], iconIndex: 138 }]);
    f.States = fill(f.States, [
      { id: 1, name: "Knocked out", message1: " needs a moment.", message2: " stops.", message3: "", message4: " is up again!", restriction: 4, priority: 100, minTurns: 1, maxTurns: 1, autoRemovalTiming: 0, removeAtBattleEnd: false, traits: [], iconIndex: 1 },
      { id: 2, name: "Guarding", message1: "", message2: "", message3: "", message4: "", restriction: 0, priority: 0, minTurns: 1, maxTurns: 1, autoRemovalTiming: 2, removeAtBattleEnd: true, traits: [], iconIndex: 0 },
      { id: 3, name: "Sleepy", message1: " yawns.", message2: " dozes off!", message3: " is still dozing.", message4: " wakes up.", restriction: 4, priority: 70, minTurns: 2, maxTurns: 3, autoRemovalTiming: 1, removeAtBattleEnd: true, traits: [], iconIndex: 7 },
      { id: 4, name: "Sticky", message1: " is covered in honey.", message2: " gets sticky!", message3: "", message4: " is clean.", restriction: 0, priority: 40, minTurns: 3, maxTurns: 3, autoRemovalTiming: 1, removeAtBattleEnd: true, traits: [{ code: 21, dataId: 6, value: 0.5 }], iconIndex: 9 }]);
    f.Skills = fill(f.Skills, [
      skill(1, "Attack", 0, 0, 1, dmg(1, "a.atk * 4 - b.def * 2"), "", " attacks!"),
      skill(2, "Guard", 0, 0, 11, dmg(0, "0"), "", " guards."),
      skill(3, "Ladle Bonk", 1, 4, 1, dmg(1, "a.atk * 5 - b.def * 2"), "A firm bonk. Educational.", " bonks with a ladle!"),
      skill(4, "Sweep Away", 2, 8, 2, dmg(1, "a.atk * 3 - b.def"), "Sweeps every foe at once.", " sweeps!"),
      skill(5, "Lullaby", 1, 6, 2, dmg(0, "0"), "", " hums something soft."),
      skill(6, "Second Breakfast", 2, 5, 11, dmg(3, "a.mat * 3 + 40"), "Eats a snack. Feels better.", " has a snack."),
      skill(7, "Peck", 0, 0, 1, dmg(1, "a.atk * 4 - b.def * 2"), "", " pecks!"),
      skill(8, "Splash", 0, 0, 1, dmg(1, "a.mat * 3 - b.mdf"), "", " splashes!")]);
    f.Skills[5].effects = [eff(21, 3, 0.6)];
    f.Classes = fill(f.Classes, [
      cls(1, "Reluctant Hero", [420, 3900], [40, 520], [16, 240], [14, 200], [10, 180], [12, 190], [14, 220], [10, 160], [[1, 3], [6, 6], [12, 4]]),
      cls(2, "Baker", [380, 3600], [60, 620], [12, 200], [12, 180], [16, 230], [16, 220], [12, 200], [14, 180], [[1, 6], [8, 5]]),
      cls(3, "Carpenter", [480, 4400], [20, 300], [18, 260], [18, 240], [8, 140], [10, 160], [10, 180], [8, 140], [[1, 4]])]);
    f.Enemies = fill(f.Enemies, [
      { id: 1, name: "Bread Pigeon", battlerName: "", battlerHue: 0, params: P(90, 0, 14, 8, 6, 6, 18, 10), exp: 12, gold: 8, dropItems: [drop(1, 7, 2), drop(1, 3, 8), drop(0, 0, 1)], actions: [{ skillId: 7, rating: 5, conditionType: 0, conditionParam1: 0, conditionParam2: 0 }], traits: [], note: "" },
      { id: 2, name: "Puddle Sprite", battlerName: "", battlerHue: 0, params: P(140, 30, 10, 10, 18, 14, 12, 10), exp: 20, gold: 14, dropItems: [drop(1, 4, 4), drop(0, 0, 1), drop(0, 0, 1)], actions: [{ skillId: 8, rating: 5, conditionType: 0, conditionParam1: 0, conditionParam2: 0 }], traits: [], note: "" },
      { id: 3, name: "Grumpy Log", battlerName: "", battlerHue: 0, params: P(380, 0, 22, 26, 4, 8, 4, 6), exp: 60, gold: 30, dropItems: [drop(0, 0, 1), drop(0, 0, 1), drop(0, 0, 1)], actions: [{ skillId: 1, rating: 5, conditionType: 0, conditionParam1: 0, conditionParam2: 0 }], traits: [], note: "" }]);
    f.Troops = fill(f.Troops, [
      { id: 1, name: "Pigeons ×2", members: [{ enemyId: 1, x: 300, y: 340, hidden: false }, { enemyId: 1, x: 500, y: 340, hidden: false }], pages: [] },
      { id: 2, name: "Puddle Sprite", members: [{ enemyId: 2, x: 408, y: 340, hidden: false }], pages: [] }]);
    f.Actors = (f.Actors || []).map((a, i) => a ? Object.assign({ classId: [0, 1, 2, 2, 3, 1, 1][i] || 1, initialLevel: [0, 3, 6, 4, 5, 1, 9][i] || 1, maxLevel: 99, nickname: "", profile: "", equips: [[0, 1, 2, 0, 0], [0, 1, 1, 0, 0], [0, 1, 1, 0, 0], [0, 2, 1, 0, 3], [0, 3, 0, 2, 0], [0, 0, 4, 0, 0]][i - 1] || [0, 0, 0, 0, 0] }, a) : a);
    f.CommonEvents = fill(f.CommonEvents, [
      { id: 1, name: "Doze off", trigger: 0, switchId: 1, list: [{ code: 250, indent: 0, parameters: [{ name: "Yawn", volume: 80, pitch: 100, pan: 0 }] }, { code: 101, indent: 0, parameters: ["", 0, 0, 2] }, { code: 401, indent: 0, parameters: ["Nero's eyelids feel heavy."] }, { code: 0, indent: 0, parameters: [] }] }]);
    /* map music for the sound tool (only where a map has none) */
    const mus = { 2: ["Village_Morning", 85], 3: ["Bakery_Warm", 70], 4: ["River_Lazy", 80] };
    Object.keys(mus).forEach(id => { const m = f.maps[id]; if (m && !m.bgm) { m.autoplayBgm = true; m.bgm = { name: mus[id][0], volume: mus[id][1], pitch: 100, pan: 0 }; } });
    const river = f.maps[4]; if (river && !river.bgs) { river.autoplayBgs = true; river.bgs = { name: "River_Flow", volume: 60, pitch: 100, pan: 0 }; }
    if (river && !river.encounterList) { river.encounterList = [{ troopId: 2, weight: 5, regionSet: [] }]; river.encounterStep = 40; }
    return f;
  };
  /* the demo's audio folder: names only (the sound tool plays a soft made-up tone for them) */
  SW.demo.audio = { bgm: ["Village_Morning", "Bakery_Warm", "River_Lazy", "Title_Lantern", "Battle_Squabble", "Festival_Eve"], bgs: ["River_Flow", "Wind_Soft", "Crowd_Murmur"],
    me: ["Victory_Nap", "Item_Get"], se: ["Yawn", "Door_Creak", "Splash", "Bell_Small", "Footsteps_Wood"] };
  SW.demo._extra = true;
})(typeof window !== "undefined" ? window : globalThis);
