# Story drafts, 21 Dec 2026: Episodes 5 to 9 and new places

Office hypotheses for Nero to steer (he asked for story hypotheses prepared his usual way, plus new places to work on
later). Nothing here is canon until Nero picks it; canon lines are marked "Nero", picks are marked "Office".
Private: these files hold spoilers. Never put them on a public page or in an Artache post.

Play and answer it here: **Contrary Quest: Crossroads** https://claude.ai/artifact/8xicWAXZBmcc9wyoBjv9T9
(slug `407785b8-a465-4081-8e4e-8ddc6f1b8bb4`).

| File | What it is |
| --- | --- |
| `crossroads.json` → `CROSSROADS.md` | Eps 5-9: canon, outline in pencil, 18 premise questions (a/b/c + own, Office pick with reason) |
| `places.json` → `PLACES.md` | Eight optional places (P1-P8), each with a new thing to learn, people, gabs, tie to canon, its Break, one question |
| `scenes/e5-pyramid-girl.txt` | Ep 5 "The Girl Who Punches the Pyramid": meet Mara, the door, Nadir |
| `scenes/e6-just-the-one.txt` | Ep 6 "Just the One": dad at the machine, three versions of the centre (E6-Q2) |
| `scenes/e7-pins-on-a-map.txt` | Ep 7 "Pins on a Map": Laura works out the client and stays quiet |
| `scenes/e8-last-delivery.txt` | Ep 8 "The Last Delivery": the handover, Alfred, the arrest; switch between the three E8-Q1 premises |
| `index.html` | The built Crossroads page (do not edit by hand) |

Scenes use the Rolewrite script format (header comment of `tools/rolewrite/play.js`): node codes, every option with
off-route 0-3 and why, marks that later scenes read. Hub nodes ("Director's switch") are not in the game.

## How Nero answers

By code, in the thread or by voice: "E5-Q1 b", "P3 own: ...", "P5 no" (drop a place), "E6 B04: dad says less".
The page also collects his picks under "My answers" with a Copy button (answers stay in his browser only).

## Folding answers in (next session)

1. Edit `crossroads.json` / `places.json` (move picks into canon lines, tag "Nero") and the scene `.txt` files.
2. `node tools/rolewrite/lint.js docs/story-drafts/2026-12-21/scenes/<file>.txt` (must show no missing or unreachable nodes).
3. `python3 tools/rolewrite/build_crossroads.py docs/story-drafts/2026-12-21`
4. Republish `index.html` to the same artifact slug (read its live version first).
5. Once a scene is final, it is converted to Quest Script (`story/**/*.qs`) for the Godot build; the Rolewrite file stays as the record.
