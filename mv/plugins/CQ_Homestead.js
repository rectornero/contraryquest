//=============================================================================
// CQ_Homestead.js
//=============================================================================
/*:
 * @plugindesc v0.1.0 Farming, gathering and crafting for Contrary Quest.
 * @author Artache studio
 *
 * @param Config file
 * @desc JSON file in data/ with the items, crops, gathering spots, benches and recipes.
 * @default CQ_Homestead.json
 *
 * @param Menu command
 * @desc Name of the main-menu command that opens the notebook. Empty = no command.
 * @default Notebook
 *
 * @param Font
 * @desc Font face for every Homestead window (our storybook look, never the stock one).
 * @default IM Fell English
 *
 * @param Font file
 * @desc Font file in fonts/ to load for that face (OFL). Empty = the face must already be loaded.
 * @default IMFellEnglish-Regular.ttf
 *
 * @param Icon sheet
 * @desc Our own item icon sheet in img/system/ (32 px cells, 16 per row). Config "icon" numbers point here.
 * @default CQ_HomesteadIcons
 *
 * @help
 * ----------------------------------------------------------------------------
 * Three things on the map, each an ordinary event with a Note and an empty
 * page (trigger: Action Button). The plugin does the rest.
 *
 *   <HS plot>             a field plot: plant seeds, water, pull weeds, harvest
 *   <HS spot: SPOT_ID>    a gathering spot from the config (bush, rock, ...)
 *   <HS bench: BENCH_ID>  a workbench (kitchen, workshop, ...)
 *
 * If the page already has commands, they run instead; put the plugin
 * command  Homestead use  where the plugin should take over.
 *
 * Time: nothing grows or comes back on a clock. One night passes each time
 * the player chooses to sleep. Call this from a bed or an inn:
 *     Homestead sleep
 * A plot grows one stage on a night when it was watered that day. A plot
 * nobody looks after just waits: crops never wilt and never rot. Weeds can
 * sprout overnight; a crop that grew with no weeds gives a bonus at harvest.
 *
 * Gathering: common spots refill after a night's sleep. Rare spots come back
 * slowly (the spot's "refill" nights) and start a "read the spot" moment:
 * pick the right mark among five. There is no timer; the trick is learning
 * what to look for (each spot's "read" rule).
 *
 * Crafting: put up to four things in the pot and try. A right mix teaches
 * the recipe for good; a miss costs the cheapest thing and gives the bench's
 * junk. "Close" tells you when one thing is off. Recipes also come from
 * recipe cards (an item whose Note is <HS card: RECIPE_ID>) and from hints
 * people give (Homestead hint RECIPE_ID).
 *
 * Plugin commands:
 *   Homestead use              run the plot / spot / bench of this event
 *   Homestead sleep            one night passes
 *   Homestead bench BENCH_ID   open a bench without an event
 *   Homestead learn RECIPE_ID  teach a recipe
 *   Homestead hint RECIPE_ID   reveal the next hint of a recipe
 *   Homestead notebook         open the notebook
 *
 * Look: every window is drawn by this plugin in the storybook paper-and-ink
 * style (parchment panel, ink frame and text, our font, our icon sheet). No
 * window uses the stock RPG Maker windowskin, and results show on our own
 * note card, not the stock message box.
 *
 * Items in the config are added to the database when the game loads, unless
 * an item of the same name already exists (then that one is used). The
 * database and map files stay untouched.
 * ----------------------------------------------------------------------------
 */

