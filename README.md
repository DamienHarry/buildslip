# BuildSlip

**Turn a pile of CI reports into one pull request summary.** Set limits, spot missing checks and share the numbers without copying paths, URLs or logs.

[Try six reports](https://damienharry.github.io/DamienHarry/demos/buildslip/) · [Pipe a report](#check-a-piped-report) · [GitHub Action](#github-action) · [Sample Markdown](./docs/sample.md) · [中文](./README.zh-CN.md)

**Download v0.1.0**　[buildslip.cjs](https://github.com/DamienHarry/buildslip/releases/download/v0.1.0/buildslip.cjs) · [Offline HTML](https://github.com/DamienHarry/buildslip/releases/download/v0.1.0/buildslip.html) · [Release notes and SHA-256](https://github.com/DamienHarry/buildslip/releases/tag/v0.1.0)

[![BuildSlip shows six checks, four within their limits and two outside. The slow run missed its limit by 180 ms.](./docs/en.png)](https://damienharry.github.io/DamienHarry/demos/buildslip/)

The example build has **93.33% line coverage** and a **93 performance score**. It also lost four clean Playwright checks and added 430 ms to the request span. Change the time limit from 250 to 430. The timing passes at equality and the lost tests remain visible. Remove a required input and the result becomes **Needs review**.

**More examples**　[Why 100% can fail](https://damienharry.github.io/DamienHarry/demos/buildslip/#icu) · [Check a three-way merge](https://damienharry.github.io/DamienHarry/demos/buildslip/#merge) · [Replay six quotes](https://damienharry.github.io/DamienHarry/demos/buildslip/#lag) · [Zero-growth npm update](https://damienharry.github.io/DamienHarry/demos/buildslip/#npm) · [Check added lines](https://damienharry.github.io/DamienHarry/demos/buildslip/#patch)

## Start with reports you already have

You can use Lighthouse or Istanbul by itself. Reports normally contribute one check. PluralDeck contributes two. No server, account or runtime packages are required.

1. Save [index.html](./index.html) with GitHub’s **Download raw file** button and open it locally.
2. Select **Open reports** and choose all the JSON files from one run together. The first import clears the entire sample. Each subsequent batch replaces the reports, keeping your chosen limits.
3. Select a check to inspect its basis. Set a limit, or use **Fill blank limits** to draft missing rules from conclusive measurements. It never overwrites an existing rule. Review the draft, then choose **Save limits**.
4. Reuse that file with **Load limits**. A configured limit also requires the corresponding report. Use **Copy Markdown** or export a script-free HTML page or aggregate JSON.

A positive margin means room to spare. A negative one is the distance to the limit. The direction depends on the check. A blank threshold stays unrated.

- BuildSlip multiplies the [Lighthouse](https://github.com/GoogleChrome/lighthouse) performance score by 100. Compare the [93-point example](./examples/lighthouse.json) against `minPerformance`.
- [Istanbul / nyc](https://github.com/istanbuljs/nyc) supplies covered and total lines in `coverage-summary.json`. Compare [280 of 300 lines](./examples/coverage.json) against `minLineCoverage` as a percentage.
- [SuiteDelta](https://github.com/DamienHarry/suite-delta) counts previously clean tests that changed or disappeared. Set `maxLostTests` and try the [four lost checks](./examples/tests.json). For JUnit, export counts from SuiteDelta first. Use [this JUnit summary](./examples/tests-junit.json) in place of `tests.json`. It flags three missing or changed passes, including a potential move. Reports may omit retries.
- [HAR Silhouette](https://github.com/DamienHarry/har-silhouette) measures the change in request span. Set `maxSpanIncreaseMs` and try the [430 ms increase](./examples/timing.json).
- [MaskPair](https://github.com/DamienHarry/maskpair) counts changed pixels outside masked regions. Set `maxChangedPixels` and try the [540-pixel change](./examples/pixels.json).
- [RowTrail](https://github.com/DamienHarry/rowtrail) adds edited, added and removed rows. Set `maxChangedRows` and try the [seven changed rows](./examples/rows.json).
- [OmitMap](https://github.com/DamienHarry/omitmap) counts newly reachable npm locations. Set `maxNpmArrivals` to cover dependencies that change places with existing ones.
- [LagProof](https://github.com/DamienHarry/lagproof) checks whether saved revisions or values can share one refresh delay. Set `maxUnreproducibleRows` to limit the number left out even at the best delay.
- [RowTrail three-way merge](https://github.com/DamienHarry/rowtrail/blob/main/docs/merge.md) checks how many edits must be put on hold under one set of constraints. Use a numerical proof with `maxHeldEdits`. This can run alongside a two-table comparison.
- [PluralDeck](https://github.com/DamienHarry/pluraldeck) supplies a count of missed ICU options and a count of reachable options. Pair `maxMissedBranches` with `minReachableBranches`.
- [PluralDeck version counts](examples/wording-original.json) check for changed messages unseen by saved tests. Use `maxUnseenMessages`.

Use a single JSON report per kind, 12 MiB each, up to twelve kinds including patch coverage. For the six comparisons above the merge, use their aggregate exports. Raw HARs, screenshots, CSVs, execution traces and Playwright reporter files belong in the respective source tools. For Istanbul, select the `json-summary` reporter. For Lighthouse, select JSON output.

## How can 100% coverage fail?

[![The six cases now reach 32 of 32 branches. The minimum reachable count is 33.](./docs/icu.png)](https://damienharry.github.io/DamienHarry/demos/buildslip/#icu)

[Compare three runs](https://damienharry.github.io/DamienHarry/demos/buildslip/#icu) under [the same limits](./examples/icu-limits.json). The rules require zero missed options and at least 33 reachable options.

| Counts | Hits | Result |
| --- | ---: | --- |
| [Original](./examples/pluraldeck-original.json) | 32/33 | One miss |
| [Less scope](./examples/pluraldeck-narrow.json) | 32/32 | One option lost |
| [Fix one case](./examples/pluraldeck-fixed.json) | 33/33 | Both pass |

Open [the narrower project](https://damienharry.github.io/DamienHarry/demos/pluraldeck/#scope-en). Twelve inputs were excluded. They are the only way to reach one Polish plural at a library locker. Restore them, then change case 02 from 12 books to 22 to close the gap. The suite still has six cases.

```sh
node buildslip.cjs examples/pluraldeck-narrow.json --limits examples/icu-limits.json --check
node buildslip.cjs examples/pluraldeck-fixed.json --limits examples/icu-limits.json --check
```

The first exits 1, the second exits 0. In PluralDeck use **Export → Counts** or redirect the default CLI output to JSON. The check uses saved cases or a CLI replay. Suggested edits count only after you apply them. Keep the original messages and fixtures local. Set both limits from a trusted baseline. A stable count can hide different branches, so review changes in the source catalogs and input domains too.

## Can full coverage hide a change?

[![Both suites reach 18 of 18 ICU branches. Three messages change and none of the changes appears in the two saved cases.](./docs/wording.png)](https://damienharry.github.io/DamienHarry/demos/buildslip/#wording)

[Try the version check](https://damienharry.github.io/DamienHarry/demos/buildslip/#wording). In the [notification screen](https://damienharry.github.io/DamienHarry/demos/pluraldeck/#compare-en), three Chinese messages read the next switch in a cycle. Two saved inputs cover all the branches. Neither input detects the crossed labels.

1. The [initial comparison](examples/wording-original.json) has three changed messages, none seen. A limit of zero fails.
2. [Add two tests](examples/wording-reviewed.json). Now the saved tests can see all three changes. The limit passes, but six of eight settings still show different text. Check whether the changes are correct.
3. [Fix the labels](examples/wording-fixed.json). All eight inputs now agree.
4. [Switch to the library](examples/wording-scope.json). Twelve inputs disappeared. Raising the limit cannot resolve a scope change.

```sh
node buildslip.cjs examples/wording-original.json --limits examples/wording-limits.json --check
node buildslip.cjs examples/wording-reviewed.json --limits examples/wording-limits.json --check
```

The first command exits 1, the second 0. For your project, export **Counts** from PluralDeck's **Compare** tab or use `node pluraldeck.cjs after.json --before before.json`. Supply its `pluraldeck-delta/1` result to BuildSlip and choose `maxUnseenMessages` from 0 to 384. A locale and key count once if their text changes for any shared input, yet remains identical on every comparable test saved in the new version. A change to the permitted input set or the list of locale and key pairs requires review, even if both lists still have the same length.

BuildSlip checks the consistency of the counts. Use PluralDeck and the original catalogs to reproduce them. Detailed reports, fixtures and translation files are rejected. Shared inputs, changed text and exact domain sizes do not appear in BuildSlip exports.

## How many edits really need to wait?

[![Two bookings compete for the same studio. The best feasible plan holds two changes, exactly at the limit.](./docs/merge.png)](https://damienharry.github.io/DamienHarry/demos/buildslip/#merge)

[Try four scenarios](https://damienharry.github.io/DamienHarry/demos/buildslip/#merge) or [inspect the original sheets](https://damienharry.github.io/DamienHarry/projects/rowtrail/#merge). B2 and B4 each request the same studio at 14:00. One booking must stay in place, blocking another move. The least possible loss is **two**. Set the limit to two and compare these files.

| Numerical proof | What the numbers mean |
| --- | --- |
| [Bookings](./examples/booking.proof.json) | **Pass**. No edit conflicts on its own. Sharing slots costs two. |
| [Prioritize B4](./examples/pinned.proof.json) | **Over**. Reserving 14:00 for B4 forces three other bookings to stay put. |
| [Require both](./examples/blocked.proof.json) | **Review**. Two decisions have only one target. No threshold makes this feasible. |
| [Desk edits](./examples/desk.proof.json) | **Over**. Three pairs disagree directly. The total is three even before enforcing unique desks. |

```sh
node buildslip.cjs examples/booking.proof.json --limits examples/merge-limits.json --check
node buildslip.cjs examples/blocked.proof.json --limits examples/merge-limits.json --check
```

The first exits 0, the second exits 1. To generate a file, choose **Numerical proof** in RowTrail or run its three-way CLI with `--format proof`. BuildSlip checks that every decision has a valid choice, the targets are distinct and the cost equals a recomputed lower bound. A blocked proof must show a set with too few targets. Invalid proofs exit 2. The first part of a feasible total is what each decision would cost alone **with the current pins**. The rest comes from competition for targets.

A proof describes the reduced assignment. Its numbers can still reveal relationships. Keep it local and regenerate it in a trusted job from the intended tables, keys, unique fields and pins. The proof alone cannot confirm those choices or authenticate the tables. The exported BuildSlip summary omits the graph.

## Why does a two-row conflict count as one miss?

[![Four of six quotes match now, five fit the best shared delay, and all six can match individually.](./docs/lag.png)](https://damienharry.github.io/DamienHarry/demos/buildslip/#lag)

[Try price replay](https://damienharry.github.io/DamienHarry/demos/buildslip/#lag) or open [the six quotes in LagProof](https://damienharry.github.io/DamienHarry/demos/lagproof/). The current delay reproduces four quotes. Changing the delay can recover one more. Two of the saved rates conflict, so **at least one** quote stays unmatched for any single delay. Give each quote its own delay and all six are possible.

```sh
node buildslip.cjs examples/lag.json --limits examples/lag-limits.json --check
```

The [zero-miss rule](./examples/lag-limits.json) deliberately exits with 1. The reading is `events − maximumMatched`, measured over the supplied grid. The three counts show what retuning can recover, the cost of sharing a delay and how many rows cannot be reproduced even alone. They compare totals. Different delays can match different rows.

Use **Export → Counts JSON** in LagProof, or its default CLI output. BuildSlip accepts only the aggregate format. A replay with no saved column needs review. The limit checks the best fit on the supplied grid. Confirm the time step and comparison mode at the source. A passing result does not identify the delay used in production. To test a specific delay, use LagProof's `--require current`.

## Both installations contain 19 packages. What changed?

[![The totals stay at 19. Two arrivals from dev and two departures leave a net change of zero.](./docs/npm.png)](https://damienharry.github.io/DamienHarry/demos/buildslip/#npm)

[Open the example](https://damienharry.github.io/DamienHarry/demos/buildslip/#npm) or select **Try the npm example**. The [print studio](https://damienharry.github.io/DamienHarry/demos/omitmap/#swap) moved an SVG exporter and its codec into development while the preview tool and a helper moved out. **17 stayed, 2 left and 2 arrived.** The arrival limit of zero fails. Change it to two and the check passes.

```sh
node buildslip.cjs examples/npm.json --limits examples/npm-limits.json --check
```

For your own project use **Save counts only → JSON** in OmitMap with a baseline. The CLI equivalent is `node omitmap.cjs current.json --before previous.json --format json`. Keep `--details` off. The default root scope uses all platforms and follows optional and required peer requests, excluding development dependencies. A different scope or missing baseline needs review. A move to another path counts as an arrival. A version change at the same reachable location contributes no new path.

Only actual arrivals count. A hypothetical cut or a limit embedded in an OmitMap report cannot override a BuildSlip limit. [This thirteen-check policy](./examples/all-limits.json) and the [test workflow](./.github/workflows/test.yml) show how to combine it with the six landing-page checks, the replay, merge verification, patch coverage and three localization checks.

## What did this patch leave untested?

All four tests passed in the [shipping fee example](examples/change/shipping.diff). Open **Patch coverage**, then **Missed**. The island and heavy-parcel fees on lines 10 and 13 have no hits. Select either test label to find the lines it reached.

[![Two added surcharges have zero hits. Seven of nine measured lines are covered.](docs/patch.png)](https://damienharry.github.io/DamienHarry/demos/buildslip/#patch)

Choose a unified text diff and **one** LCOV, coverage.py JSON or Istanbul `coverage-final.json` report. Verify the files came from the same revision. Save the small counts JSON, or bring the numbers back as a seventh optional check. Names, paths, test labels and code stay out of the summary.

```sh
node buildslip.cjs --patch examples/change/shipping.diff --line-report examples/change/current.json --limits examples/change/limits.json --check
```

This returns 1. Seven of nine measured additions ran, with two more lines unlisted. A minimum of 60% passes, 80% needs review, and 90% fails even if both unknowns were covered. [Read the bounds and prepare your files](docs/patch.md). Use `--format patch` without limits to save only counts. `--format line-map` exposes paths, line numbers and context names for local inspection.

## Check a piped report

Download the bundled [buildslip.cjs](https://github.com/DamienHarry/buildslip/releases/download/v0.1.0/buildslip.cjs) for Node.js 22 or 24. Check the [SHA-256 digest](https://github.com/DamienHarry/buildslip/releases/tag/v0.1.0), then open a terminal in the download folder. The script with the same name in the source tree needs the rest of the checkout.

Run `node buildslip.cjs --demo` to review the six synthetic reports. Add `--zh` for Chinese or `--format json` for structured output. The example is isolated from files, pipes and custom limits.

**Can both edits go through?** Put [rowtrail.cjs](https://github.com/DamienHarry/rowtrail/releases/download/v0.1.0/rowtrail.cjs) in the same directory as BuildSlip. The first command emits a numerical proof. The second checks the assignment, verifies the minimum loss and compares it with the allowed two holds.

```sh
node rowtrail.cjs --merge --example --format proof | node buildslip.cjs --stdin --max-held 2 --check
```

| After `--example` | Minimum held | Exit |
| --- | ---: | ---: |
| No extra flags | 2 | 0 |
| `--keep 5` | 3 | 1 |
| `--keep 2 --keep 5` | No feasible plan | 1 |

Use `--format json` on the BuildSlip side to distinguish `over` from `review`. The [independent check](check-bookings.cjs) enumerates 128 possible schedules. For this example, every combination of seven keep/hold/free choices and eight limits agrees with the assignment proofs.

- `--stdin` accepts one complete UTF-8 JSON report up to 12 MiB. It counts toward the 12-file limit. It can accompany other report files. Empty input, duplicate reports and invalid proofs exit 2.
- `--max-held 2` is shorthand for [this merge policy](examples/merge-limits.json). Use `--limits FILE` for a multi-check policy. Keep trusted limits separate from report data.
- In Bash CI, set `set -o pipefail` so an upstream failure also fails the pipeline. The proof reveals assignment structure. A valid proof alone cannot tie it to the intended workbook. Generate it from the reviewed inputs in the same trusted job.

Rebuild the CLI with `node build-cli.cjs --out standalone.cjs` in a trusted source checkout. To compare an existing file without running it, use `node build-cli.cjs --check standalone.cjs` at its matching tag.

## Command line

Use Node.js 22 or 24. Start in the repository root. No installation step.

```sh
node buildslip.cjs examples/lighthouse.json examples/coverage.json
node buildslip.cjs examples/lighthouse.json examples/coverage.json --format limits
```

Redirect the second command to a fresh path and review the numbers. The [sample limits](./examples/limits.json) require all six reports. This complete example intentionally exits with **1**.

```sh
node buildslip.cjs examples/tests.json examples/timing.json examples/pixels.json examples/rows.json examples/lighthouse.json examples/coverage.json --limits examples/limits.json --check
```

Choose `--format markdown` (default), `html` or `json` for the summary and `--zh` for Chinese. Use `--format limits` separately from `--check`. It fills blank limits from the current observations, clamping negative span increases to zero. A draft cannot tell you what your release should tolerate.

| Verdict | Condition | Exit with `--check` |
| --- | --- | ---: |
| `review` | A required report is absent or evidence is inconclusive. | 1 |
| `over` | At least one conclusive result fails a limit. | 1 |
| `unset` | At least one conclusive report has no limit. | 1 |
| `passed` | Every supplied and required check is conclusive and within limits. | 0 |

The first applicable verdict wins. The summary retains individual states. Without `--check` a readable review exits with 0. Invalid files, duplicated formats, inconsistent totals or invalid options exit with 2. Input names and parser excerpts are omitted from errors.

## GitHub Action

The [job summary](docs/sample.md) pairs each check with its verdict. The second column lists the observed value, limit and signed margin above the supporting counts. This layout is also used for copied Markdown. For automation, read the action outputs or use `--format json`.

Place both reports and a **trusted** limits file in the runner workspace first. This two-report example needs only the `minPerformance` and `minLineCoverage` keys alongside `"format": "buildslip-limits/1"`. Use reviewed limits from the base revision when enforcing a rule on contributions.

```yaml
- name: Summarize build checks
  id: summary
  uses: DamienHarry/buildslip@238578073e682894a5a86dcd27c878c0fb407d20
  with:
    reports: |
      reports/lighthouse.json
      coverage/coverage-summary.json
    limits: ci/buildslip-limits.json
    check: "true"
    language: en
```

Paths are relative to the workspace, one literal file per line. No globs or shell commands. The action uses Node 24 and writes the job summary and six outputs, `verdict`, `passed`, `over`, `review`, `missing` and `unset`. The last five count checks. If the rules require both ICU measurements and PluralDeck is absent, `missing` increases by two. The default `check: "false"` is informational. Set `language: zh-CN` for Chinese. The action never posts a comment, downloads artifacts or uses a GitHub token. See the [tested fixture step](./.github/workflows/test.yml) and [action definition](./action.yml).

For a patch-only job, provide the two files and a trusted limit such as [this policy](examples/change/limits.json). You may also add `reports` as above. Use `coverage_root` for an explicit directory prefix in the coverage report. The action reads only the given workspace files. Generate the patch and coverage on the tested revision before this step.

```yaml
- name: Check added lines
  uses: DamienHarry/buildslip@238578073e682894a5a86dcd27c878c0fb407d20
  with:
    patch: reports/change.diff
    line_report: reports/lcov.info
    limits: ci/patch-limits.json
    check: "true"
```

## How far to trust a summary

- Reports are supplied by the caller. BuildSlip cannot establish their origin or verify that all runs used the same environment, test selection, masks, thresholds or dataset. A passing review covers only the configured measurements and the reports supplied.
- Incomplete captures, increases in HTTP errors, ambiguous tests, changed project selection, unexpected test results, fully masked images, unresolved table keys, changed columns, empty line coverage and missing scores require review. Increasing the limit does not clear those warnings. Malformed data fails validation.
- Performance and line coverage use two decimal places, rounded down. Line coverage is recomputed from `total.lines.covered` and `total.lines.total`. Keep existing test, accessibility and security checks in CI.
- The browser uses neither storage nor telemetry. Opening the hosted page contacts GitHub Pages. For sensitive inputs, use the downloaded app offline. Exports contain fixed labels, numeric facts and status codes. Counts and timing patterns can still be confidential. Review the preview before sharing.

The [examples](./examples/) are synthetic. The cross-project checks use public examples from seven source tools. The performance and coverage inputs are fictional. [Development and integration checks](./CONTRIBUTING.md) · [MIT license](./LICENSE)
