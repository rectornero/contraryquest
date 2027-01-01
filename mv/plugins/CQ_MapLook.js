//=============================================================================
// CQ_MapLook.js
// Contrary Quest: our own look for characters on the map (no stock RPG Maker feel)
//=============================================================================
/*:
 * @plugindesc v0.1 Map look: soft shadows, breathing, light and colour grade,
 * lantern glow, our own speech balloons, taller sprites (body stretch).
 * @author Contrary Quest studio
 *
 * @param Shadows
 * @type boolean
 * @default true
 *
 * @param Shadow opacity
 * @desc 0-255
 * @type number
 * @default 90
 *
 * @param Shadow size
 * @desc Width and height in pixels, "w,h"
 * @default 30,10
 *
 * @param Breathing
 * @desc Idle characters rise by this many pixels, then settle. 0 turns it off.
 * @type number
 * @default 1
 *
 * @param Breathing period
 * @desc Frames for one breath (60 = one second)
 * @type number
 * @default 150
 *
 * @param Grade
 * @desc Colour grade when the map says nothing: none, morning, day, evening, night, lamplight
 * @default day
 *
 * @param Grade variable
 * @desc If not 0, this game variable (the game clock) picks the grade. See "Grade map".
 * @type variable
 * @default 0
 *
 * @param Grade map
 * @desc Clock values to grades, "from-to=grade" or "value=grade", one per line.
 * Empty: 1 morning, 2 day, 3 evening, 4 night. A text value such as "Morning" is read as the grade name.
 * @type note
 * @default ""
 *
 * @param Grade strength
 * @desc 0-100. Lower it when another plugin already tints the screen for time of day (for example CQ_Core), so the two don't stack.
 * @type number
 * @default 100
 *
 * @param Vignette
 * @desc Darkening at the screen edges, 0-100 (grows at evening and night)
 * @type number
 * @default 28
 *
 * @param Lights
 * @desc Glow for events tagged <light: radius [#colour] [yOffset]>
 * @type boolean
 * @default true
 *
 * @param Light sheets
 * @desc Character sheets that always glow, "name=radius [#colour] [yOffset]", one per line
 * @type note
 * @default "!Flame=72 #ffb45a\n!fsm_Flame01=64 #ffb45a\n!fsm_Flame02=64 #ffb45a"
 *
 * @param Own balloons
 * @desc Draw our own paper-and-ink balloons instead of img/system/Balloon.png
 * @type boolean
 * @default true
 *
 * @param Tall actors
 * @desc Actor names whose walk sprite is stretched (body: head kept, torso and legs longer), "Name=extra px"
 * @type note
 * @default ""
 *
 * @param Tall sheets
 * @desc Sheet cells stretched the same way, "SheetName:index=extra px", one per line
 * @type note
 * @default ""
 *
 * @param Head rows
 * @desc Rows from the top of a 48 px cell kept as they are (the head). Scaled for other cell sizes.
 * @type number
 * @default 31
 *
 * @help
 * ============================================================================
 * What it does
 * ============================================================================
 * Everything is drawn by this plugin; no files are needed.
 *
 * - Shadows: a soft oval under every walking character (not under objects,
 *   sheets starting with "!", tiles, vehicles, or "below characters" events).
 *   Put <no shadow> in an event's note or a page comment to skip one.
 * - Breathing: characters standing still rise by one pixel and settle.
 * - Grade: a colour grade over the map, with a vignette. Map note
 *   <look: evening> sets one map. Plugin command: MapLook grade night
 * - Lights: <light: 96> or <light: 96 #ffc070 -24> in an event note or page
 *   comment gives it a warm glow, stronger at evening and night.
 * - Balloons: our own balloons for the Show Balloon Icon command (same ids).
 * - Tall sprites: listed actors and sheet cells get a taller body. The top
 *   "Head rows" stay as drawn; the rows under them are stretched.
 *
 * Plugin commands
 *   MapLook on | off          everything on or off (for before/after captures)
 *   MapLook grade <name>      none, morning, day, evening, night, lamplight
 *   MapLook shadows on|off
 *   MapLook tall on|off       taller sprites on or off
 *
 * Script: CQ.MapLook.set({ grade: 'evening' }), CQ.MapLook.state()
 */

var CQ = CQ || {};
CQ.MapLook = CQ.MapLook || {};

