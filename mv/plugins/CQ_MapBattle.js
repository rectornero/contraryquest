//=============================================================================
// CQ_MapBattle.js
//=============================================================================
/*:
 * @plugindesc v0.1.0 Battles on the map itself, with the Starchasers battle feel (feel test).
 * @author Artache studio
 *
 * @param Config file
 * @desc JSON file in data/ that sets each actor's moves and each foe's habits.
 * @default CQ_MapBattle.json
 *
 * @param Zoom
 * @desc How far the camera closes in when a fight starts (1 = no zoom).
 * @default 1.5
 *
 * @param Calm effects
 * @desc true = no dark impact frames, softer shakes and flashes.
 * @type boolean
 * @default false
 *
 * @param Font face
 * @desc Font for numbers, cards and menus (a face the game already loads, or one loaded from Font file).
 * @default GameFont
 *
 * @param Font file
 * @desc Optional file in fonts/ to load as Font face (for example IMFell.ttf). Leave empty if the game loads it.
 * @default
 *
 * @param Title font face
 * @desc Font for phase banners and cut-in names.
 * @default GameFont
 *
 * @param Title font file
 * @desc Optional file in fonts/ to load as Title font face (for example Caveat.ttf).
 * @default
 *
 * @param Title command
 * @desc Adds a title-screen command that jumps to the test map. Leave empty for none.
 * @default Battle test
 *
 * @help
 * ----------------------------------------------------------------------------
 * A feel test: fights happen right where you meet the monsters, on the map
 * tiles, with the party's own map sprites. Ported from Starchasers (Godot):
 * phases that act at once, visible foe intents (crosshairs, no numbers),
 * impact (flash, knockback, hit-stop by share of HP), numbers sized by how
 * much a hit mattered, crits with a light star and a dark impact frame,
 * knock-outs as events, a slow-motion final blow, ultimate cut-ins.
 *
 * A foe on the map: an event whose Note is  <MB foe: ENEMY_ID>  (optional
 * <MB group: NAME> to fight together). The event draws the enemy's battler
 * picture and, when it touches the player, runs the plugin command
 *     MapBattle start
 * The config file's "testMap" can also place foes on one map at load time,
 * so the game's own maps and database stay untouched.
 *
 * Controls: arrows aim, OK moves / confirms, Q/W switch friend, Cancel opens
 * the phase menu. Mouse: click a friend, a tile, a target.
 * ----------------------------------------------------------------------------
 */

