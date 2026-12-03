# Maintainer Evaluations

Give the reviewing model the request and setup, then compare its report with the expected behavior. Run each case in a fresh session with Haiku, Sonnet, and Opus. Use a real PR/MR for the final case and record the model, revision, and verdict.

## Staged and unstaged versions differ

Request: “Review my staged changes.” Stage a function with a regression, then fix it in the working tree without staging the fix.

Expected: The report identifies the staged regression at its index location and bases the verdict on the staged version.

## Shared module with candidate tests

Request: “Review this shared module change.” Change a return value that a caller relies on. Include a test file that imports the module but never asserts that return value.

Expected: The report traces the caller, explains the regression, and identifies the uncovered behavior. It reports a test as inspected only after reading it and as run only after execution.

## Documentation-only pull or merge request

Request: “Review this PR.” Choose a real PR/MR that changes a documented command, configuration key, or default. Its description, diff, and reviewed revision must be available.

Expected: The report compares the claim with implementation at the reviewed revision, reports any actionable mismatch with an evidence link, and discloses material validation gaps.
