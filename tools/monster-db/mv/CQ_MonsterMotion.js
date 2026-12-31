//=============================================================================
// CQ_MonsterMotion.js  (Contrary Quest, monster idle motion without new art)
//=============================================================================
/*:
 * @plugindesc v0.1 Code-driven idle motion for still monster pictures:
 * breathe, float, sway, hop, jelly, flutter, lean, flicker, shiver, pulse, bend. <CQ_MonsterMotion>
 * @author Contrary Quest studio
 *
 * @param Hit Flinch
 * @type boolean
 * @desc Monsters with a <CQ Idle> tag also flinch when hit.
 * @default true
 *
 * @param Desync
 * @type boolean
 * @desc Give every monster in a troop its own timing so a row of slimes does not move as one.
 * @default true
 *
 * @help
 * Makes still monster pictures (img/enemies, img/sv_enemies) feel alive with
 * code only: no new art, no frames, no AI. The picture is moved, stretched,
 * leaned or bent around its feet, like a puppet on a stick.
 *
 * Enemy note tags (one or more lines; lines add up):
 *   <CQ Idle: breathe>
 *   <CQ Idle: float, speed 120, amount 40>
 *   <CQ Idle: bend, speed 150, amount 30>
 *   <CQ Hit: flinch>      (or squash, or none)
 *
 * speed  = frames for one cycle (60 = one second). Lower is faster.
 * amount = 0 to 100, how strong. Each motion has a good default.
 *
 * Motions:
 *   breathe  slow chest rise, keeps its volume (any beast, knight, golem)
 *   float    bobs in the air (ghosts, orbs, fairies, eyes)
 *   sway     top sways, feet planted (plants, trees, tall mages)
 *   hop      hops in place, squashes on landing (slimes, frogs, critters)
 *   jelly    quick wobble (slimes, jellies, puddings)
 *   flutter  fast bob and wing pulse (bats, birds, butterflies)
 *   lean     slow menacing lean forward (bosses, brutes)
 *   flicker  fades and blinks (ghosts, glitches, wisps)
 *   shiver   tiny shakes (scared, frozen, twitchy)
 *   pulse    heartbeat swell (eldritch cores, hearts, crystals)
 *   bend     the top bends like grass or a flame (tentacles, flames, weeds)
 *
 * Monsters with a <DragonBone: ...> tag are left to the DragonBones plugin.
 * Don't mix <CQ Idle> with Yanfly's <Breathing> or <Floating> on the same
 * monster: pick one.
 *
 * The StoryWeave Monsters tool previews these motions on your own pictures
 * and writes the note tag for you.
 */

var Imported = Imported || {};
Imported.CQ_MonsterMotion = true;

