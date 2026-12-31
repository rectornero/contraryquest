//=============================================================================
// CQ_CharSheet.js  (Contrary Quest, test build)
//=============================================================================
/*:
 * @plugindesc v0.1 TEST. Replaces the Status screen with a character sheet
 * (picture, stat meters with a gear segment, skill cards, gear slots).
 * @author Artache studio
 *
 * @param Replace Status Screen
 * @type boolean
 * @default true
 * @desc true: the menu's Status command opens the character sheet.
 *
 * @param Title Font
 * @type string
 * @default
 * @desc Font family for names and headings (already loaded, e.g. by
 * a font plugin). Empty = GameFont.
 *
 * @param Body Font
 * @type string
 * @default
 * @desc Font family for body text. Empty = GameFont.
 *
 * @param Picture Credit
 * @type string
 * @default Art (C) Yutaro Tsuyuki
 * @desc Small credit line under the character picture. Empty = none.
 *
 * @param Window Skin
 * @type string
 * @default CQ_Window
 * @desc img/system file used by EVERY window instead of MV's stock
 * Window.png (parchment and ink). Empty = keep the game's own skin.
 *
 * @param Equip Opens Sheet
 * @type boolean
 * @default true
 * @desc true: the menu's Equip command opens the sheet's gear page
 * instead of MV's stock Equip screen.
 *
 * @param Deck Size
 * @type number
 * @min 1
 * @max 8
 * @default 4
 * @desc How many skills show as cards on the sheet.
 *
 * @help
 * TEST PLUGIN for the "how far from the default menu" experiment.
 * Put it at the BOTTOM of the plugin list.
 *
 * Actor notetags (all optional):
 *   <CQ Sheet Picture: name>   picture in img/pictures (standing art).
 *                              Without it the sheet uses the SV battler,
 *                              then the face.
 *   <CQ Sheet Title: text>     line under the name (default: class name).
 *   <CQ Sheet Trait: text>     the highlighted line in the picture box.
 *   <CQ Deck: 3,5,8,10>        skill ids shown as the deck (default: the
 *                              first learned skills).
 *
 * Controls: Left/Right or Q/W switch friends, Up/Down move, OK opens,
 * Cancel goes back. Mouse and touch: click anything.
 *
 * Meters: the bar is measured against the class's level-99 value. The
 * striped part is what the current gear adds (gear off vs gear on, so
 * trait rates on gear count too).
 */

var Imported = Imported || {};
Imported.CQ_CharSheet = '0.1.0';

(function() {
'use strict';

if (window.CQ_CharSheetLoaded) return;   // load-once guard
window.CQ_CharSheetLoaded = true;

var P = PluginManager.parameters('CQ_CharSheet');
var CFG = {
    replace: String(P['Replace Status Screen'] || 'true') === 'true',
    titleFont: String(P['Title Font'] || ''),
    bodyFont: String(P['Body Font'] || ''),
    credit: String(P['Picture Credit'] == null ? 'Art (C) Yutaro Tsuyuki' : P['Picture Credit']),
    deckSize: Number(P['Deck Size'] || 4),
    skin: String(P['Window Skin'] == null ? 'CQ_Window' : P['Window Skin']),
    equipToSheet: String(P['Equip Opens Sheet'] || 'true') === 'true'
};

//-----------------------------------------------------------------------------
// Palette: parchment and ink
//-----------------------------------------------------------------------------
var C = {
    bgTop: '#2b2119', bgBottom: '#16110c',
    paper: '#f1e6cc', paperDark: '#e2d2ad', paperEdge: '#c9b285',
    ink: '#3a2a1c', inkSoft: '#6e5a44', inkFaint: '#9c876a',
    gold: '#b8862b', goldLight: '#e0b85a', goldDark: '#8a6218',
    meterBack: '#d6c49b', meterBase: '#3f6f6a', meterBaseLight: '#5e938c',
    gearA: '#d7a73c', gearB: '#a57a1e',
    gain: '#4f8a3c', loss: '#a8432f',
    focus: '#b8862b', hover: 'rgba(184,134,43,0.16)',
    shadow: 'rgba(0,0,0,0.35)'
};

//-----------------------------------------------------------------------------
// Small helpers
//-----------------------------------------------------------------------------
function dirty(b) {
    if (b._setDirty) b._setDirty();
    else if (b._baseTexture && b._baseTexture.update) b._baseTexture.update();
}
function ctxOf(b) { return b.context || b._context; }
function srcOf(b) { return b.canvas || b._canvas || b._image; }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function meta(obj, key) {
    if (!obj || !obj.meta || obj.meta[key] == null || obj.meta[key] === true) return '';
    return String(obj.meta[key]).trim();
}
function stripCodes(s) {
    return String(s || '')
        .replace(/\\[A-Za-z]+\[[^\]]*\]/g, '')
        .replace(/\\[{}$.|!><^]/g, '')
        .replace(/\\\\/g, '\\');
}
function inRect(x, y, r) {
    return r && x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h;
}
function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
}

//-----------------------------------------------------------------------------
// Actor data for the sheet
//-----------------------------------------------------------------------------
var SHEET_PARAMS = [0, 1, 2, 3, 4, 5, 6, 7];

function bareClone(actor) {
    var c = JsonEx.makeDeepCopy(actor);
    var slots = c.equipSlots().length;
    for (var i = 0; i < slots; i++) c.forceChangeEquip(i, null);
    return c;
}
function previewClone(actor, slotId, item) {
    var c = JsonEx.makeDeepCopy(actor);
    c.forceChangeEquip(slotId, item);
    return c;
}
function paramCap(actor, pid) {
    var cls = actor.currentClass();
    var cap = 1;
    if (cls && cls.params && cls.params[pid]) {
        var row = cls.params[pid];
        cap = row[Math.min(99, row.length - 1)] || row[row.length - 1] || 1;
    }
    cap = Math.max(cap, actor.param(pid) * 1.1);
    return Math.max(1, cap);
}
function gearSources(actor, pid) {
    var out = [];
    actor.equips().forEach(function(item) {
        if (item && item.params && item.params[pid]) {
            var v = item.params[pid];
            out.push(item.name + ' ' + (v > 0 ? '+' : '') + v);
        }
    });
    return out;
}
function deckOf(actor) {
    var ids = meta(actor.actor(), 'CQ Deck');
    var list = [];
    if (ids) {
        ids.split(',').forEach(function(s) {
            var sk = $dataSkills[Number(s)];
            if (sk) list.push(sk);
        });
    } else {
        list = actor.skills().filter(function(s) { return s && s.name; });
    }
    return list.slice(0, CFG.deckSize);
}
function skillKind(skill) {
    var t = skill.damage ? skill.damage.type : 0;
    if (t === 3 || t === 4) return 'Recovery';
    if (t === 1 || t === 5) return skill.hitType === 2 ? 'Spell' : 'Strike';
    if (t === 2 || t === 6) return 'Drain';
    return 'Support';
}
function skillCost(actor, skill) {
    var parts = [];
    var mp = actor.skillMpCost(skill), tp = actor.skillTpCost(skill);
    if (mp > 0) parts.push(mp + ' ' + TextManager.mpA);
    if (tp > 0) parts.push(tp + ' ' + TextManager.tpA);
    return parts.join(' · ') || 'free';
}
function skillScope(skill) {
    var s = skill.scope;
    if (s === 1) return 'one foe';
    if (s === 2) return 'all foes';
    if (s >= 3 && s <= 6) return 'random foes';
    if (s === 7 || s === 9) return 'one friend';
    if (s === 8 || s === 10) return 'all friends';
    if (s === 11) return 'self';
    return '';
}

