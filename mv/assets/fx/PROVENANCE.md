# Provenance of the AI pictures in `mv/assets/fx/`

Nero (1 Jan 2027): "We want to trace any AI art we use in the game." This file is that trace for the battle effects.
One row per file. Every file here is **unapproved**: open to Nero's curation or a redraw by hand, file by file. Each
effect is its own strip, so one can be replaced without touching the others (same name, same frame count; the cell
size may change, the plugin reads it from the picture's width).

## What made them

- Tool: **Nano Banana (Google Gemini image generation)**, in Nero's Chrome, taken through the Artache Switchboard
  (locks `nano-banana` and `nero-chrome`, claimed and released 1 Jan 2027, about 18:55 to 19:14 UTC).
- One Gemini chat for the whole batch: https://gemini.google.com/app/a28ef7d5d3e71c2b (the full wording of every prompt
  is kept there).
- Date: 2027-01-01, 18:59 to 19:14 UTC.
- Not ChatGPT / GPT Images (never used for our work since 30 Dec). No pack art (Popular Fantasy Character Pack,
  Aekashics, RTP, DLC) was shown to the tool or used as a reference; the prompts are words only. No characters and no
  monsters: effects, two crests and two backdrops only (AI is allowed for UI, animations, particles and small details).
- Raw downloads, untouched: `/mnt/project-files/ContraryQuest/battle-fx-2027-01-01/raw/` (file name = "raw" column,
  `log.txt` there has the time of each).

Prompt for every strip: a shared opening, then one subject line.

> Generate an image: pixel art game effect sprite sheet for a fantasy RPG. Crisp hard square pixels, no
> anti-aliasing, no blur, no soft glow, fully opaque colours, small limited palette. Flat pure green background
> (#00FF00) everywhere, no ground, no shadows, no text, no characters, no frame borders. Exactly 6 animation frames in
> one single horizontal row, evenly spaced, same size, with plain green gaps between them, reading left to right.

"magenta" rows asked for a flat magenta background (#FF00FF) instead of green (green-ish effects); the 4-frame rows
asked for 4 frames. The backdrops and the impact lines were asked as 16:9 pictures, not strips.

How a raw picture became a strip: `python3 mv/tools/fx_cut.py raw.png out.png FRAMES --bg green|magenta --down 2
--colours 32` (key out the background, remove the colour fringe, cut into equal cells, keep the shared box, halve the
size, hard alpha, reduce to 32 colours). The impact lines were keyed to white on transparent; the cut-in backdrop was
scaled to 672x378 and reduced to 64 colours. No pixels were drawn by hand.

Unused raws (kept for the record, not in the game): `06_heal_white` (white on green lost its edges; redone on
magenta as `06_heal`), `13_circle_filled` (came out as a filled disc; redone as lines only as `13_circle`).

| file | frames | cell | raw | background | subject (summary of the subject line) | used for | sha256 (first 12) | status |
|---|---|---|---|---|---|---|---|---|
| `CQFX_hit.png` | 6 | 55x55 | `01_hit_spark.png` | green | hit spark (impact star with sparks) | every blow's spark; faint opening; old names impact, zap_hit, mark | `421f9a205fb3` | unapproved |
| `CQFX_slash.png` | 6 | 53x71 | `02_slash.png` | green | sword slash arc | sword moves; old name thrust | `28df81906b77` | unapproved |
| `CQFX_fire.png` | 6 | 58x56 | `03_fire.png` | green | fireball explosion | fire moves; boss faint bursts | `059e564daae7` | unapproved |
| `CQFX_ice.png` | 6 | 54x69 | `04_ice.png` | green | ice crystals bursting | ice moves; old name crystal_shatter | `d1673a72a6d4` | unapproved |
| `CQFX_bolt.png` | 6 | 49x148 | `05_lightning.png` | green | lightning strike from above | bolt moves; old names zap | `3fc8add3aa1c` | unapproved |
| `CQFX_heal.png` | 6 | 50x132 | `06_heal.png` | magenta | healing sparkle rising | heals; old name flourish | `2aa13d0effc9` | unapproved |
| `CQFX_splat.png` | 6 | 59x46 | `07_splat.png` | magenta | slime splat | melt faint | `f7dcfa1da334` | unapproved |
| `CQFX_poof.png` | 6 | 53x52 | `08_poof.png` | green | smoke poof cloud | poof and flee faints; old name shutdown | `083b8b89ac47` | unapproved |
| `CQFX_wisp.png` | 6 | 30x144 | `09_wisp.png` | green | spirit wisp drifting up | wisp faint | `7614f1154325` | unapproved |
| `CQFX_crumble.png` | 6 | 58x63 | `10_crumble.png` | green | stone and dust crumbling | shatter and crumble faints, heavy-hit dust; old name debris | `4ed05ab8ead0` | unapproved |
| `CQFX_petals.png` | 6 | 55x62 | `11_petals.png` | magenta | leaves and petals scattering | wilt faint, petal moves | `dd1c75922ad9` | unapproved |
| `CQFX_dizzy.png` | 4 | 66x48 | `12_dizzy.png` | green | dizzy stars circling (4 frames, loop) | a friend resting after a fall; poof/flee faints | `12f96c9d7a00` | unapproved |
| `CQFX_circle.png` | 4 | 84x52 | `13_circle.png` | green | magic circle, lines only (4 frames, loop) | cast circle before spells and ultimates | `095ddfff8323` | unapproved |
| `CQFX_pillar.png` | 6 | 53x150 | `14_pillar.png` | green | pillar of light | ult aftermath (ultFx pillar), boss faint | `c25313d98514` | unapproved |
| `CQFX_shock.png` | 6 | 56x36 | `15_shock.png` | green | huge ground shockwave | ult aftermath (ultFx shock), boss faint | `4d0b1d4769ac` | unapproved |
| `CQFX_embers.png` | 6 | 52x76 | `16_embers.png` | green | embers rising | embers faint, fire aftermath | `5a555935bde7` | unapproved |
| `CQFX_bubbles.png` | 6 | 56x54 | `17_bubbles.png` | magenta | water bubbles | bubbles faint | `fd4e4b108f70` | unapproved |
| `CQFX_seals.png` | 2 | 94x113 | `18_emblems.png` | green | two crests: guild (lantern over crossed sword and staff, cream and gold shield) and monsters (red and plum shield, claw marks, small horned silhouette, not scary) | phase banners: frame 0 crew, frame 1 foes | `2ce09f392267` | unapproved |
| `CQFX_impact_lines.png` | 1 | 672x378 | `19_impact_lines.png` | black | black background with white speed lines, 16:9 | impact frames | `f09c5174c0c8` | unapproved |
| `CQFX_cutin_bg.png` | 1 | 672x378 | `20_cutin_bg.png` | - | ink-blue night sky with a golden vortex streaming diagonally, 16:9 | ultimate cut-in backdrop (recoloured per move in code) | `d88df0d8bf68` | unapproved |

## Removed

The first feel test's strips (`CQMB_fx_slash`, `_impact`, `_thrust`, `_mark`, `_zap`, `_zap_hit`, `_debris`,
`_flourish`, `_crystal_shatter`, `_shutdown`) were made with ChatGPT for Starchasers, so they were taken out on 1 Jan
2027. The old names still work in configs: each maps to a new strip (see "used for" above). Delete
`img/system/CQMB_fx_*.png` from a game copy when installing this.

## When a file changes

Add a row (or change the row) in the same commit: who or what made it, when, from what, and keep the old raw. A
hand-drawn replacement says "hand-drawn by NAME, DATE" and drops the AI rows it replaces.
