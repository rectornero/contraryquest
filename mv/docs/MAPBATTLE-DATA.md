# CQ_MapBattle data shape (for editors, v1)

Nero, 30 Dec 2026: battles happen on the RPG Maker tiled map. The battle screen is used only when a duel needs focus,
or for an old-style RPG battle. So on-map fights are the default and this file is what an editor writes.

Everything lives in one JSON file in the game: `data/CQ_MapBattle.json`. The plugin reads it at boot. It never edits
the game's database or map files: moves are appended to `$dataSkills` at load time, and foes listed here are added to
a map's events when that map loads. Unknown keys are ignored, so an editor may keep its own fields (prefix them `_`).

## Top level

| key | type | meaning |
|---|---|---|
| `version` | 1 | shape version |
| `crewBanner` | string | phase banner for the party ("The guild moves") |
| `sides` | `{side: banner}` | phase banner per foe side; default side is `"monsters"` |
| `guardState` | state id | the database state Guard adds (default 2) |
| `fightRadius` | tiles | foes without a group join a fight if within this many steps of the touched foe (default 6) |
| `startTp` | 0-100 | optional: party TP at least this when a fight starts |
| `maps` | `{mapId: [foe]}` | **foe placements per map** (the editor's main target) |
| `testMap` | object | one test map: `{mapId, start: [x, y, dir], party: [actorIds], foes: [foe]}`; adds the title command |
| `actors` | `{actorId: actor}` | each party member's board moves |
| `enemies` | `{enemyId: enemy}` | each foe's board habits |
| `defaults` | object | `foeMove` (3), `foeRange` (1), `foeSize` (1.5), `foeFx` ("impact") |

## A foe placement (`maps[mapId][]`, `testMap.foes[]`)

```json
{ "enemy": 4, "x": 23, "y": 12, "group": "warden", "key": "ep1-ruins-warden", "once": true, "still": false }
```

| key | meaning |
|---|---|
| `enemy` | database enemy id (stats, name, battler picture: the Aekashics art) |
| `x`, `y` | map tile |
| `group` | foes with the same group fight together (a "troop"). Without one, the fight takes every foe within `fightRadius` |
| `key` | stable id, needed for `once` |
| `once` | true = gone for good after it is beaten (saved in `$gameSystem._mbDefeated[key]`); false/absent = back when the map reloads |
| `still` | true = stands still on the map; otherwise it wanders |

There is no separate troop list: a troop is the set of placements sharing a `group` on one map. Where they stand is
where the fight starts. The party fights from where it is when the foe touches it.

Events saved in a map file work too (this is what StoryWeave writes): Note `<MB foe: ENEMY_ID>` (optional
`<MB group: NAME>`), one page with an empty image, trigger Event Touch, plugin command `MapBattle start`, moveType 1
(wander) or 0 (still). On a win the plugin turns on **self switch A** of every beaten foe event, then erases it. Give
the event a second, empty page with the condition "self switch A" and it stays gone for good; without that page it
comes back when the map reloads.

## An actor (`actors[actorId]`)

```json
{ "move": 4, "cutin": "Picture_Name",
  "attack": { ... move ... }, "skill": { ... move ... }, "ult": { ... move ..., "tp": 60 } }
```

`move` = tiles per turn. `cutin` = a file in `img/pictures` for the ultimate's cut-in (else the face is used).
Without an entry, an actor gets the database Attack (skill 1), range 1.

## A move (`attack`, `skill`, `ult`)

| key | meaning |
|---|---|
| `name` | shown in the menu and the cut-in |
| `formula` | MV damage formula (`a.atk * 4 - b.def * 2`); or `skillId` to use a database skill instead |
| `range` | tiles (Manhattan), at least 1 for attacks; heals can target self |
| `area` | `one` (default), `cross` (target + 4 around), `line` (straight from the user, `range` long, needs a straight line) |
| `kind` | `heal` for healing moves (targets hurt friends) |
| `repeats` | hits in a row (each with its own impact) |
| `mp`, `tp` | costs; a `tp` cost marks the ultimate and plays the cut-in |
| `tpGain` | TP the user gains (default 10, 0 for moves that cost TP) |
| `fx` | drawn effect (CQ_BattleFX strips): `hit slash fire ice bolt heal splat poof wisp crumble petals embers bubbles pillar shock`; the first test's names (`impact debris zap zap_hit thrust mark flourish crystal_shatter shutdown`) still work |
| `cast` | true = open with a cast circle and gathering light even if not `magic` |
| `ultFx` | ult only: aftermath after the blow, `shock` (default) or `pillar` |
| `cutinTone` | ult only: colour of the cut-in backdrop `[r, g, b, grey]` (-255..255, like MV's tint); default from `fx` |
| `sound` | our effect sound without the `CQMB_` prefix (`slash`, `impact`, `zap_hit`...), or `!Name` for any game SE |
| `shot` | true = a projectile flies to the target (bows, spells) |
| `magic` | true = magical hit type (MV's magic evasion etc.) |
| `element`, `variance`, `anim`, `icon` | as in MV; `anim` plays a database animation on the target |

## An enemy (`enemies[enemyId]`)

| key | meaning |
|---|---|
| `move`, `range` | tiles per turn, attack reach |
| `size` | drawn height in tiles (Aekashics pictures vary in size) |
| `fx`, `sound`, `shot`, `magic` | as for moves |
| `formula`, `name` | optional own attack; else the enemy's first database action |
| `side` | which foe phase it acts in (default `monsters`) |
| `boss` | marks a boss (reserved for the editor and later rules); with CQ_BattleFX it gets the big `boss` faint |
| `faint` | how it leaves the fight (CQ_BattleFX): `shatter melt poof flee wisp crumble wilt embers bubbles bow boss`; also settable as the enemy note `<MB faint: melt>`; unset = guessed from the name |
