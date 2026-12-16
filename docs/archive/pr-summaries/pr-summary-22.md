# Disable install-time lifecycle scripts in markdown-lint CI

## Summary

`.github/workflows/markdown-lint.yml` ran
`npm install -g markdownlint-cli2@0.23.2` with npm's default lifecycle-script
behaviour, so `preinstall`/`install`/`postinstall` ran for the package **and
every transitive dependency** on every pull-request run (CWE-494). The install
now passes `--ignore-scripts`:
`npm install -g --ignore-scripts markdownlint-cli2@0.23.2`. markdownlint-cli2
needs no install-time scripts, so the linter behaves the same.

So that the flaw cannot come back silently, `tools/check_install_scripts.mjs`
scans every workflow's `run:` commands and fails on any npm/pnpm/yarn install
that leaves lifecycle scripts enabled. `quality.sh` runs it plus the unit tests,
and a new `Quality` workflow (`.github/workflows/quality.yml`) runs `quality.sh`
on every pull request. The README gains a `## Quality gate` section describing
both.

Closes #22.

## Spec

### Intent and Rationale

- The issue's suggested fix (`--ignore-scripts` at the call site) was taken as
  written. A committed `.npmrc` was not used, because it would hide the
  guarantee from the step that relies on it.
- A one-line YAML fix can be undone silently. The guard plus the `Quality`
  workflow make the flag a checked invariant, which is what **A workflow
  behaviour change extends the workflow validator** asks for.

### Essential Design Decisions

- The guard is conservative and reads the command line only. An install that
  relies on an ambient `.npmrc` or `npm config set` is still reported, so the
  protection stays visible at each install site.
- `--ignore-scripts false`, `--ignore-scripts=false` and `--no-ignore-scripts`
  do not count as disabling scripts, because npm's option parser lets a boolean
  flag take a following `true`/`false`. When the flag appears more than once,
  the last occurrence wins.
- Leading `VAR=value` words and `sudo`/`env` wrappers are skipped to find the
  package manager. npm's install aliases (`i`, `ci`, `it`, `update`, …) count
  as installs, and so does a bare `yarn`.
- The guard and its tests use Node built-ins only, so the fix adds no new
  supply-chain surface. The `Quality` workflow reuses the
  `actions/checkout`/`actions/setup-node` SHAs already pinned in
  `markdown-lint.yml`, re-resolved this run.

### Undiscoverable Facts

- Intent revalidation: unverified — reviewed Develop@afe252e7f002 — since
  2026-09-08T00:25:14Z (issue opened) — NOT verified: `package.json` is named
  without a directory and is not a file at the root of Develop, so it was not
  checked. Classification: **actionable**. The worker's check was unverified, so
  I listed the commits myself with
  `gh api "repos/stSoftwareAU/NEAT-AI-Snapshot/commits?sha=<branch>&since=2026-09-08T00:25:14Z&path=<file>"`
  for `.github/workflows/markdown-lint.yml`, `INTENT.md` and `package.json` on
  both `Develop` and `milestone/scan-20260910`. Only two milestone commits touch
  the workflow: `977e560800` (#48, gate on the PR only) and `4102f31d94` (#51,
  concurrency group). Neither adds `--ignore-scripts`. No `INTENT.md` or
  `package.json` exists on either branch.
- An earlier run left this branch as a single orphan commit, unrelated to
  `milestone/scan-20260910`. It also could not push its workflow edits (the
  token lacked `workflow` scope). This run merged the milestone in with
  `--allow-unrelated-histories` and took the milestone's tree for every shared
  file, so the PR diff holds only #22's changes and no history was rewritten.
