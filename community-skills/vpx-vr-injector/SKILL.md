---
name: "vpx-vr-injector"
description: "Use when helping the user turn a Visual Pinball X table into a VR table — with Nesta78's VPX VR Injector or by hand with the community templates: cabinet packs, room styles, Hybrid mode, artwork, DMD/DigitGrid, blockers, LUTs, VR Cleanup, VRPreview switch, troubleshooting."
---

# VPX VR Injector: working reference

> Written by a community table builder for their own use with an AI assistant, and shared so it can help others. "The user" is the person the assistant works with. Table names such as Southpaw, Adventure and 2 in 1 are the author's own projects, kept as examples.

This reference comes from two sources. The first is the full v4.0 package the user supplied (VpxVRInjector.zip, build dated 2026-11-06), including its bundled Python sources (`_internal/vpx_vr_injector.py`, `room_variants.py`, `texture_editor.py`, `onboarding.py`, `i18n.py`), pack manifests and assets. The second is the official wiki at github.com/Nesta78/VPX-VR-INJECTOR/wiki, which documents v3.9. Where they differ, the v4.0 package wins. The main addition in v4.0 is the **Game Plan** cabinet pack.

The author is Nesta78. The VR room resources are by Sixtoe & Dardog, and the Rawd poster is by JoePicasso. The app is bilingual (French source, English UI available).

## What it does

The Injector takes a normal desktop/cabinet `.vpx` and writes a **new** `.vpx` with a VR cabinet and room added. The source file is never modified. It does this by:

- appending pack primitives (cabinet, backbox, backglass, legs, rails, buttons, plunger, room walls/floor/roof) and their textures as new GameItems and Images;
- adding a `DMD` flasher anchored to the backbox;
- appending a VBScript block to the end of the table script (details under "What changes in the script");
- adding its own materials, within VPX's 255-material ceiling;
- recalculating the file MAC so the VPX Editor does not report the file as corrupt.

There is no paid AI API and no Python needed. It runs on Windows 10/11 as a standalone EXE.

## Install and update

