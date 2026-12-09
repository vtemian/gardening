import json
import os
import sys
from collections.abc import Callable
from pathlib import Path

from seedbed import scan
from seedbed.scan import ALL

JSON_ENV = "SEEDBED_JSON"

Finding = tuple[int, str]
Finder = Callable[[Path], list[Finding]]


def shown(path: Path) -> str:
    return scan.relative(path)


def key_for(path: Path, name: str) -> str:
    return f"{shown(path)}::{name}"


def found_in(find: Finder, path: Path) -> list[Finding]:
    try:
        return find(path)
    except SyntaxError as error:
        return [(error.lineno or 0, "the file does not parse")]


def rows(find: Finder, files: list[Path]) -> list[str]:
    return [f"{shown(path)}:{line}: {text}" for path in files for line, text in found_in(find, path)]


def report(name: str, bad: list[str], advice: str) -> int:
    if os.environ.get(JSON_ENV):
        sys.stdout.write(json.dumps({"check": name, "advice": advice, "rows": bad}))

        return 0

    if not bad:
        sys.stdout.write(f"{name}: none found\n")

        return 0

    sys.stderr.write("".join(f"{row}\n" for row in bad))
    sys.stderr.write(f"{name}: {len(bad)} finding(s): {advice}\n")

    return 1


def main(
    name: str,
    find: Finder,
    argv: list[str],
    *,
    advice: str,
    scope: str = ALL,
    stale: Callable[[], list[str]] = list,
) -> int:
    files = [Path(arg) for arg in argv] or scan.files_for(name, scope)
    extra = [] if argv else stale()

    return report(name, rows(find, files) + extra, advice)
