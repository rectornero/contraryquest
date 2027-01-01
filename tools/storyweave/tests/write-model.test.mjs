// Write model tests: node --test tools/storyweave/tests/write-model.test.mjs
import test from "node:test"; import assert from "node:assert/strict"; import { load } from "./_mod-load.mjs";
const { SW, files, plain } = load(["sw-write-model.js"]); const W = SW.wtext;

test("the sample episode reads into scenes with headers, lines, a choice with lanes, a fight and a go", () => {
  const ep = W.parse(W.SAMPLE);
  assert.equal(ep.title, "Prologue");
  assert.deepEqual(plain(ep.scenes.map(s => s.name)), ["Agata wakes Nero", "The bread morning", "Marco's bridge", "The fallen oak", "Marco owes you", "The long way"]);
  const sc = ep.scenes[2];
  assert.equal(sc.place, "Riverside, by the bridge"); assert.equal(sc.time, "afternoon"); assert.deepEqual(plain(sc.who), ["Nero", "Agata", "Marco"]);
  assert.deepEqual(plain(sc.body.map(b => b.t)), ["act", "say", "say", "say", "choice", "note"]);
  assert.equal(sc.body[1].who, "Marco"); assert.equal(sc.body[1].mood, "cheerful"); assert.equal(sc.body[1].text, "Planks! Easy. You hold, I hammer.");
  const ch = sc.body[4]; assert.equal(ch.q, "What does Nero do?"); assert.equal(ch.options.length, 2);
  assert.deepEqual(plain(ch.options[0].body.map(b => b.t)), ["act", "fight", "say"]);
  const f = ch.options[0].body[1]; assert.equal(f.foe, "Reed crab"); assert.equal(f.count, 3); assert.equal(f.feel, "hard but fair"); assert.equal(f.once, true);
  assert.equal(ch.options[1].body[1].t, "go"); assert.equal(ch.options[1].body[1].to, "The fallen oak");
  assert.equal(ep.scenes[1].body.find(b => b.t === "say" && b.who === "Nero").draft, true);
});