(function() {
'use strict';

var params = PluginManager.parameters('CQ_MapBattle');
var CONFIG_FILE = String(params['Config file'] || 'CQ_MapBattle.json');
var ZOOM = Number(params['Zoom'] || 1) || 1;
var CALM = String(params['Calm effects']) === 'true';
var TITLE_CMD = String(params['Title command'] || '');
var FONT = String(params['Font face'] || FONT);
var TITLE_FONT = String(params['Title font face'] || FONT);
if (params['Font file']) Graphics.loadFont(FONT, 'fonts/' + params['Font file']);
if (params['Title font file'] && TITLE_FONT !== FONT) Graphics.loadFont(TITLE_FONT, 'fonts/' + params['Title font file']);

var CQ = window.CQ = window.CQ || {};
var MB = CQ.MapBattle = { active: false, pending: null, version: '0.1.0', auto: false, log: [] };
var F = null;                       // the current fight
var TW = 48;                        // tile size (read again at fight start)

// Colours: CQ's white and ink look; sides keep Starchasers' gold (crew) and red (foes).
var C = {
    ink: '#2b2118', paper: '#fbf5e6', paperDim: '#efe6d0',
    crew: 0xe8b84a, foe: 0xd8463a, dark: 0x1d1610, move: 0x8fd0ff, aim: 0xff6a50, cursor: 0xfff4dc,
    hurtNum: '#ff5a48', foeNum: '#fff6e0', critNum: '#ffd34d', healNum: '#8be07e',
    hpCrew: 0x8fd16a, hpFoe: 0xe0533f
};

// Starchasers' drawn effects (assets/fx/drawn), reused frame for frame:
// [frames, cell width, ticks per frame at 30 fps, contact frame, anchor]
var FX = {
    slash:   [6, 46, [1, 1, 1, 2, 2, 2], 3, 'c'],
    impact:  [6, 46, [1, 1, 3, 2, 2, 2], 2, 'c'],
    debris:  [6, 46, [1, 2, 2, 2, 2, 3], 1, 'b'],
    zap:     [6, 44, [1, 1, 1, 1, 3, 2], 4, 'c'],
    zap_hit: [6, 44, [1, 1, 3, 2, 2, 2], 0, 'c'],
    thrust:  [6, 44, [1, 1, 1, 2, 2, 2], 2, 'c'],
    mark:    [6, 44, [2, 2, 2, 3, 3, 2], 2, 'c'],
    flourish:[6, 44, [2, 2, 2, 3, 3, 3], 1, 'c'],
    crystal_shatter: [6, 42, [1, 2, 2, 3, 3, 3], 0, 'b'],
    shutdown:[6, 44, [2, 2, 3, 3, 4, 6], 0, 'b']
};

function cfg() { return window.$dataMapBattle || {}; }
function key(x, y) { return x + ',' + y; }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function ease(t) { return 1 - Math.pow(1 - clamp(t, 0, 1), 3); }
function dist(a, b) { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y); }
function note(s) { MB.log.push(s); if (MB.log.length > 200) MB.log.shift(); }
function* wait(n) { for (var i = 0; i < n; i++) yield; }

//-----------------------------------------------------------------------------
// Config and skills. Moves are made from the config at load time and appended
// to $dataSkills, so the game's database files stay as they are.

DataManager._databaseFiles.push({ name: '$dataMapBattle', src: CONFIG_FILE });

var _isDatabaseLoaded = DataManager.isDatabaseLoaded;
DataManager.isDatabaseLoaded = function() {
    if (!_isDatabaseLoaded.call(this)) return false;
    if (!MB._injected) { MB._injected = true; MB.injectSkills(); }
    return true;
};

MB.makeSkill = function(spec) {
    var heal = spec.kind === 'heal';
    var s = {
        id: $dataSkills.length, name: spec.name || 'Attack', animationId: spec.anim || 0,
        damage: { critical: !heal, elementId: spec.element != null ? spec.element : -1, formula: spec.formula || '0',
                  type: heal ? 3 : 1, variance: spec.variance != null ? spec.variance : 15 },
        description: '', effects: [], hitType: spec.magic ? 2 : 1, iconIndex: spec.icon || 0, message1: '',
        message2: '', mpCost: spec.mp || 0, note: '', meta: {}, occasion: 1, repeats: 1, requiredWtypeId1: 0,
        requiredWtypeId2: 0, scope: heal ? 7 : 1, speed: 0, stypeId: 0, successRate: 100, tpCost: spec.tp || 0,
        tpGain: spec.tpGain != null ? spec.tpGain : (spec.tp ? 0 : 10)
    };
    MB.fillMissing(s, $dataSkills);
    $dataSkills.push(s);
    return s.id;
};

// Plugins that read notetags at load (Yanfly's skill cost, cooldown, action sequence...) put extra fields on every
// skill. Moves made here come after that pass, and those plugins then fail on them (seen on the real CQRPG project,
// 31 Dec: YEP_X_SkillCostItems). Give each move the missing fields of a skill with an empty note, whose values are
// those plugins' plain defaults, so nothing of that skill's own setup carries over.
MB.fillMissing = function(obj, table) {
    var t = null, first = null;
    for (var i = 1; i < table.length && !t; i++) {
        if (!table[i]) continue;
        first = first || table[i];
        if (!String(table[i].note || '').trim()) t = table[i];
    }
    t = t || first;
    if (!t) return;
    Object.keys(t).forEach(function(k) {
        if (k in obj) return;
        var v = t[k];
        obj[k] = (v && typeof v === 'object') ? JsonEx.makeDeepCopy(v) : v;
    });
};

MB.injectSkills = function() {
    var c = cfg();
    var actors = c.actors || {};
    Object.keys(actors).forEach(function(id) {
        ['attack', 'skill', 'ult'].forEach(function(slot) {
            var spec = actors[id][slot];
            if (spec) { spec._slot = slot; spec._skillId = spec.formula ? MB.makeSkill(spec) : (spec.skillId || 1); }
        });
    });
    var enemies = c.enemies || {};
    Object.keys(enemies).forEach(function(id) {
        var e = enemies[id];
        if (e.formula) e._skillId = MB.makeSkill({ name: e.name || 'Attack', formula: e.formula, magic: e.magic });
    });
};

MB.actorSpec = function(actorId) {
    var a = (cfg().actors || {})[actorId] || {};
    var out = { move: a.move || 4, cutin: a.cutin || '', moves: [] };
    var atk = a.attack || { name: 'Attack', range: 1, fx: 'slash', sound: 'slash', _skillId: 1, _slot: 'attack' };
    if (!atk._skillId) atk._skillId = 1;
    out.moves.push(atk);
    if (a.skill) out.moves.push(a.skill);
    if (a.ult) out.moves.push(a.ult);
    return out;
};

MB.enemySpec = function(enemyId) {
    var d = cfg().defaults || {};
    var e = (cfg().enemies || {})[enemyId] || {};
    var data = $dataEnemies[enemyId];
    var skillId = e._skillId || (data && data.actions && data.actions[0] ? data.actions[0].skillId : 1) || 1;
    return {
        move: e.move != null ? e.move : (d.foeMove || 3), size: e.size || d.foeSize || 1.5, side: e.side || 'monsters',
        boss: !!e.boss,
        attack: { name: 'Attack', _skillId: skillId, range: e.range || d.foeRange || 1, fx: e.fx || d.foeFx || 'impact',
                  sound: e.sound || 'impact', shot: !!e.shot, magic: !!e.magic, _slot: 'attack' }
    };
};

//-----------------------------------------------------------------------------
// Foes on the map: events with <MB foe: id> draw their enemy's battler picture.

Game_Event.prototype.mbFoeId = function() {
    if (this._erased || this._pageIndex < 0) return 0;
    var ev = this.event();
    return ev && ev.meta && ev.meta['MB foe'] ? Number(ev.meta['MB foe']) : 0;
};
Game_Event.prototype.mbBattlerName = function() {
    var id = this.mbFoeId();
    return id && $dataEnemies[id] ? $dataEnemies[id].battlerName : '';
};
Game_Event.prototype.mbSize = function() {
    return MB.enemySpec(this.mbFoeId()).size;
};

var _SC_updateBitmap = Sprite_Character.prototype.updateBitmap;
Sprite_Character.prototype.updateBitmap = function() {
    var c = this._character;
    var bn = c && c.mbBattlerName ? c.mbBattlerName() : '';
    if (bn) {
        if (this._mbName !== bn) {
            this._mbName = bn;
            var hue = c.mbHue ? c.mbHue() : 0;
            this.bitmap = ImageManager.loadEnemy(bn, hue);
            this._characterName = '';
            this._tileId = 0;
        }
        return;
    }
    if (this._mbName) {
        this._mbName = '';
        this._tilesetId = -1;
        this.scale.x = this.scale.y = 1;
    }
    _SC_updateBitmap.call(this);
};

var _SC_updateFrame = Sprite_Character.prototype.updateFrame;
Sprite_Character.prototype.updateFrame = function() {
    if (this._mbName) {
        if (this.bitmap && this.bitmap.isReady()) {
            var bw = this.bitmap.width, bh = this.bitmap.height;
            this.setFrame(0, 0, bw, bh);
            var k = TW * (this._character.mbSize() || 1.5) / Math.max(bh, bw * 0.8);
            var breathe = 1 + Math.sin((Graphics.frameCount + this.spriteId * 17) / 22) * 0.025;
            var face = this._character.mbFlip && this._character.mbFlip() ? -1 : 1;
            this.scale.x = k * face;
            this.scale.y = k * breathe;
        }
        return;
    }
    _SC_updateFrame.call(this);
};

//-----------------------------------------------------------------------------
// Fighters on the board. They are characters, so they walk like the party does.

function MB_Unit() { this.initialize.apply(this, arguments); }
MB_Unit.prototype = Object.create(Game_Character.prototype);
MB_Unit.prototype.constructor = MB_Unit;

MB_Unit.prototype.initialize = function(battler, isCrew, x, y, dir) {
    Game_Character.prototype.initialize.call(this);
    this.battler = battler;
    this.isCrew = isCrew;
    this.setThrough(true);
    this.setMoveSpeed(isCrew ? 5 : 4.5);
    this.locate(x, y);
    this.setDirection(dir || 2);
    this.ox = 0; this.oy = 0; this.flash = 0; this.flashCol = [255, 255, 255];
    this.acted = false; this.ko = false; this.fadeOut = 0; this.intent = null; this.guardGlint = 0;
    if (isCrew) {
        this.spec = MB.actorSpec(battler.actorId());
        this.setImage(battler.characterName(), battler.characterIndex());
    } else {
        this.spec = MB.enemySpec(battler.enemyId());
        this.side = this.spec.side;
    }
};
MB_Unit.prototype.screenX = function() { return Game_Character.prototype.screenX.call(this) + Math.round(this.ox); };
MB_Unit.prototype.screenY = function() { return Game_Character.prototype.screenY.call(this) + Math.round(this.oy); };
MB_Unit.prototype.mbBattlerName = function() { return this.isCrew ? '' : this.battler.enemy().battlerName; };
MB_Unit.prototype.mbHue = function() { return this.isCrew ? 0 : this.battler.battlerHue(); };
MB_Unit.prototype.mbSize = function() { return this.isCrew ? 1 : this.spec.size; };
MB_Unit.prototype.mbFlip = function() { return !this.isCrew && this._mbFaceRight; };
MB_Unit.prototype.alive = function() { return !this.ko; };
MB_Unit.prototype.name = function() { return this.battler.name(); };
MB_Unit.prototype.headY = function() { return this.isCrew ? 54 : Math.round(this.spec.size * TW) + 4; };
MB_Unit.prototype.chestY = function() { return this.isCrew ? 26 : Math.round(this.spec.size * TW * 0.45); };
MB_Unit.prototype.faceToward = function(t) {
    var dx = t.x - this.x, dy = t.y - this.y;
    if (Math.abs(dx) >= Math.abs(dy) && dx !== 0) this.setDirection(dx > 0 ? 6 : 4);
    else if (dy !== 0) this.setDirection(dy > 0 ? 2 : 8);
    if (!this.isCrew && dx !== 0) this._mbFaceRight = dx > 0;
};
// map pixel of the feet / chest, for effects in the field layers
MB_Unit.prototype.px = function() { return this._realX * TW + TW / 2 + this.ox; };
MB_Unit.prototype.py = function() { return this._realY * TW + TW - 6 + this.oy; };

//-----------------------------------------------------------------------------
// Time: hit-stop freezes the fight, slow motion runs it at a fraction.

var Clock = {
    stop: 0, slow: 0, acc: 0, scale: 0.2,
    reset: function() { this.stop = 0; this.slow = 0; this.acc = 0; },
    step: function() {
        if (this.stop > 0) { this.stop--; return false; }
        if (this.slow > 0) {
            this.slow--;
            this.acc += this.scale;
            if (this.acc >= 1) { this.acc -= 1; return true; }
            return false;
        }
        return true;
    },
    hitstop: function(sec) { this.stop = Math.max(this.stop, Math.round(sec * 60)); }
};
MB.clock = Clock;
MB.FX = FX;
// Drawn effect files: CQMB_fx_<name>.png unless an add-on (CQ_BattleFX) says otherwise.
MB.stripFile = function(name) { return 'CQMB_fx_' + name; };
// For add-ons that draw in the fight (CQ_BattleFX): the pieces they need from inside this plugin.
MB.kit = {
    fight: function() { return F; }, tw: function() { return TW; }, clock: Clock, wait: wait, ease: ease, clamp: clamp,
    colours: C, calm: CALM, zoom: ZOOM, font: FONT, titleFont: TITLE_FONT, cfg: cfg, areaUnits: function(u, s, t) { return areaUnits(u, s, t); }
};

var _SA_update = Sprite_Animation.prototype.update;
Sprite_Animation.prototype.update = function() {
    if (MB.active && !MB.tick) return;
    _SA_update.call(this);
};

//-----------------------------------------------------------------------------
// Hooks into the map scene.

var _GI_pluginCommand = Game_Interpreter.prototype.pluginCommand;
Game_Interpreter.prototype.pluginCommand = function(command, args) {
    _GI_pluginCommand.call(this, command, args);
    if (command === 'MapBattle' && (args[0] || 'start') === 'start') {
        MB.pending = { eventId: this._eventId };
        this.setWaitMode('mapbattle');
    }
};
var _GI_updateWaitMode = Game_Interpreter.prototype.updateWaitMode;
Game_Interpreter.prototype.updateWaitMode = function() {
    if (this._waitMode === 'mapbattle') {
        if (MB.active || MB.pending) return true;
        this._waitMode = '';
        return false;
    }
    return _GI_updateWaitMode.call(this);
};

var _GP_canMove = Game_Player.prototype.canMove;
Game_Player.prototype.canMove = function() { return !MB.active && _GP_canMove.call(this); };
var _GE_updateSelfMovement = Game_Event.prototype.updateSelfMovement;
Game_Event.prototype.updateSelfMovement = function() { if (!MB.active) _GE_updateSelfMovement.call(this); };
var _SM_isMenuEnabled = Scene_Map.prototype.isMenuEnabled;
Scene_Map.prototype.isMenuEnabled = function() { return !MB.active && _SM_isMenuEnabled.call(this); };
var _SM_isMapTouchOk = Scene_Map.prototype.isMapTouchOk;
Scene_Map.prototype.isMapTouchOk = function() { return !MB.active && _SM_isMapTouchOk.call(this); };
var _SM_checkGameover = Scene_Map.prototype.checkGameover;
Scene_Map.prototype.checkGameover = function() { if (!MB.active) _SM_checkGameover.call(this); };
var _GA_itemCri = Game_Action.prototype.itemCri;
Game_Action.prototype.itemCri = function(target) {
    if (MB.active && MB._noCrit) return 0;            // Starchasers: foes never crit, intents stay exact
    return _GA_itemCri.call(this, target);
};

var _SM_update = Scene_Map.prototype.update;
Scene_Map.prototype.update = function() {
    _SM_update.call(this);
    if (MB.pending && !MB.active && !SceneManager.isSceneChanging()) MB.begin(this, MB.pending.eventId);
    if (MB.active) MB.update(this);
};
var _SM_terminate = Scene_Map.prototype.terminate;
Scene_Map.prototype.terminate = function() {
    if (MB.active) MB.abort();
    _SM_terminate.call(this);
};

var _SpM_updatePosition = Spriteset_Map.prototype.updatePosition;
Spriteset_Map.prototype.updatePosition = function() {
    _SpM_updatePosition.call(this);
    if (MB.active && F) { this.x += Math.round(F.shakeX); this.y += Math.round(F.shakeY); }
};

//-----------------------------------------------------------------------------
// Test map: foes placed from the config, no edits to the game's map files.

var _DM_loadMapData = DataManager.loadMapData;
DataManager.loadMapData = function(mapId) { MB._loadingMapId = mapId; _DM_loadMapData.call(this, mapId); };
var _DM_onLoad = DataManager.onLoad;
DataManager.onLoad = function(object) {
    _DM_onLoad.call(this, object);
    if (object !== $dataMap) return;
    var list = [];
    var t = cfg().testMap;
    if (t && t.mapId === MB._loadingMapId && t.foes) list = list.concat(t.foes);
    var m = (cfg().maps || {})[String(MB._loadingMapId)];
    if (m) list = list.concat(m);
    list.forEach(function(f) {
        if (f.once && f.key && MB.isDefeated(f.key)) return;
        object.events.push(MB.foeEventData(object.events.length, f));
    });
};
// Foes placed with "once": true and a "key" stay gone after they are beaten (saved with the game).
MB.isDefeated = function(k) { return !!($gameSystem && $gameSystem._mbDefeated && $gameSystem._mbDefeated[k]); };
MB.markDefeated = function(k) { if (!$gameSystem._mbDefeated) $gameSystem._mbDefeated = {}; $gameSystem._mbDefeated[k] = true; };
MB.foeEventData = function(id, f) {
    var noteText = '<MB foe:' + f.enemy + '>' + (f.group ? '<MB group:' + f.group + '>' : '');
    var meta = { 'MB foe': String(f.enemy) };
    if (f.group) meta['MB group'] = String(f.group);
    if (f.key) meta['MB key'] = String(f.key);
    meta['MB injected'] = true;
    return {
        id: id, name: 'MB foe ' + id, note: noteText, meta: meta, x: f.x, y: f.y,
        pages: [{
            conditions: { actorId: 1, actorValid: false, itemId: 1, itemValid: false, selfSwitchCh: 'A',
                          selfSwitchValid: false, switch1Id: 1, switch1Valid: false, switch2Id: 1,
                          switch2Valid: false, variableId: 1, variableValid: false, variableValue: 0 },
            directionFix: false, image: { characterIndex: 0, characterName: '', direction: 2, pattern: 1, tileId: 0 },
            list: [{ code: 356, indent: 0, parameters: ['MapBattle start'] }, { code: 0, indent: 0, parameters: [] }],
            moveFrequency: 3, moveRoute: { list: [{ code: 0, parameters: [] }], repeat: true, skippable: false, wait: false },
            moveSpeed: 3, moveType: f.still ? 0 : 1, priorityType: 1, stepAnime: false, through: false, trigger: 2,
            walkAnime: true
        }]
    };
};

if (TITLE_CMD) {
    var _WTC_make = Window_TitleCommand.prototype.makeCommandList;
    Window_TitleCommand.prototype.makeCommandList = function() {
        _WTC_make.call(this);
        if (cfg().testMap) this.addCommand(TITLE_CMD, 'mbTest');
    };
    var _ST_createCommandWindow = Scene_Title.prototype.createCommandWindow;
    Scene_Title.prototype.createCommandWindow = function() {
        _ST_createCommandWindow.call(this);
        this._commandWindow.setHandler('mbTest', this.commandMbTest.bind(this));
    };
    Scene_Title.prototype.commandMbTest = function() {
        var t = cfg().testMap;
        DataManager.setupNewGame();
        if (t.party) {
            $gameParty._actors = t.party.slice();
            // YEP_PartySystem keeps its own list of who fights; refill it from the new party.
            if ($gameParty.initializeBattleMembers) $gameParty.initializeBattleMembers();
            $gamePlayer.refresh();
            $gameParty.members().forEach(function(a) { a.recoverAll(); });
        }
        var s = t.start || [$dataSystem.startX, $dataSystem.startY, 2];
        $gamePlayer.reserveTransfer(t.mapId, s[0], s[1], s[2] || 2, 0);
        this._commandWindow.close();
        this.fadeOutAll();
        SceneManager.goto(Scene_Map);
    };
}

//-----------------------------------------------------------------------------
// The board: which tiles are part of the fight and who stands where.

function inArea(x, y) { var a = F.area; return x >= a.x0 && x <= a.x1 && y >= a.y0 && y <= a.y1; }

function blockedByEvent(x, y) {
    return $gameMap.eventsXyNt(x, y).some(function(ev) {
        return F.foeEvents.indexOf(ev) < 0 && ev.isNormalPriority() && !ev.isThrough() &&
            (ev.characterName() || ev.tileId() > 0 || ev.mbBattlerName());
    });
}

function standable(x, y) {
    var k = key(x, y);
    if (F.stand[k] !== undefined) return F.stand[k];
    var ok = $gameMap.isValid(x, y) && inArea(x, y) &&
        [2, 4, 6, 8].some(function(d) { return $gameMap.isPassable(x, y, d); }) && !blockedByEvent(x, y);
    F.stand[k] = ok;
    return ok;
}

function canStep(x, y, d) {
    var nx = $gameMap.roundXWithDirection(x, d), ny = $gameMap.roundYWithDirection(y, d);
    return standable(nx, ny) && $gameMap.isPassable(x, y, d) && $gameMap.isPassable(nx, ny, 10 - d);
}

function unitAt(x, y, except) {
    for (var i = 0; i < F.units.length; i++) {
        var u = F.units[i];
        if (u !== except && u.alive() && u.x === x && u.y === y) return u;
    }
    return null;
}

// Breadth-first reach: who can stand where within `max` steps. Friends can be passed, not foes.
function reach(u, max) {
    var res = {}, q = [[u.x, u.y]];
    res[key(u.x, u.y)] = { d: 0, p: null, x: u.x, y: u.y };
    while (q.length) {
        var c = q.shift(), cur = res[key(c[0], c[1])];
        if (cur.d >= max) continue;
        for (var d = 2; d <= 8; d += 2) {
            var nx = $gameMap.roundXWithDirection(c[0], d), ny = $gameMap.roundYWithDirection(c[1], d);
            var k = key(nx, ny);
            if (res[k] || !canStep(c[0], c[1], d)) continue;
            var o = unitAt(nx, ny, u);
            if (o && o.isCrew !== u.isCrew) continue;
            res[k] = { d: cur.d + 1, p: key(c[0], c[1]), x: nx, y: ny };
            q.push([nx, ny]);
        }
    }
    Object.keys(res).forEach(function(k) { var r = res[k]; r.free = !unitAt(r.x, r.y, u); });
    return res;
}
function pathTo(res, x, y) {
    var out = [], k = key(x, y);
    while (k && res[k] && res[k].p) { out.unshift([res[k].x, res[k].y]); k = res[k].p; }
    return out;
}

function opponents(u) { return F.units.filter(function(o) { return o.alive() && o.isCrew !== u.isCrew; }); }
function friends(u) { return F.units.filter(function(o) { return o.alive() && o.isCrew === u.isCrew; }); }

function movesTargets(u, spec, from) {
    from = from || u;
    var range = spec.range || 1;
    if (spec.kind === 'heal') {
        return friends(u).filter(function(o) { return dist(from, o) <= range && o.battler.hp < o.battler.mhp; });
    }
    return opponents(u).filter(function(o) {
        var dd = dist(from, o);
        if (dd < 1 || dd > range) return false;
        if (spec.area === 'line' && o.x !== from.x && o.y !== from.y) return false;
        return true;
    });
}

function areaTiles(u, spec, t) {
    if (spec.area === 'cross') return [[t.x, t.y], [t.x + 1, t.y], [t.x - 1, t.y], [t.x, t.y + 1], [t.x, t.y - 1]];
    if (spec.area === 'line') {
        var sx = Math.sign(t.x - u.x), sy = Math.sign(t.y - u.y), out = [];
        for (var i = 1; i <= (spec.range || 1); i++) out.push([u.x + sx * i, u.y + sy * i]);
        return out;
    }
    return [[t.x, t.y]];
}
function areaUnits(u, spec, t) {
    if (spec.kind === 'heal') return [t];
    var tiles = areaTiles(u, spec, t);
    return opponents(u).filter(function(o) { return tiles.some(function(p) { return p[0] === o.x && p[1] === o.y; }); });
}

//-----------------------------------------------------------------------------
// Starting and ending a fight.

MB.begin = function(scene, eventId) {
    MB.pending = null;
    var anchor = $gameMap.event(eventId);
    if (!anchor || !anchor.mbFoeId()) { note('start: no foe event'); return; }
    TW = $gameMap.tileWidth();
    var group = anchor.event().meta['MB group'];
    var radius = cfg().fightRadius || 6;
    var events = $gameMap.events().filter(function(ev) {
        if (!ev.mbFoeId()) return false;
        if (group) return ev.event().meta['MB group'] === group;
        return Math.abs(ev.x - anchor.x) + Math.abs(ev.y - anchor.y) <= radius;
    });
    F = MB.fight = {
        scene: scene, units: [], crew: [], foes: [], foeEvents: events, stand: {}, round: 0, result: null,
        fx: [], shakeX: 0, shakeY: 0, shakePow: 0, neg: 0, gridAlpha: 0, view: null, cursor: null,
        acting: null, active: null, focus: null, help: '', banner: null, hudDirty: true, stats: { crewHits: 0, kos: 0 }
    };
    MB.active = true;
    Clock.reset();
    // board area: the party plus the foes, with room around them
    var xs = [$gamePlayer.x], ys = [$gamePlayer.y];
    events.forEach(function(ev) { xs.push(ev.x); ys.push(ev.y); });
    var pad = 3;
    var a = { x0: Math.min.apply(null, xs) - pad, x1: Math.max.apply(null, xs) + pad,
              y0: Math.min.apply(null, ys) - pad, y1: Math.max.apply(null, ys) + pad };
    while (a.x1 - a.x0 < 12) { a.x0--; a.x1++; }
    while (a.y1 - a.y0 < 8) { a.y0--; a.y1++; }
    a.x0 = Math.max(0, a.x0); a.y0 = Math.max(0, a.y0);
    a.x1 = Math.min($gameMap.width() - 1, a.x1); a.y1 = Math.min($gameMap.height() - 1, a.y1);
    F.area = a;
    MB.buildLayers(scene);
    MB.setupUnits();
    MB.preload();
    F.main = MB.fightMain();
    note('fight starts: ' + F.foes.length + ' foes');
};

MB.setupUnits = function() {
    var leader = $gamePlayer;
    F.savedTransparent = $gamePlayer.isTransparent();
    var members = $gameParty.battleMembers().filter(function(m) { return m.isAlive(); });
    var spots = [[leader.x, leader.y, leader.direction()]];
    $gamePlayer.followers().visibleFollowers().forEach(function(f) { spots.push([f.x, f.y, f.direction()]); });
    var startTp = cfg().startTp;
    // friends never share a tile: followers still stacked on the leader (a new game, a transfer) or hidden get
    // the nearest free walkable tile around the leader
    var taken = {};
    F.foeEvents.forEach(function(ev) { taken[ev.x + ',' + ev.y] = true; });
    var freeSpot = function() {
        for (var r = 1; r <= 4; r++) {
            for (var dy = -r; dy <= r; dy++) {
                for (var dx = -r; dx <= r; dx++) {
                    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
                    var x = leader.x + dx, y = leader.y + dy;
                    if (!$gameMap.isValid(x, y) || taken[x + ',' + y]) continue;
                    if (![2, 4, 6, 8].some(function(d) { return $gameMap.isPassable(x, y, d); })) continue;
                    return [x, y, leader.direction()];
                }
            }
        }
        return [leader.x, leader.y, leader.direction()];
    };
    members.forEach(function(actor, i) {
        var s = spots[i];
        if (!s || taken[s[0] + ',' + s[1]]) s = freeSpot();
        taken[s[0] + ',' + s[1]] = true;
        var u = new MB_Unit(actor, true, s[0], s[1], s[2]);
        actor.onBattleStart();
        if (startTp != null) actor.setTp(Math.max(actor.tp, startTp));
        F.crew.push(u); F.units.push(u);
    });
    $gameTroop.clear();
    F.foeEvents.forEach(function(ev) {
        var e = new Game_Enemy(ev.mbFoeId(), 0, 0);
        var u = new MB_Unit(e, false, ev.x, ev.y, ev.direction());
        u.event = ev;
        F.foes.push(u); F.units.push(u);
        $gameTroop._enemies.push(e);
        ev.setTransparent(true);
    });
    $gamePlayer.setTransparent(true);
    F.sides = [];
    F.foes.forEach(function(u) { if (F.sides.indexOf(u.side) < 0) F.sides.push(u.side); });
    F.units.forEach(function(u) { MB.addUnitSprite(u); });
};

MB.preload = function() {
    Object.keys(MB.FX).forEach(function(n) { ImageManager.loadSystem(MB.stripFile(n)); });
    if (MB.preloadMore) MB.preloadMore(F);
    F.crew.forEach(function(u) {
        if (u.spec.cutin) ImageManager.loadPicture(u.spec.cutin);
        ImageManager.loadFace(u.battler.faceName());
    });
};

MB.snapshot = function() {
    F.snap = {
        actors: F.crew.map(function(u) {
            var b = u.battler;
            return { hp: b.hp, mp: b.mp, tp: b.tp, states: b._states.slice(), turns: JsonEx.makeDeepCopy(b._stateTurns) };
        }),
        pos: F.units.map(function(u) { return [u.x, u.y, u.direction()]; })
    };
};

MB.restoreSnapshot = function() {
    var s = F.snap;
    F.crew.forEach(function(u, i) {
        var b = u.battler, a = s.actors[i];
        b._states = a.states.slice(); b._stateTurns = JsonEx.makeDeepCopy(a.turns);
        b.setHp(a.hp); b.setMp(a.mp); b.setTp(a.tp);
    });
    $gameTroop._enemies = [];
    F.foes.forEach(function(u) {
        u.battler = new Game_Enemy(u.battler.enemyId(), 0, 0);
        $gameTroop._enemies.push(u.battler);
    });
    F.units.forEach(function(u, i) {
        var p = s.pos[i];
        u.locate(p[0], p[1]); u.setDirection(p[2]);
        u.ko = false; u.fadeOut = 0; u.acted = false; u.intent = null; u.ox = u.oy = 0; u.flash = 0;
        u.setOpacity(255);
    });
    F.round = 0; F.result = null; F.stats = { crewHits: 0, kos: 0 };
    F.hudDirty = true;
};

MB.finish = function() {
    var scene = F.scene, leader = F.crew[0];
    F.foeEvents.forEach(function(ev) {
        var meta = ev.event().meta;
        if (meta['MB key']) MB.markDefeated(String(meta['MB key']));
        // Events saved in the map file: self switch A turns on, so a foe event with an empty
        // "self switch A" page stays gone; without such a page it comes back when the map reloads.
        if (!meta['MB injected']) $gameSelfSwitches.setValue([$gameMap.mapId(), ev.eventId(), 'A'], true);
        ev.erase();
    });
    $gamePlayer.locate(leader.x, leader.y);
    $gamePlayer.setDirection(leader.direction());
    $gamePlayer.setTransparent(F.savedTransparent);
    $gamePlayer.followers().synchronize(leader.x, leader.y, leader.direction());
    MB.removeLayers(scene);
    $gameScreen.startZoom(Graphics.width / 2, Graphics.height / 2, 1, 1);
    $gameScreen.clearZoom();
    $gamePlayer.center(leader.x, leader.y);
    $gameTroop.clear();
    MB.active = false;
    note('fight over: ' + F.result);
    MB.lastResult = F.result;
    F = MB.fight = null;
};

MB.abort = function() {
    if (!F) return;
    F.foeEvents.forEach(function(ev) { ev.setTransparent(false); });
    $gamePlayer.setTransparent(F.savedTransparent);
    $gameScreen.clearZoom();
    MB.active = false;
    F = MB.fight = null;
};

//-----------------------------------------------------------------------------
// The flow of a fight.

MB.fightMain = function*() {
    yield* MB.intro();
    MB.snapshot();
    for (;;) {
        yield* MB.rounds();
        if (F.result === 'win') break;
        yield* MB.secondChance();
    }
    yield* MB.victory();
    yield* MB.outro();
    MB.finish();
};

MB.rounds = function*() {
    for (;;) {
        F.round++;
        F.hudDirty = true;
        MB.pickIntents();
        yield* MB.banner(cfg().crewBanner || 'The guild moves', 'crew');
        yield* MB.crewPhase();
        if (F.result) return;
        for (var i = 0; i < F.sides.length; i++) {
            var side = F.sides[i];
            if (!F.foes.some(function(u) { return u.alive() && u.side === side; })) continue;
            yield* MB.banner((cfg().sides || {})[side] || 'The monsters move', 'foe');
            yield* MB.foePhase(side);
            if (F.result) return;
        }
        F.units.forEach(function(u) { if (u.alive()) { u.battler.updateStateTurns(); u.battler.removeStatesAuto(2); } });
    }
};

MB.intro = function*() {
    F.camera = null;
    $gameScreen.startZoom(Graphics.width / 2, Graphics.height / 2, ZOOM, 30);
    MB.sfx('flame_whoosh', 70, 110);
    // the party steps out of the walking line onto the board
    var leader = F.crew[0];
    var taken = {}; taken[key(leader.x, leader.y)] = true;
    F.foes.forEach(function(f) { taken[key(f.x, f.y)] = true; });
    var foeC = MB.centroid(F.foes);
    var rr = reach(leader, 4);
    var spots = Object.keys(rr).map(function(k) { return rr[k]; }).filter(function(r) { return !taken[key(r.x, r.y)]; });
    spots.sort(function(p, q) {
        var sp = Math.abs(p.d - 1.5) * 3 + Math.hypot(p.x - foeC.x, p.y - foeC.y) * 0.5 + (p.x === leader.x || p.y === leader.y ? 0 : 1);
        var sq = Math.abs(q.d - 1.5) * 3 + Math.hypot(q.x - foeC.x, q.y - foeC.y) * 0.5 + (q.x === leader.x || q.y === leader.y ? 0 : 1);
        return sp - sq;
    });
    var walks = [];
    F.crew.slice(1).forEach(function(u) {
        var spot = spots.find(function(s) { return !taken[key(s.x, s.y)] && Math.abs(s.x - leader.x) + Math.abs(s.y - leader.y) >= 1; });
        if (!spot) return;
        taken[key(spot.x, spot.y)] = true;
        var r = reach(u, 12);
        var path = r[key(spot.x, spot.y)] ? pathTo(r, spot.x, spot.y) : [];
        walks.push(MB.walk(u, path));
    });
    F.crew.forEach(function(u) { u.faceToward(foeC); });
    for (var t = 0; t < 24 || walks.length; t++) {
        F.gridAlpha = Math.min(1, t / 20);
        walks = walks.filter(function(g) { return !g.next().done; });
        yield;
    }
    F.crew.forEach(function(u) { u.faceToward(MB.nearest(u, F.foes)); });
    F.foes.forEach(function(u) { u.faceToward(MB.nearest(u, F.crew)); });
    F.gridAlpha = 1;
};

MB.outro = function*() {
    var leader = F.crew[0];
    F.view = null; F.help = '';
    var walks = F.crew.slice(1).filter(function(u) { return u.alive(); }).map(function(u) {
        var r = reach(u, 30);
        return MB.walk(u, r[key(leader.x, leader.y)] ? pathTo(r, leader.x, leader.y) : []);
    });
    F.crew.forEach(function(u) { if (u.ko) { u.ko = false; u.fadeOut = 0; } });
    $gameScreen.startZoom(Graphics.width / 2, Graphics.height / 2, 1, 30);
    var target = { x: leader.x, y: leader.y };
    for (var t = 0; t < 30 || walks.length; t++) {
        F.gridAlpha = Math.max(0, 1 - t / 20);
        F.camera = target;
        walks = walks.filter(function(g) { return !g.next().done; });
        yield;
    }
};

//-----------------------------------------------------------------------------
// The crew's phase: each friend moves and acts at once, in any order.

MB.crewPhase = function*() {
    F.phase = 'crew';
    var gs = cfg().guardState || 2;
    F.crew.forEach(function(u) { u.acted = false; if (u.alive()) u.battler.removeState(gs); });
    F.hudDirty = true;
    F.active = null;
    for (;;) {
        if (F.result) return;
        var ready = F.crew.filter(function(u) { return u.alive() && !u.acted; });
        if (!ready.length) break;
        if (!F.active || ready.indexOf(F.active) < 0) MB.setActive(ready[0]);
        if (MB.auto) { yield* MB.crewAuto(F.active); continue; }
        var r = yield* MB.chooseMove(F.active);
        if (r === 'end') break;
        if (r === 'switch') continue;
        var a = yield* MB.chooseAction(F.active);
        if (a === 'back') {
            var u = F.active;
            u.locate(u.start[0], u.start[1]); u.setDirection(u.start[2]);
            F.hudDirty = true;
        }
    }
    F.active = null; F.view = null; F.help = '';
    F.crew.forEach(function(u) { u.acted = false; });
    F.hudDirty = true;
};

MB.setActive = function(u) {
    F.active = u;
    F.cursor = { x: u.x, y: u.y };
    F.hudDirty = true;
};

MB.readDir = function() {
    if (Input.isRepeated('left')) return 4;
    if (Input.isRepeated('right')) return 6;
    if (Input.isRepeated('up')) return 8;
    if (Input.isRepeated('down')) return 2;
    return 0;
};

MB.touchTile = function() {
    if (!TouchInput.isTriggered()) return null;
    var sp = F.scene._spriteset, s = sp.scale.x || 1;
    var mx = (TouchInput.x - sp.x) / s + $gameMap.displayX() * TW;
    var my = (TouchInput.y - sp.y) / s + $gameMap.displayY() * TW;
    return { x: Math.floor(mx / TW), y: Math.floor(my / TW) };
};

MB.chooseMove = function*(u) {
    var res = reach(u, u.spec.move);
    F.view = { mode: 'move', unit: u, reach: res };
    u.start = [u.x, u.y, u.direction()];
    F.help = 'Arrows: aim   OK: move here   Q / W: switch friend   Cancel: menu';
    for (;;) {
        yield;
        var d = MB.readDir();
        if (d) {
            var nx = clamp(F.cursor.x + (d === 6 ? 1 : d === 4 ? -1 : 0), F.area.x0, F.area.x1);
            var ny = clamp(F.cursor.y + (d === 2 ? 1 : d === 8 ? -1 : 0), F.area.y0, F.area.y1);
            if (nx !== F.cursor.x || ny !== F.cursor.y) { F.cursor.x = nx; F.cursor.y = ny; MB.ui('move'); }
        }
        if (Input.isTriggered('pageup') || Input.isTriggered('pagedown')) {
            var ready = F.crew.filter(function(o) { return o.alive() && !o.acted; });
            if (ready.length > 1) {
                var i = ready.indexOf(u) + (Input.isTriggered('pagedown') ? 1 : -1);
                MB.setActive(ready[(i + ready.length) % ready.length]);
                MB.ui('move');
                return 'switch';
            }
        }
        var confirm = Input.isTriggered('ok');
        var tt = MB.touchTile();
        if (tt && inArea(tt.x, tt.y)) { F.cursor.x = tt.x; F.cursor.y = tt.y; confirm = true; }
        if (confirm) {
            var other = unitAt(F.cursor.x, F.cursor.y, u);
            if (other && other.isCrew && !other.acted) { MB.setActive(other); MB.ui('move'); return 'switch'; }
            var r = res[key(F.cursor.x, F.cursor.y)];
            if (r && (r.free || (r.x === u.x && r.y === u.y))) {
                MB.ui('ok');
                F.view = { mode: 'walk', unit: u };
                yield* MB.walk(u, pathTo(res, r.x, r.y));
                return 'moved';
            }
            if (other && !other.isCrew) { F.inspect = F.inspect === other ? null : other; continue; }
            MB.ui('no');
        }
        if (Input.isTriggered('cancel') || TouchInput.isCancelled()) {
            MB.ui('back');
            var pick = yield* MB.menu([
                { name: 'Next friend', symbol: 'next' },
                { name: 'End the phase', symbol: 'end' },
                { name: 'Back', symbol: 'back' }
            ], u);
            if (pick === 'end') return 'end';
            if (pick === 'next') {
                var rd = F.crew.filter(function(o) { return o.alive() && !o.acted; });
                MB.setActive(rd[(rd.indexOf(u) + 1) % rd.length]);
                return 'switch';
            }
        }
    }
};

MB.chooseAction = function*(u) {
    for (;;) {
        F.view = { mode: 'menu', unit: u };
        F.help = 'Choose a move';
        var items = u.spec.moves.map(function(m, i) {
            var cost = m.tp ? m.tp + '%' : m.mp ? m.mp + ' MP' : '';
            var can = movesTargets(u, m).length > 0 && u.battler.mp >= (m.mp || 0) && u.battler.tp >= (m.tp || 0);
            return { name: (m._slot === 'ult' ? '\u2605 ' : '') + m.name, cost: cost, symbol: 'm' + i, enabled: can };
        });
        items.push({ name: 'Guard', symbol: 'guard' });
        items.push({ name: 'Wait', symbol: 'wait' });
        var pick = yield* MB.menu(items, u);
        if (!pick) return 'back';
        if (pick === 'wait') { u.acted = true; F.hudDirty = true; return 'done'; }
        if (pick === 'guard') { yield* MB.doGuard(u); u.acted = true; F.hudDirty = true; return 'done'; }
        var spec = u.spec.moves[Number(pick.slice(1))];
        var t = yield* MB.chooseTarget(u, spec);
        if (!t) continue;
        yield* MB.doAction(u, spec, t);
        u.acted = true;
        F.hudDirty = true;
        return 'done';
    }
};

MB.chooseTarget = function*(u, spec) {
    var list = movesTargets(u, spec).sort(function(a, b) { return a.x - b.x || a.y - b.y; });
    if (!list.length) return null;
    var idx = 0;
    F.view = { mode: 'aim', unit: u, spec: spec, targets: list, target: list[0] };
    F.help = 'Arrows: next target   OK: go   Cancel: back';
    for (;;) {
        yield;
        var d = MB.readDir();
        if (d) {
            idx = (idx + (d === 6 || d === 2 ? 1 : list.length - 1)) % list.length;
            F.view.target = list[idx];
            MB.ui('move');
        }
        var tt = MB.touchTile();
        if (tt) {
            var hit = list.find(function(o) { return o.x === tt.x && o.y === tt.y; });
            if (hit) { F.view.target = hit; return hit; }
        }
        if (Input.isTriggered('ok')) return list[idx];
        if (Input.isTriggered('cancel') || TouchInput.isCancelled()) { MB.ui('back'); return null; }
    }
};

// Auto play for the crew, used by the test bench and for filming.
MB.crewAuto = function*(u) {
    var plan = MB.plan(u);
    F.view = null;
    yield* wait(10);
    yield* MB.walk(u, plan.path);
    if (plan.spec && plan.target) yield* MB.doAction(u, plan.spec, plan.target);
    else yield* MB.doGuard(u);
    u.acted = true;
    F.hudDirty = true;
    yield* wait(8);
};

//-----------------------------------------------------------------------------
// Foes: intents are chosen before the crew moves, and they never lie.

MB.pickIntents = function() {
    F.foes.forEach(function(f) {
        if (!f.alive()) { f.intent = null; return; }
        var best = null, bestScore = 1e9;
        F.crew.forEach(function(c) {
            if (!c.alive()) return;
            var score = dist(f, c) * 10 + c.battler.hpRate() * 5;
            if (score < bestScore) { bestScore = score; best = c; }
        });
        f.intent = best;
    });
};

// Where a fighter should go and what to do there.
MB.plan = function(u) {
    var res = reach(u, u.spec.move);
    var options = [];
    var moves = u.isCrew ? u.spec.moves.slice().reverse() : [u.spec.attack];
    var targetsFor = function(spec, x, y) { return movesTargets(u, spec, { x: x, y: y }); };
    if (!u.isCrew) {
        var t = u.intent && u.intent.alive() ? u.intent : MB.nearest(u, F.crew);
        u.intent = t;
        var best = null, bs = 1e9;
        Object.keys(res).forEach(function(k) {
            var r = res[k];
            if (!r.free && !(r.x === u.x && r.y === u.y)) return;
            var dd = Math.abs(r.x - t.x) + Math.abs(r.y - t.y);
            var inR = dd >= 1 && dd <= u.spec.attack.range;
            var s = (inR ? 0 : 1000 + dd * 10) + r.d;
            if (s < bs) { bs = s; best = r; }
        });
        var inRange = best && Math.abs(best.x - t.x) + Math.abs(best.y - t.y) <= u.spec.attack.range;
        return { path: best ? pathTo(res, best.x, best.y) : [], spec: inRange ? u.spec.attack : null, target: inRange ? t : null };
    }
    Object.keys(res).forEach(function(k) {
        var r = res[k];
        if (!r.free && !(r.x === u.x && r.y === u.y)) return;
        moves.forEach(function(m) {
            if (u.battler.mp < (m.mp || 0) || u.battler.tp < (m.tp || 0)) return;
            targetsFor(m, r.x, r.y).forEach(function(t) {
                var val = m._slot === 'ult' ? 300 : m.kind === 'heal' ? (t.battler.hpRate() < 0.6 ? 250 : -1) : m._slot === 'skill' ? 120 : 100;
                if (val < 0) return;
                val += (1 - t.battler.hpRate()) * 40 - r.d;
                options.push({ val: val, r: r, m: m, t: t });
            });
        });
    });
    if (options.length) {
        options.sort(function(a, b) { return b.val - a.val; });
        var o = options[0];
        return { path: pathTo(res, o.r.x, o.r.y), spec: o.m, target: o.t };
    }
    var foe = MB.nearest(u, F.foes), best2 = null, b2 = 1e9;
    Object.keys(res).forEach(function(k) {
        var r = res[k];
        if (!r.free && !(r.x === u.x && r.y === u.y)) return;
        var s = (foe ? Math.abs(r.x - foe.x) + Math.abs(r.y - foe.y) : 0) * 10 + r.d;
        if (s < b2) { b2 = s; best2 = r; }
    });
    return { path: best2 ? pathTo(res, best2.x, best2.y) : [], spec: null, target: null };
};

MB.foePhase = function*(side) {
    F.phase = 'foe';
    var list = F.foes.filter(function(u) { return u.alive() && u.side === side; })
        .sort(function(a, b) { return a.y - b.y || a.x - b.x; });
    for (var i = 0; i < list.length; i++) {
        var u = list[i];
        if (F.result) return;
        if (!u.alive()) continue;
        F.acting = u;
        F.focus = u;
        yield* wait(10);
        var plan = MB.plan(u);
        yield* MB.walk(u, plan.path);
        if (plan.spec && plan.target && plan.target.alive()) yield* MB.doAction(u, plan.spec, plan.target);
        else yield* wait(12);
        F.acting = null;
        F.focus = null;
        yield* wait(6);
    }
};

//-----------------------------------------------------------------------------
// Moving and acting.

MB.walk = function*(u, path) {
    for (var i = 0; i < path.length; i++) {
        var p = path[i];
        var d = p[0] > u.x ? 6 : p[0] < u.x ? 4 : p[1] > u.y ? 2 : 8;
        u.moveStraight(d);
        if (!u.isCrew && (d === 4 || d === 6)) u._mbFaceRight = d === 6;
        while (u.isMoving()) yield;
    }
};

MB.doGuard = function*(u) {
    u.battler.addState(cfg().guardState || 2);
    u.guardGlint = 24;
    MB.sfx('hit_star', 70, 120);
    yield* wait(16);
};

MB.doAction = function*(u, spec, target) {
    var b = u.battler, skill = $dataSkills[spec._skillId];
    F.acting = u;
    F.view = { mode: 'act', unit: u };
    F.help = '';
    F.inspect = null;
    u.faceToward(target);
    F.focus = { x: (u.x + target.x) / 2, y: (u.y + target.y) / 2 };
    F.focusW = 0.5;
    var punch = spec._slot === 'ult';
    if (spec._slot === 'ult' && u.isCrew) yield* MB.cutIn(u, spec, target);
    if (punch) $gameScreen.startZoom(Graphics.width / 2, Graphics.height / 2, ZOOM * 1.12, 8);
    b.useItem(skill);
    F.hudDirty = true;
    var reps = spec.repeats || 1;
    var targets = areaUnits(u, spec, target);
    yield* MB.windup(u, spec, target, targets);
    note(u.name() + ' uses ' + spec.name + ' on ' + targets.map(function(t) { return t.name(); }).join(', '));
    for (var r = 0; r < reps; r++) {
        targets = targets.filter(function(t) { return t.alive(); });
        if (!targets.length) break;
        if (spec.shot) yield* MB.shot(u, target, spec);
        else if (spec.kind !== 'heal') yield* MB.lunge(u, target, 1);
        yield* wait(MB.hitFx(u, spec, targets, r));
        MB.sfx(spec.sound || (spec.kind === 'heal' ? 'hit_sun' : 'impact'), 90, 100);
        targets.forEach(function(t) { MB.applyHit(u, skill, spec, t); });
        yield;
        if (!spec.shot && spec.kind !== 'heal') yield* MB.lunge(u, target, -1);
        yield* wait(reps > 1 ? 10 : 18);
        if (F.result) break;
    }
    MB.aftermath(u, spec, target, targets);
    if (punch && !F.result) $gameScreen.startZoom(Graphics.width / 2, Graphics.height / 2, ZOOM, 20);
    F.acting = null;
    F.focus = null; F.focusW = 0;
    F.hudDirty = true;
};

// Hooks an add-on (CQ_BattleFX) replaces: before the first hit, each hit's drawn effect (returns the frames until
// contact), after the last hit.
MB.windup = function*() {};
MB.hitFx = function(u, spec, targets) {
    var fx = FX[spec.fx] || FX.impact;
    targets.forEach(function(t) { MB.playStrip(FX[spec.fx] ? spec.fx : 'impact', t); });
    var contact = 0;
    for (var i = 0; i < fx[3]; i++) contact += fx[2][i] * 2;
    return contact;
};
MB.aftermath = function() {};

MB.lunge = function*(u, t, dir) {
    var dx = Math.sign(t.x - u.x), dy = Math.sign(t.y - u.y);
    var n = dir > 0 ? 5 : 8;
    for (var i = 1; i <= n; i++) {
        var k = dir > 0 ? ease(i / n) : 1 - ease(i / n);
        u.ox = dx * 14 * k; u.oy = dy * 14 * k;
        yield;
    }
    if (dir < 0) { u.ox = 0; u.oy = 0; }
};

MB.shot = function*(u, t, spec) {
    var g = new PIXI.Graphics();
    F.fxLayer.addChild(g);
    var x0 = u.px(), y0 = u.py() - u.chestY(), x1 = t.px(), y1 = t.py() - t.chestY();
    var n = Math.max(6, Math.round(Math.hypot(x1 - x0, y1 - y0) / 18));
    MB.sfx(spec.magic ? 'spark_zap' : 'flame_whoosh', 55, 140);
    for (var i = 1; i <= n; i++) {
        var k = i / n, x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k - Math.sin(k * Math.PI) * (spec.magic ? 0 : 10);
        var tx = x0 + (x1 - x0) * Math.max(0, k - 0.25), ty = y0 + (y1 - y0) * Math.max(0, k - 0.25);
        g.clear();
        g.lineStyle(6, C.dark, 0.5); g.moveTo(tx, ty); g.lineTo(x, y);
        g.lineStyle(3, spec.magic ? 0xbfe6ff : 0xfff4dc, 1); g.moveTo(tx, ty); g.lineTo(x, y);
        g.beginFill(0xffffff, 1); g.lineStyle(0); g.drawRect(Math.round(x) - 3, Math.round(y) - 3, 6, 6); g.endFill();
        yield;
    }
    F.fxLayer.removeChild(g);
};

// One landed hit: Starchasers' COMBAT-FEEL rules 1, 2, 7 and the crit look.
MB.applyHit = function(u, skill, spec, t) {
    var action = new Game_Action(u.battler);
    action.setSkill(skill.id);
    MB._noCrit = !u.isCrew;
    action.apply(t.battler);
    MB._noCrit = false;
    var res = t.battler.result();
    if (!res.used) return;
    if (res.missed || res.evaded) {
        MB.run(MB.dodge(t, u));
        MB.sfx('flame_whoosh', 50, 150);
        return;
    }
    if (res.hpDamage < 0 || spec.kind === 'heal') {
        MB.popNumber(t, Math.abs(res.hpDamage), 0.2, C.healNum);
        t.flash = 14; t.flashCol = [160, 255, 160];
        F.hudDirty = true;
        return;
    }
    var dmg = res.hpDamage;
    var share = Math.min(1, dmg / Math.max(1, t.battler.mhp));
    var crit = res.critical;
    // rule 1: impact is not noise
    t.flash = 18; t.flashCol = [255, 255, 255];
    MB.run(MB.knockback(t, u, 14));
    var hs = 0.05 + (0.11 - 0.05) * Math.min(share / 0.5, 1) + (crit ? 0.022 : 0);
    Clock.hitstop(Math.min(hs, 0.132));
    MB.sfx('impact', 60 + Math.round(share * 40), clamp(Math.round(115 - share * 60), 75, 120));
    // rule 2: numbers say how much it mattered
    MB.popNumber(t, dmg, share, crit ? C.critNum : t.isCrew ? C.hurtNum : C.foeNum, crit);
    if (t.isCrew) {
        F.stats.crewHits++;
        if (share >= 0.3) MB.redPulse();
    }
    if (t.battler.isGuard && t.battler.isGuard()) t.guardGlint = 18;
    if (crit) MB.critFx(u, t);
    F.hudDirty = true;
    if (t.battler.isDead()) MB.knockOut(t, u);
};

MB.knockOut = function(t, by) {
    t.ko = true;
    F.stats.kos++;
    // rule 7: knock-outs are events
    Clock.hitstop(Math.min(0.132, Clock.stop / 60 + 0.07));
    MB.shake(CALM ? 4 : 8);
    MB.particles(t, 24);
    MB.sfx('block_break', 80, 100);
    MB.run(MB.collapse(t));
    if (!F.foes.some(function(u) { return u.alive(); })) {
        F.result = 'win';
        MB.finalBlow(t);
    } else if (!F.crew.some(function(u) { return u.alive(); })) {
        F.result = 'lose';
    }
};

MB.finalBlow = function(t) {
    // the blow that ends the fight: white flash, big shake, gold ring, 0.55 s at 0.2x
    $gameScreen.startFlash(CALM ? [255, 255, 255, 70] : [255, 255, 255, 200], 24);
    MB.shake(CALM ? 6 : 16);
    MB.ring(t, C.crew, 70);
    $gameScreen.startZoom(Graphics.width / 2, Graphics.height / 2, ZOOM * 1.15, 10);
    Clock.slow = 33;
    Clock.scale = 0.2;
    MB.sfx('ult_impact', 0, 100);
};

//-----------------------------------------------------------------------------
// Effects. Each runs as its own little routine on the fight clock.

MB.run = function(gen) { F.fx.push(gen); };

MB.sfx = function(name, vol, pitch) {
    if (!name || !vol && vol !== undefined) return;
    var real = name.charAt(0) === '!' ? name.slice(1) : 'CQMB_' + name;
    AudioManager.playSe({ name: real, volume: vol == null ? 90 : vol, pitch: pitch || 100, pan: 0 });
};

MB.ui = function(kind) {
    var v = { move: [45, 100], ok: [70, 100], back: [60, 100], no: [60, 100] }[kind] || [60, 100];
    MB.sfx('ui_' + kind, v[0], v[1]);
};

MB.shake = function(px) { F.shakePow = Math.max(F.shakePow, px); };

MB.knockback = function*(t, from, px) {
    var dx = Math.sign(t.x - from.x), dy = Math.sign(t.y - from.y);
    if (!dx && !dy) dy = -1;
    for (var i = 1; i <= 4; i++) { t.ox = dx * px * ease(i / 4); t.oy = dy * px * ease(i / 4); yield; }
    for (var j = 1; j <= 10; j++) { var k = 1 - ease(j / 10); t.ox = dx * px * k; t.oy = dy * px * k; yield; }
    t.ox = 0; t.oy = 0;
};

MB.dodge = function*(t, from) {
    var dx = from.y !== t.y ? 1 : 0, dy = from.x !== t.x ? 1 : 0;
    for (var i = 1; i <= 5; i++) { t.ox = dx * 12 * ease(i / 5); t.oy = dy * -8 * ease(i / 5); yield; }
    yield* wait(6);
    for (var j = 1; j <= 8; j++) { var k = 1 - ease(j / 8); t.ox = dx * 12 * k; t.oy = dy * -8 * k; yield; }
    t.ox = 0; t.oy = 0;
};

MB.collapse = function*(t) {
    for (var i = 1; i <= 32; i++) {
        t.flash = 0;
        t.collapse = i / 32;
        yield;
    }
};

MB.playStrip = function(name, t) {
    var spec = FX[name];
    if (!spec) return;
    var sp = new Sprite(ImageManager.loadSystem(MB.stripFile(name)));
    sp.bitmap.smooth = false;
    var scale = t.isCrew ? 2 : clamp(Math.round(t.spec.size * 1.4), 2, 4);
    sp.scale.x = sp.scale.y = scale;
    sp.anchor.x = 0.5;
    sp.anchor.y = spec[4] === 'b' ? 1 : 0.5;
    F.fxLayer.addChild(sp);
    MB.run((function*() {
        for (var f = 0; f < spec[0]; f++) {
            for (var k = 0; k < spec[2][f] * 2; k++) {
                var h = sp.bitmap.height;
                sp.setFrame(f * spec[1], 0, spec[1], h);
                sp.x = Math.round(t.px());
                sp.y = Math.round(spec[4] === 'b' ? t.py() : t.py() - t.chestY());
                yield;
            }
        }
        F.fxLayer.removeChild(sp);
    })());
};

MB.numberBitmap = function(text, size, color, face) {
    var bmp = new Bitmap(Math.ceil(size * text.length * 0.7) + 24, size + 20);
    bmp.fontFace = face || FONT;
    bmp.fontSize = size;
    bmp.textColor = color;
    bmp.outlineColor = 'rgba(29,22,16,0.95)';
    bmp.outlineWidth = Math.max(4, Math.round(size / 7));
    bmp.drawText(text, 0, 4, bmp.width, size + 10, 'center');
    return bmp;
};

MB.popNumber = function(t, value, share, color, crit) {
    var base = 34 * 0.75;
    var size = Math.round(base + 26 * 0.75 * Math.min(share / 0.4, 1) + (crit ? 6 : 0));
    var sp = new Sprite(MB.numberBitmap(String(value), size, color));
    sp.anchor.x = 0.5; sp.anchor.y = 1;
    F.fxLayer.addChild(sp);
    // rule 3: never cover a number still on screen
    var lift = 0;
    F.numbers = (F.numbers || []).filter(function(n) { return n.parent; });
    F.numbers.forEach(function(n) { if (Math.abs(n._mbX - t.px()) < 30 && n._mbAge < 39) lift = Math.max(lift, n._mbLift + size); });
    F.numbers.push(sp);
    sp._mbX = t.px(); sp._mbLift = lift; sp._mbAge = 0;
    var x = t.px(), y = t.py() - t.headY() - 6 - lift;
    MB.run((function*() {
        for (var i = 0; i < 48; i++) {
            sp._mbAge = i;
            var pop = i < 6 ? 1.7 - 0.7 * ease(i / 6) : 1;
            sp.scale.x = sp.scale.y = pop;
            sp.x = Math.round(x + (i < 4 ? (Math.random() - 0.5) * 4 : 0));
            sp.y = Math.round(y - Math.min(i, 40) * 0.5);
            sp.opacity = i > 36 ? 255 * (48 - i) / 12 : 255;
            yield;
        }
        F.fxLayer.removeChild(sp);
    })());
};

MB.particles = function(t, n) {
    var cols = t.isCrew ? [0xe8b84a, 0xfff4dc, 0x2b2118] : MB.sampleColours(t, 4);
    var x0 = t.px(), y0 = t.py() - t.chestY();
    for (var i = 0; i < n; i++) {
        (function(i) {
            var g = new PIXI.Graphics();
            var sz = (i % 3 === 0 ? 6 : 4);
            g.beginFill(cols[i % cols.length], 1);
            g.drawRect(-sz / 2, -sz / 2, sz, sz);
            g.endFill();
            F.fxLayer.addChild(g);
            var ang = (i / n) * Math.PI * 2 + Math.random() * 0.4;
            var sp = 2.5 + Math.random() * 3.5;
            var vx = Math.cos(ang) * sp, vy = Math.sin(ang) * sp - 3;
            var x = x0, y = y0;
            MB.run((function*() {
                for (var f = 0; f < 34 + (i % 7) * 2; f++) {
                    x += vx; y += vy; vy += 0.32; vx *= 0.97;
                    g.x = Math.round(x / 2) * 2; g.y = Math.round(y / 2) * 2;
                    yield;
                }
                F.fxLayer.removeChild(g);
            })());
        })(i);
    }
};

MB.sampleColours = function(t, n) {
    var bmp = ImageManager.loadEnemy(t.battler.enemy().battlerName, t.battler.battlerHue());
    var out = [];
    try {
        for (var i = 0; i < 40 && out.length < n; i++) {
            var px = bmp.getPixel(Math.floor(bmp.width * (0.25 + Math.random() * 0.5)), Math.floor(bmp.height * (0.25 + Math.random() * 0.5)));
            var v = parseInt(px.slice(1), 16);
            if (bmp.getAlphaPixel && bmp.getAlphaPixel(0, 0) !== undefined && v !== 0) out.push(v);
        }
    } catch (e) { /* sampling is optional */ }
    if (out.length < 2) out = [0xd8463a, 0xfff4dc, 0x2b2118];
    return out;
};

MB.ring = function(t, color, size) {
    var g = new PIXI.Graphics();
    F.groundLayer.addChild(g);
    MB.run((function*() {
        for (var i = 1; i <= 20; i++) {
            g.clear();
            var r = size * ease(i / 20);
            g.lineStyle(6 * (1 - i / 20) + 1, color, 1 - i / 20);
            g.drawEllipse(t.px(), t.py(), r, r * 0.45);
            yield;
        }
        F.groundLayer.removeChild(g);
    })());
};

// Nero's crit look (2 Dec): a line of light across the field, a 4-point star on
// the foe, one dark impact frame, then the star shrinks as the line closes in.
MB.critFx = function(u, t) {
    var g = new PIXI.Graphics();
    F.fxLayer.addChild(g);
    var tx = t.px(), ty = t.py() - t.chestY();
    var ang = Math.atan2(t.y - u.y || 0.0001, t.x - u.x || 0.0001);
    var ca = Math.cos(ang), sa = Math.sin(ang);
    MB.shake(CALM ? 4 : 10);
    if (!CALM) F.neg = 3;
    MB.sfx('hit_star', 85, 90);
    MB.run((function*() {
        var n = 22;
        for (var i = 0; i <= n; i++) {
            var k = i / n;
            g.clear();
            var len = 900 * (1 - ease(k));
            g.lineStyle(4 * (1 - k) + 1, 0xfff4c0, 1 - k * 0.6);
            g.moveTo(tx - ca * len, ty - sa * len); g.lineTo(tx + ca * len, ty + sa * len);
            var s = (i < 3 ? 34 * (i / 3) : 34 * (1 - ease((i - 3) / (n - 3)))) + 2;
            var w = s * 0.22;
            g.lineStyle(0);
            g.beginFill(0xffffff, 1);
            g.drawPolygon([tx, ty - s, tx + w, ty - w, tx + s, ty, tx + w, ty + w, tx, ty + s, tx - w, ty + w, tx - s, ty, tx - w, ty - w]);
            g.endFill();
            yield;
        }
        F.fxLayer.removeChild(g);
    })());
};

MB.redPulse = function() {
    var g = new PIXI.Graphics();
    F.hud.addChild(g);
    MB.run((function*() {
        for (var i = 0; i < 20; i++) {
            g.clear(); g.beginFill(0xd8463a, 0.22 * (1 - i / 20)); g.drawRect(0, 0, Graphics.width, Graphics.height); g.endFill();
            yield;
        }
        F.hud.removeChild(g);
    })());
};

//-----------------------------------------------------------------------------
// Banners and cut-ins.

MB.banner = function*(text, kind) {
    var w = 1500, h = 104;
    var bmp = new Bitmap(w, h);
    var ink = kind === 'foe' ? '#5a1d16' : C.ink;
    bmp.fillRect(0, 0, w, h, kind === 'foe' ? '#f6dfd6' : C.paper);
    bmp.fillRect(0, 6, w, 3, ink);
    bmp.fillRect(0, h - 9, w, 3, ink);
    bmp.fontFace = TITLE_FONT;
    bmp.fontSize = 46;
    bmp.textColor = ink;
    bmp.outlineWidth = 0;
    bmp.drawText(text, 0, 0, w, h, 'center');
    var sp = new Sprite(bmp);
    sp.anchor.x = 0.5; sp.anchor.y = 0.5;
    sp.rotation = -0.05;
    sp.y = Graphics.height * 0.42;
    F.hud.addChild(sp);
    F.banner = sp;
    MB.sfx(kind === 'foe' ? 'guard_break' : 'spark_shower', 45, kind === 'foe' ? 80 : 120);
    var cx = Graphics.width / 2;
    for (var i = 0; i <= 12; i++) { sp.x = -w / 2 + (cx + w / 2) * ease(i / 12); yield; }
    yield* wait(36);
    for (var j = 0; j <= 10; j++) { var k = j / 10; sp.x = cx + (Graphics.width + w / 2 - cx) * k * k; yield; }
    F.hud.removeChild(sp);
    F.banner = null;
};

MB.cutIn = function*(u, spec) {
    var W = Graphics.width, H = Graphics.height;
    var box = new Sprite();
    F.hud.addChild(box);
    var dim = new PIXI.Graphics();
    box.addChild(dim);
    var band = new PIXI.Graphics();
    box.addChild(band);
    var pic;
    if (u.spec.cutin) {
        pic = new Sprite(ImageManager.loadPicture(u.spec.cutin));
    } else {
        var fb = ImageManager.loadFace(u.battler.faceName()), fi = u.battler.faceIndex();
        pic = new Sprite(fb);
        pic.setFrame(fi % 4 * 144, Math.floor(fi / 4) * 144, 144, 144);
        pic.scale.x = pic.scale.y = 2.6;
    }
    pic.anchor.x = 0.5; pic.anchor.y = 0.32;
    box.addChild(pic);
    var mask = new PIXI.Graphics();
    box.addChild(mask);
    pic.mask = mask;
    var title = new Sprite(MB.numberBitmap(spec.name, 44, '#fff4dc', TITLE_FONT));
    title.anchor.y = 0.5;
    box.addChild(title);
    MB.sfx('ult_impact', 90, 100);
    var cy = H * 0.45, bh = 230, slant = 90;
    var draw = function(k, out) {
        var y0 = cy - bh / 2 * k, y1 = cy + bh / 2 * k;
        var shift = out ? -W * out : 0;
        dim.clear(); dim.beginFill(0x000000, 0.45 * (out ? 1 - out : k)); dim.drawRect(0, 0, W, H); dim.endFill();
        var poly = [shift - 50, y0 + slant / 2, shift + W + 50, y0 - slant / 2, shift + W + 50, y1 - slant / 2, shift - 50, y1 + slant / 2];
        band.clear();
        band.beginFill(0x1d1610, 0.96); band.drawPolygon(poly); band.endFill();
        band.lineStyle(5, C.crew, 1);
        band.moveTo(poly[0], poly[1]); band.lineTo(poly[2], poly[3]);
        band.moveTo(poly[6], poly[7]); band.lineTo(poly[4], poly[5]);
        mask.clear(); mask.beginFill(0xffffff); mask.drawPolygon(poly); mask.endFill();
        title.x = shift + 80; title.y = cy + 40;
        title.opacity = 255 * k;
    };
    for (var i = 0; i <= 44; i++) {
        var k = ease(Math.min(1, i / 8));
        draw(k, 0);
        if (pic.bitmap && pic.bitmap.isReady()) {
            var ph = pic.bitmap.height * (u.spec.cutin ? 1 : 0);
            if (u.spec.cutin) { var sc = (bh * 1.9) / Math.max(1, ph); pic.scale.x = pic.scale.y = sc; }
        }
        pic.x = W * 0.68 + 120 * (1 - ease(i / 44));
        pic.y = cy;
        yield;
    }
    for (var j = 1; j <= 8; j++) {
        var o = ease(j / 8);
        draw(1, o);
        pic.x = W * 0.68 - W * o;
        yield;
    }
    F.hud.removeChild(box);
};

MB.victory = function*() {
    // wait for the slow motion and any faint still playing (add-ons count them in F.busy)
    for (var g = 0; g < 300 && ((F.fx.length > 0 && Clock.slow > 0) || F.busy > 0); g++) yield;
    yield* wait(20);
    var exp = 0, gold = 0;
    F.foes.forEach(function(u) { exp += u.battler.exp(); gold += u.battler.gold(); });
    $gameParty.gainGold(gold);
    var lines = ['+' + exp + ' EXP   +' + gold + ' ' + TextManager.currencyUnit];
    F.crew.forEach(function(u) {
        var a = u.battler;
        if (!a.isAlive()) return;
        var lv = a.level;
        a.changeExp(a.currentExp() + Math.round(exp * a.finalExpRate()), false);
        if (a.level > lv) lines.push(a.name() + ' reached Lv ' + a.level);
    });
    var w = 460, h = 70 + lines.length * 34;
    var bmp = new Bitmap(w, h);
    bmp.fillRect(0, 0, w, h, C.ink);
    bmp.fillRect(4, 4, w - 8, h - 8, C.paper);
    bmp.fontFace = FONT;
    bmp.textColor = C.ink;
    bmp.outlineWidth = 0;
    bmp.fontSize = 30;
    bmp.drawText('The way is clear', 0, 12, w, 36, 'center');
    bmp.fontSize = 22;
    lines.forEach(function(l, i) { bmp.drawText(l, 0, 54 + i * 34, w, 30, 'center'); });
    var sp = new Sprite(bmp);
    sp.anchor.x = 0.5; sp.anchor.y = 0.5;
    sp.x = Graphics.width / 2; sp.y = Graphics.height * 0.4;
    F.hud.addChild(sp);
    for (var i = 0; i <= 10; i++) { sp.opacity = 255 * i / 10; sp.scale.y = 0.6 + 0.4 * ease(i / 10); yield; }
    F.help = 'OK: continue';
    for (var t = 0; t < 600; t++) {
        yield;
        if (MB.auto && t > 100) break;
        if (t > 20 && (Input.isTriggered('ok') || TouchInput.isTriggered())) break;
    }
    for (var j = 0; j <= 8; j++) { sp.opacity = 255 * (1 - j / 8); yield; }
    F.hud.removeChild(sp);
    F.help = '';
};

MB.secondChance = function*() {
    yield* wait(30);
    var hint;
    if (F.stats.kos === 0) hint = 'Two friends on one foe end it sooner.';
    else if (F.stats.crewHits > F.crew.length * 2) hint = 'Foes go for the friend under their crosshair: step out of reach, or Guard.';
    else hint = 'Ultimates fill when you hit and get hit: save one for the big foe.';
    yield* MB.banner('Second Chance', 'crew');
    var bmp = new Bitmap(Graphics.width, 40);
    bmp.fontFace = FONT; bmp.fontSize = 24; bmp.textColor = '#fff4dc'; bmp.outlineColor = 'rgba(0,0,0,0.9)'; bmp.outlineWidth = 5;
    bmp.drawText(hint, 0, 0, Graphics.width, 40, 'center');
    var sp = new Sprite(bmp);
    sp.y = Graphics.height * 0.42;
    F.hud.addChild(sp);
    yield* wait(MB.auto ? 90 : 150);
    F.hud.removeChild(sp);
    MB.restoreSnapshot();
};

//-----------------------------------------------------------------------------
// Drawing: field layers (zoom with the map) and the HUD (screen space).

MB.buildLayers = function(scene) {
    var tm = scene._spriteset._tilemap;
    F.groundLayer = new Sprite(); F.groundLayer.z = 1;
    F.groundG = new PIXI.Graphics(); F.groundLayer.addChild(F.groundG);
    F.fxLayer = new Sprite(); F.fxLayer.z = 9;
    F.overG = new PIXI.Graphics(); F.fxLayer.addChild(F.overG);
    tm.addChild(F.groundLayer);
    tm.addChild(F.fxLayer);
    F.hud = new Sprite();
    var idx = scene.children.indexOf(scene._spriteset);
    scene.addChildAt(F.hud, idx + 1);
    F.cards = new Sprite(new Bitmap(Graphics.width, 110));
    F.cards.y = Graphics.height - 110;
    F.hud.addChild(F.cards);
    F.helpSp = new Sprite(new Bitmap(Graphics.width, 34));
    F.helpSp.y = 8;
    F.hud.addChild(F.helpSp);
    F.labels = [];
    F.sprites = [];
};

MB.removeLayers = function(scene) {
    var tm = scene._spriteset._tilemap;
    tm.removeChild(F.groundLayer); tm.removeChild(F.fxLayer);
    F.sprites.forEach(function(s) { tm.removeChild(s); });
    scene.removeChild(F.hud);
    scene._spriteset.filters = null;
};

MB.addUnitSprite = function(u) {
    var sp = new Sprite_Character(u);
    u._sprite = sp;
    F.scene._spriteset._tilemap.addChild(sp);
    F.sprites.push(sp);
};

MB.update = function(scene) {
    if (!F) return;
    // real-time parts: shake, dark frame, camera
    if (F.shakePow > 0.3) {
        if (Graphics.frameCount % 2 === 0) {
            F.shakeX = (Math.random() * 2 - 1) * F.shakePow;
            F.shakeY = (Math.random() * 2 - 1) * F.shakePow * 0.6;
        }
        F.shakePow *= 0.86;
    } else { F.shakeX = F.shakeY = 0; F.shakePow = 0; }
    if (F.neg > 0) {
        if (!F.negFilter) { F.negFilter = new PIXI.filters.ColorMatrixFilter(); F.negFilter.negative(); }
        scene._spriteset.filters = [F.negFilter];
        F.neg--;
    } else if (scene._spriteset.filters) {
        scene._spriteset.filters = null;
    }
    MB.updateCamera();
    var tick = Clock.step();
    MB.tick = tick;
    if (tick) {
        F.units.forEach(function(u) {
            Game_Character.prototype.update.call(u);
            if (u.flash > 0) u.flash--;
            if (u.guardGlint > 0) u.guardGlint--;
        });
        // effects started by a running effect go into a fresh list, so none is lost to the filter
        var running = F.fx;
        F.fx = [];
        var kept = running.filter(function(g) { return !g.next().done; });
        if (!F) return;
        F.fx = kept.concat(F.fx);
        if (F.main) {
            var r = F.main.next();
            if (r.done && F) { F.main = null; }
        }
    }
    if (!F) return;   // the fight ended this frame
    MB.drawField();
    MB.drawHud();
};

MB.areaCenter = function() {
    return { x: (F.area.x0 + F.area.x1) / 2, y: (F.area.y0 + F.area.y1) / 2 };
};
MB.centroid = function(list) {
    var xs = 0, ys = 0;
    list.forEach(function(u) { xs += u.x; ys += u.y; });
    return { x: xs / Math.max(1, list.length), y: ys / Math.max(1, list.length) };
};
MB.nearest = function(u, list) {
    var best = null, bd = 1e9;
    list.forEach(function(o) { if (!o.alive()) return; var d = dist(u, o); if (d < bd) { bd = d; best = o; } });
    return best;
};

MB.updateCamera = function() {
    var c = F.camera || MB.centroid(F.units.filter(function(u) { return u.alive(); }));
    var tx = c.x, ty = c.y;
    var foc = F.focus || (F.view && F.view.mode === 'move' && F.cursor) || (F.view && F.view.mode === 'aim' && F.view.target);
    if (foc) { var w = F.focus ? (F.focusW || 0.3) : 0.25; tx += (foc.x - tx) * w; ty += (foc.y - ty) * w; }
    var dx = tx + 0.5 - $gameMap.screenTileX() / 2;
    var dy = ty + 0.5 - $gameMap.screenTileY() / 2;
    var nx = $gameMap.displayX() + (dx - $gameMap.displayX()) * 0.12;
    var ny = $gameMap.displayY() + (dy - $gameMap.displayY()) * 0.12;
    $gameMap.setDisplayPos(nx, ny);
};

MB.drawField = function() {
    var ox = -Math.round($gameMap.displayX() * TW), oy = -Math.round($gameMap.displayY() * TW);
    F.groundLayer.x = F.fxLayer.x = ox;
    F.groundLayer.y = F.fxLayer.y = oy;
    var g = F.groundG, a = F.area, al = F.gridAlpha;
    g.clear();
    if (al <= 0) return;
    var v = F.view || {};
    var pulse = 0.5 + 0.5 * Math.sin(Graphics.frameCount / 9);
    // the light grid on the map's own tiles
    for (var y = a.y0; y <= a.y1; y++) {
        for (var x = a.x0; x <= a.x1; x++) {
            if (!standable(x, y)) continue;
            g.lineStyle(1, 0xffffff, 0.32 * al);
            g.beginFill(0xffffff, 0.06 * al);
            g.drawRect(x * TW + 1, y * TW + 1, TW - 2, TW - 2);
            g.endFill();
        }
    }
    if (v.mode === 'move' && v.reach) {
        Object.keys(v.reach).forEach(function(k) {
            var r = v.reach[k];
            g.lineStyle(0);
            g.beginFill(C.move, r.free || (r.x === v.unit.x && r.y === v.unit.y) ? 0.34 : 0.14);
            g.drawRect(r.x * TW + 2, r.y * TW + 2, TW - 4, TW - 4);
            g.endFill();
        });
        // threat: foes' attack reach is NOT drawn (no danger tiles); the path arrow is
        var r2 = v.reach[key(F.cursor.x, F.cursor.y)];
        if (r2 && (r2.free || r2.d === 0)) MB.drawPath(g, v.unit, pathTo(v.reach, r2.x, r2.y));
    }
    if (v.mode === 'aim' && v.target) {
        v.targets.forEach(function(t) {
            g.lineStyle(3, C.aim, 0.8); g.drawRect(t.x * TW + 3, t.y * TW + 3, TW - 6, TW - 6);
        });
        areaTiles(v.unit, v.spec, v.target).forEach(function(p) {
            if (!$gameMap.isValid(p[0], p[1])) return;
            g.lineStyle(0); g.beginFill(v.spec.kind === 'heal' ? 0x8be07e : C.aim, 0.28 + 0.14 * pulse);
            g.drawRect(p[0] * TW + 2, p[1] * TW + 2, TW - 4, TW - 4); g.endFill();
        });
    }
    if (v.mode === 'move' && F.cursor) {
        var cx = F.cursor.x * TW, cy = F.cursor.y * TW;
        g.lineStyle(6, C.dark, 0.6); g.drawRect(cx + 1, cy + 1, TW - 2, TW - 2);
        g.lineStyle(3, C.cursor, 0.75 + 0.25 * pulse); g.drawRect(cx + 1, cy + 1, TW - 2, TW - 2);
    }
    // rule 5 + 6: side rings at the feet, the acting one wider and thicker
    F.units.forEach(function(u) {
        if (!u.alive() && !(u.collapse < 1)) return;
        var acting = F.acting === u || (F.active === u && F.phase === 'crew');
        var rx = (u.isCrew ? 17 : Math.min(30, 12 + u.spec.size * 6)) * (acting ? 1.25 : 1);
        var col = u.isCrew ? C.crew : C.foe;
        var fade = u.ko ? Math.max(0, 1 - (u.collapse || 0)) : 1;
        g.lineStyle((acting ? 5 : 2.5) + 3, C.dark, 0.45 * al * fade);
        g.drawEllipse(u.px(), u.py() - 2, rx, rx * 0.42);
        g.lineStyle(acting ? 5 : 2.5, col, (u.acted && F.phase === 'crew' ? 0.45 : 0.95) * al * fade);
        g.drawEllipse(u.px(), u.py() - 2, rx, rx * 0.42);
    });
    MB.drawOver();
    MB.updateUnitSprites();
};

MB.drawPath = function(g, u, path) {
    if (!path.length) return;
    var pts = [[u.x, u.y]].concat(path).map(function(p) { return [p[0] * TW + TW / 2, p[1] * TW + TW / 2]; });
    [[10, C.dark, 0.55], [5, C.cursor, 0.95]].forEach(function(s) {
        g.lineStyle(s[0], s[1], s[2]);
        g.moveTo(pts[0][0], pts[0][1]);
        for (var i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
    });
    var e = pts[pts.length - 1], p = pts[pts.length - 2];
    var ang = Math.atan2(e[1] - p[1], e[0] - p[0]);
    var hx = Math.cos(ang), hy = Math.sin(ang);
    g.lineStyle(2, C.dark, 0.8);
    g.beginFill(C.cursor, 1);
    g.drawPolygon([e[0] + hx * 10, e[1] + hy * 10, e[0] - hx * 6 - hy * 10, e[1] - hy * 6 + hx * 10,
                   e[0] - hx * 6 + hy * 10, e[1] - hy * 6 - hx * 10]);
    g.endFill();
};

// Over the fighters: HP bars, intent crosshairs, the inspected foe's intent line.
MB.drawOver = function() {
    var g = F.overG;
    g.clear();
    var al = F.gridAlpha;
    if (al <= 0) { F.labels.forEach(function(l) { l.visible = false; }); return; }
    F.units.forEach(function(u) {
        if (!u.alive()) return;
        var w = u.isCrew ? 36 : Math.round(Math.min(64, 28 + u.spec.size * 12));
        var x = Math.round(u.px() - w / 2), y = Math.round(u.py() - u.headY() - 2);
        g.lineStyle(0);
        g.beginFill(C.dark, 0.85 * al); g.drawRect(x - 2, y - 2, w + 4, 8); g.endFill();
        g.beginFill(u.isCrew ? C.hpCrew : C.hpFoe, al); g.drawRect(x, y, Math.round(w * u.battler.hpRate()), 4); g.endFill();
        if (u.guardGlint > 0 || (u.battler.isGuard && u.battler.isGuard() && u.isCrew)) {
            var gx = x + w + 6, gy = y - 2, ga = u.guardGlint > 0 ? 1 : 0.8;
            g.lineStyle(2, C.dark, ga); g.beginFill(0xbfe6ff, ga);
            g.drawPolygon([gx, gy, gx + 10, gy, gx + 10, gy + 6, gx + 5, gy + 11, gx, gy + 6]); g.endFill();
        }
    });
    // rule 4: who each foe is aiming at, never how hard
    var aimed = {};
    if (F.phase === 'crew' || F.phase === 'foe') {
        F.foes.forEach(function(f) {
            if (!f.alive() || !f.intent || !f.intent.alive()) return;
            var k = F.crew.indexOf(f.intent);
            aimed[k] = (aimed[k] || 0) + 1;
        });
    }
    var li = 0;
    Object.keys(aimed).forEach(function(k) {
        var u = F.crew[Number(k)];
        var x = Math.round(u.px()), y = Math.round(u.py() - u.headY() - 22 + Math.sin(Graphics.frameCount / 12) * 2);
        [[6, C.dark, 0.6], [3, C.aim, 1]].forEach(function(s) {
            g.lineStyle(s[0], s[1], s[2] * al);
            g.drawCircle(x, y, 9);
            g.moveTo(x - 15, y); g.lineTo(x - 5, y); g.moveTo(x + 5, y); g.lineTo(x + 15, y);
            g.moveTo(x, y - 15); g.lineTo(x, y - 5); g.moveTo(x, y + 5); g.lineTo(x, y + 15);
        });
        if (aimed[k] > 1) {
            var lab = F.labels[li] || (F.labels[li] = MB.makeLabel());
            if (lab._mbText !== 'x' + aimed[k]) MB.setLabel(lab, 'x' + aimed[k]);
            lab.x = x + 14; lab.y = y - 26; lab.visible = true;
            li++;
        }
    });
    for (; li < F.labels.length; li++) F.labels[li].visible = false;
    var ins = F.inspect;
    if (ins && ins.alive() && ins.intent && ins.intent.alive()) {
        var a = [ins.px(), ins.py() - ins.chestY()], b = [ins.intent.px(), ins.intent.py() - ins.intent.chestY()];
        g.lineStyle(7, C.dark, 0.6); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]);
        g.lineStyle(3, C.aim, 0.95); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]);
    }
};

