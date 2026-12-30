// TZERØ StoryWeave · battle model tests (run: node --test tools/storyweave/tests/mod-battles.test.mjs).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const dir = new URL("../js/", import.meta.url);
const ctx = { console, Math }; ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ["sw-demo.js", "mod-battles-model.js"]) vm.runInContext(readFileSync(new URL(f, dir), "utf8"), ctx, { filename: f });
const SW = ctx.SW, B = SW.battle, F = SW.demo.files();
const partyAt = lv => [1, 2].map(id => { const a = F.Actors[id], c = F.Classes[a.classId]; return { name: a.name, level: lv, params: B.actorParams(a, c, lv), skills: B.actorSkills(c, lv, F.Skills) }; });
const foesOf = tid => F.Troops[tid].members.map(m => ({ name: F.Enemies[m.enemyId].name, enemy: F.Enemies[m.enemyId], params: F.Enemies[m.enemyId].params.slice() }));

test("actor stats come from the class curves", () => {
  const a = F.Actors[1], c = F.Classes[1];
  assert.equal(B.actorParams(a, c, 1)[0], 420);
  assert.equal(B.actorParams(a, c, 11)[0], 420 + 42 * 10);
  assert.deepEqual([...B.actorSkills(c, 5, F.Skills).map(s => s.name)], ["Attack", "Guard", "Spark"]);
});
test("damage follows the MV formula with variance and guard", () => {
  const u = { params: [500, 50, 30, 10, 10, 10, 10, 10], hp: 500, mp: 50 }, t = { params: [500, 50, 10, 10, 10, 10, 10, 10], hp: 500, mp: 50 };
  const mid = B.damageOf(F.Skills[1], u, t, () => 0.5); assert.equal(mid, 100, "30*4 - 10*2 with no variance roll and no critical");
  const g = B.damageOf(F.Skills[1], u, Object.assign({ guard: true }, t), () => 0.5); assert.equal(g, 50);
  const R = B.rng(3); for (let i = 0; i < 50; i++) { const d = B.damageOf(F.Skills[1], u, t, R); assert.ok((d >= 80 && d <= 120) || d >= 240, "within 20% or a critical: " + d); }
});
test("the simulator is repeatable and separates easy from hard", () => {
  const a = B.simulate({ party: partyAt(5), foes: foesOf(1), skills: F.Skills, runs: 150, seed: 11 });
  const b = B.simulate({ party: partyAt(5), foes: foesOf(1), skills: F.Skills, runs: 150, seed: 11 });
  assert.equal(a.wins, b.wins); assert.equal(a.turns, b.turns);
  const boss = B.simulate({ party: partyAt(5), foes: foesOf(4), skills: F.Skills, runs: 150, seed: 11 });
  assert.ok(a.winRate > boss.winRate, "two blobs are easier than the boss");
  assert.ok(["easy", "light", "fair"].includes(a.verdict.key), a.verdict.key);
  assert.ok(["hard", "wall"].includes(boss.verdict.key), boss.verdict.key + " " + boss.winRate);
  const later = B.simulate({ party: partyAt(25), foes: foesOf(4), skills: F.Skills, runs: 150, seed: 11 });
  assert.ok(later.winRate > boss.winRate, "levels help");
});
test("layout helpers and encounter odds", () => {
  assert.deepEqual([...B.arrange(3).map(p => p.x)], [204, 408, 612]);
  assert.deepEqual([...B.mirror([{ x: 100, y: 1 }]).map(p => p.x)], [716]);
  const odds = B.encounterOdds([{ troopId: 1, weight: 6, regionSet: [] }, { troopId: 2, weight: 2, regionSet: [3] }], 0);
  assert.equal(odds.length, 1); assert.equal(odds[0].share, 1);
  const odds3 = B.encounterOdds([{ troopId: 1, weight: 6, regionSet: [] }, { troopId: 2, weight: 2, regionSet: [3] }], 3);
  assert.equal(odds3[1].share, 0.25);
});

test("on-map foes: read, add, move, remove in the plugin's own shape", () => {
  const evs = F.maps[4].events, foes = B.foesOn(evs);
  assert.equal(foes.length, 4); assert.deepEqual(Object.keys(B.groups(foes)).sort(), ["rats", "reeds"]);
  assert.equal(foes.find(f => f.id === 10).still, true);
  const a = B.setFoe(evs, { enemy: 4, x: 2, y: 2, group: "boss" }); assert.equal(a.id, evs.length, "new foe takes the next free id");
  assert.equal(a.events[a.id].id, a.id); assert.equal(a.events[a.id].pages[0].trigger, 2);
  assert.equal(a.events[a.id].pages[0].list[0].parameters[0], "MapBattle start"); assert.equal(a.events[a.id].note, "<MB foe:4><MB group:boss>");
  const b = B.setFoe(a.events, { id: 8, enemy: 3, x: 7, y: 5, group: "reeds" }); assert.equal(b.events[8].x, 7); assert.equal(b.events.length, a.events.length);
  const c = B.removeFoe(b.events, a.id); assert.equal(c.length, evs.length, "removing the last foe trims the array");
  assert.equal(B.removeFoe(evs, 1)[1], evs[1], "only foes can be removed here");
  const o = B.setFoe(evs, { id: 7, enemy: 1, x: 4, y: 3, group: "reeds", once: true });
  assert.equal(o.events[7].pages.length, 2); assert.equal(o.events[7].pages[1].conditions.selfSwitchValid, true); assert.equal(B.foeOf(o.events[7]).once, true);
  assert.equal(B.foeOf(B.setFoe(o.events, { id: 7, enemy: 1, x: 4, y: 3, group: "reeds", once: false }).events[7]).once, false);
  assert.equal(B.mbSpec(F.CQ_MapBattle, 4).boss, true); assert.equal(B.mbSpec(F.CQ_MapBattle, 99).move, 3);
});
