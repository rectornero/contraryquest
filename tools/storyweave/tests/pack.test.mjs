// The real cast from the character packs: node --test tools/storyweave/tests/pack.test.mjs
import test from "node:test"; import assert from "node:assert/strict"; import { load } from "./_mod-load.mjs";
const { SW } = load(["sw-pack.js"]); const P = SW.pack;

test("pack slots match the sheets the real project already uses", () => {
  // from the real project's Actors.json and map events (cast-files-2027-01-01.txt)
  assert.deepEqual({ ...P.spriteOf("Nero"), from: 0 }, { characterName: "PFC_02", characterIndex: 5, from: 0 });
  assert.equal(P.spriteOf("Aria").characterName + "#" + P.spriteOf("Aria").characterIndex, "PFC_03#0");
  assert.equal(P.spriteOf("Zephir").characterName + "#" + P.spriteOf("Zephir").characterIndex, "PFC_03#1");
  assert.equal(P.spriteOf("Charlotte").characterName + "#" + P.spriteOf("Charlotte").characterIndex, "PFC_01#4");
  assert.equal(P.spriteOf("Wilhelm").characterName + "#" + P.spriteOf("Wilhelm").characterIndex, "PFC_02#1");
  assert.equal(P.spriteOf("Marco").characterName + "#" + P.spriteOf("Marco").characterIndex, "PFC_01#3");
  assert.equal(P.spriteOf("Lena").characterIndex, 2, "Lena moved to Warrior f (Hero f is Laura's)");
});

test("18 pack characters, each used once; faces point into the pack's faces folder", () => {
  const cls = Object.values(P.CAST); assert.equal(cls.length, 18); assert.equal(new Set(cls).size, 18);
  cls.forEach(c => assert.ok(P.ORDER.includes(c), c));
  const f = P.faceOf("Nero"); assert.equal(f.sheet, "pack:Popular Fantasy Character Pack/faces/07_thief_m01"); assert.equal(f.index, 0);
  assert.equal(f.moods.happy, "pack:Popular Fantasy Character Pack/faces/07_thief_m01:5");
  assert.equal(f.moods.sad, "pack:Popular Fantasy Character Pack/faces/07_thief_m02:6");
  assert.equal(P.faceOf("Doctor Bram").index, 2); assert.equal(P.faceOf("ribbon keeper ysolde").job, "DF Actor 4");
  assert.equal(P.faceOf("Agata"), null, "no pack portrait for Agata");
  assert.equal(P.spriteOf("Chiara").characterName, "fsm_ex_chara04", "Chiara gave Healer f to Elisebeth");
});
