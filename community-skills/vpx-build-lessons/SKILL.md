---
name: "vpx-build-lessons"
description: "Use with vpx-table-builder whenever building, upgrading or delivering a VPX table for the user: the Southpaw-proven gates that make every build load, play and look right before they see it."
---

# VPX build lessons (learned on Southpaw)

> Written by a community table builder for their own use with an AI assistant, and shared so it can help others. "The user" is the person the assistant works with. Table names such as Southpaw, Adventure and 2 in 1 are the author's own projects, kept as examples. Notes about "their PC" describe that author's setup.

Southpaw (Sega 1977) took 36 builds in seven days. The first three reached the user unplayable:
- Build 1 would not load.
- Build 2 loaded, but the ball could never get into play.
- Build 3 had never been run in VPX.

Every rule below comes from a real failure. Use this skill alongside vpx-table-builder. That skill says how to build; this one says what must be true before the user gets a build. Where they disagree on testing or delivery, this skill wins.

## 1. Before building: the brief must settle these
If any of these is missing, ask for all of them in one message before starting.
- **Every view.**
  - desktop without B2S
  - desktop with B2S
  - cabinet with directB2S and DOF
  - VR (now or later)
  - VLM baked lighting (now or later)
  Desktop scoring arrived as a late add-on on Southpaw.
- **Reference parts on day one.** The user's Adventure/Southpaw rails, lockdown bar and back rail, placed in the connected folder. Southpaw's back rail took three builds: guessed, borrowed, then rebuilt.
- **The user's camera/POV settings file**, so every check uses the view they actually play in.
- **Ranked rule sources**, plus a gate: ask before guessing any rule.
  - Default order: schematic, then real-machine video, then card/flyer, then photos, then any old table.
- **Which text and art you may create.** Default: none beyond desktop labels. Ask before adding anything else visible.
- **Testing ground rules:**
  - the working folder is connected through the Claude desktop app
  - where VPX is (example: C:\vPinball\VisualPinball\VPinballX.exe)
  - test copies and logs go only in `_selftest (safe to delete)` inside the working folder
  - never touch a table the user has open.
- **F12 holds only what a player would change.** Everything else is a named script Const. Southpaw's F12 filled up with tuning values the user later removed.
- **Credits:** ask which name the user wants in them.

## 2. Rules before script
- Write a one-page rules / game spec first. Mark every guess, and get the user's sign-off before writing any rule code.
  - Southpaw's Your Number rule was scripted from a guess and needed a rework at build 13.
- Keep one source for rule text. The card text, the F12 rules page and the README are generated from it, so they cannot drift apart.
  - Southpaw's F12 page went stale when a rule changed.

