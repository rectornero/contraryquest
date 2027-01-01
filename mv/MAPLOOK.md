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
| Lights | Warm glow, stronger at evening and night, drawn above the grade. | `<light: 96>` or `<light: 96 #ffc070 -24>` in a note or page comment; `Light sheets` |
| Balloons | Our paper-and-ink balloons for Show Balloon Icon (same ids 1-10). | `Own balloons` |
| Tall sprites | Body stretch: the top `Head rows` of a cell stay as drawn, the rows below are spread over a taller cell. | `Tall actors` (`Nero=11`), `Tall sheets` (`PFC_01:2=11`), `Head rows` (29 of 48) |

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
