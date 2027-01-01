//=============================================================================
// CQ_FieldFeel.js
// Contrary Quest: how walking around feels (looks and sounds only)
//=============================================================================
/*:
 * @plugindesc v0.1 Field feel: lazy walk and run, idle moments, followers with
 * opinions, footsteps by floor, bump reaction. Looks and sounds only.
 * @author Contrary Quest studio
 *
 * @param Walk styles
 * @desc One per line: Actor name=lazy, plain or brisk. Others use Default walk style.
 * @type note
 * @default "Nero=lazy"
 *
 * @param Default walk style
 * @type select
 * @option lazy
 * @option plain
 * @option brisk
 * @default plain
 *
 * @param Drawn sheets
 * @desc Hand-drawn extra frames, one actor per line: Nero=idle:Nero_idle,run:Nero_run (files in img/characters). Empty = placeholders.
 * @type note
 * @default ""
 *
 * @param Idle delay
 * @desc Frames of standing still before the first idle moment (60 = one second)
 * @type number
 * @default 360
 *
 * @param Idle gap
 * @desc Frames between idle moments (yawn, then scratch, then everyone sits)
 * @type number
 * @default 480
 *
 * @param Footstep volume
 * @desc 0-100, for the leader. Followers use Follower step volume on top.
 * @type number
 * @default 40
 *
 * @param Follower step volume
 * @desc Percent of the footstep volume for followers (0 = silent followers)
 * @type number
 * @default 30
 *
 * @param Region floors
 * @desc One per line: region id=grass, dirt, stone, wood or water. Strongest rule.
 * @type note
 * @default ""
 *
 * @param Terrain floors
 * @desc One per line: terrain tag=floor. A tileset note <floor 1: wood> does the same per tileset.
 * @type note
 * @default ""
 *
 * @param Guess floors from colour
 * @desc When no region, tag or note says, guess the floor from the tile's colour.
 * @type boolean
 * @default true
 *
 * @param Indoor tilesets
 * @desc Tilesets whose name matches this (regular expression) read brown floors as wood, not dirt.
 * @default Inside|Interior|House|Room|Castle
 *
 * @param Default floor
 * @type select
 * @option dirt
 * @option grass
 * @option stone
 * @option wood
 * @option water
 * @option none
 * @default dirt
 *
 * @param Options entry
 * @desc Add a "Field feel" line to the game's Options that opens our own settings page.
 * @type boolean
 * @default true
 *
 * @param Yanfly footsteps
 * @type select
 * @option party
 * @option keep
 * @desc Only if YEP_FootstepSounds is on. party: our floor sounds replace Yanfly's for the party (NPCs keep Yanfly's). keep: Yanfly's stay, ours are off.
 * @default party
 *
 * @param Options name
 * @default Field feel
 *
 * @param Font
 * @desc Font face for our settings page (set to the game's own font on install)
 * @default GameFont
 *
 * @help
 * Everything here is looks and sound. Nothing changes tile movement, speed,
 * control timing, collisions or events. Any key ends an idle moment at once,
 * and a stumble or bump never holds the player back.
 *
 * Player options (our own page, opened from Options > Field feel, or with the
 * plugin command FieldFeel options): Walk and run feel, Idle moments,
 * Follower drift, Footsteps and bumps (Off/Soft/On), Screen shake
 * (Off/Small/Full, scales every shake in the game), Reduced motion.
 *
 * Notes:
 *   Actor or event note  <walk: lazy>          walk style (events only move
 *                                               with a style when tagged)
 *   Map note             <floor: stone>        floor for the whole map
 *   Tileset note         <floor: wood>         floor for the whole tileset
 *   Tileset note         <floor 2: water>      floor for terrain tag 2
 *   Map note             <indoor>              brown floors read as wood
 *
 * Plugin commands:
 *   FieldFeel options          open the settings page
 *   FieldFeel idle 120         idle delay in frames (for tests)
 *
 * Script: CQ.FieldFeel.set({...}), CQ.FieldFeel.state(), CQ.FieldFeel.floorAt(x, y)
 */

