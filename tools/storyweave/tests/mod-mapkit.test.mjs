// TZERØ StoryWeave · map and event model tests (run: node --test tools/storyweave/tests/mod-mapkit.test.mjs).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const dir = new URL("../js/", import.meta.url);
const ctx = { console }; ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ["sw-mv.js", "sw-tiles.js", "sw-demo.js", "mod-mapkit-model.js"]) vm.runInContext(readFileSync(new URL(f, dir), "utf8"), ctx, { filename: f });
const SW = ctx.SW, K = SW.mapkit;
const plain = x => JSON.parse(JSON.stringify(x));
const files = SW.demo.files();

test("floor autotile shapes match the MV editor rule for every neighbour pattern", () => {
  for (let n = 0; n < 256; n++) {
    const bits = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
    const same = (dx, dy) => { const i = bits.findIndex(b => b[0] === dx && b[1] === dy); return !!(n & (1 << i)); };
    assert.equal(K.shapeFor("floor", same), SW.demo.shapeOf(same), "pattern " + n);
  }
});
test("wall and waterfall shapes follow the sides only", () => {
  const all = () => true, none = () => false;
  assert.equal(K.shapeFor("wall", all), 0); assert.equal(K.shapeFor("wall", none), 15);
  assert.equal(K.shapeFor("fall", all), 0); assert.equal(K.shapeFor("fall", none), 3);
  assert.equal(K.shapeFor("wall", (dx, dy) => !(dx === -1 && dy === 0)), 1, "open on the left");
});
test("the demo maps keep their shapes when every cell is recomputed", () => {
  const m = files.maps[2], d = m.data.slice();
  for (let z = 0; z < 2; z++) for (let y = 0; y < m.height; y++) for (let x = 0; x < m.width; x++) K.refresh(d, m.width, m.height, z, x, y);
  // the demo sprinkles the corner picture (shape 47) on plain grass for texture; every other cell must match exactly
  const diffs = []; for (let i = 0; i < d.length; i++) if (d[i] !== m.data[i] && (m.data[i] - 2048) % 48 !== 47) diffs.push(i);
  assert.deepEqual(diffs, []);
});
test("painting a path updates the neighbours' shapes", () => {
  const w = 5, h = 5, d = new Array(w * h * 6).fill(0), grass = 2816 + 16 * 48, path = 2816 + 17 * 48;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d[y * w + x] = grass;
  assert.ok(K.paint(d, w, h, 1, 2, 2, path));
  assert.equal(d[(1 * h + 2) * w + 2], path + 46, "a lone path tile is closed on every side");
  K.paint(d, w, h, 1, 3, 2, path);
  assert.equal(d[(1 * h + 2) * w + 2], path + 43, "now open to the right");
  assert.equal(K.kindOf(d[(1 * h + 2) * w + 3]), 33);
  assert.equal(K.fill(d, w, h, 0, 0, 0, path), 25, "fill covers the whole grass area");
});
test("auto layer: ground on layer 1 clears the decoration above it; objects go on 3 then 4", () => {
  const w = 3, h = 3, d = new Array(w * h * 6).fill(0);
  d[(1 * h + 1) * w + 1] = 2816 + 17 * 48;
  K.paint(d, w, h, "auto", 1, 1, 2816 + 16 * 48);
  assert.equal(d[(1 * h + 1) * w + 1], 0);
  K.paint(d, w, h, "auto", 1, 1, 5); K.paint(d, w, h, "auto", 1, 1, 9);
  assert.equal(d[(2 * h + 1) * w + 1], 5); assert.equal(d[(3 * h + 1) * w + 1], 9);
  assert.ok(K.erase(d, w, h, "auto", 1, 1)); assert.equal(d[(3 * h + 1) * w + 1], 0);
});
test("resize keeps the picture at the anchor and moves events with it", () => {
  const r = K.resize(files.maps[3], 16, 12, 0.5, 0.5);
  assert.equal(r.data.length, 16 * 12 * 6); assert.deepEqual(plain(r.offset), [1, 1]);
  assert.equal(r.events[1].x, files.maps[3].events[1].x + 1);
  assert.equal(r.data[(2 * 12 + 1) * 16 + 1], files.maps[3].data[(2 * 10 + 0) * 14 + 0]);
});

