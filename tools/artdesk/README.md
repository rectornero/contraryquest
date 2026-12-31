# TZERØ Art Desk

Two drawing tools for Contrary Quest, in one page that works offline. Open `index.html` from disk in Chrome or Edge.
Nothing is uploaded anywhere: work is kept in this browser and in files you save.

## Character maker

Makes RPG Maker MV characters from our own clickable templates, then lets you touch up every pixel.

- **Templates**: build (3), hair (11), headwear (8), eyes (6), tops (7), legs (4), feet (4), plus cape, scarf, glasses,
  backpack, blush and mouth. Click a tile to swap a part. **Roll** makes a new look; the 🔓 next to a part locks it.
- **Colours**: nine colour families (skin, hair, eyes, main cloth, second cloth, trim, leather, metal, line). Each one becomes a
  four-step ramp whose shadows lean cool and lights lean warm. Every row shows suggested colours; "Outfit sets" fill all
  cloth colours at once. A note warns when two neighbouring colours are too close in lightness to read at 48 px.
- **Touch-ups**: pencil, eraser, fill, line, picker and restore, with mirror, "all 3 frames", onion skin and undo
  (Ctrl Z / Ctrl Y). Touch-ups sit on top of the template, so they stay when you change a colour or a part.
  "Freeze look" copies everything into touch-ups when you want to go fully by hand. Keys: B E G L I, arrows change frame.
- **Faces**: every character also gets sixteen 144 px faces (two MV face sheets), drawn on a 72 px grid and doubled so pixels stay crisp.
- **Export** (files land in Downloads; copy them into the game yourself):
  - Walk sheet `$Name.png`, 144 x 192: 3 frames x 4 directions of 48 px (rows down, left, right, up). The `$` tells MV it holds one character.
  - Face sheets `Name.png` (moods 1-8) and `Name_2.png` (moods 9-16), 576 x 288 each, for `img/faces`.
  - 8-slot sheets: up to eight characters on one 576 x 384 walk sheet, or eight faces (any mood each) on one 576 x 288 face sheet.
- **Open a PNG** brings your own walk sheet (144 x 192, or one slot of a 576 x 384 sheet) in as touch-ups.
- **Save cast / Open cast** keep the whole cast in one `.json` file.

Sixteen moods, picked from what portrait packs for RPGs and visual novels ship most: a core of neutral, happy, sad,
angry, surprised and thinking in almost every pack, then blush/shy, worried, crying, laughing, smug, pout,
determined, confused, sleepy and wink in the larger sets. The eight most used fill the first sheet, so a game that only
needs eight faces can skip the second. StoryWeave matches mood words to a face (`AD.face.moodIndex`, `AD.face.moodFace`):

| # | Sheet, MV index | Mood | Words |
|---|---|---|---|
| 1 | Name.png, 0 | Neutral | calm, plain, normal, default, listening |
| 2 | Name.png, 1 | Happy | glad, joy, smile, pleased, warm, cheerful |
| 3 | Name.png, 2 | Sad | down, hurt, low, sorry, gloomy |
| 4 | Name.png, 3 | Cross | angry, mad, annoyed, cross, stern, fed up, grumpy |
| 5 | Name.png, 4 | Surprised | shock, gasp, wow, startled, amazed |
| 6 | Name.png, 5 | Worried | nervous, anxious, unsure, uneasy, scared, afraid |
| 7 | Name.png, 6 | Thinking | hmm, curious, wonder, puzzled, considering |
| 8 | Name.png, 7 | Shy | blush, embarrassed, flustered, bashful, touched |
| 9 | Name_2.png, 0 | Laughing | laugh, giggle, haha, delighted, beaming |
| 10 | Name_2.png, 1 | Crying | cry, crying, sob, tears, weep, heartbroken |
| 11 | Name_2.png, 2 | Smug | smug, sly, proud, teasing, cocky, plotting |
| 12 | Name_2.png, 3 | Pouting | pout, sulk, huff, hmph, petty, miffed |
| 13 | Name_2.png, 4 | Determined | determined, ready, focused, serious, resolute, brave |
| 14 | Name_2.png, 5 | Confused | confused, huh, lost, baffled, what |
| 15 | Name_2.png, 6 | Sleepy | sleepy, tired, drowsy, yawn, bored, weary |
| 16 | Name_2.png, 7 | Wink | wink, playful, cheeky, joking, secret |

