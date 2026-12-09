import ast
import sys
from itertools import pairwise
from pathlib import Path

from seedbed import findings, scan
from seedbed.scan import python_files

BLOCKS = ("body", "orelse", "finalbody")


def blocks_of(node: ast.AST) -> list[list[ast.stmt]]:
    found = [block for field in BLOCKS if isinstance(block := getattr(node, field, None), list) and block]
    found += [handler.body for handler in getattr(node, "handlers", []) if handler.body]
    found += [case.body for case in getattr(node, "cases", []) if case.body]

    return found


def exits_by_return(statement: ast.stmt) -> bool:
    if isinstance(statement, ast.Return):
        return True

    return any(exits_by_return(block[-1]) for block in blocks_of(statement) if block)


def crowded_after_return(statement: ast.stmt, following: ast.stmt) -> bool:
    if not exits_by_return(statement) or statement.end_lineno is None:
        return False

    return following.lineno - statement.end_lineno == 1


def violations_in(path: Path) -> list[str]:
    source = path.read_text(encoding="utf-8")
    lines = source.splitlines()
    relative = scan.relative(path)
    pairs = [
        pair
        for node in ast.walk(ast.parse(source, filename=str(path)))
        for block in blocks_of(node)
        for pair in pairwise(block)
    ]
    hits = [
        f"{relative}:{following.lineno}: blank line needed before `{lines[following.lineno - 1].strip()}`"
        for statement, following in pairs
        if crowded_after_return(statement, following)
    ]

    return sorted(set(hits))


def main(argv: list[str]) -> int:
    files = python_files(tuple(Path(arg) for arg in argv)) if argv else scan.files_for("blank_after_return")
    hits = [hit for path in files for hit in violations_in(path)]

    return findings.report("blank_after_return", hits, "leave one blank line after a block that ends by returning")


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
