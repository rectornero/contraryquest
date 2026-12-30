# CQ_Homestead: farming, gathering and crafting (RPG Maker MV)

Nero's picks (30 Dec 2026): crops grow by nights you sleep **and** by care (FG-1 a+c); common spots are one press, rare
spots have a "read the spot" moment (FG-2 c); recipes come from trying things **and** from cards and hints (FG-3 c);
crafting makes everything (FG-4: fight items, gear, gifts, skip tools, repairs, food...); home is the city with the
guild (FG-5); common spots refill after a night, rare ones come back slowly (FG-6).

## How it plays

- **No clocks.** One night passes only when the player chooses to sleep (`Homestead sleep` from a bed or inn). Nothing
  wilts, rots or expires, and nothing tells you when to play.
- **Fields.** Plant a seed, water it, and it grows one stage that night. A dry plot simply waits. Weeds can sprout
  overnight; a crop that never spent a night in weeds gives a bonus at harvest. Some crops regrow after picking.
- **Gathering.** Common spots (bushes, grass) give their drops with one press and refill after a night. Rare spots
  need the right tool and open a board of five marks: one is right (a crack that runs the other way, the darkest
  wood...). No timer: the challenge is learning what to look for. Right = best haul, next to it = good, else poor. Rare
  spots come back after their own number of nights.
- **Crafting.** Put up to four things on a bench and try. A right mix teaches the recipe for good. A miss burns the
  cheapest thing and gives the bench's junk (junk has its own recipes); "close" says one thing is off. Recipe cards
  (`<HS card: id>`) teach a recipe when picked up; people can give hints (`Homestead hint id`). Known recipes fill
  the bench from the list, and you still press "Try it" yourself. Outputs are items, key items, weapons or armour,
  and/or effects (switches, variables, common events), so repairs and skip tools are just recipes. `once` recipes
  (repairs) can only be made one time.
- **Notebook** in the main menu: recipes found per bench (with hints for unknown ones), fields, places found.

## Look

Every window is drawn by the plugin in the storybook paper-and-ink style: parchment panels, ink frame with small
diamonds, ink text with no outline, a leaf-green selection line, the IM Fell English font (OFL), our own icon sheet.
Results show on our note card, never the stock message box, and no window uses the stock windowskin. Colours are in
`HS.INK` at the top of the style section.

## Putting it in the game

1. Copy `plugins/CQ_Homestead.js` to `js/plugins/` and turn it on in the Plugin Manager.
2. Copy `data/CQ_Homestead.sample.json` to `data/CQ_Homestead.json` and change items, crops, spots, benches and
   recipes. Looks point at character sheets (`image`, `index`, `direction` row, `pattern`) or a tile (`{"tile": id}`),
   so map art stays REFMAP/pack art drawn on the PC; nothing from the packs goes in git.
3. Copy `assets/homestead/CQ_HomesteadIcons.png` to `img/system/` (stand-in icons: plain shapes to be replaced by our
   real UI icon sheet, 32 px cells, 16 per row) and `IMFellEnglish-Regular.ttf` to `fonts/` if it isn't there.
4. On the map: an event with an empty page (Action Button) and the Note `<HS plot>`, `<HS spot: id>` or
   `<HS bench: id>`. A bed: plugin command `Homestead sleep`.

Items in the config are added to the database at load unless one with the same name exists, so `Items.json` and the
maps stay untouched until Nero decides to move them in. State is saved in `$gameSystem._homestead`.

## Checks (cloud bench)

```
git clone --depth 1 https://github.com/rpgtkoolmv/corescript /tmp/corescript
python3 mv/bench/homestead/make_bench.py /tmp/corescript /tmp/hsbench
node mv/bench/homestead/run.js /tmp/hsbench /tmp/hsout      # 36 checks + screenshots
```

The bench is a tiny MV game from the MIT corescript, data written by the script and plain stand-in shapes.

## Not built yet

- Summoned monsters helping on the farm (must never become auto-play).
- Seasons, soil types, crop knowledge (ways to make farming harder in the "hard and fair" spirit).
- Bond hooks for gifts (items carry `<HS gift>` for the bond system to read).
- A StoryWeave database page for the config.
