# Artache StoryWeave

A visual story editor for Contrary Quest (RPG Maker MV). Nero reads and traces the story on maps, threads and cards,
without opening map events. One page that runs from disk in Chrome or Edge on the PC: no server, no network, no cost.

## Open it
Double-click `index.html` (Chrome or Edge). Then pick **Open my MV project** and choose the folder that holds
`Game.rpgproject`, or **Try the demo village** to learn the tool. Next time, **Reopen** brings back the same folder,
the step, the map and your notes. StoryWeave only *reads* the MV project. Drafts and notes go to a story folder you
choose (default plan: `Desktop\Claude\ContraryQuest\story`).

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
  reaches, steps nothing waits for, doors to missing maps, story events that never wake, choices nobody remembers).
- **Find** (`Ctrl K` or `/`): maps, events, lines, choices, flags, proposal lines, or a step number.

"Awake" is a best guess: a flag counts as on (and an item as held) once the page that sets it has run, judged by the
step that page moves the story to. Variables other than the story step are not tracked yet.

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