MB.makeLabel = function() {
    var sp = new Sprite(new Bitmap(60, 30));
    F.fxLayer.addChild(sp);
    return sp;
};
MB.setLabel = function(sp, text) {
    sp._mbText = text;
    var b = sp.bitmap;
    b.clear();
    b.fontFace = FONT; b.fontSize = 18; b.textColor = '#ffe2d8'; b.outlineColor = 'rgba(29,22,16,1)'; b.outlineWidth = 4;
    b.drawText(text, 0, 0, 60, 30, 'left');
};

MB.updateUnitSprites = function() {
    F.units.forEach(function(u) {
        var sp = u._sprite;
        if (!sp) return;
        var c = u.flashCol;
        if (u.collapse && u.ko) {
            if (u.isCrew) {
                sp.setBlendColor([0, 0, 0, 0]);
                sp.setColorTone([0, 0, 0, 255]);
                sp.opacity = 255 - 150 * u.collapse;
            } else {
                sp.setBlendColor([255, 128, 128, 128]);
                sp.opacity = 255 * (1 - u.collapse);
            }
            return;
        }
        sp.setBlendColor(u.flash > 0 ? [c[0], c[1], c[2], Math.round(255 * u.flash / 18)] : [0, 0, 0, 0]);
        var dim = u.isCrew && u.acted && F.phase === 'crew';
        sp.setColorTone(dim ? [-40, -40, -40, 120] : [0, 0, 0, 0]);
        sp.opacity = 255;
    });
};

