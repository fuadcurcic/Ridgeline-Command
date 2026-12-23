# Ridgeline Command art set

Original cartoon top-down art for the game. Every asset comes as an **SVG** (sharp at any size) and a **PNG** (128×128, transparent where it should be). The game draws tiles at 48 px; images scale down cleanly.

Look at `preview/demo_river.png`, `preview/demo_coast.png` and the two `sheet_*.png` contact sheets to see everything.

## What's here

| Folder | Files |
|---|---|
| `tiles/` | `grass_0..3`, `sea_0..2`, `mountain_0` (range), `mountain_1` (single peak), `hills`, `forest_0`, `forest_1`, `forest_pine`, `bridge_deck_ew`, `bridge_deck_ns` (transparent overlays) |
| `tiles/road/` | `road_<sides>`: 16 pieces that join automatically: straight, corners, T-junctions, crossroads, dead ends |
| `tiles/river/` | `river_<sides>`: 16 thin-river pieces with sandy banks, plus `bridge_ew` / `bridge_ns` (bridge already on a river) |
| `tiles/shore/` | `shore_<land sides>`: 16 water tiles with beach on the sides that touch land, plus `corner_ne/se/sw/nw` overlays for land that touches only at a corner |
| `units/` | `rifle`, `rocket` (bazooka), `car` (armoured car with anti-air gun), `tank`, `heavytank` (a bulkier tank with armour skirts and a long gun), `artillery` (rocket artillery: a truck with a rocket pod), `fighter`, `bomber`, and the boats `gunboat`, `missileboat` (a box of missiles on the stern), `flakboat` (twin anti-aircraft guns), each `_red` and `_blue`. All face **right**: flip them to face left. Boats have their own wake drawn in, for sitting on a sea tile. |
| `buildings/` | `hq`, `factory`, `city`, `airport`, `oil`, and `oilrig` (an oil platform at sea), each `_red`, `_blue` and `_neutral`. Transparent background; draw them over a grass tile, `oilrig` over a sea tile. |

`<sides>` is made of the letters `n e s w` in that order, for the sides that connect: `road_ns` is a north-south straight, `road_es` is a corner, `road_nesw` is a crossroads, `road_none` is a lone patch.

## How it's wired in

Already done in this copy of the project:

- `src/render/sprites.ts` loads the unit and building PNGs, and the map tiles from their SVGs, and works out which road, shore and bridge piece each tile needs. A road two tiles wide is drawn as two roads side by side.
- Map tiles are loaded once per map palette with that palette's colours swapped in (`RECOLOR` in `sprites.ts`): grass uses the art as it is, pine is a darker green with pine forests, sand is desert with red rock, snow is white with grey roads and rock.
- `src/ui/main.ts` loads the units and the first map's tiles before the game starts, then the other maps' tiles in the background.
- `src/render/terrain.ts` paints the map from the tiles; if any image fails to load, it uses the old canvas drawing.
- `src/render/units.ts` draws the unit image when it has one, and otherwise the old shapes. Team 0 uses the blue art and team 1 the red.
- `src/render/buildings.ts` draws `hq_blue` / `hq_red` for the headquarters and `factory_blue` / `factory_red` for the factories.
- `artillery_*` was added later with `unit_artillery` in `tools/art/gen.py`, in the same style as the rest, and so were the boats, with `unit_gunboat`, `unit_missileboat` and `unit_flakboat`, and the heavy tank, with `unit_heavytank`. Their PNGs were rendered in a browser at 128×128 rather than with cairosvg.
- `src/render/buildings.ts` draws oil rigs every frame, since they change hands: `oil_blue` / `oil_red` / `oil_neutral` on land, and `oilrig_*` at sea. `oilrig_*` (a platform on legs, standing in the water) was added later with `b_oilrig` in `tools/art/gen.py` and rendered in a browser like the artillery and boats.
- Not used yet: the river pieces, `hills`, and the city and airport buildings. The game has no terrain or buildings for them.

Water (`~`) uses the **shore** pieces, which handle rivers of any width, lakes and coastlines. If you'd rather have the thin river look for 1-tile rivers, use `river_<sides>` with `sideKey(map, x, y, t => t === '~' || t === 'b')`.

Drawing any image yourself:

```ts
import { sprite } from './render/sprites';
const img = sprite('buildings/hq_red');
if (img) g.drawImage(img, x * T, y * T, T, T);
```

## Changing the art

All of it comes from one script, `tools/art/gen.py` (Python 3, `pip install cairosvg`):

```
python3 tools/art/gen.py public/assets
```

Colours are at the top (`TEAMS`, `G`). Add a team by adding an entry to `TEAMS` and a `save(...)` line in `main()`.
