---
name: "b2s-backglass-designer"
description: "Use when helping the user light, animate, or finish a directB2S backglass in the B2S Backglass Designer for Visual Pinball X: illumination frames, snippets, Z-order masks, animations, ROM IDs, reels/LEDs, testing."
---

# B2S Backglass Designer: working reference

> Written by a community table builder for their own use with an AI assistant, and shared so it can help others. "The user" is the person the assistant works with. Table names such as Southpaw, Adventure and 2 in 1 are the author's own projects, kept as examples.

This reference comes from two sources. The first is Wildman's tutorial video (DB2S_Editor_tut_V1, about 50 minutes), which runs Designer **v1.2** and works on *Lord of the Rings (Stern 2003)* and *Embryon (Bally)*. The second is the Designer's built-in help and source code (github.com/vpinball/b2s-designer, **v2.2.0**, 2026) and the B2S Server source (github.com/vpinball/b2s-backglass).

The user has the Designer installed on their Windows computer. First check which version they run (**Help > About**), because v2.x fixed several v1.2 glitches and added some features. The version notes are marked **[v2.x]** below.

## How I can help

- Give click-by-click steps in the Designer, using the exact menu names below.
- Prepare image assets in Python/PIL: cut snippets, trim transparency, generate animation frame sets, check alignment, and compute pixel coordinates.
- Design animation step tables (On / Wait / Off / Wait) and the timing math.
- When the computer is linked and the user grants folder access, read the Designer's `Projects\<name>\` folder or a `.directb2s` file to audit lamps, IDs and animations.
- A `.directb2s` file is XML. Images are stored as base64, under `DirectB2SData > Illumination/Bulb` and `Animations/Animation/AnimationStep`. Edit it only on a copy, and re-import with **File > Import 'directB2S' backglass file**. Prefer making changes in the Designer.

## Window layout (v1.2)

- **Menus:** File, Edit, View, Image, Reels & LEDs, Illumination, Backglass, Window, Help.
- **Toolbar:** New, Open, Save, Undo, Redo, Zoom, an image-import icon, then three reel/LED icons (Show reel or LED frames, Add new reel or LED frame, Show reels or LEDs). Next come **Show illumination frames** (dashed box), **Add a new illumination frame**, the **Lamp filter** dropdown, two bulb toggles (**Show illumination** / **Show illumination with accurate intensity**) and **Current image** (Backglass or DMD).
- **Tool windows:** Illumination (toggle with F7), Reels & LEDs, Resources, History (undo).
- **Lamp filter** options: Off, On, Always on, Authentic, Fantasy, (without ID), (with name). Use it to cut clutter when many frames overlap.

## 1. Start a project

1. **File > New**, which opens the Settings dialog. Settings can be reopened later from **File > Settings**.
2. Fill in the fields:
   - **Project name**.
   - **Backglass (file) name**. The final `.directb2s` must match the `.vpx` table file name.
   - **Table type**: EM, SS, SS DMD or OR (Original).
   - **Number of players**.
   - **Dual backglass (contains Authentic and Fantasy)**: tick this to get two modes. Authentic is the plain, original-style glass. Fantasy is the one with the extra effects.
   - **Communication mode**: *VPinMAME ROM communication* for ROM tables. The alternative is B2S data via the table script, for EM and original tables.
   - **Destination type**: B2S.Server 'directB2S' backglass.
   - **'B2S DMD' location setting**: No B2S DMD / always on Backglass (second monitor) / only on DMD (third monitor) / on Backglass or DMD. Wildman always uses "only on DMD (third monitor)".
   - **Author** and **Artwork**.
