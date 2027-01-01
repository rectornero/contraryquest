// Route tester tests: node --test tools/storyweave/tests/mod-route.test.mjs
import test from "node:test"; import assert from "node:assert/strict"; import { load } from "./_mod-load.mjs";
const { SW, files, maps, ix, plain } = load(["mod-route-model.js"]); const R = SW.routem;
const input = ms => ({ System: files.System, CommonEvents: files.CommonEvents, maps: ms, storySteps: ix.steps });

test("the demo can be finished with no dead ends", () => {
  const g = R.explore(input(maps));
  assert.equal(g.truncated, false); assert.equal(g.maxStep, 2000);
  assert.equal(R.deadEnds(g).length, 0); assert.equal(R.skips(g, ix.steps, []).length, 0);
  const w = R.walk(g); assert.deepEqual(plain(w.filter(b => b.edge && b.edge.toStep > b.edge.fromStep).map(b => b.edge.toStep)), [1000, 1050, 1100, 1300, 1600, 2000]);
  assert.equal(R.unreached(g, maps).maps.length, 0);
});
test("finds a dead end: eating the loaf on the way", () => {
  const ms = JSON.parse(JSON.stringify(maps)); const fl = ms.find(m => m.id === 2);
  fl.raw.events.push({ id: 99, name: "Hungry bench", x: 14, y: 11, pages: [{ conditions: { itemValid: true, itemId: 1 }, trigger: 0, image: {}, list: [
    { code: 102, indent: 0, parameters: [["Eat the loaf", "Not now"], 1, 0, 2, 0] }, { code: 402, indent: 0, parameters: [0, "Eat the loaf"] }, { code: 126, indent: 1, parameters: [1, 1, 0, 1] }, { code: 0, indent: 1, parameters: [] },
    { code: 402, indent: 0, parameters: [1, "Not now"] }, { code: 0, indent: 1, parameters: [] }, { code: 404, indent: 0, parameters: [] }, { code: 0, indent: 0, parameters: [] }] }] });
  const g = R.explore(input(ms)), dead = R.deadEnds(g);
  assert.equal(dead.length, 1); assert.equal(dead[0].step, 1050);
  assert.ok(dead[0].path.some(e => e.eventName === "Hungry bench" && e.trail.join(" ").includes("Eat the loaf")));
});
test("finds a skip, and knows a marked hidden skip", () => {
  const ms = JSON.parse(JSON.stringify(maps)); const fl = ms.find(m => m.id === 2);
  fl.raw.events.push({ id: 98, name: "Loose fence", x: 15, y: 12, pages: [{ conditions: { variableValid: true, variableId: 1, variableValue: 1000 }, trigger: 0, image: {}, list: [{ code: 122, indent: 0, parameters: [1, 1, 0, 0, 2000] }, { code: 0, indent: 0, parameters: [] }] }] });
  const g = R.explore(input(ms)); let sk = R.skips(g, ix.steps, []);
  assert.ok(sk.length >= 1); assert.equal(sk[0].edge.eventName, "Loose fence"); assert.equal(sk[0].marked, false); assert.deepEqual(plain([...sk[0].over]), [1050, 1100, 1300, 1600]);
  sk = R.skips(g, ix.steps, [{ id: "m1", kind: "skip", mapId: 2, x: 15, y: 13 }]); assert.equal(sk[0].marked, true);
  assert.equal(R.idleMarkers(sk, [{ id: "m1", kind: "skip", mapId: 2, x: 15, y: 13 }, { id: "m2", kind: "skip", mapId: 4, x: 1, y: 1 }]).length, 1);
});
test("choices and checks branch; repeats don't make endless situations", () => {
  const ctx = { cfg: { stepVar: 1 }, mapId: 2, eventId: 1, guesses: new Set(), battles: [], transfers: [] };
  const list = [{ code: 111, indent: 0, parameters: [4, 1] }, { code: 121, indent: 1, parameters: [7, 7, 0] }, { code: 411, indent: 0, parameters: [] }, { code: 121, indent: 1, parameters: [8, 8, 0] }, { code: 412, indent: 0, parameters: [] }];
  const r = R.run(list, R.start({}), ctx, 0); assert.equal(r.length, 2, "an actor check it can't read goes both ways"); assert.ok(ctx.guesses.has("check"));
  const g = R.explore(input(maps)); assert.ok(g.order.length < 200);
});
