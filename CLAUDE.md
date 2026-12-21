# Contrary Quest: notes for Claude sessions

- Nero's comedy RPG, rebuilt in Godot 4.5.1 (GL Compatibility, GDScript) after the RPG Maker MV version (Nero, 13 Dec 2026).
  Project memory notes `contrary-quest-rpg-*` hold the canon, tone and studio rules; the old MV game stays on Nero's PC
  as a reference only.
- Screens are built in code from one style toolkit, `scripts/ui/ink.gd` (Storybook look: dark ink on warm paper).
- Story lives in Quest Script files (`story/**/*.qs`), Nero's plain-text format. Keep the format readable on a phone:
  `Who (mood): line`, `? choice`, `! action`. Story Step numbers keep the MV ranges (prologue 0-4000, Ep 1 5000-5800 ...).
- Rules the checks enforce (`./run.sh check`, run before every push): every Story Step has a hint (max 120 characters)
  with a pin that exists; a closed exit always has a `@talk` that says why (no silent gates); every item has a name in
  Nero's voice in `data/items.json`; Day 1 plays through.
- Tone: irony, trust the reader. The last line of every quest giver states the next task. The hero's name joke is never
  said anywhere. No easy mode. Busts never breathe.
- Art: only new generated art, converted from our own Starchasers cast (its LICENSES SC-101). Never RPG Maker RTP, DLC,
  generator parts, the Popular Fantasy Character Pack or Aekashics art, and never the old pack-derived looks (Starchasers
  SC-304). Every asset gets a row in `LICENSES.md` before it goes in; every AI upload comes from `ai-allowlist/` with a
  line in `provenance.log`. Until art is approved, the game shows marked stand-ins, and reports say so first.
- No servers, no network calls, no timers or schedules. Work on branches; `main` changes only with Nero's OK.
- Builds: `.github/workflows/release.yml` runs only by hand or on a `vX.Y.Z` tag (Actions minutes are shared: claim the
  Actions lock on the Artache Switchboard first). Releases only with Nero's OK. Never change the signing key without him
  (`tools/release/README.md`). `story/` and `data/` are plain files: keep them in the presets' include filter.