var Imported = Imported || {};
var CQ = CQ || {};
(function() {
    'use strict';
    if (CQ.FieldFeel) return;   // load-once guard
    var FF = CQ.FieldFeel = {};
    Imported.CQ_FieldFeel = '0.1';

    var P = PluginManager.parameters('CQ_FieldFeel');
    function num(v, d) { var n = Number(v); return v === undefined || v === '' || isNaN(n) ? d : n; }
    function bool(v, d) { return v === undefined || v === '' ? d : String(v) === 'true'; }
    function note(v) {
        if (v === undefined) return '';
        try { var s = JSON.parse(v); return typeof s === 'string' ? s : String(v); } catch (e) { return String(v); }
    }
    function pairs(text) {
        var out = {};
        note(text).split(/\r?\n/).forEach(function(line) {
            var m = line.match(/^\s*([^=]+?)\s*=\s*(.+?)\s*$/);
            if (m) out[m[1]] = m[2];
        });
        return out;
    }

    FF.FLOORS = ['grass', 'dirt', 'stone', 'wood', 'water'];
    FF.STYLES = {
        //          lean while walking / running (radians), foot-down dip, passing lift (px), stop strength after run / walk
        lazy:  { walkLean: 0.045, runLean: 0.12, dip: 1, lift: 0, stop: 1.0, walkStop: 0.5 },
        plain: { walkLean: 0.0,   runLean: 0.07, dip: 0, lift: 0, stop: 0.6, walkStop: 0 },
        brisk: { walkLean: 0.015, runLean: 0.08, dip: 0, lift: 1, stop: 0.45, walkStop: 0 }
    };

    FF.cfg = {
        styles: pairs(P['Walk styles'] === undefined ? '"Nero=lazy"' : P['Walk styles']),
        defaultStyle: FF.STYLES[P['Default walk style']] ? P['Default walk style'] : 'plain',
        idleDelay: num(P['Idle delay'], 360),
        idleGap: num(P['Idle gap'], 480),
        stepVolume: num(P['Footstep volume'], 40),
        followerStep: num(P['Follower step volume'], 30) / 100,
        regionFloors: pairs(P['Region floors']),
        terrainFloors: pairs(P['Terrain floors']),
        guess: bool(P['Guess floors from colour'], true),
        indoor: new RegExp(P['Indoor tilesets'] || 'Inside|Interior|House|Room|Castle', 'i'),
        defaultFloor: P['Default floor'] || 'dirt',
        optionsEntry: bool(P['Options entry'], true),
        optionsName: P['Options name'] || 'Field feel',
        yanflySteps: String(P['Yanfly footsteps'] || 'party').toLowerCase() === 'keep' ? 'keep' : 'party',
        font: P['Font'] || 'GameFont'
    };
    FF.drawn = {};
    (function() {
        var d = pairs(P['Drawn sheets']);
        Object.keys(d).forEach(function(actor) {
            var sheets = {};
            d[actor].split(',').forEach(function(part) {
                var m = part.match(/^\s*(idle|run)\s*:\s*(.+?)\s*$/i);
                if (m) sheets[m[1].toLowerCase()] = m[2];
            });
            FF.drawn[actor] = sheets;
        });
    })();

    //-------------------------------------------------------------------------
    // Player options (saved with the game's config)
    //-------------------------------------------------------------------------
    FF.DEFAULTS = { cqffWalk: true, cqffIdle: true, cqffDrift: true, cqffSteps: 2, cqffShake: 2, cqffCalm: false };
    Object.keys(FF.DEFAULTS).forEach(function(k) { ConfigManager[k] = FF.DEFAULTS[k]; });
    var _CM_makeData = ConfigManager.makeData;
    ConfigManager.makeData = function() {
        var c = _CM_makeData.call(this);
        Object.keys(FF.DEFAULTS).forEach(function(k) { c[k] = ConfigManager[k]; });
        return c;
    };
    var _CM_applyData = ConfigManager.applyData;
    ConfigManager.applyData = function(c) {
        _CM_applyData.call(this, c);
        Object.keys(FF.DEFAULTS).forEach(function(k) {
            var v = c[k], d = FF.DEFAULTS[k];
            if (typeof d === 'boolean') ConfigManager[k] = v === undefined ? d : !!v;
            else ConfigManager[k] = v === undefined ? d : Math.max(0, Math.min(2, Number(v) || 0));
        });
    };
    FF.calm = function() { return !!ConfigManager.cqffCalm; };
    FF.walkOn = function() { return ConfigManager.cqffWalk && !FF.calm(); };
    FF.driftOn = function() { return ConfigManager.cqffDrift && !FF.calm(); };
    FF.stepsK = function() { return [0, 0.5, 1][ConfigManager.cqffSteps] || 0; };
    FF.shakeK = function() { return [0, 0.35, 1][ConfigManager.cqffShake]; };

    // Screen shake setting scales every shake in the game (accessibility).
    var _GS_startShake = Game_Screen.prototype.startShake;
    Game_Screen.prototype.startShake = function(power, speed, duration) {
        var k = FF.shakeK();
        if (k === undefined) k = 1;
        if (k <= 0) { this.clearShake(); return; }
        _GS_startShake.call(this, power * k, speed, duration);
    };

    //-------------------------------------------------------------------------
    // Who is who
    //-------------------------------------------------------------------------
    function actorOf(ch) {
        if (ch === $gamePlayer) return $gameParty.leader();
        if (ch instanceof Game_Follower) return ch.actor();
        return null;
    }
    FF.styleName = function(ch) {
        var a = actorOf(ch);
        if (a) {
            var tag = a.actor().meta && a.actor().meta.walk;
            if (tag && FF.STYLES[String(tag).trim()]) return String(tag).trim();
            var s = FF.cfg.styles[a.name()] || FF.cfg.styles[a.actor().name];
            return FF.STYLES[s] ? s : FF.cfg.defaultStyle;
        }
        if (ch instanceof Game_Event && ch.event()) {
            var m = ch.event().meta && ch.event().meta.walk;
            if (m && FF.STYLES[String(m).trim()]) return String(m).trim();
        }
        return null;
    };
    FF.sheetFor = function(ch, kind) {
        var a = actorOf(ch);
        if (!a) return null;
        var d = FF.drawn[a.name()] || FF.drawn[a.actor().name];
        var name = d && d[kind];
        return name ? FF.loadSheet(name) : null;
    };
    // Loaded outside ImageManager's cache so a missing file only warns, never stops the game.
    FF._sheets = {};
    FF.loadSheet = function(name) {
        var b = FF._sheets[name];
        if (!b) {
            b = FF._sheets[name] = Bitmap.load('img/characters/' + encodeURIComponent(name) + '.png');
            b.smooth = false;
        }
        if (b.isError && b.isError()) {
            if (!b._cqWarned) { b._cqWarned = true; console.warn('CQ_FieldFeel: missing drawn sheet ' + name + ', using placeholders'); }
            return null;
        }
        return b.isReady() ? b : null;
    };

    //-------------------------------------------------------------------------
    // Floors
    //-------------------------------------------------------------------------
    function meta(obj, key) { return obj && obj.meta && obj.meta[key] !== undefined ? String(obj.meta[key]).trim() : ''; }
    function okFloor(f) { return FF.FLOORS.indexOf(f) >= 0 || f === 'none' ? f : ''; }
    FF._tileGuess = {};
    FF.isIndoor = function() {
        var ts = $gameMap.tileset();
        return !!($dataMap && $dataMap.meta && $dataMap.meta.indoor) || !!(ts && FF.cfg.indoor.test(ts.name));
    };
    FF.floorAt = function(x, y) {
        x = $gameMap.roundX(x); y = $gameMap.roundY(y);
        var f = okFloor(FF.cfg.regionFloors[$gameMap.regionId(x, y)] || '');
        if (f) return f;
        var tag = $gameMap.terrainTag(x, y), ts = $gameMap.tileset();
        if (tag > 0) {
            f = okFloor(meta(ts, 'floor ' + tag)) || okFloor(FF.cfg.terrainFloors[tag] || '');
            if (f) return f;
        }
        f = okFloor(meta($dataMap, 'floor')) || okFloor(meta(ts, 'floor'));
        if (f) return f;
        if ($gameMap.isBush(x, y)) return 'grass';
        if (FF.cfg.guess) {
            f = FF.guessFloor(x, y);
            if (f) return f;
        }
        return FF.cfg.defaultFloor;
    };
    FF.guessFloor = function(x, y) {
        var tiles = $gameMap.layeredTiles(x, y), flags = $gameMap.tilesetFlags(), indoor = FF.isIndoor();
        for (var i = 0; i < tiles.length; i++) {
            var id = tiles[i];
            if (!id || (flags[id] & 0x10)) continue;               // empty or drawn above characters
            if (Tilemap.isTileA1(id)) return 'water';
            var key = $gameMap.tilesetId() + ':' + id, c = FF._tileGuess[key];
            if (c === undefined) {
                c = tileColour(id);
                if (c === null) continue;                          // picture not loaded yet
                FF._tileGuess[key] = c;
            }
            if (!c || c.a < 0.35) continue;                        // mostly see-through: look below
            var g = classify(c, indoor);
            if (g) return g;
        }
        return '';
    };
    function tileColour(id) {
        var ts = $gameMap.tileset(), set, sx, sy, w = 48, h = 48;
        if (!ts) return false;
        if (Tilemap.isAutotile(id)) {
            var kind = Tilemap.getAutotileKind(id), tx = kind % 8, ty = Math.floor(kind / 8);
            if (Tilemap.isTileA2(id)) { set = 1; sx = tx * 2 * 48 + 12; sy = (ty - 2) * 3 * 48 + 60; w = h = 72; }
            else if (Tilemap.isTileA3(id)) { set = 2; sx = tx * 96; sy = (ty - 6) * 96; w = h = 96; }
            else if (Tilemap.isTileA4(id)) { set = 3; sx = tx * 96; sy = Math.floor((ty - 10) * 2.5 + (ty % 2 === 1 ? 0.5 : 0)) * 48; w = h = 96; }
            else return false;
        } else {
            set = Tilemap.isTileA5(id) ? 4 : 5 + Math.floor(id / 256);
            sx = (Math.floor(id / 128) % 2 * 8 + id % 8) * 48;
            sy = (Math.floor(id % 256 / 8) % 16) * 48;
        }
        var name = ts.tilesetNames[set];
        if (!name) return false;
        var bmp = ImageManager.loadTileset(name);
        if (!bmp.isReady()) return null;
        var tw = $gameMap.tileWidth() / 48;
        try {
            var data = bmp.context.getImageData(Math.floor(sx * tw), Math.floor(sy * tw), Math.max(1, Math.floor(w * tw)), Math.max(1, Math.floor(h * tw))).data;
            var r = 0, g = 0, b = 0, n = 0, total = data.length / 4;
            for (var i = 0; i < data.length; i += 4) {
                if (data[i + 3] < 128) continue;
                r += data[i]; g += data[i + 1]; b += data[i + 2]; n++;
            }
            return n ? { r: r / n, g: g / n, b: b / n, a: n / total } : { a: 0 };
        } catch (e) {
            return false;
        }
    }
    function classify(c, indoor) {
        var max = Math.max(c.r, c.g, c.b), min = Math.min(c.r, c.g, c.b);
        var s = max ? (max - min) / max : 0, l = (max + min) / 510, h = 0;
        if (max !== min) {
            if (max === c.r) h = 60 * (((c.g - c.b) / (max - min)) % 6);
            else if (max === c.g) h = 60 * ((c.b - c.r) / (max - min) + 2);
            else h = 60 * ((c.r - c.g) / (max - min) + 4);
        }
        if (h < 0) h += 360;
        if (s < 0.16) return l > 0.82 ? 'dirt' : 'stone';      // very light and grey: snow or sand, soft steps
        if (h >= 180 && h <= 255 && s > 0.25) return 'water';
        if (h >= 65 && h <= 170) return indoor ? '' : 'grass';  // indoors green is a rug or a cupboard, not grass
        if (h >= 12 && h < 65) return indoor ? 'wood' : 'dirt';
        return '';
    }

    //-------------------------------------------------------------------------
    // Sounds
    //-------------------------------------------------------------------------
    FF._lastTake = {};
    FF._lastStepFrame = -99;
    FF.playStep = function(floor, share) {
        var k = FF.stepsK();
        if (!k || floor === 'none' || FF.FLOORS.indexOf(floor) < 0) return;
        var now = Graphics.frameCount;
        if (share < 1 && now - FF._lastStepFrame < 4) return;   // followers never pile on the leader's step
        FF._lastStepFrame = now;
        var take;
        do { take = 1 + Math.floor(Math.random() * 3); } while (take === FF._lastTake[floor]);
        FF._lastTake[floor] = take;
        AudioManager.playSe({ name: 'CQFF_step_' + floor + '_' + take, volume: Math.round(FF.cfg.stepVolume * k * share),
                              pitch: 92 + Math.floor(Math.random() * 17), pan: 0 });
    };
    // YEP_FootstepSounds plays one sound per step for the player, followers and events.
    // The party's steps are ours (floor-aware, and the Footsteps setting turns them off),
    // so Yanfly's stop for the party only; townsfolk keep theirs.
    if (Imported.YEP_FootstepSounds && FF.cfg.yanflySteps !== 'keep') {
        var _GP_processFootstep = Game_Player.prototype.processFootstepSound;
        Game_Player.prototype.processFootstepSound = function() {
            if (FF.cfg.yanflySteps === 'keep') return _GP_processFootstep.call(this);
        };
        Game_Follower.prototype.canPlayFootsteps = function() { return FF.cfg.yanflySteps === 'keep' &&
            this.isVisible() && Game_Character.prototype.canPlayFootsteps.call(this); };
    }
    FF.ownSteps = function() { return !(Imported.YEP_FootstepSounds && FF.cfg.yanflySteps === 'keep'); };
    FF.playBump = function() {
        var k = FF.stepsK();
        if (k) AudioManager.playSe({ name: 'CQFF_bump', volume: Math.round(Math.min(100, FF.cfg.stepVolume * 1.4) * k), pitch: 95 + Math.floor(Math.random() * 10), pan: 0 });
    };

    //-------------------------------------------------------------------------
    // Bump: the player pushes into something that doesn't move. No lockout:
    // the game's own moveStraight runs first and decides everything.
    //-------------------------------------------------------------------------
    FF.bump = null;
    FF._bumpArmed = true;
    FF._bumpDir = 0;
    var _GP_moveStraight = Game_Player.prototype.moveStraight;
    Game_Player.prototype.moveStraight = function(d) {
        _GP_moveStraight.call(this, d);
        if (!this.isMovementSucceeded() && Input.dir4 === d && !this.isInVehicle() && !$gameMap.isEventRunning()) FF.noteBump(d, this.isDashing());
    };
    FF.noteBump = function(d, dash) {
        if (!FF._bumpArmed) return;
        FF._bumpArmed = false;
        FF._bumpDir = d;
        FF.bump = { frame: Graphics.frameCount, dir: d, dash: dash };
        FF.playBump();
        FF.mark($gamePlayer, 'oof', d);
        if (dash && !FF.calm()) $gameScreen.startShake(2, 9, 8);   // scaled (or skipped) by the Screen shake setting
    };
    function updateBumpArm() {
        var d = Input.dir4;
        if (d !== FF._bumpDir || $gamePlayer.isMoving()) FF._bumpArmed = true;
        FF._bumpDir = d;
    }

    //-------------------------------------------------------------------------
    // Idle moments. Any key, touch, event or message ends them in the same frame.
    //-------------------------------------------------------------------------
    FF.idle = { t: 0, acts: {} };
    function anyInput() {
        if (Input.dir4 || TouchInput.isPressed()) return true;
        var st = Input._currentState;
        for (var k in st) if (st[k]) return true;
        return false;
    }
    function keyOf(ch) { return ch === $gamePlayer ? 0 : ch._memberIndex; }
    function partyChars() {
        var list = [$gamePlayer];
        if ($gamePlayer.followers().isVisible()) list = list.concat($gamePlayer.followers().visibleFollowers());
        return list;
    }
    FF.idleReset = function() { FF.idle.t = 0; FF.idle.acts = {}; FF.idle.stage = 0; };
    FF.idleAct = function(ch) {
        var a = FF.idle.acts[keyOf(ch)];
        if (!a) return null;
        var p = FF.idle.t - a.start;
        if (p < 0) return null;
        if (p >= a.dur) return null;
        return { name: a.name, p: p, dur: a.dur };
    };
    FF.DUR = { yawn: 100, scratch: 72, look: 90, sit: Infinity };
    function plan(who, name, at) {
        var ch = partyChars()[who];
        if (!ch) return;
        FF.idle.acts[keyOf(ch)] = { name: name, start: at, dur: FF.DUR[name] };
    }
    function faceToward(ch, target) {
        var dx = target.x - ch.x, dy = target.y - ch.y;
        if (dx === 0 && dy === 0) return;
        ch.setDirection(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 6 : 4) : (dy > 0 ? 2 : 8));
    }
    FF.updateIdle = function() {
        var busy = !ConfigManager.cqffIdle || anyInput() || $gameMap.isEventRunning() || $gameMessage.isBusy() ||
            $gamePlayer.isMoving() || $gamePlayer.isInVehicle() || $gamePlayer.isTransparent() ||
            $gamePlayer.areFollowersGathering() || !$gamePlayer.characterName();
        if (busy) { if (FF.idle.t) FF.idleReset(); return; }
        var t = ++FF.idle.t, D = FF.cfg.idleDelay, G = FF.cfg.idleGap, party = partyChars(), st = FF.idle.stage || 0;
        // The leader leads; the others answer (a contagious yawn, a look, everyone sits down).
        if (st === 0 && t >= D) { plan(0, 'yawn', t); plan(1, 'yawn', t + 55); plan(2, 'look', t + 30); plan(3, 'look', t + 70); FF.idle.stage = 1; FF.idle.next = t + G; }
        else if (st === 1 && t >= FF.idle.next) { plan(0, 'scratch', t); plan(1, 'look', t + 14); FF.idle.stage = 2; FF.idle.next = t + G; }
        else if (st === 2 && t >= FF.idle.next) { plan(0, 'sit', t); for (var i = 1; i < party.length; i++) plan(i, 'sit', t + 30 + i * 40); FF.idle.stage = 3; }
        for (var j = 1; j < party.length; j++) {
            var a = FF.idle.acts[keyOf(party[j])];
            if (a && a.name === 'look' && a.start === t) faceToward(party[j], party[0]);
        }
    };

    //-------------------------------------------------------------------------
    // Character sprites: every effect is a pixel offset, lean or pose on the
    // sprite. The character's tile, speed and timing are never touched.
    //-------------------------------------------------------------------------
    function managed(sprite) {
        var ch = sprite._character;
        if (!ch || sprite._tileId > 0 || !sprite._characterName || ch.isObjectCharacter() || ch instanceof Game_Vehicle) return null;
        if (ch === $gamePlayer) return 'player';
        if (ch instanceof Game_Follower) return ch.isVisible() ? 'follower' : null;
        if (ch instanceof Game_Event && FF.styleName(ch)) return 'event';
        return null;
    }
    function ease(x) { return x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x); }
    function dirXY(d) { return { x: d === 6 ? 1 : d === 4 ? -1 : 0, y: d === 2 ? 1 : d === 8 ? -1 : 0 }; }

    var _SC_update = Sprite_Character.prototype.update;
    Sprite_Character.prototype.update = function() {
        _SC_update.call(this);
        var kind = managed(this);
        if (kind) this.cqffUpdate(kind);
        else if (this._ff) this.cqffClear();
    };

    Sprite_Character.prototype.cqffClear = function() {
        this.pivot.x = this.pivot.y = 0;
        this.skew.x = 0;
        this.cqffScale(1, 1);
        if (this._ffOverlay) this._ffOverlay.visible = false;
        this._ff = null;
    };
    // Multiplies on top of any scale another plugin (CQ_MapLook breathing, YEP) set.
    Sprite_Character.prototype.cqffScale = function(sx, sy) {
        var f = this._ff || {}, ox = f.sx || 1, oy = f.sy || 1;
        if (sx !== ox) this.scale.x = this.scale.x / ox * sx;
        if (sy !== oy) this.scale.y = this.scale.y / oy * sy;
        if (this._ff) { this._ff.sx = sx; this._ff.sy = sy; }
    };

    Sprite_Character.prototype.cqffUpdate = function(kind) {
        var ch = this._character;
        var f = this._ff || (this._ff = { sx: 1, sy: 1, lean: 0, lastPat: 1, moveF: 0, dashF: 0, stillF: 99, stopT: 99, stopK: 0,
                                           stopDir: 2, dip: 0, dipT: 0, stepN: 0, hopT: 99, hopDelay: 0, drift: 0, driftGo: 0,
                                           driftT: 0, seed: Math.random() * 1000 });
        var style = FF.STYLES[FF.styleName(ch) || 'plain'];
        var moving = ch.isMoving();
        var dash = moving && (ch === $gamePlayer ? ch.isDashing() : (kind === 'follower' && $gamePlayer.isDashing()));
        var walk = FF.walkOn(), calm = FF.calm();

        // --- steps: a foot lands on patterns 0 and 2
        var pat = ch.pattern();
        if ((moving || f.stillF < 2) && pat !== f.lastPat && (pat === 0 || pat === 2)) this.cqffFootDown(kind, dash, style);
        f.lastPat = pat;

        // --- moving / stopping (one still frame between tiles is not a stop)
        if (moving) {
            if (f.stillF >= 45 && kind === 'follower') { f.hopT = 0; f.hopDelay = (ch._memberIndex - 1) * 6; }
            f.moveF++; f.dashF = dash ? f.dashF + 1 : Math.max(0, f.dashF - 3); f.stillF = 0;
        } else {
            f.stillF++;
            if (f.stillF === 2 && f.moveF >= 16) {
                var k = f.dashF > 8 ? style.stop : style.walkStop;
                if (kind === 'follower') k *= 0.6;
                if (k > 0) { f.stopT = 0; f.stopK = k; f.stopDir = ch.direction(); }
                if (f.dashF > 8 && kind === 'player') FF.puff(this.cqffFloor(), ch, 'stop');
            }
            if (f.stillF >= 2) { f.moveF = 0; f.dashF = 0; }
        }

        var ox = 0, oy = 0, lean = 0, sx = 1, sy = 1;
        var d = dirXY(ch.direction());

        // --- walk and run feel
        if (walk) {
            var target = 0;
            if (moving || f.stillF < 2) target = dash ? style.runLean * Math.min(1, f.dashF / 18) : style.walkLean;
            f.lean += (target - f.lean) * 0.2;
            lean = f.lean * d.x;
            if (f.dipT > 0) { f.dipT--; oy += f.dip; }
            if (style.lift && moving && pat === 1) oy -= style.lift;
            if (f.stopT < 16) {
                var st = f.stopT++, s = dirXY(f.stopDir);
                var c = st < 4 ? ease(st / 4) : 1 - ease((st - 4) / 12);
                ox += Math.round(2 * f.stopK * c) * s.x;
                oy += Math.round(1 * f.stopK * c) * s.y;
                lean += 0.1 * f.stopK * c * s.x;
                sy *= 1 - 0.05 * f.stopK * c;
            }
        } else {
            f.lean = 0; f.stopT = 99;
        }

        // --- bump (player): nudge toward the wall and back
        if (kind === 'player' && FF.bump && !calm) {
            var age = Graphics.frameCount - FF.bump.frame;
            if (age >= 0 && age < 14) {
                var b = dirXY(FF.bump.dir), amp = FF.bump.dash ? 3 : 2;
                var bc = age < 3 ? age / 3 : (14 - age) / 11;
                ox += Math.round(amp * bc) * b.x;
                oy += Math.round(amp * bc) * b.y;
                if (b.x) sx *= 1 - 0.05 * bc; else sy *= 1 - 0.05 * bc;
            }
        }

        // --- followers: a little sway, a hop to catch up
        if (kind === 'follower' && FF.driftOn()) {
            if (--f.driftT <= 0) { f.driftGo = Math.round((Math.random() * 2 - 1) * 3); f.driftT = 70 + Math.floor(Math.random() * 80); }
            f.drift += (f.driftGo - f.drift) * 0.05;
            var dv = Math.round(f.drift);
            if (d.y) ox += dv; else oy += Math.round(dv / 2);
            if (f.hopT < 99) {
                if (f.hopDelay > 0) f.hopDelay--;
                else {
                    var hp = f.hopT++;
                    if (hp < 12) oy -= Math.round(4 * Math.sin(Math.PI * hp / 12));
                    else f.hopT = 99;
                }
            }
        } else if (kind === 'follower') {
            f.drift = 0; f.hopT = 99;
        }

        // --- idle moments
        var act = FF.idleAct(ch), overlay = false;
        if (act) {
            var sheet = FF.sheetFor(ch, 'idle');
            if (sheet && act.name !== 'look' && this._bushDepth === 0) {
                overlay = this.cqffShowIdle(sheet, act);
            } else if (act.name === 'yawn') {
                var y1 = act.p < 20 ? ease(act.p / 20) : act.p < 70 ? 1 : 1 - ease((act.p - 70) / 30);
                if (!calm) sy *= 1 + 0.06 * y1;
            } else if (act.name === 'scratch') {
                if (!calm && act.p < 60) ox += (Math.floor(act.p / 6) % 2) ? 1 : 0;
            } else if (act.name === 'sit') {
                var s1 = calm ? 1 : ease(act.p / 12);
                sy *= 1 - 0.16 * s1; sx *= 1 + 0.06 * s1;
            }
            if (act.p === 14 && (act.name === 'yawn' || act.name === 'scratch')) FF.mark(ch, act.name, 0);
        }

        // --- run frames (drawn sheet)
        if (!overlay && dash && walk) {
            var run = FF.sheetFor(ch, 'run');
            if (run && this._bushDepth === 0) overlay = this.cqffShowRun(run);
        }
        if (!overlay && this._ffOverlay && this._ffOverlay.visible) {
            this._ffOverlay.visible = false;
            this.updateCharacterFrame();
        }

        if (calm) { ox = oy = 0; lean = 0; if (!act || act.name !== 'sit') { sx = sy = 1; } }
        this.pivot.x = -ox;
        this.pivot.y = -oy;
        this.skew.x = -lean;        // positive lean = top of the sprite toward the right
        this.cqffScale(sx, sy);
    };

    Sprite_Character.prototype.cqffFloor = function() {
        var ch = this._character;
        return FF.floorAt(Math.round(ch._realX), Math.round(ch._realY));
    };
    Sprite_Character.prototype.cqffFootDown = function(kind, dash, style) {
        var f = this._ff, ch = this._character;
        f.stepN++;
        if (style.dip && FF.walkOn()) { f.dip = style.dip; f.dipT = 5; }
        if (kind === 'event') return;
        var floor = this.cqffFloor();
        if (FF.ownSteps()) FF.playStep(floor, kind === 'player' ? 1 : FF.cfg.followerStep);
        if (FF.calm()) return;
        if (kind === 'player' ? (dash || f.stepN % 2 === 0) : (dash && f.stepN % 2 === 0)) FF.puff(floor, ch, dash ? 'run' : 'walk');
    };

    function ensureOverlay(sprite) {
        if (!sprite._ffOverlay) {
            sprite._ffOverlay = new Sprite();
            sprite._ffOverlay.anchor.x = 0.5;
            sprite._ffOverlay.anchor.y = 1;
            sprite.addChild(sprite._ffOverlay);
        }
        return sprite._ffOverlay;
    }
    // Idle sheet: 4 frames across; rows yawn, scratch, sit. Cell = sheet width / 4, height / 3.
    Sprite_Character.prototype.cqffShowIdle = function(sheet, act) {
        var row = { yawn: 0, scratch: 1, sit: 2 }[act.name];
        if (row === undefined) return false;
        var o = ensureOverlay(this), cw = sheet.width / 4, chh = sheet.height / 3, fr;
        if (act.name === 'sit') fr = Math.min(3, Math.floor(act.p / 8));
        else if (act.name === 'scratch') fr = Math.floor(act.p / 9) % 4;
        else fr = Math.min(3, Math.floor(act.p / act.dur * 4));
        o.bitmap = sheet;
        o.setFrame(fr * cw, row * chh, cw, chh);
        o.visible = true;
        this.setFrame(0, 0, 0, 0);
        return true;
    };
    // Run sheet: the same layout as one character of a walking sheet (3 patterns x 4 directions).
    Sprite_Character.prototype.cqffShowRun = function(sheet) {
        var o = ensureOverlay(this), cw = sheet.width / 3, chh = sheet.height / 4, ch = this._character;
        o.bitmap = sheet;
        o.setFrame(ch.pattern() * cw, (ch.direction() - 2) / 2 * chh, cw, chh);
        o.visible = true;
        this.setFrame(0, 0, 0, 0);
        return true;
    };

    //-------------------------------------------------------------------------
    // Puffs (under the feet) and marks (small ink marks by the head)
    //-------------------------------------------------------------------------
    var INK = '#3b2a1f', PAPER = '#f7f0de';
    FF.PUFF = {
        grass: { cols: ['#6f9a45', '#8fbf5a', '#c9d98a'], n: 4, life: 18, rise: 1.3, fall: 0.18, size: 4 },
        dirt:  { cols: ['#c8a878', '#b08f62', '#e0c9a0'], n: 4, life: 22, rise: 0.5, fall: 0.02, size: 5 },
        stone: { cols: ['#c9c4bb', '#a8a39a'], n: 3, life: 14, rise: 0.4, fall: 0.02, size: 4 },
        wood:  { cols: ['#d9c7a5'], n: 2, life: 14, rise: 0.3, fall: 0.01, size: 4 },
        water: { cols: ['#e6f3ff', '#9cc4e4', '#ffffff'], n: 3, life: 16, rise: 1.5, fall: 0.2, size: 4, ring: true }
    };
    var _bits = {};
    function bitOf(col, size) {
        var key = col + size;
        if (!_bits[key]) {
            var b = new Bitmap(size, size);
            b.fillRect(0, 0, size, size, col);
            if (size >= 3) { b.clearRect(0, 0, 1, 1); b.clearRect(size - 1, 0, 1, 1); b.clearRect(0, size - 1, 1, 1); b.clearRect(size - 1, size - 1, 1, 1); }
            _bits[key] = b;
        }
        return _bits[key];
    }
    var _ring = null;
    function ringBitmap() {
        if (_ring) return _ring;
        var b = new Bitmap(28, 10), c = b.context;
        c.imageSmoothingEnabled = false;
        c.strokeStyle = 'rgba(230,243,255,0.95)'; c.lineWidth = 2;
        c.beginPath(); c.ellipse(14, 5, 12, 3.5, 0, 0, Math.PI * 2); c.stroke();
        b._setDirty();
        return (_ring = b);
    }
    FF.puff = function(floor, ch, how) {
        var set = SceneManager._scene && SceneManager._scene._spriteset;
        var spec = FF.PUFF[floor];
        if (!set || !set.cqffSpawn || !spec || FF.calm()) return;
        var back = dirXY(ch.direction());
        var n = how === 'walk' ? Math.max(1, spec.n - 1) : how === 'stop' ? spec.n + 2 : spec.n;
        for (var i = 0; i < n; i++) {
            set.cqffSpawn({
                bitmap: bitOf(spec.cols[i % spec.cols.length], spec.size), rx: ch._realX, ry: ch._realY,
                ox: (Math.random() * 10 - 5) - back.x * 6, oy: -2 - back.y * 4,
                vx: (Math.random() - 0.5) * 0.8 - back.x * 0.5, vy: -spec.rise * (0.6 + Math.random() * 0.6),
                g: spec.fall, life: spec.life + Math.floor(Math.random() * 5)
            });
        }
        if (spec.ring) set.cqffSpawn({ bitmap: ringBitmap(), rx: ch._realX, ry: ch._realY, ox: 0, oy: -3, vx: 0, vy: 0, g: 0,
                                      life: 18, grow: true });
    };

    var _marks = {};
    FF.markBitmap = function(name) {
        if (_marks[name]) return _marks[name];
        var b = new Bitmap(28, 24), c = b.context;
        c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = INK; c.fillStyle = INK; c.lineWidth = 2;
        if (name === 'yawn') {                       // a small paper puff with a sleepy wave
            c.fillStyle = PAPER; c.beginPath(); c.ellipse(14, 11, 11, 8, 0, 0, Math.PI * 2); c.fill(); c.stroke();
            c.beginPath(); c.moveTo(7, 12); c.quadraticCurveTo(10.5, 7, 14, 12); c.quadraticCurveTo(17.5, 17, 21, 12); c.stroke();
        } else if (name === 'scratch') {             // three short scribbles
            for (var i = 0; i < 3; i++) {
                c.beginPath(); c.moveTo(6 + i * 6, 16 - i * 3); c.lineTo(9 + i * 6, 10 - i * 3); c.lineTo(11 + i * 6, 15 - i * 3); c.stroke();
            }
        } else if (name === 'oof') {                 // impact lines
            [[4, 12, 10, 12], [7, 4, 12, 8], [7, 20, 12, 16]].forEach(function(l) { c.beginPath(); c.moveTo(l[0], l[1]); c.lineTo(l[2], l[3]); c.stroke(); });
        }
        b._setDirty();
        return (_marks[name] = b);
    };
    FF.mark = function(ch, name, dir) {
        var set = SceneManager._scene && SceneManager._scene._spriteset;
        if (set && set.cqffMark) set.cqffMark(ch, name, dir);
    };

    var _SM_createCharacters = Spriteset_Map.prototype.createCharacters;
    Spriteset_Map.prototype.createCharacters = function() {
        _SM_createCharacters.call(this);
        this._ffPuffs = [];
        this._ffMarks = [];
    };
    Spriteset_Map.prototype.cqffSpawn = function(p) {
        var s = null;
        for (var i = 0; i < this._ffPuffs.length; i++) if (!this._ffPuffs[i].visible) { s = this._ffPuffs[i]; break; }
        if (!s) {
            if (this._ffPuffs.length >= 40) return;
            s = new Sprite();
            s.anchor.x = 0.5; s.anchor.y = 0.5; s.z = 2;
            this._tilemap.addChild(s);
            this._ffPuffs.push(s);
        }
        s.bitmap = p.bitmap; s.visible = true; s.opacity = 255; s.scale.x = s.scale.y = 1;
        s._p = p; p.age = 0;
    };
    Spriteset_Map.prototype.cqffMark = function(ch, name, dir) {
        var s = null;
        for (var i = 0; i < this._ffMarks.length; i++) if (!this._ffMarks[i].visible) { s = this._ffMarks[i]; break; }
        if (!s) {
            if (this._ffMarks.length >= 8) return;
            s = new Sprite();
            s.anchor.x = 0.5; s.anchor.y = 1; s.z = 7;
            this._tilemap.addChild(s);
            this._ffMarks.push(s);
        }
        s.bitmap = FF.markBitmap(name); s.visible = true; s.opacity = 0;
        s._m = { ch: ch, dir: dir, age: 0, life: name === 'oof' ? 26 : 60 };
    };
    var _SM_update = Spriteset_Map.prototype.update;
    Spriteset_Map.prototype.update = function() {
        _SM_update.call(this);
        if (!this._ffPuffs) return;
        var tw = $gameMap.tileWidth(), th = $gameMap.tileHeight();
        this._ffPuffs.forEach(function(s) {
            if (!s.visible) return;
            var p = s._p;
            p.age++; p.ox += p.vx; p.oy += p.vy; p.vy += p.g;
            s.x = Math.round($gameMap.adjustX(p.rx) * tw + tw / 2 + p.ox);
            s.y = Math.round($gameMap.adjustY(p.ry) * th + th - 6 + p.oy);
            var k = p.age / p.life;
            s.opacity = 255 * (1 - k * k);
            if (p.grow) s.scale.x = s.scale.y = 0.5 + k * 0.9;
            if (p.age >= p.life) s.visible = false;
        });
        var sprites = this._characterSprites;
        this._ffMarks.forEach(function(s) {
            if (!s.visible) return;
            var m = s._m, sp = null;
            for (var i = 0; i < sprites.length; i++) if (sprites[i]._character === m.ch) { sp = sprites[i]; break; }
            m.age++;
            if (!sp || m.age >= m.life) { s.visible = false; return; }
            var ph = sp.patternHeight ? sp.patternHeight() : 48, dv = dirXY(m.dir);
            s.x = sp.x + (m.dir ? dv.x * 16 : 14);
            s.y = sp.y - ph + 4 - (m.dir ? 0 : Math.min(6, m.age / 6)) + (dv.y > 0 ? ph * 0.45 : 0);
            s.opacity = m.age < 6 ? m.age * 42 : m.age > m.life - 10 ? (m.life - m.age) * 25 : 255;
        });
    };

    //-------------------------------------------------------------------------
    // Map hooks
    //-------------------------------------------------------------------------
    var _SMap_start = Scene_Map.prototype.start;
    Scene_Map.prototype.start = function() {
        _SMap_start.call(this);
        FF.idleReset();
        FF._tileGuess = {};
    };
    var _SMap_updateMain = Scene_Map.prototype.updateMain;
    Scene_Map.prototype.updateMain = function() {
        _SMap_updateMain.call(this);
        if (this.isActive()) { updateBumpArm(); FF.updateIdle(); }
        else if (FF.idle.t) FF.idleReset();
    };

    //-------------------------------------------------------------------------
    // Our own settings page (no stock window anywhere on it)
    //-------------------------------------------------------------------------
    FF.ROWS = [
        { key: 'cqffWalk', label: 'Walk and run feel', vals: ['Off', 'On'], bool: true,
          help: 'The lazy walk, the lean when running and the stumble when you stop. Looks only: moving works the same.' },
        { key: 'cqffIdle', label: 'Idle moments', vals: ['Off', 'On'], bool: true,
          help: 'Stand still and the party yawns, scratches and sits down. Any key ends it at once.' },
        { key: 'cqffDrift', label: 'Follower drift', vals: ['Off', 'On'], bool: true,
          help: 'Followers sway a little, look around and hop to catch up. They never block the way.' },
        { key: 'cqffSteps', label: 'Footsteps and bumps', vals: ['Off', 'Soft', 'On'],
          help: 'Footstep sounds by floor (grass, dirt, stone, wood, water) and the soft bump sound.' },
        { key: 'cqffShake', label: 'Screen shake', vals: ['Off', 'Small', 'Full'],
          help: 'How much the screen shakes, everywhere in the game.' },
        { key: 'cqffCalm', label: 'Reduced motion', vals: ['Off', 'On'], bool: true,
          help: 'Keeps poses and sounds, stops bobbing, leaning, swaying, hops, dust puffs and bump nudges.' }
    ];
    FF.getOpt = function(row) { var v = ConfigManager[row.key]; return row.bool ? (v ? 1 : 0) : v; };
    FF.setOpt = function(row, i) { ConfigManager[row.key] = row.bool ? i === 1 : i; };

    function Scene_CQFieldFeel() { this.initialize.apply(this, arguments); }
    Scene_CQFieldFeel.prototype = Object.create(Scene_MenuBase.prototype);
    Scene_CQFieldFeel.prototype.constructor = Scene_CQFieldFeel;
    window.Scene_CQFieldFeel = Scene_CQFieldFeel;
    FF.Scene = Scene_CQFieldFeel;

    var PW = 720, PH = 516, ROW_Y = 92, ROW_H = 50;
    Scene_CQFieldFeel.prototype.create = function() {
        Scene_MenuBase.prototype.create.call(this);
        this._index = 0;
        this._wash = new Sprite(new Bitmap(Graphics.boxWidth, Graphics.boxHeight));
        this._wash.bitmap.fillAll('rgba(40,28,20,0.45)');
        this.addChild(this._wash);
        this._page = new Sprite(new Bitmap(PW, PH));
        var k = Math.min(1, (Graphics.boxWidth - 16) / PW, (Graphics.boxHeight - 16) / PH);
        this._page.scale.x = this._page.scale.y = k;
        this._page.x = Math.floor((Graphics.boxWidth - PW * k) / 2);
        this._page.y = Math.floor((Graphics.boxHeight - PH * k) / 2);
        this.addChild(this._page);
        this.cqDraw();
    };
    Scene_CQFieldFeel.prototype.terminate = function() {
        Scene_MenuBase.prototype.terminate.call(this);
        ConfigManager.save();
    };
    function roundRect(c, x, y, w, h, r) {
        c.beginPath();
        c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
        c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
    }
    Scene_CQFieldFeel.prototype.pillRects = function(r, row) {
        var n = row.vals.length, w = 92, gap = 8, x0 = PW - 40 - n * w - (n - 1) * gap, out = [];
        for (var i = 0; i < n; i++) out.push({ x: x0 + i * (w + gap), y: ROW_Y + r * ROW_H + 7, w: w, h: 36 });
        return out;
    };
    Scene_CQFieldFeel.prototype.backRect = function() { return { x: PW - 160, y: PH - 60, w: 124, h: 40 }; };
    Scene_CQFieldFeel.prototype.cqDraw = function() {
        var b = this._page.bitmap, c = b.context;
        b.clear();
        c.save();
        c.fillStyle = 'rgba(40,28,20,0.25)'; roundRect(c, 8, 10, PW - 12, PH - 12, 22); c.fill();
        c.fillStyle = PAPER; c.strokeStyle = INK; c.lineWidth = 3;
        roundRect(c, 3, 3, PW - 12, PH - 12, 22); c.fill(); c.stroke();
        c.restore();
        b.fontFace = FF.cfg.font; b.outlineWidth = 0; b.textColor = INK;
        b.fontSize = 34; b.drawText(FF.cfg.optionsName, 36, 24, PW - 72, 44, 'left');
        b.fontSize = 18; b.textColor = '#7a6450';
        b.drawText('Looks and sounds only. Moving and timing never change.', 36, 60, PW - 72, 26, 'left');
        var self = this;
        FF.ROWS.forEach(function(row, r) {
            var y = ROW_Y + r * ROW_H, sel = r === self._index;
            if (sel) { c.save(); c.fillStyle = '#efe1bf'; roundRect(c, 22, y + 4, PW - 56, ROW_H - 8, 12); c.fill(); c.restore(); }
            b.fontSize = 24; b.textColor = INK;
            b.drawText((sel ? '\u25B8 ' : '   ') + row.label, 36, y + 8, 340, 40, 'left');
            var cur = FF.getOpt(row);
            self.pillRects(r, row).forEach(function(p, i) {
                c.save();
                c.lineWidth = 2; c.strokeStyle = INK; c.fillStyle = i === cur ? INK : PAPER;
                roundRect(c, p.x + 0.5, p.y + 0.5, p.w, p.h, 19); c.fill(); c.stroke();
                c.restore();
                b.fontSize = 20; b.textColor = i === cur ? PAPER : INK;
                b.drawText(row.vals[i], p.x, p.y + 1, p.w, p.h, 'center');
            });
        });
        // help line for the selected row
        var hy = ROW_Y + FF.ROWS.length * ROW_H + 8;
        c.save(); c.strokeStyle = '#c9b48e'; c.lineWidth = 2; c.beginPath(); c.moveTo(36, hy); c.lineTo(PW - 44, hy); c.stroke(); c.restore();
        b.fontSize = 19; b.textColor = '#5a4636';
        this.cqWrap(b, FF.ROWS[this._index].help, 36, hy + 10, PW - 220, 26);
        var br = this.backRect();
        c.save(); c.lineWidth = 2; c.strokeStyle = INK; c.fillStyle = PAPER;
        roundRect(c, br.x + 0.5, br.y + 0.5, br.w, br.h, 20); c.fill(); c.stroke(); c.restore();
        b.fontSize = 22; b.textColor = INK;
        b.drawText('Back', br.x, br.y + 1, br.w, br.h, 'center');
        b._setDirty();
    };
    Scene_CQFieldFeel.prototype.cqWrap = function(b, text, x, y, w, lh) {
        var words = text.split(' '), line = '';
        for (var i = 0; i < words.length; i++) {
            var test = line ? line + ' ' + words[i] : words[i];
            if (b.measureTextWidth(test) > w && line) { b.drawText(line, x, y, w, lh, 'left'); y += lh; line = words[i]; }
            else line = test;
        }
        if (line) b.drawText(line, x, y, w, lh, 'left');
    };
    Scene_CQFieldFeel.prototype.update = function() {
        Scene_MenuBase.prototype.update.call(this);
        var row = FF.ROWS[this._index], changed = false;
        if (Input.isRepeated('down')) { this._index = (this._index + 1) % FF.ROWS.length; SoundManager.playCursor(); changed = true; }
        if (Input.isRepeated('up')) { this._index = (this._index + FF.ROWS.length - 1) % FF.ROWS.length; SoundManager.playCursor(); changed = true; }
        if (Input.isRepeated('right') || Input.isRepeated('left') || Input.isTriggered('ok')) {
            var n = row.vals.length, cur = FF.getOpt(row);
            var next = Input.isRepeated('left') ? Math.max(0, cur - 1) : Input.isRepeated('right') ? Math.min(n - 1, cur + 1) : (cur + 1) % n;
            if (next !== cur) { FF.setOpt(row, next); SoundManager.playCursor(); changed = true; }
        }
        if (TouchInput.isTriggered()) changed = this.cqTouch() || changed;
        if (Input.isTriggered('cancel') || TouchInput.isCancelled()) { SoundManager.playCancel(); this.popScene(); return; }
        if (changed) this.cqDraw();
    };
    Scene_CQFieldFeel.prototype.cqTouch = function() {
        var k = this._page.scale.x, x = (TouchInput.x - this._page.x) / k, y = (TouchInput.y - this._page.y) / k, self = this;
        var br = this.backRect();
        if (x >= br.x && x < br.x + br.w && y >= br.y && y < br.y + br.h) { SoundManager.playCancel(); this.popScene(); return false; }
        for (var r = 0; r < FF.ROWS.length; r++) {
            var row = FF.ROWS[r], hit = false;
            this.pillRects(r, row).forEach(function(p, i) {
                if (x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h) { FF.setOpt(row, i); hit = true; }
            });
            if (hit || (y >= ROW_Y + r * ROW_H && y < ROW_Y + (r + 1) * ROW_H && x > 20 && x < PW - 30)) {
                if (!hit) FF.setOpt(row, (FF.getOpt(row) + 1) % row.vals.length);
                self._index = r; SoundManager.playCursor();
                return true;
            }
        }
        return false;
    };
    FF.openOptions = function() { SceneManager.push(Scene_CQFieldFeel); };

    // One line in the game's own Options opens our page.
    // With YEP_OptionsCore the list comes from its categories, so the line joins one of them
    // (the "Visual" one if there is one, else the first) instead of every list.
    if (FF.cfg.optionsEntry && Imported.YEP_OptionsCore && window.Yanfly && Yanfly.Param && Yanfly.Param.OptionsCategories) {
        (function() {
            var cats = Yanfly.Param.OptionsCategories, cat = null;
            cats.forEach(function(c) { if (!cat && /visual/i.test(String(c.Name))) cat = c; });
            cat = cat || cats[0];
            if (!cat || !cat.OptionsList) return;
            var J = JSON.stringify;
            cat.OptionsList.push({
                Name: FF.cfg.optionsName,
                HelpDesc: J('Walk feel, idle moments, follower drift, footsteps, screen shake\nand reduced motion.'),
                Symbol: 'cqffPage',
                ShowHide: J('show = true;'), Enable: J('enabled = true;'), Ext: J('ext = 0;'),
                MakeCommandCode: J('this.addCommand(name, symbol, enabled, ext);'),
                DrawItemCode: J('var rect = this.itemRectForText(index);\nthis.resetTextColor();\nthis.changePaintOpacity(true);\n' +
                                'this.drawOptionsName(index);\nthis.drawText("\u203A", rect.x, rect.y, rect.width, "right");'),
                ProcessOkCode: J('SoundManager.playOk();\nCQ.FieldFeel.openOptions();'),
                CursorRightCode: J(''), CursorLeftCode: J(''),
                DefaultConfigCode: J(''), SaveConfigCode: J(''), LoadConfigCode: J('')
            });
        })();
    } else if (FF.cfg.optionsEntry) {
        var _WO_makeCommandList = Window_Options.prototype.makeCommandList;
        Window_Options.prototype.makeCommandList = function() {
            _WO_makeCommandList.call(this);
            this.addCommand(FF.cfg.optionsName, 'cqffPage');
        };
        var _WO_statusText = Window_Options.prototype.statusText;
        Window_Options.prototype.statusText = function(index) {
            return this.commandSymbol(index) === 'cqffPage' ? '\u203A' : _WO_statusText.call(this, index);
        };
        var _WO_processOk = Window_Options.prototype.processOk;
        Window_Options.prototype.processOk = function() {
            if (this.commandSymbol(this.index()) === 'cqffPage') { SoundManager.playOk(); FF.openOptions(); return; }
            _WO_processOk.call(this);
        };
        ['cursorRight', 'cursorLeft'].forEach(function(fn) {
            var orig = Window_Options.prototype[fn];
            Window_Options.prototype[fn] = function(wrap) {
                if (this.commandSymbol(this.index()) === 'cqffPage') return;
                orig.call(this, wrap);
            };
        });
    }

    //-------------------------------------------------------------------------
    // Commands and script helpers
    //-------------------------------------------------------------------------
    var _GI_pluginCommand = Game_Interpreter.prototype.pluginCommand;
    Game_Interpreter.prototype.pluginCommand = function(command, args) {
        _GI_pluginCommand.call(this, command, args);
        if (command !== 'FieldFeel') return;
        var a = (args[0] || '').toLowerCase();
        if (a === 'options') FF.openOptions();
        if (a === 'idle') FF.cfg.idleDelay = Math.max(30, Number(args[1]) || FF.cfg.idleDelay);
    };
    FF.set = function(o) {
        var map = { walk: 'cqffWalk', idle: 'cqffIdle', drift: 'cqffDrift', steps: 'cqffSteps', shake: 'cqffShake', calm: 'cqffCalm' };
        Object.keys(o).forEach(function(k) {
            if (map[k]) ConfigManager[map[k]] = typeof FF.DEFAULTS[map[k]] === 'boolean' ? !!o[k] : o[k];
            else if (k in FF.cfg) FF.cfg[k] = o[k];
        });
        if ('idle' in o && !o.idle) FF.idleReset();
    };
    FF.state = function() {
        var s = {};
        Object.keys(FF.DEFAULTS).forEach(function(k) { s[k] = ConfigManager[k]; });
        s.idleT = FF.idle.t;
        s.idleActs = JSON.parse(JSON.stringify(FF.idle.acts, function(k, v) { return v === Infinity ? 'forever' : v; }));
        s.floor = $gamePlayer ? FF.floorAt($gamePlayer.x, $gamePlayer.y) : null;
        return s;
    };
})();