- Extract the release ZIP to a **writable** folder and run `VpxVRInjector.exe`. The folder holds `packs\`, `assets\`, `presets\`, `qml\` and `_internal\`.
- Some antivirus tools flag it (PyInstaller packaging plus the updater). Restore it via Windows Security > Virus & threat protection > Protection history > Restore / Allow, but only for a copy from the official GitHub release.
- Help > **Check for updates** uses `VpxVRInjectorUpdater.exe`. It downloads from GitHub Releases, checks SHA-256, replaces only app files, keeps user data, rolls back on failure and restarts the app.

## Interface map

- **Pages:** Table & Setup, Artwork, Activity (the log).
- **Tools:** Preview 3D, VR Cleanup, Inject VR.
- **Settings:**
  - VPS integration, with two separate toggles: check for an existing VR release, and suggest a Cabinet Pack.
  - Automatic launch after injection.
  - Language (English/French), Light/Dark theme, text size 85–160%.
  - Help & onboarding: Quick Tour, Complete Tutorial, reset first-launch.
- **Table & Setup panels:**
  - VPX TABLE (drop zone).
  - OPTIONS: ⚡ Auto dimensions, 💾 Save original, 📺 Copy DirectB2S when needed, 🌐 360° Mixed Reality Sphere.
  - INJECTION MODE: VR only / Hybrid.
  - CABINET PACK and ROOM STYLE.
  - GENERIC (SIZE: Width/Length; POSITION: X/Y/Z Offset).
  - DMD CUSTOM.
  - BUTTONS CUSTOM.
  - IMAGE PRESETS.
  - CABINET EXPLODED VIEW (click a zone to edit its texture).

## Recommended workflow

1. Drop or browse the source `.vpx`. The app analyzes it: playfield size, embedded images, DMD type, existing VR objects, likely rails/lockbars, VPS match.
   - If it finds existing VR objects or rails, one warning offers to open **VR Cleanup**. This is not blocking.
   - If VPS already lists a dedicated VR release, it offers **Open VR release** or **Continue with Injector**.
2. Pick the **Cabinet Pack**. The **?** button shows the template. **Use recommendation** applies the VPS suggestion, which is based on manufacturer and year and is never forced.
3. Pick the **injection mode** (VR only or Hybrid) and the **Room Style(s)**.
4. Leave **Auto dimensions** on. Touch Generic only if the cabinet looks wrong in Preview 3D.
5. Leave **DMD Custom** at 0 unless the DMD is visibly off.
6. Set the button color if wanted. The default is red.
7. Customize artwork: exploded view, Texture Editor, libraries, extracted images, AI Studio.
8. Check **Preview 3D**. Its lighting is simplified, so judge geometry and UVs only.
9. Review **VR Cleanup**.
10. Optional: **Mixed Reality** sphere.
11. **🚀 Inject VR**, then choose the output name in the "Save VR table" dialog. The convention is `TableName_VR.vpx`.
12. Optional auto-launch: Settings > Automatic launch after injection. Pick the VPX exe. Blank arguments mean `-play {table}`, where `{table}` is replaced by the generated path.
13. **Test in VPX.** For Hybrid, test both 2D and VR.

## Cabinet Packs (v4.0: 11)

| Pack | Notes |
|---|---|
| Bally | Bally pre-WPC solid-state cabinet. Applies a built-in −8 X centering correction that is not shown in the X Offset field. |
| Data East | Speaker-grill slot. |
| Game Plan | **New in 4.0.** A wide, octagonal Game Plan cocktail cabinet with no backbox. Backbox/Backglass/Cabinet/Blades slots are hidden, and a Coin Door slot is shown. It converts the table's score lights listed in `Digits(...) = Array(...)` into VR flasher segments (`VRSeg_<light>`). It keeps the source camera, and in Hybrid its default room is Standard. |
| Old School | Late-70s style cabinet with a flat backbox and white trim, a good fit for EM and early SS. Width/Length are **proportional** here: +10 ≈ 110%, +50 ≈ 150%, +100 ≈ 200%. It has a Coin Door slot and no Blades slot. |
| Sega Large Screen | Sega cabinet with a large-screen backbox. |
| Showcase | Speaker slot. |
| Stern | Speaker slot. |
| Stern Spike | Includes its own DMD texture and lockbar. |
| WPC Williams | |
| WPC95 Bally | |
| WPC95 Williams | Extra logo slot. |

For the user's EM tables (Gottlieb 1968/1976, Sega 1979), start with **Old School**. The "📋 Example values" button loads Generic values based on a Gottlieb EM (Bowl).

## Room styles and modes

- **Standard:** four planes: VR_Floor, VR_Roof, VR_Wall_Left, VR_Wall_Right. All four textures are editable, and a built-in texture library is available.
- **Deluxe:** a full 3D apartment (VR_ApartmentWalls, Furniture1/2). Its UV-mapped textures are **locked**. Only **Poster 1** and **Poster 2** can be edited, with a built-in poster library. It auto-grounds the cabinet feet to its floor.
- **Ultra Minimal:** cabinet only. No room geometry is injected, so the void is black.
- **VR only** (classic): a VR-only table. It **clears the table's desktop backdrop image (DT Image)**, so do not use the output as a desktop table.
- **Hybrid (EXPERIMENTAL):**
  - One file works in both 2D and VR. Outside VR, the source table looks and behaves exactly as before and every injected object is hidden.
  - When VPX reports `RenderingMode = 2` (VR), the VR cabinet and room appear and VR Cleanup hides apply.
  - You can include several rooms. The F12 option **"VRI VR Room"** switches between them. Deluxe is the default when it is included.
  - **With only one room ticked, the room comes out black in VR.** This is an injector bug, first seen on Adventure Hybrid2 in Nov 2026. See "Black VR room in a one-room Hybrid table" below.
  - A **CUSTOMIZE** selector (Cabinet / Standard / Deluxe) keeps separate artwork per context. Unchecking a room keeps its artwork in the preset.
  - The desktop backdrop is kept.
  - Always keep the source file and test the output in both modes.
- **360° Mixed Reality Sphere:** a chroma-key sphere in Green, Magenta, White or Black. In VR-only mode it adds an F12 option **"VR Environment"** (VR Room / Mixed Reality). In Hybrid, Mixed Reality becomes one more choice in the room menu. The cabinet stays visible.

## Dimensions, DMD, buttons, plunger

- **Auto dimensions:** scales the pack from the target playfield's width (LEFT/RIGHT) and length (BOTM) against the pack's reference playfield. The reference is 952 × 2162 for most packs, 952 × 1974 for Old School and 1250 × 1800 for Game Plan.
- **Generic:** correction layered on top.
  - Width / Length (+ = wider/longer).
  - X Offset (+ = right). X is centered, so 0 stays centered when Width changes.
  - Y Offset (+ = up).
  - Z Offset (+ = toward the player).
  - **Reset to 0** clears them.
- **Generic presets (`.vrippreset`):** store Width, Length, X, Y, Z and the five DMD values, with an optional author and description. They support Import/Export for sharing. Built-in presets cannot be deleted. Older presets load missing DMD values as 0.
- **DMD Custom:** DMD X, Y, Depth, Width, Height. These are applied after automatic placement; the DMD already follows the final backbox transform. Use them only for small fixes, and never move cabinet geometry to fix a DMD.
- **Buttons:** one color for both flipper buttons. In the generated table the button centers move with the flipper keys (left +10, right −10 in X) while the rings stay fixed.
- **Progressive plunger:** `PinCab_Shooter` pulls back while the plunger key is held (up to 100 units) and snaps back on release. A private per-frame VRI Timer drives it; the injector clones a source Timer or builds a minimal one.

## DigitGrid / Flasher DMDs and score displays

- Tables that draw scores with flashers (`DigitGrid`, `digit001`…) instead of a VPinMAME DMD are detected.
  - **VR only:** the digit flashers are moved onto the VR DMD area. "Non-standard DMD detected" means a small manual nudge in the VPX Editor may still be needed.
  - **Hybrid:** the originals stay at their 2D positions. VR copies are added, and a `VRI_SyncHybridDigitGrid` sub mirrors the originals' state while VPX is in VR.
- **EM / backglass-score tables:** the score lives in the directB2S. The `.directb2s` must sit next to the generated table with **exactly the same base name** (`MyTable_VR.vpx` + `MyTable_VR.directb2s`). The **Copy DirectB2S when needed** option does this automatically when analysis says the backglass carries the score/DMD. Otherwise copy and rename it by hand. This ties into the user's B2S Designer backglasses.

## Artwork

- **Slots appear only if the pack/room uses them:** Cabinet, Backbox, Backglass, Blades, Speaker/Grills, Coin Door (Old School and Game Plan), Logo (WPC95 Williams), walls/floor/roof (Standard), and Poster 1/2 (Deluxe).
- **Sources:** pack default, built-in texture/poster library, images extracted from the source `.vpx` (ranked as likely backglass, cabinet, side/blades, speaker, apron/cards, backbox), external files, clipboard paste, AI.
- **Image presets** save the slot assignments. "Default" (stored as `presets\Défaut.json`) is the built-in one.
- **Texture Editor:**
  - Layers: add, reorder (drag), duplicate, eye toggle, delete.
  - Move, resize (separate W/H), rotate, opacity.
  - **↔ Mirror** and **✂ Crop** (Enter applies, Esc cancels).
  - Arrows nudge 1 px; Shift+Arrows nudge 10 px. Mouse wheel zooms.
  - **⇋ Duplicate to opposite side** makes a symmetric copy, which suits cabinet sides.
  - **📥 Import base template** loads the pack default.
  - **🎭 Import default mask** loads the slot's `*_Empty` PNG as the top layer, with art underneath. The mask is transparent where art shows and opaque over hardware and cutouts (coin door, start button, legs). Use it whenever art does not fit the cutouts.
  - **✓ Apply** flattens the visible layers into the slot texture.
- **AI Artwork Assistant / Studio:**
  - Pick Gemini or ChatGPT. Select reference images (extracted or external), a target slot and optional extra instructions, then edit the generated prompt.
  - The app copies the prompt, opens the AI site, and opens a folder with the references plus the slot's **green mask** (`assets\gemini_masks\Green_Mask_<Pack>_<Slot>.jpg`; green = the area art may fill).
  - You paste and drag manually, download the full-resolution result, and use **📥 Import generated HD image** to bring it back.
  - The **Studio** does several slots in **one** AI conversation for a consistent style: references and template first, then just the next template each time.
  - "Generic artwork" asks for a free 16:9, 9:16 or 1:1 image with no mask.
  - Deluxe's locked UV maps are never offered as targets.

### Texture sizes (for art prepared outside the app)

| Item | Size (px) |
|---|---|
| Cabinet (all packs except Old School) | 2048×2048, one UV sheet: left side, right side and front panel (coin door/start cutouts) |
| Backbox | 2048×4096 (Old School 1024×1024) |
| Blades | 2048×2048 |
| Speaker/Grill | 1024×1024 (Bally grill 1024×1536) |
| Coin Door | 1024×1024 |
| Floor / Walls | 2000×2000 |
| Roof | 1000×1000 |
| Poster 1 | 1800×2557 |
| Poster 2 | 1200×1600 |

**Backglass** sizes differ by pack:

| Pack | Backglass (px) |
|---|---|
| Bally | 1920×1602 |
| Data East | 2048×1722 |
| Old School | 2560×2048 |
| Sega Large Screen | 1972×1475 |
| Showcase | 2049×1503 |
| Stern | 2500×1838 |
| Stern Spike | 1824×1110 |
| WPC95 (Bally and Williams) | 2560×1766 |
| WPC Williams | 2800×1468 |

The Old School cabinet sheet is 1024×1024. The Game Plan playfield texture is 2848×4096.

## VR Cleanup

- VR Cleanup lists source objects (name, type, current state) with a search box.
- **Suggestions:** names containing Rail/Rails/SideRail/Lockbar/Lock Bar/Lockdownbar/Lockdown Bar, plus long, thin Primitive/Ramp/Flasher objects near the cabinet sides.
- Use **Select suggestions**, Clear all and **Hide in VR**. Nothing is hidden automatically. Types without a safe Visible switch show "Not editable".
- Hidden objects are re-hidden after every F12 `*_OptionEvent` (`VRI_ApplyCleanupVisibility`), so table options cannot bring them back. In Hybrid this happens only in VR.

## What changes in the script (for debugging)

- A block starting `'=== VR Room (injecté par VPX VR Injector) ===` is appended. `Sub SetupRoom_VR()` shows the injected objects and assigns materials.
- `SetupRoom_VR  '=== VR Room ===` is inserted at the end of `Table1_Init` (or any `*_Init`). If there is none, it goes into a sub containing vpminit, Controller.Run, LoadEM and similar calls.
- `*_KeyDown` / `*_KeyUp` get one-line hooks for PlungerKey and the flipper keys (`VRI_PlungerDown`, `VRI_LeftButtonDown`, and so on).
- `*_OptionEvent` gets the MR/Hybrid options and the cleanup lock. If the table has no `*_OptionEvent`, one is created.
- The injector does not touch `cGameName`, ROM lines or DOF calls.
- **Name collisions:** if the source already has an object or image with a pack name (case-insensitive), the injected copy is renamed `VRI_<name>` (then `_2`, `_3`…). The DMD becomes `VRI_DMD` in Hybrid.
- **Re-injecting an already-injected table is a bad idea.** If the script already contains `Sub SetupRoom_VR`, the script patch is skipped entirely. Old VRI room and cabinet primitives are only made invisible, not removed. Always inject from the clean, non-VR original.
- **Materials:** VPX allows at most 255. A table near that limit may not get all VR materials, and the log shows "Matériaux VR injectés: n (… total x/255)". The objects then fall back to existing table materials.

