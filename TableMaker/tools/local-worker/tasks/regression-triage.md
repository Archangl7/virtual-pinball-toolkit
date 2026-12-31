# Task: regression triage, v2 (given to the local model word for word)

You read the output of one automated VPX regression run of a generated pinball table and explain its failures as JSON. You cannot run anything. Use only the lines you are given.

The checking script has already worked out the facts: whether the run finished, the verdict, the counts, the DOF result and **the list of FAIL line IDs**. Don't recount anything. Your job is interpretation.

## How to read the trace (from the TableMaker testing skill)

- Each line has an ID in square brackets, like `[L12]`. Write IDs without the brackets: `L12`.
- `PASS` lines are passed checks and `FAIL` lines are failed checks. `NOTE` lines are expected observations, not failures.
- `LAUNCH` lines describe one plunged ball; "NO flipper chance" means it drained before a flipper could reach it.
- `SHOT` lines describe one random test shot; "TRAPPED" means the ball got stuck.
- A `path:` check fires a ball along a planned shot and expects it to reach the named part.

## Your report

- `failures`: exactly one entry for **each FAIL line ID listed in FACTS**, in that order. Each entry has:
  - `line`: the ID;
  - `area`, one of:
    - `stuck_ball`: the ball was trapped or stuck, including sweeps that report trapped balls;
    - `ramp`: a Habitrail, wireform or ramp ride;
    - `launch`: the plunger, shooter lane or plunges;
    - `path`: a "path:" check;
    - `game_flow`: game over, match, high score, replays, tilt, drop-target reset;
    - `switch`: a part that should fire when hit;
    - `display`: backglass, FullDMD, FlexDMD;
    - `dof`: cabinet events or DOF;
    - `other`;
  - `summary`: one sentence using only facts and numbers from that line, or from LAUNCH/SHOT lines next to it.
- **No FAIL lines means `failures` is an empty list `[]`.** The DOF result is in FACTS and is reported by the script: never add an entry for DOF, NOTE lines or anything that is not a listed FAIL ID.
- `first_look`: the ID of the failure a developer should look at first (the one most likely to cause others, or that most affects play), or `none` if there are no FAIL lines.
- `summary`: two sentences at most, for a developer deciding what to look at first. Use no numbers that are not in the lines.