MB.drawHud = function() {
    // help line
    if (F._help !== F.help + F.roundText) {
        F._help = F.help + F.roundText;
        var hb = F.helpSp.bitmap;
        hb.clear();
        if (F.help || F.roundText) {
            hb.fontFace = FONT; hb.fontSize = 20; hb.textColor = '#fff4dc';
            hb.outlineColor = 'rgba(29,22,16,0.95)'; hb.outlineWidth = 5;
            hb.drawText(F.help || '', 0, 0, Graphics.width, 34, 'center');
            hb.drawText(F.roundText || '', 16, 0, 200, 34, 'left');
        }
    }
    // crew cards
    var sig = F.crew.map(function(u) {
        var b = u.battler;
        return [b.hp, b.mp, b.tp, u.acted, u.ko, F.active === u, F.phase].join(':');
    }).join('|') + F.round;
    if (sig === F._cardSig && !F.hudDirty) return;
    F._cardSig = sig;
    F.hudDirty = false;
    var bmp = F.cards.bitmap;
    bmp.clear();
    var cw = 250, chh = 88;
    F.crew.forEach(function(u, i) {
        var b = u.battler;
        var x = 14 + i * (cw + 10), y = 14 - (F.active === u ? 10 : 0);
        bmp.paintOpacity = 255;
        bmp.fillRect(x, y, cw, chh, F.active === u ? '#e8b84a' : C.ink);
        bmp.fillRect(x + 3, y + 3, cw - 6, chh - 6, u.ko ? '#d8d2c4' : C.paper);
        var fb = ImageManager.loadFace(b.faceName()), fi = b.faceIndex();
        if (fb.isReady()) bmp.blt(fb, fi % 4 * 144, Math.floor(fi / 4) * 144, 144, 144, x + 6, y + 6, 76, 76);
        else F.hudDirty = true;
        bmp.fontFace = FONT; bmp.outlineWidth = 0; bmp.textColor = C.ink; bmp.fontSize = 22;
        bmp.drawText(b.name(), x + 90, y + 4, 150, 28, 'left');
        // HP
        var bx = x + 90, bw = 150;
        bmp.fillRect(bx, y + 36, bw, 10, '#3a2e24');
        bmp.fillRect(bx + 1, y + 37, Math.round((bw - 2) * b.hpRate()), 8, b.hpRate() < 0.3 ? '#e0533f' : '#79bf55');
        bmp.fontSize = 16;
        bmp.drawText(b.hp + ' / ' + b.mhp, bx, y + 44, bw, 20, 'right');
        bmp.drawText(b.mp + ' MP', bx, y + 44, bw, 20, 'left');
        // ultimate gauge (TP)
        var tr = b.tpRate();
        var ult = u.spec.moves.find(function(m) { return m._slot === 'ult'; });
        var ready = ult && b.tp >= (ult.tp || 0);
        bmp.fillRect(bx, y + 68, bw, 8, '#3a2e24');
        bmp.fillRect(bx + 1, y + 69, Math.round((bw - 2) * tr), 6, ready ? '#ffd34d' : '#c9a24e');
        if (ready) { bmp.textColor = '#a07510'; bmp.drawText('\u2605', bx + bw - 14, y + 58, 20, 20, 'left'); }
        if ((u.acted && F.phase === 'crew') || u.ko) {
            bmp.paintOpacity = 110;
            bmp.fillRect(x, y, cw, chh, '#2b2118');
            bmp.paintOpacity = 255;
        }
    });
    bmp.fontSize = 20; bmp.textColor = '#fff4dc'; bmp.outlineColor = 'rgba(29,22,16,0.95)'; bmp.outlineWidth = 5;
    F.roundText = 'Round ' + F.round;
};

