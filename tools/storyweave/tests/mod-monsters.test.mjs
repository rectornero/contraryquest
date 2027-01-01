// Monsters model tests: node --test tests/mod-monsters.test.mjs
// Names below are made up in the Aekashics naming style; no pack files are needed.
import test from "node:test"; import assert from "node:assert/strict"; import { load } from "./_mod-load.mjs";
const { SW } = load(["mod-monsters-motion.js", "mod-monsters-model.js"]); const M = SW.monsters, C = M.motion;
// Values made inside the vm context have that context's prototypes, which strict deepEqual rejects in Node; compare as plain JSON.
const deepSame = (a, b, msg) => assert.deepEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)), msg);

const pic = (name, dir, w, h) => ({ name, path: "img/" + dir + "/" + name + ".png", bytes: 1000, w, h });
const rig = (key, arm, aabb, anims) => M.readRig(key, { version: "5.0", armature: [{ name: arm || key, aabb: { x: 0, y: -aabb[1], width: aabb[0], height: aabb[1] }, bone: [{}, {}, {}], slot: [{}, {}],
  skin: [{ slot: [{ display: [{ type: "mesh" }, { type: "image" }] }] }], animation: (anims || ["Idle", "Damage", "Attack A"]).map(n => ({ name: n, duration: 30 })) }] }, { width: 512, height: 512, SubTexture: [{}, {}, {}, {}] });
const input = () => ({
  enemies: [pic("Slime", "enemies", 120, 90), pic("Boss Legendary Knight Ansellus", "enemies", 300, 400), pic("Boss Mecha Rattlesnake", "enemies", 400, 300),
    pic("Ancient Owl A", "enemies", 100, 100), pic("Ancient Owl B", "enemies", 100, 100), pic("Boss Princess Orchid", "enemies", 260, 300)],
  sv: [pic("Slime", "sv_enemies", 120, 90), pic("Boss Princess Orchid (Batch)", "sv_enemies", 260, 300), pic("Boss Valkyrie Farafero (Batch)", "sv_enemies", 300, 300)],
  faces: [pic("Bust_Nero[BUST]", "faces", 144, 144), pic("LegendaryKnightAnsellus", "faces", 576, 288), pic("Evil", "faces", 576, 288)],
  pictures: [],
  rigs: { LKAnsellus: rig("LKAnsellus", null, [300, 400]), MechaSnake: rig("MechaSnake", null, [400, 300]), MantisOrchid: rig("MantisOrchid", null, [260, 300]),
    ValkFara: rig("ValkFara", null, [300, 300]), Unicorn: rig("Unicorn", "UniCorn", [200, 200]) },
  enemiesData: [null, { id: 1, name: "Slime", battlerName: "Slime", note: "" }, { id: 2, name: "Old Knight", battlerName: "Boss Legendary Knight Ansellus", note: "<DragonBone: LKAnsellus>" }]
});

