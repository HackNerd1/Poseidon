# Findings Guide

Lead with a bold, one-sentence verdict naming the reviewed target and the most consequential outcome. If the review found no actionable issues, state that in the verdict. Include a coverage limit in the verdict when it changes what the reader can conclude.

Give confirmed findings in descending severity, with one short paragraph per root cause and a blank line between paragraphs. Use `**1 → [Severity] Concrete impact and trigger.**` for multiple findings and `**→ [Severity] Concrete impact and trigger.**` for a single finding. A reader scanning only the bold text should understand what blocks merging and why.

- **Critical, blocking** applies to credible severe outcomes such as data loss, a serious authorization regression, or a broken deployment.
- **Warning, blocking** applies to a material regression, contract violation, or test gap that should be addressed before merging. For a test gap, name the important behavior left unprotected and the test that would catch its regression.
- **Suggestion, non-blocking** applies to a concrete improvement whose current impact permits merging. Omit stylistic preferences and issues already handled by automation unless requested.

Give each finding a concrete correction or verification step and end it with the smallest useful changed-file location. Keep exact thresholds, affected versions, preconditions, and material caveats beside the claim they qualify. Include supporting code, tests, documentation, or external links when the finding depends on them.

Example verdict and finding:

> **The retry change has one merge blocker. A timeout after a successful write can create a duplicate order.**
>
> **→ [Warning, blocking] Retrying after a committed write can create a second order.** The retry generates a new idempotency key. Reuse the original key and test a timeout after the write commits. `orders/retry.ts:42`

A plausible concern with missing evidence belongs under open questions or validation gaps if it could change the verdict. Flag pre-existing issues only where the change exposes or worsens them, or where the requested scope explicitly includes them.

Close with material review limits and relevant test results. Describe the inspected callers and blind spots when compatibility or blast radius depends on that coverage. Omit empty sections and repeated summaries. When the user asks for a detailed review, include the full reasoning and evidence in short blocks.

Formatting adapted from [attention-span v0.12](https://github.com/alexgreensh/attention-span).
