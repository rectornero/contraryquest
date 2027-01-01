//=============================================================================
// CQ_BattleFX.js
//=============================================================================
/*:
 * @plugindesc v0.1.0 Skill effects, impact frames, enemy faints, phase banners and ultimate cutscenes for CQ_MapBattle.
 * @author Artache studio
 *
 * @param Impact frames
 * @desc true = crits, ultimates and heavy blows cut to a black-and-white impact frame for a blink.
 * @type boolean
 * @default true
 *
 * @param Faint guess
 * @desc true = pick each foe's faint from its name (slime melts, wolf runs off...) when the config gives none.
 * @type boolean
 * @default true
 *
 * @help
 * ----------------------------------------------------------------------------
 * Put this plugin BELOW CQ_MapBattle. It changes how fights on the map look,
 * never how they play:
 *
 *  - every blow: flash in place, a hard knock with a 3-beat shiver, a drawn
 *    hit spark on the struck side, chips of the foe's OWN pixels flying off;
 *  - impact frames: crits, ultimates and blows that take a big share of HP
 *    cut to black with white silhouettes and speed lines, then a reversed
 *    frame, as fighting anime do (off with Calm effects);
 *  - skills: a cast circle and gathering light before spells, drawn
 *    projectiles with pixel trails, the move's drawn effect on contact and a
 *    little aftermath (embers, motes, sparks);
 *  - faints that fit the foe: shatter, melt, poof, flee, wisp, crumble, wilt,
 *    embers, bubbles, bow, boss. Set one per enemy in the config
 *    ("faint": "melt") or the enemy's note (<MB faint: melt>); otherwise the
 *    name decides (slime melts, wolf runs off, ghost drifts up...);
 *  - phase banners with a side crest, an ink band and the round;
 *  - ultimate cutscenes: gathering light, a full cut-in band with the
 *    character's picture over a drawn backdrop, the move's name stamped in,
 *    then the blow with a shockwave (config "ultFx" per actor's ult).
 *
 * Drawn effects: img/system/CQFX_*.png, one strip per effect (Nano Banana,
 * records in mv/assets/fx/PROVENANCE.md). Swap any file for a redrawn one
 * with the same number of frames; the cell size follows the picture.
 * ----------------------------------------------------------------------------
 */

