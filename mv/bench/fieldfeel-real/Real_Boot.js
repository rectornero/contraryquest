// Bench only (cloud copy of the real game, never shipped): skip the title, start a new game
// with the party, put it on a chosen map, log sound effects for the clip and show captions.
(function() {
    var q = new URLSearchParams(location.search);
    var MAP = Number(q.get('map') || 3), X = Number(q.get('x') || 0), Y = Number(q.get('y') || 0);
    var PARTY = (q.get('party') || '1,5,6,7').split(',').map(Number);
    Scene_Boot.prototype.start = function() {
        Scene_Base.prototype.start.call(this);
        DataManager.setupNewGame();
        PARTY.forEach(function(id) { $gameParty.addActor(id); });   // addActor, so YEP_PartySystem seats them too
        $gamePlayer.reserveTransfer(MAP, X || $dataSystem.startX, Y || $dataSystem.startY, 2, 0);
        $gamePlayer.refresh();
        SceneManager.goto(Scene_Map);
    };
    // ?lenient=1: a picture the cloud copy lacks loads as a blank bitmap (and is listed in __missing)
    // instead of stopping the game, for checks where that picture isn't on screen.
    window.__missing = [];
    if (q.get('lenient')) {
        Bitmap.prototype._onError = function() {
            window.__missing.push(this._url);
            this.initialize(1, 1);
            this._loadingState = 'loaded';
            if (this._callLoadListeners) this._callLoadListeners();
        };
        // the loader's retry-then-stop path (ResourceHandler) goes straight to the blank bitmap too
        if (window.ResourceHandler) ResourceHandler.createLoader = function(url, retry, onError) { return function() { onError(); }; };
    }
    window.__se = [];
    var _playSe = AudioManager.playSe;
    AudioManager.playSe = function(se) {
        if (se && se.name) window.__se.push({ name: se.name, volume: se.volume, pitch: se.pitch, t: Date.now(), f: Graphics.frameCount });
        _playSe.call(this, se);
    };
    // music changes and a wall-clock stamp for every rendered frame, so the clip can be retimed to 60 fps
    window.__bgm = [];
    var _playBgm = AudioManager.playBgm;
    AudioManager.playBgm = function(bgm, pos) {
        if (bgm) window.__bgm.push({ name: bgm.name, volume: bgm.volume, pitch: bgm.pitch, f: Graphics.frameCount });
        _playBgm.call(this, bgm, pos);
    };
    window.__fl = [];
    var _render = SceneManager.renderScene;
    SceneManager.renderScene = function() { _render.call(this); window.__fl.push([Date.now(), Graphics.frameCount]); };
    // a white flash marks a known wall-clock moment in the recording
    window.syncFlash = function() {
        var d = document.createElement('div');
        d.style.cssText = 'position:fixed;left:0;top:0;right:0;bottom:0;background:#fff;z-index:2000';
        document.body.appendChild(d);
        window.__flashOn = Date.now();
        setTimeout(function() { d.remove(); window.__flashOff = Date.now(); }, 600);
    };
    window.__errors = [];
    window.addEventListener('error', function(e) { window.__errors.push(String(e.message || e)); });
    var cap = document.createElement('div');
    cap.style.cssText = 'position:fixed;left:0;right:0;bottom:26px;text-align:center;white-space:nowrap;pointer-events:none;font:600 24px FellPica,"IM Fell English",serif;color:#34241c';
    window.caption = function(text) {
        cap.style.zIndex = '1000';
        if (document.body.lastChild !== cap) document.body.appendChild(cap);
        cap.innerHTML = text ? '<span style="background:#f4ecd8;border:3px solid #34241c;border-radius:14px;padding:6px 18px">' + text + '</span>' : '';
    };
})();
