# ConQuest's night on RPG Maker MV (CQ_Night)

ConQuest's survivors-style night, rewritten in JavaScript as an RPG Maker MV plugin and played on the game's own maps.
Nero's call (30 Dec 2026): ConQuest goes on MV for consistency, no Godot. The rules, numbers, cards and skill trees come
from the Godot game (rectornero/starchasers `conquest/`, 0.4.0, main `7f734f3`), which stays as it is.

## Files

| file | what it is |
|---|---|
| `plugins/CQ_NightData.js` | ConQuest's tables (cards, the six skill trees, echoes, difficulty, song parts). Generated, don't edit. |
| `plugins/CQ_Night.js` | The night: rules (`CQ.Night.Rules`, no drawing, testable in node), the stage read from the MV map, the view over the map's tilemap, the scene, plugin command. |
| `plugins/CQ_NightUI.js` | ConQuest's look: the glass HUD, the Setlist as sticker cards (Reroll, Laura's ledger, the skill tree, the bubble with the whole rule), pause and the end card on cream paper. Draws everything itself: no MV window or window skin shows during a night. |
| `assets/img/cqnight/stickers/` | 90 sticker pictures for the Setlist cards and the skill tree (every card and tree skill). |
| `assets/img/cqnight/icons/` | Lucide icons as white 96 px PNGs, tinted when drawn. |
| `assets/fonts/cqnight/` | Nunito, Oxanium and Pixelify Sans with their OFL texts. |
| `tools/ui_assets.js` | Copies the stickers and fonts from a ConQuest checkout and draws the icons: `node tools/ui_assets.js <starchasers>/conquest` |
| `data/CQ_Night.json` | The game copy of the config (stages, actor ids, echo pictures, sounds, result variables). |
| `data/CQ_Night.bench.json` | The cloud bench's config (stand-ins). |
| `tools/make_data.py`, `tools/gd2json.py` | Rebuild `CQ_NightData.js` from the Godot tables: `python3 tools/make_data.py <starchasers>/conquest/scripts/night [<sticker branch>/conquest/scripts/night/stickers.gd]` (the second file gives the short card words) |
| `tests/rules_check.js` | Plays whole Auto nights with the rules only, on a stand-in canal map, and checks they hold together. |
| `tests/canal_map.js` | The stand-in canal quarter (60 x 40 tiles) until the real Enetia map comes from the PC. |
| `bench/` | A tiny MV game made from the MIT corescript and drawn stand-ins (`make_bench.py`), and a Playwright driver (`run.js`). |

## How the map becomes the stage

- Every tile with no passable direction is a wall. A tile walkers can't cross but boats can is water: walkers stop at
  the bank, eels and gulpers swim (and gulpers swim faster in it). Shots fly over water and stop at walls.
- `regions` in a stage's config can force a region id to `solid`, `water` or `floor` where the tiles say otherwise.
- Events named Lamp or Lantern, or with `<night lamp>` in the note, light the night and draw the moths. The map's
  events and the player sprite sit the night out (hidden); nothing on the map changes.
- Units stay ConQuest's (a 1920 x 1080 view), so every tuned number is the Godot one. One 48 px tile = 72 units.
- Echoes come in from off screen. On a map smaller than ConQuest's meadow they come in from the farthest open spot.
- `tune` (per stage) scales the crowd: `spawn` (how many) and `cap` (how many at once). Narrow streets are harder than
  the open meadow, so a town stage wants less than 1.

## Enetia (Episode 3, the canal city)

- The local echo is the **Gulper**: it swims under, its ring shows where it will snap up, then it sits dazed.
- The Drop's boss is **the Undertow** ("the water forgets which way is down"): a tide ring (stand close in or past the
  band), the Pull (it drags the lead in, then snaps shut; walk away), a wave lane (step out; it sits dazed after, hits
  land 1.5x), and a call for eels and mites. At half breath it cracks: two rings, three lanes, a faster beat.
