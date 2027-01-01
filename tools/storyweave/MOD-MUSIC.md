# Music library (module `music`, shortcut `L`)

Every music piece Nero may use in one list: listen, give it his own name, write what it means for the story, and keep
or drop tag suggestions. Our own studio code, 31 Dec 2026.

## Files

| File | What |
|---|---|
| `js/mod-music.js`, `css/mod-music.css` | The Music view |
| `js/mod-music-analyze.js` | Tempo, key, energy, brightness, density and tag suggestions; runs in a pool of Web Workers (Blob URLs, works from `file://`) |
| `tools/music_scan.py` | Walks the RPGMaker folder, dedupes, reads Ogg loop points and lengths, writes `data/music-catalog.json` |
| `tools/music_build.py` | Bundles catalogue + licences + analysis into `data/music-data.js` (what the page loads) |
| `data/music-catalog.json` | Packs and tracks: names, kind, pack, file paths relative to `RPGMaker/`, length, loop, duplicates |
| `data/music-licences.json` | Each pack's EULA file and a plain summary |
| `data/music-analysis.json` | The first analysis pass, so tags show before Nero runs Analyse |
| `tests/music-analyze.html` | Browser test page for the analysis (synthetic signals + real tracks over a local server) |

## How it works

- Audio is never copied or committed. The page reads it at runtime from the folder Nero picks once ("Pick music folder":
  `Desktop\Claude\RPGMaker`, read-only); the handle is kept in IndexedDB like the project folder. Served over http
  (testing), it reads `../../RPGMaker/` instead.
- ▶ plays a piece and jumps back to its loop start like the game does; "Hear the loop point" plays the 4 s before the seam.
- Analyse decodes on the main thread (22 050 Hz mono, the loop body or the first 90 s) and sends the numbers to
  `hardwareConcurrency - 1` workers. Results are cached in this browser (`storyweave:music:analysis`).
- Nero's names, meanings, "theme of", stars and tags are kept in `storyweave:music:library` and saved to
  `music/music-library.json` in his story folder (Save / Load; Load merges, newer edits win). Track ids are
  `<pack>/<kind>/<file name>`, stable across rescans.
- Suggested tags are dashed chips: `+` keeps one, `×` hides it for that piece. Filters: kind, packs, tags, named or not,
  starred, already in the game.

## Refresh after new packs

1. Copy the pack into `RPGMaker/dlc/` (Steam) or `RPGMaker/music-other/<pack>/` (bought elsewhere, with its licence file).
2. `python -I tools/music_scan.py` then `python -I tools/music_build.py`.
3. Open the Music view and press Analyse: only new pieces are worked on.

## Licences

Every pack's terms are summarised in `data/music-licences.json`, shown on each piece. The Lucide "music" rail icon is
ISC like the rest (`icons/LICENSE-lucide.txt`).
