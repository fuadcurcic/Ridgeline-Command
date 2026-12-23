# Ridgeline Command

A turn-based army tactics game for the browser, written in TypeScript. Two kinds of battle: ten **skirmish** battles, even fights against the computer or a friend on the same screen, and ten **campaign** missions, where you attack the computer's defences (see Campaign).

## Getting started in VS Code

1. Install [Node.js](https://nodejs.org) 20 or newer.
2. Open this folder in VS Code (**File > Open Folder**). Accept the recommended extensions when asked (Vitest test explorer).
3. Open a terminal (**Terminal > New Terminal**) and run `npm install` once.
4. Run `npm run dev` and open the address it prints (http://localhost:5173). The page reloads every time you save a file.

Or press **F5** and pick **Play in Chrome (debug)** to play with breakpoints working in your TypeScript.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Play the game with live reload |
| `npm test` | Run all rule, level and AI tests once |
| `npm run test:watch` | Re-run tests whenever you save |
| `npm run sim` | Computer vs computer on every level, 3 AI styles each side; prints winners and survivors |
| `npm run sim -- 3` | Same, only level 3 |
| `npm run matchups` | Damage table: what every unit deals to every other unit and takes back |
| `npm run typecheck` | Check types without building |
| `npm run build` | Make a static site in `dist/` that you can upload anywhere |

All of these are also under **Terminal > Run Task**, and the Testing panel shows each test.

## Where things live

```
src/
  data/rules.ts      every balance number: unit health, the damage table (who hits whom for how much), move costs
  data/levels.ts     the maps, starting armies, headquarters and factories (20 x 17 tiles; the board shows 16 x 11 and scrolls)
  engine/battle.ts   the rules engine: movement, combat, turns, winner. No browser code.
  engine/ai.ts       the computer opponent, with tuning knobs (AiTuning)
  render/            canvas drawing: terrain, units, effects, colour palettes
  render/sprites.ts  loads the art and picks road and shore pieces; recolours the map tiles for each map's palette
  ui/main.ts         input, animation and the side panel
  ui/save.ts         saved progress (settings, battles won, the battle in progress)
  ui/sound.ts        every sound, made in the browser: each unit type has its own move and fire sound
public/assets/       the art: units, buildings and map tiles as SVG and PNG (see its README.md)
tools/art/           the Python script that made the art
tests/               Vitest tests for rules, levels, AI and road pieces
scripts/             planning tools: simulate.ts and matchups.ts
```

The art is green. River crossing, Coral coast, Twin harbours, Open ocean, Delta landing and Cape harbour use it as it is. Pine valley, Granite peaks, River line and Deep forest (pine), Red canyon, Dune sea and Mesa fort (sand), and Frozen line, Glacier bay, Snow pass and Ember capital (snow) use copies with their own colours, made in the browser by swapping colours in the tiles' SVG files (`RECOLOR` in `src/render/sprites.ts`). If an image fails to load, the game falls back to its old canvas drawing.

The engine is separate from the screen, so the tests and the simulator play real games with no browser.

## Planning and balancing

1. Change numbers in `src/data/rules.ts` (for example a tank's `health`, or `DAMAGE.car.bomber`, what a scout car does to a bomber). Every hit takes exactly the `DAMAGE[shooter][target]` number off the target, and 0 means it can't hit; terrain only changes movement.
2. `npm run matchups` shows the new damage table.
3. `npm run sim` replays every level to show whether a side now wins too easily.
4. `npm test` checks the core rules still hold (for example scout cars and flak boats always deal an aircraft more than they take back, rocket teams hit vehicles harder than infantry, and the defender fires back).

## Difficulty

Players pick Easy, Moderate or Hard on the start screen (and can change it under the map). It applies to every battle against the computer and is remembered between visits. Difficulty scales every hit the computer's units deal, set by `DIFFICULTY` in `src/data/rules.ts`: Easy 50%, Moderate 75%, Hard 100% (the game as designed). Two-player games always use Hard. `npm run sim` prints win rates for all three.

## Headquarters

Each side has a headquarters (a building with a star, flying its colour). Any unit can stand on one; it never moves and cannot be shot. A rifle squad or rocket team that ends `CAPTURE_TURNS` (3, in `src/data/rules.ts`) of its side's turns in a row on the enemy headquarters captures it, and that side loses at once. If the infantry leaves or is destroyed, the count starts again. A unit standing on its own headquarters keeps enemy infantry off it. The computer keeps capturing once it has started, sends infantry that can reach your headquarters onto it, shoots first at infantry on its own, and blocks its headquarters when your infantry gets close.

## Funds and factories

Each side starts a battle with `STARTING_FUNDS` ($50) and gets `INCOME` ($50) at the start of each of its turns from round 2 on, so after every round, plus `OIL_INCOME` ($30) for each oil rig it owns (see Oil rigs). Both are in `src/data/rules.ts`, and so is each unit's `cost`: rifle squad $50, rocket team $75, scout car $100, fighter $150, flak boat $150, gunboat $175, battle tank $200, rocket artillery $200, missile boat $225, bomber $250, heavy tank $350. Each side has a factory next to its headquarters, and from chapter 6 on a second one further out (see Chapters 6 to 10). Click one of yours on your turn to buy a unit: it appears on the factory and can move from your next turn. A factory with water right next to it builds boats as well, which go on that water (see Boats). A factory builds nothing while a unit (either side's) stands on it, so each factory makes at most one unit a turn. Factories cannot be captured. Your turn does not end by itself while you can still afford a unit.

The computer buys at the end of its turn, at each of its factories in turn (`chooseBuild` in `src/engine/ai.ts`). It shops for the best value for money against your army as it stands, so it buys anti-air against aircraft, and it saves up for that unit unless it has fewer units than you; then it buys the best it can afford straight away.

In `npm run sim`, both sides buy, so battles last longer. On Hard a few computer-vs-computer games still end level at the 40-round limit: both sides keep buying rifle squads, and the computer never starts an even trade between two of them.

## Rocket artillery

A truck with a pod of rockets that fires from a distance: `range: [2, 6]` in its `UNITS` entry in `src/data/rules.ts`, counted like moves (across plus up and down). It costs as much as a tank ($200) and has 40 health. Each hit takes half the full health off any ground unit, so 50 off a tank, and it cannot hit aircraft. A tank, scout car, fighter or bomber destroys it in one hit; rocket teams take 30 off it, rifle squads and other rocket artillery half its health (all in `DAMAGE`).

It fires only from where it starts its turn: it can move or fire, not both (the engine marks a unit `moved` when it moves, and `targetsFrom` gives rocket artillery no targets then). Nothing fires back at it, and it never fires back (`forecast` in `src/engine/battle.ts`). Any unit with a farthest range above 1 follows these rules (`isRanged`), so a second ranged unit needs only its numbers.

In the game, selecting it tints its range red and rings the enemies in it; clicking one fires three rockets that arc over (`rocket` in `src/render/effects.ts`). Clicking an enemy's rocket artillery shows where it can hit. The computer fires it from where it stands when it has a target, and otherwise moves it toward squares it could fire from, keeping out of squares an enemy could destroy it on next turn (`danger` in `src/engine/ai.ts`). Each side starts with one on every map; their squares were picked with `npm run sim` so the Hard results stay where they were before (player-side wins 6, 5, 5 and 3 of 9).

## Oil rigs

Every map has oil rigs, `rigs` in its `LEVELS` entry, as `[x, y, owner]` with owner `null` for nobody. On land a rig is a pumpjack (the art pack's `oil_*` pictures), at sea a platform on legs (`oilrig_*`, added with `b_oilrig` in `tools/art/gen.py`). It flies its owner's flag: blue, red, or white for nobody's.

- Each rig earns its owner `OIL_INCOME` ($30) every round, paid with the income: `income(team)` in `src/engine/battle.ts`. The side panel shows each side's funds and what it gets every round.
- Any unit but an aircraft that ends `RIG_CAPTURE_TURNS` (2) of its side's turns in a row on a rig captures it for its side (`canTakeRig`): ground units the rigs on land, boats the rigs at sea. It works on nobody's rigs and on the enemy's. Moving off, or being destroyed, stops the capture, and it starts over. A dashed ring with dots shows how far it has got, and the battle log reports each step.
- Rigs at sea only go on maps where both factories can build boats; the tests check that, and that infantry from either headquarters can walk to every rig on land.
- The computer keeps a unit on a rig it is capturing (firing from there when it can), sends its least valued unit onto a free rig when there is nothing worth shooting, marches infantry and boats toward rigs it does not own, and goes after units capturing its own rigs (`keepDrilling`, `takeRig`, `approachField` and `bestAttack` in `src/engine/ai.ts`).

Each side owns one rig near its base, and two more belong to nobody (on Coral coast each side owns one at sea, and four belong to nobody: two at sea, two ashore). The oil made the side that reaches the free rigs first much stronger on some maps, so the free rigs' squares were picked with `npm run sim` to keep the Hard results where they were: player-side wins 6, 5, 5, 3 and 4 of 9. Chapters 6 to 10 have their rigs in the same pattern: one each near the bases, and four that belong to nobody.

## Boats

Three boats sail on open water (`~`) and under bridges (`b`): `mc: 'sea'` in `src/data/rules.ts`, which can't enter land. They move 6 squares a turn, the missile boat 5.

Every kind of boat passes under a bridge but cannot stop there (`canStop` in `src/engine/battle.ts`): a square holds one unit, and a bridge's belongs to the land units crossing it, so a boat parked under one would block the road. A unit standing on the bridge, even an enemy, does not stop a boat sailing beneath it. On the board the boat slides under the deck: the decks are also painted on a canvas of their own, and drawn back over any boat on a bridge square. Boats used to be stopped by bridges; letting them through changed only Delta landing among the older levels (Moderate 8 to 9 of 9, Easy 9 and Hard 1 unchanged), so it stayed as it was.

| Boat | Health | Cost | What it does |
|---|---|---|---|
| Gunboat | 80 | $175 | Fires at whatever is next to it: boats, and units on the shore. 35–40 to boats, 25–30 to most ground units, 5 to aircraft. |
| Missile boat | 50 | $225 | Fires 2 to 6 squares away, at sea or ashore, and hits like rocket artillery (half the target's full health, 50 off a tank). It follows the same ranged rules: move or fire, not both, and nothing fires back. Cannot hit aircraft. |
| Flak boat | 70 | $150 | Anti-aircraft: 55 off a fighter, 60 off a bomber, so two hits bring either down, harder than anything else hits them. Only 10–20 to everything else. |

Land units can hit a boat next to the shore (rifles 10, tanks 30, rocket teams 40), rocket artillery hits boats for half their health, and bombers hit them for 40.

A factory builds boats only if it has water on a side (up, down or across, not corner to corner): `docks` in `src/engine/battle.ts`. The new boat goes on the first free one of those squares (`launchSpot`), and a unit standing on the factory still blocks everything. The shop lists boats only at such a factory, and greys them out while the water next to it is taken. The computer buys boats the same way; it values any unit only by the enemies it could ever reach, so it does not buy tanks against boats out at sea or boats against an army far inland (`inReach` in `src/engine/ai.ts`). Aircraft count as in reach, both ways, since they fly over land and sea alike.

The boat pictures were added with `unit_gunboat`, `unit_missileboat` and `unit_flakboat` in `tools/art/gen.py`. On the map, boats bob on the swell.

**Coral coast** (chapter 5) is the sea battle: open sea with a few islands across the top, and a shore along the bottom with a road between the two headquarters and an inlet that boats can sail down to shell it. Both factories stand on the shore. The two halves are mirror images and both armies have every kind of boat, but Ember also has a second bomber. Without it the side that moves first won 6 of 9 computer-vs-computer games on Hard; with it, 4 of 9 (an extra gunboat or missile boat instead made it 2 of 9). After the damage changes (see Damage rules) the second bomber starts at 18,14, which keeps it at 4 of 9.

## Heavy tank

A bigger, slower and dearer battle tank, built at any factory that builds land units.

| | Battle tank | Heavy tank |
| --- | --- | --- |
| Health | 100 | 150 |
| Cost | $200 | $350 |
| Move points | 10: 5 on road, 2 on field, 2 in forest | 8: 4 on road, 2 on field, 1 in forest |
| Deals to a battle tank | 30 | 45 |
| Takes from a battle tank | 30 | 25 |

It shrugs off rifle squads (10) and scout cars (15), and wins a duel with a battle tank whoever fires first. It is still a target for rocket teams (35), and rocket artillery and missile boats take half its health (75), as they do to every ground unit. Like the battle tank it destroys rocket artillery in one hit and cannot hit aircraft. Its numbers are `heavytank` in `UNITS` and `DAMAGE` in `src/data/rules.ts`. The picture is `unit_heavytank` in `tools/art/gen.py`: taller tracks with five road wheels behind armour skirts, a boxy bolted turret and a long gun with a muzzle brake. It has its own deeper engine and gun sounds. No level starts with one: you buy them.

## Chapters 6 to 10

Each of these has two factories a side: one next to the headquarters, the other further out, where the enemy can reach it. Both build, each at most one unit a turn. The maps are mirror images, left and right, except Granite peaks, which is mirrored top and bottom (Ember in the north).

| Chapter | Map | What it is |
|---|---|---|
| 6 | **Twin harbours** (grass) | A northern sea with a bay on each side, and land below with a road between the headquarters. Each side has a factory by its headquarters and a harbour factory on its bay, the only one that builds boats. Two free rigs out at sea, two on land. |
| 7 | **Granite peaks** (pine) | The mountain map: 46% of the squares are mountains (no other map has more than 19%). Tanks and scout cars keep to two valley roads and the pass that joins them; only infantry can climb to two of the free rigs, in pockets walled in by peaks. |
| 8 | **Open ocean** (grass) | Boats and aircraft only. Nearly all sea: one small island base a side with both its factories, and seven one-square islands, forest or mountain, to steer round. `buildable` in the level limits both sides' factories to boats, fighters and bombers. All four free rigs are at sea. Without infantry nobody can capture a headquarters, so the battle ends when one side has nothing left. |
| 9 | **Dune sea** (sand) | Open desert with mesas, two roads across it and a small oasis in the middle. The second factory sits at the end of the southern road. |
| 10 | **Glacier bay** (snow) | A frozen coast round a deep bay to the south. Each side's second factory is a harbour on the bay; the road runs along the north. Two free rigs on the ice, two in the bay. |

Balance, from `npm run sim` (player-side wins on Hard, out of 9). With identical armies, the side that moves first won 7 of 9 on Twin harbours and Granite peaks, so Ember has a bomber more on Twin harbours (6 of 9) and a tank more on Granite peaks (5 of 9). On Open ocean moving first is a handicap, since the first boat to close in is the first fired on: with identical fleets Azure won 2 of 9, so Azure has a gunboat more (4 of 9). Dune sea (3 of 9) and Glacier bay (4 of 9) needed nothing. Easy and Moderate are 9 of 9 on all five.

## More vehicles

Every battle and mission has more vehicles than it started with. In each skirmish battle, and in River line and Delta landing, each side got one more battle tank, scout car and rocket artillery; on Open ocean, where only boats and aircraft can go, one more gunboat, missile boat and flak boat. They come last in each level's `units`, under a comment. Missions 3 to 10 were made with plenty of vehicles, and Ember got a few more in four of missions 3 to 7 so the campaign gets harder towards the end. A test checks that every army starts with at least seven vehicles: tanks, scout cars, rocket artillery and boats.

Each side's new units stand near its base, on matching squares where the map allows. The extra units moved the balance of six battles too far, so on those Ember's new units were placed with `npm run sim` to bring the Hard results back within one of each battle's target. The computer moves its units in the order they are listed, so even reordering `units` changes what the simulator reports.

Player-side wins on Hard out of 9, computer vs computer, when the vehicles were added (see Damage rules for the results since):

| Battle | Target | Before | With the vehicles |
|---|---|---|---|
| River crossing | 6 | 5 | 5 |
| Pine valley | 5 | 5 | 5 |
| Red canyon | 5 | 6 | 4 |
| Frozen line | 3 | 3 | 4 |
| Coral coast | 4 | 4 | 5 |
| Twin harbours | 6 | 6 | 6 |
| Granite peaks | 5 | 5 | 5 |
| Open ocean | 4 | 4 | 5 |
| Dune sea | 3 | 3 | 3 |
| Glacier bay | 4 | 5 | 4 |

Easy and Moderate are 9 of 9 everywhere except River crossing on Moderate (8). Frozen line, which was 8 and 7, is now 9 and 9.

## Damage rules

Three rules hold across the whole `DAMAGE` table in `src/data/rules.ts`, and tests keep them:

- **Anti-aircraft wins against aircraft.** A scout car or flak boat always takes more off a fighter or bomber than the aircraft takes off it, so it comes out ahead whoever fires first. Scout cars deal 40 to aircraft (they dealt 35) and bombers deal 20 to scout cars (they dealt 35, so a scout car attacking a bomber used to trade evenly). Flak boats already won: 55 and 60 dealt, 10 and 40 taken back.
- **Rocket teams are anti-tank.** They deal 40 to scout cars, tanks and every boat, 30 to rocket artillery, and 25 to infantry (it was 30 to everything but rocket artillery, which took 20). Against infantry that still means two hits to destroy a rifle squad or rocket team. They still cannot hit aircraft.
- **Rifle squads and scout cars are anti-infantry.** A rifle squad deals 30 to a rocket team, more than to any other target (it was 20, like every other ground unit). A scout car deals 30 to rifle squads and rocket teams (it was 20), more than the 20 it deals to tanks and scout cars, but still less than the 40 it deals to aircraft. A full-health rifle squad or rocket team still takes two hits from either. So a rocket team that fires on a scout car takes 30 back instead of 20, and one caught by a rifle squad is left with 10 health.

Difficulty still scales the computer's hits, so on Easy an enemy scout car firing on your bomber deals 20 and takes 20 back.

The change moved some Hard results of `npm run sim`, so a few starting squares moved to bring them back (player-side wins of 9, before the change, after it, and now): Frozen line 3, 0, 3 (Ember's extra rocket team at 8,6 is a scout car instead), Coral coast 4, 0, 4 (Ember's second bomber at 18,14), Red canyon 5, 3, 6 (Azure's rocket artillery at 5,9), Twin harbours 6, 4, 6 (Ember's rocket artillery at 19,10), Granite peaks 5, 7, 5 (Ember's rocket artillery at 4,2). The rest stayed within one: River crossing 5, Pine valley 5, Open ocean 4, Dune sea 3, Glacier bay 5. Easy and Moderate are 9 of 9 everywhere except Frozen line (8 and 7).

The anti-infantry change (rifle squads on rocket teams, scout cars on infantry) moved four Hard results more than one from their targets: River crossing to 8, Red canyon to 8, Granite peaks to 8 and Glacier bay to 6. On those four, Ember's added tank, scout car and rocket artillery (see More vehicles) moved to new squares, picked with `npm run sim`. Player-side wins on Hard out of 9 now, each within one of its target: River crossing 5, Pine valley 6, Red canyon 5, Frozen line 4, Coral coast 3, Twin harbours 7, Granite peaks 5, Open ocean 5, Dune sea 2, Glacier bay 4. Easy and Moderate are 9 of 9 on every battle.

## Campaign

Campaign missions are played against the computer only, and you attack. Pick **Campaign** above the battle list. Missions are numbered apart from skirmish battles, and the opponent drop-down is fixed to the computer.

- The computer has the only headquarters and the bigger army, dug in round it. You have a factory where you start and no headquarters. Win by capturing its headquarters or destroying its army; lose if your army is destroyed.
- **How the computer defends** (`postOf`, `ZONE` in `src/engine/ai.ts`): each unit it starts with guards the square it started on (`Battle.posts`). It only moves to squares within `ZONE` (4) squares of its post, fires on whatever it can reach from there, and goes back to its post when no enemy is that close. Pull one group out at a time, or shell it from beyond its zone with rocket artillery. If your infantry gets onto its headquarters, every unit leaves its post to save it. Units it builds during the battle have no post and come after you as in a skirmish.
- Both sides get the usual income and can take oil rigs.

| Mission | Map | What it is |
|---|---|---|
| 1 | **River line** (pine) | You start in the north-west corner. A river winds from the west edge to the east edge with four bridges, and Ember holds everything south and east of it: a group with rocket artillery behind each bridge, a reserve, and its headquarters in the far south-east corner. 16 units against 23. |
| 2 | **Delta landing** (grass) | Four islands round a central bay, joined by four bridges. You land on the south-east island with boats in the bay; Ember holds the other three, with its headquarters on the north-west one and boats of its own. Your factory by the bay builds boats; so does Ember's harbour factory. 17 units against 26. |
| 3 | **Mesa fort** (sand) | You start in the north-west corner of a desert. Ember's headquarters is in a fort on a mesa in the south-east, walled by cliffs that only infantry can climb, with a gate on the north road and one on the west road. A picket holds the oasis halfway; tanks and rocket artillery wait behind both gates. 15 units against 21. |
| 4 | **Deep forest** (pine) | Forest nearly everywhere, which slows vehicles to a crawl, and a lake in the middle. From your corner in the south-west, one road runs round each side of the lake to Ember's headquarters in a clearing in the north-east. A tank and rocket artillery hold each road, and Ember's infantry hides in the trees between them. 15 units against 22. |
| 5 | **Snow pass** (snow) | Three valleys between two ridges of mountains, joined at alternate ends, so the road zig-zags from your corner in the south-west to Ember's headquarters at the top right. Ember holds every bend and has lookouts up on the ridges; your infantry can climb a ridge to get round a bend. 15 units against 24. |
| 6 | **Cape harbour** (grass) | Ember's headquarters is at the tip of a long cape running north into the sea, with guns along the cape road, a harbour factory and boats. You start on the mainland in the south-west with boats in the bay, and your factory on the bay builds more. 18 units against 20. |
| 7 | **Ember capital** (snow) | Ember's capital fills the north-east corner behind a moat, with one bridge on the west road and one on the south road, two factories, and the most units of any mission. Pickets hold the west road and the crossroads south of the city. 16 units against 27. |
| 8 | **Ember fleet** (grass) | The sea mission. Open sea with five small islands and a few rocks; Ember's headquarters and factory are on the north-east island, and its fleet is in four groups: round its island, round the middle island, in the eastern lane and by the north-western island. You start round your island base in the south-west. Both sides build boats and aircraft only (`buildable`), and nobody has infantry, so you win only by sinking or shooting down everything Ember has. Its rigs are all at sea but Ember's, which is too. 11 units against 17. |
| 9 | **Island chain** (pine) | Nine islands in three rows of three, joined by ten bridges over two-square channels that run the whole map, so boats sail under the bridges anywhere. You start on the south-west island with boats in the channels next to it; Ember holds the other eight, with a group on every island that has a crossing and its headquarters on the north-east one, which two bridges reach. 17 units against 28. |
| 10 | **Oil fields** (sand) | A desert oil field cut into four by a grid of roads, with mesas and an oasis. Ember owns three of the eight pumpjacks at the start, so it earns $140 a round to your $80 and builds faster until you take them; four belong to nobody. A picket holds the west road and groups hold each field and the crossroads in the middle; Ember's headquarters is in the north-east corner. 15 units against 21. |

River line and Delta landing take their layout idea (a corner to attack from, a river or islands with bridges, a defender spread over the rest) from screenshots of another game; missions 3 to 10 are this game's own, and so is all the art.

Each defending group stands at a choke point it can hold: a gate, a bridge, a bend in the road, the neck of the cape. In a mission's `units`, Ember's groups are listed under comments, and any it got later (see More vehicles) come last.

Missions 8 and 9 came out too easy at first: on Hard the attacker won Ember fleet 9 of 9 and Island chain 5 of 9, while missions 1 to 7 are 0 to 2. Ember fleet got two more missile boats and a gunboat round the middle island, and Island chain a battle tank more on the west and south islands, picked with `npm run sim`. They come last in the missions' `units`, where a unit's place changes how the computer plays.

Ember fleet has no infantry, so its headquarters cannot be captured. The test that infantry from your factory can walk to Ember's headquarters skips a mission whose factories build none, and checks instead that neither side starts with any.

Balance, from `npm run sim` (the attacker's wins out of 9, computer vs computer):

| Mission | Easy | Moderate | Hard |
|---|---|---|---|
| River line | 9 | 9 | 0 |
| Delta landing | 9 | 9 | 1 |
| Mesa fort | 9 | 9 | 1 |
| Deep forest | 9 | 9 | 0 |
| Snow pass | 9 | 9 | 2 |
| Cape harbour | 9 | 9 | 1 |
| Ember capital | 9 | 9 | 0 |
| Ember fleet | 9 | 8 | 1 |
| Island chain | 9 | 8 | 2 |
| Oil fields | 9 | 9 | 2 |

Most Hard games the attacker does not win end level at the 40-round limit rather than in defeat. The computer is a poor attacker against dug-in defenders, since it sends units in a few at a time, so a person who masses their army and uses rocket artillery's range does much better. Hard is meant to be hard.

## Repairs

A hurt unit can be repaired with its side's funds. Right-click it (or select it and press **R**, or use the **Repair** button in the Selected box) and pick a half repair (half its full health back) or a full repair. The price is `REPAIR_SHARE` (0.5, in `src/data/rules.ts`) of the unit's price for each point of health put back, rounded up to $5, so a full repair always costs less than a new unit: at most half its price. For example, a battle tank that has lost 60 health is fully repaired for $60. The half repair is only offered when it is missing more than half its health and the half is cheaper. A repair is the unit's turn: it can move first (after a move a hurt unit waits, so you can repair it or press Hold), but it cannot fire afterwards. In the engine: `repairCost`, `repairOptions`, `canRepair` and `repair` in `src/engine/battle.ts`.

The computer repairs too (`withRepair` in `src/engine/ai.ts`): a unit at half health or less that has nothing worth firing on gets a full repair after its move, if the computer can pay for it.

## Screen layout

The side panel, from the top: whose turn it is and each side's units and funds, the **End turn** button (always near the top of the screen, glowing once every unit has moved), Next unit and Hold, the overview of the whole battlefield, the Selected box, then Sound, Restart battle and Clear saved progress. Under the map: skirmish or campaign, the battle list for that set (one drop-down, so it stays small as battlefields are added), opponent (fixed to the computer in a campaign mission) and difficulty, and beside them the battle log. The Selected box and the battle log stretch so the two columns end level, with the field manual straight after (see `.game` in `src/styles.css`). On narrow screens it all stacks: map, side panel, then the settings and log.

## Saving

The game saves itself in the browser (localStorage, key `ridgeline-save`) every time a unit finishes its move, a turn ends or a battle starts or ends. The next visit opens with **Continue**, which picks up the battle exactly where it was, enemy turn included. Also saved: battles won on each difficulty (ticks in the battle list), the difficulty, opponent and sound setting. **Clear saved progress** at the bottom of the side panel asks first, then forgets all of it and goes back to the start screen. Progress is per browser: another browser or computer starts fresh.

## Sound

All sounds are made in the browser with the Web Audio API, so there are no audio files. Each unit type has its own sound in `MOVE` (moving) and `FIRE` (firing) in `src/ui/sound.ts`: footsteps for infantry, engines for the scout car and tank (with clanking tracks), a jet for the fighter, propellers for the bomber, a chugging engine over rushing water for boats, and a different gun for each. The **Sound** button turns them off.

## Making a new level

Add an entry to `LEVELS` in `src/data/levels.ts`. Map letters:
`.` field, `=` road, `b` bridge, `f` forest, `M` mountain, `~` water.
Units are `[type, x, y, team]`, team 0 is you. Each side also needs one headquarters in `buildings`, as `[x, y, team]`, and one or two factories in `factories`, on field or road, at least one of them next to its headquarters (corners count).
Boats go on `~`. If either side has boats, give each side a factory with water right next to it, so both can build boats.
To limit what the factories build, list it in `buildable` (Open ocean: boats and aircraft only); the starting units must be on that list too.
Oil rigs go in `rigs`, as `[x, y, owner]` (owner `null` for nobody's), on open field `.`, or at sea `~` on a map with boats.
`npm test` tells you if a unit, headquarters or factory is placed where it can't be.
For a campaign mission add `campaign: true`: then only the computer (team 1) has a headquarters, the attacker (team 0) has a factory but no headquarters, and the computer's army should be the bigger one (the tests check all three).
Add new levels at the end of `LEVELS`: battles won are saved by their place in the list. The new level appears in its set's battle list by itself, numbered within that set, and winning the one before it offers **Next battle** (or **Next mission**). Run `npm run sim` to see how often each side wins it.

## Developers

Ridgeline Command is designed and built by **3boys&dad**.

Tested by Irfan
