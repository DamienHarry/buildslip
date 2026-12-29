# Patch coverage

[English guide](../README.md) · [中文用法](../README.zh-CN.md) · [Open the offline app](../index.html#patch)

A green repository-wide percentage can hide a missed branch in a change. Start with [a shipping fee change](../examples/change/shipping.diff) and [its coverage.py report](../examples/change/current.json). All four tests passed. Two surcharges were never exercised.

[![Lines 10 and 13 are missed. Two selected contexts cover the seven labeled hits.](patch.png)](https://damienharry.github.io/DamienHarry/demos/buildslip/#patch)

## Reproduce the measurement

Run from the repository root with Node 22 or 24. Use local data from one trusted run. The first two commands produce the same [portable counts](../examples/change/counts.json).

```sh
node buildslip.cjs --patch examples/change/shipping.diff --line-report examples/change/current.json --format patch
node buildslip.cjs --patch examples/change/shipping.diff --line-report examples/change/current.info --format patch
node buildslip.cjs examples/change/counts.json --limits examples/change/limits.json --check
```

The last command intentionally returns 1. To see paths, line numbers and context names on your machine, use the explicit local format. Its output can be sensitive. Never upload this format as a public job summary.

```sh
node buildslip.cjs --patch examples/change/shipping.diff --line-report examples/change/current.json --format line-map
```

## Prepare a pair for your repository

1. Choose the two revisions. Pass a complete, two-sided unified text diff for the source directories your coverage tool measures. For a pull request, choose an appropriate merge base and the tested revision. Use identical checkouts, generated code and source maps. Do not rely on this tool to detect a stale report.
2. Run your tests on the newer revision and save **one** line report. Use existing tooling. BuildSlip does not fetch refs, read a source tree, run tests or execute a patch.
3. In **Patch coverage**, use **Open file pair** to select the diff and coverage together. For reports stored in another directory, copy the two inputs to a folder first, or use the CLI. The app keeps the raw files only in the patch view. Source is hidden for imported files until you check **Show source here**.
4. Select **Missed** to find statements that had zero hits. Inspect **Unlisted** lines and **Unmatched** files separately. Select a context to see which lines it reached. Choose **Save counts** to keep the aggregate. Choose **Review counts** to transfer only the numbers and limit to the review. It replaces an example or adds one check to real reports. A synthetic example cannot be merged into real measurements.

Use repository-relative paths in the diff. Replace `BASE`, `HEAD` and `src/` as needed.

```sh
git diff --no-color --no-ext-diff --src-prefix=a/ --dst-prefix=b/ BASE HEAD -- src/ > change.diff
node buildslip.cjs --patch change.diff --line-report coverage/lcov.info
```

Save UTF-8 text, including all hunk headers, context and line markers. Git format patches (email), merge diffs, colored output, external diff tools and binary patch data are unsupported. New-side coordinates include replacements. Deleted lines and metadata-only renames do not contribute. Binary notices require review. An empty or metadata-only input cannot demonstrate added-line coverage.

### Accepted reports

| Format | Interpretation |
| --- | --- |
| LCOV `.info` or `.lcov` | Combine positive `DA` counts across complete records for each source. Validate `LF` and `LH` if present. Use `TN` as an optional context label. |
| [coverage.py JSON](https://coverage.readthedocs.io/en/latest/cmd.html) | Use executed, missing and explicitly excluded lines. Validate their partitions against the summary. Contexts are optional. |
| [Istanbul](https://github.com/istanbuljs/nyc) `coverage-final.json` | Use the highest statement count for each statement start line. A statement spanning multiple lines does not supply a count for every continuation line. |

For Python test labels, one way to produce a report in an existing pytest-cov environment is

```sh
python -m pytest --cov=src --cov-context=test
python -m coverage json --show-contexts -o coverage.json
```

This is **line** coverage. A positive `BRDA` count does not override `DA:11,0`. In a Node 22/24 test fixture, two closing braces had branch hits but zero line hits. Some reporting tools include those branches in the line decision. A different instrumentation provider may omit the braces altogether. Compare like with like.

### Match paths explicitly

Match the full repository-relative path with case preserved. Windows separators in coverage reports are accepted. A report with an absolute root can use `--coverage-root /work/repo`. This option removes that prefix only at a directory boundary. It never opens the named directory.

If all files are unmatched and one prefix fits every added path, the browser can suggest it. Check it first. More than 32 candidate prefixes, multiple matching roots or only a partial fit produce no suggestion. Unmatched files cannot make the gate pass. Distinct raw paths collapsing to one path after normalization are rejected.

## Reason about missing data

The sample changes 11 lines. Seven were executed and two were missed. The report supplies no line records for `else:` or the comment. It is tempting to ignore any line that looks like a comment. The app has no parser for the programming language, so it leaves each unreported line visible.

| Minimum | Result | Reason |
| --- | --- | --- |
| 60% | Pass | Even 7/11 meets the target. |
| 80% | Review | 7/11 falls short and 9/11 could pass. |
| 90% | Over limit | Even 9/11 falls short. |

The observed rate is **7/9**. The two bounds are **7/11** and **9/11**. Percentages use hundredths rounded down, including when comparing to limits. That yields 77.77% observed and 63.63–81.81% as possible displayed outcomes. Explicit exclusions contribute to none of the denominators.

The conservative margin is guaranteed headroom for a pass, or the best-case shortfall for a failure. An interval straddling the threshold, unmatched files, binary changes or no measured lines require review. With no minimum the check stays unrated unless the evidence already requires review. The automatic limit draft skips unlisted lines. Set `minPatchCoverage` manually.

## What the label selection proves

Every label names observed execution. It can be a test, suite or setup phase. Some hits have no label. With up to 16 distinct labels the app finds a smallest set covering every labeled hit. It uses a table of line masks and their supersets. With 17 to 4,096 labels it repeatedly chooses the largest gain, breaking ties by label. It makes no selection above that limit. **Show all labels** includes alternatives.

This can help a reviewer trace an unexpected change. It cannot identify a sufficient regression suite, prove a test asserted anything, or prove that replaying labels in isolation will reproduce the same behavior.

## Boundaries and reproduction

Each file is limited to 12 MiB. Limits include 100,000 additions, 10,000 changed text files, 500,000 lines per text input or line records, 250,000 label associations and 4,096 characters per path or label. JSON nesting and key counts are bounded. The local line map refuses more than 8 Mi UTF-16 code units of repeated paths and labels. Count exports stay available.

The shipping example was generated with Python 3.12, coverage.py 7.18.1 and pytest-cov 7.1.0. The JSON omits a timestamp and redundant function and class summaries. The matching LCOV report is included. The locally tested matrix also included Node 22 and 24 and Jest's Babel and V8 providers. The project contains synthetic data, no service tokens and no imported coverage engine.
