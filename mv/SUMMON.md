# CQ_Summon: the Teraspark summon at the temple

Nero, 1 Jan 2027 (lore brief, "to be refined", plus two cards and his answers): the party brings Terasparks to a
temple, offers them to a **crystal cluster**, the sparks dance around it and are consumed, a beam drops into the earth
and lights portals, and objects, monsters and heroes come out. At least half of it on the map with sprites. Portals:
**walk, then let go** (open the ones you like by walking into them, in any order; step back to the crystals and the
rest open together).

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
| 5. Beam | A beam drops into the floor, a ring runs out, a light runs to each portal spot | about 1 s |
| 6. Portals | One ring per result. **Its colour hints the tier**: copper 3★, silver 4★, gold 5★, prism 6★ | Free to walk; a hint line says what to do |
| 7. Open | Walking into a portal (or facing it and pressing OK) opens it: a column of light, then the arrival and a small card | Any order |
| 8. The rest | Stepping back onto the step in front of the crystals, or touching the crystals, opens every closed portal in a quick cascade | |
| 9. Summary | "The portals answered": every result, best first | OK |
| 10. Leave | Heroes walk to the party, monsters head off, portals close | |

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
   page command `CQSummon offer`. Paint region 30 on the floor tiles where portals may open (nearest to the crystals
   are used first) and region 31 on the step in front of the crystals.
4. Parameters: `Teraspark variable` (0 = the plugin keeps its own count), `Trinkets` (item ids), `Monsters`
   (`Name=Sheet:index`), `Hero classes` (`Aria=3,4`), `Axioms` (empty = sealed Law), `Font`.

Plugin commands: `CQSummon offer`, `CQSummon add 5`. Script: `CQ.Summon.record()` (pity counts, town monsters,
classes, Axioms, last 50 summons). Reduced motion (CQ_FieldFeel's setting) keeps the show but drops the flashes, shakes
and most shards.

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

Known limits (v0.1): the prism ring reads close to silver; arrivals are sprites only (no talk on arrival yet); the
sealed Law needs a way to become an Axiom once art exists (D139); not yet tried on the real project on the PC.
