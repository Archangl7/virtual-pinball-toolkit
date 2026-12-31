---
name: "dof-hd-matrix-effects"
description: "Use when the user asks for DOF effects on their HD LED matrix: designing, writing, linting, previewing and delivering table JSON for the DOF Pro Simulator/JSON Builder and the DOF Config Tool."
---

# DOF HD Matrix Effects: working reference

> Written by a community table builder for their own use with an AI assistant, and shared so it can help others. "The user" is the person the assistant works with. Table names such as Southpaw, Adventure and 2 in 1 are the author's own projects, kept as examples.

The user wants a "DOF Effects Agent". They name a table that has no matrix effects, and I hand back finished HD-matrix effects as a table JSON. They preview it in the **DOF Pro Simulator / JSON Builder** and import it into the online **DOF Config Tool**.

This reference comes from three sources:
- Walt Ottenad's two tutorial videos: *DOF Pro Simulator Editor* (v1.1, 65 min) and *JSON Builder Introductory Feature Tour* (v1.2, 50 min).
- The tool's GitHub repo (github.com/wottenad/DOF-Pro-Simulator-JSON-Builder, V1.2, hosted at wottenad.github.io/DOF-Pro-Simulator-JSON-Builder/).
- **DirectOutput's own source code** (github.com/DirectOutput/DirectOutput: `TableConfigSetting.cs`, `Configurator.cs`, `MatrixEffectBase.cs`, `MatrixShiftEffectBase.cs`, `MatrixPlasmaEffectBase.cs`, `MatrixValueEffectBase.cs`, `MatrixBitmapEffectBase.cs`, `FadeEffect.cs`, `LedStrip.cs`, `Curve.cs`).

When the tool's preview or help disagrees with DOF's source, **DOF's source wins**. The cabinet runs DOF, not the simulator. The differences are listed in section 5.

## 0. Example cabinet

> **Example only.** The settings below describe one builder's cabinet: its folders, LED outputs, matrix size, brightness and installed files. Yours will differ. Read your own files and replace these values before using them.

- **DOF folder:** `C:\DirectOutput\Config`. They sent `DirectOutputConfig30.ini` (Config Tool version 5533, 1,757 ROM rows), `DirectOutputConfig.ini`, `DirectOutputShapes.xml/.png` (the standard 170-shape pack), `tablemappings.xml` and `Cabinet4.xml`. In a new session ask them to attach the INI, the shapes files and tablemappings again (or read the folder when the desktop app is linked and they grant it). Always lint with `--ini` and `--shapes`.
- **Cabinet file:** `Cabinet4.xml` is the live one: a Teensy strip controller on COM3. The `Cabinet.xml` beside it is an empty auto-config file; ignore it.
- **Teensy LED outputs** (LedWiz-equivalent 30 → INI columns). Every strip is GRB with the SwissLizardsLedCurve.

| Output | Strip | LEDs | INI column |
|---|---|---|---|
| 1 | PF Right | 1×144 | Combo1 |
| 4 | PF Left | 1×144 | Combo2 |
| 7 | PF Back | 32×8 | Combo3 |
| 10 | speakers | 1×92 | RGB Undercab Complex MX |
| 13 | **HD matrix** | **96×16**, Brightness **40**, TopDownAlternateLeftRight | **Combo6** |

  The matrix is three 512-LED panels (Teensy strips 5–7, LEDs 637–2172). Combo1 holds the *left* toys but feeds the strip named "PF Right". If left-side effects ever show on the right, that's why; it doesn't affect matrix work.
- **Combos:** Combo6 = Custom MX 1, PF Back Effects MX, PF Back Flashers MX, PF Back Strobe MX. Combo3 = PF Back Effects MX + PF Back Strobe MX. Combo1/2 = PF Left/Right Effects + Flashers MX and MX HD. Combo4/5 = mono flipper + slingshot solenoids (the other controller, `DirectOutputConfig.ini`).
  - **Write matrix effects to Custom MX 1 (toy 110).** It feeds only the matrix. PF Back Effects MX and PF Back Strobe MX would also light the 32×8 back panel, and the MX HD toys never reach the matrix. `dofx.py set` defaults to 110.
  - The four Combo6 toys merge into one INI column, so they share one Z-stack. Public strings put flasher emulation (`@flshemu*@`: five `SHPCircle3` rings at AL0/20/40/60/80, AW19) on L1–L8, strobes (`@strblft@` AL0 AW9 AH30, `@strbrgt@` AL91) on L0–L4, and AC/DC's letters on L95. `python3 dofx.py ini cfg30.ini <rom>` prints each output's string and the layers it already uses. Keep my layers off those numbers.
- **Brightness 40** (they raised it from 25 on 2026-11-23; effects such as Transformers' look more defined). DOF maps each channel through the SwissLizards curve, then multiplies by 0.4^2.2 = 0.133 (`LedStrip.cs`). Every channel tops out at **33 of 255**, so there are **34 steps**, and any channel input **below 24 is off**. What that means:
  - Dark colors show at roughly 40 % of full. Dimming ladders (output of 33):
    - Red 33 > Crimson 27 > Firebrick 19 > Dark_red 13 / Brown 12.
    - Blue 33 > Medium_blue 24 > Dark_blue 13 > Navy 12 > Midnight_blue 9.
    - Orange_red 33/4 > Dark_orange 33/13 > Orange 33/17 > Chocolate 25/8.
    - Yellow 33/33 > Gold 33/26 > Golden_rod 26/17 > Olive 12/12.
    - Lime 33 > Lime_green 24 > Green 12 > Dark_green 8.
    - Cyan 33 > Dark_turquoise 25 > Dark_cyan/Teal 13.
    - White 33 > Silver 22 > Gray 12 > Dim_gray 8.
  - A few weak components vanish: Crimson, Deep_pink and Medium_violet_red lose their green; Dark_golden_rod and Saddle_brown lose their blue. `python3 dofx.py hw <colors>` prints exact outputs.
  - The last ~10 % of a fade is black. Orange_red fades turn red at the end, because its green is only 4 of 33.
  - Plasma over black (`APC#000000`) shows only its brighter parts, so Navy or Midnight_blue plasma reads as dim moving blobs.
  - `preview` and `lint` default to this cabinet view (`--hw 40`; `--hw 0` shows raw values, `--hw 25` the old setting). A full-white flash across the whole matrix draws about 12 A (worst case, 60 mA per LED).
- **96×16 geometry.** One pixel is 1.04 % across and 6.25 % down. DOF maps area % to pixels as first = floor(W·A/100) and last = floor(W·(A+S)/100), clamped (`MatrixEffectBase.cs`), so every pixel is addressable. `python3 dofx.py px 40-55` (or `px 48-63 8-15`, `px --cols 6`, `px --cols 2 --rows 2`) prints exact tokens. Common areas:

| Pixels | Tokens |
|---|---|
| 16×16 tiles x0–15 / 16–31 / 32–47 / 48–63 / 64–79 / 80–95 | AL0 AW16 / AL17 AW16 / AL34 AW15 / AL50 AW16 / AL67 AW16 / AL84 AW16 (all AT0 AH100) |
| Left / right half | AL0 AW49 / AL50 AW50 |
| Top / bottom 8 rows | AT0 AH44 / AT50 AH50 |
| A single column | `px x-x` (often `AW0`, which DOF accepts) |

- **How shapes draw.** DOF scales them with BlendPixels (area averaging). A 16×16-px area shows a 16-px shape 1:1, and glyphs at 1× or 2× are crisp; any other size smears. With a color, a pixel's alpha is its brightness, so black is transparent. **Without a color the atlas pixels are drawn as they are, black included, so the whole area is opaque** and hides lower layers (ColorSwirl and ColorBurst do this).
- **Colors:** only the 122 names in their `[Colors DOF]` exist. dofx's PALETTE is now exactly that list. It matches the Builder's help page: Chart_reuse, Corn_flower_blue, Aqua_marine, Burly_wood, Corn_silk, Brown=#800000, Dark_gray, Amber. Builder-palette names such as Maroon, Fuchsia, Hot_pink, Honeydew, Chartreuse and White_smoke are **not** valid on their cabinet. Lint suggests the nearest valid name.
- **Shapes in their file:**
  - Static: Round1–6, Square1–6, Circle1–6, Cross1–6, Box1–6, Diamond1–6, Smiley, Frowny.
  - Animated (40 ms frames): RoundPulse, SquarePulse, CirclePulse, CrossPulse, LeftRight, VLinePulse, UpDown, SquarePlop, RoundAndRound, DiamondPulse, DiamondBoxPulse, FillTopBottom, FillBottomTop, FillLeftRight, FillRightLeft, PointPlop, ArrowRight, ArrowLeft, ColorSwirl, ColorBurst.
  - Characters: LetterA–Z (7×7, thin), LetterLargeA–Z (7×8, bold), Number0–9, and punctuation: Exclamation, QuestionMark, Period, Comma, Colon, Plus, Minus, Equals, ForwardSlash, Apostrophe, Percent, AtSymbol and more. There is **no** `Digit`. NumberLarge0–9 and the `…Large` punctuation exist but are identical to the plain ones. Glyphs sit left-aligned in 7-px cells and are proportional: I is 2 px wide; G, M, N and W are 7.
  - Some public configs use community shapes (BRflash, GOTflame, TOMMYA, BLOODCROSSHD). They aren't in their file, so those layers show nothing on their cabinet.
- **Their tables with an empty matrix.** `python3 dofx.py ini cfg30.ini --empty Combo6 --list` lists all 422. Three tied to their projects:
  - Adventure (Sega 1979), `adventure_sega_1979`: only an undercab line today.
  - Southpaw (Sega 1977), `southpaw_sega_1977`: nothing at all.
  - Charlie Brown Baseball (Original 2026), `cbbaseball`: nothing at all.
  - `python3 dofx.py rom tablemappings.xml "southpaw"` finds any table's ROM name.
- **Real-config check:** linting all 127,756 layers in their INI (variables expanded) flags 645 that DOF drops. They are genuine faults: unknown custom colors (SAW_Orange, Dark_sea, Grey), missing community shapes, and `W10=1`-style triggers. No valid syntax was flagged.
- **Known clash in their Adventure undercab line:** `ON Blue` sits at default L1 and the bumper flashes are explicit `L1`, so the first bumper hit erases the blue bed for the rest of the game (section 3). Moving `ON Blue` to `L-1` fixes it. Mention it if they work on Adventure.

## 1. Per-table workflow (the deliverable)

1. **Get the table JSON.** In the DOF Config Tool: Tables-Configurations → search the table → **More Actions… → Export User Configuration**. First time on a table, set *Export Public Configuration* = ON and *only modded toys* = OFF. That gives the full public + user set, so every toy's triggers are visible. JSON shape: `{"table","type":"table_config","rom","rom_aliases","config":{"<toyID>":{"toy":name,"public":str,"user":str}}}`. Only `user` is what I change.
2. **Write the toolkit** (section 7) to `/home/claude/dofx.py`. Run `python3 dofx.py ini cfg30.ini <rom>` to see what each output already carries on their cabinet, then `python3 dofx.py inspect table.json`. It lists every toy, its triggers and a **trigger → toys** map. A trigger that fires *Slingshot Left*, *Knocker*, *8 Bumper Center* or a flasher tells me what that switch or solenoid is.
3. **Name the events** (section 4). For each trigger I'll use, record what it is and where it sits on the playfield (left/center/right, top/bottom). Ask the user only about triggers I genuinely can't identify.
4. **Design** with the playbook (section 6). Pick a 2–3 color palette from the table's art. Map playfield geography to matrix position, and assign layer bands. Plan an event table: trigger → event → effect idea → layer.
5. **Write the layers** into `fx.txt` (one layer per line, each starting with its trigger). Then run `python3 dofx.py lint fx.txt --ini cfg30.ini --shapes shapes.xml`. **Zero ERRORs required.** Read every warn and fix it or accept it on purpose.
6. **Preview what DOF will actually do.** Example: `python3 dofx.py preview fx.txt --fire W23:60 --fire S10@600:40 --latch ON --ms 2000 -o ev.gif --sheet ev.png`. It defaults to their 96×16 in cabinet view (Brightness 40). Read the sheet PNG myself (Read shows images; a GIF shows only its first frame) and judge brightness, size, speed and overlap. Iterate until it looks right. For bitmaps add `--gif rom.gif`; for real shapes add `--shapes DirectOutputShapes.xml --atlas DirectOutputShapes.png`. Without them, letters, digits and punctuation still use their exact glyphs (built in), and other shapes draw as outline boxes.
7. **Merge into the JSON:** `python3 dofx.py set table.json --toy 110 --file fx.txt --mode replace-triggers -o <rom>_hdmx_config.json`. Then `python3 dofx.py lint <out>.json --toy 110 --ini cfg30.ini --shapes shapes.xml`. If the export has no `110` entry, `set` creates it.
   - `append` adds layers.
   - `replace-triggers` swaps out any existing layers on the same triggers.
   - `replace` replaces the toy's whole user string.
   - The `public` strings are never touched.
8. **Deliver:** send the JSON with SendUserFile (attach) plus one or two preview GIFs (render). Add a compact event table (trigger, event, what it does). Then give the import steps:
   - **JSON Builder check (optional):** Import JSON → the cards appear → fire the triggers on the toy's card (M/L) → Export JSON.
   - **Config Tool:** open the table → More Actions… → **Import User Configuration** → drop the file → *Import User Configuration*. Edited toys turn green. Then **Generate Config** and download, or let their cabinet auto-download it.
   - If they paste strings by hand in the Config Tool, they must click **Update** before Generate, or the edits are lost.
   - Walt keeps JSONs in `C:\DirectOutput\JSONs`.
9. If the table **isn't in the Config Tool at all**, an import can't create it. The alternatives:
   - Ask the Config Tool maintainers to add the ROM/table.
   - Hand-add a `<rom>,...` row to their local `DirectOutputConfig30.ini`. This works for testing, but the next Generate overwrites it.

## 2. Effect string syntax (as DOF parses it)

A toy's string is a list of **layers separated by `/`** (slashes inside `( )` don't split). Each layer is `TRIGGER token token …`, space-separated and case-insensitive.

