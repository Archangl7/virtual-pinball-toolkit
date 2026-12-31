# Virtual Pinball Toolkit

By **Pinball King**, as a way to give back to the virtual pinball community.

Tools that take some of the repetitive work out of making and testing Visual Pinball X tables, with or without an AI assistant.

It does not make a finished table for you. You still design the table: where every part goes, the shots, the rules, the art and the sound, and a lot of playing and adjusting.

What it helps with:

- **A starting point.** You list the parts and their positions in a layout file (`layout.json`), and it builds a basic `.vpx` with working flippers, physics and simple scoring.
- **Checking.** It looks for common mistakes, such as spots where a ball can get stuck.
- **Test runs.** It can run test shots in VPX by itself and report what went wrong. It can miss things, so play the table yourself too.

**Status:** early version, testers wanted. It has been used on one development PC so far. Expect rough edges, and please report them under Issues.

## What you need first

The toolkit works with what you already have installed. It contains no one else's tables, sounds or programs.

- **Visual Pinball X 10.8 or newer.** The basic table parts are made from the example tables that come with it.
- **The VPW Example Table**: [download page on VPUniverse](https://vpuniverse.com/files/file/7787-vpin-workshop-example-resource-table/). It's free, but you must sign in to VPUniverse or create a free account before you can download it. Unzip it; setup looks for `Example Table VPW 1.7.vpx`. The physics and sounds come from your own copy.
- **B2S Server** for the backglass and **FlexDMD** for the score display. You can build and play a basic table without them, but those screens stay empty, and the test run checks both.
- **PinUP Player (Popper)**, only if you want to make PuP packs.

`setup.cmd` checks each of these, including the Visual Pinball version, and shows B2S Server and FlexDMD separately. It says "Ready to build" when a basic table can be built, and names any missing backglass or DMD support below that. More links: [SETUP.md](SETUP.md).

## What's inside

| Part | What it does |
| --- | --- |
| `Table Builder.cmd` | A first version of a drag-and-drop screen for making a table: bumpers, targets, posts and walls. Flippers, ramps, lights and rules can't be edited in it yet. |
| `TableMaker/generate.cjs` | Builds a `.vpx`, a backglass and a test copy from a layout. Refuses to build when it finds ball traps. |
| `TableMaker/tools/test-table.ps1` | Builds, runs the test copy in VPX, checks the result and prints a short report. |
| `TableMaker/tools/preview.py` | Draws the table from above, with a grid to sketch on. |
| `TableMaker/tools/readback.cjs` | Brings wall changes made in the VPX editor back into the layout. |
| `TableMaker/tools/bake.ps1` | Bakes real light and shadow into the textures of still 3D parts (Blender and an NVIDIA card). Steps: "Baked light" in `TableMaker/LAYOUT_FORMAT.md`. |
| `TableMaker/import-vpx.cjs` | Turns the basic parts of an existing table into a layout. |
| `TableMaker/lib/cpu.cjs` | A computer player two, also useful for test games. |
| `.agents/skills/` | Checks that work on any table: the static audit, the release gate, the sound check, the backglass maker. |
| `community-skills/VPX-TABLE-BUILDING-GUIDE.md` | A tutorial for people: how to build a table by hand, from the first scan to the release. |
| `community-skills/` | DOF matrix tools, a virtual cabinet and skill files from a community table builder. See [CREDITS.md](CREDITS.md). |
| `docs/script-samples.vbs` | Short script samples to copy: switches, kickers, flashers, moving baked parts, VR rooms. |
| `docs/KNOWN-PROBLEMS.md` | What goes wrong with tables and cabinets, and what fixed it. |

## How making a table goes

1. **Plan it (you).** Sketch the playfield on paper or in any drawing program: flippers, ramps, targets, and the shots you want.
2. **Enter the layout (you, or an AI assistant with you).** Every part gets a position and a size in `layout.json`. Start from a copy of the example. For bumpers, targets, posts and walls you can try the drag-and-drop screen.
3. **Build (the toolkit).** One command turns the layout into a `.vpx`. If it finds a spot where a ball could get stuck, it stops and tells you where.
4. **Test (the toolkit).** VPX opens, the toolkit fires test shots, and you get a list of what passed and what failed.
5. **Play and adjust (you).** Does a shot feel wrong? Change the layout, build and play again. Expect to go around many times. This is most of the work.
6. **Make it yours (you).** Rules, artwork, sounds, lights and the backglass. The toolkit has helpers for these, but the ideas and the art are yours.
7. **Check before you share.** Run the checks one last time, play full games, and credit the people whose work is in your table.

If you move walls in the VPX editor, `readback.cjs` brings those changes back into the layout. Other changes made in the editor are lost at the next build, so make them in the layout.

## Start here

1. Double-click `setup.cmd`. It checks what you have and gets what is missing. Details: [SETUP.md](SETUP.md).
2. Build the example:

   ```powershell
   node TableMaker/generate.cjs TableMaker/tables/example/layout.json --force
   ```

3. Test it. VPX opens, plays by itself and closes. Leave the keyboard alone while it runs:

   ```powershell
   .\TableMaker\tools\test-table.ps1 -Table example -NoCabinet -NoTriage
   ```

   **Known:** about 1 plunge in 18 on the example drains before a flipper can reach it. The test then reports "plunges reach a flipper before draining" as a FAIL. The setup is fine; the layout still needs work there.

4. Copy `TableMaker/tables/example` to a new name and change the layout. [LAYOUT_FORMAT.md](TableMaker/LAYOUT_FORMAT.md) explains every entry.

Using an AI assistant? Point it at [AGENTS.md](AGENTS.md).

## Setting up buttons, solenoids, plunger and nudge

That is a separate project: [Pinscape Pico JSON Generator](https://github.com/Archangl7/pinscape-pico-json-generator), a screen for making a Pinscape Pico configuration. It is experimental: it works on the maker's own cabinet and needs more testers. Check every configuration in the official Pinscape Pico Config Tool before you connect a solenoid.

## What it doesn't do

- It makes original tables. It contains no ROMs, no tables made by others, and no copies of real machines.
- It can't judge how a table feels. Play it.
- AI assistants are not good at making walls. Draw the curves and guides yourself in the VPX editor, then bring them back into the layout with `readback.cjs`.
- It never changes your installed tables or your cabinet's settings.
