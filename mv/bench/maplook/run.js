// Drive the CQ_MapLook bench in headless Chromium and take captures.
// node run.js <game dir> <out dir>
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const [gameDir, outDir] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.css': 'text/css' };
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
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 })).newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`http://localhost:${port}/index.html`);
  await page.waitForFunction(() => window.SceneManager && SceneManager._scene instanceof Scene_Map && SceneManager._scene.isReady(), null, { timeout: 30000 });
  await page.waitForTimeout(1500);
  const shot = (name) => page.screenshot({ path: path.join(outDir, name + '.png') });
  const set = (o) => page.evaluate((o) => CQ.MapLook.set(o), o);
  const state = () => page.evaluate(() => CQ.MapLook.state());
  const webgl = await page.evaluate(() => Graphics.isWebGL());

  await set({ enabled: false }); await page.waitForTimeout(400); await shot('01-off');
  const off = await state();
  await set({ enabled: true, grade: 'day' }); await page.waitForTimeout(1400); await shot('02-day');
  const day = await state();
  await set({ grade: 'evening' }); await page.waitForTimeout(1400); await shot('03-evening');
  await set({ grade: 'night' }); await page.waitForTimeout(1400); await shot('04-night');
  const night = await state();
  await set({ grade: 'day' }); await page.waitForTimeout(1200);

  // balloons: all 10 as a sheet, plus three in the scene
  const url = await page.evaluate(() => CQ.MapLook.balloonBitmap()._canvas.toDataURL('image/png'));
  fs.writeFileSync(path.join(outDir, '05-balloon-sheet.png'), Buffer.from(url.split(',')[1], 'base64'));
  await page.evaluate(() => { $gameMap.event(1).requestBalloon(1); $gameMap.event(2).requestBalloon(4); $gamePlayer.requestBalloon(2); });
  await page.waitForTimeout(900); await shot('06-balloons-in-scene');

  // tall: Nero (player) and Laura (2nd follower) stretched, Aria not; then walk
  await page.waitForTimeout(1500);
  const heights = await page.evaluate(() => SceneManager._scene._spriteset._characterSprites
      .filter(s => s._character === $gamePlayer || s._character instanceof Game_Follower)
      .map(s => ({ name: s._characterName + ':' + s._characterIndex, tall: s._cqTall, ph: s.patternHeight() })));
  await shot('07-tall-standing');
  await set({ tall: false }); await page.waitForTimeout(300); await shot('08-tall-off-standing');
  await set({ tall: true }); await page.waitForTimeout(300);
  await page.keyboard.down('ArrowRight'); await page.waitForTimeout(260); await shot('09-tall-walking');
  await page.waitForTimeout(700); await page.keyboard.up('ArrowRight');
  await page.waitForTimeout(600);
  await page.evaluate(() => $gamePlayer.jump(0, 0)); await page.waitForTimeout(160); await shot('10-jump-shadow');
  await page.waitForTimeout(800);

  const fpsProbe = await page.evaluate(() => new Promise(res => {
    const t0 = performance.now(); const f0 = Graphics.frameCount;
    setTimeout(() => res((Graphics.frameCount - f0) / ((performance.now() - t0) / 1000)), 2000);
  }));
  console.log(JSON.stringify({ webgl, off, day, night, heights, fps: Math.round(fpsProbe), errors, benchError: await page.evaluate(() => window.__benchError || null) }, null, 1));
  await browser.close(); server.close();
})();