(function() {
'use strict';

var params = PluginManager.parameters('CQ_Homestead');
var CONFIG_FILE = String(params['Config file'] || 'CQ_Homestead.json');
var MENU_CMD = String(params['Menu command'] === undefined ? 'Notebook' : params['Menu command']);
var FONT = String(params['Font'] || 'IM Fell English');
var FONT_FILE = String(params['Font file'] === undefined ? 'IMFellEnglish-Regular.ttf' : params['Font file']);
var ICON_SHEET = String(params['Icon sheet'] || 'CQ_HomesteadIcons');
if (FONT_FILE) Graphics.loadFont(FONT, 'fonts/' + FONT_FILE);

var CQ = window.CQ = window.CQ || {};
var HS = CQ.Homestead = { version: '0.1.0', log: [], rng: Math.random };
window.$dataHomestead = null;

// ---------------------------------------------------------------- config + database
DataManager._databaseFiles.push({ name: '$dataHomestead', src: CONFIG_FILE });

var _isDatabaseLoaded = DataManager.isDatabaseLoaded;
DataManager.isDatabaseLoaded = function() {
    if (!_isDatabaseLoaded.call(this)) return false;
    if (!HS._injected) { HS._injected = true; HS.inject(); }
    return true;
};

function cfg() { return $dataHomestead || {}; }
function bag(o) { return o || {}; }

function iconNote(e) { return (e.note || '') + (e.icon !== undefined ? '<HS icon: ' + e.icon + '>' : ''); }

function baseItem(e, id) {
    return {
        id: id, name: e.name, iconIndex: e.iconSet || 0, description: e.desc || '', note: iconNote(e),
        itypeId: e.kind === 'key' ? 2 : 1, price: e.price || 0,
        consumable: e.kind === 'key' ? false : e.consumable !== false,
        scope: e.heal ? 7 : (e.scope || 0), occasion: e.heal ? 0 : (e.occasion === undefined ? 3 : e.occasion),
        speed: 0, successRate: 100, repeats: 1, tpGain: 0, hitType: 0, animationId: e.animation || 0,
        damage: { type: 0, elementId: 0, formula: '0', variance: 20, critical: false },
        effects: (e.effects || []).concat(e.heal ? [{ code: 11, dataId: 0, value1: 0, value2: e.heal }] : [])
    };
}

function baseGear(e, id) {
    var p = e.params || {};
    var o = {
        id: id, name: e.name, iconIndex: e.iconSet || 0, description: e.desc || '', note: iconNote(e),
        price: e.price || 0, traits: e.traits || [], animationId: 1,
        params: [p.mhp || 0, p.mmp || 0, p.atk || 0, p.def || 0, p.mat || 0, p.mdf || 0, p.agi || 0, p.luk || 0]
    };
    if (e.kind === 'weapon') { o.etypeId = 1; o.wtypeId = e.wtype || 1; }
    else { o.etypeId = e.etype || 4; o.atypeId = e.atype || 1; }
    return o;
}

HS.inject = function() {
    (cfg().items || []).forEach(function(e) {
        if (HS.item(e.name)) return;
        var table = e.kind === 'weapon' ? $dataWeapons : e.kind === 'armor' ? $dataArmors : $dataItems;
        var obj = (e.kind === 'weapon' || e.kind === 'armor') ? baseGear(e, table.length) : baseItem(e, table.length);
        DataManager.extractMetadata(obj);
        fillMissing(obj, table);
        if (ICON_SHEET === 'IconSet' && e.icon !== undefined && !e.iconSet) obj.iconIndex = e.icon;
        table.push(obj);
    });
};

// Plugins that read notetags at load (YEP_ItemCore's maxItem, categories, durability...) put extra fields on every
// database entry. Entries made here after that pass lack them, and the game then can't count or hold them (seen on
// the real CQRPG project, 31 Dec). Give each new entry the missing fields of an entry with an empty note: its
// fields are those plugins' plain defaults (default action sequences, max 99...), so nothing of its own carries over.
function fillMissing(obj, table) {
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
}

HS.item = function(name) {
    if (!name) return null;
    var tables = [$dataItems, $dataWeapons, $dataArmors];
    for (var t = 0; t < tables.length; t++) {
        var list = tables[t] || [];
        for (var i = 1; i < list.length; i++) if (list[i] && list[i].name === name) return list[i];
    }
    return null;
};
HS.count = function(name) { var it = HS.item(name); return it ? $gameParty.numItems(it) : 0; };
HS.gain = function(name, n) { var it = HS.item(name); if (it) $gameParty.gainItem(it, n); return !!it; };

// ---------------------------------------------------------------- state (saved with the game)
HS.state = function() {
    var s = $gameSystem._homestead;
    if (!s) {
        s = $gameSystem._homestead = { night: 0, plots: {}, spots: {}, known: {}, hints: {}, made: {},
                                       found: {}, grown: {}, tries: 0 };
    }
    return s;
};

function ri(a, b) { return a + Math.floor(HS.rng() * (b - a + 1)); }
function range(c) { return Array.isArray(c) ? ri(c[0], c[1]) : (c || 1); }
function say(text) { HS.log.push(text); HS.note(text); }
function plotKey(ev) { return $gameMap.mapId() + ':' + ev.eventId(); }

// ---------------------------------------------------------------- nights
HS.sleep = function() {
    var s = HS.state();
    s.night += 1;
    var care = bag(cfg().care);
    var weedChance = care.weedChance === undefined ? 25 : care.weedChance;
    Object.keys(s.plots).forEach(function(k) {
        var p = s.plots[k];
        var crop = p.crop && cfg().crops[p.crop];
        if (!crop || p.stage >= crop.stages) { p.watered = false; return; }
        if (p.weeds) p.weedNights += 1;
        if (p.watered) {
            p.grow += 1;
            if (p.grow >= (crop.nightsPerStage || 1)) { p.stage += 1; p.grow = 0; }
        }
        if (!p.weeds && p.stage < crop.stages && HS.rng() * 100 < weedChance) p.weeds = true;
        p.watered = false;
    });
    if (cfg().nightVariable) $gameVariables.setValue(cfg().nightVariable, s.night);
    HS.refreshMap();
};

HS.refreshMap = function() {
    if (!$gameMap || !$gameMap.events) return;
    $gameMap.events().forEach(function(ev) { if (ev._hsKind) ev.hsApplyLook(); });
};

// ---------------------------------------------------------------- plots
HS.plot = function(key) { return HS.state().plots[key] || null; };

HS.plant = function(key, cropId) {
    var crop = cfg().crops[cropId];
    if (!crop || HS.count(crop.seed) < 1) return false;
    HS.gain(crop.seed, -1);
    HS.state().plots[key] = { crop: cropId, stage: 0, grow: 0, watered: false, weeds: false, weedNights: 0 };
    return true;
};

HS.water = function(key) { var p = HS.plot(key); if (p && p.crop) p.watered = true; return !!p; };
HS.weed = function(key) { var p = HS.plot(key); if (p) p.weeds = false; return !!p; };

HS.harvest = function(key) {
    var p = HS.plot(key);
    var crop = p && cfg().crops[p.crop];
    if (!crop || p.stage < crop.stages) return 0;
    var n = range(crop.yield) + (p.weedNights === 0 ? (crop.bonus === undefined ? 1 : crop.bonus) : 0);
    HS.gain(crop.harvest, n);
    HS.state().grown[p.crop] = (HS.state().grown[p.crop] || 0) + n;
    if (crop.regrow !== undefined) { p.stage = crop.regrow; p.grow = 0; p.weedNights = 0; p.weeds = false; }
    else delete HS.state().plots[key];
    return n;
};

HS.plotText = function(key) {
    var p = HS.plot(key);
    var crop = p && cfg().crops[p.crop];
    if (!crop) return 'Empty soil. Ready for seeds.';
    if (p.stage >= crop.stages) return crop.name + ': ready to pick.';
    var words = crop.stageNames || ['Seeds in the ground', 'Sprouting', 'Growing', 'Nearly there'];
    var t = crop.name + ': ' + (words[Math.min(p.stage, words.length - 1)]) + '.';
    t += p.watered ? ' Watered today.' : ' Dry. It waits for water.';
    if (p.weeds) t += ' Weeds!';
    return t;
};

// ---------------------------------------------------------------- spots
HS.spotReady = function(key, spotId) {
    var sp = cfg().spots[spotId];
    var st = HS.state().spots[key];
    if (!st) return true;
    var refill = sp.refill === undefined ? (sp.kind === 'rare' ? 4 : 1) : sp.refill;
    return HS.state().night - st.taken >= refill;
};

function rollDrops(list) {
    var got = [];
    (list || []).forEach(function(d) {
        if (d.chance !== undefined && HS.rng() * 100 >= d.chance) return;
        var n = range(d.count);
        if (n > 0 && HS.gain(d.item, n)) got.push(d.item + ' x' + n);
    });
    return got;
}

HS.gather = function(key, spotId, tier) {
    var sp = cfg().spots[spotId];
    var drops = sp.kind === 'rare' ? (sp.tiers || {})[tier || 'poor'] : sp.drops;
    var got = rollDrops(drops);
    var st = HS.state().spots[key] || { times: 0 };
    st.taken = HS.state().night; st.times += 1;
    HS.state().spots[key] = st;
    HS.state().found[spotId] = true;
    return got;
};

// The "read the spot" board: five marks, one is the right one. Same board until the spot is taken.
HS.readBoard = function(key, spotId) {
    var sp = cfg().spots[spotId];
    var st = HS.state().spots[key] || { times: 0 };
    var seed = 7;
    var str = key + ':' + spotId + ':' + st.times;
    for (var i = 0; i < str.length; i++) seed = (seed * 31 + str.charCodeAt(i)) % 2147483647;
    function r() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    var answer = Math.floor(r() * 5);
    var rule = sp.read || 'odd';
    var cells = [];
    var glyph = Math.floor(r() * 3);
    for (var c = 0; c < 5; c++) {
        if (rule === 'darkest') cells.push({ glyph: glyph, shade: c === answer ? 0 : 1 + Math.floor(r() * 3), flip: false });
        else cells.push({ glyph: glyph, shade: 2, flip: c === answer });
    }
    return { rule: rule, answer: answer, cells: cells };
};

HS.readTier = function(board, pick) {
    var d = Math.abs(pick - board.answer);
    return d === 0 ? 'best' : d === 1 ? 'good' : 'poor';
};

// ---------------------------------------------------------------- recipes
HS.recipes = function(benchId) {
    return (cfg().recipes || []).filter(function(r) { return !benchId || r.bench === benchId; });
};
HS.recipe = function(id) {
    var list = cfg().recipes || [];
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
};
HS.learn = function(id) {
    if (!HS.recipe(id)) return false;
    var fresh = !HS.state().known[id];
    HS.state().known[id] = true;
    return fresh;
};
HS.hint = function(id) {
    var r = HS.recipe(id);
    if (!r) return '';
    var s = HS.state();
    var n = Math.min((s.hints[id] || 0) + 1, (r.hints || []).length);
    s.hints[id] = n;
    return (r.hints || [])[n - 1] || '';
};

function tally(pot) { var t = {}; pot.forEach(function(n) { t[n] = (t[n] || 0) + 1; }); return t; }
function distance(t, inputs) {
    var d = 0, seen = {};
    Object.keys(inputs).forEach(function(n) { d += Math.abs((t[n] || 0) - inputs[n]); seen[n] = true; });
    Object.keys(t).forEach(function(n) { if (!seen[n]) d += t[n]; });
    return d;
}

HS.canMake = function(r) {
    if (r.once && HS.state().made[r.id]) return false;
    return Object.keys(r.inputs).every(function(n) { return HS.count(n) >= r.inputs[n]; });
};

HS.runEffects = function(list) {
    (list || []).forEach(function(e) {
        if (e.switch) $gameSwitches.setValue(e.switch, e.on !== false);
        if (e.variable) $gameVariables.setValue(e.variable, $gameVariables.value(e.variable) + (e.add || 0));
        if (e.commonEvent) $gameTemp.reserveCommonEvent(e.commonEvent);
        if (e.learn) HS.learn(e.learn);
    });
};

// Try the pot on a bench. Returns {ok, recipe, fresh, close, lost, junk, text}.
HS.tryPot = function(benchId, pot) {
    var bench = cfg().benches[benchId] || {};
    var t = tally(pot);
    var s = HS.state();
    s.tries += 1;
    var best = null, bestD = 99;
    HS.recipes(benchId).forEach(function(r) {
        if (r.once && s.made[r.id]) return;
        var d = distance(t, r.inputs);
        if (d < bestD) { bestD = d; best = r; }
    });
    var have = Object.keys(t).every(function(n) { return HS.count(n) >= t[n]; });
    if (!pot.length || !have) return { ok: false, text: 'The pot is empty.' };
    if (best && bestD === 0) {
        Object.keys(best.inputs).forEach(function(n) { HS.gain(n, -best.inputs[n]); });
        var out = best.output;
        if (out && out.item) HS.gain(out.item, out.count || 1);
        HS.runEffects(best.effects);
        var fresh = HS.learn(best.id);
        s.made[best.id] = (s.made[best.id] || 0) + 1;
        var name = (out && out.item) || best.name;
        return { ok: true, recipe: best, fresh: fresh,
                 text: (fresh ? 'New recipe: ' + name + '!' : 'Made ' + name + '.') + (best.line ? '\n' + best.line : '') };
    }
    // a miss: the cheapest thing burns, the rest comes back
    var cheapest = null;
    Object.keys(t).forEach(function(n) {
        var it = HS.item(n);
        if (!cheapest || (it && it.price < HS.item(cheapest).price)) cheapest = n;
    });
    HS.gain(cheapest, -1);
    var junk = bench.junk || 'Burnt Something';
    HS.gain(junk, 1);
    var close = bestD === 1;
    var text = 'Lost ' + cheapest + ', got ' + junk + '.';
    if (close) text = (bench.closeLine || 'So close. One thing is off.') + '\n' + text;
    else text = (bench.missLine || 'That was not a recipe.') + '\n' + text;
    return { ok: false, close: close, lost: cheapest, junk: junk, text: text };
};

// ---------------------------------------------------------------- events
var _evInit = Game_Event.prototype.initialize;
Game_Event.prototype.initialize = function(mapId, eventId) {
    var meta = ($dataMap && $dataMap.events[eventId] && $dataMap.events[eventId].meta) || {};
    this._hsKind = meta['HS plot'] ? 'plot' : meta['HS spot'] ? 'spot' : meta['HS bench'] ? 'bench' : null;
    this._hsId = this._hsKind === 'spot' ? String(meta['HS spot']).trim() :
                 this._hsKind === 'bench' ? String(meta['HS bench']).trim() : null;
    _evInit.call(this, mapId, eventId);
};

var AUTO_LIST = [{ code: 356, indent: 0, parameters: ['Homestead use'] }, { code: 0, indent: 0, parameters: [] }];
var _evList = Game_Event.prototype.list;
Game_Event.prototype.list = function() {
    var list = _evList.call(this);
    if (this._hsKind && (!list || list.length <= 1)) return AUTO_LIST;
    return list;
};

var _evSetupPageSettings = Game_Event.prototype.setupPageSettings;
Game_Event.prototype.setupPageSettings = function() {
    _evSetupPageSettings.call(this);
    if (this._hsKind) this.hsApplyLook();
};

Game_Event.prototype.hsApplyLook = function() {
    var look = null, c = cfg();
    if (this._hsKind === 'plot') {
        var p = HS.plot(plotKey(this));
        var crop = p && c.crops[p.crop];
        look = crop ? (crop.looks || [])[Math.min(p.stage, (crop.looks || []).length - 1)] : c.soilLook;
        if (crop && p.weeds && crop.weedLook) look = crop.weedLook;
    } else if (this._hsKind === 'spot') {
        var sp = c.spots[this._hsId];
        if (sp) look = HS.spotReady(plotKey(this), this._hsId) ? sp.look : sp.emptyLook;
    } else if (this._hsKind === 'bench') {
        look = (c.benches[this._hsId] || {}).look;
    }
    if (!look) return;
    if (look.tile) this.setTileImage(look.tile);
    else {
        this.setImage(look.image || '', look.index || 0);
        if (look.direction) { this._originalDirection = look.direction; this.setDirection(look.direction); }
        this._originalPattern = look.pattern || 0;
        this.setPattern(look.pattern || 0);
    }
    this.setWalkAnime(false);
    this.setStepAnime(false);
    this.setDirectionFix(true);
};

// ---------------------------------------------------------------- interpreter
var _pluginCommand = Game_Interpreter.prototype.pluginCommand;
Game_Interpreter.prototype.pluginCommand = function(command, args) {
    _pluginCommand.call(this, command, args);
    if (command !== 'Homestead') return;
    var sub = (args[0] || '').toLowerCase();
    if (sub === 'use') {
        var ev = $gameMap.event(this._eventId);
        if (ev && ev._hsKind) { HS.use(ev); this.setWaitMode('homestead'); }
    } else if (sub === 'sleep') HS.sleep();
    else if (sub === 'learn') HS.learn(args[1]);
    else if (sub === 'hint') { var h = HS.hint(args[1]); if (h) { say(h); this.setWaitMode('homestead'); } }
    else if (sub === 'bench') { HS.openBench(args[1]); }
    else if (sub === 'notebook') SceneManager.push(Scene_HSNotebook);
};

var _updateWaitMode = Game_Interpreter.prototype.updateWaitMode;
Game_Interpreter.prototype.updateWaitMode = function() {
    if (this._waitMode === 'homestead') {
        if (HS.busy()) return true;
        this._waitMode = '';
        return false;
    }
    return _updateWaitMode.call(this);
};

HS.busy = function() { return !!HS._ui || $gameMessage.isBusy(); };

// Recipe cards teach their recipe the moment they reach the bag.
var _gainItem = Game_Party.prototype.gainItem;
Game_Party.prototype.gainItem = function(item, amount, includeEquip) {
    _gainItem.call(this, item, amount, includeEquip);
    if (item && amount > 0 && item.meta && item.meta['HS card']) HS.learn(String(item.meta['HS card']).trim());
};

// ---------------------------------------------------------------- map UI
function scene() { return SceneManager._scene; }

HS.closeUi = function() {
    var ui = HS._ui;
    if (!ui) return;
    ui.wins.forEach(function(w) { if (w.parent) w.parent.removeChild(w); });
    HS._ui = null;
};

HS.openChoices = function(title, choices) {
    var sc = scene();
    var info = new Window_HSInfo(title);
    var cmd = new Window_HSCommand(choices);
    cmd.x = (Graphics.boxWidth - cmd.width) / 2;
    cmd.y = Graphics.boxHeight - cmd.height - 60;
    info.x = (Graphics.boxWidth - info.width) / 2;
    info.y = cmd.y - info.height;
    sc.addWindow(info); sc.addWindow(cmd);
    HS._ui = { wins: [info, cmd], cmd: cmd };
    choices.forEach(function(c) { cmd.setHandler(c.symbol, function() { HS.closeUi(); c.run(); }); });
    cmd.setHandler('cancel', function() { HS.closeUi(); });
    return cmd;
};

HS.use = function(ev) {
    var key = plotKey(ev), c = cfg();
    if (ev._hsKind === 'bench') { HS.openBench(ev._hsId); return; }
    if (ev._hsKind === 'spot') {
        var sp = c.spots[ev._hsId];
        if (!sp) return;
        if (!HS.spotReady(key, ev._hsId)) {
            say(sp.kind === 'rare' ? (sp.waitLine || 'Picked clean. This one takes a while to come back.')
                                   : (sp.emptyLine || 'Nothing left. It will be back after a night.'));
            return;
        }
        if (sp.tool && HS.count(sp.tool) < 1) { say(sp.needLine || 'You need the right tool for this.'); return; }
        if (sp.kind === 'rare') { HS.openRead(ev, key, sp); return; }
        var got = HS.gather(key, ev._hsId);
        ev.hsApplyLook();
        say(got.length ? 'Got ' + got.join(', ') + '.' : (sp.unluckyLine || 'Nothing worth taking this time.'));
        return;
    }
    // plot
    var p = HS.plot(key);
    var crop = p && c.crops[p.crop];
    var choices = [];
    if (!crop) {
        Object.keys(c.crops).forEach(function(id) {
            var cr = c.crops[id];
            if (HS.count(cr.seed) > 0) choices.push({ name: 'Plant ' + cr.seed + ' (' + HS.count(cr.seed) + ')',
                symbol: 'plant_' + id, run: function() { HS.plant(key, id); ev.hsApplyLook(); say('Planted ' + cr.name + '.'); } });
        });
        if (!choices.length) { say(c.noSeedsLine || 'Empty soil. You have no seeds.'); return; }
    } else if (p.stage >= crop.stages) {
        choices.push({ name: 'Harvest', symbol: 'harvest', run: function() {
            var n = HS.harvest(key); ev.hsApplyLook(); say('Harvested ' + crop.harvest + ' x' + n + '.'); } });
    } else {
        if (!p.watered) choices.push({ name: 'Water', symbol: 'water', run: function() {
            HS.water(key); ev.hsApplyLook(); say(crop.waterLine || 'Watered. It will grow tonight.'); } });
        if (p.weeds) choices.push({ name: 'Pull weeds', symbol: 'weed', run: function() {
            HS.weed(key); ev.hsApplyLook(); say('Weeds pulled.'); } });
    }
    choices.push({ name: 'Leave', symbol: 'leave', run: function() {} });
    HS.openChoices(HS.plotText(key), choices);
};

HS.openRead = function(ev, key, sp) {
    var board = HS.readBoard(key, ev._hsId);
    var sc = scene();
    var info = new Window_HSInfo(sp.readLine || ('Where do you strike? ' + (sp.name || '')));
    var win = new Window_HSRead(board);
    win.x = (Graphics.boxWidth - win.width) / 2;
    win.y = (Graphics.boxHeight - win.height) / 2 + 40;
    info.x = (Graphics.boxWidth - info.width) / 2;
    info.y = win.y - info.height;
    sc.addWindow(info); sc.addWindow(win);
    HS._ui = { wins: [info, win], read: win, board: board };
    win.setHandler('ok', function() {
        var tier = HS.readTier(board, win.index());
        HS.closeUi();
        var got = HS.gather(key, ev._hsId, tier);
        ev.hsApplyLook();
        var lines = sp.tierLines || { best: 'A clean strike!', good: 'Not bad.', poor: 'Clumsy. Most of it crumbled.' };
        say(lines[tier] + (got.length ? '\nGot ' + got.join(', ') + '.' : ''));
    });
    win.setHandler('cancel', function() { HS.closeUi(); });
};

HS.openBench = function(benchId) {
    Scene_HSBench.benchId = benchId;
    SceneManager.push(Scene_HSBench);
};

// ---------------------------------------------------------------- our look (storybook paper and ink)
// Every Homestead window is drawn here: no stock windowskin, no stock outline text, no stock cursor.
var INK = {
    paper: '#f4ead2', paperDark: '#e6d6b0', edge: '#b99d6c', ink: '#3a2a1c', soft: '#6e5a44', faint: '#9c876a',
    leaf: '#5d7a3a', warm: '#a8572e', select: 'rgba(93,122,58,0.16)', selectLine: '#5d7a3a'
};
HS.INK = INK;

function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
}

HS.inkStyle = function(K) {
    var P = K.prototype;
    P.standardFontFace = function() { return FONT + ', GameFont'; };
    P.standardFontSize = function() { return 26; };
    P.standardBackOpacity = function() { return 255; };
    P.normalColor = function() { return INK.ink; };
    P.systemColor = function() { return INK.soft; };
    P.resetFontSettings = function() {
        this.contents.fontFace = this.standardFontFace();
        this.contents.fontSize = this.standardFontSize();
        this.contents.outlineWidth = 0;
        this.contents.outlineColor = 'rgba(0,0,0,0)';
        this.resetTextColor();
    };
    P._refreshBack = function() {
        var w = this._width, h = this._height, b = new Bitmap(Math.max(w, 1), Math.max(h, 1));
        this._windowBackSprite.bitmap = b;
        this._windowBackSprite.setFrame(0, 0, w, h);
        this._windowBackSprite.move(0, 0);
        if (w < 8 || h < 8) return;
        var ctx = b._context;
        var g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, INK.paper); g.addColorStop(1, INK.paperDark);
        ctx.save();
        ctx.shadowColor = 'rgba(40,28,16,0.35)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3;
        roundRect(ctx, 4, 3, w - 8, h - 8, 10); ctx.fillStyle = g; ctx.fill();
        ctx.restore();
        b._setDirty();
    };
    P._refreshFrame = function() {
        var w = this._width, h = this._height, b = new Bitmap(Math.max(w, 1), Math.max(h, 1));
        this._windowFrameSprite.bitmap = b;
        this._windowFrameSprite.setFrame(0, 0, w, h);
        if (w < 8 || h < 8) return;
        var ctx = b._context;
        ctx.save();
        ctx.strokeStyle = INK.ink; ctx.lineWidth = 2;
        roundRect(ctx, 5, 4, w - 10, h - 10, 9); ctx.stroke();
        ctx.strokeStyle = INK.edge; ctx.lineWidth = 1;
        roundRect(ctx, 10, 9, w - 20, h - 20, 6); ctx.stroke();
        ctx.fillStyle = INK.ink;
        [[10, 9], [w - 10, 9], [10, h - 11], [w - 10, h - 11]].forEach(function(c) {   // small ink diamonds
            ctx.beginPath(); ctx.moveTo(c[0], c[1] - 4); ctx.lineTo(c[0] + 4, c[1]);
            ctx.lineTo(c[0], c[1] + 4); ctx.lineTo(c[0] - 4, c[1]); ctx.closePath(); ctx.fill();
        });
        ctx.restore();
        b._setDirty();
    };
    P._refreshCursor = function() {
        var pad = this._padding;
        var x = this._cursorRect.x + pad - this.origin.x, y = this._cursorRect.y + pad - this.origin.y;
        var w = this._cursorRect.width, h = this._cursorRect.height;
        var b = new Bitmap(Math.max(w, 1), Math.max(h, 1));
        this._windowCursorSprite.bitmap = b;
        this._windowCursorSprite.setFrame(0, 0, w, h);
        this._windowCursorSprite.move(x, y);
        if (w <= 0 || h <= 0) return;
        var ctx = b._context;
        roundRect(ctx, 1, 1, w - 2, h - 2, 6); ctx.fillStyle = INK.select; ctx.fill();
        ctx.fillStyle = INK.selectLine; ctx.fillRect(8, h - 4, w - 16, 2);
        ctx.beginPath(); ctx.moveTo(2, h / 2 - 6); ctx.lineTo(9, h / 2); ctx.lineTo(2, h / 2 + 6); ctx.closePath(); ctx.fill();
        b._setDirty();
    };
    P._updateCursor = function() {
        this._windowCursorSprite.alpha = this.active ? 1 : 0.5;
        this._windowCursorSprite.visible = this.isOpen();
    };
    P._refreshArrows = function() { Window.prototype._refreshArrows.call(this); this._downArrowSprite.visible = false; this._upArrowSprite.visible = false; };
    P._updateArrows = function() { this._downArrowSprite.visible = false; this._upArrowSprite.visible = false; };
    P._refreshPauseSign = function() { this._windowPauseSignSprite.bitmap = new Bitmap(1, 1); };
    // items: our own icon sheet when the item has <HS icon: n>, else the game's icon
    P.drawItemName = function(item, x, y, width) {
        width = width || 312;
        if (!item) return;
        var icon = item.meta && item.meta['HS icon'] !== undefined ? Number(String(item.meta['HS icon']).trim()) : -1;
        if (icon >= 0) HS.drawIcon(this.contents, icon, x + 2, y + 2);
        else if (item.iconIndex) this.drawIcon(item.iconIndex, x + 2, y + 2);
        this.resetTextColor();
        this.drawText(item.name, x + 40, y, width - 40);
    };
};

