// Copy ConQuest's own UI look into mv/night/assets: the sticker art (Setlist cards), the Lucide icons (white, rasterised
// to PNG so MV can tint them) and the three fonts, with their licence texts.
// Usage: node tools/ui_assets.js <starchasers checkout>/conquest
// The stickers and fonts come from the ConQuest branch with the sticker cards (rectornero/starchasers PR 260,
// claude/project-thread-bnxtic, 22 Dec 2026). Only stickers for skills and cards this night has are copied.
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const SRC = process.argv[2];
const OUT = path.join(__dirname, '..', 'assets');
global.window = global;
require('../plugins/CQ_NightData.js');
const D = CQ.NightData;
const ICONS = ['dice-5', 'notebook-pen', 'hand', 'sparkles', 'wand-sparkles', 'heart', 'shield', 'flame', 'hourglass',
  'crosshair', 'target', 'volume-2', 'pause', 'music', 'arrow-up', 'star', 'sun', 'moon', 'zap', 'waves', 'trophy', 'play',
  'users', 'sunrise', 'refresh-cw', 'magnet', 'gauge', 'x'];

(async () => {
  const mk = (p) => fs.mkdirSync(p, { recursive: true });
  // stickers: every skill of the six trees (and its base for Duo forms), every helper card
  const want = new Set(Object.keys(D.CARDS));
  Object.values(D.TREE).forEach(t => { t.s3.concat(t.s4).forEach(id => want.add(id)); t.hm.forEach(r => want.add(r[2])); });
  const sdir = path.join(OUT, 'img', 'cqnight', 'stickers'); mk(sdir);
  let n = 0, miss = [];
  want.forEach(id => {
    const f = path.join(SRC, 'assets', 'stickers', id + '.png');
    if (fs.existsSync(f)) { fs.copyFileSync(f, path.join(sdir, id + '.png')); n++; } else { miss.push(id); }
  });
  console.log('stickers copied', n, 'missing', miss.length, miss.join(' '));
  // fonts
  const fdir = path.join(OUT, 'fonts', 'cqnight'); mk(fdir);
  [['Nunito[wght].ttf', 'Nunito.ttf'], ['Oxanium[wght].ttf', 'Oxanium.ttf'], ['PixelifySans[wght].ttf', 'PixelifySans.ttf'],
   ['OFL-Nunito.txt'], ['OFL-Oxanium.txt'], ['OFL-PixelifySans.txt']].forEach(([a, b]) =>
    fs.copyFileSync(path.join(SRC, 'assets', 'fonts', a), path.join(fdir, b || a)));
  // icons: white strokes on alpha, 96 px
  const idir = path.join(OUT, 'img', 'cqnight', 'icons'); mk(idir);
  fs.copyFileSync(path.join(SRC, 'assets', 'icons', 'LICENSE-lucide.txt'), path.join(idir, 'LICENSE-lucide.txt'));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 96, height: 96 } });
  for (const ic of ICONS) {
    let svg = fs.readFileSync(path.join(SRC, 'assets', 'icons', ic + '.svg'), 'utf8');
    svg = svg.replace(/width="\d+"/, 'width="96"').replace(/height="\d+"/, 'height="96"').replace(/stroke="[^"]*"/, 'stroke="#ffffff"');
    await page.setContent('<html><body style="margin:0;background:transparent">' + svg + '</body></html>');
    await page.locator('svg').screenshot({ path: path.join(idir, ic + '.png'), omitBackground: true });
  }
  await browser.close();
  console.log('icons', ICONS.length, 'fonts 3');
})();
