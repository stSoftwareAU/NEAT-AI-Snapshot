// Tests for the install-time lifecycle-script guard (Issue #22).
//
// Every test calls the real exported functions with real input and asserts on
// the returned value. The final three tests read this repository's actual
// workflow files, so a future workflow that reintroduces an unguarded install
// fails here rather than in production CI.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

import {
  extractRunCommands,
  findUnsafeInstalls,
  scanWorkflowDirectory,
} from "../tools/check_install_scripts.mjs";

const workflowsDir = new URL("../.github/workflows/", import.meta.url);

test("extractRunCommands reads an inline run scalar", () => {
  const yaml = [
    "jobs:",
    "  build:",
    "    steps:",
    "      - name: Install",
    "        run: npm install -g markdownlint-cli2@0.23.2",
  ].join("\n");

  assert.deepEqual(extractRunCommands(yaml), [
    "npm install -g markdownlint-cli2@0.23.2",
  ]);
});

test("extractRunCommands reads a block scalar and stops at the next key", () => {
  const yaml = [
    "jobs:",
    "  build:",
    "    steps:",
    "      - run: |",
    "          set -euo pipefail",
    "          npm install -g foo@1.0.0",
    "        env:",
    "          FOO: bar",
  ].join("\n");

  assert.deepEqual(extractRunCommands(yaml), [
    "set -euo pipefail\nnpm install -g foo@1.0.0",
  ]);
});

test("extractRunCommands returns nothing for a workflow with no run steps", () => {
  const yaml = "jobs:\n  build:\n    steps:\n      - uses: actions/checkout@v4\n";
  assert.deepEqual(extractRunCommands(yaml), []);
});

test("findUnsafeInstalls flags an unguarded global npm install", () => {
  const yaml = "    steps:\n      - run: npm install -g markdownlint-cli2@0.23.2\n";
  const findings = findUnsafeInstalls(yaml, "markdown-lint.yml");

  assert.equal(findings.length, 1);
  assert.equal(findings[0].file, "markdown-lint.yml");
  assert.match(findings[0].command, /npm install -g markdownlint-cli2/);
});

test("findUnsafeInstalls accepts an install carrying --ignore-scripts", () => {
  const yaml =
    "    steps:\n      - run: npm install -g --ignore-scripts markdownlint-cli2@0.23.2\n";
  assert.deepEqual(findUnsafeInstalls(yaml, "markdown-lint.yml"), []);
});

test("findUnsafeInstalls accepts the npm_config_ignore_scripts environment form", () => {
  const yaml =
    "    steps:\n      - run: NPM_CONFIG_IGNORE_SCRIPTS=true npm ci\n";
  assert.deepEqual(findUnsafeInstalls(yaml, "ci.yml"), []);
});

test("findUnsafeInstalls flags pnpm and yarn installs too", () => {
  const yaml = [
    "    steps:",
    "      - run: |",
    "          pnpm add --global foo@1.2.3",
    "          yarn add bar@2.0.0",
  ].join("\n");

  const findings = findUnsafeInstalls(yaml, "ci.yml");
  assert.equal(findings.length, 2);
});

test("findUnsafeInstalls ignores non-install package-manager commands", () => {
  const yaml = "    steps:\n      - run: npm run build && npm test\n";
  assert.deepEqual(findUnsafeInstalls(yaml, "ci.yml"), []);
});

test("findUnsafeInstalls ignores shell comments", () => {
  const yaml = "    steps:\n      - run: |\n          # npm install -g foo@1.0.0\n          echo hi\n";
  assert.deepEqual(findUnsafeInstalls(yaml, "ci.yml"), []);
});

test("findUnsafeInstalls follows a backslash line continuation", () => {
  const yaml = [
    "    steps:",
    "      - run: |",
    "          npm install -g \\",
    "            --ignore-scripts \\",
    "            markdownlint-cli2@0.23.2",
  ].join("\n");

  assert.deepEqual(findUnsafeInstalls(yaml, "markdown-lint.yml"), []);
});

test("findUnsafeInstalls returns nothing for empty input", () => {
  assert.deepEqual(findUnsafeInstalls("", "empty.yml"), []);
});

