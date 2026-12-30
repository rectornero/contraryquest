// TZERØ StoryWeave · data tests (run: node --test tools/storyweave/tests/). No browser needed.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const dir = new URL("../js/", import.meta.url);
const ctx = { console }; ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ["sw-mv.js", "sw-tiles.js", "sw-check.js", "sw-rolewrite.js", "sw-samples.js", "sw-demo.js", "sw-scene.js"]) vm.runInContext(readFileSync(new URL(f, dir), "utf8"), ctx, { filename: f });
const SW = ctx.SW;
const plain = x => JSON.parse(JSON.stringify(x));
const files = SW.demo.files(), db = SW.mv.makeDb(files);
const maps = [2, 3, 4].map(id => SW.mv.readMap(id, files.maps[id], db));
const ix = SW.mv.buildIndex(maps, db);
const ev = (mapId, name) => maps.find(m => m.id === mapId).events.find(e => e.name === name);

test("reads maps, events and kinds", () => {
  assert.equal(maps.reduce((n, m) => n + m.events.length, 0), 19);
  files.maps[4].events.forEach((e, i) => { if (e) assert.equal(e.id, i, "MV keeps each event at the index of its id"); });
  assert.equal(ev(4, "MB foe 8").mbFoe, 3); assert.equal(ev(4, "MB foe 8").mbGroup, "reeds"); assert.equal(ev(4, "MB foe 8").kind, "fight");
  assert.equal(ev(4, "Moss rat").kind, "fight", "a touch event that starts a battle is a visible encounter");
  assert.deepEqual(plain(ev(4, "Moss rat").pages[0].acc.battles), [{ troopId: 2, escape: true, lose: false }]);
  assert.equal(maps.find(m => m.id === 4).encounterList.length, 3);
  assert.equal(maps.find(m => m.id === 4).encounterStep, 28);
  assert.equal(ev(2, "Agata").kind, "story");
  assert.equal(ev(2, "Twins").kind, "gab");
  assert.equal(ev(2, "Bakery door").kind, "door");
  assert.equal(ev(2, "Agata").episode, "P");
});
test("turns commands into a readable script", () => {
  const steps = ev(2, "Agata").pages[0].steps;
  assert.deepEqual(plain(steps.slice(0, 3).map(s => s.t)), ["say", "say", "choice"]);
  assert.equal(steps[0].who, "Agata", "speaker comes from the face's actor");
  assert.deepEqual(plain(steps[2].options), ["I'll go.", "Five more minutes."]);
  assert.ok(steps.some(s => s.t === "act" && s.kind === "step" && s.value === 1000 && s.depth === 1));
});
test("message codes are cleaned and name boxes become speakers", () => {
  const c = SW.mv.cleanText("\\n<Laura>\\C[2]Hello\\. \\N[1]!", { actors: [null, { name: "Nero" }] });
  assert.equal(c.speaker, "Laura"); assert.equal(c.text, "Hello Nero!");
});
test("page conditions and the live page follow the story step", () => {
  const a = ev(2, "Agata");
  assert.equal(SW.mv.livePage(a, 0, ix.known), 1);
  assert.equal(SW.mv.livePage(a, 1000, ix.known), 2, "no loaf yet at step 1000");
  assert.equal(SW.mv.livePage(a, 1050, ix.known), 3, "Lena gives the loaf and moves the story to 1050");
  assert.equal(SW.mv.livePage(a, 1100, ix.known), 4);
  assert.equal(SW.mv.livePage(ev(2, "Old Pino"), 1100, ix.known), 2, "snoozed is turned on by the choice that moves the story to 1000");
  assert.equal(SW.mv.livePage(ev(4, "Festival sign"), 1600, ix.known), 0, "asleep before step 2000");
});
test("index: steps, spine threads, flags", () => {
  assert.deepEqual([...ix.steps], [1000, 1050, 1100, 1300, 1600, 2000]);
  assert.ok(ix.spine.some(t => t.from.eventName === "Agata" && t.to.eventName === "Lena" && t.step === 1000));
  assert.ok(ix.spine.some(t => t.from.eventName === "Bridge spot" && t.to.eventName === "Festival sign"));
  const snoozed = Object.values(ix.switches).find(s => s.name === "snoozed");
  assert.equal(snoozed.set.length, 1); assert.equal(snoozed.read.length, 1);
});
test("search finds lines, choices and names", () => {
  assert.ok(SW.mv.search(maps, "planks").length >= 4);
  assert.ok(SW.mv.search(maps, "five more").some(h => h.t === "choice"));
  assert.equal(SW.mv.search(maps, "x").length, 0);
});
test("gentle notes find loose flags", () => {
  const notes = SW.check(maps, ix, db);
  const never = notes.find(n => n.key === "sw-never-read");
  assert.deepEqual(plain(never.items.map(i => i.label).sort()), ["bread_done", "marco_asked"]);
  assert.ok(!notes.find(n => n.key === "door-missing"));
});
test("tile drawing picks the right source squares", () => {
  const calls = []; const g = { drawImage: (...a) => calls.push(a), fillRect() {}, set imageSmoothingEnabled(v) {} };
  const sheets = Array.from({ length: 9 }, (_, i) => ({ id: i, width: 768, height: 768 }));
  SW.tiles.drawTile(g, sheets, 9, 0, 0, 48); // B tile 9: column 1, row 1
  assert.deepEqual(calls[0].slice(0, 5), [sheets[5], 48, 48, 48, 48]);
  calls.length = 0; SW.tiles.drawTile(g, sheets, 2048 + 16 * 48 + 46, 0, 0, 48); // A2 first block, lone tile
  assert.equal(calls.length, 4); assert.equal(calls[0][0], sheets[1]);
  assert.deepEqual(calls.map(c => [c[1], c[2]]), [[0, 48], [72, 48], [0, 120], [72, 120]]);
  calls.length = 0; SW.tiles.drawTile(g, sheets, 2048 + 17 * 48 + 0, 0, 0, 48); // A2 second block, inside
  assert.deepEqual(calls.map(c => [c[1], c[2]]), [[144, 96], [120, 96], [144, 72], [120, 72]]);
  calls.length = 0; SW.tiles.drawTile(g, sheets, 1536 + 9, 0, 0, 48); // A5 row 1 col 1
  assert.deepEqual(calls[0].slice(0, 3), [sheets[4], 48, 48]);
});
test("character frames: 8-character sheet vs one-character $ sheet", () => {
  const calls = []; const g = { drawImage: (...a) => calls.push(a), set imageSmoothingEnabled(v) {} };
  SW.tiles.drawCharacter(g, { width: 576, height: 384 }, { characterName: "People1", characterIndex: 5, direction: 6, pattern: 1 }, 0, 0, 48);
  assert.deepEqual(calls[0].slice(1, 5), [(1 * 3 + 1) * 48, (4 + 2) * 48, 48, 48]);
  SW.tiles.drawCharacter(g, { width: 144, height: 192 }, { characterName: "$Big", characterIndex: 0, direction: 2, pattern: 1 }, 0, 0, 48);
  assert.deepEqual(calls[1].slice(1, 5), [48, 0, 48, 48]);
});
test("demo autotile shapes match the editor's rule", () => {
  const all = () => true, none = () => false;
  assert.equal(SW.demo.shapeOf(all), 0); assert.equal(SW.demo.shapeOf(none), 46);
});
test("every test proposal parses and plays to an ending", () => {
  assert.equal(SW.samples.length, 9);
  SW.samples.forEach(s => {
    const st = SW.rw.parse(s.text); const L = SW.rw.layout(st);
    assert.ok(st.order.length >= 6, s.file); assert.ok(st.meta.group, s.file + " has a group");
    SW.rw.edges(st).forEach(e => assert.ok(st.nodes[e.to], s.file + ": " + e.from + " -> " + e.to + " exists")); assert.ok(Object.keys(L.pos).length === st.order.length);
    // always take the first open option: must reach an ending within 60 moves
    const state = { vars: {}, mood: {}, used: {} }; let code = st.start, end = null;
    for (let i = 0; i < 60 && !end; i++) { const r = SW.rw.run(st, code, state); if (r.end) end = r.end; else if (r.jump) code = r.jump;
      else if (r.options && r.options.length) { const o = r.options.find(x => x.open && !x.used); SW.rw.pick(state, code, o); code = o.go; } else if (r.game) code = r.game.win; else break; }
    assert.ok(end, s.file + " reaches an ending");
  });
});
test("Episodes 0-4 update proposals: one per episode, listed first, every option scored and explained", () => {
  const ups = SW.samples.filter(s => /^u\d/.test(s.file));
  assert.deepEqual(plain(ups.map(s => SW.rw.parse(s.text).meta.episode)), ["P", "E1", "E2", "E3", "E4"]);
  assert.ok(SW.samples.slice(0, 5).every(s => /^u\d/.test(s.file)));
  ups.forEach(s => { const st = SW.rw.parse(s.text);
    st.order.forEach(c => { const n = st.nodes[c]; const opts = n.options;
      if (!opts.length) return;
      assert.ok(/^TODAY:/.test(n.note || ""), s.file + " " + c + " says how it goes today");
      assert.ok(opts.some(o => (o.off || 0) === 0), s.file + " " + c + " keeps a stay-as-is option");
      opts.forEach(o => assert.ok(o.why, s.file + " " + c + " option has a why")); }); });
});
test("the story exports as text, one file per episode, in step order", () => {
  const parts = SW.mv.storyText(maps, { date: "2026-12-30" });
  assert.ok(parts.length >= 1); const pro = parts.find(p => p.key === "P"); assert.ok(pro, "prologue file");
  assert.match(pro.text, /^# Prologue · the story in the game today/);
  const steps = [...pro.text.matchAll(/^## Step (\d+)/gm)].map(m => +m[1]);
  assert.deepEqual(steps, steps.slice().sort((a, b) => a - b)); assert.ok(/\*\*Agata\*\*: /.test(pro.text), "has Agata's lines");
});
const SCENE = `@scene bread-morning
@title The bread morning
@step 1000
@map 2 10 7
Agata (stern): Up. The bread won't fetch itself.
-- Morning in Fourleaves.
? I'll go.
  Agata: Take the long way.
  ! step 1000
? Five more minutes.
  Nero (sleepy): A flawless plan.
  ! switch snoozed on
?end
? Stay
  -- Nothing.
? Leave
! hint Ask Lena about the bread.
`;
test("scenes: text and blocks round-trip, two choices in a row stay apart", () => {
  const sc = SW.scene.parse(SCENE);
  assert.equal(sc.meta.title, "The bread morning"); assert.equal(sc.meta.step, "1000");
  assert.deepEqual(plain(sc.blocks.map(b => b.t)), ["line", "narr", "choice", "choice", "act"]);
  assert.equal(sc.blocks[0].mood, "stern"); assert.equal(sc.blocks[2].options.length, 2); assert.equal(sc.blocks[3].options.length, 2);
  assert.equal(sc.blocks[2].options[1].blocks[1].kind, "switch");
  const again = SW.scene.parse(SW.scene.serialize(sc));
  const shape = s => { const o = []; SW.scene.walk(s.blocks, (b, d) => o.push(d + b.t + (b.text || b.arg || b.who || ""))); return o.join("|"); };
  assert.equal(shape(again), shape(sc));
});
test("scenes: the player walks lines, waits at choices, and follows the pick", () => {
  const sc = SW.scene.parse(SCENE), pl = SW.scene.player(sc);
  assert.equal(pl.next().t, "line"); assert.equal(pl.next().t, "narr");
  const ch = pl.next(); assert.equal(ch.t, "choice"); pl.pick(ch, 1);
  assert.equal(pl.next().who, "Nero"); assert.equal(pl.next().kind, "switch");
  assert.equal(pl.next().t, "choice");
  const pl2 = SW.scene.player(sc); assert.ok(pl2.from(sc.blocks[2].options[0].blocks[0].id)); assert.equal(pl2.next().text, "Take the long way.");
});
test("moods: a named face wins, a word of the same feeling is close, else the usual face", () => {
  const agata = { sheet: "Faces1", index: 0, moods: { stern: 3, happy: 1, "puzzled": "Faces2:4" } };
  assert.deepEqual(plain(SW.scene.guessFace(agata, "stern")), { sheet: "Faces1", index: 3, how: "named" });
  const g = SW.scene.guessFace(agata, "cheerful"); assert.equal(g.index, 1); assert.equal(g.how, "close");
  assert.equal(SW.scene.guessFace(agata, "puzzled").sheet, "Faces2");
  assert.equal(SW.scene.guessFace(agata, "hungry").how, "usual"); assert.equal(SW.scene.guessFace(agata, "hungry").index, 0);
  const mira = { name: "Mira", sheet: "Mira", index: 0, moods: { happy: 1 }, set: "Mira" };
  assert.deepEqual(plain(SW.scene.guessFace(mira, "giggle")), { sheet: "Mira_2", index: 0, how: "set", via: "Laughing" });
  assert.deepEqual(plain(SW.scene.guessFace(mira, "winking")), { sheet: "Mira_2", index: 7, how: "set", via: "Wink" });
  assert.equal(SW.scene.guessFace(mira, "puzzled").index, 6); assert.equal(SW.scene.guessFace(mira, "cheerful").how, "close");
  assert.equal(SW.scene.stdLabel(mira, "Mira_2", 2), "Smug"); assert.equal(SW.scene.STD.length, 16);
});
test("hints: steps with a hint come from scenes and map markers", () => {
  const s = SW.scene.hintedSteps([SW.scene.parse(SCENE)], [{ kind: "hint", step: 1300 }, { kind: "skip", step: 1600 }]);
  assert.deepEqual([...s].sort(), [1000, 1300]);
});
test("a proposal moment becomes the start of a scene, with the chosen branch opened", () => {
  const st = SW.rw.parse(SW.samples[0].text); st.file = SW.samples[0].file; const code = st.start, n = st.nodes[code];
  const r = SW.rw.run(st, code, { vars: {}, mood: {}, used: {} }); const o = n.options[1];
  const sc = SW.scene.fromProposal(st, code, o, r.lines);
  assert.ok(sc.blocks.length > r.lines.length, "has the next moment's lines too");
  assert.ok(sc.blocks.some(b => b.t === "act" && b.kind === "note" && b.arg.includes(o.text)));
  assert.match(sc.meta.from, /u0-prologue/);
});
