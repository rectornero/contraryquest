# Monster DB for Contrary Quest (31 Dec 2026)

A **Monsters** module for TZERØ StoryWeave / RPG Weaver, a still-monster motion plugin for the game, and a catalog
tool. Our own code. No pack art is in here: every picture is read from Nero's folders at runtime and drawn in his
browser only. Aekashics pictures were catalogued from file names, byte sizes, PNG header sizes and DragonBones JSON
text, never opened, viewed or uploaded.

## What's in the box

| Path | What it is |
| --- | --- |
| `storyweave/js/mod-monsters-model.js` | Catalog builder: groups pictures per monster, joins "(Batch)" versions, matches DragonBones rigs to pictures, finds faces and portraits, reads which enemies use what. No DOM. |
| `storyweave/js/mod-monsters.js` | The Monsters view (key **O**): shelf, filters, detail, code-motion lab, rig player, note tags, "Put on #N enemy" (kept aside in `SW.edit` like every other change). |
| `storyweave/js/mod-monsters-motion.js` | The motion math. **Same file** as `mv/CQ_MonsterMotion.js` (outside MV it only defines `CQMotionMath`). |
| `storyweave/css/mod-monsters.css` | Styles, core tokens only. |
| `storyweave/tests/mod-monsters.test.mjs` | Node tests for the model and the motion math (`node --test tests/mod-monsters.test.mjs`). 7/7 pass in the browser runner (`dev/test.html`); Node isn't on the PC. |
| `mv/CQ_MonsterMotion.js` | Game plugin: `<CQ Idle: breathe>` etc. on an enemy's note. Breathe, float, sway, hop, jelly, flutter, lean, flicker, shiver, pulse, bend (a real soft mesh, `PIXI.mesh.Plane`), and a flinch or squash when hit. |
| `prototype/index.html` | Test bench: the game's own pixi 4.5.4, a stand-in `Sprite_Enemy`, the real plugin, six code-drawn placeholder monsters. |
| `tools/catalog.py` | Same catalog as a command (CSV / JSON / summary), stdlib only. |
| `dev/` | `build_dev.py` (StoryWeave + this module, without touching StoryWeave), `http-handle.js` (folder stand-in over a local server), `test.html` (browser test runner). Not for shipping. |

## Putting it into StoryWeave

1. Copy `storyweave/js/*`, `storyweave/css/mod-monsters.css` and `storyweave/tests/mod-monsters.test.mjs` into the
   StoryWeave folder.
2. `index.html`, under `<!-- module styles -->`:
   `<link rel="stylesheet" href="css/mod-monsters.css">`
3. `index.html`, under `<!-- modules -->` (this order):
   ```html
   <script src="js/mod-monsters-motion.js"></script>
   <script src="js/mod-monsters-model.js"></script>
   <script src="js/mod-monsters.js"></script>
   ```
4. `MODULES.md`: shortcut letter `o` is claimed by the monster thread (Monsters).

The module needs the project opened with **Open** in Chrome or Edge (a folder it can list). The first visit reads
names and sizes of about 4,000 files (seconds); after that it remembers until the folders change. **Add the dlc
folder** lists the other packs' monsters too. The rig player loads `pixi.js`, `dragonBones.js` and
`dragonBonesPixi.js` from the game's own `js/libs` at runtime.

## Putting the plugin into the game

Copy `mv/CQ_MonsterMotion.js` to `js/plugins/` in a game copy, add it after the Yanfly battle plugins, then put
tags on enemies (the Monsters view writes them; "Put on #N" keeps them aside until **Write to a game copy**). Don't
mix with Yanfly's `<Breathing>`/`<Floating>` on the same enemy. Enemies with `<DragonBone: …>` are skipped.
Known limit: while a monster *bends*, MV's white hit flash follows the mesh only in WebGL.

## What the catalog found (Nero's folders, 31 Dec)

- **1,839 monsters** in the project: 1,806 front pictures, 1,828 side-view, 168 "(Batch)" versions (161 the same
  size as the plain one: alternate takes, not animation frames). The `ContraryQuest-Enhanced` folder inside the
  project is a mirror of the same pictures.
- **250 DragonBones rigs** (Aekashics, `dragonbones_assets/`): **247 monsters rigged**, 240 matched to a picture
  (206 sure, 30 likely, 4 guesses to check) and 10 rigs with no picture of their own (they carry their own art).
  Every rig has Idle; most have Damage and Attack A–E. 245 use soft meshes.
- **247 of 250 rigs play** with the game's DragonBones 5.0 runtime. FatherTime, NubraLion and Saggitarius are saved
  as 5.5 and need a re-export. Seven have an armature spelled differently from the files (Baetylus, Cyberwolf,
  DAidarabotchi, GoblinMgun, mechascorp, valdrekk: capitals only; Nage: the armature is "Nahe").
- **36 monsters are in the game now**; 4 of them already have a rig: Ghost (Erasure), Ghost Living Armor (Hollow
  Warden), Mythical Stag Kyris (Guardian Lord), Trangor.
- 16 monster faces and 10 portraits in the project match monsters (bosses mostly).
- dlc folder: 365 more monsters from other packs (RPG Maker FES 248, DS Resource Pack 36, MV RTP 35, Popular Fantasy
  Character Pack 18, samples). No skeleton files there. The only layered sources are the Popular Fantasy Character
  Pack PSDs (36, characters, not monsters): good for a cut-out rig of the cast later.

## Tried in a copy of the game (2026-12-31)

Done in `monster-db/gametest`, my own copy (the real project was not touched). `tools/gametest_setup.py` makes the changes again from scratch.

- **Rigs:** Ghost, Living Armor, Mythical Stag and Trangor play their idle in battle, attack, flinch and go back to idle. With this game's KELYEP settings (Replace Battler Sprite and Auto-Preload on) the note tags alone are enough. Two things the plugin's help doesn't say: it plays "walk" when a battle starts, so `<DragonBone Ani Walk: Idle>` is needed or the rig stands still; and its default size is half, so `<DragonBone ScaleX/ScaleY>` = picture height / rig height. The Monsters module now writes both.
- **Code motion:** Slime (hop + jelly), Bat (flutter) and a Ghost copy (float + flicker) move in battle and flinch when hit, with no drift over thousands of frames. YEP_X_AnimatedSVEnemies already "breathes" every enemy and sets the size every frame; the plugin now switches that off for enemies with a CQ tag and works with it for the rest.
- Captures are in `monster-db/captures/` (rigs-*.png, motion-*.png).
