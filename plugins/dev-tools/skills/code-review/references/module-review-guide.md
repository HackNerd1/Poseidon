# Module Review Guide

For a shared module, public API, schema, or layer boundary, identify the contract that changes and who depends on it. Trace imports, public exports, direct calls, registrations, config, and persisted data as applicable. Inspect the callers most likely to break and the tests that exercise their flows.

Use the bundled census helper when its text search fits the stack. It requires `python3` (3.10 or later) and ripgrep (`rg`) on PATH. If either is unavailable, trace consumers and tests with repository search or language tooling.

```sh
python3 <skill-dir>/scripts/dependency_census.py path/to/module.ts --repo <repo-root>
```

Treat the results as candidates for manual inspection. Verify them against actual call sites. Follow aliases, re-exports, dynamic registration, or generated bindings with repo search or language tooling when they matter. Describe any relevant blind spots.

Compare dependency direction and ownership against documented boundaries or established repo patterns. For cycles, coupling, or mixed responsibilities, identify the affected flow and its concrete cost. A high dependency count helps prioritize investigation. When extra layers or parallel implementations are the concern, use the [redundancy guide](redundant-design.md).

In the report, name the consumers and tests inspected whenever they support a compatibility claim. Describe whether the coverage was exhaustive or sampled and mention gaps that could change the verdict.
