// TZERØ Art Desk · data tests (run: node --test tools/artdesk/tests/). No browser needed.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const dir = new URL("../js/", import.meta.url);
const ctx = { console }; ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ["ad-color.js", "ad-raster.js", "ad-hair.js", "ad-sprite.js", "ad-face.js", "ad-cast.js", "ad-guides.js"])
  vm.runInContext(readFileSync(new URL(f, dir), "utf8"), ctx, { filename: f });
const AD = ctx.AD;
const opaque = (rgba, w, x0, y0, cw, ch) => { let n = 0; for (let y = y0; y < y0 + ch; y++) for (let x = x0; x < x0 + cw; x++) if (rgba[(y * w + x) * 4 + 3]) n++; return n; };

test("ramps keep the picked colour and step from dark to light", () => {
  for (const hex of ["#4F7A3A", "#F6D2B4", "#2B2530", "#E6E8EC", "#B03A2E"]) {
    const r = AD.color.ramp(hex);
    assert.equal(r.length, 4); assert.equal(r[2], hex.toUpperCase());
    const L = r.map(h => AD.color.lightness(h));
    assert.ok(L[0] < L[1] && L[1] < L[2] && L[2] <= L[3] + 1e-9, `${hex}: ${L.map(v => v.toFixed(2))}`);
    r.forEach(h => assert.match(h, /^#[0-9A-F]{6}$/));
  }
});
test("shadows lean cool and lights lean warm", () => {
  const r = AD.color.ramp("#4F7A3A"), h = r.map(x => AD.color.hexToOklch(x).h);
  assert.ok(h[0] > h[2], "deep shadow hue turns toward blue-violet");
});
test("suggested colours and readability notes", () => {
  assert.equal(AD.color.harmonies("#3D6FA8").length, 5);
  assert.ok(AD.color.SETS.length >= 8);
  const notes = AD.color.readability({ skin: "#C18557", hair: "#B07A3E", clothA: "#3D4F9A", clothB: "#E8DFC8" });
  assert.ok(notes.some(n => n.pair.join() === "skin,hair"));
  assert.equal(AD.color.readability({ skin: "#F6D2B4", hair: "#2B2530", clothA: "#3D4F9A", clothB: "#E8DFC8" }).length, 0);
});
test("walk sheet is MV size with every frame drawn inside its cell", () => {
  const img = AD.sprite.renderWalk({}, {});
  assert.equal(img.length, 144 * 192 * 4);
  for (let d = 0; d < 4; d++) for (let f = 0; f < 3; f++) {
    const n = opaque(img, 144, f * 48, d * 48, 48, 48);
    assert.ok(n > 350 && n < 1400, `frame ${d},${f} has ${n} pixels`);
    assert.equal(opaque(img, 144, f * 48, d * 48 + 47, 48, 1), 0, "bottom row stays free");
  }
});
test("right-facing frames mirror the left-facing ones", () => {
  const L = AD.sprite.renderFrame({}, 1, 1), R = AD.sprite.renderFrame({}, 2, 1);
  for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) assert.equal(L.mat[y * 48 + x], R.mat[y * 48 + 47 - x]);
});
test("walk frames differ: the character steps", () => {
  const a = AD.sprite.renderFrame({}, 0, 0), b = AD.sprite.renderFrame({}, 0, 1);
  let diff = 0; for (let i = 0; i < a.mat.length; i++) if (a.mat[i] !== b.mat[i]) diff++;
  assert.ok(diff > 20);
});
test("every template option renders in every direction", () => {
  const cat = AD.sprite.catalog();
  for (const [k, v] of Object.entries(cat)) for (const id of Object.keys(v.items)) for (let d = 0; d < 4; d++) {
    const P = AD.sprite.renderFrame({ [k]: id, cape: true, scarf: true, backpack: true, glasses: true }, d, 0);
    assert.ok(P.mat.some(m => m), `${k}=${id} dir ${d}`);
  }
});
test("Roll is repeatable and respects locks", () => {
  const a = AD.sprite.roll(99), b = AD.sprite.roll(99);
  assert.deepEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)));
  const base = { params: { hair: "bun" }, colors: { skin: "#123456" } };
  for (let s = 1; s < 20; s++) { const r = AD.sprite.roll(s, { hair: true, colors: true }, base); assert.equal(r.params.hair, "bun"); assert.equal(r.colors.skin, "#123456"); }
});
test("faces: 16 moods, each different, mood words map to faces", () => {
  const M = AD.face.MOODS; assert.equal(M.length, 16);
  assert.deepEqual([...M.slice(0, 8).map(m => m.id)], ["neutral", "happy", "sad", "angry", "surprised", "worried", "thinking", "shy"]);
  assert.equal(new Set(M.map(m => m.id)).size, 16);
  for (const m of M) { assert.ok(m.how && m.how.length > 20, m.id + " has drawing notes"); assert.ok(m.words.length >= 3, m.id + " has words"); }
  const grid = AD.face.renderFaceGrid({}, {});
  assert.equal(grid.length, AD.face.GRID_W * AD.face.GRID_H * 4); assert.deepEqual([AD.face.GRID_W, AD.face.GRID_H], [288, 288]);
  const key = f => f.mat.join() + "|" + [...f.sh].join(), seen = new Set();
  const neutral = AD.face.renderFace({}, "neutral");
  for (const m of M) {
    const f = AD.face.renderFace({}, m.id); seen.add(key(f));
    if (m.id !== "neutral") { let d = 0; for (let i = 0; i < f.mat.length; i++) if (f.mat[i] !== neutral.mat[i] || f.sh[i] !== neutral.sh[i]) d++; assert.ok(d > 4, m.id); }
  }
  assert.equal(seen.size, 16, "no two moods draw the same face");
  assert.equal(AD.face.moodIndex("nervous"), 5); assert.equal(AD.face.moodIndex("Happy"), 1); assert.equal(AD.face.moodIndex("blushing"), 7); assert.equal(AD.face.moodIndex("???"), 0);
  assert.equal(M[AD.face.moodIndex("crying")].id, "cry"); assert.equal(M[AD.face.moodIndex("smug")].id, "smug"); assert.equal(M[AD.face.moodIndex("cheeky")].id, "wink");
  const h = AD.face.moodFace("happy"); assert.equal(h.sheet, 0); assert.equal(h.index, 1);
  const w = AD.face.moodFace("wink"); assert.equal(w.sheet, 1); assert.equal(w.index, 7);
});
test("expression overrides change one character's mood only", () => {
  const a = AD.cast.create("A"), b = AD.cast.create("B");
  const before = AD.cast.faceSheet(a, 0).data.slice();
  a.expr.happy = Object.assign(AD.face.exprFor("happy"), { closed: null, mouth: "grin", sparkle: true });
  const after = AD.cast.faceSheet(a, 0).data; let d = 0; for (let i = 0; i < after.length; i++) if (after[i] !== before[i]) d++;
  assert.ok(d > 20, "happy face changed");
  let elsewhere = 0; // mood 2 (sad) cell must not change
  for (let y = 0; y < 144; y++) for (let x = 288; x < 432; x++) { const i = (y * 576 + x) * 4; if (after[i + 3] !== before[i + 3] || after[i] !== before[i]) elsewhere++; }
  assert.equal(elsewhere, 0);
  assert.deepEqual([...AD.cast.faceSheet(b, 0).data], [...before]);
  const back = AD.cast.deserialize(AD.cast.serialize([a]))[0];
  assert.equal(back.expr.happy.mouth, "grin"); assert.equal(back.expr.happy.closed, null);
  assert.deepEqual([...AD.cast.faceSheet(back, 0).data], [...after]);
  const p2 = AD.cast.faceSheet(a, 1); assert.deepEqual([p2.w, p2.h], [576, 288]); assert.ok(opaque(p2.data, 576, 0, 0, 576, 288) > 1000);
});
test("old cast files (8 faces) still open", () => {
  const c = AD.cast.create("Old"), file = JSON.parse(AD.cast.serialize([c]));
  file.v = 1; delete file.cast[0].expr;
  const t = new Uint8ClampedArray(288 * 144 * 4); t[(10 * 288 + 20) * 4] = 200; t[(10 * 288 + 20) * 4 + 3] = 255;
  file.cast[0].face = AD.raster.packRle(t);
  const back = AD.cast.deserialize(JSON.stringify(file))[0];
  assert.equal(back.touch.face.length, 288 * 288 * 4); assert.equal(back.touch.face[(10 * 288 + 20) * 4], 200);
});
test("drawing board expression templates", () => {
  const T = AD.guides.TEMPLATES;
  assert.equal(T.expr.opts.mood.length, 16); assert.ok(T.expr.tips({ layout: "one face", mood: "Crying" })[0].startsWith("Crying"));
  assert.deepEqual({ ...AD.guides.place("facesheet", { w: 576, h: 288 }) }, { x: 288, y: 0, size: 288 });
});
test("touch-ups: colour, erase, restore, and they survive a template change", () => {
  const c = AD.cast.create("Test"), t = c.touch.walk, i = (10 * 144 + 70) * 4;
  t[i] = 255; t[i + 1] = 0; t[i + 2] = 0; t[i + 3] = 255;
  let img = AD.cast.compose(c, "walk"); assert.deepEqual([...img.subarray(i, i + 4)], [255, 0, 0, 255]);
  c.params.hair = "long"; img = AD.cast.compose(c, "walk"); assert.deepEqual([...img.subarray(i, i + 4)], [255, 0, 0, 255]);
  const j = (30 * 144 + 72) * 4; assert.ok(img[j + 3]); t[j + 3] = AD.cast.ERASE; assert.equal(AD.cast.compose(c, "walk")[j + 3], 0);
});
test("cast files round-trip with touch-ups", () => {
  const c = AD.cast.create("Agata", AD.sprite.roll(5)); c.touch.face[400] = 9; c.touch.face[403] = 255;
  const back = AD.cast.deserialize(AD.cast.serialize([c]));
  assert.equal(back[0].name, "Agata"); assert.equal(back[0].params.hair, c.params.hair);
  assert.deepEqual([...back[0].touch.face], [...c.touch.face]);
  assert.throws(() => AD.cast.deserialize('{"app":"other"}'));
});
test("MV sheet sizes and names", () => {
  const a = AD.cast.create("A"), b = AD.cast.create("B");
  assert.deepEqual([AD.cast.walkSheet(a).w, AD.cast.walkSheet(a).h], [144, 192]);
  const f = AD.cast.faceSheet(a); assert.deepEqual([f.w, f.h, f.data.length], [576, 288, 576 * 288 * 4]);
  const w8 = AD.cast.eightSheet([{ ch: a }, null, { ch: b }], "walk"); assert.deepEqual([w8.w, w8.h], [576, 384]);
  assert.ok(opaque(w8.data, 576, 0, 0, 144, 192) > 0); assert.equal(opaque(w8.data, 576, 144, 0, 144, 192), 0);
  const f8 = AD.cast.eightSheet([{ ch: a, mood: "happy" }], "face"); assert.deepEqual([f8.w, f8.h], [576, 288]);
  assert.equal(AD.cast.safeName('Old "Ma" Agata?'), "Old_Ma_Agata");
  assert.throws(() => AD.cast.importWalk(a, new Uint8ClampedArray(100 * 100 * 4), 100, 100), /144 x 192/);
});
test("importing an 8-character sheet takes the chosen slot", () => {
  const src = new Uint8ClampedArray(576 * 384 * 4); const p = ((192 + 5) * 576 + 144 + 7) * 4; src[p] = 10; src[p + 3] = 255;
  const c = AD.cast.create("X"); AD.cast.importWalk(c, src, 576, 384, 5);
  const t = c.touch.walk, q = (5 * 144 + 7) * 4; assert.equal(t[q], 10); assert.equal(t[q + 3], 255); assert.equal(t[3], AD.cast.ERASE);
});
test("figure proportions run top to bottom for every head count", () => {
  for (const n of AD.guides.TEMPLATES.figure.opts.heads) {
    const F = AD.guides.figure(n), seq = [0, F.chin, F.shoulders, F.waist, F.crotch, F.knees, F.feet];
    for (let i = 1; i < seq.length; i++) assert.ok(seq[i] > seq[i - 1], `${n} heads: ${seq}`);
  }
  const p = AD.guides.place("sprite", { w: 144, h: 192 }); assert.deepEqual([p.x, p.y, p.size], [72, 0, 192]);
});
