//=============================================================================
// CQ_Summon.js
// Contrary Quest: the Teraspark summon at the temple (on the map, with sprites)
//=============================================================================
/*:
 * @plugindesc v0.2 Teraspark summon: offer Terasparks to the crystal cluster,
 * sparks dance, a beam lights doors, walk up to open them. Our own look only.
 * @author Contrary Quest studio
 *
 * @param Teraspark variable
 * @desc Game variable holding the party's Terasparks. 0 = the plugin keeps its own count (CQ.Summon.addSparks).
 * @type variable
 * @default 0
 *
 * @param Price per portal
 * @desc Terasparks for one portal (one summon). Dex D140 is still open.
 * @type number
 * @min 1
 * @default 1
 *
 * @param Most portals at once
 * @type number
 * @min 1
 * @max 10
 * @default 10
 *
 * @param Odds 3/4/5
 * @desc Per cent for 3, 4 and 5 stars, in that order. Dex D138 (Office pick 75/22/3) is still open.
 * @default 75,22,3
 *
 * @param 6 star chance
 * @desc One in this many (Nero 1 Jan: 1 in 10,000).
 * @type number
 * @default 10000
 *
 * @param 5 star pity
 * @desc A 5 star is sure after this many summons without one. Dex D137 (Office pick 90) is still open.
 * @type number
 * @default 90
 *
 * @param 6 star pity
 * @desc Nero 1 Jan: pity at 10,000.
 * @type number
 * @default 10000
 *
 * @param Door sheet
 * @desc Character sheet for the doors (img/characters). Empty = glowing rings on the floor instead of doors.
 * @type file
 * @dir img/characters/
 * @default !fsm_Door12
 *
 * @param Door index
 * @desc Which door on the sheet (0-7, like an event's character index).
 * @type number
 * @default 4
 *
 * @param Door pattern
 * @desc Which column of that door (0-2). On REFMAP door sheets 1 is the one with light behind it.
 * @type number
 * @default 1
 *
 * @param Door arc
 * @desc Width and depth in tiles of the half circle the doors stand on, behind and beside the crystals.
 * The column in front of the crystals and the ones beside it stay clear.
 * @default 6.5,4
 *
 * @param Door sound
 * @desc Sound when a door swings open (audio/se). Empty = none.
 * @default Door1
 *
 * @param Portal region
 * @desc Optional: region id of floor tiles for the portals. When the map has such tiles they are used
 * instead of the half circle (nearest to the crystals first).
 * @type number
 * @default 30
 *
 * @param Altar region
 * @desc Region id of the tiles by the crystals. Standing there while portals are open opens the rest. 0 = off.
 * @type number
 * @default 31
 *
 * @param Trinkets
 * @desc 3 star: item ids, comma separated. One is given per 3 star.
 * @default 1,2,3
 *
 * @param Monsters
 * @desc 4 star, one per line: Name=CharacterSheet:index (only monsters that have map sprites, Nero 1 Jan).
 * @type note
 * @default ""
 *
 * @param Hero classes
 * @desc 5 star, one hero per line: Actor name=class id,class id. A 5 star unlocks the next locked class of a hero
 * the story has already brought into the party.
 * @type note
 * @default ""
 *
 * @param Axioms
 * @desc 6 star, one per line: Name=CharacterSheet:index. Empty = a sealed Law (no Axiom art yet, Dex D139).
 * @type note
 * @default ""
 *
 * @param Font
 * @desc Font face for the cards (the game's own font).
 * @default GameFont
 *
 * @param Sounds
 * @desc offer,hum,beam,open,rare (files in audio/se). Leave a name empty for silence.
 * @default CQSM_offer,CQSM_hum,CQSM_beam,CQSM_open,CQSM_rare
 *
 * @help
 * Event on the crystal cluster (its own graphic comes from the map's tiles or an event picture):
 *   Note: <summon crystal>
 *   Page: Plugin Command  CQSummon offer
 *
 * The portals are doors. Three ways to place them, first match wins:
 *   1. Events with the note <summon door>: real doors the mapper put in the temple. With a picture of
 *      their own, that door swings open (its four rows, like any MV door); with no picture, the plugin
 *      draws the Door sheet there.
 *   2. Tiles with the Portal region.
 *   3. Nothing placed: the doors appear on a half circle behind and beside the crystals (Door arc),
 *      keeping the path in front of the crystals clear.
 * Doors block the way. Walk into one (or face it and press OK) to open it.
 *
 * CQSummon offer    Opens the offer card (how many portals). While portals are open, it opens the rest.
 * CQSummon add N    Gives N Terasparks (when the plugin keeps its own count).
 *
 * Script: CQ.Summon.sparks(), CQ.Summon.addSparks(n), CQ.Summon.record() (pity counts, town monsters,
 * unlocked classes, Axioms, log).
 *
 * Results are rolled, charged and given when the crystals take the offering; the rest is what you see.
 * Reduced motion (CQ_FieldFeel's setting) keeps the sequence but drops flashes and most particles.
 * No stock windows: every card is drawn by this plugin.
 */

var Imported = Imported || {};
Imported.CQ_Summon = '0.2.0';
var CQ = CQ || {};

