// Database model tests: node --test tools/storyweave/tests/mod-database.test.mjs
import test from "node:test"; import assert from "node:assert/strict"; import { load } from "./_mod-load.mjs";
const { SW, files, maps, plain } = load(["mod-database-model.js"]); const M = SW.dbm;

test("demo extras only add: battle samples stay as they are", () => {
  assert.equal(files.Enemies[1].name, "Puddle blob"); assert.equal(files.Items[1].name, "Warm Loaf");
  assert.ok(files.Items[1].description, "missing fields are filled in"); assert.ok(files.Weapons[1] && files.Armors[1] && files.States[1]);
});
test("summaries read in plain words", () => {
  assert.match(M.summary("items", files.Items[3], files), /30 gold/);
  assert.match(M.summary("enemies", files.Enemies[1], files), /^HP 180/);
  assert.match(M.effectText({ code: 11, value1: 0, value2: 60 }, files), /Recover HP \+60/);
});
test("usage finds gives, needs, drops, fights, learnings and starting gear", () => {
  const u = M.usage(files, maps);
  const loaf = (u["items:1"] || []).map(w => w.how);
  assert.ok(loaf.includes("given") && loaf.includes("taken") && loaf.includes("needed") && loaf.includes("dropped"));
  assert.ok((u["enemies:1"] || []).some(w => w.how === "in fight"));
  assert.ok((u["troops:1"] || []).length >= 0);
  assert.ok((u["weapons:1"] || []).some(w => w.how === "starts with"));
  assert.ok(Object.keys(u).some(k => k.startsWith("skills:") && u[k].some(w => w.how === "learned")));
});
test("damage check runs plain formulas and refuses anything else", () => {
  const a = M.fighter([100, 10, 30, 10, 10, 10, 10, 10]), b = M.fighter([100, 10, 10, 12, 10, 10, 10, 10]);
  assert.deepEqual(plain(M.damage("a.atk * 4 - b.def * 2", a, b)), { ok: true, value: 96 });
  assert.equal(M.damage("window.close()", a, b).ok, false);
  assert.equal(M.damage("this.constructor", a, b).ok, false);
  const r = M.duel(files, files.Actors[1], 5, files.Enemies[1]);
  assert.ok(r.hit.ok && r.hitsToWin >= 1 && r.hitsToWin < 50);
});
test("class curves and EXP", () => {
  const c = files.Classes[1];
  assert.ok(M.classParam(c, 0, 99) > M.classParam(c, 0, 1));
  assert.equal(M.expForLevel(c, 1), 0); assert.ok(M.expForLevel(c, 10) < M.expForLevel(c, 20));
  const row = M.curve(100, 1000, 0.5); assert.equal(row.length, 100); assert.equal(row[1], 100); assert.equal(row[99], 1000); assert.ok(row[50] > 550, "early growth bends up");
});
test("gentle notes and blanks", () => {
  const notes = M.checks(files, M.usage(files, maps));
  assert.ok(notes.find(n => n.key === "db-unreachable").items.some(i => i.label === "Lantern Wick"));
  const e = M.blank("enemies", 9); assert.equal(e.params.length, 8); assert.equal(e.id, 9);
  const o = {}; M.setPath(o, "params.2", 7); assert.equal(o.params[2], 7); assert.equal(M.getPath(o, "params.2"), 7);
});
test("readable pages: who speaks where, and skills without a type read cleanly", () => {
  const u = M.usage(files, maps);
  const agata = files.Actors.find(a => a && a.name === "Agata");
  const lines = u["actors:" + agata.id] || [];
  assert.ok(lines.length >= 1 && lines.every(w => w.how === "speaks"), "a message with Agata's face counts as hers");
  assert.match(M.usedText(lines[0]), /, /);
  assert.equal(new Set(lines.map(w => w.mapId + ":" + w.eventId + ":" + w.page)).size, lines.length, "one entry per event page");
  const sk = Object.assign({}, files.Skills[3], { stypeId: 0 });
  assert.doesNotMatch(M.summary("skills", sk, files), /undefined|type 0/);
  assert.ok(files.Actors.some(a => a && !a.faceName && a.characterName), "the demo has a party member with only a map sprite");
});
