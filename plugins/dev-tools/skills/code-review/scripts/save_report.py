#!/usr/bin/env python3
"""Save a Markdown review report read from standard input."""

import argparse
from datetime import datetime
from pathlib import Path
import re
import subprocess
import sys


def git(repo: Path, *args: str) -> str:
    return subprocess.check_output(
        ["git", "-C", str(repo), *args], text=True, stderr=subprocess.PIPE
    ).strip()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--repo", type=Path, default=Path.cwd(), help="Directory within the repository.")
    parser.add_argument("--branch", help="Reviewed branch when it differs from the current branch.")
    args = parser.parse_args()

    report = sys.stdin.read()
    if not report.strip():
        parser.error("provide the Markdown report on standard input")

    try:
        root = Path(git(args.repo, "rev-parse", "--show-toplevel"))
        branch = args.branch or git(root, "branch", "--show-current")
        if not branch:
            branch = f"detached-{git(root, 'rev-parse', '--short', 'HEAD')}"
        branch_slug = re.sub(r"[^\w.-]+", "-", branch).strip(".-")[:120] or "branch"
        timestamp = datetime.now().astimezone().strftime("%Y%m%d-%H%M%S-%f%z")
        directory = root / ".Poseidon" / "code-reviews"
        if directory.resolve() != directory:
            parser.error("the report directory must not be redirected through a symlink")
        directory.mkdir(parents=True, exist_ok=True)
        path = directory / f"{branch_slug}-{timestamp}.md"
        with path.open("x", encoding="utf-8") as output:
            output.write(report)
    except subprocess.CalledProcessError as exc:
        parser.error(exc.stderr.strip())
    except OSError as exc:
        parser.error(str(exc))

    print(path)


if __name__ == "__main__":
    main()
