import json
import sys
from pathlib import Path

from seedbed import findings, scan, tools

NAME = "format"
OLD_PREFIX = "Would reformat: "
ADVICE = "run `ruff format` on the file"


def unformatted(output: str) -> list[str]:
    try:
        return [str(found["filename"]) for found in json.loads(output or "[]")]
    except json.JSONDecodeError:
        return [line.removeprefix(OLD_PREFIX) for line in output.splitlines() if line.startswith(OLD_PREFIX)]


def main(argv: list[str]) -> int:
    if not tools.is_installed("ruff"):
        return tools.refused(NAME, "ruff")

    targets = argv or [scan.relative(folder) for folder in scan.dirs_for(NAME, scan.ALL)]
    done = tools.output_of("ruff", ["format", "--check", "--output-format", "json", *targets])
    if "unexpected argument" in done.stderr:
        done = tools.output_of("ruff", ["format", "--check", *targets])

    files = sorted({scan.relative(Path(name)) for name in unformatted(done.stdout)})

    return findings.report(NAME, [f"{name}:0: the file is not formatted" for name in files], ADVICE)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
