## Summary

Re-applied the changes from `milestone/scan-20260910` directly to `Develop`.
They had been merged only into that milestone branch, which was never rolled
up. Every `actions/checkout` on `Develop` now sets
`persist-credentials: false`, and `Develop` gains the actionlint workflow, the
Dependabot configuration, `SECURITY.md` and a README link to it. The closed
audit issues (#27, #28, #30, #45 and others) now describe the default branch
correctly. Closes #63.

## Spec

### Intent and Rationale

- The issue offered two fixes. I took the second one: re-apply the milestone's
  changes on `Develop`. The worker has repeatedly refused to merge `Develop`
  into the milestone, which is 416 commits behind, and a rollup PR would
  regress `pages.yml`.
- Each re-applied file was taken from the milestone branch with
  `git checkout origin/milestone/scan-20260910 -- <file>`, so the content is
  what was already reviewed and merged there. Two files then differ from the
  milestone on purpose: `README.md` (it keeps `Develop`'s audit paragraphs,
  below) and `.github/workflows/actionlint.yml` (review changed its `curl`
  line to a literal release URL, so the download host is visible; the
  SHA-256 check is unchanged).

### Essential Design Decisions

- `.github/workflows/pages.yml` was not taken from the milestone. Its copy
  pins `actions/checkout` v4.4.0 and `upload-pages-artifact` v3.0.1 and drops
  `timeout-minutes`, all of which are older than `Develop` (#60, #61, #64).
  `Develop`'s `pages.yml` already sets `persist-credentials: false`.
- The README keeps `Develop`'s two audit paragraphs and adds the milestone's
  `## Security` section after them. The milestone version had dropped the
  audit paragraphs only because it predates them.
- Besides `persist-credentials: false`, the four re-applied workflows also
  carry the milestone's other changes:
  - `pull_request` filters change from `["*"]` to `["**"]`, so milestone PRs
    are checked.
  - A per-PR `concurrency` group is added.
  - `markdown-lint.yml` no longer runs on push.

  These are part of "its changes", and the fleet's `milestone-branch-filters`
  and `workflow-triggers` rules require them for any workflow file a run
  touches.
- The milestone branch is left as is. Deleting a remote branch cannot be
  undone, and once this lands its changes are all on `Develop`. I reopened no
  issues: after merge, their closed state matches the default branch, which is
  what the issue asked for.

### Undiscoverable Facts

- Intent revalidation: review — reviewed Develop@24d5092bcbc7 — since
  2026-12-15T23:17:33Z (issue opened) — 1 overlapping, 0 cited by an owner, 0
  delivered by this issue. Classification: **actionable**. The one commit
  (`24d5092`, #64) touches only `pages.yml`, which this PR does not change.
- The worker's record was INCOMPLETE for `.github/dependabot.yml`,
  `.github/workflows/actionlint.yml` and `SECURITY.md`. I ran
  `gh api "repos/stSoftwareAU/NEAT-AI-Snapshot/commits?sha=Develop&since=2026-12-15T23:17:33Z&path=<file>"`
  for each, plus `INTENT.md` and `README.md`. All returned 0 commits, and
  `INTENT.md` does not exist.
- I checked the actionlint v1.7.12 SHA-256 pinned in `actionlint.yml` (`8aca8db9…`)
  against the release asset's `digest` from
  `gh api repos/rhysd/actionlint/releases/tags/v1.7.12`, and it matches. A
  direct download of the checksum file returned 403 in the container. The
  `actions/checkout` SHA `3d3c42e5…` resolves to `v7.0.1` with
  `gh api repos/actions/checkout/commits/v7.0.1`.
- `gitleaks.yml` still runs `git fetch` after checkout with no persisted
  credential. That works because the repository is public
  (`gh repo view --json visibility` returns `PUBLIC`).

## Evidence

Backend/CI change only; no UI files touched.

- `actionlint < /dev/null`: exit 0, no findings, across all six workflows.
- `semgrep scan --config p/default --metrics=off --quiet .github`: exit 0.
- `markdownlint-cli2@0.23.2` over `README.md` and `SECURITY.md`: 0 issues.
- `grep -c 'persist-credentials: false'` returns 1 for each of the six
  workflows, which is one per checkout step.
- `git diff origin/milestone/scan-20260910 -- <the seven re-applied files>` at
  the head shows only two differences: the six audit lines added to
  `README.md` and the literal-URL `curl` line in `actionlint.yml`. The other
  five files are identical to the milestone.

```mermaid
flowchart LR
    M[milestone/scan-20260910] -- "7 files; 5 verbatim, README and actionlint adjusted" --> B[issue-63 branch]
    D[Develop] -- "pages.yml, README audit lines kept" --> B
    B -- PR --> D
```

## Test Plan

- No test added or edited. The repository has no test suite or workflow
  validator, and every invariant this PR adds already came from the reviewed
  milestone content. Verification was the actionlint, semgrep and
  markdownlint runs above, all on the head.
- <!-- vibe-quality-gate-skipped reason="the repository has no ./quality.sh; actionlint, semgrep and markdownlint were run instead" -->
  The repository has no `./quality.sh`, so no full gate ran.

Not checked: the new and changed workflows have not run on GitHub Actions.
They run on this PR. The `actionlint.yml` download from `github.com` could not
be exercised in the container, which returned 403 on release downloads.
