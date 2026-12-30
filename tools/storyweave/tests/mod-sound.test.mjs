// Sound model tests: node --test tools/storyweave/tests/mod-sound.test.mjs
import test from "node:test"; import assert from "node:assert/strict"; import { load } from "./_mod-load.mjs";
const { SW, files, maps, plain } = load(["mod-sound-model.js"]); const A = SW.soundm;

test("finds map music, common event sounds and system music", () => {
  const c = A.cues(maps, files);
  assert.ok(c.some(x => x.type === "map" && x.mapId === 2 && x.kind === "bgm" && x.name === "Village_Morning"));
  assert.ok(c.some(x => x.type === "map" && x.mapId === 4 && x.kind === "bgs"));
  assert.ok(c.some(x => x.type === "common" && x.name === "Yawn"));
  assert.ok(c.some(x => x.type === "system" && x.key === "battleBgm"));
});
test("event sounds, move-route sounds and fades", () => {
  const m = { id: 9, name: "Test", raw: { events: [null, { id: 1, name: "Bell", x: 1, y: 2, pages: [{ conditions: { variableValid: true, variableId: 1, variableValue: 500 }, list: [
    { code: 250, indent: 0, parameters: [{ name: "Bell_Small", volume: 99, pitch: 100, pan: 0 }] }, { code: 242, indent: 0, parameters: [2] },
    { code: 205, indent: 0, parameters: [0, { list: [{ code: 44, parameters: [{ name: "Footsteps_Wood", volume: 80, pitch: 100, pan: 0 }] }, { code: 0 }] }] }] }] }] } };
  const c = A.cues([m], {});
  assert.equal(c.filter(x => x.eventId === 1).length, 3); assert.equal(c.find(x => x.name === "Bell_Small").step, 500);
  assert.ok(A.checks(c, [m], A.usage(c, [], null), []).find(n => n.key === "snd-loud"));
});
test("usage: missing and unused files against the library", () => {
  const c = A.cues(maps, files), u = A.usage(c, [A.place("Wind_Soft", "bgs", 2, 3, 3)], SW.demo.audio);
  assert.equal(u.missing.length, 0); assert.ok(u.unused.some(x => x.name === "Festival_Eve")); assert.ok(!u.unused.some(x => x.name === "Wind_Soft"), "placed sounds count as used");
  const u2 = A.usage(c, [], { bgm: [], bgs: [], me: [], se: [] }); assert.ok(u2.missing.some(x => x.name === "Village_Morning"));
});
test("placed sounds: steps and loudness", () => {
  const p = A.place("River_Flow", "bgs", 4, 10, 10); p.radius = 4; p.volume = 80; p.from = 1000; p.to = 2000;
  assert.equal(A.activeAt(p, 999), false); assert.equal(A.activeAt(p, 1500), true);
  assert.equal(A.loudnessAt(p, 10, 10), 80); assert.equal(A.loudnessAt(p, 14, 10), 0); assert.ok(A.loudnessAt(p, 13, 10) < 80);
  assert.equal(A.exportPlaced([p]).sounds[0].name, "River_Flow");
  assert.deepEqual(plain(A.musicByStep(2, A.cues(maps, files)).map(r => r.step)), [-1]);
});