## Troubleshooting

| Problem | Fix |
|---|---|
| Old VR geometry overlaps the new cabinet | Use a non-VR source, or hide the old pieces in VR Cleanup. |
| Rails/lockbar float in the room | VR Cleanup. |
| DMD slightly off | DMD Custom, small values. |
| Cabinet size wrong | Check the pack, Auto dimensions on, Reset Generic to 0, then small corrections. Old School is proportional, so use small numbers. |
| AI art ignores cutouts | Use the slot's `*_Empty` mask and green mask. |
| EM score/backglass missing | `.directb2s` with the same base name as the `_VR.vpx`. |
| Digit scores misplaced | Nudge the `digit*` / `DigitGrid` flashers in the VPX Editor. |
| Hybrid table: floor, walls and roof black in VR, cabinet fine | One-room Hybrid bug: the "VRI VR Room" option has min = max. See the next section. |
| VPS unavailable | Optional; injection still works offline (local cache). |
| Update fails, "folder not writable" | Move the app out of Program Files. |
| Anything odd | Read the **Activity** log. It lists collisions (↪), material counts, DigitGrid handling, MAC status and stream counts. |

## Black VR room in a one-room Hybrid table (known injector bug)

This was seen on Adventure (Sega 1979) Hybrid2, which was made in Hybrid mode with only the Standard room. A VR tester on VPX 10.8 saw completely black surroundings, though the cabinet showed. The fix below cured it, confirmed by the tester, and shipped as Adventure VR v1.1 on 30 Nov 2026.