HS.drawIcon = function(bitmap, index, x, y) {
    var sheet = ImageManager.loadSystem(ICON_SHEET);
    if (!sheet.isReady()) { sheet.addLoadListener(function() { HS.drawIcon(bitmap, index, x, y); }); return; }
    var s = 32, cols = Math.max(1, Math.floor(sheet.width / s));
    bitmap.blt(sheet, (index % cols) * s, Math.floor(index / cols) * s, s, s, x, y);
};

// The note card: our replacement for the stock message box.
HS._notes = [];
HS.note = function(text) {
    var sc = scene();
    if (!(sc instanceof Scene_Map)) { $gameMessage.add(text); return; }
    if (HS._ui) { HS._notes.push(text); return; }
    var win = new Window_HSNote(text);
    win.x = (Graphics.boxWidth - win.width) / 2;
    win.y = Graphics.boxHeight - win.height - 40;
    sc.addWindow(win);
    HS._ui = { wins: [win], note: win };
    var next = function() { HS.closeUi(); if (HS._notes.length) HS.note(HS._notes.shift()); };
    win.setHandler('ok', next);
    win.setHandler('cancel', next);
};

function Window_HSNote() { this.initialize.apply(this, arguments); }
Window_HSNote.prototype = Object.create(Window_Selectable.prototype);
Window_HSNote.prototype.constructor = Window_HSNote;
Window_HSNote.prototype.initialize = function(text) {
    this._text = String(text);
    var lines = this._text.split('\n').length;
    Window_Selectable.prototype.initialize.call(this, 0, 0, 820, this.fittingHeight(lines) + 8);
    this.refresh();
    this.activate();
};
Window_HSNote.prototype.maxItems = function() { return 0; };
Window_HSNote.prototype.isCurrentItemEnabled = function() { return true; };
Window_HSNote.prototype.refresh = function() {
    this.contents.clear();
    this.drawTextEx(this._text, 6, 4);
    var c = this.contents._context;   // a small leaf mark: press to go on
    c.fillStyle = INK.leaf;
    c.beginPath(); c.ellipse(this.contentsWidth() - 14, this.contentsHeight() - 12, 8, 4, -0.6, 0, Math.PI * 2); c.fill();
    this.contents._setDirty();
};
Window_HSNote.prototype.processTouch = function() {
    if (this.isOpenAndActive() && (TouchInput.isTriggered() || TouchInput.isCancelled())) this.processOk();
};

