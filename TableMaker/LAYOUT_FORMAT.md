# TableMaker layout format (`tablemaker-layout/1`)

A layout is one JSON file that describes a playable VPX table: its size, its materials, and every playfield component. `generate.cjs` turns it into a `.vpx` and a regression test. This document is written for a person, or an AI agent, turning a hand-drawn sketch into a layout. The rules are enforced by [lib/validate.cjs](lib/validate.cjs); the defaults live in [lib/build.cjs](lib/build.cjs) (`DEFAULTS`).

Worked examples (in the shared toolkit, `tables/example/layout.json`):
- `tables/ex01/layout.json`: Exercise 1, imported from its VPX; every part written out.
- `tables/alt01/layout.json`: hand-written; uses the flipper macro, mirroring and table-specific tests.

## Coordinates and sizes

- **Units:** VPX units, about 47 to the inch (a standard 20.25-inch playfield is 952 wide).
- **Axes:** origin at the top-left corner of the playfield (the back of the cabinet). x grows to the right, y grows toward the player. The flippers are near the bottom, at large y.
- **Ball:** radius 25 (diameter 50).
  - A gap narrower than about 55 between two walls stops the ball.
  - A lane needs 60 or more; 75 or more if the ball should pass easily.
  - Avoid gaps of 45–60 unless the ball is meant to stop there. ex01's right inlane top, 42 from the shooter lane wall, traps balls.
- **Angles:** degrees.
  - A target's `rotation` 0 faces the player, so it is hit from below. 90 faces right; −90 faces left.
  - Flipper angles follow VPX: 0 points up the table and positive is clockwise. The defaults (left: rest 120.5, raised 70; right: rest −120.5, raised −70) are standard and normally left out.
- **Polygons:** `points` is a list of `[x, y]` corners, at least 3, without repeating the first point. Either winding order works; the generator fixes it.

## Top level

```json
{
  "format": "tablemaker-layout/1",
  "table": { ... },
  "materials": [ ... ],
  "walls": [ ... ], "slingshots": [ ... ], "posts": [ ... ],
  "flippers": [ ... ]            or   "flipper_assembly": { ... },
  "drain": { ... },              (optional with flipper_assembly)
  "shooter": { ... },
  "bumpers": [ ... ], "targets": [ ... ], "rollovers": [ ... ],
  "mirror": [ ... ],
  "tests": { ... }
}
```

Every list may be left out or empty. Every component has a `name`, which becomes its VPX name and its script name:
- letters, digits and `_`, starting with a letter;
- unique across the whole table;
- not one of the reserved names `Drain`, `BallRelease`, `Plunger` or `TMTimer`.

### `table`

| Field | Required | Meaning |
| --- | --- | --- |
| `name` | yes | Script prefix and VPX table name (an identifier). |
| `height` | yes | Playfield length; 2164 for the standard size. |
| `width` | no | Playfield width (default 952). |
| `title`, `description`, `version` | no | Shown in VPX's table info. |
| `playfield_material` | no | Name of a material from `materials`. |
| `mirror_x` | with `mirror` | The x of the vertical line that `mirror` reflects about. |
| `output` | no | File name of the build (default `<name>.vpx`). |
| `gamedata`, `info` | no | Raw VPX table settings, overriding the defaults (view, bloom, glass height and others). The importer fills them in; leave them out when drawing a new table. |

### `materials`

Entries are either:
- `{ "stock": "Metal" }`, a material that ships with the base table: Metal, Plastic, Plastic White, Red Rubber, Rubber White, Playfield, and others in `base/materials.json`; or
- `{ "name": "Rail Charcoal", "color": "#243142", "base": "Playfield" }`, a coloured copy of a stock material.

Every material a component names must be listed. The component defaults use Rail Charcoal, Sling Rubber, Drain Rim, Metal, Plastic and Plastic White, so the simplest approach is to copy the list from `tables/alt01`.

## Components

Any component may carry `"vpx": { ... }`: raw VPX item fields that override what the generator writes. The importer uses this to round-trip unusual items. A sketch translation should not need it.

| Type | Fields (defaults in brackets) | Becomes |
| --- | --- | --- |
| `walls` | `name`, `points`, `height` [48], `material` [Rail Charcoal], `visible` [true], `bottom` [0] (height of its underside), `elasticity` [0.46], `sound` (true: a hidden wall behind a mesh still makes the wall-hit sounds) | A solid wall (guide, rail, lane divider, outlane wall). |
| `slingshots` | `name`, `points`, `kick_edge`, `height` [47], `material` [Sling Rubber], `score` [10] | A wall whose `kick_edge` kicks the ball. Edge `i` runs from `points[i]` to `points[i+1]`, in the order written. |
| `posts` | `name`, `x`, `y`, `radius` [10], `height` [48], `material` [Rail Charcoal] | A round post (a 12-sided wall). |
| `flippers` | `name`, `side` (`left` or `right`), `x`, `y` (the pivot), `length` [133], `height` [47], `elasticity` [0.63], `start_angle`, `end_angle` | A flipper. The left Shift key works the left-side flippers and the right Shift key the right-side ones, including extra flippers higher up. |
| `drain` | `x`, `y`, `radius` [54], `material` [Drain Rim], `delay_ms` [420] | The drain hole (VPX name `Drain`). A ball that falls in is removed and a new one is served after `delay_ms`. |
| `shooter` | `release: {x, y}`, `plunger: {x, y, stroke [108], park_position [0.2], speed_pull [0.8], speed_fire [125], material [Metal]}`, `lane_left_x` [release.x − 100] | The ball release and plunger (`BallRelease`, `Plunger`). Enter pulls and fires. `lane_left_x` is where the tests consider the ball "out of the lane". |
| `bumpers` | `name`, `x`, `y`, `radius` [45], `force` [7], `score` [100] | A pop bumper. |
| `targets` | `name`, `x`, `y`, `rotation` [0], `width` [64], `depth` [32], `height` [55], `material` [Plastic White], `score` [250] | A standup target. |
| `rollovers` | `name`, `x`, `y`, `radius` [25], `score` [50] | A star rollover switch in the playfield. |

The shooter lane's walls are ordinary `walls` (see `ShooterDivider` in the examples).

Every switch scores through the shared script (`TMSwitch`), which also counts hits for the tests. Lights, sounds, rules and modes are not part of this format yet.

### `flipper_assembly` (macro)

The macro builds the whole lower playfield from a few numbers: both flippers, both slingshots, both inlane/outlane guides, the two drain funnel walls and the drain. The shapes follow the standard modern layout of the VPW example table. Each slingshot sits just above and outside its flipper, and a guide runs down its outer side, splitting the inlane (next to the sling) from the outlane (next to the wall). The shapes are stretched so that each side runs from its own wall to its flipper.

