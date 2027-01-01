# Contrary Quest (RPG Maker MV): plugins made in this repo

The game itself lives in RPG Maker MV on Nero's PC. This folder holds the plugins and tools we write for it, so they
have a history and can be reviewed. No RPG Maker files, pack art (Popular Fantasy Character Pack) or Aekashics art go
in git.

## CQ_MapBattle (feel test, 30 Dec 2026)

Battles that happen on the map itself, with the Starchasers battle feel ported from `rectornero/starchasers`
(`docs/COMBAT-FEEL.md`, `scripts/battle_motion.gd`). Nero asked for a test of how it feels; not every Starchasers
mechanic comes over.

What it does:

- Walk into a foe and the fight starts right there: the camera closes in, a light grid appears on the real map tiles,
  the party steps out of the walking line, the foes (enemy battler pictures, Aekashics in the game) stand on tiles.
- Phases that act at once: the crew moves in any order (each friend moves, then acts immediately), then each foe side.
  Each phase opens with a banner in our own words.
- Foe intents: a crosshair over each friend a foe is aiming at (x2, x3), never how hard. Foes keep their target
  (intents don't lie): step out of reach and the foe only walks closer.
- Impact (COMBAT-FEEL rule 1): white flash and 14 px knockback on every hit, hit-stop of
  `0.05 + 0.06 * min(share / 0.5, 1)` s (+0.022 s on crits, cap 0.132 s), hit sound pitched by weight.
- Numbers sized by the share of HP a hit took, red on the party, cream on foes, gold on crits, stacked so they never
  cover each other (rules 2, 3).
- Crits use Nero's 2 Dec look: a line of light across the field, a 4-point star, one dark impact frame, then the star
  shrinks as the line closes in. Foes never crit.
- Knock-outs: hit-stop, shake, 24 opaque pixel particles, collapse. The final blow: white flash, big shake, gold ring,
  zoom punch and 0.55 s at 0.2x speed (rule 7).
- Ultimates open with a cut-in: a slanted band with the character's picture (from `img/pictures`, else their face).
- Each actor has Attack, one skill, one ultimate (uses TP), Guard and Wait. Drawn effects play on the targets (since
  1 Jan 2027 drawn by CQ_BattleFX), with the Starchasers audio crew's own sounds.
- Losing gives a free Second Chance (CQ canon) with one hint picked from the fight.

No stock RPG Maker look (Nero, 30 Dec): the move menu, cards, banners and numbers are drawn by the plugin in our paper-and-ink style, with our own UI sounds. Fonts are plugin parameters (`Font face` / `Title font face`, optional files in `fonts/`), set to the game's own fonts on install.

Not ported on purpose: the 4-card deck and gacha pulls, Clauses, Duos, Duel stage, Calling cards, danger tiles.

Files that go into a game copy:

| file | from |
|---|---|
| `js/plugins/CQ_MapBattle.js` | `mv/plugins/CQ_MapBattle.js` |
| `data/CQ_MapBattle.json` | written per game (see `mv/data/CQ_MapBattle.bench.json` for the shape) |
| `js/plugins/CQ_BattleFX.js` | `mv/plugins/CQ_BattleFX.js`, one line BELOW CQ_MapBattle in the plugin list (see CQ_BattleFX below) |
| `img/system/CQFX_*.png` | `mv/assets/fx/` (Nano Banana, 1 Jan 2027, every file traced in `mv/assets/fx/PROVENANCE.md`) |
| `audio/se/CQMB_*.ogg` / `.m4a` | `mv/assets/se/` (Starchasers audio crew, `tools/audio/fx_punch.py`, our own; UI blips `CQMB_ui_*` from `mv/tools/make_ui_sounds.py`) |

The plugin adds moves to `$dataSkills` at load time from the config, and the config's `testMap` places foes on one
map at load time, so the game's database and map files stay untouched. A title command ("Battle test") jumps there.
Foes on any map: an event with the Note `<MB foe: ENEMY_ID>` (and `<MB group: NAME>`), trigger Event Touch, command
`MapBattle start`.

## CQ_BattleFX (skill effects, faints, banners, cutscenes; 1 Jan 2027)

Nero asked for skill effects and impact as good as Starchasers' (impact frames, enemy faints that depend on the enemy,
particles), phases at least as good as Starchasers' and ultimate cutscenes. `mv/plugins/CQ_BattleFX.js` goes below
CQ_MapBattle and only changes how fights look, never how they play. CQ_MapBattle has small hooks for it
(`MB.windup`, `MB.hitFx`, `MB.aftermath`, `MB.kit`, `MB.preloadMore`) and works alone without it.