## 3. The script must load (Southpaw build 1)
- **Name clashes.** VBScript names ignore case.
  - Check every declared name against the target VPX version's controller.vbs and core.vbs (fetch them from the vpinball repo at that tag) and VPX's built-ins.
  - Southpaw died on `dofKnocker` against controller.vbs's `DOFKnocker`.
  - Never give a table object and a collection the same name (Southpaw's `Apron`).
- **Names are 31 characters or fewer.** The VLM exporter cuts longer names and the table will not start.
- **Whole-script run.** Run the complete script under wine's cscript against mocked VPX objects. Cover:
  - start-up code, Table1_Init and Table1_OptionEvent
  - every timer, every key and every event handler
  - several complete games, multiplayer too if the game has it.
  The result must be 0 errors.
  - Plant one deliberate error to prove the harness catches it.
  - wine cannot parse a few VPW library classes (FlipperPolarity, spoofball, Dampener, CoRTracker). For those, prove they are byte-identical to the VPW example table rather than skipping them silently.
  - Better (Adventure VR): run them for real by making these harness-only changes. wine 9.0's VBScript lacks the following, so the harness copy needs these fixes:
    - `Public a, b` or `Dim a, b` at class level: split into one per line.
    - `Private x(20)` in a class: declare it plain and `ReDim` it in Class_Initialize.
    - `ReDim` of a never-declared variable: put `Dim` first.
    - `ExecuteGlobal`/`Execute`: inline controller.vbs instead.
    - `SetLocale`: make it a no-op.
    - Methods named `Option`/`Stop`: rename the calls.
    - A Property Let given an object: add a Property Set twin.
    - VBScript has no optional arguments: pad PlaySound and `.Option` calls.
  - wine prints no line numbers. Trace with `H_T <line>` statements and report the last one reached when an error fires.
  - Errors inside the injector's `On Error Resume Next` subs are swallowed in VPX. Call VR subs directly in the harness as well, and check what is shown, not only error counts.
  - Collecting the extra ball on every ball means the game never ends. Hit every switch only on each player's first ball.
  - The harness tooling is in /home/claude/harness (gen_harness.py, driver_adventure.vbs, run_all.sh). It needs `XDG_RUNTIME_DIR=/run/user/0` or wine aborts. Use `grep --line-buffered` so progress shows.
- **Rules harness.** Keep the rules logic between marker comments, free of table objects. Drive it through scripted switch sequences that cover every rule, and fix whatever fails.
  - Use explicit Select Case dispatch rather than GetRef/Execute, so every host can run it.
- **Duplicate Sub names.** Only the last one runs, so check the compile for duplicates after every merge.

## 4. Geometry and rendering (Southpaw builds 2 and 4, and later)
| Symptom on Southpaw | Cause | Rule |
|---|---|---|
| A wooden sheet over the playfield; ghost walls the ball passed through; inside-out triggers | Outlines drawn clockwise | Every wall, trigger, flasher, light and rubber outline is counter-clockwise. Report the clockwise count every build: it must be 0 (the VPW example has 0 of 179) |
| Every image upside down | Texture V axis flipped | Render vpxtool's 3D export top-down with its textures and compare it with the source art |
| Ball stuck in the out hole | Holes cut in the playfield mesh swallow a resting ball | Give each ball hole a flush invisible plug; the kicker does the catching |
| Ball never reached the shooter lane | Only 2-3 units of clearance under the apron; kick too weak | Keep at least 14 units of clearance everywhere; the kick must reach the lane; add a fallback so the game can never wait forever for a serve |
| Plunge died half-way up the lane | Release speed too low for the stroke | A full pull must reach the top arch |
| "Ball in lane" flickered | Lane trigger shorter than the fully pulled-back ball | Extend the trigger past the pulled ball |
| Ball lodged between two targets | Gap wider than the ball | Check every gap the ball can reach |
| Posts beside their holes | Hand placement | Run a numeric post-on-hole check against the art and report the worst offset |
| Spinning part invisible under clear plastic | Transparent part static-rendered over a moving part | Never static-render a transparent part over anything that moves |
| "Metal" rendered near-black | Material under this table's lighting | Check every metal material in the table's own lighting; use a lit grey where needed |
| Hairlines at sheet edges | Texture laid just inside its own edge | Run edge strips past the rails |
| Apron/plunger cover see-through after the bake | Alpha in the art | Run vpx-table-builder's pre-bake opaque checklist |

## 5. Playability gate (Southpaw builds 1-3)
- No build is called playable until it has run in VPX on the user's PC with an automated self-test.
- The self-test copy of the table must:
  - coin up and start, adding every player
  - plunge
  - work the flippers and every special button
  - place the ball onto every switch
  - drain
  - play through to game over.
- It writes a log of where the ball went and what scored. The release table is the same table with the test section removed.
- VPX pauses whenever another window takes the foreground, and Claude's window does that every few seconds. Run the self-test unattended and read the log instead of watching live.
- If VPX cannot be run on the user's PC (no connected folder, permission refused), stop and say so. Label the build "NOT RUN IN VPX".
- **Every table with VR parts ships with `Const VRPreview = False` at the top of the script**, without the user asking (2 in 1, Southpaw, Speed Car). `True` shows the VR cabinet and room on a desktop screen for their Live Table editor work; the release is always `False`. The vpx-vr-injector skill has the exact lines and wiring.
- **VR code without a headset:** make a self-test copy with `VRPreview` set to `True` (on an older table without the switch, `RenderingMode` replaced by a constant 2) and `B2SOff = True`, so no B2S window opens and no DOF toys fire. A timer writes what the VR parts show to a log in `_selftest`.
  - To see the backbox in desktop VPX 10.8.0: press F12 to open Point of View. The magna-save keys move the selection and the flipper keys change the value; holding a key speeds it up.
  - About inclination 85-95 with a 10-60 FOV shows the backglass.
  - On the user's setup, Q opens the pause menu (Quit to Editor); Esc does nothing.
- **Copies over 25 MB can't go straight to the user's PC.** Split the file into 24 MB parts, copy them into `_selftest`, join them with `cat` in the device shell and check the md5. Or strip a test copy's bake images, sounds and lightmap meshes to get it under 25 MB.
  - Southpaw build 3 failed partly because folder access was refused.
- Never say something was checked in VPX unless it was. Tell the user exactly what ran and what was seen.

## 6. Visual walk-round before every delivery
Use the user's camera plus close-ups, in desktop and cabinet views, with GI on and off. Send them the pictures with the build. Check:
- the ball is never seen resting after a drain, or waiting before a game (keep it under the apron)
- no gaps along the rails or between parts
- no button, screw or post holes showing through
- no bare wood outside the playfield
- nothing see-through from any angle, and every part physically supported (VR-ready from the start)
- nothing visible that a player would not see on a real machine.

## 7. Backglass (B2S)
- Parse the .directb2s (it is XML). Make the script's IDs match its displays and illuminations exactly.
- For the first 15 seconds after start, re-send every B2S value every 2-3 seconds: reset the last-sent caches to -1 and mark the display dirty.
  - Southpaw's credits stayed blank in cabinet mode until a coin went in. The first send arrived while the backglass was still loading.

## 8. VLM baked lighting
- Run a low-resolution test bake end to end first, and play it on the user's PC before the full bake.
- Southpaw's test bake found five faults:
  - names over 31 characters
  - moving parts exported as static (set the Movables collection correctly)
  - mirrored transforms on flippers and rotating parts
  - a clear sheet that baked black (it needs an image)
  - a number display that baked frozen.
- Flippers and number displays stay ordinary VPX objects. The bake camera drops the flipper's front wall.
- The user bakes in Blender 5.x. Expect panel names and blend-mode settings to differ from the 4.1 tutorials.

## 8c. Art updates and added parts (2 in 1, Phase 5 close-out)
- **A pale part on a pale surface vanishes.** v0.10's steel apron screws showed (246,247,249) in VPX, white on the white apron. Look at every new part in a VPX picture before delivering it. Pick the base colour from the measured curve (a plain material with base value b shows about 255 x (1 - exp(-3.7 x b / 255)) on an upward face): base #2e3236 shows a steel grey (158,162,166). A darker washer rim and a black cross slot make a screw read as a screw.
- **Put added hardware on the holes in the user's art**, one part per hole, and add the new parts to the posts-on-holes check. Where a photo shows more parts than their art has holes, follow their art and tell them.
- **Every art upload:** keep the file untouched under the next version name, compare it pixel by pixel with the last one, check tile by tile that nothing moved, and tell the user of slips (a doubled number) before building. They often send a second file minutes after a "quick update".
- **When the user repaints art under a lamp, measure again.** A classic insert light multiplies with the art: the brightness that suited the old paint is wrong for the new (the four top discs went from 18 back to 4.5).
- **Runs on their PC:** after they answer a run card with "Wait until I say go", their "Continue" or "proceed" is the go. Say that you took it so, then start. Their PC can be unreachable for hours: build and pass the file gates meanwhile, and say plainly that the build is NOT RUN IN VPX.

## 8d. Scripting an EM and testing it (2 in 1, Phase 6 close-out)
- **Rehearse before the PC.** Run the self-test copy in the cloud against a stand-in ball (a driver that closes the aimed switch, drains, and recognises every placement the test makes) before asking for a VPX run. Every Phase 6 VPX run passed first time on script logic.
- **wine 9.0 cscript, more limits:**
  - An empty output means it did not compile. Bisect one Sub or Class at a time to find the unit.
  - `cscript /abs/path.vbs` is read as a switch: run it from the folder with a relative name.
  - It cannot parse a call whose first argument starts with a bracket and goes on (`Check (a And b) Or c, "x"`, `Sub (x) Mod n, y`): put the value in a variable first. Also no dynamic arrays declared in a class, and no statement between `Select Case` and the first `Case`.
  - A second Table1_Init in one run is not a fresh load: reset the senders' caches by hand. A missing DONE line is a failure.
- **VPX 10.8 facts:** `Bumper.HasHitEvent = False` plus `Wall.Disabled = True` make a dead pop bumper and slingshot (tilt). `B2SOff = True` before LoadEM keeps the backglass shut in a test copy. A table option can be preset in the table's .ini under [TableOption].
- **Ball traps include closed one-way gates.** On 2 in 1 a gate wire ended level with the post at the arch tip, and a slow ball lay still between the wire and the post's rubber. That was in every build from v0.2 and was first seen in the 0.15 run. Run the trap check with every one-way gate as a solid line, keep each wire clear of the post rubber (rubber radius plus 3), and have the self-test lay a ball against each closed gate.
- **A fast drain can beat the outhole kicker** and climb the serve runway into the shooter lane, which gives a free ball. Fix: a hidden trigger on the runway that keeps 10 % of the ball's speed when no serve is under way and the ball is moving up. Prove it by placing a ball ON the runway moving up. Throws into the drain all went straight into the kicker and never tested it.
- **Read the self-test's counts against each other.** "Full pulls 9, reached the arch 8" was a ball that came back to the lane and was plunged twice. Read the ball paths before you call it a plunge fault.
- **Transfers to the user's PC:**
  - Use a block patch when data has not moved.
  - When the script length changed, use a delta with 4 KB blocks matched at any 512-byte offset in the base (a 47 MB patch became 341 KB).
  - Send folders as one tar and extract with `tar xf --overwrite`, because the PC mount cannot delete.
  - A .vpx is not byte-identical between two builds of the same inputs: make patches only after the last build.
  - `vpxtool assemble` waits forever if the output file exists.
  - The runner takes any -Ver label.
- **Remote Control:** the RC session also receives the user's latest message as a task, so say "do only this run" in its instructions. The folder tools can take 10 to 45 minutes to come back after it stops. Tell the user the PC is free the moment a run ends.
- **Sounds:** Claude cannot hear them. Send trial files (A, B, C...) with a card and let the user choose. Build sounds from local copies, because the shared folder adds a C2PA chunk to .wav files. Samples from another builder's table (JP Salas) get a credit line, and publishing needs that builder's OK.
- **Rules the user finds online:** check each point against the schematic before changing anything. Three of the 2 in 1 points disagreed with the wiring, and the wiring won.

## 8e. Tuning against a video (2 in 1, Phase 7 close-out)
- **Measure before changing anything.** Track the ball in the video frame by frame and log the same numbers in the self-test: speed at a fixed point, time between passes, where the ball leaves. On 2 in 1 the roll speed, flippers, slingshots and bumpers already matched; only the plunge differed. Change only what the numbers say.
- **Read the ball path before you tune a value.** Two VPX runs of friction and elasticity grids changed nothing, because a part was in the way. The path logged every 0.1 s showed the ball leaving the wall at the gate.
- **A gate that shows its bracket has a pin at each end** (radius 0.01, elasticity 0.3; VPX gate.cpp). `Collidable = False` does not remove it. Keep gate ends out of any path a ball follows along a wall: put the wall end a few units inside the wall. On 2 in 1 the pin threw every plunge off the arch wall from v0.2 to v0.17.
- **A gate's Friction is the grip of its closed side** and nothing else (the wire's swing uses damping).
  - At the default 0.02 a rolling ball keeps its forward spin through the bounce and comes back with about (E - 0.4) / 1.4 of its speed.
  - At 0.3 the wire takes the spin: about (E - 0.11) / 1.4. More than 0.3 adds nothing.
  - A wall's friction along a curved path also costs speed (spin about the vertical axis): 0.3 killed the swing in the top arch, 0.1 fits.