```json
"flipper_assembly": { "center_x": 426, "flipper_y": 1720, "pivot_offset": 155, "length": 116,
                      "left_wall_x": 32, "right_wall_x": 820, "bottom_y": 2134, "drain_y": 2081 }
```

| Field | Default | Meaning |
| --- | --- | --- |
| `center_x` | 436 | Centre of the flipper area. |
| `flipper_y` | 1789 | Pivot height. |
| `pivot_offset` | 159 | Distance from the centre to each pivot. |
| `length` | 116 | Flipper length. |
| `left_wall_x`, `right_wall_x` | 25, 842 | Inner faces of the side walls. On the right that is usually the shooter lane wall. |
| `bottom_y` | 2134 | Top of the bottom wall. |
| `drain_y`, `drain_radius` | 2081, 54 | The drain. |
| `drain_opening` | 76 | Width of the gap between the funnel walls. |

It creates the components `LeftFlipper`, `RightFlipper`, `LeftInlaneWall`, `RightInlaneWall`, `LeftSlingShot`, `RightSlingShot`, `LeftDrainGuide` and `RightDrainGuide` (plus `drain`). A component you list yourself under one of these names replaces the macro's version.

Keep each side's wall-to-pivot distance (`center_x − pivot_offset − left_wall_x`, and the same on the right) between about 235 and 270. Narrower squeezes the inlane below a ball's width (it is 61 wide at 252), and wider has not been tested. With the defaults the resting flipper tips are about 94 apart edge to edge, nearly two balls. alt01 (`pivot_offset` 155, `length` 116) leaves 87. Exercise 1 left only 53; playtest feedback called that too tight.

### `mirror`

`"mirror": [{ "source": "LeftTarget1", "name": "RightTarget1", "set": { "score": 500 } }]` copies a listed component, reflected about `table.mirror_x`:
- points and x are reflected, and a slingshot's kick edge follows;
- a flipper changes `side`, and its angles flip sign;
- a target's `rotation` flips sign;
- `set` overrides other fields of the copy (score, material, size), not its position.

A playfield with a shooter lane is not symmetric. Use `mirror` for parts that are clear of the lane, and the macro (which fits each side separately) for the flipper area.

## `tests`

Generated tests come from the components themselves:
- every flipper must lift a resting ball 300+ units;
- every slingshot, bumper, target and rollover must fire when shot at;
- the plunger must launch the ball, and every ball must drain on its own;
- a seeded free sweep checks for traps;
- **launch outcomes:** plunges of several strengths are followed until they drain. A full pull must leave the shooter lane, and no plunge may drain before the ball has passed through some flipper's sweep (the wedge between its rest and raised angles). This is the check that catches "every launch goes straight down the outlane".

`tests` adds what only the designer knows:

```json
"tests": {
  "paths": [ { "name": "left lane", "from": [180, 1100], "velocity": [0, -22], "ms": 2000, "expect": "TopLane1" } ],
  "sweep": { "shots": 20, "seed": 7, "x": [60, 780], "y": [250, 1470] },
  "launch": { "power": [100, 75, 50], "repeats": 3 }
}
```