- Every blow (Starchasers' grammar): flash in place for 2 frames, then the knock with a shiver, a drawn hit spark on the
  struck side, a burst of opaque pixel particles along the blow, chips of the foe's own pixels, dust on heavy hits.
- Impact frames: the first hit of an ultimate, crits and blows taking 38% of HP or more cut to black with white
  silhouettes and speed lines, then a white frame with black silhouettes (2 + 2 frames; the cards step away). Plugin
  parameter `Impact frames`; off under Calm effects.
- Skills: spells and heals open with a cast circle and gathering light; melee leans back; projectiles are drawn pixels
  with a trail; the move's strip plays on contact; an aftermath follows (embers, motes).
- Faints that fit the foe (11 styles): `shatter` (the foe's own pixels break and bounce), `melt`, `poof`, `flee`,
  `wisp`, `crumble`, `wilt`, `embers`, `bubbles`, `bow`, `boss`. Chosen by config `enemies[id].faint`, else the
  enemy's note `<MB faint: melt>`, else `boss` for bosses, else a guess from the name (slime melts, wolf runs off,
  ghost drifts up; parameter `Faint guess`), else `poof`. Every faint first keeps the blow's weight (white, a beat of
  stillness, a small shake). A friend who falls rests on the tile with circling stars until revived. Faints are soft:
  foes are beaten, never hurt on screen.
- Phase banners: an ink band slides in (gold edge for the crew, red for foes), the side's crest stamps in, the words and
  "Round N" wipe in, then it slides out.
- Ultimate cutscenes: gathering light with a closer camera, a slanted band over a drawn backdrop (recoloured per move:
  `cutinTone` on the ult, else from its effect), letterbox bars, streaks, the picture sliding in, name and move stamped
  in (OK skips), a white cut back, the blow, then the ult's aftermath (`ultFx`: `shock` or `pillar`).
- AI pictures: effects only, each strip separate so Nero can curate or redraw any one. Every file's tool, chat, date,
  prompt and cut command: `mv/assets/fx/PROVENANCE.md`. The first test's ChatGPT strips (`CQMB_fx_*`) are gone; their
  names still work and map to the new strips.

Reel: `node mv/bench/fxreel.js /tmp/bench/game /tmp/bench/reel` steps the bench frame by frame and saves every second
frame (banner, spells, a forced crit, three ultimates, all faint styles, a friend resting, the foe banner, a boss
faint); `ffmpeg -framerate 30 -i /tmp/bench/reel/f_%05d.png -pix_fmt yuv420p reel.mp4` plays it in real time.
`REEL_FAINTS=own` lets every foe faint its own way (guessed from its name, then its picture's file name).

Real-data bench: `python3 mv/bench/make_realbench.py /tmp/rbench/game <copy of the real project>` lays the real
Route 1 map, tiles, crew, faces, fonts and foes (Database ids 5-9 and 13) over a bench game, with only our two
plugins running. `--standin-foes` swaps the foe pictures for plain boxes of the same size (only their size is read),
for a twin run whose frames can be looked at; Aekashics pictures are never opened. Nothing from the real project
goes into git.

### The cloud test bench

`mv/bench/make_bench.py` builds a tiny MV game from RPG Maker MV's open-source core scripts
(github.com/rpgtkoolmv/corescript, MIT), data written by the script and plain stand-in shapes. `mv/bench/run.js`
plays it in headless Chromium (Playwright):

```
git clone --depth 1 https://github.com/rpgtkoolmv/corescript /tmp/corescript
python3 mv/bench/make_bench.py /tmp/corescript /tmp/bench/game
node mv/bench/run.js /tmp/bench/game /tmp/bench/out smoke   # auto-played fight, screenshots, errors
node mv/bench/run.js /tmp/bench/game /tmp/bench/out keys    # first turn by keyboard
node mv/bench/run.js /tmp/bench/game /tmp/bench/out film    # same fight recorded as video
```
