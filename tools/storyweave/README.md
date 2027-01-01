# TZERØ StoryWeave

A visual story editor for Contrary Quest (RPG Maker MV). Nero reads and traces the story on maps, threads and cards,
without opening map events. One page that runs from disk in Chrome or Edge on the PC: no server, no network, no cost.

## Open it
On the PC: double-click **`PLAY RPG Weaver.bat`**. It opens RPG Weaver in the browser straight onto the game
(`Desktop\Claude\RPGMaker\ContraryQuest`), with nothing to pick. Keep its black window open while you work; close it to
stop. It needs Python (the PC has it) and runs only on this computer (`127.0.0.1`, port 8787, or up to 8792 if busy).
- The game is only *read*. Notes and drafts go to `Desktop\Claude\ContraryQuest\story`; music and dlc monsters are read
  from `Desktop\Claude\RPGMaker`. "Write to a game copy" writes into a copy you put in
  `Desktop\Claude\ContraryQuest\weaver-copies` (backup first, as before). The server refuses any write into the game.
- It opens in its own window (Edge or Chrome app mode) with the zero icon. To keep it on the taskbar: in that window
  open the ⋯ menu → Apps → "Install RPG Weaver" (Edge) or "Install page as app" (Chrome), then right-click its taskbar
  icon → Pin to taskbar. The pinned icon opens the page; keep `PLAY RPG Weaver.bat` running (or start it first).
  `icons/weaver.ico` is there for a desktop shortcut to the .bat (shortcut → Properties → Change Icon).
- Different folders: copy `weaver-folders.example.ini` to `weaver-folders.ini` and write the paths there.
- Without the .bat: double-click `index.html` (Chrome or Edge), then **Open my MV project** and pick the folder;
  **Reopen** brings it back next time (the browser asks for permission again each visit).

## What it does now (30 Dec 2026)
- **Map**: every map drawn from the project's own tiles (autotiles included), NPC sprites from `img/characters`, a pin
  per event coloured by storyline (story, talk, door, other). Pins are solid when awake at the current story step and
  faint when asleep; a saffron dot marks what changes at this step. Zoom (wheel), drag, Fit, Names, Regions, "Only
  awake". Double-click a door to walk through it.
- **Event card**: each page as a script with faces from `img/faces`, choices as forks, actions as chips (step, flag,
  item, transfer, battle). Conditions are clickable (slide to that step, follow that flag). "Moves to / Then / Turns on /
  Checks / Goes to" links, and **My note on this event** (kept in this browser; Notes can save them to the story folder).
- **Story step slider** (top): drag through the story; ticks mark every step the story uses; `[` and `]` jump between them.
- **Weave**: steps left to right, maps as lanes, each story page a bead. Threads join the page that moves the story to
  a step with the pages that wake up at it. Pick a flag to see where it is turned on and where it is checked.
- **Story**: every story page in step order, read like a script, with the current step marked. **Save the story as
  text** writes one Markdown file per episode into `today/` in the story folder (stays on the PC), to read beside proposals.
- **Proposals**: Rolewrite-style branching drafts. Map of the branches, a player with faces, off-route dots on every
  option (0 expected … 3 way off) with the reason, a drift meter for the path, Back, and **Adopt this path as a draft**
  (writes an Office draft `.qs` into `drafts/` in the story folder). Grouped by each scene's `#! group:` line:
  **Episodes 0–4 · update proposals** (30 Dec: for each key moment, how it goes in the game today, then directions for
  the new theme: harder play, hidden skips, glitches in lore, the in-world summon gate) come first, then the four 21 Dec
  scenes (Episodes 5–8). Sources in `samples/`; rebuild with `python3 tools/build_samples.py samples/updates
  samples/drafts-2026-12-21`. New proposals: `.txt` files in `proposals/` inside the story folder.
- **Notes**: gentle notes on loose threads (flags turned on but never checked, checked but never set, steps nobody
  reaches, steps nothing waits for, doors to missing maps, story events that never wake, choices nobody remembers,
  story steps without a hint).
- **Scenes** (`E`, Nero's picks SW-1 to SW-7): write a scene with buttons, no code. Blocks: a line (who, any mood
  word, the words), narration, a choice (each option opens its own branch, drawn in its own colour) and actions (story
  step, flag, give/take item, go to map, hint, note, end). Drag ⋮⋮ or use ↑ ↓ to reorder. The face follows the mood:
  a word named for a face uses it, a word with the same feeling finds it, else the usual face; tap the face to name
  it. The preview plays the scene like the game: the map around the scene's spot, the message window with the face
  and name box, the choice window. ▶ plays from any block or branch. Scenes autosave in this browser; "Save to my
  story folder" writes `scenes/<id>.qs`.
- **Cast** (`C`): everyone with a face, their face sheets, the mood words for each face, the usual face, lines on
  the maps and in scenes. "Save cast.json" keeps the moods in the story folder.
