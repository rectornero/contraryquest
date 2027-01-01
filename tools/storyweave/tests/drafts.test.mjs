// Claude's drafts (data/claude-drafts, built into js/sw-drafts.js): node --test tools/storyweave/tests/drafts.test.mjs
import test from "node:test"; import assert from "node:assert/strict"; import { load } from "./_mod-load.mjs";
const { SW } = load(["sw-rolewrite.js", "sw-write-model.js", "sw-drafts.js"]); const W = SW.wtext;
const PLACES = ["Fourleaves", "Nero's House", "Nero's House: 2F", "Lena's Groceries", "Marco's Smithy", "The Old Bridge"]; // real map names (Day 1)

test("the Prologue draft reads into scenes, and every go leads to a scene or a real map", () => {
  const d = SW.drafts.episodes.P; assert.ok(d, "a Prologue draft is built in");
  const ep = W.parse(d.text), names = ep.scenes.map(s => s.name);
  assert.equal(ep.scenes.length, d.scenes);
  const gos = []; const walk = body => body.forEach(b => { if (b.t === "go") gos.push(b.to); (b.options || []).forEach(o => walk(o.body)); });
  ep.scenes.forEach(s => { walk(s.body); assert.ok(PLACES.includes(s.place.split(",")[0].trim()), s.name + " is on a real map: " + s.place); });
  gos.forEach(g => assert.ok(names.includes(g) || PLACES.includes(g), "go: " + g));
  assert.equal(W.parse(W.serialize(ep)).scenes.length, ep.scenes.length, "saves and reads back");
});

test("every Rolewrite take parses, points at a scene of the draft, and each option has a target and off-route", () => {
  const names = W.parse(SW.drafts.episodes.P.text).scenes.map(s => s.name);
  assert.ok(SW.drafts.takes.length >= 3);
  SW.drafts.takes.forEach(t => { const st = SW.rw.parse(t.text), start = st.nodes[st.order[0]];
    assert.ok(names.includes(st.meta.scene), t.file + " scene " + st.meta.scene);
    assert.ok(start.options.length >= 2, t.file);
    start.options.forEach(o => { assert.ok(st.nodes[o.go], t.file + " go " + o.go); assert.ok(o.off >= 0 && o.off <= 3); assert.ok(o.why); }); });
});
