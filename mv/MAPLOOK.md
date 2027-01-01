# CQ_MapLook: characters on the map without the stock RPG Maker feel

Nero, 1 Jan 2027: "Is there a way to make it not look like RTP, when it comes to characters on the map?"
Every map sprite we use (Popular Fantasy, REFMAP, Dark Fantasy, DS) is drawn on the RTP template: a 48x48 cell,
3 frames, 4 directions, about 43 px tall, about 1.8 heads. This plugin changes how those sprites are shown and
makes chosen characters taller. It draws everything itself and needs no files.

| Part | What it does | Where to set it |
|---|---|---|
| Shadows | Soft oval under every walking character. Not under `!` objects, tiles, vehicles or "below characters" events. Shrinks while jumping. | `Shadows`, `Shadow opacity`, `Shadow size`; `<no shadow>` in an event note or page comment |
| Breathing | A character standing still rises one pixel, then settles (one clean pixel, no wobble). | `Breathing`, `Breathing period` |
| Grade | Colour grade over the map (morning, day, evening, night, none) with a vignette; changes fade over one second. | `Grade`, `Grade variable` (1-4), map note `<look: evening>`, command `MapLook grade night` |
| Lights | Warm glow, stronger at evening and night, drawn above the grade. | `<light: 96>` or `<light: 96 #ffc070 -24>` in a note or page comment; `Light sheets` (`!fsm_Flame02=64 #ffb45a -48`; defaults cover `!Flame`, `!fsm_Flame01`, `!fsm_Flame02`) |
| Balloons | Our paper-and-ink balloons for Show Balloon Icon (same ids 1-10). | `Own balloons` |
| Tall sprites | Body stretch: the top `Head rows` of a cell stay as drawn, the rows below are spread over a taller cell. | `Tall actors` (`Nero=11`), `Tall sheets` (`PFC_01:2=11`), `Head rows` (31 of 48; measured on PFC_01/02 on the PC: chin at row 29 standing, 30 on walk frames) |

Commands: `MapLook on|off`, `MapLook grade <name|auto>`, `MapLook shadows on|off`, `MapLook tall on|off`.
Script: `CQ.MapLook.set({...})`, `CQ.MapLook.state()`.

Install in a game copy: `js/plugins/CQ_MapLook.js`, last in the plugin list. No database or map file changes.

Licence note (checked 1 Jan 2027): Gotcha Gotcha Games' Official DLC Terms, Art. 5, allow editing and processing
official DLC (including certified third-party packs such as Popular Fantasy and REFMAP) for your game; keep the
rights notice visible, never ship the pack files on their own (Art. 7). The stretch happens at runtime; no edited
pack file is written.

Known limits (v0.1): the grade needs WebGL (canvas mode shows the rest without it); night lights read pale on the
blue night grade; bushes cover more of a tall sprite, as with any taller sprite; free 8-way movement is not part of
this.

## Cloud bench

Stand-in shapes only (no pack, RTP or Aekashics art), on RPG Maker MV's open-source core scripts (MIT):

```
git clone --depth 1 https://github.com/rpgtkoolmv/corescript /tmp/corescript
python3 mv/bench/maplook/make_bench.py /tmp/corescript /tmp/mlbench/game
node mv/bench/maplook/run.js /tmp/mlbench/game /tmp/mlbench/out
```

## PC test, 1 Jan 2027 (test copy on Hephaestus)

- Installed last in the test copy with Tall actors `Nero=11`, `Laura=11`. Hash of the copied file matched.
- No console errors in about 20 minutes on Fourleaves, Market Town and the church. No clashes seen with Yanfly, CQ_BookUI, CQ_PackArt or the HUD. The HUD stays above the grade. Breathing keeps the scale from YEP_ScaleSprites.
- Update time: 0.68 ms off, 0.71 ms on, 0.72 ms at night. Same frame rate.
- Head rows 29 cut into the chin (chin sits on row 29 when standing, row 30 on walk frames), so the default is now 31.
- REFMAP candles are `!fsm_Flame01/02`, now in the default Light sheets. Wall sconces glowed about one tile low; give that sheet its own offset in Light sheets (for example `-48`) once we know which sheet the sconces use.
- The grade now follows the game clock: set `Grade variable` to the clock variable and `Grade map` to its values, such as `0-5=night`, `6-10=morning`, `11-16=day`, `17-19=evening`, `20-23=night`. A variable that holds text such as "Morning" works with no map. A `MapLook grade` command still overrides the clock, and `MapLook grade auto` goes back to it.
- The game has its own day/night in CQ_Core (variable 3 "Time Slot": 0 Morning, 1 Noon, 2 Afternoon, 3 Evening, 4 Night; screen tint at every slot, a dark layer with lit circles and lamp glows at evening and night). Test copy uses `Grade variable` 3 and `Grade map` `0=morning`, `1-2=day`, `3=evening`, `4=night`. With both at full strength, night measured 34 (CQ_Core alone 46, no tint 114). `Grade strength` (0-100) and a smaller `Vignette` stop the two from stacking. `CQ.MapLook.set({ gradeStrength: 40, vignette: 10 })` tries values live.
- Tuned in the test copy (option a, CQ_Core keeps day/night): `Grade strength` 50, `Vignette` 10, `Grade map` `0=morning`, `1-2=day`, `3=evening`, `4=lamplight`. Our night grade darkened the picture at any strength, so night uses `lamplight` (no colour change, full lamp glow). CQ_Core cuts lit circles but draws no lamp glow of its own, so our Lights stay on. Most of the evening orange is CQ_Core's own evening tint.
