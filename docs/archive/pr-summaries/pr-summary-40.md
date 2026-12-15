## Summary

Added a job-level `timeout-minutes: 10` to the `deploy` job in
`.github/workflows/pages.yml`. A stalled Pages deploy can no longer hold the
runner and the `pages` concurrency group for up to GitHub's 360-minute cap.
Closes #40.

## Spec

### Intent and Rationale

- The other four workflows (`dependency-review.yml`, `gitleaks.yml`,
  `markdown-lint.yml`, `semgrep.yml`) each set a job timeout; `pages.yml` was
  the only job without one.
- 10 minutes matches the issue's suggestion and the value three of those four
  workflows use.

### Essential Design Decisions

- The change is one line. The pins, triggers and steps are untouched.
- No workflow validator was added. The repository has none, and a timeout is
  a bound on the job, not a behaviour its correctness depends on. The
  fleet's file-scoped audit check 5 already reports a missing
  `timeout-minutes`.

### Undiscoverable Facts

- Intent revalidation: review — reviewed Develop@2fdbf5b91a3d — since
  2026-09-08T16:32:31Z (issue opened) — 1 overlapping, 0 cited by an owner, 0
  delivered by this issue. Classification: **actionable**. The overlapping
  commit `4d29ae930335` (#60), read through `gh api`, only re-pins
  `actions/upload-pages-artifact` and adds no timeout. The worker had marked
  `pages.yml` as not checked, so I checked `.github/workflows/pages.yml`
  myself.
- An earlier attempt could not push because its token lacked the `workflow`
  scope (issue comment). This run commits only; the push is the worker's.

## Evidence

Backend/CI change only; no UI files touched.

- Before (`origin/Develop`): parsing the file with `yaml.safe_load` gives
  `jobs.deploy.timeout-minutes` = `None`.
- After (head): the same parse gives `10`, an integer in `0 < t <= 15`
  (exit 0).
- `actionlint` over every workflow: no findings, exit 0.

## Test Plan

- No test added or edited. The repository has no test suite or workflow
  validator. Verification was the YAML parse and `actionlint` run above, on
  the head.
- <!-- vibe-quality-gate-skipped reason="the repository has no ./quality.sh; actionlint and a YAML parse were run instead" -->
  The repository has no `./quality.sh`, so no full gate ran.

Not checked: the workflow has not run on GitHub Actions with the new timeout.
That happens after merge, on push to `Develop`.
