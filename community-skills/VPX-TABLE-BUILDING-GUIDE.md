# VPX table building guide

By a community table builder, December 2026. Shared so it can help others.

This is a tutorial to read or listen to. Southpaw, Stunt Car, 2 in 1 and Adventure are the author's own tables. The script samples were rewritten for this toolkit; all of them are in `docs/script-samples.vbs`.

## Overview

This guide is a working method for taking a Visual Pinball X (VPX) table from source scans to a cabinet-ready release, including VR, backglass, DOF and PuP extras. It draws on the VPin Workshop (VPW) tutorials, Scott Wickberg's design series, and lessons from real builds (Southpaw, Stunt Car, 2 in 1, Adventure).

### Tools to install

| Tool | What it does | Where to get it |
| --- | --- | --- |
| Visual Pinball X 10.8 | The editor and player. Release tables against 10.8; treat 10.9 as a test bed until it leaves beta | GitHub vpinball releases |
| VPW Example Table | The reference for nFozzy/Roth physics, Fleep sounds, zCol materials, rubber posts and flipper triggers. Copy from it, don't recall it | VPUniverse file 7787; extracted on GitHub as francisdb/vpw-example-table-extracted |
| vpxtool | Extracts a .vpx into editable files and reassembles it; imports and exports the script; good for diffs and bulk edits | GitHub, francisdb/vpxtool |
| GIMP or Photoshop | Straightening scans, playfield art, inserts, plastics | Free / Adobe |
| Blender + VPX Light Mapper toolkit + Pinball Parts Library | Baked lighting (VLM), 3D parts, cleaning meshes | Blender.org; VPX Light Mapper GitHub (Actions build); niwak's Parts Library on GitHub |
| B2S Backglass Designer | Lit and animated directB2S backglasses | GitHub, vpinball/b2s-designer |
| DOF Config Tool and DOF Pro Simulator | Cabinet feedback: solenoids, shakers, LED strips, LED matrix | configtool.vpuniverse.com |
| PinUP Player and PuPDMD | Video backglass, topper and scoring display | PinUP Popper / Nailbuster |
| VPX VR Injector | Adds VR rooms and cabinets to an existing table | GitHub, Nesta78/VPX-VR-INJECTOR |

### The order of work

1. Gather the source pack: playfield scan, manual, parts catalog, flyer, photos, gameplay video.
2. Straighten the playfield image and register the manual's playfield drawing over it.
3. Set the table dimensions, then lay out flippers, walls, rails and ramps.
4. Add physical objects: rubbers, slings, bumpers, rollovers, gates, targets, holes and kickers.
5. Wire up switches, inserts, GI, above-table lights and flashers.
6. Script coils, kickers and rules.
7. Apply nFozzy/Roth physics and Fleep sounds.
8. Bake lighting with VLM in Blender.
9. Run the quality gates before anyone else plays it.
10. Add the extras: backglass, DOF, PuP-Pack, VR.

### Working habits

- Save As with a bumped version number after every meaningful step. Files are small and a rollback saves hours.
- Work one phase at a time and test with F5 after each.
- Keep photos of the real machine open beside the editor. The drawing gives position; the photos give height and how parts actually sit.
- Leave existing tables on the 10.8 physics profile. Converting to 10.9 throws away tuned flipper, gate and rubber behaviour.

## Building a table

Build in phases and press F5 to test after each one. For a recreation, the real machine supplies layout and rules; for an original, design comes first.

### Designing an original table

Work in this order. Skipping ahead is the classic way to waste months.

1. Sketch on paper, borrowing shots you enjoy on real machines.
2. Pick a predefined size in the Dimensions Manager so it fits other people's cabinets.
3. Rough in flippers and lanes by copying a set from another table (copy, paste, Flip X).
4. Test the shots before any art. Can you hit each shot, backhand it, go up the centre? Are they fun?
5. Write the rules, then draw the art, then code it.

**Rules**

- Give the table one clear main objective a player grasps in one game (Medieval Madness castles, Monster Bash monsters).
- Make it a ladder that escalates. Add side modes, then an extra multiball outside the ladder, then a wizard mode on top.
- Every shot needs a purpose and a lit arrow.
- Rules dictate the design: six modes means a prominent kicker to start them and lights to show them.

**Playfield art**

- Export the layout as a blueprint, invert it and set the layer to Screen so it floats as white outlines over the art.
- Work bottom-up: a quiet background texture first, then the centre, where the player's eyes live.
- Give every insert a stroke plus bevel/emboss so it reads as a cut plastic insert. This is the biggest "looks professional" trick.
- Lay out the inserts first. Once the lights are done, the table is essentially designed.
- Paint in full colour and darken at the end with an overlay layer.

**Housekeeping that bites people**

- Every object needs a material, or it renders bright pink on someone else's machine.
- Keep all sounds inside the table as .wav. A 100 MB table is fine; missing music folders are not.
- Flasher opacity can go far past 100; 1000–2000% is normal for a transparent PNG.
- Marquee selection only grabs objects fully inside the box.
- The Surface property puts an object at another wall's height. That is how triggers and flippers get onto a raised level.

### Source pack and playfield image

Collect before building: the best playfield scan, the manual or parts catalog (playfield assembly drawing, rubber chart, switch, lamp and coil lists), flyer, instruction card, backglass, photos of every area including the underside, and gameplay video.

1. Straighten the scan in GIMP: mark the registration dots down each edge on a transparent layer, draw a line top to bottom, then crop and shear until the line runs through the dots on both sides.
2. Paste the manual's playfield assembly drawing as a semi-transparent layer and align it to fixed features (flipper pivots, post holes, light holes). Export it as a second playfield image.
3. Keep that drawing registered and faded over the scan for the whole layout phase. It is the working method, not a one-off step.

### Table setup

1. File > New > Completely Blank Table. Rename layer 1 "main".
2. Import the playfield art and the blueprint in the Image Manager (F3) and switch between them as needed.
3. Set Table > Dimensions Manager first, then confirm the table properties actually changed. Getting this wrong late means every object is misplaced.
4. Check the aspect: drop a star trigger over a round playfield hole and set its radius. If the circle fits both ways, the dimensions are right.

Useful shortcuts: F2 Sound Manager, F3 Image Manager, F4 Material Manager, F5 Play, F6 Camera, F7 Live editor, F8 Collection Manager.

Common Dimensions Manager presets, in inches:

| Body | Width | Length |
| --- | --- | --- |
| Bally EM (standard) | 20.250 | 41.000 |
| Gottlieb EM (through 76) | 20.250 | 41.000 |
| Bally, Stern, Williams System 1–11 (standard) | 20.250 | 42.000 |
| Gottlieb System 80 (widebody) | 23.875 | 47.875 |
| Data East/Sega (standard) | 20.250 | 46.000 |
| Stern Modern (standard) | 20.250 | 45.000 |
| Williams WPC (standard) | 20.500 | 46.000 |
| Williams WPC (superpin) | 23.250 | 46.000 |

"Data East/Sega" means the 1990s Data East/Sega era, not Sega Japan. For 1970s Sega Japan games there is no preset: measure the scan and type the numbers in.

Unknown playfield size? Measure a standard part in the scan (a 3-inch flipper is about 3.125 in with rubber; the ball is 1-1/16 in) to get pixels per inch, then derive width and length.

### Core numbers

| Thing | Value |
| --- | --- |
| VP units per inch | 47.0588 (952 units = 20.25 in) |
| Ball | Size 50, mass 1 (required for VPW physics) |
| Wall height / plastics | Walls 50; plastics about 53 |
| Ball clearance under anything | At least 50 plus a few units |
| New ramp width | Default 30; widen to about 60, and about 100 at an entry |
| 3-inch flipper with rubber | About 147 units (base radius + length + end radius) |
| Right flipper angle | Negative (for example −122), never +238 |
| nFozzy flipper trigger | About 27 units out from the flipper, +3° past the end angle |
| Subway | Top −0.01, bottom −75 to −90; walls 74.9 high |
| Above-playfield lights | Z about 150 |
| Halo Height on any Halo light | Equal to that light's Z |

### Layout: flippers, walls, ramps

- **Flippers first.** Place them at the pivots, then right-click > Lock.
- **Walls.** View > Outline helps. Right-click an edge to add a point; right-click a point to smooth it. Add a second smooth point close by to avoid kinks. Shift-select two points and type the same X to make an edge dead straight. Copy, paste, Flip X for mirrored parts.
- **Rails and wood walls.** Smooth every ball-side point; double up the edge for constant rail width; share exact coordinates where a rail meets wood (offset 0.01 to avoid overlap). Copy the apron and other stock parts from the VPW Example Table.
- **Ramps.** Flat type, add points sparingly, and always keep a middle control point. Split a ramp into sections to change gradient, copying the meeting point's height. Physical and visible side walls are separate: keep the visible side low and the physical side high so hard shots stay on. Give overlapping ramps contrasting temporary materials to see crossings. Build a wall "house" around a ramp exit to catch the ball.
- **Wire ramps.** Run a wire ramp (Type 2/3/4 Wire) along the same spline as the surface ramp: build one, copy it, change the Type. Diameter 8 is the wire thickness; DistanceX/Y set rail spacing. "Top" and "Bottom" are the two ends of the spline, not up and down. A slight taper (75 to 50 wide) reads as perspective.
- **Default settings.** Right-click > "Set element parameters as new default" makes the next object inherit them.
- **Complex shapes.** Export visible objects (File > Export > Object Mesh), clean up in Blender (join, merge by distance, triangulate), check Face Orientation (blue = collidable side), re-import as a primitive at 0,0,0, size 1,1,1, and hide the old VPX ramps.

### Physical objects

- **Rubbers.** Copy rubber post, peg and sleeve primitives from the VPW Example Table and import its zCol_ physics materials. Centre posts on the holes, not the artwork. Bands are walls between posts with the band material.
- **Slingshots.** Posts at the corners; back = rubber band wall; front = wall with extra points so only the middle segment is the kicker (right-click that segment > Slingshot). Pull it slightly in from the posts.
- **Pop bumpers.** Shrink the radius (about 15) to centre on the hole, then set the real skirt radius (about 38).
- **Rollovers** are triggers. Make the box generous so lanes and spinners always register.
- **Gates.** Open angle 84, close angle 0. Tick Show Bracket, or the gate looks like it floats.
- **Targets.** Drop or hit type; front roughly flush with the slot; arrow = strike direction.
- **Holes.** Only cut holes the ball can enter. Export the playfield mesh, cut with a Blender Boolean (Difference) using cylinders, triangulate, re-import as `playfield_mesh`. Keep it low-poly (about 1,000 tris); the detail lives in the texture.
- **Under the playfield.** Subways are ramps at negative heights with end walls. A kicker pit is a ~100-deep floor wall plus side walls, with the kicker's Surface set to the floor. A cradle wall makes the ball sit consistently in a saucer.

### Switches, inserts, GI and flashers

List every switch from the manual in the script first, as a checklist. Name each object after its switch, and write the bindings one per line in matrix order so a missing switch is obvious:

```vb
' ROM table: each switch object is named after its number in the manual's switch matrix.
Sub sw16_Hit: Controller.Switch(16) = True: End Sub
Sub sw16_UnHit: Controller.Switch(16) = False: End Sub
```

