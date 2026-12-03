# Public Review Guidance

Use repository requirements and the versions actually in use to decide whether external guidance applies. When searching, use public API names, public standards, and general descriptions. Keep private source and secrets out of external queries.

- **Google Engineering Practices** covers design, functionality, complexity, and tests. Ask whether a test would fail when the affected behavior breaks. [What to look for](https://google.github.io/eng-practices/review/reviewer/looking-for.html)
- **Google Engineering Practices** recommends explaining why feedback matters and giving the author enough guidance to resolve it. [How to write review comments](https://google.github.io/eng-practices/review/reviewer/comments.html)
- **GitLab** distinguishes merge blockers from optional feedback and recommends using automation for style enforcement. [Code review guidelines](https://docs.gitlab.com/development/code_review/)
- **OWASP** provides security-focused review guidance. Use it to identify the relevant trust boundary and verify whether the implementation enforces the expected control. [Code Review Guide](https://owasp.org/www-project-code-review-guide/)
