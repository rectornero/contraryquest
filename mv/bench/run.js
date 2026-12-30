// Drive the bench in headless Chromium.
// node run.js <game dir> <out dir> <mode>
//   mode "smoke": start a fight with auto play, check it ends, take screenshots on the way
//   mode "film":  same, recorded as video (out/fight.webm)
//   mode "keys":  play the first crew turn by keyboard, to check the input flow
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const [gameDir, outDir, mode = 'smoke'] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png',
                '.ogg': 'audio/ogg', '.m4a': 'audio/mp4', '.css': 'text/css' };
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
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const ctxOpts = { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 };
  if (mode === 'film') ctxOpts.recordVideo = { dir: outDir, size: { width: 1280, height: 720 } };
  const ctx = await browser.newContext(ctxOpts);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`http://localhost:${port}/index.html`);
  await page.waitForFunction(() => window.SceneManager && SceneManager._scene instanceof Scene_Map && SceneManager._scene.isReady(), null, { timeout: 30000 });
  await page.waitForTimeout(800);
  const shot = async (name) => page.screenshot({ path: path.join(outDir, name + '.png') });
  await shot('00-field');
  const state = () => page.evaluate(() => CQ.MapBattle.state());

  if (mode === 'keys') {
    await page.evaluate(() => { $gameMap.event(1).start(); });
    await page.waitForFunction(() => CQ.MapBattle.state().mode === 'move', null, { timeout: 20000 });
    await page.waitForTimeout(300);
    await shot('k1-move');
    for (const k of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowUp']) { await page.keyboard.press(k); await page.waitForTimeout(80); }
    await shot('k2-path');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => CQ.MapBattle.state().mode === 'menu', null, { timeout: 10000 });
    await page.waitForTimeout(400);
    await shot('k3-menu');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(300);
    const st = await state();
    await shot('k4-aim-or-act');
    console.log('after menu ok:', st.mode, st.active_unit);
    if (st.mode === 'aim') { await page.keyboard.press('Enter'); }
    await page.waitForTimeout(1500);
    await shot('k5-after');
    console.log(JSON.stringify(await state()));
  } else {
    await page.evaluate(() => { CQ.MapBattle.auto = true; $gameMap.event(1).start(); });
    const t0 = Date.now();
    let n = 0, last = '';
    while (Date.now() - t0 < 240000) {
      await page.waitForTimeout(700);
      const st = await state();
      const tag = st.active ? `r${st.round}-${st.phase}` : 'done';
      if (tag !== last && n < 14) { await shot(String(++n).padStart(2, '0') + '-' + tag); last = tag; }
      if (!st.active) break;
    }
    await page.waitForTimeout(1500);
    await shot('99-after');
    console.log('final:', JSON.stringify(await state()));
    console.log('log:', (await page.evaluate(() => CQ.MapBattle.log)).join('\n'));
  }
  console.log('errors:', errors.length ? errors.join('\n') : 'none');
  await ctx.close();
  await browser.close();
  server.close();
})().catch(e => { console.error(e); server.close(); process.exit(1); });
