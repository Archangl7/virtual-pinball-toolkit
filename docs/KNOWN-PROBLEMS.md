# Known problems and what fixed them

Each entry says how sure we are. **Proven:** fixed and checked on a real machine. **Seen:** it happened, but the cause or cure isn't confirmed. Most cabinet entries come from one machine, so back up a file before you change it.

## A table won't start

| What you see | Cause and cure | |
| --- | --- | --- |
| "Game name not found" | The table uses a made-up ROM name. Add `madeup,real` to `VPinMAME\VPMAlias.txt`. | Proven |
| Script error from a small slip (a stray comma, a broken name) | Extract the script to a `.vbs` beside the table and fix it there. | Proven |
| "vpmInit" or "cvpmFlips2.Init" called twice | Remove one of the calls in the `.vbs`. | Proven |
| "File not found" | A PUP pack or picture folder is missing. | Seen |
| "Can't load SPA" | VPinSPA is a separate install. | Seen |
| Crash while loading with colour files | A bad Serum file. Rename the `.cRZ` and `.cROMc` files to `.off`. | Proven |
| "Load Error" on a picture | The picture inside the `.vpx` is damaged. Don't save it in the editor. | Seen |
| Fails once, then works | Start it several times before you change anything. | Seen |
| The ROM seems missing on an original table | It may not use one. Read the script first. | Proven |
| "Line too long" | VPX refuses very long script lines. Wrap them with ` _`. | Proven |
| An old script keeps running | VPX runs `<table>.vbs` beside the table instead of the script inside it. Move the old file away. | Proven |
| "BASS ... can't find a free/valid driver" | Windows has no sound output, often because a screen's HDMI sound dropped out. The table is fine. | Proven |

Never edit the bytes of a `.vpx`: VPX then calls it corrupt.

## The backglass is empty or on the wrong screen

| What you see | Cause and cure | |
| --- | --- | --- |
| A `.directb2s` exists but no window appears | It may have lamps with `Parent="DMD"` and no `DMDImage`, which stops B2S Server 2.1.6 silently. Set `ShowStartupError` to 1 in `B2STableSettings.xml` to see it, then set it back. | Seen |
| Wrong screen | A bad `.res` file (even a blank first line), or a PUP pack made for another number of screens. | Seen |
| A strip of the backglass is hidden | Set `GrillHeight` to 0 in that table's own `.directb2s`. It changes that table only. | Proven |
| The full-DMD picture is missing | Check `DMDType` in the `.directb2s` and `HideB2SDMD` in `B2STableSettings.xml`. | Proven |

## The score is missing or in the wrong place

| What you see | Cause and cure | |
| --- | --- | --- |
| Hidden behind the full DMD | `FormToFront` from 1 to 0 in `B2STableSettings.xml`. | Proven |
| Backglass digits stay dark | The script turns off its display timer in cabinet mode, and that timer also feeds the backglass. Keep it on. | Proven |
| A setting in `DmdDevice.ini` does nothing | The section name is wrong. Use the game name for PinMAME, `FlexDMD.GameName` for FlexDMD, and the table's file name for UltraDMD. | Proven |
| A ROM table shows no score | Set `showpindmd` to 1 for that ROM. | Proven |
| The score window has shrunk to a dot | Give it a readable size in its `DmdDevice.ini` section. If the script sets `Controller.Hidden = 1`, no window opens at any size. | Proven |
| The score window won't go away | `virtualdmd enabled = false` in that game's section. | Proven |

Many settings are saved by ROM name, so one change can reach several tables. Don't rename `cGameName` to separate them: DOF finds its toy effects by that name.

## Balls get stuck or drain unfairly

- **Closed one-way gates are traps.** Rest a test ball against each one.
- **A tilted stand-up target in open play** can balance a ball on its upper corner. Put a small pointed wall (a cap) behind that corner. The build check misses this; the free-ball test finds it.
- **Gaps a little smaller than a ball** wedge it. Leave clearly more than a ball's width, or close the gap.
- **A pop bumper in a closed room** has a low spot it can't reach. Feed it off centre and give a resting ball a way out.
- **A lip that sticks out past its wall** kicks the ball well off line. Keep the tip on the wall's own line.
- **A drop target bank that runs up the table** can hold a ball in the hole of a dropped middle target. Give the bank `stall_ms` and `stall_area`: a ball that sits still knocks down the target holding it.
- **Drop targets only answer hits on their face.** Add a hidden twin if the ball can come from behind.
- **Lower a ramp only when no ball is under it.**

## Script traps

- `And` and `Or` always work out both sides. Nest the `If`s when the second part is only safe after the first.
- A one-line `If` can't hold `ElseIf`.
- Names ignore upper and lower case. With two Subs of one name, only the last runs.
- Hex numbers from `&H8000` to `&HFFFF` are negative. Use plain numbers for colours.
- `Eval` of an unknown name gives an empty value and no error.
- Before you destroy a ball that rode a ramp, take it off the ramp-sound list. After you move a ball off a flipper, release it from the flipper script.
- Two balls can drain in the same instant. Count both, or multiball never ends.
- Keep everything a player earns separately for each player.

## Looks

- A PNG with transparency turns opacity on by itself. Switch it off for solid parts.
- Give every part a material, or it can show up pink on another PC.
- A classic light with a picture shows the picture even when it's off. Use a flasher with a light map.
- Lights belong in front of what they mark, seen from the player.

## Testing

- "It started" isn't enough. Look for message boxes and early exits, and take a picture of every screen.
- Attract mode hides score faults. Add a coin, press start, then take the picture.
- Compare what you tested with the full list of tables before you say "finished".
