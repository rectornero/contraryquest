# Contrary Quest

Nero's comedy RPG, rebuilt in Godot 4.5 (GL Compatibility, 1280x720 landscape, PC and phone).
The first version was made in RPG Maker MV (Episodes 0 to 4); Nero chose Godot on 13 Dec 2026.

## Run it

Open the folder in Godot 4.5.1 and press Play. New game starts in Nero's house on Day 1.

- Walk: arrows or WASD, or tap/click a tile. Tap a person or a thing to walk up and talk.
- Talk or use: Enter, Space, Z or E. Next line: the same keys, or a click.
- H: show the current goal again. I: the Satchel.

## Checks

```
./run.sh check   # headless: Quest Script parses, maps, no silent gates, hints, items, Day 1 plays through
./run.sh shots   # screenshots into shots/ (needs xvfb-run)
./run.sh export  # Windows build into export/windows/ (needs the Godot 4.5.1 export templates)
```

## Builds

Windows zip and Android APK come from `.github/workflows/release.yml`, which only runs when started by hand or by a
`vX.Y.Z` tag (never on a push or a schedule). Patch notes live in `patch-notes/X.Y.Z.md`. Steps, signing key and cost:
`tools/release/README.md`.

## Layout

| Path | What |
| --- | --- |
| `story/**/*.qs` | Quest Script: the story, people, exits and gabs (format at the top of `scripts/qs/story.gd`) |
| `data/maps/*.txt` | map grids, one character per tile (`data/maps/LEGEND.md`) |
| `data/hints.json` | the "What now?" hint for every Story Step range, with its pin |
| `data/items.json` | item names in Nero's voice |
| `scripts/` | game code: `game.gd` state and saves, `qs/` Quest Script, `world/` map and people, `ui/` Ink toolkit, talk box, HUD |
| `tests/` | `check.gd` (headless), `shots.gd` (screenshots) |
| `export_presets.cfg`, `patch-notes/`, `tools/release/` | Windows and Android builds, release notes, test signing key |

## State (milestone 1)

Fourleaves, Day 1 of the Prologue, playable from waking up to bed. **Greybox:** the map colours, the
discs for people and the bust frames are stand-ins. They are replaced once Nero approves the art sample
(new art converted from the Starchasers cast; nothing from RPG Maker).