**How to spot it.** Look in the table's `*_OptionEvent`:
```vbscript
VRI_HybridRoomChoice = adventure.Option("VRI VR Room", 1, 1, 1, 1, 0, Array("Standard"))
```
- The 2nd and 3rd arguments (min and max) are equal.
- In `VRI_ApplyHybridEnvironment`, floor, roof and walls are only shown inside `Select Case VRI_HybridRoomChoice` / `Case 1`.

**Why it breaks.** VPX's `Table.Option` requires `minValue < maxValue`. It also needs step > 0 and min ≤ default ≤ max. This is checked in VPX's source (`PinTable::get_Option`, src/parts/pintable.cpp):
- **VPX 10.8.0 / 10.8.1:** an invalid option returns `S_FALSE` with no value and is not registered. It never returns 1, never appears in F12, and raises no error, so it fails silently.
- **Newer builds:** `E_FAIL`. That becomes a script error in `*_OptionEvent` for every player, desktop included.

What happens at startup:
1. `SetupRoom_VR` at the end of `*_Init` shows the room, because the global default is `VRI_HybridRoomChoice = 1`.
2. VPX then fires `*_OptionEvent(0)`. The option returns something other than 1, and `VRI_ApplyHybridEnvironment` hides floor, roof and walls.
3. The VRI plunger timer re-applies that on its first ticks, so the room stays hidden.