- **Read the VPX source for the property you tune** (raw.githubusercontent.com/vpinball/vpinball/<tag>/src/...): what it is applied to and when it is read. `Plunger.FireSpeed` is read at each release, so a test script can sweep it.
- **One run, whole grid.** In the test copy, build spare invisible walls and gates with other physics values and switch them with `Collidable` from the script before each plunge. Put the rows you most need first, in case the time limit cuts the run.
- **Use the run slots well.** Put the best-guess build's full self-test in the long slot and the grids around it in the short slots. A good guess can then be delivered without another run.
- **Never tell the user a run is "the last one".** Say what the run will show. Phase 7 needed four.
- **Fresh cloud container:** run wine once and create `/run/user/0` before the harness works. wine 9.0 cscript has no `Join()`.

## 8f. The VLM bake and the baked table (2 in 1, Phase 8 close-out)
Phase 8 took 16 builds (v0.19 to v0.24). Three of them were for the bake itself. The other thirteen were for things a check before the bake would have caught.

- **Before the bake, model every piece of hardware from the photos.** Gate brackets, wall slots and tabs, bracket screws, post collars, the plunger tip. Show the user each part beside its photo and ask whether it overhangs the playfield. Five of the 2 in 1 builds after the bake were for parts like these.
- **Check the bake-ready table in cabinet view, straight down, before the bake.** The user plays in cabinet view. Every fault they found after the bake (apron striations, a green wall strip, stock gate brackets) was out of sight in the desktop camera the self-test uses. Add a cabinet-view picture to the self-test, or ask the user for one look before the full bake.
- **Fit the Light Mapper camera before a full bake.** The first full bake of 2 in 1 ran for hours with a camera frame that never fitted and had to be restarted. A tight frame finished in three and a half hours on their PC. Blender can run the bake without its window.
- **The Light Mapper importer moves parts.** Compare every part's extents in Blender with the VPX table before baking. On 2 in 1 it put bulbs and sockets 17 units low, left wire rollovers unleaned, put button rollovers and bumper skirts 5 low, and collapsed thin walls to one edge (make them flat meshes).
- **An apron or plunger cover with alpha art bakes see-through.** Make it a mesh with real cut-outs and an opaque picture.
- **A wall with an invisible top under a mesh at the same height bakes a second sheet.** VPX draws both at one height and they flicker as striations. Give such a wall no top, and run a same-height (coplanar) check on the baked table after every bake.
- **A mirror-like part bakes as a picture of what it mirrors.** The steel arch strip baked dark brown, then green where it faced the playfield. Agree the look with the user against a reference part (they chose the plain grey of the steel lane guide) and give the part a plain steel material before the bake.
- **The plunger is never baked.** Give it a white-tip picture and the material "Plastic with an image" from the first build, as the VPW example table does. With material Steel and no picture the whole plunger is chrome. VPX reads a custom plunger's picture as four bands from the top: tip, ring, rod, spring.
- **Baked plastics:** the importer sets wall-top plastics fully translucent. Set the look with the user from pictures through the bake camera (the material is view dependent, so a perspective render misleads). After the bake, set the plastics' baked alpha to 255 and take the camera's direct view of the bulbs out of the plastics' and pop caps' lightmaps.
- **Ball shadow on a baked table:** the exporter hangs every GI lightmap on the first GI lamp, and VPX draws the ball shadow from that lamp, which gives one long streak. Move that hidden lamp to the table centre, about 1500 high, in the baked table.
- **Most look faults do not need a new bake.** Edit the bake's pictures (repaint a part, change alpha, clean a lightmap) and its meshes (delete a sheet, add a part) with scripts, then reassemble. v0.21 to v0.24 were all made this way in minutes.
  - A part added after the bake gets no lightmap light. Paint its shading into its own picture.
  - The bake re-cuts and joins large flat faces. Find a part's faces by where they are, never by the source part's corners, and afterwards compare the repainted area with the part's whole surface. Two legs of the 2 in 1 strip were missed this way and reached the user.
  - No hard colour step on a thin baked part: it shows as a ragged edge in VPX.
  - Preview with VPX's own draw order, alpha test and bilinear sampling, and label every preview "drawn in the cloud, not VPX".
  - Keep a list of every such patch. The generator and the Blender scene do not have them, so they are owed before any new bake.