(function() {
'use strict';

var MB = window.CQ && window.CQ.MapBattle;
if (!MB || !MB.kit) { console.warn('CQ_BattleFX: put it below CQ_MapBattle.'); return; }
var K = MB.kit, ease = K.ease, clamp = K.clamp, wait = K.wait, Clock = K.clock, C = K.colours, CALM = K.calm;
var params = PluginManager.parameters('CQ_BattleFX');
var IMPACT_FRAMES = String(params['Impact frames']) !== 'false' && !CALM;
var GUESS = String(params['Faint guess']) !== 'false';
var FX = window.CQ.BattleFX = { version: '0.1.0' };
function F() { return K.fight(); }
function cfg() { return K.cfg(); }
function rnd(a, b) { return a + Math.random() * (b - a); }
function inOut(t) { t = clamp(t, 0, 1); return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }

//-----------------------------------------------------------------------------
// The drawn strips. [frames, fight ticks per frame (60 a second), anchor, contact frame, loop]
// anchor: 'c' centre on the chest, 'b' bottom on the feet, 'g' flat on the ground under the feet.

var S = {
    hit:     [6, [2, 2, 4, 3, 3, 3], 'c', 1],
    slash:   [6, [2, 2, 3, 3, 3, 4], 'c', 2],
    fire:    [6, [3, 3, 4, 4, 5, 6], 'c', 2],
    ice:     [6, [3, 3, 6, 3, 3, 5], 'b', 4],
    bolt:    [6, [2, 2, 5, 3, 4, 4], 'b', 2],
    heal:    [6, [4, 4, 5, 5, 5, 5], 'b', 1],
    splat:   [6, [4, 4, 4, 6, 6, 8], 'b', 2],
    poof:    [6, [3, 3, 4, 4, 5, 5], 'c', 1],
    wisp:    [6, [5, 5, 5, 5, 6, 6], 'b', 0],
    crumble: [6, [4, 4, 5, 6, 8, 12], 'b', 2],
    petals:  [6, [4, 4, 5, 6, 7, 8], 'c', 1],
    dizzy:   [4, [6, 6, 6, 6], 'c', 0, true],
    circle:  [4, [5, 5, 5, 5], 'g', 0, true],
    pillar:  [6, [3, 3, 6, 4, 5, 6], 'b', 2],
    shock:   [6, [2, 3, 4, 4, 5, 6], 'g', 1],
    embers:  [6, [4, 4, 5, 5, 6, 6], 'b', 1],
    bubbles: [6, [4, 4, 5, 5, 6, 6], 'b', 2]
};
FX.strips = S;
// The first test's effect names (CQ_MapBattle configs) still work, drawn with the new strips.
var ALIAS = { impact: 'hit', thrust: 'slash', zap: 'bolt', zap_hit: 'hit', mark: 'hit', debris: 'crumble',
              flourish: 'heal', crystal_shatter: 'ice', shutdown: 'poof' };
FX.alias = ALIAS;
function stripName(n) { n = ALIAS[n] || n; return S[n] ? n : 'hit'; }

// Colours of each effect's light, for particles and tints: bright, middle, dark (hard steps, no soft blends).
var PAL = {
    hit: [0xffffff, 0xffe08a, 0xf08a2c], slash: [0xffffff, 0xbfe8ff, 0x5aa8e8], fire: [0xfff1a0, 0xff9a2a, 0xc23a1a],
    ice: [0xffffff, 0xaee9ff, 0x3f8fd0], bolt: [0xffffff, 0xfff27a, 0x9a5ae0], heal: [0xffffff, 0xa8f5c8, 0x3fbf7a],
    shock: [0xffffff, 0xffd45a, 0xe0782a], pillar: [0xffffff, 0xffe9a0, 0xe0b040], bubbles: [0xffffff, 0x9ad8ff, 0x3a78d8],
    embers: [0xffe08a, 0xff8a2a, 0x8a2a1a], petals: [0xffc8dc, 0xf07aa8, 0x3f9a4a], splat: [0xe8ffa0, 0x9ae03a, 0x4a9a1a],
    wisp: [0xffffff, 0xdcd0ff, 0x9a86e0], crumble: [0xd8cfc0, 0x9a8a78, 0x5a4e44], poof: [0xffffff, 0xe0e0e6, 0xa0a0b0],
    gold: [0xffffff, 0xffe08a, 0xd8a030], ink: [0xfff4dc, 0x8a7a68, 0x2b2118]
};
FX.palette = PAL;
function pal(n) { return PAL[ALIAS[n] || n] || PAL.hit; }

var _preloadMore = MB.preloadMore;
MB.preloadMore = function(f) {
    if (_preloadMore) _preloadMore(f);
    Object.keys(S).forEach(function(n) { ImageManager.loadSystem('CQFX_' + n); });
    ['CQFX_seals', 'CQFX_cutin_bg', 'CQFX_impact_lines'].forEach(function(n) { ImageManager.loadSystem(n); });
};
// The first test's strips (CQMB_fx_*) are no longer loaded: every name draws with a CQFX strip.
MB.FX = {};

function layer(which) { var f = F(); return which === 'ground' ? f.groundLayer : f.fxLayer; }

// Play a strip at a map point. o: scale, flip, layer, speed (0.5 = half speed), loop (until o.stop()), follow (unit),
// alpha, tint [r,g,b,a]. Returns a handle {sprite, done, stop()}.
FX.play = function(name, x, y, o) {
    o = o || {};
    name = stripName(name);
    var st = S[name], f = F();
    if (!f) return { done: true, stop: function() {} };
    var sp = new Sprite(ImageManager.loadSystem('CQFX_' + name));
    sp.bitmap.smooth = false;
    var sc = o.scale || 1;
    sp.scale.x = sc * (o.flip ? -1 : 1); sp.scale.y = sc * (o.squash || 1);
    sp.anchor.x = 0.5;
    sp.anchor.y = st[2] === 'b' ? 1 : 0.5;
    if (o.alpha != null) sp.opacity = o.alpha * 255;
    if (o.tint) sp.setBlendColor(o.tint);
    var host = layer(o.layer || (st[2] === 'g' ? 'ground' : 'fx'));
    host.addChild(sp);
    var h = { sprite: sp, done: false, stopped: false, stop: function() { h.stopped = true; } };
    var loop = o.loop || st[4];
    MB.run((function*() {
        var fr = 0;
        for (;;) {
            var ticks = Math.max(1, Math.round(st[1][fr] / (o.speed || 1)));
            for (var k = 0; k < ticks; k++) {
                if (!F() || h.stopped) break;
                var b = sp.bitmap;
                if (b.isReady()) {
                    var cw = Math.floor(b.width / st[0]);
                    sp.setFrame(fr * cw, 0, cw, b.height);
                }
                var fx = o.follow ? o.follow.px() + (o.dx || 0) : x, fy = o.follow ? o.follow.py() + (o.dy || 0) : y;
                sp.x = Math.round(fx); sp.y = Math.round(fy);
                if (o.fadeLast && fr === st[0] - 1) sp.opacity = 255 * (1 - k / ticks);
                yield;
            }
            if (!F() || h.stopped) break;
            fr++;
            if (fr >= st[0]) { if (loop) fr = 0; else break; }
        }
        if (sp.parent) sp.parent.removeChild(sp);
        h.done = true;
    })());
    return h;
};
FX.contact = function(name, speed) {
    var st = S[stripName(name)], n = 0;
    for (var i = 0; i < st[3]; i++) n += Math.max(1, Math.round(st[1][i] / (speed || 1)));
    return n;
};
function chest(u) { return { x: u.px(), y: u.py() - u.chestY() }; }
function head(u) { return { x: u.px(), y: u.py() - u.headY() }; }
function scaleFor(t, big) {
    var k = t.isCrew ? 1 : (t.spec.size >= 2.1 ? 2 : 1);
    return big ? k + 1 : k;
}
function at(u, name) {
    var a = S[stripName(name)][2];
    return a === 'c' ? chest(u) : { x: u.px(), y: u.py() + (a === 'g' ? -2 : 2) };
}

//-----------------------------------------------------------------------------
// Pixel particles: opaque squares on whole pixels, colour in three hard steps over their life, they fall, bounce
// once on the floor line and blink out. One Graphics per burst.

FX.burst = function(x, y, o) {
    var f = F();
    if (!f) return;
    o = o || {};
    var n = o.n || 12, cols = o.cols || PAL.hit, g = new PIXI.Graphics();
    (o.under ? f.groundLayer : f.fxLayer).addChild(g);
    var ps = [];
    for (var i = 0; i < n; i++) {
        var ang = o.dir != null ? o.dir + rnd(-(o.spread || 0.6), o.spread || 0.6) : rnd(0, Math.PI * 2);
        var sp = rnd(o.vmin || 1.5, o.vmax || 4.5);
        ps.push({ x: x + rnd(-(o.jx || 0), o.jx || 0), y: y + rnd(-(o.jy || 0), o.jy || 0),
                  vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - (o.up || 0), life: Math.round(rnd(o.lmin || 22, o.lmax || 38)),
                  age: 0, s: (i % 3 === 0 ? 2 : 1) * (o.px || 2), bounced: false, floor: o.floor != null ? o.floor + rnd(-3, 5) : null });
    }
    var grav = o.grav != null ? o.grav : 0.28, drag = o.drag || 0.97;
    if (o.toward) ps.forEach(function(p) { p.tx = o.toward.x; p.ty = o.toward.y; });
    MB.run((function*() {
        for (var t = 0; ; t++) {
            if (!F()) return;
            g.clear();
            var alive = 0;
            ps.forEach(function(p) {
                if (p.age >= p.life) return;
                alive++;
                p.age++;
                if (p.tx != null) {          // gathering light: pulled in toward a point
                    p.vx += (p.tx - p.x) * 0.018; p.vy += (p.ty - p.y) * 0.018; p.vx *= 0.9; p.vy *= 0.9;
                } else { p.vy += grav; p.vx *= drag; p.vy *= drag; }
                p.x += p.vx; p.y += p.vy;
                if (p.floor != null && p.y > p.floor && p.vy > 0) {
                    p.y = p.floor;
                    if (!p.bounced) { p.vy *= -0.35; p.vx *= 0.6; p.bounced = true; } else { p.vy = 0; p.vx *= 0.7; }
                }
                var k = p.age / p.life;
                if (k > 0.82 && p.age % 4 < 2) return;   // blink out
                var c = cols[k < 0.34 ? 0 : k < 0.67 ? 1 : 2] || cols[cols.length - 1];
                var s = k > 0.6 && p.s > 2 ? p.s - 2 : p.s;
                g.beginFill(c, 1);
                g.drawRect(Math.round(p.x / 2) * 2 - s / 2, Math.round(p.y / 2) * 2 - s / 2, s, s);
                g.endFill();
            });
            if (!alive) break;
            yield;
        }
        if (g.parent) g.parent.removeChild(g);
    })());
};

//-----------------------------------------------------------------------------
// Pieces of a fighter's OWN picture (Starchasers' shatter, Nero 30 Nov: "the same weight to casts and slashes").
// mode 'chip': a few blocks off the struck side; 'shatter': the whole body bursts, bounces twice, blinks out;
// 'crumble': rows fall straight down into a pile.

function unitPicture(u) {
    var sp = u._sprite;
    if (!sp || !sp.bitmap || !sp.bitmap.isReady() || !sp._frame) return null;
    return { bmp: sp.bitmap, fx: sp._frame.x, fy: sp._frame.y, fw: sp._frame.width, fh: sp._frame.height,
             sx: sp.scale.x, sy: sp.scale.y };
}

FX.pieces = function(u, from, mode, opts) {
    var pic = unitPicture(u), f = F();
    if (!pic || !f) return 0;
    opts = opts || {};
    var sxa = Math.abs(pic.sx), flip = pic.sx < 0;
    var screenBlock = mode === 'crumble' ? 5 : mode === 'chip' ? 5 : (opts.block || 7);
    var blk = Math.max(2, Math.round(screenBlock / sxa));
    var cols = Math.ceil(pic.fw / blk), rows = Math.ceil(pic.fh / blk);
    while (cols * rows > 900) { blk++; cols = Math.ceil(pic.fw / blk); rows = Math.ceil(pic.fh / blk); }
    var ctx = pic.bmp._context, data = null;
    try { data = ctx.getImageData(pic.fx, pic.fy, pic.fw, pic.fh).data; } catch (e) { data = null; }
    var solid = function(bx, by) {
        if (!data) return true;
        var x = Math.min(pic.fw - 1, bx * blk + (blk >> 1)), y = Math.min(pic.fh - 1, by * blk + (blk >> 1));
        return data[(y * pic.fw + x) * 4 + 3] > 120;
    };
    var x0 = u.px(), y0 = u.py(), floor = u.py();
    var side = Math.sign(u.px() - (from ? from.px() : u.px() - 1)) || 1;
    var list = [];
    for (var by = 0; by < rows; by++) {
        for (var bx = 0; bx < cols; bx++) {
            if (!solid(bx, by)) continue;
            list.push([bx, by]);
        }
    }
    if (mode === 'chip') {
        // the struck side's edge, upper two thirds
        var n = opts.n || 4;
        list = list.filter(function(p) { return p[1] < rows * 0.75; });
        list.sort(function(a, b) {
            var ea = flip ? -a[0] : a[0], eb = flip ? -b[0] : b[0];
            return side > 0 ? ea - eb : eb - ea;
        });
        list = list.slice(0, Math.max(n * 4, 8)).sort(function() { return Math.random() - 0.5; }).slice(0, n);
    }
    var host = new Sprite();
    f.fxLayer.addChild(host);
    var bits = list.map(function(p) {
        var s = new Sprite(pic.bmp);
        s.setFrame(pic.fx + p[0] * blk, pic.fy + p[1] * blk, Math.min(blk, pic.fw - p[0] * blk), Math.min(blk, pic.fh - p[1] * blk));
        s.scale.x = pic.sx; s.scale.y = pic.sy;
        var lx = (p[0] * blk - pic.fw / 2) * sxa, ly = (p[1] * blk - pic.fh) * Math.abs(pic.sy);
        if (flip) lx = -lx - blk * sxa;
        var bx = x0 + lx + (flip ? blk * sxa : 0), byy = y0 + ly;
        if (opts.tint) s.setBlendColor(opts.tint);
        host.addChild(s);
        var hx = (lx + blk * sxa / 2) / Math.max(1, pic.fw * sxa / 2), hy = -ly / Math.max(1, pic.fh * Math.abs(pic.sy));
        var vx, vy, delay = 0;
        if (mode === 'crumble') {
            vx = rnd(-0.4, 0.4); vy = 0; delay = Math.round((1 - hy) * 4 + (p[1] / rows) * -18 + 18 + rnd(0, 6));
        } else if (mode === 'chip') {
            vx = side * rnd(2.5, 4.5); vy = rnd(-4.5, -2);
        } else {
            var pw = opts.power || 1;
            vx = (hx * 2.2 + side * rnd(0.8, 2.6)) * pw; vy = (-hy * 3.2 - rnd(1, 3.6)) * pw;
        }
        return { s: s, x: bx, y: byy, vx: vx, vy: vy, delay: delay, bounces: 0, floor: floor + rnd(-4, 6),
                 life: mode === 'chip' ? Math.round(rnd(26, 40)) : Math.round(rnd(52, 80)), age: 0 };
    });
    MB.run((function*() {
        for (;;) {
            if (!F()) return;
            var alive = 0;
            bits.forEach(function(b) {
                if (b.age >= b.life) { b.s.visible = false; return; }
                alive++;
                b.age++;
                if (b.delay > 0) { b.delay--; b.s.x = Math.round(b.x); b.s.y = Math.round(b.y); return; }
                b.vy += mode === 'crumble' ? 0.5 : 0.34;
                b.x += b.vx; b.y += b.vy;
                if (b.y > b.floor && b.vy > 0) {
                    b.y = b.floor;
                    if (mode === 'crumble') { b.vy = 0; b.vx = 0; }
                    else if (b.bounces < 2) { b.vy *= -0.38; b.vx *= 0.6; b.bounces++; } else { b.vy = 0; b.vx *= 0.75; }
                }
                b.s.x = Math.round(b.x / 2) * 2; b.s.y = Math.round(b.y / 2) * 2;
                b.s.visible = !(b.age > b.life - 14 && b.age % 4 < 2);
            });
            if (!alive) break;
            yield;
        }
        if (host.parent) host.parent.removeChild(host);
    })());
    return bits.length;
};

//-----------------------------------------------------------------------------
// How a fighter's sprite looks while an effect holds it: u.fxv = {hide, sx, sy, rot, opacity, blend, tone}.

var _updateUnitSprites = MB.updateUnitSprites;
MB.updateUnitSprites = function() {
    _updateUnitSprites.call(this);
    var f = F();
    if (!f) return;
    f.units.forEach(function(u) {
        var sp = u._sprite, v = u.fxv;
        if (!sp) return;
        if (!v) { sp.rotation = 0; sp.visible = true; if (!sp._mbName) sp.scale.x = sp.scale.y = 1; return; }
        sp.visible = !v.hide;
        if (!sp._mbName) sp.scale.x = sp.scale.y = 1;
        sp.scale.x *= v.sx != null ? v.sx : 1;
        sp.scale.y *= v.sy != null ? v.sy : 1;
        sp.rotation = v.rot || 0;
        if (v.opacity != null) sp.opacity = v.opacity;
        if (v.blend) sp.setBlendColor(v.blend);
        if (v.tone) sp.setColorTone(v.tone);
    });
};

//-----------------------------------------------------------------------------
// Impact frames (real frames, so they play inside the hit-stop): black with white silhouettes and speed lines,
// then the same reversed.

FX.impactFrame = function(a, t, frames) {
    var f = F();
    if (!f || !IMPACT_FRAMES || !t) return;
    f.rtfx = f.rtfx || [];
    f.rtfx.push(FX._impactFrame(a, t, frames || 2));
};
FX._impactFrame = function*(a, t, n) {
    var f = F();
    var host = new Sprite();
    f.fxLayer.addChild(host);
    var bg = new PIXI.Graphics();
    host.addChild(bg);
    var lines = new Sprite(ImageManager.loadSystem('CQFX_impact_lines'));
    lines.anchor.x = lines.anchor.y = 0.5;
    host.addChild(lines);
    var sil = [a, t].filter(function(u) { return u && u._sprite && u._sprite.bitmap; }).map(function(u) {
        var sp = u._sprite, s = new Sprite(sp.bitmap);
        s.setFrame(sp._frame.x, sp._frame.y, sp._frame.width, sp._frame.height);
        s.anchor.x = sp.anchor.x; s.anchor.y = sp.anchor.y;
        s.scale.x = sp.scale.x; s.scale.y = sp.scale.y;
        s.x = sp.x - f.fxLayer.x; s.y = sp.y - f.fxLayer.y;
        host.addChild(s);
        return s;
    });
    var W = Graphics.width, H = Graphics.height, z = $gameScreen.zoomScale() || 1;
    var c = chest(t);
    var draw = function(dark) {
        bg.clear();
        bg.beginFill(dark ? 0x000000 : 0xffffff, 1);
        bg.drawRect(-f.fxLayer.x - 200, -f.fxLayer.y - 200, W + 400, H + 400);
        bg.endFill();
        lines.visible = dark && lines.bitmap.isReady();
        if (lines.visible) {
            var k = (W * 1.35 / z) / lines.bitmap.width;
            lines.scale.x = lines.scale.y = k;
            lines.x = c.x; lines.y = c.y;
        }
        sil.forEach(function(s) { s.setBlendColor(dark ? [255, 255, 255, 255] : [0, 0, 0, 255]); });
    };
    // the whole screen belongs to the blow: the cards and labels step away for these frames
    var hud = f.hud, hudWas = hud ? hud.visible : false;
    try {
        if (hud) hud.visible = false;
        for (var i = 0; i < n; i++) { draw(true); yield; }
        for (var j = 0; j < n; j++) { draw(false); yield; }
    } finally {
        if (hud) hud.visible = hudWas;
        if (host.parent) host.parent.removeChild(host);
    }
};

var _update = MB.update;
MB.update = function(scene) {
    _update.call(this, scene);
    var f = F();
    if (f && f.rtfx && f.rtfx.length) f.rtfx = f.rtfx.filter(function(g) { return !g.next().done; });
};

//-----------------------------------------------------------------------------
// Each blow: the Starchasers grammar. Flash in place two frames, then a hard knock and a 3-beat shiver, then ease back.

MB.knockback = function*(t, from, px) {
    var dx = Math.sign(t.x - from.x), dy = Math.sign(t.y - from.y);
    if (!dx && !dy) dy = -1;
    yield; yield;                                            // flash in place first
    var kick = px + 4;
    for (var i = 1; i <= 2; i++) { t.ox = dx * kick * i / 2; t.oy = dy * kick * i / 2; yield; }
    for (var s = 0; s < 6; s++) {                            // the fighting-game hit shake
        var w = (s % 2 === 0 ? 3 : -3);
        t.ox = dx * kick + (dx ? w : 0) + (!dx ? w : 0); t.oy = dy * kick; yield;
    }
    for (var j = 1; j <= 10; j++) { var k = 1 - ease(j / 10); t.ox = Math.round(dx * kick * k); t.oy = Math.round(dy * kick * k); yield; }
    t.ox = 0; t.oy = 0;
};

var _applyHit = MB.applyHit;
MB.applyHit = function(u, skill, spec, t) {
    var hp0 = t.battler.hp;
    _applyHit.call(this, u, skill, spec, t);
    var res = t.battler.result();
    if (!res.used || res.missed || res.evaded || spec.kind === 'heal' || res.hpDamage <= 0) {
        if (spec.kind === 'heal' && res.used) FX.healGlow(t);
        return;
    }
    var share = Math.min(1, res.hpDamage / Math.max(1, t.battler.mhp));
    var c = chest(t), side = Math.sign(t.px() - u.px()) || 1;
    var contact = { x: c.x - side * Math.min(14, t.isCrew ? 10 : t.spec.size * 6), y: c.y + rnd(-4, 4) };
    // the drawn hit spark on the struck side (the move's own effect plays too)
    if (stripName(spec.fx) !== 'hit') FX.play('hit', contact.x, contact.y, { scale: share > 0.3 ? 2 : 1, flip: side < 0 });
    FX.burst(contact.x, contact.y, { n: 6 + Math.round(share * 14), cols: pal(spec.fx), dir: side > 0 ? 0 : Math.PI,
                                     spread: 1.0, vmin: 2, vmax: 5 + share * 4, up: 2, floor: t.py(), lmin: 18, lmax: 30 });
    if (!t.isCrew && !t.ko) FX.pieces(t, u, 'chip', { n: 2 + Math.round(share * 4) + (res.critical ? 1 : 0) });
    if (share > 0.25) FX.burst(t.px(), t.py(), { n: 8, cols: PAL.crumble, dir: -Math.PI / 2, spread: 1.4, vmin: 0.6, vmax: 1.8, grav: 0.05, lmin: 20, lmax: 34, px: 2 });
    // impact frames: ultimates (first blow), and blows that take a big share; crits make their own
    var first = !F()._ifDone;
    if (!res.critical && ((spec._slot === 'ult' && first) || share >= 0.38)) {
        FX.impactFrame(u, t, 2);
        if (spec._slot === 'ult') F()._ifDone = true;
    }
};

// Crits keep Nero's 2 Dec look (line of light, 4-point star) but the dark frame becomes the impact frame.
var _critFx = MB.critFx;
MB.critFx = function(u, t) {
    _critFx.call(this, u, t);
    var f = F();
    if (f && IMPACT_FRAMES) { f.neg = 0; FX.impactFrame(u, t, 2); }
};

FX.healGlow = function(t) {
    FX.burst(t.px(), t.py() - 6, { n: 14, cols: PAL.heal, dir: -Math.PI / 2, spread: 0.5, vmin: 0.8, vmax: 2.2, grav: -0.02,
                                   jx: 16, lmin: 26, lmax: 44 });
};

//-----------------------------------------------------------------------------
// Skills: wind-up before the first blow, the drawn effect on each blow, a little aftermath.

function isSpell(spec) { return !!(spec.magic || spec.kind === 'heal' || spec.cast); }

MB.windup = function*(u, spec, target, targets) {
    var look = stripName(spec.fx);
    if (u._gathered) {
        u._gathered = false;
        var cg = chest(u);
        FX.burst(cg.x, cg.y, { n: 16, cols: pal(look), vmin: 2, vmax: 4, grav: 0, lmin: 10, lmax: 18 });
        for (var h = 0; h < 6; h++) { u.flash = h < 2 ? 10 : 0; u.flashCol = [255, 250, 220]; yield; }
        return;
    }
    if (isSpell(spec) || spec._slot === 'ult') {
        var ring = FX.play('circle', u.px(), u.py() - 2, { loop: true, scale: spec._slot === 'ult' ? 2 : 1,
                                                          tint: look === 'heal' ? [120, 255, 170, 90] : look === 'ice' || look === 'bolt' ? [150, 200, 255, 90] : null });
        var c = chest(u);
        FX.burst(c.x, c.y, { n: 18, cols: pal(look), toward: c, jx: 60, jy: 40, lmin: 20, lmax: 26, vmin: 0, vmax: 0.5, px: 2 });
        MB.sfx(spec.magic ? 'spark_zap' : 'flame_whoosh', 45, spec.magic ? 70 : 90);
        for (var i = 0; i < 20; i++) {
            u.flash = i % 8 < 2 ? 8 : 0; u.flashCol = [255, 250, 220];
            yield;
        }
        ring.stop();
        FX.burst(c.x, c.y, { n: 10, cols: pal(look), vmin: 1.5, vmax: 3, grav: 0, lmin: 10, lmax: 16 });
    } else if (!spec.shot) {
        // a short wind-up: lean back, a puff of dust at the feet
        var dx = Math.sign(target.x - u.x), dy = Math.sign(target.y - u.y);
        FX.burst(u.px() - dx * 8, u.py(), { n: 5, cols: PAL.crumble, dir: -Math.PI / 2, spread: 1.2, vmin: 0.5, vmax: 1.4, grav: 0.04, lmin: 14, lmax: 22 });
        for (var j = 1; j <= 5; j++) { u.ox = -dx * 5 * ease(j / 5); u.oy = -dy * 5 * ease(j / 5); yield; }
    }
};

MB.hitFx = function(u, spec, targets, rep) {
    var look = stripName(spec.fx), ult = spec._slot === 'ult';
    var speed = (spec.repeats || 1) > 1 ? 1.3 : 1;
    targets.forEach(function(t, i) {
        var p = at(t, look), side = Math.sign(t.px() - u.px()) || 1;
        var sc = scaleFor(t, ult && (look !== 'bolt' && look !== 'pillar' && look !== 'heal'));
        FX.play(look, p.x, p.y, { scale: sc, flip: side < 0 && (rep || 0) % 2 === 0, speed: speed });
    });
    return FX.contact(look, speed);
};

MB.aftermath = function(u, spec, target, targets) {
    var look = stripName(spec.fx);
    var f = F();
    if (f) f._ifDone = false;
    if (spec._slot === 'ult') {
        var main = target && target.alive() ? target : (targets[0] || target);
        if (main) {
            var kind = spec.ultFx || 'shock';
            FX.play(kind === 'pillar' ? 'pillar' : 'shock', main.px(), main.py() + (kind === 'pillar' ? 2 : -2), { scale: 3 });
            MB.shake(CALM ? 4 : 10);
            FX.burst(main.px(), main.py(), { n: 22, cols: pal(look), dir: -Math.PI / 2, spread: 1.5, vmin: 2, vmax: 6, floor: main.py(), lmin: 30, lmax: 50 });
        }
    }
    targets.forEach(function(t) {
        var p = chest(t);
        if (look === 'fire') FX.burst(p.x, p.y, { n: 10, cols: PAL.embers, dir: -Math.PI / 2, spread: 0.9, vmin: 0.5, vmax: 1.6, grav: -0.03, jx: 10, lmin: 30, lmax: 50 });
        else if (look === 'ice') FX.burst(p.x, p.y, { n: 8, cols: PAL.ice, vmin: 0.3, vmax: 1.2, grav: 0.06, jx: 14, lmin: 24, lmax: 40 });
        else if (look === 'bolt') FX.burst(t.px(), t.py(), { n: 8, cols: PAL.bolt, dir: -Math.PI / 2, spread: 1.3, vmin: 2, vmax: 4, floor: t.py(), lmin: 14, lmax: 22 });
    });
};

// Projectiles: the move's light flies with a pixel trail (bolts fall from the sky instead).
MB.shot = function*(u, t, spec) {
    var look = stripName(spec.fx);
    if (look === 'bolt' || look === 'pillar') { MB.sfx('spark_zap', 60, 120); yield* wait(4); return; }
    var f = F();
    var g = new PIXI.Graphics();
    f.fxLayer.addChild(g);
    var cu = chest(u), ct = chest(t), cols = pal(look);
    var x0 = cu.x, y0 = cu.y, x1 = ct.x, y1 = ct.y;
    var n = Math.max(8, Math.round(Math.hypot(x1 - x0, y1 - y0) / 16));
    var arc = spec.magic ? 0 : 14;
    MB.sfx(spec.magic ? 'spark_zap' : 'flame_whoosh', 55, 140);
    for (var i = 1; i <= n; i++) {
        var k = i / n, x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k - Math.sin(k * Math.PI) * arc;
        g.clear();
        var big = look === 'fire' ? 8 : 6;
        g.beginFill(0x1d1610, 1); g.drawRect(Math.round(x / 2) * 2 - big / 2 - 2, Math.round(y / 2) * 2 - big / 2 - 2, big + 4, big + 4); g.endFill();
        g.beginFill(cols[1], 1); g.drawRect(Math.round(x / 2) * 2 - big / 2, Math.round(y / 2) * 2 - big / 2, big, big); g.endFill();
        g.beginFill(cols[0], 1); g.drawRect(Math.round(x / 2) * 2 - 2, Math.round(y / 2) * 2 - 2, 4, 4); g.endFill();
        FX.burst(x, y, { n: 2, cols: cols, vmin: 0.2, vmax: 0.8, grav: look === 'fire' ? -0.04 : 0.02, lmin: 10, lmax: 18, px: 2 });
        yield;
    }
    if (g.parent) g.parent.removeChild(g);
};

//-----------------------------------------------------------------------------
// Faints. Soft and kind, never graphic: a foe is beaten, not hurt, and leaves the fight its own way.
// Every faint first keeps the blow's weight (Nero 3 Dec): two white frames, a beat of stillness, a small shake.

var STYLES = ['shatter', 'melt', 'poof', 'flee', 'wisp', 'crumble', 'wilt', 'embers', 'bubbles', 'bow', 'boss'];
FX.styles = STYLES;
var GUESSES = [
    ['melt', /slime|jelly|ooze|goo|blob|gel|pudding|sludge/],
    ['bubbles', /water|aqua|fish|frog|toad|octo|squid|shark|kelp|eel|undine|merm|crab|tide|wave/],
    ['embers', /fire|flame|ember|lava|magma|salamander|phoenix|blaze|inferno|cinder|ash/],
    ['wisp', /ghost|spirit|wisp|phantom|spect|wraith|soul|shade|banshee|poltergeist|spook|hollow/],
    ['wilt', /plant|flower|moss|mandrake|treant|tree|vine|shroom|mushroom|fung|thorn|rose|leaf|seed|bloom|sprout|cact|root/],
    ['crumble', /skeleton|bone|zombie|mummy|undead|lich|ghoul|sand|clay|dust|mud/],
    ['shatter', /golem|armou?r|beetle|machine|construct|robot|gear|crystal|ice|gargoyle|statue|shell|turtle|stone|rock|iron|steel|mimic|living/],
    ['bow', /bandit|thief|soldier|knight|mage|witch|warrior|guard|rogue|pirate|goblin|orc|kobold|cultist|priest|fighter|archer|samurai|ninja|lady|man\b|woman/],
    ['flee', /wolf|dog|boar|bear|fox|cat|deer|hound|beast|lion|tiger|horse|goat|snake|serpent|lizard|spider|scorpion|rat|weasel/],
    ['poof', /bat|bird|bunny|rabbit|fairy|pixie|imp|bee|fly|moth|chick|mouse|critter|sprite|puff/]
];
FX.faintStyle = function(u) {
    if (u.isCrew) return 'rest';
    var id = u.battler.enemyId(), e = (cfg().enemies || {})[id] || {};
    if (e.faint && STYLES.indexOf(e.faint) >= 0) return e.faint;
    var data = $dataEnemies[id], tag = data && data.meta && data.meta['MB faint'];
    if (tag && STYLES.indexOf(String(tag).trim()) >= 0) return String(tag).trim();
    if (u.spec.boss) return 'boss';
    if (!GUESS) return 'poof';
    // the enemy's name first, then its picture's file name (pack files say what they show: "Nature Slime")
    var names = [String((data && data.name) || ''), String((data && data.battlerName) || '')];
    for (var n = 0; n < names.length; n++) {
        var low = names[n].toLowerCase();
        for (var i = 0; i < GUESSES.length; i++) if (GUESSES[i][1].test(low)) return GUESSES[i][0];
    }
    return 'poof';
};

var _knockOut = MB.knockOut;
MB.knockOut = function(t, by) {
    var f = F();
    t.ko = true;
    f.stats.kos++;
    Clock.hitstop(Math.min(0.132, Clock.stop / 60 + 0.07));
    MB.sfx('block_break', 70, 110);
    t._lastBy = by;
    f.busy = (f.busy || 0) + 1;
    MB.run((function*() {
        try { yield* FX.faint(t, by, t.forceFaint || FX.faintStyle(t)); } finally { var ff = F(); if (ff) ff.busy = Math.max(0, (ff.busy || 1) - 1); }
    })());
    if (!f.foes.some(function(u) { return u.alive(); })) {
        f.result = 'win';
        MB.finalBlow(t);
    } else if (!f.crew.some(function(u) { return u.alive(); })) {
        f.result = 'lose';
    }
};

FX.faint = function*(t, by, style) {
    var v = t.fxv = { blend: [255, 255, 255, 255] };
    var c = chest(t), top = t.headY(), away = -(Math.sign((by ? by.px() : t.px() - 1) - t.px()) || -1);
    var sc = scaleFor(t);
    if (style === 'rest') { yield* FX.rest(t); return; }
    // a boss, or the blow that ends the fight, keeps the camera on the foe while it leaves
    var hold = (style === 'boss' || F().result) && !F().camera ? { x: t.x, y: t.y } : null;
    if (hold) F().camera = hold;
    try {
        yield* FX.faintRun(t, by, v, style, c, top, away, sc);
    } finally {
        var ff = F();
        if (hold && ff && ff.camera === hold) ff.camera = null;
    }
};

FX.faintRun = function*(t, by, v, style, c, top, away, sc) {
    // the blow's weight: white on the spot, stillness, a small shake, light sparks
    yield* wait(4);
    MB.shake(CALM ? 2 : 4);
    FX.play('hit', c.x, c.y, { scale: sc });
    FX.burst(c.x, c.y, { n: 12, cols: PAL.gold, dir: -Math.PI / 2, spread: 1.2, vmin: 2, vmax: 4.5, floor: t.py(), lmin: 20, lmax: 30 });
    var ember = [200, 96, 48, 140];
    for (var i = 0; i < 8; i++) { var k = i / 8; v.blend = [255 - 55 * k, 255 - 159 * k, 255 - 207 * k, 255 - 115 * k]; yield; }
    v.blend = style === 'shatter' || style === 'boss' || style === 'crumble' ? ember : [0, 0, 0, 0];
    yield* FX.faintStyleRun(t, by, v, style, c, top, away, sc);
};

FX.faintStyleRun = function*(t, by, v, style, c, top, away, sc) {
    switch (style) {
    case 'boss': yield* FX.faintBoss(t, by, v); break;
    case 'shatter':
        yield* wait(6);
        v.hide = true;
        if (!FX.pieces(t, by, 'shatter', { tint: [200, 96, 48, 110] })) v.hide = true;
        FX.play('crumble', t.px(), t.py() + 2, { scale: sc });
        MB.shake(CALM ? 3 : 6);
        MB.sfx('block_break', 90, 90);
        yield* wait(50);
        break;
    case 'crumble':
        yield* wait(4);
        v.hide = true;
        FX.pieces(t, by, 'crumble');
        MB.sfx('block_break', 70, 70);
        yield* wait(18);
        FX.play('crumble', t.px(), t.py() + 2, { scale: sc });
        FX.burst(t.px(), t.py(), { n: 14, cols: PAL.crumble, dir: -Math.PI / 2, spread: 1.5, vmin: 0.6, vmax: 2, grav: 0.02, jx: 14, lmin: 30, lmax: 50 });
        yield* wait(50);
        break;
    case 'melt':
        MB.sfx('flame_whoosh', 50, 60);
        for (var m = 1; m <= 12; m++) { v.sx = 1 + 0.35 * ease(m / 12); v.sy = 1 - 0.5 * ease(m / 12); yield; }
        FX.play('splat', t.px(), t.py() + 2, { scale: sc });
        for (var m2 = 1; m2 <= 18; m2++) { v.sy = 0.5 - 0.45 * (m2 / 18); v.opacity = 255 * (1 - m2 / 18); yield; }
        v.hide = true;
        yield* wait(40);
        break;
    case 'poof':
    case 'flee':
        var dz = FX.play('dizzy', 0, 0, { follow: t, dy: -top + 4, loop: true, scale: sc });
        for (var d = 0; d < 34; d++) { v.rot = Math.sin(d / 3) * 0.08; yield; }
        v.rot = 0;
        dz.stop();
        if (style === 'poof') {
            MB.sfx('flame_whoosh', 60, 150);
            FX.play('poof', c.x, c.y, { scale: sc });
            yield* wait(6);
            v.hide = true;
            FX.burst(c.x, c.y, { n: 6, cols: PAL.gold, vmin: 1, vmax: 2.5, grav: 0.02, lmin: 20, lmax: 30 });
            yield* wait(30);
        } else {
            t._mbFaceRight = away > 0;
            FX.burst(t.px(), t.py(), { n: 6, cols: PAL.crumble, dir: -Math.PI / 2, spread: 1.2, vmin: 0.5, vmax: 1.4, grav: 0.04, lmin: 14, lmax: 22 });
            var dist = K.tw() * 3.2;
            for (var r = 1; r <= 54; r++) {
                var kk = inOut(r / 54);
                t.ox = away * dist * kk;
                t.oy = -Math.abs(Math.sin(r / 54 * Math.PI * 6)) * 7;
                if (r > 34) v.opacity = 255 * (1 - (r - 34) / 20);
                if (r % 9 === 0) FX.burst(t.px(), t.py() - t.oy, { n: 2, cols: PAL.crumble, dir: -Math.PI / 2, vmin: 0.3, vmax: 0.8, grav: 0.02, lmin: 10, lmax: 16 });
                yield;
            }
            v.hide = true; t.ox = 0; t.oy = 0;
        }
        break;
    case 'wisp':
        FX.play('wisp', t.px(), t.py() - Math.round(top * 0.2), { scale: sc });
        MB.sfx('hit_star', 45, 130);
        for (var w = 1; w <= 36; w++) {
            v.sy = 1 + 0.18 * ease(w / 36); v.sx = 1 - 0.2 * ease(w / 36);
            v.blend = [200, 190, 255, Math.round(160 * w / 36)];
            v.opacity = 255 * (1 - ease(w / 36));
            if (w % 6 === 0) FX.burst(t.px(), t.py() - top * (w / 36), { n: 2, cols: PAL.wisp, dir: -Math.PI / 2, vmin: 0.3, vmax: 1, grav: -0.02, lmin: 16, lmax: 24 });
            yield;
        }
        v.hide = true;
        yield* wait(30);
        break;
    case 'wilt':
        FX.play('petals', c.x, c.y, { scale: sc });
        MB.sfx('flame_whoosh', 40, 70);
        for (var p = 1; p <= 34; p++) {
            var e = ease(p / 34);
            v.rot = away * 0.28 * e; v.sy = 1 - 0.3 * e; v.sx = 1 + 0.06 * e;
            v.tone = [-20 * e, -30 * e, -40 * e, 160 * e];
            if (p > 18) v.opacity = 255 * (1 - (p - 18) / 16);
            yield;
        }
        v.hide = true;
        yield* wait(30);
        break;
    case 'embers':
        for (var fl = 0; fl < 3; fl++) {
            v.blend = [255, 150, 60, 170]; yield* wait(3);
            v.blend = [0, 0, 0, 0]; yield* wait(3 + fl * 2);
        }
        FX.play('embers', t.px(), t.py() + 2, { scale: sc });
        MB.sfx('flame_whoosh', 55, 80);
        for (var em = 1; em <= 24; em++) { v.blend = [120, 30, 20, Math.round(200 * em / 24)]; v.opacity = 255 * (1 - em / 24); v.sy = 1 - 0.2 * em / 24; yield; }
        v.hide = true;
        yield* wait(36);
        break;
    case 'bubbles':
        FX.play('bubbles', t.px(), t.py() + 2, { scale: sc });
        MB.sfx('flame_whoosh', 40, 160);
        for (var bb = 1; bb <= 30; bb++) {
            v.sx = 1 + Math.sin(bb / 2) * 0.08; v.sy = 1 - 0.6 * ease(bb / 30);
            v.blend = [160, 210, 255, Math.round(120 * bb / 30)];
            v.opacity = 255 * (1 - ease(bb / 30));
            yield;
        }
        v.hide = true;
        yield* wait(30);
        break;
    case 'bow':
        var face = by ? by : null;
        if (face) t._mbFaceRight = face.px() > t.px();
        for (var bw = 1; bw <= 12; bw++) { v.sy = 1 - 0.18 * ease(bw / 12); v.sx = 1 + 0.05 * ease(bw / 12); yield; }
        yield* wait(22);
        for (var bu = 1; bu <= 8; bu++) { v.sy = 0.82 + 0.18 * ease(bu / 8); v.sx = 1.05 - 0.05 * ease(bu / 8); yield; }
        FX.play('pillar', t.px(), t.py() + 2, { scale: sc });
        MB.sfx('hit_sun', 60, 110);
        yield* wait(8);
        for (var bl = 1; bl <= 14; bl++) { v.blend = [255, 240, 200, Math.round(255 * bl / 14)]; v.opacity = 255 * (1 - bl / 14); v.sy = 1 + 0.15 * bl / 14; yield; }
        v.hide = true;
        yield* wait(30);
        break;
    default:
        v.hide = true;
        FX.play('poof', c.x, c.y, { scale: sc });
        yield* wait(30);
    }
};

// A boss: held white then ember, little bursts across the body, then the big break with a shockwave and a pillar.
FX.faintBoss = function*(t, by, v) {
    var top = t.headY(), w = t.isCrew ? 24 : t.spec.size * K.tw() * 0.5, sc = scaleFor(t);
    MB.sfx('guard_break', 80, 70);
    for (var i = 0; i < 6; i++) {
        var x = t.px() + rnd(-w * 0.6, w * 0.6), y = t.py() - rnd(top * 0.2, top * 0.85);
        FX.play(i % 2 ? 'hit' : 'fire', x, y, { scale: sc });
        FX.burst(x, y, { n: 6, cols: i % 2 ? PAL.hit : PAL.fire, vmin: 1.5, vmax: 3.5, floor: t.py(), lmin: 16, lmax: 26 });
        MB.shake(CALM ? 2 : 5);
        MB.sfx('impact', 70, 90 + i * 8);
        v.sx = 1 + (i % 2 ? 0.03 : -0.03);
        yield* wait(9);
    }
    v.sx = 1;
    v.blend = [255, 255, 255, 255];
    yield* wait(6);
    v.hide = true;
    FX.pieces(t, by, 'shatter', { power: 1.35, block: 8, tint: [200, 96, 48, 110] });
    FX.play('shock', t.px(), t.py() - 2, { scale: 3 });
    FX.play('pillar', t.px(), t.py() + 2, { scale: 2 });
    FX.burst(t.px(), t.py() - top * 0.5, { n: 30, cols: PAL.gold, vmin: 2, vmax: 6, floor: t.py(), lmin: 30, lmax: 56 });
    MB.shake(CALM ? 6 : 14);
    $gameScreen.startFlash(CALM ? [255, 255, 255, 60] : [255, 255, 255, 170], 20);
    MB.sfx('ult_impact', 90, 80);
    yield* wait(70);
};

// A friend who falls rests on the tile, greyed, a little ring of stars over the head until they are back up.
FX.rest = function*(t) {
    t.fxv = null;
    MB.run(MB.collapse(t));
    var dz = FX.play('dizzy', 0, 0, { follow: t, dy: -t.headY() + 10, loop: true });
    t._restStars = dz;
    FX.burst(t.px(), t.py() - 20, { n: 8, cols: PAL.gold, dir: -Math.PI / 2, spread: 0.8, vmin: 0.6, vmax: 1.6, grav: -0.01, lmin: 22, lmax: 36 });
    while (F() && t.ko) yield;
    dz.stop();
};

var _restore = MB.restoreSnapshot;
MB.restoreSnapshot = function() {
    var f = F();
    f.units.forEach(function(u) { u.fxv = null; u.forceFaint = null; if (u._restStars) u._restStars.stop(); delete u.collapse; });
    _restore.call(this);
    f.busy = 0;
};

//-----------------------------------------------------------------------------
// Phase banners: an ink band sweeps across, the side's crest stamps in, the words wipe in, the round underneath.

MB.banner = function*(text, kind) {
    var f = F(), W = Graphics.width, H = Graphics.height;
    var foe = kind === 'foe', dir = foe ? -1 : 1;
    var box = new Sprite();
    f.hud.addChild(box);
    f.banner = box;
    var dim = new PIXI.Graphics(); box.addChild(dim);
    var stripe = new PIXI.Graphics(); box.addChild(stripe);
    var band = new PIXI.Graphics(); box.addChild(band);
    var cy = Math.round(H * 0.42), bh = 112, slant = 46;
    var ink = foe ? 0x2a1216 : 0x1d1610, edge = foe ? 0xd8463a : 0xe8b84a;
    // the words, on their own bitmap, revealed by a moving mask
    var tb = new Bitmap(W, bh);
    tb.fontFace = K.titleFont; tb.fontSize = 52; tb.textColor = foe ? '#ffd8cc' : '#fff4dc';
    tb.outlineColor = 'rgba(0,0,0,0.6)'; tb.outlineWidth = 4;
    tb.drawText(text, 0, 8, W, 66, 'center');
    tb.fontFace = K.font; tb.fontSize = 20; tb.textColor = foe ? '#ff9a88' : '#f0cf7a'; tb.outlineWidth = 0;
    tb.drawText('Round ' + f.round, 0, 72, W, 28, 'center');
    var words = new Sprite(tb);
    words.y = cy - bh / 2;
    box.addChild(words);
    var wmask = new PIXI.Graphics(); box.addChild(wmask); words.mask = wmask;
    var seal = new Sprite(ImageManager.loadSystem('CQFX_seals'));
    seal.bitmap.smooth = false;
    seal.anchor.x = 0.5; seal.anchor.y = 0.5;
    seal.visible = false;
    box.addChild(seal);
    var sx = foe ? W * 0.78 : W * 0.22;
    var drawBand = function(k, out) {
        var off = out ? dir * W * 1.2 * out * out : -dir * W * 1.2 * (1 - k);
        var y0 = cy - bh / 2, y1 = cy + bh / 2;
        dim.clear(); dim.beginFill(0x000000, 0.28 * (out ? 1 - out : k)); dim.drawRect(0, 0, W, H); dim.endFill();
        var poly = [off - 60, y0 + slant / 2, off + W + 60, y0 - slant / 2, off + W + 60, y1 - slant / 2, off - 60, y1 + slant / 2];
        band.clear(); band.beginFill(ink, 0.97); band.drawPolygon(poly); band.endFill();
        band.lineStyle(4, edge, 1);
        band.moveTo(poly[0], poly[1] + 7); band.lineTo(poly[2], poly[3] + 7);
        band.moveTo(poly[6], poly[7] - 7); band.lineTo(poly[4], poly[5] - 7);
        var lag = off - dir * 40 * (out ? 0 : (1 - k));
        stripe.clear(); stripe.beginFill(edge, 0.9);
        stripe.drawPolygon([lag - 60, y1 + slant / 2 + 4, lag + W + 60, y1 - slant / 2 + 4, lag + W + 60, y1 - slant / 2 + 12, lag - 60, y1 + slant / 2 + 12]);
        stripe.endFill();
        words.x = off;
        seal.x = sx + off;
    };
    MB.sfx(foe ? 'guard_break' : 'spark_shower', 45, foe ? 80 : 120);
    for (var i = 0; i <= 10; i++) { drawBand(ease(i / 10), 0); wmask.clear(); yield; }
    // the crest stamps in
    seal.visible = true;
    var sb = seal.bitmap;
    for (var s = 0; s <= 6; s++) {
        if (sb.isReady()) { var cw = Math.floor(sb.width / 2); seal.setFrame(foe ? cw : 0, 0, cw, sb.height); }
        var kk = 2.2 - 1.2 * ease(s / 6);
        seal.scale.x = seal.scale.y = kk * 1;
        seal.y = cy - 4;
        if (s === 6) {
            MB.shake(3);
            MB.sfx(foe ? 'impact' : 'hit_star', 60, foe ? 80 : 110);
        }
        drawBand(1, 0);
        yield;
    }
    // the words wipe in
    for (var r = 0; r <= 12; r++) {
        var reveal = ease(r / 12) * W;
        wmask.clear(); wmask.beginFill(0xffffff);
        if (foe) wmask.drawRect(W - reveal, cy - bh / 2, reveal, bh); else wmask.drawRect(0, cy - bh / 2, reveal, bh);
        wmask.endFill();
        yield;
    }
    for (var h = 0; h < 30; h++) { seal.y = cy - 4 + Math.round(Math.sin(h / 6) * 1.5); yield; }
    for (var o = 1; o <= 10; o++) {
        var out = o / 10;
        drawBand(1, out);
        wmask.clear(); wmask.beginFill(0xffffff); wmask.drawRect(-W * 2, cy - bh / 2, W * 5, bh); wmask.endFill();
        seal.opacity = 255 * (1 - out);
        seal.rotation = dir * out * 0.6;
        yield;
    }
    f.hud.removeChild(box);
    f.banner = null;
};

//-----------------------------------------------------------------------------
// Ultimate cutscenes: the field darkens and light gathers at the friend; a cut-in band with the drawn backdrop and
// the character's picture; the move's name stamps in; a white cut back to the field, where the blow lands big.

var CUTIN_TONES = {
    ice: [-70, -10, 60, 90], bolt: [-50, -20, 70, 110], heal: [-40, 30, -30, 80], petals: [30, -50, 20, 60],
    wisp: [-10, -60, 60, 90], bubbles: [-80, 0, 50, 90], splat: [-40, 20, -60, 70], crumble: [-10, -20, -40, 120]
};
MB.cutIn = function*(u, spec, target) {
    var f = F(), W = Graphics.width, H = Graphics.height;
    var Z = K.zoom;
    u._gathered = true;   // the wind-up after a cut-in is a short release, not a second gathering
    var box = new Sprite();
    f.hud.addChild(box);
    var dim = new PIXI.Graphics(); box.addChild(dim);
    var skip = false;
    var chk = function() { if (Input.isTriggered('ok') || TouchInput.isTriggered()) skip = true; };
    // 1. gathering light
    f.focus = u; f.focusW = 0.85;
    $gameScreen.startZoom(W / 2, H / 2, Z * 1.3, 24);
    var ring = FX.play('circle', u.px(), u.py() - 2, { loop: true, scale: 2 });
    var c = chest(u);
    MB.sfx('spark_shower', 70, 90);
    for (var i = 0; i < 30 && !skip; i++) {
        dim.clear(); dim.beginFill(0x07060a, 0.55 * ease(i / 14)); dim.drawRect(0, 0, W, H); dim.endFill();
        if (i % 4 === 0) FX.burst(c.x, c.y, { n: 8, cols: PAL.gold, toward: c, jx: 90, jy: 60, lmin: 18, lmax: 24, vmin: 0, vmax: 0.4 });
        u.flash = i % 10 < 3 ? 14 : 0; u.flashCol = [255, 245, 210];
        chk();
        yield;
    }
    // 2. the band
    var cy = Math.round(H * 0.46), bh = Math.round(H * 0.5), slant = 120;
    var bars = new PIXI.Graphics(); box.addChild(bars);
    var back = new Sprite(ImageManager.loadSystem('CQFX_cutin_bg'));
    back.bitmap.smooth = false;
    back.anchor.x = 0.5; back.anchor.y = 0.5;
    // one picture, coloured per move: the ult's own "cutinTone" [r, g, b, grey], else a tone from its effect
    var tone = spec.cutinTone || CUTIN_TONES[stripName(spec.fx)];
    if (tone) back.setColorTone(tone);
    box.addChild(back);
    var streaks = new PIXI.Graphics(); box.addChild(streaks);
    var pic;
    if (u.spec.cutin) {
        pic = new Sprite(ImageManager.loadPicture(u.spec.cutin));
    } else {
        var fb = ImageManager.loadFace(u.battler.faceName()), fi = u.battler.faceIndex();
        pic = new Sprite(fb);
        pic.setFrame(fi % 4 * 144, Math.floor(fi / 4) * 144, 144, 144);
    }
    pic.anchor.x = 0.5; pic.anchor.y = 0.5;
    box.addChild(pic);
    var edges = new PIXI.Graphics(); box.addChild(edges);
    var mask = new PIXI.Graphics(); box.addChild(mask);
    back.mask = mask;
    var mask2 = new PIXI.Graphics(); box.addChild(mask2);
    pic.mask = mask2;
    var title = new Sprite(MB.numberBitmap(spec.name, 58, '#fff4dc', K.titleFont));
    title.anchor.x = 0; title.anchor.y = 0.5;
    title.visible = false;
    box.addChild(title);
    var who = new Sprite(MB.numberBitmap(u.name(), 26, '#f0cf7a', K.font));
    who.anchor.x = 0; who.anchor.y = 0.5; who.visible = false;
    box.addChild(who);
    var flash = new PIXI.Graphics(); box.addChild(flash);
    var st = [];
    for (var q = 0; q < 26; q++) st.push({ x: rnd(0, W), y: rnd(cy - bh / 2, cy + bh / 2), l: rnd(40, 160), v: rnd(18, 34) });
    var shape = function(k, shift) {
        var y0 = cy - bh / 2 * k, y1 = cy + bh / 2 * k;
        return [shift - 80, y0 + slant / 2, shift + W + 80, y0 - slant / 2, shift + W + 80, y1 - slant / 2, shift - 80, y1 + slant / 2];
    };
    var draw = function(k, shift, t) {
        var poly = shape(k, shift);
        bars.clear(); bars.beginFill(0x07060a, 1);
        var lb = Math.round(H * 0.11 * Math.min(1, k * 1.5));
        bars.drawRect(0, 0, W, lb); bars.drawRect(0, H - lb, W, lb); bars.endFill();
        mask.clear(); mask.beginFill(0xffffff); mask.drawPolygon(poly); mask.endFill();
        mask2.clear(); mask2.beginFill(0xffffff); mask2.drawPolygon(poly); mask2.endFill();
        edges.clear(); edges.lineStyle(6, C.crew, 1);
        edges.moveTo(poly[0], poly[1]); edges.lineTo(poly[2], poly[3]);
        edges.moveTo(poly[6], poly[7]); edges.lineTo(poly[4], poly[5]);
        edges.lineStyle(2, 0xfff4dc, 0.9);
        edges.moveTo(poly[0], poly[1] + 10); edges.lineTo(poly[2], poly[3] + 10);
        if (back.bitmap.isReady()) {
            var s = Math.max(W * 1.15 / back.bitmap.width, (bh + slant) * 1.15 / back.bitmap.height);
            s = Math.ceil(s);
            back.scale.x = back.scale.y = s;
        }
        back.x = W / 2 + shift - t * 1.2; back.y = cy;
        streaks.clear();
        st.forEach(function(p) {
            var x = ((p.x - t * p.v) % (W + 200) + W + 200) % (W + 200) - 100 + shift;
            streaks.beginFill(0xfff4dc, 0.85); streaks.drawRect(Math.round(x), Math.round(p.y), Math.round(p.l), 3); streaks.endFill();
        });
        streaks.mask = null;
    };
    MB.sfx('ult_impact', 90, 100);
    var T = skip ? 0 : 64;
    for (var t = 0; t <= T; t++) {
        var k = ease(Math.min(1, t / 7));
        draw(k, 0, t);
        if (pic.bitmap && pic.bitmap.isReady()) {
            var ph = pic.bitmap.height, fh = pic._frame ? pic._frame.height : ph;
            var sc = u.spec.cutin ? (bh * 1.25) / Math.max(1, ph) : (bh * 1.1) / Math.max(1, fh);
            pic.scale.x = pic.scale.y = sc;
        }
        // the picture slides in fast, then drifts slowly
        pic.x = t < 10 ? W * 1.1 - (W * 1.1 - W * 0.66) * ease(t / 10) : W * 0.66 - (t - 10) * 0.6;
        pic.y = cy + 6;
        if (t === 10) { pic.setBlendColor([255, 255, 255, 255]); MB.shake(4); }
        if (t === 12) pic.setBlendColor([0, 0, 0, 0]);
        if (t >= 14) {
            title.visible = who.visible = true;
            var pk = t < 20 ? 1.7 - 0.7 * ease((t - 14) / 6) : 1;
            title.scale.x = title.scale.y = pk;
            title.x = W * 0.08 + (t - 14) * 0.4; title.y = cy + bh * 0.18;
            who.x = W * 0.08 + 4; who.y = cy + bh * 0.18 - 52;
            if (t === 20) { MB.shake(6); MB.sfx('impact', 80, 80); }
        }
        chk();
        if (skip && t > 16) break;
        yield;
    }
    // 3. white cut back to the field
    for (var j = 0; j <= 8; j++) {
        var o = ease(j / 8);
        draw(1 - o, 0, T + j);
        title.opacity = who.opacity = 255 * (1 - o);
        flash.clear(); flash.beginFill(0xffffff, CALM ? 0.3 * (1 - o) : (j < 3 ? 0.9 : 0.9 * (1 - o))); flash.drawRect(0, 0, W, H); flash.endFill();
        dim.clear(); dim.beginFill(0x07060a, 0.55 * (1 - o)); dim.drawRect(0, 0, W, H); dim.endFill();
        yield;
    }
    ring.stop();
    f.hud.removeChild(box);
    f.focus = null; f.focusW = 0;
    $gameScreen.startZoom(W / 2, H / 2, Z, 10);
};

// For reels and tests: make one foe faint now in a chosen style.
FX.testFaint = function(index, style) {
    var f = F();
    if (!f) return false;
    var foes = f.foes.filter(function(u) { return u.alive(); });
    var t = foes[index || 0];
    if (!t) return false;
    t.forceFaint = style;
    t.battler.setHp(0);
    MB.knockOut(t, f.crew[0]);
    return true;
};

})();