- **Map, story layers**: the scene tray (drag a scene onto a spot; on an event it takes the event's name), ✎ scene
  pins, and markers for hidden skips, glitch spots and hints (+ Marker, then click the map). Saved in this browser.
- **Write my version**: ✎ on any proposal option opens that branch as a new scene in the editor.
- **Battles** (`F`): troops laid out by dragging monsters from the shelf onto the battle screen (drag to move, ✕ to
  take out, double-click = appears later), monsters tuned with sliders (stats, EXP, gold, actions and how often), a
  quick fight test for the party at any level (won %, HP left, turns, who hurts most, a verdict from "Too easy" to "Too
  hard", "Hard and fair" being the aim), and **Map fights**: each map's random fights (drag troops in, how often,
  regions, steps between fights, the map's overall difficulty), visible touch encounters and battles inside events.
- **Changes and Write to a game copy**: every data change is kept aside (the "N changes" chip, undo with Ctrl Z) and
  written only into a copy of the project Nero picks, after backing up each file it overwrites. See `MODULES.md`.
- **Find** (`Ctrl K` or `/`): maps, events, lines, choices, flags, proposal lines, or a step number.

"Awake" is a best guess: a flag counts as on (and an item as held) once the page that sets it has run, judged by the
step that page moves the story to. Variables other than the story step are not tracked yet.

## Claude's drafts and Rolewrite takes (1 Jan 2027)
- `data/claude-drafts/prologue.txt`: Prologue Day 1 in the Write format, from the Day 1 canon, on the real map names.
  In Write it is the dashed "Claude's draft" row under the Prologue. An empty episode takes it at once; otherwise the
  Weaver asks (Add after mine, or Replace mine with a backup in this browser and in `write/backup/`).
- `data/claude-drafts/rolewrite/*.txt`: Rolewrite takes. `#! scene: <name>` ties a take to a scene, so it shows as
  dashed cards under it (Play it, Take it, Steer). Takes that Claude writes into `rolewrite/` in the story folder
  are read too, once per project.
- After editing them run `python3 tools/build_drafts.py` (pages opened from disk can't fetch files) and
  `node --test tests/drafts.test.mjs`.

## Plan (approved by Nero, 30 Dec 2026)
0. Look sample (`mock/look-sample.html`). Done.
1. Map view. Done (read-only).
2. Weave view. Done (first version).
3. Visual scene editor: line, choice and action blocks; scenes dragged onto named spots; saves Quest Script v2. Next.
4. Checker as gentle notes. First version done.
5. Proposals lane. First version done (Nero's ✎ edits still to come).
6. CQ_StoryRunner plugin + named spots, tested in a backed-up copy of the project (needs Nero's OK to write there).

## Rules
No AI art: UI drawing only. Faces, tiles and sprites come from Nero's own project and are drawn in his browser only,
never copied into this repo or uploaded. Story spoilers stay on the PC. Nothing writes into the MV project before
step 6. The demo uses placeholder pictures drawn by code (`js/sw-demo.js`) and sample lines that are not canon.

## Code
Classic scripts on one global `SW` (ES modules don't load from `file://`). Data modules have no DOM and are tested in
Node: `node --test tools/storyweave/tests/storyweave.test.mjs`.
- `js/sw-mv.js` MV reader (events to readable scripts, story index) · `js/sw-tiles.js` map, sprite and face drawing
- `js/sw-check.js` gentle notes · `js/sw-rolewrite.js` Rolewrite parser and runner (from `tools/rolewrite/play.js`)
- `js/sw-samples.js` test proposals, made by `tools/build_samples.py` · `js/sw-demo.js` demo project
- `js/sw-app.js` shell, loading, slider, find · `js/sw-render.js` shared drawing · `js/sw-view-*.js` the five views

### Battles on the map (key F, default tab)

Nero, 30 Dec: fights happen on the RPG Maker tiled map; the battle screen is for focused duels and old-style fights.
"On the map" draws each map with its foes in the CQ_MapBattle format (`mv/docs/MAPBATTLE-DATA.md`): an event with
`<MB foe:ID>` / `<MB group:NAME>`, Event Touch, plugin command `MapBattle start`. Drag a monster from the shelf onto a
tile, drag foes to move them, pick a group chip so new foes join it (no group = joins every foe within `fightRadius`).
"Gone for good once beaten" adds the empty self-switch-A page; "stands still" sets moveType 0. Moves, reach, size,
magic, shots and boss go to `data/CQ_MapBattle.json` (created in the game copy if missing). "Test fight" runs the
whole group against the party. "Battle screen" and "Random" keep troops and encounter lists for the other fights.

### Sixteen moods (Art Desk face sets)

When a face sheet `Name.png` has a second sheet `Name_2.png` in `img/faces` (the Art Desk's 16-mood set), the face
picker shows both sheets with their mood names, and a line's mood word picks the face by itself: neutral, happy, sad,
cross, surprised, worried, thinking, shy on sheet 1; laughing, crying, smug, pouting, determined, confused, sleepy,
wink on sheet 2 (words as in `tools/artdesk/README.md`). Faces Nero names himself still win. Pack sheets without a
`_2` sheet work as before.
