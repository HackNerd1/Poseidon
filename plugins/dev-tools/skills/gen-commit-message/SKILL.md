---
name: gen-commit-message
description: Generate a ready-to-copy Git commit message from staged changes. Use for “生成 commit 信息”, “写提交信息”, “根据暂存区写 commit message”, or “draft a commit message”.
---

# Generate a commit message

1. Run `git diff --cached --name-status` and `git diff --cached --stat` from the repository root. If both succeed and the index is empty, say there are no staged changes and stop. If Git reports an error or the index contains unmerged entries, report the blocker. These commands also work before the first commit.
2. Read `git diff --cached --no-ext-diff --no-textconv`. For a large diff, inspect it by staged path and use the full staged file list to account for tests, docs, generated files, renames, and deletions. Use the index version when full file context is needed. Base the message on staged changes and use repository context only to understand them. Never include unstaged or untracked changes, or reproduce secrets from the patch.
3. Follow the user's format and language and the repository's documented rules, commitlint configuration, or commit template. Use recent substantive commit subjects (`git log -12 --format=%s`) to infer conventions where those sources are silent. Skip history if there is no commit yet.
4. Draft one message that names the main outcome. Use a body if distinct staged changes need to be mentioned or the motivation, user impact, or migration would otherwise be lost. Avoid file-by-file narration and claims about tests, issue IDs, or intent that the evidence does not support. Check the draft against the staged diff and the repository's rules.

## Default format

Use Conventional Commits when the repository has no established format, and use the request's language when the repository has no consistent language.

- Write `type(scope): summary`. Use `feat` for a feature, `fix` for a bug fix, or a fitting type such as `docs`, `refactor`, `test`, `perf`, `build`, `ci`, or `chore`. Omit the optional scope if no concise module name fits.
- Start the summary with an action verb, omit the final period, and aim for a subject of about 50 characters unless the repository sets a different limit. Treat 50 as a writing guideline.
- Separate the optional body and trailers with blank lines. For a confirmed breaking change, add `!` before the colon and a `BREAKING CHANGE: ...` trailer describing the incompatible behavior and any known migration. Add issue or attribution trailers only when supported and appropriate under repository rules.

Return only the commit message as plain text. This skill drafts the message and leaves the index and repository history untouched.

Sources: [Git commit message guidance](https://git-scm.com/docs/git-commit#_discussion), [Git contribution guidelines](https://git-scm.com/docs/SubmittingPatches), [Conventional Commits 1.0.0](https://www.conventionalcommits.org/en/v1.0.0/).
