# Field feel in a copy of the real game

Pack art never goes in git. To rebuild the copy: stage from the PC (read-only) `data/`, `js/` (core, libs, plugins),
`fonts/`, `index.html`, and the pictures and sounds the maps ask for (run `run_real.js check` against a local server and
stage whatever comes back 404). Then copy `mv/plugins/CQ_FieldFeel.js` and `Real_Boot.js` into `js/plugins/`, the
`CQFF_*` sounds into `audio/se/`, and add both plugins at the end of `js/plugins.js`. Serve the folder
(`python3 -m http.server 8123`) and see `mv/FIELDFEEL.md` for the commands.

Only maps without Aekashics foes are used here (Nero's House, Fourleaves).

## Checking beside other test plugins

`LENIENT=1 node run_real.js ... check` adds `?lenient=1`: a picture the cloud copy lacks (for example a CQ_PackArt standing picture) loads blank and is listed in `window.__missing` instead of stopping the game. Used on 1 Jan 2027 to run the check with the PC test copy's full plugin list (CQ_MapLook, CQ_CharSheet, CQ_MapBattle, CQ_Homestead, CQ_Night, CQ_PackArt): no errors, floors, steps, idle and the Options page all worked.
