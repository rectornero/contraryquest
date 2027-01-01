// Drive the CQ_Summon real-files bench (make_real_bench.py) in headless Chromium: the chapel, doors in a half circle.
//   node run_real.js <game dir> <out dir> check   checks + screenshots (prints JSON)
//   node run_real.js <game dir> <out dir> clip    walk-through video + sound log (then make_clip.py)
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
  const t0 = Date.now();
  const context = await browser.newContext(ctxOpts);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text()); });
  await page.goto(`http://localhost:${port}/index.html`);
  await page.waitForFunction(() => window.SceneManager && SceneManager._scene instanceof Scene_Map && SceneManager._scene.isReady(), null, { timeout: 30000 });
  await page.waitForTimeout(600);
  const ev = (f, a) => page.evaluate(f, a);
  const frames = async (n) => { const f0 = await ev(() => Graphics.frameCount); await page.waitForFunction((t) => Graphics.frameCount >= t, f0 + n, { timeout: 120000 }); };
  const shot = (name) => page.screenshot({ path: path.join(outDir, name + '.png') });
  const press = async (key) => { await page.keyboard.down(key); await frames(3); await page.keyboard.up(key); await frames(2); };
  const warp = (x, y, d) => ev(([x, y, d]) => { $gamePlayer.locate(x, y); $gamePlayer.setDirection(d); $gamePlayer.followers().synchronize(x, y, d); }, [x, y, d]);
  const phase = () => ev(() => CQ.Summon.state() && CQ.Summon.state().phase);
  const ORDER = ['pick', 'offer', 'dance', 'consume', 'beam', 'walk', 'rest', 'summary', 'end'];
  const waitPhase = async (p, extra) => { await page.waitForFunction(([p, O]) => CQ.Summon.state() && O.indexOf(CQ.Summon.state().phase) >= O.indexOf(p), [p, ORDER], { timeout: 60000 }); if (extra) await frames(extra); };
  // walk with real key presses, one tile at a time, until the player stands on (x, y)
  const walkTo = async (route) => {
    for (const [key, n] of route) {
      for (let i = 0; i < n; i++) {
        const before = await ev(() => [$gamePlayer.x, $gamePlayer.y]);
        await page.keyboard.down(key);
        await page.waitForFunction((b) => $gamePlayer.x !== b[0] || $gamePlayer.y !== b[1], before, { timeout: 5000 }).catch(() => {});
        await page.keyboard.up(key);
        await page.waitForFunction(() => !$gamePlayer.isMoving(), null, { timeout: 5000 });
        await frames(1);
      }
    }
  };
  const bump = async (key) => { await page.keyboard.down(key); await frames(10); await page.keyboard.up(key); await frames(2); };
  const cap = (t) => ev((t) => window.caption(t), t);
  const FORCE = [4, 3, 3, 5, 3, 6, 4, 3, 5, 3];   // portal order: nearest to the crystals first

  if (mode === 'check') {
    const out = { errors };
    // 1. Odds and pity on the roll alone (seeded), 200,000 summons, a hero always ready
    out.odds = await ev(() => {
      let s = 12345; const rng = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
      const keep = CQ.Summon.rng; CQ.Summon.rng = rng;
      const rec = { pity5: 0, pity6: 0 }, n = 200000, c = { 3: 0, 4: 0, 5: 0, 6: 0 };
      let gap = 0, maxGap5 = 0;
      for (let i = 0; i < n; i++) { const t = CQ.Summon.rollTier(rec, () => true); c[t]++; gap++; if (t === 5) { maxGap5 = Math.max(maxGap5, gap); gap = 0; } }
      // pity alone: a roll that never wins by chance
      CQ.Summon.rng = () => 0.999999;
      const r2 = { pity5: 0, pity6: 0 }, first = { 5: 0, 6: 0 };
      for (let i = 1; i <= 10000; i++) { const t = CQ.Summon.rollTier(r2, () => true); if (!first[t] && (t === 5 || t === 6)) first[t] = i; }
      // no hero ready: a 5 star turns into a 4 star and the pity keeps counting
      const r3 = { pity5: 0, pity6: 0 }; let fives = 0;
      for (let i = 0; i < 200; i++) if (CQ.Summon.rollTier(r3, () => false) === 5) fives++;
      CQ.Summon.rng = keep;
      return { pct: { 3: +(c[3] / n * 100).toFixed(2), 4: +(c[4] / n * 100).toFixed(2), 5: +(c[5] / n * 100).toFixed(2), 6: c[6] },
               maxGap5, firstPity5: first[5], firstPity6: first[6], noHeroFives: fives, noHeroPity5: r3.pity5 };
    });

    // 2. Not enough Terasparks: the crystals stay quiet, nothing is charged
    const w0 = await ev(() => window.__windows);
    await warp(12, 17, 8); await frames(5);
    await press('Enter'); await frames(12); await shot('s01-not-enough');
    out.short = await ev(() => ({ phase: CQ.Summon.state() && CQ.Summon.state().phase, sparks: CQ.Summon.sparks() }));
    await press('Enter'); await frames(5);
    out.shortClosed = await ev(() => CQ.Summon.state() === null && $gameSystem.isMenuEnabled());

    // 3. The full summon: offer card, 10 portals
    await ev(() => CQ.Summon.addSparks(12));
    await press('Enter'); await frames(12);
    await shot('s02-offer-card');
    await press('ArrowLeft'); await press('ArrowLeft'); await frames(3); await shot('s03-offer-8');
    await press('ArrowRight'); await press('ArrowRight'); await press('ArrowRight'); await frames(3);
    out.pickCount = await ev(() => CQ.Summon.state().count);
    await ev((f) => { CQ.Summon.force = f.slice(); }, FORCE);
    const items0 = await ev(() => [16,26,36,15,39].reduce((n, i) => n + $gameParty.numItems($dataItems[i]), 0));
    await press('Enter');
    await frames(40); await shot('s04-sparks-rise');
    await waitPhase('dance', 70); await shot('s05-sparks-dance');
    await waitPhase('beam', 10); await shot('s06-beam');
    await waitPhase('walk', 2); await frames(30); await shot('s07-portals-lit');
    out.afterOffer = await ev(() => ({ sparks: CQ.Summon.sparks(), state: CQ.Summon.state(), canMove: $gamePlayer.canMove(), menu: $gameSystem.isMenuEnabled() }));
    out.given = await ev((i0) => {
      const r = CQ.Summon.record();
      return { items: [16,26,36,15,39].reduce((n, i) => n + $gameParty.numItems($dataItems[i]), 0) - i0,
               town: r.town.slice(), classes: JSON.parse(JSON.stringify(r.classes)), axioms: r.axioms.slice(), pity5: r.pity5, pity6: r.pity6, total: r.total };
    }, items0);
    // standing on the offering step right after the beam must not open everything
    out.stillWalk = (await phase()) === 'walk';
    // walk up to the nearest door (10,12): left, then up the aisle, and walk into it
    await walkTo([['ArrowLeft', 2], ['ArrowUp', 4]]);
    out.doorBlocks = await ev(() => $gamePlayer.y) === 13;
    await bump('ArrowUp');
    await frames(30); await shot('s08-open-monster');
    await frames(40);
    // then (15,12): the 5 star hero, opened by facing it and pressing OK
    await walkTo([['ArrowDown', 1], ['ArrowRight', 5], ['ArrowUp', 1]]);
    await press('Enter');
    await frames(30); await shot('s09-open-hero');
    await frames(60); await shot('s10-hero-card');
    out.openedByWalking = await ev(() => CQ.Summon.state().open);
    // back to the step in front of the crystals: the rest open together
    await walkTo([['ArrowDown', 4], ['ArrowLeft', 3]]);
    await frames(40); await shot('s11-rest-opening');
    await waitPhase('summary', 25); await shot('s12-summary');
    await press('Enter'); await frames(14); await shot('s13-leaving');
    await page.waitForFunction(() => CQ.Summon.state() === null, null, { timeout: 10000 });
    await frames(5);
    out.after = await ev(() => ({ menu: $gameSystem.isMenuEnabled(), canMove: $gamePlayer.canMove(), sparks: CQ.Summon.sparks(),
      tilemapKids: SceneManager._scene._spriteset._tilemap.children.length }));
    out.stockWindowsAdded = (await ev(() => window.__windows)) - w0;
    out.sounds = await ev(() => [...new Set(window.__se.map(s => s.name))]);
    await shot('s14-after');

    // 4. Reduced motion: no flash or shake, fewer sparks
    await ev(() => { ConfigManager.cqffCalm = true; CQ.Summon.addSparks(1); CQ.Summon.force = [3]; });
    await warp(12, 17, 8); await frames(5); await press('Enter'); await frames(12);
    await press('Enter'); await frames(10);
    out.calm = await ev(() => ({ fx: CQ.Summon.state().fx }));
    let flashSeen = 0;
    while ((await phase()) !== 'walk') { flashSeen = Math.max(flashSeen, await ev(() => $gameScreen._flashDuration + $gameScreen._shakeDuration)); await frames(4); }
    out.calm.flashOrShake = flashSeen;
    await ev(() => CQ.Summon.offer()); // the crystal's own command while portals are open = open the rest
    await waitPhase('summary', 25); await press('Enter');
    await page.waitForFunction(() => CQ.Summon.state() === null, null, { timeout: 10000 });
    out.fps = await ev(() => new Promise(res => { const t = performance.now(), f = Graphics.frameCount; setTimeout(() => res(Math.round((Graphics.frameCount - f) / ((performance.now() - t) / 1000))), 1500); }));
    out.benchError = await ev(() => window.__benchError || null);
    console.log(JSON.stringify(out, null, 1));
  } else {
    await ev(() => { window.__se.length = 0; CQ.Summon.addSparks(10); });
    const clipF0 = await ev(() => Graphics.frameCount), clipT0 = Date.now();
    await warp(12, 22, 8); await frames(30);
    await cap('The party reaches the temple with 10 Terasparks');
    await walkTo([['ArrowUp', 5]]); await frames(20);
    await cap('Touch the crystals: how many to offer?');
    await press('Enter'); await frames(50);
    await ev((f) => { CQ.Summon.force = f.slice(); }, FORCE);
    await cap('');
    await press('Enter');
    await frames(40); await cap('The Terasparks dance around the crystals...');
    await waitPhase('consume'); await cap('...and are consumed');
    await waitPhase('beam'); await cap('A beam drops into the earth and calls up the doors');
    await waitPhase('walk', 50); await cap('The light under each door hints what waits behind it');
    await frames(90); await cap('');
    await walkTo([['ArrowLeft', 2], ['ArrowUp', 4]]); await bump('ArrowUp');
    await frames(120);
    await walkTo([['ArrowDown', 1], ['ArrowRight', 5], ['ArrowUp', 1]]); await press('Enter');
    await frames(170);
    await cap('Step back to the crystals: the rest open together');
    await walkTo([['ArrowDown', 4], ['ArrowLeft', 3]]);
    await frames(30); await cap('');
    await waitPhase('summary', 150);
    await press('Enter');
    await page.waitForFunction(() => CQ.Summon.state() === null, null, { timeout: 10000 });
    await frames(60);
    const sounds = await ev(() => window.__se);
    const fc = await ev(() => Graphics.frameCount);
    fs.writeFileSync(path.join(outDir, 'sounds.json'), JSON.stringify({ t0, sounds, f0: clipF0, t1: Date.now(), f1: fc, tStart: clipT0 }));
    if (errors.length) console.log(JSON.stringify(errors));
  }
  await context.close();
  await browser.close();
  server.close();
})().catch(e => { console.error(e); process.exit(1); });
