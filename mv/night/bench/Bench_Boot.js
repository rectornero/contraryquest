// Bench only: skip the title and drop straight onto the canal map (add ?title to see the title).
(function() {
    // CQ runs at 1280x720
    SceneManager._screenWidth = 1280; SceneManager._screenHeight = 720;
    SceneManager._boxWidth = 1280; SceneManager._boxHeight = 720;
    Scene_Boot.prototype.start = function() {
        Scene_Base.prototype.start.call(this);
        SoundManager.preloadImportantSounds();
        this.checkPlayerLocation();
        DataManager.setupNewGame();
        if (location.search.indexOf('title') >= 0) {
            SceneManager.goto(Scene_Title);
        } else {
            SceneManager.goto(Scene_Map);
        }
        this.updateDocumentTitle();
    };
    // Errors show on the page instead of freezing silently.
    window.addEventListener('error', function(e) { window.__benchError = String(e.message || e); });
})();