- **One script for the unbaked and the baked table.** Look the baked parts up by name under On Error Resume Next, and hide the VPX lamps when the baked parts exist.
- **Script traps that only real VPX shows:**
  - Eval of an unknown name gives Empty with no error.
  - Hex literals up to FFFF are 16-bit signed (&H00FF00 is -256). Use plain numbers for colour masks.
  - GetMaterial hands colours back in a type VBScript cannot add. Convert first (Round(value, 0)), or the script stops with "Variable uses an Automation type not supported in VBScript". This stopped v0.19 at start.
  - A half turn about Y flips TransZ and mirrors TransY on a primitive.
- **After each run, compare its pictures with the last run's, pixel by pixel.** The places that differ should be the places you changed and nothing else. Send the user before-and-now pairs cut from those pictures, and say what the camera could not see.
- **When the scripts are unchanged, skip the cloud rehearsal** for a rebuild and say so. It adds half an hour and proves nothing new.
- **Take every time from the clock.** Claude's sense of time runs ahead during long work. Run `date` before writing a time in a log or a message.

## 8h. A baked VR room by hand (2 in 1, v0.34 to v0.35)
The casino room was modelled and lit in Blender (Cycles), baked to pictures and shown on unlit VR primitives. It took a cheap draft run, two builds and two VPX runs.

