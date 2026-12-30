//=============================================================================
// CQ_Night.js: ConQuest's night (the survivors-like) played on RPG Maker MV maps.
// Artache, 30 Dec 2026. Rewritten in JavaScript from the Godot game (rectornero/starchasers conquest/, 0.4.0).
//=============================================================================
/*:
 * @plugindesc ConQuest night: a survivors-style night played over any map. Needs CQ_NightData above it.
 * @author Artache
 *
 * @param Config file
 * @desc The night's config in data/ (stages, who plays whom, echo pictures, sounds).
 * @default CQ_Night.json
 *
 * @param Title command
 * @desc A title-screen command that starts a test night (empty = none).
 * @default
 *
 * @help
 * ONE NIGHT of ConQuest, on a map of this game. Steer the lead (arrows/WASD, or hold the mouse or a finger),
 * attacks fire by themselves, the partner fights alone. Every attack raises the VOLUME: a loud night brings more
 * echoes and better notes. Hold HUSH (Shift or right mouse) to go quiet. Notes fill a level; each level deals a
 * SETLIST of cards with their odds printed. Hits fill the two DUET gauges; both full: the Bond Skill (E, or tap the
 * gauges). Mid-night the stage's boss walks on (the Drop). Survive till dawn.
 *
 * The map is the stage: its walls and solid tiles stop everyone, its water stops walkers (eels and gulpers swim),
 * and its events stay hidden for the night. Region ids can override a tile (see the config's "regions").
 *
 * Plugin command:  CQNight start <stage> [lead] [partner] [easy|normal|hard]
 *   e.g. CQNight start enetia nero aria normal
 * Script call:     CQ.Night.start({stage: "enetia", lead: "nero", partner: "aria", diff: "normal"})
 * The result lands in the variables named in the config (score, dawn 1/0) when the night ends.
 */

var CQ = window.CQ = window.CQ || {};