(function() {
'use strict';
if (CQ.Summon) return;              // load once
var S = CQ.Summon = {};

// ---------------------------------------------------------------- parameters
var P = PluginManager.parameters('CQ_Summon');
function lines(v) {
    var s = String(v || '');
    try { if (s.charAt(0) === '"') s = JSON.parse(s); } catch (e) {}
    return s.split(/\r?\n/).map(function(l) { return l.trim(); }).filter(Boolean);
}
function sheet(l) {                 // Name=Sheet:index
    var m = /^(.+?)\s*=\s*([^:]+?)\s*(?::\s*(\d+))?$/.exec(l);
    return m ? { name: m[1], sheet: m[2], index: Number(m[3] || 0) } : null;
}
var odds = String(P['Odds 3/4/5'] || '75,22,3').split(',').map(Number);
var snd = String(P['Sounds'] || '').split(',').map(function(s) { return s.trim(); });
S.cfg = {
    sparkVar: Number(P['Teraspark variable'] || 0),
    price: Math.max(1, Number(P['Price per portal'] || 1)),
    most: Math.max(1, Math.min(10, Number(P['Most portals at once'] || 10))),
    odds: { 3: odds[0] || 0, 4: odds[1] || 0, 5: odds[2] || 0 },
    rate6: Math.max(1, Number(P['6 star chance'] || 10000)),
    pity5: Math.max(1, Number(P['5 star pity'] || 90)),
    pity6: Math.max(1, Number(P['6 star pity'] || 10000)),
    region: Number(P['Portal region'] || 30),
    altar: Number(P['Altar region'] || 0),
    door: { sheet: String(P['Door sheet'] === undefined ? '!fsm_Door12' : P['Door sheet']).trim(),
            index: Number(P['Door index'] === undefined ? 4 : P['Door index']) || 0,
            pattern: Number(P['Door pattern'] === undefined ? 1 : P['Door pattern']) || 0,
            sound: String(P['Door sound'] === undefined ? 'Door1' : P['Door sound']).trim() },
    arc: String(P['Door arc'] || '6.5,4').split(',').map(Number),
    trinkets: String(P['Trinkets'] || '').split(',').map(Number).filter(function(n) { return n > 0; }),
    monsters: lines(P['Monsters']).map(sheet).filter(Boolean),
    heroes: lines(P['Hero classes']).map(function(l) {
        var m = /^(.+?)\s*=\s*(.+)$/.exec(l);
        return m ? { name: m[1], classes: m[2].split(',').map(Number).filter(function(n) { return n > 0; }) } : null;
    }).filter(Boolean),
    axioms: lines(P['Axioms']).map(sheet).filter(Boolean),
    font: String(P['Font'] || 'GameFont'),
    se: { offer: snd[0] || '', hum: snd[1] || '', beam: snd[2] || '', open: snd[3] || '', rare: snd[4] || '' }
};
var INK = '#3b2a1f', PAPER = '#f7f0de', SOFT = '#7a6450', SPARK = '#bfe9ff';
var TIER = { 3: '#d9955a', 4: '#b9c8da', 5: '#ffd34d', 6: 'prism' };
var TIER_WORD = { 3: 'Trinket', 4: 'Monster', 5: 'Hero', 6: 'Axiom' };

// ---------------------------------------------------------------- record (saved with the game)
S.record = function() {
    var r = $gameSystem._cqSummon;
    if (!r) r = $gameSystem._cqSummon = { sparks: 0, pity5: 0, pity6: 0, total: 0, town: [], axioms: [], classes: {}, log: [] };
    return r;
};
S.sparks = function() { return S.cfg.sparkVar ? $gameVariables.value(S.cfg.sparkVar) : S.record().sparks; };
S.addSparks = function(n) {
    if (S.cfg.sparkVar) $gameVariables.setValue(S.cfg.sparkVar, Math.max(0, $gameVariables.value(S.cfg.sparkVar) + n));
    else S.record().sparks = Math.max(0, S.record().sparks + n);
};
S.calm = function() { return !!ConfigManager.cqffCalm; };
S.rng = Math.random;                // the bench swaps this for a seeded one
S.force = null;                     // bench only: an array of tiers to hand out next
function se(key, pitch, vol) {
    var name = S.cfg.se[key];
    if (name) AudioManager.playSe({ name: name, volume: vol || 90, pitch: pitch || 100, pan: 0 });
}

// ---------------------------------------------------------------- the roll (pure apart from the record)
function heroPool(taken) {
    // heroes the story has brought into the party, with a class still locked
    var rec = S.record(), out = [];
    $gameParty.allMembers().forEach(function(a) {
        var h = S.cfg.heroes.filter(function(x) { return x.name === a.name(); })[0];
        if (!h) return;
        var have = (rec.classes[a.actorId()] || []).concat(taken[a.actorId()] || []);
        var next = h.classes.filter(function(c) { return have.indexOf(c) < 0 && c !== a._classId; })[0];
        if (next) out.push({ actor: a, classId: next });
    });
    return out;
}
function pick(list) { return list[Math.floor(S.rng() * list.length) % list.length]; }

S.rollTier = function(rec, canHero) {
    // one summon: advances both pity counts, returns 3-6
    rec.pity5++; rec.pity6++;
    var forced = S.force && S.force.length ? S.force.shift() : 0;
    if (forced === 6 || (!forced && (rec.pity6 >= S.cfg.pity6 || S.rng() < 1 / S.cfg.rate6))) { rec.pity6 = 0; return 6; }
    var r = S.rng() * 100, o = S.cfg.odds;
    var five = forced ? forced === 5 : (rec.pity5 >= S.cfg.pity5 || r < o[5]);
    if (five && canHero()) { rec.pity5 = 0; return 5; }
    if (forced) return forced === 5 ? 4 : forced;   // no hero ready: a monster, pity keeps counting
    return r < o[5] + o[4] || five ? 4 : 3;
};

S.roll = function(n) {
    var rec = S.record(), taken = {}, out = [];
    for (var i = 0; i < n; i++) {
        var tier = S.rollTier(rec, function() { return heroPool(taken).length > 0; });
        var res = { tier: tier };
        if (tier === 3) {
            var id = S.cfg.trinkets.length ? pick(S.cfg.trinkets) : 0, item = $dataItems[id];
            res.kind = 'trinket'; res.itemId = id; res.name = item ? item.name : 'A small useful thing'; res.icon = item ? item.iconIndex : 0;
            if (item) $gameParty.gainItem(item, 1);
        } else if (tier === 4) {
            var m = S.cfg.monsters.length ? pick(S.cfg.monsters) : { name: 'A monster', sheet: '', index: 0 };
            res.kind = 'monster'; res.name = m.name; res.sheet = m.sheet; res.index = m.index;
            rec.town.push(m.name);
        } else if (tier === 5) {
            var h = pick(heroPool(taken)), a = h.actor, cls = $dataClasses[h.classId];
            (taken[a.actorId()] = taken[a.actorId()] || []).push(h.classId);
            res.kind = 'hero'; res.actorId = a.actorId(); res.name = a.name(); res.classId = h.classId;
            res.className = cls ? cls.name : 'a new Class'; res.sheet = a.characterName(); res.index = a.characterIndex();
            (rec.classes[a.actorId()] = rec.classes[a.actorId()] || []).push(h.classId);
            if (a.unlockClass) a.unlockClass(h.classId);          // Yanfly Class Change Core, when present
        } else {
            var x = S.cfg.axioms.length ? pick(S.cfg.axioms) : null;
            res.kind = 'axiom'; res.sealed = !x; res.name = x ? x.name : 'A sealed Law';
            res.sheet = x ? x.sheet : ''; res.index = x ? x.index : 0;
            rec.axioms.push(res.name);
        }
        rec.total++;
        out.push(res);
    }
    rec.log.push({ day: $gameVariables.value(2) || 0, got: out.map(function(r) { return r.tier + ':' + r.name; }) });
    if (rec.log.length > 50) rec.log.shift();
    return out;
};

// ---------------------------------------------------------------- bitmaps (effects only, drawn here)
var cache = {};
function bm(key, w, h, draw) {
    if (cache[key]) return cache[key];
    var b = new Bitmap(w, h);
    draw(b._context, w, h);
    b._setDirty();
    return (cache[key] = b);
}
function rgba(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
}
function hue(deg) {                // a blend colour going round the colour wheel
    var h = (deg % 360) / 60, x = 1 - Math.abs(h % 2 - 1), c = [[1, x, 0], [x, 1, 0], [0, 1, x], [0, x, 1], [x, 0, 1], [1, 0, x]][Math.floor(h) % 6];
    return [Math.round(c[0] * 255), Math.round(c[1] * 255), Math.round(c[2] * 255), 150];
}
function glowBm(col) {
    return bm('glow' + col, 128, 128, function(c) {
        var g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
        g.addColorStop(0, rgba(col, 0.95)); g.addColorStop(0.25, rgba(col, 0.55)); g.addColorStop(1, rgba(col, 0));
        c.fillStyle = g; c.fillRect(0, 0, 128, 128);
    });
}
function moteBm() {
    return bm('mote', 14, 20, function(c) {
        c.fillStyle = rgba(SPARK, 0.95); c.beginPath(); c.moveTo(7, 0); c.lineTo(13, 10); c.lineTo(7, 20); c.lineTo(1, 10); c.closePath(); c.fill();
        c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(7, 4); c.lineTo(10, 10); c.lineTo(7, 16); c.lineTo(4, 10); c.closePath(); c.fill();
    });
}
function ringBm(col) {
    return bm('ring' + col, 96, 48, function(c) {
        var prism = col === 'prism';
        for (var k = 0; k < 3; k++) {
            c.lineWidth = [9, 5, 2][k];
            c.strokeStyle = prism ? 'rgba(255,255,255,' + [0.25, 0.5, 1][k] + ')' : rgba(col, [0.25, 0.55, 1][k]);
            if (prism && k === 1) {
                var g = c.createLinearGradient(0, 0, 96, 0);
                ['#ff8a8a', '#ffd34d', '#8df0a0', '#8ad0ff', '#c89bff', '#ff8a8a'].forEach(function(h, i) { g.addColorStop(i / 5, h); });
                c.strokeStyle = g; c.lineWidth = 6;
            }
            c.beginPath(); c.ellipse(48, 24, 40, 17, 0, 0, Math.PI * 2); c.stroke();
        }
        var f = c.createRadialGradient(48, 24, 0, 48, 24, 40);
        f.addColorStop(0, prism ? 'rgba(255,255,255,0.55)' : rgba(col, 0.5)); f.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = f; c.beginPath(); c.ellipse(48, 24, 38, 16, 0, 0, Math.PI * 2); c.fill();
    });
}
function beamBm() {
    return bm('beam', 40, 256, function(c) {
        var g = c.createLinearGradient(0, 0, 40, 0);
        g.addColorStop(0, 'rgba(191,233,255,0)'); g.addColorStop(0.35, 'rgba(191,233,255,0.7)');
        g.addColorStop(0.5, 'rgba(255,255,255,1)'); g.addColorStop(0.65, 'rgba(191,233,255,0.7)'); g.addColorStop(1, 'rgba(191,233,255,0)');
        c.fillStyle = g; c.fillRect(0, 0, 40, 256);
    });
}
function sigilBm() {
    return bm('sigil', 72, 72, function(c) {
        c.translate(36, 36); c.lineWidth = 3; c.strokeStyle = '#ffffff'; c.lineJoin = 'round';
        for (var t = 0; t < 2; t++) {
            c.beginPath();
            for (var i = 0; i < 3; i++) { var a = t * Math.PI / 3 + i * 2 * Math.PI / 3 - Math.PI / 2; c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 28, Math.sin(a) * 28); }
            c.closePath(); c.stroke();
        }
        c.beginPath(); c.arc(0, 0, 9, 0, Math.PI * 2); c.stroke();
        c.beginPath(); c.arc(0, 0, 33, 0, Math.PI * 2); c.stroke();
    });
}

// ---------------------------------------------------------------- map helpers
function tw() { return $gameMap.tileWidth(); }
function th() { return $gameMap.tileHeight(); }
function sx(mx) { return ($gameMap.adjustX(mx) + 0.5) * tw(); }
function sy(my) { return ($gameMap.adjustY(my) + 0.5) * th(); }
function crystalEvent() {
    return $gameMap.events().filter(function(e) { return e.event() && /<summon crystal>/i.test(e.event().note || ''); })[0] || null;
}
function near(cx, cy) { return function(a, b) { return Math.hypot(a.x - cx, (a.y - cy) * 1.2) - Math.hypot(b.x - cx, (b.y - cy) * 1.2) || a.x - b.x; }; }
function doorEvents() {
    return $gameMap.events().filter(function(e) { return e.event() && /<summon door>/i.test(e.event().note || ''); });
}
function floorOk(x, y, taken) {
    if (!$gameMap.isValid(x, y) || !$gameMap.isPassable(x, y, 2) || taken[x + ',' + y]) return false;
    if ($gameMap.eventsXyNt(x, y).length || ($gamePlayer.x === x && $gamePlayer.y === y)) return false;
    return $gameMap.isPassable(x, y + 1, 8) || $gameMap.isPassable(x, y, 4) || $gameMap.isPassable(x, y, 6);   // reachable
}
function arcSpots(cx, cy, n) {
    // a half circle behind and beside the crystals: nearest columns first, both sides, centre path clear
    var rx = S.cfg.arc[0] || 6.5, ry = S.cfg.arc[1] || 4, out = [], taken = {};
    for (var dx = 2; dx <= Math.ceil(rx) + 4 && out.length < n; dx++) {
        [-1, 1].forEach(function(side) {
            if (out.length >= n) return;
            var x = cx + side * dx, q = Math.min(1, dx / rx), y0 = Math.round(cy - ry * Math.sqrt(1 - q * q));
            for (var k = 0; k < 5; k++) {
                var y = y0 + [0, 1, -1, 2, -2][k];
                if (floorOk(x, y, taken)) { taken[x + ',' + y] = true; out.push({ x: x, y: y }); return; }
            }
        });
    }
    return out;
}
function portalSpots(cx, cy, n) {
    var evs = doorEvents();
    if (evs.length) return evs.map(function(e) { return { x: e.x, y: e.y, ev: e }; }).sort(near(cx, cy));
    var out = [];
    for (var y = 0; y < $gameMap.height(); y++) for (var x = 0; x < $gameMap.width(); x++)
        if (S.cfg.region && $gameMap.regionId(x, y) === S.cfg.region) out.push({ x: x, y: y });
    if (out.length) return out.sort(near(cx, cy));
    return S.cfg.door.sheet ? arcSpots(cx, Math.round(cy), n) : [];
}
function loadDoorSheet() {
    // loaded outside ImageManager's cache, so a missing file falls back to rings instead of stopping the game
    var name = S.cfg.door.sheet;
    if (!name) return null;
    if (!cache['door:' + name]) {
        var b = Object.create(Bitmap.prototype);
        b._defer = true; b.initialize(); b._decodeAfterRequest = true;
        b._loader = Bitmap.prototype._onError.bind(b);     // no retry screen: an error just means rings
        b._requestImage('img/characters/' + encodeURIComponent(name) + '.png');
        cache['door:' + name] = b;
    }
    return cache['door:' + name];
}
function easeOut(t) { return 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3); }
function lerp(a, b, t) { return a + (b - a) * t; }