//-----------------------------------------------------------------------------
// Scene_CQSheet
//-----------------------------------------------------------------------------
function Scene_CQSheet() { this.initialize.apply(this, arguments); }
Scene_CQSheet.prototype = Object.create(Scene_MenuBase.prototype);
Scene_CQSheet.prototype.constructor = Scene_CQSheet;
window.Scene_CQSheet = Scene_CQSheet;

Scene_CQSheet.prototype.initialize = function() {
    Scene_MenuBase.prototype.initialize.call(this);
    this._page = Scene_CQSheet._startPage || 'main';   // main | cards | gear
    Scene_CQSheet._startPage = null;
    this._focus = 0;
    this._hover = -1;
    this._gearMode = 'slots';     // slots | items
    this._fromEquip = this._page === 'gear';
    this._slot = 0;
    this._itemIndex = 0;
    this._itemTop = 0;
    this._anim = 1;
    this._needsDraw = true;
    this._hot = [];
};

Scene_CQSheet.prototype.create = function() {
    Scene_MenuBase.prototype.create.call(this);
    this._W = Graphics.boxWidth;
    this._H = Graphics.boxHeight;
    this._canvas = new Sprite(new Bitmap(this._W, this._H));
    this.addChild(this._canvas);
    this._iconSet = ImageManager.loadSystem('IconSet');
    this.loadActorImages();
};

Scene_CQSheet.prototype.createBackground = function() {
    this._backgroundSprite = new Sprite(new Bitmap(Graphics.width, Graphics.height));
    var b = this._backgroundSprite.bitmap;
    b.gradientFillRect(0, 0, b.width, b.height, C.bgTop, C.bgBottom, true);
    var ctx = ctxOf(b);
    var g = ctx.createRadialGradient(b.width / 2, b.height / 2, b.height * 0.2,
        b.width / 2, b.height / 2, b.height * 0.85);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, b.width, b.height);
    dirty(b);
    this.addChild(this._backgroundSprite);
};

Scene_CQSheet.prototype.start = function() {
    Scene_MenuBase.prototype.start.call(this);
    this._anim = 0;
    this._needsDraw = true;
};

Scene_CQSheet.prototype.loadActorImages = function() {
    var self = this;
    var redraw = function() { self._needsDraw = true; };
    this._iconSet.addLoadListener(redraw);
    $gameParty.members().forEach(function(a) {
        ImageManager.loadFace(a.faceName()).addLoadListener(redraw);
        var pic = meta(a.actor(), 'CQ Sheet Picture');
        if (pic) ImageManager.loadPicture(pic).addLoadListener(redraw);
        if (a.battlerName()) ImageManager.loadSvActor(a.battlerName()).addLoadListener(redraw);
    });
};

Scene_CQSheet.prototype.onActorChange = function() {
    Scene_MenuBase.prototype.onActorChange.call(this);
    this._anim = 0;
    this._gearMode = 'slots';
    this._itemIndex = 0;
    this._itemTop = 0;
    if (this._page === 'main') this._focus = Math.min(this._focus, this.focusCount() - 1);
    this._needsDraw = true;
};

Scene_CQSheet.prototype.switchActor = function(dir) {
    if ($gameParty.members().length < 2) return;
    SoundManager.playCursor();
    if (dir > 0) this.nextActor(); else this.previousActor();
};

Scene_CQSheet.prototype.jumpToActor = function(actor) {
    if (actor === this._actor) return;
    SoundManager.playCursor();
    $gameParty.setMenuActor(actor);
    this.updateActor();
    this.onActorChange();
};

//-----------------------------------------------------------------------------
// Layout
//-----------------------------------------------------------------------------
Scene_CQSheet.prototype.layout = function() {
    var W = this._W, H = this._H;
    var m = Math.round(Math.min(W, H) * 0.025);
    var top = Math.round(H * 0.105);
    var bodyH = H - top - m;
    var g = m;
    var leftW = Math.round(W * 0.29);
    var midW = Math.round(W * 0.385);
    var rightW = W - m * 2 - g * 2 - leftW - midW;
    var fs = clamp(Math.round(H / 34), 13, 28);
    return {
        W: W, H: H, m: m, g: g, top: top, fs: fs,
        left: { x: m, y: top, w: leftW, h: bodyH },
        mid: { x: m + leftW + g, y: top, w: midW, h: bodyH },
        right: { x: m + leftW + g + midW + g, y: top, w: rightW, h: bodyH }
    };
};

//-----------------------------------------------------------------------------
// Focus model (keyboard) + hotspots (touch)
//-----------------------------------------------------------------------------
Scene_CQSheet.prototype.focusCount = function() {
    if (this._page === 'main') return deckOf(this._actor).length + 1 + this._actor.equipSlots().length;
    return 0;
};

Scene_CQSheet.prototype.update = function() {
    Scene_MenuBase.prototype.update.call(this);
    if (this._anim < 1) { this._anim = Math.min(1, this._anim + 1 / 14); this._needsDraw = true; }
    this.updateInput();
    if (this._needsDraw) { this._needsDraw = false; this.redraw(); }
};

Scene_CQSheet.prototype.updateInput = function() {
    if (this.isBusy && this.isBusy()) return;
    // Touch
    if (TouchInput.isMoved() || TouchInput.isTriggered()) {
        var h = this.hotAt(TouchInput.x, TouchInput.y);
        if (h !== this._hover) { this._hover = h; this._needsDraw = true; }
    }
    if (TouchInput.isTriggered()) {
        var hit = this.hotAt(TouchInput.x, TouchInput.y);
        if (hit >= 0) { this._hot[hit].fn(); this._needsDraw = true; return; }
    }
    if (TouchInput.isCancelled() || Input.isTriggered('cancel')) { this.onCancel(); return; }
    if (Input.isTriggered('pagedown')) { this.switchActor(1); return; }
    if (Input.isTriggered('pageup')) { this.switchActor(-1); return; }
    if (this._page === 'gear') { this.updateGearInput(); return; }
    if (Input.isRepeated('right')) { this.switchActor(1); return; }
    if (Input.isRepeated('left')) { this.switchActor(-1); return; }
    if (this._page === 'main') {
        var n = this.focusCount();
        if (Input.isRepeated('down')) { this._focus = (this._focus + 1) % n; SoundManager.playCursor(); this._needsDraw = true; }
        if (Input.isRepeated('up')) { this._focus = (this._focus + n - 1) % n; SoundManager.playCursor(); this._needsDraw = true; }
        if (Input.isTriggered('ok')) this.activateFocus();
    }
};

Scene_CQSheet.prototype.hotAt = function(x, y) {
    for (var i = this._hot.length - 1; i >= 0; i--) if (inRect(x, y, this._hot[i].r)) return i;
    return -1;
};

Scene_CQSheet.prototype.addHot = function(r, fn) { this._hot.push({ r: r, fn: fn }); };

Scene_CQSheet.prototype.activateFocus = function() {
    var deck = deckOf(this._actor).length;
    if (this._focus < deck) { this.openCards(); return; }
    if (this._focus === deck) { this.openCards(); return; }
    this.openGear(this._focus - deck - 1);
};

