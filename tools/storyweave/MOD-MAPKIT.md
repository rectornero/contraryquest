# StoryWeave modules: explorer, map editor, event editor, cutscene mover (30 Dec 2026)

Nero's asks (30 Dec, "Build all"): a game explorer (story nodes ↔ maps, events and people; maps linked by the game's
teleports, one click), a map editor (edit RPG Maker MV maps from our interface), a map event editor (script events that
go into MV), and a cutscene mover (walks, camera, fades, waits). All four are modules on the shared edit layer: they
change nothing on disk; every change goes to `SW.edit` (Ctrl Z / Ctrl Y), shows everywhere, and reaches the game only
through the core's "Write to a game copy" (backup first).

| Rail | Key | What it does |
|---|---|---|
| Explorer | X | Story moments in step order (or People). Click one: the step slider moves there, the map opens on that event, the card shows who speaks, who is on the map at that step, the script, what came before and what wakes up next, and the doors. The World graph shows every map joined by its doors (drag maps to arrange; positions are kept). Click a door on the map, or in the card, to walk through it: the map it leads to opens with the arrival tile marked. |
| Map editor | G | Paint with the project's own tiles: pen, box, fill, eraser, picker (or Alt + click), regions, shadows, stamps (drag across objects in the palette). Autotiles join up by themselves with MV's own rules. Layer Auto (ground on 1, objects on 3, else 4) or 1-4 by hand. Grid, passage and region overlays. Place name, tileset, size with an anchor (events move with the map), music, running, note. One stroke = one undo step. "+ New map" (name, size, tileset, where it sits in the map list, optionally covered with the picked ground tile) and "Copy this map"; rename a map or move it under another one. A new map is a `Map` put plus a `MapInfos` put in one undo step; the core's writer creates the missing `data/MapNNN.json` in the game copy. |
| Events | V | The map's events: add (double-click a tile or "+ Event"), add a door (pick the map and tile it leads to), drag to move, delete. Pages: add, copy, delete. Each page: when it's awake (story step, flags, self flag, item, actor), how it looks (sprite sheet, character, facing), how it starts and moves, and what happens as blocks: lines with face and name box, choices with a branch per option and a cancel branch, checks with "otherwise", battles with win/run/lose branches, move routes, and plain forms for flags, story step, items, gold, party, transfer (map and tile picker), camera, fades, tint, flash, shake, wait, balloons, animations, music and sounds, common events, plugin commands. Commands without a form are kept exactly as RPG Maker wrote them. |
| Cutscene | K | One event page played on the real map with a timeline (camera and screen, words, one lane per person). "Walk", then click tiles: the path turns corners by itself, Backspace takes a step back; speed, walk through, face at the end, wait. Camera, fade out/in, wait, balloon, shake, tint, place someone. Pick a bar to change, reorder or remove a step. Timing follows MV (a step at speed 4 = 16 frames, a fade = 24, lines show 1.5 s in the preview). "Player starts at…" sets where the player stands (preview only). |

Code: `js/mod-mapkit-model.js` (pure: autotile shapes, paint/fill/resize, event commands ⇄ blocks round-trip, teleports
and world graph, move routes, cutscene timeline; tests `tests/mod-mapkit.test.mjs`), `js/mod-mapkit.js` (shared map
stage, tile picker, readable command text), `js/mod-explorer.js`, `js/mod-mapedit.js`, `js/mod-events.js`,
`js/mod-cutscene.js`, `css/mod-mapkit.css`. Other tools can call `SW.views.explorer.openNode(mapId, eventId, page)`,
`SW.views.mapedit.open(mapId)`, `SW.views.events.open(mapId, eventId, page)`, `SW.views.cutscene.open(mapId, eventId, page)`.

Not yet: deleting a map, tile picker for event pictures that use a tile, editing a custom
move route of an event's page (shown, drawn only as a Set Move Route step), copy/paste of map areas.