// ---------------------------------------------------------------- the run
// phases: pick (offer card) -> offer -> dance -> consume -> beam -> light -> walk -> rest -> summary -> end
function Run() {
    this.phase = 'pick'; this.t = 0; this.count = 1; this.lock = true;
    this.ground = new Sprite(); this.ground.z = 2;
    this.air = new Sprite(); this.air.z = 6;
    this.ui = new Sprite();
    this.fx = []; this.portals = []; this.actors = []; this.results = [];
    this.card = null; this.hint = null; this.panel = null;
    var ev = crystalEvent();
    this.cx = ev ? ev.x : $gamePlayer.x; this.cy = ev ? ev.y - 0.7 : $gamePlayer.y - 2;   // the cluster floats above its tile
    this.baseY = ev ? ev.y + 0.2 : $gamePlayer.y - 1;
    this.doorBm = loadDoorSheet();
    this.wasMenu = $gameSystem.isMenuEnabled();
    $gameSystem.disableMenu();
}
Run.prototype.attach = function(spriteset, scene) {
    if (spriteset) {
        var tm = spriteset._tilemap;
        tm.addChild(this.ground); tm.addChild(this.air);
        this.portals.forEach(function(p) { if (p.door && p.door.spr) tm.addChild(p.door.spr); });
    }
    if (scene) scene.addChild(this.ui);
};
Run.prototype.add = function(layer, bitmap, o) {
    var s = new Sprite(bitmap); s.anchor.x = 0.5; s.anchor.y = 0.5;
    if (o.add) s.blendMode = 1;
    (layer === 'ground' ? this.ground : this.air).addChild(s);
    o.spr = s; o.age = 0; this.fx.push(o);
    return o;
};
Run.prototype.drop = function(o) { if (o.spr && o.spr.parent) o.spr.parent.removeChild(o.spr); o.dead = true; };
Run.prototype.go = function(phase) { this.phase = phase; this.t = 0; };

