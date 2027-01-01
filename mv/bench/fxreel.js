// Frame-exact reel of the battle effects (CQ_BattleFX) on the bench.
// node fxreel.js <game dir> <out dir> [every=2]
// The game loop is stopped and stepped by hand, so every captured frame is exact (no dropped frames in
// headless Chromium). Frames go to <out dir>/f_00001.png...; encode with
//   ffmpeg -framerate 30 -i f_%05d.png -c:v libx264 -pix_fmt yuv420p -crf 18 reel.mp4
// (every=2 at 30 fps plays in real time).
// Scenes: crew banner, spells, a forced crit (impact frame), an ult with its cut-in, every faint style,
// a friend resting, the foes' banner, and a boss faint with the final blow.
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const [gameDir, outDir, everyArg] = process.argv.slice(2);
const every = Number(everyArg || 2);
fs.mkdirSync(outDir, { recursive: true });
for (const f of fs.readdirSync(outDir)) if (/^f_\d+\.png$/.test(f)) fs.unlinkSync(path.join(outDir, f));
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

  // Stop the live loop; from here the reel steps the game itself.
  await page.evaluate(() => {
    SceneManager.requestUpdate = function() {};
    window.__step = function(n) {
      for (let i = 0; i < n; i++) {
        SceneManager.updateInputData();
        SceneManager.updateManagers();
        SceneManager.changeScene();
        SceneManager.updateScene();
      }
      SceneManager.renderScene();
    };
  });
  await page.waitForTimeout(100);

  let frame = 0;
  const marks = [];
  const mark = (label) => { marks.push({ frame: frame + 1, label }); console.log(`frame ${frame + 1}: ${label}`); };
  // step n game frames, capturing one picture every `every` frames
  const film = async (n) => {
    for (let i = 0; i < n; i += every) {
      await page.evaluate((k) => window.__step(k), Math.min(every, n - i));
      await page.screenshot({ path: path.join(outDir, 'f_' + String(++frame).padStart(5, '0') + '.png') });
    }
  };
  const skip = async (n) => page.evaluate((k) => window.__step(k), n);
  const ev = (fn, arg) => page.evaluate(fn, arg);
  // wait (stepping, not filming) until images are in
  const settle = async () => {
    for (let i = 0; i < 100; i++) {
      if (await ev(() => ImageManager.isReady())) return;
      await page.waitForTimeout(50);
      await skip(1);
    }
  };

  // One fight with every foe on the map, toughened so the skill scenes don't knock anyone out.
  await ev(() => {
    $gameMap.events().forEach(e => { if (e.event()) e.event().meta['MB group'] = 'all'; });
    CQ.MapBattle.auto = false;
    $gameMap.event(1).start();
  });
  // a few frames for the start (the event interpreter hands the fight over)
  await skip(2);
  await settle();
  mark('crew banner');
  await film(170);
  await ev(() => {
    const F = CQ.MapBattle.fight;
    F.foes.forEach(u => { u.battler.addParam(0, 6000); u.battler.setHp(u.battler.mhp); });
    F.crew.forEach(u => { u.battler.setTp(100); u.battler.setMp(999); });
    window.__reelDone = true;
  });

  // Run an action as the fight's main flow and film until it returns.
  const act = async (label, crewIndex, moveIndex, foeIndex, stand, maxFrames) => {
    await ev(([ci, mi, fi, st]) => {
      const MB = CQ.MapBattle, F = MB.fight;
      const u = F.crew[ci];
      const t = F.foes.filter(x => x.alive())[fi];
      if (st) { u.locate(t.x + st[0], t.y + st[1]); u.setDirection(st[0] < 0 ? 6 : 4); }
      F.view = null; F.active = u; F.hudDirty = true;
      window.__reelDone = false;
      F.main = (function*() { yield* MB.doAction(u, u.spec.moves[mi], t); yield* (function*(){ for (let i = 0; i < 20; i++) yield; })(); window.__reelDone = true; })();
    }, [crewIndex, moveIndex, foeIndex, stand]);
    mark(label);
    for (let n = 0; n < (maxFrames || 400); n += 20) {
      await film(20);
      if (await ev(() => window.__reelDone)) break;
    }
  };

  await act('Aria: Pin Down (ice shot)', 1, 1, 0, [-3, 0]);
  await act('Laura: Spark (bolt)', 2, 0, 1, [-2, 0]);
  await act('Nero: Double Dare (slash x2)', 0, 1, 2, [-1, 0]);
  await ev(() => { window.__critWas = Game_Action.prototype.itemCri; Game_Action.prototype.itemCri = function() { return 1; }; });
  await act('Nero: critical hit (impact frame)', 0, 0, 0, [-1, 0]);
  await ev(() => { Game_Action.prototype.itemCri = window.__critWas; });
  await act('Laura: Patch Up (heal)', 2, 1, 0, null);
  await ev(() => { const F = CQ.MapBattle.fight; F.crew.forEach(u => u.battler.setTp(100)); });
  await act('Nero ult: Half-Demon Flare (cut-in, fire, shock)', 0, 2, 1, [-1, 0], 700);
  await ev(() => { const F = CQ.MapBattle.fight; F.crew.forEach(u => u.battler.setTp(100)); });
  await act('Aria ult: Bramble Rain (cut-in, petals)', 1, 2, 0, [-3, 0], 700);
  await ev(() => { const F = CQ.MapBattle.fight; F.crew.forEach(u => u.battler.setTp(100)); });
  await act('Laura ult (cut-in, bolt, pillar)', 2, 2, 1, [-2, 0], 700);

  // Faints, five at a time, staggered. The Stone Warden (the boss) stays until last.
  const faintRound = async (label, styles) => {
    await ev(() => {
      const MB = CQ.MapBattle, F = MB.fight;
      F.main = (function*() { for (;;) yield; })();
      F.foes.forEach(u => { if (!u.alive() || u.spec.boss) return; u.battler.setHp(1); });
    });
    mark(styles.every(x => x) ? label + ': ' + styles.join(', ') : label);
    for (const s of styles) {
      const said = await ev((style) => {
        const F = CQ.MapBattle.fight;
        const foes = F.foes.filter(u => u.alive());
        const i = foes.findIndex(u => !u.spec.boss);
        const line = foes[i].battler.name() + ': ' + (style || CQ.BattleFX.faintStyle(foes[i]));
        CQ.BattleFX.testFaint(i, style || undefined);
        return line;
      }, s);
      console.log('  faint', said);
      await film(36);
    }
    await film(70);
  };
  const reviveFoes = async () => ev(() => {
    const F = CQ.MapBattle.fight;
    F.foes.forEach(u => {
      if (!u.ko) return;
      u.ko = false; u.fxv = null; delete u.collapse; u.fadeOut = 0; u.ox = u.oy = 0; u.forceFaint = null;
      u.battler.removeState(u.battler.deathStateId()); u.battler.setHp(u.battler.mhp);
    });
  });
  if (process.env.REEL_FAINTS === 'own') {
    // each foe leaves its own way (config, note tag or the guess from its name and picture)
    const n = await ev(() => CQ.MapBattle.fight.foes.filter(u => u.alive() && !u.spec.boss).length);
    await faintRound('faints, each foe its own way', Array(n).fill(null));
  } else {
    await faintRound('faints 1', ['shatter', 'melt', 'poof', 'flee', 'wisp']);
    await reviveFoes();
    await film(10);
    await faintRound('faints 2', ['crumble', 'wilt', 'embers', 'bubbles', 'bow']);
  }

  // A friend falls: they rest (dizzy stars) instead of vanishing.
  await ev(() => {
    const MB = CQ.MapBattle, F = MB.fight;
    const laura = F.crew[2];
    laura.battler.setHp(0);
    MB.knockOut(laura, F.foes.find(u => u.alive()));
  });
  mark('Laura rests');
  await film(120);

  // The foes' banner, then the boss faint ends the fight (final blow, slow motion).
  await ev(() => {
    const MB = CQ.MapBattle, F = MB.fight;
    window.__reelDone = false;
    F.main = (function*() { F.round++; yield* MB.banner((MB.kit.cfg().sides || {}).monsters || 'The monsters move', 'foe'); window.__reelDone = true; for (;;) yield; })();
  });
  mark('foe banner');
  for (let n = 0; n < 240; n += 20) { await film(20); if (await ev(() => window.__reelDone)) break; }
  await film(10);
  await ev(() => {
    const MB = CQ.MapBattle, F = MB.fight;
    const boss = F.foes.find(u => u.alive() && u.spec.boss) || F.foes.find(u => u.alive());
    boss.battler.setHp(0);
    MB.knockOut(boss, F.crew[0]);
  });
  mark('boss faint + final blow');
  await film(300);

  fs.writeFileSync(path.join(outDir, 'marks.json'), JSON.stringify({ every, frames: frame, marks }, null, 1));
  console.log('frames:', frame);
  console.log('errors:', errors.length ? errors.join('\n') : 'none');
  await ctx.close();
  await browser.close();
  server.close();
})().catch(e => { console.error(e); server.close(); process.exit(1); });
