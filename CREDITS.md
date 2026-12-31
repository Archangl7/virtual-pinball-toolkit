# Credits

The Virtual Pinball Toolkit is made by **Pinball King**. It stands on the work of these people:

**VPin Workshop (VPW)** and the people behind its example table. The tables this toolkit builds use their work, which each user fetches from their own copy (see [SETUP.md](SETUP.md)):
- flipper and physics corrections: nFozzy, Rothbauerw
- target bouncer and rubber work: iaakki, wrd1972, apophis
- mechanical sounds: Fleep
- ramp rolling sounds: nFozzy
- ball shadows: iaakki, apophis, Wylte

Some things in this toolkit were learned from VPW's example tables and adapted: the outlines of the slingshots and inlane guides (`TableMaker/lib/assembly.cjs`), the way the ball trough works (`TableMaker/lib/trough.cjs`) and the soft shadow under the ball (`TableMaker/modules/game.vbs`).

**Credit VPW and Fleep in every table you release with this toolkit.**

**The VPX table building guide and skill files** that many of the checks and the working method come from were written by a community table builder, who is happy for them to be shared if they help others.
The guide, their skill files, the DOF tool `dofx.py` and the virtual cabinet built on it are in `community-skills/`. The letter shapes in `dofx.py` come from [DirectOutput](https://github.com/DirectOutput/DirectOutput) (MIT License, Copyright (c) 2012-2018 DirectOutput (Swisslizard), Copyright (c) 2019-2026 Swisslizard & the DirectOutput team; full text in [docs/DirectOutput-LICENSE.txt](docs/DirectOutput-LICENSE.txt)).

**The FirePower (Vs A.I.) team** (3rdaxis, Rothbauerw, G5K and Slydog43): their table showed that a computer opponent works in VPX. The computer player here was written from scratch after studying how theirs plays; none of their code is used.

**Visual Pinball** (the vpinball developers), **vpxtool** (francisdb), **B2S Server**, **FlexDMD** and **DirectOutput**: nothing here works without them. **Blender** bakes the light. The basic table parts are made from Visual Pinball's own example tables, on each user's PC (`TableMaker/tools/import-vpx-parts.cjs`).

**Pinscape Pico** and its Config Tool are by [MJR](https://github.com/mjrgh/PinscapePico). The JSON generator the README links to is an independent project.

## Using this toolkit in your own work

The toolkit is free, with credit, and not for sale: [PolyForm Noncommercial License 1.0.0](LICENSE). Use it, change it, fork it and share it for any noncommercial purpose, as long as you keep the license and its "Required Notice" line with it. Tables you make contain some of the toolkit's script, so the same goes for them: share them freely, but don't sell them. That covers our own work only; parts credited above under another license keep that license. The programs and VPW parts you install yourself keep their makers' own terms.