// ---- camera: from the offering until the doors are lit, keep the crystals, the doors and the party in view.
// Afterwards the map scrolls with the player as usual (MV only scrolls once the player passes the middle).
Run.prototype.camera = function() {
    var ph = this.phase;
    if (!(ph === 'offer' || ph === 'dance' || ph === 'consume' || ph === 'beam')) return;
    var sw = $gameMap.screenTileX(), sh = $gameMap.screenTileY();
    var top = this.cy - 1.2, bottom = Math.max($gamePlayer._realY + 1.2, this.baseY + 1.5);
    this.portals.forEach(function(p) { top = Math.min(top, p.y - 1.6); bottom = Math.max(bottom, p.y + 1); });
    var wy = bottom - top > sh ? top - 0.3 : (top + bottom) / 2 - sh / 2, wx = this.cx + 0.5 - sw / 2;
    var dx = $gameMap.displayX(), dy = $gameMap.displayY(), k = 0.06;
    if (Math.abs(wx - dx) + Math.abs(wy - dy) > 0.01) $gameMap.setDisplayPos(dx + (wx - dx) * k, dy + (wy - dy) * k);
};
Run.prototype.update = function() {
    this.t++;
    this.camera();
    var f = this['up_' + this.phase];
    if (f) f.call(this);
    var self = this;
    this.fx.forEach(function(o) { if (!o.dead) { o.age++; if (o.tick) o.tick(o, self); if (o.spr) { o.spr.x = sx(o.mx) + (o.ox || 0); o.spr.y = sy(o.my) + (o.oy || 0); } } });
    this.fx = this.fx.filter(function(o) { return !o.dead; });
    this.actors.forEach(function(a) { a.ch.update(); if (a.update) a.update(); });
    this.portals.forEach(function(p) { if (p.door && p.door.place) p.door.place(); });
    if (this.card) this.card.tick();
    if (this.hint) this.hint.tick();
};

// ---- pick: the offer card
Run.prototype.up_pick = function() {
    if (this.t < 3) return;             // the press that touched the crystals is not an answer
    if (!this.panel) {
        var most = Math.min(S.cfg.most, Math.floor(S.sparks() / S.cfg.price));
        this.most = most; this.count = Math.max(1, most);
        this.panel = new Panel(this, most >= 1 ? 'offer' : 'short');
    }
    var p = this.panel;
    if (this.most >= 1) {
        var c = this.count;
        if (Input.isRepeated('right') || Input.isRepeated('up')) c = Math.min(this.most, c + 1);
        if (Input.isRepeated('left') || Input.isRepeated('down')) c = Math.max(1, c - 1);
        if (TouchInput.isTriggered()) { var hit = p.touch(); if (hit === 'minus') c = Math.max(1, c - 1); else if (hit === 'plus') c = Math.min(this.most, c + 1); else if (hit === 'ok') return this.startOffer(); else if (hit === 'out') return this.finish(); }
        if (c !== this.count) { this.count = c; SoundManager.playCursor(); p.draw(); }
        if (Input.isTriggered('ok')) return this.startOffer();
        if (Input.isTriggered('cancel')) { SoundManager.playCancel(); return this.finish(); }
    } else if (Input.isTriggered('ok') || Input.isTriggered('cancel') || TouchInput.isTriggered()) return this.finish();
};
Run.prototype.startOffer = function() {
    SoundManager.playOk();
    this.panel.close(); this.panel = null;
    S.addSparks(-this.count * S.cfg.price);
    this.results = S.roll(this.count);                 // charged and given now; the rest is the show
    var spots = portalSpots(Math.round(this.cx), this.baseY, this.count);
    while (spots.length < this.count) spots.push({ x: Math.round(this.cx) + spots.length % 3 - 1, y: Math.round(this.baseY) + 2 + Math.floor(spots.length / 3) });
    var self = this;
    this.portals = this.results.map(function(r, i) { return { x: spots[i].x, y: spots[i].y, ev: spots[i].ev || null, res: r, open: false }; });
    // motes rise from the party: a few per Teraspark
    var givers = [$gamePlayer].concat($gamePlayer.followers().visibleFollowers());
    var n = Math.min(S.calm() ? 6 : 28, 4 + this.count * 3);
    this.motes = [];
    for (var i = 0; i < n; i++) {
        var g = givers[i % givers.length];
        var m = this.add('air', moteBm(), { add: true, mx: g._realX, my: g._realY - 0.6, fx: g._realX, fy: g._realY - 0.6,
            ang: i / n * Math.PI * 2, rad: 0.9 + (i % 3) * 0.12, delay: i * 2 });
        m.spr.opacity = 0; this.motes.push(m);
    }
    this.glow = this.add('air', glowBm(SPARK), { add: true, mx: this.cx, my: this.cy });
    this.glow.spr.scale.x = this.glow.spr.scale.y = 0.6; this.glow.spr.opacity = 120;
    se('offer');
    this.go('offer');
};

