---
name: "vpx-table-builder"
description: "Use when helping the user build, recreate or upgrade a VPX table: layout, rules, art, nFozzy physics, Fleep sounds, VLM baked lighting, 3D toys, PinUP backglass, side blade art, and no-ROM scripting (Southpaw, Adventure)."
---

# VPX table builder

> Written by a community table builder for their own use with an AI assistant, and shared so it can help others. "The user" is the person the assistant works with. Table names such as Southpaw, Adventure and 2 in 1 are the author's own projects, kept as examples.

The user builds VPX recreations from source material (playfield scans, manuals, parts catalogs, flyers, photos) and upgrades existing tables. This skill packs the VPin Workshop (VPW) method from all of their channel's tutorials: Sixtoe's 18-part "How To VPX" from-scratch series, Bord's nFozzy/Roth physics and Blender how-tos, the Fleep sound series, the Blender Toolkit / VPX Light Mapper (VLM) series, Apophis's "VLM in VPX" series and their physics-update and VLM table-upgrade demos — plus the VPW Example Table script (v1.6) those videos point to. The user has supplied ten of these videos as files, so every panel name, field and numeric default marked "read off the video" below came from watching the footage frame by frame rather than from captions — prefer those values over anything inferred. It also packs Scott Wickberg's "Visual Pinball Creation and Design" series, which covers what VPW's videos don't: designing an ORIGINAL table — rules, art, per-player scripting, the debugger, 3D toys and a PinUP video backglass. Their projects: early Sega Japan solid-state games with no PinMAME ROM (Southpaw, 1977, built from scratch; Adventure, 1979, being upgraded with VLM lighting, Parts Library models, sounds and DOF), so every rule is written in VBScript.

## How to work with the user on a build

