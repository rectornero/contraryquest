// Bench only: straight onto the map at 1280x720.
(function() {
    SceneManager._screenWidth = 1280; SceneManager._screenHeight = 720;
    SceneManager._boxWidth = 1280; SceneManager._boxHeight = 720;
    Scene_Boot.prototype.start = function() {
        Scene_Base.prototype.start.call(this);
        this.checkPlayerLocation();
        DataManager.setupNewGame();
        SceneManager.goto(Scene_Map);
    };
    window.addEventListener('error', function(e) { window.__benchError = String(e.message || e); });
})();