// ---- offer: motes float from the party to the crystals
Run.prototype.up_offer = function() {
    var self = this, T = 60;
    this.motes.forEach(function(m) {
        var t = easeOut((self.t - m.delay) / T), tx = self.cx + Math.cos(m.ang) * m.rad, ty = self.cy + Math.sin(m.ang) * m.rad * 0.5;
        m.spr.opacity = Math.min(255, (self.t - m.delay) * 20);
        m.mx = lerp(m.fx, tx, t); m.my = lerp(m.fy, ty, t) - Math.sin(t * Math.PI) * 1.2;
    });
    if (this.t >= T + this.motes.length * 2) { se('hum', 90, 70); this.go('dance'); }
};
// ---- dance: they circle the cluster faster and faster
Run.prototype.up_dance = function() {
    var self = this, T = 110, k = this.t / T;
    this.motes.forEach(function(m, i) {
        m.ang += 0.04 + k * 0.16;
        var r = m.rad * (1 - k * 0.25), bob = Math.sin((self.t + i * 7) / 9) * 0.12;
        m.mx = self.cx + Math.cos(m.ang) * r; m.my = self.cy + Math.sin(m.ang) * r * 0.5 + bob;
        m.spr.rotation = Math.sin(m.ang) * 0.5;
    });
    var s = 0.6 + k * 0.6 + Math.sin(this.t / 6) * 0.05;
    this.glow.spr.scale.x = this.glow.spr.scale.y = s; this.glow.spr.opacity = 120 + k * 100;
    if (this.t === 60) se('hum', 110, 80);
    if (this.t >= T) this.go('consume');
};
// ---- consume: they spiral in and are gone
Run.prototype.up_consume = function() {
    var self = this, T = 30, k = easeOut(this.t / T);
    this.motes.forEach(function(m) {
        m.ang += 0.3; var r = m.rad * 0.75 * (1 - k);
        m.mx = self.cx + Math.cos(m.ang) * r; m.my = self.cy + Math.sin(m.ang) * r * 0.5;
        m.spr.opacity = 255 * (1 - k); m.spr.scale.x = m.spr.scale.y = 1 - k * 0.6;
    });
    this.glow.spr.scale.x = this.glow.spr.scale.y = 1.2 + k * 0.8; this.glow.spr.opacity = 220 + k * 35;
    if (this.t >= T) {
        this.motes.forEach(function(m) { self.drop(m); });
        if (!S.calm()) $gameScreen.startFlash([220, 245, 255, 170], 18);
        se('beam');
        this.beam = this.add('air', beamBm(), { add: true, mx: this.cx, my: this.cy, oy: 0 });
        this.beam.spr.anchor.y = 0;
        this.beam.spr.scale.y = 0;
        this.go('beam');
    }
};
// ---- beam: down into the floor, then light runs to every portal spot
Run.prototype.up_beam = function() {
    var self = this, drop = (this.baseY - this.cy + 0.3) * th();
    var k = easeOut(this.t / 14);
    this.beam.spr.scale.y = drop / 256 * k; this.beam.spr.scale.x = 1 + Math.sin(this.t / 2) * 0.15;
    this.glow.spr.opacity = 255 - this.t;
    if (this.t === 14) {
        var ring = this.add('ground', ringBm('#bfe9ff'), { add: true, mx: this.cx, my: this.baseY + 0.1 });
        ring.tick = function(o, run) { var q = o.age / 30; o.spr.scale.x = o.spr.scale.y = 0.4 + q * 2.2; o.spr.opacity = 255 * (1 - q); if (q >= 1) run.drop(o); };
        if (!S.calm()) $gameScreen.startShake(2, 6, 10);
        this.portals.forEach(function(p, i) {
            var c = self.add('air', glowBm(SPARK), { add: true, mx: self.cx, my: self.baseY, from: [self.cx, self.baseY], to: [p.x, p.y], delay: i * 3 });
            c.spr.scale.x = c.spr.scale.y = 0.22;
            c.tick = function(o, run) {
                var q = easeOut((o.age - o.delay) / 26);
                o.mx = lerp(o.from[0], o.to[0], q); o.my = lerp(o.from[1], o.to[1], q);
                o.spr.opacity = o.age < o.delay ? 0 : 255;
                if (q >= 1) { run.drop(o); run.lightPortal(p); }
            };
        });
    }
    if (this.t > 14) this.beam.spr.opacity = Math.max(0, 255 - (this.t - 14) * 9);
    if (this.t >= 14 + 26 + this.portals.length * 3 + 6) {
        this.drop(this.beam); this.drop(this.glow);
        this.lock = false;
        this.hint = new Hint(this, this.portals.some(function(p) { return p.door; }) ?
            'Walk up to a door to open it. Touch the crystals to open the rest.' :
            'Walk into a portal to open it. Touch the crystals to open the rest.');
        this.go('walk');
    }
};
// ---- doors: an event's own door, or the Door sheet drawn here; rows are the opening steps (MV door style)
Run.prototype.makeDoor = function(p) {
    if (p.ev && p.ev.characterName()) {
        var ev = p.ev;
        return { ev: ev, step: 0, set: function(s) { this.step = s; ev._direction = [2, 4, 6, 8][s]; }, fade: function() {} };
    }
    var b = this.doorBm;
    if (!b || (b.isError && b.isError()) || !b.isReady() || !b.width) return null;
    var big = ImageManager.isBigCharacter(S.cfg.door.sheet), c = S.cfg.door;
    var pw = b.width / (big ? 3 : 12), ph = b.height / (big ? 4 : 8);
    var spr = new Sprite(b); spr.anchor.x = 0.5; spr.anchor.y = 1; spr.z = 3; spr.opacity = 0;
    var tm = this.ground.parent;
    if (tm) tm.addChild(spr);
    var d = { spr: spr, step: 0, x: p.x, y: p.y,
        set: function(s) {
            this.step = s;
            var col = (big ? 0 : (c.index % 4) * 3) + Math.min(2, c.pattern), row = (big ? 0 : Math.floor(c.index / 4) * 4) + s;
            spr.setFrame(col * pw, row * ph, pw, ph);
        },
        fade: function(a) { spr.opacity = a; },
        place: function() { spr.x = sx(p.x); spr.y = sy(p.y) + th() / 2; } };
    d.set(0); d.place();
    return d;
};
Run.prototype.lightPortal = function(p) {
    var col = TIER[p.res.tier];
    p.door = this.makeDoor(p);
    if (p.door) return this.lightDoor(p, col);
    p.ring = this.add('ground', ringBm(col), { add: true, mx: p.x, my: p.y + 0.15 });
    p.ring.tick = function(o) {
        var pulse = Math.sin(o.age / (p.res.tier >= 5 ? 6 : 10)) * 0.06;
        o.spr.scale.x = o.spr.scale.y = Math.min(1, o.age / 12) * (1 + pulse);
        if (col === 'prism') o.spr.rotation = 0;
    };
    p.halo = this.add('air', glowBm(col === 'prism' ? '#ffffff' : col), { add: true, mx: p.x, my: p.y - 0.2 });
    p.halo.tick = function(o) { o.spr.opacity = 70 + Math.sin(o.age / 8) * 30; o.spr.scale.x = 0.5; o.spr.scale.y = 0.75; };
    se('open', 60 + p.res.tier * 8, 35);
};

Run.prototype.lightDoor = function(p, col) {
    var d = p.door, self = this, tint = col === 'prism' ? '#ffffff' : col;
    if (d.spr) {                                   // the door takes shape out of the light
        var form = this.add('air', glowBm(SPARK), { add: true, mx: p.x, my: p.y - 0.5 });
        form.tick = function(o, run) { var q = o.age / 22; d.fade(Math.min(255, o.age * 14)); o.spr.scale.x = 0.5 + q * 0.3; o.spr.scale.y = 0.9 + q * 0.3; o.spr.opacity = 230 * (1 - q); if (q >= 1) run.drop(o); };
    }
    // light seeps from under the door, in the colour of what waits behind it
    // (normal blend, so it still shows on a white marble floor; a 6 star cycles through the colours)
    p.ring = this.add('air', glowBm(col === 'prism' ? '#ffffff' : tint), { mx: p.x, my: p.y + 0.5 });
    p.ring.tick = function(o) {
        var pulse = Math.sin(o.age / (p.res.tier >= 5 ? 6 : 10)) * 0.1, k = Math.min(1, o.age / 18);
        o.spr.scale.x = 0.62 * k * (1 + pulse); o.spr.scale.y = 0.22 * k * (1 + pulse);
        o.spr.opacity = 190 + pulse * 300;
        if (col === 'prism') o.spr.setBlendColor(hue(o.age * 3));
    };
    p.halo = this.add('air', glowBm(tint), { add: true, mx: p.x, my: p.y - 0.35 });
    p.halo.tick = function(o) { o.spr.opacity = Math.min(o.age * 5, 75 + Math.sin(o.age / 8) * 25); o.spr.scale.x = 0.5; o.spr.scale.y = 0.95; };
    se('open', 60 + p.res.tier * 8, 35);
};
Run.prototype.doorAt = function(x, y) {
    return this.portals.filter(function(p) { return p.door && p.x === x && p.y === y; })[0] || null;
};