**Trigger (first token):**
- `ON` or `1`: always on.
- `B` or `BLINK`: always blinking, 1000 ms.
- `W<n>` switch, `S<n>` solenoid, `L<n>` lamp, `E<n>` script event, `G<n>` GI string, `D<n>` LED.
- `$Name` (named element).
- A list `W12|W13|S4`.
- A condition `(W29=1 and L43=0)`.
- `OFF`/`0` disables the layer.

A second trigger elsewhere in the layer (e.g. `S1 S1 Gold`) is a **parse error**.

**Tokens** (anything not listed is a parse error):

| Token | Meaning (DOF source) |
|---|---|
| `Red`, `Dark_blue`… | Color name (letters/underscore, >2 chars). It must exist in `[Colors DOF]`, or **no effect is built**. `#RRGGBB[AA]` also works in DOF. |
| `<n>` | Duration in ms (first bare number, no Blink keyword). |
| `<total> <count>` | Two bare numbers **without** Blink = *count* flashes spread over *total* ms (interval = total/count). |
| `Blink` | Blink while the trigger is active. Interval **1000** ms unless the next number sets it (`Blink 200` = 200 ms period). A number *after* `Blink <ms>` is **ignored**. A number *before* `Blink` becomes a duration. |
| `BPW<1-99>` | Blink duty % (default 50). `BL#hh` sets blink low level (decimal `BL<n>` never parses). `BNP/BNPW` = nested blink. |
| `F<ms>` / `FU<ms>` / `FD<ms>` | Fade up+down / up / down. CurrentToTarget mode: each change fades over the full FU/FD time. |
| `W<ms>` | Wait/delay before the layer reacts. |
| `M<ms>` | Minimum on-time (holds a short pulse). |
| `Max<ms>` | Maximum on-time. |
| `E<ms>` | Extend after off. |
| `L<n>` | Layer/Z order. Negative is OK. **Default = the layer's position (1, 2, 3…) in the toy's whole string.** Layers with the same number share one pixel array (section 3). |
| `I<0-48>` / `I#hh` | Intensity, **ignored when a color is given**. Dim with a darker color instead. |
| `AL AT AW AH` | Area left/top/width/height in **% of the matrix** (0–100). Defaults 0, 0, 100, 100. |
| `ADL ADR ADU ADD` (or `ASDx`) | Shift direction. Its presence makes the layer a **shift** effect. |
| `AS<n>` / `ASS<n>` | Shift speed in **% of the area per second**, 1–10000, default 100. |
| `ASS<ms>MS` | Speed as the time to cross the area. **Not** `ASSMS<n>`. |
| `ASA<n>` / `AA<n>` | Shift acceleration (±). |
| `AFDEN<1-99>` `AFMIN` `AFMAX` `AFFADE` | Flicker/sparkle: % of LEDs lit. Each lit LED lasts a random AFMIN–AFMAX ms (defaults 60/150), with optional fade. |
| `APS<n>` `APD<n>` `APC#RRGGBB` | Plasma speed (100), density (100), second color as **hex only**. DOF never looks up a color *name* after APC (`Configurator.cs` only parses `#…`; `LedControlConfig.ResolveRGBColors` resolves only the first color), so `APCBlack` / `APCRed` give **pure green**. Use `APC#000000` for black (6-digit all-zero = transparent black) and `APC#FF0000` for red. Found on TWD 2026-12-02: `APCBlack` lit the user's whole matrix green. Public configs use `APC<Name>` about 460 times, so convert any you copy. |
| `SHP<name>` | Shape from DirectOutputShapes.xml, stretched to the area. |
| `ABL ABT ABW ABH` (px), `ABF<n>` (0-based frame) | Bitmap crop from `<rom>.gif/png` in the DOF config folder. |
| `AAC<n>` (>1 = animate), `AAF<fps>`, `AAD F/R/D`, `AAS<step>`, `AAB O/L/C` | Bitmap animation: frame count, fps, step through Frames / Right / Down, step size, Once / Loop / Continue. |
| `Invert`, `NoBool`, `@var@` | Invert the signal; pass the analog value; Config Tool variable (expanded at Generate). |

**One engine per layer.** DOF picks the effect type in this order:
1. `SHP` → **shape**
2. any `AB*/AA*` → **bitmap**
3. any `APS/APD/APC` → **plasma**
4. `AD*` → **shift**
5. `AFDEN` → **flicker**
6. otherwise a plain **color fill**

Everything else on that layer is ignored. So a shape never moves, sparkle on a shifting layer is dropped, and a bitmap ignores its color. To combine looks, stack layers.

**A layer that fails to parse is silently dropped.** DOF logs it in DirectOutput.log and the other layers still run. That's why lint matters.

## 3. Timing semantics (what you actually see)

The signal chain from the trigger to the layer runs: trigger (any value>0 → 255) → `Invert` → `W` delay → `E` extend → `M` min → `Max` → duration/count → `Blink` → `F/FU/FD` fade → effect.

- **Switch and solenoid pulses are short and vary.** Rollovers and targets close for tens of ms. Spinners pulse once per rotation. Saucers, shooter lanes and troughs stay closed for seconds.
  - For **one-shot** effects always give a **duration number**. It ignores how long the switch stays closed, so the effect looks the same every time.
  - Use `M<ms>` to stretch a pulse into a held state, e.g. `M1500 Blink 150`.
  - Use `Max<ms>` to cap things that can be held.
- **FU longer than the pulse** means the fade turns around before reaching full brightness. Pair FU with a duration (`600 FU150 FD300`).
- **N flashes:** write `<total_ms> <N>` with no Blink keyword. For example, `White 600 5` gives 5 flashes in about 540 ms. `Blink 60 5` does NOT give 5 flashes.
- **Shift effects stream the trigger's history across the area.** They are not a sliding block.
  - The newest value enters at the source edge (ADR enters from the left) and travels at AS % of the area per second. It exits the far edge; nothing wraps.
  - **Band length (% of area) = on-time(ms) × AS / 1000.** **Crossing time (ms) = 100000 / AS.** Example: `150 … ADR AS400` → a 60%-long band that crosses in 250 ms.
  - FD adds a fading tail behind the band; FU dims the head.
  - With a held trigger the area just fills and stays. Blink + shift on a held trigger = marching dashes.
  - Speed is relative to the area, so a narrow area moves fewer pixels per second.
- **Flicker** draws only while the signal is on. Its brightness follows the fade.
- **Plasma** blends two colors. Its alpha follows the plasma value, so dark troughs show the layers underneath. Density uses **integer APD/28** (and APD/56 for the radial term):
  - APD below 28 = a flat two-color wash, with no pattern.
  - 28–55 = stripes.
  - Use **APD 56–140** for real plasma (APD84–112 is a good range).
  - APS 30–80 is calm; 150+ is busy.
- **Layers:** higher L paints over lower using alpha. Layer numbers are shared by **every trigger on that toy** (and by every toy in a combo), so give every layer an explicit `L`.
- **Inside one L there is no blending.** Each effect *writes* its whole area (`MatrixValueEffectBase`, `MatrixBitmapEffectBase`), so the last write wins. An effect that ends writes "transparent" over its whole area, which erases anything else on that L there. That includes an `ON` bed, which never re-triggers. Layers that can overlap in space and time need different L numbers; lint flags `shares L…`. Side-by-side areas on one L are fine if no pixel overlaps (neighbouring % areas often share a column).
- **Area pixels:** left = floor(W·AL/100), right = floor(W·(AL+AW)/100), inclusive. Neighbouring areas share one LED column; the higher layer wins.

## 4. Finding triggers for a table with no effects

- **Cross-reference other toys** in the exported JSON (`inspect`). Physical toys, flashers and RGB strips usually already have the right S/W/L/E numbers.
- **ROM tables:** W/S/L numbers are VPinMAME's switch, solenoid and lamp numbers. Ways to find them:
  - Grep the table script: `SolCallback(n)`, `vpmTimer.PulseSw n`, `Controller.Switch(n)`, the `sw##_Hit` subs, and `Light` objects' lamp numbers.
  - Use the machine's manual switch/solenoid/lamp tables (arcarc.xmission.com/Pinball, IPDB).