- **`paths`:** the ball is placed at `from` with `velocity` (VPX ball-velocity units; 10–25 is a normal shot, and negative y goes up the table). The switch named in `expect` must fire within `ms`.
- **`launch`:** plunger power in percent of a full pull (`power`, default 100, 75 and 50; the user's rule is that a plunge is never below 50%) and how often to repeat each. Full power must leave the lane; for less, staying in the lane is only noted. The harness learns where full is from the 100% plunges, which run first. Older layouts may still give `pulls` (hold times in ms; 1000 or more counts as full).
- **Rollover tests:** a rollover is approached rolling down from above. One on the outlane side just below a gate is only checked through the gate's open test (a ball rolled down the open outlane must trip it); it cannot be reached any other way.
- **`sweep`:** the number of random shots (`shots`, default 16; 0 turns the sweep off), the seed, and optionally the area to start from. By default the area runs from y 250 down to 250 above the flippers, and in x up to the shooter lane.
- **Per-component `test`:** `{ "from": [x, y], "velocity": [vx, vy], "ms": 800 }` replaces the generated approach for that component. Use it when the default approach (from below, or along a target's facing) is blocked.

## Validation rules

`generate.cjs` refuses a layout that breaks any of these rules and lists every error:
- `format` is `tablemaker-layout/1`; `table.name` is an identifier; `table.height` is greater than 0.
- Names are identifiers, unique, and not reserved.
- Polygons have 3 or more numeric points and a non-zero area. Every point, position, the drain and the shooter lie on the table.
- A slingshot's `kick_edge` is an edge index of its points.
- Every named material is listed in `materials`.
- There is at least one flipper, or a `flipper_assembly`; and a `drain`, unless the macro supplies it; and a `shooter` with `release` and `plunger`.
- Each `mirror` source exists and `table.mirror_x` is set; each test path's `expect` names a component.

Validation checks the file, not the play. Traps, unreachable switches and weak shots are found by the regression run (see the README).

## Checklist: from a hand-drawn sketch to a layout

1. **Scale.** Find the sketch's playfield outline and map it to 952 × 2164. If the sketch has no outline, use the flipper span: a standard pair is about 306 units pivot to pivot, with flippers 120–133 long. Write down the scale factor and the origin you used.
2. **Cabinet.** Copy the cabinet parts from `tables/alt01`: the outer rails (`OuterRail1`–`9`), `LowerStop` and `ShooterDivider`; the `shooter`; and `materials`. Change them only if the sketch moves the shooter lane or reshapes the top arch.
3. **Flipper area.** Read the pivot height, the centre and the flipper length, and fill in `flipper_assembly`. Draw extra flippers (an upper-playfield flipper, say) as `flippers` entries.
4. **Each drawn feature, top to bottom:**
   - circles with "pop" or "bumper" → `bumpers`;
   - small bars or rectangles facing the play area → `targets`, with `rotation` set toward where the ball comes from;
   - lanes at the top → `rollovers` in the lane centres, plus thin `walls` (10 wide) as lane guides;
   - free-standing lines → `walls` (give a line drawn with one stroke a width of 10–20);
   - small dots → `posts`.
5. **Name** everything in a way the rules can use later (`TopLane1`, `LeftTarget2`), and use `mirror` when the drawing is symmetric away from the shooter lane.
6. **Mark uncertainty.** A feature the sketch doesn't settle (an unclear size, a scribble) goes into `table.description` or a sibling `NOTES.md` as a question. Don't guess silently.
7. **Clearances.** Check the gaps against the ball (see Coordinates and sizes). Every lane should be at least 60 wide, and there should be no pockets the ball can roll into but not out of.
8. **Tests.** Add a `tests.paths` entry for each shot the designer drew as an arrow or described ("left orbit to the top lanes").
8b. **Sketching on a grid.** For changes to an existing table, draw on `preview.py <stage> <out.png> --grid --scale 0.8`: grid lines every 50 units, labelled every 100, so positions are read off the grid instead of estimated.
9. **Generate and look.** Run `generate.cjs`, then `tools/preview.py`, and compare the preview with the sketch side by side before running VPX.
10. **Run the regression.** Fix traps and misses in the JSON, never in the VPX, then rerun.

## Drop-target banks and gates (added for alt02, 2026-12-17)

**`drop_banks`** turns one line into a bank of drop targets:
`{"name": "FAST", "from": [x,y], "to": [x,y], "letters": "FAST", "facing_point": [x,y], "score": 100, "bonus": 1000, "reset_ms": 1500, "offset": 40}`.
- **Spacing:** the targets are evenly spaced along the from–to line and set `offset` units in front of it, on the side facing `facing_point` (usually a flipper).
- **Letters:** with `letters`, each target is named `<bank>_<letter>` and textured from `base/letters/` (A–Z, made by `tools/make-letters.py`). Give `count` instead for an unlettered bank.
- **Script:** every target scores `score` and stays down. When all of them are down, the bank scores `bonus`, which is counted as a switch named after the bank, and comes back up after `reset_ms`.
- **Tests:** each target is raised, then shot at, and then the bank bonus is checked.
- **Backing wall:** put it under `walls`. Keep it more than a ball's width (50) from bumpers; alt02's first try wedged balls against Bumper3.

**`gates`** is a script-driven flap, for example an outlane gate:
`{"name": "RightOutlaneGate", "pivot": [x,y], "length": 100, "closed_angle": 40, "open_angle": 0, "open_after_points": 10000, "test": {"from": [x,y], "velocity": [vx,vy]}}`.
- **Build:** a keyless flipper. Angles are VPX flipper angles (0 = up the table, clockwise).
- **Opening and closing:** it closes on every served ball and opens once that ball has scored `open_after_points`. The script hooks for this are `TMOnServe` and `TMOnScore`.
- **Tests:** with `test`, a ball rolled from `from` must reach the inlane just below the pivot while the gate is closed, and must drain while it is open, tripping the outlane rollover below the gate on the way.

**Rollover looks (2026-12-18).** Rollovers within 400 of the flippers (inlanes, outlanes) are VPX wire rollovers (`wire_d`); the others are stars. Give `shape` (`star`, `wire_a`–`wire_d`, `button`, `inder`) to choose.

**Balls resting in a bank (2026-12-22).** `drop_banks[].stall_ms` (try 1200) with `stall_area` `[x0, y0, x1, y1]`: a ball that sits still in the area that long knocks down the nearest standing target of the bank, scored as a hit. Use it for a bank that runs up the table: with a middle target down, a ball can rest in the hole on the target below (seen on alt04's layout, 2026-12-27).

**Drop-bank caps (2026-12-17).** A bank that runs up and down the table gets a small wall (`<bank>Cap`) over the top target's flat top and its back, so a ball can't come to rest on the target (user, alt04). `cap: false` turns it off; `cap: true` forces it.

## Ramps and switch sets (added for alt03, 2026-12-17)

**`ramps`** describes a ramp: `{"name": "Habitrail", "points": [[x,y], ...], "height_bottom": 0, "height_top": 30, "type": "four_wire", "width": 60}`.
- **Shape:** a smooth curve through the points. Its height changes evenly from the first point to the last; VPX ramps can't rise and fall within one ramp.
- **Types:** VPX's `flat`, `four_wire`, `two_wire`, `three_wire_left`, `three_wire_right` and `one_wire`.
- **No crossings:** don't make a ramp that crosses itself. Stacked sections clip their wire cages through each other (alt03 test 1).
- **Tests:** the launch test logs `top height`. A value above 25 means the ball rode a ramp.

**`switch_sets`** gives a bonus for completing a set: `{"name": "TopLanes", "members": ["TopLane1", ...], "bonus": 500}`.
- **Scoring:** when every member has fired since the set last completed, the set scores its bonus (as a switch named after the set) and starts again.
- **Members:** rollovers only for now.
- **Tests:** they check that the bonus fires once every member has been hit.

**Drop banks** can also take `"image": "symbol_star"` (one image for every target) or digits in `letters` ("123").

**Gates** work on either side: the test works out which side the inlane is on from where the pivot sits.

## Geometry checks (lib/geocheck.cjs, 2026-12-17)

`generate.cjs` checks the generated parts before it assembles anything. It writes `.work/geocheck.json`, and **any error stops the build**; `--allow-geometry` builds anyway. To check without building, run `node TableMaker/tools/geocheck.cjs <layout.json> [...]`.

**PINCH (error):** two solid parts with a gap of 25–50 units. A ball (50) can enter that gap but not pass, so it wedges.
- **Fix:** close the gap below 25 or open it to 56 or more.
- **TIGHT warning:** a gap of 50–56.

**TRAP (error, lib/settle.cjs, 2026-12-17):** a ball left at rest on the playfield must roll down to the flippers, the drain or the plunger. The check drops a ball every 24 units over the reachable playfield, lets it roll downhill, and reports any spot where it comes to rest, held on both sides. Ramps it can't pass under (floor 2–50) count as walls. It found every trap the earlier VPX runs found.
- **What counts as solid:** walls 20 or more high, bumpers, and targets. Flippers and gates move and are left out.
- **Drop targets:** the footprint is estimated at 1.25 × size wide and 0.625 × size deep. The space behind a drop target, against its backing wall, isn't counted, because it only opens once the target is down.

**RAMP checks.** Each ramp is sampled the way VPX smooths it (uniform Catmull-Rom; height changes evenly along its length).

| Check | Error | Warning |
|---|---|---|
| Turn radius | under half the width + 15 (the rails fold over) | |
| Slope | over 20% | over 12% |
| Running into a solid part | the ramp floor is below the part's top | |
| Crossing (itself or another ramp) | stretches closer in plan than the two half-widths, with less than max(ball 50, lower walls or wire cage) + 15 of height between them (65 for a wireform) | |
| Join (end of one ramp at the start of the next) | heights don't meet, or the direction changes more than 25° | the slope jumps |
| Entry | | starts above the floor with nothing feeding it |
| Exit | | dropped from above 60, or lands within 30 of a part |

**What it caught, checked against today's runs.**

Every trap or ramp failure found by VPX runs on 2026-12-17 is flagged with no VPX run:
- the alt03 curl: turn radius 40, exit slope 24%, crossings only 9–66 apart;
- the right bank wall against the shooter divider (28);
- the two stars 82 apart (42);
- the drawn 52-unit lanes (41–48);
- the alt02 FastWall against Bumper3 (41);
- ex01's old (796,1484) trap (42).

It also flags spots the random VPX sweep happened not to hit:
- alt02: the FAST targets 46 apart, and RightTarget1 and RightTarget2 at about 50;
- alt03: the gaps between neighbouring drop banks (47 and 48) and between RightLower and RightStars (49).

**Test logging.** When a plunge rides a ramp, the launch line gives the highest point and where it was, for example `top height 55 at (x,y)`. A ball that stops anywhere other than the shooter lane's release gets a NOTE with its position.

## wireforms (lib/wireform.cjs, 2026-12-17)

A wireform is a ball path built as two separate parts:
- **Collision:** hidden, flat VPX ramps (`<name>_C1` … `_Cn`). These are what the ball actually rolls on.
- **Visual:** a non-colliding wire mesh (`<name>_Wires`) swept along the same centreline.

This technique was studied, read-only, from the VPW Twilight Zone (vpuniverse file 20930, "Contact Author First" for mods). No geometry, mesh or script from that table is used here.

**Example:**
```json
"wireforms": [{ "name": "Habitrail", "fed_by": "plunger",
  "path": [[892,820,0], [892,600,null], ..., [700,86,76], [630,90,76], ..., [702,114,4], ..., [470,90,2]],
  "test": { "speeds": [28, 36], "probe_speeds": [20] } }]
```

**`test.then`:** the name of the rollover (inlane switch) a wire that ends in the air must drop onto. The ride test then also checks that the ball trips that switch, lands, and leaves at the bottom of the inlane.

**`path`:** a list of `[x, y, z]` points, where z is the height of the path's floor at that point.
- The plan curve is a centripetal Catmull-Rom through the points, so it doesn't loop or overshoot.
- Heights are a monotone cubic over the length, so they never overshoot the heights you give.
- **A `null` z is spread evenly by length** between its neighbours. Give only the heights that matter (entry, crest, each crossing, exit) and leave the rest `null`. The first point defaults to 0.

**What the generator does:**
- Samples the centreline every `step` units (15).
- Cuts it into sections. A section ends before it would pass near itself, or at `section_max` (1000). Neighbouring sections share their joining point exactly. Joins on fast stretches can throw a ball, so there are as few as possible.
- Writes each section as a hidden flat ramp:
  - `height_bottom` and `height_top` are both 0;
  - each drag point carries its own z (VPX adds it to the ramp's height);
  - points are non-smooth, so VPX doesn't re-smooth them;
  - collision walls are as tall as `wall_height_max` (80), or `wall_height` (50) on a section that passes under another part of the path, where the room above is needed.
- **Entrance and ends at table level** (z 5 or less): the first `entry_length` (90) flares from `entry_width` (width + 24) to the width, so an off-centre ball funnels in; the rails bend down into the table over the last `recess` (60) units, so no wire ends stick up for a ball to hit.
- **Lid:** a hidden, colliding ceiling `lid_height` (62) above the floor over every bend tighter than `lid_bend_radius` (300), plus `lid_extend` (60) either side. It is left out wherever another stretch passes overhead. A fast ball that leaves the floor in a bend hits it and drops back (alt04: full plunges at speed 52 jumped the first bend). `lid: false` turns it off.
- Writes the wires as one static mesh primitive:
  - rails at `[lateral, height]` offsets from the floor centre (default: two the ball rolls on at ±12, two side rails at ±31 / 28, radius 3);
  - round hoops around the ball every `tie_every` units (90);
  - the mesh is written as `Primitive.<name>_Wires.obj` beside its JSON, in vpxtool's OBJ convention (z negated).

**Options and defaults:**

| Option | Default |
|---|---|
| `width` | 56 |
| `wall_height` / `wall_height_max` | 50 / 80 |
| `entry_width` / `entry_length` / `recess` | width + 24 / 90 / 60 |
| `lid` / `lid_height` / `lid_bend_radius` / `lid_extend` | true / 62 / 300 / 60 |
| `step` | 15 |
| `section_max` | 1000 |
| `rails` | see above |
| `rail_radius` | 3 |
| `tie_every` | 90 |
| `tie_radius` | 2 |
| `material` | `Metal` |
| `friction` | 0.15 |
| `elasticity` | 0.3 |

**Checks.** The geometry check sees the hidden ramps, so crossings, joins, slopes, turn radius and running into parts are all checked before VPX runs.
- **Crossings:** the upper floor must be at least `max(ball 50, lower walls or cage) + 15` above the lower floor, which is 65 with the default walls.
- **Slopes:** limits apply uphill (12% warning, 20% error) and downhill (25% warning, 35% error), in the ramp's direction.

**Tests:**
- **Ride steps (`test.speeds`):** each places a ball at the entrance at that speed. It must pass 10 checkpoints in order to the exit. A checkpoint counts only at its own height, so the levels at a crossing can't be confused. `probe_speeds` only report.
- **`fed_by: "plunger"`:** every launch reports how many checkpoints the ball reached, and full plunges must ride the whole wireform.

**Plunger energy (measured):** with the default plunger (`speed_fire` 125, entry at y 820), a full plunge leaves the lane at about speed 38 and stalls a ball near floor height 95. Keep a plunger-fed crest at about 75 or lower with that plunger. alt04 raised its crest to 124 (so playfield balls pass under) with `speed_fire` 160, which leaves the lane at about speed 50–52; 75% power does not make the crest.

## Game, sound, lights and art (2026-12-18)

Every generated table now plays as a finished game. All of this is made from the layout's own parts; nothing is
table-specific, and none of it collides, so ball paths and the geometry checks are unchanged.

**Game (modules/game.vbs, from the Exercise 46/47 templates).**
- No game runs when the table loads: the DMD shows game over, the high score, then credits. **5** adds a credit, **1**
  (Start) starts a game; Start during ball 1 adds players 2–4. Credits and the high score are saved between sessions.
- Balls per game (3), ball save after the first switch (10 s), end-of-ball bonus. F12 options: balls per game (3 or 5;
  `rules.balls_option: false` takes the choice out, so it is always `rules.balls`), free play, mechanical and ball-roll volume.
- Score display: FlexDMD 128×32 (player, score, ball, last award or bonus). No B2S backglass yet.
- The test copy runs in test mode: a game starts by itself, balls never run out, saves go under `<table>Test`. A last
  `game` test step checks credits, Start, bonus × multiplier, ball save and game over.

**Rules (lib/script.cjs), set with `rules`:** `{balls: 3, ball_save_ms: 10000, bonus_unit: 1000, skill_shot: 5000,
hot_start: 2500, hot_step: 2500}`.
- Rollovers and targets add a bonus unit; bonus = units × `bonus_unit` × multiplier, paid when the ball drains.
- A switch set (top lanes) lights a lamp per lane, and the flippers move the lit lanes (lane change; `lane_change:
  false` on the set turns it off). Completing the set scores its bonus and raises the multiplier (2X–5X).
- **Skill shot:** on each new ball one lane of the first set blinks; if the first switch the ball hits is that lane,
  it scores `skill_shot`.
- **Hot shot** (the Firepower idea of flashing the target before the shot): one drop bank or stand-up target blinks;
  hitting it scores the hot value, which grows by `hot_step`, and another shot starts blinking.
- A completed drop bank adds 3 bonus units, shows on the DMD and fires the flashers.

**Sound (modules/fleep.vbs, base/sounds).** VPW's Fleep mechanical sounds, as in Exercises 26–29: flippers, slings,
bumpers, drop and stand-up targets, rollovers, drain, ball release, plunger, ball rolling and drops, wire-ramp rolling
on wireforms, GI and flasher relays, start button and coins. Only the sounds the script can name are imported.

**Lights (lib/polish.cjs).** `polish: false` turns this off, or `polish: {gi: false, inserts: false, flashers: false}`
turns parts off.
- Inserts (classic VPX lights shaped as round inserts or arrows): one per lane in a set, one in front of each drop and
  stand-up target, 2X–5X above the flippers, and SHOOT AGAIN between them. At game over every insert blinks.
- GI: warm glows beside each slingshot, along both sides and at the top (VPW gi settings), dropped briefly at each
  drain with the relay sound.
- Flashers: two at the top corners and one over the bumpers, flashed by the rules.
- Pop bumper bulbs: a warm light under each cap (part of the GI) that blinks off for a moment when the bumper fires.
- Inserts carry the playfield image, so a lit insert shows the printed insert and its label (2X, 3X ...) brighter.
- Ambient ball shadow (VPW ZSHA, Exercise 44) under each ball on the playfield.

**Art (lib/art.cjs, tools/make-art.py).** `art: false` turns this off; `art: {palette: 'sunset'|'ocean'|'neon', title,
plastics: [wall names]}`.
- A generated playfield image: colour gradient with rays, a band behind the lanes, rings under the bumpers, the title,
  and every insert drawn as dim coloured glass with a light rim and its label.
- Striped plastics over the slingshots (and any walls in `art.plastics`), white rubber bands around the slings, and an
  apron over the drain with the title and a rules card.
- Visible walls take the palette's wall colour (a glossy `TM Wall` material); the ball, ball decal, environment and
  colour grade are VPW's (base/images).
- Python with Pillow (the Blender bundle) draws the images; without it the table builds with no images.

**Screenshots.** `tools/shot.ps1 -Table <vpx> -Out <prefix> [-Screen <left X of the player's screen>]` opens a table,
brings the player to the front (VPX dims a player without focus), captures that screen and closes VPX. Crop the
player area and delete the full captures.

**Script check.** After building, `generate.cjs` parses the test script with Windows' VBScript (`cscript`). A
compilation error stops the build and prints the line, before any VPX run.

## Spinning discs and moving diverters (2026-12-18, alt04 playtest)

`discs`: `[{ "name", "x", "y", "radius": 38, "max_spin": 0.18, "period_ms": 2300, "grip": 0.07, "bias": 0 }]`. A flat wheel set
in the playfield (a non-colliding primitive with the generated `tm_disc` slices). A 17 ms timer (one 60 fps frame) turns it and pushes any
ball on it (inside the radius, below z 40) along the disc's surface. The spin follows a sine wave (`max_spin` radians
per 10 ms at its peak, one cycle every `period_ms`), so it speeds up, slows, reverses, and each ball gets a different
push; `bias` shifts the sine so it turns one way for longer. A ball that crosses the whole disc is pushed one way and
then back, so place it where the ball crosses one side of it. Use it to spread a fixed feed (a ramp or wireform exit)
across lanes. alt04: it widened the habitrail feed from one lane to two or three, never all five (see
tables/alt04/RESULT.md, known issue).

`diverters`: `[{ "name", "x", "y", "angle": 180, "swing": 70, "period_ms": 650, "length": 45 }]`. A short, weak
flipper that no key drives, swung between `angle ± swing/2` by its own timer. Placed on the line of a ball's path it
deflects the ball to one side every time (alt04 first try: 8 of 9 plunges went right into Bumper3); its tip has to
sweep across the path from the side. Not used on any table now.

Also from the alt04 playtest:
- Slingshot bands animate: each sling with a `kick_edge` gets the rest band and two bands with the kick edge bowed 9
  and 18 units out; a sling hit shows the far one, then the near one, then the rest band (25 ms a step).
- Drop banks with any target down are raised when the game ends and when a game starts (`TMResetBanks`).
- Each plunge's log line lists the first switches it hit (`first switches: TopLane2 Bumper1 ...`), so lane spread
  can be read from a run.
- A ball that stops for 1.5 s in a plunge test is nudged (up to 3 times, from different sides), as a player would. A
  nudge that frees it is a NOTE; a ball 3 nudges cannot free FAILs. (A rest spot is acceptable if a nudge frees it.)

## Gem quest, loops and the cart skill shot (lib/gems.cjs, 2026-12-27)

- **`gems`:** a list of things to win once per player: `{ name, switch, lamp, model, event }`, plus `clear` (a drop bank that wins it) or `multiball: true`. The others are won by `lifts[].crash` and `trips[]`, whose `award` is the gem's `switch`. `all` pays when every one is won. A won gem's lamp and model stay lit. `step` (2026-12-28): a lamp of its own for the progress: off, on after the first hit, blinking when one more wins it, on once won; between games it runs its insert's `attract` pattern.
- **`lifts[].crash` / `trips[]`:** `hits`, `hit_events` (cabinet events for the hits before the last), `trips[].after_lift` (counts only once that lift's gem is won), `crash.lock` (the crash locks a ball while the ramp is up).
- **`loops`:** `{ sides: [two rollovers], ms, score }`. Up one side and down the other raises the bonus multiplier.
- **`skill`:** a rollover with `lane: true` just above the ball resting on the plunger; a cart crosses the display every `pass_ms`; the launched ball passing it decides JUST RIGHT, TOO SOON or TOO LATE.
- **`cave.modes[]`:** `blast` (dynamite first), `pays` (`switches`, `score`, `step`). **`rules.high_score`:** the best of the four scores to beat on a new table (the others are 75, 50 and 25 % of it). **`rules.awards`:** `[{ score, give: 'ball' | 'credit' }]` in rising order; without it `rules.replays`, all credits. **`drop_banks[].label`:** what the display says when the bank is cleared.

## Displays: backglass, FullDMD and FlexDMD (lib/displays.cjs, 2026-12-18, M4)

**Convention (user, 2026-12-18): the generator defines display content and behaviour, not screen coordinates or hardware.**
- **Backglass and FullDMD positions:** from the cabinet's global `C:\vPinball\VisualPinball\Tables\ScreenRes.txt`, which you set once with the B2S screen-res editor.
- **FlexDMD outputs and window:** from the global `VPinMAME\DmdDevice.ini`. That includes the virtual DMD, a future ZeDMD and any other dmdext output.
- **Per table:** every generated table follows these files. TableMaker writes no `.res` and no `DmdDevice.ini` unless the layout asks for an override. It always writes `B2STableSettings.xml` (DOF plugin on), because B2S reads it from the table's folder.

| Display | What it is | Driven by |
| --- | --- | --- |
| backglass | B2S main panel: original art drawn in code (`tools/draw-displays.ps1`), title marquee (lamp 46), medallion (47), one feature lamp per kind of part (60–66: pops, slings, targets, ramps, lanes, spinner, scoop) and a ring of chase bulbs (80+) | `modules/displays.vbs`: attract chase, feature-lamp flash per cabinet event, medallion burst on big events |
| fulldmd | B2S DMD panel (`DMDType` 3), placed by ScreenRes.txt lines 8–11: four player scores, credits (player 5), match (player 6), ball, player up, shoot again, replay, tilt, game over, match | `modules/awards.vbs` `TMBgSync` (B2S EM IDs 30–35, 41, 45) |
| flexdmd | FlexDMD 128×32 score and event display | `modules/game.vbs` (`DmdShow`, `DmdBlink`) |

```json
"displays": {
  "backglass": { "enabled": true, "chase": 28, "hue": 200 },
  "fulldmd": { "enabled": true },
  "flexdmd": { "enabled": true, "mode": "region", "region": { "x": 360, "y": 730, "w": 1200, "h": 300 } }
}
```

- **`flexdmd.mode`** only changes the art:
  - `region` (default): the FullDMD panel has a dark slot at `region`, in panel pixels (1920×1080). To fill it, line the virtual DMD up with the slot once in the global DmdDevice.ini.
  - `alongside`: no slot.
  - `independent`: no FullDMD panel.
- **Optional overrides, not standard:**
  - `"screen_res": { "playfield": {x,y,w,h}, "backglass": {...}, "fulldmd": {...} }` writes `<table>.res`. B2S reads it before ScreenRes.txt.
  - `"dmddevice": { "window": {x,y,w,h}, "outputs": { "zedmd": { "enabled": true, "port": "COM5" } } }` writes a table `DmdDevice.ini`: the global one plus these changes. `tools/play-table.ps1` and the test driver pass it with `DMDDEVICE_CONFIG`.
- **`displays.fulldmd.art`** (2026-12-27): folder with own B2S panel art (`dmd-dark.png`, `dmd-lit.png`, `dmd-lamps.json`, `dmd-scores.json`) in place of the drawn panel; `pictures` = folder of the lamps' own pictures. A lamp with `image` uses that picture instead of a piece of the lit art, so several steps can sit in one place, told apart by `value` (the gems: lamps 70 and up).
- **Borrowed DOF name:** DOF finds a table's row by the name in `cGameName`, which B2S passes on. A table that isn't in the DOF Config Tool can use an unused table's name there, with our effects saved under that table in the user's own account. `VPMAlias.txt` doesn't help: neither DOF 3.2 nor the B2S server mentions it, it is VPinMAME's (searched in the programs, 2026-12-27). The matrix picture must then have the borrowed name too (`<name>.gif`), and other people don't get the row. Not tried yet. To get an own entry, the user asks in the Direct Output Support forum on vpuniverse.com (only its admins add tables; looked up 2026-12-27): give the table name and `cGameName`, and settle that name first, because the entry is tied to it.
- **`displays.pup`** (2026-12-27): a PuP score screen on PinUP's FullDMD (screen 5). `pack` (the game name, also the folder in PUPVideos), `pieces` (folder with `pieces/*.png` and `places.json`), `gems` (order), `hints` (shot name per gem). The build writes `build/pup/<pack>`; copy it into `PinUPSystem/PUPVideos`. Without the pack, or while screen 5 is still PinUP's starting box, the table keeps its normal display. For a look in a test: `force` and `custom_pos`.
- **Files next to the build:** `<table>.directb2s`, `B2STableSettings.xml`, `displays.json` (the resolved settings), and `displays/` (the drawn art).
- **`B2STableSettings.xml`:** without `ArePluginsOn` in the table's folder, B2S never loads the DOF plugin. That is why DOF looked dead on this PC until 2026-12-18. The test driver now starts VPX in the table's folder.
- **Play a table:** `tools/play-table.ps1 -Table <name>`.

## Scoops, one-way gates and transparent ramps (2026-12-18, Gem Cavern)

**`kickers`:** a scoop or saucer.
- **Fields:** `{ "name", "x", "y", "radius": 25, "type": "hole", "surface": "", "kick_angle": 180, "kick_force": 10, "kick_z": 0, "hold_ms": 700, "score": 500 }`.
- **Behaviour:** it scores, holds the ball `hold_ms` (Fleep saucer sounds), then kicks it out:
  - `kick_angle` is in degrees clockwise from straight up the table (180 kicks toward the flippers);
  - `kick_z` is the kick's inclination.
- **`surface`:** names a wall or ramp to sit on, for example a raised cave floor at the top of a ramp (a VPX kicker surface).
- **Raised floors:** the floor wall must be a little lower than the ramp top that feeds it. Gem Cavern uses 55 under a ramp ending at 60, otherwise the geometry check reports the ramp running into it.
- **Tests:** a test `path` can `expect` a kicker's name.
- **Cabinet:** kickers get the `Kicker` cabinet event and a part code, appended after the other parts so existing tables keep their codes.

**`oneway_gates`:** a VPX one-way wire gate.
- **Fields:** `{ "name", "x", "y", "length": 70, "height": 50, "rotation": 0, "material": "Metal", "type": "wire_w" }`.
- **Source:** Exercise 20's verified ShooterGate.
- **Sound:** gates join Fleep's `GatesWire` collection.
- **Use:** at the top of a shooter lane that opens into an orbit loop. Test that a ball coming back down the loop doesn't rest on the gate.

**Transparent coloured ramps.** No new field is needed: give the ramp a material with VPX overrides, for example `{ "name": "Ramp Amber", "color": "#ff9a1e", "base": "Opacity80", "vpx": { "opacity": 0.55, "opacity_active": true } }`.

**Ramp bases (geometry lesson).**
- **Seal the high end:** where a ramp's floor is above 50, a ball can roll under it and then get stuck where the floor comes down. Close that space with a low solid base (height 30) under the ramp's high end.
- **Slope the base tops** so a ball rolls off.
- **Join it to the neighbouring orbit island**, so no V-shaped notch is left.

Also: a ball can wedge in the V between a pop bumper and a ramp wall, unless the gap is 56 or more, or the ramp is higher than 50 there. A wireform U-turn needs true semicircle points: a spline through a few corner points comes out tighter than it looks.

## Supplied art and insert lights (2026-12-18, Gem Cavern)

- **`art.playfield_image`:** `{ "path": "ref/art.jpg", "quad": [[x,y] TL, TR, BR, BL] }`.
  - The source quad, in the image's pixels, is warped onto the whole playfield. A perspective render or a drawing can be lined up by its flippers.
  - The generated decoration is skipped, and the path is relative to the layout's folder.
  - Line it up with a gridded warp first. Gem Cavern's photoreal reference needed its height compressed about 8% to put its flippers on alt04's.
- **`displays.backglass`:**
  - **Fields:** `{ "image", "title": [x,y,w,h], "glows": [{name,x,y,r,color}], "chase": glows-1 }`. Coordinates are in the source image's pixels.
  - **Tool:** `tools/make-backglass-image.py` fits the art to the 1920×1080 panel, with blurred side bands for 4:3 art. Ask for 16:9 art: the user does not accept side bands (2026-12-22). Lamps are clipped to the panel; one reaching past the edge used to stop the build with "Out of memory".
  - **Lamps:** each glow becomes a lamp (the first is the medallion, 47; the rest chase from 80). The lit image only brightens and haloes inside the glows, so the B2S bulbs show no seams. The attract chase makes the backglass gems twinkle.
  - **`lights` (2026-12-28, Gemstone's dungeon backglass):** shaped, see-through lights in place of `glows`: `{ size, dim, dim_title, list, play, flash, seq, preview }`. `list`: `{ name, id, shapes, color, glow, gain, only, steps }` (`tools/make-backglass-lights.py` explains them). `play`: `{ id: VBScript condition }` with `n` = animation step (100 ms) and `p` = player; `flash`: `{ id: [event codes] }`; `seq`: the ids of the show before a game. A light with `steps` is left to `TMBgGems`. Script: `modules/displays-lights.vbs`. Use 46 and 47 for the name, 80 up for the gems (they alternate on big events); all ids below 101, because DOF events light lamps with the same number. Example: `tables/gemcavern2/make-backglass-dungeon.cjs`.
- **`inserts`:** `[{ name, x, y, r, color, shape: 'circle'|'arrow', dir, state }]` are insert lights under the art (`L_<name>`).
  - Lit, they show the printed insert brighter.
  - Set `polish.inserts: false` to drop the generated ones when the art has its own.
  - `insert_twinkle: true` gives every insert with no `state` its own short blink pattern and speed, a twinkling field. These stay out of `AllLamps`, so game resets leave them running until the rules take them over.
- **Geometry lesson:** rock fills between ramps must reach up to where both ramps are higher than 50, join the neighbouring bases, and have no flat top edge facing up the table. Slope them toward an orbit lane or open playfield, or a slow ball rests there.

## Lock and multiball (lib/lock.cjs, 2026-12-19, Gem Cavern)

**Layout:**
```json
"lock": { "kicker": "CaveScoop", "balls": 3, "lit_by": ["LockTarget1", "LockTarget2", "LockTarget3"],
  "jackpot_switches": ["AmberMade", "BlueMade"],
  "mystery": { "left": "AmberDrop", "right": "BlueDrop", "force": 4 },
  "flaps": { "left": "FlapL", "right": "FlapR" },
  "lamps": { "lock": "L_LockLit", "jackpot": "L_Jackpot", "super": "L_HeartCrystal", "locked": ["L_Lantern1", "L_Lantern2", "L_Lantern3"] } }
```
Optional values: `hold_ms`, `kick_angle`/`kick_force`, `score`, `lock_score`, `jackpot`, `jackpot_step`, `super_mult`, `ball_save_ms`.

**Lighting and locking:**
- Hitting every `lit_by` switch lights the lock, per player.
- The lock kicker then holds the ball and destroys it, which counts as a lock. A replacement ball is created and auto-plunged.
- Lock number `balls` starts multiball.

**Multiball:**
- **Balls:** one ball comes out of the scoop, and the rest are created at the ball release and auto-plunged one at a time when the shooter lane is clear (Aerosmith Original 2021 pattern; no physical trough).
- **Drains:** the balls in play are counted (`tmBIP`). A drain ends the player's ball only when it was the last ball. During `ball_save_ms`, a drained ball is put back.
- **Jackpots:** `jackpot_switches` score the jackpot, which rises each time and lights the super. The lock kicker collects the super (`super_mult` × jackpot).

**Mystery:** with the lock unlit, the scoop picks at random between kicking the ball out and each route given.
- A route destroys the ball and creates it again at an **exit-only kicker** (`kickers[].exit_only: true`: invisible, disabled, no hit sub) set on a ramp or wireform `surface`. That kicker kicks it along the wire (`left_angle`, default 270; `right_angle`, default 90).
- The `flaps` are `diverters` with `period_ms: 0`: script-driven flippers that swing while a route is taken.

**Supporting changes:**
- **Ramp switches:** `rollovers[]` take `surface` (a trigger on a ramp, for made-ramp switches), `visible: false` and `test: false` (no hit test; the path tests cover them).
- **Hooks:**
  - `TMSwitch` calls `TMMechSwitch`, `TMBallEnded` asks `TMMBDrain` first, `TMNewBall` calls `TMMBNewBall`, and timer `TMMBTimer` runs the queue.
  - Without `lock`, all of these are empty, so other tables are unchanged.
- **Test step:** `mb` starts multiball and expects `balls` in play, then expects it to end as they drain.

## Shot flow first: lines of fire, flared mouths, cave hub (2026-12-19, Gem Cavern 2)

**Measure the flippers before placing shots.** Build the table with an empty upper playfield and run a shot map alone
(`tests.only: ["shot"]`). Each SHOT line now gives the heading off the bat and the x where the ball crosses
y 1400/1200/1000/800/600/400, so a ramp mouth or orbit entrance can be put on a real line of fire.
- Standard `flipper_assembly` (alt04/gemcavern geometry), inlane-fed, 20 ms steps (run 20261219-115644):
  - right flipper: 560-620 ms go straight up (x 470-540 at y 900), 640-660 ms head -9 to -10 deg (x 320-345 at y 900),
    680-700 ms head -21 to -28 deg (x 70-150 at y 800: the left orbit);
  - left flipper: the mirror image: 600-620 ms head 1-3 deg (x 350-400 at y 900), 640-660 ms 9 deg (x 510-530),
    680 ms 18 deg (x 680 at y 900, 790 at y 600: the right orbit); from 700 ms the ball is off the bat.
  - Shots are straight lines on the playfield to well within 10 units; the useful window is 540-720 ms.
- So a flipper covers the far side and the centre: the right flipper the left orbit, a left ramp and the centre; the
  left flipper the centre, a right ramp and the right orbit. A mouth beyond the far line (gemcavern's blue at x 722,
  y 1000) cannot be made.

**`tests.shot_map`** may be an object: `{ switches: [...], feed_ms: [from, to, step], bat: false, drop: ["Gate_1"] }`.
`drop` knocks those drop targets down before each shot (a barrier in front of a ramp). `tests.paths[].drop` does the
same for a path. **`tests.only`**: `["shot", "path", "drop"]` keeps only those steps, for a quick run (not a regression).

**`ramps[].width_bottom`**: a mouth wider than the ramp (gemcavern2: 100 narrowing to 60). VPX narrows the ramp evenly
along its length; geocheck and the trap check follow the taper.

**`cave`** (lib/cave.cjs, needs `lock`): several ramp tops lead into one cave and the cave state picks the exit.
```json
"cave": { "barrier": "CaveGate",
  "entrances": { "amber": "AmberTop", "gold": "CaveScoop", "blue": "BlueTop" },
  "exits": { "wire_left": { "kicker": "AmberDrop", "angle": 270, "force": 4 }, "wire_right": { ... } },
  "self": { "gold": { "angle": 180, "force": 6 } },
  "default": { "amber": "wire_left", "blue": "wire_right", "gold": "gold" },
  "modes": [{ "name": "CAVE-IN", "start_by": "Emerald", "times": 2, "exits": ["wire_left", "wire_right"] }],
  "dynamite": { "lamps": ["L_Lantern1", "L_Lantern2", "L_Lantern3"], "ms": 1200 },
  "lamps": { "open": "L_ArrowC3", "mode": "L_ArrowC2" } }
```
- **Entrances** are kickers at the ramp tops (the lock kicker may be one; lib/lock.cjs hands its non-lock balls to the
  cave). An entrance holds the ball `hold_ms`, then sends it to its exit: an exit-only kicker (teleport, the mystery
  pattern) or `self` (kicked back out of the entrance).
- **Barrier:** a one-target drop bank (long `reset_ms`); knocking it down opens the cave. It is raised on every ball.
- **Dynamite:** cave open, no mode, and the ball would leave by its own entrance: flashes and flickering lamps for `ms`
  while the ball is held (the miners blasting the exit paths).
- **Modes:** `start_by` firing `times` (a drop bank's completion, say) starts the mode until the ball ends; its exits
  are taken in turn.
- **Exits and wires:** a ramp that ends where a wireform starts still rolls onto the wire if the kicker misses.

## Spinners (2026-12-22)

`"spinners": [{ "name", "x", "y", "rotation" [0], "length" [62], "height" [58, the axle], "damping" [0.988], "score" [100 a turn], "plate" }]`

- VPX's own Spinner does the physics, the count and the sound.
- **`plate`:** the name of a model (`models[]` with `"moves": true`, its origin on the axle). VPX's spinner is hidden and the model turns with it, so the two faces can carry different pictures. `lean` [0] tips the model back by that many degrees at rest, so the front reads from a high camera.

## Shaped lights and tight target rings (2026-12-22, Gemstone Madness)

- **`art.playfield_image.lit`:** a second picture, the same art with every insert on.
- **`inserts[]`:** `outline` (points in table units) gives a light its own shape; `lit: true` makes it show its piece of the lit picture; `named: true` lets it stand in for one of the game's own lamps (`Mult2`, `ShootAgain`, `<target>`, `<rollover>`); `pattern` and `interval` make it blink on its own; `attract: ["1000000", 170]` is how it blinks while no game is on. A lit insert is a light plus a flasher (`<light>_Glow`) that follows it.
- **`drop_banks[]`:** `width_scale` makes the targets narrower; `both_sides: true` lets a ball knock them down from behind too (needs a `follow_drop` model on the table); `cap_visible: false` hides the end wedge.

## Baked light (2026-12-27)

VPX lights a still model flatly. `tools/bake.ps1` bakes real light and shadow into the textures: no AI, only Blender and an NVIDIA card. Gemstone Madness: test 4 s, full 16 s (two parts, RTX 5060).

1. **Shapes first.** Bake when the shapes are final; a changed mesh needs a new bake.
2. **Plain paint.** Each part needs a texture with only its colours, no painted shading (else it is shaded twice), on UVs that don't overlap.
3. **`bake.json`** beside the table: `layout`, `out`, `models: [{ name, paint, match }]`, `sun`, `sky`, `size`, `samples` (explained at the top of `tools/bake-models.py`). `match` is a texture whose brightness is right; the bake is set to it.
4. **Test:** `tools\bake.ps1 -Bake tables\<table>\bake.json -Test`, point the layout's `bake` at `<out>-test/marks.json`, build, look in VPX. Then the same command without `-Test`, and `bake` at `<out>/marks.json`.
5. **`bake`** in the layout: the path of `marks.json` (from TableMaker/). The builder swaps in the baked textures and stops if a mesh changed since. `BAKE=0` builds without.

Leave out what moves, drops, glows or is see-through: the script ignores moving and dropping models even as shadow casters. Bake into still parts only.
