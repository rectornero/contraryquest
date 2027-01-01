// Bench only: straight onto the map at 960x540; logs every sound effect for the clip's sound track.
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
        if (se && se.name) window.__se.push({ name: se.name, volume: se.volume, pitch: se.pitch, t: Date.now() });
        _playSe.call(this, se);
    };
    window.addEventListener('error', function(e) { window.__benchError = String(e.message || e); });
    // captions for the clip
    var cap = document.createElement('div');
    cap.id = 'cap';
    cap.style.cssText = 'position:fixed;left:0;right:0;top:12px;text-align:center;white-space:nowrap;z-index:99;font:600 22px "DejaVu Serif",serif;color:#3b2a1f;pointer-events:none';
    window.caption = function(text) {
        cap.style.zIndex = '1000';            // MV resets the z-index of elements it finds at start
        if (cap.parentNode !== document.body || document.body.lastChild !== cap) document.body.appendChild(cap);
        cap.innerHTML = text ? '<span style="background:#f7f0de;border:3px solid #3b2a1f;border-radius:14px;padding:6px 16px">' + text + '</span>' : '';
    };
    document.addEventListener('DOMContentLoaded', function() { document.body.appendChild(cap); });
    if (document.body) document.body.appendChild(cap);
})();
