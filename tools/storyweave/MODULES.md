# StoryWeave modules: how a new tool plugs in

StoryWeave's core (shell, MV reader, Map, Weave, Story, Proposals, Scenes, Cast, Notes, the edit layer) lives in the
thread that owns PR #6. New tools (battles, explorer, map editor, event editor, database, bonding, route tester,
sound, text sheet, cutscenes...) are **modules**: they add files and never rewrite core files, so several threads can
build at once without clashing.

## Files

- `js/mod-<name>.js`: the module. Pure logic that can be tested in Node goes in `js/mod-<name>-model.js`
  (no DOM, attaches to `window.SW` or `globalThis.SW`, like `js/sw-scene.js`).
- `css/mod-<name>.css`: its styles. Use the core tokens (`--ink`, `--panel`, `--rule`, `--madder`, `--saffron`,
  `--woad`, `--weld`, `--plum`...) and classes (`.panel`, `.btn`, `.btn.small`, `.btn.solid`, `.btn.ghost`, `.chip`,
  `.field`, `.side` + `.head` + `.scroll`, `.plist .pi`, `.muted`, `.empty`, `.sideh`).
- `index.html`: add **one line** under `<!-- modules -->` (script) and one under `<!-- module styles -->` (link).
  Nothing else in index.html.
- `tests/mod-<name>.test.mjs`: Node tests for the model (`node --test tests/mod-<name>.test.mjs`).
- Demo data: add new keys to `SW.demo.files()` in `js/sw-demo.js` only by appending (e.g. `Enemies`), never by
  changing what is there; placeholder pictures are code-drawn in `SW.demo.images()`.

## Register

```js
SW.module({
  name: "battles",            // view id: <section id="v-battles">, SW.setView("battles"), ?demo&view=battles
  label: "Battles",           // rail button text
  key: "f",                   // one-letter shortcut (taken: m w s p e c n f x g v k d b r u t l o, / ? [ ] , .)
  title: "Battle editor",     // tooltip
  icon: "battles",            // a key of SW.icons (Lucide, js/sw-icons.js); add yours there. Never ChatGPT (Nero 30 Dec)
  shape: "50% 50% 8px 8px",   // drawn shape used only when there is no icon
  init(section) { },          // build your DOM inside section (display:flex row when shown)
  show() { }                  // called each time the view opens (only when a project is loaded)
});
```

Shortcut letters taken so far: `f` fights (battles); map thread: `x` explorer, `g` map editor, `v` events, `k` cutscenes; database thread: `d` database, `b` bonds, `r` route, `u` sounds, `t` text; music thread: `l` music; monster thread: `o` monsters. Claim yours in your PR description.

## Data

- `SW.state.project` (`S.project`): `files` (MV database arrays: Actors, Classes, Skills, Items, Weapons, Armors,
  Enemies, Troops, States, CommonEvents, Tilesets, System, MapInfos), `maps` and `byId` (read maps: events, pages,
  steps, encounterList, battlebacks, bgm; `m.raw` is the untouched MapXXX.json), `db` (names), `ix` (story index:
  steps, stepSets, stepNeeds, switches, items, spine), `tree`, `notes`, `proposals`, `image(path)` (an ImageBitmap
  from the project, e.g. `img/enemies/Slime.png`), `title`.
- **Changing game data: only through `SW.edit`** (`js/sw-edit.js`): `get(file, id)`, `list(file)`, `put(file, id,
  value, label)`, `revert`, `changes()`, `nextId(file)`. Read through `SW.edit.get/list` too, so Nero's unsaved
  changes show. For maps: `SW.edit.get("Map", id)` gives the raw map with changes; `put("Map", id, { encounterList })`
  stores only the fields you replace. The "N changes" chip and "Write to a game copy"
  are core: they write only into a copy of the project that Nero picks, after backing up each overwritten file into backup-<date>/ there. Modules never write game files themselves. `SW.edit.undo()`, `redo()` (Ctrl Z, Ctrl Y) and `batch(fn)` (many puts as one undo step) are core too.
- Files in the story folder (not the game): `SW.writeStoryFile(path, text)`, `SW.storyFolder(ask)`.
- Small browser-only state: `SW.store.get/set("<name>:...")`, keyed by project title when it is per project.
- Scenes, cast, map layers: `SW.scenes`, `SW.cast`, `SW.layers` (`js/sw-cast.js`), scene model `SW.scene`.

## Events and navigation

- `SW.on((what, data) => ...)`: `project`, `step`, `edit` ({file, id}), `scenes`, `cast`, `layers`, `notes`,
  `escape`, `key` (unhandled key, data = KeyboardEvent).
- Go places: `SW.go({ mapId, eventId, page })` (Map view, event card), `SW.views.map.focus({ mapId })`,
  `SW.views.scenes.open(slug)`, `SW.setStep(n)`, `SW.setView(name)`.
- Draw: `SW.dom.h(tag, attrs, ...kids)`, `SW.render.face(sheet, index, who, size)`, `SW.render.sprite(ev, page,
  size)`, `SW.render.sheetsFor(p, map)`, `SW.tiles.drawMap(ctx, map, sheets, ts, opts)`, `drawTile`, `drawCharacter`,
  `SW.toast(text)`, `SW.modal(title, text, actions)`.

## Rules (from Nero)

- The MV project is read-only for every module. Only `SW.edit.writeToGame()` writes, into a project copy, after its own backup.
- No network, no server. Opens from disk in Chrome or Edge.
- Pack art (REFMAP, Popular Fantasy Character Pack, Aekashics, RTP) is only read from Nero's project at runtime;
  never copy it into the repo, never upload it, never generate from it. No AI art on characters or monsters.
- Write for Nero: plain words in the UI, no code needed to use any tool. Drag and drop and sliders over forms.
- Need a core change (a new event, a hook in Map view)? Ask the core thread instead of editing core files.