3. **Image > Import images > Import backglass image…**. Use the pre-made dark (unlit) backglass. The same submenu has **Reload backglass image**, **Import illumination image…** and **Import DMD image…**. An illumination image is a whole lit version of the glass that frames cut from, but its edges are hard-cut, so the help recommends snippets instead.
4. **Image > Grill height > Set grill height**: drag the green line to where the grill (speaker or DMD area) starts. Two-screen users only see the part above it. There is also **Set 'mini grill' height**.
5. **Image > Brightness…**: darken the image so the lights pop and it looks like a real unlit glass. Wildman sets the slider to **about −45 to −46** (they used −50 before). Leave **"Do not change the brightness of the grill area"** ticked.
6. **Image > DMD area > Copy DMD image from backglass** and **Set default DMD location** handle the DMD area. **Image > Resize** (Ctrl+R) resizes the backglass.
7. Image size: the help suggests a background between 1024×768 and 1920×1080. Wildman's LOTR is 2498×2100. Bigger does not mean sharper. Keep it lean so the backglass doesn't drag down the cab.

## 2. Illumination frames (designer-made lights)

**Illumination > Add a new illumination frame** (Ctrl+Shift+A), or the toolbar button. A white box appears; move and size it over the area to light. Turn on **Show illumination** (bulb icon) to preview the lit look.

The Illumination tool window has these fields:

- **Lamp no**: assigned automatically.
- **Lamp name**: needed for animations. Frames that share a name act as a group.
- **Initial state**: Off / On / **Always on [v2.x]**. "On" is lit at startup and can be switched off; "Always on" can't be switched off.
- **Dual mode**: Both / Authentic / Fantasy. Frame labels show this, e.g. `On/B` or `Off/A`.
- **ROM ID** + **ROM ID type**: Lamp / Solenoid / GI String. **Inverted** turns the light on when the ROM element is off.
  - ROM ID blank or 0 with state On gives a static, always-lit backlight.
  - With a ROM ID, the frame follows that lamp or solenoid, e.g. flashing with lamp 19. A frame with a ROM ID usually stays Initial state Off.
  - High intensity plus a solenoid or flasher ROM ID gives a flash effect.
- **Intensity**: 5 levels (keys **1–5**). The color swatch next to it sets the light color.
- **Dodge color**: Off / Red / Green / Blue / Yellow / Magenta / Purple / White (keys O, R, G, B, Y, M, P, W). A heavy color effect. Use White to make text show up on a black background. If a dodge color won't show on a given background, set Dodge back to Off and use the color swatch with intensity instead.
- **Illuminated text** with left / center / right alignment and **Choose font**. Example from the video: "SAME PLAYER SHOOT AGAIN" on ROM lamp 11, Microsoft Sans Serif 36. Wildman always uses CAPS.
- **Location / Size**: exact pixel coordinates.

Working tips:

- A new frame copies the **size and settings of the selected frame**. Select a frame, then add frames to place many identical lights quickly.
- **v1.2 glitch:** a large frame can spawn off-screen and become impossible to grab, so keep frames smaller and drag them into place. Fixed in v2.1, where new frames are placed 20 px from the selected one.
- To select a frame buried under others, **right-click**. You get a list of every frame and snippet at that spot, showing name, ID, location and size. **Ctrl+Shift+click** selects the second frame in the layer order.
- Wildman's look: soft static backlights on the characters and the title, and they leave dark areas unlit so they blend in.

## 3. Image snippets (pre-lit artwork pieces)

A snippet is a piece of the *lit* artwork, made in Photoshop, that the Designer shows like a bulb. Use snippets for anything better than a plain glow: lit logos, flames, eyes, animation frames, and overlay masks.

To add one, go to **Illumination > Add a new illumination snippit** (Ctrl+Shift+N). Pick the image file, enter a name and a Location (x, y), then click **Apply**. You can Ctrl-select many PNGs and import them all at once with the same location.

There are two ways to get alignment right.