- **An unlit primitive (disable lighting 1) does not show its picture as it is.** VPX 10.8 shows Grade(sRGB(Reinhard(picture x K))).
  - K = 2 + 1.6 x the environment light on the vertex normal. Export every VR primitive with the same normal, (0,1,0), so K is one number (2.56 on the user's PC, measured).
  - Grade is the table's colour grading picture (gamedata `image_color_grade`). 2 in 1's ConSat LUT adds strong contrast and saturation.
  - The export must undo all three: grading, Reinhard and K. With that, flat test colours came out within 3 of 255.
  - Get the numbers early from a cheap draft: six flat test colours on the room parts, run once in VPX, read the screenshot.
- **Cycles bakes the side a face's normal points to, and VPX hides the other side.** Before baking, turn every piece to the side a player can see: test visibility from a grid of standing places (heights 0.45 to 2.3 m). A "more free space" vote turned wall panels to the wall and the floor down.
- **Before delivering a room, draw a full turn from the player's place and a view of every wall** from the table file. Four slot machines stood inside the right-hand wall (a +90 degree turn that should have been -90) and none of the six drawings looked at that wall. Also check that every part placed "against a wall" lies inside the room.
- **VPX desktop camera files (.ini [TableOverride], ViewDTMode 1) for VR test pictures:**
  - The camera cannot turn left or right. It looks at the point LookAt percent up the playfield plane.
  - PlayerY + LookAt/100 x table length must be positive. Otherwise the picture comes out upside down and looking backwards.
  - Draw each camera in the cloud before the run.
- **Pictures from a wrong camera are still evidence.** Turned 180 degrees, they showed the real VPX look and the wall fault.
- **Keep the Blender scene and the baked pictures in the shared folder** (float16, compressed: about 330 MB for 8 groups). A later fix then re-bakes only the groups it touches (18 minutes instead of 45).
- Device shell: never run `pgrep -fa` there. The sandbox's command line floods the output.

## 9. Working with the user
- **A bare "Continue" with nothing pending is not an approval.** Ask with a card what they mean. After a run card answered "Wait until I say go", it is the go.
- **Ambiguous request:** ask with a marked-up screenshot before building. "Wood at the bottom" had three meanings on Southpaw.
- **Build for VR and baking from day one.** Southpaw's plastic spacers and black fillers were patched in late.
- **Before building on a file already delivered,** check that the copy in the user's folder is still the one delivered (md5).
  - On Adventure VR, the Hybrid table was replaced by a fresh Injector run 5 minutes after delivery.
  - If the copy has changed, don't overwrite it: deliver under a new name and say what you found.
- **Small updates.** After each build, send a short change note: what changed, which gates passed, what was not checked, what to look at. Send the full package only at milestones; a 160 MB package for every tweak was heavy on their usage.
- **Videos:** files can be sampled frame by frame with ffmpeg and their audio measured. Links cannot be watched, so ask for the file, screenshots or a few lines describing the key moments.

## Delivery note template
```
Build N - <one-line summary>
Changed: ...
Gates: loads in VPX on the user's PC (yes/NOT RUN IN VPX) | clockwise outlines 0 | script harness N games, 0 errors | rules harness X/Y pass | self-test log: served, plunged, all N switches hit, game over reached | walk-round pictures attached
Not checked: ...
Please look at: ...
```