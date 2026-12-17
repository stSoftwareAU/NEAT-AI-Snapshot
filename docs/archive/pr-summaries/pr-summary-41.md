## Summary

Repinned the `Checkout` step in `.github/workflows/pages.yml` from
`actions/checkout` v4.4.0, which ships on the deprecated `node20` runtime, to
v7.0.1 at `3d3c42e5aac5ba805825da76410c181273ba90b1`. The other four
workflows already use this SHA. The step also now sets
`persist-credentials: false`. Closes #41.

## Spec

### Intent and Rationale

- GitHub removes the `node20` runtime on 2026-09-16, and an action that ships
  on it will then fail. `pages.yml` was the only workflow still pinned to
  checkout v4.
- The issue asked for the SHA the repository already uses, so no new release
  had to be vetted or waited on.

### Essential Design Decisions

- The pin stays a 40-character SHA with a `# v7.0.1` version comment. The SHA
  was resolved again in this run with
  `gh api repos/actions/checkout/commits/v7.0.1 --jq .sha`, and the result
  matches `.github/workflows/semgrep.yml:29`.
- `persist-credentials: false` was added because the fleet's
  `checkout-persist-credentials` rule applies to every workflow file a run
  changes. This job never uses the checkout credential: it uploads `docs/`
  and deploys with the `id-token` OIDC grant. The issue's suggested YAML did
  not include it.
- No workflow validator was added. The repository has no validator or test
  suite, and the change adds no new behaviour to protect. It updates a pin
  and turns off a credential the job does not use.

### Undiscoverable Facts

- Intent revalidation: review — reviewed Develop@18a7dc2be88a — since
  2026-09-08T16:32:39Z (issue opened) — 2 overlapping, 0 cited by an owner, 0
  delivered by this issue. Classification: **actionable**. I read both
  commits with `gh api`. `48d1035889ad` (#61) only adds
  `timeout-minutes: 10`, and `4d29ae930335` (#60) only repins
  `actions/upload-pages-artifact`. Neither changes the checkout pin.
- The worker's record was INCOMPLETE because the issue names the workflows
  without their directory. I checked `.github/workflows/pages.yml` and
  `INTENT.md` myself with `gh api "repos/.../commits?sha=Develop&since=..."`.
  It returned the same two commits for `pages.yml`, and none for `INTENT.md`,
  which does not exist. The other four workflows are only cited in the issue
  as having the target pin already, and `grep` at the head confirms they do.
- The previous PR (#62) was closed as stalled on a red `semgrep` check. The
  check run's annotations read `Docker pull failed with exit code 1`, a
  runner failure to pull the Semgrep image rather than a finding against the
  change.

## Evidence

Backend/CI change only; no UI files touched.

- `actionlint .github/workflows/*.yml < /dev/null`: no findings, exit 0, on
  the head.
- A `yaml.safe_load` parse of the head file gives the first `deploy` step as
  `{'name': 'Checkout', 'uses':
  'actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1', 'with':
  {'persist-credentials': False}}`.
- `grep -rn 'v4.4.0\|11d5960a'` over `*.md` and `*.yml`, outside the
  archived PR summaries, finds nothing, so no doc names the old pin.

## Test Plan

- No test added or edited. The repository has no test suite or workflow
  validator, so verification was the `actionlint` run and YAML parse above,
  both on the head.
- <!-- vibe-quality-gate-skipped reason="the repository has no ./quality.sh; actionlint and a YAML parse were run instead" -->
  The repository has no `./quality.sh`, so no full gate ran.

Not checked: the Pages workflow has not run on GitHub Actions with the new
pin. It triggers only on push to `Develop` or `main`, so its first run is
after merge.
