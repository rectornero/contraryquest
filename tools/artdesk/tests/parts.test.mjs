// TZERØ Art Desk · Parts doll tests (run: node --test tools/artdesk/tests/). No browser needed.
// The shapes here are plain test boxes, not character art.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const dir = new URL("../js/", import.meta.url);
const ctx = { console }; ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ["ad-color.js", "ad-raster.js", "ad-hair.js", "ad-sprite.js", "ad-face.js", "ad-cast.js", "ad-parts.js"])
  vm.runInContext(readFileSync(new URL(f, dir), "utf8"), ctx, { filename: f });
const AD = ctx.AD, P = AD.parts, M = AD.raster.M;
const { FW, FH, SW, SH } = P;
const idx = (row, col, x, y) => (row * FH + y) * SW + col * FW + x;
function box(part, row, col, x0, y0, x1, y1, m, s = 2) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) P.setPixel(part, row, col, x, y, m, s); part.own[P.fi(row, col)] = true; }
const alpha = (img, row, col, x, y) => img.data[((row * FH + y) * SW + col * FW + x) * 4 + 3];

test("sheet is 144 x 288: 3 x 4 frames of 48 x 72, which MV reads from a $ sheet", () => {
  assert.equal(SW, 144); assert.equal(SH, 288); assert.equal(FW * 3, SW); assert.equal(FH * 4, SH);
  const kit = P.createKit();
  const img = P.renderDoll(kit.dolls[0], kit);
  assert.equal(img.w, 144); assert.equal(img.h, 288); assert.equal(img.data.length, 144 * 288 * 4);
});

test("a new kit holds an empty base body and draws nothing by itself", () => {
  const kit = P.createKit();
  assert.equal(kit.parts.length, 1); assert.equal(kit.parts[0].layer, "body");
  assert.equal(P.drawnCount(kit.parts[0]), 0);
  assert.ok(kit.parts[0].mat.every(v => v === 0));
  const img = P.renderDoll(kit.dolls[0], kit);
  for (let i = 3; i < img.data.length; i += 4) assert.equal(img.data[i], 0);
});

test("step frames copy the standing frame with the walk bob; drawn frames win", () => {
  const kit = P.createKit(), p = P.createPart("t", "top");
  box(p, 0, 1, 20, 30, 27, 40, M.A);
  const r = P.resolve(p, kit);
  assert.equal(P.frameSource(p, 0, 0), "step"); assert.equal(P.frameSource(p, 0, 2), "step");
  const dip = kit.bob.torso[0];
  assert.equal(r.mat[idx(0, 0, 20, 30 + dip)], M.A);
  assert.equal(r.mat[idx(0, 0, 20, 29 + dip)], 0);
  box(p, 0, 0, 5, 5, 6, 6, M.B);
  const r2 = P.resolve(p, kit);
  assert.equal(P.frameSource(p, 0, 0), "drawn");
  assert.equal(r2.mat[idx(0, 0, 5, 5)], M.B); assert.equal(r2.mat[idx(0, 0, 20, 31)], 0);
});

test("legs are not moved by the bob, head and torso are", () => {
  const kit = P.createKit(), legs = P.createPart("l", "legs"), hat = P.createPart("h", "hat");
  box(legs, 0, 1, 20, 60, 21, 69, M.B); box(hat, 0, 1, 18, 4, 29, 8, M.C);
  const rl = P.resolve(legs, kit), rh = P.resolve(hat, kit);
  assert.equal(rl.mat[idx(0, 0, 20, 60)], M.B);
  assert.equal(rh.mat[idx(0, 0, 18, 4 + kit.bob.head[0])], M.C);
});

