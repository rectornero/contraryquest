// Field feel in a cloud copy of the REAL game (pack art stays out of git: the copy is built from the PC, see README).
//   node run_real.js <url base> <out dir> check|clip
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const [base, outDir, mode] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const W = 1280, H = 720;
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const ctxOpts = { viewport: { width: W, height: H }, deviceScaleFactor: 1 };
  const context = await browser.newContext(ctxOpts);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const t0 = Date.now();
  await page.goto(base + '/index.html?map=3&x=14&y=9&party=1,5,6,7' + (process.env.LENIENT ? '&lenient=1' : ''));
  await page.waitForFunction(() => window.SceneManager && SceneManager._scene instanceof Scene_Map && SceneManager._scene.isReady() && $gameMap.mapId() === 3, null, { timeout: 90000 });
  const ev = (f, a) => page.evaluate(f, a);
  const frames = async (n) => { const f0 = await ev(() => Graphics.frameCount); await page.waitForFunction((t) => Graphics.frameCount >= t, f0 + n, { timeout: 120000, polling: 16 }); };
  const shot = (name) => page.screenshot({ path: path.join(outDir, name + '.png') });
  const hold = async (key, n, shift) => { if (shift) await page.keyboard.down('Shift'); await page.keyboard.down(key); await frames(n); await page.keyboard.up(key); if (shift) await page.keyboard.up('Shift'); };
  const warp = (x, y, d) => ev(([x, y, d]) => { $gamePlayer.locate(x, y); $gamePlayer.setDirection(d || 4); $gamePlayer.followers().synchronize(x, y, d || 4); }, [x, y, d]);
  const cap = (t) => ev((t) => window.caption(t), t);
  // at the cloud's low frame rate a quick press can fall between two game frames: hold each key 2 frames
  const tap = async (key) => { await page.keyboard.down(key); await frames(2); await page.keyboard.up(key); };
  // walk (or run) until the player stands on the target column/row; townsfolk wander, so no fixed timings
  const legs = [];
  const walkTo = async (key, axis, target, dash) => {
    if (dash) await page.keyboard.down('Shift');
    await page.keyboard.down(key);
    try { await page.waitForFunction(([a, t]) => $gamePlayer[a] === t, [axis, target], { timeout: 90000, polling: 16 }); } catch (e) { legs.push('timeout ' + key + ' ' + axis + '=' + target); }
    await page.keyboard.up(key);
    if (dash) await page.keyboard.up('Shift');
    await page.waitForFunction(() => !$gamePlayer.isMoving(), null, { timeout: 30000, polling: 16 });
    legs.push(await ev(() => [$gamePlayer.x, $gamePlayer.y, Graphics.frameCount]));
  };
  const fps = () => ev(() => new Promise(res => { const t = performance.now(), f = Graphics.frameCount; setTimeout(() => res(Math.round((Graphics.frameCount - f) / ((performance.now() - t) / 1000))), 2000); }));
  const frameLog = [];
  const stamp = async () => frameLog.push([Date.now(), await ev(() => Graphics.frameCount)]);
  await frames(30);
  // the opening "NEW GOAL" banner: let it go before we start (facing a wall, so OK talks to no one)
  await ev(() => $gamePlayer.setDirection(8)); await tap('Enter'); await frames(40);

  if (mode === 'check') {
    const out = { fps: await fps() };
    out.floorsHouse = await ev(() => [14, 11, 10, 9, 6, 3].map(x => x + ':' + CQ.FieldFeel.floorAt(x, 9)));
    await ev(() => { window.__se.length = 0; });
    await warp(14, 9, 4); await frames(10);
    await hold('ArrowLeft', 190);
    await frames(20);
    const se = await ev(() => window.__se.map(s => s.name));
    out.walk = { pos: await ev(() => [$gamePlayer.x, $gamePlayer.y]), move1: se.filter(n => n === 'Move1').length,
      wood: se.filter(n => /step_wood/.test(n)).length, stone: se.filter(n => /step_stone/.test(n)).length, other: [...new Set(se.filter(n => !/CQFF_step|Move1/.test(n)))] };
    // bump into the kitchen's left wall
    await ev(() => { window.__se.length = 0; });
    await hold('ArrowLeft', 40); await frames(10);
    out.bump = await ev(() => ({ n: window.__se.filter(s => s.name === 'CQFF_bump').length, pos: [$gamePlayer.x, $gamePlayer.y] }));
    // idle
    await ev(() => CQ.FieldFeel.set({ idleDelay: 60, idleGap: 90 })); await frames(320);
    out.idle = await ev(() => CQ.FieldFeel.state());
    await shot('r-idle');
    await hold('ArrowRight', 20);
    out.afterKey = await ev(() => ({ moving: $gamePlayer.isMoving(), acts: CQ.FieldFeel.state().acts }));
    // Options: Yanfly's category list, then our line, then our page
    await ev(() => SceneManager.push(Scene_Options)); await frames(60);
    out.options = await ev(() => {
      const sc = SceneManager._scene, cw = sc._categoryWindow;
      const cats = cw ? cw._list.map(c => c.name) : null;
      let where = null;
      if (cw) cw._list.forEach((c, i) => { if (c.ext && c.ext.OptionsList && c.ext.OptionsList.some(o => o.Symbol === 'cqffPage')) where = where || c.name; });
      return { scene: sc.constructor.name, cats, where };
    });
    await shot('r-options');
    // pick the category holding our line, then our line
    const idx = await ev(() => { const cw = SceneManager._scene._categoryWindow; let k = -1; cw._list.forEach((c, i) => { if (k < 0 && c.ext && c.ext.OptionsList && c.ext.OptionsList.some(o => o.Symbol === 'cqffPage') && !/all/i.test(c.name)) k = i; }); return k; });
    await ev((k) => { const cw = SceneManager._scene._categoryWindow; cw.select(k); cw.updateHelp(); cw.processOk(); }, idx); await frames(20);
    await ev(() => { const ow = SceneManager._scene._optionsWindow; ow.select(ow.findSymbol('cqffPage')); }); await frames(10);
    await shot('r-options-line');
    await page.keyboard.press('Enter'); await frames(50);
    out.page = await ev(() => SceneManager._scene.constructor.name);
    await shot('r-page');
    await page.keyboard.press('Escape'); await frames(40);
    out.back = await ev(() => SceneManager._scene.constructor.name);
    out.errors = errors.filter(e => !/Failed to load resource|willReadFrequently|GPU stall/.test(e));
    console.log(JSON.stringify(out, null, 1));
  }
  if (mode === 'clip') {
    // The cloud draws the full game at ~12 fps, so the clip is made frame by frame: the game's own loop is
    // stopped and we step it (one update + one draw = 1/60 s of game time) and keep every 2nd frame (30 fps).
    const framesDir = path.join(outDir, 'frames');
    fs.mkdirSync(framesDir, { recursive: true });
    await ev(() => { SceneManager.requestUpdate = function() {}; });
    await page.waitForTimeout(300);
    let capture = false, shotN = 0;
    const tick = async (src, arg) => {
      const r = await ev(([src, arg]) => { SceneManager.updateMainNoFpsSynch(); SceneManager.updateMainNoFpsSynch();
        return src ? new Function('a', src)(arg) : null; }, [src || '', arg]);
      if (capture) await page.screenshot({ path: path.join(framesDir, String(shotN++).padStart(5, '0') + '.jpg'), type: 'jpeg', quality: 92 });
      return r;
    };
    const frames = async (n) => { for (let i = 0; i < n; i += 2) await tick(); };
    const until = async (src, arg, max) => { for (let i = 0; i < (max || 3000); i += 2) if (await tick(src, arg)) return true; return false; };
    const hold = async (key, n, shift) => { if (shift) await page.keyboard.down('Shift'); await page.keyboard.down(key); await frames(n); await page.keyboard.up(key); if (shift) await page.keyboard.up('Shift'); };
    const tap = async (key) => { await page.keyboard.down(key); await tick(); await page.keyboard.up(key); await tick(); };
    const legs = [];
    const walkTo = async (key, axis, target, dash) => {
      if (dash) await page.keyboard.down('Shift');
      await page.keyboard.down(key);
      if (!await until('return $gamePlayer[a[0]] === a[1];', [axis, target], 1200)) legs.push('timeout ' + key + ' ' + axis + '=' + target);
      await page.keyboard.up(key);
      if (dash) await page.keyboard.up('Shift');
      await until('return !$gamePlayer.isMoving();', null, 200);
      legs.push(await ev(() => [$gamePlayer.x, $gamePlayer.y]));
    };
    const zoom = (z) => ev((z) => $gameScreen.startZoom($gamePlayer.screenX(), $gamePlayer.screenY() - 30, z, 24), z);
    const toMap = async (id, x, y, d) => {
      await ev(([id, x, y, d]) => $gamePlayer.reserveTransfer(id, x, y, d, 0), [id, x, y, d]);
      for (let i = 0; i < 4000; i++) {
        const st = await ev((id) => ({ ready: !!(SceneManager._scene && SceneManager._scene.isReady && SceneManager._scene.isReady()), done: SceneManager._scene instanceof Scene_Map && $gameMap.mapId() === id && !$gamePlayer.isTransferring() && !SceneManager.isSceneChanging() }), id);
        if (st.done) break;
        if (!st.ready) await page.waitForTimeout(60); else await tick();
      }
      await frames(30);
    };
    // let the opening "NEW GOAL" banner pass before the clip starts
    await frames(340);
    await ev(() => CQ.FieldFeel.set({ idleDelay: 90, idleGap: 150 }));
    await warp(20, 11, 4); await frames(30);
    const G0 = await ev(() => Graphics.frameCount);
    capture = true;
    await cap('Field feel in our own game: Nero\'s house, pack sprites, our tiles'); await frames(60);
    await walkTo('ArrowLeft', 'x', 16);
    await cap('Nero\'s lazy walk: a slouch and heavy steps. The others keep their own pace');
    await walkTo('ArrowUp', 'y', 8);
    await cap('Footsteps follow the floor: wood in the hall, then stone in the kitchen');
    await walkTo('ArrowLeft', 'x', 6);
    await walkTo('ArrowDown', 'y', 9); await frames(8);
    await cap('Bump into a wall: a small "oof", and you can move again at once');
    await zoom(1.6); await hold('ArrowDown', 40); await frames(30);
    await cap('Stand still: idle moments. The party answers Nero');
    await frames(470);
    await cap('Any key ends it in the same frame. Followers hop to catch up');
    await walkTo('ArrowRight', 'x', 9); await zoom(1); await frames(50);
    await cap('');
    await toMap(2, 20, 24, 6);
    await cap('Outside in Fourleaves: softer steps on the dirt road');
    await walkTo('ArrowRight', 'x', 23);
    await cap('Running: he leans in and kicks up dust');
    await walkTo('ArrowRight', 'x', 29, true);
    await cap('Let go: a stumble-stop. Only the picture moves, the controls don\'t wait');
    await frames(80);
    await cap('');
    await warp(34, 17, 6); await frames(20);
    await cap('Running on grass, then into a fence: a bigger bump and a tiny screen nudge');
    await hold('ArrowRight', 150, true); await frames(40);
    await cap('Every effect has a switch: Options > Visual > Field feel');
    await frames(50);
    await ev(() => SceneManager.push(Scene_Options)); await frames(50);
    const vis = await ev(() => SceneManager._scene._categoryWindow._list.findIndex(c => /visual/i.test(c.name)));
    for (let i = 0; i < vis; i++) { await tap('ArrowDown'); await frames(10); }
    await tap('Enter'); await frames(16);
    const n = await ev(() => SceneManager._scene._optionsWindow.findSymbol('cqffPage'));
    for (let i = 0; i < n; i++) { await tap('ArrowDown'); await frames(8); }
    await frames(30); await tap('Enter'); await frames(60);
    legs.push(await ev(() => SceneManager._scene.constructor.name));
    for (let i = 0; i < 5; i++) { await tap('ArrowDown'); await frames(14); }
    await tap('Enter'); await frames(60);
    legs.push(await ev(() => 'calm=' + ConfigManager.cqffCalm));
    for (let i = 0; i < 4 && !(await ev(() => SceneManager._scene instanceof Scene_Map)); i++) { await tap('Escape'); await frames(24); }
    await until('return SceneManager._scene instanceof Scene_Map && SceneManager._scene.isReady() && !SceneManager.isSceneChanging();', null, 600);
    await frames(20);
    await cap('Reduced motion on: the same sounds, no bob, lean, sway or dust');
    await walkTo('ArrowLeft', 'x', 38, true); await frames(60);
    await cap(''); await frames(10);
    const G1 = await ev(() => Graphics.frameCount);
    const log = await ev(() => ({ se: window.__se, bgm: window.__bgm, calm: ConfigManager.cqffCalm, scene: SceneManager._scene.constructor.name }));
    fs.writeFileSync(path.join(outDir, 'timeline.json'), JSON.stringify(Object.assign({ G0, G1, shots: shotN }, log)));
    console.log(JSON.stringify({ legs, G0, G1, shots: shotN, sounds: log.se.length, bgm: log.bgm, calm: log.calm, scene: log.scene, errors: errors.filter(e => !/Failed to load resource|willReadFrequently|GPU stall/.test(e)) }));
  }
  await context.close(); await browser.close();
})();
