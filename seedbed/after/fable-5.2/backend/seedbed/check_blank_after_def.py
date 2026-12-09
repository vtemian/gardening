import ast
import sys
from pathlib import Path

from seedbed import findings, scan
from seedbed.scan import python_files


def opening_blank(node: ast.FunctionDef | ast.AsyncFunctionDef, lines: list[str]) -> int | None:
    probe = node.body[0].lineno - 2
    floor = node.lineno - 1
    blanks = 0

    while probe >= floor and not lines[probe].strip():
        blanks += 1
        probe -= 1

    return probe + 2 if blanks else None


def violation(node: ast.FunctionDef | ast.AsyncFunctionDef, lines: list[str], relative: str) -> str | None:
    blank = opening_blank(node, lines)
    if blank is None:
        return None

    return f"{relative}:{blank}: {node.name!r} opens on a blank line; the body starts at the signature"


def violations_in(path: Path) -> list[str]:
    source = path.read_text(encoding="utf-8")
    lines = source.splitlines()
    relative = scan.relative(path)
    functions = [
        node
        for node in ast.walk(ast.parse(source, filename=str(path)))
        if isinstance(node, ast.FunctionDef | ast.AsyncFunctionDef)
    ]
    hits = [hit for node in functions if (hit := violation(node, lines, relative)) is not None]

    return sorted(set(hits))


def main(argv: list[str]) -> int:
    files = python_files(tuple(Path(arg) for arg in argv)) if argv else scan.files_for("blank_after_def")
    hits = [hit for path in files for hit in violations_in(path)]

    return findings.report("blank_after_def", hits, "start the body on the line after the signature")


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