function Window_HSHelp() { this.initialize.apply(this, arguments); }
Window_HSHelp.prototype = Object.create(Window_Help.prototype);
Window_HSHelp.prototype.constructor = Window_HSHelp;

// ---------------------------------------------------------------- windows
function Window_HSInfo() { this.initialize.apply(this, arguments); }
Window_HSInfo.prototype = Object.create(Window_Base.prototype);
Window_HSInfo.prototype.constructor = Window_HSInfo;
Window_HSInfo.prototype.initialize = function(text) {
    var lines = String(text).split('\n').length;
    Window_Base.prototype.initialize.call(this, 0, 0, 720, this.fittingHeight(lines));
    this.drawTextEx(text, 0, 0);
};

function Window_HSCommand() { this.initialize.apply(this, arguments); }
Window_HSCommand.prototype = Object.create(Window_Command.prototype);
Window_HSCommand.prototype.constructor = Window_HSCommand;
Window_HSCommand.prototype.initialize = function(choices) {
    this._choices = choices;
    Window_Command.prototype.initialize.call(this, 0, 0);
};
Window_HSCommand.prototype.windowWidth = function() { return 420; };
Window_HSCommand.prototype.makeCommandList = function() {
    var self = this;
    (this._choices || []).forEach(function(c) { self.addCommand(c.name, c.symbol, c.enabled !== false); });
};