// Regression test for Issue #22: this fails against the unfixed
// `markdown-lint.yml` (which ran `npm install -g markdownlint-cli2@0.23.2`
// with lifecycle scripts enabled) and passes after `--ignore-scripts` is added.
test("markdown-lint.yml installs markdownlint-cli2 with lifecycle scripts disabled", async () => {
  const yaml = await readFile(new URL("markdown-lint.yml", workflowsDir), "utf8");

  assert.deepEqual(findUnsafeInstalls(yaml, "markdown-lint.yml"), []);
});

test("no workflow in this repository installs packages with lifecycle scripts enabled", async () => {
  const findings = await scanWorkflowDirectory(workflowsDir);

  assert.deepEqual(findings, []);
});

test("findUnsafeInstalls flags an install behind sudo or env", () => {
  const yaml = [
    "    steps:",
    "      - run: |",
    "          sudo npm install -g foo@1.0.0",
    "          env FOO=1 npm ci",
  ].join("\n");

  assert.deepEqual(findUnsafeInstalls(yaml, "ci.yml").map((f) => f.command), [
    "sudo npm install -g foo@1.0.0",
    "env FOO=1 npm ci",
  ]);

  const guarded = [
    "    steps:",
    "      - run: |",
    "          sudo npm install -g --ignore-scripts foo@1.0.0",
    "          env FOO=1 npm ci --ignore-scripts",
  ].join("\n");
  assert.deepEqual(findUnsafeInstalls(guarded, "ci.yml"), []);
});

test("findUnsafeInstalls flags npm install aliases", () => {
  const yaml = [
    "    steps:",
    "      - run: |",
    "          npm i -g foo@1.0.0",
    "          npm ci",
    "          npm update",
  ].join("\n");

  assert.deepEqual(findUnsafeInstalls(yaml, "ci.yml").map((f) => f.command), [
    "npm i -g foo@1.0.0",
    "npm ci",
    "npm update",
  ]);

  const guarded = [
    "    steps:",
    "      - run: |",
    "          npm i -g --ignore-scripts foo@1.0.0",
    "          npm ci --ignore-scripts",
    "          npm update --ignore-scripts",
  ].join("\n");
  assert.deepEqual(findUnsafeInstalls(guarded, "ci.yml"), []);
});

test("findUnsafeInstalls treats a bare yarn as an install", () => {
  const yaml = [
    "    steps:",
    "      - run: |",
    "          yarn",
    "          yarn --frozen-lockfile",
  ].join("\n");

  assert.deepEqual(findUnsafeInstalls(yaml, "ci.yml").map((f) => f.command), [
    "yarn",
    "yarn --frozen-lockfile",
  ]);

  assert.deepEqual(
    findUnsafeInstalls("    steps:\n      - run: yarn --ignore-scripts\n", "ci.yml"),
    [],
  );
  assert.deepEqual(
    findUnsafeInstalls("    steps:\n      - run: yarn run build\n", "ci.yml"),
    [],
  );
});

test("findUnsafeInstalls rejects --ignore-scripts set to false", () => {
  const yaml = [
    "    steps:",
    "      - run: |",
    "          npm ci --ignore-scripts=false",
    "          npm ci --ignore-scripts false",
    "          npm ci --no-ignore-scripts",
  ].join("\n");

  assert.deepEqual(findUnsafeInstalls(yaml, "ci.yml").map((f) => f.command), [
    "npm ci --ignore-scripts=false",
    "npm ci --ignore-scripts false",
    "npm ci --no-ignore-scripts",
  ]);

  assert.deepEqual(
    findUnsafeInstalls("    steps:\n      - run: npm ci --ignore-scripts true\n", "ci.yml"),
    [],
  );
});

test("quality.yml runs quality.sh on every pull request", async () => {
  const yaml = await readFile(new URL("quality.yml", workflowsDir), "utf8");

  assert.deepEqual(extractRunCommands(yaml), ["./quality.sh < /dev/null"]);
  assert.ok(yaml.includes("pull_request:"));
  assert.ok(yaml.includes('branches: ["**"]'));
});
