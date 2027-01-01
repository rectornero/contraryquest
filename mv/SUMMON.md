# CQ_Summon: the Teraspark summon at the temple

Nero, 1 Jan 2027 (lore brief, "to be refined", plus two cards and his answers): the party brings Terasparks to a
temple, offers them to a **crystal cluster**, the sparks dance around it and are consumed, a beam drops into the earth
and lights portals, and objects, monsters and heroes come out. At least half of it on the map with sprites. Portals:
**walk, then let go** (open the ones you like by walking into them, in any order; step back to the crystals and the
rest open together).

Nero, 1 Jan 20:27-20:28: test with **our own assets**, the portals are **actual doors**, and no portals in the middle:
**a half circle around the crystals**. Since v0.2 the portals are REFMAP doors (by default `!fsm_Door12`, the arched
one with light behind it) standing on a half circle behind and beside the cluster, with the path in front of the
crystals left clear.

Decisions behind it live in the Dex (Dex · Contrary Quest, topic "Summon gate & portal"): D118, D119, D124, D126 and
Nero's rulings D133-D136. Still open there: D125 (a hero before the story), D127 (how many monsters), D137 (5 star
pity), D138 (odds), D139 (what a 6 star shows until Axioms have art), D140 (how the offering works), D5 (dad's machine).

## What happens, in order

| Step | On screen | Player |
|---|---|---|
| 1. Offer card | Our own paper card: how many portals (1 to 10), the cost, what you have. Not enough: "The crystals stay quiet". | Left/right or the buttons, OK to offer |
| 2. Offer | Teraspark shards rise from every party member and float to the cluster | Watches (about 1 s) |
| 3. Dance | They circle the cluster, faster and faster; the crystals hum and glow | about 2 s |
| 4. Consume | They spiral in and are gone; a soft flash | under 1 s |
| 5. Beam | A beam drops into the floor, a ring runs out, a light runs to each door's place and the door takes shape out of the light. The camera frames the crystals, the doors and the party | about 1 s |
| 6. Doors | One closed door per result. **Light seeps from under it in the tier's colour**: copper 3★, silver 4★, gold 5★, a 6★ cycles through every colour | Free to walk; a hint line says what to do |
| 7. Open | Walking into a door (or facing it and pressing OK) swings it open (the sheet's four rows, with the door sound), then the arrival steps out of the doorway and a small card shows | Any order; doors block the way like real doors |
| 8. The rest | Stepping back onto the step in front of the crystals, or touching the crystals, opens every closed door in a quick cascade | |
| 9. Summary | "The doors answered": every result, best first | OK |
| 10. Leave | Heroes walk to the party, monsters head off, the doors swing shut and fade back into light | |

Arrivals: **3★ trinket** (its item icon rises and flies into the bag), **4★ monster** (its map sprite steps out;
only monsters that have map sprites, Nero 1 Jan), **5★ hero** (a hero the story has already brought into the party
steps out in a gold glow; the card says which new Class opens: "A Rector opens a new path"), **6★ Axiom** (a big flash;
with no Axiom art yet it is "A sealed Law", a turning sigil, kept in the record until one is drawn or bought).

Results are **rolled, charged and given when the crystals take the offering** (items into the bag, monsters into the
town list, classes unlocked, Axioms recorded), so leaving the map or closing the game mid-show loses nothing. The
rest is presentation. Menu and saving are off while the show runs and come back at the end.

## Rules in the numbers

- 6★: 1 in 10,000 per summon, sure at 10,000 (Nero). 5★: sure at the `5 star pity` count (90 until D137).
- Odds for 3/4/5 stars: `Odds 3/4/5` (75/22/3 until D138).
- A 5★ unlocks the next locked class (from `Hero classes`) of a hero in the party. If no hero has a class left, it
  becomes a 4★ and the 5★ pity keeps counting, so it comes the moment a hero is ready.
- Summons are never bought with real money (D23). There are no timers, no daily offers and no limited pools.

## No stock windows, no AI art on characters

Every card, the hint line and the offer card are drawn by the plugin in the paper-and-ink look (Font parameter = the
game's own font). The bench counts stock windows created during a summon: 0. The plugin draws **effects only**
(glows, shards, beam, rings, the sealed sigil). The crystal cluster is the event's own graphic (a REFMAP prop or hand
drawing), people and monsters use their own map sprites.

## Install in a game copy

1. `js/plugins/CQ_Summon.js`. No dependencies. With Yanfly Class Change Core on, a 5★ also calls `unlockClass`.
2. Copy `mv/assets/se/CQSM_*.ogg` and `.m4a` to `audio/se/` (our own sounds: `mv/tools/make_summon_sounds.py`).
3. Temple map: an event on the crystal cluster with note `<summon crystal>`, action trigger, same as characters,
   page command `CQSummon offer`. Paint region 31 on the step in front of the crystals.
4. Where the doors stand, first match wins:
   - events with the note `<summon door>`: real doors the mapper placed. With a picture of their own, that door swings
     open (its four rows, like any MV door) and ends closed; with no picture, the plugin draws `Door sheet` there.
     Their own pages don't run during a summon.
   - floor tiles painted with region 30 (`Portal region`), nearest to the crystals first.
   - nothing placed: a half circle behind and beside the crystals (`Door arc`, width and depth in tiles, default
     6.5,4), nearest columns first, the column in front of the crystals and the ones beside it left clear. Tiles that
     aren't free floor are skipped.
5. Parameters: `Teraspark variable` (0 = the plugin keeps its own count), `Trinkets` (item ids), `Monsters`
   (`Name=Sheet:index`), `Hero classes` (`Aria=3,4`), `Axioms` (empty = sealed Law), `Font`, `Door sheet`,
   `Door index` (0-7), `Door pattern` (0-2; on REFMAP sheets 1 has light behind the door), `Door sound` (`Door1`).
   An empty `Door sheet`, or a sheet that fails to load, falls back to v0.1's glowing rings; it never stops the game.

Plugin commands: `CQSummon offer`, `CQSummon add 5`. Script: `CQ.Summon.record()` (pity counts, town monsters,
classes, Axioms, last 50 summons). Reduced motion (CQ_FieldFeel's setting) keeps the show but drops the flashes, shakes
and most shards.

## Real-files bench (our own assets, never in the repo)

`make_real_bench.py` re-dresses the stand-in bench with the game's own files: the chapel (Map046, REFMAP "Castle
Inside" tiles), the PFC party (Nero, Aria, Laura, Charlotte), REFMAP door sheets, the RPG Maker FES crystals as the
cluster, and RTP monsters as test monsters (the Aekashics ones go in `Monsters` in the real game). Pack art can't be
redistributed, so the script refuses to write inside the repository: point it at a folder outside.

```
python3 mv/bench/summon/make_real_bench.py /tmp/smbench/game <project copy> /tmp/realbench      # Map046, crystals at 12,16
node mv/bench/summon/run_real.js /tmp/realbench /tmp/realbench-out check
node mv/bench/summon/run_real.js /tmp/realbench /tmp/realbench-clip clip
python3 mv/bench/summon/make_clip.py /tmp/realbench-clip /tmp/realbench teraspark-doors.mp4      # sped back to 60 fps
```

Results, 1 Jan 2027 (v0.2, project files staged from the PC): ten doors on the half circle at (10,12) (14,12) (9,12)
(15,12) (8,13) (16,13) (7,13) (17,13) (6,14) (18,14), the carpet in front of the crystals clear; doors block the way;
one door opened by walking into it, one by facing it and pressing OK, the other eight by stepping back; the door sound
plays; afterwards menu on, player free, the map's sprite count back to where it was, no stock windows, no errors.
Also checked with three `<summon door>` events (two with their own REFMAP door, one drawn by the plugin): all three
swing open and the two real ones end closed. Same fps as the map without the summon (software rendering).

## Cloud bench

Stand-in shapes only (no pack, RTP or Aekashics art), on RPG Maker MV's open-source core scripts (MIT):

```
git clone --depth 1 https://github.com/rpgtkoolmv/corescript /tmp/corescript
python3 mv/bench/summon/make_bench.py /tmp/corescript /tmp/smbench/game
node mv/bench/summon/run.js /tmp/smbench/game /tmp/smbench/out check          # checks + screenshots
node mv/bench/summon/run.js /tmp/smbench/game /tmp/smbench/clip clip          # walk-through video + sound log
python3 mv/bench/summon/make_clip.py /tmp/smbench/clip /tmp/smbench/game summon.mp4
```

Bench results, 1 Jan 2027: 200,000 seeded summons give 74.9 / 21.9 / 3.2 % (3/4/5★, pity included) and 28 6★;
never more than 90 summons between 5★; with no luck at all the first 5★ lands on summon 90 and the first 6★ on
summon 10,000; with no hero ready a 5★ never appears and the pity keeps counting. Not enough Terasparks: nothing is
charged. A 10-portal summon: 10 Terasparks charged, 5 trinkets, 2 monsters, 2 classes and 1 sealed Law given at once;
standing on the offering step right after the beam does not open everything; two portals opened by walking; stepping
back opens the other eight; menu back on, player free, no stock windows added, no errors. Reduced motion: no flash or
shake, 6 shards instead of 28. 58 fps in software rendering.

The stand-in bench has no door sheet (`Door sheet` empty), so it keeps testing the ring fallback.

Known limits (v0.2): on a white marble floor the silver light under a 4★ door is quiet; arrivals are sprites only
(no talk on arrival yet); the sealed Law needs a way to become an Axiom once art exists (D139); not yet installed in
the PC test copy.
