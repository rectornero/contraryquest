/* TZERØ StoryWeave · demo project (our own studio code, 30 Dec 2026).
   A tiny made-up MV project so StoryWeave can be tried and tested without the real one.
   Lines are SAMPLES for the demo, not canon. Tiles, people and faces are simple placeholder drawings made by code. */
(function (root) {
  const SW = root.SW = root.SW || {};
  const A1 = 2048, A2 = 2816;
  const K = { grass: 16, path: 17, floor: 18, water: 0 };

  /* floor autotile shape from same-kind neighbours (MV editor rule) */
  function shapeOf(same) {
    const L = same(-1, 0), R = same(1, 0), U = same(0, -1), D = same(0, 1);
    const TL = same(-1, -1), TR = same(1, -1), BR = same(1, 1), BL = same(-1, 1);
    const c = (a, b, d) => (a && b && !d) ? 1 : 0;
    if (L && R && U && D) return (c(L, U, TL) ? 1 : 0) | (c(R, U, TR) ? 2 : 0) | (c(R, D, BR) ? 4 : 0) | (c(L, D, BL) ? 8 : 0);
    if (!L && R && U && D) return 16 + ((U && R && !TR) ? 1 : 0) + ((D && R && !BR) ? 2 : 0);
    if (L && R && !U && D) return 20 + ((D && R && !BR) ? 1 : 0) + ((D && L && !BL) ? 2 : 0);
    if (L && !R && U && D) return 24 + ((D && L && !BL) ? 1 : 0) + ((U && L && !TL) ? 2 : 0);
    if (L && R && U && !D) return 28 + ((U && L && !TL) ? 1 : 0) + ((U && R && !TR) ? 2 : 0);
    if (!L && !R && U && D) return 32;
    if (L && R && !U && !D) return 33;
    if (!L && R && !U && D) return 34 + (!BR ? 1 : 0);
    if (L && !R && !U && D) return 36 + (!BL ? 1 : 0);
    if (L && !R && U && !D) return 38 + (!TL ? 1 : 0);
    if (!L && R && U && !D) return 40 + (!TR ? 1 : 0);
    if (!L && !R && !U && D) return 42;
    if (!L && R && !U && !D) return 43;
    if (!L && !R && U && !D) return 44;
    if (L && !R && !U && !D) return 45;
    return 46;
  }
  function autoId(kind) { return A1 + kind * 48; }

  function makeMap(w, h, paint) {
    const grid = []; for (let y = 0; y < h; y++) { grid.push([]); for (let x = 0; x < w; x++) grid[y].push(null); }
    const layers = [[], [], [], [], [], []]; const objs = { 2: {}, 3: {} };
    paint({ set: (x, y, k) => { if (grid[y] && x >= 0 && x < w) grid[y][x] = k; }, obj: (z, x, y, id) => { objs[z][x + "," + y] = id; }, w, h });
    const data = new Array(w * h * 6).fill(0);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const k = grid[y][x] == null ? K.grass : grid[y][x];
      const same = (dx, dy) => { const yy = y + dy, xx = x + dx; if (yy < 0 || yy >= h || xx < 0 || xx >= w) return true; const kk = grid[yy][xx] == null ? K.grass : grid[yy][xx]; return kk === k; };
      if (k !== K.grass && k !== K.floor) { data[(0 * h + y) * w + x] = autoId(K.grass) + 0; data[(1 * h + y) * w + x] = autoId(k) + shapeOf(same); }
      else data[(0 * h + y) * w + x] = autoId(k) + (k === K.floor ? 0 : ((x * 7 + y * 3) % 11 === 0 ? 47 : 0));
      const o2 = objs[2][x + "," + y], o3 = objs[3][x + "," + y];
      if (o2) data[(2 * h + y) * w + x] = o2; if (o3) data[(3 * h + y) * w + x] = o3;
    }
    return data;
  }
  // B tiles (placeholder art): see drawB below
  const B = { roof: 8, roofEdge: 9, wall: 10, door: 11, window: 12, crown: 16, trunk: 24, flower: 3, fence: 4, well: 5, barrel: 13, sign: 14, counter: 20, oven: 21, shelf: 22, stone: 6, plank: 7 };
  function house(m, x0, y0, w, doorX) {
    for (let x = x0; x < x0 + w; x++) { m.obj(2, x, y0, B.roof); m.obj(2, x, y0 + 1, B.roofEdge); m.obj(2, x, y0 + 2, x === doorX ? B.door : (x % 2 ? B.window : B.wall)); }
  }
  function tree(m, x, y) { m.obj(2, x, y, B.trunk); m.obj(3, x, y - 1, B.crown); }

  const say = (face, idx, ...lines) => [{ code: 101, indent: 0, parameters: [face, idx, 0, 2] }].concat(lines.map(l => ({ code: 401, indent: 0, parameters: [l] })));
  const ind = (n, list) => list.map(c => Object.assign({}, c, { indent: c.indent + n }));
  const sw = (id, on) => ({ code: 121, indent: 0, parameters: [id, id, on ? 0 : 1] });
  const step = v => ({ code: 122, indent: 0, parameters: [1, 1, 0, 0, v] });
  const item = (id, give, n) => ({ code: 126, indent: 0, parameters: [id, give ? 0 : 1, 0, n || 1] });
  const go = (map, x, y) => ({ code: 201, indent: 0, parameters: [0, map, x, y, 2, 0] });
  const end = { code: 0, indent: 0, parameters: [] };
  const cond = o => Object.assign({ actorId: 1, actorValid: false, itemId: 1, itemValid: false, selfSwitchCh: "A", selfSwitchValid: false, switch1Id: 1, switch1Valid: false, switch2Id: 1, switch2Valid: false, variableId: 1, variableValid: false, variableValue: 0 }, o || {});
  const img = (idx, dir) => ({ tileId: 0, characterName: idx == null ? "" : "DemoPeople", direction: dir || 2, pattern: 1, characterIndex: idx || 0 });
  const page = (c, image, list, trigger) => ({ conditions: cond(c), image, list: list.concat([end]), trigger: trigger || 0, moveType: 0, priorityType: 1, directionFix: false, stepAnime: false, through: false, walkAnime: true, moveFrequency: 3, moveRoute: { list: [end], repeat: true, skippable: false, wait: false }, moveSpeed: 3 });
  const ev = (id, name, x, y, pages, note) => ({ id, name, note: note || "", x, y, pages });
  const F = "DemoFaces", A = "DemoAgata";
  /* MV keeps each event at the index of its id */
  function idx(map) { const out = [null]; map.events.forEach(e => { if (e) out[e.id] = e; }); for (let i = 0; i < out.length; i++) if (out[i] === undefined) out[i] = null; map.events = out; return map; }
  /* a foe standing on the map for the on-map battle plugin (CQ_MapBattle, PR 5): the same shape as its MB.foeEventData */
  function mbFoe(id, enemy, x, y, group, still) { return { id, name: "MB foe " + id, note: "<MB foe:" + enemy + ">" + (group ? "<MB group:" + group + ">" : ""), x, y,
    pages: [Object.assign(page({}, { tileId: 0, characterName: "", direction: 2, pattern: 1, characterIndex: 0 }, [{ code: 356, indent: 0, parameters: ["MapBattle start"] }], 2), { moveType: still ? 0 : 1 })] }; }
  function curveClass(id, name, base, grow, learnings) { return { id, name, learnings, params: base.map((b, i) => Array.from({ length: 100 }, (_, lv) => Math.round(b + grow[i] * Math.max(0, lv - 1)))), traits: [], expParams: [30, 20, 30, 30] }; }
  function skill(id, name, scope, type, f, mp, hitType) { return { id, name, scope, mpCost: mp, hitType, damage: { type, formula: f, variance: 20, critical: type === 1, elementId: 0 }, effects: id === 2 ? [{ code: 21, dataId: 2, value1: 1, value2: 0 }] : [], iconIndex: 0, description: "" }; }
  function enemy(id, name, battler, params, exp, gold, acts) { return { id, name, battlerName: battler, battlerHue: 0, params, exp, gold, dropItems: [{ kind: 1, dataId: 1, denominator: 4 }, { kind: 0, dataId: 1, denominator: 1 }, { kind: 0, dataId: 1, denominator: 1 }], actions: acts.map(a => ({ skillId: a[0], rating: a[1], conditionType: 0, conditionParam1: 0, conditionParam2: 0 })), traits: [], note: "" }; }
  function troop(id, name, ms) { return { id, name, members: ms.map(m => ({ enemyId: m[0], x: m[1], y: m[2], hidden: false })), pages: [{ conditions: {}, list: [end], span: 0 }] }; }

  function agataIntro() {
    let l = say(A, 0, "The bread won't fetch itself, Nero.").concat(say(F, 5, "It could. If it believed in itself."));
    l.push({ code: 102, indent: 0, parameters: [["I'll go.", "Five more minutes."], 1, 0, 2, 0] });
    l.push({ code: 402, indent: 0, parameters: [0, "I'll go."] });
    l = l.concat(ind(1, say(A, 0, "Take the long way. Lena likes a chat."))).concat(ind(1, [step(1000)]));
    l.push({ code: 0, indent: 1, parameters: [] });
    l.push({ code: 402, indent: 0, parameters: [1, "Five more minutes."] });
    l = l.concat(ind(1, say(F, 5, "A flawless plan."))).concat(ind(1, [sw(2, true), step(1000)]));
    l.push({ code: 0, indent: 1, parameters: [] }, { code: 404, indent: 0, parameters: [] });
    return l;
  }

  function files() {
    const fourleaves = {
      displayName: "Fourleaves", tilesetId: 1, width: 24, height: 18, note: "", parallaxName: "",
      data: makeMap(24, 18, m => {
        for (let x = 0; x < 24; x++) { m.set(x, 9, K.path); m.set(x, 10, K.path); }
        for (let y = 0; y < 18; y++) { m.set(11, y, K.path); m.set(12, y, K.path); }
        for (let y = 12; y < 18; y++) for (let x = 18; x < 24; x++) m.set(x, y, K.water);
        house(m, 3, 2, 5, 5); house(m, 15, 3, 5, 17);
        [[1, 2], [1, 6], [2, 13], [8, 15], [21, 2], [22, 7], [6, 12], [15, 15]].forEach(p => tree(m, p[0], p[1]));
        [[4, 6], [5, 6], [16, 7], [18, 7], [9, 12]].forEach(p => m.obj(2, p[0], p[1], B.flower));
        m.obj(2, 13, 7, B.well); m.obj(2, 9, 7, B.sign); m.obj(2, 20, 7, B.barrel);
        for (let x = 14; x < 18; x++) m.obj(2, x, 12, B.fence);
      }),
      events: [null,
        ev(1, "Agata", 10, 7, [
          page({}, img(0), agataIntro()),
          page({ variableValid: true, variableValue: 1000 }, img(0), say(A, 0, "Bread first. Then you can be clever.")),
          page({ variableValid: true, variableValue: 1000, itemValid: true, itemId: 1 }, img(0), say(A, 0, "Still warm. You ran? You never run.").concat(say(F, 5, "I walked with great purpose.")).concat([item(1, false), sw(3, true), step(1100)])),
          page({ variableValid: true, variableValue: 1100 }, img(0), say(A, 0, "Marco was asking about planks. Don't ask me why."))
        ]),
        ev(2, "Bakery door", 17, 5, [page({}, img(null), [go(3, 7, 8)], 1)]),
        ev(3, "Marco", 20, 11, [
          page({}, img(2, 4), say(F, 2, "The bridge? It's resting.")),
          page({ variableValid: true, variableValue: 1100 }, img(2, 4), say(F, 2, "The bridge broke. Again.", "I need planks. The old oak fell by the river.").concat([sw(4, true), step(1300)])),
          page({ variableValid: true, variableValue: 1300 }, img(2, 4), say(F, 2, "Planks. River. Oak. You can do it.")),
          page({ variableValid: true, variableValue: 2000, switch1Valid: true, switch1Id: 5 }, img(2, 4), say(F, 2, "Look at it. A bridge. Mostly."))
        ]),
        ev(4, "Twins", 6, 6, [page({}, img(3), say(F, 3, "She started it.", "No, YOU started it."))]),
        ev(5, "Old Pino", 4, 14, [
          page({ variableValid: true, variableValue: 1100 }, img(4, 6), say(F, 4, "I was napping before napping was popular.")),
          page({ variableValid: true, variableValue: 1100, switch1Valid: true, switch1Id: 2 }, img(4, 6), say(F, 4, "You overslept too? Kindred spirit."))
        ]),
        ev(6, "To the river", 12, 17, [page({}, img(null), [go(4, 12, 1)], 1)]),
        ev(7, "Save stone", 13, 13, [page({}, { tileId: B.stone, characterName: "", direction: 2, pattern: 0, characterIndex: 0 }, [{ code: 352, indent: 0, parameters: [] }])])
      ]
    };
    const bakery = {
      displayName: "Lena's Bakery", tilesetId: 1, width: 14, height: 10, note: "", parallaxName: "",
      data: makeMap(14, 10, m => {
        for (let y = 0; y < 10; y++) for (let x = 0; x < 14; x++) m.set(x, y, K.floor);
        for (let x = 0; x < 14; x++) { m.obj(2, x, 0, B.wall); m.obj(2, x, 1, B.shelf); }
        for (let x = 3; x < 11; x++) m.obj(2, x, 4, B.counter); m.obj(2, 11, 2, B.oven); m.obj(2, 2, 2, B.barrel);
      }),
      events: [null,
        ev(1, "Lena", 7, 3, [
          page({}, img(1), say(F, 1, "We're not open. Unless you're from Agata.")),
          page({ variableValid: true, variableValue: 1000 }, img(1), say(F, 1, "Agata's loaf. Careful, it's warm.").concat([item(1, true), step(1050)])),
          page({ variableValid: true, variableValue: 1050 }, img(1), say(F, 1, "Say hi to Agata. And walk, don't run."))
        ]),
        ev(2, "Door out", 7, 9, [page({}, img(null), [go(2, 17, 6)], 1)])
      ]
    };
    const river = {
      displayName: "Riverside", tilesetId: 1, width: 24, height: 16, note: "", parallaxName: "",
      encounterList: [{ troopId: 1, weight: 6, regionSet: [] }, { troopId: 2, weight: 3, regionSet: [] }, { troopId: 3, weight: 1, regionSet: [] }], encounterStep: 28,
      data: makeMap(24, 16, m => {
        for (let y = 0; y < 16; y++) for (let x = 9; x < 15; x++) m.set(x, y, K.water);
        for (let y = 0; y < 8; y++) { m.set(12, y, K.path); }
        for (let x = 0; x < 9; x++) m.set(x, 8, K.path);
        [[2, 3], [4, 12], [18, 4], [20, 11], [6, 5], [17, 14]].forEach(p => tree(m, p[0], p[1]));
        m.obj(2, 5, 8, B.plank);
      }),
      events: [null,
        ev(1, "Fallen oak", 5, 9, [
          page({}, img(null), [{ code: 401, indent: 0, parameters: ["An oak lies across the path. It looks tired too."] }]),
          page({ variableValid: true, variableValue: 1300 }, img(null), [{ code: 101, indent: 0, parameters: ["", 0, 0, 2] }, { code: 401, indent: 0, parameters: ["Good planks hide inside a lazy tree."] }, item(2, true, 3), step(1600)])
        ]),
        ev(2, "Bridge spot", 9, 8, [
          page({ variableValid: true, variableValue: 1600, itemValid: true, itemId: 2 }, img(null), say(F, 5, "Bridge. Planks. How hard can it be?").concat([item(2, false, 3), sw(5, true), step(2000)])),
        ]),
        mbFoe(7, 1, 4, 3, "reeds"), mbFoe(8, 3, 6, 4, "reeds"), mbFoe(9, 2, 19, 12, "rats"), mbFoe(10, 2, 21, 13, "rats", true),
        ev(5, "Moss rat", 19, 8, [page({}, img(7, 4), [{ code: 301, indent: 0, parameters: [0, 2, true, false] }, { code: 214, indent: 0, parameters: [] }], 2)]),
        ev(6, "River wisp", 16, 2, [page({ variableValid: true, variableValue: 1600 }, img(6, 2), [{ code: 101, indent: 0, parameters: ["", 0, 0, 2] }, { code: 401, indent: 0, parameters: ["The water hums. Something bright rises out of it."] }, { code: 301, indent: 0, parameters: [0, 4, false, false] }])]),
        ev(3, "Festival sign", 3, 6, [
          page({ variableValid: true, variableValue: 2000 }, { tileId: B.sign, characterName: "", direction: 2, pattern: 0, characterIndex: 0 }, [{ code: 101, indent: 0, parameters: ["", 0, 0, 2] }, { code: 401, indent: 0, parameters: ["Lantern Festival tomorrow! Bring a lantern. Or a friend with one."] }])
        ]),
        ev(4, "Back to town", 12, 0, [page({}, img(null), [go(2, 12, 16)], 1)])
      ]
    };
    return {
      System: { gameTitle: "StoryWeave demo (sample lines)", switches: ["", "", "snoozed", "bread_done", "marco_asked", "bridge_done"], variables: ["", "Story Step"] },
      MapInfos: [null, { id: 1, name: "Prologue", parentId: 0, order: 1 }, { id: 2, name: "Fourleaves Square", parentId: 1, order: 2 }, { id: 3, name: "Lena's Bakery", parentId: 2, order: 3 }, { id: 4, name: "Riverside", parentId: 1, order: 4 }],
      Actors: [null, { id: 1, name: "Nero", faceName: F, faceIndex: 5, classId: 1, initialLevel: 5 }, { id: 2, name: "Agata", faceName: "DemoAgata", faceIndex: 0, classId: 2, initialLevel: 5 }, { id: 3, name: "Lena", faceName: F, faceIndex: 1 }, { id: 4, name: "Marco", faceName: F, faceIndex: 2 }, { id: 5, name: "Twins", faceName: F, faceIndex: 3 }, { id: 6, name: "Old Pino", faceName: F, faceIndex: 4 }],
      Items: [null, { id: 1, name: "Warm Loaf" }, { id: 2, name: "Planks (probably wood)" }],
      Weapons: [null], Armors: [null], CommonEvents: [null],
      /* battle sample data (not canon): two classes, five skills, four monsters, four troops */
      Classes: [null, curveClass(1, "Drifter", [420, 40, 20, 15, 12, 14, 22, 18], [42, 4, 2.4, 1.8, 1.4, 1.6, 2.6, 2], [{ level: 1, skillId: 3 }]),
        curveClass(2, "Baker", [500, 60, 16, 19, 18, 18, 15, 14], [52, 6, 1.9, 2.3, 2.1, 2.1, 1.6, 1.6], [{ level: 1, skillId: 4 }])],
      Skills: [null, skill(1, "Attack", 1, 1, "a.atk * 4 - b.def * 2", 0, 1), skill(2, "Guard", 11, 0, "", 0, 0), skill(3, "Spark", 1, 1, "100 + a.mat * 2 - b.mdf * 2", 5, 2),
        skill(4, "Warm bread", 7, 3, "200 + a.mat * 4", 6, 0), skill(5, "Bite", 1, 1, "a.atk * 4 - b.def * 2 + 10", 0, 1), skill(6, "Splash", 2, 1, "a.mat * 3 - b.mdf", 4, 2)],
      Enemies: [null, enemy(1, "Puddle blob", "DemoBlob", [180, 20, 22, 14, 12, 10, 14, 10], 12, 8, [[1, 5]]),
        enemy(2, "Moss rat", "DemoRat", [240, 0, 34, 18, 8, 10, 30, 12], 20, 12, [[1, 5], [5, 6]]),
        enemy(3, "Reed crab", "DemoCrab", [520, 10, 46, 44, 10, 24, 12, 10], 40, 25, [[1, 5], [2, 4]]),
        enemy(4, "River wisp", "DemoWisp", [1800, 300, 34, 34, 62, 44, 40, 20], 160, 90, [[1, 4], [6, 6]])],
      Troops: [null, troop(1, "Puddle blob ×2", [[1, 300, 440], [1, 516, 440]]), troop(2, "Moss rats", [[2, 260, 440], [2, 408, 460], [2, 556, 440]]),
        troop(3, "Reed crab and blob", [[3, 320, 450], [1, 520, 440]]), troop(4, "River wisp (boss)", [[4, 408, 430]])],
      CQ_MapBattle: { version: 1, crewBanner: "The crew moves", sides: { monsters: "The monsters move" }, guardState: 2, fightRadius: 6,
        enemies: { 1: { move: 3, range: 1, size: 1.3, fx: "impact" }, 2: { move: 4, range: 1, size: 1.2, fx: "impact" }, 3: { move: 2, range: 1, size: 1.5, fx: "impact" }, 4: { move: 2, range: 3, size: 2.2, fx: "zap", magic: true, shot: true, boss: true } },
        defaults: { foeMove: 3, foeRange: 1, foeSize: 1.5, foeFx: "impact" } },
      Tilesets: [null, { id: 1, name: "Demo", tilesetNames: ["DemoA1", "DemoA2", "", "", "", "DemoB", "", "", ""], flags: [] }],
      maps: { 1: { displayName: "", tilesetId: 1, width: 1, height: 1, data: new Array(6).fill(0), events: [null] }, 2: idx(fourleaves), 3: idx(bakery), 4: idx(river) }
    };
  }

  /* ---------- placeholder pictures (browser only) ---------- */
  function cv(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
  function autoBlock(g, bx, by, fill, edge, speck) {
    // a 96×144 autotile block: preview, inner corners, then the 2×2 body with edges
    g.fillStyle = fill; g.fillRect(bx, by, 96, 144);
    g.fillStyle = edge;
    g.fillRect(bx, by + 48, 96, 5); g.fillRect(bx, by + 139, 96, 5); g.fillRect(bx, by + 48, 5, 96); g.fillRect(bx + 91, by + 48, 5, 96);
    g.fillRect(bx + 48, by, 5, 5); g.fillRect(bx + 91, by, 5, 5); g.fillRect(bx + 48, by + 43, 5, 5); g.fillRect(bx + 91, by + 43, 5, 5);
    if (speck) { g.fillStyle = speck; for (let i = 0; i < 40; i++) { const x = (i * 37) % 92, y = (i * 53) % 140; g.fillRect(bx + 2 + x, by + 2 + y, 3, 3); } }
  }
  function images() {
    const a1 = cv(768, 576), g1 = a1.getContext("2d");
    for (let i = 0; i < 4; i++) autoBlock(g1, (i % 2) * 384, Math.floor(i / 2) * 288, "#6E9BC2", "#4E7BA6", "#8CB5D8");
    for (let k = 0; k < 4; k++) autoBlock(g1, k * 96, 0, "#6E9BC2", "#4E7BA6", "#8CB5D8");
    const a2 = cv(768, 576), g2 = a2.getContext("2d");
    autoBlock(g2, 0, 0, "#9DB77A", "#86A365", "#8CA96A");   // grass (kind 16)
    autoBlock(g2, 96, 0, "#D8C69C", "#B9A574", "#CDB98C");  // path (kind 17)
    autoBlock(g2, 192, 0, "#C9A77E", "#B08D63", "#BD9A70"); // floor (kind 18)
    const b = cv(768, 768), gb = b.getContext("2d");
    const at = id => [(Math.floor(id / 128) % 2 * 8 + id % 8) * 48, (Math.floor(id % 256 / 8) % 16) * 48];
    const tile = (id, fn) => { const [x, y] = at(id); gb.save(); gb.translate(x, y); fn(gb); gb.restore(); };
    tile(B.roof, g => { g.fillStyle = "#8E5B4A"; g.fillRect(0, 0, 48, 48); g.fillStyle = "#7A4B3C"; for (let i = 0; i < 4; i++) g.fillRect(0, i * 12 + 9, 48, 3); });
    tile(B.roofEdge, g => { g.fillStyle = "#8E5B4A"; g.fillRect(0, 0, 48, 30); g.fillStyle = "#5E3A2F"; g.fillRect(0, 30, 48, 6); g.fillStyle = "#E8D9B8"; g.fillRect(0, 36, 48, 12); });
    tile(B.wall, g => { g.fillStyle = "#E8D9B8"; g.fillRect(0, 0, 48, 48); g.fillStyle = "#CDBB97"; g.fillRect(0, 44, 48, 4); });
    tile(B.window, g => { g.fillStyle = "#E8D9B8"; g.fillRect(0, 0, 48, 48); g.fillStyle = "#5E7FA0"; g.fillRect(12, 10, 24, 20); g.fillStyle = "#7A4B3C"; g.fillRect(10, 30, 28, 4); });
    tile(B.door, g => { g.fillStyle = "#E8D9B8"; g.fillRect(0, 0, 48, 48); g.fillStyle = "#6B4433"; g.fillRect(12, 8, 24, 40); g.fillStyle = "#D99A1E"; g.fillRect(30, 28, 3, 3); });
    tile(B.crown, g => { g.fillStyle = "#4F7A47"; g.beginPath(); g.arc(24, 30, 22, 0, 7); g.fill(); g.fillStyle = "#5F8C55"; g.beginPath(); g.arc(18, 24, 10, 0, 7); g.fill(); });
    tile(B.trunk, g => { g.fillStyle = "#4F7A47"; g.beginPath(); g.arc(24, 4, 20, 0, 3.2); g.fill(); g.fillStyle = "#6B4433"; g.fillRect(19, 14, 10, 28); g.fillStyle = "rgba(0,0,0,.18)"; g.beginPath(); g.ellipse(24, 43, 14, 4, 0, 0, 7); g.fill(); });
    tile(B.flower, g => { ["#B03A2E", "#D99A1E", "#F4EEDF"].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(12 + i * 12, 20 + (i % 2) * 10, 5, 0, 7); g.fill(); }); });
    tile(B.fence, g => { g.fillStyle = "#A88E64"; g.fillRect(0, 18, 48, 5); g.fillRect(0, 32, 48, 5); g.fillRect(6, 10, 6, 34); g.fillRect(36, 10, 6, 34); });
    tile(B.well, g => { g.fillStyle = "#8A8F99"; g.beginPath(); g.arc(24, 28, 17, 0, 7); g.fill(); g.fillStyle = "#3D6FA8"; g.beginPath(); g.arc(24, 28, 10, 0, 7); g.fill(); });
    tile(B.barrel, g => { g.fillStyle = "#8E5B3A"; g.fillRect(12, 10, 24, 32); g.fillStyle = "#5E3A2F"; g.fillRect(12, 18, 24, 3); g.fillRect(12, 32, 24, 3); });
    tile(B.sign, g => { g.fillStyle = "#6B4433"; g.fillRect(22, 24, 4, 20); g.fillStyle = "#C9A77E"; g.fillRect(8, 8, 32, 20); g.fillStyle = "#6B4433"; g.fillRect(12, 14, 24, 2); g.fillRect(12, 20, 18, 2); });
    tile(B.stone, g => { g.fillStyle = "#7A4E86"; g.beginPath(); g.moveTo(24, 4); g.lineTo(38, 40); g.lineTo(10, 40); g.fill(); g.fillStyle = "#F4EEDF"; g.fillRect(22, 18, 4, 12); });
    tile(B.plank, g => { g.fillStyle = "#B08D63"; g.fillRect(4, 16, 40, 8); g.fillRect(8, 28, 36, 8); });
    tile(B.counter, g => { g.fillStyle = "#8E5B3A"; g.fillRect(0, 8, 48, 34); g.fillStyle = "#B08D63"; g.fillRect(0, 8, 48, 8); });
    tile(B.oven, g => { g.fillStyle = "#8A8F99"; g.fillRect(4, 4, 40, 40); g.fillStyle = "#D99A1E"; g.fillRect(14, 22, 20, 14); });
    tile(B.shelf, g => { g.fillStyle = "#8E5B3A"; g.fillRect(0, 0, 48, 48); g.fillStyle = "#D8C69C"; for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(10 + i * 14, 20, 6, 4, 0, 0, 7); g.fill(); } });
    // people: 8 characters, 3 patterns × 4 directions, 48 px frames
    const cols = ["#B03A2E", "#D99A1E", "#3D6FA8", "#7C8C22", "#7A4E86", "#23305A", "#C4604A", "#4E8C86"];
    const hair = ["#5E3A2F", "#E3B85A", "#2E2A28", "#8E5B3A", "#C9CDE0", "#1C2647", "#B03A2E", "#3A3426"];
    const ppl = cv(576, 384), gp = ppl.getContext("2d");
    for (let c = 0; c < 8; c++) for (let d = 0; d < 4; d++) for (let p = 0; p < 3; p++) {
      const x = ((c % 4) * 3 + p) * 48, y = (Math.floor(c / 4) * 4 + d) * 48, bob = p === 1 ? 0 : 1;
      gp.fillStyle = "rgba(0,0,0,.2)"; gp.beginPath(); gp.ellipse(x + 24, y + 44, 11, 3, 0, 0, 7); gp.fill();
      gp.fillStyle = cols[c]; gp.fillRect(x + 15, y + 22 + bob, 18, 18);
      gp.fillStyle = "#F1D2B4"; gp.beginPath(); gp.arc(x + 24, y + 16 + bob, 10, 0, 7); gp.fill();
      gp.fillStyle = hair[c]; gp.beginPath(); gp.arc(x + 24, y + 13 + bob, 10, Math.PI, 0); gp.fill();
      if (d === 0) { gp.fillStyle = "#23305A"; gp.fillRect(x + 19, y + 17 + bob, 3, 3); gp.fillRect(x + 26, y + 17 + bob, 3, 3); }
      if (d === 3) { gp.fillStyle = hair[c]; gp.beginPath(); gp.arc(x + 24, y + 16 + bob, 10, 0, 7); gp.fill(); }
      if (d === 1) { gp.fillStyle = "#23305A"; gp.fillRect(x + 17, y + 17 + bob, 3, 3); }
      if (d === 2) { gp.fillStyle = "#23305A"; gp.fillRect(x + 28, y + 17 + bob, 3, 3); }
    }
    // faces: 4 × 2, 144 px
    const fc = cv(576, 288), gf = fc.getContext("2d");
    for (let i = 0; i < 8; i++) {
      const x = (i % 4) * 144, y = Math.floor(i / 4) * 144;
      gf.fillStyle = cols[i]; gf.fillRect(x, y, 144, 144);
      gf.fillStyle = "rgba(255,255,255,.12)"; gf.beginPath(); gf.arc(x + 110, y + 30, 40, 0, 7); gf.fill();
      gf.fillStyle = cols[i]; gf.fillRect(x + 40, y + 110, 64, 34); gf.fillStyle = "rgba(0,0,0,.18)"; gf.fillRect(x + 40, y + 110, 64, 34);
      gf.fillStyle = "#F1D2B4"; gf.beginPath(); gf.arc(x + 72, y + 74, 38, 0, 7); gf.fill();
      gf.fillStyle = hair[i]; gf.beginPath(); gf.arc(x + 72, y + 62, 40, Math.PI * 1.02, Math.PI * 1.98); gf.fill(); gf.fillRect(x + 32, y + 58, 10, 26); gf.fillRect(x + 102, y + 58, 10, 26);
      gf.fillStyle = "#23305A"; gf.beginPath(); gf.arc(x + 58, y + 78, 4.5, 0, 7); gf.arc(x + 86, y + 78, 4.5, 0, 7); gf.fill();
      gf.strokeStyle = "#8E4B3C"; gf.lineWidth = 3; gf.beginPath(); gf.arc(x + 72, y + 90, 9, .2 * Math.PI, .8 * Math.PI); gf.stroke();
    }
    // an Art Desk style face set for Agata: DemoAgata.png (moods 1-8) + DemoAgata_2.png (moods 9-16), simple shapes
    const set = [cv(576, 288), cv(576, 288)];
    for (let n = 0; n < 16; n++) { const g = set[n >> 3].getContext("2d"), i = n % 8, x = (i % 4) * 144, y = Math.floor(i / 4) * 144;
      g.fillStyle = cols[0]; g.fillRect(x, y, 144, 144); g.fillStyle = "#F1D2B4"; g.beginPath(); g.arc(x + 72, y + 74, 38, 0, 7); g.fill();
      g.fillStyle = hair[0]; g.beginPath(); g.arc(x + 72, y + 62, 40, Math.PI * 1.02, Math.PI * 1.98); g.fill(); g.fillRect(x + 32, y + 58, 10, 26); g.fillRect(x + 102, y + 58, 10, 26);
      g.strokeStyle = "#23305A"; g.fillStyle = "#23305A"; g.lineWidth = 3.5;
      const eye = (ex, kind) => { g.beginPath(); if (kind === "arc") g.arc(ex, y + 80, 5, Math.PI * 1.1, Math.PI * 1.9); else if (kind === "line") { g.moveTo(ex - 6, y + 78); g.lineTo(ex + 6, y + 78); } else if (kind === "big") { g.arc(ex, y + 78, 6.5, 0, 7); g.fill(); return; } else { g.arc(ex, y + 78, 4.5, 0, 7); g.fill(); return; } g.stroke(); };
      const E = [["dot", "dot"], ["arc", "arc"], ["dot", "dot"], ["dot", "dot"], ["big", "big"], ["dot", "dot"], ["dot", "line"], ["arc", "arc"], ["arc", "arc"], ["line", "line"], ["dot", "line"], ["dot", "dot"], ["dot", "dot"], ["dot", "big"], ["line", "line"], ["dot", "arc"]][n];
      eye(x + 58, E[0]); eye(x + 86, E[1]);
      const brow = (a, b) => { g.beginPath(); g.moveTo(x + 50, y + 66 + a); g.lineTo(x + 64, y + 66 + b); g.moveTo(x + 94, y + 66 + a); g.lineTo(x + 80, y + 66 + b); g.stroke(); };
      if ([3, 12, 11].includes(n)) brow(-4, 2); if ([2, 5, 9, 13].includes(n)) brow(2, -4);
      g.strokeStyle = "#8E4B3C"; g.beginPath();
      if ([1, 7, 15].includes(n)) g.arc(x + 72, y + 90, 9, .2 * Math.PI, .8 * Math.PI); else if (n === 8) { g.fillStyle = "#8E4B3C"; g.arc(x + 72, y + 92, 10, 0, Math.PI); g.fill(); }
      else if ([2, 9].includes(n)) g.arc(x + 72, y + 100, 8, 1.2 * Math.PI, 1.8 * Math.PI); else if (n === 4) g.arc(x + 72, y + 94, 6, 0, 7); else if (n === 10) { g.moveTo(x + 64, y + 94); g.quadraticCurveTo(x + 76, y + 96, x + 82, y + 88); }
      else if (n === 11) { g.arc(x + 72, y + 96, 5, 0, 7); } else if (n === 14) { g.arc(x + 72, y + 95, 4, 0, 7); } else if (n === 13) { g.moveTo(x + 64, y + 94); g.lineTo(x + 70, y + 91); g.lineTo(x + 76, y + 95); g.lineTo(x + 82, y + 92); }
      else { g.moveTo(x + 63, y + 93); g.lineTo(x + 81, y + 93); }
      g.stroke();
      if ([7, 8, 11].includes(n)) { g.fillStyle = "rgba(226,104,104,.35)"; g.beginPath(); g.arc(x + 50, y + 90, 7, 0, 7); g.arc(x + 94, y + 90, 7, 0, 7); g.fill(); }
      if (n === 9) { g.fillStyle = "#6FA8DC"; g.fillRect(x + 54, y + 84, 4, 14); g.fillRect(x + 84, y + 84, 4, 14); }
      if (n === 14) { g.fillStyle = "#23305A"; g.font = "bold 16px sans-serif"; g.fillText("z", x + 104, y + 52); }
      if (n === 6) { g.fillStyle = "#23305A"; g.font = "bold 18px sans-serif"; g.fillText("?", x + 106, y + 50); } }
    // monsters: code-drawn placeholders, one per demo enemy
    const mon = (w, hgt, draw) => { const c = cv(w, hgt), g = c.getContext("2d"); draw(g, w, hgt); return c; };
    const blob = mon(150, 120, (g, w, H) => { g.fillStyle = "#6E9BC2"; g.beginPath(); g.ellipse(75, 82, 66, 38, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(75, 64, 46, 44, 0, Math.PI, 0); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(58, 62, 9, 0, 7); g.arc(92, 62, 9, 0, 7); g.fill(); g.fillStyle = "#23305A"; g.beginPath(); g.arc(60, 64, 4, 0, 7); g.arc(94, 64, 4, 0, 7); g.fill(); });
    const rat = mon(160, 110, (g) => { g.fillStyle = "#7C8C22"; g.beginPath(); g.ellipse(80, 70, 52, 30, 0, 0, 7); g.fill(); g.beginPath(); g.arc(126, 56, 22, 0, 7); g.fill(); g.strokeStyle = "#5A6618"; g.lineWidth = 6; g.beginPath(); g.moveTo(30, 74); g.quadraticCurveTo(0, 60, 12, 30); g.stroke(); g.fillStyle = "#23305A"; g.beginPath(); g.arc(132, 50, 4, 0, 7); g.fill(); g.fillStyle = "#9BB03A"; g.beginPath(); g.arc(116, 36, 9, 0, 7); g.fill(); });
    const crab = mon(180, 120, (g) => { g.fillStyle = "#B03A2E"; g.beginPath(); g.ellipse(90, 78, 56, 32, 0, 0, 7); g.fill(); g.beginPath(); g.arc(26, 46, 20, 0, 7); g.arc(154, 46, 20, 0, 7); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(74, 52, 8, 0, 7); g.arc(106, 52, 8, 0, 7); g.fill(); g.fillStyle = "#23305A"; g.beginPath(); g.arc(74, 52, 4, 0, 7); g.arc(106, 52, 4, 0, 7); g.fill(); });
    const wisp = mon(200, 220, (g) => { const gr = g.createRadialGradient(100, 100, 10, 100, 100, 95); gr.addColorStop(0, "#FFF6D6"); gr.addColorStop(.5, "#D99A1E"); gr.addColorStop(1, "rgba(217,154,30,0)"); g.fillStyle = gr; g.beginPath(); g.arc(100, 100, 95, 0, 7); g.fill(); g.fillStyle = "#23305A"; g.beginPath(); g.arc(84, 96, 6, 0, 7); g.arc(116, 96, 6, 0, 7); g.fill(); });
    return { "img/enemies/DemoBlob.png": blob, "img/enemies/DemoRat.png": rat, "img/enemies/DemoCrab.png": crab, "img/enemies/DemoWisp.png": wisp, "img/tilesets/DemoA1.png": a1, "img/tilesets/DemoA2.png": a2, "img/tilesets/DemoB.png": b, "img/characters/DemoPeople.png": ppl, "img/faces/DemoFaces.png": fc, "img/faces/DemoAgata.png": set[0], "img/faces/DemoAgata_2.png": set[1] };
  }
  SW.demo = { files, images, shapeOf };
})(typeof window !== "undefined" ? window : globalThis);