(function(ML) {
    'use strict';

    var P = PluginManager.parameters('CQ_MapLook');
    function bool(v, d) { return v === undefined || v === '' ? d : String(v) === 'true'; }
    function num(v, d) { var n = Number(v); return v === undefined || v === '' || isNaN(n) ? d : n; }
    function note(v) {
        if (!v) return '';
        try { return JSON.parse(v); } catch (e) { return String(v); }
    }

    var size = String(P['Shadow size'] || '30,10').split(',');
    ML.cfg = {
        enabled: true,
        shadows: bool(P['Shadows'], true),
        shadowOpacity: num(P['Shadow opacity'], 90),
        shadowW: num(size[0], 30),
        shadowH: num(size[1], 10),
        breath: num(P['Breathing'], 1),
        breathPeriod: Math.max(30, num(P['Breathing period'], 150)),
        grade: String(P['Grade'] || 'day').trim().toLowerCase(),
        gradeVariable: num(P['Grade variable'], 0),
        gradeStrength: Math.max(0, Math.min(100, num(P['Grade strength'], 100))) / 100,
        vignette: num(P['Vignette'], 28),
        lights: bool(P['Lights'], true),
        balloons: bool(P['Own balloons'], true),
        tall: true,
        headRows: num(P['Head rows'], 31)
    };

    //-------------------------------------------------------------------------
    // Parsing helpers
    //-------------------------------------------------------------------------
    function lines(text) {
        return String(text || '').split(/\r?\n/).map(function(s) { return s.trim(); }).filter(Boolean);
    }
    ML.parseLight = function(text) {
        var m = /<light:\s*(\d+)\s*(#[0-9a-fA-F]{6})?\s*(-?\d+)?\s*>/i.exec(text || '');
        if (!m) return null;
        return { radius: Number(m[1]), color: m[2] || '#ffc070', dy: m[3] ? Number(m[3]) : -24 };
    };
    ML.lightSheets = {};
    lines(note(P['Light sheets'])).forEach(function(l) {
        var m = /^(.+?)\s*=\s*(\d+)\s*(#[0-9a-fA-F]{6})?\s*(-?\d+)?/.exec(l);
        if (m) ML.lightSheets[m[1]] = { radius: Number(m[2]), color: m[3] || '#ffb45a', dy: m[4] ? Number(m[4]) : -24 };
    });
    ML.tallActors = {};
    lines(note(P['Tall actors'])).forEach(function(l) {
        var m = /^(.+?)\s*(?:=\s*(\d+))?$/.exec(l);
        if (m) ML.tallActors[m[1].toLowerCase()] = m[2] ? Number(m[2]) : 11;
    });
    ML.tallSheets = {};
    lines(note(P['Tall sheets'])).forEach(function(l) {
        var m = /^(.+?):(\d+)\s*(?:=\s*(\d+))?$/.exec(l);
        if (m) ML.tallSheets[m[1] + ':' + m[2]] = m[3] ? Number(m[3]) : 11;
    });

    // Comments on the current page of an event, joined.
    function pageComments(event) {
        var page = event.page && event.page();
        if (!page || !page.list) return '';
        var out = [];
        for (var i = 0; i < page.list.length; i++) {
            var c = page.list[i];
            if (c.code === 108 || c.code === 408) out.push(c.parameters[0]);
        }
        return out.join('\n');
    }
    function eventText(character) {
        if (!(character instanceof Game_Event) || !character.event()) return '';
        return (character.event().note || '') + '\n' + pageComments(character);
    }

    //-------------------------------------------------------------------------
    // Colour grades: matrix = channel gain and lift on top of a saturation
    //-------------------------------------------------------------------------
    ML.GRADES = {
        none:    { sat: 1.00, gain: [1.00, 1.00, 1.00], lift: [0, 0, 0],       vig: 0.0, light: 0.0 },
        morning: { sat: 0.90, gain: [1.04, 1.01, 0.95], lift: [6, 4, 0],       vig: 0.8, light: 0.30 },
        day:     { sat: 0.92, gain: [1.03, 1.00, 0.94], lift: [3, 1, -2],      vig: 1.0, light: 0.25 },
        evening: { sat: 0.86, gain: [1.06, 0.94, 0.84], lift: [6, 0, -4],      vig: 1.5, light: 0.75 },
        night:   { sat: 0.62, gain: [0.62, 0.68, 0.88], lift: [-2, 2, 10],     vig: 2.0, light: 1.00 },
        // no colour change and no vignette, full lamp glow: for games whose own plugin already darkens the night
        lamplight: { sat: 1.00, gain: [1.00, 1.00, 1.00], lift: [0, 0, 0],     vig: 0.0, light: 1.00 }
    };
    var GRADE_BY_VAR = [null, 'morning', 'day', 'evening', 'night'];
    // "6-10=morning" / "4=night" lines (or comma separated) from the Grade map parameter.
    ML.parseGradeMap = function(text) {
        var out = [];
        String(text || '').split(/[\r\n,]+/).forEach(function(part) {
            var m = /^\s*(-?\d+)\s*(?:-\s*(-?\d+))?\s*=\s*(\w+)\s*$/.exec(part);
            if (m && ML.GRADES[m[3].toLowerCase()]) {
                out.push({ from: Number(m[1]), to: m[2] !== undefined ? Number(m[2]) : Number(m[1]), grade: m[3].toLowerCase() });
            }
        });
        return out;
    };
    ML.gradeMap = ML.parseGradeMap(note(P['Grade map']));
    // Grade for one clock value, or null when the value names none.
    ML.gradeForClock = function(v) {
        if (typeof v === 'string') {
            var s = v.trim().toLowerCase();
            if (ML.GRADES[s]) return s;
            if (s === '' || isNaN(Number(s))) return null;
            v = Number(s);
        }
        if (typeof v !== 'number' || isNaN(v)) return null;
        if (ML.gradeMap.length) {
            for (var i = 0; i < ML.gradeMap.length; i++) {
                var r = ML.gradeMap[i];
                if (v >= r.from && v <= r.to) return r.grade;
            }
            return null;
        }
        return GRADE_BY_VAR[v] || null;
    };

    function gradeMatrix(g) {
        var s = g.sat, lr = 0.299, lg = 0.587, lb = 0.114;
        var sm = [
            lr * (1 - s) + s, lg * (1 - s),     lb * (1 - s),
            lr * (1 - s),     lg * (1 - s) + s, lb * (1 - s),
            lr * (1 - s),     lg * (1 - s),     lb * (1 - s) + s
        ];
        var m = [];
        for (var r = 0; r < 3; r++) {
            m.push(sm[r * 3] * g.gain[r], sm[r * 3 + 1] * g.gain[r], sm[r * 3 + 2] * g.gain[r], 0, g.lift[r] / 255);
        }
        m.push(0, 0, 0, 1, 0);
        return m;
    }
    function lerpGrade(a, b, t) {
        function l(x, y) { return x + (y - x) * t; }
        return {
            sat: l(a.sat, b.sat), vig: l(a.vig, b.vig), light: l(a.light, b.light),
            gain: [0, 1, 2].map(function(i) { return l(a.gain[i], b.gain[i]); }),
            lift: [0, 1, 2].map(function(i) { return l(a.lift[i], b.lift[i]); })
        };
    }

    // Which grade the current map wants.
    ML.wantedGrade = function() {
        if (!ML.cfg.enabled) return 'none';
        if (ML._gradeOverride) return ML._gradeOverride;
        if (ML.cfg.gradeVariable > 0 && $gameVariables) {
            var g = ML.gradeForClock($gameVariables.value(ML.cfg.gradeVariable));
            if (g) return g;
        }
        var m = $dataMap && /<look:\s*(\w+)\s*>/i.exec($dataMap.note || '');
        if (m && ML.GRADES[m[1].toLowerCase()]) return m[1].toLowerCase();
        return ML.GRADES[ML.cfg.grade] ? ML.cfg.grade : 'day';
    };

    //-------------------------------------------------------------------------
    // Drawn textures (made once)
    //-------------------------------------------------------------------------
    var cache = {};
    function shadowBitmap() {
        var key = 'shadow:' + ML.cfg.shadowW + 'x' + ML.cfg.shadowH;
        if (cache[key]) return cache[key];
        var w = ML.cfg.shadowW + 8, h = ML.cfg.shadowH + 6;
        var b = new Bitmap(w, h), c = b._context;
        c.save();
        c.translate(w / 2, h / 2);
        c.scale(1, ML.cfg.shadowH / ML.cfg.shadowW);
        var r = ML.cfg.shadowW / 2;
        var g = c.createRadialGradient(0, 0, 0, 0, 0, r + 3);
        g.addColorStop(0, 'rgba(24,16,10,1)');
        g.addColorStop(0.55, 'rgba(24,16,10,0.85)');
        g.addColorStop(1, 'rgba(24,16,10,0)');
        c.fillStyle = g;
        c.beginPath(); c.arc(0, 0, r + 3, 0, Math.PI * 2); c.fill();
        c.restore();
        b._setDirty();
        return (cache[key] = b);
    }
    function glowBitmap(radius, color) {
        var key = 'glow:' + radius + color;
        if (cache[key]) return cache[key];
        var d = radius * 2, b = new Bitmap(d, d), c = b._context;
        var rgb = [1, 3, 5].map(function(i) { return parseInt(color.substr(i, 2), 16); }).join(',');
        var g = c.createRadialGradient(radius, radius, 0, radius, radius, radius);
        g.addColorStop(0, 'rgba(' + rgb + ',0.55)');
        g.addColorStop(0.35, 'rgba(' + rgb + ',0.25)');
        g.addColorStop(1, 'rgba(' + rgb + ',0)');
        c.fillStyle = g; c.fillRect(0, 0, d, d);
        b._setDirty();
        return (cache[key] = b);
    }
    function vignetteBitmap(w, h) {
        var key = 'vig:' + w + 'x' + h;
        if (cache[key]) return cache[key];
        var b = new Bitmap(w, h), c = b._context;
        c.save();
        c.translate(w / 2, h / 2);
        c.scale(1, h / w);
        var g = c.createRadialGradient(0, 0, w * 0.28, 0, 0, w * 0.72);
        g.addColorStop(0, 'rgba(22,12,6,0)');
        g.addColorStop(1, 'rgba(22,12,6,1)');
        c.fillStyle = g;
        c.fillRect(-w, -w, w * 2, w * 2);
        c.restore();
        b._setDirty();
        return (cache[key] = b);
    }

    //-------------------------------------------------------------------------
    // Our own balloons: same layout as Balloon.png (8 frames x 15 rows of 48)
    //-------------------------------------------------------------------------
    var INK = '#3b2a1f', PAPER = '#f7f0de', RED = '#b03a2e', BLUE = '#4f86b8', GOLD = '#e0a93a';
    function drawBubble(c, s) {
        c.save();
        c.translate(24, 22);
        c.scale(s, s);
        c.translate(-24, -22);
        c.lineWidth = 2.5; c.strokeStyle = INK; c.fillStyle = PAPER; c.lineJoin = 'round';
        c.beginPath();
        var x = 5, y = 4, w = 38, h = 30, r = 11;
        c.moveTo(x + r, y);
        c.arcTo(x + w, y, x + w, y + h, r);
        c.arcTo(x + w, y + h, x, y + h, r);
        c.lineTo(29, y + h); c.lineTo(22, 44); c.lineTo(21, y + h);
        c.arcTo(x, y + h, x, y, r);
        c.arcTo(x, y, x + w, y, r);
        c.closePath();
        c.fill(); c.stroke();
        c.restore();
    }
    function drawSymbol(c, id, f) {
        var wob = f % 2 ? -1 : 0;   // small bounce on the held frames
        c.save();
        c.translate(0, wob);
        c.fillStyle = INK; c.strokeStyle = INK; c.lineWidth = 2.5; c.lineCap = 'round';
        switch (id) {
        case 1: // !
            c.fillStyle = RED;
            c.beginPath(); c.moveTo(21, 9); c.lineTo(27, 9); c.lineTo(25.5, 24); c.lineTo(22.5, 24); c.closePath(); c.fill();
            c.beginPath(); c.arc(24, 29, 2.6, 0, Math.PI * 2); c.fill();
            break;
        case 2: // ?
            c.beginPath(); c.arc(24, 15, 6, Math.PI * 1.1, Math.PI * 2.35); c.stroke();
            c.beginPath(); c.moveTo(25.5, 20.5); c.lineTo(24, 24); c.stroke();
            c.beginPath(); c.arc(24, 29, 2.2, 0, Math.PI * 2); c.fill();
            break;
        case 3: // music
            c.beginPath(); c.ellipse(19, 27, 4, 3, -0.4, 0, Math.PI * 2); c.fill();
            c.beginPath(); c.ellipse(30, 24, 4, 3, -0.4, 0, Math.PI * 2); c.fill();
            c.lineWidth = 2;
            c.beginPath(); c.moveTo(22.5, 26); c.lineTo(22.5, 11); c.lineTo(33.5, 8); c.lineTo(33.5, 23); c.stroke();
            c.beginPath(); c.moveTo(22.5, 14); c.lineTo(33.5, 11); c.stroke();
            break;
        case 4: // heart
            c.fillStyle = RED;
            c.beginPath(); c.moveTo(24, 30);
            c.bezierCurveTo(12, 22, 14, 10, 24, 15);
            c.bezierCurveTo(34, 10, 36, 22, 24, 30); c.fill();
            break;
        case 5: // cross: four bent marks pointing at the middle
            c.strokeStyle = RED; c.lineWidth = 3;
            [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function(q) {
                c.beginPath();
                c.moveTo(24 + q[0] * 2.5, 19 + q[1] * 9);
                c.quadraticCurveTo(24 + q[0] * 2.5, 19 + q[1] * 2.5, 24 + q[0] * 10, 19 + q[1] * 2.5);
                c.stroke();
            });
            break;
        case 6: // sweat drop
            c.fillStyle = BLUE;
            c.beginPath(); c.moveTo(25, 8); c.bezierCurveTo(33, 18, 32, 29, 25, 29);
            c.bezierCurveTo(18, 29, 17, 18, 25, 8); c.fill();
            c.fillStyle = 'rgba(255,255,255,0.7)';
            c.beginPath(); c.arc(22.5, 22, 2, 0, Math.PI * 2); c.fill();
            break;
        case 7: // scribble
            c.lineWidth = 2;
            c.beginPath();
            for (var a = 0; a < Math.PI * 6; a += 0.3) {
                var rr = 2 + a * 0.55;
                var px = 24 + Math.cos(a) * rr * 1.2, py = 19 + Math.sin(a) * rr * 0.8;
                if (a === 0) c.moveTo(px, py); else c.lineTo(px, py);
            }
            c.stroke();
            break;
        case 8: // ...
            [15, 24, 33].forEach(function(x) { c.beginPath(); c.arc(x, 20, 2.6, 0, Math.PI * 2); c.fill(); });
            break;
        case 9: // idea
            c.fillStyle = GOLD;
            c.beginPath(); c.arc(24, 16, 7, 0, Math.PI * 2); c.fill(); c.stroke();
            c.lineWidth = 2;
            c.beginPath(); c.moveTo(21, 25); c.lineTo(27, 25); c.moveTo(21.5, 28.5); c.lineTo(26.5, 28.5); c.stroke();
            break;
        case 10: // sleepy
            c.font = 'bold 15px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
            c.fillText('z', 17, 24); c.font = 'bold 19px Georgia, serif'; c.fillText('Z', 29, 16);
            break;
        }
        c.restore();
    }
    ML.balloonBitmap = function() {
        if (cache.balloons) return cache.balloons;
        var b = new Bitmap(48 * 8, 48 * 15), c = b._context;
        var scales = [0.35, 0.7, 1.08, 0.97, 1, 1, 1, 1];
        for (var id = 1; id <= 15; id++) {
            for (var f = 0; f < 8; f++) {
                c.save();
                c.translate(f * 48, (id - 1) * 48);
                drawBubble(c, scales[f]);
                if (f >= 2) drawSymbol(c, id, f);
                c.restore();
            }
        }
        b._setDirty();
        return (cache.balloons = b);
    };
    var _Balloon_loadBitmap = Sprite_Balloon.prototype.loadBitmap;
    Sprite_Balloon.prototype.loadBitmap = function() {
        if (ML.cfg.balloons) {
            this.bitmap = ML.balloonBitmap();
            this.setFrame(0, 0, 0, 0);
        } else {
            _Balloon_loadBitmap.call(this);
        }
    };

    //-------------------------------------------------------------------------
    // Tall sprites: body stretch (head rows kept, the rest stretched)
    //-------------------------------------------------------------------------
    ML.tallExtra = function(name, index) {
        if (!ML.cfg.enabled || !ML.cfg.tall || !name) return 0;
        var key = name + ':' + index;
        if (ML.tallSheets[key]) return ML.tallSheets[key];
        if ($dataActors) {
            for (var i = 1; i < $dataActors.length; i++) {
                var a = $dataActors[i];
                if (!a || !ML.tallActors[String(a.name).toLowerCase()]) continue;
                var ga = $gameActors && $gameActors._data[i];
                var cn = ga ? ga.characterName() : a.characterName;
                var ci = ga ? ga.characterIndex() : a.characterIndex;
                if (cn === name && ci === index) return ML.tallActors[String(a.name).toLowerCase()];
            }
        }
        return 0;
    };
    // Source row for each output row: head rows 1:1, body rows spread evenly.
    ML.rowMap = function(ph, head, extra) {
        var out = [], body = ph - head, nb = body + extra;
        for (var r = 0; r < head; r++) out.push(r);
        for (var k = 0; k < nb; k++) out.push(head + Math.min(body - 1, Math.floor((k + 0.5) * body / nb)));
        return out;
    };
    ML.tallBitmap = function(name, index, extra) {
        var key = 'tall:' + name + ':' + index + ':' + extra + ':' + ML.cfg.headRows;
        if (cache[key]) return cache[key];
        var src = ImageManager.loadCharacter(name);
        var big = ImageManager.isBigCharacter(name);
        var out = new Bitmap(1, 1);
        out._cqPending = true;
        src.addLoadListener(function() {
            var pw = big ? src.width / 3 : src.width / 12;
            var ph = big ? src.height / 4 : src.height / 8;
            var bx = big ? 0 : (index % 4) * 3 * pw;
            var by = big ? 0 : Math.floor(index / 4) * 4 * ph;
            var head = Math.round(ML.cfg.headRows * ph / 48);
            var map = ML.rowMap(ph, head, extra), nh = map.length;
            out.resize(pw * 3, nh * 4);
            out.clear();
            out._context.imageSmoothingEnabled = false;
            for (var cy = 0; cy < 4; cy++) {
                for (var r = 0; r < nh; r++) {
                    out.blt(src, bx, by + cy * ph + map[r], pw * 3, 1, 0, cy * nh + r);
                }
            }
            out._cqPending = false;
        });
        return (cache[key] = out);
    };

    var _SC_setCharacterBitmap = Sprite_Character.prototype.setCharacterBitmap;
    Sprite_Character.prototype.setCharacterBitmap = function() {
        _SC_setCharacterBitmap.call(this);
        var extra = ML.tallExtra(this._characterName, this._characterIndex);
        this._cqTall = extra;
        if (extra > 0) {
            this.bitmap = ML.tallBitmap(this._characterName, this._characterIndex, extra);
            this._isBigCharacter = true;   // the tall bitmap holds one character (3 x 4 cells)
        }
    };
    // Turning tall on/off at runtime refreshes the sprite.
    var _SC_isImageChanged = Sprite_Character.prototype.isImageChanged;
    Sprite_Character.prototype.isImageChanged = function() {
        if (_SC_isImageChanged.call(this)) return true;
        if (this._tileId > 0 || !this._characterName) return false;
        return (this._cqTall || 0) !== ML.tallExtra(this._characterName, this._characterIndex);
    };
    // A pending tall bitmap is 1x1 until its source loads: keep the frame empty.
    var _SC_updateCharacterFrame = Sprite_Character.prototype.updateCharacterFrame;
    Sprite_Character.prototype.updateCharacterFrame = function() {
        if (this.bitmap && this.bitmap._cqPending) { this.setFrame(0, 0, 0, 0); return; }
        _SC_updateCharacterFrame.call(this);
    };

    //-------------------------------------------------------------------------
    // Breathing
    //-------------------------------------------------------------------------
    function wantsLife(sprite) {
        var ch = sprite._character;
        return ML.cfg.enabled && sprite._tileId === 0 && sprite._characterName &&
            !ch.isObjectCharacter() && !(ch instanceof Game_Vehicle);
    }
    var _SC_update = Sprite_Character.prototype.update;
    Sprite_Character.prototype.update = function() {
        _SC_update.call(this);
        if (this._cqPhase === undefined) this._cqPhase = Math.random();
        var ph = this.patternHeight ? this.patternHeight() : 48;
        var sy = 1;
        var old = this._cqBreathK || 1;
        if (ML.cfg.breath > 0 && wantsLife(this) && !this._character.isMoving() && ph > 0) {
            var t = (Graphics.frameCount / ML.cfg.breathPeriod + this._cqPhase) % 1;
            // in for 40% of the breath, hold, out: one clean pixel, never a wobble
            var up = t < 0.4 ? 1 : 0;
            sy = 1 + (up * ML.cfg.breath) / ph;
        }
        if (sy !== old) {
            this.scale.y = this.scale.y / old * sy;   // keeps any scale another plugin set
            this._cqBreathK = sy;
        }
    };

    //-------------------------------------------------------------------------
    // Shadows and lights live on the tilemap, beside the characters
    //-------------------------------------------------------------------------
    function wantsShadow(sprite) {
        var ch = sprite._character;
        if (!ML.cfg.enabled || !ML.cfg.shadows || !sprite.visible || !wantsLife(sprite)) return false;
        if (ch.opacity() === 0 || ch.isTransparent && ch.isTransparent()) return false;
        if (ch._priorityType === 0) return false;
        if (ch instanceof Game_Event) {
            if (ch._cqNoShadowPage !== ch._pageIndex) {
                ch._cqNoShadowPage = ch._pageIndex;
                ch._cqNoShadow = /<no shadow>/i.test(eventText(ch));
            }
            if (ch._cqNoShadow) return false;
        }
        return true;
    }
    function lightOf(ch) {
        if (!(ch instanceof Game_Event)) return null;
        if (ch._cqLightPage !== ch._pageIndex || ch._cqLightName !== ch.characterName()) {
            ch._cqLightPage = ch._pageIndex;
            ch._cqLightName = ch.characterName();
            ch._cqLight = ML.parseLight(eventText(ch)) || ML.lightSheets[ch.characterName()] || null;
        }
        return ch._cqLight;
    }

    var _SM_createCharacters = Spriteset_Map.prototype.createCharacters;
    Spriteset_Map.prototype.createCharacters = function() {
        _SM_createCharacters.call(this);
        this._cqShadows = [];
        this._cqLights = [];
        for (var i = 0; i < this._characterSprites.length; i++) {
            var s = new Sprite(shadowBitmap());
            s.anchor.x = 0.5; s.anchor.y = 0.5;
            s.z = 2;          // over the ground, under normal characters (3) and upper tiles (4)
            s.visible = false;
            this._tilemap.addChild(s);
            this._cqShadows.push(s);
            var l = new Sprite();
            l.anchor.x = 0.5; l.anchor.y = 0.5;
            l.blendMode = 1;  // add
            l.visible = false;
            this._cqLights.push(l);
        }
    };

    var _SM_createLowerLayer = Spriteset_Map.prototype.createLowerLayer;
    Spriteset_Map.prototype.createLowerLayer = function() {
        _SM_createLowerLayer.call(this);
        // Lights sit above the graded map, so a lantern stays warm at night.
        this._cqLightLayer = new Sprite();
        for (var i = 0; i < this._cqLights.length; i++) this._cqLightLayer.addChild(this._cqLights[i]);
        this.addChild(this._cqLightLayer);
        this._cqVignette = new Sprite(vignetteBitmap(Graphics.width, Graphics.height));
        this._cqVignette.opacity = 0;
        this.addChild(this._cqVignette);
    };

    // The tone changer sets the base sprite's filters, so the grade joins after it.
    var _SM_createToneChanger = Spriteset_Map.prototype.createToneChanger;
    Spriteset_Map.prototype.createToneChanger = function() {
        _SM_createToneChanger.call(this);
        if (Graphics.isWebGL() && PIXI.filters && PIXI.filters.ColorMatrixFilter) {
            this._cqGrade = new PIXI.filters.ColorMatrixFilter();
            var f = this._baseSprite.filters || [];
            this._baseSprite.filters = f.concat([this._cqGrade]);
        }
        this._cqGradeNow = ML.GRADES[ML.wantedGrade()];
        this._cqGradeName = ML.wantedGrade();
        this.cqApplyGrade(this._cqGradeNow);
    };

    Spriteset_Map.prototype.cqApplyGrade = function(g) {
        var k = ML.cfg.gradeStrength, soft = k < 1 ? lerpGrade(ML.GRADES.none, g, k) : g;
        if (this._cqGrade) this._cqGrade.matrix = gradeMatrix(soft);
        if (this._cqVignette) this._cqVignette.opacity = Math.min(255, 255 * (ML.cfg.vignette / 100) * g.vig);
    };

    var _SM_update = Spriteset_Map.prototype.update;
    Spriteset_Map.prototype.update = function() {
        _SM_update.call(this);
        this.cqUpdateGrade();
        this.cqUpdateShadowsAndLights();
    };

    Spriteset_Map.prototype.cqUpdateGrade = function() {
        var want = ML.wantedGrade();
        if (want !== this._cqGradeName) {
            this._cqGradeFrom = this._cqGradeNow;
            this._cqGradeName = want;
            this._cqGradeT = 0;
        }
        if (this._cqGradeFrom) {
            this._cqGradeT = Math.min(1, this._cqGradeT + 1 / 60);
            this._cqGradeNow = lerpGrade(this._cqGradeFrom, ML.GRADES[want], this._cqGradeT);
            this.cqApplyGrade(this._cqGradeNow);
            if (this._cqGradeT >= 1) this._cqGradeFrom = null;
        }
    };

    Spriteset_Map.prototype.cqUpdateShadowsAndLights = function() {
        if (!this._cqShadows) return;
        var lightK = ML.cfg.lights && ML.cfg.enabled ? (this._cqGradeNow ? this._cqGradeNow.light : 0.3) : 0;
        for (var i = 0; i < this._characterSprites.length; i++) {
            var sp = this._characterSprites[i], ch = sp._character;
            var sh = this._cqShadows[i];
            if (wantsShadow(sp)) {
                var jump = ch.jumpHeight ? ch.jumpHeight() : 0;
                var k = Math.max(0.45, 1 - jump / 60);
                sh.visible = true;
                sh.x = sp.x;
                sh.y = sp.y + jump - 2;
                sh.scale.x = sh.scale.y = k;
                sh.opacity = ML.cfg.shadowOpacity * k * (sp.opacity / 255);
            } else {
                sh.visible = false;
            }
            var li = this._cqLights[i], spec = lightK > 0 ? lightOf(ch) : null;
            if (spec && sp.visible !== false) {
                if (li._cqKey !== spec.radius + spec.color) {
                    li.bitmap = glowBitmap(spec.radius, spec.color);
                    li._cqKey = spec.radius + spec.color;
                }
                var flick = 0.94 + 0.06 * Math.sin(Graphics.frameCount * 0.11 + i * 1.7) * Math.sin(Graphics.frameCount * 0.037 + i);
                li.visible = true;
                li.x = ch.screenX();
                li.y = ch.screenY() + spec.dy + 6;
                li.opacity = 255 * lightK * flick;
            } else {
                li.visible = false;
            }
        }
    };

    //-------------------------------------------------------------------------
    // Commands and script helpers
    //-------------------------------------------------------------------------
    ML.set = function(o) {
        if ('enabled' in o) ML.cfg.enabled = !!o.enabled;
        if ('shadows' in o) ML.cfg.shadows = !!o.shadows;
        if ('tall' in o) ML.cfg.tall = !!o.tall;
        if ('grade' in o) ML._gradeOverride = o.grade && ML.GRADES[o.grade] ? o.grade : null;
        if ('balloons' in o) ML.cfg.balloons = !!o.balloons;
        if ('gradeStrength' in o) ML.cfg.gradeStrength = Math.max(0, Math.min(100, Number(o.gradeStrength) || 0)) / 100;
        if ('vignette' in o) ML.cfg.vignette = Math.max(0, Number(o.vignette) || 0);
        var sp = SceneManager._scene && SceneManager._scene._spriteset;
        if (sp && sp.cqApplyGrade && sp._cqGradeNow) sp.cqApplyGrade(sp._cqGradeNow);   // live tuning shows at once
    };
    ML.state = function() {
        var s = SceneManager._scene && SceneManager._scene._spriteset;
        return {
            enabled: ML.cfg.enabled, grade: ML.wantedGrade(), tall: ML.cfg.tall,
            shadows: s && s._cqShadows ? s._cqShadows.filter(function(x) { return x.visible; }).length : 0,
            lights: s && s._cqLights ? s._cqLights.filter(function(x) { return x.visible; }).length : 0
        };
    };
    var _GI_pluginCommand = Game_Interpreter.prototype.pluginCommand;
    Game_Interpreter.prototype.pluginCommand = function(command, args) {
        _GI_pluginCommand.call(this, command, args);
        if (String(command).toLowerCase() !== 'maplook') return;
        var a = (args[0] || '').toLowerCase(), b = (args[1] || '').toLowerCase();
        if (a === 'on' || a === 'off') ML.set({ enabled: a === 'on' });
        else if (a === 'grade') ML.set({ grade: b === 'auto' ? null : b });
        else if (a === 'shadows') ML.set({ shadows: b !== 'off' });
        else if (a === 'tall') ML.set({ tall: b !== 'off' });
    };
})(CQ.MapLook);