// ---- walk: the player is free; stepping into a portal opens it
Run.prototype.up_walk = function() {
    if (!$gamePlayer.isMoving()) {
        var px = $gamePlayer.x, py = $gamePlayer.y, self = this;
        var here = this.portals.filter(function(p) { return !p.open && !p.door && p.x === px && p.y === py; })[0];
        if (!here && Input.isTriggered('ok')) {
            var d = $gamePlayer.direction(), fx = $gameMap.roundXWithDirection(px, d), fy = $gameMap.roundYWithDirection(py, d);
            here = this.portals.filter(function(p) { return !p.open && p.x === fx && p.y === fy; })[0];
        }
        var onAltar = S.cfg.altar && $gameMap.regionId(px, py) === S.cfg.altar;
        if (!onAltar) this.leftAltar = true;           // the offering spot counts only after you have walked away
        if (here) this.openPortal(here, true);
        else if (onAltar && this.leftAltar && this.portals.some(function(p) { return !p.open; })) this.letGo();
    }
    if (this.portals.every(function(p) { return p.open; }) && this.t > 1 && !this.waitLast) { this.waitLast = 110; }
    if (this.waitLast && --this.waitLast === 0) this.toSummary();
};
Run.prototype.letGo = function() {
    if (this.phase !== 'walk') return;
    this.lock = true; this.queue = this.portals.filter(function(p) { return !p.open; });
    if (this.hint) { this.hint.close(); this.hint = null; }
    this.go('rest');
};
Run.prototype.up_rest = function() {
    if (this.t % 12 === 1 && this.queue.length) this.openPortal(this.queue.shift(), false);
    if (!this.queue.length && this.t > 60) this.toSummary();
};
Run.prototype.openPortal = function(p, withCard) {
    if (p.open) return;
    p.open = true;
    if (!p.door) return this.arrive(p, withCard);
    var d = p.door, self = this, tint = TIER[p.res.tier] === 'prism' ? '#ffffff' : TIER[p.res.tier];
    if (S.cfg.door.sound) AudioManager.playSe({ name: S.cfg.door.sound, volume: 80, pitch: 100, pan: 0 });
    var swing = this.add('ground', glowBm(tint), { add: true, mx: p.x, my: p.y + 0.48 });
    swing.spr.opacity = 0;
    swing.tick = function(o, run) {
        d.set(Math.min(3, Math.floor(o.age / 5)));
        if (o.age === 16) run.arrive(p, withCard);
        if (o.age >= 16) run.drop(o);
    };
    // the doorway keeps glowing in the tier's colour while it stands open
    p.glowIn = this.add('air', glowBm(tint), { add: true, mx: p.x, my: p.y - 0.55 });
    p.glowIn.tick = function(o) { o.spr.opacity = Math.min(150, o.age * 10) + Math.sin(o.age / 9) * 20; o.spr.scale.x = 0.38; o.spr.scale.y = 0.75; };
    if (p.ring) { var prism = TIER[p.res.tier] === 'prism'; p.ring.tick = function(o) { o.spr.scale.x = 0.72; o.spr.scale.y = 0.34; o.spr.opacity = 215 + Math.sin(o.age / 9) * 30; if (prism) o.spr.setBlendColor(hue(o.age * 3)); }; }
    if (p.halo) { this.drop(p.halo); p.halo = null; }
};
Run.prototype.arrive = function(p, withCard) {
    var r = p.res, self = this, col = TIER[r.tier] === 'prism' ? '#ffffff' : TIER[r.tier];
    se(r.tier >= 5 ? 'rare' : 'open', r.tier >= 5 ? 100 : 80 + r.tier * 10, 90);
    var col2 = this.add('air', beamBm(), { add: true, mx: p.x, my: p.y + 0.2 });
    col2.spr.anchor.y = 1;
    col2.tick = function(o, run) { var q = o.age / 34; o.spr.scale.y = 0.55 * Math.sin(Math.min(1, q) * Math.PI); o.spr.scale.x = r.tier >= 5 ? 1.5 : 0.9; if (q >= 1) run.drop(o); };
    var burst = this.add('air', glowBm(col), { add: true, mx: p.x, my: p.y - 0.3 });
    burst.tick = function(o, run) { var q = o.age / 24; o.spr.scale.x = o.spr.scale.y = 0.3 + q * (r.tier >= 5 ? 1.6 : 0.9); o.spr.opacity = 255 * (1 - q); if (q >= 1) run.drop(o); };
    if (r.tier === 6 && !S.calm()) { $gameScreen.startFlash([255, 255, 255, 200], 30); $gameScreen.startShake(3, 7, 20); }
    if (p.ring && !p.door) { p.ring.tick = function(o, run) { var q = o.age / 40; o.spr.opacity = Math.max(0, 255 - o.age * 4); o.spr.scale.x = o.spr.scale.y = 1 + q * 0.3; if (o.spr.opacity <= 0) run.drop(o); }; p.ring.age = 0; }
    if (p.halo) this.drop(p.halo);
    var out = p.door ? 0.5 : 0;         // arrivals come out of the doorway and step forward
    // the arrival
    if (r.kind === 'trinket') {
        var icon = this.add('air', ImageManager.loadSystem('IconSet'), { mx: p.x, my: p.y - 0.3 + out, res: r });
        var pw = 32, ix = r.icon % 16, iy = Math.floor(r.icon / 16);
        icon.spr.setFrame(ix * pw, iy * pw, pw, pw);
        icon.tick = function(o, run) {
            if (o.age <= 30) { o.my = p.y - 0.3 + out - easeOut(o.age / 30) * 0.8; o.spr.scale.x = o.spr.scale.y = Math.min(1, o.age / 10); }
            else if (o.age > 70) {       // into the bag
                var q = easeOut((o.age - 70) / 22);
                o.mx = lerp(p.x, $gamePlayer._realX, q); o.my = lerp(p.y - 1.1 + out, $gamePlayer._realY - 0.8, q);
                o.spr.scale.x = o.spr.scale.y = 1 - q * 0.6;
                if (q >= 1) run.drop(o);
            }
        };
    } else if (r.kind === 'axiom' && r.sealed) {
        var sig = this.add('air', sigilBm(), { add: true, mx: p.x, my: p.y - 0.8 + out });
        sig.tick = function(o) { o.spr.rotation = o.age / 60; o.spr.scale.x = o.spr.scale.y = Math.min(1, o.age / 20) * (1 + Math.sin(o.age / 10) * 0.05); };
        var halo6 = this.add('air', glowBm('#ffffff'), { add: true, mx: p.x, my: p.y - 0.8 + out });
        halo6.tick = function(o) { o.spr.opacity = 110 + Math.sin(o.age / 7) * 40; };
        this.actors.push({ fx: [sig, halo6], res: r, ch: { update: function() {} } });
    } else {
        var ch = new Game_Character();
        ch.setImage(r.sheet || '', r.index || 0); ch.setThrough(true); ch.setPosition(p.x, p.y);
        ch.setDirection(2); ch.setStepAnime(true); ch._moveSpeed = 3;
        ch._opacity = 0;
        var spr = new Sprite_Character(ch); spr.z = 3;
        this.ground.parent && this.ground.parent.addChild(spr);
        var a = { ch: ch, spr: spr, res: r, age: 0 };
        var fade = this.add('air', glowBm(col), { add: true, mx: p.x, my: p.y - 0.5 });
        fade.tick = function(o, run) { ch._opacity = Math.min(255, o.age * 12); o.spr.opacity = Math.max(0, 200 - o.age * 6); if (o.age > 40) run.drop(o); };
        if (p.door) {                   // step out of the doorway, onto the floor in front
            ch.setPosition(p.x, p.y); ch._realY = p.y - 0.15;
            fade.tick = (function(t0) { return function(o, run) { t0(o, run); if (o.age === 8) { ch.setDirection(2); ch.moveStraight(2); if (r.kind === 'hero') a.turnLater = 16; } }; })(fade.tick);
        }
        a.update = function() { if (a.turnLater && --a.turnLater === 0) ch.turnTowardCharacter($gamePlayer); };
        if (r.kind === 'hero') { a.glow = this.add('air', glowBm(TIER[5]), { add: true, mx: p.x, my: p.y - 0.5 }); a.glow.tick = function(o) { o.mx = ch._realX; o.my = ch._realY - 0.5; o.spr.opacity = 80 + Math.sin(o.age / 8) * 30; o.spr.scale.x = 0.55; o.spr.scale.y = 0.8; }; ch.turnTowardCharacter($gamePlayer); }
        this.actors.push(a);
    }
    if (withCard) this.showCard(r);
};
Run.prototype.showCard = function(r) {
    if (this.card) this.card.close();
    this.card = new Card(this, r);
};
Run.prototype.toSummary = function() {
    if (this.phase === 'summary' || this.phase === 'end') return;
    this.lock = true;
    if (this.hint) { this.hint.close(); this.hint = null; }
    if (this.card) { this.card.close(); this.card = null; }
    this.panel = new Panel(this, 'summary');
    this.go('summary');
};
Run.prototype.up_summary = function() {
    if (this.t > 20 && (Input.isTriggered('ok') || Input.isTriggered('cancel') || TouchInput.isTriggered())) {
        SoundManager.playOk(); this.panel.close(); this.panel = null;
        var self = this;
        // heroes walk to the party, monsters head off to town, portals close
        this.actors.forEach(function(a) {
            if (a.fx) a.fx.forEach(function(o) { o.tick = function(o2, run) { o2.spr.opacity -= 10; if (o2.spr.opacity <= 0) run.drop(o2); }; });
            if (a.ch && a.ch.moveStraight) {
                if (a.res.kind === 'hero') a.ch.moveTowardCharacter($gamePlayer);
                else a.ch.moveStraight(2);
            }
        });
        this.portals.forEach(function(p) {
            if (p.ring && !p.ring.dead) self.drop(p.ring);
            if (p.glowIn && !p.glowIn.dead) self.drop(p.glowIn);
            if (p.door) {                 // the doors swing shut; the summoned ones fade back into light
                var d = p.door, sh = self.add('ground', glowBm(SPARK), { add: true, mx: p.x, my: p.y });
                sh.spr.opacity = 0;
                sh.tick = function(o, run) { d.set(Math.max(0, 3 - Math.floor(o.age / 4))); if (o.age > 14) d.fade(Math.max(0, 255 - (o.age - 14) * 14)); if (o.age > 34) run.drop(o); };
            }
        });
        this.go('end');
    }
};
Run.prototype.up_end = function() {
    var self = this;
    this.actors.forEach(function(a) {
        if (!a.ch || !a.spr) return;
        a.ch._opacity = Math.max(0, 255 - self.t * 8);
        if (a.glow && !a.glow.dead) a.glow.spr.opacity = a.ch._opacity / 2;
    });
    if (this.t >= 38) this.finish();
};
Run.prototype.finish = function() {
    var self = this;
    if (this.panel) this.panel.close();
    if (this.card) this.card.close();
    if (this.hint) this.hint.close();
    this.fx.forEach(function(o) { self.drop(o); });
    this.actors.forEach(function(a) { if (a.spr && a.spr.parent) a.spr.parent.removeChild(a.spr); });
    this.portals.forEach(function(p) {
        if (!p.door) return;
        if (p.door.spr && p.door.spr.parent) p.door.spr.parent.removeChild(p.door.spr);
        if (p.door.ev) p.door.set(0);                  // the temple's own doors end closed
    });
    [this.ground, this.air, this.ui].forEach(function(s) { if (s.parent) s.parent.removeChild(s); });
    if (this.wasMenu) $gameSystem.enableMenu();
    S.run = null;
};

