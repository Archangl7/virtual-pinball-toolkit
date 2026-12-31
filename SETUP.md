# Setup

Windows 10 or 11.

## The short way

1. Install Visual Pinball X 10.8 or newer (link below), if you don't have it yet.
2. Get the VPW example table from its [download page on VPUniverse](https://vpuniverse.com/files/file/7787-vpin-workshop-example-resource-table/). **Sign in to VPUniverse or create a free account first; you can't download without one.** Unzip it in your Downloads folder.
3. Double-click `setup.cmd` in the toolkit folder. It looks for `Example Table VPW 1.7.vpx` in the toolkit folder, Downloads, the Desktop and Visual Pinball's Tables folder.

Saved the VPW table somewhere else? Open PowerShell in the toolkit folder and tell setup where it is:

```powershell
.\setup.cmd -Vpw "C:\your folder\Example Table VPW 1.7.vpx"
```

It shows what you have and what is missing, asks before it gets anything, and brings in the Visual Pinball and VPW parts from your own copies by itself. Run it again whenever you like.

"Ready to build" means a basic table can be built. B2S Server and FlexDMD get their own lines: without them a table still builds and plays, but without a backglass or score display.

The rest of this page is the same by hand.

## Install

| What | Where from | Notes |
| --- | --- | --- |
| Visual Pinball X 10.8 or newer | [vpinball releases](https://github.com/vpinball/vpinball/releases) | Setup checks the version. |
| B2S Server | [b2s-backglass releases](https://github.com/vpinball/b2s-backglass/releases) | For the backglass. Not needed to build. |
| FlexDMD | [flexdmd releases](https://github.com/vbousquet/flexdmd/releases) | For the score display. Not needed to build. |
| Node.js 22 or newer | [nodejs.org](https://nodejs.org) | Runs the builder. |
| vpxtool 0.40.3 | [vpxtool releases](https://github.com/francisdb/vpxtool/releases) | Put `vpxtool.exe` in `tools\vpxtool\`. |
| Blender 4.2 (optional) | [blender.org](https://www.blender.org/download/lts/4-2/) | Only for baking light. Unpack the portable zip into `tools\`, so that `tools\blender-4.2...\blender.exe` exists. |
| Python 3 with Pillow and numpy | [python.org](https://www.python.org) | Draws the pictures. `pip install pillow numpy` |
| VPW Example Table 1.7.1 | [VPUniverse download page](https://vpuniverse.com/files/file/7787-vpin-workshop-example-resource-table/) | Sign in or create a free account first. Unzip it: you need `Example Table VPW 1.7.vpx`. The toolkit only reads it. |
| PinUP Player (optional) | [nailbuster.com](https://www.nailbuster.com/wikipinup) | Only for PuP packs. |

## Fetch the VPW parts (once)

The physics scripts, mechanical sounds and a few pictures belong to the VPW team and Fleep, so they are not in this project. This command takes them from your own download and checks each one:

```powershell
node TableMaker/tools/import-vpw.cjs "C:\path\to\Example Table VPW 1.7.vpx"
```

Without this step the builder stops and reminds you.

## Make the basic parts (once)

The starting points for flippers, bumpers, lights and the empty table come from the example tables in your own Visual Pinball folder. Your Visual Pinball is only read:

```powershell
node TableMaker/tools/import-vpx-parts.cjs
```

## If your folders differ

The toolkit expects VPX in `C:\vPinball\VisualPinball` and DirectOutput in `C:\DirectOutput\Config`. If yours are elsewhere, copy `pinball-config.example.json` to `pinball-config.json` and change the paths.

## Windows gets in the way

- **"Running scripts is disabled":** start the tool with `powershell -ExecutionPolicy Bypass -File <tool>`.
- **Defender removes a file:** it has mistaken a generated table script, and once `vpxtool.exe`, for malware. Check that you downloaded vpxtool from the link above before you decide to allow it.
