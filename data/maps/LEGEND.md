# Map grids

One character per tile. Greybox for now: the approved art sample replaces the colours with tiles.

| Char | Tile | Walk |
| --- | --- | --- |
| `.` | grass | yes |
| `,` | path | yes |
| `p` | plaza stones | yes |
| `F` | field | yes |
| `f` | floor (inside) | yes |
| `d` | doorway | yes |
| `~` | river | no |
| `x` | broken bridge (walkable once switch BridgeFixed is on) | no |
| `T` | trees | no |
| `h` | house wall | no |
| `r` | roof | no |
| `w` | wall (inside) | no |
| `c` | shelf / stove | no |
| `t` | table | no |

People, objects and exits are placed in the Quest Script files (`@npc`, `@object`, `@exit`), not in the grid.