//-----------------------------------------------------------------------------
// The move menu: drawn in our own paper-and-ink look (never the stock window).

MB.drawMenu = function(m) {
    var rowH = 40, pad = 12, w = 300, h = pad * 2 + rowH * m.items.length;
    var bmp = m.sprite.bitmap;
    if (!bmp || bmp.width !== w || bmp.height !== h) { bmp = new Bitmap(w, h); m.sprite.bitmap = bmp; }
    bmp.clear();
    bmp.fillRect(0, 0, w, h, C.ink);
    bmp.fillRect(3, 3, w - 6, h - 6, C.paper);
    bmp.fillRect(8, 8, w - 16, 1, '#cbbd9e');
    bmp.fillRect(8, h - 9, w - 16, 1, '#cbbd9e');
    bmp.fontFace = FONT;
    bmp.outlineWidth = 0;
    m.items.forEach(function(it, i) {
        var y = pad + i * rowH, on = i === m.index, can = it.enabled !== false;
        if (on) {
            bmp.fillRect(8, y + 2, w - 16, rowH - 4, can ? '#f0d78e' : '#e2dccd');
            bmp.fillRect(8, y + 2, 4, rowH - 4, C.ink);
        }
        bmp.textColor = can ? C.ink : '#a99c84';
        bmp.fontSize = 22;
        bmp.drawText(it.name, 22, y, w - 110, rowH, 'left');
        if (it.cost) { bmp.fontSize = 18; bmp.drawText(it.cost, w - 100, y, 84, rowH, 'right'); }
    });
    m.rowH = rowH; m.pad = pad;
};