test("right-facing frames mirror the left-facing ones until drawn", () => {
  const kit = P.createKit(), p = P.createPart("t", "top");
  box(p, 1, 1, 10, 20, 12, 22, M.A);
  const r = P.resolve(p, kit);
  assert.equal(P.frameSource(p, 2, 1), "mirror"); assert.equal(P.frameSource(p, 2, 0), "mirror");
  for (let y = 20; y <= 22; y++) for (let x = 10; x <= 12; x++) assert.equal(r.mat[idx(2, 1, FW - 1 - x, y)], M.A);
  // mirrored step frame comes from the left step frame (itself from standing)
  assert.equal(r.mat[idx(2, 0, FW - 1 - 10, 20 + kit.bob.torso[0])], M.A);
  p.mirrorRight = false; p.rev++;
  assert.equal(P.frameSource(p, 2, 1), "empty");
});

test("a right row with its own standing frame takes its steps from it", () => {
  const kit = P.createKit(), p = P.createPart("t", "top");
  box(p, 1, 1, 10, 20, 12, 22, M.A); box(p, 2, 1, 30, 20, 31, 21, M.B);
  assert.equal(P.frameSource(p, 2, 0), "step");
  assert.equal(P.resolve(p, kit).mat[idx(2, 0, 30, 20 + kit.bob.torso[0])], M.B);
});

test("drawing on an auto frame adopts what it showed; Back to auto gives it up", () => {
  const kit = P.createKit(), p = P.createPart("t", "top");
  box(p, 0, 1, 20, 30, 27, 40, M.A);
  assert.ok(P.adopt(p, kit, 0, 0));
  assert.equal(P.frameSource(p, 0, 0), "drawn");
  assert.equal(p.mat[idx(0, 0, 20, 30 + kit.bob.torso[0])], M.A);
  assert.equal(P.adopt(p, kit, 0, 0), false);
  P.release(p, 0, 0);
  assert.equal(P.frameSource(p, 0, 0), "step");
  assert.equal(p.mat[idx(0, 0, 20, 31)], 0);
});

test("layers stack in order; capes go over the body and held items behind it when facing up", () => {
  const kit = P.createKit(), body = kit.parts[0], cape = P.createPart("c", "back"), prop = P.createPart("p", "prop");
  for (const row of [0, 3]) { box(body, row, 1, 16, 20, 31, 60, M.SKIN); box(cape, row, 1, 14, 24, 33, 50, M.A); box(prop, row, 1, 24, 30, 26, 40, M.METAL); }
  kit.parts.push(cape, prop);
  const d = kit.dolls[0]; d.pick.back = cape.id; d.pick.prop = prop.id;
  const S = P.stack(P.dollParts(d, kit), kit);
  assert.equal(S.mat[idx(0, 1, 20, 30)], M.SKIN, "facing down the body covers the cape");
  assert.equal(S.mat[idx(0, 1, 25, 35)], M.METAL, "facing down the item is in front");
  assert.equal(S.mat[idx(3, 1, 20, 30)], M.A, "facing up the cape covers the body");
  assert.equal(S.mat[idx(3, 1, 25, 35)], M.A, "facing up the item is behind");
  cape.upFront = false; cape.rev++;
  assert.equal(P.stack(P.dollParts(d, kit), kit).mat[idx(3, 1, 20, 30)], M.SKIN);
});

test("one part recolours for every doll", () => {
  const kit = P.createKit(), p = kit.parts[0];
  box(p, 0, 1, 20, 20, 27, 40, M.A);
  const a = P.createDoll("a", kit), b = P.createDoll("b", kit);
  a.colors.clothA = "#B03A2E"; b.colors.clothA = "#3D6FA8";
  const ia = P.renderDoll(a, kit), ib = P.renderDoll(b, kit), o = ((0 * FH + 30) * SW + FW + 22) * 4;
  assert.deepEqual([...ia.data.slice(o, o + 3)], [...AD.color.hexToRgb("#B03A2E")]);
  assert.deepEqual([...ib.data.slice(o, o + 3)], [...AD.color.hexToRgb("#3D6FA8")]);
});