test("event command lists come back unchanged after reading them as blocks", () => {
  let n = 0;
  Object.values(files.maps).forEach(m => (m.events || []).forEach(ev => ev && ev.pages.forEach(pg => { n++;
    assert.deepEqual(plain(K.serialize(K.parse(pg.list))), plain(pg.list), ev.name); })));
  assert.ok(n > 15);
});
test("conditions, else branches, battles with branches, loops, routes and comments round-trip", () => {
  const L = [
    { code: 108, indent: 0, parameters: ["cutscene start"] }, { code: 408, indent: 0, parameters: ["second line"] },
    { code: 111, indent: 0, parameters: [0, 3, 0] }, { code: 101, indent: 1, parameters: ["Face", 2, 0, 2, "Laura"] }, { code: 401, indent: 1, parameters: ["Hi."] }, { code: 0, indent: 1, parameters: [] },
    { code: 411, indent: 0, parameters: [] }, { code: 230, indent: 1, parameters: [30] }, { code: 0, indent: 1, parameters: [] }, { code: 412, indent: 0, parameters: [] },
    { code: 301, indent: 0, parameters: [0, 4, true, true] }, { code: 601, indent: 0, parameters: [] }, { code: 0, indent: 1, parameters: [] },
    { code: 602, indent: 0, parameters: [] }, { code: 121, indent: 1, parameters: [5, 5, 0] }, { code: 0, indent: 1, parameters: [] }, { code: 603, indent: 0, parameters: [] }, { code: 353, indent: 1, parameters: [] }, { code: 0, indent: 1, parameters: [] }, { code: 604, indent: 0, parameters: [] },
    { code: 112, indent: 0, parameters: [] }, { code: 113, indent: 1, parameters: [] }, { code: 0, indent: 1, parameters: [] }, { code: 413, indent: 0, parameters: [] },
    { code: 205, indent: 0, parameters: [-1, { list: [{ code: 4, indent: null }, { code: 15, parameters: [20] }, { code: 0 }], repeat: false, skippable: false, wait: true }] },
    { code: 505, indent: 0, parameters: [{ code: 4, indent: null }] }, { code: 505, indent: 0, parameters: [{ code: 15, parameters: [20] }] },
    { code: 102, indent: 0, parameters: [["A", "B"], -2, 0, 2, 0] }, { code: 402, indent: 0, parameters: [0, "A"] }, { code: 0, indent: 1, parameters: [] }, { code: 402, indent: 0, parameters: [1, "B"] }, { code: 0, indent: 1, parameters: [] },
    { code: 403, indent: 0, parameters: [6, null] }, { code: 0, indent: 1, parameters: [] }, { code: 404, indent: 0, parameters: [] },
    { code: 355, indent: 0, parameters: ["CQ.setSw(3, true);"] }, { code: 655, indent: 0, parameters: ["CQ.setVar(1, 5000);"] },
    { code: 0, indent: 0, parameters: [] }];
  const b = K.parse(L);
  assert.deepEqual(plain(b.map(x => x.type)), ["comment", "if", "battle", "loop", "route", "choice", "script"]);
  assert.equal(b[1].else.length, 1); assert.equal(b[2].lose.length, 1); assert.equal(b[5].cancel.blocks.length, 0);
  assert.deepEqual(plain(K.serialize(b)), plain(L));
});
test("edited blocks come out as a valid MV list (choice labels follow the options)", () => {
  const b = [K.NEW.text(), K.NEW.choice(), K.NEW.cmd(121)];
  b[0].lines = ["Hello", "there"]; b[1].params[0] = ["Go", "Stay"]; b[1].branches[0].blocks.push(K.NEW.cmd(230));
  const L = K.serialize(b);
  assert.deepEqual(plain(L.map(c => c.code)), [101, 401, 401, 102, 402, 230, 0, 402, 0, 404, 121, 0]);
  assert.deepEqual(plain(L[4].parameters), [0, "Go"]); assert.equal(L[5].indent, 1);
});
test("teleports and the world graph", () => {
  const db = SW.mv.makeDb(files), maps = [2, 3, 4].map(id => Object.assign(SW.mv.readMap(id, files.maps[id], db), { raw: files.maps[id] }));
  const t = K.teleports(maps);
  assert.equal(t.length, 4);
  const door = t.find(x => x.eventName === "Bakery door"); assert.deepEqual(plain([door.to, door.tx, door.ty]), [3, 7, 8]);
  const g = K.worldGraph(maps, t); assert.equal(g.edges.length, 2);
  const pos = K.layout(g, { w: 800, h: 600, iterations: 80 }); assert.ok(pos[2] && pos[3] && pos[4]);
  assert.notDeepEqual(plain(pos[2]), plain(pos[3]));
});
test("a drawn path becomes a move route, and the timeline plays it", () => {
  const r = K.pathToRoute([{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 2, y: 2 }, { x: 4, y: 2 }], { face: 8 });
  assert.deepEqual(plain(r.map(m => m.code)), [3, 1, 14, 19, 0]);
  const run = K.playRoute(r, { x: 1, y: 1, dir: 2 }, 4);
  assert.deepEqual(plain([run.x, run.y, run.dir]), [4, 2, 8]);
  const blocks = [K.NEW.route(0), K.NEW.cmd(221), K.NEW.cmd(230, [30]), K.NEW.cmd(204, [6, 2, 4])];
  blocks[0].params[1].list = r;
  const tl = K.timeline(blocks, { where: () => ({ x: 1, y: 1, dir: 2, speed: 4 }) });
  assert.equal(tl.items[0].end, 16 + 16 + 16);
  assert.equal(tl.items[1].start, tl.items[0].end, "route waits before the fade");
  assert.equal(tl.end, 48 + 24 + 30 + 32);
  assert.equal(K.fadeAt(tl.screen, 48 + 24), 1);
  assert.deepEqual(plain(K.cameraAt(tl.camera, tl.end)), { dx: 2, dy: 0 });
  const mid = K.poseAt(tl.actors[0], 8); assert.ok(mid.x > 1 && mid.x < 2);
});
test("new events, doors and the MV events array", () => {
  let evs = [null, K.newEvent(1, 0, 0)];
  const id = K.nextEventId(evs); assert.equal(id, 2);
  evs = K.setEvent(evs, K.newDoor(id, 3, 4, 7, 1, 2));
  assert.equal(evs[2].pages[0].trigger, 1); assert.equal(evs[2].pages[0].list[1].code, 201);
  evs = K.removeEvent(evs, 2); assert.equal(evs.length, 2);
});
test("a new map has MV's fields, a covered ground joins up, and the map list makes room for it", () => {
  const m = K.newMap(5, 4, 2, 2816 + 7);
  assert.equal(m.data.length, 5 * 4 * 6); assert.equal(m.tilesetId, 2); assert.deepEqual(plain(m.events), [null]);
  assert.ok(m.data.slice(0, 20).every(t => t === 2816), "a fully covered floor autotile is the plain middle shape");
  assert.ok(m.data.slice(20).every(t => t === 0));
  assert.equal(K.newMap(3, 3, 1).data.filter(Boolean).length, 0);
  const infos = [null, { id: 1, name: "A", parentId: 0, order: 1 }, { id: 2, name: "B", parentId: 1, order: 2 }, { id: 3, name: "C", parentId: 2, order: 3 }, { id: 4, name: "D", parentId: 0, order: 4 }];
  const a = K.newMapInfo(infos, 5, "E", 1);
  assert.equal(a.info.order, 4); assert.equal(a.info.parentId, 1);
  assert.deepEqual(plain(a.moved.map(i => [i.id, i.order])), [[4, 5]]);
  const b = K.newMapInfo(infos, 5, "", 0);
  assert.equal(b.info.order, 5); assert.equal(b.info.name, "MAP005"); assert.equal(b.moved.length, 0);
});
test("the atlas joins maps whose doors face each other and hangs rooms beside their street", () => {
  const maps = [2, 3, 4].map(id => ({ id, width: files.maps[id].width, height: files.maps[id].height, area: "P", areaName: "Prologue" }));
  const links = K.teleports([2, 3, 4].map(id => Object.assign({ id }, files.maps[id])));
  const a = K.atlasLayout(maps, links);
  const sq = a.pos[2], bak = a.pos[3], riv = a.pos[4];
  assert.equal(riv.y, sq.y + sq.h, "Riverside starts where the square's bottom row ends");
  assert.equal(riv.x, sq.x, "and its path lines up with the square's");
  assert.ok(bak.x >= sq.x + sq.w, "the bakery (entered mid-map) hangs to the right of the street");
  assert.ok(a.joints.length >= 1); assert.ok(a.doors.some(l => l.to === 3));
  assert.equal(a.areas.length, 1); assert.equal(a.blocks.length, 1);
  const ov = (p, q) => p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h && q.y < p.y + p.h;
  assert.ok(!ov(sq, bak) && !ov(riv, bak) && !ov(sq, riv), "nothing overlaps");
  const moved = K.atlasLayout(maps, links, { offsets: { 2: { dx: 5, dy: -3 } } });
  assert.equal(moved.pos[4].x - moved.pos[2].x, 0, "a dragged group moves together");
  assert.equal(moved.pos[2].x - a.pos[2].x, 5);
  assert.equal(K.edgeSide(0, 5, 20, 20), "left"); assert.equal(K.edgeSide(10, 10, 20, 20), null);
});
test("copy, paste, cut and replace work on whole areas and keep autotiles joined", () => {
  const w = 8, h = 6, grass = 2816 + 16 * 48, path = 2816 + 17 * 48, raw = { width: w, height: h, data: new Array(w * h * 6).fill(0), events: [null] };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) raw.data[y * w + x] = grass;
  for (let x = 1; x <= 2; x++) K.paint(raw.data, w, h, 0, x, 1, path);
  raw.data[(2 * h + 1) * w + 1] = 17; raw.data[(5 * h + 1) * w + 2] = 4;
  raw.events = K.setEvent(raw.events, K.newEvent(1, 2, 1, "Sign"));
  const clip = K.copyRegion(raw, 1, 1, 2, 1, { events: true });
  assert.equal(clip.w, 2); assert.equal(clip.tiles[2][0], 17); assert.equal(clip.tiles[5][1], 4); assert.equal(clip.events.length, 1); assert.equal(clip.events[0].x, 1);
  const p = K.pasteRegion(raw, clip, 4, 3);
  assert.equal(K.kindOf(p.data[(0 * h + 3) * w + 4]), K.kindOf(path)); assert.equal(p.data[(2 * h + 3) * w + 4], 17); assert.equal(p.data[(5 * h + 3) * w + 5], 4);
  assert.equal(p.data[(0 * h + 3) * w + 4], path + 43, "the pasted path's left end is closed except towards its partner");
  assert.equal(p.events.filter(Boolean).length, 2); assert.equal(p.events[2].x, 5); assert.equal(p.events[2].name, "Sign");
  const edge = K.pasteRegion(raw, clip, 7, 5); assert.ok(edge.n > 0, "a paste past the edge keeps what fits");
  const one = K.copyRegion(raw, 1, 1, 2, 1, { layer: 2 }); assert.deepEqual(Object.keys(one.tiles), ["2"]);
  const c = K.clearRegion(raw, 1, 1, 2, 1, { events: true });
  assert.equal(c.data[(0 * h + 1) * w + 1], 0); assert.equal(c.data[(2 * h + 1) * w + 1], 0); assert.equal(c.data[(5 * h + 1) * w + 2], 4, "regions stay");
  assert.equal(c.events.filter(Boolean).length, 0);
  const r = K.replaceAll(raw.data, w, h, 0, path + 5, grass);
  assert.equal(r.n, 2); assert.ok(r.data.slice(0, w * h).every(t => K.kindOf(t) === K.kindOf(grass)));
  assert.deepEqual(plain(K.lineCells(0, 0, 3, 1)), [[0, 0], [1, 0], [2, 1], [3, 1]]);
});
