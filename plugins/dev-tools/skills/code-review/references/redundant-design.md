# Redundant Design

Check whether a new module, wrapper, option, or extension point serves a current caller, requirement, or architecture boundary.

- **Duplicate behavior.** Find the existing implementation and compare contracts, including validation, defaults, and errors. Flag duplication when shared ownership would avoid behavior drifting or fixes being applied twice.
- **Forwarding or speculative structure.** Trace the wiring and identify what the added layer contributes. A single implementation can still enforce a boundary, isolate a dependency, or preserve a supported extension point.
- **Unused surface.** Check exports, dynamic registrations, and config readers before calling a setting or hook unused. Report the cost of retaining it and the smallest change that removes it.

Use the [findings guide](findings-guide.md). Treat a local cleanup as a suggestion unless there is a demonstrated material impact.
