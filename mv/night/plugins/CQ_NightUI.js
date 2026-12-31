//=============================================================================
// CQ_NightUI.js: ConQuest's own look for the night on MV. No MV window skin anywhere.
// Artache, 30 Dec 2026. The cream look of ConQuest (Lux, 18-19 Dec): cards on paper, ink words, terracotta for what
// to press, sticker art on the Setlist cards, Oxanium / Nunito / Pixelify Sans, Lucide icons; the HUD in dark glass
// with gold rims over the night.
//=============================================================================
/*:
 * @plugindesc ConQuest night: its own HUD, sticker Setlist, pause and end card. Put below CQ_Night.
 * @author Artache
 *
 * @help
 * Needs these folders in the game (copied from mv/night/assets):
 *   img/cqnight/stickers/<card or skill id>.png   sticker art for the Setlist cards
 *   img/cqnight/icons/<name>.png                  white Lucide icons (tinted when drawn)
 *   fonts/cqnight/Nunito.ttf, Oxanium.ttf, PixelifySans.ttf (with their OFL licence texts)
 * Everything is drawn by this plugin: the game's window skin never shows during a night.
 */

var CQ = window.CQ = window.CQ || {};

(function () {
    'use strict';
    var KIT = CQ.NightKit;
    if (!KIT) { throw new Error('CQ_NightUI goes below CQ_Night in the plugin list.'); }
    var D = KIT.D, Tree = KIT.Tree, NAMES = KIT.NAMES, COLS = KIT.COLS, BOSSES = KIT.BOSSES;
    var W = 1920, H = 1080;   // everything is laid out on ConQuest's 1920 x 1080 page, drawn at the game's size
    function sx() { return Graphics.width / W; }
    function sy() { return Graphics.height / H; }

    // ------------------------------------------------------------------ the palette (ConQuest scripts/core/lux.gd)
    var C = {
        GOLD: '#ffde94', GOLD_DEEP: '#db9e47', CREAM: '#fff7e6', INK: '#301f14', INK_SOFT: '#664730', INK_RED: '#8f2b21',
        PAPER: '#f8f0de', PAPER_DEEP: '#eadcc2', ACCENT: '#ca613c', ACCENT_DEEP: '#953e27', SAGE: '#5e7d5e', LINE: 'rgba(102,71,48,0.22)',
        GLASS: 'rgba(22,16,40,0.82)', GLASS_HI: 'rgba(48,36,78,0.82)', BREATH: '#6fe08a', BREATH_LOW: '#ff7a63'
    };
    function rgb(c, a) { return 'rgba(' + Math.round(c[0] * 255) + ',' + Math.round(c[1] * 255) + ',' + Math.round(c[2] * 255) + ',' + (a === undefined ? 1 : a) + ')'; }

    // ------------------------------------------------------------------ fonts
    var FONT = { deco: 'CQ Pixel', head: 'CQ Oxanium', body: 'CQ Nunito' };
    var fontsReady = false, fontGen = 0;
    (function loadFonts() {
        if (typeof FontFace === 'undefined' || !document.fonts) { fontsReady = true; return; }
        var list = [['CQ Nunito', 'fonts/cqnight/Nunito.ttf'], ['CQ Oxanium', 'fonts/cqnight/Oxanium.ttf'], ['CQ Pixel', 'fonts/cqnight/PixelifySans.ttf']];
        Promise.all(list.map(function (f) {
            var ff = new FontFace(f[0], 'url("' + f[1] + '")', { weight: '100 900' });
            document.fonts.add(ff);
            return ff.load().catch(function () { return null; });
        })).then(function () { fontsReady = true; fontGen++; });
    })();
    function font(kind, size, weight) { return (weight || (kind === 'body' ? 700 : 600)) + ' ' + size + 'px "' + FONT[kind] + '", "GameFont", sans-serif'; }

    // ------------------------------------------------------------------ pictures (stickers, icons): plain images, redraw when they land
    var imgs = {}, imgGen = 0;
    function img(src) {
        var e = imgs[src];
        if (!e) {
            e = imgs[src] = new Image();
            e.onload = function () { imgGen++; };
            e.onerror = function () { e.failed = true; imgGen++; };
            e.src = src;
        }
        return e.complete && !e.failed && e.naturalWidth ? e : null;
    }
    function sticker(id) {
        var base = String(id).replace(/_(brave|playful|focused|calm)$/, '');
        return img('img/cqnight/stickers/' + id + '.png') || img('img/cqnight/stickers/' + base + '.png');
    }
    var tinted = {};
    function icon(ctx, name, x, y, size, color) {
        var im = img('img/cqnight/icons/' + name + '.png');
        if (!im) { return; }
        var key = name + '|' + color, c = tinted[key];
        if (!c) {
            c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
            var g = c.getContext('2d');
            g.drawImage(im, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
            tinted[key] = c;
        }
        ctx.drawImage(c, x, y, size, size);
    }

    // ------------------------------------------------------------------ drawing on a canvas
    function rr(ctx, x, y, w, h, r) {
        r = Math.min(r, w / 2, h / 2);
        ctx.beginPath();
        ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    }
    // Lux panel skins: card (paper on the page, a hard drop like a sticker), well (sunk), pick (the chosen one),
    // accent (terracotta button), sage, glass (the HUD over the night).
    var SKIN = {
        card: { a: '#fffcf4', b: '#fcf4e5', line: '#c9b394', lw: 1.5, drop: 5, dropCol: 'rgba(140,102,66,0.30)' },
        well: { a: '#ecdfc8', b: '#f1e6d1', line: '#ccb38f', lw: 1, drop: 0 },
        pick: { a: '#fff4e2', b: '#fee8cc', line: '#b34d2b', lw: 3.5, drop: 6, dropCol: 'rgba(178,77,43,0.55)', glow: 'rgba(217,102,51,0.38)' },
        accent: { a: '#da7349', b: '#bb5331', line: '#9e3e21', lw: 2, drop: 7, dropCol: '#782b17' },
        sage: { a: '#789973', b: '#5c7a59', line: '#476145', lw: 2, drop: 6, dropCol: '#334d2e' },
        glass: { a: 'rgba(40,30,66,0.86)', b: 'rgba(20,14,36,0.86)', line: null, lw: 3, drop: 0 }
    };
    function panel(ctx, x, y, w, h, skin, r) {
        var s = SKIN[skin] || SKIN.card;
        r = r === undefined ? 22 : r;
        ctx.save();
        if (s.glow) { ctx.shadowColor = s.glow; ctx.shadowBlur = 18; }
        if (s.drop) { rr(ctx, x, y + s.drop, w, h, r); ctx.fillStyle = s.dropCol; ctx.fill(); }
        ctx.shadowBlur = 0;
        var g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, s.a); g.addColorStop(1, s.b);
        rr(ctx, x, y, w, h, r); ctx.fillStyle = g; ctx.fill();
        if (skin === 'glass') {   // a gold rim, light on top
            var gg = ctx.createLinearGradient(0, y, 0, y + h); gg.addColorStop(0, '#ffe095'); gg.addColorStop(1, '#a8702e');
            ctx.strokeStyle = gg; ctx.lineWidth = s.lw; rr(ctx, x + 1.5, y + 1.5, w - 3, h - 3, r - 1); ctx.stroke();
        } else if (s.line) { ctx.strokeStyle = s.line; ctx.lineWidth = s.lw; rr(ctx, x, y, w, h, r); ctx.stroke(); }
        ctx.restore();
    }
    function text(ctx, s, x, y, f, color, align, maxW, outline) {
        ctx.save();
        ctx.font = f; ctx.textAlign = align || 'left'; ctx.textBaseline = 'top'; ctx.fillStyle = color;
        if (outline) { ctx.lineJoin = 'round'; ctx.strokeStyle = outline; ctx.lineWidth = 6; ctx.strokeText(s, x, y, maxW); }
        ctx.fillText(s, x, y, maxW);
        ctx.restore();
    }
    function wrap(ctx, s, f, w) {
        ctx.save(); ctx.font = f;
        var words = String(s).split(' '), lines = [], line = '';
        words.forEach(function (wd) {
            var t = line ? line + ' ' + wd : wd;
            if (ctx.measureText(t).width > w && line) { lines.push(line); line = wd; } else { line = t; }
        });
        if (line) { lines.push(line); }
        ctx.restore();
        return lines;
    }
    function width(ctx, s, f) { ctx.save(); ctx.font = f; var w = ctx.measureText(s).width; ctx.restore(); return w; }
    function bar(ctx, x, y, w, h, k, fill, back, ticks) {
        rr(ctx, x, y, w, h, h / 2); ctx.fillStyle = back || 'rgba(0,0,0,0.45)'; ctx.fill();
        k = Math.max(0, Math.min(1, k));
        if (k > 0) {
            var g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, fill); g.addColorStop(1, shade(fill, -0.18));
            rr(ctx, x, y, Math.max(h, w * k), h, h / 2); ctx.fillStyle = g; ctx.fill();
            rr(ctx, x + 4, y + 3, Math.max(0, w * k - 8), h * 0.28, h * 0.14); ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.fill();
        }
        if (ticks) {
            ctx.fillStyle = 'rgba(0,0,0,0.35)';
            for (var i = 1; i < ticks; i++) { ctx.fillRect(x + w * i / ticks - 1, y + 2, 2, h - 4); }
        }
    }
    function shade(hex, k) {
        var n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
        var f = function (c) { return Math.max(0, Math.min(255, Math.round(k < 0 ? c * (1 + k) : c + (255 - c) * k))); };
        return 'rgb(' + f(r) + ',' + f(g) + ',' + f(b) + ')';
    }
    function heart(ctx, cx, cy, s, color) {   // a filled heart, like ConQuest's breath panel
        var k = s / 32;
        ctx.save(); ctx.translate(cx, cy); ctx.scale(k, k);
        ctx.beginPath(); ctx.moveTo(0, 13);
        ctx.bezierCurveTo(-4, 9, -16, 2, -16, -6); ctx.bezierCurveTo(-16, -12, -11, -15, -7, -15); ctx.bezierCurveTo(-3, -15, -1, -13, 0, -10);
        ctx.bezierCurveTo(1, -13, 3, -15, 7, -15); ctx.bezierCurveTo(11, -15, 16, -12, 16, -6); ctx.bezierCurveTo(16, 2, 4, 9, 0, 13); ctx.closePath();
        ctx.fillStyle = color; ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(20,40,24,0.55)'; ctx.stroke();
        ctx.beginPath(); ctx.ellipse(-8, -8, 3.5, 2.2, -0.6, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fill();
        ctx.restore();
    }
    function hexOf(c) { return '#' + ((1 << 24) + (Math.round(c[0] * 255) << 16) + (Math.round(c[1] * 255) << 8) + Math.round(c[2] * 255)).toString(16).slice(1); }

    // A sprite laid out on ConQuest's 1920 x 1080 page, drawn at the game's size.
    function Page() { this.initialize.apply(this, arguments); }
    Page.prototype = Object.create(Sprite.prototype);
    Page.prototype.constructor = Page;
    Page.prototype.initialize = function () {
        Sprite.prototype.initialize.call(this, new Bitmap(Graphics.width, Graphics.height));   // drawn at screen size: crisp text, a small texture
        this._gen = -1;
    };
    Page.prototype.ctx = function () {
        var c = this.bitmap._context || this.bitmap.context;
        c.setTransform(Graphics.width / W, 0, 0, Graphics.height / H, 0, 0);   // lay out on the 1920 page
        return c;
    };
    Page.prototype.dirty = function () { var b = this.bitmap; if (b._setDirty) { b._setDirty(); } else if (b._baseTexture) { b._baseTexture.update(); } };
    Page.prototype.assetsChanged = function () { var g = imgGen * 1000 + fontGen; if (g !== this._gen) { this._gen = g; return true; } return false; };

    // Pointer on the page: TouchInput, plus the mouse position while no button is down (for hovering a card).
    var hover = { x: -1, y: -1, moved: false };
    document.addEventListener('mousemove', function (e) {
        if (!Graphics._canvas) { return; }
        hover.x = Graphics.pageToCanvasX(e.pageX) / sx(); hover.y = Graphics.pageToCanvasY(e.pageY) / sy(); hover.moved = true;
    });
    function tap() { return TouchInput.isTriggered() ? { x: TouchInput.x / sx(), y: TouchInput.y / sy() } : null; }
    function inside(p, r) { return p && p.x >= r[0] && p.y >= r[1] && p.x <= r[0] + r[2] && p.y <= r[1] + r[3]; }
    Input.keyMapper[49] = 'cq1'; Input.keyMapper[50] = 'cq2'; Input.keyMapper[51] = 'cq3';
    Input.keyMapper[76] = 'cqheld';   // L

    // ------------------------------------------------------------------ card words (ConQuest stickers.gd: the gist and pictograms)
    var HEAL_HOWS = ['hug', 'mend', 'garden', 'diag', 'aura', 'roar', 'phoenix', 'rewind', 'loop'];
    var FREEZE_HOWS = ['stasis', 'stall', 'clock', 'cage', 'snooze', 'timebomb', 'listen', 'root'];
    var AREA_HOWS = ['burst', 'garden', 'quake', 'fireball', 'meteor', 'haze', 'clock', 'cage', 'tornado', 'wave', 'aftershock', 'stasis', 'timebomb', 'flurry', 'jackpot', 'root'];
    var MARK_HOWS = ['ping', 'scan', 'decoy', 'card', 'virus'];
    function tags(pl) {
        if (!pl) { return []; }
        var how = pl.how, on = {
            heal: HEAL_HOWS.indexOf(how) >= 0 || !!pl.heal, shield: (pl.shield || 0) > 0, burn: (pl.burn || 0) > 0,
            freeze: FREEZE_HOWS.indexOf(how) >= 0 || !!pl.stop, mark: !!pl.mark || MARK_HOWS.indexOf(how) >= 0,
            area: AREA_HOWS.indexOf(how) >= 0, loud: (pl.loud || 0) >= 1.5
        };
        return [['heal', 'heart', 'Heals'], ['shield', 'shield', 'Shield'], ['burn', 'flame', 'Burns'], ['freeze', 'hourglass', 'Stops them'],
            ['mark', 'crosshair', 'Marks'], ['area', 'target', 'Area'], ['loud', 'volume-2', 'Loud']].filter(function (t) { return on[t[0]]; }).slice(0, 3);
    }
    function gist(cid, line, how) {
        var id = cid.indexOf(':') >= 0 ? cid.split(':')[1] : cid, g = (D.GIST || {})[id];
        if (typeof g === 'string') { return g; }
        if (g && (!how || g[0] === how)) { return g[1]; }
        var s = String(line);
        [':', ';', '.', ','].forEach(function (sep) { var k = s.indexOf(sep); if (k > 0) { s = s.slice(0, k); } });
        return s.length > 26 ? s.slice(0, 25).trim() + '…' : s;
    }
    var KIND = {
        'new': { word: 'NEW SKILL', icon: 'sparkles', col: '#5e7d5e', well: '#dfe7dc', badge: '#557a59' },
        lv: { word: 'LEVEL UP', icon: 'arrow-up', col: '#4f6e8c', well: '#dce4ec', badge: '#4f6e8c' },
        hm: { word: 'HARMONY', icon: 'music', col: '#b5832e', well: '#f3e5c6', badge: '#b5832e' },
        help: { word: 'HELPER', icon: 'wand-sparkles', col: '#7a5a3e', well: '#ece2d2', badge: '#7a5a3e' }
    };

    //==================================================================================================================
    // THE HUD: song parts and level along the top, breath bottom left, Volume in the middle, the Duet bottom right.
    //==================================================================================================================
    function Hud() { this.initialize.apply(this, arguments); }
    Hud.prototype = Object.create(Page.prototype);
    Hud.prototype.constructor = Hud;
    Hud.prototype.initialize = function (night) { Page.prototype.initialize.call(this); this.night = night; this._t = 0; };
    Hud.prototype.update = function () {
        Sprite.prototype.update.call(this);
        if (this._t-- > 0 && !this.assetsChanged()) { return; }
        this._t = 3;
        this.redraw();
    };
    Hud.prototype.redraw = function () {
        var n = this.night, ctx = this.ctx(), L = n.lead;
        ctx.clearRect(0, 0, W, H);
        // score, who and how hard
        text(ctx, 'Score ' + n.score, 40, 30, font('head', 34, 700), C.CREAM, 'left', 300, 'rgba(20,12,30,0.7)');
        text(ctx, NAMES[n.leadId] + ' & ' + NAMES[n.partnerId] + '  ·  ' + n.diff.charAt(0).toUpperCase() + n.diff.slice(1), 40, 74, font('body', 22), '#efe3ff', 'left', 380, 'rgba(20,12,30,0.6)');
        // the song: five parts along the top, a tick at each, the night's progress filling it
        var x0 = 460, x1 = 1460, t = Math.min(n.songT / KIT.NIGHT, 1);
        bar(ctx, x0, 32, x1 - x0, 18, t, '#e7c9ff', 'rgba(20,12,36,0.6)');
        D.PARTS.forEach(function (p, i) {
            var px = x0 + (x1 - x0) * p[1] / KIT.NIGHT;
            if (i) { ctx.fillStyle = 'rgba(255,240,210,0.7)'; ctx.fillRect(px - 1, 30, 3, 22); }
            text(ctx, p[0], px + 10, 4, font('head', 20, 600), i === n.part() ? C.GOLD : 'rgba(255,245,230,0.8)', 'left', 220, 'rgba(20,12,30,0.6)');
        });
        // level and notes
        panel(ctx, 318, 60, 134, 48, 'glass', 12);
        text(ctx, 'LV', 336, 72, font('head', 22, 700), C.GOLD, 'left');
        text(ctx, String(n.level), 436, 64, font('head', 38, 700), C.CREAM, 'right');
        panel(ctx, 466, 62, 994, 42, 'glass', 21);
        bar(ctx, 476, 70, 974, 26, n.xp / n.need(), '#ffd98a', 'rgba(0,0,0,0.35)');
        text(ctx, 'EXP  ' + (Math.floor(n.xp * 10) / 10) + ' / ' + (Math.round(n.need() * 10) / 10), 1440, 70, font('head', 24, 700), C.CREAM, 'right', 400, 'rgba(30,18,10,0.7)');
        // the part's name, or the boss
        var boss = null;
        n.echoes.forEach(function (e) { if (e.k === 'boss' && !e.gone) { boss = e; } });
        if (boss) {
            text(ctx, BOSSES[n.bossId].name.replace(/^the /, 'The '), W / 2, 116, font('head', 30, 700), '#bfe4ff', 'center', 600, 'rgba(10,20,40,0.8)');
            panel(ctx, W / 2 - 310, 156, 620, 26, 'glass', 13);
            bar(ctx, W / 2 - 302, 161, 604, 16, boss.hp / boss.max, '#8fd0ff', 'rgba(0,0,0,0.4)');
            if (boss.ph2) { text(ctx, 'cracked', W / 2 + 318, 154, font('deco', 22, 600), '#bfe4ff', 'left', 200, 'rgba(10,20,40,0.8)'); }
        } else {
            text(ctx, D.PARTS[n.part()][0], W / 2, 116, font('head', 28, 600), C.GOLD, 'center', 600, 'rgba(30,18,40,0.7)');
        }
        // pause
        panel(ctx, 1822, 22, 76, 76, 'glass', 14);
        icon(ctx, 'pause', 1838, 38, 44, C.CREAM);
        // breath: heart, label, number, a bar in quarters
        panel(ctx, 32, 924, 742, 134, 'glass', 20);
        var low = L.hp / L.max < 0.3;
        heart(ctx, 94, 994, 64, low ? C.BREATH_LOW : C.BREATH);
        text(ctx, 'BREATH', 150, 932, font('head', 26, 700), C.CREAM, 'left');
        text(ctx, Math.max(0, Math.ceil(L.hp)) + ' / ' + Math.round(L.max), 752, 926, font('head', 34, 700), low ? C.BREATH_LOW : C.BREATH, 'right');
        bar(ctx, 150, 964, 600, 40, L.hp / L.max, low ? C.BREATH_LOW : C.BREATH, 'rgba(0,0,0,0.4)', 4);
        if (n.shieldT > 0) { icon(ctx, 'shield', 708, 1012, 34, '#bfe4ff'); }
        // the skills playing now, as little stickers with their level
        var sx = 150;
        Object.keys(n.skills).forEach(function (id) {
            var im = sticker(id);
            if (im) { ctx.drawImage(im, sx, 1012, 40 * im.width / im.height, 40); }
            else { icon(ctx, 'music', sx, 1012, 36, C.GOLD); }
            text(ctx, String(n.skills[id]), sx + 44, 1018, font('head', 22, 700), C.GOLD, 'left');
            sx += 80;
        });
        // Volume: how loud the night is (loud brings more echoes and better notes)
        panel(ctx, 806, 978, 420, 80, 'glass', 18);
        icon(ctx, n.hushing ? 'moon' : 'volume-2', 822, 994, 46, n.hushing ? '#cdbcff' : C.CREAM);
        text(ctx, n.hushing ? 'HUSHING' : 'VOLUME', 882, 986, font('head', 20, 700), n.hushing ? '#cdbcff' : C.CREAM, 'left');
        bar(ctx, 882, 1016, 320, 22, n.vol / 100, n.vol > 70 ? '#ff9a5c' : '#9fd3ff', 'rgba(0,0,0,0.4)');
        // the Duet: both gauges, and the Bond Skill when both are full
        var ready = n.bondLead >= 1 && n.bondPartner >= 1;
        panel(ctx, 1500, 954, 388, 104, ready ? 'accent' : 'glass', 20);
        text(ctx, ready ? 'BOND SKILL  ·  E' : 'DUET', 1694, 964, font(ready ? 'deco' : 'head', 26, 700), C.CREAM, 'center', 360);
        bar(ctx, 1522, 1004, 168, 20, n.bondLead, hexOf(COLS[n.leadId] || [1, 1, 1]), 'rgba(0,0,0,0.4)');
        bar(ctx, 1700, 1004, 168, 20, n.bondPartner, hexOf(COLS[n.partnerId] || [1, 1, 1]), 'rgba(0,0,0,0.4)');
        text(ctx, NAMES[n.leadId], 1522, 1028, font('body', 18), '#efe3ff', 'left', 168);
        text(ctx, NAMES[n.partnerId], 1868, 1028, font('body', 18), '#efe3ff', 'right', 168);
        // the line someone says
        if (n.lineT > 0 && n.lineS) {
            var f = font('body', 28, 800), lines = wrap(ctx, n.lineS, f, 1100), lh = 38, top = 800 - lines.length * lh;
            lines.forEach(function (ln, i) { text(ctx, ln, W / 2, top + i * lh, f, C.CREAM, 'center', 1200, 'rgba(24,14,34,0.85)'); });
        }
        this.dirty();
    };
    Hud.prototype.pauseHit = function (p) { return inside(p, [1822, 22, 76, 76]); };
    Hud.prototype.bondHit = function (p) { return inside(p, [1500, 954, 388, 104]); };

    //==================================================================================================================
    // THE SETLIST: a marquee sign, three sticker cards (odds on each), the bubble with the whole rule, Reroll on the left,
    // Laura's ledger on the right, the lead's skill tree along the bottom. Keys 1 2 3, arrows + Enter, R, H, L, or tap.
    //==================================================================================================================
    var veilCanvas = null;
    function veil() {   // made once: the paper wash and its chunky dots
        if (veilCanvas) { return veilCanvas; }
        veilCanvas = document.createElement('canvas'); veilCanvas.width = W; veilCanvas.height = H;
        var g = veilCanvas.getContext('2d');
        g.fillStyle = 'rgba(248,240,222,0.55)'; g.fillRect(0, 0, W, H);
        g.fillStyle = 'rgba(248,240,222,0.35)';
        for (var y = 0; y < H; y += 8) { for (var x = (y / 8) % 2 ? 4 : 0; x < W; x += 8) { g.fillRect(x, y, 4, 4); } }
        return veilCanvas;
    }
    var CARD_W = 336, CARD_H = 396, CARD_GAP = 60, CARD_Y = 152, BUBBLE_W = 700;
    function Setlist() { this.initialize.apply(this, arguments); }
    Setlist.prototype = Object.create(Page.prototype);
    Setlist.prototype.constructor = Setlist;
    Setlist.prototype.initialize = function (night, onTake) {
        Page.prototype.initialize.call(this);
        this.night = night; this.peek = 0; this.fresh = 2; this.t = 0;
        this.stickers = [];
        for (var i = 0; i < 3; i++) { var s = new Sprite(); s.anchor.x = 0.5; s.anchor.y = 0.5; this.addChild(s); this.stickers.push(s); }
        this.layout();
        this.redraw();
    };
    Setlist.prototype.layout = function () {
        var n = this.night, k = n.hand.length;
        var x0 = (W - (k * CARD_W + (k - 1) * CARD_GAP)) / 2;
        this.boxes = n.hand.map(function (id, i) { return [x0 + i * (CARD_W + CARD_GAP), CARD_Y, CARD_W, CARD_H]; });
        this.holdBoxes = n.leadId === 'laura' ? this.boxes.map(function (b) { return [b[0] + CARD_W - 70, CARD_Y + 18, 54, 54]; }) : [];
        this.rerollBox = [76, 260, 150, 150];
        this.heldBox = [W - 226, 260, 150, 150];
        this.peek = Math.min(this.peek, k - 1);
    };
    Setlist.prototype.cardInfo = function (i) {
        var n = this.night, id = n.hand[i], c = n.card(id), pre = id.split(':')[0];
        var kind = pre === 'new' ? 'new' : pre === 'lv' ? 'lv' : pre === 'hm' ? 'hm' : 'help';
        var pl = c.kind === 'help' ? null : D.PLAY[c.id];
        var odds = kind === 'hm' ? 'always' : (n.handOdds && n.handOdds[id] !== undefined ? Math.round(n.handOdds[id] * 100) + '%' : '');
        return { id: id, c: c, kind: kind, pl: pl, odds: odds, gist: gist(c.kind === 'help' ? id : c.id, c.kind === 'help' ? c.line : pl.line, pl && pl.how), tags: tags(pl) };
    };
    Setlist.prototype.redraw = function () {
        var n = this.night, ctx = this.ctx(), self = this;
        ctx.clearRect(0, 0, W, H);
        // a light paper veil over the night, in chunky dots
        ctx.drawImage(veil(), 0, 0, W, H);
        // the sign: paper with marquee bulbs
        panel(ctx, W / 2 - 360, 30, 720, 96, 'card', 26);
        for (var bx = W / 2 - 340; bx <= W / 2 + 340; bx += 26) {
            [[bx, 40], [bx, 116]].forEach(function (b) {
                ctx.beginPath(); ctx.arc(b[0], b[1], 4.5, 0, Math.PI * 2);
                ctx.fillStyle = (Math.floor(bx / 26) + Math.floor(self.t * 4)) % 3 ? '#e6c27a' : '#ffe9a8'; ctx.fill();
            });
        }
        text(ctx, 'SETLIST  ·  LV ' + n.level, W / 2, 42, font('deco', 40, 700), C.ACCENT_DEEP, 'center', 680);
        text(ctx, 'Pick a sticker!  Press 1, 2 or 3', W / 2, 90, font('body', 20, 800), C.INK_SOFT, 'center', 680);
        // the cards
        this.boxes.forEach(function (b, i) { self.drawCard(ctx, b, self.cardInfo(i), i, i === self.peek); });
        // Reroll (left) and Laura's ledger (right)
        panel(ctx, this.rerollBox[0], this.rerollBox[1], 150, 150, 'card', 20);
        icon(ctx, 'dice-5', this.rerollBox[0] + 43, this.rerollBox[1] + 26, 64, C.INK);
        text(ctx, 'Reroll', this.rerollBox[0] + 75, this.rerollBox[1] + 104, font('body', 24, 800), C.INK, 'center');
        text(ctx, '+15 VOLUME', this.rerollBox[0] + 75, this.rerollBox[1] + 168, font('deco', 20, 600), C.ACCENT_DEEP, 'center', 190);
        if (n.leadId === 'laura') {
            var held = n.held ? n.card(n.held) : null;
            panel(ctx, this.heldBox[0], this.heldBox[1], 150, 150, held ? 'accent' : 'well', 20);
            icon(ctx, 'notebook-pen', this.heldBox[0] + 43, this.heldBox[1] + 26, 64, held ? C.CREAM : C.INK_SOFT);
            text(ctx, held ? 'Take held' : 'Nothing held', this.heldBox[0] + 75, this.heldBox[1] + 104, font('body', 22, 800), held ? C.CREAM : C.INK_SOFT, 'center', 140);
            text(ctx, held ? held.name : "Laura's ledger", this.heldBox[0] + 75, this.heldBox[1] + 168, font('body', 20, 800), C.INK_SOFT, 'center', 250);
        }
        // the bubble and the skill tree
        if (this.boxes.length) { this.drawBubble(ctx, this.cardInfo(this.peek), this.peek); }
        this.drawTree(ctx, 786);
        this.dirty();
        this._drawnGen = imgGen * 1000 + fontGen;
    };
    Setlist.prototype.drawCard = function (ctx, b, ci, i, picked) {
        var x = b[0], y = b[1], k = KIND[ci.kind];
        panel(ctx, x, y, CARD_W, CARD_H, picked ? 'pick' : 'card', 24);
        // the sticker's well, tinted by the kind of card
        rr(ctx, x + 12, y + 12, CARD_W - 24, 206, 16); ctx.fillStyle = k.well; ctx.fill();
        ctx.fillStyle = 'rgba(102,71,48,0.10)';
        for (var dy = 22; dy < 210; dy += 18) { for (var dx = 24; dx < CARD_W - 24; dx += 18) { ctx.fillRect(x + dx, y + dy, 2, 2); } }
        // the number to press
        ctx.beginPath(); ctx.arc(x + 44, y + 44, 24, 0, Math.PI * 2); ctx.fillStyle = k.badge; ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.stroke();
        text(ctx, String(i + 1), x + 44, y + 26, font('deco', 30, 700), C.CREAM, 'center');
        if (this.holdBoxes[i]) {
            var hb = this.holdBoxes[i];
            ctx.beginPath(); ctx.arc(hb[0] + 27, hb[1] + 27, 27, 0, Math.PI * 2); ctx.fillStyle = '#fffcf4'; ctx.fill();
            ctx.lineWidth = 1.5; ctx.strokeStyle = '#c9b394'; ctx.stroke();
            icon(ctx, 'hand', hb[0] + 11, hb[1] + 11, 32, C.INK);
        }
        // the ribbon under the sticker
        var f = font('deco', 18, 600), rw = width(ctx, k.word, f) + 58;
        panel(ctx, x + CARD_W / 2 - rw / 2, y + 202, rw, 32, 'sage', 14);
        rr(ctx, x + CARD_W / 2 - rw / 2, y + 202, rw, 32, 14); ctx.fillStyle = k.col; ctx.fill();
        icon(ctx, k.icon, x + CARD_W / 2 - rw / 2 + 14, y + 208, 20, C.CREAM);
        text(ctx, k.word, x + CARD_W / 2 + 12, y + 208, f, C.CREAM, 'center');
        // name, pips, gist
        text(ctx, ci.c.name.replace(/ \+1$/, ''), x + CARD_W / 2, y + 244, font('head', 34, 700), C.INK, 'center', CARD_W - 30);
        var max = Math.min(ci.c.max, 6), have = ci.c.have, pw = 20, gap = 6, px = x + CARD_W / 2 - (max * pw + (max - 1) * gap) / 2;
        for (var p = 0; p < max; p++) {
            ctx.fillStyle = p < have + (ci.kind === 'help' || ci.kind === 'lv' || ci.kind === 'new' ? 1 : 0) && p >= have ? k.col : (p < have ? shade(k.col, 0.35) : '#ece2d2');
            ctx.fillRect(px + p * (pw + gap), y + 292, pw, pw);
            ctx.strokeStyle = 'rgba(102,71,48,0.45)'; ctx.lineWidth = 1.5; ctx.strokeRect(px + p * (pw + gap), y + 292, pw, pw);
        }
        text(ctx, ci.gist, x + CARD_W / 2, y + 324, font('body', 24, 800), C.INK_SOFT, 'center', CARD_W - 30);
        // pictograms and odds
        ci.tags.forEach(function (t, j) {
            ctx.beginPath(); ctx.arc(x + 36 + j * 46, y + CARD_H - 30, 18, 0, Math.PI * 2); ctx.fillStyle = '#ece2d2'; ctx.fill();
            ctx.strokeStyle = '#ccb38f'; ctx.lineWidth = 1.5; ctx.stroke();
            icon(ctx, t[1], x + 25 + j * 46, y + CARD_H - 41, 22, C.INK_SOFT);
        });
        if (ci.odds) {
            var of = font('deco', 24, 700), ow = width(ctx, ci.odds, of);
            icon(ctx, 'dice-5', x + CARD_W - 28 - ow - 26, y + CARD_H - 40, 20, C.INK_SOFT);
            text(ctx, ci.odds, x + CARD_W - 20, y + CARD_H - 44, of, C.INK, 'right');
        }
    };
    Setlist.prototype.drawBubble = function (ctx, ci, i) {
        var b = this.boxes[i], fl = font('body', 22, 600), fh = font('body', 20, 800);
        var line = ci.c.line, lines = wrap(ctx, line, fl, BUBBLE_W - 60), hint = ci.c.hint ? wrap(ctx, ci.c.hint, fh, BUBBLE_W - 60) : [];
        var h = 40 + lines.length * 30 + (hint.length ? 8 + hint.length * 28 : 0) + 44;
        var bx = Math.max(40, Math.min(W - BUBBLE_W - 40, b[0] + CARD_W / 2 - BUBBLE_W / 2)), by = 580;
        ctx.save();
        rr(ctx, bx, by + 5, BUBBLE_W, h, 20); ctx.fillStyle = 'rgba(102,71,48,0.25)'; ctx.fill();
        rr(ctx, bx, by, BUBBLE_W, h, 20); ctx.fillStyle = '#fffcf4'; ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = C.INK_SOFT; ctx.stroke();
        var tx = b[0] + CARD_W / 2;   // the tail points at the card
        ctx.beginPath(); ctx.moveTo(tx - 18, by + 1.5); ctx.lineTo(tx, by - 24); ctx.lineTo(tx + 18, by + 1.5); ctx.closePath();
        ctx.fillStyle = '#fffcf4'; ctx.fill(); ctx.stroke();
        ctx.fillRect(tx - 16, by + 1, 32, 4);
        ctx.restore();
        var yy = by + 22;
        lines.forEach(function (ln) { text(ctx, ln, bx + 28, yy, fl, C.INK, 'left'); yy += 30; });
        if (hint.length) { yy += 8; hint.forEach(function (ln) { text(ctx, ln, bx + 28, yy, fh, C.ACCENT_DEEP, 'left'); yy += 28; }); }
        var lx = bx + 28;
        ci.tags.forEach(function (t) { icon(ctx, t[1], lx, by + h - 38, 22, C.INK); text(ctx, t[2], lx + 28, by + h - 40, font('body', 20, 800), C.INK, 'left'); lx += 40 + width(ctx, t[2], font('body', 20, 800)); });
        text(ctx, 'PRESS ' + (i + 1) + ' TO TAKE', bx + BUBBLE_W - 28, by + h - 40, font('deco', 20, 600), C.ACCENT, 'right');
    };
    Setlist.prototype.drawTree = function (ctx, top) {
        var n = this.night, tr = D.TREE[n.leadId], self = this;
        panel(ctx, 338, top, 1244, 284, 'card', 22);
        text(ctx, (NAMES[n.leadId] + "'s skill tree").toUpperCase(), 360, top + 10, font('head', 22, 700), C.ACCENT_DEEP, 'left');
        text(ctx, 'Two skills at Lv ' + KIT.MAX_LV + ' make a Harmony.', 610, top + 12, font('body', 18, 600), C.INK, 'left');
        tr.hm.forEach(function (r, row) {
            var y = top + 32 + row * 62;
            [r[0], r[1], r[2]].forEach(function (id, col) {
                var x = 360 + col * 310;
                self.chip(ctx, id, x, y, col === 2);
                if (col < 2) { text(ctx, col === 0 ? '+' : '→', x + 290, y + 8, font('head', 32, 700), C.ACCENT, 'center'); }
            });
        });
    };
    Setlist.prototype.chip = function (ctx, id, x, y, big) {
        var n = this.night, lv = n.skills[id], done = n.combined.indexOf(id) >= 0, w = 270, h = 56;
        var on = lv !== undefined;
        panel(ctx, x, y, w, h, on ? 'card' : 'well', 10);
        ctx.save(); ctx.globalAlpha = on || done ? 1 : 0.55;
        var im = sticker(id);
        if (im) { var sh = 46, sw = sh * im.width / im.height; ctx.drawImage(im, x + 30 - sw / 2, y + 5, sw, sh); }
        text(ctx, Tree.name(id), x + 64, y + 6, font('body', 19, 800), C.INK, 'left', w - 72);
        var st;
        if (done) { st = 'played into a Harmony'; } else if (on) { st = 'Lv ' + '●'.repeat(lv) + '○'.repeat(Math.max(KIT.MAX_LV - lv, 0)); } else if (big) { st = 'both at Lv ' + KIT.MAX_LV; } else { st = 'on the Setlist'; }
        text(ctx, st, x + 64, y + 30, font('body', 15, 700), on ? C.SAGE : C.INK_SOFT, 'left', w - 72);
        text(ctx, Tree.star(n.leadId, id) + '-star', x + w - 10, y + 32, font('body', 14, 700), C.INK_SOFT, 'right');
        ctx.restore();
    };
    Setlist.prototype.placeStickers = function () {
        var self = this, t = this.t;
        this.stickers.forEach(function (sp, i) {
            var b = self.boxes[i];
            if (!b) { sp.visible = false; return; }
            var ci = self.cardInfo(i), im = ci.kind === 'help' ? sticker(ci.id) : sticker(ci.c.id);
            if (!im) {   // no sticker yet: the kind's icon on the well
                sp.visible = false;
                return;
            }
            if (!sp._src || sp._src !== im.src) { sp.bitmap = Bitmap.load(im.src); sp._src = im.src; }
            sp.visible = true;
            var live = i === self.peek, k = Math.min(176 / Math.max(im.height, 1), (self.holdBoxes.length ? 190 : 250) / Math.max(im.width, 1)) * (live ? 1.06 + 0.02 * Math.sin(t * 5) : 1) * sx();
            sp.scale.x = k; sp.scale.y = k;
            sp.rotation = live ? Math.sin(t * 3) * 0.04 : 0;
            sp.x = (b[0] + CARD_W / 2) * sx(); sp.y = (b[1] + 112 + (live ? -6 + Math.sin(t * 4) * 3 : 0)) * sy();
        });
    };
    // Returns what the player did this frame: {take: i} | {hold: i} | {reroll} | {held} | null.
    Setlist.prototype.input = function () {
        if (this.fresh > 0) { this.fresh--; return null; }   // a key held when the Setlist opened must not pick a card
        var n = this.night, k = this.boxes.length;
        for (var i = 0; i < k; i++) { if (Input.isTriggered('cq' + (i + 1))) { return { take: i }; } }
        if (Input.isRepeated('right')) { this.setPeek((this.peek + 1) % k); }
        if (Input.isRepeated('left')) { this.setPeek((this.peek + k - 1) % k); }
        if (Input.isTriggered('ok')) { return { take: this.peek }; }
        if (Input.isTriggered('cqreroll')) { return { reroll: true }; }
        if (Input.isTriggered('cqhold') && n.leadId === 'laura') { return { hold: this.peek }; }
        if (Input.isTriggered('cqheld') && n.held) { return { held: true }; }
        if (hover.moved) {
            hover.moved = false;
            for (i = 0; i < k; i++) { if (inside(hover, this.boxes[i])) { this.setPeek(i); } }
        }
        var p = tap();
        if (p) {
            for (i = 0; i < this.holdBoxes.length; i++) { if (inside(p, this.holdBoxes[i])) { return { hold: i }; } }
            for (i = 0; i < k; i++) {
                if (inside(p, this.boxes[i])) {
                    if (this.peek !== i && TouchInput._cqTouch) { this.setPeek(i); return null; }   // a finger: first tap reads, second takes
                    return { take: i };
                }
            }
            if (inside(p, this.rerollBox)) { return { reroll: true }; }
            if (inside(p, this.heldBox) && n.held) { return { held: true }; }
        }
        return null;
    };
    Setlist.prototype.setPeek = function (i) { if (i !== this.peek) { this.peek = i; this.redraw(); SoundManager.playCursor(); } };
    Setlist.prototype.refresh = function () { this.layout(); this.redraw(); };
    Setlist.prototype.update = function () {
        Sprite.prototype.update.call(this);
        this.t += 1 / 60;
        if (imgGen * 1000 + fontGen !== this._drawnGen || Math.floor(this.t * 4) !== Math.floor((this.t - 1 / 60) * 4)) { this.redraw(); }
        this.placeStickers();
    };
    document.addEventListener('touchstart', function () { TouchInput._cqTouch = true; }, { passive: true });
    document.addEventListener('mousedown', function () { TouchInput._cqTouch = false; });

    //==================================================================================================================
    // MENUS: pause and the end card, paper on the page with a terracotta button.
    //==================================================================================================================
    function Menu() { this.initialize.apply(this, arguments); }
    Menu.prototype = Object.create(Page.prototype);
    Menu.prototype.constructor = Menu;
    Menu.prototype.initialize = function (opts) {
        Page.prototype.initialize.call(this);
        this.opts = opts; this.index = 0; this.fresh = 2;
        this.redraw();
    };
    Menu.prototype.redraw = function () {
        var o = this.opts, ctx = this.ctx(), self = this;
        ctx.clearRect(0, 0, W, H);
        ctx.fillStyle = 'rgba(30,20,44,0.45)'; ctx.fillRect(0, 0, W, H);
        var pw = o.width || 640, rows = o.rows || [], lineH = 46;
        var sayLines = o.say ? wrap(ctx, o.say, font('body', 22, 700), pw - 130).slice(0, 2) : [];
        var ph = 120 + rows.length * lineH + (o.say ? 60 + sayLines.length * 30 : 0) + o.buttons.length * 92 + 20;
        var px = (W - pw) / 2, py = (H - ph) / 2;
        panel(ctx, px, py, pw, ph, 'card', 26);
        if (o.icon) { icon(ctx, o.icon, W / 2 - 26, py + 20, 52, C.ACCENT); }
        text(ctx, o.title, W / 2, py + (o.icon ? 74 : 34), font('head', 42, 700), C.ACCENT_DEEP, 'center', pw - 60);
        var y = py + (o.icon ? 136 : 100);
        rows.forEach(function (r) {
            ctx.fillStyle = C.LINE; ctx.fillRect(px + 50, y + lineH - 6, pw - 100, 1.5);
            if (r[2]) { icon(ctx, r[2], px + 50, y + 4, 30, C.INK_SOFT); }
            text(ctx, r[0], px + 92, y + 4, font('body', 26, 700), C.INK, 'left');
            text(ctx, String(r[1]), px + pw - 50, y, font('head', 32, 700), C.INK, 'right');
            y += lineH;
        });
        if (o.say) {   // the lead's line in a little speech bubble
            y += 14;
            var ls = sayLines, bh = 30 + ls.length * 30;
            rr(ctx, px + 40, y, pw - 80, bh, 18); ctx.fillStyle = '#fffcf4'; ctx.fill(); ctx.strokeStyle = C.INK_SOFT; ctx.lineWidth = 2.5; ctx.stroke();
            ls.forEach(function (ln, i) { text(ctx, ln, W / 2, y + 14 + i * 30, font('body', 22, 700), C.INK, 'center', pw - 120); });
            y += bh + 16;
        }
        this.btnBoxes = [];
        o.buttons.forEach(function (b, i) {
            var bx = px + 60, bw = pw - 120, by = y + 10 + i * 92;
            panel(ctx, bx, by, bw, 72, i === self.index ? 'accent' : 'card', 20);
            if (b.icon) { icon(ctx, b.icon, bx + 26, by + 18, 36, i === self.index ? C.CREAM : C.INK); }
            text(ctx, b.label, bx + bw / 2, by + 20, font('body', 28, 800), i === self.index ? C.CREAM : C.INK, 'center', bw - 100);
            self.btnBoxes.push([bx, by, bw, 72]);
        });
        this.dirty();
        this._drawnGen = imgGen * 1000 + fontGen;
    };
    Menu.prototype.update = function () {
        Sprite.prototype.update.call(this);
        if (imgGen * 1000 + fontGen !== this._drawnGen) { this.redraw(); }
        if (this.fresh > 0) { this.fresh--; return; }
        var n = this.opts.buttons.length, was = this.index;
        if (Input.isRepeated('down')) { this.index = (this.index + 1) % n; }
        if (Input.isRepeated('up')) { this.index = (this.index + n - 1) % n; }
        if (hover.moved) { hover.moved = false; for (var i = 0; i < n; i++) { if (inside(hover, this.btnBoxes[i])) { this.index = i; } } }
        if (was !== this.index) { SoundManager.playCursor(); this.redraw(); }
        var p = tap();
        if (p) { for (i = 0; i < n; i++) { if (inside(p, this.btnBoxes[i])) { this.choose(i); return; } } }
        if (Input.isTriggered('ok')) { this.choose(this.index); return; }
        if (Input.isTriggered('cancel') && this.opts.cancel) { SoundManager.playCancel(); this.opts.cancel(); }
    };
    Menu.prototype.choose = function (i) { SoundManager.playOk(); this.opts.buttons[i].fn(); };

    CQ.NightUI = {
        Hud: Hud, Setlist: Setlist, Menu: Menu, tap: tap,
        pause: function (onResume, onEnd) {
            return new Menu({ title: 'Paused', icon: 'pause', width: 560, cancel: onResume,
                buttons: [{ label: 'Resume', icon: 'play', fn: onResume }, { label: 'End the night here', icon: 'moon', fn: onEnd }] });
        },
        end: function (info, stageName, onOk) {
            return new Menu({
                title: info.dawn ? 'Dawn over ' + stageName : 'The crew naps till dawn', icon: info.dawn ? 'sunrise' : 'moon', width: 720,
                rows: [['Score', info.score, 'trophy'], ['Echoes hushed', info.hushed, 'sparkles'], ['Level', info.level, 'arrow-up'],
                    ['Harmonies', info.harmonies, 'music'], ['Bond Skills', info.bonds, 'users'], ['Boss', info.boss ? 'sent home' : 'took a bow', 'waves']],
                say: NAMES[info.lead] + ': ' + info.line,
                buttons: [{ label: info.dawn ? 'Take a bow' : 'Wake up', icon: info.dawn ? 'star' : 'sun', fn: onOk }]
            });
        }
    };
})();
