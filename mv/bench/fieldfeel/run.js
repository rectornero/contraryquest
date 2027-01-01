// Drive the CQ_FieldFeel bench in headless Chromium.
//   node run.js <game dir> <out dir> check   functional checks + screenshots (prints JSON)
//   node run.js <game dir> <out dir> clip    scripted walk-through video + sound log (clip.webm, sounds.json)
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const [gameDir, outDir, mode = 'check'] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png',
                '.css': 'text/css', '.ogg': 'audio/ogg', '.m4a': 'audio/mp4' };
const server = http.createServer((req, res) => {
  const p = path.join(gameDir, decodeURIComponent(req.url.split('?')[0]));
  fs.readFile(p, (err, data) => {
    if (err) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' });
    res.end(data);
  });
}).listen(0);

(async () => {
  const port = server.address().port;
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const ctxOpts = { viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 };
  if (mode === 'clip') ctxOpts.recordVideo = { dir: outDir, size: { width: 960, height: 540 } };
  const context = await browser.newContext(ctxOpts);
  const page = await context.newPage();
  const t0 = Date.now();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text()); });
  await page.goto(`http://localhost:${port}/index.html`);
  await page.waitForFunction(() => window.SceneManager && SceneManager._scene instanceof Scene_Map && SceneManager._scene.isReady(), null, { timeout: 30000 });
  await page.waitForTimeout(800);
  const ev = (f, a) => page.evaluate(f, a);
  const frames = async (n) => { const f0 = await ev(() => Graphics.frameCount); await page.waitForFunction((t) => Graphics.frameCount >= t, f0 + n, { timeout: 60000 }); };
  const shot = (name) => page.screenshot({ path: path.join(outDir, name + '.png') });
  const hold = async (key, n, shift) => { if (shift) await page.keyboard.down('Shift'); await page.keyboard.down(key); await frames(n); await page.keyboard.up(key); if (shift) await page.keyboard.up('Shift'); };
  const pos = () => ev(() => [$gamePlayer.x, $gamePlayer.y, +$gamePlayer._realX.toFixed(3), +$gamePlayer._realY.toFixed(3)]);
  const warp = (x, y, d) => ev(([x, y, d]) => { $gamePlayer.locate(x, y); $gamePlayer.setDirection(d || 6); $gamePlayer.followers().synchronize(x, y, d || 6); }, [x, y, d]);
  const cap = (t) => ev((t) => window.caption(t), t);

  if (mode === 'check') {
    const out = { errors };
    // 1. Timing: the same keys give the same tile path with every effect on, off, and with reduced motion.
    const trace = async (setting) => {
      await ev((s) => CQ.FieldFeel.set(s), setting);
      await warp(3, 8, 6); await frames(5);
      const path = [];
      await ev(() => { window.__trace = []; window.__tr = false; const u = Scene_Map.prototype.updateMain;
        if (!window.__traced) { window.__traced = true; Scene_Map.prototype.updateMain = function() { u.call(this); if (window.__tr) window.__trace.push([$gamePlayer._realX, $gamePlayer._realY]); }; } });
      await ev(() => { window.__fakeDash = true; });
      // drive input from inside the page so both runs get identical frames
      await ev(() => new Promise(res => {
        let n = 0; const orig = Input.update;
        Input.update = function() { orig.call(this); n++; if (n === 1) window.__tr = true;
          Input._currentState.right = n < 70; Input._currentState.shift = n >= 30 && n < 60;
          if (n >= 110) { Input.update = orig; window.__tr = false; res(); } };
      }));
      return ev(() => window.__trace);
    };
    const on = await trace({ walk: true, drift: true, idle: true, calm: false, steps: 2 });
    const off = await trace({ walk: false, drift: false, idle: false, calm: false, steps: 0 });
    const calm = await trace({ walk: true, drift: true, idle: true, calm: true, steps: 2 });
    // frame-by-frame real positions over the same input (the last frame can fall either side of the stop)
    const n = Math.min(on.length, off.length, calm.length) - 1, same = (a, b) => JSON.stringify(a.slice(0, n)) === JSON.stringify(b.slice(0, n));
    const fd = on.findIndex((v, i) => JSON.stringify(v) !== JSON.stringify(calm[i])), fo = on.findIndex((v, i) => JSON.stringify(v) !== JSON.stringify(off[i]));
    out.timing = { fd, fo, framesCompared: n, same_on_off: same(on, off), same_on_calm: same(on, calm), end: on[n - 1] };
    await ev(() => CQ.FieldFeel.set({ walk: true, drift: true, idle: true, calm: false, steps: 2 }));

    // 2. Floors along the lane
    out.floors = await ev(() => [4, 12, 20, 27, 32, 36].map(x => x + ':' + CQ.FieldFeel.floorAt(x, 8)));

    // 3. Bump: push up into the house wall (house row 5 at x 18-24; stand at 20,6 facing up)
    await warp(20, 6, 8); await frames(4);
    await ev(() => { window.__se.length = 0; });
    const before = await pos();
    await page.keyboard.down('ArrowUp'); await frames(3); await shot('c03-bump');
    await frames(40);
    const mid = await pos();
    const bumps = await ev(() => window.__se.filter(s => s.name === 'CQFF_bump').length);
    await page.keyboard.up('ArrowUp');
    await page.keyboard.down('ArrowRight'); await frames(2);
    const moved = await ev(() => $gamePlayer.isMoving());
    await page.keyboard.up('ArrowRight'); await frames(20);
    out.bump = { before, mid, bumpSoundsWhileHeld40f: bumps, canMoveNextFrame: moved };

    // 4. Idle moments and instant cancel
    await ev(() => CQ.FieldFeel.set({ idleDelay: 60, idleGap: 90 })); await warp(12, 8, 2); await frames(70);
    await shot('c04-idle-yawn');
    await frames(120); await shot('c05-idle-scratch');
    await frames(160); await shot('c06-idle-sit');
    const sitting = await ev(() => CQ.FieldFeel.state());
    await page.keyboard.down('ArrowLeft'); await frames(1);
    const after = await ev(() => ({ acts: Object.keys(CQ.FieldFeel.idle.acts).length, moving: $gamePlayer.isMoving() }));
    await page.keyboard.up('ArrowLeft'); await frames(20);
    out.idle = { sittingActs: sitting.idleActs, oneFrameAfterKey: after };

    // 5. Screen shake setting
    out.shake = await ev(() => { const r = {}; [0, 1, 2].forEach(v => { ConfigManager.cqffShake = v; $gameScreen.clearShake(); $gameScreen.startShake(5, 5, 30); r[v] = $gameScreen._shakePower; }); ConfigManager.cqffShake = 2; $gameScreen.clearShake(); return r; });

    // 6. Running shots for the lean and puffs
    await warp(11, 8, 6); await frames(4);
    await page.keyboard.down('Shift'); await page.keyboard.down('ArrowRight'); await frames(40); await shot('c07-run-grass');
    await frames(50); await page.keyboard.up('ArrowRight'); await page.keyboard.up('Shift'); await frames(3); await shot('c08-stumble-stop');
    await frames(30);
    await warp(30, 8, 6); await page.keyboard.down('ArrowRight'); await frames(34); await shot('c09-puddle'); await page.keyboard.up('ArrowRight'); await frames(20);

    // 7. Settings page
    await ev(() => CQ.FieldFeel.openOptions()); await frames(20); await shot('c10-options');
    await page.keyboard.press('ArrowDown'); await frames(3); await page.keyboard.press('ArrowDown'); await frames(3);
    await page.keyboard.press('ArrowDown'); await frames(3); await page.keyboard.press('ArrowLeft'); await frames(3);
    await shot('c11-options-steps-soft');
    out.options = await ev(() => ({ steps: ConfigManager.cqffSteps, saved: ConfigManager.makeData().cqffSteps }));
    await page.keyboard.press('Escape'); await frames(20);
    out.scene = await ev(() => SceneManager._scene.constructor.name);
    // stock Options shows our line
    out.optionsLine = await ev(() => { const w = new Window_Options(); return w._list.map(c => c.name + '=' + c.symbol).slice(-2); });

    // 8. Drawn sheets (only on a bench built with --drawn)
    out.drawn = await ev(() => Object.keys(CQ.FieldFeel.drawn));
    if (out.drawn.length) {
      await ev(() => CQ.FieldFeel.set({ idleDelay: 30, idleGap: 60 })); await warp(12, 8, 2); await frames(45);
      out.overlay = await ev(() => { const s = SceneManager._scene._spriteset._characterSprites.find(s => s._character === $gamePlayer); return !!(s._ffOverlay && s._ffOverlay.visible); });
      await shot('c12-drawn-idle');
      await page.keyboard.press('ArrowLeft'); await frames(5);
    }
    out.fps = await ev(() => new Promise(res => { const t = performance.now(), f = Graphics.frameCount; setTimeout(() => res(Math.round((Graphics.frameCount - f) / ((performance.now() - t) / 1000))), 2000); }));
    out.benchError = await ev(() => window.__benchError || null);
    console.log(JSON.stringify(out, null, 1));
  } else {
    // ---------------- the clip
    await ev(() => CQ.FieldFeel.set({ idleDelay: 80, idleGap: 150 }));
    await warp(3, 8, 6); await frames(30);
    await ev(() => { window.__se.length = 0; });
    await cap('Nero\'s lazy walk: a slouch and a heavy step (followers sway a little)');
    await hold('ArrowRight', 150);
    await cap('Running: he leans in as he picks up speed');
    await hold('ArrowRight', 60, true);
    await cap('Let go: a stumble-stop. Looks only, you can move again at once');
    await frames(70);
    const gx = await ev(() => $gamePlayer.x);             // line up under the house (x 18-24) whatever the frame rate did
    if (gx > 21) await hold('ArrowLeft', (gx - 21) * 16 - 2); else if (gx < 21) await hold('ArrowRight', (21 - gx) * 16 - 2);
    await frames(12);
    await cap('Bump into a wall: a small "oof", no lockout');
    await hold('ArrowUp', 40); await frames(10);
    const zoomOn = () => ev(() => $gameScreen.startZoom($gamePlayer.screenX(), $gamePlayer.screenY() - 24, 2, 20));
    const zoomOff = () => ev(() => $gameScreen.startZoom($gamePlayer.screenX(), $gamePlayer.screenY() - 24, 1, 20));
    await zoomOn(); await hold('ArrowUp', 40); await frames(25);
    await hold('ArrowLeft', 16); await frames(10);
    await cap('Running into it: a bigger bump and a tiny screen nudge');
    await hold('ArrowUp', 20, true); await frames(40); await zoomOff(); await frames(20);
    await cap('Footsteps change with the floor: stone, wood, water');
    await hold('ArrowDown', 34); await frames(6);
    await hold('ArrowRight', 230);
    await cap('Stand still: idle moments. The party answers Nero');
    await zoomOn(); await frames(560);
    await cap('Any key ends it in the same frame. Followers hop to catch up');
    await hold('ArrowLeft', 50); await zoomOff(); await hold('ArrowLeft', 60);
    await frames(30);
    await cap('Settings: every effect can be turned off, plus Reduced motion');
    await frames(70); await cap('');
    await ev(() => CQ.FieldFeel.openOptions()); await frames(50);
    for (let i = 0; i < 5; i++) { await page.keyboard.press('ArrowDown'); await frames(14); }
    await page.keyboard.press('Enter'); await frames(60);
    await page.keyboard.press('Escape'); await frames(20);
    await cap('Reduced motion on: same sounds, no bob, lean, sway or puffs');
    await hold('ArrowLeft', 120, true); await frames(50);
    await cap('');
    await frames(10);
    const calmAtEnd = await ev(() => ConfigManager.cqffCalm);
    const se = await ev(() => window.__se);
    fs.writeFileSync(path.join(outDir, 'sounds.json'), JSON.stringify({ t0, se }, null, 1));
    console.log(JSON.stringify({ sounds: se.length, calmAtEnd, errors: errors.filter(e => !/willReadFrequently|GPU stall/.test(e)) }));
  }
  await context.close();
  await browser.close(); server.close();
})();
