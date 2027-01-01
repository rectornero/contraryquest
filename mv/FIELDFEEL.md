# CQ_FieldFeel: how walking around feels

Nero, 1 Jan 2027: "With accessibility in mind, implement the ones that don't hinder the player." From the movement idea
list (reference: Omori, also made in MV: personality comes from the walk, followers and small reactions, not a new
movement system) this builds ideas 1 to 5 and skips 6 (skids and sloppy turns when running).

**Rule for every part: looks and sound only.** Nothing here changes tile movement, speed, collisions, control timing
or events. The bench checks this: the same keys give the same position on every frame with every effect on, off, or
with Reduced motion.

| # | Idea | What it does | Notes |
|---|---|---|---|
| 1 | Lazy walk and run | Walk styles per actor (`lazy`, `plain`, `brisk`). Nero is `lazy`: a small forward slouch and a heavy 1 px step. Running leans in more as he picks up speed. Letting go after a run gives a stumble-stop (a small overshoot and settle). | The stop is drawn after the game has already stopped him; a key press moves him on the same frame. |
| 2 | Idle moments | Stand still 6 s: Nero yawns, the next follower catches the yawn, another looks at him. 8 s later he scratches his head. 8 s later he sits down and the party sits with him. | Any key, touch, event or message ends it in the same frame. Never during events or messages. |
| 3 | Followers with opinions | Followers sway up to 3 px out of the perfect line, turn to look during idle moments, and hop to catch up when the party starts moving again. | Sprite offsets only; followers stay on their tiles and never block (MV followers pass through). |
| 4 | Footsteps by floor | Grass, dirt, stone, wood and water sounds (three takes each, small pitch changes) with dust, grass bits, grit or a splash ring under the feet. | Our own sounds: `mv/tools/make_step_sounds.py`. |
| 5 | Bump reaction | Walking into a wall or person: a 2 px nudge toward it and back, a soft thud, small ink impact lines. Running into it: a 3 px nudge and a tiny screen nudge. Once per push, not every frame. | The game's own move code runs first and decides everything; no lockout. |

## Settings (our own page, no stock window)

Options gets one line, **Field feel ›**, that opens our paper-and-ink page (also `FieldFeel options` as a plugin
command). Saved with the game's config.

| Setting | Values | Default |
|---|---|---|
| Walk and run feel | Off / On | On |
| Idle moments | Off / On | On |
| Follower drift | Off / On | On |
| Footsteps and bumps | Off / Soft / On | On |
| Screen shake | Off / Small / Full: scales **every** shake in the game (battles too) | Full |
| Reduced motion | Off / On: keeps poses and sounds, stops bobbing, leaning, swaying, hops, dust puffs, bump nudges and our screen nudge | Off |

Other plugins can read `ConfigManager.cqffCalm` (reduced motion) and `ConfigManager.cqffShake` (0-2).

## Art: placeholders until the hand-drawn frames exist

No AI art on characters, and the parts doll (PR 17) needs a hand-drawn base first, so the poses are **placeholders**
made by moving the existing frame: the yawn is a small stretch, the scratch a 1 px wiggle, sitting a squash, plus small
ink marks for the yawn, scratch and bump. When drawn frames exist, list them in `Drawn sheets` and they replace the
placeholders with no code change:

- `Nero_idle.png`: 4 frames across, 3 rows (yawn, scratch, sit; sit holds its last frame), each cell the size of the
  character's frame (48x72 for the stretched cast), facing the camera.
- `Nero_run.png`: one character's walking layout (3 patterns x 4 directions) drawn as a run.

Parameter line: `Nero=idle:Nero_idle,run:Nero_run`. A missing file only warns in the console and keeps the placeholder.

## Floors

First match wins: `Region floors` (`5=wood`), terrain tag (`<floor 1: wood>` in the tileset note, or
`Terrain floors`), map note `<floor: stone>`, tileset note `<floor: wood>`, bush tiles (grass), then a guess from the
tile's colour (green grass, blue water, grey stone, brown dirt outdoors or wood on tilesets matching
`Indoor tilesets` or maps with `<indoor>`; indoors green never reads as grass, it looks at the tile below), then
`Default floor`. The colour guess means most maps need no tagging; tag
only where it guesses wrong (for example a red carpet).

