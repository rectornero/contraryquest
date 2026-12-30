// Bonds model tests: node --test tools/storyweave/tests/mod-bonds.test.mjs
import test from "node:test"; import assert from "node:assert/strict"; import { load } from "./_mod-load.mjs";
const { SW, maps, db, ix } = load(["sw-scene.js", "mod-bonds-model.js"]); const B = SW.bondm;

test("a rank opens at its step, its flags and the rank before", () => {
  const d = B.demo(), a = d.characters.Agata;
  assert.deepEqual({ ...B.opensAt(a, 0, ix) }, { at: 1100, why: "story step 1100", blocked: "" });
  assert.equal(B.opensAt(a, 1, ix).at, 1300, "bread_done is on by 1100, own step 1300 wins");
  const m = d.characters.Marco; assert.match(B.opensAt(m, 1, ix).blocked, /never turned on/);
});
test("gentle notes: no scene, blocked, no variable, points going down", () => {
  const d = B.demo(); d.characters.Lena.ranks[1].points = -5;
  const keys = B.checks(d, { ix, scenes: [] }).map(n => n.key);
  for (const k of ["bond-no-scene", "bond-blocked", "bond-no-var", "bond-points"]) assert.ok(keys.includes(k), k);
});
test("export and import keep the ladder", () => {
  const d = B.demo(), back = B.importData(JSON.parse(JSON.stringify(B.exportData(d))));
  assert.equal(back.characters.Agata.ranks.length, 3); assert.equal(back.characters.Agata.ranks[1].title, "The ladle story");
  assert.equal(back.characters.Agata.variable, 31);
});
test("a starter scene parses with step, spot and reward", () => {
  const d = B.demo(), a = d.characters.Agata, sc = SW.scene.parse(B.starterScene(a, a.ranks[0], 0));
  assert.equal(sc.meta.step, "1100"); assert.equal(sc.meta.spot, "Agata"); assert.ok(sc.blocks.some(b => b.t === "act" && b.kind === "give" && b.arg === "Honey Bun"));
});
test("gifts and the scan of the game", () => {
  const a = B.demo().characters.Agata;
  assert.equal(B.giftPoints(a, "Honey Bun"), 3); assert.equal(B.giftPoints(a, "Spare Button"), 0); assert.equal(B.giftPoints(a, "Pebble"), 1);
  const s = B.scan(maps, db); assert.ok(Array.isArray(s.plugins) && Array.isArray(s.vars));
});