**Expressions tab** (Faces mode): click a mood, then shape it for this character only: eye shape (open, smiling arch,
resting), opening, outer corners, where the eyes look, wink, both brows (or the right one on its own), mouth (14
shapes) and extras (blush, tear, tears, sweat drop, sparkle, puffed cheeks). "Back to the template" undoes it, "Give it
to the whole cast" copies it to everyone. Each mood shows short drawing notes. Cast files from before (8 faces) still open.

## Drawing board

A layered canvas for your own art.

- **Tools**: brush (size, opacity, flow, hardness, steadying, pen pressure), pixel pencil, eraser, fill (tolerance,
  grow 1 px, read all layers), line, box, oval, picker, move layer, guides, pan. Keys: B P E G L U O I V T H,
  `[` `]` size, X swaps colours, Space pans, Ctrl+scroll or + / - zooms, Ctrl 0 fits, Ctrl Z / Ctrl Y.
- **Layers**: add, picture as layer, hide, rename, reorder, copy, merge down, clear, delete, opacity, mix modes
  (multiply for shadows, screen for light, colour…), lock transparent pixels (colour inside lines), and
  "reference" layers that you see but that never get exported.
- **Guides** (never exported): grid, thirds, symmetry (strokes draw on both sides), 1- or 2-point perspective.
  Drag them with the Guides tool.
- **Templates with guidelines**: figure (2.5 heads = MV sprite, 4, 5.7 = story figures, 7, 8; front, three-quarter,
  side), face construction (anime or natural; three views), MV face frame, walk-sheet cells, side-view battler cells
  (motion labels), creature (four legs, winged, blob), **expressions** (one mood large with its notes, or all 16 in a
  grid: brows, lids, eyes, mouth and extras for each), **face sheet cells** (4 x 2 of 144 with mood names, sheet 1 or 2).
  Each shows short drawing tips.
- **Sizes**: presets for MV faces, MV face sheets (576 x 288), walk sheets, battlers, pictures, enemies, busts, concept pages, tiles, or custom.
- **Save drawing / Open** keep layers in a `.artdesk.json` file; **Export PNG** flattens the visible layers (1x, 2x or half).

## Rules this tool keeps

- All templates are our own maths (`js/ad-hair.js`, `js/ad-sprite.js`, `js/ad-face.js`, `js/ad-guides.js`). Nothing is
  traced or derived from pack art (Popular Fantasy Character Pack, Aekashics, RTP, REFMAP) and no AI makes characters.
- The page reads and writes only the files you pick. It never touches the MV project by itself.
- No network, no server, no timers beyond on-screen animation.

## Code

| File | What |
|---|---|
| `js/ad-color.js` | OKLCH colour maths, ramps, suggestions, readability |
| `js/ad-raster.js` | material + shade pictures, outlines, colouring, packing |
| `js/ad-hair.js` | hair and headwear templates in head units (shared by sprites and faces) |
| `js/ad-sprite.js` | walk-sprite rig and parts, 3 x 4 frames |
| `js/ad-face.js` | face templates and the sixteen moods (expression values, words, drawing notes) |
| `js/ad-cast.js` | characters, touch-ups, MV sheet layouts, cast files |
| `js/ad-maker.js` | character maker page |
| `js/ad-guides.js` | guides and construction templates |
| `js/ad-board.js` | drawing board page |
| `js/ad-app.js` | page shell, dialogs, downloads, browser storage |

Tests (no browser needed): `node --test tools/artdesk/tests/artdesk.test.mjs`