- The switch matrix gives each switch its number (column and row). F1–F8 are dedicated flipper switches; PinMAME handles them, so build no objects for them.
- Optos are "typically closed", so their logic is inverted from a leaf switch.
- Triggers on ramps or subways need Surface set to that object. Use tiny non-collidable "height walls" (for example `h-75`) as surfaces. An `h-15` wall sinks wire rollovers to a realistic height.
- Put the manual's lamp and solenoid pages on one monitor and VPX on the other. Place each light where the manual puts the socket and paste the manual's description as the script comment.
- Name GI lights by string and region (`gi_l_001`, `gi_m_001`, `gi_u_001`) on a layer called GI, so one line can dim a region and VLM can bake each string separately.
- ROM games: name inserts `l84`, Timer Interval 84, collection `AllLamps`, script `vpmMapLights AllLamps`. Scripted games: name lights by function and drive `.State` from the rules.

Light settings that work:

| Setting | Insert | GI | Above-table |
| --- | --- | --- | --- |
| Intensity | 5 | 10 | 15 |
| Fader | LED (None) | LED (None) | LED (None) |
| Fade up/down | 5 ms | 40 ms | about 9 ms |
| Falloff range / power | 35 / 5 | 100 / 2 | 100 / 2 |
| Render mode | Halo | Halo | Halo |
| Halo Height / Z | 1 / 0 | 28 / 28 | 150 / 150 |
| Modulate / Transmit | 1 / 1 | 0.9 / 0 | 0.9 / — |
| Bulb visible / static mesh / size | No / Yes / 20 | No / Yes / 20 | No / Yes / 20 |
| Reflection on balls | No | Yes | Yes |
| Raytraced ball shadows | No | Yes | No |

Flashers bind with `SolModCallback`, not `SolCallback`, so PinMAME's fading comes through as a level from 0 to 1 (with `UseVPMModSol = 2`). Keep one number across the solenoid, sub and element:

```vb
' With UseVPMModSol = 2 the brightness arrives as 0 to 1 and goes straight into State. (The old setting 1 sends 0 to 255: divide by 255.)
SolModCallback(17) = "FlashLeftRamp"
SolModCallback(20) = "FlashTopArch"
Sub FlashLeftRamp(brightness): Flasher17.State = brightness: End Sub
Sub FlashTopArch(brightness): Flasher20.State = brightness: End Sub
```

### Kickers and saucers

Capture the ball on entry and guard the eject on the switch. A ROM will pulse a coil on an empty saucer during ball search, flinging a stale ball reference across the table.

```vb
' A scoop or popper that the ROM fires. The ball stays in the kicker object, so an empty kick does nothing.
SolCallback(8) = "FireScoop" ' the solenoid number from the manual
Sub sw41_Hit
    Controller.Switch(41) = True
    SoundSaucerLock ' Fleep sound
End Sub
Sub sw41_UnHit: Controller.Switch(41) = False: End Sub
Sub FireScoop(isOn)
    If Not isOn Then Exit Sub
    If sw41.BallCntOver = 0 Then Exit Sub ' the ROM also fires while it searches for a lost ball
    sw41.KickZ 0, 45, 90, 0 ' direction, speed, 90 = straight up, start height: tune the speed
    SoundSaucerKick 1, sw41
End Sub
```

- When the hole's look comes from a Blender cup mesh, set the VPX kicker's Display to `KickerInvisible`. Otherwise VPX draws its own cup inside your mesh.
- A fast ball should skip over a saucer: measure speed in `_Hit` and hand it straight back if it is over about 10.
- Run the eject from a timer with a step counter so sound, DOF pulse, kicker-arm animation and kick happen in sequence. On an EM, wait for the score motor to stop first; that hesitation is what players remember.
- Add a little random tolerance to saucer kicks (angle about 2, strength about 1).
- Test by dropping a ball in with F5 > debugger > ball control.

## Physics and sound

nFozzy/Roth physics and Fleep sounds are a set: do all of the parts, and take the code from the current VPW Example Table rather than from memory, since the curves are still revised.

### nFozzy/Roth physics

1. **Rubber dampeners.** Make the visible rubbers non-collidable on a reference layer. Place collision posts, pegs and sleeves at every post, with walls across stretched bands. Create collections `dPosts` and `dSleeves` with "Fire events for this collection" on. Call `Cor.Update` every 10 ms.
2. **Flippers.** Add end-point markers, a Shape None trigger about 27 units around each flipper (+3° past the end angle), and era polarity/velocity curves (`InitPolarity`). Call `LF.Fire` / `RF.Fire` instead of `RotateToEnd`. Put `LF.ReProcessBalls ActiveBall` and `CheckLiveCatch` in `_Collide`. ROM games use `UseSolenoids = 2`.
3. **Table and elements.** Assign physics materials by real material (metal, plastic, wood, rubber types, targets) so one change applies everywhere.

Flipper settings by era:

| Setting | EMs | Late 70s–mid 80s | Mid 80s–early 90s | Mid 90s+ |
| --- | --- | --- | --- | --- |
| Strength | 500–1000 (750) | 1400–1600 (1500) | 2000–2600 | 3200–3300 |
| Elasticity / falloff | 0.88 / 0.15 | 0.88 / 0.15 | 0.88 / 0.15 | 0.88 / 0.15 |
| Friction | 0.8–0.9 | 0.9 | 0.9 | 0.9 |
| Return strength | 0.11 | 0.09 | 0.07 | 0.055 |
| Coil ramp up | 2.5 | 2.5 | 2.5 | 2.5 |
| EOS torque / angle | 0.4 / 4 | 0.4 / 4 | 0.375 / 6 | 0.375 / 6 |

Table and element values:

| Item | Values |
| --- | --- |
| Table | Gravity 0.97 · playfield friction 0.15–0.25 · elasticity 0.25 · falloff 0 · scatter 0 · default element scatter 2 |
| Slope | Era-dependent: about 5.5–6 for 80s games, 6–6.5 for 90s. More slope = faster ball, less side-to-side |
| Bumpers | Force 12–15 · hit threshold 1.6–2 · scatter 2 |
| Slingshots | Hit threshold 2 · force 3–5 · sling threshold 2–3 · elasticity 0.85 · friction 0.8 · scatter 1 |

VPX tends to play easier than the real game. Tune against real gameplay footage: is the ramp makeable, does the orbit return, how hot are the slings?

### Upgrading an existing table's physics

Open the old table and the VPW Example Table in the same VPX instance so you can copy between them. Play it first and note problems, then Save As a new name.

1. Check dimensions and flipper lengths (about 150 units for a 3-inch flipper).
2. Export all `zCol_*` materials from the example table's Material Manager and import them. Create `dPosts`, `dSleeves` and `TargetBounce` collections with fire events on.
3. Sort every collidable onto layers by type: Gates, Metals, Plastics, Ramps, Rubbers, Targets, Triggers, Wood. Ramps are often used as tall walls and walls often fake targets.
4. Assign materials with "Overwrite material settings" unticked: metal `zCol_Metal` threshold 2; plastic threshold 1; ramps `zCol_Ramp` no hit event; targets `zCol_Targets` / `zCol_DropTarget` threshold 1; wood threshold 1.
5. Turn "Overwrite physics by global set" off on the table and flippers; make right flipper angles negative.
6. Copy TriggerLF from the example table and shape it around 27-unit spacers (kickers of radius 13.5), then copy, Flip X and rename it TriggerRF.
7. Move visual rubbers to their own non-collidable layer. Add collision posts sized 35 (band end), 25 (peg) and 20 (sleeve), hit threshold 0.5.
8. True slings: `zCol_Sling`, threshold 2, force about 5, sling threshold about 3. Switch-only rubber walls keep force 0.
9. Script > Compile to find duplicate subs (only the last one runs). Put `BallSize`/`BallMass` above the controller.vbs load. Paste the ZMAT, ZNFF, ZDMP, ZBOU and ZSSC blocks from the example, uncomment exactly one era `InitPolarity`, and wire up `CheckLiveCatch`, `ReProcessBalls` and the sling `VelocityCorrect` calls.
10. Watch for scripts that set `collidable` at runtime, and for speed caps such as JP Salas's `MaxVel` (comment it out when switching to nFozzy).

JP Salas's 2026 EM physics is an alternative to nFozzy, not an add-on. Never mix the two.

### Fleep sounds

- Import the Fleep sounds in about three batches; one huge import can drop files. Paste the Fleep block, and add the CoR tracker only once (it is shared with nFozzy).
- Create collections with Fire Events on: `Rubbers, Posts, Pins, Targets, Metals, Gates, GatesWire, Apron, Walls, Rollovers`, plus `dPosts`, `dSleeves` and `TargetBounce`. Add `VR_Cab` from the start if the table may ever go VR.
- Every member needs Has Hit Event (metal walls threshold about 2, targets about 1). Rename any object already named like a collection.
- The plunger release sound depends on `BIPL` (ball in plunger lane), set in the shooter-lane trigger. The knocker needs an invisible primitive named `KnockerPosition`. Saucer lock sound goes in `_Hit` before anything moves the ball.
- Search the script for "sound" and delete the old helpers Fleep replaces. Duplicate sub names are a common silent bug.

## Baked lighting with VLM

VPX Light Mapper (VLM) renders the table's lighting in Blender and injects it back as bake maps (base geometry) and light maps (additive shells, one per light or group). In a full VLM table nearly every visual comes from the bake, and every VPX light is hidden and only drives its light map's opacity. It needs VPX 10.8 or later.

### Install