Scene_CQSheet.prototype.openCards = function() {
    SoundManager.playOk();
    this._page = 'cards';
    this._needsDraw = true;
};

Scene_CQSheet.prototype.openGear = function(slot) {
    if (!this._actor.isEquipChangeOk(slot)) { SoundManager.playBuzzer(); return; }
    SoundManager.playOk();
    this._page = 'gear';
    this._slot = slot;
    this._gearMode = 'items';
    this._itemIndex = this.currentItemIndex();
    this._itemTop = 0;
    this._needsDraw = true;
};

Scene_CQSheet.prototype.onCancel = function() {
    SoundManager.playCancel();
    if (this._page === 'gear' && this._gearMode === 'items') { this._gearMode = 'slots'; this._needsDraw = true; return; }
    if (this._page === 'gear' && this._fromEquip) { this.popScene(); return; }
    if (this._page !== 'main') {
        var deck = deckOf(this._actor).length;
        if (this._page === 'gear') this._focus = deck + 1 + this._slot;
        this._page = 'main';
        this._needsDraw = true;
        return;
    }
    this.popScene();
};

//-----------------------------------------------------------------------------
// Gear page logic
//-----------------------------------------------------------------------------
Scene_CQSheet.prototype.slotItems = function(slot) {
    var actor = this._actor;
    var etype = actor.equipSlots()[slot];
    var list = $gameParty.allItems().filter(function(item) {
        return item && actor.canEquip(item) && item.etypeId === etype;
    });
    list.unshift(null);   // "take off"
    return list;
};

Scene_CQSheet.prototype.currentItemIndex = function() {
    var cur = this._actor.equips()[this._slot];
    var list = this.slotItems(this._slot);
    var i = list.indexOf(cur);
    return i < 0 ? 0 : i;
};

Scene_CQSheet.prototype.updateGearInput = function() {
    var slots = this._actor.equipSlots().length;
    if (this._gearMode === 'slots') {
        if (Input.isRepeated('right')) { this.switchActor(1); return; }
        if (Input.isRepeated('left')) { this.switchActor(-1); return; }
        if (Input.isRepeated('down')) { this._slot = (this._slot + 1) % slots; SoundManager.playCursor(); this._needsDraw = true; }
        if (Input.isRepeated('up')) { this._slot = (this._slot + slots - 1) % slots; SoundManager.playCursor(); this._needsDraw = true; }
        if (Input.isTriggered('ok')) this.openGear(this._slot);
    } else {
        var n = this.slotItems(this._slot).length;
        if (Input.isRepeated('down')) { this._itemIndex = (this._itemIndex + 1) % n; SoundManager.playCursor(); this._needsDraw = true; }
        if (Input.isRepeated('up')) { this._itemIndex = (this._itemIndex + n - 1) % n; SoundManager.playCursor(); this._needsDraw = true; }
        if (Input.isTriggered('ok')) this.equipChosen(this._itemIndex);
    }
};

Scene_CQSheet.prototype.equipChosen = function(index) {
    var item = this.slotItems(this._slot)[index];
    var cur = this._actor.equips()[this._slot];
    if (item === null && this._actor.equipSlots()[this._slot] === 1 && cur) {
        // never leave the weapon slot empty by accident in the test: allowed, but warn with a sound
    }
    SoundManager.playEquip();
    this._actor.changeEquip(this._slot, item);
    this._gearMode = 'slots';
    this._anim = 0.4;
    this._needsDraw = true;
};

//-----------------------------------------------------------------------------
// Drawing
//-----------------------------------------------------------------------------
Scene_CQSheet.prototype.font = function(b, size, title, italic) {
    b.fontFace = (title ? CFG.titleFont : CFG.bodyFont) || 'GameFont';
    b.fontSize = Math.round(size);
    b.fontItalic = !!italic;
    b.outlineWidth = 0;
    b.outlineColor = 'rgba(0,0,0,0)';
};

Scene_CQSheet.prototype.text = function(b, s, x, y, w, h, align, color, size, title, italic) {
    this.font(b, size, title, italic);
    b.textColor = color || C.ink;
    b.drawText(s, x, y, w, h, align || 'left');
};

Scene_CQSheet.prototype.panel = function(b, r, opts) {
    opts = opts || {};
    var ctx = ctxOf(b);
    ctx.save();
    ctx.shadowColor = C.shadow;
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 3;
    roundRect(ctx, r.x, r.y, r.w, r.h, opts.radius || 10);
    var g = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
    g.addColorStop(0, opts.top || C.paper);
    g.addColorStop(1, opts.bottom || C.paperDark);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.shadowColor = 'rgba(0,0,0,0)';
    ctx.lineWidth = opts.line || 2;
    ctx.strokeStyle = opts.edge || C.paperEdge;
    ctx.stroke();
    if (opts.inner !== false) {
        roundRect(ctx, r.x + 5, r.y + 5, r.w - 10, r.h - 10, Math.max(2, (opts.radius || 10) - 4));
        ctx.lineWidth = 1;
        ctx.strokeStyle = 'rgba(58,42,28,0.18)';
        ctx.stroke();
    }
    ctx.restore();
    dirty(b);
};

Scene_CQSheet.prototype.box = function(b, r, fill, edge, radius, lw) {
    var ctx = ctxOf(b);
    ctx.save();
    roundRect(ctx, r.x, r.y, r.w, r.h, radius == null ? 6 : radius);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (edge) { ctx.lineWidth = lw || 1.5; ctx.strokeStyle = edge; ctx.stroke(); }
    ctx.restore();
    dirty(b);
};

Scene_CQSheet.prototype.icon = function(b, index, x, y, size) {
    if (!this._iconSet.isReady() || !index) return;
    var pw = Window_Base._iconWidth || 32, ph = Window_Base._iconHeight || 32;
    var sx = index % 16 * pw, sy = Math.floor(index / 16) * ph;
    b.blt(this._iconSet, sx, sy, pw, ph, x, y, size || pw, size || ph);
};

Scene_CQSheet.prototype.wrap = function(b, s, w) {
    var words = String(s).split(/\s+/), lines = [], line = '';
    for (var i = 0; i < words.length; i++) {
        var t = line ? line + ' ' + words[i] : words[i];
        if (b.measureTextWidth(t) > w && line) { lines.push(line); line = words[i]; }
        else line = t;
    }
    if (line) lines.push(line);
    return lines;
};

Scene_CQSheet.prototype.redraw = function() {
    var b = this._canvas.bitmap;
    b.clear();
    this._hot = [];
    var L = this.layout();
    this.drawTopBar(b, L);
    this.drawPicturePanel(b, L, this._page === 'main' ? L.left : L.left);
    if (this._page === 'main') {
        this.drawStatsPanel(b, L, L.mid, null);
        this.drawGearPanel(b, L, L.right);
    } else if (this._page === 'cards') {
        this.drawCardsPage(b, L);
    } else {
        this.drawGearPage(b, L);
    }
};