(function () {
    'use strict';
    var D = CQ.NightData;
    if (!D) { throw new Error('CQ_Night needs CQ_NightData above it in the plugin list.'); }
    var PARAMS = (typeof PluginManager !== 'undefined') ? PluginManager.parameters('CQ_Night') : {};
    var CONFIG_FILE = PARAMS['Config file'] || 'CQ_Night.json';

    // ------------------------------------------------------------------ units
    // The rules keep ConQuest's own units (a 1920x1080 view), so every tuned number stays as it was. The map is drawn
    // at MV's 1280x720: one ConQuest unit is K map pixels.
    var K = 2 / 3;
    var VIEW_W = 1920, VIEW_H = 1080;
    var NIGHT = 180.0, DAWN_AT = 170.0;
    var SMALL = ['mite', 'moth', 'eel', 'crab', 'kite', 'toad', 'wisp', 'fizz', 'gulper', 'horn'];
    var PUSHABLE = ['mite', 'moth', 'eel', 'crab'];
    var MAX_HELD = 4, MAX_LV = 4;
    var W_NEW = 18.0, W_LV = 46.0, XP_CURVE = 0.05;
    var BOND_LEAD = 320.0, BOND_PARTNER = 170.0;
    var ZEPHIR_FIELD = 210.0, ZEPHIR_BITE = 1.3;
    var WARMUP = 60.0, LVL_WAIT = 0.75;
    var SHOT_HOWS = ['knives', 'bolt', 'knock', 'stall', 'diag', 'ping'];
    var GULP = { wait: [1.6, 2.8], under: [1.5, 2.3], swim: 250, wet: 1.5, tel: 0.7, r: 90, hit: 1.6, daze: 2.2, cap: 5 };
    var GOLD = [1.0, 0.82, 0.35], LILAC = [0.78, 0.68, 1.0], RIPPLE = [0.62, 0.9, 0.95], TIDE = [0.45, 0.78, 1.0];

    // ------------------------------------------------------------------ small vector helpers ({x, y})
    function v(x, y) { return { x: x, y: y }; }
    function add(a, b) { return v(a.x + b.x, a.y + b.y); }
    function sub(a, b) { return v(a.x - b.x, a.y - b.y); }
    function mul(a, k) { return v(a.x * k, a.y * k); }
    function len(a) { return Math.sqrt(a.x * a.x + a.y * a.y); }
    function dist(a, b) { var dx = a.x - b.x, dy = a.y - b.y; return Math.sqrt(dx * dx + dy * dy); }
    function dist2(a, b) { var dx = a.x - b.x, dy = a.y - b.y; return dx * dx + dy * dy; }
    function norm(a) { var l = len(a); return l > 1e-6 ? v(a.x / l, a.y / l) : v(0, 0); }
    function lerp(a, b, t) { return v(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t); }
    function limit(a, m) { var l = len(a); return l > m ? mul(a, m / l) : v(a.x, a.y); }
    function angle(a) { return Math.atan2(a.y, a.x); }
    function fromAngle(r) { return v(Math.cos(r), Math.sin(r)); }
    function rotated(a, r) { var c = Math.cos(r), s = Math.sin(r); return v(a.x * c - a.y * s, a.x * s + a.y * c); }
    function ortho(a) { return v(a.y, -a.x); }
    function cross(a, b) { return a.x * b.y - a.y * b.x; }
    function moveToward(a, b, d) { var t = sub(b, a), l = len(t); return l <= d || l < 1e-6 ? v(b.x, b.y) : add(a, mul(t, d / l)); }
    function clamp(x, a, b) { return x < a ? a : (x > b ? b : x); }
    function closestOnSeg(p, a, b) {
        var ab = sub(b, a), l2 = ab.x * ab.x + ab.y * ab.y;
        if (l2 < 1e-9) { return v(a.x, a.y); }
        var t = clamp(((p.x - a.x) * ab.x + (p.y - a.y) * ab.y) / l2, 0, 1);
        return v(a.x + ab.x * t, a.y + ab.y * t);
    }
    function angleTo(a, b) { var d = Math.atan2(b.y, b.x) - Math.atan2(a.y, a.x); while (d > Math.PI) { d -= 2 * Math.PI; } while (d < -Math.PI) { d += 2 * Math.PI; } return d; }
    function has(arr, x) { return arr.indexOf(x) >= 0; }
    function fmt(s) { var a = arguments; return s.replace(/%(\d)/g, function (m, i) { return a[+i]; }); }

    // a small seeded random source, so a test night replays the same
    function Rng(seed) { this.s = (seed >>> 0) || 1; }
    Rng.prototype.randf = function () {
        var t = this.s += 0x6D2B79F5;
        t = Math.imul(t ^ t >>> 15, t | 1);
        t ^= t + Math.imul(t ^ t >>> 7, t | 61);
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
    Rng.prototype.range = function (a, b) { return a + (b - a) * this.randf(); };
    Rng.prototype.randi = function (n) { return Math.floor(this.randf() * n); };

    // ------------------------------------------------------------------ the tree (tree.gd)
    var Tree = {
        start: function (lead) { return D.TREE[lead].s3[0]; },
        star: function (lead, id) {
            var t = D.TREE[lead];
            if (has(t.s3, id)) { return 3; }
            if (has(t.s4, id)) { return 4; }
            return Tree.duoOf(lead, id) ? 6 : 5;
        },
        isBig: function (lead, id) { return !!(Tree.recipeOf(lead, id) || Tree.duoOf(lead, id)); },
        recipeOf: function (lead, hm) {
            var r = D.TREE[lead].hm.filter(function (x) { return x[2] === hm; })[0];
            return r ? [r[0], r[1]] : null;
        },
        recipeWith: function (lead, id) { return D.TREE[lead].hm.filter(function (x) { return x[0] === id || x[1] === id; })[0] || null; },
        duoOf: function (lead, id) { return D.TREE[lead].duo.filter(function (x) { return x[3] === id; })[0] || null; },
        duoFor: function (lead, hm) { return D.TREE[lead].duo.filter(function (x) { return x[0] === hm; })[0] || null; },
        name: function (id) { return D.SKILL_NAMES[id] || id; },
        ready: function (lead, held) {
            var out = [];
            D.TREE[lead].hm.forEach(function (r) {
                if ((held[r[0]] || 0) < MAX_LV || (held[r[1]] || 0) < MAX_LV || held[r[2]] !== undefined) { return; }
                var d = Tree.duoFor(lead, r[2]);
                if (d && held[d[3]] !== undefined) { return; }
                out.push(r[2]);
            });
            return out;
        },
        lockedSkills: function (lead, locked) {
            var out = [];
            locked.forEach(function (h) { var r = Tree.recipeOf(lead, h); if (r) { out = out.concat(r); } });
            return out;
        },
        lockedPaths: function (lead, opened) {
            return D.TREE[lead].hm.filter(function (r) { return D.LOCKS[r[2]] && !has(opened, r[2]); }).map(function (r) { return r[2]; });
        }
    };
    CQ.NightTree = Tree;

    // ------------------------------------------------------------------ crew lines (Enetia's own where Sonnet's named places)
    var DAWN_LINES = {
        nero: 'See? Stand still long enough and trouble gets bored.',
        charlotte: 'I hit everything! Mostly on purpose!',
        aria: 'Shh... the canals are asleep. We did good.',
        mara: 'Best crowd I ever had. Same time tomorrow?',
        zephir: "I'd rewind this whole night just to sleep through it.",
        laura: "Log closed. Zero echoes left running. You're welcome, Enetia.",
        wilhelm: "Is it over? Can I put the boat down now?"
    };
    var NAP_LINES = {
        nero: 'Five more minutes. The echoes can wait.',
        charlotte: "I'm not tired, my spells are tired.",
        aria: 'Just resting my eyes... keep it down, everyone.',
        mara: "That wasn't a fall, that was a dramatic pause.",
        zephir: "Rewind's used up. So am I.",
        laura: "Rebooting. Don't touch anything while I'm offline.",
        wilhelm: "I'll just lie here. The cobbles are cool."
    };
    var NAMES = Object.assign({ wilhelm: 'Wilhelm' }, D.CREW_NAMES);
    var COLS = Object.assign({ wilhelm: [0.85, 0.55, 0.45] }, D.COLS);
    var LEADS = ['nero', 'charlotte', 'aria', 'mara', 'zephir', 'laura'];
    var PARTNERS = ['nero', 'charlotte', 'aria', 'mara', 'zephir', 'wilhelm', 'lucene', 'nadir', 'asha'];

    // ------------------------------------------------------------------ the bosses of the Drop
    // The Undertow (Episode 3, Enetia): the water forgets which way is down. Every attack shows first and can be
    // stepped out of: a TIDE RING (a band rolls out from it; stand inside it or outside the band), the PULL (it drags
    // the lead in, then snaps shut where it stands), and a WAVE LANE (a marked lane, then the wave; it sits dazed
    // after, open to hits). At half breath it cracks: double rings, three lanes in a fan, a faster beat.
    var BOSSES = {
        undertow: {
            name: 'the Undertow', hp: 1200.0,
            line: "The canals rise and forget which way is down. The Undertow walks on.",
            crack: 'The Undertow splits in two currents. Everything comes faster.',
            down: 'The Undertow sinks back into the canals. Enetia breathes out.',
            bow: 'The tide turns. The Undertow slides back under the bridges.',
            bow2: 'Cracked and sulking, the Undertow slides back under the bridges.'
        }
    };
    CQ.NightBosses = BOSSES;

    //==================================================================================================================
    // THE STAGE: walls and water read from an MV map (or from a plain grid in tests).
    // grid: one char per tile: '.' floor, '#' solid, '~' water. Tiles are 48 map px = 72 ConQuest units.
    //==================================================================================================================
    function Stage(w, h, grid, opts) {
        opts = opts || {};
        this.w = w; this.h = h; this.grid = grid;   // array of strings
        this.tile = 48 / K;
        this.bounds = { x: 0, y: 0, w: w * this.tile, h: h * this.tile };
        this.lamps = (opts.lamps || []).map(function (t) { return this.tileCentre(t[0], t[1]); }, this);
        this.start = opts.start ? this.tileCentre(opts.start[0], opts.start[1]) : this.findOpen();
    }
    Stage.prototype.tileCentre = function (tx, ty) { return v((tx + 0.5) * this.tile, (ty + 0.5) * this.tile); };
    Stage.prototype.at = function (tx, ty) {
        if (tx < 0 || ty < 0 || tx >= this.w || ty >= this.h) { return '#'; }
        return this.grid[ty].charAt(tx);
    };
    Stage.prototype.cell = function (p) { return this.at(Math.floor(p.x / this.tile), Math.floor(p.y / this.tile)); };
    Stage.prototype.inSolid = function (p) { return this.cell(p) === '#'; };
    Stage.prototype.inWater = function (p) { return this.cell(p) === '~'; };
    Stage.prototype.blocked = function (c, wet) { return c === '#' || (wet && c === '~'); };
    // Push a point (with a radius) out of solid tiles (and water when wet), and inside the map.
    Stage.prototype.push = function (p, pad, wet) {
        var T = this.tile, r = Math.max(pad || 0, 1);
        var x = clamp(p.x, r, this.bounds.w - r), y = clamp(p.y, r, this.bounds.h - r);
        for (var it = 0; it < 3; it++) {
            var moved = false;
            var tx0 = Math.floor((x - r) / T), tx1 = Math.floor((x + r) / T);
            var ty0 = Math.floor((y - r) / T), ty1 = Math.floor((y + r) / T);
            for (var ty = ty0; ty <= ty1; ty++) {
                for (var tx = tx0; tx <= tx1; tx++) {
                    if (!this.blocked(this.at(tx, ty), wet)) { continue; }
                    var cx = clamp(x, tx * T, tx * T + T), cy = clamp(y, ty * T, ty * T + T);
                    var dx = x - cx, dy = y - cy, d = Math.sqrt(dx * dx + dy * dy);
                    if (d >= r) { continue; }
                    if (d < 1e-4) {   // the centre is inside the tile: leave by the nearest open side
                        var best = null, bd = 1e9;
                        var cands = [[tx * T - r, y, -1, 0], [tx * T + T + r, y, 1, 0], [x, ty * T - r, 0, -1], [x, ty * T + T + r, 0, 1]];
                        for (var i = 0; i < 4; i++) {
                            var c = cands[i];
                            if (this.blocked(this.at(tx + c[2], ty + c[3]), wet)) { continue; }
                            var dd = Math.abs(c[0] - x) + Math.abs(c[1] - y);
                            if (dd < bd) { bd = dd; best = c; }
                        }
                        if (!best) { best = cands[0]; }
                        x = best[0]; y = best[1];
                    } else {
                        x = cx + dx / d * r; y = cy + dy / d * r;
                    }
                    moved = true;
                }
            }
            if (!moved) { break; }
        }
        // still stuck (a closed pocket): step to the nearest open tile centre
        if (this.blocked(this.cell(v(x, y)), wet)) {
            var o = this.nearestOpen(v(x, y), wet);
            if (o) { x = o.x; y = o.y; }
        }
        return v(x, y);
    };
    Stage.prototype.nearestOpen = function (p, wet) {
        var tx = Math.floor(p.x / this.tile), ty = Math.floor(p.y / this.tile);
        for (var rr = 1; rr < 12; rr++) {
            for (var dy = -rr; dy <= rr; dy++) {
                for (var dx = -rr; dx <= rr; dx++) {
                    if (Math.max(Math.abs(dx), Math.abs(dy)) !== rr) { continue; }
                    if (!this.blocked(this.at(tx + dx, ty + dy), wet)) { return this.tileCentre(tx + dx, ty + dy); }
                }
            }
        }
        return null;
    };
    Stage.prototype.findOpen = function () {
        var c = this.tileCentre(Math.floor(this.w / 2), Math.floor(this.h / 2));
        return this.blocked(this.cell(c), true) ? (this.nearestOpen(c, true) || c) : c;
    };
    // Build a stage from the MV map that is loaded now ($gameMap / $dataMap).
    Stage.fromGameMap = function (cfg) {
        cfg = cfg || {};
        var regions = cfg.regions || {};
        var w = $gameMap.width(), h = $gameMap.height(), rows = [];
        for (var y = 0; y < h; y++) {
            var row = '';
            for (var x = 0; x < w; x++) {
                var rg = String($gameMap.regionId(x, y));
                var c;
                if (regions[rg]) {
                    c = { solid: '#', water: '~', floor: '.' }[regions[rg]] || '.';
                } else {
                    var walk = $gameMap.isPassable(x, y, 2) || $gameMap.isPassable(x, y, 4) || $gameMap.isPassable(x, y, 6) || $gameMap.isPassable(x, y, 8);
                    if (walk) { c = '.'; } else if ($gameMap.isBoatPassable(x, y) || $gameMap.isShipPassable(x, y)) { c = '~'; } else { c = '#'; }
                }
                row += c;
            }
            rows.push(row);
        }
        var lamps = (cfg.lamps || []).slice();
        $gameMap.events().forEach(function (ev) {   // events whose note or name says lamp light the night and lure moths
            var data = ev.event();
            if (/<night\s*lamp>/i.test(data.note || '') || /lamp|lantern/i.test(data.name || '')) { lamps.push([ev.x, ev.y]); }
        });
        return new Stage(w, h, rows, { lamps: lamps, start: cfg.start || [$gamePlayer.x, $gamePlayer.y] });
    };
    CQ.NightStage = Stage;

    //==================================================================================================================
    // THE NIGHT: rules only (no drawing), so tests can play whole nights without a screen.
    //==================================================================================================================
    function Night(opts) {
        opts = opts || {};
        this.stage = opts.stage;
        this.leadId = has(LEADS, opts.lead) ? opts.lead : 'nero';
        this.partnerId = has(PARTNERS, opts.partner) && opts.partner !== this.leadId ? opts.partner
            : PARTNERS[(PARTNERS.indexOf(this.leadId) + 1) % PARTNERS.length];
        this.diff = D.DIFF[opts.diff] ? opts.diff : 'normal';
        this.bossId = BOSSES[opts.boss] ? opts.boss : 'undertow';
        this.localKind = opts.local === undefined ? 'gulper' : opts.local;
        this.auto = !!opts.auto;
        this.noNap = !!opts.noNap;
        this.rng = new Rng(opts.seed || ((Math.random() * 1e9) | 0));
        this.lockedPaths = opts.lockedPaths || [];
        // A stage's own tuning (its streets may be narrower than ConQuest's open meadow): crowd size and how many at once.
        this.tune = { spawn: 1, cap: 1 };
        if (opts.tune) { Object.keys(opts.tune).forEach(function (k) { this.tune[k] = +opts.tune[k]; }, this); }
        this.input = { dir: v(0, 0), hush: false };
        this.listeners = {};
        this.start();
    }
    CQ.Night = CQ.Night || {};
    CQ.Night.Rules = Night;

    Night.prototype.emit = function (name, a, b) { var f = this.listeners[name]; if (f) { f(a, b); } };

    Night.prototype.start = function () {
        var d = D.DIFF[this.diff];
        var hp = d.hp + (this.leadId === 'mara' ? 20 : 0);
        var c = this.stage.start;
        this.phase = 'play';
        this.songT = 0; this.playT = 0; this.partI = -1;
        this.cam = v(c.x, c.y);
        this.lead = { p: v(c.x, c.y), v: v(0, 0), hp: hp, max: hp, face: 0, still: 0, cd: 0.3, step: 0, hurt: 0 };
        this.partner = { p: this.stage.push(add(c, v(-70, 20)), 14, true), face: 0, cd: 0.6, step: 0 };
        this.echoes = []; this.shots = []; this.notes = []; this.drops = []; this.fx = []; this.hz = [];
        this.burns = []; this.gardens = []; this.under = [];
        this.vol = 20; this.hushing = false; this.spawnAcc = 0; this.waveBank = 0; this.waveT = 4; this.eliteT = 0;
        this.bossIn = false; this.bossDone = false; this.bossBeaten = false;
        this.xp = 0; this.level = 1; this.score = 0; this.hushed = 0; this.flasks = 0; this.beans = 0;
        this.bondLead = 0; this.bondPartner = 0; this.bonds = 0; this.bondRang = false;
        this.taken = {}; this.hand = []; this.held = ''; this.pendingLevels = 0; this.lvlWait = 0;
        this.rewound = false; this.shockT = 0; this.overheatT = 0; this.firewallT = 0; this.shieldT = 0; this.fastT = 0;
        this.dmgMul = 1; this.rateMul = 1; this.extra = 0; this.reach = 1; this.speed = 330; this.magnet = 110 + (this.leadId === 'nero' ? 60 : 0);
        this.volGain = 1; this.partnerMul = 1; this.noteMul = 1; this.bass = 0; this.lullaby = false;
        this.metronome = 0; this.atkN = 0; this.feedback = 0; this.ovation = 0; this.afterparty = 0; this.roadie = 0;
        this.skills = {}; this.skills[Tree.start(this.leadId)] = 1;
        this.skillCd = {}; this.combined = []; this.duoDone = false; this.harmonies = 0;
        this.lines = {}; this.lineN = 0; this.kb = v(0, 0); this.kbT = 0;
        this.crowdRoom = 0; this.eid = 0; this.lineS = ''; this.lineT = 0;
        this.hurtBy = {}; this.dawnReached = false; this.endInfo = null;
        this.say('Laura: Overture. Keep it quiet and they\'ll come slow.', 3.0);
    };

    // ------------------------------------------------------------------ helpers
    Night.prototype.say = function (s, dur) { this.lineS = s; this.lineT = dur; this.emit('say', s); };
    Night.prototype.word = function (p, s, col) { this.fx.push({ p: p, s: s, t: 0, dur: 1.1, col: col }); };
    Night.prototype.view = function () { return { x: this.cam.x - VIEW_W / 2, y: this.cam.y - VIEW_H / 2, w: VIEW_W, h: VIEW_H }; };
    Night.prototype.inView = function (p, grow) {
        var r = this.view(); grow = grow || 0;
        return p.x >= r.x - grow && p.x <= r.x + r.w + grow && p.y >= r.y - grow && p.y <= r.y + r.h + grow;
    };
    Night.prototype.part = function () {
        var i = 0;
        for (var k = 0; k < D.PARTS.length; k++) { if (this.songT >= D.PARTS[k][1]) { i = k; } }
        return i;
    };
    Night.prototype.toughen = function () {
        var d = D.DIFF[this.diff], bend = d.bend || 0, t = Math.min(this.songT, DAWN_AT);
        return 1 + t / (d.grow || 70) + (bend > 0 ? Math.pow(t / bend, 2) : 0);
    };
    Night.prototype.easeMul = function () { return this.diff === 'easy' && this.songT < WARMUP ? 0.4 : 1.0; };
    Night.prototype.noise = function (n) { this.vol = clamp(this.vol + n * this.volGain, 0, 100); };
    Night.prototype.push = function (p, pad, wet) { return this.stage.push(p, pad, wet === undefined ? true : wet); };
    Night.prototype.feedbackMul = function () {
        return this.feedback <= 0 ? 1 : 1 + 0.08 * this.feedback * Math.floor(Math.max(this.vol - 40, 0) / 20);
    };
    Night.prototype.lanterns = function () { return this.stage.lamps; };

    // ------------------------------------------------------------------ one step
    Night.prototype.tick = function (dt) {
        if (this.phase !== 'play') { return; }
        this.songT += dt; this.playT += dt;
        this.lineT = Math.max(this.lineT - dt, 0);
        var p = this.part();
        if (p !== this.partI) { this.partI = p; this.emit('part', p); }
        if (p === 2 && !this.bossIn && !this.bossDone) { this.bossWalksOn(); }
        if (this.songT >= NIGHT) { this.end(true); return; }
        this.moveLead(dt);
        this.movePartner(dt);
        this.cam = lerp(this.cam, this.lead.p, Math.min(dt * 5, 1));
        var b = this.stage.bounds;
        this.cam.x = b.w <= VIEW_W ? b.w / 2 : clamp(this.cam.x, VIEW_W / 2, b.w - VIEW_W / 2);
        this.cam.y = b.h <= VIEW_H ? b.h / 2 : clamp(this.cam.y, VIEW_H / 2, b.h - VIEW_H / 2);
        this.hushing = this.hushInput();
        var d = D.DIFF[this.diff];
        var fall = 3.0;
        if (this.hushing) {
            fall = 24.0;
            if (this.lullaby) { this.lead.hp = Math.min(this.lead.hp + 5 * dt, this.lead.max); }
        }
        this.vol = clamp(this.vol - fall * dt, 0, 100);
        if (!this.hushing && this.songT < DAWN_AT) {
            this.leadAttack(dt);
            this.partnerAttack(dt);
        }
        if (this.bass > 0) {
            this.shockT += dt;
            if (this.shockT > 6 - this.bass) { this.shockT = 0; this.ring(this.lead.p, 190 + 30 * this.bass, 22 * this.dmgMul, LILAC); }
        }
        if (this.songT < DAWN_AT) { this.spawn(dt, d); }
        this.moveEchoes(dt, d);
        this.foesTick(dt);
        this.bossTick(dt);
        this.localsTick(dt);
        this.hazardTick(dt);
        this.moveShots(dt);
        this.groundEffects(dt);
        this.moveNotes(dt);
        this.moveDrops(dt);
        for (var i = 0; i < this.fx.length; i++) { this.fx[i].t += dt; }
        this.fx = this.fx.filter(function (f) { return f.t < f.dur; });
        this.lvlWait = Math.max(this.lvlWait - dt, 0);
        if (this.combined.length > (this._combinedSeen || 0)) {
            this.harmonies += Math.max(Math.floor((this.combined.length - (this._combinedSeen || 0)) / 2), 1);
            this._combinedSeen = this.combined.length;
        }
        if (this.pendingLevels > 0 && this.phase === 'play' && this.lvlWait <= 0) { this.deal(); }
        if (this.lead.hp <= 0 && this.noNap) { this.lead.hp = 1; }
        if (this.lead.hp <= 0) {
            if (this.leadId === 'zephir' && !this.rewound) {
                this.rewound = true;
                this.lead.hp = this.lead.max * 0.5;
                var lp = this.lead.p;
                this.echoes.forEach(function (e) { if (dist(e.p, lp) < 320 && e.k !== 'boss') { e.gone = true; } });
                this.ring(lp, 320, 0, COLS.zephir);
                this.say('Zephir: Rewind. That never happened.', 2.5);
            } else {
                this.end(false);
            }
        }
        if (this.auto && this.bondLead >= 1 && this.bondPartner >= 1) { this.bond(); }
    };

    Night.prototype.hushInput = function () {
        if (this.auto) { return this.vol > 85 || (this.hushing && this.vol > 55); }
        return !!this.input.hush;
    };

    // ------------------------------------------------------------------ the crew moves
    Night.prototype.face = function (vv) {   // walk sheet rows: down, left, right, up
        if (Math.abs(vv.x) > Math.abs(vv.y)) { return vv.x < 0 ? 1 : 2; }
        return vv.y < 0 ? 3 : 0;
    };
    Night.prototype.moveLead = function (dt) {
        var dir = this.auto ? this.autoDir() : this.input.dir;
        if (len(dir) > 1) { dir = norm(dir); }
        var L = this.lead;
        L.v = mul(dir, this.speed * (this.fastT > 0 ? 1.45 : 1));
        L.p = this.push(add(L.p, mul(L.v, dt)), 18, true);
        var moving = len(L.v) > 20;
        L.still = moving ? 0 : L.still + dt;
        if (moving) { L.step += dt; L.face = this.face(L.v); }
        if (this.leadId === 'aria' && moving) { L.hp = Math.min(L.hp + 1.5 * dt, L.max); }
        L.hurt = Math.max(L.hurt - dt, 0);
    };
    Night.prototype.movePartner = function (dt) {
        var L = this.lead, P = this.partner;
        var target = L.face !== 1 ? add(L.p, v(-86, 18)) : add(L.p, v(86, 18));
        if (this.roadie > 0) { target = this.roadieTarget(target); }
        var to = sub(target, P.p);
        if (len(to) > 8) {
            var vv = mul(to, Math.min(dt * 4, 1));
            P.p = this.push(add(P.p, vv), 14, true);
            P.step += dt;
            P.face = this.face(mul(vv, 1 / Math.max(dt, 0.001)));
        } else {
            P.face = L.face;
        }
        if (dist(P.p, L.p) > 700) { P.p = this.push(add(L.p, v(-60, 10)), 14, true); }   // left behind a wall: catch up
    };
    Night.prototype.roadieTarget = function (home) {
        var best = home, bd = 520, L = this.lead, P = this.partner, mag = this.magnet;
        this.notes.forEach(function (n) {
            if (n.fly) { return; }
            var dl = dist(n.p, L.p);
            if (dl < mag || dl > 520) { return; }
            var dp = dist(n.p, P.p);
            if (dp < 70) { n.fly = true; return; }
            if (dp < bd) { bd = dp; best = n.p; }
        });
        return best;
    };

    // Auto (tests and the "watch" mode): steps out of tells, keeps away from the crowd, presses the boss, gets notes.
    Night.prototype.autoDir = function () { return this.steer(this.autoWant()); };
    // Walls and canals: Auto turns the way it wants into the nearest way that is open, and leans away from dead ends.
    Night.prototype.steer = function (want) {
        var l = len(want);
        if (l < 0.001) { return want; }
        var w = mul(want, 1 / l), L = this.lead, st = this.stage, best = w, bs = -1e9;
        for (var i = 0; i < 16; i++) {
            var d = fromAngle(Math.PI * 2 * i / 16), s = d.x * w.x + d.y * w.y, open = 0;
            for (var k = 1; k <= 4; k++) {
                if (st.blocked(st.cell(add(L.p, mul(d, 45 * k))), true)) { break; }
                open++;
            }
            s += open * 0.22 - (open === 0 ? 3 : 0);
            if (s > bs) { bs = s; best = d; }
        }
        return mul(best, Math.min(l, 1));
    };
    Night.prototype.autoWant = function () {
        var L = this.lead, push = this.hazardPush(), self = this;
        var boss = null;
        if (this.bossIn && len(push) < 0.0005 && L.hp > L.max * 0.45) {
            this.echoes.forEach(function (e) { if (e.k === 'boss' && !e.gone) { boss = e; } });
        }
        var hold = boss ? 200 : 0;
        this.echoes.forEach(function (e) {
            var dd = sub(L.p, e.p), l = len(dd);
            if (l < 0.1) { return; }
            if (hold > 0 && e.k !== 'elite') {
                if (e.k === 'boss') { if (l < hold - 30) { push = add(push, mul(dd, 3 / (l * l))); } } else if (l < 120) { push = add(push, mul(dd, 1 / (l * l))); }
            } else if (l < 260) {
                push = add(push, mul(dd, (e.k === 'boss' || e.k === 'elite' ? 3 : 1) / (l * l)));
            }
        });
        this.under.forEach(function (u) {   // a gulper's ring
            if (u.tel >= 0) { var dd = sub(L.p, u.e.p), l = len(dd); if (l < GULP.r + 40 && l > 0.1) { push = add(push, mul(dd, 6 / (l * l))); } }
        });
        var centre = mul(sub(v(this.stage.bounds.w / 2, this.stage.bounds.h / 2), L.p), 1 / 2600);
        if (boss) {
            var to = sub(boss.p, L.p);
            var want = len(to) > hold + 20 ? norm(to) : v(0, 0);
            if (len(push) > 0.0005) { return norm(add(add(norm(push), mul(want, 1.2)), centre)); }
            return want;
        }
        if (len(push) > 0.0005) { return norm(add(norm(push), centre)); }
        var best = null, bd = 99999;
        this.notes.forEach(function (n) { var dd = dist(n.p, L.p); if (dd < bd) { bd = dd; best = n.p; } });
        if (best && bd < 600) { return mul(norm(sub(best, L.p)), 0.7); }
        return v(0, 0);
    };

    // ------------------------------------------------------------------ attacks
    Night.prototype.nearest = function (from, rngMax, skip) {
        var best = null, bd = rngMax || 900;
        for (var i = 0; i < this.echoes.length; i++) {
            var e = this.echoes[i];
            if (e.gone || e === skip) { continue; }
            var d = dist(from, e.p);
            if (d < bd) { bd = d; best = e; }
        }
        return best;
    };
    Night.prototype.leadAttack = function (dt) {
        var L = this.lead, self = this;
        L.cd -= dt * this.rateMul;
        if (this.leadId === 'charlotte') {
            this.overheatT += dt;
            if (this.overheatT > 9) {
                this.overheatT = 0;
                this.ring(L.p, 270 * this.reach, 40 * this.dmgMul, [1.0, 0.5, 0.2]);
                this.noise(6);
                this.say('Charlotte: Overheat! Everybody duck!', 1.6);
            }
        }
        var m = this.dmgMul;
        if (this.leadId === 'nero' && L.still > 0.5) { m *= 1.7; }
        if (this.leadId === 'mara') {
            var crowd = 0;
            this.echoes.forEach(function (e) { if (dist(e.p, L.p) < 240) { crowd++; } });
            m *= Math.min(1 + 0.04 * crowd, 1.6);
        }
        m *= this.feedbackMul();
        Object.keys(this.skills).forEach(function (id) {
            self.skillCd[id] = (self.skillCd[id] === undefined ? 0.2 : self.skillCd[id]) - dt * self.rateMul;
            if (self.skillCd[id] > 0) { return; }
            var lv = self.skills[id], pl = D.PLAY[id];
            var beat = self.metronome > 0 && self.atkN % 4 === 3;
            if (self.fireSkill(id, lv, m * (beat ? 2 : 1))) {
                self.atkN++;
                if (beat) { self.fx.push({ p: L.p, r: 90, t: 0, dur: 0.3, col: GOLD }); }
                self.skillCd[id] = pl.cd * (1 - 0.07 * (lv - 1));
                self.noise(1.1 * (pl.loud || 1));
                self.emit('skill', id, beat);
            } else {
                self.skillCd[id] = 0.1;
            }
        });
    };

    Night.prototype.crowdSpot = function (rr) {
        var L = this.lead, near = this.echoes.filter(function (e) { return !e.gone && dist(e.p, L.p) < 700; });
        if (!near.length) { return null; }
        near.sort(function (a, b) { return dist(a.p, L.p) - dist(b.p, L.p); });
        var best = near[0].p, bn = -1;
        for (var i = 0; i < Math.min(near.length, 14); i++) {
            var c = 0;
            for (var j = 0; j < near.length; j++) { if (dist(near[j].p, near[i].p) < rr) { c++; } }
            if (c > bn) { bn = c; best = near[i].p; }
        }
        return best;
    };
    Night.prototype.burstSpot = function () {
        var best = null, bd = 99999, L = this.lead;
        this.echoes.forEach(function (e) {
            if (e.gone) { return; }
            var d = dist(e.p, L.p);
            if (d > 650) { return; }
            var s = Math.abs(d - 260);
            if (s < bd) { bd = s; best = e.p; }
        });
        return best;
    };

    // Plays one skill card the ConQuest way (tree.gd PLAY). Returns false when it had nothing to aim at.
    Night.prototype.fireSkill = function (id, lv, m) {
        var pl = D.PLAY[id], L = this.lead, self = this;
        var dmg = pl.dmg * m * (1 + 0.3 * (lv - 1));
        var n = 1 + this.extra + (lv >= 3 ? 1 : 0) + (lv >= 5 ? 1 : 0);
        var col = COLS[this.leadId];
        var r = (pl.r || 100) * this.reach;
        var tgt, at, i, a;
        switch (pl.how) {
            case 'knives': case 'bolt': case 'knock': case 'stall':
                tgt = this.nearest(L.p, 720 * this.reach);
                if (!tgt) { return false; }
                if (pl.how !== 'knives') { n = 1 + this.extra + (lv >= 5 ? 1 : 0); }
                for (i = 0; i < n; i++) {
                    a = angle(sub(tgt.p, L.p)) + (i - (n - 1) / 2) * 0.18;
                    var sh = this.shot(L.p, a, pl.spd || 900, dmg, pl.how === 'knives' ? 7 : 9, pl.pierce || 0, pl.bounce || 0, 'lead', col);
                    ['mark', 'burn', 'push', 'stop'].forEach(function (k) { if (pl[k] !== undefined) { sh[k] = pl[k]; } });
                    this.shots.push(sh);
                }
                break;
            case 'diag':
                tgt = this.nearest(L.p, 720 * this.reach);
                if (!tgt) { return false; }
                var a0 = angle(sub(tgt.p, L.p));
                for (i = 0; i < 4 + this.extra; i++) {
                    a = a0 + Math.PI * 2 * i / (4 + this.extra);
                    var sd = this.shot(L.p, a, 760, dmg, 9, lv < 3 ? 0 : 1, 0, 'lead', col);
                    sd.heal = pl.heal;
                    this.shots.push(sd);
                }
                break;
            case 'burst': case 'garden':
                at = r >= 150 ? this.crowdSpot(r) : this.burstSpot();
                if (!at) { return false; }
                if (pl.how === 'garden') { this.gardens.push({ p: at, r: r, t: pl.stay }); }
                this.ring(at, r, dmg, col);
                if (pl.centre) {
                    var c = this.nearest(at, r);
                    if (c) { this.hurt(c, pl.centre * m * (1 + 0.3 * (lv - 1)), 'lead', at); }
                }
                if (pl.burn) { this.burns.push({ p: at, r: r * 0.7, t: pl.burn, dps: dmg * 0.35 }); }
                if (pl.stop) {
                    this.echoes.forEach(function (e) { if (dist(e.p, at) < r + e.r) { e.stop = pl.stop * (e.k === 'elite' || e.k === 'boss' ? 0.4 : 1); } });
                }
                break;
            case 'jab':
                tgt = this.nearest(L.p, r + 70 * this.reach);
                if (!tgt) { return false; }
                at = add(L.p, limit(sub(tgt.p, L.p), r * 0.5));
                this.ring(at, r, dmg, col);
                if (pl.hop) { L.p = this.push(add(L.p, mul(norm(sub(L.p, tgt.p)), pl.hop)), 18, true); }
                break;
            case 'dash':
                tgt = this.nearest(L.p, 270 * this.reach);
                if (!tgt) { return false; }
                L.p = this.push(lerp(L.p, tgt.p, 0.6), 18, true);
                this.ring(tgt.p, r, dmg, col);
                this.echoes.forEach(function (e) {
                    if (has(PUSHABLE, e.k) && dist(e.p, tgt.p) < r + 40) { e.p = self.push(add(e.p, mul(norm(sub(e.p, L.p)), 60)), 4, e.k !== 'eel'); }
                });
                break;
            case 'beam':
                tgt = this.nearest(L.p, 900);
                if (!tgt) { return false; }
                var dir = len(L.v) > 20 ? norm(L.v) : norm(sub(tgt.p, L.p));
                var w = pl.w * this.reach, from = v(L.p.x, L.p.y), to = add(L.p, mul(dir, 900));
                this.echoes.forEach(function (e) {
                    if (e.gone) { return; }
                    if (dist(closestOnSeg(e.p, from, to), e.p) < w + e.r) {
                        self.hurt(e, dmg, 'lead', from);
                        if (has(PUSHABLE, e.k)) {
                            var side = Math.sign(cross(dir, sub(e.p, from)));
                            e.p = self.push(add(e.p, mul(ortho(dir), side * -80)), 4, e.k !== 'eel');
                        }
                    }
                });
                this.fx.push({ p: from, to: to, w: w, t: 0, dur: 0.4, col: col });
                var end = from;
                for (i = 0; i < 11; i++) {   // she charges along it until a wall or the water stops her
                    var nxt = add(from, mul(dir, 24 * i));
                    if (this.stage.inSolid(nxt) || this.stage.inWater(nxt)) { break; }
                    end = nxt;
                }
                L.p = this.push(end, 18, true);
                break;
            case 'blink':
                at = this.crowdSpot(520);
                if (!at) { return false; }
                this.fx.push({ p: L.p, r: 60, t: 0, dur: 0.3, col: col });
                L.p = this.push(add(at, v(0, -30)), 18, true);
                this.ring(L.p, r, dmg, col);
                break;
            case 'listen':
                var any = false;
                this.echoes.forEach(function (e) {
                    if (dist(e.p, L.p) < r + e.r) { any = true; e.stop = pl.stop * (e.k === 'elite' || e.k === 'boss' ? 0.4 : 1); }
                });
                if (!any) { return false; }
                this.ring(L.p, r, dmg, col);
                break;
            case 'hug':
                this.ring(L.p, r, dmg, col);
                this.echoes.forEach(function (e) {
                    if (has(PUSHABLE, e.k) && dist(e.p, L.p) < r + e.r) { e.p = self.push(add(e.p, mul(norm(sub(e.p, L.p)), 70)), 4, e.k !== 'eel'); }
                });
                break;
            case 'mend':
                if (L.hp >= L.max && this.shieldT > 0) { return false; }
                break;
            case 'hurry':
                break;
            case 'ping': case 'scan': case 'root':
                if (!this.fireLaura(pl, dmg, n, r, col, lv)) { return false; }
                break;
        }
        if (pl.heal && pl.how !== 'diag') { L.hp = Math.min(L.hp + pl.heal * (1 + 0.2 * (lv - 1)), L.max); }
        if (pl.shield) { this.shieldT = Math.max(this.shieldT, pl.shield); }
        if (pl.fast) { this.fastT = Math.max(this.fastT, pl.fast); }
        return true;
    };

    // Laura: Cursor Ping marks and homes; Audit scans a line that marks and slows; Root Access turns a crowd on itself.
    Night.prototype.fireLaura = function (pl, dmg, n, r, col, lv) {
        var L = this.lead, self = this, tgt, i;
        switch (pl.how) {
            case 'ping':
                tgt = this.nearest(L.p, 720 * this.reach);
                if (!tgt) { return false; }
                tgt.ping = this.songT + pl.ping;
                tgt.marked = true;
                this.fx.push({ p: tgt.p, r: 36, t: 0, dur: 0.35, col: col });
                for (i = 0; i < n; i++) {
                    var a = angle(sub(tgt.p, L.p)) + (i - (n - 1) / 2) * 0.5;
                    var sh = this.shot(L.p, a, pl.spd, dmg, 7, 0, 0, 'lead', col);
                    sh.home = true;
                    this.shots.push(sh);
                }
                break;
            case 'scan':
                tgt = this.nearest(L.p, 760 * this.reach);
                if (!tgt) { return false; }
                var dir = norm(sub(tgt.p, L.p)), w = pl.w * this.reach, to = add(L.p, mul(dir, pl.len * this.reach));
                this.echoes.forEach(function (e) {
                    if (e.gone) { return; }
                    if (dist(closestOnSeg(e.p, L.p, to), e.p) < w + e.r) {
                        e.ping = self.songT + pl.ping;
                        e.slow = self.songT + pl.slow * (e.k === 'elite' || e.k === 'boss' ? 0.5 : 1);
                        self.hurt(e, dmg, 'lead', L.p);
                    }
                });
                this.fx.push({ p: v(L.p.x, L.p.y), to: to, w: w * 0.5, t: 0, dur: 0.5, col: col });
                break;
            case 'root':
                var at = this.crowdSpot(r);
                if (!at) { return false; }
                this.ring(at, r, dmg, col);
                var dur = pl.root + 0.25 * (lv - 1);
                this.echoes.forEach(function (e) {
                    if (e.gone || dist(e.p, at) > r + e.r) { return; }
                    if (e.k === 'elite' || e.k === 'boss') { e.stop = dur * 0.4; } else { e.root = self.songT + dur; e.ping = self.songT + dur; }
                });
                this.word(add(at, v(0, -r * 0.4)), 'root access', col);
                break;
        }
        return true;
    };
    Night.prototype.rooted = function (e, dt) {
        var best = null, bd = 320, self = this;
        this.echoes.forEach(function (o) {
            if (o === e || o.gone || (o.root || -1) > self.songT) { return; }
            var d = dist(o.p, e.p);
            if (d < bd) { bd = d; best = o; }
        });
        if (!best) { return; }
        if (bd > e.r + best.r + 4) {
            e.p = this.push(add(e.p, mul(norm(sub(best.p, e.p)), e.spd * 1.6 * dt)), 4, e.k !== 'eel');
        } else {
            best.hp -= e.dmg * 2 * dt;
            best.flash = 0.08;
            if (best.hp <= 0) { this.down(best); }
        }
    };

    Night.prototype.partnerAttack = function (dt) {
        var P = this.partner;
        P.cd -= dt * this.rateMul;
        if (P.cd > 0) { return; }
        P.cd = 0.9;
        var tgt = this.nearest(P.p, 650);
        if (!tgt) { P.cd = 0.15; return; }
        var a = angle(sub(tgt.p, P.p));
        var dmg = 7 * this.partnerMul * this.dmgMul * this.feedbackMul();
        var col = COLS[this.partnerId] || [1, 1, 1];
        switch (this.partnerId) {
            case 'charlotte':
                this.shots.push(this.shot(P.p, this.rng.randf() * Math.PI * 2, 520, dmg * 1.6, 15, 2, 0, 'partner', col));
                break;
            case 'mara': case 'wilhelm':   // up close only: a heavy blow (Wilhelm carries things, mostly echoes)
                if (dist(P.p, tgt.p) < 200) { this.ring(tgt.p, 80, dmg * (this.partnerId === 'wilhelm' ? 1.5 : 1.4), col, 'partner'); } else { P.cd = 0.15; return; }
                break;
            default:
                this.shots.push(this.shot(P.p, a, 760, dmg, 8, this.partnerId === 'zephir' ? 1 : 0, this.partnerId === 'nero' ? 1 : 0, 'partner', col));
        }
        this.noise(0.6);
        this.emit('partner');
    };

    Night.prototype.shot = function (p, a, spd, dmg, r, pierce, bounce, from, col) {
        return { p: v(p.x, p.y), v: mul(fromAngle(a), spd), dmg: dmg, r: r * this.reach, life: 1.1 * this.reach,
            pierce: pierce, bounce: bounce, from: from, col: col, hit: [] };
    };
    Night.prototype.ring = function (p, r, dmg, col, from) {
        this.fx.push({ p: v(p.x, p.y), r: r, t: 0, dur: 0.45, col: col });
        if (dmg <= 0) { return; }
        var self = this;
        this.echoes.slice().forEach(function (e) {
            if (!e.gone && dist(e.p, p) < r + e.r) { self.hurt(e, dmg, from || 'lead', p); }
        });
    };

    Night.prototype.moveShots = function (dt) {
        var self = this;
        this.shots.forEach(function (s) {
            if (s.home) { self.home(s, dt); }
            var from = s.p;
            s.p = add(s.p, mul(s.v, dt));
            s.life -= dt;
            if (self.stage.inSolid(s.p)) { s.life = 0; return; }   // walls stop shots; water does not
            // every echo the shot passed through this step, nearest first (a line, not a dot)
            var half = dist(from, s.p) * 0.5, mid = mul(add(from, s.p), 0.5), through = [];
            self.echoes.forEach(function (e) {
                if (e.gone || s.hit.indexOf(e.id) >= 0) { return; }
                var lim = half + s.r + e.r;
                if (dist2(mid, e.p) > lim * lim) { return; }
                var q = closestOnSeg(e.p, from, s.p);
                if (dist(q, e.p) < s.r + e.r) { through.push([dist2(from, q), e, q]); }
            });
            through.sort(function (a, b) { return a[0] - b[0]; });
            for (var i = 0; i < through.length; i++) {
                var e = through[i][1], q = through[i][2];
                s.hit.push(e.id);
                self.hurt(e, s.dmg, s.from, sub(q, mul(norm(s.v), 30)));
                if (s.mark) { e.marked = true; }
                if (s.stop) { e.stop = s.stop * (e.k === 'elite' || e.k === 'boss' ? 0.4 : 1); }
                if (s.push && has(PUSHABLE, e.k)) { e.p = self.push(add(e.p, mul(norm(s.v), s.push)), 4, e.k !== 'eel'); }
                if (s.heal) { self.lead.hp = Math.min(self.lead.hp + s.heal, self.lead.max); }
                if (s.burn && !s.burned) { s.burned = true; self.burns.push({ p: v(e.p.x, e.p.y), r: 60 * self.reach, t: s.burn, dps: s.dmg * 0.35 }); }
                if (s.bounce > 0) {
                    s.bounce--;
                    var nx = self.nearest(q, 500, e);
                    if (nx) { s.p = q; s.v = mul(norm(sub(nx.p, q)), len(s.v)); break; }
                }
                if (s.pierce <= 0) { s.life = 0; break; }
                s.pierce--;
            }
        });
        this.shots = this.shots.filter(function (s) { return s.life > 0 && self.inView(s.p, 120); });
    };
    Night.prototype.home = function (s, dt) {
        var best = null, bd = 460, self = this;
        this.echoes.forEach(function (e) {
            if (e.gone || (e.ping || -1) <= self.songT || s.hit.indexOf(e.id) >= 0) { return; }
            var d = dist(s.p, e.p);
            if (d < bd) { bd = d; best = e; }
        });
        if (best) {
            var sp = len(s.v);
            s.v = mul(norm(lerp(s.v, mul(norm(sub(best.p, s.p)), sp), Math.min(dt * 9, 1))), sp);
        }
    };

    Night.prototype.hurt = function (e, dmg, from, at) {
        var L = this.lead, self = this;
        if (this.leadId === 'zephir' && dist(e.p, L.p) < ZEPHIR_FIELD + e.r) { dmg *= ZEPHIR_BITE; }
        if (e.k === 'crab') {
            if (at && Math.abs(angleTo(sub(at, e.p), sub(L.p, e.p))) < 0.9) { dmg *= 0.5; e.clang = 0.25; }   // the bell takes it
            if (e.ringCd <= 0 && this.songT < DAWN_AT) {   // and it RINGS: echoes around it hurry
                e.ringCd = 4;
                this.fx.push({ p: v(e.p.x, e.p.y), r: 220, t: 0, dur: 0.5, col: [1.0, 0.78, 0.35] });
                this.echoes.forEach(function (o) { if (o !== e && has(['mite', 'moth', 'eel'], o.k) && dist(o.p, e.p) < 220) { o.hurry = 2; } });
                this.emit('sfx', 'crab');
            }
        }
        if (e.k === 'elite') { dmg = this.guard(e, dmg, at); }
        if (e.k === 'boss') { dmg = this.bossHit(e, dmg); }
        if (e.marked && from === 'lead') { e.marked = false; dmg *= 2; }
        e.hp -= dmg;
        e.flash = 0.12;
        var charge = from !== 'bond' ? dmg / Math.sqrt(this.toughen()) : 0;
        if (from === 'lead') { this.bondLead = Math.min(this.bondLead + charge / BOND_LEAD, 1); } else if (from === 'partner') { this.bondPartner = Math.min(this.bondPartner + charge / BOND_PARTNER, 1); }
        if (!this.bondRang && this.bondLead >= 1 && this.bondPartner >= 1) { this.bondRang = true; this.emit('sfx', 'bondReady'); }
        this.emit('hit', e, from);
        if (e.hp <= 0 && !e.gone) { this.down(e); }
    };

    Night.prototype.down = function (e) {
        e.gone = true;
        var info = D.ECHO[e.k] || D.ECHO.mite;
        this.hushed++;
        this.score += info.score;
        var val = info.notes * (1 + this.vol / 100) * this.noteMul;
        var n = val < 3 ? 1 : Math.min(Math.floor(val / 2), 14);
        for (var i = 0; i < n; i++) {
            var np = this.push(add(e.p, v(this.rng.range(-18, 18), this.rng.range(-18, 18))), 6, true);
            this.notes.push({ p: np, val: val / n, t: 0 });
        }
        if (has(SMALL, e.k) && this.rng.randf() < 0.012 + 0.015 * this.afterparty) { this.drops.push({ p: v(e.p.x, e.p.y), kind: 'barley', t: 0 }); }
        if (e.k === 'elite') {
            this.drops.push({ p: this.push(add(e.p, v(20, 0)), 10, true), kind: 'bean', t: 0 });
            this.vol = Math.max(this.vol - 30, 0);
            this.say('The heavy one goes quiet. Volume drops.', 1.8);
            this.ring(e.p, 120, 0, GOLD);
        }
        if (e.k === 'boss') {
            this.bossDone = true; this.bossBeaten = true; this.bossIn = false;
            this.vol = Math.max(this.vol - 40, 0);
            this.ring(e.p, 500, 0, GOLD);
            this.hz = [];
            this.say(BOSSES[this.bossId].down, 3.5);
            this.emit('bossOff', true);
        }
        this.emit('down', e);
    };

    // ------------------------------------------------------------------ the swarm
    Night.prototype.spawn = function (dt, d) {
        var p = this.part(), self = this;
        var base = [2.0, 3.8, this.bossIn ? 0 : 3.4, 7.0, 0][p];
        if (p === 1) { base += (this.songT - 35) / 60 * 2; }
        var m = d.spawn * this.tune.spawn * (0.6 + 1.2 * this.vol / 100);
        var gain = dt * base * m;
        this.spawnAcc += gain * 0.35;
        this.waveBank += gain * 0.65;
        var live = this.echoes.length + this.under.length, cap = Math.round((d.cap || 200) * this.tune.cap);
        while (this.spawnAcc >= 1) {
            this.spawnAcc -= 1;
            if (live >= cap) { continue; }
            live++;
            var k0 = this.pickKind(p);
            this.echoes.push(this.echo(k0, this.edgePoint(k0), d));
        }
        this.waveT -= dt;
        if (this.waveT <= 0 && !this.bossIn) {
            this.waveT = p < 3 ? this.rng.range(5, 7.5) : this.rng.range(4, 6);
            var k = this.pickKind(p);
            var cost = { crab: 2, toad: 2, eel: 1.5, gulper: 2 }[k] || 1;
            var n = Math.min(Math.floor(this.waveBank / cost), k === 'gulper' ? 3 : 14);
            if (n >= 2) {
                this.waveBank -= n * cost;
                var sides = 1, sur = (d.surround || 0.3) * (p === 3 ? 1.6 : 1);
                if (p >= 1 && this.songT > 50 && this.rng.randf() < sur) { sides = this.rng.randf() < 0.6 ? 2 : 3; }
                var a0 = this.rng.randf() * Math.PI * 2;
                if (len(this.lead.v) > 60 && this.rng.randf() < 0.5) { a0 = angle(this.lead.v) + this.rng.range(-0.6, 0.6); }
                for (var sdi = 0; sdi < sides; sdi++) {
                    var dirv = fromAngle(a0 + Math.PI * 2 * sdi / sides);
                    var hw = (VIEW_W + 80) / 2, hh = (VIEW_H + 80) / 2;
                    var at = add(this.cam, mul(dirv, Math.min(hw / Math.max(Math.abs(dirv.x), 0.01), hh / Math.max(Math.abs(dirv.y), 0.01))));
                    var along = ortho(dirv);
                    var mm = Math.floor(n / sides) + (sdi < n % sides ? 1 : 0);
                    for (var i = 0; i < mm; i++) {
                        if (live >= cap) { break; }
                        live++;
                        var off = (i - (mm - 1) / 2) * 70 + this.rng.range(-20, 20);
                        var pos = add(add(at, mul(along, off)), mul(dirv, this.rng.range(0, 90)));
                        this.echoes.push(this.echo(k, this.entry(pos, k), d));
                    }
                }
            }
        }
        if (p >= 1 && this.songT > 55 && p !== 4) {
            this.eliteT += dt;
            if (this.eliteT > (p === 3 ? 16 : 22)) { this.eliteT = 0; this.eliteLine(d); }
        }
    };
    // Where an echo may stand: walkers out of walls and water, swimmers out of walls only.
    Night.prototype.place = function (p, k) { return this.push(p, 4, !(k === 'eel' || k === 'gulper')); };
    // ConQuest's meadow is bigger than the view, so echoes always come in from off screen. An MV map can be smaller: a
    // point past the map's edge would land right next to the lead, so it comes in from the farthest open spot instead
    // (a side street, the far bank), at least MIN_IN away when the map allows.
    var MIN_IN = 640;
    Night.prototype.entry = function (p, k) {
        var b = this.stage.bounds, lp = this.lead.p, wet = !(k === 'eel' || k === 'gulper');
        if (p.x > 8 && p.y > 8 && p.x < b.w - 8 && p.y < b.h - 8) {
            var q = this.place(p, k);
            if (dist(q, lp) >= MIN_IN * 0.8) { return q; }
        }
        var best = null, bd = -1;
        for (var i = 0; i < 10; i++) {
            var c = v(this.rng.range(30, b.w - 30), this.rng.range(30, b.h - 30));
            if (this.stage.blocked(this.stage.cell(c), wet)) { continue; }
            var d = dist(c, lp);
            if (d >= MIN_IN && d < MIN_IN * 2.2) { return c; }
            if (d > bd && d < MIN_IN * 3) { bd = d; best = c; }
        }
        return best ? best : this.place(p, k);
    };
    Night.prototype.pickKind = function (p) {
        var r = this.rng.randf();
        if (this.localKind && p >= 1 && p <= 3 && r < (p === 3 ? 1 / 6 : 1 / 8) && this.localRoom(this.localKind)) { return this.localKind; }
        r = this.rng.randf();
        if (p === 0) { return r < 0.6 ? 'mite' : 'moth'; }
        if (r < 0.31) { return 'mite'; }
        if (r < 0.54) { return 'moth'; }
        if (r < 0.71) { return 'eel'; }
        if (r < 0.84) { return 'crab'; }
        return r < 0.93 ? 'kite' : 'toad';
    };
    Night.prototype.localRoom = function (k) {
        var n = this.under.length;
        this.echoes.forEach(function (e) { if (e.k === k && !e.gone) { n++; } });
        return n < GULP.cap;
    };
    Night.prototype.edgePoint = function (k) {
        var r = this.view(), g = 40, x, y;
        switch (this.rng.randi(4)) {
            case 0: x = this.rng.range(r.x - g, r.x + r.w + g); y = r.y - g; break;
            case 1: x = this.rng.range(r.x - g, r.x + r.w + g); y = r.y + r.h + g; break;
            case 2: x = r.x - g; y = this.rng.range(r.y - g, r.y + r.h + g); break;
            default: x = r.x + r.w + g; y = this.rng.range(r.y - g, r.y + r.h + g);
        }
        return this.entry(v(x, y), k);
    };
    Night.prototype.echo = function (k, p, d) {
        var info = D.ECHO[k];
        this.eid++;
        var hp = info.hp * d.ehp * this.toughen();
        if (k === 'boss') { hp = BOSSES[this.bossId].hp * (d.boss || 1); }
        var e = { id: this.eid, k: k, p: v(p.x, p.y), hp: hp, max: hp, r: info.r, spd: info.spd * (d.espd || 1),
            dmg: info.dmg * d.dmg * (k === 'boss' ? 1 : 0.7 + this.songT / 140),
            t: this.rng.randf() * 10, flash: 0, dash: 0, listen: 0, hum: false, aim: v(0, 0),
            lunge: -this.rng.range(0.5, 2.0), dizzy: 0, hurry: 0, ringCd: 0, lamp: null, lampT: 0, clang: 0, born: this.songT,
            stop: 0, face: 0 };
        if (k === 'gulper') { e.lm = ''; e.lt = this.rng.range(GULP.wait[0], GULP.wait[1]); this.firstLine('gulper', "Laura: Gulper. It dives under. Watch for its ring, then hush it while it's dazed."); }
        if (k === 'kite') { e.air = true; }
        return e;
    };
    Night.prototype.firstLine = function (k, s) {
        this._said = this._said || {};
        if (!this._said[k] && !this.auto) { this._said[k] = true; this.say(s, 3.4); }
    };

    // Every 22 s (16 in the Coda): three Gong soldiers march in from one edge, side by side, on one drum.
    Night.prototype.eliteLine = function (d) {
        if (this.bossIn) { return; }
        this.lineN++;
        var p0 = this.edgePoint('elite'), to = norm(sub(this.lead.p, p0)), side = ortho(to);
        for (var i = 0; i < 3; i++) {
            var e = this.echo('elite', this.place(add(p0, mul(side, ELITE_GAP * (i - 1))), 'elite'), d);
            e.line = this.lineN; e.slot = i - 1; e.facing = to;
            this.echoes.push(e);
        }
        this.lines[this.lineN] = { t: 0, c: p0, march: to, side: side };
        this.say('Gong soldiers, three in a line on one drum! Down them and the Volume drops.', 2.6);
    };
    Night.prototype.pounce = function (e, dd, dt, near, m, dur) {
        if (e.dash > 0) {
            e.dash -= dt;
            if (e.dash <= 0) { e.dash = -this.rng.range(1.6, 2.6); } else if (dd < e.r + 30 && !e.bit && this.songT < DAWN_AT) { e.bit = true; this.bite(e, 1.0); }
            return m;
        }
        e.dash = Math.min(e.dash + dt, 0);
        if (e.dash >= 0 && dd < near && this.songT < DAWN_AT) { e.dash = dur; e.bit = false; e.aim = norm(sub(this.lead.p, e.p)); }
        return 1;
    };
    Night.prototype.bite = function (e, share) {
        var dm = e.dmg * share * (this.shieldT > 0 ? 0.2 : 1);
        var cap = D.DIFF[this.diff].touch_cap || 0;
        if (cap > 0) { dm = Math.min(dm, this.crowdRoom); this.crowdRoom -= dm; }
        dm *= this.easeMul();
        this.lead.hp -= dm;
        this.hurtBy.bite = (this.hurtBy.bite || 0) + dm;
        this.lead.hurt = 0.3;
        this.emit('ouch', dm);
    };
    Night.prototype.hitLead = function (dm, src) {   // a tell that landed (boss, gulper): the shield takes most of it
        dm *= (this.shieldT > 0 ? 0.2 : 1) * this.easeMul();
        this.lead.hp -= dm;
        this.hurtBy[src || 'foe'] = (this.hurtBy[src || 'foe'] || 0) + dm;
        this.lead.hurt = 0.3;
        this.emit('ouch', dm);
    };

    Night.prototype.moveEchoes = function (dt, d) {
        var L = this.lead, lp = L.p, self = this, touch = 0, dawn = this.songT >= DAWN_AT;
        var slowR = this.leadId === 'zephir' ? ZEPHIR_FIELD : 0;
        var cap = d.touch_cap || 0;
        if (cap > 0) { this.crowdRoom = Math.min(this.crowdRoom + cap * dt, cap); }
        var lamps = this.lanterns();
        for (var ei = 0; ei < this.echoes.length; ei++) {
            var e = this.echoes[ei];
            if (e.gone) { continue; }
            e.t += dt;
            e.flash = Math.max(e.flash - dt, 0);
            var to = sub(lp, e.p), dd = len(to), dir = mul(to, 1 / Math.max(dd, 0.001));
            if (has(['mite', 'moth', 'eel', 'crab'], e.k) && dd > 90 && !dawn) {   // they cut the lead off
                var leadT = clamp(dd / Math.max(e.spd, 1) * 0.6, 0, 1.6);
                dir = norm(sub(add(lp, mul(L.v, leadT)), e.p));
            }
            var spd = e.spd;
            if (slowR > 0 && dd < slowR) { spd *= 0.45; }
            if ((e.slow || -1) > this.songT) { spd *= 0.5; }
            if ((e.root || -1) > this.songT && !dawn) { this.rooted(e, dt); continue; }
            if (this.leadId === 'aria' && dd < 150 && e.k !== 'boss') {
                e.listen += dt;
                if (e.listen % 2 < 0.6) { spd *= 0.1; }
            }
            if (dawn || e.leave) {   // the swarm leaves with the dark (or parts for the boss)
                dir = mul(dir, -1);
                spd = 260;
                if (!dawn && !this.inView(e.p, 80)) { e.gone = true; continue; }
            }
            if (e.stop > 0) { e.stop -= dt; spd = 0; }
            if (e.hurry > 0) { e.hurry -= dt; spd *= 1.45; }
            switch (e.k) {
                case 'moth':   // flutters in waves; drawn to light: circles a lamp for a while, then remembers the crew
                    if (!e.lamp && e.lampT <= 0 && !dawn) {
                        for (var li = 0; li < lamps.length; li++) {
                            if (dist(lamps[li], e.p) < 260) { e.lamp = add(lamps[li], v(0, -60)); e.lampT = this.rng.range(3, 5); break; }
                        }
                    }
                    if (e.lamp && !dawn) {
                        e.lampT -= dt;
                        var tl = sub(e.lamp, e.p);
                        dir = norm(add(norm(tl), mul(norm(ortho(tl)), 1.4)));
                        if (e.lampT <= 0) { e.lamp = null; e.lampT = -6; }
                    } else {
                        e.lampT = Math.min(e.lampT + dt, 0);
                        dir = rotated(dir, Math.sin(e.t * 3) * 0.6);
                        spd *= this.pounce(e, dd, dt, 190, 3.0, 0.45);
                    }
                    break;
                case 'mite':   // hops; HUM: three or more close together raise the Volume
                    spd *= 0.35 + 1.3 * Math.max(Math.sin(e.t * 9), 0);
                    spd *= this.pounce(e, dd, dt, 150, 3.2, 0.4);
                    var near = 0;
                    for (var oi = 0; oi < this.echoes.length && near < 2; oi++) {
                        var o = this.echoes[oi];
                        if (o.k === 'mite' && o !== e && !o.gone && dist2(o.p, e.p) < 12100) { near++; }
                    }
                    e.hum = near >= 2 || (e.drum || 0) > 0;
                    e.drum = Math.max((e.drum || 0) - dt, 0);
                    if (e.hum && !dawn) { this.vol = Math.min(this.vol + 0.35 * dt, 100); }
                    break;
                case 'eel':   // glide; within reach: stop, show the line, lunge along it; a miss leaves it dizzy
                    if (e.dizzy > 0) { e.dizzy -= dt; spd = 0; } else if (e.lunge > 0.7) {
                        dir = e.aim; spd = 640;
                        if (dd < e.r + 34 && !dawn && !e.bit) { e.bit = true; this.bite(e, 1.2); }
                        if (e.lunge > 1.25) { e.lunge = -this.rng.range(2.2, 3.2); if (dist(e.p, lp) > 90) { e.dizzy = 1.2; } }
                    } else if (e.lunge > 0) { e.lunge += dt; spd = 0; } else {
                        e.lunge += dt;
                        if (e.lunge >= 0 && dd < 430 && !dawn) { e.lunge = 0.0001; e.aim = dir; e.bit = false; } else if (e.lunge >= 0) { e.lunge = -0.3; }
                    }
                    if (e.lunge > 0.7) { e.lunge += dt; }
                    break;
                case 'crab':   // sideways; faces the lead, so the bell guards its front
                    dir = rotated(dir, 0.9 * Math.sign(Math.sin(e.t * 0.7)));
                    e.ringCd = Math.max(e.ringCd - dt, 0);
                    e.clang = Math.max(e.clang - dt, 0);
                    break;
                case 'gulper':
                    var gv = this.gulper(e, dir, spd, dd, dt);
                    dir = gv; spd = 1;
                    break;
                case 'kite':
                    dir = this.kite(e, dir, spd, dd, dt, dawn); spd = 1;
                    break;
                case 'toad':
                    dir = this.toad(e, dir, spd, dd, dt, dawn); spd = 1;
                    break;
                case 'elite':
                    dir = this.elite(e, dir, spd, dt, dawn); spd = 1;
                    e.clang = Math.max(e.clang - dt, 0);
                    break;
                case 'boss':
                    dir = this.bossMove(e, dir, spd, dd, dt); spd = 1;
                    break;
            }
            var was = e.p;
            e.p = add(e.p, mul(dir, spd * dt));
            var swims = e.k === 'eel' || e.k === 'gulper' || e.k === 'boss';
            if (!e.air) {
                var c = this.stage.cell(e.p);
                if (c === '#' || (!swims && c === '~')) {
                    e.p = this.push(e.p, 4, !swims);
                    if (e.k === 'eel' && e.lunge > 0.7) { e.lunge = -this.rng.range(2.2, 3.2); e.dizzy = 1.6; e.p = was; }   // lunged into a wall: bonk
                }
            }
            if (!dawn && dd < e.r + 22 && !e.air && e.k !== 'boss') {
                if (this.leadId === 'laura' && this.firewallT <= 0) {   // Firewall
                    this.firewallT = 8; this.shieldT = Math.max(this.shieldT, 1);
                    this.word(add(lp, v(0, -90)), 'firewall', COLS.laura);
                }
                touch += e.dmg * (this.shieldT > 0 ? 0.2 : 1);
                L.hurt = 0.2;
            } else if (!dawn && e.k === 'boss' && dd < e.r + 22) {
                touch += e.dmg * 0.6 * (this.shieldT > 0 ? 0.2 : 1);
                L.hurt = 0.2;
            }
        }
        if (cap > 0) { touch = Math.min(touch, this.crowdRoom / Math.max(dt, 0.0001)); this.crowdRoom -= touch * dt; }
        touch *= this.easeMul();
        L.hp -= touch * dt;
        if (touch > 0) { this.hurtBy.touch = (this.hurtBy.touch || 0) + touch * dt; this.emit('touch', touch * dt); }
        if (this.bossIn && this.songT >= D.PARTS[3][1]) { this.bossLeaves(); }
        if (dawn) {
            this.echoes.forEach(function (e) { if (!self.inView(e.p, 120)) { e.gone = true; } });
        } else {   // the swarm keeps up: echoes left far behind come back in from the edge of the view
            this.echoes.forEach(function (e) {
                if (has(SMALL, e.k) && dist(e.p, lp) > 1300) { e.p = self.aheadPoint(e.k); e.lamp = null; }
            });
        }
        this.echoes = this.echoes.filter(function (e) { return !e.gone; });
    };
    Night.prototype.aheadPoint = function (k) {
        var L = this.lead, dirv = len(L.v) > 40 ? norm(L.v) : fromAngle(this.rng.randf() * Math.PI * 2);
        dirv = rotated(dirv, this.rng.range(-0.7, 0.7));
        var at = add(this.cam, mul(dirv, Math.min((VIEW_W / 2 + 40) / Math.max(Math.abs(dirv.x), 0.01), (VIEW_H / 2 + 40) / Math.max(Math.abs(dirv.y), 0.01))));
        return this.entry(at, k);
    };

    // Kites and drum toads, as ConQuest's foes.gd has them. A kite circles above the crew (no touching up there), hangs
    // still while its mark shows, dives onto the mark, then sits on the ground a second, easy to pop. A toad hops slowly,
    // puffs up (its ring shows) and THUMPS: a small hit and a push, and the mites nearby start humming.
    var KITE_ALT = 96, KITE_AIM = 0.6, KITE_HIT_R = 50, TOAD_R = 200, TOAD_PUFF = 0.9, TOAD_PUSH = 540, TOAD_DMG = 3, KB_T = 0.25;
    var ELITE_GAP = 110, BEAT = 0.6;
    Night.prototype.kite = function (e, dir, spd, dd, dt, dawn) {
        if (!e.km || e.km === 'circle0') { e.km = 'circle'; e.kt = this.rng.range(1.8, 3.2); e.alt = KITE_ALT; e.air = true; e.spin = this.rng.randf() < 0.5 ? 1 : -1; e.dive = 0.6; }
        if (dawn) { e.km = 'circle'; e.air = true; e.alt = Math.min(e.alt + 200 * dt, KITE_ALT); return mul(dir, spd); }
        switch (e.km) {
            case 'circle':
                e.alt = Math.min(e.alt + 160 * dt, KITE_ALT); e.air = true;
                if (dd < 500) { e.kt -= dt; }
                if (e.kt <= 0 && dd < 500 && spd > 0) { e.km = 'aim'; e.kt = KITE_AIM; e.aimP = v(this.lead.p.x, this.lead.p.y); return v(0, 0); }
                var radial = clamp((dd - 230) / 120, -1, 1);
                return mul(norm(add(mul(dir, radial), mul(ortho(dir), e.spin * 0.9))), spd);
            case 'aim':
                e.kt -= dt;
                if (e.kt <= 0) { e.km = 'dive'; e.fromP = v(e.p.x, e.p.y); e.dive = clamp(dist(e.p, e.aimP) / 650, 0.45, 0.8); e.kt = e.dive; }
                return v(0, 0);
            case 'dive':
                e.kt -= dt;
                var k = 1 - Math.max(e.kt, 0) / e.dive, np = lerp(e.fromP, e.aimP, k * k);
                e.alt = KITE_ALT * (1 - k * k);
                if (e.kt <= 0) {
                    e.km = 'ground'; e.kt = 1.0; e.alt = 0; e.air = false;
                    this.fx.push({ p: e.aimP, r: KITE_HIT_R, t: 0, dur: 0.35, col: [1.0, 0.55, 0.45] });
                    if (this.songT < DAWN_AT && dist(this.lead.p, e.aimP) < KITE_HIT_R + 16) { this.hitLead(e.dmg, 'kite'); }
                }
                return mul(sub(np, e.p), 1 / Math.max(dt, 0.001));
            case 'ground':
                e.kt -= dt;
                if (e.kt <= 0) { e.km = 'rise'; e.kt = 0.5; }
                return mul(dir, spd * 0.25);
            case 'rise':
                e.kt -= dt;
                e.alt = Math.min(e.alt + 280 * dt, KITE_ALT); e.air = e.alt > 24;
                if (e.kt <= 0) { e.km = 'circle'; e.kt = this.rng.range(2.6, 4.0); }
                return mul(dir, spd * 0.4);
        }
        return mul(dir, spd);
    };
    Night.prototype.toad = function (e, dir, spd, dd, dt, dawn) {
        if (e.th === undefined) { e.th = this.rng.range(2.2, 3.6); e.puff = 0; }
        if (dawn) { e.puff = 0; return mul(dir, spd); }
        if (e.puff > 0) {
            e.puff -= dt;
            if (e.puff <= 0) { this.thump(e); }
            return v(0, 0);
        }
        if (dd < 560) { e.th -= dt; }
        if (e.th <= 0 && spd > 0) { e.th = this.rng.range(3.8, 5.2); e.puff = TOAD_PUFF; return v(0, 0); }
        return mul(dir, spd * (0.15 + 1.7 * Math.pow(Math.max(Math.sin(e.t * 4.2), 0), 2)));
    };
    Night.prototype.thump = function (e) {
        this.fx.push({ p: v(e.p.x, e.p.y), r: TOAD_R, t: 0, dur: 0.5, col: GOLD });
        var lp = this.lead.p;
        if (dist(lp, e.p) < TOAD_R + 14) {
            var away = norm(sub(lp, e.p));
            if (len(away) < 0.5) { away = v(0, 1); }
            this.kb = mul(away, TOAD_PUSH); this.kbT = KB_T;
            this.hitLead(TOAD_DMG * D.DIFF[this.diff].dmg, 'toad');
        }
        this.echoes.forEach(function (o) { if (o.k === 'mite' && !o.gone && dist(o.p, e.p) < TOAD_R + 80) { o.drum = 3.0; o.drumBy = e.id; } });
        this.emit('sfx', 'thump');
    };
    // Gong soldiers march on one drum, keep their line, and brace against hits from the front.
    Night.prototype.elite = function (e, dir, spd, dt, dawn) {
        e.braceCd = Math.max((e.braceCd || 0) - dt, 0);
        e.facing = dir;
        if (dawn) { return mul(dir, spd); }
        if ((e.brace || 0) > 0) { e.brace -= dt; return v(0, 0); }
        var ln = this.lines[e.line];
        if (!ln) { return mul(dir, spd); }
        var ph = (ln.t % BEAT) / BEAT, step = 0.3 + 1.6 * Math.pow(Math.sin(ph * Math.PI), 2);
        var want = add(ln.c, mul(ln.side, ELITE_GAP * e.slot));
        return add(mul(ln.march, spd * step), limit(mul(sub(want, e.p), 2), spd));
    };
    Night.prototype.guard = function (e, dmg, at) {
        if (!at) { return dmg; }
        var face = e.facing || norm(sub(this.lead.p, e.p));
        if (Math.abs(angleTo(face, sub(at, e.p))) > 0.95) { return dmg; }   // from the side or behind: no guard
        if ((e.brace || 0) > 0) { return dmg * 0.45; }
        if ((e.braceCd || 0) <= 0) { e.brace = 0.7; e.braceCd = 2.4; this.word(add(e.p, v(0, -90)), 'guard!', GOLD); e.clang = 0.25; return dmg * 0.45; }
        return dmg;
    };
    Night.prototype.foesTick = function (dt) {   // the drum lines keep their beat and shape; a toad's drumming fades; the thump's push
        var dawn = this.songT >= DAWN_AT, members = {}, toads = {}, self = this;
        this.echoes.forEach(function (e) {
            if (e.gone) { return; }
            if (e.k === 'toad') { toads[e.id] = true; } else if (e.k === 'elite' && e.line !== undefined) { (members[e.line] = members[e.line] || []).push(e); }
        });
        Object.keys(this.lines).forEach(function (id) {
            if (!members[id]) { delete self.lines[id]; return; }
            var ln = self.lines[id], c = v(0, 0);
            ln.t += dt;
            members[id].forEach(function (e) { c = add(c, sub(e.p, mul(ln.side, ELITE_GAP * e.slot))); });
            ln.c = mul(c, 1 / members[id].length);
            var m = sub(self.lead.p, ln.c);
            if (len(m) > 1) { ln.march = norm(lerp(ln.march, norm(m), Math.min(dt * 0.6, 1))); }
            ln.side = norm(lerp(ln.side, ortho(ln.march), Math.min(dt * 0.8, 1)));
        });
        this.echoes.forEach(function (e) {
            if (e.k === 'mite' && (e.drum || 0) > 0) { e.drum = dawn || !toads[e.drumBy] ? 0 : e.drum - dt; }
        });
        if (this.kbT > 0) {
            this.kbT -= dt;
            this.lead.p = this.push(add(this.lead.p, mul(this.kb, dt)), 18, true);
            this.partner.p = this.push(add(this.partner.p, mul(this.kb, dt * 0.8)), 14, true);
        }
    };

    // ------------------------------------------------------------------ the stage's own echo: the Gulper (Enetia's canals)
    Night.prototype.gulper = function (e, dir, spd, dd, dt) {
        if (e.leave || this.songT >= DAWN_AT) { return mul(dir, spd); }
        if (e.lm === 'dazed') {   // just snapped: sits up, open, for a while
            e.lt -= dt;
            if (e.lt <= 0) { e.lm = ''; e.lt = this.rng.range(GULP.wait[0], GULP.wait[1]); }
            return v(0, 0);
        }
        if (dd < 720) { e.lt -= dt; }
        if (e.lt <= 0 && spd > 0) {   // down it goes: nothing can hit it while it swims under
            e.gone = true;
            this.under.push({ e: e, t: this.rng.range(GULP.under[0], GULP.under[1]), tel: -1, to: add(this.lead.p, mul(this.lead.v, 0.6)) });
            this.fx.push({ p: v(e.p.x, e.p.y), r: 60, t: 0, dur: 0.4, col: RIPPLE });
            this.emit('sfx', 'dive');
            return v(0, 0);
        }
        return mul(dir, spd * (this.stage.inWater(e.p) ? 1.3 : 1));
    };
    Night.prototype.localsTick = function (dt) {
        var dawn = this.songT >= DAWN_AT, keep = [], self = this;
        this.under.forEach(function (u) {
            var e = u.e;
            if (dawn || self.bossIn) { return; }
            if (u.tel >= 0) {
                u.tel -= dt;
                if (u.tel <= 0) { self.surface(u); return; }
                keep.push(u); return;
            }
            u.t -= dt;
            var lp = self.lead.p;
            u.to = lerp(u.to, add(lp, mul(self.lead.v, 0.4)), Math.min(dt * 2, 1));
            var sp = GULP.swim * (self.stage.inWater(e.p) ? GULP.wet : 1);
            e.p = moveToward(e.p, u.to, sp * dt);
            e.t += dt;
            if (u.t <= 0 || dist(e.p, u.to) < 30) { u.tel = GULP.tel; }
            keep.push(u);
        });
        this.under = keep;
    };
    Night.prototype.surface = function (u) {
        var e = u.e;
        e.gone = false;
        e.p = this.push(e.p, 4, false);
        e.lm = 'dazed'; e.lt = GULP.daze;
        this.fx.push({ p: v(e.p.x, e.p.y), r: GULP.r, t: 0, dur: 0.4, col: RIPPLE });
        if (this.songT < DAWN_AT && dist(this.lead.p, e.p) < GULP.r + 16) { this.hitLead(e.dmg * GULP.hit, 'gulper'); }
        if (this.echoes.indexOf(e) < 0) { this.echoes.push(e); }
        this.emit('sfx', 'snap');
    };

    // ------------------------------------------------------------------ the Drop: the Undertow
    Night.prototype.bossWalksOn = function () {
        this.bossIn = true;
        var d = D.DIFF[this.diff], v0 = this.view();
        var b = this.echo('boss', this.push(v(v0.x + v0.w - 60, this.cam.y), 60, false), d);
        b.bid = this.bossId; b.bm = 'walk'; b.bt = 2.5; b.ph2 = false; b.dazed = 0; b.cycle = 0;
        this.echoes.push(b);
        this.under = [];   // gulpers under the canals leave too
        var smalls = this.echoes.filter(function (o) { return has(SMALL, o.k); });
        for (var i = smalls.length - 1; i > 0; i--) { var j = this.rng.randi(i + 1); var s = smalls[i]; smalls[i] = smalls[j]; smalls[j] = s; }
        for (i = 0; i < Math.floor(smalls.length * 0.8); i++) { smalls[i].leave = true; }   // the swarm parts for it
        this.fx.push({ p: v(b.p.x, b.p.y), r: 600, t: 0, dur: 1.0, col: TIDE });
        this.say(BOSSES[this.bossId].line, 3.5);
        this.emit('bossOn', b);
    };
    Night.prototype.bossLeaves = function () {
        var cracked = false, self = this;
        this.echoes.forEach(function (e) {
            if (e.k === 'boss' && !e.gone) { e.gone = true; cracked = e.ph2; self.fx.push({ p: v(e.p.x, e.p.y), r: 140, t: 0, dur: 0.6, col: LILAC }); }
        });
        this.bossIn = false; this.bossDone = true; this.hz = [];
        this.say(cracked ? BOSSES[this.bossId].bow2 : BOSSES[this.bossId].bow, 3.0);
        this.emit('bossOff', false);
    };
    Night.prototype.bossHit = function (e, dmg) {
        if (e.dazed > 0) { dmg *= 1.5; }   // sat dazed after its wave: open
        if (!e.ph2 && e.hp - dmg <= e.max * 0.5) {
            e.ph2 = true;
            this.say(BOSSES[this.bossId].crack, 2.8);
            this.fx.push({ p: v(e.p.x, e.p.y), r: 300, t: 0, dur: 0.7, col: TIDE });
            this.emit('bossCrack', e);
        }
        return dmg;
    };
    Night.prototype.bossMove = function (e, dir, spd, dd, dt) {
        e.dazed = Math.max(e.dazed - dt, 0);
        if (e.dazed > 0 || e.pulling > 0) { return v(0, 0); }
        var keep = 230, wet = this.stage.inWater(e.p) ? 1.4 : 1;
        if (dd > keep + 40) { return mul(dir, spd * wet); }
        if (dd < keep - 60) { return mul(dir, -spd * 0.6 * wet); }
        return mul(ortho(dir), spd * 0.4 * Math.sign(Math.sin(e.t * 0.5)));
    };
    Night.prototype.bossTick = function (dt) {
        if (!this.bossIn) { return; }
        var b = null;
        this.echoes.forEach(function (e) { if (e.k === 'boss' && !e.gone) { b = e; } });
        if (!b) { return; }
        var L = this.lead, ph2 = b.ph2, self = this;
        if (b.pulling > 0) {   // the Pull: the lead slides toward it, then it snaps shut where it stands
            b.pulling -= dt;
            var pull = mul(norm(sub(b.p, L.p)), (ph2 ? 150 : 115) * dt);
            L.p = this.push(add(L.p, pull), 18, true);
            if (b.pulling <= 0) { this.hz.push({ kind: 'disc', p: v(b.p.x, b.p.y), r: ph2 ? 150 : 120, tel: 0.75, t: 0, dmg: b.dmg * 1.4, src: 'boss', col: TIDE }); }
        }
        b.bt -= dt;
        if (b.bt > 0) { return; }
        var cycle = ['ring', 'pull', 'lane', 'summon'];
        var move = cycle[b.cycle % cycle.length];
        b.cycle++;
        b.bt = (ph2 ? 2.4 : 3.4) + this.rng.range(0, 0.8);
        switch (move) {
            case 'ring':   // a band rolls out: safe close in and past the band
                this.hz.push({ kind: 'band', p: v(b.p.x, b.p.y), r0: 150, r: 270, tel: 1.1, t: 0, dmg: b.dmg * 1.2, src: 'boss', col: TIDE });
                if (ph2) { this.hz.push({ kind: 'band', p: v(b.p.x, b.p.y), r0: 380, r: 500, tel: 1.6, t: 0, dmg: b.dmg * 1.2, src: 'boss', col: TIDE }); }
                this.emit('sfx', 'tide');
                break;
            case 'pull':
                b.pulling = 1.3;
                this.say(ph2 ? 'The Undertow pulls harder. Walk away from it!' : 'The Undertow pulls. Walk away from it!', 1.6);
                this.emit('sfx', 'pull');
                break;
            case 'lane':   // a marked lane, then the wave; dazed after
                var a0 = angle(sub(L.p, b.p)), n = ph2 ? 3 : 1;
                for (var i = 0; i < n; i++) {
                    var a = a0 + (i - (n - 1) / 2) * 0.45;
                    this.hz.push({ kind: 'lane', p: v(b.p.x, b.p.y), a: a, len: 900, w: 110, tel: 1.0, t: 0, dmg: b.dmg * 1.5, src: 'boss', col: TIDE });
                }
                b.dazed = 1.0 + 1.6;   // sits through the tell and after the wave
                break;
            case 'summon':
                var d = D.DIFF[this.diff];
                for (var k = 0; k < (ph2 ? 6 : 4); k++) {
                    var at = add(b.p, mul(fromAngle(this.rng.randf() * Math.PI * 2), this.rng.range(120, 260)));
                    this.echoes.push(this.echo(this.rng.randf() < 0.5 ? 'eel' : 'mite', this.place(at, 'eel'), d));
                }
                break;
        }
    };
    Night.prototype.hazardTick = function (dt) {
        var L = this.lead, keep = [], self = this;
        this.hz.forEach(function (h) {
            h.t += dt;
            if (h.t < h.tel) { keep.push(h); return; }
            if (!h.done) {
                h.done = true;
                if (h.dmg > 0 && self.songT < DAWN_AT && self.hazardHits(h, L.p, 16)) { self.hitLead(h.dmg, h.src); }
                self.fx.push({ p: h.p, r: h.kind === 'band' ? h.r : (h.r || 60), t: 0, dur: 0.35, col: h.col });
                if (h.kind === 'lane') { self.fx.push({ p: h.p, to: add(h.p, mul(fromAngle(h.a), h.len)), w: h.w / 2, t: 0, dur: 0.4, col: h.col }); }
            }
        });
        this.hz = keep;
    };
    Night.prototype.hazardHits = function (h, p, pad) {
        switch (h.kind) {
            case 'disc': return dist(p, h.p) < h.r + pad;
            case 'band': var d = dist(p, h.p); return d > h.r0 - pad && d < h.r + pad;
            case 'lane':
                var to = add(h.p, mul(fromAngle(h.a), h.len));
                return dist(closestOnSeg(p, h.p, to), p) < h.w / 2 + pad;
        }
        return false;
    };
    Night.prototype.away = function (p, from, line) {   // straight away from a spot (sideways off a line when on top of it)
        var o = sub(p, from);
        return len(o) > 4 ? norm(o) : norm(ortho(line.x || line.y ? line : v(1, 0)));
    };
    Night.prototype.hazardPush = function () {   // Auto: the way out of every tell that is showing
        var L = this.lead, push = v(0, 0), self = this;
        this.hz.forEach(function (h) {
            if (h.dmg <= 0 && h.src !== 'kite') { return; }
            if (!self.hazardHits(h, L.p, 40)) { return; }
            var out;
            if (h.kind === 'lane') {
                var to = add(h.p, mul(fromAngle(h.a), h.len)), q = closestOnSeg(L.p, h.p, to);
                out = norm(sub(L.p, q)); if (len(out) < 0.5) { out = ortho(fromAngle(h.a)); }
            } else if (h.kind === 'band') {
                var d = dist(L.p, h.p);
                out = mul(norm(sub(L.p, h.p)), d < (h.r0 + h.r) / 2 ? -1 : 1);
            } else {
                out = norm(sub(L.p, h.p));
            }
            push = add(push, mul(out, 0.05));
        });
        this.echoes.forEach(function (e) {   // a kite's mark, a puffed toad (foes.gd auto_push)
            if (e.k === 'kite' && (e.km === 'aim' || e.km === 'dive') && dist(L.p, e.aimP) < KITE_HIT_R + 50) { push = add(push, mul(self.away(L.p, e.aimP, sub(e.aimP, e.p)), 0.05)); }
            else if (e.k === 'toad' && (e.puff || 0) > 0 && dist(L.p, e.p) < TOAD_R + 50) { push = add(push, mul(self.away(L.p, e.p, v(0, 1)), 0.04)); }
        });
        var b = null;
        this.echoes.forEach(function (e) { if (e.k === 'boss' && e.pulling > 0) { b = e; } });
        if (b) { push = add(push, mul(norm(sub(L.p, b.p)), 0.05)); }
        return push;
    };

    // ------------------------------------------------------------------ ground, notes, flasks
    Night.prototype.groundEffects = function (dt) {
        var L = this.lead, self = this;
        this.shieldT = Math.max(this.shieldT - dt, 0);
        this.fastT = Math.max(this.fastT - dt, 0);
        this.firewallT = Math.max(this.firewallT - dt, 0);
        this.burns.forEach(function (b) {
            b.t -= dt;
            self.echoes.forEach(function (e) {
                if (!e.gone && dist(e.p, b.p) < b.r + e.r) { e.hp -= b.dps * dt; if (e.hp <= 0) { self.down(e); } }
            });
        });
        this.burns = this.burns.filter(function (b) { return b.t > 0; });
        this.gardens.forEach(function (g) {
            g.t -= dt;
            self.echoes.forEach(function (e) { if (dist(e.p, g.p) < g.r + e.r) { e.stop = Math.max(e.stop || 0, e.k === 'elite' || e.k === 'boss' ? 0.3 : 0.6); } });
            if (dist(L.p, g.p) < g.r) { L.hp = Math.min(L.hp + 5 * dt, L.max); }
        });
        this.gardens = this.gardens.filter(function (g) { return g.t > 0; });
    };
    Night.prototype.moveNotes = function (dt) {
        var keep = [], L = this.lead;
        for (var i = 0; i < this.notes.length; i++) {
            var n = this.notes[i];
            n.t += dt;
            var d = dist(n.p, L.p);
            if (n.fly) { n.p = moveToward(n.p, L.p, 900 * dt); } else if (d < this.magnet) { n.p = moveToward(n.p, L.p, (700 - d) * dt * 1.6); }
            if (this.stage.inWater(n.p)) { n.p = moveToward(n.p, this.push(n.p, 12, true), 160 * dt); }   // notes in the canal drift ashore
            if (d < 26) {
                this.xp += n.val;
                this.score += 1;
                this.emit('note', n);
                while (this.xp >= this.need()) { this.xp -= this.need(); this.levelUp(); }
                continue;
            }
            keep.push(n);
        }
        this.notes = keep;
    };
    Night.prototype.need = function () { return 2 + this.level * 1.25 + this.level * this.level * XP_CURVE; };
    Night.prototype.levelUp = function () {
        this.level++;
        this.pendingLevels++;
        this.lvlWait = LVL_WAIT;
        this.emit('levelUp', this.level);
    };
    Night.prototype.moveDrops = function (dt) {
        var keep = [], L = this.lead, self = this;
        this.drops.forEach(function (dr) {
            dr.t += dt;
            if (dist(dr.p, L.p) < 40) {
                if (dr.kind === 'barley') {
                    self.flasks++;
                    L.hp = Math.min(L.hp + 25, L.max);
                    self.word(dr.p, '+25 breath', [0.7, 1.0, 0.6]);
                } else {
                    self.beans++;
                    self.word(dr.p, 'worth nothing', [0.8, 0.7, 0.6]);
                    if (self.leadId === 'zephir' || self.partnerId === 'zephir') { self.say("Zephir: Coffee beans. I'm not touching those.", 2.0); }
                }
                self.emit('drop', dr);
                return;
            }
            if (dr.t < 14) { keep.push(dr); }
        });
        this.drops = keep;
    };

    // ------------------------------------------------------------------ the Bond Skill
    Night.prototype.bond = function () {
        if (this.bondLead < 1 || this.bondPartner < 1 || this.phase !== 'play') { return false; }
        this.bondLead = 0; this.bondPartner = 0; this.bonds++; this.bondRang = false;
        this.ring(this.lead.p, 620, 120 * this.dmgMul, GOLD, 'bond');
        this.ring(this.partner.p, 420, 0, COLS[this.partnerId] || GOLD);
        this.vol = Math.max(this.vol - 20, 0);
        if (this.ovation > 0) { this.lead.hp = Math.min(this.lead.hp + 25 * this.ovation, this.lead.max); }
        this.say(fmt('Bond Skill: %1 & %2! The crowd hushes in awe.', NAMES[this.leadId], NAMES[this.partnerId]), 2.4);
        var self = this;
        D.TREE[this.leadId].duo.forEach(function (d) {
            if (self.partnerId !== d[1] || self.skills[d[0]] === undefined) { return; }
            self.duoDone = true;
            var lv = self.skills[d[0]];
            delete self.skills[d[0]];
            self.combined.push(d[0]);
            self.skills[d[3]] = lv;
            self.skillCd[d[3]] = 0.5;
            self.say(fmt('%1 feels %2: %3 takes its Duo form, %4!', NAMES[self.partnerId], d[2], Tree.name(d[0]), Tree.name(d[3])), 3.2);
            self.ring(self.lead.p, 300, 0, COLS[self.partnerId]);
        });
        this.emit('bond');
        return true;
    };

    // ------------------------------------------------------------------ the Setlist
    Night.prototype.cardOk = function (id) {
        var self = this;
        if (id === 'encore') { return Object.keys(this.skills).some(function (sk) { return has(SHOT_HOWS, D.PLAY[sk].how); }); }
        return true;
    };
    Night.prototype.odds = function () {
        var pool = {}, total = 0, self = this, tr = D.TREE[this.leadId];
        Object.keys(D.CARDS).forEach(function (id) {
            if ((self.taken[id] || 0) < D.CARDS[id].max && self.cardOk(id)) { pool[id] = D.CARDS[id].w; }
        });
        if (Object.keys(this.skills).length < MAX_HELD) {
            var shut = Tree.lockedSkills(this.leadId, Tree.lockedPaths(this.leadId, this.lockedPaths.opened || this.lockedPaths));
            tr.s3.concat(tr.s4).forEach(function (id) {
                if (self.skills[id] === undefined && !has(self.combined, id) && !has(shut, id)) { pool['new:' + id] = W_NEW; }
            });
        }
        Object.keys(this.skills).forEach(function (id) { if (self.skills[id] < MAX_LV) { pool['lv:' + id] = W_LV; } });
        Object.keys(pool).forEach(function (id) { total += pool[id]; });
        Object.keys(pool).forEach(function (id) { pool[id] = pool[id] / total; });
        return pool;
    };
    // What a card says: {name, line, hint, have, max, kind, odds}.
    Night.prototype.card = function (cid) {
        var pre = cid.split(':')[0], id = cid.split(':')[1], lead = this.leadId;
        if (pre === 'new' || pre === 'lv' || pre === 'hm') {
            var nm = Tree.name(id), line = D.PLAY[id].line, r = Tree.recipeWith(lead, id);
            var hint = r ? 'Harmony: ' + Tree.name(r[0]) + ' + ' + Tree.name(r[1]) + ' → ' + Tree.name(r[2]) : '';
            if (pre === 'new') { return { name: nm, line: 'New skill (' + Tree.star(lead, id) + '-star). ' + line, hint: hint, have: 0, max: MAX_LV, kind: 'new', id: id }; }
            if (pre === 'lv') {
                var de = Tree.duoOf(lead, id);
                if (de) { hint = 'Duo form with ' + NAMES[de[1]] + ' (' + de[2] + ')'; } else if (Tree.isBig(lead, id)) { hint = 'Harmony'; }
                return { name: nm + ' +1', line: 'Level ' + ((this.skills[id] || 0) + 1) + ': harder and quicker. ' + line, hint: hint, have: this.skills[id] || 0, max: MAX_LV, kind: 'lv', id: id };
            }
            var pr = Tree.recipeOf(lead, id), dd = Tree.duoFor(lead, id);
            return { name: nm, line: Tree.name(pr[0]) + ' + ' + Tree.name(pr[1]) + ' play together and become ' + nm + '. ' + line,
                hint: dd ? 'Later, a Bond Skill with ' + NAMES[dd[1]] + ' (' + dd[2] + ') makes ' + Tree.name(dd[3]) + '.' : '', have: 0, max: 1, kind: 'hm', id: id };
        }
        var c = D.CARDS[cid];
        return { name: c.name, line: c.line, hint: '', have: this.taken[cid] || 0, max: c.max, kind: 'help', id: cid };
    };
    Night.prototype.can = function (cid) {
        var pre = cid.split(':')[0], id = cid.split(':')[1];
        if (pre === 'new') { return Object.keys(this.skills).length < MAX_HELD && this.skills[id] === undefined && !has(this.combined, id); }
        if (pre === 'lv') { return (this.skills[id] === undefined ? MAX_LV : this.skills[id]) < MAX_LV; }
        if (pre === 'hm') { return has(Tree.ready(this.leadId, this.skills), id); }
        return (this.taken[cid] || 0) < D.CARDS[cid].max;
    };
    Night.prototype.rank = function (cid) {
        var pre = cid.split(':')[0], id = cid.split(':')[1];
        if (pre === 'hm') { return 100; }
        if (pre !== 'new' && pre !== 'lv') { return -1; }
        var r = Tree.recipeWith(this.leadId, id);
        if (!r) { return 0.5; }
        var other = r[1] === id ? r[0] : r[1];
        return (this.skills[id] || 0) + (this.skills[other] || 0) * 1.5 + 0.5;
    };
    Night.prototype.deal = function () {
        this.pendingLevels--;
        var pool = this.odds(), self = this;
        this.handOdds = pool;
        this.hand = Tree.ready(this.leadId, this.skills).map(function (h) { return 'hm:' + h; });
        var ids = Object.keys(pool);
        var want = Math.min(Math.max(3 - this.hand.length, 0), ids.length);
        for (var i = 0; i < want; i++) {
            var left = 0;
            ids.forEach(function (id) { if (!has(self.hand, id)) { left += pool[id]; } });
            var r = this.rng.randf() * left, acc = 0, pick = '';
            for (var j = 0; j < ids.length; j++) {
                if (has(this.hand, ids[j])) { continue; }
                acc += pool[ids[j]];
                pick = ids[j];
                if (r <= acc) { break; }
            }
            if (pick) { this.hand.push(pick); }
        }
        if (!this.hand.length) { this.lead.hp = Math.min(this.lead.hp + 20, this.lead.max); return; }   // every card maxed: a deep breath
        this.hand.sort(function (a, b) { return self.rank(b) - self.rank(a); });
        this.phase = 'setlist';
        this.emit('setlist', this.hand);
        if (this.auto) { this.take(0); }
    };
    Night.prototype.take = function (i) {
        if (this.phase !== 'setlist' || i >= this.hand.length) { return; }
        this.apply(this.hand[i]);
        this.resume();
    };
    Night.prototype.takeHeld = function () {
        if (this.phase !== 'setlist' || !this.held) { return; }
        var id = this.held;
        this.held = '';
        if (this.can(id)) { this.apply(id); }
        this.resume();
    };
    Night.prototype.hold = function (i) {   // Laura: keep one card in the ledger for later
        if (this.phase !== 'setlist' || i >= this.hand.length || this.leadId !== 'laura') { return; }
        this.held = this.hand[i];
        this.hand.splice(i, 1);
        this.say("Laura: Noted. I'll keep " + this.card(this.held).name + ' in the ledger for later.', 2.0);
        if (!this.hand.length) { this.resume(); } else { this.emit('setlist', this.hand); }
    };
    Night.prototype.reroll = function () {
        if (this.phase !== 'setlist') { return; }
        this.noise(15 / this.volGain);
        this.pendingLevels++;
        this.phase = 'play';
        this.deal();
    };
    Night.prototype.resume = function () { this.phase = 'play'; this.emit('resume'); };
    Night.prototype.apply = function (id) {
        var pre = id.split(':')[0], sk = id.split(':')[1], L = this.lead, self = this;
        if (pre === 'new') { this.skills[sk] = 1; this.skillCd[sk] = 0.3; this.emit('card', id); return; }
        if (pre === 'lv') { this.skills[sk] = Math.min((this.skills[sk] || 0) + 1, MAX_LV); this.emit('card', id); return; }
        if (pre === 'hm') {
            Tree.recipeOf(this.leadId, sk).forEach(function (x) { delete self.skills[x]; self.combined.push(x); });
            this.skills[sk] = 1; this.skillCd[sk] = 0.5;
            this.ring(L.p, 360, 0, GOLD);
            this.say('Harmony! ' + Tree.name(sk) + '.', 2.6);
            this.emit('card', id);
            return;
        }
        this.taken[id] = (this.taken[id] || 0) + 1;
        switch (id) {
            case 'encore': this.extra += 1; break;
            case 'crescendo': this.dmgMul += 0.2; break;
            case 'tempo': this.rateMul += 0.12; break;
            case 'reach': this.reach += 0.2; break;
            case 'shoes': this.speed *= 1.12; break;
            case 'trumpet': this.magnet += 70; break;
            case 'thermos': L.max += 25; L.hp = L.max; break;
            case 'muffler': this.volGain *= 0.75; break;
            case 'duet': this.partnerMul += 0.25; break;
            case 'catcher': this.noteMul += 0.2; break;
            case 'bass': this.bass += 1; break;
            case 'lullaby': this.lullaby = true; break;
            case 'metronome': this.metronome += 1; break;
            case 'feedback': this.feedback += 1; break;
            case 'ovation': this.ovation += 1; break;
            case 'afterparty': this.afterparty += 1; break;
            case 'glass': this.dmgMul += 0.35; L.max = Math.max(L.max - 25, 30); L.hp = Math.min(L.hp, L.max); break;
            case 'roadie': this.roadie += 1; this.partnerMul += 0.15; break;
        }
        this.emit('card', id);
    };

    // ------------------------------------------------------------------ the end
    Night.prototype.end = function (dawn) {
        this.phase = 'end';
        this.dawnReached = dawn;
        var d = D.DIFF[this.diff];
        this.endInfo = {
            dawn: dawn, score: Math.round(this.score * d.score), hushed: this.hushed, level: this.level,
            harmonies: this.harmonies, bonds: this.bonds, boss: this.bossBeaten, time: this.playT,
            line: dawn ? DAWN_LINES[this.leadId] : NAP_LINES[this.leadId], lead: this.leadId, partner: this.partnerId
        };
        this.emit('end', this.endInfo);
    };

    // node tests load this file too
    if (typeof module !== 'undefined') { module.exports = { Night: Night, Stage: Stage, Tree: Tree, BOSSES: BOSSES, K: K }; }
    if (typeof Scene_Base === 'undefined') { return; }

    //==================================================================================================================
    // MV: config, drawing, the scene, windows
    //==================================================================================================================
    DataManager._databaseFiles.push({ name: '$dataCQNight', src: CONFIG_FILE });
    function cfg() { return window.$dataCQNight || {}; }
    function hex(c) { c = c || [1, 1, 1]; return ((Math.round(c[0] * 255) << 16) | (Math.round(c[1] * 255) << 8) | Math.round(c[2] * 255)); }
    function css(c, a) { c = c || [1, 1, 1]; return 'rgba(' + Math.round(c[0] * 255) + ',' + Math.round(c[1] * 255) + ',' + Math.round(c[2] * 255) + ',' + (a === undefined ? 1 : a) + ')'; }
    Input.keyMapper[65] = Input.keyMapper[65] || 'left';    // A
    Input.keyMapper[68] = Input.keyMapper[68] || 'right';   // D
    Input.keyMapper[83] = Input.keyMapper[83] || 'down';    // S
    Input.keyMapper[69] = 'cqbond';                         // E
    Input.keyMapper[82] = 'cqreroll';                       // R
    Input.keyMapper[72] = 'cqhold';                         // H
    var wHeld = false;   // W is MV's pagedown: read it ourselves for "up"
    document.addEventListener('keydown', function (ev) { if (ev.keyCode === 87) { wHeld = true; } });
    document.addEventListener('keyup', function (ev) { if (ev.keyCode === 87) { wHeld = false; } });
    window.addEventListener('blur', function () { wHeld = false; });
    var rightHeld = false;
    document.addEventListener('mousedown', function (ev) { if (ev.button === 2) { rightHeld = true; } });
    document.addEventListener('mouseup', function (ev) { if (ev.button === 2) { rightHeld = false; } });
    document.addEventListener('contextmenu', function (ev) { if (SceneManager._scene instanceof Scene_CQNight) { ev.preventDefault(); } });

    // ------------------------------------------------------------------ the view: sprites over the map's tilemap
    function NightView(scene, night) {
        this.scene = scene; this.night = night;
        this.tilemap = scene._spriteset._tilemap;
        this.ground = new PIXI.Graphics(); this.ground.z = 1; this.ground.y = -9999; this.ground.spriteId = -2;   // tells and rings on the ground
        this.top = new PIXI.Graphics(); this.top.z = 9; this.top.spriteId = 1e9;
        this.tilemap.addChild(this.ground);
        this.tilemap.addChild(this.top);
        this.words = new Sprite(new Bitmap(Graphics.width, Graphics.height)); this.words.z = 10;
        scene.addChild(this.words);
        this.actors = {};
        this.echoSprites = {};
        this.crew = [this.makeCrew(night.leadId), this.makeCrew(night.partnerId)];
    }
    NightView.prototype.actorFor = function (id) {
        var map = cfg().actors || {};
        var aid = map[id];
        return aid && $dataActors[aid] ? $dataActors[aid] : null;
    };
    NightView.prototype.makeCrew = function (id) {
        var a = this.actorFor(id), sp = new Sprite();
        sp.anchor.x = 0.5; sp.anchor.y = 1; sp.z = 3;
        sp._cqName = a ? a.characterName : ''; sp._cqIndex = a ? a.characterIndex : 0;
        sp.bitmap = sp._cqName ? ImageManager.loadCharacter(sp._cqName) : null;
        if (!sp.bitmap) {   // no actor for them: a plain marker in their colour
            var b = new Bitmap(36, 54); b.drawCircle(18, 18, 14, css(COLS[id])); b.fillRect(6, 30, 24, 24, css(COLS[id])); sp.bitmap = b;
        }
        this.tilemap.addChild(sp);
        return sp;
    };
    NightView.prototype.screen = function (p) {   // ConQuest units -> tilemap screen pixels
        return v(p.x * K - $gameMap.displayX() * $gameMap.tileWidth(), p.y * K - $gameMap.displayY() * $gameMap.tileHeight());
    };
    NightView.prototype.setCrewFrame = function (sp, face, step, moving) {
        var b = sp.bitmap;
        if (!b || !b.isReady() || !sp._cqName) { return; }
        var big = ImageManager.isBigCharacter(sp._cqName);
        var pw = b.width / (big ? 3 : 12), ph = b.height / (big ? 4 : 8);
        var bx = big ? 0 : (sp._cqIndex % 4) * 3, by = big ? 0 : Math.floor(sp._cqIndex / 4) * 4;
        var pat = moving ? [0, 1, 2, 1][Math.floor(step * 7) % 4] : 1;
        sp.setFrame((bx + pat) * pw, (by + face) * ph, pw, ph);
    };
    NightView.prototype.echoBitmap = function (k) {
        var art = (cfg().echoArt || {})[k];
        if (!art) { return null; }
        return art.folder === 'sv_enemies' ? ImageManager.loadSvEnemy(art.image, art.hue || 0) : ImageManager.loadEnemy(art.image, art.hue || 0);
    };
    NightView.prototype.echoSprite = function (e) {
        var sp = this.echoSprites[e.id];
        if (sp) { return sp; }
        sp = new Sprite(this.echoBitmap(e.k));
        sp.anchor.x = 0.5; sp.anchor.y = 1; sp.z = 3;
        if (!sp.bitmap) {
            var col = { mite: [0.4, 0.8, 0.75], moth: [0.9, 0.9, 0.95], eel: [0.3, 0.5, 0.9], crab: [0.85, 0.65, 0.3], kite: [0.95, 0.9, 0.7], toad: [0.5, 0.7, 0.4], gulper: [0.35, 0.55, 0.4], elite: [0.5, 0.45, 0.6], boss: TIDE }[e.k] || [1, 1, 1];
            var s = Math.max(16, Math.round(e.r * 2 * K)), bm = new Bitmap(s, s);
            bm.drawCircle(s / 2, s / 2, s / 2 - 1, css(col));
            sp.bitmap = bm;
        }
        this.echoSprites[e.id] = sp;
        this.tilemap.addChild(sp);
        return sp;
    };
    NightView.prototype.update = function () {
        var n = this.night, self = this;
        // camera: the map follows the night's camera
        var tw = $gameMap.tileWidth(), th = $gameMap.tileHeight();
        $gameMap.setDisplayPos((n.cam.x * K - Graphics.width / 2) / tw, (n.cam.y * K - Graphics.height / 2) / th);
        // crew
        var L = n.lead, P = n.partner;
        [[this.crew[0], L, true], [this.crew[1], P, false]].forEach(function (c) {
            var sp = c[0], who = c[1], s = self.screen(who.p);
            sp.x = s.x; sp.y = s.y + 6;
            var moving = c[2] ? len(L.v) > 20 : true;
            self.setCrewFrame(sp, who.face, who.step, moving);
            sp.setBlendColor(c[2] && L.hurt > 0 ? [255, 80, 80, 140] : [0, 0, 0, 0]);
            sp.opacity = c[2] && n.shieldT > 0 ? 200 : 255;
        });
        // echoes
        var seen = {};
        n.echoes.forEach(function (e) {
            var sp = self.echoSprite(e), s = self.screen(e.p);
            seen[e.id] = true;
            var art = (cfg().echoArt || {})[e.k], hgt = ((D.ECHO_ART[e.k] || [e.r * 2.6])[0]) * K * (art && art.scale || 1);
            if (e.k === 'boss') { hgt = e.r * 3.4 * K * (art && art.scale || 1); }
            if (e.k === 'elite') { hgt = e.r * 2.4 * K * (art && art.scale || 1); }
            var b = sp.bitmap, k = b && b.height ? hgt / b.height : 1;
            var flip = (e.k === 'crab' || e.k === 'elite') ? 1 : (L.p.x > e.p.x ? -1 : 1);
            if (art && art.facesRight) { flip = -flip; }
            sp.scale.x = k * flip; sp.scale.y = k;
            var lift = (D.ECHO_ART[e.k] ? D.ECHO_ART[e.k][2] : 0) * K;
            if (e.k === 'kite') { lift += (e.alt || 0) * K; } else if (e.air) { lift += 46; }
            var bob = (e.k === 'moth' || e.k === 'kite') ? Math.sin(e.t * 8) * 3 : (e.k === 'mite' ? -Math.max(Math.sin(e.t * 9), 0) * 5 : 0);
            sp.x = s.x; sp.y = s.y + e.r * K * 0.4; sp.pivot.y = (lift - bob) / Math.max(Math.abs(k), 0.01);
            sp.setBlendColor(e.flash > 0 ? [255, 255, 255, 200] : (e.dazed > 0 || e.lm === 'dazed' || e.dizzy > 0 ? [120, 120, 255, 90] : [0, 0, 0, 0]));
            sp.opacity = e.leave ? 160 : 255;
        });
        Object.keys(this.echoSprites).forEach(function (id) {
            if (!seen[id]) { self.tilemap.removeChild(self.echoSprites[id]); delete self.echoSprites[id]; }
        });
        this.drawGround();
        this.drawTop();
        this.drawWords();
    };
    NightView.prototype.drawGround = function () {
        var g = this.ground, n = this.night, self = this;
        g.clear();
        g.position.set(0, 9999); g.y = -9999; g.pivot.y = -9999;
        var S = function (p) { return self.screen(p); };
        n.stage.lamps.forEach(function (lp) { var s = S(lp); g.beginFill(0xffd98a, 0.10); g.drawCircle(s.x, s.y, 130 * K); g.endFill(); });
        n.burns.forEach(function (b) { var s = S(b.p); g.beginFill(0xff7a30, 0.25); g.drawCircle(s.x, s.y, b.r * K); g.endFill(); });
        n.gardens.forEach(function (b) { var s = S(b.p); g.beginFill(0xffa6d6, 0.2); g.drawCircle(s.x, s.y, b.r * K); g.endFill(); });
        if (n.leadId === 'zephir') { var zs = S(n.lead.p); g.lineStyle(2, 0x80e6ff, 0.35); g.drawCircle(zs.x, zs.y, ZEPHIR_FIELD * K); g.lineStyle(0); }
        n.hz.forEach(function (h) {   // tells: a filling shape, solid when it lands
            var k = clamp(h.t / h.tel, 0, 1), col = hex(h.col), s = S(h.p);
            g.lineStyle(3, col, 0.9);
            if (h.kind === 'disc') {
                g.beginFill(col, 0.12 + 0.25 * k); g.drawCircle(s.x, s.y, h.r * K * (h.src === 'kite' ? 1 : 1)); g.endFill();
                g.drawCircle(s.x, s.y, h.r * K * k);
            } else if (h.kind === 'band') {
                g.drawCircle(s.x, s.y, h.r0 * K); g.drawCircle(s.x, s.y, h.r * K);
                g.lineStyle((h.r - h.r0) * K * k, col, 0.22); g.drawCircle(s.x, s.y, (h.r0 + (h.r - h.r0) / 2) * K);
            } else if (h.kind === 'lane') {
                var dir = fromAngle(h.a), o = mul(ortho(dir), h.w / 2), e2 = add(h.p, mul(dir, h.len));
                var pts = [S(add(h.p, o)), S(add(e2, o)), S(sub(e2, o)), S(sub(h.p, o))];
                g.beginFill(col, 0.1 + 0.25 * k); g.moveTo(pts[0].x, pts[0].y);
                for (var i = 1; i < 4; i++) { g.lineTo(pts[i].x, pts[i].y); }
                g.closePath(); g.endFill();
            }
            g.lineStyle(0);
        });
        n.under.forEach(function (u) {   // a gulper under: ripples, then its ring
            var s = S(u.e.p);
            if (u.tel >= 0) { g.lineStyle(3, hex(RIPPLE), 0.9); g.beginFill(hex(RIPPLE), 0.18); g.drawCircle(s.x, s.y, GULP.r * K); g.endFill(); g.lineStyle(0); } else {
                g.lineStyle(2, hex(RIPPLE), 0.5); g.drawCircle(s.x, s.y, 14 + 6 * Math.sin(u.e.t * 10)); g.lineStyle(0);
            }
        });
        n.echoes.forEach(function (e) {   // a kite's mark, a toad's ring
            if (e.k === 'kite' && (e.km === 'aim' || e.km === 'dive')) { var ks = S(e.aimP); g.lineStyle(3, 0xff8c73, 0.9); g.beginFill(0xff8c73, 0.18); g.drawCircle(ks.x, ks.y, KITE_HIT_R * K); g.endFill(); g.lineStyle(0); }
            if (e.k === 'toad' && (e.puff || 0) > 0) { var ts = S(e.p), tk = 1 - e.puff / TOAD_PUFF; g.lineStyle(3, 0xffd15a, 0.9); g.drawCircle(ts.x, ts.y, TOAD_R * K); g.lineStyle(0); g.beginFill(0xffd15a, 0.15); g.drawCircle(ts.x, ts.y, TOAD_R * K * tk); g.endFill(); }
        });
        n.echoes.forEach(function (e) {   // an eel's line before it lunges
            if (e.k === 'eel' && e.lunge > 0 && e.lunge <= 0.7) {
                var a = S(e.p), b = S(add(e.p, mul(e.aim, 300)));
                g.lineStyle(3, 0x6fa8ff, 0.6); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineStyle(0);
            }
        });
        var ls = S(n.lead.p);   // the magnet's reach, faint
        g.lineStyle(1, 0xffffff, 0.08); g.drawCircle(ls.x, ls.y, n.magnet * K); g.lineStyle(0);
    };
    NightView.prototype.drawTop = function () {
        var g = this.top, n = this.night, self = this;
        g.clear();
        g.y = 0; g.pivot.y = 0;
        var S = function (p) { return self.screen(p); };
        n.notes.forEach(function (nt) { var s = S(nt.p); g.beginFill(0xffe680, 1); g.drawCircle(s.x, s.y - 6, 4 + Math.min(nt.val, 4)); g.endFill(); });
        n.drops.forEach(function (dr) { var s = S(dr.p); g.beginFill(dr.kind === 'barley' ? 0xc8f08a : 0x7a5638, 1); g.drawRoundedRect(s.x - 6, s.y - 18, 12, 16, 4); g.endFill(); });
        n.shots.forEach(function (sh) { var s = S(sh.p); g.beginFill(hex(sh.col), 1); g.drawCircle(s.x, s.y - 20, Math.max(3, sh.r * K)); g.endFill(); });
        n.fx.forEach(function (f) {
            var k = f.t / f.dur, s = S(f.p);
            if (f.s) { return; }
            if (f.to) { var e2 = S(f.to); g.lineStyle(Math.max(2, f.w * K * 2 * (1 - k)), hex(f.col), 0.6 * (1 - k)); g.moveTo(s.x, s.y - 16); g.lineTo(e2.x, e2.y - 16); g.lineStyle(0); return; }
            g.lineStyle(3, hex(f.col), 0.8 * (1 - k)); g.drawCircle(s.x, s.y, f.r * K * (0.6 + 0.4 * k)); g.lineStyle(0);
        });
        n.echoes.forEach(function (e) {   // breath bars on the heavy ones
            if ((e.k === 'elite' || e.k === 'crab' || e.k === 'gulper') && e.hp < e.max) {
                var s = S(e.p), w = 34;
                g.beginFill(0x000000, 0.5); g.drawRect(s.x - w / 2, s.y + 6, w, 4); g.endFill();
                g.beginFill(0xffd27a, 1); g.drawRect(s.x - w / 2, s.y + 6, w * Math.max(e.hp / e.max, 0), 4); g.endFill();
            }
        });
    };
    NightView.prototype.drawWords = function () {
        var b = this.words.bitmap, n = this.night, self = this;
        b.clear();
        b.fontSize = 18;
        n.fx.forEach(function (f) {
            if (!f.s) { return; }
            var s = self.screen(f.p), k = f.t / f.dur;
            b.textColor = css(f.col, 1 - k);
            b.drawText(f.s, s.x - 100, s.y - 60 - 30 * k, 200, 24, 'center');
        });
    };
    NightView.prototype.destroy = function () {
        var self = this;
        [this.ground, this.top].concat(this.crew).forEach(function (s) { self.tilemap.removeChild(s); });
        Object.keys(this.echoSprites).forEach(function (id) { self.tilemap.removeChild(self.echoSprites[id]); });
    };

    // ------------------------------------------------------------------ the HUD (redrawn a few times a second)
    function Sprite_NightHud(night) { this.initialize(night); }
    Sprite_NightHud.prototype = Object.create(Sprite.prototype);
    Sprite_NightHud.prototype.constructor = Sprite_NightHud;
    Sprite_NightHud.prototype.initialize = function (night) {
        Sprite.prototype.initialize.call(this, new Bitmap(Graphics.width, Graphics.height));
        this.night = night; this._t = 0;
    };
    Sprite_NightHud.prototype.update = function () {
        Sprite.prototype.update.call(this);
        if (this._t-- > 0) { return; }
        this._t = 4;
        this.redraw();
    };
    Sprite_NightHud.prototype.bar = function (x, y, w, h, k, col, back) {
        var b = this.bitmap;
        b.fillRect(x - 2, y - 2, w + 4, h + 4, 'rgba(20,16,12,0.75)');
        b.fillRect(x, y, w, h, back || 'rgba(255,255,255,0.12)');
        b.fillRect(x, y, Math.round(w * clamp(k, 0, 1)), h, col);
    };
    Sprite_NightHud.prototype.redraw = function () {
        var b = this.bitmap, n = this.night, W = Graphics.width, H = Graphics.height;
        b.clear();
        b.fontSize = 20;
        // top: level and notes
        b.textColor = '#fff4d8';
        b.drawText('Lv ' + n.level, 20, 12, 90, 28);
        this.bar(110, 20, W - 520, 14, n.xp / n.need(), '#ffe27a');
        // song part and time
        var p = n.part(), names = ['Overture', 'Build', 'The Drop', 'Coda', 'Dawn'];
        var left = Math.max(0, Math.ceil(NIGHT - n.songT));
        b.drawText(names[p] + '  ' + Math.floor(left / 60) + ':' + ('0' + (left % 60)).slice(-2), W - 390, 12, 200, 28, 'right');
        b.drawText('Score ' + n.score, W - 180, 12, 160, 28, 'right');
        // bottom left: breath
        var L = n.lead;
        b.drawText(NAMES[n.leadId] + ' · Breath', 20, H - 76, 300, 24);
        this.bar(20, H - 46, 300, 18, L.hp / L.max, L.hp / L.max < 0.3 ? '#ff6b5a' : '#7ee08a');
        b.fontSize = 16;
        b.drawText(Math.max(0, Math.ceil(L.hp)) + ' / ' + Math.round(L.max), 20, H - 47, 300, 20, 'center');
        // Volume
        b.fontSize = 20;
        b.drawText(n.hushing ? 'Volume (hushing)' : 'Volume', 360, H - 76, 260, 24);
        this.bar(360, H - 46, 220, 18, n.vol / 100, n.vol > 70 ? '#ff9a4a' : '#9ad0ff');
        // Duet gauges
        b.drawText(n.bondLead >= 1 && n.bondPartner >= 1 ? 'Bond Skill ready (E)' : 'Duet', W - 340, H - 76, 320, 24, 'right');
        this.bar(W - 330, H - 50, 150, 12, n.bondLead, css(COLS[n.leadId]));
        this.bar(W - 170, H - 50, 150, 12, n.bondPartner, css(COLS[n.partnerId]));
        // boss breath
        var boss = n.echoes.filter(function (e) { return e.k === 'boss'; })[0];
        if (boss) {
            b.drawText(BOSSES[n.bossId].name, W / 2 - 300, 46, 600, 26, 'center');
            this.bar(W / 2 - 300, 76, 600, 12, boss.hp / boss.max, '#7fc8ff');
        }
        // the line someone says
        if (n.lineT > 0 && n.lineS) {
            b.fontSize = 20;
            var tw = Math.min(b.measureTextWidth(n.lineS) + 40, W - 80);
            b.fillRect(W / 2 - tw / 2, H - 140, tw, 34, 'rgba(20,16,12,0.7)');
            b.drawText(n.lineS, W / 2 - tw / 2 + 20, H - 137, tw - 40, 28, 'center');
        }
        // skills held
        b.fontSize = 15;
        var self = this, x = 20;
        Object.keys(n.skills).forEach(function (id) {
            var s = Tree.name(id) + ' ' + n.skills[id];
            var w = b.measureTextWidth(s) + 16;
            b.fillRect(x, H - 108, w, 22, 'rgba(20,16,12,0.6)');
            b.drawText(s, x + 8, H - 107, w, 20);
            x += w + 6;
        });
    };

    // ------------------------------------------------------------------ the Setlist window
    function Window_Setlist() { this.initialize.apply(this, arguments); }
    Window_Setlist.prototype = Object.create(Window_Selectable.prototype);
    Window_Setlist.prototype.constructor = Window_Setlist;
    Window_Setlist.prototype.initialize = function (night) {
        this.night = night;
        var w = Math.min(Graphics.boxWidth - 80, 1080), h = 380;
        Window_Selectable.prototype.initialize.call(this, (Graphics.boxWidth - w) / 2, (Graphics.boxHeight - h) / 2 - 20, w, h);
        this.refresh();
        this.select(0);
        this.activate();
    };
    Window_Setlist.prototype.items = function () {
        var n = this.night, out = n.hand.slice();
        if (n.held) { out.push('held'); }
        out.push('reroll');
        return out;
    };
    Window_Setlist.prototype.maxItems = function () { return this.night ? this.items().length : 0; };
    Window_Setlist.prototype.maxCols = function () { return Math.max(this.night.hand.length, 1); };
    Window_Setlist.prototype.itemHeight = function () { return 250; };
    Window_Setlist.prototype.itemRect = function (index) {
        var cards = this.night.hand.length, cw = this.contentsWidth();
        if (index < cards) {
            var w = Math.floor((cw - (cards - 1) * 12) / cards);
            return new Rectangle(index * (w + 12), 34, w, 250);
        }
        var extra = index - cards, n = this.maxItems() - cards, bw = 300;
        var x0 = (cw - n * bw - (n - 1) * 12) / 2;
        return new Rectangle(x0 + extra * (bw + 12), 296, bw, 36);
    };
    Window_Setlist.prototype.maxPageRows = function () { return 99; };   // cards and buttons all show at once, no scrolling
    Window_Setlist.prototype.topIndex = function () { return 0; };
    Window_Setlist.prototype.ensureCursorVisible = function () {};
    Window_Setlist.prototype.cursorDown = function () { if (this.index() < this.night.hand.length) { this.select(this.night.hand.length); } };
    Window_Setlist.prototype.cursorUp = function () { if (this.index() >= this.night.hand.length) { this.select(0); } };
    Window_Setlist.prototype.cursorRight = function () { if (this.index() < this.maxItems() - 1) { this.select(this.index() + 1); } };
    Window_Setlist.prototype.cursorLeft = function () { if (this.index() > 0) { this.select(this.index() - 1); } };
    Window_Setlist.prototype.refresh = function () {
        this.contents.clear();
        this.resetFontSettings();
        this.changeTextColor(this.systemColor());
        var title = 'Setlist · Level ' + this.night.level + (this.night.leadId === 'laura' ? '   (H: Laura holds the card)' : '') + '   (R: reroll)';
        this.drawText(title, 0, 0, this.contentsWidth(), 'center');
        this.drawAllItems();
    };
    Window_Setlist.prototype.drawItem = function (index) {
        var n = this.night, id = this.items()[index], r = this.itemRect(index);
        this.resetFontSettings();
        if (id === 'reroll' || id === 'held') {
            this.contents.fillRect(r.x, r.y, r.width, r.height, 'rgba(255,255,255,0.08)');
            this.changeTextColor(this.normalColor());
            var s = id === 'reroll' ? 'Reroll (+15 Volume)' : 'Use held: ' + n.card(n.held).name;
            this.drawText(s, r.x, r.y, r.width, 'center');
            return;
        }
        var c = n.card(id), odds = n.handOdds && n.handOdds[id] !== undefined ? Math.round(n.handOdds[id] * 1000) / 10 + '%' : (c.kind === 'hm' ? 'ready' : '');
        this.contents.fillRect(r.x, r.y, r.width, r.height, c.kind === 'hm' ? 'rgba(255,210,120,0.18)' : 'rgba(255,255,255,0.08)');
        this.contents.fontSize = 22;
        this.changeTextColor(c.kind === 'hm' ? this.textColor(17) : this.normalColor());
        this.drawText(c.name, r.x + 10, r.y + 6, r.width - 20);
        this.contents.fontSize = 16;
        this.changeTextColor(this.systemColor());
        this.drawText((c.kind === 'help' ? 'Helper' : c.kind === 'hm' ? 'Harmony' : c.kind === 'lv' ? 'Level up' : 'New skill') + (c.max > 1 ? '  ' + c.have + '/' + c.max : ''), r.x + 10, r.y + 38, r.width - 20);
        this.drawText(odds ? 'Odds ' + odds : '', r.x + 10, r.y + 38, r.width - 20, 'right');
        this.changeTextColor(this.normalColor());
        this.drawWrapped(c.line, r.x + 10, r.y + 70, r.width - 20, 5);
        if (c.hint) { this.changeTextColor(this.textColor(24)); this.drawWrapped(c.hint, r.x + 10, r.y + 196, r.width - 20, 2); }
    };
    Window_Setlist.prototype.drawWrapped = function (text, x, y, w, maxLines) {
        var words = String(text).split(' '), line = '', lines = 0, lh = 22;
        for (var i = 0; i < words.length; i++) {
            var t = line ? line + ' ' + words[i] : words[i];
            if (this.textWidth(t) > w && line) {
                this.drawText(line, x, y + lines * lh, w);
                lines++; line = words[i];
                if (lines >= maxLines) { return; }
            } else { line = t; }
        }
        if (line && lines < maxLines) { this.drawText(line, x, y + lines * lh, w); }
    };

    // ------------------------------------------------------------------ pause
    function Window_NightPause() { this.initialize.apply(this, arguments); }
    Window_NightPause.prototype = Object.create(Window_Command.prototype);
    Window_NightPause.prototype.constructor = Window_NightPause;
    Window_NightPause.prototype.initialize = function () { Window_Command.prototype.initialize.call(this, 0, 0); };
    Window_NightPause.prototype.windowWidth = function () { return 360; };
    Window_NightPause.prototype.makeCommandList = function () { this.addCommand('Resume', 'resume'); this.addCommand('End the night here', 'end'); };

    // ------------------------------------------------------------------ the end card
    function Window_NightEnd() { this.initialize.apply(this, arguments); }
    Window_NightEnd.prototype = Object.create(Window_Command.prototype);
    Window_NightEnd.prototype.constructor = Window_NightEnd;
    Window_NightEnd.prototype.initialize = function (info) {
        this.info = info;
        Window_Command.prototype.initialize.call(this, 0, 0);
        this.x = (Graphics.boxWidth - this.width) / 2; this.y = (Graphics.boxHeight - this.height) / 2;
    };
    Window_NightEnd.prototype.windowWidth = function () { return 560; };
    Window_NightEnd.prototype.numVisibleRows = function () { return 1; };
    Window_NightEnd.prototype.windowHeight = function () { return 360; };
    Window_NightEnd.prototype.makeCommandList = function () { this.addCommand(this.info.dawn ? 'Take a bow' : 'Wake up', 'ok'); };
    Window_NightEnd.prototype.itemRect = function (index) { return new Rectangle(0, this.contentsHeight() - this.itemHeight(), this.contentsWidth(), this.itemHeight()); };
    Window_NightEnd.prototype.refresh = function () {
        Window_Command.prototype.refresh.call(this);
        var i = this.info;
        if (!i) { return; }
        this.changeTextColor(this.systemColor());
        this.drawText(i.dawn ? 'Dawn over Enetia' : 'The crew naps till dawn', 0, 0, this.contentsWidth(), 'center');
        this.changeTextColor(this.normalColor());
        var rows = [['Score', i.score], ['Echoes hushed', i.hushed], ['Level', i.level], ['Harmonies', i.harmonies], ['Bond Skills', i.bonds], ['Boss', i.boss ? 'sent home' : 'took a bow']];
        var self = this;
        rows.forEach(function (r, k) { self.drawText(r[0], 40, 44 + k * 30, 300); self.drawText(String(r[1]), 40, 44 + k * 30, self.contentsWidth() - 80, 'right'); });
        this.contents.fontSize = 18;
        this.drawText(NAMES[i.lead] + ': ' + i.line, 0, 232, this.contentsWidth(), 'center');
        this.resetFontSettings();
    };

    // ------------------------------------------------------------------ the scene
    function Scene_CQNight() { this.initialize.apply(this, arguments); }
    Scene_CQNight.prototype = Object.create(Scene_Base.prototype);
    Scene_CQNight.prototype.constructor = Scene_CQNight;
    Scene_CQNight.prototype.prepare = function (opts) { this._opts = opts || {}; };
    Scene_CQNight.prototype.create = function () {
        Scene_Base.prototype.create.call(this);
        var o = this._opts || {}, stageCfg = (cfg().stages || {})[o.stage] || {};
        this._saved = { x: $gameMap.displayX(), y: $gameMap.displayY() };
        this._spriteset = new Spriteset_Map();
        this.addChild(this._spriteset);
        this._spriteset._characterSprites.forEach(function (s) { s.update = function () { this.visible = false; }; s.visible = false; });   // the map's people sit the night out
        this.night = new Night({ stage: Stage.fromGameMap(stageCfg), lead: o.lead || stageCfg.lead, partner: o.partner || stageCfg.partner,
            diff: o.diff || stageCfg.diff, boss: stageCfg.boss || 'undertow', local: stageCfg.local === undefined ? 'gulper' : stageCfg.local,
            auto: !!o.auto, seed: o.seed, tune: stageCfg.tune });
        CQ.Night.current = this.night;
        this.view = new NightView(this, this.night);
        this.hud = new Sprite_NightHud(this.night);
        this.addChild(this.hud);
        this.createWindowLayer();
        var self = this;
        this.night.listeners.setlist = function () { self.openSetlist(); };
        this.night.listeners.resume = function () { self.closeSetlist(); };
        this.night.listeners.end = function (info) { self.openEnd(info); };
        this.night.listeners.sfx = function (k) { self.sfx(k); };
        this.night.listeners.levelUp = function () { self.sfx('level'); };
        this.night.listeners.bond = function () { self.sfx('bond'); };
        this.night.listeners.ouch = function () { self.sfx('ouch'); };
    };
    Scene_CQNight.prototype.start = function () {
        Scene_Base.prototype.start.call(this);
        this.startFadeIn(this.fadeSpeed(), false);
        var bgm = (cfg().stages || {})[(this._opts || {}).stage];
        if (bgm && bgm.bgm) { AudioManager.playBgm({ name: bgm.bgm, volume: 90, pitch: 100, pan: 0 }); }
    };
    Scene_CQNight.prototype.sfx = function (k) {
        var s = (cfg().sounds || {})[k];
        if (s && !this.night.auto) { AudioManager.playSe({ name: s, volume: 70, pitch: 100, pan: 0 }); }
    };
    Scene_CQNight.prototype.readInput = function () {
        var n = this.night, d = v(0, 0);
        if (Input.isPressed('left')) { d.x -= 1; }
        if (Input.isPressed('right')) { d.x += 1; }
        if (Input.isPressed('up') || wHeld) { d.y -= 1; }
        if (Input.isPressed('down')) { d.y += 1; }
        if (d.x === 0 && d.y === 0 && TouchInput.isPressed() && !rightHeld) {   // hold the mouse or a finger on the stage
            var tw = $gameMap.tileWidth(), th = $gameMap.tileHeight();
            var wx = (TouchInput.x + $gameMap.displayX() * tw) / K, wy = (TouchInput.y + $gameMap.displayY() * th) / K;
            var to = sub(v(wx, wy), n.lead.p);
            if (len(to) > 14) { d = mul(norm(to), clamp(len(to) / 60, 0.3, 1)); }
        }
        n.input.dir = d;
        n.input.hush = Input.isPressed('shift') || rightHeld;
        if (Input.isTriggered('cqbond')) { n.bond(); }
    };
    Scene_CQNight.prototype.update = function () {
        var n = this.night;
        if (this._fresh) { this._fresh.activate(); this._fresh = null; }   // opened last frame: listens from now on
        if (n.phase === 'play' && !this._pause) {
            this.readInput();
            for (var i = 0; i < (CQ.Night.steps || 1) && n.phase === 'play'; i++) { n.tick(1 / 60); }   // steps > 1: test runs only
            if (Input.isTriggered('cancel') || Input.isTriggered('menu')) { this.openPause(); }
        } else if (n.phase === 'setlist' && this._setlist) {
            if (Input.isTriggered('cqreroll')) { n.reroll(); } else if (Input.isTriggered('cqhold')) { n.hold(Math.min(this._setlist.index(), n.hand.length - 1)); }
        }
        this.view.update();
        Scene_Base.prototype.update.call(this);
    };
    // A window opened by a key press would read that same press in its first frame (Escape would close the pause at
    // once): it waits one frame before it listens.
    Scene_CQNight.prototype.addFresh = function (w) { w.deactivate(); this._fresh = w; this.addWindow(w); };
    Scene_CQNight.prototype.openSetlist = function () {
        this.closeSetlist();
        this._setlist = new Window_Setlist(this.night);
        var self = this;
        this._setlist.setHandler('ok', function () {
            var id = self._setlist.items()[self._setlist.index()];
            if (id === 'reroll') { self.night.reroll(); } else if (id === 'held') { self.night.takeHeld(); } else { self.night.take(self._setlist.index()); }
        });
        this.addFresh(this._setlist);
        this.sfx('deal');
    };
    Scene_CQNight.prototype.closeSetlist = function () {
        if (this._setlist) { this._windowLayer.removeChild(this._setlist); this._setlist = null; }
    };
    Scene_CQNight.prototype.openPause = function () {
        var w = new Window_NightPause(), self = this;
        w.x = (Graphics.boxWidth - w.width) / 2; w.y = (Graphics.boxHeight - w.height) / 2;
        w.setHandler('resume', function () { self._windowLayer.removeChild(w); self._pause = null; });
        w.setHandler('cancel', function () { self._windowLayer.removeChild(w); self._pause = null; });
        w.setHandler('end', function () { self._windowLayer.removeChild(w); self._pause = null; self.night.end(false); });
        this._pause = w;
        this.addFresh(w);
    };
    Scene_CQNight.prototype.openEnd = function (info) {
        this.closeSetlist();
        var w = new Window_NightEnd(info), self = this;
        w.setHandler('ok', function () { self.finish(info); });
        this.addFresh(w);
        this._end = w;
        if (this.night.auto) { setTimeout(function () { self.finish(info); }, 1500); }
    };
    Scene_CQNight.prototype.finish = function (info) {
        if (this._finished) { return; }
        this._finished = true;
        var vars = cfg().variables || {};
        if (vars.score) { $gameVariables.setValue(vars.score, info.score); }
        if (vars.dawn) { $gameVariables.setValue(vars.dawn, info.dawn ? 1 : 0); }
        CQ.Night.last = info;
        this.view.destroy();
        $gameMap.setDisplayPos(this._saved.x, this._saved.y);
        this.popScene();
    };
    Scene_CQNight.prototype.terminate = function () { Scene_Base.prototype.terminate.call(this); CQ.Night.current = null; };
    window.Scene_CQNight = Scene_CQNight;

    // ------------------------------------------------------------------ ways in
    // Start a night on the map that is loaded now (call from a map event), or on a stage's map (transfers first).
    CQ.Night.start = function (opts) {
        opts = opts || {};
        var st = (cfg().stages || {})[opts.stage] || {};
        if (st.mapId && $gameMap.mapId() !== st.mapId) {
            var sx = st.start ? st.start[0] : $gamePlayer.x, sy = st.start ? st.start[1] : $gamePlayer.y;
            $gamePlayer.reserveTransfer(st.mapId, sx, sy, 2, 2);
            CQ.Night._pending = opts;
            return;
        }
        SceneManager.push(Scene_CQNight);
        SceneManager.prepareNextScene(opts);
    };
    var _Scene_Map_update = Scene_Map.prototype.update;
    Scene_Map.prototype.update = function () {
        _Scene_Map_update.call(this);
        if (CQ.Night._pending && !$gamePlayer.isTransferring() && this.isActive()) {
            var o = CQ.Night._pending; CQ.Night._pending = null;
            CQ.Night.start(o);
        }
    };
    var _pluginCommand = Game_Interpreter.prototype.pluginCommand;
    Game_Interpreter.prototype.pluginCommand = function (command, args) {
        _pluginCommand.call(this, command, args);
        if (command === 'CQNight' && args[0] === 'start') {
            CQ.Night.start({ stage: args[1], lead: args[2], partner: args[3], diff: args[4] });
            this.wait(2);
        }
    };
    // A title command for testing the night without playing up to it.
    var TITLE = PARAMS['Title command'];
    if (TITLE) {
        var _makeCommandList = Window_TitleCommand.prototype.makeCommandList;
        Window_TitleCommand.prototype.makeCommandList = function () { _makeCommandList.call(this); this.addCommand(TITLE, 'cqnight'); };
        var _createCommandWindow = Scene_Title.prototype.createCommandWindow;
        Scene_Title.prototype.createCommandWindow = function () {
            _createCommandWindow.call(this);
            this._commandWindow.setHandler('cqnight', function () {
                DataManager.setupNewGame();
                var st = cfg().test || {};
                CQ.Night._pending = { stage: st.stage, lead: st.lead, partner: st.partner, diff: st.diff };
                var s = (cfg().stages || {})[st.stage] || {};
                if (s.mapId) { $gamePlayer.reserveTransfer(s.mapId, s.start ? s.start[0] : 0, s.start ? s.start[1] : 0, 2, 0); }
                this._commandWindow.close();
                this.fadeOutAll();
                SceneManager.goto(Scene_Map);
            }.bind(this));
        };
    }
})();
