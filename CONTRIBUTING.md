# Contributing

Use Node.js 22 or 24. Edit `src/` and regenerate the single HTML file. Only synthetic examples belong in this repository. Never attach real reports to a public issue.

```sh
node build.cjs
node build.cjs --check
node --test *.test.cjs
```

The shared input layer reduces reports to measurements, numeric context and fixed reason codes. Test each new adapter with unexpected metadata, invalid totals and a sentinel string that must never reach a viewer, report, CLI diagnostic or runner output. Verify exact equality, a missing report, an unset threshold, a marginal failure and an inconclusive report. Check the English and Chinese samples under `docs/` after changing output.

For coverage changes, check both measured and unlisted additions. Confirm that aggregate exports never contain paths, code or context labels. Include raw Git and reporter files only when they are synthetic. The [patch guide](docs/patch.md) describes supported formats.

## Optional cross-project checks

If you have local, reviewed checkouts of RowTrail, HAR Silhouette, SuiteDelta, MaskPair, OmitMap, LagProof and PluralDeck beside this project, use Node 22.12 or later to run the command below. It loads JavaScript from those sibling checkouts. Only point it at your trusted sources.

```sh
node integration.cjs --sources ..
node check-bookings.cjs --rowtrail ../rowtrail
```

The booking check needs only the trusted RowTrail checkout. It directly applies every subset of seven edits to the CSV rows and checks room and time uniqueness. Of 128 schedules, 24 are feasible. It then verifies 2,187 combinations of required, held or free edits at eight limits. The last three cases run both standalone CLIs from a new temporary directory.

The integration check recreates the text examples and exercises 300 generated runs, including synthetic images passed directly to the MaskPair core. It also replays 1,056 OmitMap reports with different scopes, simulated removals, byte weights, thresholds and missing baselines. For LagProof it tests 1,920 reports against a separate scan of every historical version over the full range of possible changes. The cases include revision IDs, recurring values, no saved logs and minute and hour grids. To reproduce the screenshot counts in the checked-in example, follow MaskPair’s setup steps, then run `node maskpair.cjs examples/before.png examples/after.png --layout examples/layout.json` from that project. Compare the result to [pixels.json](./examples/pixels.json).

For RowTrail, the check recreates all four proof files, generates 2,000 three-way problems with insertions, deletions, conflicting values, shared targets and pins, and requires each deliberately invalid witness to fail. The tests also check an alternating chain of 100,000 decisions. Compare a new proof with `python3 ../rowtrail/checks/proof.py examples/booking.proof.json`. Keep proof fixtures small and synthetic because the graph can identify a dataset.

For PluralDeck, the check compares three library reports to fresh runs. A second implementation enumerates 96 screen states and checks coverage and scope for 768 sets of exclusions, pins and saved cases, each with and without the search budget. It also exercises a domain with 45 digits.

## Optional browser checks

Use Python 3.10 or later with Python Playwright, a local browser engine and Node on PATH. All page requests go to a small in-memory test fixture. The tests include clipboard denial, both languages, exports, thresholds, whole-run replacement and a marker that must not appear in the saved app or summaries.

```sh
python -m playwright install chromium firefox webkit
python browser_test.py
TEST_ENGINE=firefox python browser_test.py
TEST_ENGINE=webkit python browser_test.py
```

These environment assignments use POSIX syntax. Set `CAPTURE_DOCS=1` to regenerate the screenshots. The workflow uses only the local action and verifies its outputs for the original six reports and for all thirteen checks together. The optional integration test also compares all 256 subsets of eight notification inputs with the version report, then swaps one permitted input on each side to check that the scope change requires review.