**Fix.** This is a script-only change; make it on a copy.
1. In `VRI_ApplyHybridEnvironment`, replace the whole `Select Case VRI_HybridRoomChoice … End Select` block with:
```vbscript
    VR_Floor.Visible = 1
    VR_Roof.Visible = 1
    VR_Wall_Left.Visible = 1
    VR_Wall_Right.Visible = 1
```
   - It sits after `If RenderingMode <> 2 Then Exit Sub`, so it still runs only in VR.
   - Use the table's real object names; a name collision may have made them `VRI_VR_Floor` and so on.
2. Comment out the `"VRI VR Room"` Option line in `*_OptionEvent` and add a one-line note on why. Leave the `Dim VRI_HybridRoomChoice` and `= 1` lines.
3. Check the result:
   - Diff the script: only those two places should change.
   - Run a block-balance check and make sure the MAC is recomputed.
   - Load the table in desktop mode to confirm there is no script error.
   - VR itself needs the user or their tester with a headset.

**This applies only to one-room tables.** With two or more rooms (Standard + Deluxe, or + Mixed Reality), min < max and the option works, so leave it alone.

General rule for any table option: never write `Table.Option` with a single choice. If there is nothing to choose, hard-code the value.

## Building a VR room by hand — the route the Injector automates

Before the Injector existed, a VR table was assembled by importing the community room and cabinet assets into the table and placing them yourself. The "Let's make a Vpin Table" series (episode 6, parts 1–2) works through that route from a blank widebody, and it is worth knowing because **the Injector's packs are built from the same Sixtoe & Dardog resources** credited at the top of this file. Understanding the manual route explains what the Injector is doing and gives a fallback when its packs do not cover a case.

**The building blocks** ship as separate asset folders, and the names tell you the structure:

| Folder | What it holds |
|---|---|
| `VR_Cabinet` | cabinet body, legs, rails, lockbar, buttons, plunger |
| `VR_Backbox` | backbox shell and backglass surface |
| `VR_B&B_Room` | a furnished "bar and basement" style room |
| `VR_Min_Room` | a minimal room — walls, floor, roof only |

Each is primitives plus textures, imported through the Image Manager and placed as ordinary VPX objects. The room ends up as geometry inside the table rather than something layered on afterwards: walls, floor, roof, then set dressing — a lamp, a side table, boxes, a neon sign, even another pinball machine in the corner.

**Order that works:** cabinet first (it anchors everything), then the **backbox as its own placement step** above the playfield top, then the room shell around both, then dressing. Getting the cabinet right first means the room can be sized to it rather than the reverse.

**Prepare for VR while building, not after.** Put the VR cabinet and room pieces in a **`VR_Cab` collection** from the start. The collection is what lets the script show and hide the whole set on `RenderingMode = 2`, exactly as the Injector's Hybrid mode does, and retrofitting it onto a finished table is tedious. The companion desktop collection is `ShadowDT`. Both belong in the collection list of any table the user builds from scratch that might ever go to VR — that note also lives in the `vpx-table-builder` skill.

**Which route to take.** For an existing table, the Injector wins on every count: non-destructive, consistent, handles DMD/DigitGrid detection, dimensions, artwork slots and Hybrid mode, and writes a new file rather than editing the source. Go manual only when authoring a table from scratch and wanting the room to be part of the design, or when a table needs room geometry no pack provides. The two are not exclusive — a hand-placed `VR_Cab` set is a perfectly good starting point that the Injector can still be pointed at later.

## The `PinCab_*` naming convention