test("outline never leaks into the next frame", () => {
  const kit = P.createKit(), p = kit.parts[0];
  box(p, 0, 1, 0, 10, 47, 20, M.A);
  const d = kit.dolls[0]; d.outline = "dark";
  const img = P.renderDoll(d, kit);
  assert.equal(alpha(img, 0, 0, 47, 15) > 0, true, "step A is a shifted copy, drawn itself");
  const solo = P.createPart("s", "top"); solo.autoSteps = false; solo.mirrorRight = false;
  box(solo, 0, 1, 0, 10, 47, 20, M.A);
  const k2 = P.createKit(); k2.parts = [solo]; const d2 = P.createDoll("x"); d2.pick.top = solo.id; d2.outline = "dark";
  const i2 = P.renderDoll(d2, k2);
  for (let y = 0; y < FH; y++) { assert.equal(alpha(i2, 0, 0, 47, y), 0); assert.equal(alpha(i2, 0, 2, 0, y), 0); }
});

test("8-slot sheet is 576 x 576 (frames of 48 x 72)", () => {
  const kit = P.createKit();
  const img = P.eightSheet([kit.dolls[0], null, kit.dolls[0]], kit);
  assert.equal(img.w, 576); assert.equal(img.h, 576); assert.equal(img.data.length, 576 * 576 * 4);
});

test("a part PNG exported in the drawing colours comes back as the same slots", () => {
  const kit = P.createKit(), p = P.createPart("t", "top");
  box(p, 0, 1, 10, 10, 20, 20, M.A, 2); box(p, 0, 1, 11, 11, 12, 12, M.A, 0); box(p, 1, 1, 5, 5, 8, 8, M.HAIR, 3); box(p, 3, 1, 30, 30, 31, 31, M.DARK, 0);
  p.autoSteps = false; p.mirrorRight = false;
  const png = P.renderPart(p, kit);
  const q = P.createPart("back", "top");
  const r = P.importPart(q, png.data, png.w, png.h, kit.preview);
  assert.equal(r.snapped, 0);
  for (let i = 0; i < p.mat.length; i++) { assert.equal(q.mat[i], p.mat[i], "slot at " + i); if (p.mat[i]) assert.equal(q.sh[i], p.sh[i]); }
  assert.deepEqual([...q.own], [...p.own]);
  assert.throws(() => P.importPart(q, new Uint8ClampedArray(144 * 192 * 4), 144, 192, kit.preview), /144 x 288/);
});

test("kit files keep every pixel, frame flag and doll", () => {
  const kit = P.createKit(), p = kit.parts[0];
  box(p, 0, 1, 3, 3, 40, 60, M.SKIN, 1); box(p, 2, 2, 7, 7, 9, 9, M.METAL, 3);
  const h = P.createPart("Hat 1", "hat"); box(h, 0, 1, 10, 2, 30, 6, M.C); h.upFront = true; kit.parts.push(h);
  kit.dolls[0].pick.hat = h.id; kit.dolls[0].colors.hair = "#D87FA0"; kit.dolls[0].outline = "colour"; kit.bob.head = [2, 0, 2];
  const back = P.deserialize(P.serialize(kit));
  assert.equal(back.parts.length, 2);
  for (let i = 0; i < p.mat.length; i++) { assert.equal(back.parts[0].mat[i], p.mat[i]); assert.equal(back.parts[0].sh[i], p.mat[i] ? p.sh[i] : 0); }
  assert.deepEqual([...back.parts[0].own], [...p.own]);
  assert.equal(back.parts[1].upFront, true);
  assert.equal(back.dolls[0].pick.hat, h.id); assert.equal(back.dolls[0].colors.hair, "#D87FA0"); assert.equal(back.dolls[0].outline, "colour");
  assert.deepEqual([...back.bob.head], [2, 0, 2]);
  assert.throws(() => P.deserialize("{}"), /not an Art Desk parts kit/);
  assert.throws(() => P.deserialize(JSON.stringify({ app: "tzero-artdesk-parts", parts: [], frame: { w: 48, h: 48 } })), /48 x 48/);
});

