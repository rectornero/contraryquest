# Licenses

One row per asset. Status: clear / check / restricted / removed. Into AI: allowlist / sign-off / never.
Set up 13 Dec 2026 for the Godot rebuild (Artache brief "Run your own license audit").
Prefix QR (renamed from CQ on 13 Dec 2026: ConQuest's register already uses CQ). All Contrary Quest registers: `/mnt/project-files/_shared/licensing/REGISTER-INDEX.md`.

| Id | Asset | Kind | Source | License | Status | Into AI | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| QR-001 | Godot Engine 4.5.1 | engine | godotengine.org | MIT | clear | n/a | Ship the MIT notice in the credits. |
| QR-002 | Godot's built-in default font | font | bundled with Godot | OFL 1.1 (Open Sans) | clear | n/a | Used until a chosen font is added. Credit in the credits. |
| QR-003 | Game code (`scripts/`, `tests/`) | code | written by Claude for Nero | Nero's | clear | allowlist | |
| QR-004 | Story text (`story/`), hints, item names | text | Nero's canon; lines drafted by the offices | Nero's | clear | allowlist | |
| QR-005 | Greybox map colours and stand-in discs | code-drawn stand-ins | `scripts/world/` | Nero's | clear | n/a | Placeholders, replaced by approved art. |
| QR-006 | Godot 4.5.1 export templates (Windows, Android) | engine runtime | godotengine.org release files | MIT, plus the third-party notices in Godot's COPYRIGHT.txt | clear | n/a | Built into every Windows and Android build (21 Dec 2026). |
| QR-007 | Godot's default app icon | stand-in icon | bundled in Godot's Android template | CC BY 4.0 (Godot logo, Andrea Calabró) | clear | never | Shown on the phone until an approved icon exists. Credit it while it ships. |

## From the RPG Maker MV version (not used in this rebuild)

These came with the old MV game. None of them is in this repository, and none may come in.

| Id | Asset | License | Status | Into AI |
| --- | --- | --- | --- | --- |
| LIC-007 | MV Character Generator walking sprites | RPG Maker MV EULA, RPG Maker games only | restricted | never |
| LIC-008 | DLC packs (22 owned; Popular Fantasy Characters and FSM used in MV) | each pack's readme | restricted | never |
| LIC-009 | Named-cast busts in the Storybook ink style | AI output, Nero's | clear | allowlist, with a provenance line |
| LIC-010 | IM Fell fonts | OFL 1.1 | clear | n/a |
| LIC-011 | Page-turn sound in CQ_StorybookUI | unknown | check | never; not carried over |
| LIC-012 | Yanfly and Irina plugins | Yanfly: free with credit; Irina: itch page | n/a here | never; not carried over |

New art for this game is converted from the Starchasers cast's approved redesigned looks (Starchasers LICENSES SC-101,
clear). The old pack-derived looks (Starchasers SC-304) never go in.
