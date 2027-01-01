// Bench only: straight onto the temple map at 960x540; logs sound effects; captions for the clip.
(function() {
    SceneManager._screenWidth = 960; SceneManager._screenHeight = 540;
    SceneManager._boxWidth = 960; SceneManager._boxHeight = 540;
    Scene_Boot.prototype.start = function() {
        Scene_Base.prototype.start.call(this);
        this.checkPlayerLocation();
        DataManager.setupNewGame();
        SceneManager.goto(Scene_Map);
    };
    window.__se = [];
    var _playSe = AudioManager.playSe;
    AudioManager.playSe = function(se) {
        if (se && se.name) window.__se.push({ name: se.name, pitch: se.pitch, t: Date.now() });
        _playSe.call(this, se);
    };
    // count every stock window the map scene makes, to prove the summon adds none
    window.__windows = 0;
    var _winInit = Window.prototype.initialize;
    Window.prototype.initialize = function() { window.__windows++; _winInit.apply(this, arguments); };
    window.addEventListener('error', function(e) { window.__benchError = String(e.message || e); });
    var cap = document.createElement('div');
    cap.style.cssText = 'position:fixed;left:0;right:0;top:58px;text-align:center;white-space:nowrap;z-index:1000;font:600 20px "DejaVu Serif",serif;color:#3b2a1f;pointer-events:none';
    window.caption = function(text) {
        cap.style.zIndex = '1000';
        if (cap.parentNode !== document.body || document.body.lastChild !== cap) document.body.appendChild(cap);
        cap.innerHTML = text ? '<span style="background:#f7f0de;border:3px solid #3b2a1f;border-radius:14px;padding:5px 14px">' + text + '</span>' : '';
    };
    document.addEventListener('DOMContentLoaded', function() { document.body.appendChild(cap); });
})();