// --- Top bar: back button, party faces, page title -------------------------
Scene_CQSheet.prototype.drawTopBar = function(b, L) {
    var self = this;
    var r = Math.round(L.top * 0.34);
    var cy = Math.round(L.top * 0.5);
    // back
    var bx = L.m + r;
    var ctx = ctxOf(b);
    ctx.save();
    ctx.beginPath(); ctx.arc(bx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(241,230,204,0.10)'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = C.goldLight; ctx.stroke();
    ctx.restore(); dirty(b);
    this.text(b, '‹', bx - r, cy - r, r * 2, r * 2 - 2, 'center', C.goldLight, r * 1.5, true);
    this.addHot({ x: bx - r, y: cy - r, w: r * 2, h: r * 2 }, function() { self.onCancel(); });
    // faces
    var members = $gameParty.members();
    var fx = bx + r * 2 + L.m;
    members.forEach(function(a, i) {
        var x = fx + i * (r * 2 + Math.round(r * 0.55)) + r;
        var cur = a === self._actor;
        self.drawFaceCircle(b, a, x, cy, cur ? r : Math.round(r * 0.86), cur);
        self.addHot({ x: x - r, y: cy - r, w: r * 2, h: r * 2 }, function() { self.jumpToActor(a); });
    });
    var hintX = fx + members.length * (r * 2 + Math.round(r * 0.55)) + L.m * 0.5;
    var hint = this._page === 'gear' && this._gearMode === 'items' ? 'OK equips · Cancel goes back' : 'Q / W or ← → switch friends';
    this.text(b, hint, hintX, cy - L.fs, L.W * 0.45, L.fs * 2, 'left', C.goldLight, L.fs * 0.8);
    // page tag
    var tag = { main: 'Character sheet', cards: 'Skill cards', gear: 'Change gear' }[this._page];
    this.font(b, L.fs * 0.95, true);
    var tw = b.measureTextWidth(tag) + L.fs * 1.6;
    var tr = { x: L.W - L.m - tw, y: cy - L.fs * 0.95, w: tw, h: L.fs * 1.9 };
    this.box(b, tr, C.goldLight, null, tr.h / 2);
    this.text(b, tag, tr.x, tr.y, tr.w, tr.h, 'center', C.ink, L.fs * 0.95, true);
};

Scene_CQSheet.prototype.drawFaceCircle = function(b, actor, cx, cy, r, current) {
    var face = ImageManager.loadFace(actor.faceName());
    var ctx = ctxOf(b);
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = C.paperDark; ctx.fill();
    if (face.isReady()) {
        ctx.save();
        ctx.clip();
        var fw = Window_Base._faceWidth || 144, fh = Window_Base._faceHeight || 144;
        var sx = actor.faceIndex() % 4 * fw, sy = Math.floor(actor.faceIndex() / 4) * fh;
        ctx.drawImage(srcOf(face), sx, sy, fw, fh, cx - r, cy - r, r * 2, r * 2);
        ctx.restore();
    }
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.lineWidth = current ? 3 : 1.5;
    ctx.strokeStyle = current ? C.goldLight : 'rgba(241,230,204,0.45)';
    ctx.stroke();
    if (!current) { ctx.fillStyle = 'rgba(22,17,12,0.30)'; ctx.fill(); }
    ctx.restore();
    dirty(b);
};

// --- Left: picture ---------------------------------------------------------
Scene_CQSheet.prototype.pictureBitmap = function(actor) {
    var pic = meta(actor.actor(), 'CQ Sheet Picture');
    if (pic) {
        var p = ImageManager.loadPicture(pic);
        if (p.isReady()) return { bmp: p, sx: 0, sy: 0, sw: p.width, sh: p.height, kind: 'picture' };
        return null;
    }
    if (actor.battlerName()) {
        var sv = ImageManager.loadSvActor(actor.battlerName());
        if (sv.isReady()) {
            var fw = sv.width / 9, fh = sv.height / 6;
            return { bmp: sv, sx: 0, sy: 0, sw: fw, sh: fh, kind: 'sv' };
        }
        return null;
    }
    var face = ImageManager.loadFace(actor.faceName());
    if (face.isReady()) {
        var w = Window_Base._faceWidth || 144, h = Window_Base._faceHeight || 144;
        return { bmp: face, sx: actor.faceIndex() % 4 * w, sy: Math.floor(actor.faceIndex() / 4) * h, sw: w, sh: h, kind: 'face' };
    }
    return null;
};

Scene_CQSheet.prototype.drawPicturePanel = function(b, L, r) {
    var a = this._actor;
    this.panel(b, r, { top: '#f4ead2', bottom: '#d9c59a' });
    var ctx = ctxOf(b);
    var inner = { x: r.x + 6, y: r.y + 6, w: r.w - 12, h: r.h - 12 };
    // soft halo behind the figure
    ctx.save();
    roundRect(ctx, inner.x, inner.y, inner.w, inner.h, 6);
    ctx.clip();
    var halo = ctx.createRadialGradient(inner.x + inner.w / 2, inner.y + inner.h * 0.42, 4,
        inner.x + inner.w / 2, inner.y + inner.h * 0.42, inner.h * 0.6);
    halo.addColorStop(0, 'rgba(224,184,90,0.45)');
    halo.addColorStop(1, 'rgba(224,184,90,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(inner.x, inner.y, inner.w, inner.h);
    var pic = this.pictureBitmap(a);
    if (pic) {
        var area = { x: inner.x, y: inner.y, w: inner.w, h: inner.h * 0.80 };
        var scale;
        if (pic.kind === 'picture') scale = Math.min(area.h / pic.sh, area.w * 1.25 / pic.sw);
        else scale = Math.floor(Math.min(area.h * 0.75 / pic.sh, area.w * 0.8 / pic.sw)) || 1;
        var dw = pic.sw * scale, dh = pic.sh * scale;
        var dx = area.x + (area.w - dw) / 2;
        var dy = area.y + area.h - dh + (pic.kind === 'picture' ? inner.h * 0.06 : -inner.h * 0.04);
        ctx.imageSmoothingEnabled = pic.kind === 'picture';
        if (pic.kind !== 'picture') {
            ctx.fillStyle = 'rgba(58,42,28,0.18)';
            ctx.beginPath();
            ctx.ellipse(area.x + area.w / 2, dy + dh - dh * 0.04, dw * 0.33, dh * 0.06, 0, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.drawImage(srcOf(pic.bmp), pic.sx, pic.sy, pic.sw, pic.sh, dx, dy, dw, dh);
        ctx.imageSmoothingEnabled = true;
    }
    // ink fade for the name plate
    var fade = ctx.createLinearGradient(0, inner.y + inner.h * 0.55, 0, inner.y + inner.h);
    fade.addColorStop(0, 'rgba(241,230,204,0)');
    fade.addColorStop(0.55, 'rgba(241,230,204,0.92)');
    fade.addColorStop(1, 'rgba(226,210,173,1)');
    ctx.fillStyle = fade;
    ctx.fillRect(inner.x, inner.y + inner.h * 0.55, inner.w, inner.h * 0.45);
    ctx.restore();
    dirty(b);

    var pad = Math.round(L.fs * 0.9);
    var traitText = stripCodes(meta(a.actor(), 'CQ Sheet Trait'));
    var traitH = traitText ? Math.round(L.fs * 3.3) : 0;
    var bottom = r.y + r.h - pad;
    if (traitText) {
        var tr = { x: r.x + pad, y: bottom - traitH, w: r.w - pad * 2, h: traitH };
        this.box(b, tr, 'rgba(241,230,204,0.85)', C.gold, 6, 1.5);
        this.font(b, L.fs * 0.78);
        var lines = this.wrap(b, traitText, tr.w - pad);
        this.text(b, '✦ Trait', tr.x + pad * 0.6, tr.y + 2, tr.w, L.fs * 1.3, 'left', C.goldDark, L.fs * 0.82, true);
        for (var i = 0; i < Math.min(2, lines.length); i++) {
            this.text(b, lines[i], tr.x + pad * 0.6, tr.y + L.fs * 1.25 + i * L.fs * 0.95, tr.w - pad, L.fs, 'left', C.ink, L.fs * 0.78);
        }
        bottom = tr.y - pad * 0.5;
    }
    var title = stripCodes(meta(a.actor(), 'CQ Sheet Title')) || (a.currentClass() ? a.currentClass().name : '');
    this.text(b, title + '  ·  Lv ' + a.level, r.x + pad, bottom - L.fs * 1.3, r.w - pad * 2, L.fs * 1.3, 'left', C.inkSoft, L.fs * 0.95);
    this.text(b, a.name(), r.x + pad, bottom - L.fs * 3.6, r.w - pad * 2, L.fs * 2.4, 'left', C.ink, L.fs * 2.1, true);
    if (CFG.credit) {
        this.text(b, CFG.credit, r.x + pad, r.y + pad * 0.4, r.w - pad * 2, L.fs * 0.9, 'right', C.inkFaint, L.fs * 0.55);
    }
};

// --- Middle: stats + deck --------------------------------------------------
Scene_CQSheet.prototype.drawStatsPanel = function(b, L, r, preview) {
    var self = this;
    var a = this._actor;
    var bare = bareClone(a);
    this.panel(b, r);
    var pad = Math.round(L.fs * 0.9);
    var x = r.x + pad, w = r.w - pad * 2;
    var y = r.y + pad * 0.7;
    // header + legend
    this.text(b, 'STATS', x, y, w, L.fs * 1.2, 'left', C.goldDark, L.fs * 0.8, true);
    var lgS = L.fs * 0.62;
    this.font(b, lgS);
    var lg2 = preview ? 'change' : 'from gear';
    var lw2 = b.measureTextWidth(lg2), lw1 = b.measureTextWidth(a.name());
    var sw = L.fs * 1.1;
    var lx2 = x + w - lw2;
    this.text(b, lg2, lx2, y, lw2 + 2, L.fs * 1.2, 'left', C.inkSoft, lgS);
    if (preview) {
        this.box(b, { x: lx2 - sw - 4, y: y + L.fs * 0.38, w: sw * 0.5, h: L.fs * 0.45 }, C.gain, null, 2);
        this.box(b, { x: lx2 - sw * 0.5 - 2, y: y + L.fs * 0.38, w: sw * 0.5, h: L.fs * 0.45 }, C.loss, null, 2);
    } else {
        this.stripes(b, { x: lx2 - sw - 4, y: y + L.fs * 0.38, w: sw, h: L.fs * 0.45 });
    }
    var lx1 = lx2 - sw - 12 - lw1;
    this.text(b, a.name(), lx1, y, lw1 + 2, L.fs * 1.2, 'left', C.inkSoft, lgS);
    this.box(b, { x: lx1 - sw - 4, y: y + L.fs * 0.38, w: sw, h: L.fs * 0.45 }, C.meterBase, null, 2);
    y += L.fs * 1.35;

    var deckH = this._page === 'gear' ? 0 : Math.round(r.h * 0.33);
    var rows = SHEET_PARAMS.length + 1;
    var rowH = (r.h - (y - r.y) - deckH - pad * 0.6) / rows;
    var labelW = Math.round(w * 0.24), numW = Math.round(w * 0.2);
    var meterX = x + labelW, meterW = w - labelW - numW;
    var t = this._anim < 1 ? 1 - Math.pow(1 - this._anim, 3) : 1;

    SHEET_PARAMS.forEach(function(pid, i) {
        var ry = y + i * rowH;
        var cur = a.param(pid), base = bare.param(pid);
        var cap = paramCap(a, pid);
        var next = preview ? preview.param(pid) : null;
        self.drawStatRow(b, L, {
            x: x, y: ry, h: rowH, labelW: labelW, meterX: meterX, meterW: meterW, numW: numW,
            label: TextManager.param(pid), cur: cur, base: base, cap: cap, next: next, t: t,
            hint: preview ? '' : self.statHint(a, pid, cur, base)
        });
    });
    // crit row (x-param 2), shown in %
    var ry = y + SHEET_PARAMS.length * rowH;
    var cri = Math.round(a.xparam(2) * 100), criBase = Math.round(bare.xparam(2) * 100);
    var criNext = preview ? Math.round(preview.xparam(2) * 100) : null;
    this.drawStatRow(b, L, {
        x: x, y: ry, h: rowH, labelW: labelW, meterX: meterX, meterW: meterW, numW: numW,
        label: 'Crit', cur: cri, base: criBase, cap: Math.max(50, cri * 1.2), next: criNext, t: t, pct: true,
        hint: preview ? '' : (cri > criBase ? 'gear adds ' + (cri - criBase) + '%' : 'chance of a critical hit')
    });

    if (deckH > 0) this.drawDeck(b, L, { x: x, y: r.y + r.h - deckH - pad * 0.3, w: w, h: deckH });
};

Scene_CQSheet.prototype.statHint = function(a, pid, cur, base) {
    var src = gearSources(a, pid);
    if (src.length) return src.join(' · ');
    if (cur !== base) return 'gear ' + (cur > base ? '+' : '') + (cur - base);
    return '';
};

Scene_CQSheet.prototype.stripes = function(b, r) {
    var ctx = ctxOf(b);
    ctx.save();
    ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
    ctx.fillStyle = C.gearA; ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.strokeStyle = C.gearB; ctx.lineWidth = Math.max(2, r.h * 0.28);
    for (var sx = r.x - r.h * 2; sx < r.x + r.w + r.h; sx += r.h * 0.9) {
        ctx.beginPath(); ctx.moveTo(sx, r.y + r.h); ctx.lineTo(sx + r.h, r.y); ctx.stroke();
    }
    ctx.restore();
    dirty(b);
};

Scene_CQSheet.prototype.drawStatRow = function(b, L, o) {
    var hasHint = !!o.hint;
    var lineH = o.h * (hasHint ? 0.62 : 0.9);
    var my = o.y + (lineH - Math.max(6, lineH * 0.42)) / 2 + 1;
    var mh = Math.max(6, Math.round(lineH * 0.42));
    this.text(b, o.label, o.x, o.y, o.labelW - 6, lineH, 'left', C.ink, L.fs * 0.92, true);
    // meter track
    var tr = { x: o.meterX, y: my, w: o.meterW, h: mh };
    this.box(b, tr, C.meterBack, 'rgba(58,42,28,0.25)', mh / 2, 1);
    var ctx = ctxOf(b);
    ctx.save();
    roundRect(ctx, tr.x, tr.y, tr.w, tr.h, mh / 2);
    ctx.clip();
    var baseW = Math.round(tr.w * clamp(Math.min(o.base, o.cur) / o.cap, 0, 1) * o.t);
    var curW = Math.round(tr.w * clamp(o.cur / o.cap, 0, 1) * o.t);
    var g = ctx.createLinearGradient(0, tr.y, 0, tr.y + tr.h);
    g.addColorStop(0, C.meterBaseLight); g.addColorStop(1, C.meterBase);
    ctx.fillStyle = g;
    ctx.fillRect(tr.x, tr.y, baseW, tr.h);
    // segment ticks every 10% to echo the Starchasers blocks
    ctx.fillStyle = 'rgba(241,230,204,0.35)';
    for (var k = 1; k < 10; k++) ctx.fillRect(tr.x + Math.round(tr.w * k / 10), tr.y, 1, tr.h);
    ctx.restore();
    dirty(b);
    if (curW > baseW) this.stripes(b, { x: tr.x + baseW, y: tr.y, w: curW - baseW, h: tr.h });
    if (o.next != null && o.next !== o.cur) {
        var nW = Math.round(tr.w * clamp(o.next / o.cap, 0, 1));
        if (nW > curW) this.box(b, { x: tr.x + curW, y: tr.y, w: nW - curW, h: tr.h }, 'rgba(79,138,60,0.75)', null, 0);
        else this.hatch(b, { x: tr.x + nW, y: tr.y, w: curW - nW, h: tr.h });
    }
    // numbers
    var suf = o.pct ? '%' : '';
    var nx = o.meterX + o.meterW + 6, nw = o.numW - 6;
    if (o.next != null && o.next !== o.cur) {
        var d = o.next - o.cur;
        this.text(b, o.next + suf, nx, o.y, nw * 0.58, lineH, 'right', C.ink, L.fs * 0.95, true);
        this.text(b, (d > 0 ? '+' : '') + d, nx + nw * 0.6, o.y, nw * 0.4, lineH, 'left', d > 0 ? C.gain : C.loss, L.fs * 0.72, true);
    } else {
        var gear = o.cur - o.base;
        this.text(b, o.cur + suf, nx, o.y, nw * 0.58, lineH, 'right', C.ink, L.fs * 0.95, true);
        if (gear) this.text(b, (gear > 0 ? '+' : '') + gear + suf, nx + nw * 0.6, o.y, nw * 0.4, lineH, 'left', gear > 0 ? C.goldDark : C.loss, L.fs * 0.68, true);
    }
    if (hasHint) {
        this.text(b, o.hint, o.meterX, o.y + lineH * 0.82, o.meterW + o.numW, o.h - lineH * 0.82, 'left', C.inkFaint, L.fs * 0.6);
    }
};

Scene_CQSheet.prototype.hatch = function(b, r) {
    var ctx = ctxOf(b);
    ctx.save();
    ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
    ctx.fillStyle = 'rgba(168,67,47,0.25)'; ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.strokeStyle = C.loss; ctx.lineWidth = 1.5;
    for (var sx = r.x - r.h * 2; sx < r.x + r.w + r.h; sx += 4) {
        ctx.beginPath(); ctx.moveTo(sx, r.y); ctx.lineTo(sx + r.h, r.y + r.h); ctx.stroke();
    }
    ctx.restore();
    dirty(b);
};

Scene_CQSheet.prototype.drawDeck = function(b, L, r) {
    var self = this;
    var a = this._actor;
    var deck = deckOf(a);
    var headH = L.fs * 1.4;
    this.text(b, 'SKILLS', r.x, r.y, r.w, headH, 'left', C.goldDark, L.fs * 0.8, true);
    var openR = { x: r.x + r.w * 0.5, y: r.y, w: r.w * 0.5, h: headH };
    var openIdx = deck.length;
    var openFocus = this._page === 'main' && this._focus === openIdx;
    if (openFocus) this.box(b, openR, C.hover, C.focus, 5, 1.5);
    this.text(b, 'Open the cards ›', openR.x, openR.y, openR.w - 4, openR.h, 'right', C.goldDark, L.fs * 0.82, true);
    this.addHot(openR, function() { self._focus = openIdx; self.openCards(); });
    var gap = Math.round(L.fs * 0.5);
    var cw = (r.w - gap) / 2, ch = (r.h - headH - gap * 1.5) / 2;
    for (var i = 0; i < CFG.deckSize && i < 4; i++) {
        var cx = r.x + (i % 2) * (cw + gap), cy = r.y + headH + gap * 0.5 + Math.floor(i / 2) * (ch + gap);
        var cr = { x: cx, y: cy, w: cw, h: ch };
        var sk = deck[i];
        var foc = this._page === 'main' && this._focus === i;
        this.box(b, cr, foc ? '#fbf3df' : 'rgba(255,250,236,0.55)', foc ? C.focus : C.paperEdge, 6, foc ? 2.5 : 1.2);
        if (!sk) {
            this.text(b, '— empty —', cr.x, cr.y, cr.w, cr.h, 'center', C.inkFaint, L.fs * 0.75, false, true);
            continue;
        }
        var is = Math.min(Math.round(ch - gap * 1.2), 32);
        this.box(b, { x: cx + gap * 0.6, y: cy + (ch - is) / 2 - 2, w: is + 4, h: is + 4 }, C.paperDark, C.paperEdge, 4, 1);
        this.icon(b, sk.iconIndex, cx + gap * 0.6 + 2, cy + (ch - is) / 2, is);
        var tx = cx + gap * 1.2 + is + 4, tw = cw - (tx - cx) - gap * 0.5;
        this.text(b, sk.name, tx, cy + ch * 0.1, tw, ch * 0.45, 'left', C.ink, L.fs * 0.85, true);
        this.text(b, skillKind(sk) + ' · ' + skillCost(a, sk), tx, cy + ch * 0.52, tw, ch * 0.38, 'left', C.inkSoft, L.fs * 0.64);
        (function(idx) { self.addHot(cr, function() { self._focus = idx; self.openCards(); }); })(i);
    }
};

// --- Right: gear -----------------------------------------------------------
Scene_CQSheet.prototype.drawGearPanel = function(b, L, r) {
    var self = this;
    var a = this._actor;
    this.panel(b, r);
    var pad = Math.round(L.fs * 0.9);
    var x = r.x + pad, w = r.w - pad * 2, y = r.y + pad * 0.7;
    this.text(b, 'GEAR', x, y, w, L.fs * 1.2, 'left', C.goldDark, L.fs * 0.8, true);
    y += L.fs * 1.4;
    var slots = a.equipSlots();
    var equips = a.equips();
    var profileH = Math.round(r.h * 0.2);
    var slotH = Math.min(L.fs * 3.4, (r.h - (y - r.y) - profileH - pad) / Math.max(1, slots.length) - 4);
    var deck = deckOf(a).length;
    slots.forEach(function(etype, i) {
        var sr = { x: x, y: y + i * (slotH + 4), w: w, h: slotH };
        var foc = self._page === 'main' && self._focus === deck + 1 + i;
        self.drawSlot(b, L, sr, a, i, etype, equips[i], foc);
        self.addHot(sr, function() { self._focus = deck + 1 + i; self.openGear(i); });
    });
    // profile box
    var pr = { x: x, y: r.y + r.h - profileH - pad * 0.6, w: w, h: profileH };
    this.box(b, pr, 'rgba(255,250,236,0.35)', C.paperEdge, 6, 1.2);
    var prof = stripCodes(a.profile()).replace(/\n/g, ' ');
    this.text(b, 'About', pr.x + pad * 0.6, pr.y + 2, pr.w, L.fs * 1.3, 'left', C.goldDark, L.fs * 0.78, true);
    this.font(b, L.fs * 0.7);
    var lines = this.wrap(b, prof || '…', pr.w - pad * 1.2);
    var maxLines = Math.max(1, Math.floor((pr.h - L.fs * 1.5) / (L.fs * 0.86)));
    for (var k = 0; k < Math.min(maxLines, lines.length); k++) {
        this.text(b, lines[k], pr.x + pad * 0.6, pr.y + L.fs * 1.3 + k * L.fs * 0.86, pr.w - pad * 1.2, L.fs * 0.9, 'left', C.ink, L.fs * 0.7);
    }
};

Scene_CQSheet.prototype.drawSlot = function(b, L, sr, a, i, etype, item, focused, compact) {
    var pad = Math.round(L.fs * 0.6);
    this.box(b, sr, focused ? '#fbf3df' : 'rgba(255,250,236,0.55)', focused ? C.focus : C.paperEdge, 7, focused ? 2.5 : 1.2);
    var is = Math.round(Math.min(sr.h - pad * 1.4, 40));
    var ix = sr.x + pad, iy = sr.y + (sr.h - is) / 2;
    this.box(b, { x: ix - 2, y: iy - 2, w: is + 4, h: is + 4 }, C.goldLight, C.goldDark, 5, 1);
    if (item) this.icon(b, item.iconIndex, ix, iy, is);
    var tx = ix + is + pad, btnW = compact ? 0 : Math.round(L.fs * 4.2);
    var tw = sr.w - (tx - sr.x) - btnW - pad;
    this.text(b, ($dataSystem.equipTypes[etype] || '').toUpperCase(), tx, sr.y + sr.h * 0.06, tw, sr.h * 0.3, 'left', C.inkSoft, L.fs * 0.55, true);
    this.text(b, item ? item.name : '— empty —', tx, sr.y + sr.h * 0.28, tw, sr.h * 0.38, 'left', item ? C.ink : C.inkFaint, L.fs * 0.88, true, !item);
    if (item) {
        var bits = [];
        for (var p = 0; p < 8; p++) if (item.params[p]) bits.push(TextManager.param(p) + ' ' + (item.params[p] > 0 ? '+' : '') + item.params[p]);
        this.text(b, bits.slice(0, 3).join(' · '), tx, sr.y + sr.h * 0.64, tw, sr.h * 0.3, 'left', C.goldDark, L.fs * 0.6);
    }
    if (!compact) {
        var br = { x: sr.x + sr.w - btnW - pad * 0.6, y: sr.y + (sr.h - L.fs * 1.7) / 2, w: btnW, h: L.fs * 1.7 };
        var ok = a.isEquipChangeOk(i);
        this.box(b, br, ok ? 'rgba(241,230,204,0.6)' : 'rgba(0,0,0,0.05)', ok ? C.goldDark : C.inkFaint, br.h / 2, 1.5);
        this.text(b, ok ? 'Change ›' : 'Locked', br.x, br.y, br.w, br.h, 'center', ok ? C.goldDark : C.inkFaint, L.fs * 0.7, true);
    }
};

// --- Cards page -----------------------------------------------------------
Scene_CQSheet.prototype.drawCardsPage = function(b, L) {
    var self = this;
    var a = this._actor;
    var r = { x: L.mid.x, y: L.mid.y, w: L.mid.w + L.g + L.right.w, h: L.mid.h };
    this.panel(b, r);
    var pad = Math.round(L.fs * 0.9);
    this.text(b, 'SKILL CARDS', r.x + pad, r.y + pad * 0.7, r.w, L.fs * 1.2, 'left', C.goldDark, L.fs * 0.8, true);
    var backR = { x: r.x + r.w - pad - L.fs * 6, y: r.y + pad * 0.5, w: L.fs * 6, h: L.fs * 1.5 };
    this.box(b, backR, 'rgba(241,230,204,0.6)', C.goldDark, backR.h / 2, 1.5);
    this.text(b, '‹ Back', backR.x, backR.y, backR.w, backR.h, 'center', C.goldDark, L.fs * 0.75, true);
    this.addHot(backR, function() { self.onCancel(); });
    var deck = deckOf(a);
    var n = Math.max(1, Math.min(4, deck.length || 4));
    var gap = pad;
    var top = r.y + pad * 0.7 + L.fs * 2;
    var cw = (r.w - pad * 2 - gap * (n - 1)) / n;
    var ch = r.h - (top - r.y) - pad;
    for (var i = 0; i < n; i++) {
        var cr = { x: r.x + pad + i * (cw + gap), y: top, w: cw, h: ch };
        this.drawBigCard(b, L, cr, a, deck[i], i);
    }
};

Scene_CQSheet.prototype.drawBigCard = function(b, L, cr, a, sk, i) {
    var ctx = ctxOf(b);
    ctx.save();
    ctx.shadowColor = C.shadow; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3;
    roundRect(ctx, cr.x, cr.y, cr.w, cr.h, 10);
    var g = ctx.createLinearGradient(0, cr.y, 0, cr.y + cr.h);
    g.addColorStop(0, '#fbf4e2'); g.addColorStop(1, '#eadbb6');
    ctx.fillStyle = g; ctx.fill();
    ctx.shadowColor = 'rgba(0,0,0,0)';
    ctx.lineWidth = 3; ctx.strokeStyle = C.gold; ctx.stroke();
    roundRect(ctx, cr.x + 6, cr.y + 6, cr.w - 12, cr.h - 12, 6);
    ctx.lineWidth = 1; ctx.strokeStyle = C.goldDark; ctx.stroke();
    ctx.restore(); dirty(b);
    var pad = Math.round(L.fs * 0.8);
    if (!sk) { this.text(b, 'empty slot', cr.x, cr.y, cr.w, cr.h, 'center', C.inkFaint, L.fs * 0.8, false, true); return; }
    // art slot: big icon on a coloured plate (real card art can replace it later)
    var art = { x: cr.x + pad, y: cr.y + pad * 2.4, w: cr.w - pad * 2, h: Math.round(cr.h * 0.36) };
    var kind = skillKind(sk);
    var plate = { Strike: '#a8432f', Spell: '#4a5f9a', Recovery: '#4f8a3c', Drain: '#6b3f7a', Support: '#8a6218' }[kind];
    ctx.save();
    roundRect(ctx, art.x, art.y, art.w, art.h, 6);
    var pg = ctx.createRadialGradient(art.x + art.w / 2, art.y + art.h / 2, 4, art.x + art.w / 2, art.y + art.h / 2, art.w * 0.7);
    pg.addColorStop(0, 'rgba(255,240,200,0.9)'); pg.addColorStop(1, plate);
    ctx.fillStyle = pg; ctx.fill();
    ctx.restore(); dirty(b);
    var is = Math.min(art.h * 0.7, art.w * 0.6);
    var oldSmooth = ctxOf(b).imageSmoothingEnabled;
    ctxOf(b).imageSmoothingEnabled = false;
    this.icon(b, sk.iconIndex, art.x + (art.w - is) / 2, art.y + (art.h - is) / 2, is);
    ctxOf(b).imageSmoothingEnabled = oldSmooth;
    this.text(b, 'Lv ' + a.level, cr.x + pad, cr.y + pad * 0.6, cr.w - pad * 2, L.fs * 1.3, 'right', C.inkSoft, L.fs * 0.62);
    this.text(b, kind.toUpperCase(), cr.x + pad, cr.y + pad * 0.6, cr.w - pad * 2, L.fs * 1.3, 'left', plate, L.fs * 0.62, true);
    var y = art.y + art.h + pad * 0.5;
    this.font(b, L.fs * 1.0, true);
    var nameLines = this.wrap(b, sk.name, cr.w - pad * 2);
    for (var k = 0; k < Math.min(2, nameLines.length); k++) {
        this.text(b, nameLines[k], cr.x + pad, y, cr.w - pad * 2, L.fs * 1.3, 'center', C.ink, L.fs * 1.0, true);
        y += L.fs * 1.2;
    }
    var meta1 = skillCost(a, sk) + (skillScope(sk) ? ' · ' + skillScope(sk) : '');
    this.text(b, meta1, cr.x + pad, y, cr.w - pad * 2, L.fs * 1.1, 'center', C.goldDark, L.fs * 0.66, true);
    y += L.fs * 1.4;
    ctx = ctxOf(b);
    ctx.fillStyle = C.paperEdge; ctx.fillRect(cr.x + pad * 2, y - L.fs * 0.3, cr.w - pad * 4, 1); dirty(b);
    this.font(b, L.fs * 0.68);
    var lines = this.wrap(b, stripCodes(sk.description).replace(/\n/g, ' '), cr.w - pad * 2);
    var maxL = Math.floor((cr.y + cr.h - pad - y) / (L.fs * 0.85));
    for (var j = 0; j < Math.min(maxL, lines.length); j++) {
        this.text(b, lines[j], cr.x + pad, y + j * L.fs * 0.85, cr.w - pad * 2, L.fs * 0.9, 'center', C.ink, L.fs * 0.68);
    }
};

// --- Gear page ------------------------------------------------------------
Scene_CQSheet.prototype.drawGearPage = function(b, L) {
    var self = this;
    var a = this._actor;
    var list = this.slotItems(this._slot);
    var preview = null;
    if (this._gearMode === 'items') {
        var it = list[this._itemIndex];
        if (it !== a.equips()[this._slot]) preview = previewClone(a, this._slot, it);
    }
    this.drawStatsPanel(b, L, L.mid, preview);
    var r = L.right;
    this.panel(b, r);
    var pad = Math.round(L.fs * 0.9);
    var x = r.x + pad, w = r.w - pad * 2, y = r.y + pad * 0.7;
    this.text(b, this._gearMode === 'items' ? 'PICK A PIECE' : 'SLOTS', x, y, w, L.fs * 1.2, 'left', C.goldDark, L.fs * 0.8, true);
    y += L.fs * 1.4;
    var slots = a.equipSlots(), equips = a.equips();
    if (this._gearMode === 'slots') {
        var slotH = Math.min(L.fs * 3.0, (r.h - (y - r.y) - pad) / slots.length - 4);
        slots.forEach(function(etype, i) {
            var sr = { x: x, y: y + i * (slotH + 4), w: w, h: slotH };
            self.drawSlot(b, L, sr, a, i, etype, equips[i], i === self._slot);
            self.addHot(sr, function() { self._slot = i; self.openGear(i); });
        });
        return;
    }
    // current slot (compact) + item list
    var csr = { x: x, y: y, w: w, h: L.fs * 2.8 };
    this.drawSlot(b, L, csr, a, this._slot, slots[this._slot], equips[this._slot], false, true);
    this.addHot(csr, function() { SoundManager.playCancel(); self._gearMode = 'slots'; });
    y += csr.h + pad * 0.6;
    var rowH = Math.round(L.fs * 1.9);
    var visible = Math.max(1, Math.floor((r.y + r.h - pad - y) / rowH));
    if (this._itemIndex < this._itemTop) this._itemTop = this._itemIndex;
    if (this._itemIndex >= this._itemTop + visible) this._itemTop = this._itemIndex - visible + 1;
    for (var k = 0; k < visible && this._itemTop + k < list.length; k++) {
        var idx = this._itemTop + k;
        var item = list[idx];
        var rr = { x: x, y: y + k * rowH, w: w, h: rowH - 3 };
        var foc = idx === this._itemIndex;
        var worn = item === equips[this._slot];
        this.box(b, rr, foc ? '#fbf3df' : 'rgba(255,250,236,0.4)', foc ? C.focus : 'rgba(201,178,133,0.6)', 5, foc ? 2 : 1);
        var is = Math.round(rr.h - 8);
        if (item) this.icon(b, item.iconIndex, rr.x + 6, rr.y + 4, is);
        var label = item ? item.name : 'Take it off';
        var cnt = item ? $gameParty.numItems(item) : 0;
        this.text(b, label + (worn ? '  (worn)' : ''), rr.x + is + 14, rr.y, rr.w - is - 60, rr.h, 'left', item ? C.ink : C.inkSoft, L.fs * 0.78, true, !item);
        if (item) this.text(b, '×' + cnt, rr.x, rr.y, rr.w - 8, rr.h, 'right', C.inkSoft, L.fs * 0.66);
        (function(ii) {
            self.addHot(rr, function() {
                if (self._itemIndex === ii) self.equipChosen(ii);
                else { SoundManager.playCursor(); self._itemIndex = ii; }
            });
        })(idx);
    }
};

//-----------------------------------------------------------------------------
// Hook into the menu
//-----------------------------------------------------------------------------
if (CFG.replace || CFG.equipToSheet) {
    // Open straight from the command list: the sheet has its own friend row,
    // so MV's stock actor picker never shows.
    var _Scene_Menu_commandPersonal = Scene_Menu.prototype.commandPersonal;
    Scene_Menu.prototype.commandPersonal = function() {
        var sym = this._commandWindow.currentSymbol();
        if ((sym === 'status' && CFG.replace) || (sym === 'equip' && CFG.equipToSheet)) {
            Scene_CQSheet._startPage = sym === 'equip' ? 'gear' : 'main';
            SceneManager.push(Scene_CQSheet);
            return;
        }
        _Scene_Menu_commandPersonal.call(this);
    };
}

//-----------------------------------------------------------------------------
// Our skin on every remaining MV window (no stock look anywhere)
//-----------------------------------------------------------------------------
if (CFG.skin) {
    Window_Base.prototype.loadWindowskin = function() {
        this.windowskin = ImageManager.loadSystem(CFG.skin);
    };
    Window_Base.prototype.updateTone = function() {
        this.setTone(0, 0, 0);           // the paper keeps its own colour
    };
    Window_Base.prototype.standardBackOpacity = function() { return 255; };
    if (CFG.bodyFont) {
        Window_Base.prototype.standardFontFace = function() { return CFG.bodyFont; };
    }
    var _Window_Base_resetFontSettings = Window_Base.prototype.resetFontSettings;
    Window_Base.prototype.resetFontSettings = function() {
        _Window_Base_resetFontSettings.call(this);
        this.contents.outlineColor = 'rgba(0,0,0,0)';   // ink on paper, no outline
    };
    Window_Base.prototype.dimColor1 = function() { return 'rgba(241, 230, 204, 0.92)'; };
    Window_Base.prototype.dimColor2 = function() { return 'rgba(241, 230, 204, 0)'; };
}

})();