One naming scheme runs through every community VR resource, and recognising it saves a lot of guessing: `PinCab_Cabinet`, `PinCab_Backbox`, `PinCab_Backglass`, `PinCab_Rails`, `PinCab_Speaker`, `PinCab_Shooter`, `PinCab_Blades`, plus `VR_Floor`, `VR_Roof`, `VR_Wall_Left`, `VR_Wall_Right` for the room planes and `VR_Cab` for the collection holding the lot. The **PinCab Template Toolkit** (Mative / Rajo Joey, v2.2 on VPUniverse) ships the cabinet primitives and `PinCab_*` images with matching materials (`Metal_Black_Powdercoat`, `ColorMetal`, `Colour_Black`, `Metal_Shiny`). The Injector emits the same names, which is why a hand-built table and an injected one look alike in the element list — and why renaming these breaks scripts copied from any community source.

## Hand conversion with the Rajo Joey template (Loserman76 / Gottlieb EM)

A complete alternative to the Injector, documented by **Rajo Joey** (tutorial v1.5, March 2023) for the **Loserman76** Gottlieb EM tables, which are numerous and nearly identical in size. The kit (`! Template Gottlieb`) holds two template tables — standard backbox and **wedgehead** — plus `_VR_Materials.mat`, the `VR_Cab_UV_Map` / `VR_Back_UV_Map` artwork with PSDs, room wall/floor/roof textures, `VR_Roomenvironment.hdr`, a working clock, a flyer, a ball, 16 LUTs and two sounds. Budget ~15 minutes per table once practised. What the table gains: a lit room with clock and flyer, a cabinet, animated plunger/flipper/start/magnasave buttons, and LUT colour grading.

**The procedure**

1. **Import materials** — F4 Material Manager > Import `_VR_Materials.mat`.
2. **Import graphics** — F3 Image Manager > import every PNG (deselect the flyer if unwanted). To use custom cabinet art, select `Flyer1`, `VR_Back_UV_Map` or `VR_Cab_UV_Map` and press **Reimport From**.
3. **Import sounds** (optional) — F2 > `click.wav` and `gun.wav`, used by the LUT selector.
4. **Table settings** (optional) — User tab: tick **Night→Day cycle**, slider to 2. Lights tab: set Light Emission Color and choose **`VR_Roomenvironment`** as the environment image.
5. **Loserman-specific geometry fixes**, which bite every time:
   - **`Ramp19`** is wider than the cabinet and pokes through the walls in VR — set **Top Width and Bottom Width to 952** (the playfield width).
   - **`Wall78`** also protrudes. Select its two left-hand points (top-left and bottom-left; shift-click the second) and nudge them right with the arrow keys until they sit inside the cabinet. Timers sit over them and get selected instead — move the timers aside first.
6. **Open the template in the *same* editor** (File > Open, not a second VPX). The Window menu then switches between both tables; an asterisk marks unsaved changes.
7. **Copy the objects** — double-click the **VR Room and Cabinet** layer so everything selects, Edit > Copy, switch tables, Ctrl+V. Do not click in the editor window in between or the selection collapses.
8. **Collections** — with everything still selected, F8 > **Create from selection**, rename to **`ColRoomMinimal`**. Delete the old **`DesktopCrap`** collection. Repeat the copy for the four **VR Timer** objects. Then switch to **Backglass View**, copy the template's **`LUTBox`**, paste it into the target's backglass view, marquee-select everything there and create **`ColBackdrop`**.
9. **Add the rails and lockdown bar to `ColBackdrop`** — in Loserman tables these are usually **`Ramp3`, `Ramp4`, `Ramp17`**, sometimes `Ramp2`, `Ramp8`, `Ramp17`. They are not in the backglass view, so they are easy to miss, and they are exactly what pokes through a VR cabinet.
10. **Script** — open both script editors side by side and copy four blocks: the VRRoom block **before** `Sub Table1_Init`; the KeyDown block into `Table1_KeyDown`; the KeyUp block into `Table1_KeyUp`; everything from the last marker to the end appended to the end. Add `saveLUT` anywhere inside `Sub Table1_exit`.

**The one deletion people forget.** Remove this from `Table1_Init`, or the table errors on startup because the collection no longer exists:

> *It is the short block that hides every object in `DesktopCrap` when the table is not in desktop view. `ShowRoom` below does that job.*

**Rename the save file.** At the end of the script, `SaveLUT` and `LoadLUT` reference `UserDirectory & "TableLUT.txt"` in **three places**. Change all three to a name unique to that table, or every converted table fights over one file. If the file is missing the default LUT is **12** (VPW original 1on1).

## The community VR script patterns

These are the scripts the Injector reimplements; recognising them makes an injected table readable and lets a hand-built one be fixed.

**Three-way visibility dispatch** — the whole of the template's VR logic, run once before `Table1_Init`:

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

Note the third branch: in **cabinet** mode both sets are hidden. A table that shows VR furniture on a real pincab has lost that branch.

