# Character menu test (CQ_CharSheet, RPG Maker MV)

TEST ONLY. Ports the Starchasers character sheet (gear menu A) into MV:
picture left, stat meters with a gear segment, skills as cards, gear slots.

- `js/plugins/CQ_CharSheet.js`: the plugin (replaces Status, opens Equip on the sheet's gear page).
- `img/system/CQ_Window.png`: our own code-drawn window skin (no stock RPG Maker look), made by `tools/make_windowskin.py`.

Install only into the test copy `Desktop\Claude\ContraryQuest\menu-test`, never into
`Documents\Games\ContraryQuest`. Character pictures come from the Popular Fantasy
Character Pack on the PC through `<CQ Sheet Picture>` notetags; no pack art is kept in git.
