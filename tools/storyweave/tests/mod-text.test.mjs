// Text sheet model tests: node --test tools/storyweave/tests/mod-text.test.mjs
import test from "node:test"; import assert from "node:assert/strict"; import { load } from "./_mod-load.mjs";
const { SW, files, maps, db, plain } = load(["mod-text-model.js"]); const T = SW.textm;
const all = T.extract(files, maps, db);

test("extracts lines with speakers, choices, names and system words with stable keys", () => {
  const agata = all.find(e => e.kind === "line" && e.who === "Agata"); assert.match(agata.key, /^M002\.E001\.P1\.c\d+$/);
  assert.ok(all.some(e => e.kind === "choice" && e.text === "Five more minutes."));
  assert.ok(all.some(e => e.key === "Items.1.name" && e.text === "Warm Loaf"));
  assert.ok(all.some(e => e.key === "System.terms.messages.victory"));
  assert.ok(all.some(e => e.group === "common"));
  assert.equal(new Set(all.map(e => e.key)).size, all.length, "keys are unique");
});
test("checks: codes, length, glossary, changed text", () => {
  const e = { key: "k", kind: "line", face: "F", text: "Hello \\N[1]! \\C[2]Bread\\C[0]?", h: T.hash("Hello \\N[1]! \\C[2]Bread\\C[0]?") };
  assert.deepEqual(plain(T.issues(e, null).map(x => x.k)), ["todo"]);
  assert.ok(T.issues(e, { text: "Ciao! \\C[2]Pane\\C[0]?", h: e.h }).some(x => x.k === "codes"));
  assert.ok(!T.issues(e, { text: "Ciao \\N[1]! \\C[2]Pane\\C[0]?", h: e.h }).length);
  assert.ok(T.issues(e, { text: "Ciao \\N[1]! \\C[2]Pane\\C[0]? " + "molto ".repeat(12), h: e.h }).some(x => x.k === "long"));
  assert.ok(T.issues(e, { text: "a\nb\nc\nd\ne \\N[1]\\C[2]\\C[0]", h: e.h }).some(x => x.text.includes("5 lines")));
  assert.ok(T.issues(e, { text: "Ciao \\N[1]! \\C[2]Pane\\C[0]?", h: "old" }).some(x => x.k === "changed"));
  assert.ok(T.issues({ key: "g", kind: "line", text: "Fourleaves is quiet.", h: "x" }, { text: "Il villaggio è tranquillo.", h: "x" }, { glossary: [{ term: "Fourleaves", translation: "Quadrifoglio" }] }).some(x => x.k === "glossary"));
});
test("CSV out and back in", () => {
  const trs = { [all[1].key]: { text: "Il pane, \"caldo\"\nancora", h: all[1].h, status: "draft" } };
  const csv = T.toCSV(all, trs, "Italiano"), rows = T.parseCSV(csv);
  assert.equal(rows.length, all.length + 1); assert.equal(rows[2][4], "Il pane, \"caldo\"\nancora");
  const back = {}; const r = T.fromCSV(csv, all, back); assert.equal(r.changed, 1); assert.equal(back[all[1].key].text, trs[all[1].key].text);
});
test("fixing the game text rewrites the message lines", () => {
  const e = all.find(x => x.kind === "line" && x.who === "Agata" && x.mapId === 2);
  const list = files.maps[2].events[1].pages[0].list, out = T.applySource(list, e, "Up.\nNow.\nPlease.");
  const lines = []; for (let j = e.cmd + 1; out[j] && out[j].code === 401; j++) lines.push(out[j].parameters[0]);
  assert.deepEqual(lines, ["Up.", "Now.", "Please."]); assert.equal(list[e.cmd + 1].parameters[0] !== "Up.", true, "the original list is untouched");
  const ch = all.find(x => x.kind === "choice" && x.text === "Five more minutes."), out2 = T.applySource(files.maps[2].events[1].pages[0].list, ch, "Ten more minutes.");
  assert.equal(out2[ch.cmd].parameters[0][ch.option], "Ten more minutes."); assert.ok(out2.some(c => c.code === 402 && c.parameters[1] === "Ten more minutes."));
});