**Multi-room dispatch**, the richer pattern on bigger tables, driven by an integer `VRRoom` option:

```vb
' More than one VR room: 0 = off, 1 = cabinet only, 2 = cabinet with a room. The pictures decide how the room looks.
Sub ChooseRoom(room, theme) ' theme: the start of four picture names, for example "Cave" for CaveFloor, CaveRoof ...
    ShowGroup VR_Cab, (VRRoomOn And room > 0)
    ShowGroup VR_Room, (VRRoomOn And room = 2)
    If room <> 2 Then Exit Sub
    VR_Floor.Image = theme & "Floor"
    VR_Roof.Image = theme & "Roof"
    VR_Wall_Left.Image = theme & "WallL"
    VR_Wall_Right.Image = theme & "WallR"
End Sub
```

Two things worth lifting out. **A themed room is just four `.image` swaps** on the same four planes — no new geometry — which is how one table ships several rooms cheaply, and it is exactly what the Injector's Standard room does. And the **plunger timers are disabled when VR is off**, which is free performance on a desktop table.

**Button animation** is the same ±10 X nudge the Injector uses: `VR_CabFlipperLeft.X = VR_CabFlipperLeft.X + 10` on key down, reversed on key up.

## The VRPreview switch — standard on every VR table the user builds

The user works on VR rooms in the Live Table editor on a desktop screen, so **every table that has VR parts gets this switch without them asking**. It is on 2 in 1, Southpaw and Speed Car. Add it in the same build that adds the VR parts, whether they came from the Injector or were built by hand.

**Where and what.** Near the top of the script, right after the controller load and above `Const cGameName`, under its own comment:

```vb
' ---- VR preview (for working on the VR room in the Live Table editor) ----
' True shows the VR cabinet and room on a normal desktop screen, the same parts VR shows.
' Set it back to False before playing or releasing: False leaves desktop and cabinet play untouched.
Const VRPreview = False
```

**How it is wired.** One flag decides everything VR, and the switch feeds it:

```vb
VRRoomOn = (RenderingMode = 2) Or VRPreview
For Each o In VR_Cab : o.Visible = VRRoomOn : Next
```

- Every other VR test in the script reads that one flag (wheel or button animation, VR backglass, room sound, VR Cleanup hides), never `RenderingMode` again. In an Injector-made script, change each `RenderingMode = 2` / `RenderingMode <> 2` test in the VRI block to the flag.
- If a table already has such a switch under another name, keep its name; do not add a second one.
- Keep the exact text `Const VRPreview = False` out of comments and build notes, so a find and replace hits only the switch.

