---
name: code-review
description: Reviews staged or unstaged changes, files, commits, branch diffs, patches, and pull or merge requests. Applies to code review, pre-commit checks, and verification of documentation and architecture changes against implementation.
---

# Code Review

Identify consequential problems introduced or exposed by the change. Establish the intended behavior, the smallest design that meets it, and the evidence for each finding.

## Establish the review target

- Honor the requested files, patch, commit, branch range, or PR/MR. For a PR/MR, get its description, base, head, diff, and available check results. Read surrounding code at the reviewed revision. For a branch review, use the verified target branch and its merge base with the head.
- With no target, inspect `git status --short`, `git diff --cached`, and `git diff`. Include relevant untracked source, tests, docs, and config in a general working-tree review. For staged-only review, use index contents, including when a file also has unstaged edits. For a general review, assess the final working-tree version and identify staging differences that could affect a commit. If the tree and index are clean, report that.
- Read the applicable repo instructions, requirements, and architecture decisions. Establish what users or callers should observe, including compatibility promises. Ask only when the target or a material requirement cannot be inferred.

## Trace the change

1. Read the diff and enough surrounding implementation to follow the changed behavior from its entry point to its observable effects. For large diffs, work by subsystem and disclose any unreviewed area that affects the verdict.
2. Look for regressions in success, failure, and boundary paths. Where relevant, check old data and callers, retries and partial writes, concurrent updates, permissions and trust boundaries, and resource costs at expected load. For config and infrastructure, identify who consumes the setting and when it takes effect. For docs, verify the claims against the implementation and supported versions.
3. When a shared module, public API, schema, or layer boundary changes, trace affected consumers, registrations, and tests. Use the [module review guide](references/module-review-guide.md) to describe coverage. For new wrappers, extension points, and parallel implementations, use the [redundancy guide](references/redundant-design.md) to verify what they add and what existing code could supply.
4. Verify consequential findings with a concrete code path and trigger. Inspect whether existing tests exercise the affected behavior and would fail on regression. Run focused checks when practical and safe for the reviewed revision. Record what actually ran and distinguish a reproduced failure from one inferred from code.
5. Consult [public review guidance](references/public-review-heuristics.md) when an external API, standard, or security rule materially affects a finding. Prefer primary sources that match the version in use and cite the relevant rule.

## Report

Use the [findings guide](references/findings-guide.md). Lead with the verdict and scope, then order findings by severity. Each finding should anchor to a changed line and explain the trigger, consequence, and next step. Group symptoms that share a fix. If no actionable finding survives verification, say so and report any material coverage or validation gaps.

Save the full Markdown report, including a no-findings verdict, in the reviewed repository's `.Poseidon/code-reviews/`. Pass the drafted Markdown to the bundled Python 3 script on standard input.

```sh
python3 "<skill-dir>/scripts/save_report.py" --repo "<reviewed-repo>" < "<draft.md>"
```

For a PR/MR or another named branch, pass `--branch "<reviewed-branch>"` when it differs from the checkout. The script names the file with the branch and local timestamp. Link to the returned path in the final response and include the verdict and any blockers. If saving fails, deliver the report inline and state the error.

A review request authorizes inspection and local report creation. If the user also requested fixes, apply and verify those within the authorized scope. Posting comments, submitting a review, committing, and pushing require the corresponding request.

When validating changes to this skill, use the [maintainer evaluations](references/evaluations.md).
