// Drive the CQ_Homestead bench in headless Chromium and check every piece.
// node run.js <game dir> <out dir>
// Prints PASS/FAIL per check, writes screenshots, exits 1 on any failure or page error.
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const [gameDir, outDir] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png',
                '.ttf': 'font/ttf', '.css': 'text/css', '.ogg': 'audio/ogg' };
const server = http.createServer((req, res) => {
  const p = path.join(gameDir, decodeURIComponent(req.url.split('?')[0]));
  fs.readFile(p, (err, data) => {
    if (err) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' });
    res.end(data);
  });
}).listen(0);

const results = [];
function check(name, ok, info) { results.push([name, !!ok]); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? '  ' + JSON.stringify(info) : '')); }

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`http://localhost:${server.address().port}/index.html`);
  await page.waitForFunction(() => window.SceneManager && SceneManager._scene instanceof Scene_Map && SceneManager._scene.isReady(), null, { timeout: 30000 });
  await page.waitForTimeout(600);
  let n = 0;
  const shot = async (name) => page.screenshot({ path: path.join(outDir, String(++n).padStart(2, '0') + '-' + name + '.png') });
  const ev = (f, arg) => page.evaluate(f, arg);
  const key = async (k, times = 1) => { for (let i = 0; i < times; i++) { await page.keyboard.press(k); await page.waitForTimeout(90); } };
  const idle = () => page.waitForFunction(() => !CQ.Homestead.busy() && !$gameMap.isEventRunning(), null, { timeout: 8000 });
  const ui = (what) => page.waitForFunction((w) => CQ.Homestead._ui && CQ.Homestead._ui[w], what, { timeout: 8000 });
  const count = (name) => ev((nm) => CQ.Homestead.count(nm), name);
  const use = async (id) => { await ev((i) => $gameMap.event(i).start(), id); await page.waitForTimeout(250); };

  // fixed dice, no surprise weeds
  await ev(() => {
    let s = 42; CQ.Homestead.rng = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    $dataHomestead.care.weedChance = 0;
    const g = (n, c) => CQ.Homestead.gain(n, c);
    g('Turnip Seeds', 3); g('Moonbean Seeds', 1); g('Wild Berry', 1); g('Old Plank', 2);
  });
  check('config items were added to the database', await ev(() => !!CQ.Homestead.item('Turnip Seeds') && !!CQ.Homestead.item('Rock Knuckles') && !!CQ.Homestead.item('Lucky Moon Charm')));
  await shot('field');

  // --- farming
  await use(1); await ui('cmd'); await shot('plot-choices');
  await key('Enter'); await ui('note'); await shot('planted-note'); await key('Enter'); await idle();
  check('planting uses a seed', await count('Turnip Seeds') === 2);
  let p = await ev(() => CQ.Homestead.plot('1:1'));
  check('plot holds a turnip at stage 0', p && p.crop === 'turnip' && p.stage === 0, p);
  await ev(() => CQ.Homestead.sleep());
  p = await ev(() => CQ.Homestead.plot('1:1'));
  check('an unwatered crop waits (no growth, no wilting)', p.stage === 0, p);
  await use(1); await ui('cmd'); await key('Enter'); await ui('note'); await key('Enter'); await idle();   // Water
  check('watering marks the plot', (await ev(() => CQ.Homestead.plot('1:1'))).watered === true);
  await ev(() => CQ.Homestead.sleep());
  check('a watered crop grows one stage overnight', (await ev(() => CQ.Homestead.plot('1:1'))).stage === 1);
  await shot('sprout');
  for (let i = 0; i < 2; i++) { await ev(() => { CQ.Homestead.water('1:1'); CQ.Homestead.sleep(); }); }
  p = await ev(() => CQ.Homestead.plot('1:1'));
  check('three cared nights make it ripe', p.stage === 3, p);
  await shot('ripe');
  await use(1); await ui('cmd'); await key('Enter'); await ui('note'); await shot('harvest-note'); await key('Enter'); await idle();
  const turnips = await count('Turnip');
  check('harvest gives yield + no-weed bonus (2-3)', turnips >= 2 && turnips <= 3, turnips);
  check('a one-time crop frees the plot', (await ev(() => CQ.Homestead.plot('1:1'))) === null);
  // weeds
  await ev(() => { $dataHomestead.care.weedChance = 100; CQ.Homestead.plant('1:2', 'turnip'); CQ.Homestead.water('1:2'); CQ.Homestead.sleep(); });
  p = await ev(() => CQ.Homestead.plot('1:2'));
  check('weeds sprout overnight but the crop still grows', p.weeds === true && p.stage === 1, p);
  await shot('weeds');
  await use(2); await ui('cmd'); await shot('weed-choices');
  await ev(() => { CQ.Homestead.closeUi(); $dataHomestead.care.weedChance = 0; }); await idle();
  await ev(() => { CQ.Homestead.water('1:2'); CQ.Homestead.sleep(); CQ.Homestead.weed('1:2'); CQ.Homestead.water('1:2'); CQ.Homestead.sleep(); });
  const before = await count('Turnip');
  await ev(() => CQ.Homestead.harvest('1:2'));
  const got = (await count('Turnip')) - before;
  check('a crop left in weeds overnight gets no bonus (1-2)', got >= 1 && got <= 2, got);
  // regrowing crop
  await ev(() => { CQ.Homestead.plant('1:3', 'moonbean'); for (let i = 0; i < 6; i++) { CQ.Homestead.water('1:3'); CQ.Homestead.sleep(); } });
  p = await ev(() => CQ.Homestead.plot('1:3'));
  check('moonbean: 2 nights per stage, ripe after 6 cared nights', p.stage === 3, p);
  await ev(() => CQ.Homestead.harvest('1:3'));
  p = await ev(() => CQ.Homestead.plot('1:3'));
  check('moonbean regrows from stage 2 after picking', p && p.stage === 2, p);

  // --- gathering, common
  await use(5); await ui('note'); await shot('berry-note'); await key('Enter'); await idle();
  const berries = await count('Wild Berry');
  check('berry bush gives berries', berries >= 2, berries);
  await use(5); await ui('note');
  check('a picked bush says it is empty', (await ev(() => CQ.Homestead.log[CQ.Homestead.log.length - 1])).indexOf('Nothing left') === 0);
  await key('Enter'); await idle();
  await ev(() => CQ.Homestead.sleep());
  check('a common spot refills after one night', await ev(() => CQ.Homestead.spotReady('1:5', 'berry_bush')));
  await use(6); await ui('note'); await key('Enter'); await idle();
  check('tall grass gives fiber', (await count('Grass Fiber')) >= 2);

  // --- gathering, rare
  await use(7); await ui('note');
  check('rare rock asks for a tool', (await ev(() => CQ.Homestead.log[CQ.Homestead.log.length - 1])).indexOf('fingernails') > 0);
  await key('Enter'); await idle();
  await ev(() => CQ.Homestead.gain('Bent Pick', 1));
  await use(7); await ui('read'); await page.waitForTimeout(200); await shot('read-the-spot');
  const answer = await ev(() => CQ.Homestead._ui.board.answer);
  const cur = await ev(() => CQ.Homestead._ui.read.index());
  await key(answer > cur ? 'ArrowRight' : 'ArrowLeft', Math.abs(answer - cur));
  await key('Enter'); await ui('note'); await shot('read-best'); await key('Enter'); await idle();
  check('striking the odd crack gives the best haul', (await count('Shiny Stone (probably valuable)')) === 1);
  const waits = [];
  for (let i = 1; i <= 4; i++) { await ev(() => CQ.Homestead.sleep()); waits.push(await ev(() => CQ.Homestead.spotReady('1:7', 'glint_rock'))); }
  check('rare rock comes back slowly (after 4 nights)', JSON.stringify(waits) === '[false,false,false,true]', waits);
  const board = await ev(() => CQ.Homestead.readBoard('1:8', 'old_stump'));
  const wrong = (board.answer + 3) % 5;
  check('the darkest-wood rule marks one cell darkest', board.cells.filter(c => c.shade === 0).length === 1 && board.cells[board.answer].shade === 0);
  check('far from the mark = poor, next to it = good', await ev(([b, w]) => CQ.Homestead.readTier(b, w), [board, wrong]) !== 'best' &&
        await ev((b) => CQ.Homestead.readTier(b, (b.answer + 1) % 5 === b.answer + 1 ? b.answer + 1 : b.answer - 1), board) === 'good');

  // --- crafting
  await ev(() => { CQ.Homestead.gain('Honey Drop', 1); CQ.Homestead.gain('Wild Berry', 2); });
  await use(9);
  await page.waitForFunction(() => SceneManager._scene instanceof Scene_HSBench && SceneManager._scene.isReady(), null, { timeout: 8000 });
  await page.waitForTimeout(400);
  await shot('kitchen');
  await key('Enter'); await page.waitForTimeout(200);    // Add things -> item list
  await shot('kitchen-add');
  await ev(() => { const s = SceneManager._scene; s._pot = ['Wild Berry', 'Wild Berry', 'Honey Drop']; s._potWin.refresh(); s._items.refresh(); });
  await page.waitForTimeout(150); await shot('kitchen-pot');
  await ev(() => { const s = SceneManager._scene; s.backToCmd(); s.onTry(); });
  let res = await ev(() => SceneManager._scene.lastResult);
  check('the right mix makes Berry Jam and teaches it', res.ok && res.fresh && (await count('Berry Jam')) === 1, res.text);
  await page.waitForTimeout(150); await shot('kitchen-discovered');
  const turnipsNow = await count('Turnip');
  await ev(() => { const s = SceneManager._scene; s._pot = ['Turnip', 'Turnip']; s.onTry(); });
  res = await ev(() => SceneManager._scene.lastResult);
  check('one thing short says "close"', !res.ok && res.close, res.text);
  check('a miss costs one thing and gives junk', (await count('Turnip')) === turnipsNow - 1 && (await count('Burnt Something')) === 1);
  await page.waitForTimeout(150); await shot('kitchen-close');
  await ev(() => { const s = SceneManager._scene; s._pot = ['Wild Berry', 'Old Plank']; s.onTry(); });
  res = await ev(() => SceneManager._scene.lastResult);
  check('a far miss says it was not a recipe', !res.ok && !res.close, res.text);
  await ev(() => { CQ.Homestead.hint('turnip_soup'); SceneManager._scene.onRecipes(); });
  await page.waitForTimeout(200); await shot('kitchen-recipes');
  await ev(() => SceneManager._scene.popScene()); await page.waitForFunction(() => SceneManager._scene instanceof Scene_Map && SceneManager._scene.isReady());
  await idle();

  await ev(() => CQ.Homestead.gain('Recipe card: Rope', 1));
  check('a recipe card teaches its recipe', await ev(() => !!CQ.Homestead.state().known.rope));
  const once = await ev(() => {
    const H = CQ.Homestead; H.gain('Old Plank', 2); H.gain('Shiny Stone (probably valuable)', 2);
    const a = H.tryPot('workshop', ['Old Plank', 'Old Plank', 'Shiny Stone (probably valuable)']);
    const b = H.tryPot('workshop', ['Old Plank', 'Old Plank', 'Shiny Stone (probably valuable)']);
    return { a: a.ok, sw: $gameSwitches.value(5), b: b.ok };
  });
  check('a repair runs its effect once (guild sign switch on), then is done', once.a && once.sw && !once.b, once);
  const gear = await ev(() => {
    const H = CQ.Homestead; H.gain('Rock Bit', 2); H.gain('Grass Fiber', 1);
    return H.tryPot('workshop', ['Rock Bit', 'Rock Bit', 'Grass Fiber']).ok && H.count('Rock Knuckles') === 1 && DataManager.isWeapon(H.item('Rock Knuckles'));
  });
  check('gear comes out as real equipment (Rock Knuckles weapon)', gear);
  await use(10);
  await page.waitForFunction(() => SceneManager._scene instanceof Scene_HSBench && SceneManager._scene.isReady(), null, { timeout: 8000 });
  await ev(() => SceneManager._scene.onRecipes()); await page.waitForTimeout(300); await shot('workshop-recipes');
  await ev(() => { const H = CQ.Homestead; H.gain('Rock Bit', 2); H.gain('Grass Fiber', 1);
    const s = SceneManager._scene; s._recipes.select(s._recipes.list().findIndex(r => r.id === 'rock_knuckles')); s.onRecipeOk(); });
  check('choosing a known recipe fills the bench (it still waits for "Try it")', await ev(() => SceneManager._scene._pot.length === 3));
  await ev(() => SceneManager._scene.popScene()); await page.waitForFunction(() => SceneManager._scene instanceof Scene_Map && SceneManager._scene.isReady());

  // --- hints, notebook, sleep from an event, save
  await ev(() => $gameMap._interpreter.pluginCommand('Homestead', ['hint', 'lucky_charm']));
  check('a hint is shown on our note card and kept', await ev(() => CQ.Homestead.state().hints.lucky_charm === 1 && !!CQ.Homestead._ui && !!CQ.Homestead._ui.note));
  await shot('hint-note'); await key('Enter');
  const night = await ev(() => CQ.Homestead.state().night);
  await use(11); await idle();
  check('the bed event passes a night', (await ev(() => CQ.Homestead.state().night)) === night + 1);
  await ev(() => SceneManager.push(Scene_HSNotebook));
  await page.waitForFunction(() => SceneManager._scene instanceof Scene_HSNotebook && SceneManager._scene.isReady());
  await page.waitForTimeout(300); await shot('notebook-recipes');
  await key('ArrowRight'); await page.waitForTimeout(200); await shot('notebook-fields');
  await key('ArrowRight'); await page.waitForTimeout(200); await shot('notebook-places');
  await ev(() => SceneManager.goto(Scene_Map)); await page.waitForFunction(() => SceneManager._scene instanceof Scene_Map && SceneManager._scene.isReady());
  const rt = await ev(() => {
    const before = JSON.stringify(CQ.Homestead.state());
    const saved = JsonEx.stringify(DataManager.makeSaveContents());
    $gameSystem._homestead = null;
    DataManager.extractSaveContents(JsonEx.parse(saved));
    return JSON.stringify(CQ.Homestead.state()) === before;
  });
  check('everything survives save and load', rt);
  check('the menu has the Notebook command', await ev(() => { const w = new Window_MenuCommand(0, 0); return w.findSymbol('hsNotebook') >= 0; }));
  check('no stock windowskin on our windows', await ev(() => {
    const w = new CQ.Homestead.windows.Window_HSNote('x'); return w._refreshBack !== Window.prototype._refreshBack && w.contents.outlineWidth === 0;
  }));
  check('no page errors', errors.length === 0, errors);

  await ctx.close(); await browser.close(); server.close();
  const failed = results.filter(r => !r[1]).length;
  console.log(`\n${results.length - failed} of ${results.length} checks passed`);
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); server.close(); process.exit(1); });