// The read board: five marks drawn as plain shapes (UI, our own drawing).
function Window_HSRead() { this.initialize.apply(this, arguments); }
Window_HSRead.prototype = Object.create(Window_Selectable.prototype);
Window_HSRead.prototype.constructor = Window_HSRead;
Window_HSRead.prototype.initialize = function(board) {
    this._board = board;
    Window_Selectable.prototype.initialize.call(this, 0, 0, 5 * 120 + 36, 150 + 36);
    this.refresh();
    this.select(2);
    this.activate();
};
Window_HSRead.prototype.maxItems = function() { return 5; };
Window_HSRead.prototype.maxCols = function() { return 5; };
Window_HSRead.prototype.itemHeight = function() { return 150; };
Window_HSRead.prototype.drawItem = function(index) {
    var rect = this.itemRect(index);
    var cell = this._board.cells[index];
    var ctx = this.contents._context;
    var cx = rect.x + rect.width / 2, cy = rect.y + rect.height / 2;
    var shade = [52, 92, 112, 132][cell.shade];
    ctx.save();
    ctx.fillStyle = 'rgb(' + (shade + 30) + ',' + (shade + 22) + ',' + (shade + 10) + ')';
    ctx.beginPath(); ctx.arc(cx, cy, 44, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#2b2118'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.translate(cx, cy);
    if (cell.flip) ctx.scale(-1, 1);
    ctx.beginPath();
    var shapes = [
        [[-22, -26], [-4, -4], [-14, 10], [12, 28]],     // a crack
        [[-26, 6], [-6, -18], [8, 4], [26, -14]],        // a zigzag
        [[-18, -22], [14, -8], [-10, 8], [20, 24]]       // a hook
    ][cell.glyph];
    ctx.moveTo(shapes[0][0], shapes[0][1]);
    for (var i = 1; i < shapes.length; i++) ctx.lineTo(shapes[i][0], shapes[i][1]);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(shapes[3][0], shapes[3][1], 5, 0, Math.PI * 2); ctx.fillStyle = '#2b2118'; ctx.fill();
    ctx.restore();
    this.contents._setDirty();
};

// ---------------------------------------------------------------- bench scene
function Scene_HSBench() { this.initialize.apply(this, arguments); }
Scene_HSBench.prototype = Object.create(Scene_MenuBase.prototype);
Scene_HSBench.prototype.constructor = Scene_HSBench;
Scene_HSBench.benchId = '';

Scene_HSBench.prototype.create = function() {
    Scene_MenuBase.prototype.create.call(this);
    this._benchId = Scene_HSBench.benchId;
    this._bench = cfg().benches[this._benchId] || { name: 'Bench' };
    this._pot = [];
    HS._bench = this;
    var w = Graphics.boxWidth, h = Graphics.boxHeight;
    this._help = new Window_HSHelp(2);
    this.addWindow(this._help);
    var top = this._help.height;
    this._cmd = new Window_HSBenchCommand(0, top);
    this._cmd.setHandler('add', this.onAdd.bind(this));
    this._cmd.setHandler('try', this.onTry.bind(this));
    this._cmd.setHandler('empty', this.onEmpty.bind(this));
    this._cmd.setHandler('recipes', this.onRecipes.bind(this));
    this._cmd.setHandler('cancel', this.popScene.bind(this));
    this._cmd.setHandler('leave', this.popScene.bind(this));
    this.addWindow(this._cmd);
    this._potWin = new Window_HSPot(this, this._cmd.width, top, w - this._cmd.width, this._cmd.height);
    this.addWindow(this._potWin);
    var y2 = top + this._cmd.height;
    this._items = new Window_HSBenchItems(this, 0, y2, w, h - y2);
    this._items.setHandler('ok', this.onItemOk.bind(this));
    this._items.setHandler('cancel', this.backToCmd.bind(this));
    this._items.setHelpWindow(this._help);
    this.addWindow(this._items);
    this._recipes = new Window_HSRecipes(this._benchId, 0, y2, w, h - y2);
    this._recipes.setHandler('ok', this.onRecipeOk.bind(this));
    this._recipes.setHandler('cancel', this.backToCmd.bind(this));
    this._recipes.hide();
    this.addWindow(this._recipes);
    this.setHelp(this._bench.intro || (this._bench.name + ': put things in the pot and try.'));
    this._items.refresh();
};
Scene_HSBench.prototype.terminate = function() { Scene_MenuBase.prototype.terminate.call(this); HS._bench = null; };
Scene_HSBench.prototype.setHelp = function(t) { this._help.setText(t); };
Scene_HSBench.prototype.potLeft = function(name) {
    var n = 0; this._pot.forEach(function(p) { if (p === name) n++; }); return HS.count(name) - n;
};
Scene_HSBench.prototype.onAdd = function() {
    this._recipes.hide(); this._items.show(); this._items.refresh();
    this._items.activate(); this._items.select(Math.max(0, this._items.index()));
};
Scene_HSBench.prototype.onItemOk = function() {
    var it = this._items.item();
    var max = this._bench.slots || 4;
    if (it && this._pot.length < max && this.potLeft(it.name) > 0) {
        this._pot.push(it.name);
        SoundManager.playOk();
    } else SoundManager.playBuzzer();
    this._potWin.refresh(); this._items.refresh(); this._items.activate();
};
Scene_HSBench.prototype.onTry = function() {
    var res = HS.tryPot(this._benchId, this._pot);
    this.lastResult = res;
    if (res.ok) SoundManager.playUseItem(); else SoundManager.playBuzzer();
    this.setHelp(res.text);
    this._pot = [];
    this._potWin.refresh(); this._items.refresh(); this._recipes.refresh();
    this._cmd.activate();
};
Scene_HSBench.prototype.onEmpty = function() {
    this._pot = []; this._potWin.refresh(); this._items.refresh(); this._cmd.activate();
};
Scene_HSBench.prototype.onRecipes = function() {
    this._items.hide(); this._recipes.show(); this._recipes.refresh();
    this._recipes.activate(); this._recipes.select(0);
    this._recipes.updateHelpFor(this);
};
Scene_HSBench.prototype.onRecipeOk = function() {
    var r = this._recipes.recipe();
    if (!r || !HS.state().known[r.id]) { SoundManager.playBuzzer(); this._recipes.activate(); return; }
    if (!HS.canMake(r)) {
        var miss = Object.keys(r.inputs).filter(function(n) { return HS.count(n) < r.inputs[n]; });
        this.setHelp(r.once && HS.state().made[r.id] ? 'Already done.' : 'Missing: ' + miss.join(', ') + '.');
        SoundManager.playBuzzer(); this._recipes.activate(); return;
    }
    var pot = [];
    Object.keys(r.inputs).forEach(function(n) { for (var i = 0; i < r.inputs[n]; i++) pot.push(n); });
    this._pot = pot;
    this._potWin.refresh();
    this.setHelp('In the pot. Choose "Try it" to make it.');
    this.backToCmd();
    this._cmd.selectSymbol('try');
};
Scene_HSBench.prototype.backToCmd = function() {
    this._recipes.hide(); this._items.show(); this._items.refresh(); this._items.deselect(); this._cmd.activate();
};

function Window_HSBenchCommand() { this.initialize.apply(this, arguments); }
Window_HSBenchCommand.prototype = Object.create(Window_Command.prototype);
Window_HSBenchCommand.prototype.constructor = Window_HSBenchCommand;
Window_HSBenchCommand.prototype.windowWidth = function() { return 300; };
Window_HSBenchCommand.prototype.makeCommandList = function() {
    this.addCommand('Add things', 'add');
    this.addCommand('Try it', 'try');
    this.addCommand('Empty the pot', 'empty');
    this.addCommand('Known recipes', 'recipes');
    this.addCommand('Leave', 'leave');
};

function Window_HSPot() { this.initialize.apply(this, arguments); }
Window_HSPot.prototype = Object.create(Window_Base.prototype);
Window_HSPot.prototype.constructor = Window_HSPot;
Window_HSPot.prototype.initialize = function(sceneRef, x, y, w, h) {
    this._scene = sceneRef;
    Window_Base.prototype.initialize.call(this, x, y, w, h);
    this.refresh();
};
Window_HSPot.prototype.refresh = function() {
    this.contents.clear();
    var sc = this._scene, max = sc._bench.slots || 4;
    this.changeTextColor(this.systemColor());
    this.drawText((sc._bench.potName || 'The pot') + ' (' + sc._pot.length + '/' + max + ')', 0, 0, this.contentsWidth());
    this.resetTextColor();
    var t = tally(sc._pot), y = this.lineHeight(), self = this;
    Object.keys(t).forEach(function(n) {
        var it = HS.item(n);
        self.drawItemName(it, 0, y, self.contentsWidth() - 80);
        self.drawText('x' + t[n], 0, y, self.contentsWidth(), 'right');
        y += self.lineHeight();
    });
    if (!sc._pot.length) { this.changePaintOpacity(false); this.drawText('Empty.', 0, y, this.contentsWidth()); this.changePaintOpacity(true); }
    var left = HS.recipes(sc._benchId).filter(function(r) { return !HS.state().known[r.id]; }).length;
    this.drawText(left ? left + (left === 1 ? ' recipe' : ' recipes') + ' here still to find.' : 'Every recipe here found.', 0,
                  this.contentsHeight() - this.lineHeight(), this.contentsWidth(), 'right');
};

function Window_HSBenchItems() { this.initialize.apply(this, arguments); }
Window_HSBenchItems.prototype = Object.create(Window_ItemList.prototype);
Window_HSBenchItems.prototype.constructor = Window_HSBenchItems;
Window_HSBenchItems.prototype.initialize = function(sceneRef, x, y, w, h) {
    this._scene = sceneRef;
    Window_ItemList.prototype.initialize.call(this, x, y, w, h);
};
Window_HSBenchItems.prototype.includes = function(item) {
    // key items (tools, rope...) stay out of the pot unless their Note says <HS ingredient>
    if (!DataManager.isItem(item) || (item.meta && item.meta['HS card'])) return false;
    return item.itypeId !== 2 || !!(item.meta && item.meta['HS ingredient']);
};
Window_HSBenchItems.prototype.isEnabled = function(item) { return !!item && this._scene.potLeft(item.name) > 0; };
Window_HSBenchItems.prototype.drawItemNumber = function(item, x, y, width) {
    this.drawText(':', x, y, width - this.textWidth('00'), 'right');
    this.drawText(this._scene.potLeft(item.name), x, y, width, 'right');
};

function Window_HSRecipes() { this.initialize.apply(this, arguments); }
Window_HSRecipes.prototype = Object.create(Window_Selectable.prototype);
Window_HSRecipes.prototype.constructor = Window_HSRecipes;
Window_HSRecipes.prototype.initialize = function(benchId, x, y, w, h) {
    this._benchId = benchId;
    Window_Selectable.prototype.initialize.call(this, x, y, w, h);
    this.refresh();
};
Window_HSRecipes.prototype.list = function() {
    var s = HS.state();
    return HS.recipes(this._benchId).filter(function(r) { return s.known[r.id] || s.hints[r.id]; });
};
Window_HSRecipes.prototype.maxItems = function() { return Math.max(1, this.list().length); };
Window_HSRecipes.prototype.recipe = function() { return this.list()[this.index()] || null; };
Window_HSRecipes.prototype.drawItem = function(index) {
    var r = this.list()[index], rect = this.itemRectForText(index);
    if (!r) { this.drawText('No recipes yet. Try things, ask around, look for cards.', rect.x, rect.y, rect.width); return; }
    var known = HS.state().known[r.id];
    var out = r.output && r.output.item ? HS.item(r.output.item) : null;
    this.changePaintOpacity(known && HS.canMake(r));
    if (known) {
        var done = r.once && HS.state().made[r.id];
        if (out) this.drawItemName(out, rect.x, rect.y, 360); else this.drawText(r.name + (done ? ' (done)' : ''), rect.x, rect.y, 360);
        var parts = Object.keys(r.inputs).map(function(n) { return n + ' x' + r.inputs[n]; });
        this.drawText(parts.join(' + '), rect.x + 380, rect.y, rect.width - 380);
    } else {
        this.drawText('??? ' + (r.hints || [])[(HS.state().hints[r.id] || 1) - 1], rect.x, rect.y, rect.width);
    }
    this.changePaintOpacity(true);
};
Window_HSRecipes.prototype.updateHelpFor = function(sc) {
    var r = this.recipe();
    if (r && HS.state().known[r.id]) sc.setHelp(r.desc || (r.output && r.output.item ? (HS.item(r.output.item) || {}).description || '' : ''));
};
Window_HSRecipes.prototype.select = function(i) {
    Window_Selectable.prototype.select.call(this, i);
    if (HS._bench && this.visible) this.updateHelpFor(HS._bench);
};

// ---------------------------------------------------------------- notebook
function Scene_HSNotebook() { this.initialize.apply(this, arguments); }
Scene_HSNotebook.prototype = Object.create(Scene_MenuBase.prototype);
Scene_HSNotebook.prototype.constructor = Scene_HSNotebook;
Scene_HSNotebook.prototype.create = function() {
    Scene_MenuBase.prototype.create.call(this);
    this._help = new Window_HSHelp(2);
    this.addWindow(this._help);
    this._cats = new Window_HSNoteCats(0, this._help.height);
    this._cats.setHandler('cancel', this.popScene.bind(this));
    this.addWindow(this._cats);
    var y = this._help.height + this._cats.height;
    this._list = new Window_HSNoteList(0, y, Graphics.boxWidth, Graphics.boxHeight - y);
    this._cats.setListWindow(this._list);
    this.addWindow(this._list);
    this._help.setText('Nights slept: ' + HS.state().night + '.   Recipes found: ' +
        Object.keys(HS.state().known).length + ' of ' + HS.recipes().length + '.');
};

function Window_HSNoteCats() { this.initialize.apply(this, arguments); }
Window_HSNoteCats.prototype = Object.create(Window_HorzCommand.prototype);
Window_HSNoteCats.prototype.constructor = Window_HSNoteCats;
Window_HSNoteCats.prototype.windowWidth = function() { return Graphics.boxWidth; };
Window_HSNoteCats.prototype.maxCols = function() { return 3; };
Window_HSNoteCats.prototype.makeCommandList = function() {
    this.addCommand('Recipes', 'recipes'); this.addCommand('Fields', 'fields'); this.addCommand('Places', 'places');
};
Window_HSNoteCats.prototype.setListWindow = function(w) { this._listWin = w; this.update(); };
Window_HSNoteCats.prototype.update = function() {
    Window_HorzCommand.prototype.update.call(this);
    if (this._listWin) this._listWin.setCategory(this.currentSymbol());
};

function Window_HSNoteList() { this.initialize.apply(this, arguments); }
Window_HSNoteList.prototype = Object.create(Window_Selectable.prototype);
Window_HSNoteList.prototype.constructor = Window_HSNoteList;
Window_HSNoteList.prototype.initialize = function(x, y, w, h) {
    this._cat = ''; this._lines = [];
    Window_Selectable.prototype.initialize.call(this, x, y, w, h);
};
Window_HSNoteList.prototype.setCategory = function(cat) {
    if (cat === this._cat) return;
    this._cat = cat;
    this._lines = HS.notebookLines(cat);
    this.refresh();
};
Window_HSNoteList.prototype.maxItems = function() { return this._lines.length; };
Window_HSNoteList.prototype.drawItem = function(i) {
    var r = this.itemRectForText(i), l = this._lines[i];
    this.changePaintOpacity(!l.dim);
    this.drawText(l.left, r.x, r.y, 420);
    this.drawText(l.right || '', r.x + 440, r.y, r.width - 440);
    this.changePaintOpacity(true);
};

HS.notebookLines = function(cat) {
    var s = HS.state(), c = cfg(), out = [];
    if (cat === 'recipes') {
        Object.keys(c.benches || {}).forEach(function(b) {
            var list = HS.recipes(b);
            var found = list.filter(function(r) { return s.known[r.id]; });
            out.push({ left: (c.benches[b].name || b) + ':', right: found.length + ' of ' + list.length + ' found', dim: false });
            list.forEach(function(r) {
                if (s.known[r.id]) out.push({ left: '  ' + ((r.output && r.output.item) || r.name),
                    right: Object.keys(r.inputs).map(function(n) { return n + ' x' + r.inputs[n]; }).join(' + ') });
                else if (s.hints[r.id]) out.push({ left: '  ???', right: (r.hints || [])[s.hints[r.id] - 1], dim: true });
            });
        });
    } else if (cat === 'fields') {
        Object.keys(s.plots).forEach(function(k) {
            var p = s.plots[k], crop = c.crops[p.crop];
            if (!crop) return;
            out.push({ left: crop.name, right: HS.plotText(k).replace(crop.name + ': ', '') });
        });
        if (!out.length) out.push({ left: 'Nothing planted.', right: '', dim: true });
        Object.keys(s.grown).forEach(function(id) {
            out.push({ left: 'Grown so far: ' + (c.crops[id] || {}).name, right: s.grown[id] + ' picked', dim: true });
        });
    } else {
        Object.keys(c.spots || {}).forEach(function(id) {
            var sp = c.spots[id];
            if (s.found[id]) out.push({ left: sp.name || id, right: sp.note || (sp.kind === 'rare' ? 'Rare. Comes back slowly.' : 'Comes back after a night.') });
        });
        if (!out.length) out.push({ left: 'No gathering spots found yet.', right: '', dim: true });
    }
    return out;
};

if (MENU_CMD) {
    var _addOriginal = Window_MenuCommand.prototype.addOriginalCommands;
    Window_MenuCommand.prototype.addOriginalCommands = function() {
        _addOriginal.call(this);
        this.addCommand(MENU_CMD, 'hsNotebook', true);
    };
    var _createCmd = Scene_Menu.prototype.createCommandWindow;
    Scene_Menu.prototype.createCommandWindow = function() {
        _createCmd.call(this);
        this._commandWindow.setHandler('hsNotebook', function() { SceneManager.push(Scene_HSNotebook); });
    };
}

[Window_HSInfo, Window_HSCommand, Window_HSRead, Window_HSNote, Window_HSHelp, Window_HSBenchCommand,
 Window_HSPot, Window_HSBenchItems, Window_HSRecipes, Window_HSNoteCats, Window_HSNoteList].forEach(HS.inkStyle);

// Menu scenes: a soft paper wash over the map instead of the stock dark blur.
[Scene_HSBench, Scene_HSNotebook].forEach(function(S) {
    S.prototype.createBackground = function() {
        Scene_MenuBase.prototype.createBackground.call(this);
        var wash = new Sprite(new Bitmap(Graphics.width, Graphics.height));
        wash.bitmap.fillAll('rgba(244,234,210,0.55)');
        this.addChild(wash);
    };
});

HS.windows = { Window_HSInfo: Window_HSInfo, Window_HSCommand: Window_HSCommand, Window_HSRead: Window_HSRead,
               Window_HSNote: Window_HSNote, Window_HSPot: Window_HSPot, Window_HSRecipes: Window_HSRecipes };
window.Scene_HSBench = Scene_HSBench;
window.Scene_HSNotebook = Scene_HSNotebook;
})();