- **Claude does well:** reading and translating source material into a rules/parts/switch/lamp plan; writing and debugging the whole VBScript; telling the user exact object settings, names, heights and collection memberships; reviewing their screenshots of the editor or F5 test runs; bulk edits through vpxtool.
- **The user does:** the editor work (placing and shaping objects), image work, Blender steps, and play-testing feel. Claude can't play the table — tuning is the user's eyes and hands against real gameplay footage.
- Work one phase at a time. When the user is on a step, give the settings for that step only, and name the matching video so they can watch the visual part.
- **vpxtool** (francisdb, open source, Windows builds on GitHub): `vpxtool extract table.vpx` expands a table into a folder (gamedata.json, script.vbs, gameitems/*.json, images, sounds); `vpxtool assemble <folder> out.vpx` rebuilds it; `extractvbs` / `importvbs` (newer builds also have `script extract` / `script import`) move just the script in and out. Claude can run it in its workspace on a .vpx the user uploads to diff versions, audit names/collections/heights across hundreds of objects, or make bulk numeric edits. Always on a copy; the user opens the result in VPX to confirm.
- The VPW Example Table is also published extracted on GitHub (`francisdb/vpw-example-table-extracted`; ROM version: `francisdb/vpw-rom-example-table-extracted`). Clone it to read the real current code rather than recalling it. The .vpx itself is VPUniverse file 7787.
- The user versions often: File > Save As with a bumped number after every meaningful step (files are small).

## VPX 10.9 (beta) — what it changes, and why the user should not ship on it yet

10.9.0 Beta 2 (tag `v10.9.0-7328-01908a0fb`, 12 Dec 2026) is a **pre-release**. It is the largest change since 10.8 and it moves ground that most of this skill stands on. The recommended Windows download is the BGFX 64-bit standalone build; a separate **Legacy_BGFX** build carries the old Windows UI editor, launched with `-WinEdit`.

**The posture to take: build and test on 10.9, keep releasing against 10.8.** Three reasons, all from the release's own wording — DOF is a "preliminary port", PinUp Player is a "preliminary port", and the new B2S renderer is "still incomplete" while being **enabled by default**. The user's cabinet depends on all three. Plugins as a whole are labelled a feature preview whose interfaces may still break.

### The physics profile — the one decision that matters

Every table now carries a **Physics Profile**: existing tables load as **10.8**, new tables default to **10.9**. Switching opens a conversion wizard, and the release warns that moving to 10.9 means re-testing flippers, gates, rubbers and kickers.

**Leave the user's tables on the 10.8 profile.** Southpaw, Stunt Car, 2 in 1 and Adventure are tuned to nFozzy/Roth curves calibrated under 10.8; the era tables in Phase 7 are 10.8 numbers. Converting throws that tuning away for no gain they currently need. Specific physics changes behind the profile:

- **Flippers:** under 10.9 flipper inertia uses the real shape, and a script-set `Flipper.Mass` is no longer reverted by physics updates. Script-set values need the same conversion factor as editor values.
- **Gates:** `Gate.TwoWay` now also opens and closes the closed side of a one-way gate, and `Gate.Collidable` / `Gate.Move` apply to it. Gate colliders model the moving wire, so a ball can wedge under one.
- **Walls:** a wall whose points run clockwise now collides from **both** sides. Worth knowing when an old table suddenly blocks a shot.
- **Friction** is no longer capped at 1 (only negatives are clamped), and the glass collider now uses the authored elasticity.
- **Ball mass:** balls with non-default mass now rest and roll like default ones, so scripts that compensated need re-checking. VPW's mandated BallSize 50 / BallMass 1 is the default, so VPW tables are unaffected.
- **Nudge** rose from 0.5g to 0.7g peak; plumb defaults went from 1° / 100% damping to **4° / 20%**; plunger speed sensors launch about **17% weaker**. All three change feel on a cabinet without any table edit.

### Editor: there are now two, and this skill describes the old one

- **LiveEditor (F7)** is now the primary editor — fully realtime and described as at least as capable as the Win32 editor. Blender-style controls, dockable panes, undo/redo with history, a gizmo, a script editor with autocomplete and syntax check, a part library, reference images and a measure tool. Balls can be created and edited like any other part.
- **The Win32 editor is now a pure editor**, in the Legacy build via `-WinEdit`. Its "Select Table on Start / on Player Close" and "Load on Start" options are gone; tables launch from the mini frontend, an external frontend or `-Play`.
- **Every panel, manager and F-key in this skill is Win32-editor vocabulary.** It still works in the Legacy build; it will not match LiveEditor pane for pane. When the user says a menu is not where this skill says, ask which editor they are in before debugging anything else.
- **Groups replace layers** — hierarchical, with visibility and VR space properties. Everywhere this skill says "layer", expect "group" on 10.9.
- New **Audit & Fix** dialog finds errors and can re-encode images and sounds smaller — genuinely useful on a finished table before release. New **"Where Used"** for images and materials; renaming a surface now updates the parts referencing it; saving writes a temp file first.
- New command line: `-Edit` works on all platforms with an optional filename, `-Convert` converts between `.vpx` and the new `.vpz` pack format, `-CaptureAttract` captures attract media.

### In-game: the keys moved

The **InGameUI** replaces the old LiveUI/TweakUI. **ESC now exits the table directly**, F11 shows only framerate and performance, and **F12 opens the InGameUI**. Table options live there and replace the VPinMAME DIP and volume dialogs along with the old F4/F5 keys; there is also a system info page and a cross-platform script debugger. Everything this skill says about the "F12 tweak menu" and `Table1_OptionEvent` still holds — the options are the same mechanism, in a new container.

### Rendering and lighting

- **BGFX is the default renderer. DX9 and OpenGL are deprecated and should not be used.**
- **New per-light "Light Radius"** controls ball-reflection size and ball-shadow softness, and the release notes it slightly changes existing tables. Worth a look on any table with the GI settings from Phase 5.
- **Tonemappers changed**: a new **Neutral** option, AgX now matches Blender and Godot, and the **"punchy" and "golden" variants were removed** — so a table that selected one of those needs a new choice. There is a new exposure property. Both tonemapper values recorded elsewhere in this skill (Reinhard on Atlantis, the Tony McMapface suggestion) predate this.
- Balls are analytically raytraced per pixel, with trail strength control and new motion blur (BGFX only, not VR or headtracking). Optional auto-enabled ball shadows for pre-10.8 tables, off by default.
- Flashers gain display rendering modes for DMD, segments and video; segment flashers are max-blended; Additive Blend has a darkening sub-mode.
- Lights, flashers, primitives, triggers and textboxes can link to a shared **state URI** — a new way to drive several parts from one source.
- Glossy materials now blur the environment across roughness and environment-lighting precomputation is exact. Texture compression is on by default with a per-table cache.

### Plugins

PinMAME, B2S and PUP now ship as VPX plugins, alongside AlphaDMD, AltSound, DMDUtil, **DOF**, FlexDMD, Inspector, and optional Remote Control, Nixie, Serum, UpscaleDMD, VNI, WMP and BAM. Notes that matter here: the **PinMAME** plugin on Windows falls back to a registered VPinMAME install's folders when there is no `pinmame` folder beside the table; the **Legacy VideoCap** flasher script API is deprecated, flagged by the audit, and tables using it are updated automatically.

### Housekeeping that will catch them out

**Input settings must be redefined** in the new UI — old settings are stored separately, so a first launch feels broken until they are set. The folder layout changed too: a read-only install folder, per-version preferences, and data in the user folder, with the legacy layout available as an option. `-GLES` is removed; `-Minimized` and `-ExtMinimized` are deprecated; fake 3D stereo is gone.

The release says 10.9.0 should be compatible with most existing tables and asks for reports of any that are not. The full changelog is long — this covers its 10.9 section; the VPX-specific script API deltas live in `CommandReference.txt`, which has not been read here, so treat any script-API claim about 10.9 as unverified until it is.

## Core numbers

| Thing | Value |
|---|---|
| VP units per inch | ~47 (952 units = 20.25 in; WPC table 952 x 2164) |
| Ball | size 50 (radius 25), mass 1 — both mandatory for VPW physics |
| Standard wall / plastic height | walls 50; plastics sit ~53 |
| Ball clearance under anything | at least 50 (+ a few units of margin) |
| New ramp — VPX's real defaults | Type Flat · Top/Bottom Height 75/75 · Top/Bottom Width **30/30** · Visible Wall 30/30. Sixtoe widens most ramps to ~60, and ~100 at an entry |
| Wire Ramp group (greys out unless Type is a wire variant) | **Diameter** 8 = wire thickness · **DistanceX / DistanceY** = rail spacing across and in height (38 / 68 on the worked example). These three are what make a 2/3/4-wire ramp look like real habitrail rather than tubing |
| VP units per inch, exact | **47.0588** — the Dimensions Manager shows 20.25 in = 952.941 VPU and 20.50 in = 964.706 VPU |
| 3-inch flipper (with rubber) | ~147 units total (base radius + length + end radius) |
| Right flipper angle | negative (e.g. −122), never +238 |
| nFozzy flipper trigger | ~27 units out from the flipper, +3° past the end angle (example table v1.6; the older video says 23) |
| Subway | top −0.01, bottom about −75 down to −90; walls 74.9 high |
| Above-playfield lights | Z ~150 |
| **Halo Height** on any Halo light | **set it equal to that light's Z** — 23–28 for GI under plastics, 150 above-table. Confirmed on three lights across two tables. A halo drawn at the wrong height lands the glow on the playfield instead of on the thing that is lit, and is the usual reason above-table lighting looks wrong. |
| VLM playfield width for a 952-unit table | 20.23 in (VLM's importer works in inches; 41.95 in long on the demo table) |

Scale trick for a playfield of unknown size: measure a standard part in the scan (3-inch flipper ≈ 3.125 in with rubber, ball 1-1/16 in) to get pixels per inch, then derive the playfield width and length.

## Original tables — design before you build (Wickberg series)

Recreations take their layout and rules from the real machine. For anything original the order is **sketch → dimensions → test the shots → write the rules → draw the art → code it**, and skipping ahead is the classic way to waste months.

1. **Sketch on paper**, borrowing shots you enjoy on real machines (a loop, a bash target).
2. **Dimensions Manager: pick a predefined size** so it fits other people's cabinets. Their preference is the wide "super pin" 1093 x 2162 (Jersey Jack / Hobbit feel).
3. **Rough in flippers and lanes** — copy a set you like from another table (select, copy, paste, Flip X) rather than building from nothing.
4. **Test the shots before any art.** Can you hit the side kickers, go up the centre, backhand it? Are the shots actually fun? Art committed before shot-testing is how you get a beautiful table nobody wants to play.
5. **Then the rules, then the art, then the code.**

### Rules (do this before art)
- Give the table ONE clear main objective, like the classics: Medieval Madness castles, Monster Bash monsters, Scared Stiff's Stiff-o-meter. A player should grasp it in one game. Modern Stern rule sprawl is the counter-example ("50 games of Star Wars, still no idea what I'm doing").
- Make it a ladder that escalates — assume the designer never beats their own table.
- Depth, cheapest to richest: (a) main objective only (easy to code, feels thin); (b) Williams-style main ladder PLUS side modes to collect; (c) plus an **ancillary multiball** that isn't part of the ladder at all — players love extra multiball routes.
- Top it with a wizard mode for each ladder and a super wizard for both.
- Every shot needs a purpose and a lit arrow. Bonus/bonus-X is optional but traditional.
- **Rules dictate the design**: deciding on six modes tells you you need a prominent kicker to start them and three mode lights beside it — which is what the artist then draws.

### Playfield art (Photoshop or equivalent)
- Export the VPX layout as a **blueprint** (or, if the table is already in Blender, press the toolkit's **Render Blueprint/Mask** button in the Bake Object sidebar), then in Photoshop **invert it and set the layer to Screen** so it floats as white outlines over the art while you work.
- Work bottom-up: **background** first (one texture that sets the palette and isn't busy), then the **centre** — that's where the player's eyes live, so spend the art budget there, including the slingshot plastics.
- Pick a display **font** early.
- **Every insert gets a stroke plus bevel/emboss** so it reads as a cut plastic insert rather than flat art. The single biggest "looks professional" trick.
- **Do the lights and nothing else first.** Lay out every insert the rules call for; once the lights are done the table is essentially designed, because most of a modern playfield IS lights.
- Realism extras: target cutout slots, black dugout holes under kickers, bumper flasher art, shot "webs" that show the player where the shots go.
- Work in **full colour and darken at the end** with an overlay layer — never paint everything dark as you go.
- Plastics: draw each piece to its real shape only if you want a bevelled border on it; keep plastics and the apron in their own files.
- Scrape free art for a free table; if you want a specific artist's work, just ask — for a non-commercial table the answer is usually yes.

**Table housekeeping that bites people:** every object needs a **material** or it renders bright pink on someone else's machine — audit walls (top, side and slingshot slots), targets, gates, spinners. Keep **all sounds inside the table** as .wav rather than the external music folder; most players never drop the files in and the table ships broken (a 100 MB table is fine). Flasher **opacity is not capped at 100** — 1000–2000% is normal for a transparent PNG. Marquee selection only grabs objects **fully** enclosed. The **Surface** property puts an object at another wall's height, which is how triggers and flippers get onto a raised surface.

## Phase 1 — Source pack and playfield image

Collect before building: the best playfield scan, manual or parts catalog (playfield assembly drawing, rubber chart, switch/lamp/coil lists), flyer and instruction card, backglass, and as many photos as possible — every area, close-ups of toys, the underside (wiring and GI), and gameplay video.

1. **Straighten the scan** (How To VPX 1 — the series uses **GIMP**, not Photoshop; its Image menu is where Transform, Scale Image, Crop to Content, Zealous Crop and Fit Canvas to Layers live, and Merge Visible Layers is Ctrl+M): add a transparent layer, mark the row of tiny registration dots down each edge, draw a line top to bottom — skew shows immediately. Crop, shear until the line runs through the dots on both sides, crop again. 1–2 px is fine.
2. **Blueprint layer** (How To VPX 2): paste the manual's playfield-assembly drawing as a semi-transparent layer and align it to fixed features (flipper pivot holes, post holes, light holes). Manual drawings were often printed before the game was final — treat them as guides. Export as a second playfield image.

## Phase 2 — Project setup (How To VPX 3)

1. **File > New > "Completely Blank Table"** gets you there in one step — the New submenu offers New Table (Ctrl+N), Completely Blank Table, Full Example Table and Light Sequence Demo Table. VPW's manual route (File > New, show all layers, select all, Delete) reaches the same place and still works. Rename layer 1 "main".

   **Manager shortcuts** (Table menu): **F2** Sound Manager · **F3** Image Manager · **F4** Material Manager · **F8** Collection Manager · **F5** Play · **F6** Adjust User Settings (Camera) · **F7** Live Table Edition. (These are **Win32-editor** shortcuts — on 10.9 that editor is the Legacy build launched with `-WinEdit`, and F7's LiveEditor has become the primary editor. See the 10.9 section above.) The same menu holds Table Info, Font Manager, Dimensions Manager, Render Probe Manager, Lock/Unlock Table and Magnify.
2. Image Manager: import the playfield art and the blueprint; switch between them as needed.
3. **Set Table > Dimensions Manager FIRST** (true width x length in inches), apply, then confirm the table properties actually changed (sometimes it needs reopening). Getting this wrong and noticing late means every object is misplaced.

   **Predefined Reference Tables — read off the video.** The Dimensions Manager ships with body sizes you can pick instead of measuring, in inches:

   | Body | W | H | | Body | W | H |
   |---|---|---|---|---|---|---|
   | Alvin G. | 20.250 | 42.000 | | Gottlieb System 80 (extrawide) | 26.750 | 46.500 |
   | Atari (widebody) | 27.000 | 45.000 | | | | |
   | **Bally EM (standard)** | **20.250** | **41.000** | | | | |
   | Bally (standard) | 20.250 | 42.000 | | | | |
   | Bally (widebody) | 26.750 | 42.000 | | | | |
   | Capcom | 20.250 | 46.000 | | | | |
   | Data East (up to Hook) | 20.250 | 42.000 | | | | |
   | Data East/Sega (standard) | 20.250 | 46.000 | | Gottlieb System 3 | 20.250 | 46.000 |
   | Data East/Sega (widebody) | 23.250 | 46.000 | | Stern (standard) | 20.250 | 42.000 |
   | Game Plan | 20.250 | 42.000 | | Stern (widebody) | 23.875 | 45.000 |
   | Gottlieb EM (through 76) | 20.250 | 41.000 | | Stern Modern (standard) | 20.250 | 45.000 |
   | Gottlieb EM (76–79) | 20.250 | 42.000 | | Williams EM (standard) | 20.250 | 42.000 |
   | Gottlieb System 1 (standard) | 20.250 | 42.000 | | Williams System 1–11 (standard) | 20.250 | 42.000 |
   | Gottlieb System 1 (widebody) | **26.750** | **47.000** | | Williams System 1–11 (widebody) | 27.000 | 42.000 |
   | Gottlieb System 80 (standard) | 20.250 | 42.000 | | Williams WPC (standard) | 20.500 | 46.000 |
   | Gottlieb System 80 (widebody) | 23.875 | 47.875 | | Williams WPC (superpin) | 23.250 | 46.000 |
   | Williams Pinball 2000 | 20.500 | 43.000 | | Zaccaria (standard) | 20.250 | 42.000 |

   Plus per-game entries below the manufacturers (Black Knight 2000 1991 — 20.250 × 46.000; Bride Of Pinbot 1991 — 20.250 × 45.250, and more).

   **Bally EM (standard), 20.250 × 41.000, is the preset for the user's 2 in 1 (Bally, 1964)** — an EM of that era, not the later Bally (standard) at 42.000.

   **A warning that matters for the user's projects:** "Data East/Sega" in this list means the *Data East/Sega* era of the 1990s, not the Sega Japan company that built Southpaw, Stunt Car and Adventure. There is no preset for those, so measure from the scan with the standard-part trick above and type the numbers in. Picking "Data East/Sega" because it says Sega would put every object in the wrong place.

   The dialog also carries **Glass position in inches**, Top and Bottom, as separate figures — the glass slopes, and the two reference values seen were Top 7.150 / Bottom 3.150 against an edited table at Top 8.500 / Bottom 4.463. It reports the resulting aspect ratio (2.2710 on the demo), which is a quick sanity check that the numbers you typed describe a real pinball body. If anything leaves the back of the playfield (ramps), extend the image canvas and the table length — the table edge is a hard wall.
4. Check the aspect: drop a trigger (star shape) over a round playfield **hole** (not a light or artwork), set its radius; if the circle fits both ways, the dimensions are right.

## Phase 3 — Layout

- **Flippers first** (How To VPX 4): place at the pivots, lock (right-click > Lock).
- **Walls**: View > Outline helps. Right-click edge > Add Point; right-click point > Smooth. Avoid kinks where smooth meets straight by adding a second smooth point close by. Click a point to see its coordinates; shift-select two points and type the same X (or Y) to make an edge dead straight. Name walls; copy, paste, right-click > Flip X for mirrored parts.
- **Wood walls and metal orbit rails** (How To VPX 5): smooth every ball-side point; double up the edge to give rails constant width; share exact coordinates where a rail meets a wood wall (offset 0.01 to avoid overlap). Arrow keys nudge 1 unit; Shift+arrow nudges more. The apron and other stock parts can be copied from the VPW example table.
- **Ramps** (How To VPX 6–8): flat type, width ~60 (they prefer ~100 for an entry so players don't clang the edge), add points sparingly. Right-click "Set element parameters as new default" makes the next new object inherit settings. Copy/paste a control point to make two ramps meet exactly. Physics tab has separate visible and physical side walls — remove one to let slow balls fall out, or keep the visible side low and the physical side high so hard shots don't fly off. Always keep a middle control point (two-point ramps can let balls fall through). Split ramps into sections to change gradient; copy the meeting point's height so the gradient stays constant. Give overlapping ramps temporary contrasting materials to see crossings in F5. Use a wall "house" around a ramp exit to catch the ball.

**The blueprint overlay is the working method, not a one-off step — read off the video.** Through videos 4–7 the manufacturer's playfield line drawing stays on screen, registered over the straightened scan and faded back, while every wall and ramp is drawn. Video 2 is entirely about getting that registration right: scale and align the drawing to the scan until holes, posts and lane guides sit on top of each other, then keep it there. "Blueprint" in this series means that drawing — a different thing from the VPX layout export also called a blueprint elsewhere in this skill. Sixtoe also keeps a folder of **photographs of the real machine** open beside VPX and refers to them constantly while shaping ramps; the drawing gives position, the photos give height and the way parts actually sit.

**Wire ramps and habitrails — read off the video.** A convincing wireform is not one object. The ramp's **Type** dropdown carries the wire variants (`2 Wire`, `3 Wire`, `4 Wire`, Flat), and the realistic-ramps method is to run a wire ramp along the *same spline* as the surface ramp so the rails and the floor agree exactly — build the first, copy it, change the Type. A worked example off the video, a descending habitrail: Type `2 Wire` · Mode **World** · no Image or Material · Apply Image to Wall ✓ · Visible ✓ · Reflection Enabled ✓ · Depth Bias 0 · **Top Height 65, Bottom Height 150** · **Top Width 50, Bottom Width 75** · Visible Wall: Left 30, Right 30.

Two things to keep straight. "Top" and "Bottom" are the two *ends* of the spline, not up and down — Bottom 150 with Top 65 is a ramp that descends as it runs. And the width tapering from 75 to 50 is deliberate: a slight narrowing along the run reads as perspective and stops a long wireform looking like extruded pipe. Keep the side rails as their own ramps rather than relying on Visible Wall where you need them to catch light separately.
- **Complex shapes** (How To VPX 9): export visible objects (File > Export > Object Mesh), clean up in Blender (join, merge by distance, merge vertices, triangulate), check Face Orientation (blue = collidable side), re-import as a Primitive at position 0,0,0, size 1,1,1, editor detail 1; hide/uncheck the old VPX ramps.

## Phase 4 — Physical objects

- **Rubbers** (How To VPX 10): copy rubber post/peg/sleeve primitives from the VPW example table; import its zCol_ physics materials (Material Manager export/import). Centre posts on the **holes**, not the artwork. Rubber bands are walls between posts with the band material; bend a band where it wraps metal so nothing intersects.
- **Slingshots**: posts at the corners; back = rubber band wall; front face wall with extra points so only the middle segment is the kicker — right-click that segment > Slingshot (black line). Pull the active segment slightly in from the posts (the leaf switch doesn't reach the ends).
- **Pop bumpers** (How To VPX 11): cap off while placing; shrink radius (~15) to centre on the hole, then set the real skirt radius (~38 — the metal ring, not the cap).
- **Rollovers** are triggers: shape (wire / star / button for older games), rotation is visual, the box is the active area — make it generous so lanes and spinners always register. **Gates**: rotation, two-way option (switchable in script, e.g. a loop open until multiball), length = width; place so the ball passes smoothly. Defaults read off the video, on a `Wire W` gate: Length 100 · Height 50 · Rotation set to the ball's travel · **Open Angle 84, Close Angle 0** · Visible, Reflection Enabled, and **Show Bracket** all ticked. Show Bracket draws the little metal mounting bracket and is easy to miss — leaving it off is a common reason a gate reads as floating. Type also offers Wire Rectangle, Plate and Long Plate; older games are usually the wire styles. **Targets**: drop or hit type, front roughly flush with the slot, arrow = strike direction.
- **Holes and kickers** (How To VPX 12–13): only cut holes the ball can enter. Export the playfield mesh, cut with Blender Boolean (Difference, Fast) using cylinders, triangulate, re-import as a primitive named `playfield_mesh`. The finished mesh playfield is small — around 500 faces / 1,000 tris on the demo table — so resist subdividing it; the detail is in the texture, not the geometry. Back in VPX the playfield primitive sits at Z 0, XSize/YSize/ZSize 100, all rotations 0, with **Visible, Static Rendering and Reflection Enabled all ticked**, Has Hit Event on, Hit Threshold 2, Override Material Settings on (elasticity 0.3, falloff 0.5, friction 0.3, scatter 0) and Collidable on. Below the playfield build subways (ramps at negative heights with end walls) or a kicker pit (a ~100-deep floor wall plus side walls; set the kicker/trigger Surface to the floor). A cradle wall makes the ball sit consistently like a real saucer.
- New objects land on the **selected layer** — move them with the hand icon. If layers vanish from the panel: Filter box, Delete, Enter.

## Phase 5 — Switches, lights, GI, flashers

- List every switch from the manual in the script as a checklist first (How To VPX 14). Name objects after their switch (`sw16`). Physics enabled, hit height 50.

**The switch binding, written out — read off the video.** Each switch is a two-line pair of one-line subs, and the number appears three times — object name, sub name, and `Controller.Switch` index — so the manual's matrix number carries straight through with nothing to look up later:

```vb
' ROM table: each switch object is named after its number in the manual's switch matrix.
Sub sw16_Hit: Controller.Switch(16) = True: End Sub
Sub sw16_UnHit: Controller.Switch(16) = False: End Sub
```

Write them as single lines with colons, in matrix order, so the block reads as the manual's table and a missing switch is obvious at a glance.

**Reading the manual's switch pages — read off the video.** Two pages matter and they do different jobs. The **switch matrix** grid gives each switch its number: columns are named for what they do (SHOOTER LANE, SINGLE STANDUP, CRATE ENTRANCE, COFFIN ENTRANCE, LEFT LOOP, RIGHT LOOP…) and numbered 1x, 2x, 3x… so a switch's number is its column and row — that number is what goes in `Controller.Switch()`. The **SWITCH LOCATIONS** table then gives Item No. / Switch Part No. / Description for every one, and a numbered playfield diagram showing where each sits.

Three things on those pages change what you build:
- **F-numbers are not matrix switches.** F1–F8 are the dedicated ones — flipper EOS and cabinet flipper buttons (`F1 Lower Right Flipper EOS`, `F2 Lower Right Flipper Cabinet`). PinMAME handles those itself; don't make playfield objects for them.
- **Optos are marked** with their own symbol and the legend "Opto, Typically Closed" — they are normally closed, so the logic is inverted from a leaf switch. The trough balls and poppers are usually optos.
- **"Not Used" rows are information**, not gaps to skip silently: they tell you the matrix position exists on the board but nothing is wired to it, which is why a ROM may still scan it.
- Triggers on ramps or subways need Surface set to that object — renaming it or swapping it for a primitive silently breaks this. Use **height walls**: a tiny non-collidable wall with top = bottom = −75 (named `h-75`) as the Surface. An `h-15` wall sinks wire rollovers to a realistic height.
- Optos and hidden sensors: trigger with Shape None.
- **Insert lights** (How To VPX 15): copy a light from the example table; layer "lights inserts"; scale to the insert, falloff to its edge (~35 for a small round). For ROM games: name `l84`, Timer Interval 84, collection `AllLamps`, script `vpmMapLights AllLamps`. For scripted games name them by function and drive `.State` from the rules.

**Plain (non-VLM) insert light settings — read off the video:** Intensity 5 · Fader **LED (None)** · Fade Up/Down 5 ms · warm amber · **Falloff Range 35, Falloff Power 5** · Render Mode Halo, Reflection Enabled ✓ · **Halo Height 1** · Modulate 1 · Transmit 1 · Bulb: Visible ✗, Static Mesh ✓, Size 20 · Show Reflection on Balls ✗ · Raytraced ball shadows ✗ · **Z 0**.

Set beside the GI numbers below, the pattern is clear: an insert is flush with the playfield (Z 0, Halo Height 1 — consistent with the Halo Height = Z rule) and uses **Falloff Power 5** against GI's 2, which pulls the lit pool in tight to the insert instead of washing it across the wood. Ball reflections and raytraced shadows are both off — an insert sits below the ball, so they would cost frames for nothing.
- **GI** (How To VPX 16): use the manual's GI strings and underside photos (wire colours) to assign each bulb hole to a string; collections per string.

**Working from the manual — read off the video.** Both lighting videos are done the same way, and it is worth copying exactly: put the operator manual page on one monitor and VPX on the other. For GI, that is the **underside photographs** of the real playfield (lamp sockets and harness) plus the manual's GI string listing; for lamps and flashers it is the **"Lamp Locations"** and **"Solenoid/Flasher Table" / "Solenoid/Flasher Locations"** pages, which give item number, bulb number, lamp assembly number and a plain-English description for every lamp. Place each VPX light where the manual's diagram puts the real socket, and paste the manual's own description into the script as the comment on that light's line. The manual's numbering then *is* your naming scheme, so nothing has to be reverse-engineered later.

**GI naming and layering — read off the video.** GI lights live on a VPX layer literally named `GI`, named `gi_<string>_<nnn>` with the string letter marking the region of the playfield it feeds: `gi_l_001…gi_l_012`, `gi_m_001…gi_m_009`, `gi_u_001…gi_u_003` (lower / middle / upper). Real machines wire GI as separate strings the game can kill independently, so this grouping is what later lets one script line dim a region and lets VLM bake each string as its own lighting scenario.

**GI light settings — read off the video:** Intensity 10 · Fader **LED (None)** · Fade Up/Down 40 ms · warm amber Light Color with a lighter amber Center Burst · Falloff Range 100 · Falloff Power 2 · Render Mode **Halo** · Reflection Enabled ✓ · **Halo Height 28** · Modulate 0.9 · Transmit 0 · Bulb: Visible ✗, **Static Mesh ✓**, Bulb Size 20 · Show Reflection on Balls ✓ · Raytraced ball shadows ✓ · **Z 28**. (A VLM-baked table instead uses fader Linear at 50 ms and Modulate 1 with Static Mesh off, because there the visible glow is the lightmap, not the halo.)

- **Above-table lights and flashers** (How To VPX 18): own layer, prefix `AtLamps_`, Z ~150; mostly there for ball reflections.

**Above-table light settings — read off the video:** Intensity 15 · Fader LED (None) · Fade Up/Down ~9 ms · amber · Falloff Range 100 · Falloff Power 2 · Halo · **Halo Height 150, matching Z 150** · Modulate 0.9 · Bulb Visible ✗, Static Mesh ✓, Size 20 · Show Reflection on Balls ✓ · Raytraced ball shadows ✗.

**Flashers are `SolModCallback`, not `SolCallback` — read off the video.** Plain solenoids bind with `SolCallback(n) = "SubName"` and fire on/off. Flashers bind with `SolModCallback(n) = "SolFlashN"`, which hands the sub a brightness from 0 to 1 (with `UseVPMModSol = 2`) so PinMAME's PWM fading comes through instead of a hard snap. Keep one index across all three names so the manual, the callback and the element line up:

```vb
' With UseVPMModSol = 2 the brightness arrives as 0 to 1 and goes straight into State. (The old setting 1 sends 0 to 255: divide by 255.)
SolModCallback(17) = "FlashLeftRamp"
SolModCallback(20) = "FlashTopArch"
Sub FlashLeftRamp(brightness): Flasher17.State = brightness: End Sub
Sub FlashTopArch(brightness): Flasher20.State = brightness: End Sub
```

Solenoid number 17 → callback `SolFlash17` → element `fl17`, with the manual's own wording as the trailing comment. Commented-out `SolCallback` lines for slings and jets are left in place as a record of what that ROM's numbers mean.

## Phase 6 — Coils and kickers (How To VPX 17)

**The ROM-driven kicker pattern, written out — read off the video.** This is the shape to copy for any scoop, popper or VUK, and it contains the two mistakes that are easiest to make:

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

**Capture the ball on entry.** `Set KickerBall41 = activeball` has to happen in `_Hit`, because the eject runs on the ROM's schedule some time later and `activeball` means nothing by then. Give each kicker its own variable named after its switch.

**Guard the eject on the switch.** A ROM will happily pulse a coil when the saucer is empty — during a ball search, say — and without the `Controller.Switch(41) <> 0` test you get a kick with no ball and a stale ball reference flung across the table.

`KickBall` is the VPW core helper, taking the captured ball then angle, velocity, z-velocity and end angle; `0, 0, 50, 100` is a pure vertical pop, which is what a popper does. Fleep's `SoundSaucerLock` on entry and `SoundSaucerKick 1, sw41` on eject take the switch object as their positional-audio source.

The same video builds the kicker's pit box in **Blender** rather than from VPX walls, with the Face Orientation overlay on throughout — the same normals check as the ramps workflow, since a pit with an inward-facing wall swallows the ball.


Model the real mechanism and let the geometry steer the ball rather than faking direction. Kick with angle, speed, and (for VUKs) vertical speed/lift; the kicker object's arrow shows its orientation angle. Test with F5 > debugger > ball control, dropping a ball in. The example table adds small random tolerance to saucer kicks (`KickerAngleTol = 2`, `KickerStrengthTol = 1`).

**The Kicker object is physics only — read off the video.** When the hole's appearance comes from a Blender cup mesh (below), set the VPX Kicker's **Display type to `KickerInvisible`** and let the mesh be the thing you see. Material Metal, Hit Accuracy 0.7, Enabled ✓, Fall Through ✗, Legacy mode ✗. Getting this wrong stacks VPX's own crude cup graphic inside your mesh.

**Saucer eject pattern — read off the video.** Two things make a scripted saucer feel like a real one, and neither is obvious from the captions. First, a **speed gate**: a ball arriving fast should skip over the hole rather than be swallowed by it. Second, the eject runs off a **timer with a step counter**, so the sound, the DOF pulse, the kicker-arm primitive and the kick itself happen in sequence instead of all on the same frame.

```vb
' A fast ball should roll over the hole. Put this trigger just in front of Saucer1.
Sub SaucerGate_Hit
    Saucer1.Enabled = (Sqr(ActiveBall.VelX ^ 2 + ActiveBall.VelY ^ 2) < 10)
End Sub
Sub SaucerGate_UnHit: SaucerReset.Enabled = True: End Sub ' a timer, 300 ms, off
Sub SaucerReset_Timer: SaucerReset.Enabled = False: Saucer1.Enabled = True: End Sub

' No-ROM saucer: hold the ball, score, then kick in small steps. Needs a kicker "Saucer1" and a timer "SaucerTimer" (150 ms, off).
Dim saucerStep
Sub Saucer1_Hit
    saucerStep = 0
    SoundSaucerLock
    AddScore 500
    SaucerTimer.Enabled = True
End Sub
Sub SaucerTimer_Timer
    saucerStep = saucerStep + 1
    Select Case saucerStep
        Case 5 ' a short wait, so the player sees the ball sit there
            SoundSaucerKick 1, Saucer1
            DOF 120, DOFPulse
        Case 6
            Saucer1.Kick 170 + (Rnd * 4 - 2), 12 + Rnd ' a little different every time, like a real one
            SaucerTimer.Enabled = False
    End Select
End Sub
```

The `MotorRunning` guard is the EM touch: on a real electromechanical game the saucer will not kick out until the score motor has finished stepping, which is exactly the hesitation players remember. Score is read off the lit lamps at eject time (`For xx = 1 To 4: If Eval("K" & xx).State = 1 Then ...`), not at entry.

## Phase 7 — nFozzy / Roth physics (Bord's pt1–3 + example table "ZPHY"/"ZNFF")

These parts work as a set — do all of them.

1. **Rubber dampeners**: make the visible rubbers non-collidable (move to a reference layer); place collision post/peg/sleeve meshes at every post; walls across stretched bands get the band material. Collections `dPosts` and `dSleeves` with "Fire events for this collection" on. Check post heights (some sit high). Paste the dampener functions and the CoR tracker; call `Cor.Update` every 10 ms (`CorTimer` / `RDampen` timer).
2. **Flippers**: end-point markers at rest, a trigger (Shape None) around each flipper (~27 units, +3°), polarity/velocity curves for the era (`InitPolarity`), live catch and flipper tricks code. Call `LF.Fire` / `RF.Fire` instead of `RotateToEnd`; `LF.ReProcessBalls ActiveBall` and `CheckLiveCatch` in `_Collide`. ROM games: `UseSolenoids = 2`.

   | | EMs | late 70s–mid 80s | mid 80s–early 90s | mid 90s+ |
   |---|---|---|---|---|
   | Strength | 500–1000 (750) | 1400–1600 (1500) | 2000–2600 | 3200–3300 |
   | Elasticity / falloff | 0.88 / 0.15 | same | same | same |
   | Friction | 0.8–0.9 | 0.9 | 0.9 | 0.9 |
   | Return strength | 0.11 | 0.09 | 0.07 | 0.055 |
   | Coil ramp up | 2.5 | 2.5 | 2.5 | 2.5 |
   | EOS torque / angle | 0.4 / 4 | 0.4 / 4 | 0.375 / 6 | 0.375 / 6 |
3. **Table and elements**: gravity 0.97, playfield friction 0.15–0.25, elasticity 0.25, falloff 0, scatter 0, default element scatter 2. Bumpers: force 12–15, hit threshold 1.6–2, scatter 2. Slingshots: hit threshold 2, force 3–5, sling threshold 2–3, elasticity 0.85, friction 0.8, scatter 1. Assign physics materials by real material (metal, metal with give, plastic, wood, rubber types, targets) so changes are global. Slope is era-dependent (the video used 5.5–6 for an 80s game); more slope = faster ball, less side-to-side. VPX tends to play easier than the real game — tune against footage.

Use the example table's current code over anything recalled; it is updated as nFozzy and Roth revise curves.

## Phase 8 — Fleep sounds (Fleep pt1–3)

- Import the Fleep sounds in about three batches (one huge import can drop files). Paste the Fleep block; add the CoR tracker only once (shared with nFozzy).
- Collections with Fire Events on: `Rubbers, Posts, Pins, Targets, Metals, Gates, GatesWire, Apron, Walls, Rollovers` (+ `dPosts`, `dSleeves`).

  **Fuller checklist for a from-scratch build.** A separate tutorial series puts a longer set on screen as a slide, and the extras are real VPW practice rather than that author's invention: the **metal-weight variants** `Metals2`, `Metals_Thin`, `Metals_Medium` (Fleep plays different samples for thin vs heavy metal), **`TargetBounce`** (already required by the physics-update section above), **`GI`**, **`DynamicSources`**, and the VR/desktop pair **`VR_Cab`** and **`ShadowDT`**. Add `VR_Cab` from the start if the table may ever be converted — retrofitting it is tedious.

  Two places that slide disagrees with VPW, where **VPW wins**: it spells the rollover collection both `Rollovers` and `Rolleovers` (use **`Rollovers`**), and it names an `AllInsertLights` collection where VPW's ROM-table convention is **`AllLamps`** driven by `vpmMapLights AllLamps`. Every member needs Has Hit Event (metal walls threshold ~2, targets ~1). If an object is already named like a collection (e.g. `Apron`), rename the object and its script references.
- Plunger release sound depends on `BIPL` (ball in plunger lane) set in the shooter-lane trigger's Hit/UnHit. Knocker needs an invisible, non-collidable primitive named `KnockerPosition`. Slings play at the sling arm primitive (walls have no single X/Y). Saucers: lock sound in `_Hit` (before anything that moves the ball, or ActiveBall is null), kick sound on kick.
- Then search the script for "sound" and delete the old sound helpers and duplicate subs Fleep replaces (`OnBallBallCollision`, old flipper collide subs, old rolling code). Duplicate sub names are a common silent bug.

## Retrofitting an existing table — physics update (Apophis's Physics Update Demo)

For upgrading someone's table rather than building new. Open the work table and the VPW Example Table in the **same** VPX instance so you can copy/paste between them; play the table first and note problems; Save As a new name.

1. **Check dimensions** against real measurements and **flipper lengths** (base radius + end radius + length ≈ 150 units for a 3"; the example table's Flippers layer has measured Williams flippers).
2. **Import physics materials**: example table Material Manager → select all `zCol_*` → Export; Import into the work table. Create collections `dPosts`, `dSleeves`, `TargetBounce` (fire events on).
3. **Sort every collidable onto layers** (Edit > Select Element, sort by Type then Collidable; lights wrongly show as collidable — skip them; after select-all, Shift-click one item twice before right-clicking or the selection collapses): Gates, Metals, Plastics, Ramps, Rubbers (incl. sling walls, sleeves), Targets, Triggers, Wood, misc. Ramps are often used as tall walls (→ Metals) and walls often fake targets (→ Targets). Optional: on a throwaway "delete me" copy make all collidables visible, File > Export > Object Mesh, open in Blender (import scale 0.0054, forward Y, up −Z) to see what each wall really is.
4. **Assign materials** (Physics tab, untick "Overwrite material settings"): metal `zCol_Metal` hit threshold 2; plastic threshold 1; ramps `zCol_Ramp` no hit event; targets `zCol_Targets` / drops `zCol_DropTarget` threshold 1; wood threshold 1; a wall acting as a playfield `zCol_Playfield` no hit event. Hit Event on wherever a sound should play.
5. **Table, bumpers, flippers** per Phase 7; "Overwrite physics by global set" OFF on the table and flippers; right flipper angles negative.
6. **Flipper triggers**: copy TriggerLF from the example table; set the flipper end angle 3° higher temporarily; use kickers of radius 13.5 as 27-unit spacers around the flipper and shape the trigger around them (straight long edges, smooth ends); a kicker of the flipper's base radius marks the pivot for aligning the copy; restore the angle; copy, Flip X, rename TriggerRF.
7. **Rubbers**: move visual rubbers to a "visual rubbers" layer, not collidable. Collision posts from the example table sized 35 (band-end post) and 25 (peg) with `zCol_Rubber_Post`, 20 (sleeve) with `zCol_Sleeves`, hit threshold 0.5; band walls tangent to the posts; leave sling and switch walls. Bottom posts by the flippers exactly placed (same Y both sides). dPosts / dSleeves collections; RDampen (or CorTimer) timer 10 ms enabled.
8. **Slingshots**: `zCol_Sling`; true slings only: hit threshold 2, force ~5, sling threshold ~3 (switch-only rubber walls keep force 0). Don't move the two points bounding the black active segment. Paste the sling endpoint primitives at the segment ends (used by slingshot correction).
9. **Script**: Script > Compile to find duplicate subs (only the last one runs). Put `BallSize`/`BallMass` ABOVE the controller.vbs load (else error) and comment out any `BSize`/`BMass`. Paste ZMAT, ZNFF, ZDMP, ZBOU, ZSSC blocks from the example; uncomment exactly one era `InitPolarity`; set the era's `EOSTNew`/`EOSReturn`; add `CheckLiveCatch` + `ReProcessBalls` to flipper `_Collide`; add the FlipperCradleCollision line to `OnBallBallCollision`; `FlipperActivate`/`LF.Fire` and `FlipperDeActivate` in the flipper subs; `RS.VelocityCorrect(ActiveBall)` / `LS...` in the bottom slings' `_Slingshot` subs. Tables that destroy balls: use `GetBalls` instead of `gBOT`. ROM tables: `UseSolenoids = 2` (remove old in-script fast-flip code).
10. **Gotchas**: objects made collidable in script (search "collidable"); JP Salas tables limit ball speed with `MaxVel` — comment it out; posts on upper/lower playfields at the right heights; extra flippers need their own correction objects/triggers and flipper-tricks variables.
11. **Tune by watching real gameplay**: ramp makeable? ball speed, orbit returns, sling heat, kicker randomness. Adjust flipper strength within the era range or playfield friction; 90s games run ~6–6.5° slope.

## Baked lighting with VLM (Blender Toolkit / VPX Light Mapper)

**What it does:** imports the VPX table into Blender, where lights and materials are set up properly; renders every lighting scenario; injects the result back as **bake maps** (`_BM`, base geometry lit only by the environment, layer `VLM.Visuals`) and **light maps** (`_LM`, shells that fade additively over the bake maps, layer `VLM.Lightmaps`), packed into 8K **nest map** atlases. In a full VLM table nearly all visuals come from VLM; every physics object and every VPX light is invisible, and each invisible VPX light drives the opacity of the light maps that name it. Needs VPX 10.8+.

**Install:** The user bakes on **Blender 5.x**; the tutorials were made on 4.1, so panel names and especially the material blend-mode settings have moved — when a tutorial step doesn't match their screen, that gap is usually why. Toolkit add-on from the VPX Light Mapper GitHub (latest **Actions** build); toolkit add-on from the VPX Light Mapper GitHub (latest **Actions** build) — first run Blender **as Administrator**, Preferences > Add-ons > Install the zip, enable, "Install dependencies", restart normally; Scene properties then show VPX Importer / VPX Camera / VPX Light Mapper. Pinball Parts Library (niwak's GitHub, Code > Download ZIP): Preferences > File Paths > Asset Libraries, then an Asset Browser area — drag parts in.

### The upgrade checklist

Apophis works from a written checklist in the **[VLM Table Upgrade Demo](https://www.youtube.com/watch?v=JrguNbF8OcU)** (VPin Workshop, 58 minutes, Atlantis). It is Apophis's work, so it isn't copied here: open the video and follow it on screen. The notes below are the author's own summary of the same demo.

**VPX prep (Table Upgrade Demo — old EM, zero script changes):**
1. Save As. GI lights on one layer, **one VPX light per bulb** (delete duplicates only after checking the script doesn't reference them by name — and DOF/sound code too). GI: fader Incandescent, ~120 ms up/down for old bulbs, warm colour, render mode **Halo**, bulb visible, static mesh, size ~20, Show reflection on ball, **Raytraced ball shadows**, Z ≈ 28.
2. Inserts on their own layer: Incandescent 120/120, type **Classic**, remove the insert image, bulb not visible, reflection on ball, Z 0, light centred in the insert. Bumper lights Halo, higher Z.
3. Table render options: Ambient Occlusion off, Screen Space Reflections off, Bloom 0. Convert **BMP** images to WebP/PNG. Import the **VLM materials .mat** (VLM.Bake.Active / VLM.Bake.Solid). Run once to check for errors.

**Blender:** new file, delete defaults, **save it in the working folder first** (cache folders go beside it), Import. Render: Cycles, GPU compute, denoiser, max samples ~512. Clean up: move to "VPX import hidden" (M) the option/menu flashers, high-score notes, flipper/ball shadow objects, insert-outline overlays, desktop-view lights, and (first pass) the whole Movables collection plus stray flippers/targets. World: swap the HDRI (a neutral one such as "bank vault 4K"), background strength ~0.4, delete auto-created world lights. N panel > VLM > **Fit camera**. Short collection names (they become VPX names).
- **Light collections:** GI in its own collection set to **Split** (per-light light maps, needed for raytraced ball shadows) or **Group** (one scenario, fewer renders — one collection per GI string). Inserts split. The **World collection must stay enabled, Solid, with the HDRI assigned** — if its camera icon is off you get no bake maps and everything exports as hazy additive light maps (the most common mistake). Each Blender light's "VPX light name" must match the controlling VPX light; same name = shared light map.
- **Lights look:** sink GI bulbs/sockets into their holes, light at the filament, add missing bulbs (and create the matching VPX light after export); select all GI, Ctrl+L link data, Use Nodes + **Blackbody 2700 K** with light colour pure white. Inserts: area lights, disk, size ~0.5, low power (tens of mW); bumper lights brighter (~5 W).
- **Plastics:** cut from the plastics image with the knife tool (or the Photoshop-mask + Images-as-Planes route below), then Parts Library "Plastics with decal": select yours then the library part, Ctrl+L Copy Modifiers, Ctrl+L Link Materials, point the decal image at your art; sit them on the posts.
- **Materials:** Parts Library "steel" on wires/brackets, replace screw heads/bolts with library ones (normal maps look far better), bumper-cap translucency ~0.4. Anything you add goes in the Parts collection.
- **Settings:** render height 4096 with **render ratio 25%** for the first test; max lights ~12 (lower if RAM-starved; tiling 1024–2048 helps on 16 GB); back-face 40; texture 8K; padding 2; "Enable VPX reflection" off; export mode Hide (or Default when only adding light maps). Toggle the system console, then Batch All (Groups → Renders → Meshes → Nest maps → Export). Test ~15 min; full 4K ~2.5 h on the demo table.
- **Redo a batch:** delete the VLM.Result objects, the bakes folder and the exported `-vlm.vpx`. A disabled "bake.temp" collection parks objects for quick partial test bakes. "Load renders" on result meshes previews light maps in Material Preview.

### VLM panel reference — read off the video

Use these names and defaults verbatim when telling the user where to click.

**Properties editor → Scene tab** holds **VPX Importer**, **VPX Camera** and **VPX Light Mapper**.

*VPX Importer:* Table (path to the .vpx) · **Units: Inch** · Light Size 5.00 · Light Intensity 250.00 · Convert plastics ✓ with Bevel plastics 1.00 · Convert inserts ✓ with Insert Size 0.00 and Insert Intensity 25.00 · Translucency Map ✓.

Because the importer works in inches and VPX works in VP units (~47 VPU per inch), a standard 952-unit-wide playfield reads as **Playfield Width 20.23**; the demo table was 41.95 long. If those two numbers look wrong the whole bake will be misaligned, so check them first.

*VPX Light Mapper:*

| Field | Seen | Notes |
|---|---|---|
| Playfield Width / Height | 20.23 / 41.95 | inches, as above |
| PF Render Height | 256 preview, **4096 final** | the quality dial. 256 for a throwaway test, 4096 for the real bake |
| Render Ratio | 100% (25–50% for test batches) | scales everything down |
| Max Light | 0 | 0 = no limit; lower it (8–12) if Blender runs out of RAM |
| Backface | 0.00 | the Atlantis demo raised it to 40 to shed hidden polys |
| Keep playfield reflection | unchecked | |
| Texture size / Padding | 8192 / 2 | nest map atlas and island spacing |
| Export mode | Default | Default / Hide / Remove |
| Playfield | *Playfield* | object picker — must point at the playfield object |
| Enable VPX reflection | unchecked | its tooltip warns this "usually leads to 'double' reflections since indirect light is already baked" |

Below those, two rows of buttons — **Groups | Renders | Meshes** and **Nestmaps | Export | Batch All** — plus a **Perform Group** checkbox. Steps grey out until their prerequisite has run, so a greyed Nestmaps button means Groups/Renders/Meshes have not finished.

**Collection Properties → Visual Pinball X Light Mapper** sets a collection's role: **Light Mode: Solid | Group | Split** (three buttons) plus a **World** field. "Solid" is a light mode, not a checkbox — the World collection is the one set to Solid with the world data block (`VPX.Env.IBL`) in that field; GI collections are Group or Split.

**3D viewport sidebar (N) → VLM tab** is the per-object panel: a **VPX Import** row; a **VPX Light** block (Light name · White Bake · **Enable AOI** · **Apply AOI** — the Area Of Influence is the region a light is allowed to affect, and it is what keeps each lightmap small); and a **Tools** block whose buttons read, in order: Select Group · Select UV Unwrapped Baked · Select Unbaked Parts · Select Occluded Parts · Toggle NoExp · **Add Table UV Project** · **Render Blueprint/Mask** · Export OBJ · Fit Camera. That Blueprint button renders the blueprint image the art workflow starts from, so there is no need to fake one out of the VPX editor.

**What the importer creates in the outliner:** `VPX.Import.Hidden` (where it parks VR mounts, insert-outline overlays and anything else that must not bake), `Movables`, `VLM.Bake` (Playfield, Parts, Movables, Overlay…), `VLM.Lights` (a GI collection holding g1…gN, plus World).

**Naming conventions worth recognising:** collision-only objects carry the material `VPX.Core.Mat.Invisible` (a bare Transparent BSDF); imported textures are `VPX.Tex.*`; the world is `VPX.Env.IBL`. The playfield-lightmaps demo used the `bank_vault_4k` HDRI at Background strength 0.500. The Parts Library plastic material is `Plastic - Print`, whose **Decal** node group takes Color and Alpha and exposes Transmission (~0.8).

**Parts Library contents** (asset browser, alphabetical): Ball, Ball Guide Bracket/Fixture, BallyEMSlingArm, hair/braid curve rigs, Bolt #6-32 / #8-32 / #10-32 in fillister, flat and slotted heads, Bottom Lane Guide, Bulb.R44 (plain and sleeved), Bumper Base, a dozen Bumper Cap styles (Clear, Dome, Flat, Grooved, Ribbed, Star, Sunburst, White…), Bumper Ring, Bumper Socket, Plastic variants (Clear, Black/Gray/White Glossy, White Shiny, Nylon White, Scratched, Sleeve, Translucent, Wire colours), **Plastic with decal**, and Post/Plastic posts in amber, blue and other colours.

**Reading the bake console.** Toggle the system console and watch it; it is the only honest progress bar. Useful lines: `Render size computed to 4325x4325 for an expected playfield render of 1975x4096, target playfield height was 4096` tells you the resolution it actually chose, and `Evaluating 22 renders (1 render groups and 0 bakes for 22 lighting situations, 0 normal maps)` tells you how many scenarios you have signed up for — if that count is far higher than the number of light collections you meant to split, stop and fix the collections before letting it run for hours. Output lands beside the .blend in `<table>_00 - Bakes\`, with group masks under `Object Masks\Mask - Group N.png`. During nestmap packing the viewport shows a magenta atlas; magenta is unused space, so a mostly-magenta atlas means the texture size is larger than it needs to be.

### Pre-bake checklist: anything that must come out OPAQUE

**Run this before every bake.** The apron and plunger cover came out translucent on two separate Southpaw bakes, so this is a standing step, not a troubleshooting note — check it even when the previous bake was fine, because re-importing art resets the thing that causes it.

The parts at risk are the solid, opaque, non-playfield pieces: **apron, plunger/shooter-lane cover, side rails, lockdown bar, back rail, metal guards, any plywood or metal shell.** The playfield, plastics and inserts are *supposed* to carry transparency; these are not.

Work down the list in order — the first two cause it most often:

1. **In VPX, before importing to Blender — kill the alpha.** Assigning a PNG that has an alpha channel makes VPX tick **Opacity Active** on that material, and the toolkit faithfully carries the transparency into Blender and then into the bake. For a solid apron there is no reason to have alpha at all. In the Material Manager, for each of these parts: untick **Opacity Active**, set Opacity 100. If the source PNG genuinely has no transparent region, flatten the alpha out of the image too so it can't come back the next time the art is re-imported. **This is the likeliest cause of the Southpaw case**, because those aprons and plunger covers are the user's own Pixlr exports, and Pixlr writes an alpha channel by default.
2. **In Blender after import — check the material's blend mode.** An imported alpha material arrives set to Alpha Blend or Alpha Clip; it has to be **Opaque**. On 4.1 that is Material Properties > Settings > Blend Mode. **On Blender 5.x the EEVEE blend-mode control was reworked** into a render-method setting on the material, so the tutorial's menu path will not match — find the material's render/blend setting and set it to the opaque option rather than hunting for the 4.1 dropdown.
3. **Confirm the part bakes to `VLM.Bake.Solid`, not `VLM.Bake.Active`.** Solid is opaque; Active is the additive material the light maps use. A solid part that ends up on Active renders as see-through by definition. Check the exported primitive's material in VPX — this is also the fastest way to *diagnose* a translucent part after the fact.
4. **Confirm the World collection is enabled, Light Mode Solid, HDRI in its World field.** If it isn't, you get no bake maps at all and *everything* exports as hazy additive light maps. If the apron is translucent and so is half the table, this is the cause, not the alpha channel.
5. **Leave Backface at 0 unless you have a reason.** It sheds polys the camera supposedly can't see; a thin single-sided shell like an apron or a plunger cover can lose its own backfaces and become see-through from some angles. The Atlantis demo raised it to 40, but that table's parts were solid Parts-Library models.

**After the bake, verify before moving on.** Look at the apron and plunger cover straight on *and* from a low player view, with GI off — translucency hides in a bright scene and shows up in a dark one. If a part is still see-through, go to step 3 first: the material on the exported primitive tells you immediately whether this is an alpha problem (step 1–2) or a bake-group problem (step 3–4).

**VPX after export** (`<name>-vlm.vpx`): add any new lights you created in Blender (copy a sibling, rename, same collections) and check their light maps point to them. Raise instruction/apron cards above the bake meshes. Unbaked parts look flat — lower Lights > Scene light scale (Day/Night; baked parts ignore it). Try LUT none and the "Tony McMapface" tonemapper.

**Driving light maps from script:**
- Controlling lights stay **hidden**, intensity must be > 0, "Light map" property on each LM points to its light. Debug in the live editor: press D, then e.g. `l41.State = 1`.
- **"Hidden" is a Render Mode value, not a checkbox — read off the video.** On the light's Visuals tab set **Render Mode → Type: Hidden**, which collapses the whole Halo/Modulate block away. A baked insert light then reads: Intensity 20 · Fader **Incandescent** · Fade Up **60** ms / Fade Down **80** ms (bulbs rise faster than they decay — keep them asymmetric) · Falloff Range 40 · Falloff Power 2 · Bulb Visible ✗ with Static Mesh ✓ · Show Reflection on Balls ✓ · Raytraced ball shadows ✗ · Z 20. The light contributes nothing visible; it exists only to carry state and fade timing for the lightmap that names it.
- **No-ROM tables:** just set `.State` — 10.8 accepts fractions (0.5 = half). Insert/GI fader Incandescent (40–80 ms modern, ~120 ms old EM bulbs).
- **ROM tables:** inserts via `vpmMapLights AllLamps`; relay GI via `GICallback(string, enabled)`; PWM GI via `GICallback2(string, level)` → `.State = level`; non-PWM flashers via `SolCallback` with Incandescent fader; PWM flashers via `SolModCallback(n)`, `.State = level`, fader **LED** (PinMAME fades), bulb type per output in `Controller.SolMask`.

**`UseVPMModSol` is 2, not True — read off the video.** An earlier note here said `True`, which is the obsolete form. The example script says so in its own comments:

```vb
' These lines go above LoadVPM, at the top of a ROM table's script.
Const UseVPMModSol = 2 ' real bulb fading for flashers, inserts and GI (VPinMAME 3.6 or newer); set those lights' Fader to LED (None)
Const UseSolenoids = 2
Const UseLamps = 1
```

Three consequences worth holding on to. **`= 2` covers inserts and GI, not just flashers** — it is the whole PWM lighting path, which is why every light across these videos shows fader LED (None). **The fader choice follows from it**: LED (None) where `= 2` is supported, Incandescent where it isn't, because unsupported hardware gives you only 0 or 1 and VPX has to do the fading instead. And **the first argument to `LoadVPM` is a minimum-version gate** — `"03060000"` refuses to run below VPinMAME 3.6 rather than failing mysteriously later.

Also in that block: `Const UseLamps = 0` selects custom lamp handling; `= 1` hands it to VPX's built-in handling using the light number in the light timer.

None of this reaches Southpaw, Stunt Car or Adventure — no ROM means no PinMAME and no callbacks at all, and every lamp is driven by setting `.State` from the rules. It matters only if the user takes on a table that does have a driver.
- **Movables:** each moving part has its own bake map and array `BP_<part>` (bake + light maps). VPX 10.8 `_Animate` events: flippers `RotZ = CurrentAngle`, gates/spinners `RotX = CurrentAngle`, triggers `TransZ = CurrentAnimOffset`, bumper rings `TransZ = CurrentRingOffset`; loop `For Each x in BP_part`. Slings: classic timer swapping rubber states. Targets: invisible targets don't fire `_Animate` — use Roth stand-up/drop target classes (`DoSTAnim`/`UpdateStandupTargets`, `DoDTAnim`/`UpdateDropTargets` in a 10 ms GameTimer); the drop-target variable is built as `Array(primary, secondary, prim, switch, animate)`, where *primary* is the target that decides the drop, *secondary* is a wall that simulates the ball striking a bent or offset target after the initial hit, and *prim* is the primitive carrying the visual and the animation.

**Verified `_Animate` bodies — read off the video.** Each one reads the part's current angle or offset and copies it to every entry of that part's bake array:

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

The spinner line is worth copying for its own sake: scaling the shadow by the sine of the spin angle makes the shadow narrow to nothing as the spinner passes edge-on, which is most of why a spinner reads as physical.

**Bumper skirts have no `_Animate` event.** VPX fires one for the ring but not the skirt, so the skirt is polled instead: each game-timer tick, walk the balls, take the squared distance to each bumper, and if it is under `80 * 80` tilt that bumper's skirt array (`BP_BS1`, `BP_BS2`, `BP_BS3`) toward the ball. Squared distance avoids a square root in a loop that runs every frame.

**When in doubt, read the API.** The official **Script API Reference** (`vpinball/docs/Script API Reference.md` on GitHub) lists, per element type, every variable and every event — including which ones exist only during `_Animate`, such as a trigger's `CurrentAnimOffset`. Check there rather than guessing which property a given element exposes; the page is the authority Apophis themself works from on camera. Blender pivots: flipper origin at pivot with Y toward the tip; gate/spinner X along the hinge (gate Y opposite the VPX arrow) with Use Object Pose on; targets Y along the ball's travel, no object pose, drop-target origin below the playfield; flippers and targets "Hide from others". Animate a toy over a fixed range with an invisible flipper whose `_Animate` drives the toy's array.
- **Room and ball brightness:** bake maps ignore Day/Night (Disable spotlights = 1, static rendering on). Use the F12 tweak menu (`Table1_OptionEvent`): `SetRoomBrightness LightLevel` changes the VLM.Bake.* materials' base colour; set `DisableStaticPreRendering = True` on event 1 and False on event 3.

**`SetRoomBrightness` in full — read off the video.** The implementation is short and the detail that matters is the floor:

```vb
' Baked parts ignore the Day/Night slider, so darken their material instead. Call RoomLightInit once in Table1_Init.
Dim roomMaterials, roomColours(1)
roomMaterials = Array("VLM.Bake.Active", "VLM.Bake.Solid")
Sub RoomLightInit
    Dim i, a, b, c, d, e, f, g, colour, h, j, k, l, m, n, o, p
    For i = 0 To UBound(roomMaterials)
        GetMaterial roomMaterials(i), a, b, c, d, e, f, g, colour, h, j, k, l, m, n, o, p
        roomColours(i) = CLng(Round(colour, 0)) ' the original, so repeated changes don't add up
    Next
End Sub
Sub RoomLight(level) ' 0 = dark, 1 = full
    Dim i, a, b, c, d, e, f, g, colour, h, j, k, l, m, n, o, p, x
    x = level: If x < 0.04 Then x = 0.04 ' never quite 0, or baked parts disappear instead of going dark
    If x > 1 Then x = 1
    For i = 0 To UBound(roomMaterials)
        GetMaterial roomMaterials(i), a, b, c, d, e, f, g, colour, h, j, k, l, m, n, o, p
        colour = RGB(Int((roomColours(i) And 255) * x), Int(((roomColours(i) \ 256) And 255) * x), Int(((roomColours(i) \ 65536) And 255) * x))
        UpdateMaterial roomMaterials(i), a, b, c, d, e, f, g, colour, h, j, k, l, m, n, o, p
    Next
End Sub
```

The `+ 10` is the whole trick: a true zero would make baked geometry vanish rather than go dark, so the floor is 10/255. The table also snapshots every material's original colour once at load (`SaveMtlColors` into `SavedMtlColorArray`) so modulation is always applied against the original rather than compounding each time the slider moves — which is why the helper takes the array index as well as the name.

**Ball brightness in the shooter lane — read off the video.** The ball is dimmed while it sits in the enclosed plunger lane and brightens as it travels up and out:

```vb
' Dim balls inside the plunger lane. Call it from the frame timer, and set the four numbers to your own lane.
Const LaneLeft = 870, LaneRight = 930, LaneTop = 1260, LaneBottom = 2000
Sub LaneLight
    Dim b, x, g
    For Each b In GetBalls
        x = 1
        If b.X > LaneLeft And b.X < LaneRight And b.Y > LaneTop Then x = 1 - 0.5 * (b.Y - LaneTop) / (LaneBottom - LaneTop)
        If x < 0.5 Then x = 0.5
        g = Int(255 * x)
        b.Color = RGB(g, g, g)
    Next
End Sub
```

The rectangle is that table's shooter lane (x 870–930, y 1260–2000) and will differ per table — read yours off the editor. Note the direction: half brightness at y = 2000, full by y = 1260, so the ball emerges into the light rather than dimming as it climbs.

**Options that change physics must move the bake parts too — read off the video.** An F12 option is registered and handled in the same place, and anything it moves has to move in the lightmap as well, or the visual and the collision disagree:

```vb
' An F12 option that moves an outlane post. Three invisible walls are the possible places; only one is solid at a time.
Sub Table1_OptionEvent(ByVal eventId)
    Dim choice, p, y
    choice = Table1.Option("Outlane posts", 0, 2, 1, 1, 0, Array("Easy", "Normal", "Hard"))
    PostEasy.Collidable = (choice = 0)
    PostNormal.Collidable = (choice = 1)
    PostHard.Collidable = (choice = 2)
    y = Array(1448, 1437, 1425)(choice) ' the post you see moves along with the one the ball hits
    For Each p In BP_OutlanePost: p.Y = y: Next
End Sub
```

The difficulty setting swaps which of three pre-placed invisible collidable walls is active *and* slides the visible post's bake-part array to match. `Table1.Option` takes (name, min, max, step, default, unit, Array(labels)).

**Where the dials land on a finished bake — read off the video.** On the completed Atlantis the in-game Table Options page reads **Day Night 10.7%** and **Tonemapper: Reinhard**. Day/Night sits that low because the baked lighting already carries the illumination and the slider only touches unbaked parts — if it needs to be high, something did not bake.

**Lighter options:** (a) **playfield light maps only** — disable the World collection and set Parts/Overlay to "bake disabled", split GI collection, export mode Default; the existing visuals stay and you gain realistic GI plus raytraced ball shadows (raise GI light Z if shadows are too long; light maps just above any insert overlay). (b) **Rendered playfield shadows** — Blender render with only GI + world lights, objects set to cast shadow only, playfield as shadow catcher, orthographic top camera; crop to the table's aspect; put the image on a flasher just above the playfield (opacity ~80%) toggled with GI; drop targets get their own shadow images toggled with their state.

## How VPX actually applies a primitive's transform — read off the video

The Position tab of a primitive has nine numbered slots whose names give no hint of the order they are applied in, which is why hand-animating a movable so often produces a part that orbits something far away. The order is fixed:

1. **Move object** by `TransX, TransY, TransZ`
2. **Rotate the frame about the global axes, consecutively, in this order:** `RotZ, RotY, RotX, ObjRotZ, ObjRotY, ObjRotX`
3. **Move the origin** to `X, Y, Z`

So `Trans*` happens *before* the rotations and is therefore carried around by them — use it for motion that should follow the part's own orientation. The base `X, Y, Z` is applied last and is pure world-space placement. Both rotation triplets run Z → Y → X.

The VLM sidebar's Position panel writes the same values under friendlier names, and the mapping is worth memorising because the two panels sit side by side constantly:

| VPX Primitive, Position tab | Slots | VLM sidebar |
|---|---|---|
| X, Y, Z (Base Position) | — | **Position** |
| RotX, RotY, RotZ | 0, 1, 2 | **Orientation** |
| XSize, YSize, ZSize | — | **Scale** |
| TransX, TransY, TransZ | 3, 4, 5 | **Translation** *(Additional Transform)* |
| ObjRotX, ObjRotY, ObjRotZ | 6, 7, 8 | **Rotation** *(Additional Transform)* |

**Chirality is the other half of this.** VPX and Blender disagree on handedness — one has Z going into the screen, the other out of it — which is why a rotation that looks right in Blender comes back mirrored, and why the OBJ axis settings above are inverted between import and export. For any single axis, the direction of a positive rotation follows the right-hand rule: thumb along the positive axis, fingers curl the way the angle increases. When a movable rotates the wrong way in VPX, negate the angle rather than re-modelling the part.

## The VPX debugger — use it for anything positional

**On 10.9 this moved.** The script debugger is now a cross-platform page inside the InGameUI on **F12**, and ESC exits the table rather than opening anything. The technique below — run a line live, press Back, change one number, run again — is unchanged and still the right way to place anything positional; only the way in differs. On 10.9 the realtime **LiveEditor (F7)** with its gizmo and measure tool is usually the better tool for pure placement, leaving the debugger for calling Subs and driving state.


Start a game, press **D**, open the interactive window: any VPX statement can be run live against the running table.
- Position PinUP/DMD labels or a 3D primitive by running the line, pressing Back, changing one number, and running again — instead of edit → save → reload each time.
- **Call a Sub directly** to jump straight into a mode without playing your way to it.
- Ball control drags the ball with the mouse.
- Paste the final values back into the script when they're right.

## Getting 3D toys into VPX (free-tool pipeline)

A VPX primitive takes ONE texture image, but downloaded models are multi-texture — that mismatch is the whole problem.
1. Download the model (Sketchfab etc.) as **.dae** or glTF.
2. **Wings3D**: import it, delete anything unwanted, export as **.obj**.
3. **UVMapper Classic**: load that .obj, Edit > New UV Map > **Box** (gives six flat paintable sides), save the texture map as .bmp, and save the model again with normals, UV coordinates, materials and UV-mapper regions ticked.
4. **Wings3D again**: import that .obj and export it once more — this generates the normals VPX needs.
5. **Paint the box map**: the exported map arrives as an **unfolded cross** — the six orthographic faces laid out flat, like a cardboard box opened up — so work on it in that layout rather than trying to guess which island is which. the .bmp is indexed, so copy it into a new RGB document. For a boxy object, screen-grab the model from each of the six views and drop each into its region. For an organic object, install the **Sketchfab add-on for Blender**, import the model there (it arrives in the same pose the box map was built from, which is what makes the sides line up), switch the viewport to Textured, and screen-grab each view. Knock out backgrounds with the magic wand, put a bright red layer behind to expose ragged edges, clean them up, save a transparent PNG.
6. **VPX**: add a Primitive, import the final .obj, usually rotate X/Y by 90 to stand it up, scale and raise Z to inspect it, set the PNG as its image with a plastic/rubber-white material so colours pop. Untick **static rendering** if the toy has to move in script.

Expect ~90% in minutes and an hour of edge cleanup to finish. For a toy that only needs to look right under baked lighting, the Parts Library model (VLM section) is usually the better starting point than a found model.

## Modelling parts in CAD — the alternative route, and how the user can take it

**VPW is the default and the source of truth.** Ball guides, lane guides and aprons are VPX walls shaped over the blueprint (How To VPX 4–5), with Blender used only where a real mesh is needed. Reach for CAD only when the geometry is genuinely being invented rather than traced — an original table, a part with no reference drawing, or anything where you need to prove ball clearance before committing.

A separate tutorial series models drain guides, aprons and launch lanes as CAD solids: import the playfield drawing as a canvas, trace the guide's path as a constrained sketch, draw the cross-section profile, sweep it along the path, then export a mesh for VPX. Its one genuinely transferable trick is the **clearance check — drop a ball-sized sphere into the CAD model and move it down the lane before exporting.** That catches a guide that pinches or a wireform the ball cannot pass long before it becomes a physics mystery in VPX.

**The user's CAD is SolidCraft**, not Fusion 360 (Fusion is no longer free). SolidCraft is open-source parametric CAD written in Rust — sketch, constrain, extrude, with a timeline that rebuilds when a parameter changes, so the Fusion thinking carries over directly. Windows, macOS, Linux, plus a CLI and Python package.

**SolidCraft exports OBJ directly, so the tutorial's pipeline works unchanged.** An earlier version of this note claimed otherwise, from the GitHub release page, which lists only STEP and DXF because it summarises that patch's interchange changes rather than the full export set. The authoritative source is the `export` tool's own schema, which offers: **OBJ**, binary STL, ASCII STL (`stla`), 3MF, STEP, IGES, GLB, OpenUSD (`.usda`/`.usdc`/`.usd`/`.usdz`), Rhino `.3dm`, and the robot-simulator formats URDF, SDF and MJCF. So: model → `export` as OBJ → VPX primitive, exactly as the Fusion episodes show.

**Mesh density is the setting that matters for VPX.** `export` takes either `quality` (`standard` / `fine` / `finest` — chord tolerance of 2e-4, 5e-5 or 1e-5 of each body's size) or an explicit `chord` in mm, where coarser gives fewer triangles. VPX wants **low-poly**: the reference mesh playfield is about 500 faces / 1,000 tris. Use `standard`, or set `chord` deliberately coarse; `finest` produces a mesh far denser than a pinball part ever needs. `bodies` exports a named subset rather than everything.

**Still send it through Blender rather than straight to VPX.** Not because SolidCraft can't write the file, but because Blender is where the OBJ round-trip settings above are known-good and where **Face Orientation** gets checked — a CAD solid can still arrive with normals VPX reads the wrong way, and that is the same failure as the ramps workflow. The unit scale from SolidCraft's mm into VP units has not been measured yet; work it out against a known dimension on the first part rather than assuming, then record it here.

### Driving SolidCraft from Claude (MCP)

The `mcp__remote-devices__solidcraft__*` tools let Claude model in SolidCraft directly — `batch`, `execute`, `measure`, `screenshot`, `export`, `inspect_design`, `set_parameter` and the rest.

- **Start the SolidCraft app first.** `version` reports `mode: headless` when the app is not found, and headless work is invisible to the user — nothing they can see or save. Ask them to launch it rather than building blind.
- **Read the bundled skills before modelling**: `skill_reference {"skill": "solidcraft-modeling"}`. The bundled set is `solidcraft-modeling`, `-mechanisms`, `-editing`, `-checking`, `-reporting`, `-sheetmetal`, each with `SKILL.md` and usually `reference.md`. They are written by the app's authors and are better than guessing from the command catalog, which is over 100 KB unfiltered.
- **The method they prescribe:** work the part out as numbers first, build it in three or four large `batch` calls (parameters+sketch+first feature → fillets and shell → holes, cuts and patterns), and verify each stage with `measure` against values computed beforehand. Their own red-flag list is worth quoting: *"It reported ok, so it worked"* — only a `measure` that matches the numbers counts. A cut that leaves the volume unchanged has missed, however cleanly it reported.
- **Ask before `new_design` or `open`** when the app is bridged: both discard unsaved work.
- Work in **mm**. `save` writes `.sc`.

The honest limits are the same as for BlenderMCP below: good at blocking out shapes, dimensional edits and repetitive parameter work, not a substitute for judgement about whether a guide actually plays well.

Version note: the user's build is **0.51.2**. Designs saved by it use design format 74 and need 0.51.2 or later to reopen, so keep the installer with the project rather than relying on whatever version is current later.

## Driving Blender directly with BlenderMCP

There is an MCP server that connects Blender to Claude, which changes what Claude can do on this work: instead of describing which buttons to press, Claude can create objects, set materials and read the scene back itself. Worth setting up before any heavy modelling session.

**What it is:** `ahujasid/blender-mcp` (Siddharth Ahuja). Two components — a Blender add-on (`addon.py`) that opens a socket server inside Blender on **port 9876**, and an MCP server (`blender-mcp`) that Claude talks to.

**Prerequisites:** Blender 3.0+, Python 3.10+, and the `uv` package manager (`brew install uv` on macOS — the README warns not to proceed without installing uv first).

**Install the add-on:** download `addon.py` from the repo → Blender → Edit > Preferences > Add-ons > Install… → select `addon.py` → tick the box next to **"Interface: Blender MCP"**. A **Blender MCP** tab then appears in the 3D viewport's N sidebar with a Port field and a **Start MCP Server** button.

**Point Claude at it:** Claude Desktop > Settings > Developer > Edit Config:

```json
{
  "mcpServers": {
    "blender": {
      "command": "uvx",
      "args": ["blender-mcp"]
    }
  }
}
```

Run **only one** instance of the MCP server — Claude Desktop or Cursor, never both at once. Start the server from the Blender sidebar before prompting.

**Tools it exposes:** `get_scene_info` and `get_object_info` (read the scene back, which is what makes iteration possible rather than one-shot generation), `create_object`, `create_primitive`, `set_material` (object_name, material_name, color), `set_object_property` (object_name, property, value), plus arbitrary Blender Python.

**Honest limits.** Each tool call raises an approval prompt in Claude — that is the design, not a bug, and the prompt's own warning about untrusted content applies. "Could not connect to Blender" is the common failure and usually means the sidebar server was never started or a second MCP instance is holding the port. It builds from primitives, so it is good at blocking out a shape, placing and naming objects, bulk material assignment and tedious repetitive edits — and poor at the things this skill cares most about, namely precise pinball geometry, clean topology and UVs that register against a playfield scan. Treat it as a fast assistant for the boring 80%, then do the VPX-critical work (hole bevels, playfield UVs, ramp normals) by hand.

## Blender how-tos

### The OBJ round trip — exact dialog settings, read off the video

This is the single easiest thing to get wrong, and the two dialogs are **not** symmetrical. Blender's legacy OBJ importer has no scale field, so the whole correction happens on export.

| | Import OBJ (VPX → Blender) | Export OBJ (Blender → VPX) |
|---|---|---|
| Forward | **−Z Forward** | **Y Forward** |
| Up | **Y Up** | **−Z Up** |
| Scale | *(no field)* | **10.00** |
| Other | Smooth Groups ✓ · Lines ✓ · **Split**, Split by **Object** ✓ · Clamp Size 0.00 · Image Search ✓ | Write Normals ✓ · Include UVs ✓ · Write Materials ✓ · **Triangulate Faces ✗** · Objects as OBJ Objects ✓ · Polygroups ✗ · Material Groups ✗ · Keep Vertex Order ✗ · Path Mode Auto |

The export axes are the inverse of the import axes — that pairing is what brings a mesh back into VPX in the same orientation it left. Leave **Triangulate Faces off**: VPX triangulates on import, and doing it twice bakes in a triangulation you can no longer edit. The user's Blender is **4.1**.

### Mesh playfield (Bord)

A mesh playfield replaces the flat image plane so saucer holes, insert recesses and the apron have real depth and catch light properly. Build it on a plane carrying the playfield art (Image Texture → Principled BSDF), cut the holes and recesses, then UV-map the whole thing so the artwork still registers: in the **UV Editing** workspace the side-wall faces end up as a column of narrow vertical islands beside the big playfield island, which is what a correct unwrap looks like — do not try to tidy them. Object naming in the outliner is flat and descriptive (`Arch`, `BallShadow1-4`, `Bumper1Base` / `Bumper1Ring` / `Bumper1Skirt`, …), one object per VPX primitive.

### Physical ramps in Blender (How To VPX 9)

Export the VPX ramp and rebuild it in Blender as a proper tube/wireform while the original invisible VPX ramp keeps doing the physics. Two habits carry the whole video:

- **Merge Vertices → By Distance** (vertex context menu) after import. A VPX ramp exports with duplicate vertices at every segment seam, so the mesh looks right but shades badly and will not bevel cleanly until they are merged.
- Turn on the **Face Orientation** overlay before exporting anything. Blue is outward, red is inward; a VPX ramp exports as a single-sided surface, so its underside comes in red and has to be solidified or flipped before the ball will see it.

Imported objects land with **Rotation X 90°, Location 0, Scale 1** — leave that transform alone, it is the VPX convention. Naming distinguishes the two roles: `a` prefix for the VPX ramp that owns the physics (`aRamp_R`), `p` prefix for the primitive that owns the looks (`pRamp_Snake`, `pRamp_Wire1`).

- **Bevelled saucers / kicker holes** (Bord): import the playfield mesh, then cylinders sized to where the bevel starts; Boolean Difference; clean up (merge by distance, triangulate, tris→quads); extrude the hole loops inward twice at scale 0.86 and drop the lip −0.002; re-project UVs from the top view (rotate 180°); shade flat except the bevel. In VPX: kicker radius ~8, hit height ~12, an invisible collidable kicker cup under each hole, kick strength ~10–11 plus a little randomness — real rim-outs and inconsistent kick-outs.
- **Hole walls (plywood)**: select all hole edges (Select Similar > amount of faces around an edge), duplicate the playfield, delete everything else, extrude −0.025, project UVs from the side, export as a non-collidable static primitive with a wood texture; table background black.
- **Plastics from scans**: Photoshop layer mask to remove backing and clear areas, cut out the screw holes (alignment marks); Blender Images as Planes, align/scale on the screw holes, **Ctrl+A apply scale**, knife-cut the outline, **P** to separate. Then drag in the Parts Library asset **"Plastic with decal"**, select your plastic FIRST and the library piece LAST, and use **Ctrl+L (Link/Transfer Data)** twice: **Copy Modifiers**, then **Link Materials** — both live in the same menu alongside Link Object Data, Copy UV Maps and Transfer Mesh Data. Finally make the decal material single-user and point its image at your PNG.

## Side blade art (pincab sidewalls)

Side blades are the printed panels on the inside cabinet walls either side of the playfield. In VPX they are one primitive: a four-wall open shell standing around the playfield, carrying a single texture. The user has a reusable kit — `sidewalls.obj`, a `Sidewalls <x>.png` texture and a script snippet — so ask for it rather than rebuilding the mesh.

**The mesh.** `sidewalls.obj` is a VPX-exported OBJ: 16 vertices, 8 faces, one object. It spans **1093 × 2163** VP units — a widebody footprint — with the top edge following the playfield incline: **370 units tall at the front, 146 at the back**. That taper is the whole point; the playfield rises toward the backbox, so less cabinet wall shows the further back you look. For a narrower body, scale X rather than remodelling.

**Sourcing the art.** Commercial side blades (retrorefurbs.com and similar) photograph their products as a flat wedge pair, which is already the shape the UV wants — a real blade is a long wedge, tall at the front and tapering to the back. Product shots are small, so:

1. **Upscayl** (free, open source) to enlarge. Model **General Photo**; the video took a blade from **1500×439 to 6000×2956**, roughly 4×. Do this before any editing — upscaling after you have cut and warped the art just magnifies the damage.
2. **Photoshop**: isolate the blade onto transparency, rotate it vertical, then **Free Transform → Distort** each blade into the trapezoid the UV layout expects, dragging corner handles independently. Lay the two blades as a mirrored pair on one canvas with a seam down the middle.
3. Save as **PNG with alpha**. The finished file is roughly 1937×3023 and the area outside the two wedges is fully transparent.

**The alpha here is correct and must stay.** This is the exception to the pre-bake opacity rule above: the side blade texture is two wedges on a rectangular canvas, so the unused corners genuinely have to be transparent. Do not strip alpha from this one — the rule is about solid parts like the apron and plunger cover, not about every PNG.

**In VPX.** Import the OBJ as a Primitive and **rename it `PinCab_Blades`** (the script addresses it by that name). Worked transform off the video, on a widebody — these are a per-table fit, so treat them as a starting point rather than constants:

| Field | Value |
|---|---|
| Base Position X / Y / Z | −11.1666 / 1.6667 / **60** |
| XSize / YSize / ZSize | **0.9** / 1 / **0.31** |
| RotX (slot 0) | **89** |
| RotY, RotZ, TransX/Y/Z, ObjRot* | all 0 |

RotX ~89 stands the shell up; XSize just under 1 pulls the walls inboard of the cabinet; ZSize 0.31 and Z 60 set how much blade shows above the playfield. Nudge Z and ZSize until the top edge of the art meets the cabinet rail with no gap.

**The script toggle**, as supplied:

```vb
Const bladeArt = 1   '1=On (Art), 2=Sideblades Off.

' Choose Side Blades
If bladeArt = 1 Then
    PinCab_Blades.Image = "Sidewalls IJ"
    PinCab_Blades.visible = 1
ElseIf bladeArt = 2 Then
    PinCab_Blades.visible = 0
End If
```

The image is assigned **by name in script**, not in the editor, so one table can ship several blade sets and switch between them by changing the image name. Worth promoting to an F12 option (`Table1.Option`) so players pick their own rather than editing the script.

**The step everyone misses: the POV.** Side blades are invisible in a default desktop view, because the camera is not looking at the cabinet sides — which is why the kit ships a `New POV.txt`. After adding them, open **F12 → Point of View** (page 2/3: View Layout Mode, Horizontal/Vertical Offset, Table X/Y/Z Scale, Window Top/Bottom) and widen the view until both blades read. If the user says the blades "didn't work," check the POV before anything else.

**Before baking a table that has blades**, decide what they are to VLM. They are cabinet geometry outside the playfield, so they should almost certainly be parked in `VPX.Import.Hidden` rather than baked — but confirm against the bake rather than assuming, and apply the pre-bake opacity checklist to them as a solid part once their own alpha wedges are accounted for.

## Video backglass with PinUP (Orbital framework)

The user's directB2S work is a different system (see the b2s-backglass-designer skill). PinUP video backglasses are the route original tables use, and the **Orbital framework** (orbitalpin.com) is a free starter table that already has 1–4 player scorekeeping, high scores, tilt, attract mode, a working PinUP backglass and UltraDMD, plus a library of textured community primitives and 4K playfield/insert templates. VPX's own example table has none of that, which is where most original-table attempts die.

- Install: drop its `orbital` folder into `PinUPSystem\PUPVideos`. Set `cGameName` in the script to your own name immediately — it must match the PUPVideos folder, and leaving it "orbital" collides with other Orbital tables.
- **Fonts**: TrueType; the script needs the font's internal NAME ("Railway Medium"), not its filename. Keep an outline/drop-shadow variant so text stays readable over video.
- **Channels**: PinUP layers are numbered. Beyond backglass/DMD/playfield they use three normally-unused channels — music, audio, callouts — so background music keeps playing under a sound effect under a callout, each with its own volume. `ChillOutTheMusic` ducks the others to ~10 for 2.2 s so a callout is audible.
- **Playlists are folders**: register many small ones (jackpot calls, drain videos, ball-save videos, music) and request a RANDOM item from a folder — the same callout every time gets old fast. A 500 ms silent clip flushes a channel.
- **Labels** are the text over the video (font, size, colour, X%, Y%, alignment); X/Y are percentages, alignment 0/1/2 = left/centre/right. Decimal sizes only work through the JSON label-update call, not a plain label definition. Position them in the debugger.
- Repaint the backglass at the start of every ball for the current player, and clear high-score labels when entering attract mode.
- Attract mode is a timed Select Case of scenes, each with its own duration, advanced early by a flipper press.

## Scripting a table with no ROM

The VPW Example Table is itself a non-ROM table (`Const UsingROM = False`) — use its script as the skeleton and add the game's rules.

- **Physical trough**: balls are created once in `Table1_Init` with `swTroughN.CreateSizedballWithMass(BallSize/2, BallMass)` into kickers swTrough1..N, kept in the global array `gBOT`, never destroyed. `UpdateTroughTimer` (300 ms, starts disabled) shuffles balls down; `Drain_Hit` kicks into the trough; `SolRelease` kicks swTrough1 to the shooter lane.
- **Flippers**: `Table1_KeyDown` calls `SolLFlipper True` / `SolRFlipper True` (what a ROM would call); KeyUp calls them with False.
- **Game state machine** (write it explicitly): attract → coin/credits → start (reset score, ball 1) → ball in play → drain → bonus count → next ball or game over → match / replay check → high score. Add tilt (warnings, then kill flippers and scoring for that ball). Keep replay thresholds, balls per game, and free-play counts as Consts so they mirror the operator settings.
- **Scoring**: one `AddScore` routine; lights driven by state variables, refreshed from one place so they can't drift. Set light `.State` directly (fractions allowed in 10.8) — VLM light maps follow automatically, so a VLM upgrade needs no rule changes as long as light names stay the same.
- **Timers**: VBScript has no sleep — use VPX Timer objects, `vpmTimer.AddTimer` (from core.vbs), or the example's queue system for delayed events.
- **Display**: B2S backglass driven from script (see the b2s-backglass-designer skill for the backglass itself) and/or desktop text/reels. Persist high score and credits with `SaveValue` / `LoadValue`.
- Keys: use the cabinet fire / lockbar button (`LockbarKey`) for extra player buttons like Southpaw's yellow "Your Number" button.

### Per-player state and feature patterns (Wickberg parts 7–8)

The pattern for every feature, and the one the user will reuse constantly on a scripted table:
- **Declare** the state at the top: a boolean per lit target, a numeric for progress. **Initialise** it on new game.
- One `Sub <target>_Hit` per target that lights its lamp, adds score, sets its flag, then calls a **shared check sub**. Two triggers feeding one counter both call the same sub — never duplicate logic.
- The check sub decides whether the set is complete, lights the lock/ready lamp and sets the flag.
- **Anything remembered per player is an array dimensioned (4)**, indexed by a `CurrentPlayer` variable (1–4, set on new game, incremented in the next-player routine): `GloryCount(CurrentPlayer) = GloryCount(CurrentPlayer) + 1`. Clear every slot in a loop at game init or last game's values leak in.
- **Lights are not per-player**, so the start-of-ball routine must turn everything off and repaint from the current player's array. Forgetting this is the classic bug — player 2 inherits player 1's lit mystery.
- `Select Case Counter(CurrentPlayer)` with non-consecutive cases (1, 4, 10, 20, 30) is how a feature escalates.
- A kicker that can award several things at once needs every combination handled, with a delay between them so each award's DMD scene can play.
- Random awards: a `RandomNumber(min, max)` helper plus `Select Case`.
- Light state 2 = blinking; blink a lamp while testing, it's far easier to see.
- Debug habits: the script editor colours names it recognises as table elements and leaves typos black — the fastest spell-check. VBScript concatenates with `&`, not `+`. A variable may NOT share a name with a table element. Keep a finished table open in a second editor to copy working patterns.

## Sega Japan recreations — Southpaw (Sega, 1977) is first

Single-player solid state, "CPU used" per the flyer. No VPX version found, and PinMAME lists the 1976–79 Sega Japan games only as comments with no driver, so it is a fully scripted table. Cabinet per the flyer: 75 cm wide, 143 cm deep, 179 cm tall.

**Rules (translated from the Japanese flyer and instruction card MF-3500):**
- **Pitcher**: the motor-driven disc at upper left is the pitcher. A ball entering it starts the pitch and is thrown straight at home plate; the player times a flipper to hit it back. Aiming right is the intended play.
- **Home run**: when the ball leaves the pitcher, the Home Run lamp at the far right lights for about 3 seconds. A hit into the right-side home run lane in that window is a home run: bonus is collected (or Special if all letters are lit), and the ball returns to the starting point (shooter lane) instead of draining. A Special won by home run adds no score.
- **Bonus**: 10,000–80,000 on the inserts around the diamond, advanced by the gate in the upper playfield. Any 5 of the 8 S-O-U-T-H-P-A-W letters lit → Double Bonus (20,000–160,000), and the centre button also advances bonus. Collected on home run or drain.
- **Extra ball**: any 5 letters lit lights Extra Ball Chance; pass up through the upper-right gate from below to earn it.
- **Special**: all 8 letters lit → Special alternates left/right lanes; ball through the lit lane, or a home run, = 1 free play.
- **Your Number (match)**: while the Your Number lamp flashes, the yellow button changes the last digit of the score. At game end, if it matches the playfield digit, 1 credit. No press = no chance; 0 never matches. Likely reading: normal scoring never touches the units digit, so it is a dedicated player-chosen digit (confirm).
- **Operator**: replay score 350,000–950,000; 1–13 free plays per replay.

**Parts catalog highlights:** two round pop bumpers (red and blue heads); 3,000 yellow plastic targets; rollover buttons; "Spinner Assy" = motor (100 V, 300–360 rpm) + cam belt + spin plate, with separate 50 Hz and 60 Hz spin plates (likely to keep the same disc speed on either mains frequency); "Ball Throw Assy" with a 24 V solenoid; "Wiggler Hole Assy" with its own coil (probably the 1,000 kickout at right); out-hole kicker; L.E.D. (probably the playfield match digit); flippers left/right.

**VPX plan for the pitcher:** a rotating primitive carrying the disc art (RotZ from a frame timer), a hidden kicker where the ball is captured, and a kick along the chute toward the flippers with small random tolerance; on kick, light Home Run for ~3 s; the home run lane trigger checks that window. Flipper settings: start from the late-70s column above and tune by feel — Japanese Sega flippers of the period may differ.

**To confirm from photos, gameplay video or an owner before building those parts:**
1. Exact playfield size (use the flipper scale trick if unknown).
2. How the ball enters the pitcher and where the chute aims; disc rotation speed.
3. Which switch lights each S-O-U-T-H-P-A-W letter.
4. Where the home run lane delivers the ball (shooter lane?).
5. Balls per game and each switch's score value ("WHEN LIT" pops and lanes).
6. Sound hardware (chimes vs electronic).

Other Sega Japan solid-state games PinMAME lists without a driver (candidates for later, all fully scripted): Rodeo, Temptation (1976); Big Together, Nostalgia, Woman-Lib, Sky Lover, Mikoshi, Millionaire, Space Shuttle (1977); Big Kick (also has a spinning disc), Miss Nessie, Knockout Blow, Monte Rosa, Cha-Cha-Cha (1978); Adventure, Rodeo 4-player (1979). Research sources: pinballnews.com's Japanese pinball section, Sega Retro, IPDB, Pinside.

## What current community releases do (nine tables read, Dec 2026)

Read from the .vpx files themselves (script, object list, table settings), not rendered: JP Salas v7 — Roman Victory (Taito 1978), Shock (Taito 1979), Star Ship (Bally 1976); RobbyKingPin VR-Hybrids — World Poker Tour, Hurricane, 24; VPW — No Good Gofers, Genesis (both full VLM), The Shadow (older mod, baked ON/OFF textures). Use these as the reference for "what a finished release looks like". Script techniques are fair to reuse with credit; rooms, textures and models belong to their authors and need permission.

**Three routes to the look — pick one per table, on purpose.**
- **Fully dynamic (JP Salas):** ~10 MB table, 4–5 MB of textures, 87–144 VPX lights, no bakes. Right for a quick build or the pre-bake state of a table.
- **GI-state texture sets (RobbyKingPin):** plastics, blades, wires, ramps and ball guides baked in Blender as `…GIOn` / `…GIOff` (plus `…GITop` / `…GIBottom` when there are two GI strings), swapped by GI level in the GI callback; playfield shadow flashers (`PFShadowGIBottom`, `PFShadowGIOff`) cross-fade with `opacity = level * 60`. No VLM toolchain needed.
- **Full VLM (VPW):** 4–5 nest maps at 8k (EXR for light maps), every VPX light hidden.

**VLM practices seen in Gofers and Genesis — apply on every bake.**
- **Split only the bulbs that matter.** Gofers splits nine GI bulbs (`gi001`–`gi009`, the sling/flipper area) and enables raytraced ball shadows on exactly those; the rest of GI is grouped per string (`LM_GIL`, `LM_GIR`, `LM_GIS`). Genesis splits bumper bulbs (`gi1`–`gi4`) and sling bulbs, which also buys a separate "Bumper Lamps Color" option.
- **Bake flippers twice.** `BP_LeftFlipper` (rest) and `BP_LeftFlipperUp` (raised); `LeftFlipper_Animate` sets `RotZ` on both and shows whichever is nearer the current angle (swap at mid-travel).
- **Options that change difficulty bake both part sets** (Genesis outlane posts `…Cons` / `…Lib`) and toggle `.visible` on the baked parts and `.collidable` on the physics parts together.
- **Drop target shadows** are their own collection (`DTShadows`), shown or hidden with the target state.

**Render probes (Table → Render Probes).**
- **Refraction probe per clear part or layer:** Genesis has `Refraction Low` / `Mid` / `Top` for layered plastics; Hurricane one per ramp; WPT one for the upper playfield. Any clear plastic ramp (Southpaw's Home Run ramp) wants one. Offer an F12 on/off for performance.
- **Two playfield reflection probes:** `Playfield Reflections` (roughness 0) and `Playfield Reflections Rough` (roughness 3), chosen in F12 (Clean / Rough), plus a scope option None / Static only / Dynamic that sets `ReflectionEnabled` on bake maps and light maps separately.

**JP Salas's dynamic GI recipe (no bake).** Three layers per area, all warm (255,169,87), fader Incandescent: a floor halo (height 1, range 90, intensity 20), a bulb at plastic height (height 55, range 75, intensity 5, reflection on ball), and wide washes (range 460, intensity 2, power 6), some placed outside the table edge as side fill. Raytraced ball shadows on only 6–7 GI lights (range 230). Table-level AO and SSR on, bloom 0.3.

**JP's 2026 EM physics (an alternative to nFozzy, not an add-on — never mix the two).** Flipper `EOSTorque` switched live in a 1 ms flipper timer: 0.2 while moving or released, 0.9 once held at `EndAngle`. Ball speed cap in the rolling timer: `maxvel = 100` at launch, set to 32 by a trigger once the ball is in play (their note: EM 20–35, SS 35–50), with `AngMomZ * 0.95` spin damping. Table: slope 5, elasticity falloff 0.1.

**No-ROM DOF — use two events per hit.**
- A **1xx mechanical event through `SoundFXDOF`** with its toy category, so the sample mutes when the cabinet has the real toy: `PlaySoundAt SoundFXDOF("fx_bumper", 105, DOFPulse, DOFContactors), Bumper1`. Categories: `DOFFlippers`, `DOFContactors`, `DOFTargets`, `DOFDropTargets`, `DOFChimes`, `DOFKnocker`.
- A **separate 2xx lighting event** on the next line (`DOF 207, DOFPulse`) so solenoids and the LED matrix map independently in the Config Tool.
- JP's ranges: 101/102 flippers (DOFOn/DOFOff), 103/104 slings, 105–107 bumpers, 108–112 targets, 113 drop reset, 114 ball release, 131/132 chimes, 300 knocker; 203–231 lighting per sling/bumper/target/lane, 230 strobe (with the knocker), 255 GI on/off, 256 drain, 260 ball launch, 200 start button lit.
- **Tilt safety:** on tilt send `DOF 101, DOFOff` and `DOF 102, DOFOff` so a flipper solenoid cannot stay latched.
- Keep one map across all of the user's no-ROM tables and check for collisions — Roman Victory uses 104 for both the right sling and ball release.
- ROM tables carry almost no script DOF (it comes from the ROM), so learn DOF from the no-ROM tables.

**Standard EM B2S calls** (what an existing directB2S expects): `Controller.B2SSetScorePlayer n, score` · `B2SSetCredits` · `B2SSetBallInPlay` · `B2SSetPlayerUp` · `B2SSetCanPlay` · `B2SSetTilt` · `B2SSetGameOver` · `B2SSetMatch` · `B2SSetShootAgain`, each inside `If B2SOn Then`.

**VR-Hybrid structure (see vpx-vr-injector for the tool).**
- Detect once: `If RenderingMode = 2 Or Table1.ShowFSS Or VRTest = 1`; `VRTest` is a script constant that forces the room on for desktop testing.
- Three collections — `VRCabinet`, `VRMinimalRoom`, `VRMegaRoom` — shown or hidden by an F12 "VR Room" option. Mixed Reality is one huge flat-shaded primitive (`Room360`, 40,000 units) with both rooms hidden.
- Grounding details: a four-vertex ground-shadow plane under the cabinet (`VR_GroundShadowCaster`), black blocker primitives behind the backbox and coin door, an 8k equirectangular sky sphere for a mega room.
- Cabinet parts move from the key events: flipper buttons ±5–6 on X, start button 4 on Y, plunger following `Plunger.Position`.
- Desktop extras RobbyKingPin offers: cabinet rails mode, the VR backglass shown in desktop so it reflects in the playfield, insert and flasher reflections on the side blades (`SidewallLights`, `SidewallFlashers` collections).

**Script housekeeping worth copying.** `SetLocale 1033` at the top; a `FrameTimer` that only does ball shadows, ball brightness and rolling sounds, with everything positional in `_Animate` subs (26–34 of them in the VPW tables); F12 sliders for slope, flipper strength and the three volumes; images as WebP.

## Video index

How To VPX (Sixtoe): 1 Straight playfield images `BUmaVN_sHTo` · 2 Blueprints `O1k72s2rpLk` · 3 Project setup `h4vahGLRpig` · 4 Walls `UksreKyS8PI` · 5 Orbit & wood walls `hcUHN8hODs0` · 6 Ramps `AiZDQDufdkg` · 7 Ramp adjusting `8z5i5zOIvmQ` · 8 Ramp interfaces `HwSNHlJiBLM` · 9 Blender physical ramps `dDeijzNhvjY` · 10 Rubbers `l8aWjNcCd_s` · 11 Pops, rollovers, gates, targets `0MIUkxGYb8c` · 12 Playfield mesh & holes `66DA-u6I0lU` · 13 Subways `tf2QovsDxdc` · 14 Switches `tiTLBA6YqrQ` · 15 Inserts & insert flashers `e2FWG1CxIo4` · 16 GI `VdQR6L5yi-0` · 17 Solenoids & kickers `jNhpUP57-80` · 18 Above-table lights `MIvTfYfq8B0`

Physics (Bord): pt1 dampeners `AXX3aen06FM` · pt2 flippers `VSBFuK2RCPE` · pt3 other elements `JN8HEJapCvs`. Fleep: pt1 `rG35JVHxtx4` · pt2 `dk110pWMxGo` · pt3 `ESXWGJZY_EI`.

Blender Toolkit (Benji/Apophis): install `0lR6SP51jlQ` · Parts Library install `R-HKy-5AqCQ` · 1 Intro `S7aZoYt-QVw` · 2 Getting started `zyXJL7EeNMs` · 2B Exploring lightmaps `sPDLeDcemM8`. VLM in VPX (Apophis): 1 Intro `45F2hbyDfio` · 2 Inserts `QeQe7obyixI` · 3 GI `EdKjQlMApFE` · 4 Flashers `8pqaG_vlnzI` · 5 Movables intro `h0K7Dnf5XEI` · 6 Moving most things `gZPbptNMEgI` · 7 Targets `6uRUv3MwjBk` · 8 Room & ball brightness `JNdDTqLBlEg`. Demos: VLM table upgrade (old EM, no script changes) `JrguNbF8OcU` · VLM playfield light maps `20o3ZZwu6WI` · Physics update `Ksac0babeuI`. Blender how-tos (Bord/Apophis): playfield mesh with detailed holes `khq5elVVmw4` · kicker holes `Zzg89u8j0zA` · rendered shadows `rYI-gI7-RyE` · plastics `LmetsxBcxqo`. Every video on the VPW channel except a 14-second Fish Tales teaser is digested here.

**Visual Pinball Creation and Design** (Scott Wickberg, original-table design; older VP9/VPX-era videos but the process is the point): 1 Layers `L1_gxkBp_cg` · 2 Dimensions & where to start `sk7oyKYaZ3Y` · 3 Playfield items `UCXx-PMkNT0` · 4 Media elements & collections `3fBwahtOJlE` · 5 Crafting your rule set `Q76uTX7o_AA` · 6 Designing your playfield `E7j9WJq_jaU` · 7 Coding a multiball `LfPY5UvuBU0` · 8 Player-specific mystery `ccNBJ-MXZ5w` · 9 PinUP video backglass `-G6Di7B-urg` · 10 VPX debugger `KG9V-UoLwvI` · 11 Found 3D items into VPX `q3-hAOByOUk` · 12 Texturing complex 3D items `38Yv5iGlYBM` · Orbital framework intro `vr4_VNxE_Zs` · 3D quickie (silent) `KZpMWYIPP0A` · Orbital presentation `oCwLM5xUeeo` (no transcript available).

All are at youtube.com/watch?v=<id>. Auto-captions can be read through the browser by playing the video a few seconds, then opening "Show transcript".

**How To VPX 8–14 watched as video**: 8 Ramp Interfaces · 10 VPX Rubbers · 11 Pop/Rollover/Gate/Target Placement · 12 Playfield Mesh & Cutting Holes · 13 Subways · 14 Switches / Preparing for PinMAME (9 was already watched with the Blender batch). Throughout these, photographs of the real machine stay open beside VPX, and subways are built against the **underside** mechanism drawing — the top-side blueprint does not show them.

**How To VPX 1–7 watched as video** (the user supplied the mp4s): 1 Straight Playfield Images · 2 Making Playfield Blueprints · 3 Setting Up VPX For A Project · 4 Making VPX Walls · 5 Orbit and Wooden Walls · 6 Making Ramps · 7 VPX Ramp Adjusting. Demo table throughout is Tales from the Crypt (Data East).

**"Let's make a Vpin Table" (a separate series, several years old, VPX 10.8 beta 5 era) watched as video:** Ep 2 Setting up a wide body · Ep 3 Drain guides from Fusion 360 to VPX · Ep 4 Apron, launch and drain lanes · Ep 5 Collections and managers · Ep 6 pt 1–2 VR Room. It builds an **original** widebody from a blank table, and leans on CAD where VPW uses walls and Blender. The user's standing instruction: **where this series and VPW disagree, VPW is the final source of truth.** Only what survives that test is folded in above. Its Ep 6 is VR-room authoring (building the room inside the table), which overlaps the user's separate `vpx-vr-injector` skill rather than this one — it is deliberately not summarised here.

**Also watched as video:** *Create 3D with Claude AI with Blender MCP* (26 min, the BlenderMCP setup above) · *Visual Pinball Design Part 11* (Wickberg, found 3D items — the Sketchfab → Wings3D → UVMapper → paint pipeline above, demoed on a Fleetwood Bounder RV) · *How to create realistic looking ramps in VPX style* (44 min, the wire-ramp method above).

**Series status:** the VPW channel's VLM material is now fully watched as video — Blender Toolkit 1/2/2B, all eight *VLM in VPX* episodes, both demos, and the Blender how-tos. Nothing in the VLM pipeline rests on captions any more.

**Watched as video files, not captions** (the user supplied the mp4s; frames sampled with ffmpeg and read directly, which is where every "read off the video" value above comes from): Blender Toolkit 1 Intro · 2 Getting Started · 2B Exploring Lightmaps · Plastics in Blender · **How To VPX 9 Blender Physical Ramps** · **How To VPX 16 General Illumination** · **How To VPX 18 Above Table Lights** · **Kicker Holes in Blender** · **Playfield Mesh in Blender** · **VLM Playfield Lightmaps Demo** · **VLM in VPX 1 Intro · 2 Insert Lamps · 3 GI Lamps · 4 Flashers · 5 Movables Intro · 6 Moving Most Things · 7 Moving Targets · 8 Room & Ball Brightness** · **VLM Table Upgrade Demo** (58 min, Atlantis — Gottlieb 1975, the EM upgrade closest to Adventure). Demo tables across the series are Godzilla (Stern), Haunted House (Gottlieb), Break Shot, Fathom (Bally) and Atlantis. If a value in this skill disagrees with a caption, the footage wins.

**The set is complete.** With **15 Insert Lights** and **17 Solenoids & Kickers**, all eighteen "How To VPX" episodes have now been watched as video, as have the Blender Toolkit series, all eight "VLM in VPX" episodes, both VLM demos, the Blender how-tos, the realistic-ramps video and Wickberg 11. Nothing in this skill's VPX or VLM pipeline rests on captions any more.