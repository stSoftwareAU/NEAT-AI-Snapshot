# NEAT-AI-Snapshot

Default creature/genome snapshot data for the NEAT-AI project. The repository serves `snapshot.json.gz` from `docs/` via GitHub Pages so [NEAT-AI-Explore](https://github.com/stSoftwareAU/NEAT-AI-Explore) and other downstream tools can fetch a known-good example without re-running training.

## Security

Report a suspected vulnerability privately — see [`SECURITY.md`](SECURITY.md) for the disclosure contact and the emergency dependency-bump procedure.

## Related Repositories

The NEAT-AI project is split across seven public repositories. Each focuses on one concern and composes with the others as shown below.

| Repository | Role |
| ---------- | ---- |
| [NEAT-AI](https://github.com/stSoftwareAU/NEAT-AI) | Primary Deno/TypeScript neural-network engine (evolution, training, WASM activation). |
| [NEAT-AI-core](https://github.com/stSoftwareAU/NEAT-AI-core) | Shared native Rust library (`neat-core`) with numerics, topology helpers, and the chunked `.bin` training stream. |
| [NEAT-AI-Discovery](https://github.com/stSoftwareAU/NEAT-AI-Discovery) | Rust discovery module invoked by NEAT-AI via Deno FFI to search architectures and hyper-parameters. |
| [NEAT-AI-Snapshot](https://github.com/stSoftwareAU/NEAT-AI-Snapshot) | Creature/genome snapshot format and fixtures produced by NEAT-AI and consumed by downstream tools. |
| [NEAT-AI-scorer](https://github.com/stSoftwareAU/NEAT-AI-scorer) | Production forward-only scoring application built on `neat-core` via a path dependency. |
| [NEAT-AI-Explore](https://github.com/stSoftwareAU/NEAT-AI-Explore) | Visualiser for creatures that reads NEAT-AI-Snapshot data. |
| [NEAT-AI-Examples](https://github.com/stSoftwareAU/NEAT-AI-Examples) | Worked examples and tutorials that depend on NEAT-AI. |

### Dependency graph

```mermaid
graph TD
    Core[NEAT-AI-core<br/>Rust shared lib]
    Main[NEAT-AI<br/>Deno/TypeScript engine]
    Discovery[NEAT-AI-Discovery<br/>Rust, via Deno FFI]
    Snapshot[NEAT-AI-Snapshot<br/>creature data]
    Scorer[NEAT-AI-scorer<br/>Rust scorer app]
    Explore[NEAT-AI-Explore<br/>visualiser]
    Examples[NEAT-AI-Examples<br/>tutorials]

    Main -->|Deno FFI| Discovery
    Main -->|produces| Snapshot
    Scorer -->|path dependency| Core
    Explore -->|reads| Snapshot
    Examples -->|depends on| Main
```

## Quality gate

`./quality.sh` runs the repository's own checks, and the `Quality` workflow
(`.github/workflows/quality.yml`) runs it on every pull request.

| Stage | Command | What it enforces |
| ----- | ------- | ---------------- |
| Workflow install-script guard | `node tools/check_install_scripts.mjs` | Every npm/pnpm/yarn install in `.github/workflows/` disables install-time lifecycle scripts (`--ignore-scripts`). |
| Unit tests | `node --test "tests/**/*.test.mjs"` | The guard's own behaviour, including the repository's real workflow files. |

By default npm runs `preinstall`, `install` and `postinstall` scripts for the
package and every transitive dependency, so a compromised publish would run
code on the CI runner. The guard makes the protection visible at every install
site.

```mermaid
flowchart TD
    PR[Pull request] --> Workflow[Quality workflow]
    Workflow --> Script[quality.sh]
    Script --> Guard{Install-script guard}
    Guard -->|unguarded install| Fail[exit 1]
    Guard -->|all guarded| Tests[node --test]
    Tests --> Pass[pass]
```
