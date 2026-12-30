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
test("face sheet: 8 moods, each different, mood words map to faces", () => {
  assert.equal(AD.face.MOODS.length, 8);
  const grid = AD.face.renderFaceGrid({}, {});
  assert.equal(grid.length, 288 * 144 * 4);
  const neutral = AD.face.renderFace({}, "neutral");
  for (const m of AD.face.MOODS.slice(1)) { const f = AD.face.renderFace({}, m.id); let d = 0; for (let i = 0; i < f.mat.length; i++) if (f.mat[i] !== neutral.mat[i] || f.sh[i] !== neutral.sh[i]) d++; assert.ok(d > 4, m.id); }
  assert.equal(AD.face.moodIndex("nervous"), 5); assert.equal(AD.face.moodIndex("Happy"), 1); assert.equal(AD.face.moodIndex("blushing"), 7); assert.equal(AD.face.moodIndex("???"), 0);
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