test("saving and reading again gives the same story (round trip)", () => {
  const a = W.parse(W.SAMPLE), text = W.serialize(a), b = W.parse(text);
  const strip = ep => JSON.parse(JSON.stringify(ep, (k, v) => k === "id" ? undefined : v));
  assert.deepEqual(strip(b), strip(a));
  assert.equal(W.serialize(b), text, "stable text");
  assert.match(text, /^EPISODE: Prologue\n\nSCENE: Agata wakes Nero\nPLACE: Fourleaves Square, Nero's house/);
  assert.match(text, /\nCHOICE: What does Nero do\?\n  A\) Help Marco hammer\n     \[The hammering/);
});

test("the plain-text template from the plan reads as written (also ? choices and nested choices)", () => {
  const ep = W.parse(["SCENE: X", "PLACE: Riverside", "MUSIC: Riverside Breeze        (leave out: the map's own music)", "",
    "Plain prose without brackets.", "? Which way?", "  A) Left", "     CHOICE: Sure?", "       A) Yes", "          Marco: Good.", "       B) No", "  B) Right", "     GO: Y", "Agata: After the choice."].join("\n"));
  const sc = ep.scenes[0]; assert.equal(sc.music, "Riverside Breeze");
  assert.deepEqual(plain(sc.body.map(b => b.t)), ["act", "choice", "say"]);
  const inner = sc.body[1].options[0].body[0]; assert.equal(inner.t, "choice"); assert.equal(inner.options.length, 2); assert.equal(inner.options[0].body[0].who, "Marco");
  assert.equal(sc.body[1].options[1].body[0].to, "Y");
  const again = W.parse(W.serialize(ep)); assert.equal(again.scenes[0].body[1].options[0].body[0].options[0].body[0].text, "Good.");
});

test("a typed line turns into a bubble, a choice or a chip only at the start of a line", () => {
  assert.deepEqual(plain(W.typed("Marco: Planks!")), { t: "say", who: "Marco", mood: "", text: "Planks!" });
  assert.deepEqual(plain(W.typed("Marco (cheerful): ")), { t: "say", who: "Marco", mood: "cheerful", text: "" });
  assert.equal(W.typed("Then Marco: said", ["Marco"]), null, "a name inside a line is just a word");
  assert.equal(W.typed("Old Pino: hi", ["Old Pino"]).who, "Old Pino");
  assert.equal(W.typed("marco: lower case is prose"), null);
  assert.equal(W.typed("Note to self that this is prose: maybe"), null, "four words before the colon stay prose");
  assert.deepEqual(plain(W.typed("? What now")), { t: "choice", q: "What now" });
  assert.deepEqual(plain(W.typed("fight: Reed crab x2")), { t: "fight", rest: "Reed crab x2" });
  assert.deepEqual(plain(W.typed("go: The fallen oak")), { t: "go", rest: "The fallen oak" });
});

test("checks name unknown speakers with a guess, missing places, music, scenes, foes and items", () => {
  const ep = W.parse(["SCENE: A", "PLACE: Riversid, by the bridge", "MUSIC: Riverside Breez", "", "Marko (happy): Hi!", "Marco: ...", "FIGHT: Reed crabs x3", "GIVE: Warm Lof", "GO: Nowhere", "CHOICE: Only one?", "  A) Yes"].join("\n"));
  const n = W.check(ep, { cast: ["Marco", "Agata", "Nero"], maps: ["Riverside", "Fourleaves Square"], music: ["Riverside Breeze"], foes: ["Reed crab"], items: ["Warm Loaf"] });
  const by = k => n.filter(x => x.kind === k);
  assert.equal(by("name")[0].fix, "Marco"); assert.match(by("name")[0].text, /did you mean Marco/);
  assert.equal(by("place")[0].fix, "Riverside"); assert.equal(by("music")[0].fix, "Riverside Breeze");
  assert.equal(by("fight").length, 0, "plural foe names are fine");
  assert.equal(by("item")[0].fix, "Warm Loaf"); assert.equal(by("go").length, 1); assert.equal(by("choice").length, 1); assert.equal(by("draft").length, 1);
});

test("the demo game knows the sample's people, places and items", () => {
  const ep = W.parse(W.SAMPLE);
  const ctx = { cast: files.Actors.filter(Boolean).map(a => a.name).concat(["Lena", "Marco"]), maps: Object.values(files.maps).length ? files.MapInfos.filter(Boolean).map(m => m.name) : [], items: files.Items.filter(Boolean).map(i => i.name) };
  const n = W.check(ep, ctx).filter(x => x.kind === "item");
  assert.equal(n.length, 0, JSON.stringify(n));
});

test("steps play a scene like the game: a choice waits for a pick, go ends it", () => {
  const sc = W.parse(W.SAMPLE).scenes[2];
  assert.equal(W.steps(sc).at(-1).t, "choice");
  const ch = sc.body[4], a = W.steps(sc, { [ch.id]: 0 }), b = W.steps(sc, { [ch.id]: 1 });
  assert.ok(a.some(x => x.t === "fight")); assert.equal(b.at(-1).t, "go");
  assert.deepEqual(plain(W.cast(sc)), ["Nero", "Agata", "Marco"]);
  assert.equal(W.stats(sc).choices, 1);
});

test("STORYLINE names the thread a scene sits on, and survives a save", () => {
  const ep = W.parse("SCENE: Helps Marco\nAFTER: Marco's bridge\nSTORYLINE: Marco — help him or not; he remembers\nPLACE: Riverside\n\nMarco: Thanks.\n");
  assert.equal(ep.scenes[0].storyline, "Marco — help him or not; he remembers");
  assert.match(W.serialize(ep), /AFTER: Marco's bridge\nSTORYLINE: Marco — help him or not; he remembers\nPLACE: Riverside/);
});

test("GO: a place moves the scene on; GO: a scene ends it", () => {
  
  const ep = W.parse("SCENE: A\nPLACE: Square\n\n[Walk.]\nGO: Riverside, by the bridge\nNero: Here.\nGO: B\n\nSCENE: B\nPLACE: Riverside\n\nLena: Hi.\n", { cast: ["Nero", "Lena"] });
  const a = ep.scenes[0], names = ep.scenes.map(s => s.name);
  const st = W.steps(a, {}, names).map(b => b.t);
  assert.deepEqual(plain(st), ["act", "go", "say", "go"]);
  const notes = W.check(ep, { cast: ["Nero", "Lena"], maps: ["Square", "Riverside"] }).filter(n => n.kind === "go");
  assert.equal(notes.length, 0);
  const bad = W.check(W.parse("SCENE: A\nPLACE: Square\n\nGO: Nowhere\n"), { maps: ["Square"] }).filter(n => n.kind === "go");
  assert.equal(bad.length, 1);
});