1. Download the toolkit add-on from the VPX Light Mapper GitHub (latest Actions build).
2. Run Blender as Administrator once: Preferences > Add-ons > Install the zip, enable it, click "Install dependencies", then restart normally.
3. Download the Pinball Parts Library (niwak's GitHub) and add it under Preferences > File Paths > Asset Libraries.

The tutorials use Blender 4.1. On Blender 5.x some panels have moved, especially material blend mode.

### Prepare the VPX file

- Save As. Put GI on one layer with one VPX light per bulb. Check the script, DOF and sound code before deleting duplicate lights.
- GI: fader Incandescent 120/120 ms for old bulbs, warm colour, Halo, bulb visible with static mesh, size 20, reflection on ball, raytraced shadows, Z 28.
- Inserts: Incandescent 120/120, render mode Classic, remove the insert image, bulb not visible, Z 0, light centred in the insert.
- Table render options: ambient occlusion off, screen-space reflections off, bloom 0.
- Convert BMP images to WebP or PNG. Import the VLM materials (VLM.Bake.Active and VLM.Bake.Solid). Save and run once to check for errors.

### In Blender

1. Start a new file and save it in the working folder first; cache folders go beside it. Import the table with the toolkit.
2. Render settings: Cycles, GPU compute, denoise, about 512 max samples.
3. Clean up: move option flashers, shadow objects, insert-outline overlays, desktop lights and (on the first pass) the Movables collection into the hidden collection. Swap the HDRI for a neutral one, set background strength about 0.4, and delete auto-created world lights. Press Fit Camera in the VLM sidebar.
4. Keep collection names short; they become VPX object names (for example rename `AllLights` to `L`).
5. Set light collections. GI as **Split** (one light map per bulb, needed for raytraced ball shadows) or **Group** (one per GI string, fewer renders). Inserts split. The **World collection must stay enabled, Solid, with the HDRI assigned**.
6. Fix the lights: sink GI bulbs into their holes, select all GI, Ctrl+L to link data, and use a Blackbody node at 2700 K with pure white light colour. Inserts are area lights (disk, size about 0.5, tens of mW); bumper lights about 5 W.
7. Plastics: cut them out, then drag in the Parts Library "Plastic with decal". Select your plastic first and the library piece last, then Ctrl+L > Copy Modifiers and Ctrl+L > Link Materials, and point the decal at your art.
8. Materials: Parts Library steel on wires and brackets, library screws and bolts, bumper-cap translucency about 0.4.
9. Each Blender light's "VPX light name" must match the VPX light that controls it. Same name = shared light map.

| VLM setting | Test bake | Final bake |
| --- | --- | --- |
| PF render height | 256–4096 | 4096 |
| Render ratio | 25–50% | 100% |
| Max lights | 12 (lower if RAM runs out) | 12 |
| Texture size / padding | 8192 / 2 | 8192 / 2 |
| Backface | 0 | 0 (40 only for solid library parts) |
| Enable VPX reflection | Off | Off |
| Export mode | Hide (Default when only adding light maps) | Same |

Toggle the system console and press Batch All (Groups, Renders, Meshes, Nest maps, Export). The console is the only honest progress bar: if it reports far more lighting situations than you intended, stop and fix the collections. A test takes about 15 minutes; a full 4K bake took about 2.5 hours on the demo table. To redo a batch, delete the VLM.Result objects, the bakes folder and the exported `-vlm.vpx`.

### Pre-bake check: parts that must be opaque

Run this before every bake. The apron, plunger cover, side rails, lockdown bar, metal guards and any wood or metal shell must come out solid.

1. **In VPX, kill the alpha.** A PNG with an alpha channel ticks Opacity Active on its material. Untick it and set Opacity 100. Some image editors (Pixlr, for one) write alpha by default, so flatten it out of the source image too.
2. **In Blender, set the material to Opaque.** Imported alpha materials arrive as Alpha Blend or Alpha Clip.
3. **Confirm the part bakes to `VLM.Bake.Solid` , not `VLM.Bake.Active` .** Checking the exported primitive's material in VPX is also the fastest diagnosis afterwards.
4. **Confirm the World collection is enabled, Solid, with the HDRI.** If not, everything exports as hazy additive light maps.
5. **Leave Backface at 0** for thin single-sided shells, which can lose their own faces.

After the bake, look at the apron and plunger cover straight on and from a low angle with GI off. Translucency hides in a bright scene.

### Back in VPX

- Open `<name>-vlm.vpx`. Add any lights you created in Blender (copy a sibling, rename, same collections) and check their light maps point to them.
- Raise instruction cards above the bake meshes.
- Controlling lights stay hidden (Render Mode > Type: Hidden) with intensity above 0. A good baked insert: intensity 20, fader Incandescent, fade up 60 ms and down 80 ms, falloff 40/2, Z 20.
- No-ROM tables just set `.State`; 10.8 accepts fractions (0.5 = half brightness).
- ROM tables: `vpmMapLights AllLamps` for inserts, `GICallback2(string, level)` with `.State = level` for PWM GI, `SolModCallback(n)` with `.State = level` for PWM flashers. Use `Const UseVPMModSol = 2` (not True) and fader LED (None) where it is supported, Incandescent where it is not.
- Debug live: press D in game and run, for example, `l41.State = 1`.
- On a finished bake, Day/Night sits low (about 10%) because the bake already carries the light. If it needs to be high, something did not bake.

### Moving parts

Each moving part gets its own bake map and an array `BP_<part>`. Drive them from VPX 10.8 `_Animate` events:

```vb
' Baked (VLM) parts follow the real part. BP_... are the arrays the bake makes: the part and all its light maps.
Sub TurnZ(parts, angle): Dim p: For Each p In parts: p.RotZ = angle: Next: End Sub
Sub TurnX(parts, angle): Dim p: For Each p In parts: p.RotX = angle: Next: End Sub
Sub MoveZ(parts, offset): Dim p: For Each p In parts: p.TransZ = offset: Next: End Sub

Sub LeftFlipper_Animate: TurnZ BP_LFlipper, LeftFlipper.CurrentAngle: End Sub
Sub RightFlipper_Animate: TurnZ BP_RFlipper, RightFlipper.CurrentAngle: End Sub
Sub Gate1_Animate: TurnX BP_Gate1, Gate1.CurrentAngle: End Sub
Sub Bumper1_Animate: MoveZ BP_Bumper1, Bumper1.CurrentRingOffset: End Sub
Sub sw16_Animate: MoveZ BP_sw16, sw16.CurrentAnimOffset: End Sub
Sub Spinner1_Animate
    TurnX BP_Spinner1, Spinner1.CurrentAngle
    SpinnerShadow.Size_Y = 5 * Abs(Sin(Spinner1.CurrentAngle * 3.14159 / 180)) ' no shadow when the plate hangs edge-on
End Sub
```

- Gates and spinners use `RotX = CurrentAngle`; triggers use `TransZ = CurrentAnimOffset`.
- Bumper skirts have no `_Animate` event: poll ball distance in the game timer and tilt the skirt when a ball is within 80 units.
- Invisible targets don't fire `_Animate`; use Roth's stand-up and drop target classes in a 10 ms game timer.
- Bake flippers twice (rest and raised) and show whichever is nearer the current angle.
- An F12 option that moves a physical part must also move its bake parts, or the visual and the collision disagree.
- The official Script API Reference (`vpinball/docs/Script API Reference.md` on GitHub) lists every property and event per element. Check it rather than guessing.

### Room and ball brightness

Bake maps ignore Day/Night. Use the F12 options event to call `SetRoomBrightness`, which modulates the VLM.Bake materials' base colour. Clamp it with a floor so baked parts go dark rather than vanish: `v = (lvl * 245 + 10) / 255`. Snapshot each material's original colour at load so changes don't compound. Dim the ball inside the enclosed plunger lane and brighten it as it climbs out.

### Lighter alternatives

- **Playfield light maps only:** disable the World collection, set Parts and Overlay to bake disabled, split GI, export mode Default. You keep existing visuals and gain realistic GI and raytraced ball shadows.
- **GI-state texture sets** (RobbyKingPin's approach): bake plastics, wires and ramps as GI-on and GI-off textures and swap them in the GI callback. No VLM toolchain needed.
- **Fully dynamic** (JP Salas's approach): no bakes, many VPX lights. Three warm lights per area (a floor halo, a bulb at plastic height, a wide wash), raytraced shadows on only 6–7 of them, table AO and SSR on, bloom 0.3.

## Scripting a table with no ROM

Tables without a PinMAME driver (most 1970s Sega Japan games, originals) run entirely on VBScript. The VPW Example Table is itself a non-ROM table (`Const UsingROM = False`), so use its script as the skeleton and add the rules.

### Skeleton

- **Physical trough.** Create the balls once in `Table1_Init` with `swTroughN.CreateSizedballWithMass(BallSize/2, BallMass)` into trough kickers, keep them in the global array `gBOT`, and never destroy them. `Drain_Hit` kicks into the trough; `SolRelease` kicks to the shooter lane.
- **Flippers.** `Table1_KeyDown` calls `SolLFlipper True` / `SolRFlipper True`; KeyUp calls them with False.
- **Game state machine, written out explicitly:** attract > coin/credits > start > ball in play > drain > bonus count > next ball or game over > match and replay check > high score. Add tilt (warnings, then kill flippers and scoring for that ball).
- **Operator settings as Consts:** replay thresholds, balls per game, free plays.
- **Scoring:** one `AddScore` routine. Lights are driven by state variables and refreshed from one place so they can't drift. Because VLM light maps follow `.State`, a later VLM upgrade needs no rule changes as long as light names stay the same.
- **Timers:** VBScript has no sleep. Use VPX Timer objects, `vpmTimer.AddTimer`, or the example table's queue.
- **Persistence:** save high score and credits with `SaveValue` / `LoadValue`.
- **Extra buttons:** use the cabinet lockbar key (`LockbarKey`) for extra player buttons.
- **Housekeeping worth copying:** `SetLocale 1033` at the top; a `FrameTimer` that only handles ball shadows, ball brightness and rolling sounds; everything positional in `_Animate` subs; F12 sliders for slope, flipper strength and volumes; images as WebP.

### Per-player features

This pattern covers almost every feature on a scripted table:

1. Declare the state at the top (a boolean per lit target, a number for progress) and initialise it on new game.
2. Write one `Sub <target>_Hit` per target that lights its lamp, adds score, sets its flag, then calls a shared check sub. Two triggers feeding one counter both call the same sub.
3. The check sub decides whether the set is complete and lights the ready lamp.
4. Anything remembered per player is an array dimensioned (4), indexed by `CurrentPlayer`: `GloryCount(CurrentPlayer) = GloryCount(CurrentPlayer) + 1`. Clear every slot at game start or the last game's values leak in.
5. Lights are not per-player. The start-of-ball routine must turn everything off and repaint from the current player's arrays. Forgetting this is the classic bug: player 2 inherits player 1's lit lamps.

More tips:

- `Select Case Counter(CurrentPlayer)` with uneven cases (1, 4, 10, 20, 30) makes a feature escalate.
- A kicker that can award several things at once must handle every combination, with a delay between awards.
- Light state 2 = blinking. Blink a lamp while testing; it's easier to see.
- The script editor colours recognised element names and leaves typos black: a free spell-check.
- VBScript joins strings with `&`, not `+`. A variable may not share a name with a table element.

### DOF events from script

Use two events per hit so solenoids and LED lighting can be mapped independently in the DOF Config Tool:

```vb
PlaySoundAt SoundFXDOF("fx_bumper", 105, DOFPulse, DOFContactors), Bumper1
DOF 207, DOFPulse
```

- The 1xx mechanical event goes through `SoundFXDOF`, so the sample mutes when the cabinet has the real toy. Categories: `DOFFlippers`, `DOFContactors`, `DOFTargets`, `DOFDropTargets`, `DOFChimes`, `DOFKnocker`.
- A common numbering: 101/102 flippers, 103/104 slings, 105–107 bumpers, 108–112 targets, 113 drop reset, 114 ball release, 131/132 chimes, 300 knocker; 2xx for the matching lighting events, 255 GI, 256 drain, 260 launch.
- On tilt, send `DOF 101, DOFOff` and `DOF 102, DOFOff` so a flipper solenoid cannot stay latched.
- Keep one number map across all your no-ROM tables and check for collisions.

### Backglass calls

An existing EM-style directB2S expects these, each inside `If B2SOn Then`: `Controller.B2SSetScorePlayer n, score`, `B2SSetCredits`, `B2SSetBallInPlay`, `B2SSetPlayerUp`, `B2SSetCanPlay`, `B2SSetTilt`, `B2SSetGameOver`, `B2SSetMatch`, `B2SSetShootAgain`.

### The live debugger

Start a game and press D to open the interactive window. Any VPX statement runs live against the table.

- Position a label or primitive by running a line, pressing Back, changing one number and running again, instead of edit, save, reload.
- Call a Sub directly to jump straight into a mode.
- Drag the ball with ball control.
- Paste the final values back into the script.

## More techniques

### How VPX applies a primitive's transform

The order is fixed, which explains parts that orbit something far away:

1. Move by `TransX, TransY, TransZ`.
2. Rotate about the global axes in this order: `RotZ, RotY, RotX, ObjRotZ, ObjRotY, ObjRotX`.
3. Move the origin to `X, Y, Z`.

So `Trans*` is carried around by the rotations; use it for motion that should follow the part's own orientation. VPX and Blender have opposite handedness, so if a movable turns the wrong way, negate the angle rather than remodelling.

### The Blender OBJ round trip

The two dialogs are not symmetrical. Blender's legacy OBJ importer has no scale field, so the correction happens on export.

| Setting | Import (VPX to Blender) | Export (Blender to VPX) |
| --- | --- | --- |
| Forward | −Z Forward | Y Forward |
| Up | Y Up | −Z Up |
| Scale | No field | 10.00 |
| Other | Smooth Groups, Lines, Split by Object, Image Search on | Write Normals, Include UVs, Write Materials, Objects as OBJ Objects on; Triangulate Faces off |

- Merge Vertices > By Distance after importing a VPX ramp; it exports with duplicates at every seam.
- Turn on the Face Orientation overlay before exporting anything. Blue faces out, red faces in.
- Name by role: `a` prefix for the invisible VPX object that owns the physics (`aRamp_R`), `p` prefix for the primitive that owns the looks (`pRamp_Wire1`).

### Bevelled kicker holes and plywood walls

- Boolean-cut the playfield mesh with cylinders sized to where the bevel starts, clean up, then extrude the hole loops inward twice at scale 0.86 and drop the lip slightly. Re-project UVs from the top view.
- In VPX: kicker radius about 8, hit height about 12, an invisible collidable cup under each hole, kick strength about 10–11 plus a little randomness. You get real rim-outs.
- For plywood hole walls, duplicate the hole edges, extrude them down, project UVs from the side, and export as a non-collidable primitive with a wood texture.

### Plastics from scans

Mask out the backing in Photoshop, import with Blender's Images as Planes, align and scale on the screw holes, apply scale (Ctrl+A), knife-cut the outline and separate with P. Then link the Parts Library "Plastic with decal" modifiers and materials as described in the VLM section.

### Found 3D models as toys

A VPX primitive takes one texture, but downloaded models usually have many. The free-tool fix:

1. Download the model (Sketchfab or similar) as .dae or glTF.
2. Wings3D: import, delete anything unwanted, export as .obj.
3. UVMapper Classic: Edit > New UV Map > Box, save the texture map as .bmp, then save the model with normals, UVs and materials.
4. Wings3D again: import and re-export to generate the normals VPX needs.
5. Paint the box map (it arrives as an unfolded cross). Copy it into an RGB document, drop a screen-grab of each view into its region, clean edges over a red layer, and save a transparent PNG.
6. VPX: import the .obj as a primitive, rotate X/Y by 90 to stand it up, assign the PNG and a plastic material. Untick static rendering if it moves.

Expect 90% in minutes and an hour of edge cleanup. For a baked table, a Parts Library model is usually a better start.

When a part has no reference drawing, model it in CAD and drop a ball-sized sphere down the lane to check clearance before exporting. Keep the export low-poly and still send it through Blender to check face orientation.

### Side blade art

Side blades are the printed panels on the cabinet walls beside the playfield. In VPX they are one four-wall shell primitive named `PinCab_Blades`, carrying a single texture, taller at the front (about 370 units) than the back (about 146).

1. Upscale small product photos first (Upscayl, General Photo model, about 4x).
2. In Photoshop, isolate each blade, rotate it vertical, and Free Transform > Distort it into the wedge the UV expects. Lay the two as a mirrored pair on one canvas.
3. Save as PNG with alpha. Here the transparent corners are correct and must stay.
4. Starting transform on a widebody: X −11.17, Y 1.67, Z 60, XSize 0.9, YSize 1, ZSize 0.31, RotX 89. Nudge Z and ZSize until the art meets the cabinet rail.
5. Assign the image by name in script so one table can ship several blade sets, ideally as an F12 option.
6. Widen the POV in F12 > Point of View. Blades are invisible in a default desktop view; if they "don't work", check the POV first.

### Video backglass with PinUP (Orbital framework)

The Orbital framework (orbitalpin.com) is a free starter table with 1–4 player scoring, high scores, tilt, attract mode and a working PinUP backglass. It is the fastest route for an original table.

- Drop its folder into `PinUPSystem\PUPVideos` and set `cGameName` to your own name immediately; it must match the folder.
- Fonts are referenced by their internal name, not the filename. Keep an outlined variant for readability over video.
- Use separate channels for music, sound effects and callouts so each has its own volume. Duck the others briefly so a callout is audible.
- Playlists are folders. Request a random item so callouts don't repeat.
- Repaint the backglass at the start of every ball for the current player, and clear high-score labels on entering attract mode.

### What finished community releases do

- Pick one route to the look on purpose: fully dynamic lights, GI-state texture sets, or full VLM.
- Split only the GI bulbs that matter (sling and flipper area) and enable raytraced shadows on just those; group the rest per string.
- Add a refraction probe for each clear plastic part or ramp, and two playfield reflection probes (roughness 0 and 3) chosen from F12.
- Script techniques are fair to reuse with credit; rooms, textures and models belong to their authors and need permission.

## Quality gates before release

Every check here comes from a real failure. Southpaw took 36 builds in seven days, and the first three were unplayable: one would not load, one could never get the ball into play, and one had never been run in VPX.

### Decide before you build

- **Every view the table must support:** desktop without a backglass, desktop with B2S, cabinet with directB2S and DOF, VR, and VLM baked lighting. Plan for VR and baking from day one; retrofitting spacers and fillers later is painful.
- **Reference parts on day one:** rails, lockdown bar and back rail from a table you trust.
- **Your camera/POV file,** so every check uses the view you actually play in.
- **Ranked rule sources:** schematic, then real-machine video, then card/flyer, then photos, then any old table. When online rule write-ups disagree with the wiring, the wiring wins.
- **F12 holds only what a player would change.** Tuning values are named script Consts.

### Rules before script

- Write a one-page rules spec first and mark every guess. A rule scripted from a guess will need a rework.
- Keep one source for rule text, and generate the card, the F12 rules page and the README from it so they can't drift apart.

### The script must load

- **Name clashes.** VBScript ignores case. Check your names against controller.vbs, core.vbs and VPX built-ins (`dofKnocker` collides with `DOFKnocker`). Never give an object and a collection the same name.
- **Names of 31 characters or fewer.** The VLM exporter cuts longer names and the table will not start.
- **Duplicate Sub names.** Only the last one runs. Compile and check after every merge.
- **Keep rules logic testable:** between marker comments, free of table objects, using explicit Select Case dispatch. Drive it through scripted switch sequences that cover every rule.
- **Traps that only show in real VPX:**
   - Eval of an unknown name returns Empty with no error.
   - Hex literals up to FFFF are 16-bit signed (`&H00FF00` is −256). Use plain numbers for colour masks.
   - Colours from `GetMaterial` must be converted (`Round(value, 0)`) before arithmetic, or the script stops at start.
   - A half turn about Y flips TransZ and mirrors TransY on a primitive.


### Geometry and rendering

| Symptom | Cause | Rule |
| --- | --- | --- |
| A wooden sheet over the playfield, ghost walls, inside-out triggers | Outlines drawn clockwise | Draw every wall, trigger, flasher, light and rubber outline counter-clockwise. The VPW example has 0 clockwise of 179 |
| Every image upside down | Texture V axis flipped | Render the 3D export top-down with textures and compare it with the source art |
| Ball stuck in the out hole | A hole in the playfield mesh swallows a resting ball | Give each ball hole a flush invisible plug; let the kicker do the catching |
| Ball never reaches the shooter lane | Too little clearance under the apron; kick too weak | Keep at least 14 units of clearance; add a fallback so the game never waits forever for a serve |
| Plunge dies halfway up the lane | Release speed too low | A full pull must reach the top arch |
| "Ball in lane" flickers | Lane trigger shorter than the pulled-back ball | Extend the trigger past the pulled ball |
| Ball lodged between targets or against a closed gate | Gap wider than the ball; gate wire level with a post | Check every gap the ball can reach; keep gate wires clear of post rubber by rubber radius + 3 |
| Posts beside their holes | Hand placement | Measure every post against its hole in the art |
| Moving part invisible under clear plastic | Transparent part static-rendered over it | Never static-render a transparent part over anything that moves |
| Metal renders near-black | Material under this table's lighting | Check every metal in the table's own lighting; use a lit grey if needed |
| Hairlines at sheet edges | Texture laid inside its own edge | Run edge strips past the rails |
| Free ball after a fast drain | Ball beats the outhole kicker up the serve runway | A hidden runway trigger that cuts upward speed when no serve is under way |

### Playability and tuning

- Nothing is playable until it has run in VPX. A good self-test copy coins up, adds every player, plunges, works the flippers and buttons, puts the ball on every switch, drains, and plays to game over, writing a log of where the ball went.
- VPX pauses when another window takes the foreground; run tests unattended and read the log.
- Ship VR tables with `Const VRPreview = False`. Set it True only in a desktop test copy.
- **Tune against a video by measuring first.** Track the ball frame by frame (speed at a fixed point, time between passes) and change only what the numbers say.
- **Read the ball path before tuning a value.** A part in the way makes friction and elasticity sweeps meaningless.
- **A gate that shows its bracket has a pin at each end,** even with Collidable off. Keep gate ends out of paths a ball follows along a wall.
- **A gate's Friction only grips its closed side.** 0.3 takes the ball's spin; more adds nothing. Wall friction on a curved path also costs speed: 0.1 suits an arch, 0.3 kills the swing.
- When in doubt, read the VPX source for the property you are tuning (raw.githubusercontent.com/vpinball/vpinball/<tag>/src/).

### Visual walk-round

Before every release, look in desktop and cabinet views, with GI on and off, plus close-ups:

- The ball is never seen resting after a drain or before a game (keep it under the apron).
- No gaps along the rails or between parts.
- No button, screw or post holes showing through.
- No bare wood outside the playfield.
- Nothing see-through from any angle; every part physically supported.
- Nothing visible that a player would not see on a real machine.
- A pale part on a pale surface vanishes. Darken screw heads and add a dark washer rim and slot so they read as screws.
- When playfield art under a classic insert is repainted, re-tune that light's intensity; the light multiplies with the art.

### Backglass

- Parse the .directb2s (it is XML) and make the script's IDs match its displays and illuminations exactly.
- For the first 15 seconds after start, re-send every B2S value every 2–3 seconds. The first send can arrive while the backglass is still loading, leaving credits blank until a coin goes in.

### Baked tables

- Run a low-resolution test bake end to end and play it before the full bake. A test bake on Southpaw found five faults: long names, movables exported as static, mirrored transforms on flippers, a clear sheet that baked black, and a number display that baked frozen.
- Keep flippers and number displays as ordinary VPX objects.
- Before the bake, model every piece of hardware from the photos (gate brackets, wall tabs, screws, post collars, plunger tip) and check the table in cabinet view, straight down.
- Fit the Light Mapper camera tightly before a full bake. A loose frame can run for hours and need a restart.
- Compare every part's position in Blender with VPX after import. The importer can drop bulbs and sockets low and collapse thin walls.
- A wall with an invisible top under a mesh at the same height bakes a second sheet that flickers. Give such walls no top.
- Mirror-like parts bake as pictures of what they reflect. Give them a plain steel material before the bake.
- Never bake the plunger. Give it a white-tip image and the material "Plastic with an image". VPX reads a custom plunger image as four bands: tip, ring, rod, spring.
- On a baked table the ball shadow comes from the first GI lamp. Move that hidden lamp to the table centre, about 1500 high, or you get one long streak.
- Most look faults don't need a new bake: edit the bake's images and meshes, then reassemble. Keep a list of every such patch so it is redone after any re-bake.
- One script can serve both the unbaked and baked table: look baked parts up by name under On Error Resume Next, and hide the VPX lamps when baked parts exist.

### Release note template

```text
Build N – <one-line summary>
Changed: ...
Checks: loads in VPX | clockwise outlines 0 | rules tests pass | self-test: served, plunged, all switches hit, game over reached | walk-round pictures attached
Not checked: ...
Please look at: ...
```

## VR conversions

For an existing table, Nesta78's VPX VR Injector is the best route: it writes a new .vpx with a VR cabinet and room and never touches the source. Build by hand only when the room is part of an original table's design or no pack fits.

### Using the VR Injector

The Injector (v4.0, github.com/Nesta78/VPX-VR-INJECTOR) is a standalone Windows EXE. Extract it to a writable folder, not Program Files. Some antivirus tools flag it; restore it only if the copy came from the official GitHub release.

1. Drop in the source .vpx. It analyses playfield size, images, DMD type, existing VR objects and rails.
2. Pick the Cabinet Pack (the ? button shows it; "Use recommendation" suggests one by maker and year).
3. Pick the mode, VR only or Hybrid, and the room style(s).
4. Leave Auto dimensions on. Only touch the Generic offsets if Preview 3D looks wrong.
5. Leave DMD Custom at 0 unless the DMD is visibly off. Never move cabinet geometry to fix a DMD.
6. Customise artwork (see below), then check Preview 3D for geometry and UVs only; its lighting is simplified.
7. Run VR Cleanup to hide the table's own rails and lockbar in VR.
8. Inject and save as `TableName_VR.vpx`. Test in VPX; for Hybrid, test both 2D and VR.

Always inject from the clean, non-VR original. Re-injecting an injected table skips the script patch and leaves old pieces behind.

| Cabinet pack | Notes |
| --- | --- |
| Old School | Late-70s flat backbox with white trim. Best start for EM and early solid-state. Width/Length are proportional (+10 ≈ 110%) |
| Bally | Pre-WPC solid state; applies a hidden −8 X centring correction |
| Game Plan | Wide octagonal cocktail cabinet with no backbox; converts score lights into VR segments |
| Data East, Sega Large Screen, Showcase, Stern, Stern Spike, WPC Williams, WPC95 Bally, WPC95 Williams | Era cabinets; some add speaker, logo or DMD slots |

### Modes and rooms

- **VR only** clears the desktop backdrop image, so don't use that output as a desktop table.
- **Hybrid** (experimental) makes one file that works in 2D and VR. Outside VR every injected object is hidden. Several rooms can be included and switched from F12 ("VRI VR Room").
- **Standard room:** four planes (floor, roof, two walls) with editable textures.
- **Deluxe room:** a full 3D apartment; only the two posters are editable.
- **Ultra Minimal:** cabinet only, black void.
- **Mixed Reality sphere:** a chroma-key sphere (green, magenta, white or black) for passthrough.

**Known bug: a Hybrid table with only one room comes out black in VR.** The injected `Table.Option("VRI VR Room", 1, 1, ...)` has min equal to max, which VPX 10.8 silently rejects, so the room gets hidden. Fix on a copy: in `VRI_ApplyHybridEnvironment`, replace the `Select Case VRI_HybridRoomChoice` block with plain `VR_Floor.Visible = 1`, `VR_Roof.Visible = 1`, `VR_Wall_Left.Visible = 1`, `VR_Wall_Right.Visible = 1`, and comment out the Option line. General rule: never write a `Table.Option` with a single choice.

### Scores, DMDs and backglasses

- Tables that draw scores with flashers (DigitGrid) are detected. In Hybrid, VR copies are added and kept in sync with the originals.
- EM tables keep their score in the directB2S. It must sit beside the VR table with exactly the same base name (`MyTable_VR.vpx` + `MyTable_VR.directb2s`). The "Copy DirectB2S when needed" option does this.

### Artwork

- Click a zone in the exploded view to edit its texture. The Texture Editor has layers, mirror, crop and "Duplicate to opposite side" for symmetric cabinet sides.
- "Import default mask" loads the slot's `*_Empty` PNG as the top layer: transparent where art shows, opaque over coin door, buttons and legs. Use it whenever art doesn't fit the cutouts.
- The AI Artwork Studio prepares a prompt, reference images and a green mask for Gemini or ChatGPT, then imports the result.

| Slot | Size (px) |
| --- | --- |
| Cabinet (most packs; one sheet for both sides and front) | 2048 × 2048 |
| Cabinet (Old School) | 1024 × 1024 |
| Backbox | 2048 × 4096 (Old School 1024 × 1024) |
| Blades | 2048 × 2048 |
| Speaker/grill, coin door | 1024 × 1024 |
| Floor / walls | 2000 × 2000 |
| Roof | 1000 × 1000 |
| Backglass | Varies by pack: Old School 2560 × 2048, Bally 1920 × 1602, Stern 2500 × 1838, WPC Williams 2800 × 1468 |

### Building a VR room by hand

The Injector's packs come from the same Sixtoe & Dardog community assets you can place yourself.

- **Order:** cabinet first (it anchors everything), then the backbox, then the room shell, then dressing.
- **Put every VR piece in a `VR_Cab` collection from the start** so the script can show or hide the set. Retrofitting it is tedious.
- **Names matter.** Community resources use `PinCab_Cabinet`, `PinCab_Backbox`, `PinCab_Backglass`, `PinCab_Rails`, `PinCab_Shooter`, `PinCab_Blades`, and `VR_Floor`, `VR_Roof`, `VR_Wall_Left`, `VR_Wall_Right`. Renaming them breaks copied scripts.
- **Rajo Joey's template** converts Loserman76 Gottlieb EM tables in about 15 minutes: import the VR materials and images, open the template in the same editor, copy the "VR Room and Cabinet" layer across, build the `ColRoomMinimal` and `ColBackdrop` collections, and copy the four script blocks. Remember to delete the old `DesktopCrap` loop from `Table1_Init`, and give the LUT save file a unique name per table.

The standard visibility dispatch has three branches. In cabinet mode both sets are hidden; a table showing VR furniture on a real cabinet has lost that branch:

```vb
' VR parts show only in VR, desktop dressing only on a desktop, and neither on a cabinet. Call ShowRoom in Table1_Init.
Const VRPreview = False ' True shows the VR room on a normal screen while you build it; False before you release
Dim VRRoomOn
Sub ShowGroup(group, isOn): Dim part: For Each part In group: part.Visible = isOn: Next: End Sub
Sub ShowRoom
    VRRoomOn = (RenderingMode = 2) Or VRPreview
    ShowGroup VR_Cab, VRRoomOn
    ShowGroup DesktopParts, (Table1.ShowDT And Not VRRoomOn)
End Sub
```

- A themed room is just four `.image` swaps on the same four planes, so one table can ship several rooms cheaply.
- Disable the VR plunger timers when VR is off; it's free performance on desktop.
- Animate cabinet buttons with a ±10 X nudge on key down and up.

### A preview switch for desktop work

Add this near the top of every table with VR parts so you can see the room in the live editor on a normal screen. Ship it as False:

(`VRPreview` and `VRRoomOn` are in the sample above.)

Every other VR test in the script should read `VRRoomOn`, never `RenderingMode` again.

### Fixes and finishing touches

- **See-through DMD, backglass or lockbar gap:** add an invisible occluder primitive behind it (for example `BackboxBlocker`) with Visible unticked, "Hide parts behind" ticked, Sides 4, no material or image. It writes depth without drawing colour.
- **LUT colour grading:** the template cycles 16 LUTs with the left MagnaSave key (`Table1.ColorGradeImage = "LUT" & n`). Number 12, "VPW original 1on1", is the default.
- **MEGA rooms:** full custom environments modelled in Blender and wired to the same room dispatch. Most work, best result.
- **Baked rooms on unlit primitives:** VPX 10.8 shows an unlit primitive's image through the table's colour grade, a Reinhard tonemap and an environment factor. Export every room primitive with the same normal so that factor is one number, test six flat colours in a cheap draft first, and pre-compensate the bake.
- **Bake the side players see.** Cycles bakes the side a face's normal points to, and VPX hides the other side. Check visibility from standing heights of about 0.45–2.3 m before baking.
- **Before releasing a room,** look at a full turn from the player's spot and at every wall, and confirm every part placed against a wall sits inside the room.

### VR on VPX 10.9

VR now runs on OpenXR (Virtual Desktop, SteamVR, Meta Quest Link); OpenVR was removed. Cabinet scaling comes from lockbar width, groups replace layers, controllers can nudge and plunge, and external window capture is gone. The Injector has not been confirmed on 10.9, so keep the 10.8 output as the release.

## Backglasses in the B2S Designer

A directB2S backglass is a dark, unlit backglass image with light frames, pre-lit artwork snippets, animations and score displays layered on top. The B2S Backglass Designer (github.com/vpinball/b2s-designer) builds it; check your version under Help > About, since v2.x fixed several v1.2 glitches. This method follows Wildman's tutorial.

### Start a project

1. File > New opens Settings (reopen later from File > Settings).
2. Set the **backglass file name to match the .vpx name**, the table type (EM, SS, SS DMD, Original), number of players, and Dual backglass if you want Authentic and Fantasy modes.
3. Communication mode: "VPinMAME ROM communication" for ROM tables; "B2S data via the table script" for EM and original tables.
4. B2S DMD location: "only on DMD (third monitor)" is a good default.
5. Image > Import images > Import backglass image. Use a dark, unlit version of the glass.
6. Image > Grill height: drag the green line to where the speaker or DMD area starts.
7. Image > Brightness: darken the image (about −45) so lights pop like a real unlit glass. Leave "Do not change the brightness of the grill area" ticked.
8. Keep the image lean: 1024×768 to about 2500 px wide is plenty. Bigger isn't sharper, and a huge backglass steals resources from the table.

### Illumination frames

Illumination > Add a new illumination frame (Ctrl+Shift+A) drops a box you size over the area to light. Turn on Show illumination to preview.

| Field | What it does |
| --- | --- |
| Lamp name | Needed for animations; frames that share a name act as a group |
| Initial state | Off, On, or Always on (v2.x) |
| Dual mode | Both, Authentic or Fantasy |
| ROM ID and type | Lamp, Solenoid or GI String. Blank with state On = static backlight. Inverted lights it when the element is off |
| Intensity | Five levels (keys 1–5) plus a colour swatch |
| Dodge colour | Heavy colour effect (keys O, R, G, B, Y, M, P, W). White makes text show on black |
| Illuminated text | Text, alignment and font, for example "SAME PLAYER SHOOT AGAIN" in caps |

- A new frame copies the selected frame's size and settings, so select one and add to place many identical lights fast.
- Right-click to pick a frame buried under others from a list.
- Soft static backlights on characters and the title look good; leave dark areas unlit so they blend in.

### Image snippets

A snippet is a piece of the lit artwork, cut in Photoshop, shown like a bulb. Use snippets for lit logos, flames, eyes, animation frames and masks. Add them with Illumination > Add a new illumination snippit (Ctrl+Shift+N); you can import many PNGs at once.

- **Zero-zero export:** keep each piece in its true position, crop the canvas from the top-left corner (0,0) to just past the piece, save as transparent PNG, and import at 0,0. Every frame lines up exactly.
- **Tight crop:** smaller files. Read the left and top pixel from Photoshop and type them into Location, or nudge with the arrow keys while toggling Show illumination frames until it stops jumping.
- **v2.x best of both:** export at 0,0, import, then Snippit settings > Trim Image, which cuts the empty border and shifts Location to keep alignment.
- **v2.x name gotcha:** a snippet name ending in digits sets its ROM ID (`L14` = lamp 14, `S12` = solenoid 12, `Gi2` = GI string 2, `iL14` = inverted). Name animation frames without trailing digits (`eyeA`) or clear the ID after import.
- Snippet types include self-rotating (started by a solenoid) and mech-rotating images, which make wheels spin.
- Z-order: 0 draws first, higher numbers on top.

### Overlay masks

To make an animated piece move behind foreground art (an eye behind horns): cut the foreground as its own snippet, set it to a higher Z-order than the animation frames, and **set its Initial state to On**. If it stays Off the mask isn't drawn and the animation spills over the edges; it looks like a Z-order problem but isn't.

### Dual mode

Imported snippets default to Both. Set each animation frame to Fantasy if the effect should appear only in Fantasy. Animations only run in their own mode, so switch modes while testing (right-click the running backglass > Mode).

### Animations

Open Illumination > Manage animations and add one.

- **Interval** is the base tick (140 ms suits an eye). **Loops** 0 = forever.
- **Join to B2S/ROM ID** starts the animation when that element turns on: `L19`, `S5`, `GI2`, `IL19` (inverted), or a bare number.
- **Start at backglass startup** for ambient animations.
- Set lights at start and end, stop behaviour, and whether to lock involved lights or hide score displays during the animation.

Each step turns on its "Lamps On" list, waits N intervals, turns off its "Lamps Off" list, then waits M intervals. With a step selected, clicking frames in the main window inserts their names. An eye that looks around chains frames like this:

| Step | On | Wait | Off | Wait |
| --- | --- | --- | --- | --- |
| 2 | eye1 | 1 | eye | 0 |
| 3 | eye2 | 1 | eye1 | 0 |
| 4 | eye3 | 1 | eye2 | 0 |
| 5 | eye2 | 1 | eye3 | 0 |

Three frames per direction look smooth; bigger waits make it seem to watch the ball. Keep to two or three animations running at once, and double-check for missing or doubled frames in the steps.

### Scores: reels and LEDs

1. Reels & LEDs > Choose reel or LED type. "Dream7" LEDs are the easiest; pick 7-, 10- or 14-segment and set glow, size, shear and colour. EM tables can use reel image sets.
2. Add a reel or LED frame, place it, and set its display number and digit count.
3. Display numbers usually run 1–4 player scores, 5 credits, 6 ball in play.
4. Change LED colour > Get colour lets you sample any pixel on screen; press Esc to lock it.

### Build, test and publish

- Backglass > Create 'directB2S' backglass file (Ctrl+Shift+C) after every change, before testing.
- Backglass > Backglass preview and test (Ctrl+Shift+T) runs the table's ROM. Its Info list shows which lamp and solenoid IDs fire, the quickest way to find IDs.
- Output lands in `<Designer folder>\Projects\<name>\`.
- **Save constantly.** The Designer crashes and can lose days of work.
- For the upload screenshot, run the preview, click the backglass and press Print Screen, then resize to about 1280 px wide.
- For a scripted table, send every value again for the first 15 seconds after start (see Quality gates); the backglass may still be loading when the first one arrives.
- A `.directb2s` file is XML with base64 images, so it can be audited or patched on a copy and re-imported with File > Import.

## DOF effects and the LED matrix

DirectOutput Framework (DOF) drives cabinet toys (solenoids, shakers, LED strips, an LED matrix) from table events. Effects are written as strings in the online DOF Config Tool (configtool.vpuniverse.com); Walt Ottenad's DOF Pro Simulator / JSON Builder (wottenad.github.io/DOF-Pro-Simulator-JSON-Builder) previews them. When the simulator and DOF's own source disagree, DOF wins, because the cabinet runs DOF.

### Workflow for one table

1. **Export the table's JSON.** In the Config Tool: Tables-Configurations > find the table > More Actions > Export User Configuration. The first time, turn on Export Public Configuration and turn off "only modded toys" so every toy's triggers are visible. Only the `user` strings are yours to change.
2. **Identify the triggers.** Other toys in the export already carry the right numbers: a trigger that fires "Slingshot Left" or "Knocker" tells you what that switch or solenoid is. For ROM tables, W/S/L are PinMAME's switch, solenoid and lamp numbers (grep the script for `SolCallback(n)` and `sw##_Hit`, or use the manual). No-ROM tables use E codes from the script: `DOF 101, DOFPulse` becomes `E101`.
3. **Design.** Take 2–3 colours from the table art plus white, map playfield position to matrix position, and plan an event table: trigger, event, effect, layer.
4. **Write the layers, then check them.** A layer that fails to parse is silently dropped; DOF logs it in DirectOutput.log and runs the rest.
5. **Preview, then import.** Config Tool: open the table > More Actions > Import User Configuration > drop the file. Edited toys turn green. Then Generate Config. If you paste strings by hand, click Update before Generate or the edits are lost.
6. **A table that isn't in the Config Tool** can't be created by import. Ask the maintainers to add it, or hand-add a row to your local `DirectOutputConfig30.ini` for testing (the next Generate overwrites it).

### Effect string syntax

A toy's string is a list of layers separated by `/`. Each layer is `TRIGGER token token …`.

**Triggers:** `ON` (always on), `B` (always blinking), `W<n>` switch, `S<n>` solenoid, `L<n>` lamp, `E<n>` script event, `G<n>` GI string, a list `W12|W13|S4`, or a condition `(W29=1 and L43=0)`. A second trigger later in the same layer is a parse error.

| Token | Meaning |
| --- | --- |
| `Red`, `Dark_blue` | A colour name. It must exist in your INI's colour list, or no effect is built. `#RRGGBB` also works |
| `<n>` | Duration in ms |
| `<total> <count>` | Two bare numbers without Blink = count flashes spread over total ms. `White 600 5` = 5 flashes |
| `Blink` / `Blink 200` | Blink while the trigger is on; default period 1000 ms. A number after `Blink <ms>` is ignored |
| `BPW<n>` | Blink duty % (default 50) |
| `F<ms>`, `FU<ms>`, `FD<ms>` | Fade up and down, up, down |
| `W<ms>`, `M<ms>`, `Max<ms>`, `E<ms>` | Delay, minimum on-time, maximum on-time, extend after off |
| `L<n>` | Layer order (negative is fine). Default is the layer's position in the whole string |
| `I<n>` | Intensity. Ignored when a colour is given; dim with a darker colour instead |
| `AL AT AW AH` | Area left, top, width, height in % of the matrix |
| `ADL ADR ADU ADD` | Shift direction (makes the layer a moving effect) |
| `AS<n>` or `ASS<ms>MS` | Shift speed in % of the area per second, or time to cross. Not `ASSMS<n>` |
| `AFDEN<n> AFMIN AFMAX AFFADE` | Sparkle: % of LEDs lit, random on-time range, fade |
| `APS<n> APD<n> APC#RRGGBB` | Plasma speed, density, second colour. The second colour must be hex: `APCBlack` silently gives pure green |
| `SHP<name>` | A shape from DirectOutputShapes.xml, stretched to the area |
| `ABF<n>`, `AAC`, `AAF`, `AAD`, `AAB` | Bitmap frame and animation from `<rom>.gif` in the DOF config folder |

**One engine per layer,** chosen in this order: shape, bitmap, plasma, shift, sparkle, plain colour. Everything else on that layer is ignored, so a shape never moves and sparkle on a shifting layer is dropped. Stack layers to combine looks.

### Timing: what you actually see

- Switch and solenoid pulses are short and vary. For one-shot effects always give a duration so they look the same every time. Use `M<ms>` to stretch a pulse into a held state (`M1500 Blink 150`).
- A fade-up longer than the pulse never reaches full brightness. Pair FU with a duration (`600 FU150 FD300`).
- **Shift effects stream the trigger's history across the area.** They are not a sliding block and they don't wrap. Band length (% of area) = on-time ms × AS / 1000. Crossing time (ms) = 100000 / AS. So `150 … ADR AS400` is a 60%-long band crossing in 250 ms.
- **Plasma density:** APD below 28 is a flat two-colour wash, 28–55 makes stripes, 56–140 is real plasma (84–112 is a good range). APS 30–80 is calm, 150+ is busy.
- **Layers:** higher L paints over lower. Layer numbers are shared by every trigger on the toy (and every toy combined into the same output), so give every layer an explicit L.
- **Inside one L there is no blending.** The last write wins, and an effect that ends writes transparent over its whole area, erasing anything else on that L, including an `ON` bed that never re-triggers. A common bug: an `ON Blue` bed at default L1 plus bumper flashes on L1 means the first bumper hit erases the bed for the rest of the game. Move the bed to a negative L.

### Where the JSON Builder preview misleads

- **Shift speed.** The Builder slides a block at roughly a tenth of DOF's speed and wraps it. `AW100 ADR AS400` crosses in 250 ms on a cabinet but about 2.5 s in the tool.
- **`ASSMS<n>`**, which its speed slider writes, is a parse error in DOF. Write `ASS<n>MS`.
- **Plasma at low APD** looks smooth in the tool but is a flat wash in DOF.
- **Intensity** does nothing on coloured matrix layers.
- **Default layer** is position, not Z0. Default Blink is 1000 ms, not 500. `Max` is a duration, not 0–255.
- **Its example library has bugs** (doubled triggers like `S1 S1 Gold`, colour names not in standard palettes). Check anything you borrow.
- **Brightness.** The tool shows full-range colour. A cabinet matrix at reduced brightness has far fewer steps, so dark colours, fade tails and plasma troughs can vanish. At 40% brightness every channel tops out at 33 of 255 and inputs under about 24 are off.

### Design playbook

- **Geography.** Put each event where it happens: left sling sweeps from the left, a bumper pulses at its x, a ramp sends a comet in its direction, drains go down, launches go up.
- **Rhythm.** Frequent hits stay short (300 ms or less) and partial-area. Full-matrix takeovers are for rare moments: multiball, jackpot, extra ball, tilt, drain.
- **Ambient bed.** One quiet `ON` layer at a negative L keeps the matrix alive but calm. Use `APC#000000` for black, never `APCBlack`.
- **Shapes** draw crisply only at 1× or 2× their pixel size. A shape with no colour is drawn opaque, black included, and hides lower layers.

| Layer band | Use |
| --- | --- |
| L−20 to −1 | Ambient and background |
| L10–19 | Held states (shooter lane, saucer hold, lamp mirrors) |
| L20–49 | Frequent hits (slings, bumpers, targets, spinners, lanes) |
| L50–79 | Big moments (ramp made, multiball, drain, ball start) |
| L80–99 | Strobes and text (jackpot, extra ball, tilt) |

Check your INI first: public configs often reserve low layers (flasher emulation, strobes) on the same output.

Recipes that work on a 96×16 matrix (replace `?` with the trigger number and `<x>` with the position):

| Event | Layer(s) |
| --- | --- |
| Ambient sparkle | `ON Royal_blue AFDEN6 AFMIN400 AFMAX1200 AFFADE300 L-10` |
| Ambient plasma | `ON Navy APS40 APD84 APC#000000 L-12` |
| Left sling (right: `ADL`) | `S? Orange_red 100 AL0 AW100 AT0 AH100 ADR AS450 FD250 L30` |
| Pop bumper | `S? Dark_orange 40 FD300 L33` / `S? White 250 AL42 AW16 AT0 AH100 SHPRoundPulse L34` |
| Spinner | `W? Gold 30 AL0 AW100 AT40 AH20 ADR AS700 L32` |
| Target at x | `W? Yellow 80 AL<x> AW8 AT0 AH100 FD300 L31` |
| Top-lane rollover at x | `W? Lime 100 AL<x> AW8 AT0 AH100 ADD AS500 FD150 L31` |
| Ramp or orbit made | `W? Cyan 120 AL0 AW100 AT0 AH50 ADR AS350 FD200 L40` / `W? Deep_sky_blue 120 W150 AL0 AW100 AT50 AH50 ADL AS350 FD200 L41` |
| Saucer eject | `S? Red 400 4 L50` / `S? White 80 ADU AS600 FD150 L51` |
| Ball launch | `S? White 80 AL0 AW100 AT0 AH100 ADU AS600 FD150 L45` |
| Shooter lane waiting | `W? Red Blink 700 BPW40 AL0 AW100 AT80 AH20 FU200 FD200 L15` |
| Lamp mirror | `L? Blue AL<x> AW10 AT0 AH30 FU80 FD200 L12` |
| Drain (falling curtain) | `?? Red 1200 AL0 AW100 AT0 AH100 ADD AS120 FD600 L60` |
| Multiball rainbow | Six layers `E? <Red/Orange/Yellow/Lime/Blue/Dark_violet> 150 W<0,100…500> ADR AS300 FD200 L50…55` |
| Extra ball / knocker | `S? White 600 5 L80` |
| Jackpot | `E? Dark_red 1500 FD400 AFDEN35 AFMIN60 AFMAX160 L60` plus letter shapes on L90–91 |
| Tilt | `W? Red 2000 10 L85` plus "TILT" letters |

**Text** uses letter shapes (`SHPLetterLargeA` and so on), one layer per character. On a 16-pixel-tall matrix, large letters at 2× fit about 7 characters; thin letters fit 8–9. Overlapping 7-pixel cells need alternating L numbers. For logo art, put a `<rom>.gif` sprite sheet (a multiple of the matrix size) in the DOF config folder and use `ABF` frames.

### Checklist before importing

- Every trigger is identified; no effects on always-closed switches (trough) unless they are one-shots with a duration.
- No parse errors; every colour exists in your INI.
- Overlapping layers have different L numbers, all inside the right band.
- One-shots carry a duration; held effects use M or Max on purpose.
- Preview the busiest overlap and the ambient bed together; frequent hits must stay readable.
- The JSON keeps the table, ROM, other toys and public strings untouched.

## PuP-Packs with PuPDMD scoring

A PuP-Pack is a folder in `PinUPSystem\PUPVideos\<pGameName>` holding videos, images, fonts and three CSV files that tell PinUP Player what to play where. With PuPDMD, PinUP also draws the whole score display: score, player, ball, credits, mode messages, splashes and attract mode. Good examples to study: JP's Space Cadet GE, Last Dragon, King of the Hill, and Big Trouble in Little China.

### How it fits together

**PuP displays** are numbered windows positioned by the cabinet's own PinUP setup, never by the pack: 0 topper, 1 DMD (4:1), 2 backglass, 3 playfield, 4 music, 5 FullDMD (16:9), 6 usually callouts. Screens 11–19 have no default position and are laid over another display with CustomPos; use them for layers.

**Two ways to make PuP do something;** good tables use both:

1. **Pack triggers.** The script calls `PuPEvent 520`, which sends `B2SData "E520"`, and every active row in `triggers.pup` with Trigger `E520` fires. Media and screen live in the pack, so they can change without touching the script.
2. **Direct script calls** (`playlistplayex`, `playevent`, `LabelSet`, `LabelShowPage`) for anything dynamic, such as score text or a clip picked in code.

**PuPDMD** is a text and image overlay on one display, started with `LabelInit`. Labels have a name, font, size (% of display height), colour, alignment, position in %, and a page. `LabelShowPage pDMD, n, secs` shows a page: secs 0 makes it the default, secs above 0 makes it a splash that returns by itself. Keep page 0 empty as the blank page.

The layer stack on a FullDMD, back to front: background loop video (SetBG) on screen 5; HUD frame PNG; screen 11 PopUnder (`ForcePopBack`, CustomPos `5,0,0,100,100`) for event video under the score; the labels; screen 12 PopOver (`ForcePop`) for full takeovers.

A media file named with a leading `@` (`@GameOver.mp4`) hides the labels and HUD while it plays and brings them back when it ends. If videos are turned off the player gets the text version instead, so every splash needs text that makes sense on its own.

### Which framework

|  | v1 framework (Space Cadet GE) | v3.0 helpers (Last Dragon, KOTH, BTILC) |
| --- | --- | --- |
| Message call | `pupDMDDisplay id, "L1^L2^L3", video, secs, flash, priority` | Own subs plus a queue to clear labels |
| Pages | 1 scores, 2 big line, 3 three lines, 4 two lines, 5 target letters, 6 counter, 7 high scores | Nearly everything on page 1, label by label |
| Coordinates | % of the display | 1920×1080 frame pixels |
| Extras | Flash, scroll, zoom | Borders, shadows, pulse, wiggle, count-up numbers, GIF labels, audio ducking |
| Needs | Any PinUP | PinUP 1.5 or newer |

A solid default: keep the v1 core intact (`pupDMDDisplay`, pages, priority and attract behave as NailBuster wrote them) and add the v3 label helpers. Two fixes worth making to the v1 code: its line-3 split has `InStr` arguments reversed, and its colour constants can clash with a table's own `cWhite`, so rename them.

For a 4:1 DMD, use screen 1, 1920×480 media, and the v1 LCD sizes (score 60%, side labels 20%, splash lines 30–40%). A real 128×32 DMD needs the v1 RealDMD path.

### Workflow for a new pack

1. **Brief.** Pick `pGameName` (the folder name; short, no spaces or commas; usually the table's `cGameName`). Settle the displays: backglass, DMD type, topper. If the table keeps its own directB2S, set PuP screen 2 to Off, because B2S draws over PuP. Check the PinUP version.
2. **List every event that needs media:** startup, attract, coin, game start, ball start, skill shot, ball save, ball lost, extra ball, tilt, each mode's start/progress/complete, jackpot, multiball, high score, game over, match. For each, decide what shows (text splash, video under the HUD, video over it, callout) and its priority.
3. **Number PuP events from E500 up.** E101–E199 are commonly used for DOF, and a `DOF 101` call reaches PinUP through B2S too, so it would fire a PuP E101 row as well.
4. **Prepare media** (specs below) and name numbered variants (`BallLost1.mp4 … BallLostN.mp4`) so a random playlist can pick one.
5. **Build the pack folders,** the three .pup files, and one option set per layout (Desktop, 2-screen, 3-screen, 4-screen with topper).
6. **Script.** Paste NailBuster's PuPDMD framework (from the PinUP wiki's starter pack) under `Option Explicit`, set `pGameName` and fonts, and hook it to the table's score, player, ball and credit variables. Add a Timer named exactly `pupDMDUpdate` at 250 ms, enabled (never under 200). Make `PuPInit` the last line of `Table1_Init`, after the B2S/controller start. Check for duplicate Sub names after merging.
7. **Artwork:** HUD PNG, backgrounds, backglass, topper, and text splashes where no clip exists.
8. **Test** (see below), then zip as `<pGameName>-PuP-v<x.y>.zip` with the pack folder at the root.

### Pack files

All three are plain ANSI CSV with CRLF line endings, a header line, and no blank lines at the end (trailing blanks in `screens.pup` crash PuPPackEditor). Keep commas out of file names.

**playlists.pup** — one row per media folder:

```text
ScreenNum,Folder,Des,AlphaSort,RestSeconds,Volume,Priority
0,Background,,0,-1,100,0
0,BallLost,,0,-1,100,0
0,Callouts,,0,2,100,0
```

- AlphaSort 0 = random, 1 = name order. RestSeconds stops the same playlist firing again too soon (handy for callouts on pop bumpers).
- Special folder names: `PuPOverlays` (32-bit PNG overlay), `PuPFrames` (background frame), `PUPAlphas`, `PuPShapes`, `FONTS` (every TTF loads at start), `PuP-Pack_Options` (layout sets).

**screens.pup** — one row per screen:

```text
ScreenNum,ScreenDes,PlayList,PlayFile,Loopit,Active,Priority,CustomPos
2,Backglass,,,0,ForceBack,,
4,Music,,,0,MusicOnly,,
5,FullDMD,,,0,ForceBack,,
6,Callouts,,,0,MusicOnly,,
11,PopUnderHUD,,,0,ForcePopBack,,"5,0,0,100,100"
12,PopOverHUD,,,0,ForcePop,,"5,0,0,100,100"
```

Active modes: Off; Show; ForceOn (always on top and playing; on a single-screen desktop at least one screen must be ForceOn); ForcePop (on top, opens and closes per video); ForceBack (kept open behind); ForcePopBack (behind, opens and closes per video); MusicOnly (audio, no window). CustomPos `"ref,x,y,w,h"` lays a screen over display `ref` in %.

**triggers.pup** — what fires on each event:

```text
ID,Active,Descript,Trigger,ScreenNum,PlayList,PlayFile,Volume,Priority,Length,Counter,RestSeconds,Loop,Defaults
1,1,"Startup FullDMD background",D0,5,Background,Background.mp4,,1,,,,SetBG,0
2,1,"Startup HUD frame",D0,5,PuPOverlays,HUD.png,,1,,,,normal,0
3,1,"Ball lost",E502,11,BallLost,,100,90,,,,normal,0
4,1,"Jackpot",E503,12,Jackpot,Jackpot1.mp4,100,70,,,,SkipSamePrty,0
```

- `D0` fires once at pack start; `E<n>` is a script event. No leading zeros.
- Empty PlayFile = next file in the playlist (random if AlphaSort 0).
- Higher priority interrupts lower; equal priority interrupts too unless the action is SkipSamePrty.
- Counter fires only every Nth time. The `Loop` column is the play action: `normal`, `Loop`, `SetBG`, `StopPlayer`, `StopFile`, `SkipSamePrty`, and others best picked from PuPPackEditor's dropdown.

**Option sets:** each layout lives in `PuP-Pack_Options\<layout>\` with its own three .pup files. The pack root has one .bat per layout that copies them up and writes `ScreenType.txt`, so the script knows which layout is active. Desktop needs `PuPDesktopPunch.exe` (NailBuster's tool; copy it from an example pack), VPX in borderless windowed mode, and one ForceOn screen.

### Script essentials

- `Set PuPlayer = CreateObject("PinUpPlayer.PinDisplay")` then `PuPlayer.B2SInit "", pGameName` starts the pack and fires D0.
- `LabelNew scr, name, font, size%, colour, rotation, xAlign, yAlign, xpos%, ypos%, page, visible` creates a label.
- `LabelSet scr, name, text, visible, special` updates it. `~` breaks a line, so never put `~` in normal text. `special` is a JSON string (`mt:2` changes properties, `mt:1` animates: flash, move, zoom, pulse, fade, wiggle). Keys are case-sensitive.
- `playevent scr, folder, file, volume, priority, playtype, seconds, special` plays media; playtype 0 normal, 1 loop, 2 splash-reset, 3 splash-return, 6 setBG, 8 skip same priority.
- Colours are Windows BGR integers; `RGB(255,190,40)` produces the right value.
- Fonts go in the pack's `FONTS` folder and are referenced by their internal family name, not the file name (`go3v2.ttf` is "Gang of Three"). Fixed-width fonts suit target letters and high-score columns. Check licences before publishing.

```vb
pupDMDDisplay "default", "JACKPOT^500,000", "", 3, 1, 60
pupDMDDisplay "default", "TREASURE^FOUND", "@Treasure.mp4", 3, 0, 70
pupDMDDisplay "shownum", "3^RAMPS^TO LIGHT", "", 3, 0, 50
pupDMDDisplay "highscore", "HIGH SCORES^AAA  12,345,670", "", 5, 0, 10
```

Every attract case must use `pupDMDDisplay`, or the attract cycle stops advancing.

| Use | Priority |
| --- | --- |
| Attract clips | 3 |
| Callouts | 5–12 |
| Background (SetBG) | 20 |
| Mode start or progress | 60 |
| Jackpots | 70 |
| Mode win or wizard | 75–89 |
| Ball lost | 90 |
| High score | 92 |
| Game over | 99 |
| StopPlayer / StopFile rows | 100 |

### HUD design

- Design the HUD at 1920×1080 with transparent windows for video. Note the pixel box of every score field and put labels there (divide by 19.2 for x %, 10.8 for y %).
- The current player's score is the biggest thing on screen; credits and ball number can be small. Use a wide, solid display font with thousands commas.
- Keep text readable over moving video with an outline or a darker panel in the HUD art.
- Draw graphics at the size they appear on screen; don't scale whole-screen PNGs down.

### Media specs

| Item | Format |
| --- | --- |
| FullDMD, backglass, topper video | MP4 H.264, yuv420p, 1920×1080, 30 fps constant, AAC 48 kHz |
| 4:1 DMD splash | 1920×480, about 3 s |
| Background loops | Silent, about 0.75–1.5 Mbit/s, seamless 4–30 s |
| Event clips | 2.5–5 s, ideally 5–7 Mbit/s or less |
| HUD, overlay, frame | PNG RGBA 1920×1080 |
| Animated labels | GIF or APNG |
| Alpha video overlays | QuickTime Animation .mov (heavy; use sparingly) |
| Music and callouts | MP3 or OGG on MusicOnly screens 4 and 6 |

Give every clip a silent stereo track if it has none so volume and ducking behave the same. Keep file-name case consistent with the triggers; standalone VPX on Linux is case-sensitive.

### Testing

- **PuPPackEditor > Help/test > Start PuPack,** type a trigger (`D0`, `E520`) and Fire Event. This tests the pack with no table running.
- Run the table with each layout .bat you'll use.
- Position labels live: open the VPX debugger while the table runs and call label helpers in the Immediate Window, then copy the final numbers back into the script.

### Troubleshooting

- **Nothing plays:** the folder isn't directly `PUPVideos\<pGameName>`, the name doesn't match, the zip wasn't unblocked before extracting, or antivirus quarantined PinUP.
- **Backglass video hidden:** a .directb2s with the same name (or the same first six characters) draws over PuP.
- **Labels missing:** `PuPInit` isn't last in `Table1_Init`, the label's page isn't showing, the font name is wrong (PinUP silently falls back), or the label was never made visible.
- **Splash never returns:** the `pupDMDUpdate` timer is missing, disabled or misnamed.
- **Stutter or grey squares:** re-encode 10-bit/HDR/4:4:4 video to yuv420p, set Windows DPI to 100% on every screen, use PinUP's bundled VLC 2.2.8 with hardware acceleration off, and lower bitrates.
- **Screens in the wrong place:** put the playfield monitor leftmost with no negative coordinates, and fix it in PinUP's display setup, not the pack.
- **Future Pinball:** rename the timer sub to `pupDMDupdate_expired()` and load PinUP through BAM's icom plugin.

## Quick reference

### Common problems and fixes

| Problem | Fix |
| --- | --- |
| Object renders bright pink on another machine | It has no material. Audit walls, targets, gates, spinners |
| Above-table glow lands on the playfield | Set Halo Height equal to the light's Z |
| Table won't start after a VLM export | An object name is over 31 characters |
| Script error on load about a name | A name clashes (case-insensitively) with controller.vbs, core.vbs or a built-in |
| A sub seems to be ignored | A duplicate Sub name later in the script; only the last one runs |
| Ghost walls, inside-out triggers | Outline drawn clockwise; redraw counter-clockwise |
| Ball stuck in a hole or never served | Plug holes flush; keep 14+ units clearance under the apron; fallback serve |
| Apron or plunger cover see-through after bake | Alpha in the art, wrong blend mode, or baked to VLM.Bake.Active |
| Everything hazy after bake | World collection disabled or not set to Solid with the HDRI |
| Bake runs for hours | Too many split lights or a loose Light Mapper camera; check the console's count of lighting situations |
| Ball shadow is one long streak on a baked table | Move the first GI lamp to table centre, about 1500 high |
| Backglass credits blank until a coin goes in | Re-send B2S values for the first 15 seconds |
| Black VR room in a one-room Hybrid table | Option with min = max; hard-code the room visible |
| VR furniture showing on a real cabinet | Visibility dispatch lost its cabinet branch |
| Side blades "don't work" | Widen the POV in F12 |
| DOF bed disappears after the first hit | Bed and hit share an L number; move the bed to a negative L |
| DOF plasma lights green | Named second colour (`APCBlack`); use hex `APC#000000` |
| PuP labels missing | `PuPInit` not last in `Table1_Init`, wrong font name, or page not shown |
| PuP backglass hidden | A same-named .directb2s draws over it |

### VPX 10.9 (beta) in brief

Build and test on 10.9 if you like, but keep releasing against 10.8: DOF, PinUP Player and the new B2S renderer are all labelled preliminary or incomplete in the release notes.

- **Physics profile:** existing tables load as 10.8, new ones default to 10.9. Converting means re-testing flippers, gates, rubbers and kickers. Leave tuned tables on 10.8.
- **Physics changes behind the 10.9 profile:** flipper inertia uses the real shape; one-way gates can wedge a ball; clockwise walls now collide from both sides; friction is no longer capped at 1; nudge is stronger, plumb defaults changed, and plunger speed sensors launch about 17% weaker.
- **Editors:** the realtime LiveEditor (F7) is now primary. The old Win32 editor this guide describes lives in the Legacy build (`-WinEdit`). Groups replace layers.
- **Keys:** ESC exits the table, F11 shows framerate, F12 opens the new in-game UI (options, debugger). Table options still use `Table1_OptionEvent`.
- **Rendering:** BGFX is the default; DX9 and OpenGL are deprecated. New per-light Light Radius. The "punchy" and "golden" tonemapper variants were removed; AgX and a new Neutral option remain.
- **Housekeeping:** input settings must be redefined on first launch; the folder layout changed; a new Audit & Fix dialog finds errors and can shrink images and sounds before release.
- **VR** moved to OpenXR (OpenVR removed); see the VR section.

### Tutorials

**How To VPX (Sixtoe, VPin Workshop):** [1 Straight playfield images](https://www.youtube.com/watch?v=BUmaVN_sHTo) · [2 Blueprints](https://www.youtube.com/watch?v=O1k72s2rpLk) · [3 Project setup](https://www.youtube.com/watch?v=h4vahGLRpig) · [4 Walls](https://www.youtube.com/watch?v=UksreKyS8PI) · [5 Orbit and wood walls](https://www.youtube.com/watch?v=hcUHN8hODs0) · [6 Ramps](https://www.youtube.com/watch?v=AiZDQDufdkg) · [7 Ramp adjusting](https://www.youtube.com/watch?v=8z5i5zOIvmQ) · [8 Ramp interfaces](https://www.youtube.com/watch?v=HwSNHlJiBLM) · [9 Blender physical ramps](https://www.youtube.com/watch?v=dDeijzNhvjY) · [10 Rubbers](https://www.youtube.com/watch?v=l8aWjNcCd_s) · [11 Pops, rollovers, gates, targets](https://www.youtube.com/watch?v=0MIUkxGYb8c) · [12 Playfield mesh and holes](https://www.youtube.com/watch?v=66DA-u6I0lU) · [13 Subways](https://www.youtube.com/watch?v=tf2QovsDxdc) · [14 Switches](https://www.youtube.com/watch?v=tiTLBA6YqrQ) · [15 Inserts](https://www.youtube.com/watch?v=e2FWG1CxIo4) · [16 GI](https://www.youtube.com/watch?v=VdQR6L5yi-0) · [17 Solenoids and kickers](https://www.youtube.com/watch?v=jNhpUP57-80) · [18 Above-table lights](https://www.youtube.com/watch?v=MIvTfYfq8B0)

**Physics and sound:** Bord's physics [pt 1 dampeners](https://www.youtube.com/watch?v=AXX3aen06FM) · [pt 2 flippers](https://www.youtube.com/watch?v=VSBFuK2RCPE) · [pt 3 other elements](https://www.youtube.com/watch?v=JN8HEJapCvs) · Fleep [pt 1](https://www.youtube.com/watch?v=rG35JVHxtx4) · [pt 2](https://www.youtube.com/watch?v=dk110pWMxGo) · [pt 3](https://www.youtube.com/watch?v=ESXWGJZY_EI) · [Physics update demo](https://www.youtube.com/watch?v=Ksac0babeuI)

**VLM and Blender:** [Toolkit install](https://www.youtube.com/watch?v=0lR6SP51jlQ) · [Parts Library install](https://www.youtube.com/watch?v=R-HKy-5AqCQ) · [Toolkit intro](https://www.youtube.com/watch?v=S7aZoYt-QVw) · [Getting started](https://www.youtube.com/watch?v=zyXJL7EeNMs) · [Exploring lightmaps](https://www.youtube.com/watch?v=sPDLeDcemM8) · VLM in VPX [1 Intro](https://www.youtube.com/watch?v=45F2hbyDfio) · [2 Inserts](https://www.youtube.com/watch?v=QeQe7obyixI) · [3 GI](https://www.youtube.com/watch?v=EdKjQlMApFE) · [4 Flashers](https://www.youtube.com/watch?v=8pqaG_vlnzI) · [5 Movables intro](https://www.youtube.com/watch?v=h0K7Dnf5XEI) · [6 Moving most things](https://www.youtube.com/watch?v=gZPbptNMEgI) · [7 Targets](https://www.youtube.com/watch?v=6uRUv3MwjBk) · [8 Room and ball brightness](https://www.youtube.com/watch?v=JNdDTqLBlEg) · [VLM table upgrade demo (old EM)](https://www.youtube.com/watch?v=JrguNbF8OcU) · [Playfield light maps demo](https://www.youtube.com/watch?v=20o3ZZwu6WI) · [Playfield mesh with holes](https://www.youtube.com/watch?v=khq5elVVmw4) · [Kicker holes](https://www.youtube.com/watch?v=Zzg89u8j0zA) · [Rendered shadows](https://www.youtube.com/watch?v=rYI-gI7-RyE) · [Plastics](https://www.youtube.com/watch?v=LmetsxBcxqo)

**Original-table design (Scott Wickberg):** [1 Layers](https://www.youtube.com/watch?v=L1_gxkBp_cg) · [2 Dimensions](https://www.youtube.com/watch?v=sk7oyKYaZ3Y) · [3 Playfield items](https://www.youtube.com/watch?v=UCXx-PMkNT0) · [4 Media and collections](https://www.youtube.com/watch?v=3fBwahtOJlE) · [5 Rule set](https://www.youtube.com/watch?v=Q76uTX7o_AA) · [6 Playfield design](https://www.youtube.com/watch?v=E7j9WJq_jaU) · [7 Multiball](https://www.youtube.com/watch?v=LfPY5UvuBU0) · [8 Per-player mystery](https://www.youtube.com/watch?v=ccNBJ-MXZ5w) · [9 PinUP backglass](https://www.youtube.com/watch?v=-G6Di7B-urg) · [10 Debugger](https://www.youtube.com/watch?v=KG9V-UoLwvI) · [11 Found 3D items](https://www.youtube.com/watch?v=q3-hAOByOUk) · [12 Texturing 3D items](https://www.youtube.com/watch?v=38Yv5iGlYBM) · [Orbital framework intro](https://www.youtube.com/watch?v=vr4_VNxE_Zs)

### Other resources

- [VPX Script API Reference](https://github.com/vpinball/vpinball/blob/master/docs/Script%20API%20Reference.md): every property and event per element.
- [VPW Example Table, extracted](https://github.com/francisdb/vpw-example-table-extracted) and [vpxtool](https://github.com/francisdb/vpxtool).
- [VPX VR Injector](https://github.com/Nesta78/VPX-VR-INJECTOR) and its wiki.
- [B2S Backglass Designer](https://github.com/vpinball/b2s-designer).
- [DOF Pro Simulator / JSON Builder](https://wottenad.github.io/DOF-Pro-Simulator-JSON-Builder/) and [DirectOutput source](https://github.com/DirectOutput/DirectOutput).
- [Orbital framework](https://orbitalpin.com/) for original tables with a PinUP backglass.
- NailBuster's PinUP wiki pages on PuPDMD, PuPCapture and pack troubleshooting.

Credit the builders whose techniques you borrow. Script techniques are fair to reuse with credit; rooms, textures, models and sounds from another builder's table need their permission to publish.
