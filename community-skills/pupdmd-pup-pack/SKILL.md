---
name: "pupdmd-pup-pack"
description: "Use when the user wants a PuP-Pack where PuPDMD does the scoring for a VPX or Future Pinball table: pack folders and .pup files, PuPDMD script, HUD and labels, splash videos from their clips, artwork, testing."
---

# PuPDMD PuP-Pack builder: working reference

> Written by a community table builder for their own use with an AI assistant, and shared so it can help others. "The user" is the person the assistant works with. Table names such as Southpaw, Adventure and 2 in 1 are the author's own projects, kept as examples.

The user wants PuP-Packs whose **PuPDMD does all the scoring** for a table: score, player, ball, credits, mode messages, splash videos and attract mode all drawn by PinUP Player, with no ROM DMD, FlexDMD or directB2S score reels. They supply the video clips and sometimes the artwork; other times they ask me to make the artwork. I hand back a ready **PuP-Pack folder** for `PinUPSystem\PUPVideos\<pGameName>`, the **PuPDMD script block** for the table, and a short delivery note.

Where this comes from (get your own copies from their makers):
- `PUPDMD_Reference_v13\PinUpPlayerReference.txt` and `PinUp Player DMD v1.3.pdf` (NailBuster's API reference for labels, pages and animations).
- `PUPDMDFramework_Starter_v1_1` = `PUPDMD_Framework_v1.txt` plus the `MyFirstPuP` starter pack. Its art is **Goonies** themed: a 4:1 DMD at 1920x480 with `@Welcome`, `@GameOver`, `Sloth`, `DMDHeyYouGuys`, `TranslateMap`, `BoneOrgan` and `DataGadget` splashes, a `goonies.png` frame and the five starter fonts.
- `FP_table_authors_V1.mp4` (28 min): NailBuster builds that starter into a VPX example table. Splashes are about 3 s, the DMD frame PNG is made in paint.net, and the timer runs at 250 ms.
- `PuP_Talk_2023_03_08_Intro_into_pup_authoring_V1.mp4` (83 min): the newer **myFirstPuPDMD** v3 starter on a FullDMD with a HUD PNG, PopUnder/PopOver screens and `@` media. NailBuster tests every label helper live in the VPX debugger's Immediate Window.
- Four release tables they called "examples that execute PuPDMD very well": **JP's Space Cadet GE** (Funkatron101; v1 framework on FullDMD screen 5, everything through `triggers.pup` E-events), **Last Dragon**, **King of the Hill** and **Big Trouble in Little China** (MerlinRTP / ZandysArcade / JoePicasso). The last three use the v3.0 BETA helper library, `ScreenType.txt` layouts, `playevent` from script, a queue system and a 4-player HUD.
- `PupColorPick.exe`: NailBuster's colour picker that gives the integer to paste.
- Web: NailBuster's wiki (`pup_dmd`, `pup_capture`, `puppack_troubleshoot`, `pup_terms`), TerryRed's desktop guide on vpuniverse, and vpinball.com forum threads. Discord can't be searched from here, and Reddit had nothing usable.

## 0. Example setup, and what to settle first

> **Example only.** The settings below describe one builder's cabinet: its folders, LED outputs, matrix size, brightness and installed files. Yours will differ. Read your own files and replace these values before using them.

- VPX: `C:\vPinball\VisualPinball\VPinballX.exe`. PinUP is most likely at `C:\vPinball\PinUPSystem\PUPVideos`, but **confirm** this before writing anything there.
- The cabinet PC runs an older Windows 10 and is kept **offline**. Tables reach it by USB. The pack therefore has to be completely self-contained: fonts in `FONTS`, no downloads, no Scorbit.
- **Ask once per new project** if it isn't known. Save the answers to memory only if they say to:
  1. **Displays.** Is there a backglass screen, and a DMD? If a DMD: real 128x32, 4:1 LCD or 16:9 FullDMD. Is there a topper? This decides the default option set and whether the PuPDMD lives on screen 5 (FullDMD, 1920x1080 art) or screen 1 (4:1, 1920x480 art).
  2. **Backglass.** A PuP video/image backglass (the pack's screen 2), or their own directB2S? If the directB2S stays, PuP screen 2 goes Off, because B2S draws over PuP.
  3. **PinUP version on the cabinet** (1.4.x / 1.5 / 2.0). The v3 helpers (borders, pulses, GIF labels) need 1.5 or newer.
- Related skills: **vpx-table-builder** (rules and no-ROM scripting; its Orbital section is a different framework, don't mix the two), **vpx-build-lessons** (script-load gates, wine harness, delivery-note template), **b2s-backglass-designer** (directB2S), **dof-hd-matrix-effects** (keep PuP E-numbers clear of their DOF numbers).

## 1. How PinUP and PuPDMD fit together

**PuP displays** are numbered windows. Their position and size come from the cabinet's `PinUpPlayer.ini`, which is set in PinUP's "Configure Displays". The pack never sets pixel positions.
- 0 Topper, 1 DMD (4:1), 2 Backglass, 3 Playfield, 4 Music, 5 FullDMD (16:9), 6–10 others (6 is usually Callouts).
- **11–19 have no default position.** They exist only through `CustomPos`, laid over another display. Use them for layers. NailBuster's wiki says to keep new layers on 11–19, because Popper uses 5–10.

**Two ways to make PuP do something**, and the good tables use both:
1. **Pack triggers.** The script calls `PuPEvent 520`, which sends `B2SData "E520"`, and every active row in `triggers.pup` whose Trigger is `E520` fires. The media and its screen live in the pack, so the screen can be changed without touching the script (Space Cadet works this way).
2. **Direct script calls**: `playlistplayex`, `playevent`, `LabelSet`, `LabelShowPage`, `SendMSG`. Use these for anything dynamic, such as score text, counters, or a numbered clip picked in code (Last Dragon, KOTH, BTILC).

**PuPDMD** is a *text/image overlay* on one PuP display: one overlay per display, started with `LabelInit`. **Labels** have a name, a font, a size as a percent of display height, a colour, an alignment and a position in %, and a **page**. `LabelShowPage pDMD, n, secs` shows one page. `secs = 0` makes it the default page. `secs > 0` makes it a splash that returns to the default page by itself. Page 0 must stay empty and serves as the "blank" page.

The **layer stack** on a FullDMD, from back to front:
1. Background loop video (`SetBG`) on screen 5.
2. HUD frame PNG: a `PuPOverlays` file fired by a D0 row. NailBuster's 2023 starter plays it with `normal` and Space Cadet with `SetBG`; both work. A `PuPFrames` PNG is NailBuster's v1 backdrop frame.
3. Screen 11 **PopUnder** (`ForcePopBack`, CustomPos `5,0,0,100,100`): event video under the labels, so the score stays readable.
4. The labels.
5. Screen 12 **PopOver** (`ForcePop`, same CustomPos): a full takeover above everything.

**`@` file prefix.** A media file whose name starts with `@` (`@GameOver.mp4`) hides the label overlay and HUD while it plays, and they come back by themselves when it ends. With `useDMDVideos = False` the player gets the text version instead, so **every splash needs text that still makes sense on its own**.

## 2. Which framework to build on

| | v1 framework (`PUPDMD_Framework_v1.txt`, Space Cadet GE) | v3.0 BETA helpers (Last Dragon, KOTH, BTILC, the 2023 talk) |
|---|---|---|
| Message call | `pupDMDDisplay id, "L1^L2^L3", video, secs, flash, priority`, with lines split by `^`, `"text\|colour"` per line, and special ids `shownum`, `target`, `highscore` | Their own subs, e.g. `pDMDSplashTwoLines` plus a queue to clear labels later |
| Pages | 1 scores, 2 big line, 3 three lines, 4 two lines, 5 target letters, 6 counter, 7 high scores | Nearly everything on page 1, shown and hidden label by label. In the 2023 talk NailBuster treats pages as secondary to labels |
| Coordinates | % of the display | `pupCreateLabel` takes **1920x1080 frame pixels**, converted by `pTranslatePos` (`pUseFramePos = 1`) |
| Extras | flash, scroll, zoom | borders and shadows, pulse/zoom/wiggle/fade/move, number count-up, GIF/APNG image labels, gradients, rotation, `` `u` `` (keep current text), audio ducking |
| Timer | `pupDMDUpdate` at 250 ms runs score refresh, priority reset and attract | Optional; they refresh on change from `AddScore` |
| Needs | any PinUP | PinUP 1.5+ (they check `GetVersion` or the file version of `PinUPDisplayX.exe`) |

**Default:** NailBuster's v1 framework core on **FullDMD screen 5**, with PopUnder 11, PopOver 12, Callouts 6 and Music 4, plus your own small label helpers.

> **The framework is NailBuster's and isn't included here.** Take `PUPDMD_Framework_v1.txt` from your own copy of the PuPDMD starter pack (NailBuster's PinUP wiki). Names in this skill that your copy doesn't have, such as `pDMDStartGame`, `pDMDScorePop` and `pPlayUnder`, are helpers to write for your table with the calls in section 5.1. The toolkit's own `TableMaker/modules/pup.vbs` is a separate, working example that draws the score with those calls.

Worth doing in your copy:
- check the line-3 split: v1 has `InStr("^", pText)` with the arguments reversed;
- name the colours `pcWhite` etc. so they can't clash with a table's own `cWhite` constants;
- give every label a black outline;
- send only the values that changed on the score page;
- add a null player, so the table still plays where PinUP isn't installed.

**For a 4:1 DMD**, set `pDMD = 1`, make the media 1920x480, and switch to the v1 LCD sizes: score 60 %, side labels 20 %, splash lines 30–40 %, target letters 80 %. The v1 file's three layout blocks (RealDMD / LCD / FULL) are the reference. A **real 128x32 DMD** needs the v1 RealDMD path: `PUPDMDControl.DMD` mirroring, `setScreenEx pDMD,0,0,128,32,0`, and `SendMSG` FN 33 and FN 32 with `FQ:3` (no anti-aliasing).

## 3. Workflow for a new pack

1. **Brief.**
   - Get the table name and `pGameName`, which is the PUPVideos folder name. Keep it short, with no spaces or commas. It is usually the table's `cGameName`.
   - Get the display answers from section 0.
   - **List the events that need media.** Go through the rules, typically: startup, attract, coin, game start, ball start/launch, skill shot, ball save, ball lost, extra ball, shoot again, tilt warning and tilt, each mode start/progress/complete/fail, jackpot, super jackpot, multiball start/end, combos, high score, game over, match.
   - For each event, decide **what shows**: a text splash, a video under the HUD, a video over it, or a callout sound. Also decide its **priority**.
2. **Event plan table.** Columns: Event | PuPEvent number | screen (5/11/12/6/4/2/0) | playlist folder | file, or "" for random | priority | PlayAction | text fallback. Show it to the user before building if there are more than about ten rows.
   - Number PuP events from **E500 up**. **E101–E199 are DOF territory** in their tables: a `DOF 101` call reaches PinUP through B2S and would fire a PuP E101 row too. Space Cadet keeps its DOF on E101–E155 and E350–E368 and its PuP on other numbers.
3. **Media intake.**
   - Probe every clip they send: `prep_pup_media.py probe`.
   - Look at a contact sheet (`sheet`) so I know what's in each clip before naming it.
   - Trim and normalise into the right folders (section 7). Name numbered variants `BallLost1.mp4 … BallLostN.mp4` so a random playlist can pick one.
4. **Scaffold the pack** with `make_pup_pack.py` (Appendix D) from a JSON spec. It writes the folders, `playlists.pup`, four option sets (Desktop / 2 Screen FullDMD on Backglass / 3 Screen / 4 Screen with Topper) with their `.bat` files and `ScreenType.txt`, the `usePuPDriver.ini` choice and `EditThisPuPPack.bat`. All files are CRLF. Re-running it never touches media.
5. **Script.**
   - Paste the framework from your own copy under `Option Explicit`, with your helpers below it.
   - Set `pGameName` and the fonts.
   - Connect the framework's score update to the table's own score, player, ball and credit variables.
   - Add a Timer named exactly **`pupDMDUpdate`**: 250 ms, enabled. Never go under 200.
   - Put **`PuPInit` as the last line of `Table1_Init`**, after the B2S/controller start.
   - Call the hooks from the game code (section 5.6).
   - Put a `PuPEvent n` / `pupDMDDisplay …` at every event in the plan.
   - Check the merged script for duplicate Sub names (`PuPEvent`, `pUpdateScores` etc. may already exist). In VBScript the last copy wins without any warning.
6. **Artwork** (section 8): the HUD PNG, backgrounds, backglass, topper, and text splashes where no clip exists.
7. **Gates** (section 9): `pup_lint.py --script --media` with 0 errors, then `pup_harness.py` with RESULT PASS, then the vpx-build-lessons script gates for the table itself.
8. **Deliver** (section 12).

## 4. Pack files reference

All are plain ANSI CSV with **CRLF** endings, no BOM, a header line and no blank lines at the end. Trailing blank lines in `screens.pup` make PuPPackEditor throw an access violation. **A comma inside a value needs quotes**, so keep commas out of file names altogether.

### playlists.pup
```
ScreenNum,Folder,Des,AlphaSort,RestSeconds,Volume,Priority
0,Background,,0,-1,100,0
0,BallLost,,0,-1,100,0
0,Callouts,,0,2,100,0
```
- One row per media folder. Every release pack uses ScreenNum 0. It doesn't restrict which screen can play the playlist.
- **AlphaSort 0 = shuffle/random, 1 = name order.** Use 1 for sequences named `001.mp4` …
- **RestSeconds** is the minimum gap before the same playlist plays again when asked for "next file". NailBuster's starter uses 30, the release packs use -1 (no rest), and Space Cadet's DMDSplash uses 6. Use it to stop a callout firing on every pop-bumper hit.
- Triggers can only use playlists listed here. A folder played only from script must be listed here or added in script with `PuPlayer.playlistadd screen,"Folder",sort,rest` (Last Dragon adds about 30 that way).
- Special folder names that PinUP treats specially:
  - `PuPOverlays`: 32-bit PNG overlay.
  - `PuPFrames`: 32-bit PNG background frame.
  - `PUPAlphas`: PNG with alpha blend (1.4.5+).
  - `PuPShapes`: 24-bit BMP, where pixel 0,0 sets the transparent colour.
  - `FONTS`: every TTF in it loads at start.
  - `PuP-Pack_Options`: the layout sets.

### screens.pup
```
ScreenNum,ScreenDes,PlayList,PlayFile,Loopit,Active,Priority,CustomPos
2,Backglass,,,0,ForceBack,,
4,Music,,,0,MusicOnly,,
5,FullDMD,,,0,ForceBack,,
6,Callouts,,,0,MusicOnly,,
11,PopUnderHUD,,,0,ForcePopBack,,"5,0,0,100,100"
12,PopOverHUD,,,0,ForcePop,,"5,0,0,100,100"
```
**Active** modes:
- **Off**: not used.
- **Show**: default behaviour from the ini.
- **ForceOn**: kept on top and always playing. On a single-screen desktop, at least one screen must be ForceOn.
- **ForcePop**: on top, and the window opens and closes with each video.
- **ForceBack**: kept open behind the other PuP screens.
- **ForcePopBack**: behind, and opens and closes per video.
- **MusicOnly**: audio, no window.

Other columns:
- **CustomPos** `"ref,x,y,w,h"`: lay this screen over display `ref` at x/y/w/h as a % of that display. Keep 16:9 content at a 16:9 w/h.
  - The 2-screen option in Space Cadet puts the FullDMD on the backglass at `"2,15,30,70,70"`.
  - Last Dragon fits screen 11 inside its HUD window at `"5,9.4,1.9,81.1,79.5"`.
  - BTILC's alpha-splash screen has a sixth value: `"5,0,0,100,100,6"`. Its meaning isn't documented, so copy it only together with that pattern.
- PlayList/PlayFile: a default background for the screen. The release packs leave these empty and set backgrounds with D0 triggers instead.
- Loopit is always 0. The Priority column is usually empty.

### triggers.pup
```
ID,Active,Descript,Trigger,ScreenNum,PlayList,PlayFile,Volume,Priority,Length,Counter,RestSeconds,Loop,Defaults
1,1,"Startup FullDMD background",D0,5,Background,Background.mp4,,1,,,,SetBG,0
2,1,"Startup HUD frame",D0,5,PuPOverlays,HUD.png,,1,,,,normal,0
3,1,"Ball lost",E502,11,BallLost,,100,90,,,,normal,0
4,1,"Jackpot",E503,12,Jackpot,Jackpot1.mp4,100,70,,,,SkipSamePrty,0
```
- **Trigger**: `D0` fires once at pack start. `E<n>` is a script event (`B2SData "E"&n`). From the editor's Help tab, the other letters are S solenoid, W switch, L light, G GI, M mech, and D for a PuPCapture DMD match; those are ROM tables, not the user's.
  - Combine checks with commas, at most 5 per trigger: `S1,W4=1,W5=0` means solenoid 1 on, switch 4 on and switch 5 off.
  - Without `=` the value is taken as 1. **No leading zeros** (`S4`, not `S04`).
- **PlayFile** empty = the next file of the playlist (random when AlphaSort 0).
- **Volume**: 0–100. Leave it empty for silent images and backgrounds. The v3 tables pass up to 150 from script to boost quiet clips.
- **Priority**: higher interrupts lower. Equal priority interrupts too unless the action is SkipSamePrty.
- **Length**: stop after N seconds.
- **Counter**: fire only every Nth time the trigger arrives (from the editor's help: "Counter=20 means it will FIRE video every 20 triggers").
- **RestSeconds** per trigger.
- **`Loop` column = the PlayAction.** Spellings seen in working packs: `normal`, `Loop`, `SetBG`, `StopPlayer`, `StopFile`, `SkipSamePrty`. From the wiki and playtype list: `SplashReset` (the background restarts after the splash), `SplashReturn` (the background resumes where it was), `PlaySSF` (surround WAV, position in Counter as X,Z,Y), plus `CustomFunc`, force-play and queue modes. For those, pick the value from PuPPackEditor's dropdown rather than typing it.
  - **StopPlayer** stops whatever is on that screen, but only when its priority is ≥ what's playing (Space Cadet uses 100).
  - **StopFile** stops only the named file.
- **Defaults**: always 0.
- Space Cadet runs its whole game from these rows: mission videos on 11, promotions with `@` on 11/12, voice callouts on 6, and the attract song on 6 with `Loop`. Its rows are good to copy from.

### Option sets, .bat files, ScreenType.txt (the pattern in every example)
- `PuP-Pack_Options\<layout name>\` holds that layout's `screens.pup`, `triggers.pup` and `playlists.pup`. The Desktop set also holds `pupinit.bat` and `PuPDesktopPunch.exe`.
- In the pack root there is one `.bat` per layout:
  ```
  xcopy /y "PuP-Pack_Options\<layout>\*.pup"
  echo N > ScreenType.txt
  ```
  The non-desktop bats also `del pupinit.bat`. The player runs one bat once. The root files are the default layout.
- **`ScreenType.txt`** tells the script which bat was run. Last Dragon/BTILC read it in `PuPInit` with `PuPlayer.GetRoot & pGameName & "\ScreenType.txt"`; my module does too. KOTH ships `99` and shows a "run a .bat first" reminder on the playfield until the player does.
- Desktop: `pupinit.bat` = `start PuPDesktopPunch.exe "Visual Pinball Player" 10`. VPX must run windowed/borderless, and one PuP screen must be ForceOn.
  - **`PuPDesktopPunch.exe` is NailBuster's tool. I don't make it.** Copy it from one of their example packs (all four ship it) with `--punch`.
- `usePuPDriver.ini`:
  ```
  #DO NOT REMOVE THIS FILE KEEP IN ROOT OF PuPPACK to Change Default PUP driver.
  [PINUP]
  Driver=PinUPDisplayX.exe
  ```
  `PinUPDisplayX.exe` is the PinUP 1.5 driver and `PinUPDisplayX2.exe` is the 2.0 driver. BTILC ships `Use Pinup-v1.5.bat` and `Use Pinup-v2.0.bat` to switch between them, and the scaffold copies that.
- `EditThisPuPPack.bat` opens this pack in PuPPackEditor:
  ```
  for %%* in (.) do SET packname=%%~n*
  cd ..
  cd ..
  Start PinUPPackEditor.exe %packname%
  ```
- VR: BTILC ships `VR - 3 Screen` and Space Cadet ships "Option 1 – Backglass DMD Separate (Cabinet and VR)". When the user wants a VR option, copy their screens.pup. I haven't verified how PuP appears inside the headset.

## 5. Script reference

### 5.1 PuPlayer calls (screen number first in each)
- `Set PuPlayer = CreateObject("PinUpPlayer.PinDisplay")` then `PuPlayer.B2SInit "", pGameName`. That starts the pack and fires D0.
  - Older v1 code uses `PuPlayer.Init screen, "folder"` per screen. Don't mix the two styles.
- `LabelInit scr`
- `LabelNew scr, name, font, size%, colour, rotation(tenths), xAlign(0 L/1 C/2 R), yAlign(0 T/1 C/2 B), xpos%, ypos%, page, visible`
  - xpos/ypos is the anchor point for the chosen alignment. With xalign 1 and xpos 50 the label is centred at 50 %. 0 means "not forced", so it is centred.
  - Name: short, no spaces. Font: the **internal name** (5.4).
- `LabelSet scr, name, text, visible, special`
  - `text` = `` "`u`" `` keeps the current text (v3).
  - `~` breaks a line (left-aligned), so never put `~` in normal text.
  - `"text|12345"` colours the text.
  - `special` is a JSON string in single quotes:
    - `mt:2` changes properties: `size`, `xpos`, `ypos`, `fname`, `color`, `xalign`, `yalign`, `pagenum`, `alpha`, `zoom`, `rotate`, `shadowcolor`, `shadowtype` (1 shadow / 2 outline), `xoffset`, `yoffset`, `gradstate`, `gradcolor`, `width`, `height`, `animate` (frame ms for GIF/APNG), `gifstart`, `gifend`, `gifloop`, `aniendhide`, `stopani`, `ztop`, `zback`, `dispose`, `autow`, `autoh`, `fonth`, `grayscale`, `filter`.
    - `mt:1` animates. `at` = 1 flash (`fq` ms), 2 move (`xps`/`xpe`/`yps`/`ype`: -1, 0 or 1 = off-left/top, home, off-right/bottom, or %), 3 zoom (`hstart`/`hend`), 4 pulse (+ `numstart`/`numend`/`numformat` to count), 5 fade (`astart`/`aend`), 6 fade-pulse, 7 screen fade, 8 wiggle (`rstart`/`rend`), 9 flash filter, 10 clone.
    - Shared keys: `len` (ms), `mlen` (move ms), `tt` (tween 0–10), `fc` (colour during the animation), `ad`, `af`, `aa` (anti-alias; 0 for big zooms), `ns`.
    - Keys are **case-sensitive**.
- `LabelShowPage scr, page, secs, special`. `secs` 0 sets the default page. In v3, `special` can be `"hidehudplay"` (hide the HUD while the current media plays) or `"returnplay"`.
- Playback calls:
  - `playlistadd scr, folder, alphaSort, restSecs`
  - `playlistplay scr, folder`
  - `playlistplayex scr, folder, file, volume, priority`. `file ""` plays the next file in the playlist.
  - `playevent scr, folder, file, volume, priority, playtype, seconds, special`. playtype: 0 normal, 1 loop, 2 splash-reset, 3 splash-return, 4 stop screen, 5 stop file, 6 setBG, 7 SSF, 8 skip same priority, 9 custom func, 10 force play, 11 queue same priority, 12 queue always.
  - `playstop`, `playpause`, `playresume`
  - `SetBackGround scr, 1` loops the current file as the background. PinUP disables it itself in pop-up mode.
  - `SetLoop`, `SetLength scr, secs`
  - `setVolume` is the default for the next media; `setVolumeCurrent` changes what's playing now.
- `SendMSG "{ ""mt"":301, ""SN"": scr, ""FN"": n, … }"` (named after the v3 helper subs that call each one):
  - FN 3 `OT` 0/1: show/hide all labels (`pAllVisible`).
  - FN 34: hide the labels until the current video ends (`pHideOverlayDuringCurrentPlay`).
  - FN 42 `DV`: duck the other pups until this one's media ends; add `ALL:1` for all (`AudioDuckPuP`).
  - FN 45 `SP:1`: slow-PC mode.
  - FN 46 `PA:1`: pad text (stops outlines clipping).
  - FN 52 `SC` 0–4: text anti-aliasing.
  - FN 50: aspect ratio.
  - FN 51 `SP`: seek in ms.
  - FN 41: safe-loop the current media.
  - FN 30/31: jukebox mode and next/prior.
  - FN 15 `CP`: CustomPos at runtime.
- `GetRoot` is the PUPVideos path; `GetVersion` is the PinUP version string.
- The v3 tables send `B2SData "D"&n` instead of `"E"&n`, so their triggers would be `D<n>`. D0 is also the startup trigger, and D means PuPCapture on ROM tables, so I use E.

### 5.2 Priorities (copy Last Dragon's ladder)
| Use | Priority |
|---|---|
| attract clips | 3 |
| background SetBG | 20 |
| callouts | 5–12 |
| mode start/progress | 60 |
| jackpots | 70 |
| mode win / wizard | 75–89 |
| ball lost | 90 |
| high score | 92 |
| game over | 99 |
| StopPlayer / StopFile rows | 100 |

`pupDMDDisplay` uses its own priority: 10 attract, 40–60 normal messages, 90 game over.

### 5.3 Colours
PuP colours are Windows BGR integers, R + 256·G + 65536·B. VBScript's `RGB(r,g,b)` returns exactly that, so write `RGB(255,190,40)` instead of magic numbers. `PupColorPick.exe` gives the integer for a colour chosen by eye. Last Dragon's palette, if the user wants to match it: white 16777215, red 397512, gold 1604786, orange 33023, purple 16711808, blue 16711680, light blue 16744448.

### 5.4 Fonts
- Copy the TTFs into the pack's `FONTS` folder. PinUP loads them all at startup.
- The script uses the **internal family name, not the file name**: `go3v2.ttf` is "Gang of Three", `albertusnovablack.ttf` is "Albertus Nova Black", `SPOOKY MONSTER .ttf` (note the space) is "SPOOKY MONSTER".
- List the names with `python3 pup_lint.py fonts PACK/FONTS`, or in Windows right-click → Preview and read "Font name".
- Last Dragon's script writes "Gang Of Three" and still works, so matching looks case-insensitive. Match exactly anyway.
- Fixed-width fonts are needed for the target-letters page and for high-score columns.
- Fonts must be licensed for redistribution if the user publishes the pack. Note any font whose licence isn't clear in the delivery note.

### 5.5 pupDMDDisplay (the v1 call used everywhere)
```
pupDMDDisplay "default", "JACKPOT^500,000", "", 3, 1, 60        ' 2 lines, flashing, 3 s
pupDMDDisplay "default", "TREASURE^FOUND", "@Treasure.mp4", 3, 0, 70   ' video hides text; text if videos off
pupDMDDisplay "shownum", "3^RAMPS^TO LIGHT", "", 3, 0, 50        ' big number + two side lines
pupDMDDisplay "target", "GOONIES^0012100", "", 4, 0, 50          ' 0 grey, 1 lit, 2 flashing per letter
pupDMDDisplay "highscore", "HIGH SCORES^MRK  12,345,670^DAWN  9,876,540", "", 5, 0, 10
```
- The video comes from `DMDSplash`.
- Equal priority interrupts.
- Priority resets when the time is up (driven by the timer).
- Every attract case must use `pupDMDDisplay`, or the attract cycle stops advancing.

### 5.6 Hooks into the game code
| Game moment | Call |
|---|---|
| Start game (after credits) | `pDMDStartGame` (score page, attract off) and `PuPEvent <game start>` |
| New ball / next player | `pDMDStartBall`, plus a "PLAYER 2" splash for multiplayer |
| Scoring | nothing extra. The timer refreshes changed labels. Add `pDMDScorePop "+50,000", 2` for big awards |
| Drain | `PuPEvent <ball lost>` for random media on 11 |
| Bonus count | one `pupDMDDisplay` per bonus line from the table's bonus timer, then a total |
| High score | `pDMDHSEntry initialsSoFar, currentLetter, score` on every flipper press; `pDMDSetPage pScores` when done |
| Game over | `pDMDGameOver` (splash, then attract) |
| Tilt warning / tilt | `pupDMDDisplay "default","DANGER","",2,1,80` / `"TILT"` at 95 |
| Table exit | `Controller.Stop` if B2S is on (the PuP windows close with the table) |

## 6. Scoring HUD design

What the examples do:
- **Space Cadet**: big score top-centre, player and ball in the top corners, a status line, credits small at the bottom. It switches HUD and background with E1/E2: `HUD.mp4` in game, `DMDBG.mp4` in attract, both SetBG on 5.
- **Last Dragon**: the current player's score and name are large at the bottom-centre; the other players' scores are small at 25 %/75 % left and right; multiplier boxes (combo, bonus, playfield) sit at fixed spots on the HUD art; mode icons are full-screen PNG labels shown one at a time. Font size shrinks when more than one player is up.
- **KOTH**: progress-bar PNGs (`bill0.png`…) swapped as image labels to show mode progress.

Rules:
- Design the HUD at **1920x1080** with the windows for video left transparent.
- Write down the pixel box of every score and multiplier field, and put labels there. With the v3 `pupCreateLabel`, pass frame pixels; with `LabelNew`, divide by 19.2 (x) or 10.8 (y) to get %.
- The 2023 talk: draw graphics at the size they appear on screen inside the 1920x1080 frame. Don't scale whole-screen PNGs down.
- Keep text readable over moving video: an outline (`pDMDLabelSetBorder lab, pcBlack, 3, 3, 1`, already in the module) or a darker panel in the HUD art.
- Score digits: a wide, solid display font, with thousands commas (`FormatNumber(x,0)`).
- Credits and ball number can be small. The current score is the biggest thing on screen.

## 7. Media pipeline (prep_pup_media.py, Appendix E)

Specs (from the release packs, probed 2026-11-28):

| Item | Format |
|---|---|
| FullDMD / backglass / topper video | MP4 **H.264, yuv420p, 1920x1080, 30 fps constant**, AAC 48 kHz. Last Dragon's "720p" pack uses 1080x720 files, so 720-line media also works when pack size matters |
| 4:1 DMD splash | 1920x480 (NailBuster's starter), 3 s |
| Background loops | silent, about 0.75–1.5 Mbit/s, seamless 4–30 s |
| Event clips | 2.5–5 s (NailBuster: "make them about 3 seconds"), ≤5–7 Mbit/s by NailBuster's note. Space Cadet runs 15–20 Mbit/s files, so it's a performance guideline, not a hard limit |
| HUD / overlay / frame | PNG RGBA 1920x1080 |
| Animated labels | GIF / APNG (Last Dragon 480x480 GIFs) |
| Alpha video overlays | QuickTime Animation `.mov` (qtrle, argb), as in BTILC's `Splash_Alpha` on a ForcePop screen. These are heavy (BTILC's four are 58–149 MB each), so use them sparingly |
| Music / callouts | MP3 or OGG on MusicOnly screens 4/6 |

Recipes:
```
prep_pup_media.py probe clips/*.mp4
prep_pup_media.py sheet review.jpg clips/*.mp4                  # look before naming
prep_pup_media.py video in.mkv  BallLost/BallLost3.mp4 --ss 12.4 --to 15.6 --fit crop --loudnorm
prep_pup_media.py video in.mp4  Background/Background.mp4 --ss 30 --to 50 --bg   # silent loop, no fades
prep_pup_media.py video wide.mp4 DMDSplash/Sloth.mp4 --size 1920x480 --fit crop     # 4:1 DMD
prep_pup_media.py still art.png Backglass/Backglass.png
prep_pup_media.py text "TREASURE^FOUND" DMDSplash/@Treasure.mp4 --font FONTS/x.ttf --anim zoom --bg Background/Background.mp4
prep_pup_media.py text "SUPER" Splash_Alpha/Super.mov --font FONTS/x.ttf --alpha    # transparent overlay clip
```
- `--fit pad` letterboxes, `crop` fills, `stretch` distorts.
- Fades are 0.2 s by default.
- A silent stereo track is added when the clip has none. Every clip then behaves the same with volume and ducking.
- No commas, leading/trailing spaces or `._` macOS files in names (the linter catches these).
- Keep names case-consistent with the triggers. Windows ignores case, but Linux/standalone VPX doesn't.
- **Goonies project:** the starter's DMDSplash clips are 4:1 (1920x480, 29.97 fps, no audio track). On a FullDMD, put them in a 16:9 frame (`video … --size 1920x1080 --fit pad`) or show them as a band inside the HUD. On a 4:1 DMD they fit as they are.

## 8. Artwork I create

What I can make well from code (Pillow / SVG / ffmpeg):
- HUD frames with transparent windows, panels, bevels and glows
- score boxes and multiplier badges
- text splashes and title cards in the pack fonts
- progress-bar PNG sets (KOTH-style `name0..N.png`)
- icon PNGs for mode status
- backglass or topper compositions built from **their** supplied art
- looping backgrounds made from their clips

Rules:
- Logos, film stills, character art and cast likenesses come from the user's supplied files. I don't draw a film's logo or characters myself.
- Invented design elements (frames, panels, type treatments, colour themes) are fine.
- Build every overlay at 1920x1080 RGBA.
- Check each piece by compositing it over a frame of the actual background video and viewing the result before delivery.
- Send them a still of the HUD with sample text on it (score 12,345,670, PLAYER 1, BALL 2, CREDITS 3) for approval before making the rest.

## 9. Testing gates (all must pass before delivery)

1. **`pup_lint.py PACK --script table.vbs --media`** (Appendix B). **0 errors.** Every warning is either fixed or explained in the note.
   - It checks the CSV structure, modes, CustomPos, PlayActions, playlists against folders, trigger files, option bats (CRLF, existing folders), bad names, fonts by internal name, pGameName against the folder, every `PuPEvent n` (or Const) against an active `E<n>` row, labels set but never created, and playlists and files used by the script. It also gives ffprobe warnings.
   - Proven on the real packs: on Space Cadet it found `PuPEvent 0` with no trigger and a trigger whose file `vo_Engine25.ogg` doesn't exist. On Last Dragon it found a missing `LaunchBall3.mp4` and the leftover `RandomScoring`/`Mode8` sample references. Both tables still work, so these are latent bugs, not crashes.
2. **`pup_harness.py table.vbs PACK [driver.vbs]`** (Appendix C), under wine:
   - The harness replaces `CreateObject("PinUpPlayer.PinDisplay")` with a mock. The mock fails on LabelSet to an unknown label, a page shown with no labels, a label on page 0, a malformed special JSON, a missing playlist or file, and B2SData events with no trigger. The default driver plays a 2-player game through every page type.
   - Run it from the file's folder with a relative name: **cscript treats `/tmp/x.vbs` as a switch**, and it then fails silently with no output. The harness does this already.
   - Needs `apt install wine`, `XDG_RUNTIME_DIR=/run/user/0` and `WINEDEBUG=-all`.
   - Plant one deliberate error to prove it bites.
   - For whole-table runs, merge with the vpx-build-lessons harness (its notes on wine's VBScript gaps apply).
3. **On the user's PC** (they run these, or I do with computer use if they ask):
   - **PuPPackEditor → Help/test → Start PuPack**, then type a trigger (`D0`, `E520`) and **Fire Event**. This tests the pack with no table running.
   - Run the table. Check each layout bat they'll use.
   - Position and size labels live: in VPX, open the **debugger** while the table runs and type helper calls in its **Immediate Window** (`pDMDLabelSetPos "CurScore",50,80`, `pDMDLabelSetSize "CurScore",14`, `pDMDLabelPulseText "Splash","JACKPOT",3000,pcGold`). NailBuster keeps a notepad of these lines and pastes them one at a time. Copy the final numbers back into `pSetPageLayouts`.

## 10. Troubleshooting (wiki + forums)

- **Nothing plays.**
  - The folder isn't directly `PUPVideos\<pGameName>` (a doubled `name\name` is wrong).
  - pGameName ≠ folder name.
  - The zip wasn't **unblocked** before extracting.
  - Antivirus quarantined the PinUP exes.
- **The backglass video is hidden.** A `.directb2s` with the same name, or one matching the table's first 6 characters, draws over PuP. Rename the table (e.g. "PuP Goonies.vpx") or remove the b2s.
- **Labels don't show.**
  - `PuPInit` isn't the last line of Table1_Init.
  - The label's page isn't showing.
  - The font name is wrong (PinUP silently falls back).
  - The label was created invisible and never set to visible.
- **Splash never returns.** The `pupDMDUpdate` timer is missing or disabled, or has a different name.
- **Stutter / grey squares.**
  - 10-bit, HDR or 4:4:4 video: re-encode to yuv420p.
  - Windows DPI isn't 100 % on every screen.
  - Turn off VLC hardware acceleration. Use PinUP's bundled VLC 2.2.8, never VLC 3.
  - Over-bitrate media.
  - Use slow-PC mode (`pSetLowQualityPc`).
- **Screens in the wrong place.** Screen arrangement: the playfield monitor leftmost, others to the right, no negative coordinates. Adjust in PinUP's Configure Displays, not in the pack.
- **PuPPackEditor access violation.** Blank lines at the end of `screens.pup`.
- **Desktop.** VPX in borderless windowed mode, one screen ForceOn, the desktop bat run, and allow up to about 30 s for all layers to appear.

## 11. Future Pinball notes (from the framework header)

- Rename `pupDMDupdate_Timer()` to `pupDMDupdate_expired()`.
- Use BAM with the icom plugin, and put this near the top:
  > *Copy these lines from the header of your own copy of the framework.*
- BAM's PUP plugin can stream the pack into FP itself.
- Desktop FP needs a borderless-window tool, because FP has no borderless mode.

## 12. Delivery

- Put the pack together in the workspace. Zip it as `<pGameName>-PuP-v<x.y>.zip` with the pack folder at the root of the zip, ready for USB.
- Commit it to the folder the user names, or send it.
- Send the script block as a `.vbs` file, plus the exact lines to add (Timer object, `PuPInit` call, hook calls), or the patched table when I edited it in VPX on their PC.
- Delivery note (vpx-build-lessons template plus):
  - pack folder name and the `PUPVideos` path
  - which bat to run for their cabinet
  - event list with E-numbers
  - fonts (with licence notes)
  - lint and harness results
  - what was not tested on the cabinet
  - what to look at first
- Keep later updates small: the changed media, the `.pup` files and the script diff. Send the full pack only at milestones.

## Appendices: tools (write each to a file in the workspace when needed, e.g. /home/claude/pup/<name>)

### Appendix A: the PuPDMD framework
NailBuster's, not included. See section 2.

### Appendix B: pup_lint.py
Pack and script linter. Needs python3; `pip install fontTools` for exact font names; ffprobe for `--media`. It runs on the user's laptop through device_bash too (python 3.10 and ffmpeg are there).

```python
#!/usr/bin/env python3
"""pup_lint.py - check a PuP-Pack (and optionally its table script) before delivery.

Usage:
  python3 pup_lint.py PACK_DIR [--script TABLE.vbs] [--media] [--strict]
  python3 pup_lint.py fonts PACK_DIR/FONTS          # list internal font names

Checks: .pup CSV headers/columns, screen modes and CustomPos, playlists vs folders,
trigger syntax / PlayAction / playlist / file, option sets, file names, fonts,
and (with --script) pGameName, PuPEvent numbers vs triggers, labels, fonts,
playlists and files used by the script. --media runs ffprobe on every media file.
Exit code 1 if any ERROR.
"""
import csv, io, os, re, subprocess, sys, json

PLAYLIST_HDR = "ScreenNum,Folder,Des,AlphaSort,RestSeconds,Volume,Priority"
SCREENS_HDR = "ScreenNum,ScreenDes,PlayList,PlayFile,Loopit,Active,Priority,CustomPos"
TRIGGERS_HDR = "ID,Active,Descript,Trigger,ScreenNum,PlayList,PlayFile,Volume,Priority,Length,Counter,RestSeconds,Loop,Defaults"
MODES = {"off", "show", "forceon", "forcepop", "forceback", "forcepopback", "musiconly"}
ACTIONS = {"normal", "loop", "splashreset", "splashreturn", "stopplayer", "stopfile", "setbg",
           "playssf", "skipsameprty", "skipsamepri", "customfunc", "forceplay", "queuesamep", "queuealways"}
MEDIA_EXT = {".mp4", ".mov", ".m4v", ".avi", ".mkv", ".webm", ".png", ".jpg", ".jpeg", ".gif", ".apng",
             ".webp", ".bmp", ".mp3", ".ogg", ".wav"}
VIDEO_EXT = {".mp4", ".mov", ".m4v", ".avi", ".mkv", ".webm"}
WIN_FONTS = {"arial", "arial black", "impact", "tahoma", "verdana", "segoe ui", "times new roman",
             "courier new", "comic sans ms", "georgia", "trebuchet ms", "consolas", "calibri", "cambria"}

out = {"ERROR": [], "WARN": [], "INFO": []}
def E(m): out["ERROR"].append(m)
def W(m): out["WARN"].append(m)
def I(m): out["INFO"].append(m)


def read_text(path):
    raw = open(path, "rb").read()
    if raw.startswith(b"\xef\xbb\xbf"):
        W(f"{os.path.basename(path)}: has a UTF-8 BOM; PuP files are plain ANSI/ASCII")
        raw = raw[3:]
    try:
        return raw.decode("utf-8")
    except UnicodeDecodeError:
        return raw.decode("latin-1")


def read_pup(path, header, ncols):
    name = os.path.basename(path)
    if not os.path.isfile(path):
        E(f"{name}: missing")
        return []
    txt = read_text(path)
    if "\r\n" not in txt:
        W(f"{name}: LF line endings; write CRLF like PuPPackEditor does")
    lines = txt.replace("\r\n", "\n").split("\n")
    if len(lines) > 1 and lines[-1] == "" and lines[-2] == "":
        W(f"{name}: empty line(s) at the end - PuPPackEditor can throw an access violation; remove them")
    rows = list(csv.reader(io.StringIO("\n".join(l for l in lines if l.strip()))))
    if not rows:
        E(f"{name}: empty")
        return []
    if ",".join(c.strip() for c in rows[0]) != header:
        E(f"{name}: header is '{','.join(rows[0])}', expected '{header}'")
    good = []
    for n, r in enumerate(rows[1:], start=2):
        if len(r) != ncols:
            E(f"{name} line {n}: {len(r)} columns, expected {ncols} (a comma inside a value must be quoted): {r}")
            continue
        good.append(r)
    return good


def ci_find(folder, name):
    """case-insensitive file/dir lookup; returns actual name or None"""
    if not os.path.isdir(folder):
        return None
    if os.path.exists(os.path.join(folder, name)):
        return name
    low = name.lower()
    for f in os.listdir(folder):
        if f.lower() == low:
            return f
    return None


def font_names(fonts_dir):
    """map internal family name (lower) -> (family, file)"""
    names = {}
    if not os.path.isdir(fonts_dir):
        return names
    try:
        from fontTools.ttLib import TTFont
    except ImportError:
        TTFont = None
    for f in os.listdir(fonts_dir):
        if not f.lower().endswith((".ttf", ".otf")):
            continue
        fams = []
        if TTFont:
            try:
                t = TTFont(os.path.join(fonts_dir, f), lazy=True)
                for rec in t["name"].names:
                    if rec.nameID in (1, 4, 16):
                        try:
                            fams.append(rec.toUnicode().strip())
                        except Exception:
                            pass
            except Exception as ex:
                W(f"FONTS/{f}: unreadable ({ex})")
        if not fams:
            fams = [os.path.splitext(f)[0]]
            I(f"FONTS/{f}: fontTools not installed - using file name as a guess")
        for fam in set(fams):
            names[fam.lower()] = (fam, f)
    return names


def check_pack(pack):
    pack = os.path.abspath(pack)
    pname = os.path.basename(pack)
    I(f"pack folder name (must equal pGameName): {pname}")
    pls = read_pup(os.path.join(pack, "playlists.pup"), PLAYLIST_HDR, 7)
    scr = read_pup(os.path.join(pack, "screens.pup"), SCREENS_HDR, 8)
    trg = read_pup(os.path.join(pack, "triggers.pup"), TRIGGERS_HDR, 14)

    playlists = {}
    for r in pls:
        folder = r[1].strip()
        if folder.lower() in playlists:
            W(f"playlists.pup: '{folder}' listed twice")
        actual = ci_find(pack, folder)
        if actual is None:
            E(f"playlists.pup: folder '{folder}' does not exist in the pack")
        elif actual != folder:
            W(f"playlists.pup: '{folder}' vs folder '{actual}' - case differs (Windows ok, Linux/standalone not)")
        playlists[folder.lower()] = actual or folder
        for i, col in ((3, "AlphaSort"), (4, "RestSeconds"), (5, "Volume"), (6, "Priority")):
            if r[i].strip() and not re.fullmatch(r"-?\d+", r[i].strip()):
                E(f"playlists.pup '{folder}': {col} '{r[i]}' is not a number")
    for d in sorted(os.listdir(pack)):
        p = os.path.join(pack, d)
        if os.path.isdir(p) and d.lower() not in playlists and d.lower() not in ("pup-pack_options", "minigame"):
            has_media = any(os.path.splitext(f)[1].lower() in MEDIA_EXT for f in os.listdir(p))
            if has_media:
                W(f"folder '{d}' has media but is not in playlists.pup (triggers cannot use it; script must playlistadd it)")

    screens = {}
    for r in scr:
        try:
            sn = int(r[0])
        except ValueError:
            E(f"screens.pup: ScreenNum '{r[0]}' not a number")
            continue
        mode = r[5].strip()
        if mode.lower() not in MODES:
            E(f"screens.pup screen {sn}: Active '{mode}' not one of Off/Show/ForceOn/ForcePop/ForceBack/ForcePopBack/MusicOnly")
        if sn in screens:
            E(f"screens.pup: screen {sn} defined twice")
        screens[sn] = mode.lower()
        cp = r[7].strip()
        if cp:
            parts = [x.strip() for x in cp.split(",")]
            if len(parts) not in (5, 6) or not all(re.fullmatch(r"-?\d+(\.\d+)?", x) for x in parts):
                E(f"screens.pup screen {sn}: CustomPos '{cp}' must be ref,x,y,w,h (percent) [,extra]")
        elif sn >= 11 and mode.lower() != "off":
            W(f"screens.pup screen {sn}: displays 11-19 have no default position - give it a CustomPos")
        if r[2].strip():
            if r[2].strip().lower() not in playlists:
                E(f"screens.pup screen {sn}: background playlist '{r[2]}' not in playlists.pup")
            elif r[3].strip() and ci_find(os.path.join(pack, playlists[r[2].strip().lower()]), r[3].strip()) is None:
                E(f"screens.pup screen {sn}: background file '{r[2]}/{r[3]}' missing")
    refs = set()
    for r in scr:
        cp = r[7].strip()
        if cp and re.match(r"\d+", cp):
            ref = int(cp.split(",")[0])
            refs.add(ref)
            if ref not in screens:
                W(f"screens.pup screen {r[0]}: CustomPos refers to screen {ref}, which is not in screens.pup (uses that display's PinUpPlayer.ini position)")

    trig_events = {}
    ids = set()
    for r in trg:
        tid, active, desc, trig, sn, pl, pf, vol, pri, ln, cnt, rest, act, dflt = [c.strip() for c in r]
        tag = f"triggers.pup ID {tid} '{desc}'"
        if tid in ids:
            E(f"{tag}: duplicate ID")
        ids.add(tid)
        if active not in ("0", "1"):
            E(f"{tag}: Active must be 0 or 1")
        if not trig:
            if active == "1":
                W(f"{tag}: active but no Trigger")
            continue
        for t in trig.split(","):
            m = re.fullmatch(r"([DESWLGMN])(\d+)(=\d+)?", t.strip(), re.I)
            if not m:
                E(f"{tag}: trigger '{t}' not like E123, D0, S4=1, W12=0")
            elif active == "1":
                trig_events.setdefault((m.group(1).upper(), int(m.group(2))), []).append(tid)
        if len(trig.split(",")) > 5:
            E(f"{tag}: more than 5 trigger checks")
        if act and act.lower() not in ACTIONS:
            E(f"{tag}: PlayAction (Loop column) '{act}' unknown")
        if sn:
            try:
                s = int(sn)
                if s not in screens:
                    E(f"{tag}: screen {s} not in screens.pup")
                elif screens[s] == "off" and active == "1":
                    W(f"{tag}: screen {s} is Off in this option set")
            except ValueError:
                E(f"{tag}: ScreenNum '{sn}' not a number")
        if pl:
            if pl.lower() not in playlists:
                E(f"{tag}: playlist '{pl}' not in playlists.pup")
            elif pf:
                folder = os.path.join(pack, playlists[pl.lower()])
                if ci_find(folder, pf) is None:
                    E(f"{tag}: file '{pl}/{pf}' missing")
        for col, v in (("Volume", vol), ("Priority", pri), ("Length", ln), ("RestSeconds", rest)):
            if v and not re.fullmatch(r"-?\d+(\.\d+)?", v):
                E(f"{tag}: {col} '{v}' not a number")
        if act.lower() in ("stopplayer",) and not pri:
            W(f"{tag}: StopPlayer needs a priority higher than what is playing")

    # option sets
    od = os.path.join(pack, "PuP-Pack_Options")
    if os.path.isdir(od):
        for o in sorted(os.listdir(od)):
            p = os.path.join(od, o)
            if os.path.isdir(p) and os.path.exists(os.path.join(p, "screens.pup")):
                I(f"option set: {o}")
        bats = [f for f in os.listdir(pack) if f.lower().endswith(".bat")]
        for b in bats:
            t = read_text(os.path.join(pack, b))
            for m in re.finditer(r'PuP-Pack_Options\\([^\\"*]+)', t):
                if not os.path.isdir(os.path.join(od, m.group(1))):
                    E(f"{b}: copies from missing option folder '{m.group(1)}'")
            if "\r\n" not in t:
                E(f"{b}: LF line endings - Windows .bat files need CRLF")
    else:
        I("no PuP-Pack_Options folder (single layout pack)")
    if not os.path.exists(os.path.join(pack, "usePuPDriver.ini")):
        I("no usePuPDriver.ini - PuP uses its default driver")

    # files
    for root, dirs, files in os.walk(pack):
        for f in files:
            rel = os.path.relpath(os.path.join(root, f), pack)
            if f.startswith("._") or f == ".DS_Store":
                E(f"{rel}: macOS junk file - delete it")
            if "," in f:
                E(f"{rel}: comma in file name breaks the CSV .pup files")
            if f != f.strip():
                E(f"{rel}: leading/trailing space in name")
            if os.path.splitext(f)[1].lower() in MEDIA_EXT and os.path.getsize(os.path.join(root, f)) == 0:
                E(f"{rel}: 0-byte media file")
    return {"name": pname, "playlists": playlists, "screens": screens, "events": trig_events}


def vbs_strip_comments(src):
    res = []
    for line in src.splitlines():
        s, q = [], False
        for ch in line:
            if ch == '"':
                q = not q
            if ch == "'" and not q:
                break
            s.append(ch)
        res.append("".join(s))
    return res


def check_script(script, pack, info, fonts):
    src = read_text(script)
    lines = vbs_strip_comments(src)
    code = "\n".join(lines)
    consts = {}
    for m in re.finditer(r'(?im)^\s*(?:Const|Dim)?\s*(\w+)\s*(?::\s*\w+)?\s*=\s*"([^"]*)"', code):
        consts.setdefault(m.group(1).lower(), m.group(2))
    for m in re.finditer(r'(?im)(?:Const\s+)?(\w+)\s*=\s*"([^"]*)"', code):
        consts.setdefault(m.group(1).lower(), m.group(2))

    gn = consts.get("pgamename")
    if gn is None:
        E("script: no pGameName found")
    elif gn != info["name"]:
        (E if gn.lower() != info["name"].lower() else W)(f"script: pGameName '{gn}' but pack folder is '{info['name']}'")
    if not re.search(r"(?im)^\s*PuPInit\b|^\s*Call\s+PuPInit", code):
        E("script: PuPInit is never called (last line of Table1_Init)")
    if re.search(r"(?i)Sub\s+pupDMDupdate_Timer", code):
        I("script: uses timer 'pupDMDUpdate' - the table needs a Timer object with that exact name, 250 ms, enabled")

    # PuPEvent prefix and numbers
    m = re.search(r'(?is)Sub\s+PuPEvent\s*\(\s*(\w+)\s*\).*?B2SData\s+"([DE])"', code)
    prefix = m.group(2).upper() if m else "E"
    I(f"script: PuPEvent sends '{prefix}' events")
    nums = {m.group(1).lower(): int(m.group(2)) for m in re.finditer(r"(?im)\bConst\s+(\w+)\s*=\s*(\d+)", code)}
    used = {}
    for n, l in enumerate(lines, 1):
        for mm in re.finditer(r"(?i)\bPuPEvent\s*\(?\s*(\w+)", l):
            v = mm.group(1)
            if v.isdigit():
                used.setdefault(int(v), n)
            elif v.lower() in nums:
                used.setdefault(nums[v.lower()], n)
            elif v.lower() not in ("eventnum",):
                I(f"script line {n}: PuPEvent {v} - variable, can't check")
    for num, ln in sorted(used.items()):
        if (prefix, num) not in info["events"]:
            E(f"script line {ln}: PuPEvent {num} -> {prefix}{num} has no active trigger in triggers.pup")
    for (p, num), tids in sorted(info["events"].items()):
        if p == prefix and num not in used and num != 0:
            I(f"triggers.pup {p}{num} (IDs {','.join(tids)}) is never fired by PuPEvent in the script (may be fired another way)")
        if p == "E" and 101 <= num <= 199:
            W(f"triggers.pup E{num}: E101-E199 is the usual DOF range - a DOF call can fire this PuP trigger too")

    # labels
    created = {}
    for mm in re.finditer(r'(?i)LabelNew\s+\w+\s*,\s*"([^"]+)"\s*,\s*([^,]+),', code):
        created[mm.group(1).strip().lower()] = mm.group(2).strip()
    for mm in re.finditer(r'(?i)pupCreateLabel(?:Image(?:DMD|BG)?)?\s+"([^"]+)"', code):
        created.setdefault(mm.group(1).strip().lower(), '""')
    I(f"script: {len(created)} labels created")
    for n, l in enumerate(lines, 1):
        for mm in re.finditer(r'(?i)(?:LabelSet\s+\w+\s*,|pDMDLabel\w*\s+|pDMDScroll\w*\s+|pDMDZoomBig\s+|pDMDPNG\w*\s+|pDMDLabelFlash\s+)\s*"([^"]+)"\s*,', l):
            nm = mm.group(1).strip().lower()
            if nm not in created:
                W(f"script line {n}: label '{mm.group(1)}' is set but never created with LabelNew")
    # fonts
    for lab, fexpr in created.items():
        f = fexpr.strip()
        if f.startswith('"'):
            fam = f.strip('"')
        else:
            fam = consts.get(f.lower())
            if fam is None:
                continue
        if fam == "" or fam.lower() in WIN_FONTS:
            continue
        if fam.lower() not in fonts:
            E(f"script: label '{lab}' uses font '{fam}' - not an internal font name in FONTS ({', '.join(v[0] for v in fonts.values()) or 'none'})")
    # playlists / files used directly
    added = set()
    for n, l in enumerate(lines, 1):
        for mm in re.finditer(r'(?i)(?:playlistplayex|playevent)\s+[\w.]+\s*,\s*"([^"]+)"\s*,\s*(?:"([^"]*)"(?=\s*,)|[^,]*)', l):
            pl, f = mm.group(1), (mm.group(2) or "")
            folder = ci_find(pack, pl)
            if folder is None:
                E(f"script line {n}: playlist folder '{pl}' missing")
            elif f and ci_find(os.path.join(pack, folder), f) is None:
                E(f"script line {n}: file '{pl}/{f}' missing")
        for mm in re.finditer(r'(?i)pupDMDDisplay\s+"[^"]*"\s*,\s*"[^"]*"\s*,\s*"([^"]+)"(?=\s*,)', l):
            v = mm.group(1)
            if ci_find(os.path.join(pack, "DMDSplash"), v) is None:
                E(f"script line {n}: pupDMDDisplay video '{v}' not in DMDSplash")
        for mm in re.finditer(r'"([\w\- ]+)\\\\?([\w\- .]+\.(?:png|gif|apng|jpg))"', l, re.I):
            folder = ci_find(pack, mm.group(1))
            if folder is None or ci_find(os.path.join(pack, folder), mm.group(2)) is None:
                W(f"script line {n}: image '{mm.group(1)}\\{mm.group(2)}' not in pack (ok only if the script creates it at runtime)")
        for mm in re.finditer(r'(?i)playlistadd\s+[\w.]+\s*,\s*"([^"]+)"', l):
            added.add(mm.group(1).lower())
            if ci_find(pack, mm.group(1)) is None:
                E(f"script line {n}: playlistadd folder '{mm.group(1)}' missing")
    out["WARN"][:] = [w for w in out["WARN"] if not (w.startswith("folder '") and "not in playlists.pup" in w
                      and w.split("'")[1].lower() in added)]


def probe(pack):
    for root, dirs, files in os.walk(pack):
        for f in sorted(files):
            ext = os.path.splitext(f)[1].lower()
            if ext not in VIDEO_EXT | {".png", ".gif", ".mp3", ".ogg", ".wav"}:
                continue
            p = os.path.join(root, f)
            rel = os.path.relpath(p, pack)
            try:
                r = subprocess.run(["ffprobe", "-v", "error", "-print_format", "json", "-show_streams", "-show_format", p],
                                   capture_output=True, text=True, timeout=60)
                d = json.loads(r.stdout or "{}")
            except Exception as ex:
                W(f"{rel}: ffprobe failed ({ex})")
                continue
            vs = [s for s in d.get("streams", []) if s.get("codec_type") == "video"]
            aus = [s for s in d.get("streams", []) if s.get("codec_type") == "audio"]
            if ext in VIDEO_EXT:
                if not vs:
                    E(f"{rel}: no video stream")
                    continue
                v = vs[0]
                w, h = v.get("width"), v.get("height")
                fps = v.get("r_frame_rate", "0/1")
                try:
                    a, b = fps.split("/"); fpsv = float(a) / float(b)
                except Exception:
                    fpsv = 0
                br = int(d.get("format", {}).get("bit_rate", 0) or 0)
                dur = float(d.get("format", {}).get("duration", 0) or 0)
                if ext == ".mov" and v.get("codec_name") in ("qtrle", "prores", "png") and "a" in (v.get("pix_fmt") or ""):
                    I(f"{rel}: alpha video {v.get('codec_name')} {w}x{h} {fpsv:.0f}fps")
                    continue
                if v.get("codec_name") != "h264":
                    W(f"{rel}: codec {v.get('codec_name')} - use H.264 MP4")
                if v.get("pix_fmt") not in ("yuv420p", "yuvj420p"):
                    W(f"{rel}: pix_fmt {v.get('pix_fmt')} - use yuv420p (10-bit/4:4:4 stutters in VLC)")
                if (w, h) not in ((1920, 1080), (1280, 720), (1920, 480), (1280, 320), (1024, 256)):
                    W(f"{rel}: {w}x{h} - standard is 1920x1080 (FullDMD/BG), 1280x720 (lite) or 1920x480 (4:1 DMD)")
                if abs(fpsv - 30) > 0.5 and abs(fpsv - 29.97) > 0.05:
                    W(f"{rel}: {fps} fps - standard is 30 fps constant")
                if br > 8_000_000:
                    W(f"{rel}: {br/1e6:.1f} Mbit/s - NailBuster's note says 5-7 Mbit/s max; heavy files cost CPU on older cabinets")
                if dur and dur < 1.0:
                    W(f"{rel}: only {dur:.2f}s long")
                if not aus and "background" not in rel.lower():
                    I(f"{rel}: no audio track")
            elif ext in (".png",) and vs:
                v = vs[0]
                if "pupoverlay" in rel.lower() or "hud" in rel.lower() or "frame" in rel.lower():
                    if "a" not in (v.get("pix_fmt") or ""):
                        W(f"{rel}: overlay/frame PNG without alpha ({v.get('pix_fmt')})")


def main(argv):
    if len(argv) >= 2 and argv[0] == "fonts":
        for k, (fam, f) in sorted(font_names(argv[1]).items()):
            print(f"{fam:40s} <- {f}")
        return 0
    if not argv or argv[0].startswith("-"):
        print(__doc__); return 2
    pack = argv[0]
    script = argv[argv.index("--script") + 1] if "--script" in argv else None
    info = check_pack(pack)
    fonts = font_names(os.path.join(pack, "FONTS"))
    if fonts:
        I("fonts: " + "; ".join(f"'{v[0]}' ({v[1]})" for v in fonts.values()))
    if script:
        check_script(script, pack, info, fonts)
    if "--media" in argv:
        probe(pack)
    for k in ("ERROR", "WARN", "INFO"):
        for m in out[k]:
            print(f"{k:5s} {m}")
    print(f"\n{len(out['ERROR'])} errors, {len(out['WARN'])} warnings")
    return 1 if out["ERROR"] or ("--strict" in argv and out["WARN"]) else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
```

### Appendix C: pup_harness.py
wine cscript harness with a mock PinUP player.

```python
#!/usr/bin/env python3
"""pup_harness.py - run a PuPDMD script under wine cscript with a mock PinUP player.

Usage: python3 pup_harness.py MODULE_OR_TABLE.vbs PACK_DIR [DRIVER.vbs]
  - replaces pCreatePuP / CreateObject("PinUpPlayer.PinDisplay") with a mock that
    checks every call: labels exist before LabelSet, shown pages have labels, playlists
    and files exist in PACK_DIR, B2SData events exist in triggers.pup.
  - DRIVER.vbs (optional) is appended; default driver plays a short scripted game.
Needs: wine (apt install wine), XDG_RUNTIME_DIR=/run/user/0, WINEDEBUG=-all
"""
import os, re, subprocess, sys, csv, io, tempfile

MOCK = r'''
Class cPuPMock
    Public Labels
    Public Pages
    Public Errs
    Public Calls
    Public Folders
    Public Events
    Private Sub Class_Initialize
        Set Labels = CreateObject("Scripting.Dictionary") : Labels.CompareMode = 1
        Set Pages = CreateObject("Scripting.Dictionary")
        Set Folders = CreateObject("Scripting.Dictionary") : Folders.CompareMode = 1
        Set Events = CreateObject("Scripting.Dictionary") : Events.CompareMode = 1
        Errs = 0 : Calls = 0
    End Sub
    Sub Bad(m) : Errs = Errs + 1 : WScript.Echo "MOCK-ERROR " & m : End Sub
    Public Sub B2SInit(a, b) : Calls = Calls + 1 : End Sub
    Public Sub B2SData(a, b)
        Calls = Calls + 1
        If Not Events.Exists(a) Then Bad "B2SData " & a & " has no active trigger in triggers.pup"
    End Sub
    Public Sub Init(a, b) : End Sub
    Public Sub LabelInit(a) : Calls = Calls + 1 : End Sub
    Public Sub LabelNew(scr, nm, fnt, sz, col, rot, xa, ya, xp, yp, pg, vis)
        Calls = Calls + 1
        If Labels.Exists(nm) Then Bad "LabelNew duplicate " & nm
        Labels.Item(nm) = pg : Pages.Item(CStr(pg)) = 1
        If pg = 0 Then Bad "label " & nm & " put on page 0 (page 0 must stay empty)"
        If Not IsNumeric(sz) Or Not IsNumeric(col) Then Bad "LabelNew " & nm & " size/colour not numeric"
    End Sub
    Public Sub LabelSet(scr, nm, txt, vis, special)
        Calls = Calls + 1
        If Not Labels.Exists(nm) Then Bad "LabelSet on unknown label '" & nm & "'"
        If special <> "" Then
            If Left(special, 1) <> "{" Or Right(special, 1) <> "}" Then Bad "LabelSet " & nm & " special not {...}: " & special
            If InStr(special, "'mt':") = 0 Then Bad "LabelSet " & nm & " special has no 'mt': " & special
            If InStr(special, ",,") > 0 Or InStr(special, ":,") > 0 Or InStr(special, ":}") > 0 Then Bad "LabelSet " & nm & " empty value in " & special
        End If
    End Sub
    Public Sub LabelShowPage(scr, pg, secs, special)
        Calls = Calls + 1
        If pg <> 0 And Not Pages.Exists(CStr(pg)) Then Bad "LabelShowPage " & pg & " has no labels"
    End Sub
    Sub CheckMedia(cmd, pl, f)
        If Not Folders.Exists(pl) Then
            Bad cmd & " playlist '" & pl & "' not a pack folder"
        ElseIf f <> "" Then
            If InStr(1, "|" & Folders.Item(pl) & "|", "|" & f & "|", 1) = 0 Then Bad cmd & " file '" & pl & "/" & f & "' missing"
        End If
    End Sub
    Public Sub playlistadd(a, pl, c, d) : Calls = Calls + 1 : CheckMedia "playlistadd", pl, "" : End Sub
    Public Sub playlistplay(a, pl) : Calls = Calls + 1 : CheckMedia "playlistplay", pl, "" : End Sub
    Public Sub playlistplayex(a, pl, f, v, p) : Calls = Calls + 1 : CheckMedia "playlistplayex", pl, f : End Sub
    Public Sub playevent(a, pl, f, v, p, t, s, x) : Calls = Calls + 1 : CheckMedia "playevent", pl, f : End Sub
    Public Sub playstop(a) : Calls = Calls + 1 : End Sub
    Public Sub playpause(a) : End Sub
    Public Sub playresume(a) : End Sub
    Public Sub SetBackGround(a, b) : Calls = Calls + 1 : End Sub
    Public Sub SetLoop(a, b) : End Sub
    Public Sub SetLength(a, b) : End Sub
    Public Sub setVolume(a, b) : End Sub
    Public Sub setVolumeCurrent(a, b) : End Sub
    Public Sub setScreenEx(a, b, c, d, e, f) : End Sub
    Public Sub SendMSG(m)
        Calls = Calls + 1
        If InStr(m, "301") = 0 Then Bad "SendMSG without mt 301: " & m
    End Sub
    Public Function GetRoot : GetRoot = "C:\vPinball\PinUPSystem\PUPVideos\" : End Function
    Public Function GetVersion : GetVersion = "1.5.2.0" : End Function
End Class
Class cTimerMock
    Public Interval
    Public Enabled
    Private Sub Class_Initialize
        Interval = 250
        Enabled = True
    End Sub
End Class
Dim pupDMDUpdate : Set pupDMDUpdate = New cTimerMock
Dim gMock : Set gMock = New cPuPMock
'''

DEFAULT_DRIVER = r'''
' ---- default driver: table variables the module's TABLE-HOOK lines expect ----
Dim Score(4), CurrentPlayer, PlayersPlayingGame, Credits, BallsPerGame, BallsRemaining(4), HighScore(4), HighScoreName(4)
CurrentPlayer = 1 : PlayersPlayingGame = 2 : Credits = 3 : BallsPerGame = 3 : BallsRemaining(1) = 3 : BallsRemaining(2) = 3
Dim hi : For hi = 1 To 4 : HighScore(hi) = 1000000 * (5 - hi) : HighScoreName(hi) = "AAA" : Next
Sub Tick(n) : Dim k : For k = 1 To n : pupDMDUpdate_Timer : Next : End Sub
PuPInit
Tick 40
pDMDStartGame
Score(1) = 12345 : Tick 2
pupDMDDisplay "default", "JACKPOT", "", 2, 1, 50
Tick 10
pupDMDDisplay "default", "BALL^SAVED", "", 2, 0, 40
pupDMDDisplay "default", "ONE^TWO^THREE", "", 2, 0, 60
Tick 10
pupDMDDisplay "shownum", "3^RAMPS^TO GO", "", 2, 0, 60
pupDMDDisplay "target", "GOONIES^0012100", "", 2, 0, 60
pupDMDDisplay "highscore", "HIGH SCORES^AAA 1,000^BBB 900", "", 2, 0, 60
Tick 10
CurrentPlayer = 2 : Score(2) = 999 : Tick 2
pDMDScorePop "+50,000", 2
pDMDLabelPulseNumber "CurScore", "1", 1000, pcGold, 1000, 5000, 1
pDMDLabelZoom "Splash", "WOW", 1000, pcRed, 5, 60
pDMDLabelMoveHorz "Status", "MOVING", 1000, pcWhite, 1, 0
pDMDHSEntry "AB", "C", 1234567
pDMDGameOver
Tick 120
WScript.Echo "DRIVER-DONE"
'''


def pack_tables(pack):
    lines = []
    for d in sorted(os.listdir(pack)):
        p = os.path.join(pack, d)
        if os.path.isdir(p):
            files = "|".join(f for f in os.listdir(p) if os.path.isfile(os.path.join(p, f)))
            lines.append(f'gMock.Folders.Item("{d}") = "{files}"')
    tp = os.path.join(pack, "triggers.pup")
    if os.path.exists(tp):
        rows = list(csv.reader(io.StringIO(open(tp, encoding="latin-1").read())))
        for r in rows[1:]:
            if len(r) >= 4 and r[1].strip() == "1":
                for t in r[3].split(","):
                    t = t.strip().split("=")[0]
                    if t:
                        lines.append(f'gMock.Events.Item("{t}") = 1')
    return "\n".join(lines)


def build(src, pack, driver):
    s = open(src, encoding="latin-1").read()
    s = re.sub(r"(?im)^\s*Option\s+Explicit\s*$", "", s)
    s = re.sub(r'CreateObject\(\s*"PinUpPlayer\.PinDisplay"\s*\)', "gMock", s, flags=re.I)
    body = "Option Explicit\n" + MOCK + "\n" + pack_tables(pack) + "\n" + s + "\n" + driver + \
        '\nWScript.Echo "MOCK-SUMMARY calls=" & gMock.Calls & " labels=" & gMock.Labels.Count & " errors=" & gMock.Errs\n'
    return body.replace("\r\n", "\n").replace("\n", "\r\n")


def main():
    if len(sys.argv) < 3:
        print(__doc__); sys.exit(2)
    src, pack = sys.argv[1], sys.argv[2]
    driver = open(sys.argv[3]).read() if len(sys.argv) > 3 else DEFAULT_DRIVER
    code = build(src, pack, driver)
    fd, path = tempfile.mkstemp(suffix=".vbs", dir="/tmp")
    os.write(fd, code.encode("latin-1", "replace")); os.close(fd)
    env = dict(os.environ, XDG_RUNTIME_DIR=os.environ.get("XDG_RUNTIME_DIR", "/run/user/0"), WINEDEBUG="-all")
    os.makedirs(env["XDG_RUNTIME_DIR"], exist_ok=True)
    # cscript reads a leading "/" as a switch, so run from the folder with a relative name
    r = subprocess.run(["wine", "cscript", "//nologo", os.path.basename(path)], cwd=os.path.dirname(path),
                       capture_output=True, text=True, env=env, timeout=600)
    outp = (r.stdout + r.stderr).strip()
    print(outp[-6000:])
    print(f"harness file: {path}")
    ok = "DRIVER-DONE" in outp and "errors=0" in outp and "MOCK-ERROR" not in outp
    print("RESULT:", "PASS" if ok else "FAIL")
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
```

### Appendix D: make_pup_pack.py
Pack scaffold from a JSON spec (four layout option sets, bats, ScreenType, driver ini).

```python
#!/usr/bin/env python3
"""make_pup_pack.py - scaffold (or refresh) a PuP-Pack from a JSON spec.

Usage: python3 make_pup_pack.py SPEC.json OUT_PARENT_DIR [--punch PATH_TO/PuPDesktopPunch.exe]

Writes OUT_PARENT_DIR/<name>/ with media folders, FONTS, playlists/screens/triggers.pup,
PuP-Pack_Options/<layout>/ sets, one .bat per layout, ScreenType.txt, usePuPDriver.ini,
EditThisPuPPack.bat. All text files CRLF, no BOM. Media you already placed is never touched;
re-running only rewrites the .pup/.bat/.ini/.txt files.

Spec (all keys but name optional):
{
 "name": "goonies",                      # = pGameName = PUPVideos folder
 "folders": ["Background","Backglass","Topper","DMDSplash","PuPOverlays","GameOver","BallLost"],
 "rest": {"Callouts": 2},                # RestSeconds per playlist (default -1 = no rest)
 "alpha": ["Attract"],                   # playlists played in name order (default random)
 "fulldmd_bg": ["Background", "Background.mp4"],
 "hud": ["PuPOverlays", "HUD.png"],      # frame PNG over the FullDMD video (labels draw above it)
 "backglass": ["Backglass", "Backglass.mp4"],
 "topper": ["Topper", "Topper.mp4"],
 "default_layout": "3 Screen - Backglass and FullDMD",
 "driver": "PinUPDisplayX.exe",
 "events": [ {"e": 501, "desc": "Game start", "to": "popover", "playlist": "GameStart",
              "file": "", "priority": 30, "action": "normal", "volume": 100} ]
}
"to": fulldmd(5) | backglass(2) | topper(0) | music(4) | callouts(6) | popunder(11) | popover(12)
"""
import json, os, shutil, sys

SCREEN = {"topper": 0, "backglass": 2, "music": 4, "fulldmd": 5, "callouts": 6, "popunder": 11, "popover": 12}
LAYOUTS = {
    # name: (ScreenType value, {screen: (desc, mode, custompos)})
    "Desktop": (0, {2: ("Backglass", "ForceBack", ""), 4: ("Music", "MusicOnly", ""), 5: ("FullDMD", "ForceBack", ""),
                    6: ("Callouts", "MusicOnly", ""), 11: ("PopUnderHUD", "ForcePopBack", "5,0,0,100,100"),
                    12: ("PopOverHUD", "ForcePop", "5,0,0,100,100")}),
    "2 Screen - FullDMD on Backglass": (2, {2: ("Backglass", "ForceBack", ""), 4: ("Music", "MusicOnly", ""),
                    5: ("FullDMD", "ForceBack", "2,15,30,70,70"), 6: ("Callouts", "MusicOnly", ""),
                    11: ("PopUnderHUD", "ForcePopBack", "2,15,30,70,70"), 12: ("PopOverHUD", "ForcePop", "2,15,30,70,70")}),
    "3 Screen - Backglass and FullDMD": (3, {2: ("Backglass", "ForceBack", ""), 4: ("Music", "MusicOnly", ""),
                    5: ("FullDMD", "ForceBack", ""), 6: ("Callouts", "MusicOnly", ""),
                    11: ("PopUnderHUD", "ForcePopBack", "5,0,0,100,100"), 12: ("PopOverHUD", "ForcePop", "5,0,0,100,100")}),
    "4 Screen - Backglass FullDMD and Topper": (4, {0: ("Topper", "ForceOn", ""), 2: ("Backglass", "ForceBack", ""),
                    4: ("Music", "MusicOnly", ""), 5: ("FullDMD", "ForceBack", ""), 6: ("Callouts", "MusicOnly", ""),
                    11: ("PopUnderHUD", "ForcePopBack", "5,0,0,100,100"), 12: ("PopOverHUD", "ForcePop", "5,0,0,100,100")}),
}
P_HDR = "ScreenNum,Folder,Des,AlphaSort,RestSeconds,Volume,Priority"
S_HDR = "ScreenNum,ScreenDes,PlayList,PlayFile,Loopit,Active,Priority,CustomPos"
T_HDR = "ID,Active,Descript,Trigger,ScreenNum,PlayList,PlayFile,Volume,Priority,Length,Counter,RestSeconds,Loop,Defaults"


def q(v):
    v = str(v)
    return f'"{v}"' if ("," in v or " " in v) and not v.startswith('"') else v


def write(path, lines):
    with open(path, "w", newline="") as f:
        f.write("\r\n".join(lines) + "\r\n")


def main():
    if len(sys.argv) < 3:
        print(__doc__); sys.exit(2)
    spec = json.load(open(sys.argv[1]))
    punch = sys.argv[sys.argv.index("--punch") + 1] if "--punch" in sys.argv else None
    name = spec["name"]
    root = os.path.join(sys.argv[2], name)
    os.makedirs(root, exist_ok=True)
    folders = list(dict.fromkeys(spec.get("folders", []) + ["FONTS", "PuPOverlays", "DMDSplash"]))
    for key in ("fulldmd_bg", "hud", "backglass", "topper"):
        if spec.get(key):
            folders.append(spec[key][0])
    for ev in spec.get("events", []):
        folders.append(ev["playlist"])
    folders = list(dict.fromkeys(folders))
    for d in folders:
        os.makedirs(os.path.join(root, d), exist_ok=True)

    rest, alpha = spec.get("rest", {}), set(spec.get("alpha", []))
    pl = [P_HDR] + [f"0,{q(d)},,{1 if d in alpha else 0},{rest.get(d, -1)},100,0" for d in folders]

    def triggers(screens):
        rows, tid = [T_HDR], 1
        def add(desc, trig, scr, plst, pfile, vol, pri, action):
            nonlocal tid
            rows.append(",".join(map(str, [tid, 1, q(desc), trig, scr, q(plst), q(pfile), vol, pri, "", "", "", action, 0])))
            tid += 1
        if spec.get("fulldmd_bg"):
            add("Startup FullDMD background", "D0", 5, spec["fulldmd_bg"][0], spec["fulldmd_bg"][1], "", 1, "SetBG")
        if spec.get("hud"):
            add("Startup HUD frame", "D0", 5, spec["hud"][0], spec["hud"][1], "", 1, "normal")
        if spec.get("backglass") and 2 in screens:
            add("Startup backglass", "D0", 2, spec["backglass"][0], spec["backglass"][1], "", 1, "SetBG")
        if spec.get("topper") and 0 in screens:
            add("Startup topper", "D0", 0, spec["topper"][0], spec["topper"][1], "", 1, "SetBG")
        for ev in spec.get("events", []):
            scr = SCREEN[ev.get("to", "popunder")]
            if scr not in screens:
                continue
            add(ev.get("desc", f"E{ev['e']}"), f"E{ev['e']}", scr, ev["playlist"], ev.get("file", ""),
                ev.get("volume", 100), ev.get("priority", 10), ev.get("action", "normal"))
        return rows

    od = os.path.join(root, "PuP-Pack_Options")
    default = spec.get("default_layout", "3 Screen - Backglass and FullDMD")
    for i, (lname, (stype, scr)) in enumerate(LAYOUTS.items(), start=1):
        d = os.path.join(od, lname)
        os.makedirs(d, exist_ok=True)
        srows = [S_HDR] + [f"{n},{q(desc)},,,0,{mode},,{q(cp) if cp else ''}" for n, (desc, mode, cp) in sorted(scr.items())]
        write(os.path.join(d, "screens.pup"), srows)
        write(os.path.join(d, "triggers.pup"), triggers(scr))
        write(os.path.join(d, "playlists.pup"), pl)
        bat = [f"rem {lname}", f'xcopy /y "PuP-Pack_Options\\{lname}\\*.pup"', f"echo {stype} > ScreenType.txt"]
        if lname == "Desktop":
            write(os.path.join(d, "pupinit.bat"), ["@echo off", 'start PuPDesktopPunch.exe "Visual Pinball Player" 10'])
            if punch and os.path.exists(punch):
                shutil.copy2(punch, os.path.join(d, "PuPDesktopPunch.exe"))
            bat += [f'xcopy /y "PuP-Pack_Options\\{lname}\\pupinit.bat"',
                    f'if exist "PuP-Pack_Options\\{lname}\\PuPDesktopPunch.exe" xcopy /y "PuP-Pack_Options\\{lname}\\PuPDesktopPunch.exe"']
        else:
            bat += ["if exist pupinit.bat del pupinit.bat"]
        write(os.path.join(root, f"{i} - {lname}.bat"), bat)
        if lname == default:
            for f in ("screens.pup", "triggers.pup"):
                shutil.copy2(os.path.join(d, f), os.path.join(root, f))
            write(os.path.join(root, "ScreenType.txt"), [f"{stype} "])
    write(os.path.join(root, "playlists.pup"), pl)
    for ver, exe in (("1.5", "PinUPDisplayX.exe"), ("2.0", "PinUPDisplayX2.exe")):
        d = os.path.join(od, f"Pinup-{ver}")
        os.makedirs(d, exist_ok=True)
        write(os.path.join(d, "usePuPDriver.ini"), ["#DO NOT REMOVE THIS FILE KEEP IN ROOT OF PuPPACK to Change Default PUP driver.", "[PINUP]", f"Driver={exe}"])
        write(os.path.join(root, f"Use PinUP {ver} driver.bat"), [f'xcopy /y "PuP-Pack_Options\\Pinup-{ver}\\usePuPDriver.ini"'])
    write(os.path.join(root, "usePuPDriver.ini"), ["#DO NOT REMOVE THIS FILE KEEP IN ROOT OF PuPPACK to Change Default PUP driver.", "[PINUP]", f"Driver={spec.get('driver', 'PinUPDisplayX.exe')}"])
    write(os.path.join(root, "EditThisPuPPack.bat"), ["for %%* in (.) do SET packname=%%~n*", "cd ..", "cd ..", "Start PinUPPackEditor.exe %packname%"])
    print(f"pack written: {root}  ({len(folders)} folders, default layout '{default}')")


if __name__ == "__main__":
    main()
```

### Appendix E: prep_pup_media.py
Media prep: normalise clips, stills, text splashes (MP4 or alpha MOV), contact sheets, probe.

```python
#!/usr/bin/env python3
"""prep_pup_media.py - turn the user's clips and art into PuP-standard media (ffmpeg + Pillow).

  video   IN OUT [--size 1920x1080|1280x720|1920x480] [--fit pad|crop|stretch] [--ss 12.5] [--to 15.5]
                 [--fade 0.25] [--mute] [--bg] [--crf 20] [--maxrate 5M] [--loudnorm]
          --bg = looping background: silent track, ~1 Mbit/s, no fades
  still   IN OUT.png [--size 1920x1080] [--fit pad|crop]          # RGBA PNG, transparency kept
  text    "LINE 1^LINE 2" OUT.mp4 --font FONT.ttf [--secs 3] [--size 1920x1080]
          [--color FFD020] [--outline 000000] [--bg BG.mp4|BG.png|black] [--anim zoom|flash|slide|none]
          [--alpha]  -> OUT.mov QuickTime Animation with alpha (for ForcePop overlay screens)
  sheet   OUT.jpg FILE...                                        # contact sheet of first/mid frames for review
  probe   FILE...                                                # one-line spec per file
"""
import json, math, os, subprocess, sys, tempfile


def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode:
        sys.stderr.write(r.stderr[-3000:])
        raise SystemExit(f"ffmpeg failed: {' '.join(cmd[:6])} ...")
    return r


def opt(args, name, default=None, flag=False):
    if name in args:
        if flag:
            return True
        return args[args.index(name) + 1]
    return False if flag else default


def wh(s):
    w, h = s.lower().split("x")
    return int(w), int(h)


def has_audio(path):
    r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "a", "-show_entries", "stream=index", "-of", "csv=p=0", path],
                       capture_output=True, text=True)
    return bool(r.stdout.strip())


def duration(path):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path], capture_output=True, text=True)
    try:
        return float(r.stdout.strip())
    except ValueError:
        return 0.0


def scale_filter(w, h, fit):
    if fit == "crop":
        return f"scale={w}:{h}:force_original_aspect_ratio=increase,crop={w}:{h}"
    if fit == "stretch":
        return f"scale={w}:{h}"
    return f"scale={w}:{h}:force_original_aspect_ratio=decrease,pad={w}:{h}:(ow-iw)/2:(oh-ih)/2:black"


def cmd_video(a):
    src, dst = a[0], a[1]
    w, h = wh(opt(a, "--size", "1920x1080"))
    fit = opt(a, "--fit", "pad")
    ss, to = opt(a, "--ss"), opt(a, "--to")
    bg = opt(a, "--bg", flag=True)
    mute = opt(a, "--mute", flag=True) or bg
    fade = float(opt(a, "--fade", "0" if bg else "0.2"))
    crf = opt(a, "--crf", "23" if bg else "20")
    maxrate = opt(a, "--maxrate", "1500k" if bg else "5M")
    inp = []
    if ss:
        inp += ["-ss", ss]
    if to:
        inp += ["-to", to]
    inp += ["-i", src]
    dur = (float(to) - float(ss or 0)) if to else max(duration(src) - float(ss or 0), 0.1)
    vf = [scale_filter(w, h, fit), "setsar=1", "fps=30"]
    if fade > 0:
        vf += [f"fade=t=in:st=0:d={fade}", f"fade=t=out:st={max(dur - fade, 0):.3f}:d={fade}"]
    cmd = ["ffmpeg", "-y", "-v", "error"] + inp
    if mute or not has_audio(src):
        cmd += ["-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo", "-map", "0:v:0", "-map", "1:a:0", "-shortest"]
        af = []
    else:
        cmd += ["-map", "0:v:0", "-map", "0:a:0"]
        af = ["aresample=48000"]
        if opt(a, "--loudnorm", flag=True):
            af.append("loudnorm=I=-16:TP=-1.5:LRA=11")
        if fade > 0:
            af += [f"afade=t=in:st=0:d={fade}", f"afade=t=out:st={max(dur - fade, 0):.3f}:d={fade}"]
    cmd += ["-vf", ",".join(vf)]
    if af:
        cmd += ["-af", ",".join(af)]
    cmd += ["-c:v", "libx264", "-profile:v", "high", "-pix_fmt", "yuv420p", "-preset", "slow", "-crf", crf,
            "-maxrate", maxrate, "-bufsize", "8M", "-g", "30", "-r", "30",
            "-c:a", "aac", "-b:a", "160k", "-ar", "48000", "-ac", "2", "-movflags", "+faststart", dst]
    run(cmd)
    print(f"{dst}: {w}x{h} 30fps {'silent' if mute else 'audio'} {duration(dst):.2f}s")


def cmd_still(a):
    from PIL import Image
    src, dst = a[0], a[1]
    w, h = wh(opt(a, "--size", "1920x1080"))
    fit = opt(a, "--fit", "pad")
    im = Image.open(src).convert("RGBA")
    r = (max if fit == "crop" else min)(w / im.width, h / im.height)
    im = im.resize((max(1, round(im.width * r)), max(1, round(im.height * r))), Image.LANCZOS)
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    out.paste(im, ((w - im.width) // 2, (h - im.height) // 2), im)
    out.save(dst)
    print(f"{dst}: {w}x{h} RGBA")


def hexcol(s):
    s = s.lstrip("#")
    return tuple(int(s[i:i + 2], 16) for i in (0, 2, 4))


def cmd_text(a):
    from PIL import Image, ImageDraw, ImageFont
    text, dst = a[0], a[1]
    font = opt(a, "--font")
    secs = float(opt(a, "--secs", "3"))
    w, h = wh(opt(a, "--size", "1920x1080"))
    col, outl = hexcol(opt(a, "--color", "FFD020")), hexcol(opt(a, "--outline", "000000"))
    bg = opt(a, "--bg", "black")
    anim = opt(a, "--anim", "zoom")
    alpha = opt(a, "--alpha", flag=True)
    lines = text.split("^")
    fps, n = 30, int(round(secs * 30))
    tmp = tempfile.mkdtemp()
    base = int(h * 0.62 / max(len(lines), 1) * (0.62 if w / h < 3 else 0.8))
    fit_size = base                               # shrink until the widest line fits 88% of the width
    if font:
        probe_draw = ImageDraw.Draw(Image.new("RGBA", (8, 8)))
        while fit_size > 12 and max(probe_draw.textlength(l, font=ImageFont.truetype(font, fit_size)) for l in lines) > 0.88 * w / 1.06:
            fit_size = int(fit_size * 0.93)

    def frame(i):
        t = i / fps
        if anim == "zoom":
            s = min(1.0, 0.25 + 0.75 * (t / 0.35)) if t < 0.35 else 1.0 + 0.02 * math.sin(t * 6)
        else:
            s = 1.0
        visible = not (anim == "flash" and int(t * 6.67) % 2 == 1 and t < secs - 0.6)
        im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        if visible:
            d = ImageDraw.Draw(im)
            size = max(8, int(fit_size * s))
            f = ImageFont.truetype(font, size) if font else ImageFont.load_default()
            total = len(lines) * size * 1.15
            y = (h - total) / 2
            off = 0
            if anim == "slide" and t < 0.4:
                off = int((1 - t / 0.4) * w)
            for ln in lines:
                tw = d.textlength(ln, font=f)
                d.text(((w - tw) / 2 + off, y), ln, font=f, fill=col + (255,), stroke_width=max(2, size // 14), stroke_fill=outl + (255,))
                y += size * 1.15
        if i < 6:                                  # quick fade in / out
            im.putalpha(im.getchannel("A").point(lambda v: v * (i + 1) // 6))
        elif i > n - 7:
            im.putalpha(im.getchannel("A").point(lambda v: v * (n - i) // 7))
        im.save(os.path.join(tmp, f"f{i:04d}.png"))
    for i in range(n):
        frame(i)
    pat = os.path.join(tmp, "f%04d.png")
    if alpha:
        dst = os.path.splitext(dst)[0] + ".mov"
        run(["ffmpeg", "-y", "-v", "error", "-framerate", "30", "-i", pat, "-c:v", "qtrle", "-pix_fmt", "argb", dst])
    else:
        if bg == "black":
            bgin = ["-f", "lavfi", "-i", f"color=c=black:s={w}x{h}:r=30:d={secs}"]
        elif bg.lower().endswith((".png", ".jpg", ".jpeg")):
            bgin = ["-loop", "1", "-t", str(secs), "-i", bg]
        else:
            bgin = ["-stream_loop", "-1", "-t", str(secs), "-i", bg]
        run(["ffmpeg", "-y", "-v", "error"] + bgin + ["-framerate", "30", "-i", pat,
             "-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo",
             "-filter_complex", f"[0:v]{scale_filter(w, h, 'crop')},fps=30,setsar=1[b];[b][1:v]overlay=0:0:format=auto[v]",
             "-map", "[v]", "-map", "2:a", "-t", str(secs), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20",
             "-r", "30", "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", dst])
    print(f"{dst}: '{text}' {secs}s {anim}{' alpha' if alpha else ''}")


def cmd_sheet(a):
    from PIL import Image, ImageDraw
    dst, files = a[0], a[1:]
    tiles = []
    for f in files:
        for frac in (0.15, 0.6):
            t = duration(f) * frac
            tmp = tempfile.mktemp(suffix=".png")
            subprocess.run(["ffmpeg", "-y", "-v", "error", "-ss", f"{t:.2f}", "-i", f, "-frames:v", "1", "-vf", "scale=480:-2", tmp])
            if os.path.exists(tmp):
                im = Image.open(tmp).convert("RGB")
                ImageDraw.Draw(im).text((6, 6), f"{os.path.basename(f)} @{t:.1f}s", fill=(255, 255, 0))
                tiles.append(im)
    if not tiles:
        raise SystemExit("no frames")
    cols = 4
    tw, th = 480, max(t.height for t in tiles)
    sheet = Image.new("RGB", (cols * tw, math.ceil(len(tiles) / cols) * th), (30, 30, 30))
    for i, t in enumerate(tiles):
        sheet.paste(t, ((i % cols) * tw, (i // cols) * th))
    sheet.save(dst, quality=85)
    print(f"{dst}: {len(tiles)} frames")


def cmd_probe(files):
    for f in files:
        r = subprocess.run(["ffprobe", "-v", "error", "-print_format", "json", "-show_streams", "-show_format", f], capture_output=True, text=True)
        d = json.loads(r.stdout or "{}")
        v = next((s for s in d.get("streams", []) if s["codec_type"] == "video"), {})
        au = next((s for s in d.get("streams", []) if s["codec_type"] == "audio"), None)
        br = int(d.get("format", {}).get("bit_rate", 0) or 0) / 1e6
        print(f"{os.path.basename(f)}: {v.get('codec_name')} {v.get('width')}x{v.get('height')} {v.get('pix_fmt')} "
              f"{v.get('r_frame_rate')} {float(d.get('format', {}).get('duration', 0) or 0):.2f}s {br:.1f}Mb/s "
              f"audio={'yes' if au else 'no'}")


if __name__ == "__main__":
    if len(sys.argv) < 3:
        print(__doc__); sys.exit(2)
    c, rest = sys.argv[1], sys.argv[2:]
    {"video": cmd_video, "still": cmd_still, "text": cmd_text, "sheet": cmd_sheet, "probe": cmd_probe}[c](rest)
```

### Appendix F: vpx_script.py
Read the script out of a .vpx (`pip install olefile`).

```python
#!/usr/bin/env python3
"""vpx_script.py - read the script inside a .vpx (pip install olefile).
  python3 vpx_script.py extract TABLE.vpx OUT.vbs
Extract only: changed script goes back through the VPX script editor (the user pastes it, or I drive
VPX on their PC), so VPX itself saves and signs the table."""
import struct, sys


def get_script(path):
    import olefile
    ole = olefile.OleFileIO(path)
    data = ole.openstream("GameStg/GameData").read()
    i = 0
    while i < len(data) - 8:
        ln, tag = struct.unpack("<i4s", data[i:i + 8])
        if tag == b"CODE":
            sl = struct.unpack("<i", data[i + 8:i + 12])[0]
            return data[i + 12:i + 12 + sl].decode("latin-1")
        if tag == b"ENDB":
            break
        i += 4 + ln
    return None


if __name__ == "__main__":
    if len(sys.argv) != 4 or sys.argv[1] != "extract":
        print(__doc__); sys.exit(2)
    s = get_script(sys.argv[2])
    if s is None:
        sys.exit("no CODE record found (locked table?)")
    open(sys.argv[3], "w", encoding="latin-1", newline="").write(s)
    print(f"{sys.argv[3]}: {len(s.splitlines())} lines")
```