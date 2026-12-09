import ast
import sys
from pathlib import Path

from seedbed import config, findings, scan
from seedbed.scan import ROOT, python_files

NAME = "no_docstrings"
ALLOWED = config.reasons(NAME, "allowed")
ADVICE = "delete the docstring; say it in the name, the types or a test"

Documented = ast.Module | ast.ClassDef | ast.FunctionDef | ast.AsyncFunctionDef


def fault_for(owner: Documented | None, relative: str) -> str | None:
    if owner is None:
        return "attribute docstring: a string under a constant or a field is still a docstring"

    if isinstance(owner, ast.Module):
        return "module docstring"

    if f"{relative}::{owner.name}" in ALLOWED:
        return None

    return f"docstring on {owner.name}"


def violations_in(path: Path) -> list[str]:
    relative = scan.relative(path)
    tree = ast.parse(path.read_text(encoding="utf-8"), filename=str(path))
    owners = {id(node.body[0]): node for node in ast.walk(tree) if isinstance(node, Documented) and node.body}
    strings = [
        node
        for node in ast.walk(tree)
        if isinstance(node, ast.Expr) and isinstance(node.value, ast.Constant) and isinstance(node.value.value, str)
    ]

    return [
        f"{relative}:{node.value.lineno}: {fault}"
        for node in strings
        if (fault := fault_for(owners.get(id(node)), relative)) is not None
    ]


def stale() -> list[str]:
    return [
        f"{allowed.split('::', maxsplit=1)[0]}:0: allowed entry {allowed} names a file that is not there; delete it"
        for allowed in sorted(ALLOWED)
        if not (ROOT / allowed.split("::", maxsplit=1)[0]).is_file()
    ]


def main(argv: list[str]) -> int:
    files = python_files(tuple(Path(arg) for arg in argv)) if argv else scan.files_for(NAME)
    hits = stale() + [hit for path in files for hit in violations_in(path)]

    return findings.report(NAME, hits, ADVICE)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
