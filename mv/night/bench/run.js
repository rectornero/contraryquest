// Drive the night bench in headless Chromium.
// node bench/run.js <game dir> <out dir> [mode] [lead] [partner] [steps]
//   mode "auto": an Auto night (steps sim steps per frame, default 4), screenshots on the way, checks it ends cleanly
//   mode "keys": walk with the keyboard, hush, open the Setlist and take a card by keyboard; checks the input flow
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const [gameDir, outDir, mode = 'auto', lead = 'nero', partner = 'aria', steps = '4'] = process.argv.slice(2);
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
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`http://localhost:${port}/index.html`);
  await page.waitForFunction(() => window.SceneManager && SceneManager._scene instanceof Scene_Map && SceneManager._scene.isReady(), null, { timeout: 30000 });
  await page.waitForTimeout(600);
  // MV reads keys once a frame: a press shorter than a frame can be missed, so hold each key a moment
  const tap = async (k) => { await page.keyboard.down(k); await page.waitForTimeout(120); await page.keyboard.up(k); await page.waitForTimeout(60); };
  const shot = async (name) => page.screenshot({ path: path.join(outDir, name + '.png') });
  await shot('00-map');
  const state = () => page.evaluate(() => {
    const n = CQ.Night.current;
    if (!n) return { on: false, last: CQ.Night.last || null };
    return { on: true, phase: n.phase, t: Math.round(n.songT), part: n.part(), hp: Math.round(n.lead.hp), lv: n.level,
             echoes: n.echoes.length, vol: Math.round(n.vol), boss: n.bossIn, hand: n.hand.slice(), fps: Math.round(Graphics._fpsMeter ? Graphics._fpsMeter.fps : 0) };
  });

  if (mode === 'keys') {
    await page.evaluate(([l, p]) => { CQ.Night.start({ stage: 'enetia', lead: l, partner: p, diff: 'easy', seed: 5 }); }, [lead, partner]);
    await page.waitForFunction(() => CQ.Night.current && CQ.Night.current.phase === 'play', null, { timeout: 20000 });
    const p0 = await page.evaluate(() => ({ x: CQ.Night.current.lead.p.x, y: CQ.Night.current.lead.p.y }));
    await page.keyboard.down('ArrowRight'); await page.waitForTimeout(700); await page.keyboard.up('ArrowRight');
    await page.keyboard.down('w'); await page.waitForTimeout(400); await page.keyboard.up('w');
    const p1 = await page.evaluate(() => ({ x: CQ.Night.current.lead.p.x, y: CQ.Night.current.lead.p.y }));
    console.log('walk: right then W moved', Math.round(p1.x - p0.x), Math.round(p1.y - p0.y));
    await page.keyboard.down('Shift'); await page.waitForTimeout(300);
    console.log('hush held:', await page.evaluate(() => CQ.Night.current.hushing));
    await page.keyboard.up('Shift');
    await shot('k1-walk');
    await page.evaluate(() => { const n = CQ.Night.current; n.xp = n.need() + 0.1; n.notes.push({ p: { x: n.lead.p.x, y: n.lead.p.y }, val: 0, t: 0 }); });
    await page.waitForFunction(() => CQ.Night.current.phase === 'setlist', null, { timeout: 10000 });
    await page.waitForTimeout(400);
    await shot('k2-setlist');
    const before = await page.evaluate(() => JSON.stringify(CQ.Night.current.skills) + JSON.stringify(CQ.Night.current.taken));
    await tap('ArrowRight');
    await tap('Enter'); await page.waitForTimeout(400);
    const after = await page.evaluate(() => ({ phase: CQ.Night.current.phase, got: JSON.stringify(CQ.Night.current.skills) + JSON.stringify(CQ.Night.current.taken) }));
    console.log('card taken by keyboard:', after.phase === 'play' && after.got !== before, after.got);
    await page.evaluate(() => { const n = CQ.Night.current; n.bondLead = 1; n.bondPartner = 1; });
    await tap('e'); await page.waitForTimeout(300);
    console.log('bond by E:', await page.evaluate(() => CQ.Night.current.bonds));
    await shot('k3-bond');
    // number keys and the mouse on the sticker cards
    const levelUp = () => page.evaluate(() => { const n = CQ.Night.current; n.xp = n.need() + 0.1; n.notes.push({ p: { x: n.lead.p.x, y: n.lead.p.y }, val: 0, t: 0 }); });
    await levelUp(); await page.waitForFunction(() => CQ.Night.current.phase === 'setlist', null, { timeout: 10000 }); await page.waitForTimeout(300);
    const want2 = await page.evaluate(() => CQ.Night.current.hand[1]);
    await tap('2'); await page.waitForTimeout(300);
    console.log('key 2 took the second card:', await page.evaluate((w) => CQ.Night.current.phase === 'play' && JSON.stringify(CQ.Night.current.skills).indexOf(w.split(':').pop()) >= 0 || (CQ.Night.current.taken[w] || 0) > 0, want2), want2);
    await levelUp(); await page.waitForFunction(() => CQ.Night.current.phase === 'setlist', null, { timeout: 10000 }); await page.waitForTimeout(300);
    const want3 = await page.evaluate(() => CQ.Night.current.hand[2]);
    const box3 = await page.evaluate(() => { const b = SceneManager._scene._setlist.boxes[2], k = Graphics.width / 1920; return { x: (b[0] + b[2] / 2) * k, y: (b[1] + b[3] / 2) * k }; });
    await page.mouse.move(box3.x, box3.y); await page.waitForTimeout(200);
    await shot('k3b-hover');
    await page.mouse.down(); await page.waitForTimeout(100); await page.mouse.up(); await page.waitForTimeout(300);
    console.log('mouse click took the third card:', await page.evaluate(() => CQ.Night.current.phase === 'play'), want3);
    await tap('Escape'); await page.waitForTimeout(300);
    await shot('k4-pause');
    await tap('ArrowDown'); await tap('Enter'); await page.waitForTimeout(500);
    await shot('k5-end');
    await tap('Enter'); await page.waitForTimeout(1200);
    console.log('back on the map:', await page.evaluate(() => SceneManager._scene instanceof Scene_Map), JSON.stringify(await state()));
  } else {
    await page.evaluate(([l, p, s]) => { CQ.Night.steps = +s; CQ.Night.start({ stage: 'enetia', lead: l, partner: p, auto: true, seed: 11 }); }, [lead, partner, steps]);
    const marks = [5, 30, 60, 96, 110, 125, 150, 172];
    let mi = 0;
    const t0 = Date.now();
    while (Date.now() - t0 < 600000) {
      await page.waitForTimeout(250);
      const st = await state();
      if (!st.on) break;
      if (st.phase === 'setlist' && !fs.existsSync(path.join(outDir, 'setlist.png'))) await shot('setlist');
      if (mi < marks.length && st.t >= marks[mi]) { await shot(String(marks[mi]).padStart(3, '0') + 's-' + ['overture', 'build', 'drop', 'coda', 'dawn'][st.part]); console.log(JSON.stringify(st)); mi++; }
      if (st.phase === 'end' && !fs.existsSync(path.join(outDir, 'end.png'))) { await page.waitForTimeout(300); await shot('end'); }
    }
    await page.waitForTimeout(1000);
    console.log('result:', JSON.stringify(await page.evaluate(() => CQ.Night.last)), 'map again:', await page.evaluate(() => SceneManager._scene instanceof Scene_Map));
    console.log('time', Math.round((Date.now() - t0) / 1000) + 's');
  }
  console.log('errors:', errors.length ? errors.join('\n') : 'none');
  await ctx.close(); await browser.close(); server.close();
})().catch(e => { console.error(e); server.close(); process.exit(1); });
