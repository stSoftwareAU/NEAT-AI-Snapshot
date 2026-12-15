## Summary

Repinned the `Checkout` step in `.github/workflows/pages.yml` from
`actions/checkout` v4.4.0 (Node 20 runtime) to v7.0.1 (Node 24 runtime). That
is the same SHA the other four workflows in this repository already use, so
the Pages deploy will keep running after GitHub removes `node20` on
2026-09-16. The step also now sets `persist-credentials: false`.
Closes #41.

## Spec

### Intent and Rationale

- `pages.yml` was the only workflow still on the v4 line. The issue asks for
  the v7.0.1 pin already used by `dependency-review.yml`, `gitleaks.yml`,
  `markdown-lint.yml` and `semgrep.yml`.
- The SHA was resolved in this run with
  `gh api repos/actions/checkout/commits/v7.0.1 --jq .sha` →
  `3d3c42e5aac5ba805825da76410c181273ba90b1`. It matches the issue and the
  other workflows. The tag's `action.yml` declares `using: node24`.

### Essential Design Decisions

- The step also sets `persist-credentials: false`, which the issue did not
  ask for. Any workflow file this run changes must pass the fleet's
  `checkout-persist-credentials` check. The job needs no checkout credential:
  `upload-pages-artifact` packs `docs/`, and `deploy-pages` authenticates with
  the `id-token: write` OIDC token. No step runs `git push` or `git fetch`.
- Nothing else changed: the triggers, permissions, timeout and other pins are
  untouched.

### Undiscoverable Facts

- Intent revalidation: review — reviewed Develop@1f52c486427f — since
  2026-09-08T16:32:39Z (issue opened) — 2 overlapping, 0 cited by an owner, 0
  delivered by this issue — INCOMPLETE. Classification: **actionable**. The
  worker marked the bare workflow names as not checked, so I ran
  `gh api "repos/stSoftwareAU/NEAT-AI-Snapshot/commits?sha=Develop&since=2026-09-08T16:32:39Z&path=.github/workflows/<name>.yml"`
  for all five workflows, and the same query for `INTENT.md`. Only `pages.yml`
  has commits since the issue opened: `48d1035889ad` (#61, job timeout) and
  `4d29ae930335` (#60, `upload-pages-artifact` repin). Neither touches the
  checkout pin. No commit touches `INTENT.md`.
- An earlier attempt could not push because its token lacked the `workflow`
  scope (issue comment). This run commits only; the worker does the push.

## Evidence

This is a CI-only change; no UI files are touched.

- Parsing the workflow with `yaml.safe_load` on the head shows that step 0 of
  `jobs.deploy` is
  `{'name': 'Checkout', 'uses': 'actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1', 'with': {'persist-credentials': False}}`.
- `actionlint .github/workflows/*.yml` on the head reports no findings
  (exit 0).
- `grep -n actions/checkout .github/workflows/*.yml` now shows the
  `# v7.0.1` SHA in all five workflows.

## Test Plan

- No test was added or edited. The repository has no test suite and no
  workflow validator. I verified the change with the YAML parse and the
  `actionlint` run above, on the head.
- <!-- vibe-quality-gate-skipped reason="the repository has no ./quality.sh; actionlint and a YAML parse were run instead" -->
  The repository has no `./quality.sh`, so no full gate ran.

Not checked: the workflow has not yet run on GitHub Actions with the new pin.
It first runs after merge, on push to `Develop`.
