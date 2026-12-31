# Rules for AI assistants

- **The person decides how the table looks and feels.** You build and measure. Show a picture and get a yes before you move walls or change the layout.
- **Edit `layout.json`, never the built `.vpx`.** A rebuild replaces the `.vpx`. If the person changed walls in the VPX editor, run `TableMaker/tools/readback.cjs` before you rebuild.
- **Never change** installed tables, ROMs, DirectOutput files or cabinet settings. Read other people's tables; don't copy from them.
- **One editor per table.** A `.vpx` can't be merged, so two assistants never work on the same table. For everything else, use a branch each.
- **Test by the size of the change.** Looks only: build and take one picture. Rules or physics: run `test-table.ps1`.
- **Say what really happened.** "Not run in VPX" is a fine answer. "Passed" needs a finished test trace.
- **A test hangs?** Take a screenshot and read the dialog before you close VPX. Close only the VPX you started.
- **Look for a proven fix first:** [docs/KNOWN-PROBLEMS.md](docs/KNOWN-PROBLEMS.md), then the VPW example table, then the VPX source. When you learn something new, add it there.

## A build, step by step

1. Read the known problems that touch what you're changing.
2. Edit the layout, then run `generate.cjs`. Fix the traps it reports; don't switch the check off.
3. Run `test-table.ps1`, which also runs the static audit and the release gate.
4. Look at the picture the test took.
5. Look at the finished table as a stranger would: does it start, score, show the score, light the backglass and end the game? The known problems list is your checklist.
6. Hand over with three things: what changed, what was tested, and what only a person can judge.