- **Originals / no-ROM tables (like the user's Adventure, Sega 1979):** effects run on **E codes** from the script. `DOF 101, DOFPulse` → `E101` (a short pulse). `DOFOn`/`DOFOff` → E101 held. When I write the script side too, keep a consistent E-code map and hand it over with the JSON.
- **Lamps (L)** give "state" effects for free. Mirror key inserts (mode lamps, jackpot, extra ball, shoot-again) onto matrix zones with `FU80 FD200`; the ROM's own lamp blinking then shows through.
- Avoid trough switches and other always-closed switches unless the effect is a duration one-shot. Beware: every ball in the trough is "held".

## 5. Where the JSON Builder preview misleads (trust DOF / dofx instead)

The Builder is excellent for the round trip, for placing areas, picking bitmap frames and checking trigger grouping. But its renderer is "partial" by its own admission (`docFaithfulShiftMotion: false`, and so on):

- **Shift motion.** The tool slides a fixed block at AS×0.1 % *of the matrix* per second and wraps it around. DOF streams at AS % *of the area* per second, with no wrap. Real motion is often ~10× faster: `AW100 ADR AS400` crosses in 250 ms on the cabinet but about 2.5 s in the tool. Use `dofx preview` to judge speed.
- **`ASSMS<n>`**, which the Builder's "Time ASSMS" slider writes, is a parse error in DOF. Write `ASS<n>MS`.
- **Plasma density.** The tool draws smooth plasma at any APD. In DOF, APD<28 is a flat wash. Walt's own example `APS268 APD1 APCBlack` would just pulse red↔**green** on the cabinet: APD1 gives a flat wash, and the named APC color falls back to green.
- **Intensity slider / `I<n>`** does nothing on colored matrix layers.
- **Engine priority.** The tool shows sparkle on moving layers and moves shapes; DOF picks one engine per layer.
- **Default layer.** The tool says an unlabeled layer is Z0. DOF numbers it by its position.
- **Bitmaps.** The tool can tint bitmaps by color ("color scale bitmap"); DOF's RGB matrix uses the GIF's own colors. Its frame readout is DOF's 0-based `ABF`, so GIF frame 1 = ABF0.
- **Help-text errors.** `Max` is not 0–255 intensity: `Max<ms>`/`MAX<ms>` is max duration, case-insensitive. Default Blink is 1000 ms, not 500. Plain `Blink` with no number = 1000 ms period.
- **Its example library has real bugs.** Core Meltdown, Fiery Re-Entry and Rainbow Comet contain `S1 S1 Gold`, so that layer is dropped. Maroon, Hot_pink, Fuchsia and Honeydew don't appear in its own help palette. The Matrix-Rain effects lose their AFDEN sparkle because AD wins. Lint anything borrowed from it.
- Trim, Brightness and Gap are preview-only.
- **Brightness.** The Builder shows full-range color. Their matrix runs at Brightness 40 (section 0): 34 steps per channel, and the darkest fade tails and plasma troughs vanish. Judge brightness with `dofx preview` (cabinet view by default).

## 6. Design playbook for the HD matrix

**Principles**
- **Geography.** Put an event where it happens. Left sling → sweep from the left. A bumper → a pulse at that bumper's x. A ramp → a comet in the ramp's direction. Drains go downward; launches go upward.
- **Rhythm.** Frequent hits (bumpers, slings, spinners, targets) stay short (≤300 ms) and partial-area. Full-matrix takeovers are for rare moments: multiball, jackpot, extra ball, tilt, drain. A busy matrix looks like noise.
- **Palette.** Take 2–3 theme colors from the table art plus white for accents. Dim with darker named colors: at Brightness 40, Dark_red, Navy, Dark_blue, Gray, Dark_cyan and Green output about 12–13 of 33, and Midnight_blue (9) or Dark_green (8) about a quarter of full.
- **Ambient bed.** Use one quiet `ON` layer at a negative L so the matrix is alive but calm. At Brightness 40, a Navy or Midnight_blue plasma over black (`APC#000000`, never `APCBlack`) gives dim moving blobs, and a 5–8 % sparkle stays readable.
- **Every layer gets an explicit `L`.** Keep layer numbers unique per purpose. All triggers on the toy share one Z-stack.

**Layer bands**

| Band | Use |
|---|---|
| L-20 to -1 | Ambient/background (`ON`, mode-state lamps) |
| L10–19 | Held states (shooter lane, saucer hold, lamp mirrors). L0–L8 belong to public flasher emulation and strobes on Combo6. |
| L20–49 | Frequent hits (slings, bumpers, targets, spinners, lanes) |
| L50–79 | Big moments (ramp/orbit made, multiball, drain, ball start) |
| L80–99 | Strobes L80–89, text L90–94 (jackpot, extra ball, replay, tilt). L95 is AC/DC's public letters. |

**Validated recipes.** These are linted clean against their INI and shapes file, and previewed on their 96×16 in cabinet view (Brightness 40). Swap in the trigger, move `AL` to the playfield position, and re-color to the theme. For a 1:1 16×16 shape use a 16-px area from `px` (AL42 AW16 = x40–55).

| Event | Layer(s) |
|---|---|
| Ambient sparkle | `ON Royal_blue AFDEN6 AFMIN400 AFMAX1200 AFFADE300 L-10` (Dark_blue for a quieter bed) |
| Ambient plasma | `ON Navy APS40 APD84 APC#000000 L-12` (dim blue blobs; Midnight_blue is quieter, Blue bolder) |
| Left sling (right: `ADL`) | `S? Orange_red 100 AL0 AW100 AT0 AH100 ADR AS450 FD250 L30` |
| Pop bumper | `S? Dark_orange 40 FD300 L33` / `S? White 250 AL42 AW16 AT0 AH100 SHPRoundPulse L34` |
| Spinner (one dash per spin) | `W? Gold 30 AL0 AW100 AT40 AH20 ADR AS700 L32` |
| Standup/drop target at x | `W? Yellow 80 AL<x> AW8 AT0 AH100 FD300 L31` |
| Top-lane rollover at x | `W? Lime 100 AL<x> AW8 AT0 AH100 ADD AS500 FD150 L31` |
| Ramp/orbit made (crossing comets) | `W? Cyan 120 AL0 AW100 AT0 AH50 ADR AS350 FD200 L40` / `W? Deep_sky_blue 120 W150 AL0 AW100 AT50 AH50 ADL AS350 FD200 L41` |
| Saucer/kicker eject | `S? Red 400 4 L50` / `S? White 80 ADU AS600 FD150 L51` |
| Ball launch | `S? White 80 AL0 AW100 AT0 AH100 ADU AS600 FD150 L45` |
| Shooter lane waiting (held) | `W? Red Blink 700 BPW40 AL0 AW100 AT80 AH20 FU200 FD200 L15` |
| Flipper glow (held) | `W? Dark_orange AL0 AW6 AT0 AH100 FD300 L20` / right: `W? Dark_orange AL94 AW6 AT0 AH100 FD300 L21` |
| Lamp mirror | `L? Blue AL<x> AW10 AT0 AH30 FU80 FD200 L12` |
| Ball start / game start | `E? White 150 ADR AS250 FD300 L50` / `E? Royal_blue 150 W200 ADL AS250 FD300 L51` |
| Drain (falling curtain) | `?? Red 1200 AL0 AW100 AT0 AH100 ADD AS120 FD600 L60` |
| Multiball (rainbow wave) | 6 layers: `E? <Red/Orange/Yellow/Lime/Blue/Dark_violet> 150 W<0,100…500> ADR AS300 FD200 L50…55` |
| Extra ball / replay / knocker | `S? White 600 5 L80` (5 strobes) |
| Jackpot | `E? Dark_red 1500 FD400 AFDEN35 AFMIN60 AFMAX160 L60` + text "JACKPOT" Gold `--extra "1500 10" --layer 90` (LetterLarge 2×, full height) |
| Tilt | `W? Red 2000 10 L85` + text "TILT" White `--extra 2000 --layer 90` |

**Text.** `python3 dofx.py text "JACKPOT" --trigger E150 --color Gold --extra "1500 10" --layer 90` prints one shape layer per character, pixel-exact on the 96×16 (`--lines` prints one per line). It picks the tallest crisp fit:
- LetterLarge 2×: 16 px tall, up to about 7 letters with 1-px gaps (JACKPOT, REPLAY, TILT).
- Thin Letter 2×: 14 px tall, about 8–9 characters (SOUTHPAW, MULTIBALL, GAME OVER, HOME RUN!).
- 1×: 8 px tall, one line of up to ~13 characters, or two lines with `"EXTRA|BALL"`.

Overlapping 7-px cells get alternating L numbers (L90, L91), because one L can't hold overlapping shapes. Other options: `--small`/`--large`, `--scale`, `--gap`, `--top`, `--x`. For longer messages, stagger words with `W` delays.

**Bitmaps (GIF art on the matrix).** Use these when a table deserves logo art.
- Make `<rom>.gif`: a sprite sheet or animated GIF sized to a multiple of the matrix (Walt uses 10×, i.e. 1140×160 for 114×16). Put it in `C:\DirectOutput\Config`.
- Static frame: `E? ABF<n> 1500 FU150 FD400 L70`.
- Animation: `E? ABF0 AAC<frames> AAF<fps> AADF AABO 2000 L70`.
- A plasma or flicker layer at a lower L can sit behind it. I can build the GIF with PIL and preview it with `--gif`.

**Before delivering, check the whole toy string, not just the new lines.** Run lint on the JSON toy. Preview the busiest overlap (two triggers at once) and the always-on bed, and confirm that frequent hits stay readable over the ambient.

## 7. Toolkit: `dofx.py`

Write this block verbatim to `/home/claude/dofx.py` at the start of a DOF session. It needs Pillow for `preview`; if it's missing, run `pip install pillow --break-system-packages`. Its parser follows DOF's `TableConfigSetting.cs` token by token. `preview` models the DOF signal chain, shift streaming, flicker, plasma math, shape stretching (from the real atlas when given; their glyphs are built in), bitmap crops, and their LED curve and brightness, at 30 ms frames. It is an approximation, but it is faithful where the JSON Builder preview is not.

Commands:
- `lint` (string, file or JSON)
- `inspect` (JSON)
- `set` (merge layers into a toy)
- `text` (pixel-exact letter layers)
- `px` (pixel ranges → exact AL/AW/AT/AH)
- `hw` (what colors really output at their brightness)
- `ini` (their INI: per-output strings and layers used for a ROM, or `--empty Combo6 --list`)
- `rom` (tablemappings.xml: table name → ROM)
- `preview` (GIF plus a contact sheet I can Read; cabinet view at Brightness 40 by default; animated shapes restart at each trigger)

```python
#!/usr/bin/env python3
"""dofx.py - DOF matrix-effect toolkit for an HD LED matrix.
EXAMPLE DEFAULTS, from one cabinet: 96x16, Custom MX 1 = toy 110, Brightness 40. Change CABINET below to match yours.
Parsing and effect-selection rules mirror DirectOutput's TableConfigSetting.cs / Configurator.cs.
  lint    STRING|file.json [--toy ID] [--ini DirectOutputConfig30.ini] [--shapes DirectOutputShapes.xml] [--hw 40]
  inspect table.json                    toys, triggers, and which toys each trigger drives
  set     table.json [--toy 110] --file fx.txt [--mode append|replace|replace-triggers] -o out.json
  ini     DirectOutputConfig30.ini [ROM ...] [--empty Combo6 --list]   per-output strings + layers used / empty ROMs
  rom     tablemappings.xml "table name"   table name -> DOF ROM name (EMs/originals)
  px      48-63 [0-7] [--size 96x16] | --cols 6 [--rows 2]   pixel ranges -> exact AL/AW/AT/AH
  hw      [COLOR ...] [--hw 40]          what each color really outputs (SwissLizards curve x Brightness)
  text    "JACKPOT" | "EXTRA|BALL" --trigger E150 --color Gold [--small] [--extra "1500 10"]   pixel-exact letters
  preview STRING|fx.txt [--size 96x16] --fire W23:150 [--fire S10@600:80] [--latch E101] [--hw 40]
          [--ms 3000] [--shapes xml --atlas png] [--gif rom.gif] -o out.gif [--sheet sheet.png]
"""
import sys, re, json, argparse, math, random

PALETTE = """black=000000 white=FFFFFF red=FF0000 lime=00FF00 blue=0000FF yellow=FFFF00 cyan=00FFFF magenta=FF00FF
silver=C0C0C0 gray=808080 olive=808000 green=008000 purple=800080 teal=008080 navy=000080 dark_red=8B0000
firebrick=B22222 crimson=DC143C tomato=FF6347 coral=FF7F50 indian_red=CD5C5C light_coral=F08080
dark_salmon=E9967A salmon=FA8072 light_salmon=FFA07A orange_red=FF4500 dark_orange=FF8C00 orange=FFA500
gold=FFD700 dark_golden_rod=B8860B golden_rod=DAA520 pale_golden_rod=EEE8AA dark_khaki=BDB76B khaki=F0E68C
yellow_green=9ACD32 dark_olive_green=556B2F olive_drab=6B8E23 lawn_green=7CFC00 green_yellow=ADFF2F
dark_green=006400 forest_green=228B22 lime_green=32CD32 light_green=90EE90 pale_green=98FB98
dark_sea_green=8FBC8F medium_spring_green=00FA9A spring_green=00FF7F sea_green=2E8B57 medium_sea_green=3CB371
light_sea_green=20B2AA dark_slate_gray=2F4F4F dark_cyan=008B8B aqua=00FFFF light_cyan=E0FFFF
dark_turquoise=00CED1 turquoise=40E0D0 medium_turquoise=48D1CC pale_turquoise=AFEEEE powder_blue=B0E0E6
cadet_blue=5F9EA0 steel_blue=4682B4 deep_sky_blue=00BFFF dodger_blue=1E90FF light_blue=ADD8E6 sky_blue=87CEEB
light_sky_blue=87CEFA midnight_blue=191970 dark_blue=00008B medium_blue=0000CD royal_blue=4169E1
blue_violet=8A2BE2 indigo=4B0082 dark_slate_blue=483D8B slate_blue=6A5ACD medium_slate_blue=7B68EE
medium_purple=9370DB dark_magenta=8B008B dark_violet=9400D3 dark_orchid=9932CC medium_orchid=BA55D3
thistle=D8BFD8 plum=DDA0DD violet=EE82EE orchid=DA70D6 medium_violet_red=C71585 pale_violet_red=DB7093
deep_pink=FF1493 light_pink=FFB6C1 pink=FFC0CB antique_white=FAEBD7 beige=F5F5DC bisque=FFE4C4
lemon_chiffon=FFFACD light_yellow=FFFFE0 peru=CD853F sandy_brown=F4A460 tan=D2B48C rosy_brown=BC8F8F
moccasin=FFE4B5 navajo_white=FFDEAD peach_puff=FFDAB9 misty_rose=FFE4E1 lavender_blush=FFF0F5 papaya_whip=FFEFD5
slate_gray=708090 light_slate_gray=778899 light_steel_blue=B0C4DE lavender=E6E6FA dim_gray=696969"""
# Builder-palette names; only some exist in their INI (see below)
MAYBE = """brown=800000 chart_reuse=7FFF00 medium_aqua_marine=66CDAA aqua_marine=7FFFD4 corn_flower_blue=6495ED
corn_silk=FFF8DC light_golden_rod=FAFAD2 saddle_brown=8B4513 sienna=A0522D chocolate=D2691E burly_wood=DEB887
dark_gray=A9A9A9 amber=FFBF00 maroon=800000 chartreuse=7FFF00 aquamarine=7FFFD4 cornflower_blue=6495ED
fuchsia=FF00FF hot_pink=FF69B4 blanched_almond=FFEBCD wheat=F5DEB3 cornsilk=FFF8DC burlywood=DEB887 linen=FAF0E6
old_lace=FDF5E6 seashell=FFF5EE mint_cream=F5FFFA floral_white=FFFAF0 alice_blue=F0F8FF ghost_white=F8F8FF
honeydew=F0FFF0 ivory=FFFFF0 azure=F0FFFF snow=FFFAFA gainsboro=DCDCDC light_gray=D3D3D3 white_smoke=F5F5F5"""
COLORS = dict(p.split("=") for p in PALETTE.split())
UNSURE = dict(p.split("=") for p in MAYBE.split())
# verified 2026-11-23: their INI [Colors DOF] = PALETTE + the first 13 MAYBE names below; the rest of MAYBE is NOT valid
COLORS.update({n: UNSURE[n] for n in "brown chart_reuse medium_aqua_marine aqua_marine corn_flower_blue corn_silk "
               "light_golden_rod saddle_brown sienna chocolate burly_wood dark_gray amber".split()})
SUGGEST = dict(p.split("=") for p in """maroon=brown fuchsia=magenta chartreuse=chart_reuse cornflower_blue=corn_flower_blue aquamarine=aqua_marine
burlywood=burly_wood cornsilk=corn_silk hot_pink=deep_pink white_smoke=white light_gray=silver light_grey=silver
grey=gray dark_grey=dark_gray honeydew=light_cyan ivory=light_yellow snow=white ghost_white=lavender
alice_blue=lavender azure=light_cyan gainsboro=silver wheat=navajo_white linen=antique_white
old_lace=antique_white seashell=misty_rose mint_cream=light_cyan floral_white=antique_white
blanched_almond=bisque rebecca_purple=dark_orchid darkblue=dark_blue darkgreen=dark_green dodgerblue=dodger_blue
golden_yellow=gold dark_sea=dark_sea_green deep_cyan=dark_cyan""".split())
TOYS = {1:"Start Button",8:"Flipper Left",9:"Flipper Right",10:"8 Bumper Center",11:"8 Bumper Left",12:"8 Bumper Right",
 13:"8 Bumper Back",14:"Knocker",15:"Shaker",16:"Gear",17:"Slingshot Left",18:"Slingshot Right",19:"Strobe",
 20:"3 Flasher Left",21:"3 Flasher Center",22:"3 Flasher Right",23:"5 Flasher Outside Left",24:"5 Flasher Left",
 25:"5 Flasher Center",26:"5 Flasher Right",27:"5 Flasher Outside Right",28:"RGB Flippers",29:"Exit",30:"Beacon",
 31:"RGB Undercab Smart",32:"Fan",33:"10 Bumper Middle Left",34:"10 Bumper Middle Center",35:"10 Bumper Middle Right",
 36:"10 Bumper Back Left",37:"10 Bumper Back Center",38:"10 Bumper Back Right",43:"Authentic Launch Ball",62:"Topper Bell",
 72:"RGB Undercab Complex",73:"RGB Left Magnasave",74:"PF Left Flashers MX",75:"PF Right Flashers MX",76:"PF Back Flashers MX",
 80:"PF Left Effects MX",81:"PF Right Effects MX",82:"PF Back Strobe MX",83:"PF Back Effects MX",84:"PF Back Beacon MX",
 85:"Flipper Button MX",87:"PF Back PBX MX",89:"Fire Button",90:"RGB Right Magnasave",91:"Magnasave Left MX",
 92:"Magnasave Right MX",96:"RGB Undercab Complex MX",106:"RGB Fire Button",107:"Fire MX",108:"Launch Ball MX",
 110:"Custom MX 1",111:"Custom MX 2",114:"Speaker MX",116:"PF Left Effects MX HD",117:"PF Right Effects MX HD",
 118:"PF Back Effects MX HD",119:"PF Logo Effects MX HD",120:"PF Logo Effects MX SD",121:"PF Left Flashers MX HD",
 122:"PF Right Flashers MX HD",123:"PF Back Flashers MX HD",124:"Custom MX 3",125:"Custom MX 4"}

CABINET = {"size": "96x16", "toy": "110", "hw": 40}  # Cabinet4.xml "HD matrix": 96x16, output 13 = Combo6; Brightness 40 (was 25 until 2026-11-23)
# DOF Curve.cs SwissLizardsLedCurve (FadingCurveName of every strip in their Cabinet4.xml)
CURVE = [int(x) for x in """0 1 1 1 1 1 1 2 2 2 2 3 3 3 4 4 4 5 5 5 6 6 7 7 8 8 9 9 10 10 11 11 12 12 13 13 14 14 15 15 16 16 17 17 18 18
19 19 20 20 21 21 22 22 23 23 24 24 25 25 26 27 28 29 30 30 31 32 33 34 35 36 36 37 38 39 40 41 42 43 43 44 45 46 47 48 49 50
51 52 52 53 54 55 56 57 58 59 60 61 62 63 64 65 66 67 68 69 70 71 72 73 74 75 76 77 78 79 80 81 82 83 84 85 86 88 89 90 91 92
93 94 95 96 97 98 99 100 102 103 104 105 106 107 108 109 110 112 113 114 115 116 117 119 120 121 122 123 124 126 127 128 129
130 132 133 134 135 136 138 139 140 141 142 144 145 146 147 149 150 151 152 154 155 156 158 159 160 161 162 164 165 167 168
169 171 172 173 174 176 177 178 180 181 182 184 185 187 188 189 191 192 193 195 196 197 199 200 202 203 204 206 207 208 210
211 213 214 216 217 218 220 221 223 224 226 227 228 230 231 233 234 236 237 239 240 242 243 245 246 248 249 251 252 254 255""".split()]
def hw_out(v, b=40):  # LedStrip.SetOutputData: FadingTable[v], then * Brightness^2.2 (gamma), truncated to a byte
    return int(CURVE[max(0, min(255, int(v)))] * (b / 100) ** 2.2)
def hw_rgb(rgb, b=40): return tuple(hw_out(c, b) for c in rgb[:3])

def isint(s): return re.fullmatch(r"-?\d+", s) is not None
def split_layers(s):  # DOF SplitSettings: '/' outside brackets
    out, depth, cur = [], 0, ""
    for ch in s:
        depth += (ch == "(") - (ch == ")")
        if ch == "/" and depth <= 0: out.append(cur); cur = ""; depth = 0
        else: cur += ch
    out.append(cur)
    return [x.strip() for x in out if x.strip()]

def parse(raw, colors=COLORS):
    """Return dict of settings + errors(list) per DOF rules. errors => DOF drops this layer."""
    d = dict(raw=raw, trig="", color=None, color2=None, blinkflag=0, blink_ms=0, bpw=50, bl=0, dur=0, wait=0, mind=0, maxd=0,
             ext=0, fu=0, fd=0, layer=None, al=0, at=0, aw=100, ah=100, speed=100, speed_set=False, accel=0, dir=None,
             afden=0, afmin=0, afmax=0, affade=0, shp=None, plasma=False, aps=100, apd=100, bitmap=False, abl=0, abt=0,
             abw=-1, abh=-1, abf=0, aac=0, aaf_ms=30, aad="F", aas=1, aab="L", invert=False, nobool=False, inten=None,
             err=[], warn=[], fixed_on=False, vars=[])
    s = raw.strip()
    if s.startswith("("):
        dep = 0
        for i, ch in enumerate(s):
            dep += (ch == "(") - (ch == ")")
            if dep == 0: break
        if dep: d["err"].append("condition has no closing bracket"); return d
        d["trig"], s = s[:i + 1].upper(), s[i + 1:].strip()
    else:
        m = re.match(r"\S+(\s*\|\s*\S+)*", s)
        trig = re.sub(r"\s+", "", m.group(0)).upper(); s = s[m.end():].strip(); d["trig"] = trig
        if trig in ("ON", "1"): d["fixed_on"] = True
        elif trig in ("B", "BLINK"): d["fixed_on"] = True; d["blinkflag"] = -1; d["blink_ms"] = 1000
        elif trig in ("OFF", "0"): d["warn"].append("trigger OFF/0: layer disabled")
        else:
            for e in trig.split("|"):
                if not (len(e) > 1 and ((e[0] == "$" and re.fullmatch(r"\w+", e[1:])) or (e[0] in "LWSGMNEDCB" and isint(e[1:])))):
                    d["err"].append(f"bad trigger '{e}' (expected ON, W/S/L/E<n>, $Name, a|b list or (condition))")
    ints = 0
    for p in s.split():
        u = p.upper(); n2, n3 = u[2:], u[3:]
        if u == "BLINK":
            if d["dur"]: d["warn"].append("a number BEFORE Blink is a duration and Blink resets the interval to 1000 ms; write 'Blink <ms>' or '<total_ms> <count>'")
            d["blinkflag"] = -1; d["blink_ms"] = 1000
        elif u == "INVERT": d["invert"] = True
        elif u == "NOBOOL": d["nobool"] = True
        elif u[:3] == "APS" and isint(n3): d["aps"] = int(n3); d["plasma"] = True
        elif u[:3] == "APD" and isint(n3): d["apd"] = int(n3); d["plasma"] = True
        elif u[:3] == "APC" and len(u) > 3: d["color2"] = n3.lower(); d["plasma"] = True
        elif u[:3] == "SHP" and len(u) > 3: d["shp"] = n3.lower()
        elif u[:3] in ("ABT", "ABL", "ABW", "ABH", "ABF") and isint(n3): d[u[:3].lower()] = int(n3); d["bitmap"] = True
        elif u[:3] == "AAS" and isint(n3): d["aas"] = int(n3); d["bitmap"] = True
        elif u[:3] == "AAC" and isint(n3): d["aac"] = int(n3); d["bitmap"] = True
        elif u[:3] == "AAF" and isint(n3): d["aaf_ms"] = 1000 // max(10, int(n3)); d["bitmap"] = True
        elif len(u) == 4 and u[:3] == "AAD" and u[3] in "FRD": d["aad"] = u[3]; d["bitmap"] = True
        elif len(u) == 4 and u[:3] == "AAB" and u[3] in "OLC": d["aab"] = u[3]; d["bitmap"] = True
        elif u[:5] in ("AFDEN", "AFMIN", "AFMAX") and isint(u[5:]): d[u[:5].lower()] = int(u[5:])
        elif u[:6] == "AFFADE" and isint(u[6:]): d["affade"] = int(u[6:])
        elif u[:2] in ("AT", "AL", "AW", "AH") and isint(n2): d[u[:2].lower()] = max(0, min(100, int(n2)))
        elif u[:2] == "AA" and isint(n2): d["accel"] = int(n2)
        elif u[:3] == "ASA" and isint(n3): d["accel"] = int(n3)
        elif u[:2] == "AS" and isint(n2): d["speed"] = max(1, min(10000, int(n2))); d["speed_set"] = True
        elif u[:3] == "ASS" and isint(n3): d["speed"] = max(1, min(10000, int(n3))); d["speed_set"] = True
        elif len(u) > 5 and u[:3] == "ASS" and u.endswith("MS") and isint(u[3:-2]):
            d["speed"] = max(10, min(100000, 100000 // max(1, int(u[3:-2])))); d["speed_set"] = True
        elif len(u) == 3 and u[:2] == "AD" and u[2] in "LRUD": d["dir"] = u[2]
        elif len(u) == 4 and u[:3] == "ASD" and u[3] in "LRUD": d["dir"] = u[3]
        elif u[:3] == "MAX" and isint(n3): d["maxd"] = int(n3)
        elif u[:4] == "BNPW" and isint(u[4:]): d["warn"].append("BNPW (nested blink) not simulated")
        elif u[:3] == "BNP" and isint(n3): d["warn"].append("BNP (nested blink) not simulated")
        elif u[:3] == "BPW" and isint(n3): d["bpw"] = max(1, min(99, int(n3)))
        elif u[:3] == "BL#" and re.fullmatch(r"[0-9A-F]+", n3): d["bl"] = min(255, int(n3, 16))
        elif u[:1] == "E" and isint(u[1:]): d["ext"] = int(u[1:])
        elif u[:2] == "I#" and re.fullmatch(r"[0-9A-F]+", n2): d["inten"] = min(255, int(n2, 16))
        elif u[:1] == "I" and isint(u[1:]): d["inten"] = int(min(48, int(u[1:])) * 5.3125)
        elif u[:1] == "L" and isint(u[1:]): d["layer"] = int(u[1:])
        elif u[:1] == "W" and isint(u[1:]): d["wait"] = int(u[1:])
        elif u[:1] == "M" and isint(u[1:]): d["mind"] = int(u[1:])
        elif u[:1] == "F" and isint(u[1:]): d["fu"] = d["fd"] = int(u[1:])
        elif u[:2] == "FU" and isint(n2): d["fu"] = int(n2)
        elif u[:2] == "FD" and isint(n2): d["fd"] = int(n2)
        elif isint(u):
            if ints == 0:
                if d["blinkflag"] == -1: d["blink_ms"] = max(1, int(u)); d["dur"] = 0
                else: d["dur"] = max(1, int(u))
            elif ints == 1:
                if d["blinkflag"] != -1:  # '<total_ms> <count>' (no Blink keyword) = count flashes
                    cnt = max(1, int(u)); d["blinkflag"] = cnt
                    if d["dur"] > 0: d["blink_ms"] = max(1, d["dur"] // cnt); d["dur"] = 0
                else: d["warn"].append(f"'{p}' after 'Blink <ms>' is IGNORED by DOF; for N flashes write '<total_ms> <N>' without Blink")
            else: d["err"].append(f"more than 2 bare numbers ('{p}')")
            ints += 1
        elif re.fullmatch(r"@\w+@", p): d["vars"].append(p)  # Config Tool variable, expanded at Generate
        elif u.startswith("#"):
            if re.fullmatch(r"#[0-9A-F]{6,8}", u): d["color"] = u
            else: d["err"].append(f"bad hex color '{p}' (#rrggbb or #rrggbbaa)")
        elif len(u) > 2 and re.fullmatch(r"[A-Z_]+", u): d["color"] = u.lower()
        else:
            hint = ""
            if re.fullmatch(r"ASSMS\d+", u): hint = f" - DOF wants ASS{u[5:]}MS (the Builder writes ASSMS<n>, which DOF rejects)"
            elif re.fullmatch(r"BL\d+", u): hint = " - decimal BL<n> never parses in DOF; use BL#<hex>"
            elif re.fullmatch(r"[A-Z]\d+", u): hint = " - looks like a second trigger; triggers go first, joined with |"
            d["err"].append(f"unparseable token '{p}'{hint}")
    return d

def kind(d):
    if d["vars"]: return "variable"
    if d["shp"]: return "shape"
    if d["bitmap"]: return "bitmap"
    if d["plasma"]: return "plasma"
    if d["color"] is None: return "none"
    if d["dir"]: return "shift"
    if d["afden"] > 0: return "flicker"
    return "color"

def color_rgb(name, colors=COLORS):
    if not name: return None
    if name.startswith("#"):
        h = name[1:]; a = int(h[6:8], 16) if len(h) == 8 else 255
        return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)
    h = colors.get(name.lower())
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 255) if h else None

def lint_string(s, colors=COLORS, shapes=None, label="", hw=CABINET["hw"], size=CABINET["size"]):
    layers = split_layers(s); out = []; nerr = 0; MW, MH = map(int, size.lower().split("x"))
    for i, raw in enumerate(layers, 1):
        d = parse(raw, colors); k = kind(d); E, W = list(d["err"]), list(d["warn"])
        if d["color"] and not d["color"].startswith("#") and d["color"] not in colors:
            (W if k in ("shape", "bitmap") else E).append(f"color '{d['color']}' not in palette -> " +
                ("ignored" if k in ("shape", "bitmap") else "DOF builds NO effect for this layer") +
                (f" - use {SUGGEST[d['color']].capitalize()}" if d["color"] in SUGGEST else ""))
        if d["color"] and d["color"].startswith("#"): W.append("hex color: fine in DOF; confirm the Config Tool keeps it")
        if d["color2"] and not d["color2"].startswith("#"):
            hx = colors.get(d["color2"]) or colors.get(SUGGEST.get(d["color2"], ""))
            E.append(f"APC{d['color2']}: DOF never looks up a color NAME after APC (Configurator.cs only parses hex) -> "
                     "second plasma color is PURE GREEN" + (f" - write APC#{hx[:6]}" if hx else " - write APC#RRGGBB")
                     + (" (#000000 = transparent black)" if hx and hx[:6] == "000000" else ""))
        if k == "variable": W.append(f"uses {' '.join(d['vars'])}: expanded by the Config Tool, not checked/previewed")
        if k == "none": E.append("no color on a matrix layer (and no shape/bitmap/plasma) -> nothing is drawn")
        if d["shp"] and shapes is not None and d["shp"] not in shapes: E.append(f"shape '{d['shp']}' not in your shapes file")
        if k == "shape":
            if d["dir"] or d["speed_set"]: W.append("SHP + AD/AS: shape layers never move in DOF (shape wins); motion ignored")
            if d["afden"]: W.append("SHP + AFDEN: sparkle ignored on shape layers")
        if k in ("bitmap", "plasma") and (d["dir"] or d["afden"]): W.append(f"{k} layer: AD/AS/AFDEN ignored")
        if k == "bitmap" and d["color"]: W.append("bitmap on an RGB matrix uses the GIF's own colors; color ignored")
        if k == "shift" and d["afden"]: W.append("AD + AFDEN: DOF builds a SHIFT effect; sparkle ignored (split into two layers)")
        if d["speed_set"] and not d["dir"] and k not in ("shape", "bitmap", "plasma"): W.append("AS/ASS without ADx: no motion")
        if d["inten"] is not None and d["color"]: W.append("I<n> is ignored when a color is given (dim with a darker color)")
        if k == "plasma":
            if d["apd"] < 28: W.append(f"APD{d['apd']}: DOF uses APD/28 (integer) -> 0 = flat color wash, no plasma pattern")
            elif d["apd"] < 56: W.append(f"APD{d['apd']}: radial term is 0 below APD56 -> simple stripes")
        if k == "flicker" and not (1 <= d["afden"] <= 99): W.append("AFDEN clamps to 1-99")
        if d["blinkflag"] == -1 and re.match(r"^[WSE]\d", d["trig"]) and not (d["mind"] or d["dur"]):
            W.append("Blink only runs while the trigger is on: fine for held switches, but a short pulse needs M<ms> (e.g. M1500)")
        t = d["trig"]
        if re.match(r"^[WS]\d", t) and d["fu"] > 150 and not (d["dur"] or d["mind"] or d["blinkflag"]):
            W.append(f"FU{d['fu']} on a short switch/solenoid pulse with no duration/M: may never reach full brightness")
        if k == "shift" and (t in ("ON", "1") or t.startswith("L")) and not d["blinkflag"]:
            W.append("shift on a held trigger just fills the area and stays; add Blink or a duration for moving bands")
        if d["al"] + d["aw"] > 100 or d["at"] + d["ah"] > 100: W.append("area runs past the edge; it is clipped")
        if k == "shape" and not d["color"]:
            W.append("SHP with no color: DOF paints the atlas pixels as they are, black included, so the whole area is opaque")
        rgb = color_rgb(d["color"], colors) if k in ("color", "shift", "flicker", "shape", "plasma") else None
        if hw and rgb and max(rgb[:3]) > 0:
            o = hw_rgb(rgb, hw); top = hw_out(255, hw)
            if max(o) <= max(2, top // 10): W.append(f"at Brightness {hw} {d['color'].capitalize()} outputs {o} of max {top}: "
                                     + ("INVISIBLE" if max(o) == 0 else "barely visible") + " - use a brighter color")
        nerr += bool(E)
        out.append((i, raw, k, d, E, W))
    # same L + overlapping pixels: DOF writes (not blends) into one layer array, so the last write wins
    # and an effect that ends clears its whole area in that layer, even under another effect that is still on
    seen = {}
    for i, raw, k, d, E, W in out:
        if E or d["vars"]: continue
        lay = d["layer"] if d["layer"] is not None else i  # DOF default L = position in the string
        l, t, r, b = area(d, MW, MH)
        for j, (l2, t2, r2, b2) in seen.get(lay, []):
            if l <= r2 and l2 <= r and t <= b2 and t2 <= b:
                W.append(f"shares L{lay} with #{j} on overlapping pixels: if both can be on at once, the last write "
                         "wins and the one that ends blanks the area (DOF writes, not blends, in a layer) - use its own L"); break
        seen.setdefault(lay, []).append((i, (l, t, r, b)))
    # layer map
    for i, raw, k, d, E, W in out:
        lay = d["layer"] if d["layer"] is not None else i
        tag = ("WRONG" if all(e.startswith("APC") for e in E) else "DROPPED") if E else k
        print(f"{label}#{i:<3} L{lay:<4} {d['trig']:<10} {tag:<8} {raw}")
        for e in E: print(f"      ERROR: {e}")
        for w in W: print(f"      warn:  {w}")
    print(f"{label}{len(out)} layers, {nerr} would be dropped by DOF")
    return nerr

def load_ini_colors(path):
    cols, on = {}, False
    for line in open(path, encoding="utf-8", errors="ignore"):
        line = line.strip()
        if line.lower() == "[colors dof]": on = True; continue
        if on and line.startswith("["): break
        if on and "=" in line:
            n, v = line.split("=", 1); v = v.strip().lstrip("#")
            if len(v) >= 6: cols[n.strip().lower()] = v[:6].upper()
    return cols or COLORS

def load_shapes(path):
    import xml.etree.ElementTree as ET
    shapes = {}
    for el in ET.parse(path).getroot().iter():
        if el.tag in ("Shape", "ShapeAnimated"):
            g = {c.tag.lower(): (c.text or "").strip() for c in el}
            if g.get("name"): shapes[g["name"].lower()] = g
    return shapes

# ---------------------------------------------------------------- JSON
def toy_cat(n):
    l = n.lower()
    for k, v in (("mx", "mx"), ("rgb", "rgb"), ("flasher", "flasher"), ("bumper", "bumper"), ("strobe", "strobe"), ("beacon", "strobe")):
        if re.search(r"\b" + k + r"\b" if k in ("mx", "rgb") else k, l): return v
    return "solenoid" if re.search("knocker|shaker|gear|sling|fan|bell|topper|chime", l) else "other"

def cmd_inspect(a):
    j = json.load(open(a.json, encoding="utf-8"))
    print(f"table: {j.get('table')}  rom: {j.get('rom')}  aliases: {j.get('rom_aliases','')}")
    xref = {}
    for tid, e in sorted(j["config"].items(), key=lambda kv: int(re.sub(r'\D', '', kv[0]) or 0)):
        u = (e.get("user") or "").strip(); pub = (e.get("public") or "").strip()
        lay = split_layers(u); trigs = []
        for r in lay:
            t = parse(r)["trig"]
            if t not in trigs: trigs.append(t)
            for x in t.split("|"): xref.setdefault(x, set()).add(e.get("toy", tid))
        mod = " *modded" if "public" in e and u != pub else ""
        print(f"P:{tid:<4} {e.get('toy',''):<26} [{toy_cat(e.get('toy',''))}] {len(lay):>3} layers{mod}  {' '.join(trigs)[:110]}")
    print("\ntrigger -> toys (infer what each switch/solenoid/event is):")
    for t in sorted(xref, key=lambda x: (x[:1], int(re.sub(r'\D', '', x) or 0))):
        print(f"  {t:<8} {', '.join(sorted(xref[t]))}")

def cmd_set(a):
    j = json.load(open(a.json, encoding="utf-8")); key = str(a.toy)
    if not key.isdigit():
        key = next((k for k, v in j["config"].items() if v.get("toy", "").lower() == key.lower()),
                   next((str(i) for i, n in TOYS.items() if n.lower() == key.lower()), None)) or sys.exit(f"unknown toy {a.toy}")
    new = split_layers(open(a.file, encoding="utf-8").read().replace("\n", "/"))
    bad = sum(1 for r in new if parse(r)["err"])
    if bad and not a.force: sys.exit(f"{bad} new layer(s) fail DOF parsing; run lint (or --force)")
    e = j["config"].get(key)
    if e is None:
        e = {"toy": TOYS.get(int(key), f"Toy {key}"), "user": ""}
        if any("public" in v for v in j["config"].values()): e["public"] = ""
        j["config"][key] = e
    old = split_layers(e.get("user") or "")
    if a.mode == "replace": old = []
    elif a.mode == "replace-triggers":
        nt = {parse(r)["trig"] for r in new}; old = [r for r in old if parse(r)["trig"] not in nt]
    e["user"] = "/".join(old + new)
    json.dump(j, open(a.out, "w", encoding="utf-8"), indent=4)
    print(f"P:{key} {e['toy']}: {len(old)} kept + {len(new)} new = {len(old)+len(new)} layers -> {a.out}")

def pct_span(p0, p1, N):
    """Pixel range p0..p1 (inclusive) on an N-pixel axis -> (start%, size%) that DOF maps back exactly.
    DOF: first = floor(N*A/100), last = floor(N*(A+S)/100), clamped to N-1 (MatrixEffectBase.cs)."""
    A = -(-100 * p0 // N); E = 100 if p1 >= N - 1 else -(-100 * p1 // N)
    while A < 100 and N * A // 100 < p0: A += 1
    ok = N * A // 100 == p0 and min(N - 1, N * E // 100) == p1
    return A, max(0, E - A), ok

def px_area(x0, x1, y0, y1, W, H):
    al, aw, ok1 = pct_span(x0, x1, W); at, ah, ok2 = pct_span(y0, y1, H)
    return f"AL{al} AW{aw} AT{at} AH{ah}", ok1 and ok2

def cmd_px(a):
    W, H = map(int, a.size.lower().split("x"))
    def rng(s, N):
        x = [int(v) for v in s.split("-")]; return (x[0], x[-1]) if 0 <= x[0] <= x[-1] < N else sys.exit(f"bad range {s} for {N} px")
    boxes = []
    if a.cols or a.rows:
        nc, nr = a.cols or 1, a.rows or 1
        for r in range(nr):
            for c in range(nc): boxes.append((c * W // nc, (c + 1) * W // nc - 1, r * H // nr, (r + 1) * H // nr - 1))
    else:
        x0, x1 = rng(a.xr, W); y0, y1 = rng(a.yr, H) if a.yr else (0, H - 1); boxes.append((x0, x1, y0, y1))
    for x0, x1, y0, y1 in boxes:
        s, ok = px_area(x0, x1, y0, y1, W, H)
        print(f"x {x0:>3}-{x1:<3} y {y0:>2}-{y1:<2} ({x1-x0+1}x{y1-y0+1} px)  {s}" + ("" if ok else "   (not exactly addressable: nearest)"))

def cmd_hw(a):
    names = [n.lower() for n in a.colors] or list(COLORS)
    top = hw_out(255, a.hw); print(f"Brightness {a.hw}: output = SwissLizards[v] x {(a.hw/100)**2.2:.4f} -> 0..{top} per channel "
          f"({top + 1} steps); input below {min(v for v in range(256) if hw_out(v, a.hw)) if top else 256} is OFF")
    rows = [(n, color_rgb(n)) for n in names]
    for n, c in sorted(rows, key=lambda r: -sum(hw_rgb(r[1], a.hw)) if r[1] else 0):
        if not c: print(f"  {n:<22} unknown color"); continue
        o = hw_rgb(c, a.hw); lost = "".join("RGB"[q] for q in range(3) if c[q] and not o[q])
        print(f"  {n.capitalize():<22} #{COLORS.get(n, '')} -> {o}" + (f"  loses {lost}" if lost else ""))

def cmd_text(a):
    """Pixel-exact text from the user's glyph shapes: integer scale, every glyph on whole pixels, crisp on the 96x16.
    'A|B' = two lines. Picks the tallest fit: LetterLarge (7x8 bold) or Letter (7x7 thin), x1..x4; digits SHPNumber,
    punctuation by name. Overlapping cells get different L (DOF overwrites inside one layer)."""
    W, H = map(int, a.size.lower().split("x"))
    lines = a.text.upper().split("|")
    def items(ln, small):
        out = []
        for ch in ln:
            if ch == " ": out.append((None, 3, 0)); continue
            if ch.isalpha(): name = ("Letter" if small else "LetterLarge") + ch
            elif ch.isdigit(): name = "Number" + ch
            elif ch in PUNCT: name = PUNCT[ch]
            else: sys.exit(f"no shape for '{ch}'")
            g = GLYPHS[name.lower()]; out.append((name, glyph_width(g), len(g)))
        return out
    def layout(L, s, gap, lgap):
        res = []
        for its in L:
            x, cells = 0, []
            for name, w, h in its:
                if name: cells.append((name, x, h))
                x += w * s + (gap if name else 0)
            res.append((cells, max([cx + 7 * s for _, cx, _ in cells] or [0]), max([h for _, _, h in cells] or [7]) * s))
        return res, sum(r[2] for r in res) + (len(L) - 1) * lgap
    cands = []
    for small in ([True] if a.small else [False] if a.large else [False, True]):
        L = [items(ln, small) for ln in lines]
        for s in ([a.scale] if a.scale else [4, 3, 2, 1]):
            for gap in ([a.gap] if a.gap is not None else [s, 1]):
                for lgap in ([max(1, s // 2), 0] if len(lines) > 1 else [0]):
                    res, th = layout(L, s, gap, lgap)
                    if all(lw <= W for _, lw, _ in res) and th <= H:
                        cands.append((max(r[2] for r in res), not small, gap, lgap, s, small, res, th))
    if not cands: sys.exit("does not fit even at 1x: split into lines with '|', or scroll words with W delays")
    _, _, gap, lgap, s, small, res, th = max(cands, key=lambda c: c[:4])
    y = a.top if a.top is not None else (H - th) // 2; out, placed = [], []
    for cells, lw, lh in res:
        x0 = a.x if a.x is not None else (W - lw) // 2
        for name, cx, h in cells:
            X, Y = x0 + cx, y + (lh - h * s)  # bottom-align 7-row glyphs with 8-row letters
            box = (X, X + 7 * s - 1, Y, Y + h * s - 1)
            k = 0
            while any(b[4] == k and box[0] <= b[1] and b[0] <= box[1] and box[2] <= b[3] and b[2] <= box[3] for b in placed): k += 1
            placed.append(box + (k,))
            ar, ok = px_area(*box, W, H)
            out.append(f"{a.trigger} {a.color} {a.extra} {ar} SHP{name} L{a.layer + k}".replace("  ", " ")
                       + ("" if ok else "  # not pixel-exact"))
        y += lh + lgap
    print(f"# {'Letter' if small else 'LetterLarge'} {s}x, {gap} px gap, {len(lines)} line(s), {th} px tall, "
          f"L{a.layer}-L{a.layer + max(p[4] for p in placed)}", file=sys.stderr)
    print("\n".join(out) if a.lines else "/".join(out))

def ini_rows(path):
    """the user's DirectOutputConfig30.ini -> header outputs and {rom: {toyname: string}}.
    DOF rule: a column holding RGB settings uses 3 outputs, a '0' column uses 1."""
    txt = open(path, encoding="utf-8", errors="ignore").read().replace("\r", "")
    body = txt.split("[Config DOF]", 1)[1].strip().split("\n")
    hdr = [h.strip('"') for h in body[0].lstrip("# ").split(",")][1:]
    names = {i + 1: h for i, h in enumerate(hdr) if h}
    def csv(l):
        out, dep, cur = [], 0, ""
        for ch in l:
            dep += (ch == "(") - (ch == ")")
            if ch == "," and dep <= 0: out.append(cur); cur = ""; dep = 0
            else: cur += ch
        return out + [cur]
    rows = {}
    for l in body[1:]:
        if not l.strip() or l.startswith(("#", "[")): continue
        c = csv(l); o = 1; rows[c[0].strip().lower()] = r = {}
        for v in c[1:]:
            v = v.strip()
            if v in ("0", ""): o += 1; continue
            r[names.get(o, f"output{o}")] = v; o += 3
    return names, rows

def cmd_ini(a):
    names, rows = ini_rows(a.ini)
    print("outputs:", ", ".join(f"{k}-{k+2}={v}" for k, v in names.items()))
    if a.empty:
        miss = sorted(r for r, m in rows.items() if a.empty not in m)
        print(f"{len(miss)} of {len(rows)} ROMs have nothing on {a.empty}" + (":" if a.list else " (add --list to print them)"))
        if a.list: print(" ".join(miss))
    for rom in a.rom:
        m = rows.get(rom.lower())
        print(f"\n== {rom}: " + ("not in this INI" if m is None else "") )
        for k, v in (m or {}).items():
            ls = sorted({(parse(r)["layer"] if parse(r)["layer"] is not None else i) for i, r in enumerate(split_layers(v), 1)})
            print(f"  [{k}] {v}\n      layers used: {' '.join(f'L{x}' for x in ls)}")

def cmd_rom(a):
    import xml.etree.ElementTree as ET
    q = a.name.lower()
    for m in ET.parse(a.xml).getroot().iter("Mapping"):
        t, r = (m.findtext("TableName") or "").strip(), (m.findtext("RomName") or "").strip()
        if q in t.lower() or q == r.lower(): print(f"{t:<55} -> {r}")

# ---------------------------------------------------------------- PREVIEW
DT = 10  # ms per simulation tick
# Glyphs copied pixel-for-pixel from the user's DirectOutputShapes.png: one hex byte per row, bit6 = left column.
# Cells are 7 wide, glyphs left-aligned (I is 2 wide, M/W/N/G 7). LetterLarge = 7x8 bold; Letter, Number, punctuation = 7x7.
# NumberLarge*/<punct>Large exist in their file but are identical to the plain ones.
_GL = {"letterlarge": ("ABCDEFGHIJKLMNOPQRSTUVWXYZ", 8, """183c66667e666666786666786666667c1c3660606060361c786c666666666c787c6060786060607c7e606078606060601e3360606763331f
6666667e666666666060606060606060060606060666663c66666c78786c6666606060606060607e63777f7f6b63636363737b6f67636363
3c6666666666663c7c66667c606060603c666666666e3c0e7c66667c6c6666663c6660381c06663c7e181818181818186666666666667e3e
6666666666663c18636363636b7f776366663c18183c66666666663c181818187e060c181830607e"""),
       "letter": ("ABCDEFGHIJKLMNOPQRSTUVWXYZ", 7, """3844447c44444478444478444478384440404044387048444444487078404070404078784040704040403c40404c4444384444447c444444
40404040404040080808080848304448506050484440404040404078446c5454444444444464544c44443844444444443870484870404040
3844444444483478444478504844384440380444387c10101010101044444444444438444444282828104141412a2a141444442810284444
444428281010107c04081020407c"""),
       "number": ("0123456789", 7, """38444444444438103050101010103048081020407830480810084830040c1424447e047c407804044438384040784444387c040408081010
384444384444383844443c040438""")}
GLYPHS = {}
for _f, (_cs, _h, _hex) in _GL.items():
    _hex = _hex.replace("\n", "")
    for _k, _c in enumerate(_cs): GLYPHS[_f + _c.lower()] = [int(_hex[(_k * _h + r) * 2:(_k * _h + r) * 2 + 2], 16) for r in range(_h)]
for _p in """Exclamation:60606060600060 QuestionMark:38440408100010 Period:00000000000040 Comma:00000000004040 Colon:00000040000040 Plus:0010107c101000 Minus:0000007c000000 Equals:00007800780000 ForwardSlash:01020408102040 Apostrophe:40400000000000 Percent:01220408102240 AtSymbol:1e214d5351510e""".split():
    _n, _hx = _p.split(":"); GLYPHS[_n.lower()] = [int(_hx[r * 2:r * 2 + 2], 16) for r in range(7)]
for _n in list(GLYPHS):
    if _n.startswith("number") or not _n.startswith("letter"): GLYPHS.setdefault(_n.replace("number", "numberlarge") if _n.startswith("number") else _n + "large", GLYPHS[_n])
PUNCT = {"!": "Exclamation", "?": "QuestionMark", ".": "Period", ",": "Comma", ":": "Colon", "+": "Plus", "-": "Minus",
         "=": "Equals", "/": "ForwardSlash", "'": "Apostrophe", "%": "Percent", "@": "AtSymbol"}
def glyph_width(rows): m = 0; [m := m | r for r in rows]; return max((x + 1 for x in range(7) if m >> (6 - x) & 1), default=0)

def chain(d, trig_on):
    """DOF wrapper chain: FullRange>Invert>Delay>Extend>Min>Max>Duration>Blink>Fade -> base. Returns 0..255 per tick."""
    n = len(trig_on); v = [255 if x else 0 for x in trig_on]
    if d["invert"]: v = [255 - x for x in v]
    w = d["wait"] // DT; v = [0] * w + v[:n - w] if w else v
    if d["ext"]:
        e = d["ext"] // DT; last = -10**9; o = []
        for i in range(n):
            if v[i]: last = i
            o.append(255 if v[i] or i - last <= e else 0)
        v = o
    if d["mind"]:
        m = d["mind"] // DT; start = None; o = []
        for i in range(n):
            if v[i] and (i == 0 or not v[i - 1]): start = i
            o.append(255 if v[i] or (start is not None and i - start < m) else 0)
        v = o
    if d["maxd"]:
        m = d["maxd"] // DT; start = None; o = []
        for i in range(n):
            if v[i] and (i == 0 or not v[i - 1]): start = i
            o.append(255 if v[i] and i - start < m else 0)
        v = o
    blinking = d["blinkflag"] != 0
    dur = d["dur"] or (((d["blinkflag"] * 2 - 1) * d["blink_ms"] // 2 + 1) if d["blinkflag"] > 0 else 0)
    if dur:
        m = dur // DT; start = None; o = []
        for i in range(n):
            if v[i] and (i == 0 or not v[i - 1]): start = i
            o.append(255 if start is not None and i - start < m else 0)
        v = o
    if blinking:
        on = max(1, d["blink_ms"] * d["bpw"] // 100 // DT); off = max(1, d["blink_ms"] * (100 - d["bpw"]) // 100 // DT)
        start = None; o = []
        for i in range(n):
            if v[i] and (i == 0 or not v[i - 1]): start = i
            o.append((255 if (i - start) % (on + off) < on else d["bl"]) if v[i] else 0)
        v = o
    if d["fu"] or d["fd"]:
        cur, tgt, step, o = 0.0, 0, 0.0, []
        for i in range(n):
            if v[i] != tgt:
                tgt = v[i]; du = d["fu"] if cur < tgt else d["fd"]; steps = int(du / 30) if du > 0 else 0
                step = (tgt - cur) / steps if steps else (tgt - cur)
            if i % 3 == 0 and cur != tgt:
                cur += step
                if (step > 0 and cur > tgt) or (step < 0 and cur < tgt): cur = tgt
            o.append(int(cur))
        v = o
    return v

def area(d, W, H):
    l = min(W - 1, int(W / 100 * d["al"])); t = min(H - 1, int(H / 100 * d["at"]))
    r = min(W - 1, int(W / 100 * min(100, d["al"] + d["aw"]))); b = min(H - 1, int(H / 100 * min(100, d["at"] + d["ah"])))
    return l, t, r, b

def render(layers_src, W, H, fires, latch, total, shapes=None, atlas=None, gif=None, with_on=True, seed=7):
    random.seed(seed); n = total // DT
    rows = []
    for i, raw in enumerate(split_layers(layers_src), 1):
        d = parse(raw)
        if d["err"] or d["vars"]: continue
        trs = d["trig"].split("|")
        on = [False] * n
        if d["fixed_on"]: on = [with_on] * n
        for t in trs:
            if t in latch: on = [True] * n
            for (ft, st, ln) in fires:
                if ft == t:
                    for k in range(st // DT, min(n, (st + ln) // DT)): on[k] = True
        if not any(on): continue
        v = chain(d, on); ons, last = [], 0
        for t_, x in enumerate(v):  # tick when this layer last switched on (animations restart there)
            if x and (t_ == 0 or not v[t_ - 1]): last = t_
            ons.append(last)
        rows.append((d["layer"] if d["layer"] is not None else i, i, d, v, ons))
    rows.sort(key=lambda r: (r[0], r[1]))
    frames = []; state = {}
    for fi in range(0, n, 3):  # 30 ms frames
        img = [[(0.0, 0.0, 0.0)] * W for _ in range(H)]
        for lay, idx, d, v, ons in rows:
            age = (fi - ons[fi]) * DT
            k = kind(d); l, t, r, b = area(d, W, H); aw, ah = r - l + 1, b - t + 1
            col = color_rgb(d["color"]) or (255, 255, 255, 255)
            px = {}
            if k == "color":
                if v[fi]:
                    for y in range(t, b + 1):
                        for x in range(l, r + 1): px[(x, y)] = (col, v[fi] / 255 * col[3] / 255)
            elif k == "shift":
                N = aw if d["dir"] in "LR" else ah; sp = N * d["speed"] / 100 / 1000  # elements per ms
                for e in range(N):
                    ti = fi - int(e / sp / DT) if sp > 0 else -1
                    val = v[ti] if ti >= 0 else 0
                    if not val: continue
                    a = val / 255 * col[3] / 255
                    if d["dir"] == "R": cells = [(l + e, y) for y in range(t, b + 1)]
                    elif d["dir"] == "L": cells = [(r - e, y) for y in range(t, b + 1)]
                    elif d["dir"] == "D": cells = [(x, t + e) for x in range(l, r + 1)]
                    else: cells = [(x, b - e) for x in range(l, r + 1)]
                    for c in cells: px[c] = (col, a)
            elif k == "flicker":
                st = state.setdefault(idx, [])
                cells = [(x, y) for y in range(t, b + 1) for x in range(l, r + 1)]
                now = fi * DT; st[:] = [o for o in st if o[1] > now]
                if v[fi]:
                    want = max(1, len(cells) * min(99, d["afden"]) // 100)
                    mn = d["afmin"] or 60; mx = max(mn, d["afmax"] or 150)
                    while len(st) < want: st.append((random.choice(cells), now + random.randint(mn, mx), now))
                    for c, end, beg in st:
                        a = 1.0
                        if d["affade"]: a = min(1, (now - beg) / d["affade"], (end - now) / d["affade"])
                        px[c] = (col, max(0, a) * v[fi] / 255)
            elif k == "plasma":
                if v[fi]:
                    tm = state.get(idx, 0.0) + d["aps"] / 2000; state[idx] = tm
                    c2 = (color_rgb(d["color2"]) if (d["color2"] or "").startswith("#") else None) or (0, 255, 0, 255)
                    c1 = color_rgb(d["color"]) or (255, 0, 0, 255)
                    if d["color2"] and d["color2"].startswith("#") and len(d["color2"]) == 7 and d["color2"][1:] == "000000": c2 = (0, 0, 0, 0)
                    S = 1 / max(aw, ah); den = d["apd"] // 28; den2 = d["apd"] // 56
                    for X in range(aw):
                        xx = S * X; w1 = math.sin(xx * math.pi * den + tm); w2 = xx * math.sin(tm / 2.567)
                        for Y in range(ah):
                            yy = S * Y; V = w1 + math.sin(math.pi * den * (w2 + yy * math.cos(tm)) + tm)
                            cx = xx + .5 * math.sin(tm / 1.1767); cy = yy + .5 * math.cos(tm / 1.833371)
                            V += math.sin(math.sqrt((math.pi * den2) ** 2 * (cx * cx + cy * cy) + 1) + tm)
                            V = max(0, min(1, (V + 3) / 6)); bv = (math.sin(V * math.pi * 2 + tm) + 1) / 2
                            c = tuple(int(bv * c1[q] + (1 - bv) * c2[q]) for q in range(3)) + (255,)
                            ba = (bv * c1[3] + (1 - bv) * c2[3]) / 255
                            px[(l + X, t + Y)] = (c, ba * V * v[fi] / 255)
                else: state[idx] = 0.0
            elif k == "shape" and v[fi]:
                mask = shape_mask(d["shp"], aw, ah, age, shapes, atlas, bool(d["color"]))
                for (X, Y), lum in mask.items():
                    c = col if d["color"] else lum[1]
                    px[(l + X, t + Y)] = (c, lum[0] * v[fi] / 255)
            elif k == "bitmap" and v[fi] and gif is not None:
                for (X, Y), c in bitmap_px(d, gif, aw, ah, age).items(): px[(l + X, t + Y)] = (c, v[fi] / 255)
            for (x, y), (c, a) in px.items():
                if 0 <= x < W and 0 <= y < H and a > 0:
                    o = img[y][x]; img[y][x] = tuple(o[q] * (1 - a) + c[q] * a for q in range(3))
        frames.append(img)
    return frames

def shape_mask(name, aw, ah, ms, shapes, atlas, colored=True):
    """-> {(x, y): (alpha, rgba)} as DOF draws it. With a color (RGBAMatrixColorScaleShapeEffect): alpha = mean(R,G,B)/255,
    so black is transparent. Without one (RGBAMatrixBitmapEffect): atlas pixels as they are, black included (opaque).
    Scaling = BlendPixels (area average), so integer scales stay crisp."""
    from PIL import Image
    crop = None
    if shapes and atlas is not None and name in shapes:
        g = shapes[name]; bl, bt = int(g.get("bitmapleft", 0)), int(g.get("bitmaptop", 0))
        bw, bh = int(g.get("bitmapwidth", 8)), int(g.get("bitmapheight", 8))
        cnt = int(g.get("animationframecount") or g.get("animationstepcount") or 1); fd = int(g.get("animationframedurationms", 30) or 30)
        step = int(g.get("animationstepsize", bw) or bw); dr = (g.get("animationstepdirection") or "R")[:1].upper()
        f = (ms // fd) % cnt if cnt > 1 else 0
        if dr == "D": bt += f * step
        else: bl += f * step
        crop = atlas.crop((bl, bt, bl + bw, bt + bh))
    elif name in GLYPHS:
        rows = GLYPHS[name]; crop = Image.new("RGBA", (7, len(rows)), (0, 0, 0, 255))
        for Y, v in enumerate(rows):
            for X in range(7):
                if v >> (6 - X) & 1: crop.putpixel((X, Y), (255, 255, 255, 255))
    out = {}
    if crop is not None:
        crop = crop.resize((aw, ah), Image.BOX)
        for Y in range(ah):
            for X in range(aw):
                p = crop.getpixel((X, Y))
                if colored:
                    lum = sum(p[:3]) / 765
                    if lum > 0.004: out[(X, Y)] = (lum, (255, 255, 255, 255))
                else: out[(X, Y)] = ((p[3] if len(p) > 3 else 255) / 255, tuple(p[:3]) + (255,))
        return out
    for X in range(aw):  # unknown shape: outline box placeholder
        out[(X, 0)] = out[(X, ah - 1)] = (0.6, (255, 255, 255, 255))
    for Y in range(ah): out[(0, Y)] = out[(aw - 1, Y)] = (0.6, (255, 255, 255, 255))
    return out

def bitmap_px(d, gif, aw, ah, ms):
    from PIL import ImageSequence
    frames = gif["frames"]; f = d["abf"]; l, t = d["abl"], d["abt"]
    if d["aac"] > 1:
        step = (ms // d["aaf_ms"]); step = min(step, d["aac"] - 1) if d["aab"] == "O" else step % d["aac"]
        if d["aad"] == "F": f += step * d["aas"]
        elif d["aad"] == "R": l += step * d["aas"]
        else: t += step * d["aas"]
    im = frames[min(f, len(frames) - 1)]
    w = d["abw"] if d["abw"] > 0 else im.width - l; h = d["abh"] if d["abh"] > 0 else im.height - t
    crop = im.crop((l, t, l + w, t + h)).resize((aw, ah))
    return {(X, Y): crop.getpixel((X, Y))[:3] + (255,) for Y in range(ah) for X in range(aw) if max(crop.getpixel((X, Y))[:3]) > 8}

def save(frames, W, H, out, sheet, scale=6, hw=0):
    """hw=Brightness%: show what the LEDs emit (curve x brightness, truncated), as perceived relative to the matrix's
    own maximum (out/max ** 1/2.2 on screen). hw=0 shows the raw blended values."""
    from PIL import Image, ImageDraw
    top = hw_out(255, hw) if hw else 255
    lut = [int(255 * (hw_out(v, hw) / top) ** (1 / 2.2)) if hw and top else v for v in range(256)]
    def draw(img):
        im = Image.new("RGB", (W * scale, H * scale), (8, 8, 8)); dr = ImageDraw.Draw(im)
        for y in range(H):
            for x in range(W):
                c = tuple(lut[int(max(0, min(255, q)))] for q in img[y][x]); c = c if max(c) > 3 else (24, 24, 24)
                dr.ellipse((x * scale + 1, y * scale + 1, x * scale + scale - 1, y * scale + scale - 1), fill=c)
        return im
    ims = [draw(f) for f in frames]
    if out: ims[0].save(out, save_all=True, append_images=ims[1:], duration=30, loop=0)
    if sheet:
        pick = ims[::max(1, len(ims) // 12)][:12]; cols = 3; rws = (len(pick) + cols - 1) // cols
        sh = Image.new("RGB", (cols * (W * scale + 10), rws * (H * scale + 24)), (40, 40, 40)); dr = ImageDraw.Draw(sh)
        step = max(1, len(ims) // 12)
        for i, im in enumerate(pick):
            x, y = (i % cols) * (W * scale + 10), (i // cols) * (H * scale + 24)
            sh.paste(im, (x, y + 18)); dr.text((x + 2, y + 2), f"t={i * step * 30} ms" + (f"  (cabinet view, Brightness {hw})" if hw and i == 0 else ""), fill=(255, 255, 0))
        sh.save(sheet)

def main():
    ap = argparse.ArgumentParser(); sp = ap.add_subparsers(dest="cmd", required=True)
    p = sp.add_parser("lint"); p.add_argument("src"); p.add_argument("--toy"); p.add_argument("--ini"); p.add_argument("--shapes")
    p.add_argument("--hw", type=int, default=CABINET["hw"]); p.add_argument("--size", default=CABINET["size"])
    p = sp.add_parser("inspect"); p.add_argument("json")
    p = sp.add_parser("set"); p.add_argument("json"); p.add_argument("--toy", default=CABINET["toy"]); p.add_argument("--file", required=True)
    p.add_argument("--mode", default="append", choices=["append", "replace", "replace-triggers"]); p.add_argument("-o", "--out", required=True)
    p.add_argument("--force", action="store_true")
    p = sp.add_parser("text"); p.add_argument("text"); p.add_argument("--trigger", required=True); p.add_argument("--color", default="White")
    p.add_argument("--size", default=CABINET["size"]); p.add_argument("--small", action="store_true"); p.add_argument("--large", action="store_true"); p.add_argument("--scale", type=int)
    p.add_argument("--gap", type=int, help="px between glyphs (default = scale, tightened to 1 if needed)")
    p.add_argument("--top", type=int, help="top pixel row (default centred)"); p.add_argument("--x", type=int, help="left pixel (default centred)")
    p.add_argument("--layer", type=int, default=90); p.add_argument("--extra", default=""); p.add_argument("--lines", action="store_true")
    p = sp.add_parser("px"); p.add_argument("xr", nargs="?", default="0-95"); p.add_argument("yr", nargs="?")
    p.add_argument("--size", default=CABINET["size"]); p.add_argument("--cols", type=int); p.add_argument("--rows", type=int)
    p = sp.add_parser("hw"); p.add_argument("colors", nargs="*"); p.add_argument("--hw", type=int, default=CABINET["hw"])
    p = sp.add_parser("ini"); p.add_argument("ini"); p.add_argument("rom", nargs="*"); p.add_argument("--empty"); p.add_argument("--list", action="store_true")
    p = sp.add_parser("rom"); p.add_argument("xml"); p.add_argument("name")
    p = sp.add_parser("preview"); p.add_argument("src"); p.add_argument("--size", default=CABINET["size"]); p.add_argument("--fire", action="append", default=[])
    p.add_argument("--latch", action="append", default=[]); p.add_argument("--ms", type=int, default=3000); p.add_argument("--no-on", action="store_true")
    p.add_argument("--shapes"); p.add_argument("--atlas"); p.add_argument("--gif"); p.add_argument("-o", "--out"); p.add_argument("--sheet")
    p.add_argument("--scale", type=int, default=6); p.add_argument("--hw", type=int, default=CABINET["hw"], help="Brightness %%; 0 = raw view")
    a = ap.parse_args()
    if a.cmd == "inspect": return cmd_inspect(a)
    if a.cmd == "set": return cmd_set(a)
    if a.cmd == "text": return cmd_text(a)
    if a.cmd == "ini": return cmd_ini(a)
    if a.cmd == "rom": return cmd_rom(a)
    if a.cmd == "px": return cmd_px(a)
    if a.cmd == "hw": return cmd_hw(a)
    src = a.src
    try: src = open(a.src, encoding="utf-8").read()
    except OSError: pass
    if a.cmd == "lint":
        colors = load_ini_colors(a.ini) if a.ini else COLORS
        shapes = set(load_shapes(a.shapes)) if a.shapes else None
        if src.lstrip().startswith("{"):
            j = json.loads(src); bad = 0
            for tid, e in j["config"].items():
                if (a.toy and tid != str(a.toy)) or (not a.toy and toy_cat(e.get("toy", "")) != "mx"): continue
                print(f"== P:{tid} {e.get('toy')}"); bad += lint_string(e.get("user") or "", colors, shapes, "", a.hw, a.size)
            sys.exit(1 if bad else 0)
        sys.exit(1 if lint_string(src.replace("\n", "/"), colors, shapes, "", a.hw, a.size) else 0)
    W, H = map(int, a.size.lower().split("x")); fires = []
    for f in a.fire:
        m = re.fullmatch(r"([^@:]+)(?:@(\d+))?(?::(\d+))?", f.strip())
        fires.append((m.group(1).upper(), int(m.group(2) or 0), int(m.group(3) or 100)))
    shapes = load_shapes(a.shapes) if a.shapes else None
    atlas = None; gif = None
    if a.atlas:
        from PIL import Image; atlas = Image.open(a.atlas).convert("RGBA")
    if a.gif:
        from PIL import Image, ImageSequence
        gif = {"frames": [fr.convert("RGB") for fr in ImageSequence.Iterator(Image.open(a.gif))]}
    frames = render(src.replace("\n", "/"), W, H, fires, [x.upper() for x in a.latch], a.ms, shapes, atlas, gif, not a.no_on)
    save(frames, W, H, a.out, a.sheet, a.scale, a.hw)
    print(f"{len(frames)} frames @30ms, {W}x{H} -> {a.out or ''} {a.sheet or ''}")

if __name__ == "__main__":
    main()
```

## 8. Pre-delivery checklist

- [ ] Layers go to Custom MX 1 (110) on the 96×16, and their L numbers avoid what `ini` shows on Combo6 for this ROM.
- [ ] Every trigger used is identified (inspect, script or manual). There are no effects on always-closed switches unless they are duration one-shots.
- [ ] `lint` shows 0 ERRORs on the final JSON toy, with `--ini` and `--shapes` when I have their files. Every warn is understood.
- [ ] Overlapping layers have different L numbers (no `shares L` warnings in my strings).
- [ ] Previewed in cabinet view (default `--hw 40`); nothing important relies on the darkest colors (under ~8 of 33) or on fade tails.
- [ ] Every layer has an explicit `L` inside the right band. One-shots carry a duration; held effects use `M`/`Max` on purpose.
- [ ] Sheets for the main events, plus one overlap test, were viewed and the speeds feel right. (Band length = on-ms × AS / 1000 % of area; crossing = 100000 / AS ms.)
- [ ] The JSON keeps `table`, `rom`, `rom_aliases`, every other toy and the `public` strings untouched. The file is named `<rom>_hdmx_config.json`.
- [ ] The reply includes the JSON (attach), one or two preview GIFs, the event table, the import steps, and any E-code map the table script needs.

## 9. Originals: adding E-codes to the script and putting it back into the .vpx (vpxtool)

Use this when a no-ROM original sends too few DOF events (no modes, multiballs, ramps, drain, attract). First done on Beetlejuice: Showtime, Dec 2026. The user approved building and running vpxtool in the workspace for this.

**Patch the script**
- Extract it with `vpxtool extractvbs` or olefile (the `CODE` record in `GameStg/GameData`). Map the existing `DOF n` / `SoundFXDOF(..., n, ...)` calls by sub before adding anything.
- Keep every existing code. Put new codes in an unused range (Beetlejuice: 150-252) and never reuse one code for two meanings.
- Insert one-liners `DOF n, DOFPulse 'DOFX` with a Python patcher. Anchor each one on the event's own DMD/message line or sub, and assert that each anchor matches exactly once inside its sub. Tag every added line `'DOFX`.
- Mode-running states (held codes): add a `DOFXWatch` sub, called from a timer that always runs (RealTime-style). Throttle it with `GameTime` (every 100 ms), and send `DOFOn`/`DOFOff` only when a state changes. This survives every way a mode can end.
- To give each mission its own effect without DOF conditions, send a per-mission shot code from the mission's progress sub (`DOF 240 + NewBattle, DOFPulse`).
- For testing, deliver `<table name>.vbs` next to the .vpx: VPX runs it instead of the internal script. Tell the user to delete it once the script is inside the table, or it keeps overriding new versions.

**Build vpxtool (not preinstalled)**
- `add_repo` francisdb/vpxtool (read). The anonymous clone works: `GIT_LFS_SKIP_SMUDGE=1 git clone --depth 1 https://github.com/francisdb/vpxtool`.
- The workspace has rustc 1.97, and static.rust-lang.org is blocked. Every `vpin` release declares rust-version 1.98, so build with `cargo build --release -j 2 --ignore-rust-version` (about 2-5 min).
- `wavefront-obj-io` 0.3.1 uses `core::fmt::NumBuffer` (needs 1.98). Copy it from `~/.cargo/registry/src/*/wavefront-obj-io-0.3.1` to `/home/claude/patches/wavefront-obj-io`. Replace its two lines `let mut buf = core::fmt::NumBuffer::new();` / `out.extend_from_slice(self.format_into(&mut buf).as_bytes());` with `out.extend_from_slice(self.to_string().as_bytes());`. Then add `[patch.crates-io] wavefront-obj-io = { path = "/home/claude/patches/wavefront-obj-io" }` to vpxtool's Cargo.toml. Binary: `target/release/vpxtool`.

**Put the script into the table (always on a copy)**
1. `vpxtool verify --json original.vpx`. It must show `valid: true`, which proves its MAC maths matches the VPX that saved the file.
2. Copy the table, put the patched script next to the copy under the same name, and run `vpxtool importvbs copy.vpx`.
3. `vpxtool verify --json copy.vpx` again; `mac` must equal `computed_mac`.
4. Run `extractvbs` on a second copy and `cmp` the result with the patch file.
5. With olefile, confirm that only `GameStg/GameData` and `GameStg/MAC` differ from the original.
6. Send the .vpx (about 200 MB) with SendUserFile.

VPX's own route also works if the build is not possible: paste the script into the editor's Script window and save, and VPX rebuilds the MAC itself.