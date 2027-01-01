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
      { id: 3, name: "Honey Bun", description: "Restores 60 HP. Sticky.", itypeId: 1, price: 30, consumable: true, effects: [eff(11, 0, 0, 60)], scope: 7, occasion: 0, iconIndex: 178, },
      { id: 4, name: "Barley Tea", description: "Restores 30 MP. Tastes like a nap.", itypeId: 1, price: 45, consumable: true, effects: [eff(12, 0, 0, 30)], scope: 7, occasion: 0, iconIndex: 179, },
      { id: 5, name: "Smelling Salts", description: "Wakes a friend who fell down.", itypeId: 1, price: 80, consumable: true, effects: [eff(22, 1, 1), eff(11, 0, 0.25)], scope: 9, occasion: 0, iconIndex: 180, },
      { id: 6, name: "Lantern Wick", description: "", itypeId: 1, price: 12, consumable: true, effects: [], scope: 0, occasion: 3, iconIndex: 181, },
      { id: 7, name: "Pigeon Feather", description: "A grey feather. Someone important dropped it.", itypeId: 1, price: 5, consumable: false, effects: [], scope: 0, occasion: 3, iconIndex: 182, },
      { id: 8, name: "Spare Button", description: "Nobody knows which coat it fell off.", itypeId: 1, price: 2, consumable: true, effects: [], scope: 0, occasion: 3, iconIndex: 183, }]);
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
    /* Skills, Classes, Enemies and Troops come from sw-demo.js (battle samples); only new skill ids and learnings are added below. */
    f.Actors = (f.Actors || []).map((a, i) => a ? Object.assign({ classId: [0, 1, 2, 2, 1, 1, 1][i] || 1, initialLevel: [0, 3, 6, 4, 5, 1, 9][i] || 1, maxLevel: 99, nickname: "", profile: "", equips: [[1, 4, 0, 3], [1, 1, 2, 0], [0, 1, 0, 0], [2, 0, 0, 3], [3, 0, 2, 0], [0, 4, 0, 0]][i - 1] || [0, 0, 0, 0] }, a) : a);
    /* readable pages (31 Dec): a faceless party member (map sprite only), sample profiles, and words for skills that have none */
    if (!f.Actors[7]) f.Actors[7] = { id: 7, name: "Ugo", faceName: "", faceIndex: 0, characterName: "DemoPeople", characterIndex: 3, classId: 1, initialLevel: 4, maxLevel: 99, nickname: "the ferryman", profile: "Rows when asked. Asks a lot.", equips: [0, 0, 0, 3] };
    const say = ["", "It could fetch itself. If it believed.", "Bread first. Then you can be clever.", "Likes a chat. Counts the change twice.", "Planks! Easy. You hold, I hammer.", "Two of them, one opinion.", "Has seen this before. Will say so."];
    f.Actors.forEach((a, i) => { if (a && !a.profile && say[i]) a.profile = say[i]; });
    const words = { 1: "Hits one foe. Plain, but it never lets you down.", 2: "Takes half the damage until the next turn.", 3: "A small bolt of light on one foe. 5 MP.", 4: "Fresh bread for the whole party. Heals.", 5: "A quick bite on one foe.", 6: "Water on one foe. Cold, wet, rude." };
    (f.Skills || []).forEach(x => { if (x && !x.description && words[x.id]) x.description = words[x.id]; });
    /* character sheets (1 Jan 2027): a few more sample skills (new ids only) so each class has a full deck of four,
       and the classes learn them at later levels (learnings the demo class doesn't have yet are added) */
    const sk = (id, name, stypeId, scope, type, formula, mp, hitType, iconIndex, description) => ({ id, name, stypeId, scope, mpCost: mp, tpCost: 0, hitType, occasion: 1, iconIndex, description,
      damage: { type, formula, variance: 20, critical: type === 1, elementId: 0 }, effects: [], message1: "", message2: "", animationId: 0, repeats: 1, speed: 0, successRate: 100, tpGain: 0, note: "" });
    f.Skills = fill(f.Skills, [sk(7, "Shrug", 1, 11, 0, "", 0, 0, 80, "Lets it slide. Takes less damage for a turn."), sk(8, "Nap", 1, 11, 3, "a.mhp / 4", 3, 0, 72, "A short nap mid-fight. Heals a quarter of Max HP."),
      sk(9, "Flour Cloud", 2, 2, 1, "a.mat * 2 - b.mdf", 8, 2, 64, "Puffs flour at every foe. Nobody sees a thing."), sk(10, "Rolling Pin", 2, 1, 1, "a.atk * 5 - b.def * 2", 4, 1, 76, "One solid bonk on one foe.")]);
    const learn = { 1: [[4, 7], [9, 8], [14, 5]], 2: [[3, 9], [7, 10], [12, 2]] };
    (f.Classes || []).forEach(c => { if (!c || !learn[c.id]) return; const has = new Set((c.learnings || []).map(l => l.skillId));
      c.learnings = (c.learnings || []).concat(learn[c.id].filter(([, id]) => !has.has(id)).map(([level, skillId]) => ({ level, skillId, note: "" }))); });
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