// ---------------------------------------------------------------- cards (our paper-and-ink look, no stock windows)
function dt(b, text, x, y, w, h, align) { b.drawText(text, x, y, w, h, align || 'left'); }
function roundRect(c, x, y, w, h, r) {
    c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h); c.lineTo(x + r, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - r); c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
}
function paper(b, w, h) {
    var c = b._context;
    c.save(); c.fillStyle = 'rgba(59,42,31,0.25)'; roundRect(c, 4, 6, w - 6, h - 8, 16); c.fill();
    c.fillStyle = PAPER; c.strokeStyle = INK; c.lineWidth = 3; roundRect(c, 2, 2, w - 8, h - 10, 16); c.fill(); c.stroke(); c.restore();
    b.fontFace = S.cfg.font; b.outlineWidth = 0;
}
function stars(b, x, y, tier, size) {
    var c = b._context, col = TIER[tier];
    c.save();
    for (var i = 0; i < tier; i++) {
        var cx = x + i * (size + 3) + size / 2, cy = y + size / 2;
        c.beginPath();
        for (var k = 0; k < 10; k++) { var a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? size * 0.22 : size / 2; c[k ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
        c.closePath();
        if (col === 'prism') { var g = c.createLinearGradient(cx - size / 2, 0, cx + size / 2, 0); g.addColorStop(0, '#ff9a9a'); g.addColorStop(0.5, '#ffe27a'); g.addColorStop(1, '#8ad0ff'); c.fillStyle = g; }
        else c.fillStyle = col;
        c.fill(); c.lineWidth = 1.5; c.strokeStyle = INK; c.stroke();
    }
    c.restore(); b._setDirty();
}
function lineFor(r) {
    if (r.kind === 'trinket') return 'Into the bag.';
    if (r.kind === 'monster') return 'Heads to town to find work.';
    if (r.kind === 'hero') return 'A Rector opens a new path: ' + r.className + '.';
    return r.sealed ? 'An Axiom answered. Its form is still sealed.' : 'A ruler of old answers the call.';
}
function Card(run, r) {
    var W = 460, H = 104, b = new Bitmap(W, H);
    paper(b, W, H);
    stars(b, 20, 16, r.tier, 18);
    b.fontSize = 15; b.textColor = SOFT; dt(b, TIER_WORD[r.tier], W - 150, 12, 124, 22, 'right');
    b.fontSize = 24; b.textColor = INK; dt(b, r.name, 20, 40, W - 48, 30);
    b.fontSize = 17; b.textColor = '#5a4636'; dt(b, lineFor(r), 20, 68, W - 48, 24);
    this.s = new Sprite(b); this.s.x = (Graphics.boxWidth - W) / 2; this.s.y = Graphics.boxHeight - H - 14; this.s.opacity = 0;
    run.ui.addChild(this.s); this.age = 0; this.life = 170;
}
Card.prototype.tick = function() {
    this.age++;
    this.s.opacity = this.age < 10 ? this.age * 26 : this.age > this.life ? 255 - (this.age - this.life) * 20 : 255;
    this.s.y += this.age < 10 ? -0.6 : 0;
    if (this.age > this.life + 13) this.close();
};
Card.prototype.close = function() { if (this.s.parent) this.s.parent.removeChild(this.s); };
function Hint(run, text) {
    var b = new Bitmap(Graphics.boxWidth, 44);
    b.fontFace = S.cfg.font; b.fontSize = 18; b.outlineWidth = 0;
    var w = Math.min(Graphics.boxWidth - 40, b.measureTextWidth(text) + 44), x = (Graphics.boxWidth - w) / 2, c = b._context;
    c.save(); c.fillStyle = PAPER; c.strokeStyle = INK; c.lineWidth = 2.5; roundRect(c, x, 4, w, 34, 14); c.fill(); c.stroke(); c.restore();
    b.textColor = INK; dt(b, text, x, 8, w, 26, 'center');
    this.s = new Sprite(b); this.s.y = 10; this.s.opacity = 0; run.ui.addChild(this.s); this.age = 0;
}
Hint.prototype.tick = function() { this.age++; this.s.opacity = Math.min(235, this.age * 16); };
Hint.prototype.close = function() { if (this.s.parent) this.s.parent.removeChild(this.s); };

function Panel(run, kind) {
    this.run = run; this.kind = kind;
    this.s = new Sprite(); run.ui.addChild(this.s);
    this.draw();
}
Panel.prototype.draw = function() {
    var run = this.run, W = 520, H, b;
    if (this.kind === 'summary') {
        var rs = run.results.slice().sort(function(a, b) { return b.tier - a.tier; });
        H = 92 + rs.length * 36; b = new Bitmap(W, H); paper(b, W, H);
        b.fontSize = 26; b.textColor = INK; dt(b, run.portals.some(function(p) { return p.door; }) ? 'The doors answered' : 'The portals answered', 24, 14, W - 48, 32);
        rs.forEach(function(r, i) {
            var y = 56 + i * 36;
            stars(b, 24, y + 7, r.tier, 14);
            b.fontSize = 20; b.textColor = INK; dt(b, r.name + (r.kind === 'hero' ? ': ' + r.className : ''), 142, y, W - 262, 30);
            b.fontSize = 15; b.textColor = SOFT; dt(b, TIER_WORD[r.tier], W - 130, y + 2, 100, 28, 'right');
        });
        b.fontSize = 15; b.textColor = SOFT; dt(b, 'OK to close', 24, H - 36, W - 48, 22, 'right');
    } else if (this.kind === 'short') {
        H = 150; b = new Bitmap(W, H); paper(b, W, H);
        b.fontSize = 24; b.textColor = INK; dt(b, 'The crystals stay quiet', 24, 18, W - 48, 30);
        b.fontSize = 18; b.textColor = '#5a4636';
        dt(b, 'You have ' + S.sparks() + ' Terasparks. One portal takes ' + S.cfg.price + '.', 24, 58, W - 48, 26);
        b.fontSize = 15; b.textColor = SOFT; dt(b, 'OK to step back', 24, H - 40, W - 48, 22, 'right');
    } else {
        H = 196; b = new Bitmap(W, H); paper(b, W, H);
        b.fontSize = 24; b.textColor = INK; dt(b, 'Offer Terasparks', 24, 16, W - 48, 30);
        b.fontSize = 17; b.textColor = '#5a4636'; dt(b, 'Each offering opens one portal.', 24, 48, W - 48, 24);
        var c = b._context, cy = 104;
        c.save(); c.strokeStyle = INK; c.lineWidth = 2.5; c.fillStyle = '#efe1bf';
        [[150, '\u2212'], [W - 196, '+']].forEach(function(bt) { roundRect(c, bt[0], cy - 22, 44, 44, 12); c.fill(); c.stroke(); });
        c.restore();
        b.fontSize = 26; b.textColor = INK;
        dt(b, '\u2212', 150, cy - 20, 44, 40, 'center'); dt(b, '+', W - 196, cy - 20, 44, 40, 'center');
        b.fontSize = 34; dt(b, String(run.count), 200, cy - 22, W - 396 - 4, 44, 'center');
        b.fontSize = 16; b.textColor = SOFT; dt(b, run.count === 1 ? 'portal' : 'portals', 200, cy + 18, W - 400, 22, 'center');
        b.fontSize = 17; b.textColor = '#5a4636';
        dt(b, 'Costs ' + run.count * S.cfg.price + ' \u00b7 you have ' + S.sparks(), 24, H - 46, W - 200, 24);
        c.save(); c.strokeStyle = INK; c.lineWidth = 2.5; c.fillStyle = INK; roundRect(c, W - 150, H - 56, 118, 38, 12); c.fill(); c.restore();
        b.textColor = PAPER; b.fontSize = 19; dt(b, 'Offer', W - 150, H - 53, 118, 32, 'center');
        this.hot = { minus: [150, cy - 22, 44, 44], plus: [W - 196, cy - 22, 44, 44], ok: [W - 150, H - 56, 118, 38] };
    }
    b._setDirty();
    this.s.bitmap = b; this.W = W; this.H = H;
    this.s.x = (Graphics.boxWidth - W) / 2; this.s.y = this.kind === 'summary' ? Math.max(10, (Graphics.boxHeight - H) / 2) : Graphics.boxHeight - H - 16;
};
Panel.prototype.touch = function() {
    var x = TouchInput.x - this.s.x, y = TouchInput.y - this.s.y, hot = this.hot || {};
    for (var k in hot) { var r = hot[k]; if (x >= r[0] && x < r[0] + r[2] && y >= r[1] && y < r[1] + r[3]) return k; }
    return x < 0 || y < 0 || x > this.W || y > this.H ? 'out' : '';
};
Panel.prototype.close = function() { if (this.s.parent) this.s.parent.removeChild(this.s); };

// ---------------------------------------------------------------- engine hooks
S.run = null;
S.offer = function() {
    if (S.run) { if (S.run.phase === 'walk') S.run.letGo(); return; }
    S.run = new Run();
    var sc = SceneManager._scene;
    if (sc instanceof Scene_Map) S.run.attach(sc._spriteset, sc);
};
S.state = function() {
    var r = S.run;
    return r ? { phase: r.phase, t: r.t, lock: r.lock, count: r.count, open: r.portals.filter(function(p) { return p.open; }).length,
                 portals: r.portals.map(function(p) { return [p.x, p.y, p.res.tier, p.open, p.door ? p.door.step : -1]; }), fx: r.fx.length } : null;
};

var _pc = Game_Interpreter.prototype.pluginCommand;
Game_Interpreter.prototype.pluginCommand = function(command, args) {
    _pc.call(this, command, args);
    if (String(command).toLowerCase() !== 'cqsummon') return;
    var sub = String(args[0] || '').toLowerCase();
    if (sub === 'offer') S.offer();
    else if (sub === 'add') S.addSparks(Number(args[1] || 0));
};

var _canMove = Game_Player.prototype.canMove;
Game_Player.prototype.canMove = function() {
    if (S.run && S.run.lock) return false;
    return _canMove.call(this);
};

// doors block the way; walking into a closed one opens it
var _playerCanPass = Game_Player.prototype.canPass;
Game_Player.prototype.canPass = function(x, y, d) {
    if (S.run && S.run.portals.length) {
        var x2 = $gameMap.roundXWithDirection(x, d), y2 = $gameMap.roundYWithDirection(y, d);
        if (S.run.doorAt(x2, y2)) return false;
    }
    return _playerCanPass.call(this, x, y, d);
};
var _touch = Game_Player.prototype.checkEventTriggerTouch;
Game_Player.prototype.checkEventTriggerTouch = function(x, y) {
    if (S.run && S.run.phase === 'walk') {
        var p = S.run.doorAt(x, y);
        if (p) { if (!p.open) S.run.openPortal(p, true); return; }
    }
    _touch.call(this, x, y);
};
var _startEvent = Game_Player.prototype.startMapEvent;
Game_Player.prototype.startMapEvent = function(x, y, triggers, normal) {
    if (S.run && S.run.doorAt(x, y)) return;          // a <summon door> event doesn't run its page mid-summon
    _startEvent.call(this, x, y, triggers, normal);
};

var _createChars = Spriteset_Map.prototype.createCharacters;
Spriteset_Map.prototype.createCharacters = function() {
    _createChars.call(this);
    if (S.run) S.run.attach(this, null);
};
var _createDisplay = Scene_Map.prototype.createDisplayObjects;
Scene_Map.prototype.createDisplayObjects = function() {
    _createDisplay.call(this);
    if (S.run) S.run.attach(null, this);
};
var _update = Scene_Map.prototype.update;
Scene_Map.prototype.update = function() {
    _update.call(this);
    if (S.run && SceneManager._scene === this) S.run.update();
};
var _setupMap = Game_Map.prototype.setup;
Game_Map.prototype.setup = function(mapId) {
    if (S.run) S.run.finish();          // leaving the temple mid-show: results are already given
    _setupMap.call(this, mapId);
};
})();