- The PR targets `milestone/scan-20260910`, like the sibling security-scan
  issues (#25–#46, PRs #47–#53).

## Evidence

This is a CI/CLI-only change with no UI file, so there is no screenshot.

**Regression test, red then green.** After the milestone merge and before the
fix, `node --test "tests/**/*.test.mjs"` failed with
`actual: [ { file: 'markdown-lint.yml', command: 'npm install -g markdownlint-cli2@0.23.2', reason: 'package install runs lifecycle scripts; add --ignore-scripts' } ], expected: []`.
After the fix it passes.

**Guard hardening, red then green.** With the earlier guard
(`decf7e4:tools/check_install_scripts.mjs`) swapped in, the four new
`findUnsafeInstalls` tests fail (14 pass, 4 fail). With the head guard all 18
pass.

**Corpus run of the guard** over every file it polices:

- Base (`milestone/scan-20260910`, 6 workflows): 1 finding. It is the
  `markdown-lint.yml` install this PR fixes, a true positive, and there are no
  false positives.
- Head (7 workflows): 0 findings, and no false negatives. The only other
  `run:` steps are `curl`/`tar`/`git fetch`/`semgrep ci`/`markdownlint-cli2`,
  none of which is an install.

**Full gate on the head** (`./quality.sh < /dev/null`): the guard printed
`No unguarded package installs found in .github/workflows.`, then
`ℹ tests 18 · ℹ pass 18 · ℹ fail 0`, then `==> All quality checks passed`.

### Original trigger is closed, with no trivial bypass

The issue's trigger is the `markdownlint` job running
`npm install -g markdownlint-cli2@0.23.2` with scripts enabled. That command
line no longer exists. The only install in any workflow is
`npm install -g --ignore-scripts markdownlint-cli2@0.23.2`, and
`--ignore-scripts` stops lifecycle scripts for the root package and every
transitive dependency, so step 3 of the exploit sketch cannot run. The obvious
ways to reopen the hole now fail the `Quality` check on the pull request:

- dropping the flag;
- re-enabling it with `--ignore-scripts false`/`=false`/`--no-ignore-scripts`;
- hiding the install behind `sudo`/`env`/`VAR=value`, an npm alias, a bare
  `yarn`, an `&&`/`;` chain, a backslash continuation or a `run: |` block;
- adding a new workflow with an unguarded install.

**Known limits.** The guard is static, so it cannot see a script fetched and run
at run time. Wrappers other than `sudo`/`env` (for example `xargs npm install`)
are not unwrapped.

```mermaid
flowchart TD
    PR[Pull request] --> QW[Quality workflow]
    QW --> QS[quality.sh]
    QS --> G[check_install_scripts.mjs]
    G --> I{install command?}
    I -->|no| OK[continue]
    I -->|yes| F{scripts disabled<br/>and not re-enabled?}
    F -->|no| FAIL[exit 1: check fails]
    F -->|yes| OK
    OK --> T[node --test]
```

## Test Plan

`tests/check_install_scripts.test.mjs` uses Node's built-in runner and has no
dependencies. Every test calls the real exported functions and asserts the exact
findings or `[]`.

**Regression test for this issue:**
`tests/check_install_scripts.test.mjs::markdown-lint.yml installs markdownlint-cli2 with lifecycle scripts disabled`.
It reads the real `.github/workflows/markdown-lint.yml` and asserts no findings.
It failed against the unfixed workflow and passes at the head (output above).

Other tests:

| Test | Covers |
| ---- | ------ |
| `extractRunCommands reads an inline run scalar` | Inline `run:` form |
| `extractRunCommands reads a block scalar and stops at the next key` | `run: \|` form; the following key is not swallowed |
| `extractRunCommands returns nothing for a workflow with no run steps` | `uses:`-only workflow |
| `findUnsafeInstalls flags an unguarded global npm install` | The flaw itself |
| `findUnsafeInstalls accepts an install carrying --ignore-scripts` | The fix is recognised |
| `findUnsafeInstalls accepts the npm_config_ignore_scripts environment form` | Env-var spelling after a `VAR=value` prefix |
| `findUnsafeInstalls flags pnpm and yarn installs too` | Not special-cased to npm |
| `findUnsafeInstalls ignores non-install package-manager commands` | `npm run build && npm test` is not flagged |
| `findUnsafeInstalls ignores shell comments` | Commented-out install is not flagged |
| `findUnsafeInstalls follows a backslash line continuation` | Flag found across wrapped lines |
| `findUnsafeInstalls returns nothing for empty input` | Empty document |
| `findUnsafeInstalls flags an install behind sudo or env` | Wrappers flagged; guarded variants accepted |
| `findUnsafeInstalls flags npm install aliases` | `npm i`, `npm ci`, `npm update` flagged; guarded variants accepted |
| `findUnsafeInstalls treats a bare yarn as an install` | `yarn`, `yarn --frozen-lockfile` flagged; `yarn --ignore-scripts`, `yarn run build` accepted |
| `findUnsafeInstalls rejects --ignore-scripts set to false` | `=false`, ` false`, `--no-ignore-scripts` flagged; `--ignore-scripts true` accepted |
| `no workflow in this repository installs packages with lifecycle scripts enabled` | Directory-wide guard over the real workflows |
| `quality.yml runs quality.sh on every pull request` | The CI wiring: `quality.yml`'s only `run:` is `./quality.sh < /dev/null`, and it triggers on `pull_request` with `branches: ["**"]` |

No existing test on the base branch was edited or removed. The test file and
guard are new to the milestone.

Result on the final head: `./quality.sh < /dev/null` gave 18 tests, 18 passed,
0 failed.

The other CI stages were also run locally on the final head, all clean:
`actionlint .github/workflows/*.yml` (exit 0), `markdownlint-cli2` (0 issues),
`semgrep scan --config p/default` on `tools`, `tests`, `quality.sh` and
`.github` (exit 0, the ruleset `semgrep.yml` uses) and `gitleaks detect` (no
leaks found).

## Pre-PR security self-check

- **Input validation:** `extractRunCommands` throws a `TypeError` on non-string
  input instead of coercing it.
- **Secrets:** no hidden path is staged by this PR's own commits.
- **Injection surface:** the guard only reads files and executes nothing it
  parses. `quality.yml` interpolates no `${{ github.* }}` into `run:`.
- **Workflow permissions:** `contents: read` at workflow and job level,
  `persist-credentials: false`, and actions pinned to 40-character SHAs that
  were resolved this run (`actions/checkout` v7.0.1 →
  `3d3c42e5aac5ba805825da76410c181273ba90b1`, `actions/setup-node` v7.0.0 →
  `820762786026740c76f36085b0efc47a31fe5020`).
- **Dependencies:** none added.

**Not done / not checked:** the new `Quality` workflow has not yet run on
GitHub Actions. The guard does not unwrap wrappers other than `sudo`/`env`, and
it cannot see scripts fetched at run time.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