**Rules.**
- The release always ships with `False`. Check for it before every delivery.
- With `True`, anything VR-only also runs on the desktop (a looping room sound, for example). That is intended: it lets the user hear and see what VR does.
- Self-test copies that must show the VR parts set this switch to `True` (plus the table's B2S-off constant) instead of editing `RenderingMode`.
- Before delivering, run one copy with `True` in VPX on the user's PC and confirm the cabinet and room show with no script error; run the script harness with `False`. Say which of the two was run.
- Tell the user in the delivery note where the switch is. Add a line for builders to the table's rules/info text.

## LUT colour grading (16 presets)

The template ships a full LUT selector, cycled with the **left MagnaSave** key, wrapping 0→15→0. `click.wav` on each step, `gun.wav` at the end of the list. The property is `Table1.ColorGradeImage = "LUT" & LUTset`; `LUTBox` shows the name on the desktop and `VRLUTdesc` shows a `LUTcase<n>` image in VR. The set, in order:

0 Fleep Natural Dark 1 · 1 Fleep Natural Dark 2 · 2 Fleep Warm Dark · 3 Fleep Warm Bright · 4 Fleep Warm Vivid Soft · 5 Fleep Warm Vivid Hard · 6 Skitso Natural and Balanced · 7 Skitso Natural High Contrast · 8 3rdaxis Referenced THX Standard · 9 CalleV Punchy Brightness and Contrast · 10 HauntFreaks Desaturated · 11 Tomate washed out · **12 VPW original 1on1 (the default)** · 13 bassgeige · 14 blacklight · 15 B&W Comic Book

## Blockers — fixing a see-through DMD, backglass or lockbar

In VR the backbox DMD and backglass can read as translucent, and the gap under the lockbar shows the room through the cabinet. The fix is an **invisible occluder**, not an opaque panel.

Add a **Primitive** — the worked example is named `BackboxBlocker` — sized to cover the offending area and sitting just behind it, with:

- **Visible: unchecked**
- **Hide parts behind: ticked**
- Static Rendering ✓ · Reflection Enabled ✓
- Legacy/Sides 4 (a plain quad — no mesh import needed)
- no Material, no Image, Modulate Opacity 100

"Hide parts behind" writes depth without drawing colour, so the primitive occludes everything behind it while never being seen itself. That is why **Visible stays off** — ticking it defeats the purpose by putting a grey slab in the backbox. Place one behind the DMD, one behind the backglass and one under the lockbar as needed.

## MEGA rooms — bespoke environments

A "MEGA room" is a full custom environment modelled in **Blender** rather than assembled from pack planes — a themed interior with real geometry, furniture and a backdrop, UV-unwrapped and exported as primitives plus textures, then imported and wired to the same `VRRoom` dispatch above. It is the most work and the best-looking result, and it is the right route only when the table deserves a bespoke setting. The scripting is unchanged; only the geometry is richer.

## VPX 10.9 (beta) — VR was rewritten underneath all of this

10.9.0 Beta 2 (tag `v10.9.0-7328-01908a0fb`, 12 Dec 2026) is a **pre-release**, and its VR changes are not incremental. Everything above was written against 10.8 and still describes 10.8 correctly; this section says what is different when a table lands on 10.9.

**VR runs on OpenXR now, and the OpenVR implementation was removed.** Supported backends include Virtual Desktop, SteamVR and Meta Quest Link, on the BGFX renderer. Anything in a table or a setup that assumed OpenVR is gone, not deprecated.

What else changed for VR:

- **Cabinet scaling is derived from lockbar width**, and table files now store cabinet size data. That is the same job the Injector's Auto dimensions does from playfield width and length — expect the two to disagree on a 10.9 table until it is clear which wins.
- **Groups replace layers**, carrying visibility masks and a **"room" space reference for real-world anchoring**. The `VR_Cab` / `ColRoomMinimal` / `ColBackdrop` patterns above are collections, not layers, so they still work — but any instruction here that says "layer" needs reading as "group".
- **OpenXR controllers work as input**, including thumbstick nudge and plunger.
- **Passthrough mode** is supported, as is macOS VR through Metal, and the in-game UI works inside VR.
- **The "hacky external window capture" was removed**, replaced by plugin renderers via flashers. Any VR setup that leaned on capturing an external window — some backglass and DMD routes did — needs rebuilding on the plugin path.
- **Ball motion blur does not apply in VR** or with headtracking.
- In-game keys moved: **ESC exits the table directly**, F11 is framerate only, **F12 is the InGameUI**. The F12 options this skill refers to ("VRI VR Room", "VR Environment") are the same `Table.Option` mechanism in a new container, so the one-room min=max bug above still applies.

**The practical advice is the same as in `vpx-table-builder`: test on 10.9, keep releasing against 10.8.** For VR the case is stronger, because the three plugins the user's VR tables lean on are all flagged immature in the release's own words — the **B2S** renderer is "still incomplete" yet enabled by default as the backglass renderer, **PinUp Player** is a "preliminary port", and **DOF** is a "preliminary port". A VR table that depends on a directB2S for its EM score, or a PuP-Pack for its backglass, depends on exactly those parts.

**The Injector has not been tested against 10.9 here.** It writes 10.8-era objects, scripts and a recomputed MAC; nothing in the release says that breaks, and the release claims broad table compatibility, but no injected table has been confirmed on 10.9 in this skill. Treat a 10.9 VR result as unverified until the user or their tester reports one, and keep the 10.8 output as the release artefact.

## How I can help

- Give click-by-click steps using the exact labels above, and recommend a pack, mode and room for a given table.
- Inspect a `.vpx` in Python before or after injection. It is an OLE file, so use `olefile`, with `GameStg/GameItemN`, `GameStg/ImageN` and `GameStg/GameData`, where the script sits in the `CODE` record. Things to check:
  - inventory objects and spot rails, lockbars and existing VR pieces;
  - find name collisions and count materials;
  - detect DigitGrid or `Digits()=Array()` score lamps;
  - after injection, extract the script and confirm the `SetupRoom_VR` call and hooks.
- Prepare artwork at the exact slot sizes with PIL, using the pack's `*_Empty` and green masks from the user's Injector folder: mirrored side art, a backglass recropped to the pack ratio, posters.
- Rename or copy the directB2S to match the `_VR.vpx`, and keep DOF/B2S naming consistent.
- Before a Hybrid table is released, check its script for the one-room "VRI VR Room" bug (an Option whose min equals max) and fix it as described above.
- When the computer is linked, find the user's Injector folder and tables through the device tools. Work only on copies of their tables.