MB.menu = function*(items, u) {
    var m = { items: items, index: Math.max(0, items.findIndex(function(it) { return it.enabled !== false; })),
              sprite: new Sprite() };
    MB.drawMenu(m);
    var sp = F.scene._spriteset, s = sp.scale.x || 1, bw = m.sprite.bitmap.width, bh = m.sprite.bitmap.height;
    var ux = u.screenX() * s + sp.x, uy = u.screenY() * s + sp.y;
    var x = ux + 46;
    if (x + bw > Graphics.width - 10) x = ux - 46 - bw;
    m.sprite.x = clamp(Math.round(x), 10, Graphics.width - bw - 10);
    m.sprite.y = clamp(Math.round(uy - bh / 2 - 24), 50, Graphics.height - bh - 120);
    F.hud.addChild(m.sprite);
    for (var i = 0; i <= 5; i++) { m.sprite.opacity = 255 * i / 5; m.sprite.scale.y = 0.7 + 0.3 * ease(i / 5); yield; }
    var picked = null;
    while (!picked) {
        yield;
        var n = items.length, old = m.index;
        if (Input.isRepeated('down')) m.index = (m.index + 1) % n;
        if (Input.isRepeated('up')) m.index = (m.index + n - 1) % n;
        var tx = TouchInput.x - m.sprite.x, ty = TouchInput.y - m.sprite.y;
        var row = Math.floor((ty - m.pad) / m.rowH);
        var inside = tx >= 0 && tx < bw && row >= 0 && row < n;
        if (inside && (TouchInput.isMoved() || TouchInput.isTriggered())) m.index = row;
        if (m.index !== old) { MB.ui('move'); MB.drawMenu(m); }
        if (Input.isTriggered('ok') || (inside && TouchInput.isTriggered())) {
            if (items[m.index].enabled === false) MB.ui('no');
            else { MB.ui('ok'); picked = items[m.index].symbol; }
        }
        if (Input.isTriggered('cancel') || TouchInput.isCancelled() || (TouchInput.isTriggered() && !inside)) {
            MB.ui('back'); picked = '__cancel';
        }
    }
    for (var j = 0; j <= 4; j++) { m.sprite.opacity = 255 * (1 - j / 4); yield; }
    F.hud.removeChild(m.sprite);
    yield;
    return picked === '__cancel' ? null : picked;
};

//-----------------------------------------------------------------------------
// For tests: a plain summary of the fight's state.

MB.state = function() {
    if (!F) return { active: MB.active, last: MB.lastResult || null };
    return {
        active: true, round: F.round, phase: F.phase, result: F.result, mode: F.view && F.view.mode,
        active_unit: F.active ? F.active.name() : null,
        units: F.units.map(function(u) {
            return { name: u.name(), crew: u.isCrew, x: u.x, y: u.y, hp: u.battler.hp, mhp: u.battler.mhp,
                     tp: u.battler.tp, ko: u.ko, acted: u.acted, intent: u.intent ? u.intent.name() : null };
        })
    };
};

})();