test("proportion guides fit a 64 px person under a 74 px door", () => {
  const g = P.guides(3.5), top = g.find(x => x.label === "top of head").y, ground = g.find(x => x.label === "ground").y;
  assert.equal(ground, FH - 1, "feet on the bottom row, like MV sprites");
  assert.equal(ground - top, 64); assert.ok(ground < FH);
  const chin = g.find(x => x.label === "chin").y;
  assert.ok(Math.abs((chin - top) - 64 / 3.5) <= 1);
  for (let i = 1; i < g.length; i++) assert.ok(g[i].y > g[i - 1].y);
});

test("body stretch row map is CQ_MapLook's: head rows kept, the rest spread", () => {
  const map = P.rowMap(48, 31, 11);
  assert.equal(map.length, 59);
  for (let r = 0; r < 31; r++) assert.equal(map[r], r);
  assert.equal(map[58], 47);
  for (let i = 1; i < map.length; i++) assert.ok(map[i] >= map[i - 1]);
  const g = P.guides("stretch", { head: 31, extra: 11 });
  assert.equal(g.find(x => x.label === "ground").y, FH - 1);
  assert.equal(g.find(x => x.label === "top of head").y, 13 + 5);
  for (let i = 1; i < g.length; i++) assert.ok(g[i].y > g[i - 1].y);
});

test("generator-style part: key regions become slots, frames get the stretch (synthetic test picture)", () => {
  const main = { w: 144, h: 192, data: new Uint8ClampedArray(144 * 192 * 4) }, key = { w: 144, h: 192, data: new Uint8ClampedArray(144 * 192 * 4) };
  const put = (img, x, y, rgb) => { const i = (y * 144 + x) * 4; img.data[i] = rgb[0]; img.data[i + 1] = rgb[1]; img.data[i + 2] = rgb[2]; img.data[i + 3] = 255; };
  for (let row = 0; row < 4; row++) for (let col = 0; col < 3; col++) for (let y = 5; y < 48; y++) for (let x = 18; x < 30; x++) {
    const X = col * 48 + x, Y = row * 48 + y;
    if (y < 29) { put(main, X, Y, y < 10 ? [251, 220, 200] : [249, 193, 157]); put(key, X, Y, [249, 193, 157]); }
    else if (x === 18) { put(main, X, Y, [0, 0, 0]); put(key, X, Y, [255, 255, 255]); }
    else { put(main, X, Y, y > 44 ? [40, 40, 70] : [80, 80, 120]); put(key, X, Y, [174, 134, 130]); }
  }
  assert.deepEqual({ ...P.generatorInfo("TV_Clothing1_p24.png") }, { kind: "Clothing1", num: "24", key: false, layer: "top" });
  assert.equal(P.generatorInfo("TV_Body_p01_c.png").key, true);
  const p = P.createPart("g", "body");
  const r = P.importGenerator(p, main, key, { head: 31, extra: 11 });
  assert.equal(r.regions, 2);
  assert.equal(P.drawnCount(p), 12);
  const off = FH - 59;
  assert.equal(p.mat[idx(0, 1, 20, off + 20)], M.SKIN); assert.equal(p.sh[idx(0, 1, 20, off + 20)], 2);
  assert.equal(p.sh[idx(0, 1, 20, off + 6)], 3, "lighter skin = light shade");
  assert.equal(p.mat[idx(0, 1, 20, FH - 1)], M.A, "cloth stands on the bottom row");
  assert.equal(p.sh[idx(0, 1, 20, FH - 1)], 1, "darker cloth = shadow");
  assert.equal(p.mat[idx(0, 1, 18, FH - 5)], M.DARK);
  assert.equal(p.mat[idx(0, 1, 20, off + 4)], 0, "nothing above the head");
  assert.throws(() => P.importGenerator(p, { w: 48, h: 48, data: new Uint8ClampedArray(48 * 48 * 4) }, key), /144 x 192/);
});
