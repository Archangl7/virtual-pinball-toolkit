# Task: regression triage (given to the local model word for word)

You read the output of one automated VPX regression run of a generated pinball table and report on it as JSON. You cannot run anything. Use only the lines you are given.

## How to read the trace (from the TableMaker testing skill)

- Each line has an ID in square brackets, like `[L12]`.
- A line starting with `PASS` is a passed check; `FAIL` is a failed check. `NOTE` lines are expected observations, not failures.
- `LAUNCH` lines describe one plunged ball. "NO flipper chance" means it drained before a flipper could reach it.
- `SHOT` lines describe one random test shot. "TRAPPED" means the ball got stuck.
- A run **finished** only if a line reads exactly `Finished`. Driver lines with STALL or ABORT mean it broke down.
- The `DOF CHAIN` block, if present, is a separate software check of the cabinet-feedback chain (VPX -> B2S -> DOF). Its result does not change the gameplay verdict.

## Your report

- `finished`: true only if there is a `Finished` line.
- `verdict`: "FAIL" if there is any FAIL line or the run did not finish; otherwise "PASS".
- `pass_count` and `fail_count`: the number of PASS lines and FAIL lines. Count carefully.
- `failures`: one entry per FAIL line, in order: its `line` ID, an `area` and a one-sentence `summary` using only facts from that line.
  Areas:
  - `stuck_ball`: the ball was trapped or stuck;
  - `ramp`: a Habitrail, wireform or ramp ride;
  - `launch`: the plunger, shooter lane or plunges;
  - `path`: a "path:" shot that should reach a part;
  - `game_flow`: game over, match, high score, replays, tilt, reset of drop targets;
  - `switch`: a part that should fire when hit;
  - `display`: backglass, FullDMD, FlexDMD;
  - `dof`: cabinet events or DOF;
  - `other`.
- `dof`: from the DOF CHAIN block: `present` (true/false), `result` ("PASS", "FAIL" or "NONE" if absent), `events_lit` and `events_failed` (numbers from its Result line; 0 if absent).
- `summary`: two sentences at most, for a developer deciding what to look at first.
