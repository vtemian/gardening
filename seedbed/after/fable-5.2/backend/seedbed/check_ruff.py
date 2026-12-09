import json
import sys
from pathlib import Path

from seedbed import findings, scan, tools

NAME = "ruff"
ADVICE = "fix it; `ruff check --fix` repairs the mechanical ones, and `ruff rule <CODE>` explains one"


def row_of(found: dict[str, object]) -> str:
    place = found.get("location")
    line = place.get("row", 0) if isinstance(place, dict) else 0
    shown = scan.relative(Path(str(found["filename"])))

    return f"{shown}:{line}: {found.get('code') or 'syntax'} {found['message']}"


def main(argv: list[str]) -> int:
    if not tools.is_installed("ruff"):
        return tools.refused(NAME, "ruff")

    targets = argv or [scan.relative(folder) for folder in scan.dirs_for(NAME, scan.ALL)]
    done = tools.output_of("ruff", ["check", "--output-format", "json", "--no-fix", "--exit-zero", *targets])
    if done.returncode != 0:
        sys.stderr.write(f"{NAME}: ruff failed: {done.stderr.strip() or done.stdout.strip()}\n")

        return tools.MISSING

    return findings.report(NAME, sorted(row_of(found) for found in json.loads(done.stdout or "[]")), ADVICE)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