- Crew lines at dawn and at a nap mention Enetia, not Sonnet. Wilhelm (Episode 3) can be the partner (a heavy blow up
  close).

## Use in the game

1. Copy `plugins/CQ_NightData.js`, `plugins/CQ_Night.js` and `plugins/CQ_NightUI.js` to `js/plugins/`, and add them in
   the Plugin Manager in that order. Copy `data/CQ_Night.json` to `data/`, `assets/img/cqnight/` to `img/cqnight/` and
   `assets/fonts/cqnight/` to `fonts/cqnight/`.
2. In `data/CQ_Night.json`: the Enetia map id and start tile, actor ids for each crew member (their map sprite is used),
   and echo pictures (`"mite": {"image": "<enemy picture>", "folder": "enemies"}`; Aekashics pictures stay on the PC).
3. Start a night from an event: plugin command `CQNight start enetia nero aria normal`, or script
   `CQ.Night.start({stage: "enetia", lead: "nero", partner: "aria", diff: "normal"})`. The score and dawn (1/0) go to
   the variables named in `variables`. A title command for testing: plugin parameter `Title command`.

Keys: arrows/WASD walk (or hold the mouse or a finger), Shift or right mouse hushes, E plays the Bond Skill, Esc pauses.
In the Setlist: 1, 2 or 3 takes a card (or arrows and Enter, or click it; on a phone the first tap reads a card and the
second takes it), R rerolls (+15 Volume), H keeps the card you are reading in Laura's ledger, L takes the held card.
The pause button and the Duet panel can be tapped too.

## The look

ConQuest's own (Lux, `conquest/scripts/core/lux.gd` and `scripts/night/stickers.gd` on the sticker branch
`claude/project-thread-bnxtic`, PR 260, 22 Dec): paper cards with a hard drop, ink words, terracotta for what to press,
sage for new skills, the HUD in dark glass with a gold rim. Layout is ConQuest's 1920 x 1080 page, drawn at the game's
size. The rules stay main's 0.4.0 (Harmony at Lv 4, Reroll costs Volume); only the look comes from the sticker branch.

## Licences

| what | source | licence |
|---|---|---|
| Stickers (`assets/img/cqnight/stickers/`) | ConQuest's own sticker art, made on Nero's account (ConQuest LICENSES CQ-027) | Studio's own, UI objects only |
| Nunito, Oxanium, Pixelify Sans | Google Fonts copies in ConQuest (CQ-001, CQ-002, CQ-028) | SIL Open Font License 1.1 (texts beside the fonts) |
| Icons (`assets/img/cqnight/icons/`) | Lucide, drawn to PNG by `tools/ui_assets.js` (CQ-025) | ISC (`LICENSE-lucide.txt`) |

## Checks

```
node tests/rules_check.js [nights per lead] [spawn] [cap]      # whole Auto nights, rules only (about 0.05 ms a step)
python3 bench/make_bench.py <corescript checkout> /tmp/nightbench
node bench/run.js /tmp/nightbench /tmp/nightshots keys laura wilhelm     # keyboard, number keys and mouse flow
node bench/run.js /tmp/nightbench /tmp/nightauto auto aria nero 4        # one Auto night with screenshots
```

Auto dawns, Normal, 30 Dec: open meadow (same size as ConQuest's) 17 of 24 nights, the Godot game's own target is
65 to 85% (69% measured there with map events). Stand-in canal quarter with `tune` 0.75/0.8: 9 of 18.

## Not ported yet

ConQuest's meadow events and Lost Pages, breakables, Riders and Remixes, the Tour, the Encore after dawn, achievements,
growth (character skill trees between nights), the other bosses (Megimander, Lampwing, Old Clapper) and the other
stages' local echoes (wisp, fizz, horn), drawn effects and music. Sound effects are named in the config (`sounds`) and
stay silent until set. The rules for all of these are in the Godot code and can follow the same way.