## Install in a game copy

1. `js/plugins/CQ_FieldFeel.js`, after CQ_MapLook if both are on (either order works; both keep each other's scale).
2. Copy `mv/assets/se/CQFF_*.ogg` and `.m4a` to `audio/se/`.
3. Set `Font` to the game's own font (ContraryQuest: `FellPica, FellEnglish, GameFont`, like CQ_BookUI), and `Walk styles`
   for the cast.

### With the plugins ContraryQuest already runs

- **YEP_FootstepSounds** (on in the game): with `Yanfly footsteps = party` (default) our floor sounds replace Yanfly's
  for Nero and the followers, so steps never double; townsfolk keep Yanfly's steps. `keep` leaves Yanfly's alone and
  turns ours off. Either way the Footsteps setting on our page still silences the party's steps.
- **YEP_OptionsCore** (on): the "Field feel ›" line joins the `Visual` category (the first category if there is no
  Visual), and so also shows under `All`. CQ_BookUI paints the Options screen, our page keeps its own paper look.
- **YEP_PartySystem** (on): followers come from the battle party, so add members with `addActor`, not by editing
  `_actors`, or they don't walk behind Nero.

## Cloud bench

Stand-in shapes only (no pack, RTP or Aekashics art), on RPG Maker MV's open-source core scripts (MIT):

```
git clone --depth 1 https://github.com/rpgtkoolmv/corescript /tmp/corescript
python3 mv/bench/fieldfeel/make_bench.py /tmp/corescript /tmp/ffbench/game          # add --drawn to test drawn sheets
node mv/bench/fieldfeel/run.js /tmp/ffbench/game /tmp/ffbench/out check             # checks + screenshots
node mv/bench/fieldfeel/run.js /tmp/ffbench/game /tmp/ffbench/clip clip             # walk-through video + sound log
python3 mv/bench/fieldfeel/make_clip.py /tmp/ffbench/clip /tmp/ffbench/game out.mp4 # 1080p clip with its sounds
```

Bench results, 1 Jan 2027: same position on all 108 compared frames with effects on, off and Reduced motion; floors
read dirt, grass, stone, wood (terrain tag), water (colour) and dirt along the lane; holding into a wall for 40 frames
gives one bump and the player moves on the very next frame; one frame after a key press during the group sit, no idle
moment is left and the player is moving; Screen shake Off/Small/Full gives power 0 / 1.75 / 5 for a power-5 shake; drawn
idle sheet replaces the placeholder; no console errors.

### In a copy of the real game (pack art, never in git)

`mv/bench/fieldfeel-real/` runs the plugin inside a cloud copy of the actual ContraryQuest folder (data, js, fonts and
only the pictures and sounds the chosen maps ask for, copied read-only from the PC), beside all 255 plugins. The copy
lives in `/tmp` and is never committed. `Real_Boot.js` skips the title and puts the party on a map
(`index.html?map=3&x=20&y=11&party=1,5,6,7`).

```
node mv/bench/fieldfeel-real/run_real.js http://localhost:8123 /tmp/real check   # floors, Yanfly steps, bump, idle, Options
node mv/bench/fieldfeel-real/run_real.js http://localhost:8123 /tmp/realclip clip
python3 mv/bench/fieldfeel-real/make_clip_real.py /tmp/realclip <game copy> out.mp4
```

The cloud draws the full game at about 12 fps, so `clip` stops the game's loop and steps it one 1/60 s frame at a time,
keeping every second frame: the clip plays at true speed, and sounds are placed by the game frame they played on.

Real game, 1 Jan 2027 (Nero's House 1F and Fourleaves, party Nero, Aria, Laura, Charlotte): floors read wood in the
hall, stone in the kitchen, dirt and grass outside; no Yanfly `Move1` step from the party; one bump while holding into
a wall; the group sits when idle and any key ends it; "Field feel ›" shows under Options > Visual and opens our page;
Reduced motion turns on from there; no console errors.

Known limits (v0.1): poses are placeholders (see Art); events only get a walk style when tagged `<walk: lazy>`;
NPC footsteps are silent; not yet tried in the real game or beside CQ_Core, CQ_MapLook and the Yanfly plugins.
