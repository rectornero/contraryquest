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
- Each actor has Attack, one skill, one ultimate (uses TP), Guard and Wait. Starchasers' drawn effects (slash, impact,
  thrust, mark, zap, debris, flourish...) play on the targets, with the Starchasers audio crew's own sounds.
- Losing gives a free Second Chance (CQ canon) with one hint picked from the fight.

No stock RPG Maker look (Nero, 30 Dec): the move menu, cards, banners and numbers are drawn by the plugin in our paper-and-ink style, with our own UI sounds. Fonts are plugin parameters (`Font face` / `Title font face`, optional files in `fonts/`), set to the game's own fonts on install.

Not ported on purpose: the 4-card deck and gacha pulls, Clauses, Duos, Duel stage, Calling cards, danger tiles.

Files that go into a game copy:

| file | from |
|---|---|
| `js/plugins/CQ_MapBattle.js` | `mv/plugins/CQ_MapBattle.js` |
| `data/CQ_MapBattle.json` | written per game (see `mv/data/CQ_MapBattle.bench.json` for the shape) |
| `img/system/CQMB_fx_*.png` | `mv/assets/fx/` (Starchasers SC-105-style drawn FX, AI-made, allowed for effects) |
| `audio/se/CQMB_*.ogg` / `.m4a` | `mv/assets/se/` (Starchasers audio crew, `tools/audio/fx_punch.py`, our own; UI blips `CQMB_ui_*` from `mv/tools/make_ui_sounds.py`) |

The plugin adds moves to `$dataSkills` at load time from the config, and the config's `testMap` places foes on one
map at load time, so the game's database and map files stay untouched. A title command ("Battle test") jumps there.
Foes on any map: an event with the Note `<MB foe: ENEMY_ID>` (and `<MB group: NAME>`), trigger Event Touch, command
`MapBattle start`.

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
