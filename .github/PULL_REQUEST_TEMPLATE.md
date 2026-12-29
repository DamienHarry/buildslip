## What changes for users

Describe the problem and how to reproduce the change with invented data. Keep real inputs and private file paths out of this public review.

## Checks

List what you ran and any checks you could not run.

- Run `node build.cjs --check` and `node --test core.test.cjs cli.test.cjs`.
- For adapter changes, test a missing input, invalid totals and a marker that must never appear in output.
- For threshold changes, include an equality case and verify it in the browser and CLI.