**A. "Zero-zero" export (Wildman's method for animations).** In Photoshop, keep each piece in its true position relative to the full backglass. Crop the canvas from the top-left corner (0,0) to just past the piece's bottom-right, then save each layer as a transparent PNG. Import at Location **0,0** and every frame lines up exactly. The cost is extra transparent area, which uses memory for pieces far from the top-left. Wildman uses this for small, high-up items like headers and the eye.

**B. Tight crop, placed by hand.** Crop tightly for a smaller file and import at 0,0 or at a known location. To match it to the background exactly:

1. Turn **off** the Show illumination bulb.
2. Select the snippet.
3. Repeatedly toggle **Show illumination frames** while nudging with the **arrow keys**, until the image stops "jumping" between snippet and background.

A faster alternative: read the piece's left and top pixel from Photoshop and type them into Location.

**[v2.x] Best of both:** export at 0,0 (or as full-canvas transparent PNGs), import, then use **Snippit settings > Trim Image**. Trim Image cuts the empty border *and* shifts Location, so alignment stays perfect. There is also an Illumination-menu item to trim all snippets. v2.x adds **Change Image** and drag-and-drop of PNGs as well.

**[v2.x] File-name gotcha.** If a snippet's name ends in digits, the Designer sets its ROM ID from those digits:

- `L14` → lamp 14
- `S12` → solenoid 12
- `Gi2` → GI string 2
- an `i` prefix (`iL14`) → inverted

So frames named `eye1`, `eye2` and so on get bound to ROM IDs 1 and 2. For animation frames, use names without trailing digits (`eyeA`, `eye_left_a`), or clear the ROM ID after import. Use the feature on purpose for ROM-driven snippets.

**Snippit settings** (button at the bottom of the Illumination window):

- **Snippit name**.
- **Snippit type**: Standard image / Self rotating image (started or stopped by a solenoid) / Mech rotating image (driven by a VP mech, needs **Mech ID**). Rotation settings: steps per rotation, step interval (ms), direction, and stopping behaviour (Spin off / Stop immediately / Run to end / Run to first step). These make wheels spin.
- **Z-order**: 0 is drawn first, then higher numbers on top (max 9 in older versions, 19 in v2.1+).

## 4. Overlay masks (the "eye behind the horns" trick)

You can make animated pieces appear to move *behind* foreground artwork:

1. Cut the foreground (the horns) as its own transparent snippet. Animation frames stay at Z-order 0.
2. Set the overlay snippet to **Z-order 1** (higher than the animated frames).
3. **Set the overlay's Initial state to On** (or Always on in v2.x). This is the usual mistake: if it stays Off, the mask isn't drawn and the animation spills over the edges. It looks like a Z-order problem, but it isn't.
4. Set Dual mode the same as the animation (Fantasy in the video).

## 5. Dual mode (Authentic / Fantasy)

Every frame, snippet and animation has a Dual mode. Imported snippets default to **Both**, so set each animation frame to **Fantasy** if the effect should only appear in Fantasy. Right-click to pick each one; it's tedious but required. While the backglass runs, switch modes from the B2S Server settings: right-click the running backglass, then **Mode**. Animations only run in their own mode, so test in the right one.

## 6. Animations

Open **Illumination > Manage animations…** and use **"…or add a new animation"**. The dialog has these settings:

- **Animation name**, **Dual mode**.
- **Interval in ms**: the base tick. The eye uses 140 ms.
- **Loops**: 0 loops forever; N stops after N loops.
- **Join to B2S/ROM ID**: a comma list such as `L19` (lamp), `S5` (solenoid), `GI2` (GI string), `IL19` (inverted), or a bare number (lamp/B2S ID). When that element turns on, the animation starts; when it turns off, the animation stops according to the stop behaviour.
- **Start animation at backglass startup**: for always-running ambient animations like the eye.
- **Lights at start**: Do not change any lights / All involved lights off / All involved on / All lights off.
- **Lights at end**: All involved off / All involved on / Reset all / Do not change.
- **Stop behaviour**: Stop immediately / Run steps till end / Run steps to first step.
- Checkboxes: **Lock involved lights during animation**, **Hide score displays during animation**, **Bring involved lights to front, too**.
- **[v2.x]** **Randomize start with quality value**, a **Pulse switch** column (pulses a ROM switch at that step), and **Import Animation / Export Animation**.

**Steps.** Each step does four things: turns on the *Lamps On* list, waits *N* intervals, turns off the *Lamps Off* list, then waits *M* intervals. The lists are comma-separated **lamp names**. The buttons on the right add a step (sheet + star), delete a step, and move a step up or down. With a step selected, **clicking frames in the main window inserts their names**. A new step copies the previous step's wait value. The yellow bulb button previews the animation in the Designer, but runs slower than the real thing at short intervals.

Wildman's eye animation looks like this: frames `eye` (center), `eye1–3`, `eye left 1–3` and `eye rt 1–3`, all imported at 0,0, all Fantasy, all Initial state Off. Interval 140 ms, Loops 0, starts at backglass startup. Steps chain one frame to the next:

| Step | On | Wait | Off | Wait |
|---|---|---|---|---|
| 2 | eye1 | 1 | eye | 0 |
| 3 | eye2 | 1 | eye1 | 0 |
| 4 | eye3 | 1 | eye2 | 0 |
| 5 | eye2 | 1 | eye3 | 0 |

They then sweep back, and do the same for left and right. Bigger Wait values make pauses, so the eye seems to watch the ball. Three frames per direction is enough to look smooth.

Limits: two or three animations running at once is the practical maximum. Overlapping animations make the screen go haywire. Common bugs are a missing frame or a frame loaded twice in the steps, which can cost hours to find.

## 7. Scores: Reels & LEDs

1. First go to **Reels & LEDs > Choose reel or LED type…**. Tick **Use 'Dream7' LEDs**, which Wildman calls the easiest option. Select 7-, 10- and/or 14-segment (you can select more than one). Set Glow, Size, Shear and color (RGB/Hex, with **Get color**). The EM reel and credit-reel image sets are for EM tables.
2. **Add new reel or LED frame**, place it, then in the Reels & LEDs window set **Display no**, **Reel/LED count** (digits), spacing and initial state. Pick the rendered LED type for that display.
3. Display numbering usually runs left to right: **1–4 player scores, 5 credits, 6 ball in play**. There are exceptions.
4. **Change LED color…**: click **Get color**, then hover anywhere on any screen (even a web image) to sample a color. Press **Esc** to lock it, then OK. Select another display and click OK to reuse the same color.
5. **Show reels or LEDs** (Ctrl+Shift+E) previews the digits.

## 8. Build, test, save, publish

- **Backglass > Create 'directB2S' backglass file** (Ctrl+Shift+C). Do this after *every* change before testing.
- **Backglass > Backglass preview and test…** (Ctrl+Shift+T) opens the **VPinMAME starter**:
  - Set the ROM name and the VP tables folder.
  - "Copy backglass file to VP tables folder" was ticked in the video.
  - Click **Start**.
  - The **Info** list shows Type / ID / Off / On as the ROM fires, which is a good way to find which lamp or solenoid ID to use.
- The B2S Server log files, plus the table script's `SolCallback` and lamp code, also reveal IDs.
- Output lands in `<Designer folder>\Projects\<Project name>\` (the `.directb2s` plus a `My Resources` folder).
- **Save constantly** (File > Save all; also Save backup as). The Designer crashes, and Wildman has lost days of work.
- Screenshot for the upload site: run the preview, click the backglass, press **Print Screen**, and a picture of the finished glass is saved (Wildman found it in the Designer's folder). Resize it to about 1280 px wide before posting to VPUniverse.

## 9. Wildman's rules of thumb

- Good source art plus Photoshop work makes most of the result. Pay attention to detail.
- Keep files small: tight or trimmed snippets, and never full-1080p transparent canvases per snippet. Huge backglasses need patches and eat resources the table needs.
- The Designer is "choppy". Learn its weak spots, save often, and test in the real preview.
- Their hardest animation job was the Diner backglass: several animations at once overlap badly, so keep it simple. For spinning wheels, use rotating snippets.