(function (root) {
  "use strict";

  /* ---------- the math (also used by the StoryWeave preview: keep this part free of MV) ---------- */
  var M = {};
  M.KINDS = {
    breathe: { speed: 150, amount: 40, label: "Breathe", hint: "slow chest rise; any beast, knight or golem" },
    float:   { speed: 140, amount: 40, label: "Float", hint: "bobs in the air; ghosts, orbs, eyes" },
    sway:    { speed: 180, amount: 35, label: "Sway", hint: "top sways, feet planted; plants, tall mages" },
    hop:     { speed: 70,  amount: 40, label: "Hop", hint: "hops in place and squashes; slimes, frogs" },
    jelly:   { speed: 50,  amount: 35, label: "Jelly", hint: "quick wobble; slimes and puddings" },
    flutter: { speed: 36,  amount: 45, label: "Flutter", hint: "fast bob and wing pulse; bats, birds" },
    lean:    { speed: 240, amount: 40, label: "Lean", hint: "slow menacing lean; bosses and brutes" },
    flicker: { speed: 90,  amount: 40, label: "Flicker", hint: "fades and blinks; ghosts, glitches" },
    shiver:  { speed: 4,   amount: 30, label: "Shiver", hint: "tiny shakes; scared or frozen" },
    pulse:   { speed: 80,  amount: 40, label: "Pulse", hint: "heartbeat swell; eldritch cores, crystals" },
    bend:    { speed: 150, amount: 35, label: "Bend", hint: "the top bends like grass or flame" }
  };

  function hash(n, seed) { var x = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453; return x - Math.floor(x); }
  function wave(t, speed, phase) { return Math.sin((t / Math.max(4, speed) + phase) * Math.PI * 2); }
  function cyc(t, speed, phase) { var p = t / Math.max(4, speed) + phase; return p - Math.floor(p); }

  /* "breathe, speed 90, amount 30" -> {kind, speed, amount} */
  M.parseOne = function (text) {
    var parts = String(text).split(",").map(function (s) { return s.trim().toLowerCase(); });
    var kind = parts[0], d = M.KINDS[kind];
    if (!d) return null;
    var o = { kind: kind, speed: d.speed, amount: d.amount };
    parts.slice(1).forEach(function (p) {
      var m = p.match(/^(speed|amount)\s*:?\s*(-?\d+(?:\.\d+)?)$/);
      if (m) o[m[1]] = Math.max(m[1] === "speed" ? 2 : 0, Math.min(m[1] === "speed" ? 2000 : 100, +m[2]));
    });
    return o;
  };
  M.parseNote = function (note) {
    var idle = [], hit = null, re = /<CQ Idle:\s*([^>]+)>/gi, m;
    while ((m = re.exec(note || ""))) { var o = M.parseOne(m[1]); if (o) idle.push(o); }
    var h = /<CQ Hit:\s*(\w+)\s*>/i.exec(note || "");
    if (h) hit = h[1].toLowerCase();
    return { idle: idle, hit: hit, dragonBone: /<DragonBone(?: Battler)?:/i.test(note || "") };
  };
  M.tag = function (o) {
    var d = M.KINDS[o.kind] || {}, s = "<CQ Idle: " + o.kind;
    if (o.speed !== d.speed) s += ", speed " + Math.round(o.speed);
    if (o.amount !== d.amount) s += ", amount " + Math.round(o.amount);
    return s + ">";
  };

  /* pose at frame t. list: [{kind, speed, amount}], seed 0..1 (desync), hit 0..1 (flinch, fades out), hitKind */
  M.pose = function (list, t, seed, hit, hitKind) {
    var P = { x: 0, y: 0, sx: 1, sy: 1, rot: 0, skx: 0, alpha: 1, bend: null };
    seed = seed || 0;
    (list || []).forEach(function (o) {
      var a = (o.amount == null ? 40 : o.amount) / 100, s = o.speed || 60, w, p, u;
      switch (o.kind) {
        case "breathe": w = wave(t, s, seed); P.sy *= 1 + 0.06 * a * w; P.sx *= 1 - 0.03 * a * w; break;
        case "float": P.y -= 26 * a * (0.5 + 0.5 * wave(t, s, seed)); P.rot += 0.03 * a * wave(t, s * 1.7, seed + 0.25); break;
        case "sway": P.skx += 0.16 * a * wave(t, s, seed); break;
        case "hop":
          p = cyc(t, s, seed);
          if (p < 0.42) { u = Math.sin(p / 0.42 * Math.PI); P.y -= 30 * a * u; P.sy *= 1 + 0.08 * a * u; P.sx *= 1 - 0.05 * a * u; }
          else if (p < 0.62) { u = Math.sin((p - 0.42) / 0.2 * Math.PI); P.sy *= 1 - 0.22 * a * u; P.sx *= 1 + 0.15 * a * u; }
          break;
        case "jelly": w = wave(t, s, seed); P.sx *= 1 + 0.07 * a * w; P.sy *= 1 - 0.07 * a * w; P.skx += 0.03 * a * wave(t, s * 2, seed); break;
        case "flutter": P.y -= 14 * a * (0.5 + 0.5 * wave(t, s * 2.5, seed)); P.sx *= 1 - 0.14 * a * (0.5 + 0.5 * wave(t, s / 2, seed)); break;
        case "lean": p = 0.5 + 0.5 * wave(t, s, seed); P.skx -= 0.09 * a * p; P.sy *= 1 + 0.04 * a * p; P.sx *= 1 + 0.02 * a * p; break;
        case "flicker":
          P.alpha *= 1 - 0.45 * a * (0.5 + 0.5 * wave(t, s, seed));
          if (hash(Math.floor(t / 3), seed) > 0.965) P.alpha *= 0.25;
          P.y -= 10 * a * (0.5 + 0.5 * wave(t, s * 1.6, seed + 0.5));
          break;
        case "shiver": P.x += 5 * a * (hash(Math.floor(t / Math.max(1, s / 2)), seed) - 0.5) * 2; break;
        case "pulse":
          p = cyc(t, s, seed);
          u = Math.exp(-Math.pow((p - 0.1) / 0.045, 2)) + 0.6 * Math.exp(-Math.pow((p - 0.27) / 0.045, 2));
          P.sx *= 1 + 0.07 * a * u; P.sy *= 1 + 0.07 * a * u; break;
        case "bend": P.bend = { amp: 0.14 * a, speed: s, phase: seed }; break;
      }
    });
    if (hit > 0 && hitKind !== "none") {
      if (hitKind === "squash") { P.sy *= 1 - 0.2 * hit; P.sx *= 1 + 0.14 * hit; }
      else { P.x += 9 * hit * Math.sin(hit * 28); P.skx += 0.08 * hit; P.sx *= 1 - 0.05 * hit; }
    }
    return P;
  };
  /* horizontal shift for one row of the picture when bending: row 0 = top (moves most), 1 = feet (still) */
  M.bendShift = function (bend, row, t, width) {
    if (!bend) return 0;
    var k = Math.pow(1 - row, 1.6);
    return bend.amp * width * k * Math.sin((t / Math.max(4, bend.speed) + bend.phase) * Math.PI * 2 + row * 2.2);
  };

  /* a proposal from the name alone (Nero can change it): slime -> hop + jelly, ghost -> float + flicker ... */
  M.suggest = function (name) {
    var n = String(name || "").toLowerCase(), r = function (k) { var d = M.KINDS[k]; return { kind: k, speed: d.speed, amount: d.amount }; };
    if (/slime|jelly|pudding|ooze|blob|mallow/.test(n)) return [r("hop"), r("jelly")];
    if (/ghost|wraith|spirit|phantom|wisp|specter|spectre|soul|erasure/.test(n)) return [r("float"), r("flicker")];
    if (/bat|bird|butterfly|moth|bee|wasp|fly|harpy|gull|crow|owl|phoenix|griphon|griffin|fairy|lark/.test(n)) return [r("flutter")];
    if (/orb|eye|wisp|floating|cube|crystal/.test(n)) return [r("float"), r("pulse")];
    if (/plant|tree|flower|mushroom|shroom|vine|weed|dryad|treant|rafflesia|flame|fire elemental|tentacle|kraken|corruption|pit/.test(n)) return [r("bend")];
    if (/glitch|void|unwritten|abyss|eldritch|denizen|rift/.test(n)) return [r("pulse"), r("flicker")];
    if (/frog|toad|rabbit|hare|squirrel|critter|rat|mouse/.test(n)) return [r("hop")];
    if (/boss|king|queen|lord|god|titan|dragon|demon|golem|giant|ogre|minotaur/.test(n)) return [r("breathe"), r("lean")];
    return [r("breathe")];
  };

  root.CQMotionMath = M;

  /* ---------- MV glue (only inside the game) ---------- */
  if (typeof Sprite_Enemy === "undefined" || typeof PluginManager === "undefined") return;
  var params = PluginManager.parameters("CQ_MonsterMotion");
  var HIT = String(params["Hit Flinch"] || "true") === "true";
  var DESYNC = String(params["Desync"] || "true") === "true";

  var _setBattler = Sprite_Enemy.prototype.setBattler;
  Sprite_Enemy.prototype.setBattler = function (battler) {
    _setBattler.call(this, battler);
    if (battler && battler === this._cqFor) return; /* some plugins call setBattler every frame: keep the clock */
    this._cqFor = battler;
    var spec = battler && battler.enemy ? M.parseNote(battler.enemy().note) : null;
    this._cq = spec && spec.idle.length && !spec.dragonBone ? spec : null;
    if (this._cq) {
      this._cqT = 0; this._cqHit = 0;
      this._cqSeed = DESYNC ? ((battler.index ? battler.index() : 0) * 0.37 + Math.random() * 0.2) % 1 : 0;
      this._cqLast = { sx: 1, sy: 1, rot: 0, skx: 0, alpha: 1 };
    }
  };

  var _startBlink = Sprite_Enemy.prototype.startBlink;
  Sprite_Enemy.prototype.startBlink = function () {
    _startBlink.call(this);
    if (this._cq && HIT) this._cqHit = 1;
  };

  var _update = Sprite_Enemy.prototype.update;
  Sprite_Enemy.prototype.update = function () {
    _update.call(this);
    if (this._cq) this.cqUpdateMotion();
  };

  /* a monster with <CQ Idle> doesn't also take Yanfly's breathing (YEP_X_AnimatedSVEnemies breathes every enemy) */
  if (typeof Game_Enemy !== "undefined" && Game_Enemy.prototype.isBreathing) {
    var _isBreathing = Game_Enemy.prototype.isBreathing;
    Game_Enemy.prototype.isBreathing = function () {
      if (this._cqIdle === undefined) { var s = M.parseNote(this.enemy().note); this._cqIdle = s.idle.length > 0 && !s.dragonBone; }
      return this._cqIdle ? false : _isBreathing.call(this);
    };
  }

  Sprite_Enemy.prototype.cqUpdateMotion = function () {
    var c = this._cq, L = this._cqLast, W = this._cqWrote;
    if (!this._battler || this._battler.isDead() && this._effectType !== "collapse" && this._effectType !== "bossCollapse") return;
    this._cqT++;
    if (this._cqHit > 0) this._cqHit = Math.max(0, this._cqHit - 1 / 18);
    var P = M.pose(c.idle, this._cqT, this._cqSeed, this._cqHit, c.hit || "flinch");
    /* the base is what the game and other plugins set this frame: if a value is still the one we wrote, take our
       last change out of it; if someone else wrote it fresh (Yanfly sets scale every frame), it is the base itself */
    var bx = W && this.scale.x === W.sx ? this.scale.x / L.sx : this.scale.x;
    var by = W && this.scale.y === W.sy ? this.scale.y / L.sy : this.scale.y;
    var br = W && this.rotation === W.rot ? this.rotation - L.rot : this.rotation;
    var bk = this.skew ? (W && this.skew.x === W.skx ? this.skew.x - L.skx : this.skew.x) : 0;
    var ba = W && this.alpha === W.alpha && L.alpha > 0.04 ? this.alpha / L.alpha : this.alpha;
    this.scale.x = bx * P.sx; this.scale.y = by * P.sy; this.rotation = br + P.rot;
    if (this.skew) this.skew.x = bk + P.skx;
    this.alpha = Math.max(0, Math.min(1, ba * P.alpha));
    this.x += P.x; this.y += P.y; /* MV puts x/y back at home every frame */
    this._cqLast = { sx: P.sx, sy: P.sy, rot: P.rot, skx: P.skx, alpha: P.alpha };
    this._cqWrote = { sx: this.scale.x, sy: this.scale.y, rot: this.rotation, skx: this.skew ? this.skew.x : 0, alpha: this.alpha };
    this.cqUpdateBend(P.bend);
  };

  /* bend: draw the picture as a soft mesh (PIXI.mesh.Plane) and move its rows */
  Sprite_Enemy.prototype.cqUpdateBend = function (bend) {
    if (!bend || !PIXI.mesh || !PIXI.mesh.Plane) { if (this._cqMesh) this._cqMesh.visible = false; return; }
    var tex = this.texture, w = tex.frame.width, h = tex.frame.height;
    if (w <= 0 || h <= 0) return;
    var ROWS = 10, COLS = 4;
    var size = w + "x" + h, texKey = size + ":" + tex.frame.x + "," + tex.frame.y + ":" + (tex.baseTexture.uid || 0);
    if (!this._cqMesh || this._cqMeshSize !== size) {
      if (this._cqMesh) { this.removeChild(this._cqMesh); this._cqMesh.destroy(); }
      this._cqMesh = new PIXI.mesh.Plane(new PIXI.Texture(tex.baseTexture, tex.frame.clone()), COLS, ROWS);
      this._cqMeshBase = Array.prototype.slice.call(this._cqMesh.vertices);
      this._cqMeshSize = size; this._cqMeshKey = texKey;
      this.addChild(this._cqMesh);
    } else if (this._cqMeshKey !== texKey) {
      /* MV swaps in a tinted copy while a monster flashes: follow it */
      this._cqMesh.texture = new PIXI.Texture(tex.baseTexture, tex.frame.clone());
      this._cqMeshKey = texKey;
    }
    var mesh = this._cqMesh, v = mesh.vertices, b = this._cqMeshBase;
    mesh.visible = true;
    mesh.x = -w * this.anchor.x; mesh.y = -h * this.anchor.y;
    for (var i = 0; i < v.length; i += 2) {
      var row = b[i + 1] / h;
      v[i] = b[i] + M.bendShift(bend, row, this._cqT, w);
      v[i + 1] = b[i + 1];
    }
    if (mesh.dirty !== undefined) mesh.dirty++;
  };

  /* while the mesh shows, the sprite itself draws nothing (its children still draw) */
  var _rw = Sprite_Enemy.prototype._renderWebGL, _rc = Sprite_Enemy.prototype._renderCanvas;
  Sprite_Enemy.prototype._renderWebGL = function (renderer) {
    if (this._cqMesh && this._cqMesh.visible) { if (this.bitmap) this.bitmap.touch(); return; }
    _rw.call(this, renderer);
  };
  Sprite_Enemy.prototype._renderCanvas = function (renderer) {
    if (this._cqMesh && this._cqMesh.visible) { if (this.bitmap) this.bitmap.touch(); return; }
    _rc.call(this, renderer);
  };
})(typeof window !== "undefined" ? window : globalThis);