test("PNG size comes from the 24-byte header", () => {
  const b = new Uint8Array(24); b.set([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]); b.set([0, 0, 1, 44, 0, 0, 0, 200], 16);
  deepSame(M.pngSize(b), { w: 300, h: 200 }); assert.equal(M.pngSize(new Uint8Array(24)), null);
});
test("rig keys match pictures: abbreviations, word ends and rare words", () => {
  const names = input().enemies.map(p => p.name).concat(["Boss Valkyrie Farafero"]);
  assert.equal(M.matchRig("LKAnsellus", names)[0], "Boss Legendary Knight Ansellus");
  assert.equal(M.matchRig("MechaSnake", names)[0], "Boss Mecha Rattlesnake");
  assert.equal(M.matchRig("ValkFara", names)[0], "Boss Valkyrie Farafero");
  assert.equal(M.matchRig("MantisOrchid", names, null, null, M.wordFreq(names))[0], "Boss Princess Orchid");
  assert.ok(M.matchRig("Unicorn", names)[1] < 0.55, "no picture for Unicorn");
});
test("catalog: batch pictures join their monster, rigs attach, rig-only monsters stand alone", () => {
  const c = M.build(input());
  const orchid = c.byKey["Boss Princess Orchid"]; assert.ok(orchid.batch && orchid.front); assert.equal(orchid.rig.key, "MantisOrchid");
  assert.ok(c.byKey["Boss Valkyrie Farafero"].batch, "a batch-only monster still shows"); assert.equal(c.byKey["Boss Valkyrie Farafero"].rig.key, "ValkFara");
  const knight = c.byKey["Boss Legendary Knight Ansellus"]; assert.ok(["sure", "likely"].includes(knight.rig.confidence)); assert.equal(knight.faces.length, 1);
  assert.equal(knight.rig.usedBy[0].id, 2); assert.equal(knight.usedBy[0].label, "#2 Old Knight");
  assert.ok(c.byKey["[rig] Unicorn"], "Unicorn is a rig of its own"); assert.ok(c.byKey["[rig] Unicorn"].rig.nameMismatch);
  assert.equal(c.counts.rigged, 5); assert.equal(c.counts.rigOnly, 1); assert.equal(c.counts.used, 2);
  assert.ok(!c.monsters.some(m => m.faces.some(f => f.name === "Evil")), "RTP face sheets are not monster faces");
});
test("Nero's fixes win over the guess", () => {
  const c = M.build(Object.assign(input(), { fixes: { MantisOrchid: "", Unicorn: "Ancient Owl A" } }));
  assert.ok(c.byKey["[rig] MantisOrchid"]); assert.equal(c.byKey["Ancient Owl A"].rig.key, "Unicorn"); assert.equal(c.byKey["Ancient Owl A"].rig.confidence, "set by you");
});
test("Bestiary: kinds and elements from names, Nero's moves win, numbers follow the order", () => {
  assert.equal(M.kindOf("Slime"), "slimes"); assert.equal(M.kindOf("Skeleton Knight"), "undead", "first kind wins"); assert.equal(M.kindOf("Sea Dragon"), "dragons");
  assert.equal(M.kindOf("Earthspirit"), "elementals", "joined words"); assert.equal(M.kindOf("Forest Catermoth"), "insects"); assert.equal(M.kindOf("Turtle Shell"), "dragons", "shell is not hell");
  assert.equal(M.kindOf("Ancient Owls"), "birds", "plurals"); assert.equal(M.kindOf("Zeograth"), "other");
  deepSame(M.elementsOf("Fire Ice Golem"), ["fire", "ice"]);
  const c = M.bestiary(M.build(input()), { "Ancient Owl B": "giants" });
  assert.equal(c.byKey["Ancient Owl A"].group, "birds"); assert.equal(c.byKey["Ancient Owl B"].group, "giants"); assert.ok(c.byKey["Ancient Owl B"].moved);
  const nos = c.monsters.map(m => m.no); deepSame(nos, nos.map((_, i) => i + 1));
  const order = M.GROUPS.map(g => g.id), proj = c.monsters.filter(m => m.source === "project").map(m => order.indexOf(m.group));
  assert.ok(proj.every((v, i) => !i || v >= proj[i - 1]), "sorted by kind");
  assert.ok(M.filter(c.monsters, { group: "birds" }).every(m => m.group === "birds")); assert.equal(M.filter(c.monsters, { q: "giants" }).length, 1, "kind names are searchable");
});
test("a new enemy shows up without matching every rig again", () => {
  const inp = input(), c = M.build(inp); assert.equal(c.byKey["Ancient Owl A"].usedBy.length, 0);
  M.refreshUse(c, inp.enemiesData.concat([{ id: 3, name: "Owl", battlerName: "Ancient Owl A", note: "" }]));
  assert.equal(c.byKey["Ancient Owl A"].usedBy[0].label, "#3 Owl"); assert.equal(c.counts.used, 3);
});
test("filters", () => {
  const c = M.build(input()), L = c.monsters;
  assert.equal(M.filter(L, { show: "rigged" }).length, 5); assert.equal(M.filter(L, { show: "used" }).length, 2);
  deepSame(M.filter(L, { q: "owl" }).map(m => m.name), ["Ancient Owl A", "Ancient Owl B"]);
  assert.ok(M.filter(L, { q: "attack a" }).every(m => m.rigged), "animation names are searchable");
  assert.ok(M.filter(L, { size: "small" }).every(m => !m.pic || Math.max(m.pic.w, m.pic.h) <= 200));
});
test("DragonBones note tags", () => {
  const t = M.dragonBoneTags(rig("Cyberwolf", "CyberWolf", [100, 100], ["Idle", "Attack A", "Damage", "IdleWeak", "Dead"]));
  assert.match(t, /^<DragonBone: CyberWolf>/); assert.match(t, /Ani Wait: Idle>/); assert.match(t, /Ani Walk: Idle>/); assert.ok(!/Scale/.test(t), "no size line without a picture height");
  assert.match(M.dragonBoneTags(rig("Ghost", "Ghost", [200, 200], ["Idle"]), 235), /ScaleX: 1\.18>\n<DragonBone ScaleY: 1\.18>/); assert.match(t, /Ani Attack: Attack A>/); assert.match(t, /Ani Dying: IdleWeak>/); assert.match(t, /Ani Dead: Dead>/);
});
test("motion: note tags round-trip, poses don't drift, suggestions fit the name", () => {
  assert.ok(C, "motion math loaded");
  const spec = C.parseNote("<CQ Idle: float, speed 90>\n<CQ Idle: bend, amount 60>\n<CQ Hit: squash>");
  deepSame(spec.idle.map(o => o.kind + o.speed + "/" + o.amount), ["float90/40", "bend150/60"]); assert.equal(spec.hit, "squash");
  assert.equal(C.tag(spec.idle[0]), "<CQ Idle: float, speed 90>"); assert.equal(C.tag({ kind: "breathe", speed: 150, amount: 40 }), "<CQ Idle: breathe>");
  const a = C.pose(spec.idle, 7, 0.3, 0), b = C.pose(spec.idle, 7, 0.3, 0); deepSame(a, b, "same frame, same pose");
  Object.keys(C.KINDS).forEach(k => { const o = { kind: k, speed: C.KINDS[k].speed, amount: 100 };
    for (let t = 0; t < 400; t += 7) { const P = C.pose([o], t, 0.1, 0); assert.ok(P.sx > 0.6 && P.sx < 1.4 && P.sy > 0.6 && P.sy < 1.4 && Math.abs(P.y) < 60 && P.alpha >= 0, k + " stays sane"); } });
  assert.equal(Math.abs(C.bendShift({ amp: 0.2, speed: 100, phase: 0 }, 1, 33, 100)), 0, "feet stay planted (0 or -0)");
  deepSame(C.suggest("Slime Zombie Slime").map(o => o.kind), ["hop", "jelly"]); deepSame(C.suggest("Ghost Living Armor").map(o => o.kind), ["float", "flicker"]);
  assert.equal(C.parseNote("<DragonBone: X>\n<CQ Idle: breathe>").dragonBone, true);
});
